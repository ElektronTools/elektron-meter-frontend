import React, { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  useLocation,
} from 'react-router-dom'
import { useIsFetching } from '@tanstack/react-query'
import Dashboard from './pages/Dashboard'
import Historial from './pages/Historial'
import Reportes from './pages/Reportes'
import Configuracion from './pages/Configuracion'
import Administracion from './pages/Administracion'
import Login from './pages/Login'
import ThemeToggle from './components/ThemeToggle'
import DevicePicker from './components/DevicePicker'
import useAuthStore from './store/authStore'
import { initSocket } from './services/socket'
import elektronLogo from './assets/elektronlogo.png'

/* ---------------------------------------------------------------- Iconos
   Set de iconos SVG propios (trazo fino, estilo panel de control). Reemplazan
   a los glifos unicode anteriores para un acabado más nítido y profesional. */
const Ico = {
  home: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></svg>
  ),
  records: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...p}><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></svg>
  ),
  reports: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M7 3h7l5 5v13H5V4a1 1 0 0 1 1-1Z" /><path d="M14 3v5h5" /><path d="M8.5 16.5l2.5-3 2 2 2.5-3.5" /></svg>
  ),
  config: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7.8 1.6 1.6 0 0 0-1.5 1.1H12a2 2 0 0 1-2-2v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.1-1.5V12a2 2 0 0 1 2-2h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" /></svg>
  ),
  galleries: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 21h18" /><path d="M5 21V7l7-4 7 4v14" /><path d="M9 21v-5h6v5" /><path d="M9 10h.01M15 10h.01M9 13h.01M15 13h.01" /></svg>
  ),
  logout: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></svg>
  ),
  menu: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" {...p}><path d="M4 6h16M4 12h16M4 18h16" /></svg>
  ),
}

/* Título por ruta, para el encabezado y el <title> del documento */
const PAGE_TITLES = {
  '/': 'Monitoreo en tiempo real',
  '/historial': 'Historial de mediciones',
  '/reportes': 'Reportes y facturación',
  '/configuracion': 'Configuración IoT',
  '/administracion': 'Gestión de galerías',
}

/* Construye las pestañas visibles según el rol.
   - Usuario de galería: solo lectura → Inicio, Registros, Reportes.
   - Administrador: además Configuración y Administrar galerías. */
function buildLinks(rol) {
  const base = [
    { to: '/', label: 'Inicio', Icon: Ico.home, end: true },
    { to: '/historial', label: 'Registros', Icon: Ico.records },
    { to: '/reportes', label: 'Reportes', Icon: Ico.reports },
  ]
  if (rol === 'admin') {
    base.push({ to: '/configuracion', label: 'Configuración', Icon: Ico.config })
    base.push({ to: '/administracion', label: 'Administrar galerías', Icon: Ico.galleries })
  }
  return base
}

const navClass = ({ isActive }) =>
  `group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
    isActive
      ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
  }`

/* Barra lateral izquierda (escritorio) */
function Sidebar({ user, logout, links }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white/85 p-4 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#070f1e]/85 md:flex">
      <div className="mb-7 flex items-center gap-3">
        <img src={elektronLogo} alt="Logo Elektron Meter IoT" className="h-11 w-11 rounded-2xl object-contain shadow-glow" />
        <div className="leading-tight">
          <b className="block text-[15px] tracking-tight">ELEKTRON METER IoT</b>
          <small className="block text-[11px] font-medium text-slate-500">Gestión energética multiusuario</small>
        </div>
      </div>

      <nav className="space-y-1">
        {links.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={navClass}>
            {({ isActive }) => (
              <>
                <span
                  className={`absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-cyan-500 transition-opacity ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800/80 dark:bg-slate-900/50">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-slate-200 to-slate-300 text-sm font-black text-slate-600 dark:from-slate-700 dark:to-slate-800 dark:text-slate-200">
            {(user.nombre || user.username || '?').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[13px]">{user.nombre || user.username}</b>
            <RoleChip rol={user.rol} />
          </div>
        </div>
        <button
          onClick={logout}
          className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 text-sm font-bold text-red-500 transition hover:bg-red-500/20"
        >
          <Ico.logout className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}

/* Menú lateral deslizante (móvil) */
function MobileDrawer({ open, onClose, user, logout, links }) {
  const location = useLocation()
  useEffect(() => onClose(), [location.pathname])
  if (!open) return null
  return (
    <>
      <button
        aria-label="Cerrar menú"
        onClick={onClose}
        className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm md:hidden"
      />
      <aside className="safe-left fixed inset-y-0 left-0 z-50 flex w-[86vw] max-w-sm flex-col bg-white p-4 shadow-2xl dark:bg-[#070f1e] md:hidden">
        <div className="mb-5 flex items-center gap-3">
          <img src={elektronLogo} alt="Logo Elektron Meter IoT" className="h-11 w-11 rounded-2xl object-contain shadow-glow" />
          <div className="min-w-0">
            <b className="block truncate">ELEKTRON METER IoT</b>
            <small className="text-slate-500">Gestión energética multiusuario</small>
          </div>
          <button
            onClick={onClose}
            className="ml-auto grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-xl dark:bg-slate-800"
          >
            ×
          </button>
        </div>

        <div className="mb-4">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Dispositivo activo
          </label>
          <DevicePicker />
        </div>

        <nav className="space-y-1 overflow-y-auto">
          {links.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navClass}>
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto border-t border-slate-200 pt-4 dark:border-slate-800">
          <b className="block truncate">{user.nombre}</b>
          <small className="text-slate-500">@{user.username} · {user.rol}</small>
          <button
            onClick={logout}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 font-bold text-red-500"
          >
            <Ico.logout className="h-4 w-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>
    </>
  )
}

/* Barra de navegación inferior (móvil) — acceso directo a las 3 pestañas
   principales de lectura, patrón habitual en apps profesionales. */
function BottomNav({ links }) {
  const main = links.filter((l) => ['/', '/historial', '/reportes'].includes(l.to))
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200/80 bg-white/95 px-2 pt-1.5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#070f1e]/95 md:hidden">
      {main.map(({ to, label, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              isActive ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className={`grid h-8 w-14 place-items-center rounded-full transition ${isActive ? 'bg-cyan-500/12' : ''}`}>
                <Icon className="h-[19px] w-[19px]" />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

function RoleChip({ rol }) {
  const admin = rol === 'admin'
  return (
    <span
      className={`em-chip mt-0.5 ${
        admin
          ? 'bg-cyan-500/10 text-cyan-700 ring-cyan-500/30 dark:text-cyan-300'
          : 'bg-slate-500/10 text-slate-600 ring-slate-500/25 dark:text-slate-300'
      }`}
    >
      {admin ? 'Administrador' : 'Usuario · lectura'}
    </span>
  )
}

/* Indicador global "En vivo / Actualizando".
   - Escucha el socket para reflejar la conexión en tiempo real.
   - Usa useIsFetching() para mostrar el spinner cuando cualquier
     consulta de la app se está actualizando en segundo plano.
   Deja claro, de un vistazo, que la información se refresca sola. */
function LiveStatus() {
  const fetching = useIsFetching()
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const socket = initSocket()
    const on = () => setConnected(true)
    const off = () => setConnected(false)
    setConnected(Boolean(socket.connected))
    socket.on('connect', on)
    socket.on('disconnect', off)
    socket.on('connect_error', off)
    const timer = window.setInterval(() => setConnected(Boolean(socket.connected)), 1500)
    return () => {
      socket.off('connect', on)
      socket.off('disconnect', off)
      socket.off('connect_error', off)
      window.clearInterval(timer)
    }
  }, [])

  if (fetching > 0) {
    return (
      <span className="em-chip bg-cyan-500/10 text-cyan-700 ring-cyan-500/30 dark:text-cyan-300">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-cyan-500/40 border-t-cyan-500" />
        Actualizando…
      </span>
    )
  }

  return (
    <span
      className={`em-chip ${
        connected
          ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/30 dark:text-emerald-400'
          : 'bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-400'
      }`}
      title={connected ? 'Conexión en tiempo real activa' : 'Reconectando…'}
    >
      <span className="relative flex h-2 w-2">
        {connected && (
          <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-emerald-400" />
        )}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            connected ? 'bg-emerald-500' : 'bg-amber-500'
          }`}
        />
      </span>
      {connected ? 'En vivo' : 'Reconectando'}
    </span>
  )
}

function Shell() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [menu, setMenu] = useState(false)
  const location = useLocation()
  const pageTitle = PAGE_TITLES[location.pathname] || 'Panel IoT'

  useEffect(() => {
    document.title = `${pageTitle} · Elektron Meter IoT`
  }, [pageTitle])

  if (!user) return <Navigate to="/login" replace />

  const isAdmin = user.rol === 'admin'
  const links = buildLinks(user.rol)

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <Sidebar user={user} logout={logout} links={links} />

      <main className="min-w-0 pb-20 md:pb-0 md:pl-64">
        {/* Encabezado superior */}
        <header className="sticky top-0 z-20 w-full border-b border-slate-200/80 bg-white/90 px-3 py-2 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#070f1e]/90 sm:px-6 md:flex md:min-h-16 md:items-center md:py-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMenu(true)}
              aria-label="Abrir menú"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 md:hidden"
            >
              <Ico.menu className="h-5 w-5" />
            </button>

            {/* Título de la página */}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <b className="block truncate text-sm md:text-base">{pageTitle}</b>
                <span className="hidden md:inline-flex"><LiveStatus /></span>
              </div>
              <small className="block text-[10px] text-slate-500 md:hidden">ELEKTRON METER IoT</small>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span className="md:hidden"><LiveStatus /></span>
              <ThemeToggle />
            </div>
          </div>

          <div className="mt-2 min-w-0 md:mt-0 md:ml-auto md:pl-4">
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 md:hidden">
              Dispositivo activo
            </label>
            <DevicePicker />
          </div>
        </header>

        {/* Contenido */}
        <div className="mx-auto max-w-[1480px] animate-fade-up p-3 sm:p-6 lg:p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/historial" element={<Historial />} />
            <Route path="/reportes" element={<Reportes />} />
            <Route path="/configuracion" element={isAdmin ? <Configuracion /> : <Navigate to="/" replace />} />
            <Route path="/administracion" element={isAdmin ? <Administracion /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>

      <BottomNav links={links} />
      <MobileDrawer open={menu} onClose={() => setMenu(false)} user={user} logout={logout} links={links} />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={<Shell />} />
      </Routes>
    </BrowserRouter>
  )
}
