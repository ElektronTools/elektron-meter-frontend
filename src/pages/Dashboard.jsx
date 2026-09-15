import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { initSocket } from '../services/socket'
import api, { normalizeMeasurement } from '../services/api'
import useAuthStore from '../store/authStore'
import useTelemetryStore from '../store/telemetryStore'
import useRelayStore from '../store/relayStore'
import Panel from '../components/Panel'
import Gauge from '../components/Gauge'
import RelaySwitch from '../components/RelaySwitch'
import StatusBadge from '../components/StatusBadge'
import BillingCycles from '../components/BillingCycles'

/**
 * ELEKTRON METER — Monitor en tiempo real
 *
 * IMPORTANTE:
 * - No modifica el firmware ESP32.
 * - No modifica configuraciones, calibraciones ni cálculos del sistema.
 * - No consulta ni representa el histórico PostgreSQL en esta pantalla.
 * - La selección 1/5/10 s solo controla el muestreo VISUAL del gráfico.
 * - Los datos llegan por Socket.IO con la frecuencia que entrega la ESP32.
 */

const METRICS = {
  power: {
    key: 'powerW',
    label: 'Potencia',
    unit: 'W',
    decimals: 1,
    color: '#6366f1',
    minDomain: 0,
  },
  voltage: {
    key: 'voltage',
    label: 'Voltaje',
    unit: 'V',
    decimals: 1,
    color: '#22c55e',
    minDomain: 0,
  },
  current: {
    key: 'current',
    label: 'Corriente',
    unit: 'A',
    decimals: 3,
    color: '#f97316',
    minDomain: 0,
  },
}

const SAMPLE_OPTIONS = [1, 5, 10]
const CHART_POINTS = 60

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const formatNumber = (value, decimals = 2) => {
  const number = numberOrNull(value)
  if (number === null) return '—'
  return number.toLocaleString('es-BO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function Icon({ children }) {
  return <span className="text-cyan-500 dark:text-cyan-400">{children}</span>
}

function ChartTooltip({ active, payload, label, metric }) {
  if (!active || !payload?.length) return null

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xl dark:border-slate-700 dark:bg-slate-950">
      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className="mt-1 text-sm font-black text-slate-800 dark:text-white">
        {formatNumber(payload[0]?.value, metric.decimals)} {metric.unit}
      </div>
    </div>
  )
}

function MetricSelector({ value, onChange }) {
  return (
    <div className="flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950/60">
      {Object.entries(METRICS).map(([key, metric]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          className={[
            'rounded-lg px-3 py-2 text-xs font-bold transition',
            value === key
              ? 'bg-cyan-500 text-slate-950 shadow-sm'
              : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
          ].join(' ')}
        >
          {metric.label}
        </button>
      ))}
    </div>
  )
}

function SampleSelector({ value, onChange }) {
  return (
    <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950/60">
      {SAMPLE_OPTIONS.map((seconds) => (
        <button
          key={seconds}
          type="button"
          onClick={() => onChange(seconds)}
          className={[
            'rounded-lg px-3 py-2 text-xs font-bold transition',
            value === seconds
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
          ].join(' ')}
        >
          {seconds} s
        </button>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const deviceId = useAuthStore((state) => state.deviceId)
  const addPoint = useTelemetryStore((state) => state.addPoint)
  const telemetryPoints = useTelemetryStore((state) => state.points)
  const clearPoints = useTelemetryStore((state) => state.clear)

  const setRelayState = useRelayStore((state) => state.setEstado)
  const setRelayOnline = useRelayStore((state) => state.setOnline)

  const [socketConnected, setSocketConnected] = useState(false)
  const [mqttConnected, setMqttConnected] = useState(false)
  const [last, setLast] = useState(null)

  const [chartMetric, setChartMetric] = useState('power')
  const [sampleSeconds, setSampleSeconds] = useState(1)

  const devicesQuery = useQuery(
    ['dashboard-devices'],
    () => api.get('/dispositivos').then((response) => response.data?.data || []),
    {
      staleTime: 30000,
      retry: 2,
    },
  )

  const selectedDevice = devicesQuery.data?.find(
    (device) => device.device_id === deviceId,
  )
  const isRelayOnly = selectedDevice?.tipo === 'ESP8266_RELAY'

  // Al cambiar de dispositivo, el gráfico comienza limpio.
  useEffect(() => {
    clearPoints()
    setLast(null)
  }, [deviceId, clearPoints])

  // Socket.IO: recibe la telemetría que ya produce la ESP32.
  // Aquí NO se publica nada y NO se cambia ningún intervalo del dispositivo.
  useEffect(() => {
    if (!deviceId) return undefined

    const socket = initSocket()

    const onConnect = () => setSocketConnected(true)
    const onDisconnect = () => setSocketConnected(false)
    const onConnectError = () => setSocketConnected(false)

    const onMqttStatus = (data) => {
      setMqttConnected(Boolean(data?.connected))
    }

    const onTelemetry = (raw) => {
      if (!raw) return

      const incomingDeviceId = String(raw.deviceId || raw.device_id || '')
      if (incomingDeviceId !== String(deviceId)) return

      const measurement = normalizeMeasurement(raw)
      const timestamp = measurement.timestamp || new Date().toISOString()

      setLast((previous) => ({
        ...(previous || {}),
        ...measurement,
        timestamp,
        voltage: numberOrNull(measurement.voltage) ?? previous?.voltage ?? null,
        current: numberOrNull(measurement.current) ?? previous?.current ?? null,
        powerW: numberOrNull(measurement.powerW) ?? previous?.powerW ?? null,
        powerFactor:
          numberOrNull(measurement.powerFactor) ?? previous?.powerFactor ?? null,
        apparentPowerVA:
          numberOrNull(measurement.apparentPowerVA) ??
          previous?.apparentPowerVA ??
          null,
        energyKwhTotal:
          numberOrNull(measurement.energyKwhTotal) ??
          previous?.energyKwhTotal ??
          null,
      }))

      // Guardamos los eventos recibidos en RAM.
      // La frecuencia visual se aplica únicamente al construir el gráfico.
      addPoint({
        ...measurement,
        timestamp,
      })
    }

    setSocketConnected(Boolean(socket.connected))

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.on('mqtt_status', onMqttStatus)
    socket.on('telemetry', onTelemetry)

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.off('mqtt_status', onMqttStatus)
      socket.off('telemetry', onTelemetry)
    }
  }, [deviceId, addPoint])

  // Fallback para mostrar el último valor si se abre la pantalla antes
  // de recibir el primer evento Socket.IO.
  const latestQuery = useQuery(
    ['dashboard-latest', deviceId],
    () => api.get('/datos').then((response) => response.data),
    {
      enabled: Boolean(deviceId) && !isRelayOnly,
      staleTime: 0,
      refetchInterval: 30000,
      retry: 2,
      onSuccess: (raw) => {
        const measurement = normalizeMeasurement(raw)

        setLast((previous) => ({
          ...(previous || {}),
          ...measurement,
          voltage: numberOrNull(measurement.voltage) ?? previous?.voltage ?? null,
          current: numberOrNull(measurement.current) ?? previous?.current ?? null,
          powerW: numberOrNull(measurement.powerW) ?? previous?.powerW ?? null,
          powerFactor:
            numberOrNull(measurement.powerFactor) ?? previous?.powerFactor ?? null,
          apparentPowerVA:
            numberOrNull(measurement.apparentPowerVA) ??
            previous?.apparentPowerVA ??
            null,
          energyKwhTotal:
            numberOrNull(measurement.energyKwhTotal) ??
            previous?.energyKwhTotal ??
            null,
        }))
      },
    },
  )

  // El estado del relay se mantiene independiente del gráfico.
  const relayQuery = useQuery(
    ['relay-status', deviceId],
    () => api.get('/relay/estado').then((response) => response.data),
    {
      enabled: Boolean(deviceId),
      refetchInterval: 5000,
      retry: 2,
      onSuccess: (data) => {
        if (data?.estado) setRelayState(data.estado)
        setRelayOnline(Boolean(data?.online ?? data?.connected))
        setMqttConnected(
          Boolean(data?.mqttConnected ?? data?.mqtt?.connected),
        )
      },
      onError: () => setRelayOnline(false),
    },
  )

  const activeMetric = METRICS[chartMetric]

  /**
   * Muestreo visual:
   * La ESP32 puede entregar 1 dato/s.
   * 1 s -> toma 1 de cada 1 evento
   * 5 s -> toma 1 de cada 5 segundos
   * 10 s -> toma 1 de cada 10 segundos
   *
   * No se toca el firmware ni el almacenamiento del backend.
   */
  const liveChart = useMemo(() => {
    const raw = telemetryPoints
      .map((point) => {
        const timestamp = point.timestamp
          ? new Date(point.timestamp)
          : null

        return {
          ...point,
          timeMs:
            timestamp && !Number.isNaN(timestamp.getTime())
              ? timestamp.getTime()
              : null,
        }
      })
      .filter((point) => numberOrNull(point[activeMetric.key]) !== null)

    if (!raw.length) return []

    const selected = []
    let lastAcceptedAt = null
    const intervalMs = sampleSeconds * 1000

    for (const point of raw) {
      if (point.timeMs === null) {
        if (!selected.length) selected.push(point)
        continue
      }

      if (lastAcceptedAt === null || point.timeMs - lastAcceptedAt >= intervalMs) {
        selected.push(point)
        lastAcceptedAt = point.timeMs
      }
    }

    return selected
      .slice(-CHART_POINTS)
      .map((point) => {
        const date = point.timeMs ? new Date(point.timeMs) : null

        return {
          timestamp: point.timestamp,
          label:
            date && !Number.isNaN(date.getTime())
              ? date.toLocaleTimeString('es-BO', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })
              : '—',
          value: numberOrNull(point[activeMetric.key]),
        }
      })
  }, [telemetryPoints, activeMetric.key, sampleSeconds])

  const liveStats = useMemo(() => {
    const values = liveChart
      .map((point) => point.value)
      .filter((value) => value !== null)

    if (!values.length) return null

    return {
      min: Math.min(...values),
      avg: values.reduce((sum, value) => sum + value, 0) / values.length,
      max: Math.max(...values),
    }
  }, [liveChart])

  const current = numberOrNull(last?.current)
  const voltage = numberOrNull(last?.voltage)
  const power = numberOrNull(last?.powerW)
  const pf = numberOrNull(last?.powerFactor)
  const apparent = numberOrNull(last?.apparentPowerVA)
  const energy = numberOrNull(last?.energyKwhTotal)

  if (isRelayOnly) {
    return (
      <div className="space-y-6">
        <Panel title="Control del dispositivo" icon={<Icon>⚡</Icon>}>
          <div className="grid gap-5 lg:grid-cols-2">
            <RelaySwitch />

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/30">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Estado de conexión
              </div>
              <div className="mt-4 text-2xl font-black">
                {relayQuery.data?.online ? 'Conectado' : 'Sin conexión'}
              </div>
              <div className="mt-2 text-sm text-slate-500">
                Control remoto mediante ESP8266-01.
              </div>
            </div>
          </div>
        </Panel>
      </div>
    )
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-500">
            ElektronMeter · Monitor
          </div>

          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Monitoreo en tiempo real
          </h1>

          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Telemetría de la ESP32 · gráfico independiente · sin modificar configuración
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge
            status={socketConnected ? 'online' : 'offline'}
            pulse={socketConnected}
          >
            {socketConnected ? 'Tiempo real' : 'Socket desconectado'}
          </StatusBadge>

          <StatusBadge status={mqttConnected ? 'online' : 'warning'}>
            {mqttConnected ? 'MQTT' : 'MQTT sin enlace'}
          </StatusBadge>
        </div>
      </motion.div>

      {/* Indicadores principales */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Panel title="Potencia activa" icon={<Icon>⚡</Icon>}>
          <Gauge
            value={power}
            min={0}
            max={Math.max(1000, power || 1000)}
            unit="W"
            label="Potencia"
            color="#6366f1"
            decimals={1}
            loading={power == null && latestQuery.isLoading}
          />
        </Panel>

        <Panel title="Voltaje" icon={<Icon>◉</Icon>}>
          <Gauge
            value={voltage}
            min={180}
            max={260}
            unit="V"
            label="Voltaje"
            color="#22c55e"
            decimals={1}
            loading={voltage == null && latestQuery.isLoading}
          />
        </Panel>

        <Panel title="Corriente" icon={<Icon>∿</Icon>}>
          <Gauge
            value={current}
            min={0}
            max={Math.max(10, current || 10)}
            unit="A"
            label="Corriente"
            color="#f97316"
            decimals={3}
            loading={current == null && latestQuery.isLoading}
          />
        </Panel>

        <Panel title="Control de suministro" icon={<Icon>⚡</Icon>}>
          <RelaySwitch />
        </Panel>
      </div>

      {/* Valores numéricos */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Potencia', `${formatNumber(power, 2)} W`],
          ['Voltaje', `${formatNumber(voltage, 2)} V`],
          ['Corriente', `${formatNumber(current, 3)} A`],
          ['Aparente', `${formatNumber(apparent, 2)} VA`],
          ['Factor de potencia', formatNumber(pf, 3)],
          ['Energía acumulada', `${formatNumber(energy, 3)} kWh`],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
              {label}
            </div>

            <div className="mt-1 text-sm font-black tabular-nums text-slate-800 dark:text-slate-100">
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* Gráfico exclusivamente en tiempo real */}
      <Panel
        title={`${activeMetric.label} · Tiempo real`}
        icon={<Icon>⌁</Icon>}
        actions={
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <MetricSelector value={chartMetric} onChange={setChartMetric} />
            <SampleSelector
              value={sampleSeconds}
              onChange={setSampleSeconds}
            />
          </div>
        }
      >
        <div className="mb-4 rounded-xl border border-cyan-200/60 bg-cyan-50/50 px-3 py-3 dark:border-cyan-900/60 dark:bg-cyan-950/20">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.12em] text-cyan-600 dark:text-cyan-400">
                Monitor en vivo
              </div>

              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Mostrando {activeMetric.label.toLowerCase()} cada {sampleSeconds} segundo
                {sampleSeconds !== 1 ? 's' : ''}. Esta selección solo afecta el gráfico.
              </div>
            </div>

            <StatusBadge
              status={socketConnected ? 'online' : 'offline'}
              pulse={socketConnected}
            >
              {liveChart.length} puntos visibles
            </StatusBadge>
          </div>
        </div>

        {liveChart.length === 0 ? (
          <div className="grid h-80 place-items-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
            <div className="text-center">
              <div className="mx-auto h-8 w-8 animate-pulse rounded-full bg-cyan-500/20" />
              <p className="mt-3 text-sm font-bold text-slate-500 dark:text-slate-300">
                Esperando telemetría de la ESP32…
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Verifica la conexión WiFi/MQTT y el estado del Socket.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={liveChart}
                  margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-slate-200 dark:stroke-slate-800"
                  />

                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={30}
                  />

                  <YAxis
                    tick={{ fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    width={55}
                    domain={[activeMetric.minDomain, 'auto']}
                  />

                  <Tooltip
                    content={
                      <ChartTooltip
                        metric={activeMetric}
                      />
                    }
                  />

                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={activeMetric.color}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {liveStats && (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  ['Mínimo', liveStats.min],
                  ['Promedio', liveStats.avg],
                  ['Máximo', liveStats.max],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/30"
                  >
                    <div className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
                      {label}
                    </div>

                    <div className="mt-1 text-sm font-black tabular-nums text-slate-800 dark:text-slate-100">
                      {formatNumber(value, activeMetric.decimals)} {activeMetric.unit}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Panel>

      {/* Se conserva porque forma parte del sistema comercial. */}
      <BillingCycles />
    </div>
  )
}
