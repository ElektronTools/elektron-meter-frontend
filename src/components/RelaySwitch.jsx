import React from 'react'
import { motion } from 'framer-motion'
import api from '../services/api'
import useRelayStore from '../store/relayStore'

export default function RelaySwitch() {
  const estado = useRelayStore((s) => s.estado)
  const online = useRelayStore((s) => s.online)
  const pending = useRelayStore((s) => s.pending)
  const setPending = useRelayStore((s) => s.setPending)

  const isOn = estado === 'ON'
  const disabled = pending || !online

  const handleToggle = async () => {
    if (disabled) return
    setPending(true)
    try {
      await api.post('/relay/set', { accion: isOn ? 'OFF' : 'ON' })
      // No seteamos "estado" aquí a propósito: la confirmación real
      // llega por socket ('relay_state') cuando el ESP32 la publica,
      // así el switch siempre refleja el estado físico real del relay.
    } catch (err) {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-3 h-full">
      <div className="flex items-center gap-2">
        <span
          className={`w-2 h-2 rounded-full ${
            !online ? 'bg-slate-400' : isOn ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
          }`}
        />
        <span
          className={`text-sm font-semibold ${
            !online
              ? 'text-slate-400 dark:text-slate-500'
              : isOn
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {!online ? 'Sin conexión' : isOn ? 'Encendido' : 'Apagado'}
        </span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label="Alternar relay"
        onClick={handleToggle}
        disabled={disabled}
        className={`relative w-28 h-14 rounded-full border transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-900 focus:ring-cyan-400 ${
          isOn
            ? 'bg-emerald-500 border-emerald-600'
            : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span
          className={`absolute inset-y-0 left-3.5 flex items-center text-[10px] font-bold tracking-wide text-white transition-opacity ${
            isOn ? 'opacity-100' : 'opacity-0'
          }`}
        >
          ON
        </span>
        <span
          className={`absolute inset-y-0 right-3.5 flex items-center text-[10px] font-bold tracking-wide text-slate-500 dark:text-slate-300 transition-opacity ${
            !isOn ? 'opacity-100' : 'opacity-0'
          }`}
        >
          OFF
        </span>
        <motion.span
          animate={{ x: isOn ? 56 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className="absolute top-1 left-1 w-12 h-12 bg-white rounded-full shadow-md flex items-center justify-center"
        >
          {pending ? (
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
              className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full"
            />
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              className={`w-5 h-5 ${isOn ? 'text-emerald-600' : 'text-slate-400'}`}
            >
              <path strokeLinecap="round" d="M12 2v8" />
              <path strokeLinecap="round" d="M6.5 6.5a8 8 0 1 0 11 0" />
            </svg>
          )}
        </motion.span>
      </button>

      {pending && (
        <div className="text-xs text-cyan-600 dark:text-cyan-400 animate-pulse">Aplicando cambio...</div>
      )}
    </div>
  )
}
