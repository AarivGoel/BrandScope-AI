export default function AboutSection() {
  return (
    <section id="about" className="py-24 px-6 lg:px-12 bg-white border-y border-border">
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-16 items-center">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">About the Project</div>
          <h2 className="font-display text-4xl font-bold mb-6 leading-tight">Closing the gap between brand strategy and execution</h2>
          <p className="text-muted leading-relaxed mb-4">
            BrandScope AI addresses a critical gap in digital marketing: no single system combines brand communication analysis and advertisement performance optimization under one roof.
          </p>
          <p className="text-muted leading-relaxed mb-4">
            81% of companies regularly publish content that breaks their own brand standards (Lucidpress, 2019). Getting it right is tied to a 23–33% revenue increase.
          </p>
          <p className="text-muted leading-relaxed">
            Built as a Capstone Project at Thapar Institute of Engineering and Technology, BrandScope AI unifies documented problems with documented costs into one integrated system.
          </p>
        </div>
        <div className="bg-beige rounded-2xl p-8 border border-border grid grid-cols-2 gap-4">
          {[
            { n: '81%', l: 'Companies break brand standards' },
            { n: '33%', l: 'Revenue increase from consistency' },
            { n: '2', l: 'Integrated modules' },
            { n: '5', l: 'Team members' },
          ].map((s, i) => (
            <div key={i} className="bg-white rounded-xl p-5 border border-border">
              <div className="text-3xl font-bold gradient-text">{s.n}</div>
              <div className="text-xs text-muted mt-1">{s.l}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
