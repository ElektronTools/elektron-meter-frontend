import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  timeout: 12000,
})

const device = () => localStorage.getItem('elektron_device_id')

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export const normalizeMeasurement = (row = {}) => {
  const powerKw = numberOrNull(row.activePowerKw ?? row.potencia_kw ?? row.powerKw)
  const powerW = numberOrNull(row.activePowerW ?? row.potencia_w ?? row.powerW ?? row.potencia) ?? (powerKw == null ? null : powerKw * 1000)
  const apparentKva = numberOrNull(row.apparentPowerKva ?? row.potencia_aparente_kva)
  const apparentVA = numberOrNull(row.apparentPowerVA ?? row.potencia_aparente_va) ?? (apparentKva == null ? null : apparentKva * 1000)
  const voltage = numberOrNull(row.voltage ?? row.voltaje)
  const current = numberOrNull(row.current ?? row.corriente)
  const powerFactor = numberOrNull(row.powerFactor ?? row.factor_potencia)
  const energyDeltaKwh = numberOrNull(row.energyKwhDelta ?? row.energia_kwh_delta)
  const energyTotalKwh = numberOrNull(row.energyKwhTotal ?? row.energia_kwh_total ?? row.energia_kwh)
  const quality = row.quality ?? row.calidad_medicion ?? null

  return {
    ...row,
    timestamp: row.timestamp ?? row.timestampDevice ?? row.medido_en ?? row.fecha,
    fecha: row.fecha ?? row.medido_en ?? row.timestamp,
    voltage,
    current,
    voltaje: voltage,
    corriente: current,
    powerKw,
    powerW,
    activePowerKw: powerKw,
    activePowerW: powerW,
    potencia: powerW,
    apparentPowerKva: apparentKva,
    apparentPowerVA: apparentVA,
    potencia_aparente_kva: apparentKva,
    potencia_aparente_va: apparentVA,
    powerFactor,
    factorPotencia: powerFactor,
    energyKwhDelta: energyDeltaKwh,
    energyKwhTotal: energyTotalKwh,
    energyWhDelta: numberOrNull(row.energyWhDelta ?? row.energia_wh_delta) ?? (energyDeltaKwh == null ? null : energyDeltaKwh * 1000),
    energyWhTotal: numberOrNull(row.energyWhTotal ?? row.energia_wh_total) ?? (energyTotalKwh == null ? null : energyTotalKwh * 1000),
    quality,
    measurementValid: row.measurementValid ?? row.medicion_valida ?? quality !== 'invalid',
  }
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('elektron_token')
  if (token) config.headers.Authorization = `Bearer ${token}`

  const selectedDevice = device()
  if (selectedDevice) {
    const safeDeviceId = encodeURIComponent(selectedDevice)
    const map = {
      '/datos': `/devices/${safeDeviceId}/telemetry/latest`,
      '/historial': `/devices/${safeDeviceId}/telemetry`,
      '/consumo/mensual': `/devices/${safeDeviceId}/consumption/monthly`,
      '/consumo/ciclos': `/devices/${safeDeviceId}/consumption/cycles`,
      '/relay/estado': `/devices/${safeDeviceId}/relay`,
      '/relay/set': `/devices/${safeDeviceId}/relay`,
      '/relay/historial': `/devices/${safeDeviceId}/relay/history`,
      '/configuracion/calibracion': `/devices/${safeDeviceId}/config`,
    }
    for (const [legacyPath, devicePath] of Object.entries(map)) {
      if (config.url === legacyPath || config.url?.startsWith(`${legacyPath}?`)) {
        config.url = config.url.replace(legacyPath, devicePath)
        break
      }
    }
  }
  return config
})

api.interceptors.response.use((response) => {
  const url = response.config.url || ''
  const data = response.data

  if (url.includes('/telemetry/latest') && data) {
    response.data = normalizeMeasurement(data)
  } else if (url.includes('/telemetry/recent') && data?.data) {
    response.data = {
      ...data,
      data: data.data.map(normalizeMeasurement),
    }
  } else if (url.includes('/telemetry?') && data?.data) {
    response.data = {
      ...data,
      data: data.data.map(normalizeMeasurement),
      summary: data.summary
        ? {
            ...data.summary,
            averagePower: Number(data.summary.averagePowerKw || 0) * 1000,
            averagePowerW: Number(data.summary.averagePowerW ?? data.summary.averagePowerKw ?? 0) * (data.summary.averagePowerW == null ? 1000 : 1),
            maxPowerW: Number(data.summary.maxPowerW ?? data.summary.maxPowerKw ?? 0) * (data.summary.maxPowerW == null ? 1000 : 1),
            averageApparentPowerVA: Number(data.summary.averageApparentPowerVA ?? data.summary.averageApparentPowerKva ?? 0) * (data.summary.averageApparentPowerVA == null ? 1000 : 1),
            maxApparentPowerVA: Number(data.summary.maxApparentPowerVA ?? data.summary.maxApparentPowerKva ?? 0) * (data.summary.maxApparentPowerVA == null ? 1000 : 1),
            energyKwh: Number(data.summary.energyKwh || 0),
          }
        : data.summary,
    }
  } else if (url.includes('/consumption/monthly') && data) {
    response.data = {
      ...data,
      n: data.num_registros,
      hasData: data.has_data ?? Number(data.num_registros || 0) > 0,
      billingStatus: data.billing_status ?? (Number(data.num_registros || 0) > 0 ? 'ready' : 'pending_measurements'),
      precio_bs_kwh: numberOrNull(data.precio_bs_kwh),
      cargo_fijo: numberOrNull(data.cargo_fijo_bs),
      tasas: {
        alumbrado_publico: numberOrNull(data.alumbrado_bs),
        aseo_urbano: numberOrNull(data.aseo_bs),
      },
      otros_cargos_bs: numberOrNull(data.otros_bs),
      averageVoltage: numberOrNull(data.promedio_voltaje),
      maxVoltage: numberOrNull(data.maximo_voltaje),
      averageCurrent: numberOrNull(data.promedio_corriente),
      maxCurrent: numberOrNull(data.maxima_corriente),
      averagePowerKw: numberOrNull(data.promedio_potencia_kw),
      maxPowerKw: numberOrNull(data.maxima_potencia_kw),
      averagePowerW: numberOrNull(data.promedio_potencia_kw) == null ? null : Number(data.promedio_potencia_kw) * 1000,
      maxPowerW: numberOrNull(data.maxima_potencia_kw) == null ? null : Number(data.maxima_potencia_kw) * 1000,
      averageApparentPowerKva: numberOrNull(data.promedio_potencia_aparente_kva),
      maxApparentPowerKva: numberOrNull(data.maxima_potencia_aparente_kva),
      averageApparentPowerVA: numberOrNull(data.promedio_potencia_aparente_kva) == null ? null : Number(data.promedio_potencia_aparente_kva) * 1000,
      maxApparentPowerVA: numberOrNull(data.maxima_potencia_aparente_kva) == null ? null : Number(data.maxima_potencia_aparente_kva) * 1000,
      averagePowerFactor: numberOrNull(data.promedio_factor_potencia),
    }
  } else if (url.includes('/relay') && data && typeof data === 'object' && !Array.isArray(data)) {
    response.data = {
      ...data,
      connected: Boolean(data.online ?? data.connected),
      mqttConnected: Boolean(data.mqtt?.connected ?? data.mqttConnected),
    }
  }

  return response
}, async (error) => {
  if (error.response?.data?.message) error.message = error.response.data.message
  if (error.response?.status === 401) {
    localStorage.removeItem('elektron_token')
    localStorage.removeItem('elektron_user')
    if (location.pathname !== '/login') location.href = '/login'
  }
  return Promise.reject(error)
})

export default api
