'use client'

/**
 * Estado de la conexión con la app AXIS del ecosistema (D-076) y envío automático.
 *
 * Funciona aunque nunca se conecte: sin sesión guardada no carga la librería ni
 * hace ninguna petición. Con sesión y consentimiento, envía los resúmenes al
 * abrir la app, al volver a ella, al salir y, a la vista, en cuanto cambian (se
 * mira cada minuto; D-085). Si falla, no molesta: se vuelve a intentar en la
 * siguiente ocasión. AXTHLETICS nunca espera a AXIS.
 *
 * Con sesión, además, la copia en la nube (`cloud`, D-081): tus datos en cualquier
 * dispositivo donde entres con la misma cuenta. La pantalla no se actualiza sola al
 * cambiar la base, así que si al abrir o volver a la app llega algo, se recarga.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getRepositories } from '@/lib/data'
import { buildWeeklySnapshots } from '@/lib/domain/ecosystem/snapshot'
import type { AxthleticsMetric } from '@/lib/domain/ecosystem/sharing'
import { useAxtlhetics } from '@/lib/state/store'
import { axthleticsSyncAdapter } from './axthletics-sync'
import { markRestorePending, useCloudSync, type CloudSyncApi } from './use-cloud-sync'
import { forgetAccess } from '@/lib/access/use-access'
import {
  deleteSharedData,
  ecosystemClient,
  hasEcosystemSignal,
  pushSnapshots,
  signInWithGoogle,
  signOutOfEcosystem,
  watchEcosystemSession,
} from './ecosystem-client'

export type EcosystemAccount =
  | { status: 'checking' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; email: string | null; userId: string }

export type EcosystemApi = {
  account: EcosystemAccount
  /** Último envío correcto en esta sesión de la app, o `null`. */
  lastSentAt: string | null
  /** El último envío falló (sin red o AXIS no responde). */
  failed: boolean
  signIn(): Promise<string | null>
  /**
   * Entrar con Google desde la pantalla de acceso (obligatorio, D-036 de AXIS). Si este dispositivo aún no tiene
   * tu perfil, al volver se recuperan tus datos de la nube; si ya lo tiene, no se toca nada.
   */
  enter(): Promise<string | null>
  /** «¿Ya usas la app?»: entra con Google y, al volver, recupera los datos de la nube. */
  restoreWithGoogle(): Promise<string | null>
  /** Confirma qué se comparte y envía la historia completa. */
  share(metrics: AxthleticsMetric[]): Promise<boolean>
  /** Deja de compartir y borra en AXIS todo lo recibido de AXTHLETICS. */
  stopSharing(): Promise<boolean>
  signOut(): Promise<void>
  /** Copia en la nube de tus datos (independiente de lo que se comparte con AXIS). */
  cloud: CloudSyncApi
}

const APP_VERSION = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'dev'

/** Con la app a la vista, cada cuánto se mira si hay algo nuevo para AXIS. */
const PUSH_CHECK_MS = 60_000

const EcosystemContext = createContext<EcosystemApi | null>(null)

export function EcosystemProvider({ children }: { children: ReactNode }) {
  const { status, profile, today, setEcosystemSharing, weekView } = useAxtlhetics()
  // El entreno de cada día de esta semana, para Mentax (D-028 de AXIS).
  const trainingDays = useMemo(() => weekView.map((d) => ({ date: d.dayKey, title: d.status === 'rest' ? null : d.title, done: d.status === 'done' })), [weekView])
  const [session, setSession] = useState<Session | null>(null)
  const [account, setAccount] = useState<EcosystemAccount>({ status: 'checking' })
  const [lastSentAt, setLastSentAt] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const cloud = useCloudSync({
    adapter: axthleticsSyncAdapter,
    session,
    getClient: ecosystemClient,
    refreshesItself: false,
    onPulled: () => window.location.reload(),
  })

  useEffect(() => {
    if (!hasEcosystemSignal()) {
      setAccount({ status: 'signedOut' })
      return
    }
    let active = true
    let stop: (() => void) | undefined
    void watchEcosystemSession((next) => {
      setSession(next)
      setAccount(next ? { status: 'signedIn', email: next.user.email ?? null, userId: next.user.id } : { status: 'signedOut' })
    })
      .then((unsubscribe) => {
        if (active) stop = unsubscribe
        else unsubscribe()
      })
      .catch(() => setAccount({ status: 'signedOut' }))
    return () => {
      active = false
      stop?.()
    }
  }, [])

  const push = useCallback(
    async (metrics: readonly AxthleticsMetric[], force: boolean) => {
      const data = await getRepositories().backup.readAll()
      const snapshots = buildWeeklySnapshots({ data, metrics, today, generatedAt: new Date().toISOString(), appVersion: APP_VERSION, trainingDays })
      const result = await pushSnapshots(snapshots, { force })
      if (result === 'sent') {
        setLastSentAt(new Date().toISOString())
        setFailed(false)
      } else if (result === 'failed') {
        setFailed(true)
      }
      return result !== 'failed'
    },
    [today, trainingDays],
  )

  // Envío automático con sesión y consentimiento: al abrir, al volver, al salir y cada
  // minuto a la vista. `pushSnapshots` no hace la petición si nada cambió.
  const sharedMetrics = status === 'ready' && session ? profile?.ecosystem?.metrics : undefined
  const sharedKey = sharedMetrics?.join(',')
  useEffect(() => {
    if (!sharedMetrics) return
    const send = () => void push(sharedMetrics, false).catch(() => setFailed(true))
    send()
    document.addEventListener('visibilitychange', send)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') send()
    }, PUSH_CHECK_MS)
    return () => {
      document.removeEventListener('visibilitychange', send)
      window.clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedKey, push])

  // Navega a Google; la sesión se recoge al volver (`hasEcosystemSignal` ve el `?code=`).
  const signIn = useCallback(() => signInWithGoogle(), [])

  const restoreWithGoogle = useCallback(async () => {
    markRestorePending('axthletics')
    const failure = await signInWithGoogle()
    if (failure) cloud.endRestore()
    return failure
  }, [cloud])

  const fresh = status === 'onboarding'
  const enter = useCallback(async () => {
    if (!fresh) return signInWithGoogle({ returnToProfile: false })
    markRestorePending('axthletics')
    const failure = await signInWithGoogle({ returnToProfile: false })
    if (failure) cloud.endRestore()
    return failure
  }, [fresh, cloud])

  // Si se esperaba recuperar pero al final no hay sesión (se canceló en Google), se sigue.
  const { restoring, endRestore } = cloud
  useEffect(() => {
    if (restoring && account.status === 'signedOut') endRestore()
  }, [restoring, account.status, endRestore])

  const share = useCallback(
    async (metrics: AxthleticsMetric[]) => {
      await setEcosystemSharing({ metrics, since: new Date().toISOString() })
      return push(metrics, true).catch(() => {
        setFailed(true)
        return false
      })
    },
    [setEcosystemSharing, push],
  )

  const stopSharing = useCallback(async () => {
    const deleted = await deleteSharedData().catch(() => false)
    if (!deleted) return false
    await setEcosystemSharing(null)
    setLastSentAt(null)
    return true
  }, [setEcosystemSharing])

  // Al cerrar sesión se olvida también el acceso (el pase del servidor y el último acceso bueno del dispositivo).
  const signOut = useCallback(async () => {
    await forgetAccess()
    await signOutOfEcosystem()
  }, [])

  const value = useMemo<EcosystemApi>(
    () => ({ account, lastSentAt, failed, signIn, enter, restoreWithGoogle, share, stopSharing, signOut, cloud }),
    [account, lastSentAt, failed, signIn, enter, restoreWithGoogle, share, stopSharing, signOut, cloud],
  )
  return <EcosystemContext.Provider value={value}>{children}</EcosystemContext.Provider>
}

export function useEcosystem(): EcosystemApi {
  const api = useContext(EcosystemContext)
  if (!api) throw new Error('useEcosystem fuera de EcosystemProvider')
  return api
}
