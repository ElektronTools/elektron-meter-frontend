import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import api from '../services/api'
import useAuthStore from '../store/authStore'
import { useNavigate } from 'react-router-dom'
import ThemeToggle from '../components/ThemeToggle'
import elektronLogo from '../assets/elektronlogo.png'

/* Pequeña lista de argumentos de valor, para el panel de marca */
const FEATURES = [
  { t: 'Telemetría en tiempo real', d: 'Voltaje, corriente y potencia al instante.' },
  { t: 'Control remoto del relay', d: 'Enciende o corta el suministro desde cualquier lugar.' },
  { t: 'Reportes y facturación', d: 'Consumo mensual y factura lista para imprimir.' },
]

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const login = useAuthStore((s) => s.login)
  const hydrate = useAuthStore((s) => s.hydrate)
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    if (user) navigate('/')
  }, [user, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.post('/auth/login', { login: email, password })
      login(res.data.user, res.data.token, res.data.refreshToken)
      navigate('/')
    } catch (err) {
      setError(err?.response?.data?.message || 'Error al iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
      {/* Fondo decorativo animado */}
      <div className="pointer-events-none absolute -left-32 -top-40 h-96 w-96 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />

      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 mx-auto grid min-h-screen w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 lg:grid-cols-2 lg:gap-16">
        {/* ---------- Panel de marca (oculto en móvil) ---------- */}
        <motion.section
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="hidden lg:block"
        >
          <div className="mb-6 flex items-center gap-3">
            <img src={elektronLogo} alt="Logo Elektron Meter IoT" className="login-logo login-logo-lg rounded-2xl object-contain shadow-glow-lg" />
            <div>
              <div className="text-xl font-black tracking-tight">ELEKTRON METER IoT</div>
              <div className="text-sm text-slate-500">Plataforma inteligente de gestión energética</div>
            </div>
          </div>

          <h1 className="max-w-md text-4xl font-black leading-[1.1] tracking-tight">
            Tu energía,{' '}
            <span className="bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500 bg-[length:200%_auto] bg-clip-text text-transparent animate-gradient-pan">
              bajo control total
            </span>
          </h1>
          <p className="mt-4 max-w-md text-slate-500 dark:text-slate-400">
            Monitorea el consumo eléctrico de tus galerías, controla el suministro
            en tiempo real y genera reportes desde un solo lugar.
          </p>

          <ul className="mt-8 space-y-4">
            {FEATURES.map((f, i) => (
              <motion.li
                key={f.t}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 + i * 0.1 }}
                className="flex items-start gap-3"
              >
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-4 w-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
                  </svg>
                </span>
                <div>
                  <div className="font-semibold">{f.t}</div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">{f.d}</div>
                </div>
              </motion.li>
            ))}
          </ul>
        </motion.section>

        {/* ---------- Tarjeta de acceso ---------- */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mx-auto w-full max-w-md"
        >
          <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-card backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/70 sm:p-8">
            {/* Marca compacta: en móvil el logotipo queda ARRIBA del nombre.
                En escritorio esta marca se mantiene en el panel lateral. */}
            <div className="mb-7 flex flex-col items-center justify-center gap-2.5 lg:hidden">
              <img
                src={elektronLogo}
                alt="Logo Elektron Meter IoT"
                className="login-logo login-logo-mobile rounded-2xl object-contain shadow-glow-lg"
              />
              <div className="text-center text-lg font-black tracking-tight">ELEKTRON METER IoT</div>
              <div className="text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Gestión energética multiusuario
              </div>
            </div>

            <h2 className="text-center text-2xl font-bold tracking-tight sm:text-left">
              Bienvenido de nuevo
            </h2>
            <p className="mb-6 mt-1 text-center text-sm text-slate-500 dark:text-slate-400 sm:text-left">
              Inicia sesión para ver tu consumo
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Usuario o email
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px]">
                      <circle cx="12" cy="8" r="4" />
                      <path strokeLinecap="round" d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6" />
                    </svg>
                  </span>
                  <input
                    type="text"
                    autoComplete="username"
                    className="em-input pl-10"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Contraseña
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px]">
                      <rect x="4" y="10" width="16" height="11" rx="2" />
                      <path strokeLinecap="round" d="M8 10V7a4 4 0 0 1 8 0v3" />
                    </svg>
                  </span>
                  <input
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="em-input pl-10 pr-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:text-cyan-600 dark:hover:text-cyan-400"
                  >
                    {showPass ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px]">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 4.2A10.9 10.9 0 0 1 12 4c6 0 10 8 10 8a18.4 18.4 0 0 1-3 3.9M6.1 6.1A18.4 18.4 0 0 0 2 12s4 8 10 8a10.8 10.8 0 0 0 4.1-.8" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px]">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s4-8 10-8 10 8 10 8-4 8-10 8-10-8-10-8Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 h-4 w-4 shrink-0">
                    <circle cx="12" cy="12" r="9" />
                    <path strokeLinecap="round" d="M12 8v5M12 16h.01" />
                  </svg>
                  {error}
                </motion.div>
              )}

              <button type="submit" disabled={loading} className="em-btn-primary w-full">
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Ingresando…
                  </>
                ) : (
                  'Ingresar'
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-[11px] text-slate-400 dark:text-slate-500">
              ELEKTRON METER IoT · Gestión energética multiusuario
            </p>
          </div>
        </motion.section>
      </div>
    </div>
  )
}
