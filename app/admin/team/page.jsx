'use client'

import { Mail, ShieldCheck, Info } from 'lucide-react'
import { useAdmin } from '@/components/admin/AdminShell'
import { PageHeader, Panel } from '@/components/admin/ui'

const TEAM = ['Aariv Goel', 'Avneet Kaur', 'Manavjot Singh', 'Yatin Arora', 'Aashray Mahajan']

const initials = (name) => name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase()

export default function AdminTeamPage() {
  const { admin } = useAdmin()

  return (
    <>
      <PageHeader eyebrow="Admin Team" title="Project administrators" description="The BrandScope AI team members with access to this console." />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
          {TEAM.map(name => (
            <div key={name} className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-coral/10 text-coral-dark font-bold flex items-center justify-center">{initials(name)}</div>
              <div>
                <div className="font-semibold">{name}</div>
                <div className="text-xs text-muted">Administrator · full access</div>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-6">
          <Panel title="Shared admin account">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-beige">
              <Mail className="w-4 h-4 text-coral" />
              <span className="text-sm font-medium break-all">{admin?.email}</span>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              <li className="flex gap-2"><ShieldCheck className="w-4 h-4 text-coral shrink-0 mt-0.5" />All five members sign in with this one account and see the same platform-wide data with identical permissions.</li>
              <li className="flex gap-2"><ShieldCheck className="w-4 h-4 text-coral shrink-0 mt-0.5" />The account is created by the server-side seed script; there is no public admin registration.</li>
            </ul>
          </Panel>
          <Panel>
            <div className="flex gap-2 text-sm text-muted">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <p>Because the login is shared, admin sessions and actions cannot be attributed to an individual team member.</p>
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
