# ElektronMeter Frontend v4.5.0 FINAL PRO

## Tiempo real
- Potencia, corriente y FP llegan por Socket.IO cada 1 s.
- Voltaje se representa en el gráfico respetando la actualización visual de 5 s.
- Nuevo gráfico de tiempo real de ventana móvil de 60 s.
- Sin consultas PostgreSQL para el gráfico LIVE.
- El histórico PostgreSQL continúa separado: 10 min / 30 min / 1 h.
- No se incluye el bloque "Señal en vivo · últimos 2 minutos".

## Arquitectura
LIVE: ESP32 -> MQTT -> Backend -> Socket.IO -> Dashboard
HISTÓRICO: ESP32 -> MQTT -> Backend -> PostgreSQL -> Dashboard
