import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="py-8 px-6 lg:px-12 border-t border-border">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="text-sm text-muted">
          © 2026 BrandScope AI — Thapar Institute of Engineering and Technology
        </div>
        <div className="flex gap-6 text-sm text-muted">
          <Link href="/#about" className="hover:text-charcoal transition-colors">About</Link>
          <Link href="/#team" className="hover:text-charcoal transition-colors">Team</Link>
          <Link href="/contact" className="hover:text-charcoal transition-colors">Contact</Link>
        </div>
        <div className="text-sm text-muted">
          BE Capstone Project — CSED
        </div>
      </div>
    </footer>
  )
}
