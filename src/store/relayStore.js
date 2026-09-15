import { create } from 'zustand'

/**
 * Estado del relay compartido entre Dashboard y el interruptor virtual.
 *  - estado: 'ON' | 'OFF' | null (todavía no se conoce)
 *  - online: si el backend confirma que el broker MQTT está conectado
 *  - pending: true mientras se espera la confirmación tras un toggle
 */
const useRelayStore = create((set) => ({
  estado: null,
  online: false,
  pending: false,

  setEstado: (estado) => set({ estado, pending: false }),
  setOnline: (online) => set({ online }),
  setPending: (pending) => set({ pending }),
}))

export default useRelayStore
