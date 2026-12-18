import { ImageUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { readPrint, type Print } from '../lib/print'

const MB = 1024 * 1024

export default function Dropzone({ onPrint, className = '', what = 'o print' }: { onPrint: (print: Print) => void; className?: string; what?: string }) {
  const [error, setError] = useState('')

  const accept = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      onPrint(await readPrint(file))
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (file) void accept(file)
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  })

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/webp': ['.webp'] },
    maxSize: 20 * MB,
    multiple: false,
    onDropAccepted: ([file]) => void accept(file),
    onDropRejected: () => setError('Envie uma única imagem PNG, JPG ou WEBP de até 20 MB.'),
  })

  return (
    <div>
      <div
        {...getRootProps({ role: 'button', 'aria-label': what === 'o print' ? 'Escolher o print do modelo' : `Escolher ${what}` })}
        className={`frame grid place-items-center rounded-2xl border border-dashed px-8 py-14 text-center transition-colors ${
          isDragActive ? 'border-clay bg-lift text-clay' : 'border-soft/50 bg-sheet text-ink hover:border-ink hover:bg-lift'
        } ${className}`}
      >
        <input {...getInputProps()} />
        <div>
          <ImageUp className="mx-auto size-9" strokeWidth={1.4} />
          <p className="mt-5 text-xl font-semibold text-ink">
            {isDragActive ? 'Solte para enviar' : `Arraste ${what} ou clique para escolher`}
          </p>
          <p className="mt-2 text-soft">Você também pode colar com Ctrl+V. PNG, JPG ou WEBP até 20 MB.</p>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 font-medium text-clay">{error}</p>}
    </div>
  )
}
