import { create } from 'zustand'

// Misma clave usada por el script anti-FOUC en index.html
const STORAGE_KEY = 'elektron_theme'

function applyThemeClass(theme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'dark') root.classList.add('dark')
  else root.classList.remove('dark')
}

function getInitialTheme() {
  if (typeof window === 'undefined') return 'dark'
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'dark' || stored === 'light') return stored
  } catch {
    // localStorage no disponible (modo privado, etc.)
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
}

/**
 * Store de tema (claro/oscuro) para toda la app.
 * No tiene relación con el backend/telemetría: es puramente de UI.
 */
const useThemeStore = create((set, get) => ({
  theme: getInitialTheme(),

  toggle: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark'
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {}
    applyThemeClass(next)
    set({ theme: next })
  },

  setTheme: (theme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme)
    } catch {}
    applyThemeClass(theme)
    set({ theme })
  },
}))

export default useThemeStore
