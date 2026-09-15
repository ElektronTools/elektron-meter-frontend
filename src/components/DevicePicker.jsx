import React, { useEffect, useState } from 'react'
import api from '../services/api'
import useAuthStore from '../store/authStore'

/**
 * Selector del dispositivo activo. Misma lógica de siempre (carga la lista
 * y selecciona el primero por defecto); solo se refinó la presentación:
 * ícono de medidor a la izquierda y flecha personalizada a la derecha.
 */
export default function DevicePicker() {
  const [data, setData] = useState([])
  const setDevice = useAuthStore((s) => s.setDevice)
  const current = useAuthStore((s) => s.deviceId)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .get('/dispositivos')
      .then((r) => {
        if (!active) return
        const devices = r.data.data || []
        setData(devices)
        setError('')
        // No reutilizar un dispositivo guardado por otro usuario o por una
        // sesión de administrador: solo conservarlo si sigue autorizado.
        const currentIsAllowed = devices.some((d) => d.device_id === current)
        if (!currentIsAllowed) setDevice(devices[0]?.device_id || '')
      })
      .catch(() => active && setError('No se pudieron cargar los dispositivos'))
    return () => {
      active = false
    }
  }, [current, setDevice])

  return (
    <div className="w-full">
      <div className="relative">
        {/* Ícono medidor */}
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cyan-600 dark:text-cyan-400">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-[18px] w-[18px]">
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" d="M12 12l3.5-2.5" />
            <path strokeLinecap="round" d="M12 3v2M3 12h2M12 19v2M19 12h2" />
          </svg>
        </span>

        <select
          aria-label="Seleccionar dispositivo"
          value={current || ''}
          onChange={(e) => setDevice(e.target.value)}
          className="min-h-12 w-full cursor-pointer appearance-none rounded-xl border-2 border-cyan-500/30 bg-white pl-10 pr-9 text-base font-bold text-slate-800 shadow-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 dark:border-cyan-500/30 dark:bg-slate-800 dark:text-slate-100 md:min-h-11 md:w-72 md:text-sm"
        >
          <option value="">{data.length ? 'Seleccione dispositivo' : 'Sin dispositivos disponibles'}</option>
          {data.map((d) => (
            <option key={d.id} value={d.device_id}>
              {d.nombre} · {d.device_id}
            </option>
          ))}
        </select>

        {/* Flecha */}
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </div>
      {error && <p className="mt-1 text-xs font-semibold text-red-500">{error}</p>}
    </div>
  )
}
