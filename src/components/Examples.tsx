import { motion } from 'framer-motion'

const examples = [
  {
    before: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=600&h=400&fit=crop',
    after: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600&h=400&fit=crop',
    label: 'Residência Moderna',
  },
  {
    before: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=600&h=400&fit=crop',
    after: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600&h=400&fit=crop',
    label: 'Interior Luxo',
  },
  {
    before: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?w=600&h=400&fit=crop',
    after: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=600&h=400&fit=crop',
    label: 'Fachada Comercial',
  },
]

export default function Examples() {
  return (
    <section id="exemplos" className="py-32 relative">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-20">
          <span className="text-xs uppercase tracking-[0.2em] text-brand-400 mb-4 block">
            Portfolio
          </span>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Resultados reais
          </h2>
          <p className="text-white/40 max-w-lg mx-auto">
            Veja a transformação de projetos reais com nossa tecnologia
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {examples.map((ex, i) => (
            <motion.div
              key={i}
              className="group relative rounded-2xl overflow-hidden bg-white/[0.02] border border-white/5 hover:border-brand-500/20 transition-all duration-500"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <img
                  src={ex.before}
                  alt="Antes"
                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700 group-hover:opacity-0"
                />
                <img
                  src={ex.after}
                  alt="Depois"
                  className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100"
                />
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm text-xs text-white/80 group-hover:opacity-0 transition-opacity">
                  Antes
                </div>
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-brand-500/80 backdrop-blur-sm text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  Depois
                </div>
              </div>
              <div className="p-5">
                <h3 className="text-white font-medium">{ex.label}</h3>
                <p className="text-white/30 text-sm mt-1">Passe o mouse para ver o resultado</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
