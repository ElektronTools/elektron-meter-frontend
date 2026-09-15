import React, { useCallback, useEffect, useState } from 'react'
import api from '../services/api'

const box = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 overflow-hidden'
const input = 'min-h-12 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-base sm:text-sm'

function ago(value) {
  if (!value) return 'Nunca se comunicó'
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 5) return 'Ahora mismo'
  if (seconds < 60) return `Hace ${seconds} s`
  if (seconds < 3600) return `Hace ${Math.floor(seconds / 60)} min`
  return new Date(value).toLocaleString('es-BO')
}

function DeviceCard({ device, refresh }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function toggle() {
    if (!device.online || busy) return
    const accion = device.relayState ? 'OFF' : 'ON'
    if (!window.confirm(`¿${accion === 'ON' ? 'Encender' : 'Apagar'} ${device.nombre}?`)) return
    setBusy(true)
    setError('')
    try {
      await api.post(`/devices/${device.deviceId}/relay`, { accion })
      window.setTimeout(refresh, 800)
    } catch (e) {
      setError(e.response?.data?.message || 'No se pudo enviar el comando')
    } finally {
      setBusy(false)
    }
  }

  return <div className={`mt-3 rounded-xl border p-4 ${device.online ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'}`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="font-semibold">{device.nombre}</div><div className="text-xs text-slate-500">{device.deviceId} · {device.tipo}</div></div>
      <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${device.online ? 'bg-emerald-500/15 text-emerald-500' : 'bg-red-500/15 text-red-500'}`}>
        <span className={`h-2 w-2 rounded-full ${device.online ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
        {device.online ? 'Conectado' : 'Desconectado'}
      </span>
    </div>
    <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
      <div><span className="text-slate-500">Última señal</span><strong className="block mt-1">{ago(device.ultimaComunicacion)}</strong></div>
      <div><span className="text-slate-500">Wi-Fi</span><strong className="block mt-1">{device.wifiRssi == null ? '—' : `${device.wifiRssi} dBm`}</strong></div>
      <div><span className="text-slate-500">Relé</span><strong className={`block mt-1 ${device.relayState ? 'text-emerald-500' : ''}`}>{device.relayState ? 'Encendido' : 'Apagado'}</strong></div>
      <div><span className="text-slate-500">Administración</span><strong className="block mt-1">Habilitado</strong></div>
    </div>
    {device.tipo === 'ESP8266_RELAY' && <button onClick={toggle} disabled={!device.online || busy} className={`mt-4 w-full rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 ${device.relayState ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
      {busy ? 'Enviando…' : !device.online ? 'Dispositivo desconectado' : device.relayState ? 'Apagar relé' : 'Encender relé'}
    </button>}
    {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
  </div>
}

export default function Administracion() {
  const [tab, setTab] = useState('galerias')
  const [users, setUsers] = useState([])
  const [galleries, setGalleries] = useState([])
  const [devices, setDevices] = useState([])
  const [msg, setMsg] = useState('')
  const [updatedAt, setUpdatedAt] = useState(null)

  const load = useCallback(async (quiet = false) => {
    try {
      const [u, g, d] = await Promise.all([api.get('/usuarios'), api.get('/galerias'), api.get('/dispositivos')])
      setUsers(u.data.data)
      setGalleries(g.data.data)
      setDevices(d.data.data)
      setUpdatedAt(new Date())
    } catch (e) {
      if (!quiet) setMsg(e.response?.data?.message || e.message)
    }
  }, [])

  useEffect(() => {
    load()
    const timer = window.setInterval(() => load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load])

  async function submit(kind, event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    try {
      if (kind === 'galerias') await api.post('/galerias', form)
      if (kind === 'usuarios') await api.post('/usuarios', { ...form, galeriaIds: form.galeriaId ? [Number(form.galeriaId)] : [] })
      if (kind === 'dispositivos') await api.post('/dispositivos', { ...form, galeriaId: form.galeriaId ? Number(form.galeriaId) : null })
      event.currentTarget.reset()
      setMsg('Guardado correctamente')
      await load()
    } catch (e) { setMsg(e.response?.data?.message || e.message) }
  }

  const tabs = [['galerias', 'Administrar galerías'], ['usuarios', 'Usuarios'], ['dispositivos', 'Dispositivos']]
  return <div>
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold">Administración</h1><p className="text-slate-500">Usuarios, galerías y equipos sin mezclar datos entre inquilinos.</p></div><div className="text-xs text-slate-500">Actualización cada 5 s{updatedAt ? ` · ${updatedAt.toLocaleTimeString('es-BO')}` : ''}</div></div>
    <div className="-mx-3 flex gap-2 overflow-x-auto px-3 py-1 my-5 sm:mx-0 sm:flex-wrap sm:px-0">{tabs.map(([id, label]) => <button key={id} onClick={() => setTab(id)} className={`min-h-11 shrink-0 px-4 py-2 rounded-xl font-semibold ${tab === id ? 'bg-cyan-600 text-white' : 'bg-slate-200 dark:bg-slate-800'}`}>{label}</button>)}</div>
    {msg && <div className="mb-4 rounded-lg bg-cyan-50 text-cyan-800 p-3">{msg}</div>}

    {tab === 'galerias' && <><form className={`${box} grid md:grid-cols-4 gap-3 mb-5`} onSubmit={e => submit('galerias', e)}><input name="codigo" placeholder="Código G-01" className={input} required/><input name="nombre" placeholder="Nombre de galería" className={input} required/><input name="ubicacion" placeholder="Ubicación" className={input}/><button className="bg-cyan-600 text-white rounded-lg">Crear galería</button></form><div className="grid lg:grid-cols-2 gap-4">{galleries.map(g => <div className={box} key={g.id}><div className="flex justify-between gap-3"><b>{g.codigo} · {g.nombre}</b><span className="text-cyan-500 text-sm">Galería habilitada</span></div><p className="text-sm text-slate-500 mt-1">{g.ubicacion || 'Sin ubicación'}</p><div className="mt-3 text-sm">Usuarios: {g.usuarios?.map(u => u.nombre).join(', ') || 'Sin asignar'}</div>{g.dispositivos?.length ? g.dispositivos.map(d => <DeviceCard key={d.id} device={d} refresh={() => load(true)}/>) : <div className="mt-3 text-sm text-slate-500">Sin dispositivos asignados</div>}</div>)}</div></>}

    {tab === 'usuarios' && <><form className={`${box} grid md:grid-cols-3 gap-3 mb-5`} onSubmit={e => submit('usuarios', e)}><input name="username" placeholder="Usuario" className={input} required/><input name="nombre" placeholder="Nombre completo" className={input} required/><input name="email" type="email" placeholder="Email" className={input} required/><input name="password" type="password" placeholder="Contraseña (8+)" className={input} required/><select name="rol" className={input}><option value="usuario">Usuario</option><option value="admin">Administrador</option></select><select name="galeriaId" className={input}><option value="">Sin galería</option>{galleries.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}</select><button className="bg-cyan-600 text-white rounded-lg py-2">Crear usuario</button></form><div className={box}>{users.map(u => <div key={u.id} className="border-b border-slate-200 dark:border-slate-800 py-3 flex justify-between"><span><b>{u.nombre}</b><small className="block">@{u.username} · {u.email}</small></span><span>{u.rol} · {u.activo ? 'Activo' : 'Inactivo'}</span></div>)}</div></>}

    {tab === 'dispositivos' && <><form className={`${box} grid md:grid-cols-4 gap-3 mb-5`} onSubmit={e => submit('dispositivos', e)}><input name="deviceId" placeholder="EM-ESP32-001" className={input} required/><input name="nombre" placeholder="Nombre" className={input} required/><select name="tipo" className={input}><option>ESP32_METER</option><option>ESP8266_RELAY</option></select><select name="galeriaId" className={input}><option value="">Sin asignar</option>{galleries.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}</select><button className="bg-cyan-600 text-white rounded-lg py-2">Registrar dispositivo</button></form><div className={box}>{devices.map(d => <div key={d.id} className="border-b border-slate-200 dark:border-slate-800 py-3 flex justify-between"><span><b>{d.nombre}</b><small className="block">{d.device_id} · {d.tipo} · {d.galeria_nombre || 'Sin galería'}</small></span><span className={d.online ? 'text-emerald-600' : 'text-red-500'}>{d.online ? 'Conectado' : 'Desconectado'}</span></div>)}</div></>}
  </div>
}
