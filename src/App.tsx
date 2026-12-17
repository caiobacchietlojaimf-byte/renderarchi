import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession } from './lib/useSession'
import Auth from './pages/Auth'
import Home from './pages/Home'

const Shell = lazy(() => import('./studio/Shell'))
const Start = lazy(() => import('./studio/Start'))
const NewRender = lazy(() => import('./studio/NewRender'))
const Batch = lazy(() => import('./studio/Batch'))
const Video = lazy(() => import('./studio/Video'))
const Library = lazy(() => import('./studio/Library'))
const ImagePage = lazy(() => import('./studio/ImagePage'))
const Projects = lazy(() => import('./studio/Projects'))
const ProjectPage = lazy(() => import('./studio/Projects').then((module) => ({ default: module.ProjectPage })))
const Plans = lazy(() => import('./studio/Plans'))
const Checkout = lazy(() => import('./studio/Checkout'))
const AdminPanel = lazy(() => import('./studio/admin/Admin'))
const Plugin = lazy(() => import('./studio/Plugin'))
const Settings = lazy(() => import('./studio/Settings'))

// Porta de entrada do site: quem não tem conta cria uma, quem tem vai direto gerar.
function Enter() {
  const session = useSession()
  if (session === undefined) return null
  return <Navigate to={session ? '/app/render' : '/auth?modo=criar'} replace />
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <Suspense>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/upload" element={<Enter />} />
        <Route path="/app" element={<Shell />}>
          <Route index element={<Start />} />
          <Route path="render" element={<NewRender />} />
          <Route path="massa" element={<Batch />} />
          <Route path="video" element={<Video />} />
          <Route path="biblioteca" element={<Library />} />
          <Route path="imagem/:id" element={<ImagePage />} />
          <Route path="projetos" element={<Projects />} />
          <Route path="projetos/:id" element={<ProjectPage />} />
          <Route path="plugin" element={<Plugin />} />
          <Route path="planos" element={<Plans />} />
          <Route path="pagamento/:plan" element={<Checkout />} />
          <Route path="admin/:area?" element={<AdminPanel />} />
          <Route path="conta" element={<Navigate to="/app/configuracoes" replace />} />
          <Route path="configuracoes/:area?" element={<Settings />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
