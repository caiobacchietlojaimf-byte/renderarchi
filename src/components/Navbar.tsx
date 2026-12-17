import { useState } from 'react'
import { Menu, X, Sparkles } from 'lucide-react'

export default function Navbar() {
  const [open, setOpen] = useState(false)

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-white">
            Render<span className="text-brand-400">Archi</span>
          </span>
        </a>

        <div className="hidden md:flex items-center gap-8">
          <a href="#como-funciona" className="text-sm text-white/50 hover:text-white transition-colors">
            Como funciona
          </a>
          <a href="#exemplos" className="text-sm text-white/50 hover:text-white transition-colors">
            Exemplos
          </a>
          <a href="#precos" className="text-sm text-white/50 hover:text-white transition-colors">
            Preços
          </a>
          <a
            href="#render"
            className="text-sm font-medium px-5 py-2 rounded-full bg-brand-500 text-white hover:bg-brand-400 transition-colors"
          >
            Começar agora
          </a>
        </div>

        <button className="md:hidden text-white/70" onClick={() => setOpen(!open)}>
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden bg-[#0a0a0a]/95 backdrop-blur-xl border-b border-white/5 px-6 pb-6 space-y-4">
          <a href="#como-funciona" className="block text-sm text-white/60 hover:text-white" onClick={() => setOpen(false)}>
            Como funciona
          </a>
          <a href="#exemplos" className="block text-sm text-white/60 hover:text-white" onClick={() => setOpen(false)}>
            Exemplos
          </a>
          <a href="#precos" className="block text-sm text-white/60 hover:text-white" onClick={() => setOpen(false)}>
            Preços
          </a>
          <a
            href="#render"
            className="block text-center text-sm font-medium px-5 py-2.5 rounded-full bg-brand-500 text-white"
            onClick={() => setOpen(false)}
          >
            Começar agora
          </a>
        </div>
      )}
    </nav>
  )
}
