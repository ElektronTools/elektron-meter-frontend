import React from 'react'

/**
 * Panel/tarjeta reutilizable con estética de sala de control (SCADA):
 * borde sutil, encabezado con icono + título en mayúsculas y una
 * franja de fondo ligeramente distinta para el header.
 */
export default function Panel({
  title,
  icon,
  actions,
  children,
  className = '',
  bodyClassName = '',
  noPadding = false,
}) {
  return (
    <div
      className={`h-full min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-[0_16px_45px_-32px_rgba(15,23,42,.55)] backdrop-blur-xl transition-shadow duration-300 hover:shadow-[0_22px_60px_-30px_rgba(15,23,42,.6)] dark:border-slate-800/80 dark:bg-slate-900/75 dark:shadow-[0_18px_55px_-34px_rgba(34,211,238,.18)] dark:hover:shadow-[0_26px_70px_-30px_rgba(34,211,238,.28)] ${className}`}
    >
      {title && (
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-800/35">
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="text-cyan-600 dark:text-cyan-400 shrink-0">{icon}</span>}
            <h3 className="text-[11px] sm:text-xs font-semibold tracking-wide uppercase text-slate-500 dark:text-slate-400 truncate">
              {title}
            </h3>
          </div>
          {actions && <div className="flex items-center gap-1 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={noPadding ? '' : `p-4 sm:p-5 ${bodyClassName}`}>{children}</div>
    </div>
  )
}
