# ElektronMeter v4.5.0 — Monitor Real-Time FINAL

## Objetivo

Esta versión modifica únicamente la capa visual del Dashboard para trabajar como monitor comercial en tiempo real.

### Características

- Selección de variable:
  - Potencia activa (W)
  - Voltaje (V)
  - Corriente (A)
- Selección de frecuencia visual:
  - 1 segundo
  - 5 segundos
  - 10 segundos
- Datos recibidos mediante Socket.IO.
- El muestreo 1/5/10 s es exclusivamente visual.
- No modifica el firmware de la ESP32.
- No publica comandos MQTT adicionales.
- No modifica calibración, tarifas, cálculos ni configuración del sistema.
- Se elimina de esta pantalla la consulta/renderizado del histórico PostgreSQL.
- Se conserva el control de relay y BillingCycles del sistema existente.
- Buffer de telemetría en RAM limitado a 1800 puntos.

## Instalación

```bash
npm install
npm run dev
```

Abrir la URL mostrada por Vite.

## Variables .env

Mantener las variables actuales del proyecto, especialmente:

```env
VITE_API_URL=...
VITE_WS_URL=...
```

No cambiar la configuración de la ESP32.

## Comportamiento del gráfico

La ESP32 puede continuar enviando su telemetría con su configuración actual.

El Dashboard recibe esos eventos y los conserva temporalmente en RAM:

- 1 s: toma aproximadamente un punto por segundo.
- 5 s: toma aproximadamente un punto cada cinco segundos.
- 10 s: toma aproximadamente un punto cada diez segundos.

Cambiar el selector no reinicia MQTT, Socket.IO, calibración, relay, facturación ni almacenamiento.
