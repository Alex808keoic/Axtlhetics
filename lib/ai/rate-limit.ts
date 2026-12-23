/**
 * Límite de uso de AXIS en el servidor (D-070, bloque 3), como en Mentax: 40
 * mensajes cada 10 minutos por persona, para que nadie pueda gastar la cuota
 * de los proveedores.
 *
 * Ventana fija en Redis (el de los avisos de entreno, D-044): una clave por
 * persona y ventana, `INCR` y caducidad. La persona es un resumen de su IP, que
 * no se puede revertir: no se guarda la IP. Sin Redis configurado, o si Redis
 * falla, se deja pasar: la conversación no se rompe por el límite, y el
 * firewall de Vercel (`RATE_LIMIT`) sigue por delante.
 *
 * Sin SDK: una petición REST con el `fetch` que se inyecta.
 */

import { createHash } from 'node:crypto'

export const AXIS_RATE_LIMIT = { prefix: 'axis-ai', requests: 40, windowSeconds: 600 } as const
/**
 * Las segundas peticiones de un mensaje (D-136), con su propia cuenta: el límite
 * es de mensajes. Lo dice el navegador, así que también tienen tope: mintiendo
 * se llega, como mucho, al doble.
 */
export const CONTINUATION_RATE_LIMIT = { ...AXIS_RATE_LIMIT, prefix: 'axis-ai-2' } as const
/** Los avisos de entreno (auditoría S1): suscribirse, quitarse y probar, 20 cada 10 minutos. */
export const PUSH_RATE_LIMIT = { prefix: 'push', requests: 20, windowSeconds: 600 } as const

export type RateLimit = { prefix: string; requests: number; windowSeconds: number }

export type RateLimiter = (clientKey: string) => Promise<boolean>

/** La persona que llama, como resumen de su IP. `null` si no se sabe: entonces no se limita por persona. */
export function clientKeyOf(headers: Headers, prefix: string = AXIS_RATE_LIMIT.prefix): string | null {
  const ip = (headers.get('x-forwarded-for')?.split(',')[0] ?? headers.get('x-real-ip') ?? '').trim()
  if (!ip) return null
  return createHash('sha256').update(`${prefix}:${ip}`).digest('hex').slice(0, 32)
}

export function createRateLimiter(
  config: { url: string; token: string } | null,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
  limit: RateLimit = AXIS_RATE_LIMIT,
): RateLimiter {
  return async (clientKey) => {
    if (!config) return true
    const window = Math.floor(now() / (limit.windowSeconds * 1000))
    const key = `${limit.prefix}:rl:${clientKey}:${window}`
    try {
      const response = await fetchImpl(`${config.url}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, limit.windowSeconds],
        ]),
        signal: AbortSignal.timeout(1500),
      })
      if (!response.ok) return true
      const results = (await response.json()) as { result?: unknown }[]
      const count = results[0]?.result
      return typeof count !== 'number' || count <= limit.requests
    } catch {
      return true
    }
  }
}
