const API_BASE = 'https://api.videoapi.com.br'

function getApiKey(): string {
  const key = import.meta.env.VITE_VIDEOAPI_KEY
  if (!key || key === 'SUA_CHAVE_AQUI') {
    throw new Error('Configure sua chave da VideoAPI no arquivo .env')
  }
  return key
}

export interface RenderRequest {
  prompt: string
  imageBase64: string
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
  aspectRatio?: string
}

export interface RenderResponse {
  id: string
  status: 'queued' | 'processing' | 'done' | 'failed'
  url?: string
  download_url?: string
  error?: string
}

export async function createRender(req: RenderRequest): Promise<RenderResponse> {
  const res = await fetch(`${API_BASE}/v1/images`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify({
      prompt: req.prompt,
      aspect_ratio: req.aspectRatio || '16:9',
      images: [
        {
          mime_type: req.mimeType,
          data_base64: req.imageBase64,
        },
      ],
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Erro desconhecido' }))
    throw new Error(err.error || `Erro ${res.status}`)
  }

  return res.json()
}

export async function pollRenderStatus(id: string): Promise<RenderResponse> {
  const res = await fetch(`${API_BASE}/v1/images/${id}`, {
    headers: {
      'Authorization': `Bearer ${getApiKey()}`,
    },
  })

  if (!res.ok) {
    throw new Error(`Erro ao verificar status: ${res.status}`)
  }

  return res.json()
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      const base64 = result.split(',')[1]
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
