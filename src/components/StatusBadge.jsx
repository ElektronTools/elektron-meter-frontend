import React from 'react'

const RING_MAP = {
  online: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-emerald-500/30',
  offline: 'bg-red-500/10 text-red-700 dark:text-red-400 ring-red-500/30',
  warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-amber-500/30',
  neutral: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 ring-slate-500/30',
}

const DOT_MAP = {
  online: 'bg-emerald-500',
  offline: 'bg-red-500',
  warning: 'bg-amber-500',
  neutral: 'bg-slate-400',
}

export default function StatusBadge({ status = 'neutral', pulse = false, children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset sm:text-xs ${RING_MAP[status]}`}
    >
      {/* Punto con anillo pulsante opcional (efecto "latido" en vivo) */}
      <span className="relative flex h-1.5 w-1.5">
        {pulse && (
          <span className={`absolute inline-flex h-full w-full animate-pulse-ring rounded-full ${DOT_MAP[status]}`} />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${DOT_MAP[status]}`} />
      </span>
      {children}
    </span>
  )
}
