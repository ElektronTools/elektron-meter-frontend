import { create } from 'zustand'

/**
 * Buffer de telemetría en memoria para el monitor en tiempo real.
 *
 * No guarda histórico en PostgreSQL.
 * No cambia la frecuencia de la ESP32.
 * El Dashboard decide si visualiza cada 1, 5 o 10 segundos.
 */
const MAX_POINTS = 1800 // 30 min si la ESP32 entrega 1 evento/s

const useTelemetryStore = create((set) => ({
  points: [],

  clear: () => set({ points: [] }),

  addPoint: (point) => {
    set((state) => {
      const timestamp = point.timestamp || ''
      const identity =
        point.messageId ||
        `${timestamp}|${point.voltage ?? ''}|${point.current ?? ''}|${point.powerW ?? ''}`

      // Evita duplicados sin alterar el dato recibido.
      if (state.points.some((item) => item.identity === identity)) {
        return state
      }

      const next = [
        ...state.points,
        {
          ...point,
          identity,
        },
      ]

      return {
        points:
          next.length > MAX_POINTS
            ? next.slice(next.length - MAX_POINTS)
            : next,
      }
    })
  },
}))

export default useTelemetryStore
