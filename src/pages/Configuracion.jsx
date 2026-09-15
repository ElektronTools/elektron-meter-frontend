import React, { useEffect, useMemo, useState } from 'react'
import api from '../services/api'
import Panel from '../components/Panel'
import useAuthStore from '../store/authStore'
import { initSocket } from '../services/socket'

const inputClass = 'w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500'
const defaults = { distribuidora:'DELAPAZ', categoria:'General', precio_bs_kwh:0.86, cargo_fijo_bs_mes:0, alumbrado_publico_bs:25.49, aseo_urbano_bs:8, otros_cargos_bs:0, intervalo_muestreo_seg:30 }

function Field({ label, suffix, ...props }) {
  return <label className="block"><span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">{label}</span><div className="relative"><input className={`${inputClass} ${suffix ? 'pr-16':''}`} {...props}/>{suffix&&<span className="absolute right-3 top-2 text-xs text-slate-400">{suffix}</span>}</div></label>
}

function Notice({ type='ok', children }) {
  return <div className={`rounded-lg px-3 py-2 text-sm ${type==='error'?'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300':'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'}`}>{children}</div>
}

function NumberStat({ label, value, unit='' }) {
  return <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3"><div className="text-xs text-slate-400">{label}</div><div className="font-semibold mt-1">{value == null ? '—' : `${value}${unit}`}</div></div>
}

export default function Configuracion() {
  const [tab,setTab]=useState('tarifas'), [form,setForm]=useState(defaults), [cal,setCal]=useState({})
  const deviceId = useAuthStore(s => s.deviceId)
  const [billingStartDate,setBillingStartDate]=useState('')
  const [realV,setRealV]=useState(''), [realI,setRealI]=useState('')
  const [phase,setPhase]=useState('')
  const [msg,setMsg]=useState(null), [busy,setBusy]=useState(false), [zeroBusy,setZeroBusy]=useState(false)

  const load = async()=>{
    if(!deviceId) return
    try {
      const [t,c]=await Promise.all([
        api.get('/configuracion/tarifas'),
        api.get('/configuracion/calibracion'),
      ])
      setForm({...defaults,...t.data})
      setCal(c.data||{})
      setBillingStartDate(c.data?.billingStartDate||'')
      setPhase(c.data?.phaseCorrectionSamples ?? '')
    } catch(e){setMsg({type:'error',text:e.response?.data?.message||'No se pudo cargar la configuración'})}
  }

  useEffect(()=>{load()},[deviceId])

  // La telemetría viva llega por Socket.IO cada ~1.5 s y NO depende del guardado histórico de 30 s.
  useEffect(()=>{
    if(!deviceId) return
    const socket=initSocket()
    const onTelemetry=(data)=>{
      if(data?.deviceId!==deviceId) return
      setCal(prev=>({
        ...prev,
        deviceOnline:true,
        voltage:data.voltage ?? prev.voltage,
        current:data.current ?? prev.current,
        activePowerW:data.activePowerW ?? data.powerW ?? prev.activePowerW,
        apparentPowerVA:data.apparentPowerVA ?? data.apparentPowerVA ?? prev.apparentPowerVA,
        powerFactor:data.powerFactor ?? prev.powerFactor,
        energyKwhTotal:data.energyKwhTotal ?? prev.energyKwhTotal,
        phaseCorrectionSamples:data.phaseCorrectionSamples ?? prev.phaseCorrectionSamples,
        liveTimestamp:data.timestampDevice ?? data.timestamp ?? new Date().toISOString(),
      }))
    }
    const onConfig=(data)=>{
      if(data?.deviceId && data.deviceId!==deviceId) return
      const cfg=data?.config||data
      setCal(prev=>({...prev,...cfg, ...(data?.voltage!=null?{voltage:data.voltage}:{}), ...(data?.current!=null?{current:data.current}:{}), ...(data?.powerFactor!=null?{powerFactor:data.powerFactor}:{}), deviceOnline:true}))
      if(cfg?.phaseCorrectionSamples!=null) setPhase(String(cfg.phaseCorrectionSamples))
    }
    socket.on('telemetry',onTelemetry)
    socket.on('config_state',onConfig)
    return()=>{socket.off('telemetry',onTelemetry);socket.off('config_state',onConfig)}
  },[deviceId])

  const factorV=useMemo(()=>{
    const real=Number(realV), measured=Number(cal.voltage), currentFactor=Number(cal.voltCalFactor)
    if(!(real>0&&measured>0&&currentFactor>0)) return null
    return currentFactor*(real/measured)
  },[realV,cal.voltage,cal.voltCalFactor])

  const factorI=useMemo(()=>{
    const real=Number(realI), measured=Number(cal.current), currentFactor=Number(cal.currCalFactor)
    if(!(real>0&&measured>0&&currentFactor>0)) return null
    return currentFactor*(real/measured)
  },[realI,cal.current,cal.currCalFactor])

  const phaseSuggestion=useMemo(()=>{
    const pf=Math.abs(Number(cal.powerFactor))
    const currentPhase=Number(cal.phaseCorrectionSamples ?? phase ?? 0)
    if(!(pf>0&&pf<1)) return null
    // Solo orientativo: válido para una carga conocida como resistiva.
    const angle=Math.acos(Math.min(1,pf))
    const samplesPerCycle=1000000/(150*50)
    const delta=Math.round(angle/(2*Math.PI)*samplesPerCycle)
    return { delta, total: Math.max(-20, Math.min(20, currentPhase + delta)) }
  },[cal.powerFactor,cal.phaseCorrectionSamples,phase])

  const change=(k,v)=>setForm(f=>({...f,[k]:v}))

  async function saveTariffs(){
    setBusy(true);setMsg(null)
    try{const {data}=await api.put('/configuracion/tarifas',form);setForm(data);setMsg({text:'Tarifas guardadas correctamente.'})}
    catch(e){setMsg({type:'error',text:e.response?.data?.message||'No se pudo guardar'})}
    finally{setBusy(false)}
  }

  async function applyCalibration(){
    if(!cal.deviceOnline) return setMsg({type:'error',text:'El ESP32 debe estar conectado.'})
    if(!factorV && !factorI) return setMsg({type:'error',text:'Ingresa al menos un valor real de referencia.'})
    const payload={}
    if(factorV) payload.voltCalFactor=factorV
    if(factorI) payload.currCalFactor=factorI
    if(phase!=='' && Number.isInteger(Number(phase)) && Number(phase)>=-20 && Number(phase)<=20) payload.phaseCorrectionSamples=Number(phase)
    setBusy(true);setMsg(null)
    try{
      await api.put('/configuracion/calibracion',payload)
      setMsg({text:'Calibración enviada al ESP32. Espera la confirmación y verifica la lectura viva.'})
      setTimeout(load,1200)
    }catch(e){setMsg({type:'error',text:e.response?.data?.message||'No se pudo enviar la calibración'})}
    finally{setBusy(false)}
  }

  async function calibrateZero(){
    if(!deviceId||!cal.deviceOnline) return setMsg({type:'error',text:'Selecciona un ESP32 conectado antes de calibrar el cero.'})
    setZeroBusy(true);setMsg(null)
    try{
      await api.put('/configuracion/calibracion',{calibrateCurrentZero:true})
      setMsg({text:'Calibración de cero iniciada. Retira toda carga del conductor medido durante unos segundos.'})
      setTimeout(load,4500)
    }catch(e){setMsg({type:'error',text:e.response?.data?.message||'No se pudo iniciar la calibración de cero'})}
    finally{setZeroBusy(false)}
  }

  async function saveBillingStart(){
    if(!deviceId)return setMsg({type:'error',text:'Selecciona un dispositivo ESP32.'})
    if(!cal.deviceOnline)return setMsg({type:'error',text:'El ESP32 debe estar conectado para sincronizar la fecha.'})
    if(!billingStartDate)return setMsg({type:'error',text:'Selecciona la fecha de inicio del inquilino.'})
    setBusy(true);setMsg(null)
    try{await api.put('/configuracion/calibracion',{billingStartDate,billingCycleMode:'calendar'});setMsg({text:'Fecha de inicio guardada. La facturación usa meses calendario.'});setTimeout(load,900)}
    catch(e){setMsg({type:'error',text:e.response?.data?.message||'No se pudo guardar la fecha'})}
    finally{setBusy(false)}
  }

  return <div className="max-w-5xl">
    <div className="mb-6 flex items-start gap-3">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-glow">⚙</div>
      <div><div className="flex items-center gap-2"><h1 className="text-2xl font-bold text-slate-800 dark:text-slate-50 lg:text-3xl">Configuración</h1><span className="em-chip bg-cyan-500/10 text-cyan-700 ring-cyan-500/30 dark:text-cyan-300">Solo administrador</span></div><p className="mt-1 text-sm text-slate-400">Calibración, parámetros del dispositivo y facturación</p></div>
    </div>

    <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6">
      {[['tarifas','Tarifas y variables'],['calibracion','Calibración de sensores']].map(([id,label])=><button key={id} onClick={()=>{setTab(id);setMsg(null)}} className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${tab===id?'bg-white dark:bg-slate-700 text-cyan-700 dark:text-cyan-300 shadow-sm':'text-slate-500'}`}>{label}</button>)}
    </div>

    {msg&&<div className="mb-4"><Notice type={msg.type}>{msg.text}</Notice></div>}

    {tab==='tarifas'?<div className="space-y-5">
      <Panel title="Cálculo de la factura">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Field label="Distribuidora" value={form.distribuidora} onChange={e=>change('distribuidora',e.target.value)}/><Field label="Categoría tarifaria" value={form.categoria} onChange={e=>change('categoria',e.target.value)}/>
          <Field label="Precio de energía" suffix="Bs/kWh" type="number" step="0.0001" min="0" value={form.precio_bs_kwh} onChange={e=>change('precio_bs_kwh',e.target.value)}/>
          <Field label="Cargo fijo mensual" suffix="Bs" type="number" step="0.01" min="0" value={form.cargo_fijo_bs_mes} onChange={e=>change('cargo_fijo_bs_mes',e.target.value)}/>
          <Field label="Alumbrado público" suffix="Bs" type="number" step="0.01" min="0" value={form.alumbrado_publico_bs} onChange={e=>change('alumbrado_publico_bs',e.target.value)}/>
          <Field label="Aseo urbano" suffix="Bs" type="number" step="0.01" min="0" value={form.aseo_urbano_bs} onChange={e=>change('aseo_urbano_bs',e.target.value)}/>
          <Field label="Otros cargos" suffix="Bs" type="number" step="0.01" min="0" value={form.otros_cargos_bs} onChange={e=>change('otros_cargos_bs',e.target.value)}/>
          <Field label="Intervalo histórico" suffix="seg" type="number" min="30" max="3600" value={form.intervalo_muestreo_seg} onChange={e=>change('intervalo_muestreo_seg',e.target.value)}/>
        </div>
        <div className="mt-5 flex justify-end"><button disabled={busy} onClick={saveTariffs} className="px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-sm font-semibold">{busy?'Guardando...':'Guardar configuración'}</button></div>
      </Panel>
      <Panel title="Inicio de facturación">
        <div className="grid sm:grid-cols-2 gap-4 items-end"><Field label="Fecha de inicio del inquilino" type="date" value={billingStartDate} onChange={e=>setBillingStartDate(e.target.value)}/><button disabled={busy||!cal.deviceOnline} onClick={saveBillingStart} className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-white dark:text-slate-900 disabled:opacity-50 text-white text-sm font-semibold">Guardar fecha</button></div>
      </Panel>
    </div>:<div className="space-y-5">
      <Panel title="Estado en tiempo real">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <NumberStat label="MQTT" value={cal.mqttConnected?'Conectado':'Sin conexión'}/><NumberStat label="Dispositivo" value={cal.deviceOnline?'Conectado':'Sin respuesta'}/>
          <NumberStat label="Voltaje" value={cal.voltage!=null?Number(cal.voltage).toFixed(2):null} unit=" V"/><NumberStat label="Corriente" value={cal.current!=null?Number(cal.current).toFixed(3):null} unit=" A"/>
          <NumberStat label="Potencia" value={cal.activePowerW!=null?Number(cal.activePowerW).toFixed(1):null} unit=" W"/><NumberStat label="Aparente" value={cal.apparentPowerVA!=null?Number(cal.apparentPowerVA).toFixed(1):null} unit=" VA"/>
          <NumberStat label="FP" value={cal.powerFactor!=null?Number(cal.powerFactor).toFixed(3):null}/><NumberStat label="Energía" value={cal.energyKwhTotal!=null?Number(cal.energyKwhTotal).toFixed(3):null} unit=" kWh"/>
        </div>
        <div className="mt-3 text-xs text-slate-400">Lectura viva: {cal.liveTimestamp ? new Date(cal.liveTimestamp).toLocaleTimeString() : 'esperando telemetría'}</div>
        <button onClick={load} className="mt-3 text-sm font-semibold text-cyan-600">Sincronizar configuración</button>
      </Panel>

      <Panel title="Calibración guiada de sensores">
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20 p-4 text-sm text-amber-800 dark:text-amber-200 mb-5">
          <b>Procedimiento:</b> usa una carga estable y un instrumento de referencia confiable. El valor real se compara con la lectura viva del ESP32; el frontend calcula automáticamente el nuevo factor. No calibres voltaje/corriente con una carga cambiante.
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <h3 className="font-bold mb-3">1. Sensor de voltaje ZMPT101B</h3>
            <Field label="Voltaje real del multímetro" suffix="V" type="number" step="0.1" min="1" value={realV} onChange={e=>setRealV(e.target.value)}/>
            <div className="mt-3 text-xs text-slate-500">Lectura ESP32: <b>{cal.voltage!=null?Number(cal.voltage).toFixed(2):'—'} V</b><br/>Factor actual: <b>{cal.voltCalFactor!=null?Number(cal.voltCalFactor).toFixed(4):'—'}</b><br/>Factor calculado: <b className="text-cyan-600">{factorV?factorV.toFixed(4):'—'}</b></div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <h3 className="font-bold mb-3">2. Sensor de corriente SCT-013</h3>
            <Field label="Corriente real de la pinza" suffix="A" type="number" step="0.001" min="0.001" value={realI} onChange={e=>setRealI(e.target.value)}/>
            <div className="mt-3 text-xs text-slate-500">Lectura ESP32: <b>{cal.current!=null?Number(cal.current).toFixed(3):'—'} A</b><br/>Factor actual: <b>{cal.currCalFactor!=null?Number(cal.currCalFactor).toFixed(4):'—'}</b><br/>Factor calculado: <b className="text-cyan-600">{factorI?factorI.toFixed(4):'—'}</b></div>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
          <h3 className="font-bold mb-2">3. Corrección de fase / FP</h3>
          <p className="text-xs text-slate-500 mb-3">Para calibrarla usa una carga que sepas que es prácticamente resistiva. El valor actual de +12 muestras se conserva como punto de partida. La sugerencia es solo orientativa y no se aplica automáticamente.</p>
          <div className="grid sm:grid-cols-3 gap-4 items-end">
            <Field label="Corrección de fase" suffix="muestras" type="number" step="1" min="-20" max="20" value={phase} onChange={e=>setPhase(e.target.value)}/>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm">Actual: <b>{cal.phaseCorrectionSamples ?? '—'}</b></div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm">Ajuste estimado: <b>{phaseSuggestion ? `+${phaseSuggestion.delta} → ${phaseSuggestion.total}` : '—'}</b></div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3 justify-end">
          <button disabled={zeroBusy||busy||!cal.deviceOnline} onClick={calibrateZero} className="px-4 py-2.5 rounded-lg border border-amber-300 text-amber-700 dark:text-amber-300 disabled:opacity-50 text-sm font-semibold">{zeroBusy?'Calibrando cero...':'Calibrar cero de corriente'}</button>
          <button disabled={busy||!cal.deviceOnline||(!factorV&&!factorI&&phase==='')} onClick={applyCalibration} className="px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-sm font-semibold">{busy?'Enviando...':'Aplicar calibración al ESP32'}</button>
        </div>
      </Panel>

      <Panel title="Valores almacenados">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm"><NumberStat label="voltCalFactor" value={cal.voltCalFactor!=null?Number(cal.voltCalFactor).toFixed(4):null}/><NumberStat label="currCalFactor" value={cal.currCalFactor!=null?Number(cal.currCalFactor).toFixed(4):null}/><NumberStat label="Ruido corriente" value={cal.currentNoiseFloorA!=null?Number(cal.currentNoiseFloorA).toFixed(4):null} unit=" A"/><NumberStat label="Firmware" value={cal.firmwareVersion||'—'}/></div>
      </Panel>
    </div>}
  </div>
}
