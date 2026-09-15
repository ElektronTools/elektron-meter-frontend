import React, { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../services/api'
import Panel from './Panel'
import useAuthStore from '../store/authStore'

const number = (value, decimals=2) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('es-BO',{minimumFractionDigits:decimals,maximumFractionDigits:decimals}) : '—'
const money = value => `Bs ${number(value,2)}`
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const parse = s => { const [y,m,d]=String(s).split('-').map(Number); return new Date(y,m-1,d) }
const lastDay = (y,m) => new Date(y,m+1,0).getDate()
const addMonthsClamped = (s,months) => { const d=parse(s); const target=new Date(d.getFullYear(),d.getMonth()+months,1); const day=Math.min(d.getDate(),lastDay(target.getFullYear(),target.getMonth())); return iso(new Date(target.getFullYear(),target.getMonth(),day)) }
const prevDay = s => { const d=parse(s); d.setDate(d.getDate()-1); return iso(d) }
const dateLabel = s => parse(s).toLocaleDateString('es-BO',{day:'numeric',month:'long',year:'numeric'})

const CalendarIcon=()=> <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>
const BoltIcon=()=> <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></svg>

export default function BillingCycles(){
  const deviceId=useAuthStore(s=>s.deviceId)
  const today=iso(new Date())
  const configQuery=useQuery(['dashboard-billing-config',deviceId],async()=>{
    const [t,c]=await Promise.all([api.get('/configuracion/tarifas'),api.get('/configuracion/calibracion')])
    return { tariffs:t.data||{}, calibration:c.data||{} }
  },{enabled:Boolean(deviceId),staleTime:30000})
  const start=configQuery.data?.calibration?.billingStartDate
  const tariffs=configQuery.data?.tariffs||{}
  const price=Number(tariffs.precio_bs_kwh??tariffs.precio??0.86)||0
  const fixed=Number(tariffs.cargo_fijo_bs_mes??tariffs.cargo_fijo_bs??0)||0
  const lighting=Number(tariffs.alumbrado_publico_bs??tariffs.alumbrado_bs??0)||0
  const waste=Number(tariffs.aseo_urbano_bs??tariffs.aseo_bs??0)||0
  const other=Number(tariffs.otros_cargos_bs??tariffs.otros_bs??0)||0
  const cycle=useMemo(()=>{
    if(!start)return null
    const d=parse(start); const day=d.getDate(); let i=0; while(addMonthsClamped(start,i+1)<=today)i+=1
    const from=addMonthsClamped(start,i); const next=addMonthsClamped(start,i+1); const to=prevDay(next); const queryTo=from<=today&&today<next?today:to
    return {from,to,queryTo,days:Math.round((parse(to)-parse(from))/86400000)+1,active:from<=today&&today<next}
  },[start,today])
  const query=useQuery(['dashboard-billing-history',deviceId,cycle?.from,cycle?.queryTo],async()=>{
    const r=await api.get('/historial',{params:{from:cycle.from,to:cycle.queryTo,limit:500,page:1}})
    const summary=r.data?.summary||{}
    return {records:Number(r.data?.total??summary.records??0)||0,energy:Number(summary.energyKwh??r.data?.energyKwh??0)||0}
  },{enabled:Boolean(deviceId&&cycle),staleTime:10000,keepPreviousData:true,retry:1})
  const energy=query.data?.energy||0
  const hasData=(query.data?.records||0)>0
  const energyCost=energy*price
  const additional=fixed+lighting+waste+other
  const total=energyCost+additional

  return <Panel title="Facturación mensual" icon={<BoltIcon/>} className="mb-6 sm:mb-8">
    {!start && !configQuery.isLoading ? <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">Configura la fecha de inicio de facturación para mostrar el ciclo del inquilino.</div> : configQuery.isLoading ? <div className="py-8 text-center text-sm text-slate-400">Cargando facturación…</div> : cycle && <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
      <div>
        <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${cycle.active?'bg-cyan-500/10 text-cyan-600 dark:text-cyan-300':'bg-slate-500/10 text-slate-600 dark:text-slate-300'}`}>{cycle.active?'En curso':'Cerrado'}</span><span className="text-xs font-semibold text-slate-400">{cycle.days} días</span></div>
        <h3 className="mt-2 text-base font-bold text-slate-800 dark:text-white">{dateLabel(cycle.from)} → {dateLabel(cycle.to)}</h3>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><div className="text-[10px] text-slate-400">Consumo</div><b className="text-sm">{hasData?`${number(energy,3)} kWh`:'Pendiente'}</b></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><div className="text-[10px] text-slate-400">Energía</div><b className="text-sm">{hasData?money(energyCost):'Pendiente'}</b></div><div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><div className="text-[10px] text-slate-400">Cargos</div><b className="text-sm">{hasData?money(additional):'Pendiente'}</b></div><div className="rounded-xl bg-slate-900 p-3 text-white dark:bg-white dark:text-slate-900"><div className="text-[10px] opacity-60">Total</div><b className="text-sm">{hasData?money(total):'Pendiente'}</b></div></div>
      </div>
      <div className="flex flex-col gap-2"><div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-4 py-3 text-xs"><div className="flex items-center gap-2 font-bold text-cyan-600 dark:text-cyan-300"><CalendarIcon/> Inicio configurado</div><div className="mt-1 font-semibold text-slate-700 dark:text-slate-200">{dateLabel(start)}</div></div><Link to="/reportes" className="inline-flex items-center justify-center rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-cyan-700">Ver facturación completa</Link></div>
    </div>}
  </Panel>
}
