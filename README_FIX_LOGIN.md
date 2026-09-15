# Fix v4.5.1 — Login / Tailwind

Corrección del login cuando el logo se mostraba a su tamaño nativo.

- Se añadieron `tailwind.config.cjs` y `postcss.config.cjs`.
- Se definieron explícitamente las rutas `content` de Tailwind.
- El logo del login tiene tamaño CSS físico explícito.
- No cambia la lógica de telemetría, histórico, facturación ni Socket.IO.

Ejecutar:

```bash
npm ci
npm run dev -- --force
```

Si Vite estaba ejecutándose, detenerlo y arrancarlo nuevamente.
