'use client'

import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'

/**
 * «Sin conexión» arriba mientras no hay red (D-101). AXTHLETICS funciona entera sin
 * conexión (los datos viven en el dispositivo); esto solo avisa de que AXIS responde
 * con el motor local. Con conexión no pinta nada.
 */
export function OfflineBadge() {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  if (online) return null
  return (
    <div className="flex justify-center px-5 pt-[calc(0.5rem+env(safe-area-inset-top))]">
      <p role="status" className="inline-flex items-center gap-2 rounded-full bg-axis-soft px-3 py-1.5 text-caption font-semibold text-muted-foreground">
        <WifiOff size={14} aria-hidden />
        Sin conexión · AXIS responde con tus datos locales
      </p>
    </div>
  )
}
