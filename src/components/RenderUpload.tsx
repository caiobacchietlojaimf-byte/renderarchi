import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  Image as ImageIcon,
  Loader2,
  Download,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { createRender, pollRenderStatus, fileToBase64, type RenderResponse } from '../lib/videoapi'
import { supabase } from '../lib/supabase'

const STYLE_OPTIONS = [
  { id: 'realista', label: 'Fotorrealista', prompt: 'photorealistic architectural render, professional photography, natural lighting, high quality, 8k resolution' },
  { id: 'noturno', label: 'Noturno', prompt: 'photorealistic architectural render at night, dramatic lighting, warm interior glow, professional photography, high quality' },
  { id: 'entardecer', label: 'Entardecer', prompt: 'photorealistic architectural render at golden hour sunset, warm golden lighting, professional photography, high quality' },
  { id: 'minimalista', label: 'Minimalista', prompt: 'photorealistic minimalist architectural render, clean lines, neutral tones, natural light, professional photography' },
  { id: 'luxo', label: 'Interior Luxo', prompt: 'photorealistic luxury interior design render, high-end materials, elegant lighting, professional photography, 8k' },
  { id: 'paisagismo', label: 'Paisagismo', prompt: 'photorealistic architectural render with lush landscaping, garden design, natural environment, professional photography' },
]

const ASPECT_RATIOS = [
  { id: '16:9', label: '16:9' },
  { id: '4:3', label: '4:3' },
  { id: '1:1', label: '1:1' },
  { id: '9:16', label: '9:16' },
  { id: '3:4', label: '3:4' },
]

type Status = 'idle' | 'uploading' | 'processing' | 'done' | 'error'

export default function RenderUpload() {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [style, setStyle] = useState(STYLE_OPTIONS[0])
  const [ratio, setRatio] = useState('16:9')
  const [customPrompt, setCustomPrompt] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((accepted: File[]) => {
    const f = accepted[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setResult(null)
    setError(null)
    setStatus('idle')
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    maxFiles: 1,
    maxSize: 8 * 1024 * 1024,
  })

  const handleRender = async () => {
    if (!file) return

    setStatus('uploading')
    setProgress(10)
    setError(null)

    try {
      const base64 = await fileToBase64(file)
      const mime = file.type as 'image/png' | 'image/jpeg' | 'image/webp'

      setStatus('processing')
      setProgress(25)

      const prompt = customPrompt
        ? `${customPrompt}. ${style.prompt}`
        : `Transform this architectural sketch/model into a ${style.prompt}`

      const renderRes = await createRender({
        prompt,
        imageBase64: base64,
        mimeType: mime,
        aspectRatio: ratio,
      })

      let attempts = 0
      const maxAttempts = 120

      const poll = async (): Promise<RenderResponse> => {
        const statusRes = await pollRenderStatus(renderRes.id)

        if (statusRes.status === 'done') {
          return statusRes
        }
        if (statusRes.status === 'failed') {
          throw new Error(statusRes.error || 'Falha no processamento')
        }

        attempts++
        if (attempts >= maxAttempts) {
          throw new Error('Tempo limite excedido')
        }

        setProgress(Math.min(90, 25 + (attempts / maxAttempts) * 65))
        await new Promise((r) => setTimeout(r, 5000))
        return poll()
      }

      const finalRes = await poll()

      if (finalRes.url) {
        setResult(finalRes.url)
        setStatus('done')
        setProgress(100)

        try {
          await supabase.from('renders').insert({
            original_filename: file.name,
            style: style.id,
            prompt: prompt,
            result_url: finalRes.url,
            aspect_ratio: ratio,
          })
        } catch {
          // non-critical
        }
      }
    } catch (err: unknown) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'Erro desconhecido')
    }
  }

  const reset = () => {
    setFile(null)
    setPreview(null)
    setResult(null)
    setError(null)
    setStatus('idle')
    setProgress(0)
    setCustomPrompt('')
  }

  return (
    <section id="render" className="py-32 relative">
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-brand-500/5 rounded-full blur-[150px]" />
      </div>

      <div className="max-w-4xl mx-auto px-6 relative z-10">
        <div className="text-center mb-16">
          <span className="text-xs uppercase tracking-[0.2em] text-brand-400 mb-4 block">
            Render
          </span>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Crie seu render
          </h2>
          <p className="text-white/40 max-w-lg mx-auto">
            Faça upload do seu projeto e deixe a IA trabalhar
          </p>
        </div>

        <div className="rounded-3xl bg-white/[0.02] border border-white/5 p-8 md:p-10">
          {/* Upload area */}
          <AnimatePresence mode="wait">
            {!preview ? (
              <motion.div
                key="dropzone"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div
                  {...getRootProps()}
                  className={`
                    relative border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-300
                    ${isDragActive
                      ? 'border-brand-400 bg-brand-500/5'
                      : 'border-white/10 hover:border-white/20 hover:bg-white/[0.02]'
                    }
                  `}
                >
                  <input {...getInputProps()} />
                  <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-6">
                    <Upload className="w-7 h-7 text-white/30" />
                  </div>
                  <p className="text-white/70 font-medium mb-2">
                    Arraste sua imagem aqui
                  </p>
                  <p className="text-white/30 text-sm">
                    ou clique para selecionar · PNG, JPG, WEBP · máx 8MB
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="preview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-8"
              >
                {/* Image preview */}
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="relative rounded-xl overflow-hidden bg-white/5">
                    <img
                      src={preview}
                      alt="Original"
                      className="w-full aspect-video object-cover"
                    />
                    <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur text-xs text-white/80">
                      Original
                    </div>
                    <button
                      onClick={reset}
                      className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 backdrop-blur text-white/60 hover:text-white transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="relative rounded-xl overflow-hidden bg-white/5 flex items-center justify-center">
                    {result ? (
                      <>
                        <img
                          src={result}
                          alt="Render"
                          className="w-full aspect-video object-cover"
                        />
                        <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-brand-500/80 backdrop-blur text-xs text-white">
                          Render IA
                        </div>
                      </>
                    ) : (
                      <div className="text-center p-8">
                        <ImageIcon className="w-10 h-10 text-white/10 mx-auto mb-3" />
                        <p className="text-white/20 text-sm">
                          O render aparecerá aqui
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Style selection */}
                <div>
                  <label className="text-sm text-white/50 mb-3 block">Estilo do render</label>
                  <div className="flex flex-wrap gap-2">
                    {STYLE_OPTIONS.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setStyle(s)}
                        className={`px-4 py-2 rounded-full text-sm transition-all ${
                          style.id === s.id
                            ? 'bg-brand-500 text-white'
                            : 'bg-white/5 text-white/40 hover:text-white/60 hover:bg-white/10'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aspect ratio */}
                <div>
                  <label className="text-sm text-white/50 mb-3 block">Proporção</label>
                  <div className="flex gap-2">
                    {ASPECT_RATIOS.map((ar) => (
                      <button
                        key={ar.id}
                        onClick={() => setRatio(ar.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-mono transition-all ${
                          ratio === ar.id
                            ? 'bg-brand-500 text-white'
                            : 'bg-white/5 text-white/40 hover:text-white/60'
                        }`}
                      >
                        {ar.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom prompt */}
                <div>
                  <label className="text-sm text-white/50 mb-3 block">
                    Descrição adicional <span className="text-white/20">(opcional)</span>
                  </label>
                  <textarea
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="Ex: Casa moderna com piscina, iluminação quente, vegetação tropical..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 text-sm resize-none h-20 focus:outline-none focus:border-brand-500/50 transition-colors"
                  />
                </div>

                {/* Progress bar */}
                {(status === 'uploading' || status === 'processing') && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-white/40">
                      <span>
                        {status === 'uploading' ? 'Enviando...' : 'Processando com IA...'}
                      </span>
                      <span>{Math.round(progress)}%</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-brand-500 to-brand-400 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  </div>
                )}

                {/* Error */}
                {error && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    {error}
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-3">
                  {status === 'done' ? (
                    <>
                      <a
                        href={result || '#'}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-500 text-white font-medium hover:bg-brand-400 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Baixar render
                      </a>
                      <button
                        onClick={reset}
                        className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Novo
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={handleRender}
                      disabled={status === 'uploading' || status === 'processing'}
                      className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-500 text-white font-medium hover:bg-brand-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {status === 'uploading' || status === 'processing' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Processando...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          Gerar render
                        </>
                      )}
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
