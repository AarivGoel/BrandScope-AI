'use client'

import { useState } from 'react'
import { Mail, Phone, MapPin, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function ContactSection() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [sent, setSent] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setSent(true)
    setTimeout(() => setSent(false), 3000)
    setForm({ name: '', email: '', subject: '', message: '' })
  }

  return (
    <section id="contact" className="py-24 px-6 lg:px-12">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-coral mb-3">Contact</div>
          <h2 className="font-display text-4xl font-bold">Get in touch with us</h2>
          <p className="text-muted mt-3 max-w-lg mx-auto">Have questions about BrandScope AI? Reach out to our team.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-12">
          {[
            { icon: <Mail className="w-5 h-5" />, label: 'Email', value: 'team@brandscope.ai' },
            { icon: <Phone className="w-5 h-5" />, label: 'Phone', value: '+91 1744-239-xxx' },
            { icon: <MapPin className="w-5 h-5" />, label: 'Institution', value: 'Thapar Institute, Patiala' },
          ].map((c, i) => (
            <div key={i} className="bg-white rounded-2xl p-6 border border-border">
              <div className="w-10 h-10 rounded-lg bg-coral/10 text-coral flex items-center justify-center mb-3">{c.icon}</div>
              <div className="font-semibold text-sm">{c.label}</div>
              <div className="text-muted text-sm mt-1">{c.value}</div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-8 border border-border max-w-2xl mx-auto">
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-sm font-semibold mb-1.5 block">Full Name</label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" required />
            </div>
            <div>
              <label className="text-sm font-semibold mb-1.5 block">Email Address</label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" required />
            </div>
          </div>
          <div className="mb-4">
            <label className="text-sm font-semibold mb-1.5 block">Subject</label>
            <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="What's this about?" />
          </div>
          <div className="mb-6">
            <label className="text-sm font-semibold mb-1.5 block">Message</label>
            <textarea
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Tell us more..."
              rows={4}
              className="flex w-full rounded-lg border border-border bg-white px-3 py-2 text-sm placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 resize-y min-h-[100px]"
            />
          </div>
          <Button type="submit" className="w-full bg-coral text-white hover:bg-coral-dark h-11">
            <Send className="w-4 h-4 mr-2" />
            {sent ? 'Message Sent!' : 'Send Message'}
          </Button>
        </form>
      </div>
    </section>
  )
}
