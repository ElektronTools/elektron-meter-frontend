import React, { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import jsPDF from 'jspdf'
import api from '../services/api'
import logo from '../assets/elektronlogo.png'
import Panel from '../components/Panel'
import useAuthStore from '../store/authStore'

const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-cyan-600/20 transition hover:from-cyan-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-50'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-cyan-400 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-cyan-700 dark:hover:text-cyan-300'

const number = (value, decimals = 2) => {
  const n = Number(value)
  return Number.isFinite(n) ? n.toLocaleString('es-BO', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : '—'
}
const money = value => `Bs ${number(value, 2)}`
const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const parseISO = value => { const [y, m, d] = String(value).split('-').map(Number); return new Date(y, m - 1, d) }
const previousDay = value => { const d = parseISO(value); d.setDate(d.getDate() - 1); return iso(d) }
const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate()

function addMonthsClamped(value, months) {
  const d = parseISO(value)
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1)
  const day = Math.min(d.getDate(), daysInMonth(target.getFullYear(), target.getMonth()))
  return iso(new Date(target.getFullYear(), target.getMonth(), day))
}
function formatDate(value, long = false) {
  if (!value) return '—'
  return parseISO(value).toLocaleDateString('es-BO', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: '2-digit', month: 'short', year: 'numeric' })
}
function rangeLabel(from, to) { return `${formatDate(from)} → ${formatDate(to)}` }
function monthLabel(value) { return parseISO(value).toLocaleDateString('es-BO', { month: 'long', year: 'numeric' }) }

function buildCycles(startDate, todayISO, count = 12) {
  if (!startDate) return []
  let index = 0
  while (addMonthsClamped(startDate, index + 1) <= todayISO) index += 1
  const first = Math.max(0, index - count + 1)
  const result = []
  for (let i = index; i >= first; i -= 1) {
    const from = addMonthsClamped(startDate, i)
    const next = addMonthsClamped(startDate, i + 1)
    const to = previousDay(next)
    result.push({ index: i, from, to, queryTo: from <= todayISO && todayISO < next ? todayISO : to, active: from <= todayISO && todayISO < next })
  }
  return result
}

function normalizeTariffs(data = {}) {
  return {
    price: Number(data.precio_bs_kwh ?? data.precio ?? data.tarifa_bs_kwh ?? 0.86) || 0,
    fixed: Number(data.cargo_fijo_bs_mes ?? data.cargo_fijo_bs ?? data.cargo_fijo ?? 0) || 0,
    lighting: Number(data.alumbrado_publico_bs ?? data.alumbrado_bs ?? data.tasa_alumbrado ?? 0) || 0,
    waste: Number(data.aseo_urbano_bs ?? data.aseo_bs ?? data.tasa_aseo ?? 0) || 0,
    other: Number(data.otros_cargos_bs ?? data.otros_bs ?? 0) || 0,
    distributor: data.distribuidora || '—',
    category: data.categoria || '—',
  }
}

function normalizeHistory(response) {
  const data = response?.data || {}
  const summary = data.summary || {}
  const records = Number(data.total ?? summary.records ?? data.n ?? 0) || 0
  const energy = Number(summary.energyKwh ?? data.energyKwh ?? data.energia_kwh ?? 0)
  return { records, energy: Number.isFinite(energy) && energy >= 0 ? energy : 0, summary }
}

function invoiceFromHistory(history, tariffs) {
  const energyCost = history.energy * tariffs.price
  const additional = tariffs.fixed + tariffs.lighting + tariffs.waste + tariffs.other
  return { ...history, energyCost, additional, total: energyCost + additional }
}

const Icon = ({ name, className = 'h-4 w-4' }) => {
  const p = {
    bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    file: <><path d="M7 3h7l5 5v13H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    refresh: <><path d="M20 7v5h-5" /><path d="M4 17a8 8 0 0 0 13.5 1M20 7A8 8 0 0 0 6.5 6" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
    check: <path d="m5 12 4 4L19 6" />,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>{p[name]}</svg>
}

function Status({ ready, children }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${ready ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-600 dark:text-amber-300'}`}><span className={`h-1.5 w-1.5 rounded-full ${ready ? 'bg-emerald-500' : 'bg-amber-500'}`} />{children}</span>
}

function Metric({ label, value, accent = 'text-slate-900 dark:text-white', icon }) {
  return <div className="rounded-2xl border border-slate-200 bg-white/70 p-4 dark:border-slate-700 dark:bg-slate-900/55">
    <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">{label}</span>{icon && <span className="text-slate-300 dark:text-slate-600">{icon}</span>}</div>
    <div className={`mt-2 text-xl font-black tabular-nums ${accent}`}>{value}</div>
  </div>
}

export default function Reportes() {
  const deviceId = useAuthStore(s => s.deviceId)
  const user = useAuthStore(s => s.user)
  const todayISO = iso(new Date())
  const [selectedIndex, setSelectedIndex] = useState('')
  const [mode, setMode] = useState('cycle')
  const [customFrom, setCustomFrom] = useState(todayISO)
  const [customTo, setCustomTo] = useState(todayISO)
  const [customApplied, setCustomApplied] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [customPdfBusy, setCustomPdfBusy] = useState(false)

  const configQuery = useQuery(['reportes-config', deviceId], async () => {
    const [tariffs, calibration] = await Promise.all([api.get('/configuracion/tarifas'), api.get('/configuracion/calibracion')])
    return { tariffs: normalizeTariffs(tariffs.data), calibration: calibration.data || {} }
  }, { enabled: Boolean(deviceId), staleTime: 30000, retry: 1 })

  const billingStartDate = configQuery.data?.calibration?.billingStartDate || ''
  const tariffs = configQuery.data?.tariffs || normalizeTariffs()
  const cycles = useMemo(() => buildCycles(billingStartDate, todayISO), [billingStartDate, todayISO])

  useEffect(() => {
    if (cycles.length && !cycles.some(c => String(c.index) === String(selectedIndex))) setSelectedIndex(String(cycles[0].index))
  }, [cycles, selectedIndex])

  const selectedCycle = cycles.find(c => String(c.index) === String(selectedIndex)) || cycles[0]
  const cycleRange = selectedCycle ? { from: selectedCycle.from, to: selectedCycle.queryTo } : null

  const cycleQuery = useQuery(['reportes-cycle', deviceId, cycleRange?.from, cycleRange?.to], async () => {
    const response = await api.get('/historial', { params: { from: cycleRange.from, to: cycleRange.to, limit: 500, page: 1 } })
    return normalizeHistory(response)
  }, { enabled: Boolean(deviceId && cycleRange), keepPreviousData: true, staleTime: 10000, retry: 1 })

  const cycleInvoice = useMemo(() => cycleQuery.data ? invoiceFromHistory(cycleQuery.data, tariffs) : null, [cycleQuery.data, tariffs])
  const cycleHasData = Boolean(cycleInvoice?.records)

  const customValid = customFrom && customTo && customFrom <= customTo && customTo <= todayISO
  const customQuery = useQuery(['reportes-custom', deviceId, customApplied?.from, customApplied?.to], async () => {
    const response = await api.get('/historial', { params: { from: customApplied.from, to: customApplied.to, limit: 500, page: 1 } })
    return normalizeHistory(response)
  }, { enabled: Boolean(deviceId && customApplied), keepPreviousData: true, staleTime: 10000, retry: 1 })
  const customInvoice = useMemo(() => customQuery.data ? invoiceFromHistory(customQuery.data, tariffs) : null, [customQuery.data, tariffs])
  const customHasData = Boolean(customInvoice?.records)

  const clientName = user?.nombre || user?.name || user?.nombre_completo || user?.username || 'Cliente'

  const applyCustom = () => {
    setNotice(''); setError('')
    if (!customValid) return setError('Selecciona un periodo válido. La fecha inicial debe ser anterior o igual a la final y ninguna puede superar hoy.')
    setCustomApplied({ from: customFrom, to: customTo })
    setMode('custom')
  }
  const setPreset = (days) => {
    const end = todayISO
    const startDate = parseISO(todayISO)
    startDate.setDate(startDate.getDate() - (days - 1))
    setCustomFrom(iso(startDate)); setCustomTo(end); setCustomApplied({ from: iso(startDate), to: end }); setMode('custom'); setError(''); setNotice('')
  }

  const loadLogo = () => new Promise(resolve => { const img = new Image(); img.src = logo; if (img.complete && img.naturalWidth) resolve(img); else { img.onload = () => resolve(img); img.onerror = () => resolve(null) } })
  const pdfLine = (doc, y) => { const w = doc.internal.pageSize.getWidth(); doc.setDrawColor(180, 190, 200); doc.setLineDashPattern([1, 1], 0); doc.line(5, y, w - 5, y); doc.setLineDashPattern([], 0); return y + 4 }
  const pdfRow = (doc, y, label, value) => { const w = doc.internal.pageSize.getWidth(); doc.setFont('helvetica', 'normal'); doc.text(String(label), 5, y); doc.text(String(value), w - 5, y, { align: 'right' }); return y + 4 }

  const buildPdf = async ({ title, subtitle, from, to, invoice }) => {
    if (!invoice?.records) throw new Error('No hay lecturas en este periodo. No se puede emitir un comprobante vacío.')
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 190] })
    const width = doc.internal.pageSize.getWidth(); const img = await loadLogo(); let y = 5
    if (img) { const iw = 18; const ih = img.height ? img.height * iw / img.width : 0; if (ih) { doc.addImage(img, 'PNG', (width - iw) / 2, y, iw, ih); y += ih + 3 } }
    doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('ELEKTRON METER IoT', width / 2, y, { align: 'center' }); y += 4
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.text('GESTIÓN INTELIGENTE DE ENERGÍA', width / 2, y, { align: 'center' }); y += 5
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(title, width / 2, y, { align: 'center' }); y += 3.5
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.text(subtitle, width / 2, y, { align: 'center' }); y += 5
    y = pdfLine(doc, y); doc.setFontSize(6.8)
    y = pdfRow(doc, y, 'Cliente:', clientName); y = pdfRow(doc, y, 'Dispositivo:', deviceId || '—'); y = pdfRow(doc, y, 'Desde:', from); y = pdfRow(doc, y, 'Hasta:', to); y = pdfRow(doc, y, 'Lecturas:', invoice.records)
    y = pdfLine(doc, y); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.text('DETALLE DEL COBRO', 5, y); doc.text('Bs', width - 5, y, { align: 'right' }); y += 4
    y = pdfRow(doc, y, 'Consumo:', `${number(invoice.energy, 3)} kWh`); y = pdfRow(doc, y, `Energía · ${number(tariffs.price, 4)} Bs/kWh`, number(invoice.energyCost, 2))
    if (tariffs.fixed > 0) y = pdfRow(doc, y, 'Cargo fijo', number(tariffs.fixed, 2))
    if (tariffs.lighting > 0) y = pdfRow(doc, y, 'Alumbrado público', number(tariffs.lighting, 2))
    if (tariffs.waste > 0) y = pdfRow(doc, y, 'Aseo urbano', number(tariffs.waste, 2))
    if (tariffs.other > 0) y = pdfRow(doc, y, 'Otros cargos', number(tariffs.other, 2))
    y += 2; doc.setFillColor(15, 23, 42); doc.roundedRect(5, y - 1, width - 10, 16, 2, 2, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.text('TOTAL A PAGAR', 8, y + 6); doc.setFontSize(11); doc.text(`Bs ${number(invoice.total, 2)}`, width - 8, y + 10, { align: 'right' }); y += 22
    doc.setTextColor(71, 85, 105); doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.text('Comprobante generado por Elektron Meter IoT', width / 2, y, { align: 'center' }); y += 3.5; doc.text('No reemplaza una factura tributaria.', width / 2, y, { align: 'center' })
    return doc
  }

  async function generateCyclePdf() {
    if (!cycleHasData || pdfBusy) return
    setPdfBusy(true); setError(''); setNotice('')
    try { const doc = await buildPdf({ title: 'FACTURA / COMPROBANTE', subtitle: 'Ciclo mensual configurado', from: selectedCycle.from, to: selectedCycle.queryTo, invoice: cycleInvoice }); doc.save(`factura_elektron_${selectedCycle.from}_${selectedCycle.queryTo}.pdf`); setNotice('Factura mensual generada correctamente.') }
    catch (e) { setError(e.message || 'No se pudo generar la factura.') }
    finally { setPdfBusy(false) }
  }
  async function generateCustomPdf() {
    if (!customHasData || customPdfBusy) return
    setCustomPdfBusy(true); setError(''); setNotice('')
    try { const doc = await buildPdf({ title: 'COMPROBANTE POR PERIODO', subtitle: 'Consulta personalizada', from: customApplied.from, to: customApplied.to, invoice: customInvoice }); doc.save(`comprobante_elektron_${customApplied.from}_${customApplied.to}.pdf`); setNotice('Comprobante personalizado generado correctamente.') }
    catch (e) { setError(e.message || 'No se pudo generar el comprobante.') }
    finally { setCustomPdfBusy(false) }
  }

  const configError = configQuery.isError
  return <div className="w-full max-w-7xl pb-10">
    <header className="mb-6 sm:mb-8">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white lg:text-3xl">Reportes y facturación</h1>
        <Status ready={!configError}>{configError ? 'Revisar conexión' : 'Sistema listo'}</Status>
      </div>
      <p className="mt-1 max-w-3xl text-sm text-slate-400 dark:text-slate-500">Consulta cuánto debe pagar el inquilino, revisa cualquier periodo y genera el comprobante sin modificar las tarifas del sistema.</p>
    </header>

    {(notice || error) && <div className={`mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${error ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-300' : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300'}`}><span className="mt-0.5">{error ? '!' : '✓'}</span><span>{error || notice}</span></div>}

    <Panel noPadding className="mb-6 overflow-hidden border-cyan-500/25">
      <div className="border-b border-slate-200 bg-gradient-to-r from-cyan-500/10 via-transparent to-blue-500/10 px-5 py-4 dark:border-slate-800 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500/10 text-cyan-500"><Icon name="bolt" /></span><div><div className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Facturación mensual</div><div className="text-[11px] text-slate-400">Ciclo basado en la fecha configurada del inquilino</div></div></div>
          {billingStartDate && <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 px-3 py-2 text-right"><div className="text-[9px] font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Inicio configurado</div><div className="mt-0.5 text-xs font-bold text-slate-700 dark:text-slate-200">{formatDate(billingStartDate, true)}</div></div>}
        </div>
      </div>

      {configQuery.isLoading && <div className="p-10 text-center text-sm text-slate-400">Cargando configuración y facturación…</div>}
      {configError && <div className="m-5 rounded-2xl border border-red-300 bg-red-50 p-4 dark:border-red-900/70 dark:bg-red-950/30"><div className="font-bold text-red-700 dark:text-red-300">No se pudo cargar la configuración.</div><p className="mt-1 text-sm text-red-600/80 dark:text-red-300/80">Verifica que el backend esté conectado y vuelve a intentar.</p><button onClick={() => configQuery.refetch()} className={`${secondary} mt-3`}><Icon name="refresh" />Reintentar</button></div>}
      {!configQuery.isLoading && !configError && !billingStartDate && <div className="m-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200"><b>Falta la fecha de inicio de facturación.</b><div className="mt-1">Configúrala en <b>Configuración → Tarifas y variables → Inicio de facturación</b>.</div></div>}

      {billingStartDate && selectedCycle && <div className="p-5 sm:p-6">
        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><Status ready={cycleHasData}>{selectedCycle.active ? 'En curso' : 'Cerrado'}</Status><span className="text-xs font-bold text-slate-400">{selectedCycle.active ? `Hasta hoy · corte ${formatDate(selectedCycle.to)}` : `${Math.round((parseISO(selectedCycle.to) - parseISO(selectedCycle.from)) / 86400000) + 1} días`}</span></div>
            <h2 className="mt-3 text-xl font-black tracking-tight text-slate-800 dark:text-white sm:text-2xl">{rangeLabel(selectedCycle.from, selectedCycle.queryTo)}</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{selectedCycle.active ? 'Este es el periodo que actualmente se está acumulando.' : 'Periodo cerrado disponible para consulta y emisión.'}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metric label="Energía consumida" value={cycleQuery.isLoading ? '…' : cycleHasData ? `${number(cycleInvoice.energy, 3)} kWh` : 'Sin lecturas'} accent="text-emerald-600 dark:text-emerald-400" />
              <Metric label="Costo de energía" value={cycleQuery.isLoading ? '…' : cycleHasData ? money(cycleInvoice.energyCost) : '—'} accent="text-cyan-600 dark:text-cyan-400" />
              <Metric label="Cargos del sistema" value={cycleQuery.isLoading ? '…' : cycleHasData ? money(cycleInvoice.additional) : '—'} />
              <Metric label="Total a pagar" value={cycleQuery.isLoading ? '…' : cycleHasData ? money(cycleInvoice.total) : '—'} accent="text-slate-900 dark:text-white" />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-400"><span>{cycleQuery.isLoading ? 'Consultando lecturas…' : `${number(cycleInvoice?.records || 0, 0)} lecturas utilizadas`}</span><span className="flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${cycleQuery.isFetching ? 'animate-pulse bg-cyan-500' : 'bg-emerald-500'}`} />{cycleQuery.isFetching ? 'Actualizando' : 'Datos disponibles'}</span></div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/60">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Seleccionar ciclo</label>
            <select value={selectedIndex} onChange={e => setSelectedIndex(e.target.value)} className={`${inputClass} mt-2`}>
              {cycles.map(c => <option key={c.index} value={c.index}>{c.active ? 'Actual · ' : ''}{rangeLabel(c.from, c.to)}</option>)}
            </select>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white p-3 dark:bg-slate-800"><div className="text-[9px] font-black uppercase text-slate-400">Tarifa</div><div className="mt-1 text-sm font-black text-cyan-600 dark:text-cyan-400">{number(tariffs.price, 4)} Bs/kWh</div></div>
              <div className="rounded-xl bg-white p-3 dark:bg-slate-800"><div className="text-[9px] font-black uppercase text-slate-400">Estado</div><div className={`mt-1 text-sm font-black ${cycleHasData ? 'text-emerald-500' : 'text-amber-500'}`}>{cycleQuery.isLoading ? 'Consultando' : cycleHasData ? 'Listo' : 'Sin lecturas'}</div></div>
            </div>
            <button onClick={generateCyclePdf} disabled={!cycleHasData || pdfBusy || cycleQuery.isLoading} className={`${primary} mt-4 w-full`}><Icon name="file" />{pdfBusy ? 'Generando…' : 'Generar factura PDF'}</button>
            {!cycleHasData && !cycleQuery.isLoading && <p className="mt-3 text-center text-[11px] leading-relaxed text-amber-600 dark:text-amber-300">La factura se habilita cuando existan lecturas registradas en el periodo.</p>}
          </div>
        </div>
      </div>}
    </Panel>

    <Panel noPadding className="mb-6 overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-500/10 text-blue-500"><Icon name="calendar" /></span><div><div className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Consultar otro periodo</div><div className="text-[11px] text-slate-400">Elige un ciclo o define exactamente las fechas que necesitas.</div></div></div><div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"><button onClick={() => setMode('cycle')} className={`rounded-lg px-3 py-2 text-xs font-black ${mode === 'cycle' ? 'bg-white text-cyan-600 shadow-sm dark:bg-slate-700 dark:text-cyan-300' : 'text-slate-500'}`}>Ciclos mensuales</button><button onClick={() => setMode('custom')} className={`rounded-lg px-3 py-2 text-xs font-black ${mode === 'custom' ? 'bg-white text-cyan-600 shadow-sm dark:bg-slate-700 dark:text-cyan-300' : 'text-slate-500'}`}>Periodo personalizado</button></div></div>
      </div>

      {mode === 'cycle' ? <div className="p-5 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{cycles.slice(0, 6).map(c => <button key={c.index} onClick={() => { setSelectedIndex(String(c.index)); setMode('cycle') }} className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-cyan-400 ${String(selectedIndex) === String(c.index) ? 'border-cyan-500 bg-cyan-500/5 shadow-sm' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/50'}`}><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{c.active ? 'Ciclo actual' : 'Ciclo cerrado'}</span>{String(selectedIndex) === String(c.index) && <Icon name="check" className="h-4 w-4 text-cyan-500" />}</div><div className="mt-2 text-sm font-black capitalize text-slate-800 dark:text-white">{monthLabel(c.from)}</div><div className="mt-1 text-xs text-slate-500">{rangeLabel(c.from, c.to)}</div></button>)}</div>
        {cycles.length === 0 && <div className="rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700">No hay ciclos disponibles todavía.</div>}
      </div> : <div className="p-5 sm:p-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Fecha inicial<input type="date" value={customFrom} max={todayISO} onChange={e => setCustomFrom(e.target.value)} className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Fecha final<input type="date" value={customTo} max={todayISO} onChange={e => setCustomTo(e.target.value)} className={`${inputClass} mt-2`} /></label>
          <button onClick={applyCustom} disabled={!customValid || customQuery.isFetching} className={`${primary} w-full lg:w-auto`}><Icon name="search" />{customQuery.isFetching ? 'Consultando…' : 'Consultar periodo'}</button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2"><span className="self-center text-[10px] font-black uppercase tracking-wider text-slate-400">Accesos rápidos:</span><button onClick={() => setPreset(7)} className={secondary}>Últimos 7 días</button><button onClick={() => setPreset(30)} className={secondary}>Últimos 30 días</button><button onClick={() => { const d = new Date(); setCustomFrom(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`); setCustomTo(todayISO); setCustomApplied({ from: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`, to: todayISO }); setMode('custom') }} className={secondary}>Mes actual</button></div>
        {customApplied && <div className="mt-5 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-[10px] font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Resultado de la consulta</div><div className="mt-1 text-base font-black text-slate-800 dark:text-white">{rangeLabel(customApplied.from, customApplied.to)}</div></div><Status ready={customHasData}>{customQuery.isLoading ? 'Consultando' : customHasData ? 'Con lecturas' : 'Sin lecturas'}</Status></div>
          {customQuery.isError && <div className="mt-4 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-300">No se pudo consultar este periodo. Verifica la conexión con el servidor.</div>}
          {customInvoice && !customQuery.isError && <><div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric label="Consumo" value={customHasData ? `${number(customInvoice.energy, 3)} kWh` : '—'} accent="text-emerald-600 dark:text-emerald-400" /><Metric label="Energía" value={customHasData ? money(customInvoice.energyCost) : '—'} accent="text-cyan-600 dark:text-cyan-400" /><Metric label="Cargos" value={customHasData ? money(customInvoice.additional) : '—'} /><Metric label="Total" value={customHasData ? money(customInvoice.total) : '—'} /></div><div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center"><button onClick={generateCustomPdf} disabled={!customHasData || customPdfBusy} className={secondary}><Icon name="file" />{customPdfBusy ? 'Generando…' : 'Generar comprobante PDF'}</button><span className="text-[11px] text-slate-400">{number(customInvoice.records, 0)} lecturas utilizadas.</span></div></>}
        </div>}
      </div>}
    </Panel>

    <Panel noPadding className="overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6"><div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-500/10 text-slate-500"><Icon name="info" /></span><div><div className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Cargos aplicados</div><div className="text-[11px] text-slate-400">Valores de solo lectura. Se toman de Configuración → Tarifas y variables.</div></div></div></div>
      <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4 sm:p-6">
        <Metric label="Energía" value={`${number(tariffs.price, 4)} Bs/kWh`} accent="text-cyan-600 dark:text-cyan-400" />
        <Metric label="Cargo fijo" value={money(tariffs.fixed)} />
        <Metric label="Alumbrado público" value={money(tariffs.lighting)} />
        <Metric label="Aseo urbano" value={money(tariffs.waste)} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 text-[11px] text-slate-400 dark:border-slate-800 sm:px-6"><span>{tariffs.distributor} · {tariffs.category}</span><span>Otros cargos: {money(tariffs.other)}</span></div>
    </Panel>
  </div>
}
