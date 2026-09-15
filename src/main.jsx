import React from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import './styles.css'

/**
 * Cliente global de datos.
 * Estas opciones por defecto hacen que TODA la aplicación se mantenga
 * actualizada sola, sin que el usuario tenga que pulsar "actualizar":
 *  - refetchOnWindowFocus: al volver a la pestaña, revalida.
 *  - refetchOnReconnect: al recuperar la red, revalida.
 *  - staleTime corto: los datos se consideran frescos apenas unos segundos.
 * Cada pantalla puede además definir su propio refetchInterval en vivo.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      staleTime: 5_000,
      retry: 1,
    },
  },
})

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
)
