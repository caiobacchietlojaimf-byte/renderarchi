import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Auth from './pages/Auth'
import Home from './pages/Home'
import Studio from './pages/Studio'

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/upload" element={<Studio />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
