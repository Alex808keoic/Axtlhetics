'use client'

import { useEffect } from 'react'

/**
 * Registra el service worker que permite abrir la app sin conexión.
 *
 * No pinta nada. Solo en producción: en desarrollo, una caché por delante del
 * servidor confunde más de lo que ayuda.
 *
 * Si el registro falla no se hace nada: la app funciona igual, solo que necesita
 * conexión para arrancar.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return
    if (!('serviceWorker' in navigator)) return

    // Tras la carga, para no competir por ancho de banda con la propia app.
    const register = () => {
      void navigator.serviceWorker
        .register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then((registration) => {
          // Lo que esta página ya descargó antes de que existiera el service worker (D-101):
          // que lo guarde ya, para abrir sin conexión desde la primera visita.
          const urls = performance
            .getEntriesByType('resource')
            .map((entry) => entry.name)
            .filter((name) => name.startsWith(`${location.origin}/_next/static/`))
          registration.active?.postMessage({ type: 'cache-urls', urls })
        })
        .catch(() => {})
    }

    if (document.readyState === 'complete') {
      register()
      return
    }

    window.addEventListener('load', register)
    return () => window.removeEventListener('load', register)
  }, [])

  return null
}
