import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// Em produção a Vercel serve /api; aqui o servidor de desenvolvimento faz o mesmo papel.
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv('development', process.cwd(), ''))
      server.middlewares.use(async (req, res, next) => {
        const route = req.url?.match(/^\/api\/(renders?|account|admin|orders|syncpay|video)(?:\?|$)/)?.[1]
        if (!route) return next()
        const chunks: Uint8Array[] = []
        for await (const chunk of req) chunks.push(chunk as Uint8Array)
        const module = await server.ssrLoadModule(`/api/${route}.ts`)
        const handler = module[req.method ?? 'GET']
        if (!handler) {
          res.statusCode = 405
          return res.end()
        }
        const response: Response = await handler(
          new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers: { authorization: req.headers.authorization ?? '', 'x-syncpay-signature': String(req.headers['x-syncpay-signature'] ?? '') },
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }),
        )
        res.statusCode = response.status
        res.setHeader('Content-Type', 'application/json')
        res.end(await response.text())
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
  build: {
    // sketchup.html é o painel do plugin e roda no navegador embutido do SketchUp, que é mais antigo.
    target: ['chrome88', 'edge88', 'firefox90', 'safari15'],
    cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4'],
    rolldownOptions: { input: ['index.html', 'sketchup.html'] },
  },
})
