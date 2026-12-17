import { Sparkles } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="border-t border-white/5 py-12">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-sm font-semibold text-white/60">
              Render<span className="text-brand-400">Archi</span>
            </span>
          </div>

          <div className="flex items-center gap-8">
            <a href="#como-funciona" className="text-xs text-white/30 hover:text-white/60 transition-colors">
              Como funciona
            </a>
            <a href="#exemplos" className="text-xs text-white/30 hover:text-white/60 transition-colors">
              Exemplos
            </a>
            <a href="#precos" className="text-xs text-white/30 hover:text-white/60 transition-colors">
              Preços
            </a>
          </div>

          <p className="text-xs text-white/20">
            &copy; {new Date().getFullYear()} RenderArchi. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </footer>
  )
}
