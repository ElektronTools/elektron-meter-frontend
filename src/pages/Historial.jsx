import React, { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api, { normalizeMeasurement } from '../services/api'
import Panel from '../components/Panel'
import useThemeStore from '../store/themeStore'
import HistorialRelay from './HistorialRelay'
import useAuthStore from '../store/authStore'

const DEFAULT_COSTO_KWH_BS = 0.86
const SAMPLE_SECONDS = 30
// 500 es el máximo admitido por el backend. Reduce las páginas del día
// sin descargar los ~8.640 registros diarios en una sola respuesta.
const PAGE_SIZE = 500

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

const Icon = ({ name, className = 'w-4 h-4' }) => {
  const paths = {
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    left: <path d="m15 18-6-6 6-6"/>,
    right: <path d="m9 18 6-6-6-6"/>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    refresh: <><path d="M20 7v5h-5"/><path d="M4 17a8 8 0 0 0 13.5 1M20 7A8 8 0 0 0 6.5 6"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>{paths[name]}</svg>
}

function formatDateISO(date) {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function parseLocalDate(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function moveDate(iso, days) {
  const date = parseLocalDate(iso)
  date.setDate(date.getDate() + days)
  return formatDateISO(date)
}

function getRange(days) {
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - (days - 1))
  return { from: formatDateISO(start), to: formatDateISO(end) }
}

function getMonthRange(year, month) {
  return {
    from: formatDateISO(new Date(year, month - 1, 1)),
    to: formatDateISO(new Date(year, month, 0)),
  }
}

function dateLong(iso) {
  if (!iso) return '—'
  return parseLocalDate(iso).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function rangeLabel(from, to) {
  if (from === to) return dateLong(from)
  return `${parseLocalDate(from).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' })} — ${parseLocalDate(to).toLocaleDateString('es-BO', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

const formatNumber = (value, decimals = 2) => Number.isFinite(Number(value))
  ? Number(value).toLocaleString('es-BO', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  : '—'

const inputClass = 'w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500 transition'
const secondaryButton = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-300 hover:text-cyan-700 dark:hover:text-cyan-400 disabled:opacity-40 disabled:pointer-events-none transition'

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1)
  if (currentPage <= 4) return [1, 2, 3, 4, 5, 'right-dots', totalPages]
  if (currentPage >= totalPages - 3) return [1, 'left-dots', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  return [1, 'left-dots', currentPage - 1, currentPage, currentPage + 1, 'right-dots', totalPages]
}

function Skeleton() {
  return <div className="space-y-5 animate-pulse">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[1,2,3,4].map(i => <div key={i} className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />)}</div>
    <div className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
  </div>
}

function EmptyState({ onToday }) {
  return <Panel><div className="py-12 text-center max-w-md mx-auto">
    <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center"><Icon name="calendar" className="w-6 h-6" /></div>
    <h3 className="font-bold text-slate-800 dark:text-slate-100">No hay mediciones en este periodo</h3>
    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Prueba otro día o verifica que el medidor haya estado conectado.</p>
    <button onClick={onToday} className={`${secondaryButton} mt-5`}>Consultar hoy</button>
  </div></Panel>
}

function PowerTooltip({ active, payload, label, colors }) {
  if (!active || !payload?.length) return null

  const point = payload[0].payload

  return <div className="min-w-44 rounded-xl border p-3 shadow-xl" style={{ background: colors.tip, borderColor: colors.border }}>
    <div className="mb-2 text-xs font-bold" style={{ color: colors.text }}>{label}</div>
    <div className="space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-5"><span className="text-slate-500 dark:text-slate-400">Potencia</span><strong className="text-indigo-600 dark:text-indigo-400">{formatNumber(point.power, 1)} W</strong></div>
      <div className="flex items-center justify-between gap-5"><span className="text-slate-500 dark:text-slate-400">Voltaje</span><strong className="text-cyan-600 dark:text-cyan-400">{formatNumber(point.voltage, 1)} V</strong></div>
      <div className="flex items-center justify-between gap-5"><span className="text-slate-500 dark:text-slate-400">Corriente</span><strong className="text-orange-600 dark:text-orange-400">{formatNumber(point.current, 3)} A</strong></div>
      <div className="flex items-center justify-between gap-5"><span className="text-slate-500 dark:text-slate-400">Aparente</span><strong className="text-violet-600 dark:text-violet-400">{formatNumber(point.apparentPowerVA, 1)} VA</strong></div>
      <div className="flex items-center justify-between gap-5"><span className="text-slate-500 dark:text-slate-400">Factor de potencia</span><strong className="text-emerald-600 dark:text-emerald-400">{formatNumber(point.powerFactor, 3)}</strong></div>
      <div className="flex items-center justify-between gap-5"><span className="text-slate-500 dark:text-slate-400">Δ energía</span><strong className="text-amber-600 dark:text-amber-400">{formatNumber(point.energyKwhDelta, 5)} kWh</strong></div>
    </div>
  </div>
}

export default function Historial() {
  const todayISO = formatDateISO(new Date())
  const initial = getRange(1)
  const [draft, setDraft] = useState(initial)
  const [applied, setApplied] = useState(initial)
  const [mode, setMode] = useState('range')
  const [advanced, setAdvanced] = useState(false)
  const [month, setMonth] = useState('')
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [page, setPage] = useState(1)
  const [tab, setTab] = useState('mediciones')

  const isDark = useThemeStore(s => s.theme) === 'dark'
  const colors = { axis: isDark ? '#64748b' : '#94a3b8', grid: isDark ? '#1e293b' : '#e2e8f0', tip: isDark ? '#0f172a' : '#fff', border: isDark ? '#334155' : '#e2e8f0', text: isDark ? '#e2e8f0' : '#0f172a' }
  const invalidRange = !draft.from || !draft.to || draft.from > draft.to || draft.to > todayISO

  const deviceId = useAuthStore(s => s.deviceId)
  const deviceQuery = useQuery(['historyDevices'], () => api.get('/dispositivos').then(r => r.data.data || []), { staleTime: 30_000 })
  const selectedDevice = deviceQuery.data?.find(d => d.device_id === deviceId)
  const isRelayOnly = selectedDevice?.tipo === 'ESP8266_RELAY'
  const query = useQuery(['historial', deviceId, applied.from, applied.to, page], async () => {
    const params = new URLSearchParams({ from: applied.from, to: applied.to, limit: String(PAGE_SIZE), page: String(page) })
    const response = await api.get(`/historial?${params}`)
    return {
      rows: Array.isArray(response.data?.data) ? response.data.data : [],
      total: Number(response.data?.total || 0),
      summary: response.data?.summary || {},
    }
  }, {
    staleTime: 0,
    retry: 1,
    keepPreviousData: true,
    // Esperar a confirmar que el dispositivo pertenece a la lista accesible.
    // Evita disparar una consulta con un ID conservado de una sesión anterior.
    enabled: tab === 'mediciones' && Boolean(selectedDevice) && !isRelayOnly,
    refetchInterval: tab === 'mediciones' ? 10_000 : false,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })

  useEffect(() => setPage(1), [applied.from, applied.to])
  useEffect(() => { if (isRelayOnly) setTab('relay') }, [isRelayOnly])

  const applyRange = (range, nextMode = 'range') => {
    setDraft(range)
    setApplied(range)
    setMode(nextMode)
    setMonth('')
  }

  const selectDay = (iso) => applyRange({ from: iso, to: iso }, 'day')
  const navigateDay = direction => selectDay(moveDate(applied.from === applied.to ? applied.from : applied.to, direction))

  const data = query.data?.rows ?? []
  const totalRecords = query.data?.total ?? 0
  const summary = useMemo(() => {
    const source = query.data?.summary || {}
    const records = Number(source.records ?? totalRecords)
    const powerForEnergy = Number(source.averagePowerW ?? source.averagePower ?? (Number(source.averagePowerKw ?? 0) * 1000))
    const reportedEnergy = Number(source.energyKwh)
    const priceBsKwh = Number(source.priceBsKwh ?? DEFAULT_COSTO_KWH_BS)
    const energy = Number.isFinite(reportedEnergy) && reportedEnergy >= 0
      ? reportedEnergy
      : (powerForEnergy / 1000) * ((records * SAMPLE_SECONDS) / 3600)
    return {
      records,
      queued: Number(source.queued || 0),
      energy,
      priceBsKwh,
      cost: energy * priceBsKwh,
    }
  }, [query.data, totalRecords])

  const totalPages = Math.max(1, Math.ceil(totalRecords / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pagedData = data
  const chartData = useMemo(() => pagedData.map(row => {
    const measurement = normalizeMeasurement(row)
    const timestamp = measurement.fecha
    return {
      ...measurement,
      time: timestamp ? new Date(timestamp).toLocaleString('es-BO', applied.from === applied.to ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '',
      power: measurement.powerW ?? 0,
      voltage: measurement.voltage ?? 0,
      current: measurement.current ?? 0,
      apparentPowerVA: measurement.apparentPowerVA,
      powerFactor: measurement.powerFactor,
      energyKwhDelta: measurement.energyKwhDelta,
      energyKwhTotal: measurement.energyKwhTotal,
    }
  }), [pagedData, applied])

  if (tab === 'relay') return <div>
    <Header /><Tabs tab={tab} setTab={setTab} relayOnly={isRelayOnly} />
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}><HistorialRelay /></motion.div>
  </div>

  return <div>
    <Header />
    <Tabs tab={tab} setTab={setTab} relayOnly={isRelayOnly} />

    <Panel className="mb-6 sm:mb-8 overflow-hidden" noPadding>
      <div className="p-4 sm:p-6 bg-gradient-to-br from-cyan-50/80 via-white to-blue-50/60 dark:from-cyan-950/25 dark:via-slate-900 dark:to-blue-950/20">
        <div className="flex flex-col lg:flex-row lg:items-center gap-5">
          <div className="flex-1 min-w-0">
            <div className="text-[11px] uppercase tracking-[0.14em] font-bold text-cyan-600 dark:text-cyan-400">Periodo consultado</div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-800 dark:text-white capitalize truncate">{rangeLabel(applied.from, applied.to)}</div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{summary.records.toLocaleString('es-BO')} mediciones recientes</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className={`h-2 w-2 rounded-full bg-emerald-500 ${query.isFetching ? 'animate-pulse' : ''}`} />
                {query.isFetching ? 'Actualizando…' : 'Histórico · cada 30 s'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => navigateDay(-1)} className={secondaryButton} title="Día anterior"><Icon name="left" /><span className="hidden sm:inline">Anterior</span></button>
            <button onClick={() => selectDay(todayISO)} className={`${secondaryButton} flex-1 sm:flex-none`}>Hoy</button>
            <button onClick={() => navigateDay(1)} disabled={(applied.from === applied.to ? applied.to : todayISO) >= todayISO} className={secondaryButton} title="Día siguiente"><span className="hidden sm:inline">Siguiente</span><Icon name="right" /></button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[{ label: 'Hoy', days: 1 }, { label: 'Últimos 7 días', days: 7 }, { label: 'Últimos 30 días', days: 30 }].map(item => {
            const range = getRange(item.days)
            const active = applied.from === range.from && applied.to === range.to
            return <button key={item.days} onClick={() => applyRange(range, item.days === 1 ? 'day' : 'range')} className={`rounded-xl px-3 py-2.5 text-sm font-semibold border transition ${active ? 'bg-cyan-600 border-cyan-600 text-white shadow-lg shadow-cyan-600/20' : 'bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-400'}`}>{item.label}</button>
          })}
          <button onClick={() => setAdvanced(value => !value)} className={`rounded-xl px-3 py-2.5 text-sm font-semibold border transition ${advanced ? 'border-cyan-400 text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/30' : 'bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}><span className="inline-flex items-center gap-2"><Icon name="calendar" />Personalizado</span></button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {advanced && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
          <div className="p-4 sm:p-6 border-t border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Desde<input type="date" value={draft.from} max={todayISO} onChange={e => { setDraft(v => ({ ...v, from: e.target.value })); setMonth('') }} className={`${inputClass} mt-2`} /></label>
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Hasta<input type="date" value={draft.to} max={todayISO} onChange={e => { setDraft(v => ({ ...v, to: e.target.value })); setMonth('') }} className={`${inputClass} mt-2`} /></label>
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Mes completo<select value={month} onChange={e => { const value = e.target.value; setMonth(value); if (value) setDraft(getMonthRange(Number(year), Number(value))) }} className={`${inputClass} mt-2`}><option value="">Seleccionar…</option>{MONTHS.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}</select></label>
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Año<input type="number" min="2020" max={new Date().getFullYear()} value={year} onChange={e => { setYear(e.target.value); if (month) setDraft(getMonthRange(Number(e.target.value), Number(month))) }} className={`${inputClass} mt-2`} /></label>
            </div>
            {invalidRange && <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">Revisa las fechas: el inicio debe ser anterior al final y no se permiten fechas futuras.</p>}
            <div className="mt-4 flex justify-end"><button disabled={invalidRange} onClick={() => { setApplied(draft); setMode(draft.from === draft.to ? 'day' : 'range') }} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white px-5 py-2.5 text-sm font-bold shadow-lg shadow-cyan-600/20 transition"><Icon name="search" />Consultar periodo</button></div>
          </div>
        </motion.div>}
      </AnimatePresence>
    </Panel>

    {query.isLoading ? <Skeleton /> : query.isError ? <Panel><div className="py-10 text-center"><p className="font-bold text-red-600 dark:text-red-400">No pudimos cargar el historial</p><p className="mt-2 text-sm text-slate-500">{query.error?.message || 'Verifica la conexión con el servidor.'}</p><button onClick={() => query.refetch()} className={`${secondaryButton} mt-5`}><Icon name="refresh" />Reintentar</button></div></Panel> : data.length === 0 ? <EmptyState onToday={() => selectDay(todayISO)} /> : <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <Stat label="Registros" value={summary.records.toLocaleString('es-BO')} color="text-slate-800 dark:text-white" />
        <Stat label="Desde SD" value={summary.queued.toLocaleString('es-BO')} color="text-amber-600 dark:text-amber-400" hint="Datos recuperados después de una desconexión" />
        <Stat label="Energía consumida" value={`${formatNumber(summary.energy, 3)} kWh`} color="text-emerald-600 dark:text-emerald-400" />
        <Stat label="Costo estimado" value={`Bs ${formatNumber(summary.cost, 2)}`} color="text-orange-600 dark:text-orange-400" wide />
      </div>

      <Panel title={`Potencia · ${mode === 'day' ? 'detalle del día' : 'periodo seleccionado'}`} className="mb-6 sm:mb-8">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400"><span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />Potencia consumida</span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">Pasa el cursor para ver todas las variables eléctricas</span>
        </div>
        <div className="h-64 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 15, left: -8, bottom: 8 }}>
              <defs>
                <linearGradient id="powerGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: colors.axis }} stroke={colors.grid} minTickGap={36} />
              <YAxis tick={{ fontSize: 11, fill: colors.axis }} stroke={colors.grid} unit=" W" width={65} domain={[0, 'auto']} />
              <Tooltip content={<PowerTooltip colors={colors} />} cursor={{ stroke: '#818cf8', strokeWidth: 1, strokeDasharray: '4 4' }} />
              <Area type="monotone" dataKey="power" stroke="#6366f1" strokeWidth={2.5} fill="url(#powerGradient)" dot={false} activeDot={{ r: 5, fill: '#6366f1', stroke: colors.tip, strokeWidth: 2 }} isAnimationActive />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      {totalPages > 1 && <Pagination currentPage={currentPage} totalPages={totalPages} totalRecords={totalRecords} onPageChange={setPage} />}
      <MeasurementsTable rows={pagedData} />
    </>}
  </div>
}

function Header() { return <div className="mb-5"><h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-800 dark:text-white">Historial</h1><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Consulta y analiza las mediciones almacenadas por día o periodo.</p></div> }

function Tabs({ tab, setTab, relayOnly = false }) { return <div className="inline-flex p-1 mb-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">{!relayOnly&&<button onClick={() => setTab('mediciones')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'mediciones' ? 'bg-cyan-600 text-white shadow' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'}`}>Mediciones</button>}<button onClick={() => setTab('relay')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'relay' ? 'bg-cyan-600 text-white shadow' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'}`}>Relay {relayOnly ? 'ESP8266-01' : ''}</button></div> }

function Stat({ label, value, color, hint, wide }) { return <Panel className={wide ? 'col-span-2 lg:col-span-1' : ''}><div className="text-[11px] sm:text-xs uppercase tracking-wide font-bold text-slate-400 dark:text-slate-500" title={hint}>{label}</div><div className={`mt-2 text-xl sm:text-2xl font-bold tabular-nums ${color}`}>{value}</div>{hint && <div className="mt-1 text-[10px] text-slate-400 hidden sm:block">{hint}</div>}</Panel> }
function Pagination({ currentPage, totalPages, totalRecords, onPageChange }) {
  const items = getPaginationItems(currentPage, totalPages)
  const firstRecord = ((currentPage - 1) * PAGE_SIZE) + 1
  const lastRecord = Math.min(currentPage * PAGE_SIZE, totalRecords)

  const goToPage = nextPage => {
    onPageChange(Math.min(totalPages, Math.max(1, nextPage)))
  }

  return <div className="mb-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-3 sm:px-4 shadow-sm">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600 dark:bg-cyan-950/40 dark:text-cyan-400"><Icon name="info" /></span>
        <span>Mostrando <strong className="font-semibold text-slate-700 dark:text-slate-200">{firstRecord.toLocaleString('es-BO')}–{lastRecord.toLocaleString('es-BO')}</strong> de {totalRecords.toLocaleString('es-BO')} registros</span>
      </div>

      <nav className="flex items-center justify-between gap-1 sm:justify-end" aria-label="Paginación del historial">
        <button type="button" onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1} className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-400 hover:bg-cyan-50 hover:text-cyan-700 dark:hover:bg-cyan-950/30 dark:hover:text-cyan-400 disabled:cursor-not-allowed disabled:opacity-35 transition" aria-label="Ir a la página anterior"><Icon name="left" /><span className="hidden md:inline">Anterior</span></button>

        <div className="flex items-center gap-1">
          {items.map(item => typeof item === 'string'
            ? <span key={item} className="flex h-9 min-w-6 items-center justify-center text-sm font-bold text-slate-400" aria-hidden="true">…</span>
            : <button key={item} type="button" onClick={() => goToPage(item)} aria-label={`Ir a la página ${item}`} aria-current={item === currentPage ? 'page' : undefined} className={`h-9 min-w-9 rounded-lg px-2 text-sm font-bold tabular-nums transition ${item === currentPage ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/25 ring-2 ring-cyan-600/15' : 'border border-transparent text-slate-600 dark:text-slate-300 hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700 dark:hover:bg-cyan-950/30 dark:hover:text-cyan-400'}`}>{item}</button>
          )}
        </div>

        <button type="button" onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages} className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-400 hover:bg-cyan-50 hover:text-cyan-700 dark:hover:bg-cyan-950/30 dark:hover:text-cyan-400 disabled:cursor-not-allowed disabled:opacity-35 transition" aria-label="Ir a la página siguiente"><span className="hidden md:inline">Siguiente</span><Icon name="right" /></button>
      </nav>
    </div>
    <div className="mt-2 text-right text-[11px] font-medium text-slate-400 dark:text-slate-500">Página {currentPage} de {totalPages}</div>
  </div>
}

function MeasurementsTable({ rows }) { return <Panel noPadding><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800"><tr>{['Fecha y hora', 'Origen', 'Voltaje', 'Corriente', 'Potencia activa', 'Aparente', 'FP', 'Δ energía', 'E acumulada', 'Calidad'].map(label => <th key={label} className="text-left whitespace-nowrap px-4 py-3.5 text-xs uppercase tracking-wide font-bold text-slate-500 dark:text-slate-400">{label}</th>)}</tr></thead><tbody><AnimatePresence initial={false}>{rows.map((row, index) => { const measurement = normalizeMeasurement(row); return <motion.tr key={row.id ?? `${row.fecha}-${index}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-b last:border-0 border-slate-100 dark:border-slate-800/70 hover:bg-cyan-50/40 dark:hover:bg-cyan-950/10 transition-colors"><td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-200">{measurement.fecha ? new Date(measurement.fecha).toLocaleString('es-BO') : '—'}</td><td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${row.via_cola ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30' : 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'}`}><span className={`w-1.5 h-1.5 rounded-full ${row.via_cola ? 'bg-amber-500' : 'bg-emerald-500'}`} />{row.via_cola ? 'SD recuperado' : 'En vivo'}</span></td><td className="px-4 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">{formatNumber(measurement.voltage, 1)} V</td><td className="px-4 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">{formatNumber(measurement.current, 3)} A</td><td className="px-4 py-3.5 tabular-nums font-bold text-slate-800 dark:text-slate-100">{formatNumber(measurement.powerW, 1)} W</td><td className="px-4 py-3.5 tabular-nums text-violet-600 dark:text-violet-400">{formatNumber(measurement.apparentPowerVA, 1)} VA</td><td className="px-4 py-3.5 tabular-nums text-emerald-600 dark:text-emerald-400">{formatNumber(measurement.powerFactor, 3)}</td><td className="px-4 py-3.5 tabular-nums text-amber-600 dark:text-amber-400">{formatNumber(measurement.energyKwhDelta, 5)} kWh</td><td className="px-4 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">{formatNumber(measurement.energyKwhTotal, 3)} kWh</td><td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">{measurement.quality || '—'}</td></motion.tr> })}</AnimatePresence></tbody></table></div></Panel> }
