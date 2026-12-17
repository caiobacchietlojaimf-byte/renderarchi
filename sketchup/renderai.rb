# RenderAI para SketchUp: registra a extensão. O código fica em renderai/main.rb.
require 'sketchup.rb'
require 'extensions.rb'

module RenderAIStudio
  VERSION = '1.0.0'.freeze

  unless file_loaded?(__FILE__)
    extension = SketchupExtension.new('RenderAI', File.join(__dir__, 'renderai', 'main'))
    extension.version = VERSION
    extension.creator = 'RenderAI'
    extension.copyright = '2026 RenderAI'
    extension.description = 'Transforma a vista do modelo em render fotorrealista, com a conta e os créditos do site RenderAI.'
    Sketchup.register_extension(extension, true)
    file_loaded(__FILE__)
  end
end
