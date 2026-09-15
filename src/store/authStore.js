import { create } from 'zustand'

const saved = () => {
  try { return JSON.parse(localStorage.getItem('elektron_user')) }
  catch { return null }
}

const currentDevice = () => localStorage.getItem('elektron_device_id') || ''

const useAuthStore = create((set) => ({
  user: saved(),
  token: localStorage.getItem('elektron_token'),
  deviceId: currentDevice(),

  login: (user, token, refreshToken) => {
    localStorage.setItem('elektron_user', JSON.stringify(user))
    localStorage.setItem('elektron_token', token)
    if (refreshToken) localStorage.setItem('elektron_refresh', refreshToken)

    // El dispositivo activo pertenece a la sesión anterior. Se elimina para
    // que DevicePicker seleccione uno autorizado para el usuario que ingresó.
    localStorage.removeItem('elektron_device_id')
    set({ user, token, deviceId: '' })
  },

  logout: () => {
    ['elektron_user', 'elektron_token', 'elektron_refresh', 'elektron_device_id']
      .forEach((key) => localStorage.removeItem(key))
    set({ user: null, token: null, deviceId: '' })
  },

  hydrate: () => set({
    user: saved(),
    token: localStorage.getItem('elektron_token'),
    deviceId: currentDevice(),
  }),

  setDevice: (id) => {
    if (id) localStorage.setItem('elektron_device_id', id)
    else localStorage.removeItem('elektron_device_id')
    set({ deviceId: id || '' })
  },
}))

export default useAuthStore
