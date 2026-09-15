import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import api from '../services/api'
import Panel from '../components/Panel'
import useAuthStore from '../store/authStore'

function formatDateISO(d) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

const inputClass =
  'w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-colors'

const labelClass = 'block text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mb-2'

function nombreOrigen(origen, username) {
  if (origen === 'administrador') return username ? `Administrador · ${username}` : 'Administrador'
  if (origen === 'usuario') return username ? `Usuario · ${username}` : 'Usuario'
  if (origen === 'dispositivo') return 'Dispositivo ESP8266-01'
  if (origen === 'sistema') return 'Sistema'
  return origen || 'Desconocido'
}

function fechaRelay(row) {
  const value = row.fecha ?? row.ocurrido_en
  return value ? new Date(value).toLocaleString('es-BO') : 'Sin fecha'
}

function estadoRelay(row) {
  return Boolean(row.estado ?? row.estado_nuevo)
}

export default function HistorialRelay() {
  const deviceId = useAuthStore(s => s.deviceId)
  const today = new Date()
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(today.getDate() - 6)

  const [from, setFrom] = useState(formatDateISO(sevenDaysAgo))
  const [to, setTo] = useState(formatDateISO(today))

  const { data, isLoading, isError, error } = useQuery(
    ['relayHistorial', deviceId, from, to],
    async () => {
      const res = await api.get('/relay/historial', { params: { from, to } })
      return res.data
    },
    { staleTime: 0, retry: 1, enabled: Boolean(deviceId), refetchInterval: 10_000, refetchIntervalInBackground: true }
  )

  const handleToday = () => {
    const iso = formatDateISO(new Date())
    setFrom(iso)
    setTo(iso)
  }

  const rows = data?.data ?? []
  const resumen = data?.resumen ?? { activaciones: 0, desactivaciones: 0, total_cambios: 0 }

  return (
    <div>
      {/* Filtros */}
      <Panel title="Filtros" className="mb-6 sm:mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Desde</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Hasta</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={handleToday}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 rounded-lg font-medium transition-colors text-sm"
            >
              Hoy
            </button>
          </div>
        </div>
      </Panel>

      {/* Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 sm:mb-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Panel>
            <div className="text-xs sm:text-sm text-slate-400 dark:text-slate-500 font-medium">Encendidos</div>
            <div className="text-2xl sm:text-3xl font-bold mt-2 text-emerald-600 dark:text-emerald-400 tabular-nums">
              {resumen.activaciones}
            </div>
          </Panel>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <Panel>
            <div className="text-xs sm:text-sm text-slate-400 dark:text-slate-500 font-medium">Apagados</div>
            <div className="text-2xl sm:text-3xl font-bold mt-2 text-slate-600 dark:text-slate-300 tabular-nums">
              {resumen.desactivaciones}
            </div>
          </Panel>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Panel>
            <div className="text-xs sm:text-sm text-slate-400 dark:text-slate-500 font-medium">Total de cambios</div>
            <div className="text-2xl sm:text-3xl font-bold mt-2 text-indigo-600 dark:text-indigo-400 tabular-nums">
              {resumen.total_cambios}
            </div>
          </Panel>
        </motion.div>
      </div>

      {/* Tabla */}
      {isLoading ? (
        <Panel>
          <div className="text-center text-slate-500 dark:text-slate-400 py-4">Cargando...</div>
        </Panel>
      ) : isError ? (
        <Panel>
          <div className="text-center text-red-600 dark:text-red-400 py-4">
            Error al cargar historial del relay: {error?.message ?? 'Desconocido'}
          </div>
        </Panel>
      ) : rows.length === 0 ? (
        <Panel>
          <div className="text-center text-slate-500 dark:text-slate-400 py-4">
            No hay cambios de relay registrados para el rango seleccionado.
          </div>
        </Panel>
      ) : (
        <Panel noPadding>
          {/* Móvil: tarjetas legibles sin desplazamiento horizontal. */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 sm:hidden">
            <AnimatePresence initial={false}>
              {rows.map((row, idx) => {
                const estado = estadoRelay(row)
                return (
                  <motion.article
                    key={row.id ?? idx}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(idx, 12) * 0.02 }}
                    className="p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fecha y hora</div>
                        <div className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{fechaRelay(row)}</div>
                      </div>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${estado ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-slate-200 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300'}`}>
                        {estado ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="mt-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Origen</div>
                      <div className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">{nombreOrigen(row.origen, row.username)}</div>
                    </div>
                  </motion.article>
                )
              })}
            </AnimatePresence>
          </div>

          {/* Escritorio: se conserva la tabla original. */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm sm:text-base">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-3 sm:px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Fecha</th>
                  <th className="text-left px-3 sm:px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Estado</th>
                  <th className="text-left px-3 sm:px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Origen</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {rows.map((row, idx) => (
                    <motion.tr
                      key={row.id ?? idx}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.2, delay: Math.min(idx, 20) * 0.02 }}
                      className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-3 sm:px-4 py-3 text-slate-700 dark:text-slate-300">
                        {fechaRelay(row)}
                      </td>
                      <td className="px-3 sm:px-4 py-3">
                        <span
                          className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${
                            estadoRelay(row)
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300'
                          }`}
                        >
                          {estadoRelay(row) ? 'ON' : 'OFF'}
                        </span>
                      </td>
                      <td className="px-3 sm:px-4 py-3 text-slate-500 dark:text-slate-400 capitalize">
                        {nombreOrigen(row.origen, row.username)}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  )
}
