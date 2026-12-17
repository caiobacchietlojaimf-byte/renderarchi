# O painel é uma página do site (sketchup.html). Aqui fica só o que precisa do SketchUp:
# capturar a vista e as cenas, ajustar a câmera e salvar o render no computador.
require 'json'
require 'base64'
require 'tmpdir'
require 'fileutils'

module RenderAIStudio
  SITE = 'https://renderizar.vercel.app'.freeze unless const_defined?(:SITE)
  # Só baixa arquivos do armazenamento do RenderAI.
  FILES = 'https://jceazvyggxnoflmrgciq.supabase.co/storage/'.freeze unless const_defined?(:FILES)
  RATIOS = {
    '16:9' => 16 / 9.0, '4:3' => 4 / 3.0, '1:1' => 1.0, '3:4' => 3 / 4.0, '9:16' => 9 / 16.0, '21:9' => 21 / 9.0
  }.freeze
  MAX_SIDE = 2048
  MAX_BYTES = 2_700_000 # em base64 precisa caber no limite de envio do site
  EYE_HEIGHT = 1.6
  OPEN_TIMEOUT = 25

  # Tudo o que a página pode pedir. Qualquer outro nome é recusado.
  ACTIONS = %w[model capture frame level eye fix save open].freeze

  class Notice < StandardError; end

  class << self
    def show
      if @dialog && @dialog.visible?
        @dialog.bring_to_front
        return
      end
      @ready = false
      @dialog = UI::HtmlDialog.new(
        dialog_title: 'RenderAI', preferences_key: 'RenderAIStudio', scrollable: true, resizable: true,
        width: 440, height: 860, min_width: 360, min_height: 480, style: UI::HtmlDialog::STYLE_UTILITY
      )
      dialog = @dialog
      dialog.add_action_callback('renderai') { |_context, id, name, payload| answer(dialog, id, name, payload) }
      dialog.set_on_closed { reset_frame }
      dialog.set_url("#{SITE}/sketchup.html?v=#{VERSION}")
      dialog.show
      UI.start_timer(OPEN_TIMEOUT, false) { dialog.set_html(OFFLINE) if dialog == @dialog && dialog.visible? && !@ready }
    end

    private

    def answer(dialog, id, name, payload)
      @ready = true
      raise Notice, 'Atualize o plugin para usar esta função.' unless ACTIONS.include?(name)
      data = JSON.parse(payload.to_s.empty? ? '{}' : payload)
      result = send("do_#{name}", data) { |late| reply(dialog, id, late) }
      reply(dialog, id, result) unless result == :later
    rescue Notice => notice
      reply(dialog, id, { error: notice.message })
    rescue StandardError => error
      puts "RenderAI: #{error.class}: #{error.message}\n#{error.backtrace.first(5).join("\n")}"
      reply(dialog, id, { error: 'O SketchUp não conseguiu fazer isso. Tente de novo.' })
    end

    def reply(dialog, id, result)
      return unless dialog.visible?
      dialog.execute_script("window.renderaiReply(#{JSON.generate([id.to_i, result])})")
    end

    def model
      Sketchup.active_model || raise(Notice, 'Abra um modelo no SketchUp.')
    end

    def ratio(data)
      RATIOS[data['aspect']] || raise(Notice, 'Enquadramento inválido.')
    end

    # ---- Modelo ----

    def do_model(_data)
      title = model.title.to_s.empty? ? 'Modelo sem nome' : model.title
      { title: title, scenes: model.pages.map(&:name), warnings: warnings }
    end

    def warnings
      camera = model.active_view.camera
      options = model.rendering_options
      list = []
      list << 'perspectiva' unless camera.perspective?
      list << 'inclinada' if camera.perspective? && camera.direction.z.abs > 0.02 && camera.direction.z.abs < 0.5
      list << 'aberta' if camera.perspective? && tall_fov(camera) > 70
      list << 'raiox' if options['ModelTransparency']
      list << 'texturas' unless options['RenderMode'] == 2 && options['Texture']
      list << 'nevoa' if options['DisplayFog']
      list
    end

    def do_fix(data)
      view = model.active_view
      options = model.rendering_options
      case data['warning']
      when 'perspectiva' then view.camera.perspective = true
      when 'inclinada' then level(view)
      when 'aberta' then frame_camera(view.camera, view.camera.aspect_ratio, 55)
      when 'raiox' then options['ModelTransparency'] = false
      when 'nevoa' then options['DisplayFog'] = false
      when 'texturas'
        options['RenderMode'] = 2
        options['Texture'] = true
      end
      view.invalidate
      { warnings: warnings }
    end

    # ---- Captura ----

    def do_capture(data)
      value = ratio(data)
      return shoot(value) if data['scene'].nil?
      page = model.pages[data['scene'].to_i]
      raise Notice, 'Essa cena não existe mais. Atualize a lista de cenas.' unless page
      on_scene(page) { shoot(value) }
    end

    # Vai até a cena, captura e devolve a tela como estava.
    def on_scene(page)
      view = model.active_view
      pages = model.pages
      transitions = model.options['PageOptions']
      animated = transitions['ShowTransition']
      before = pages.selected_page
      camera = copy_camera(view.camera)
      tags = model.layers.map { |layer| [layer, layer.visible?] }
      transitions['ShowTransition'] = false
      pages.selected_page = page
      view.camera = copy_camera(page.camera) if page.use_camera?
      yield
    ensure
      if camera
        pages.selected_page = before if before
        tags.each { |layer, visible| layer.visible = visible if layer.valid? && layer.visible? != visible }
        view.camera = camera
        transitions['ShowTransition'] = animated
      end
    end

    def copy_camera(camera)
      copy = Sketchup::Camera.new(camera.eye, camera.target, camera.up, camera.perspective?)
      camera.perspective? ? copy.fov = camera.fov : copy.height = camera.height
      copy.aspect_ratio = camera.aspect_ratio
      copy
    end

    def shoot(value)
      view = model.active_view
      options = model.rendering_options
      camera = view.camera
      frame = camera.aspect_ratio
      tall = tall_fov(camera)
      guides = options['HideConstructionGeometry']
      selected = model.selection.to_a
      width, height = value >= 1 ? [MAX_SIDE, (MAX_SIDE / value).round] : [(MAX_SIDE * value).round, MAX_SIDE]
      # Seleção azul e linhas-guia não fazem parte do projeto.
      model.selection.clear
      options['HideConstructionGeometry'] = true
      # Sem proporção fixa, a captura mantém a altura da tela e corta ou abre os lados.
      frame_camera(camera, 0.0, tall)
      { image: Base64.strict_encode64(write_image(view, width, height)), width: width, height: height, warnings: warnings }
    ensure
      if selected
        frame_camera(camera, frame, tall)
        options['HideConstructionGeometry'] = guides
        model.selection.add(selected) unless selected.empty?
      end
    end

    def write_image(view, width, height)
      folder = Dir.mktmpdir('renderai')
      file = File.join(folder, 'vista.jpg')
      [0.92, 0.8, 0.65, 0.5].each do |quality|
        done = view.write_image(filename: file, width: width, height: height, antialias: true, compression: quality)
        raise Notice, 'O SketchUp não conseguiu capturar a vista.' unless done && File.size?(file)
        break if File.size(file) <= MAX_BYTES
      end
      File.binread(file)
    ensure
      FileUtils.remove_entry(folder) if folder && File.directory?(folder)
    end

    # ---- Câmera ----

    # Faixas na tela mostram o que entra na imagem.
    def do_frame(data)
      view = model.active_view
      @framed = data['aspect'] ? model : nil
      frame_camera(view.camera, data['aspect'] ? ratio(data) : 0.0)
      view.invalidate
      {}
    end

    # Com proporção fixa, o SketchUp mede o campo de visão pela largura, e a tela daria um zoom.
    # Estas duas contas mantêm sempre a mesma altura de cena.
    def tall_fov(camera)
      return nil unless camera.perspective?
      return camera.fov if camera.aspect_ratio.zero? || camera.fov_is_height?
      2 * Math.atan(Math.tan(camera.fov.degrees / 2) / camera.aspect_ratio).radians
    end

    def frame_camera(camera, aspect, tall = tall_fov(camera))
      camera.aspect_ratio = aspect
      return unless tall
      wide = 2 * Math.atan(Math.tan(tall.degrees / 2) * aspect).radians
      camera.fov = aspect.zero? || camera.fov_is_height? ? tall : [wide, 120].min
    end

    def reset_frame
      return unless @framed && @framed == Sketchup.active_model
      frame_camera(@framed.active_view.camera, 0.0)
      @framed.active_view.invalidate
      @framed = nil
    end

    def do_level(_data)
      level(model.active_view)
      { warnings: warnings }
    end

    # Olhar na horizontal deixa as paredes retas na imagem.
    def level(view, eye = view.camera.eye)
      camera = view.camera
      direction = camera.direction
      # Vista de cima não tem para onde olhar: usa a parte de cima da tela como frente.
      direction = camera.up if direction.parallel?(Z_AXIS)
      flat = Geom::Vector3d.new(direction.x, direction.y, 0)
      flat.length = [camera.eye.distance(camera.target), 1.m].max
      camera.set(eye, eye.offset(flat), Z_AXIS)
      view.invalidate
    end

    def do_eye(_data)
      view = model.active_view
      view.camera.perspective = true
      eye = view.camera.eye
      hit = model.raytest([eye, Z_AXIS.reverse])
      floor = hit ? hit[0].z : 0
      level(view, Geom::Point3d.new(eye.x, eye.y, floor + EYE_HEIGHT.m))
      { warnings: warnings }
    end

    # ---- Arquivos e site ----

    def do_save(data, &late)
      url = data['url'].to_s
      raise Notice, 'Endereço de imagem inválido.' unless url.start_with?(FILES)
      name = data['name'].to_s.gsub(%r{[\\/:*?"<>|\x00-\x1f]}, '-')
      path = UI.savepanel('Salvar render', model.path.empty? ? nil : File.dirname(model.path), name)
      return { saved: nil } unless path
      path += File.extname(name) if File.extname(path).empty?
      @download = Sketchup::Http::Request.new(url, Sketchup::Http::GET)
      @download.start do |_request, response|
        late.call(response.status_code == 200 ? write_file(path, response.body) : { error: 'Não foi possível baixar o render. Tente de novo.' })
      end
      :later
    end

    def write_file(path, bytes)
      File.binwrite(path, bytes)
      { saved: File.basename(path) }
    rescue SystemCallError
      { error: 'Não foi possível salvar nessa pasta. Escolha outra.' }
    end

    def do_open(data)
      path = data['path'].to_s
      raise Notice, 'Página inválida.' unless path.match?(%r{\A/[\w\-/?=&.]*\z}) && !path.start_with?('//')
      UI.openURL(SITE + path)
      {}
    end
  end

  OFFLINE = <<~HTML.freeze
    <!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <body style="margin:0;padding:48px 28px;background:#ebebe8;color:#121211;font:16px/1.5 'Segoe UI',system-ui,sans-serif">
    <h1 style="font-size:22px;margin:0 0 8px">O painel não abriu</h1>
    <p style="margin:0;color:#595956">Confira a sua internet, feche esta janela e clique de novo no botão RenderAI.</p></body></html>
  HTML

  unless file_loaded?(__FILE__)
    command = UI::Command.new('RenderAI') { show }
    command.tooltip = 'RenderAI'
    command.status_bar_text = 'Abre o painel do RenderAI para gerar renders da vista atual.'
    command.small_icon = File.join(__dir__, 'icone-24.png')
    command.large_icon = File.join(__dir__, 'icone-32.png')
    UI.menu('Extensions').add_item(command)
    toolbar = UI::Toolbar.new('RenderAI')
    toolbar.add_item(command)
    toolbar.get_last_state == TB_NEVER_SHOWN ? toolbar.show : toolbar.restore
    file_loaded(__FILE__)
  end
end
