import { Upload, Wand2, Download } from 'lucide-react'
import { motion } from 'framer-motion'

const steps = [
  {
    icon: Upload,
    title: 'Faça upload',
    desc: 'Envie seu projeto em qualquer formato: SketchUp, CAD, foto ou screenshot.',
  },
  {
    icon: Wand2,
    title: 'IA processa',
    desc: 'Nossa IA analisa seu projeto e gera um render fotorrealista em alta resolução.',
  },
  {
    icon: Download,
    title: 'Baixe o resultado',
    desc: 'Receba seu render profissional pronto para apresentação ao cliente.',
  },
]

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="py-32 relative">
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-20">
          <span className="text-xs uppercase tracking-[0.2em] text-brand-400 mb-4 block">
            Processo
          </span>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Como funciona
          </h2>
          <p className="text-white/40 max-w-lg mx-auto">
            Três passos simples para transformar seus projetos
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {steps.map((step, i) => (
            <motion.div
              key={i}
              className="relative group"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
            >
              <div className="p-8 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-brand-500/20 transition-all duration-500 hover:bg-white/[0.04]">
                <div className="w-14 h-14 rounded-xl bg-brand-500/10 flex items-center justify-center mb-6">
                  <step.icon className="w-6 h-6 text-brand-400" />
                </div>
                <div className="text-sm text-brand-400/60 font-mono mb-2">0{i + 1}</div>
                <h3 className="text-xl font-semibold text-white mb-3">{step.title}</h3>
                <p className="text-white/40 leading-relaxed text-sm">{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
