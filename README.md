# ElektronMeter Frontend v4.3.1

Corrección de histórico PostgreSQL y dashboard compacto.
- Tiempo real I/P/FP: 1 s (según firmware).
- Histórico: 10 min / 30 min / 1 h desde PostgreSQL.
- Fallback automático al endpoint histórico si `/telemetry/recent` no está disponible.
- Sin panel "Señal en vivo · últimos 2 minutos".
- Consumo/costo del ciclo de facturación debajo del histórico.

Configurar `.env` a partir de `.env.example`.
