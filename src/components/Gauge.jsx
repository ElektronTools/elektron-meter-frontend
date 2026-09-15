import React from 'react'

// Geometría fija del arco (en coordenadas internas del viewBox),
// pensada para dejar espacio a los textos de valor/unidad/etiqueta
// y a las marcas de min/max sin recortarse.
const CX = 100
const CY = 95
const R = 75
const STROKE = 16
const START_ANGLE = -100 // grados, 0 = arriba, sentido horario
const END_ANGLE = 100
const VIEW_W = 200
const VIEW_H = 148

function polarToCartesian(cx, cy, r, angleDeg) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) }
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1'
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
}

/**
 * Medidor circular tipo SCADA/HMI industrial.
 * - value/min/max definen el barrido del arco (0..100% del rango).
 * - color es el color de la aguja/arco activo (hex o var CSS).
 * - Puramente presentacional: no conoce nada del backend.
 */
export default function Gauge({
  value = 0,
  min = 0,
  max = 100,
  unit = '',
  label = '',
  color = '#22d3ee',
  decimals = 1,
  loading = false,
}) {
  // PostgreSQL NUMERIC llega como texto (por ejemplo "227.308").
  // Aceptarlo evita que el refresco HTTP convierta una lectura válida en 0.
  const parsed = value == null || value === '' ? NaN : Number(value)
  const hasValue = Number.isFinite(parsed)
  const numeric = hasValue ? parsed : 0
  const clamped = Math.min(max, Math.max(min, numeric))
  const pct = max > min ? (clamped - min) / (max - min) : 0
  const sweep = END_ANGLE - START_ANGLE
  const valueAngle = START_ANGLE + sweep * pct

  const trackPath = describeArc(CX, CY, R, START_ANGLE, END_ANGLE)
  const valuePath = describeArc(CX, CY, R, START_ANGLE, valueAngle)

  const minPos = polarToCartesian(CX, CY, R + 22, START_ANGLE)
  const maxPos = polarToCartesian(CX, CY, R + 22, END_ANGLE)

  const displayValue = clamped.toLocaleString('es-BO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })

  return (
    <div className="flex flex-col items-center w-full">
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full max-w-[220px]" role="img" aria-label={`${label}: ${displayValue} ${unit}`}>
        <path
          d={trackPath}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          className="stroke-slate-100 dark:stroke-slate-800"
        />
        {!loading && (
          <path
            d={valuePath}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            stroke={color}
            style={{ transition: 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)' }}
          />
        )}

        <text x={minPos.x} y={minPos.y + 4} textAnchor="middle" className="fill-slate-300 dark:fill-slate-600" style={{ fontSize: 10, fontWeight: 600 }}>
          {min}
        </text>
        <text x={maxPos.x} y={maxPos.y + 4} textAnchor="middle" className="fill-slate-300 dark:fill-slate-600" style={{ fontSize: 10, fontWeight: 600 }}>
          {max}
        </text>

        <text x={CX} y={CY - 2} textAnchor="middle" className="fill-slate-800 dark:fill-slate-50 tabular-nums" style={{ fontSize: 30, fontWeight: 800 }}>
          {loading || !hasValue ? '—' : displayValue}
        </text>
        <text x={CX} y={CY + 20} textAnchor="middle" className="fill-slate-400 dark:fill-slate-500" style={{ fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>
          {unit}
        </text>
        <text x={CX} y={CY + 40} textAnchor="middle" className="fill-slate-400 dark:fill-slate-500" style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>
          {label}
        </text>
      </svg>
    </div>
  )
}
