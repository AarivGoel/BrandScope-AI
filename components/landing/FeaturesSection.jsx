import { Target, TrendingUp, ShieldCheck, BarChart3, Palette, Zap } from 'lucide-react'

const features = [
  {
    icon: <Palette className="w-6 h-6" />,
    title: 'Brand Consistency Analysis',
    desc: 'Upload reference assets and get detailed visual consistency scoring across typography, colors, layout, and placement.',
    color: 'coral',
  },
  {
    icon: <TrendingUp className="w-6 h-6" />,
    title: 'CTR Strategy Analyzer',
    desc: 'Predict high-performing content and optimize campaigns. Platform recommendations driven by the CatBoost v5 model.',
    color: 'charcoal',
  },
  {
    icon: <BarChart3 className="w-6 h-6" />,
    title: 'Platform Comparison',
    desc: 'Compare performance across Instagram, Facebook, Google Display, and LinkedIn with detailed visual breakdowns.',
    color: 'green',
  },
  {
    icon: <Target className="w-6 h-6" />,
    title: 'Smart Recommendations',
    desc: 'AI-generated strategic recommendations based on your campaign goals, budget, and brand assets.',
    color: 'coral',
  },
  {
    icon: <Zap className="w-6 h-6" />,
    title: 'Real-time Analytics',
    desc: 'Interactive dashboards with radar charts, gauges, and breakdown cards for instant insights.',
    color: 'charcoal',
  },
  {
    icon: <ShieldCheck className="w-6 h-6" />,
    title: 'Multi-user Support',
    desc: 'Role-based access for teams. Multiple users can manage campaigns and brand assets from one platform.',
    color: 'green',
  },
]

const colorMap = {
  coral: 'bg-coral/10 text-coral',
  charcoal: 'bg-charcoal/8 text-charcoal',
  green: 'bg-green/10 text-green',
}

export default function FeaturesSection() {
  return (
    <section id="features" className="py-24 px-6 lg:px-12">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">Features</div>
          <h2 className="font-display text-4xl md:text-5xl font-bold mb-4">Everything you need to optimize your brand</h2>
          <p className="text-muted max-w-xl mx-auto">Powerful tools designed for modern marketing teams.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {features.map((f, i) => (
            <div key={i} className="bg-white rounded-2xl p-8 border border-border card-hover relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-coral opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className={`w-12 h-12 rounded-xl ${colorMap[f.color]} flex items-center justify-center mb-5`}>
                {f.icon}
              </div>
              <h3 className="font-bold text-lg mb-3">{f.title}</h3>
              <p className="text-muted text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
