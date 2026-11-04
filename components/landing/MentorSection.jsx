import { GraduationCap } from 'lucide-react'

const MENTORS = [
  {
    name: 'Dr Seema Bawa',
    designation: 'Professor',
    department: 'Computer Science & Engineering Department (CSED)',
    role: 'Mentor',
    description: 'Guiding the team through the development of AI-powered brand analytics and ensuring academic rigor in the project methodology.',
  },
  {
    name: 'Dr Harpreet Vohra',
    designation: 'Associate Professor',
    department: 'Electronics & Computer Engineering Department (ECED)',
    role: 'Co-Mentor',
    description: 'Providing expertise in machine learning model selection, data pipeline architecture, and performance optimization strategies.',
  },
]

export default function MentorSection() {
  return (
    <section id="mentor" className="py-24 px-6 lg:px-12 bg-white border-y border-border">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">Mentorship</div>
          <h2 className="font-display text-4xl font-bold">Guided by Experts</h2>
          <p className="text-muted mt-3 max-w-lg mx-auto">Our project is mentored by experienced faculty members who bring deep domain knowledge.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {MENTORS.map((m, i) => (
            <div key={i} className="bg-beige rounded-2xl p-8 border border-border card-hover">
              <div className="flex items-start gap-5">
                <div className="w-16 h-16 rounded-full bg-coral/10 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-8 h-8 text-coral" />
                </div>
                <div>
                  <h4 className="font-bold text-lg">{m.name}</h4>
                  <div className="text-sm text-coral font-semibold mt-1">{m.designation}</div>
                  <div className="text-xs text-muted mt-0.5">{m.department}</div>
                  <div className="inline-block mt-2 px-3 py-1 rounded-full bg-coral/10 text-coral text-xs font-semibold">
                    {m.role}
                  </div>
                  <p className="text-sm text-muted mt-3 leading-relaxed">{m.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
