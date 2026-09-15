# Reportes y facturación — v4.5.3 PRO

## Mejoras

- Rediseño completo de la pantalla `Reportes` para que el cliente vea primero el total a pagar.
- Facturación mensual basada en `billingStartDate` configurada en el sistema.
- Selector de ciclos mensuales y acceso rápido a los últimos ciclos.
- Consulta por periodo personalizado con fechas inicial/final.
- Atajos: últimos 7 días, últimos 30 días y mes actual.
- Generación de factura/comprobante PDF solo cuando existen lecturas.
- Aseo urbano y alumbrado público son de solo lectura en Reportes y provienen de `Configuración → Tarifas y variables`.
- Los cálculos usan una única fuente de tarifas:
  - `kWh × precio Bs/kWh`
  - `cargo fijo + alumbrado + aseo + otros`
  - `total = energía + cargos`
- Manejo visual de carga, error y reintento de configuración.
- La pantalla aprovecha mejor el ancho disponible y es responsive.

## API utilizada

- `GET /configuracion/tarifas`
- `GET /configuracion/calibracion`
- `GET /historial?from=YYYY-MM-DD&to=YYYY-MM-DD&limit=500&page=1`

## Importante sobre el zoom del navegador

Si toda la interfaz aparece diminuta como si estuviera alejada, eso normalmente corresponde al zoom de Chrome y no al CSS de Reportes. Presiona `Ctrl + 0` para volver al 100%.
