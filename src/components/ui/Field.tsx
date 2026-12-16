import type { ReactNode } from 'react'
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="space-y-1">
      <span>{label}</span>
      {children}
      {hint && <span className="block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  )
}
