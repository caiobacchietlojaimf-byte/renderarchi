import { ArrowDown, Zap } from 'lucide-react'
import { motion } from 'framer-motion'

export default function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      {/* Background gradient */}
      <div className="absolute inset-0">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-brand-500/8 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 mb-8">
            <Zap className="w-3.5 h-3.5 text-brand-400" />
            <span className="text-xs text-white/60 tracking-wide uppercase">
              IA de última geração para arquitetura
            </span>
          </div>
        </motion.div>

        <motion.h1
          className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight leading-[0.9] mb-6"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
        >
          <span className="text-white">Transforme seus</span>
          <br />
          <span className="bg-gradient-to-r from-brand-300 via-brand-400 to-brand-500 bg-clip-text text-transparent">
            projetos em renders
          </span>
          <br />
          <span className="text-white">fotorrealistas</span>
        </motion.h1>

        <motion.p
          className="text-lg md:text-xl text-white/40 max-w-2xl mx-auto mb-10 leading-relaxed"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          Faça upload do seu projeto em SketchUp, AutoCAD ou qualquer ferramenta
          e receba renders profissionais em minutos com inteligência artificial.
        </motion.p>

        <motion.div
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <a
            href="#render"
            className="group px-8 py-3.5 rounded-full bg-brand-500 text-white font-medium hover:bg-brand-400 transition-all hover:shadow-[0_0_30px_rgba(176,118,64,0.3)]"
          >
            Criar render agora
          </a>
          <a
            href="#como-funciona"
            className="px-8 py-3.5 rounded-full border border-white/10 text-white/60 font-medium hover:border-white/20 hover:text-white transition-all"
          >
            Saiba mais
          </a>
        </motion.div>

        <motion.div
          className="mt-20"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          <a href="#como-funciona" className="inline-flex flex-col items-center gap-2 text-white/20 hover:text-white/40 transition-colors">
            <span className="text-xs uppercase tracking-widest">Descubra</span>
            <ArrowDown className="w-4 h-4 animate-bounce" />
          </a>
        </motion.div>
      </div>
    </section>
  )
}
