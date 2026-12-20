'use client'

/**
 * El acceso a AXTHLETICS (D-122, que aplica D-036 de AXIS): entrar con Google es obligatorio y la app solo
 * se abre con una suscripción activa en Whop, a AXTHLETICS o al Pack completo (o con el email en la lista
 * blanca).
 *
 * El servidor decide (`/api/access`); aquí solo se elige qué pantalla enseñar. Los datos de este
 * dispositivo no se tocan: con o sin acceso, siguen guardados donde estaban.
 *
 * La compra se vincula en la app AXIS, la única que habla con «Iniciar sesión con Whop»: desde aquí se va
 * a `AXIS/?vincular=<este origen>` y AXIS devuelve aquí con `?whop=linked` (o `error`, `cancelled`).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { ArrowRight, ExternalLink, Link2, WifiOff } from 'lucide-react'
import { AxisMark, BrandTile } from '@/components/axis-mark'
import { PrimaryButton } from '@/components/profile/controls'
import { AppLoading } from '@/components/screens/app-loading'
import { useAccess } from '@/lib/access/use-access'
import { isLegalPath } from '@/lib/legal/content'
import { LegalLinks } from '@/components/legal/legal-page'
import { AXIS_URL, ecosystemToken, storedUserId } from '@/lib/ecosystem/ecosystem-client'
import { useEcosystem } from '@/lib/ecosystem/use-ecosystem'

/** La app AXIS, donde se vincula la compra. Para probar en local: `NEXT_PUBLIC_AXIS_URL=http://localhost:3000`. */
const AXIS_LINK_URL = (process.env.NEXT_PUBLIC_AXIS_URL || AXIS_URL).replace(/\/+$/, '')
/** Si no llega del servidor (sin conexión), la tienda en Whop. */
const FALLBACK_PRODUCT_URL = 'https://whop.com/axis-web-beta-vercel-app/'

type WhopResult = 'linked' | 'error' | 'cancelled' | null

/** Lee una vez `?whop=…` (la vuelta de AXIS) y lo quita de la dirección. */
function useWhopResult(): WhopResult {
  const [result, setResult] = useState<WhopResult>(null)
  useEffect(() => {
    const url = new URL(window.location.href)
    const value = url.searchParams.get('whop')
    if (value === 'linked' || value === 'error' || value === 'cancelled') setResult(value)
    if (value) {
      url.searchParams.delete('whop')
      history.replaceState(history.state, '', url.pathname + url.search + url.hash)
    }
  }, [])
  return result
}

function useOffline(): boolean {
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const update = () => setOffline(navigator.onLine === false)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return offline
}

const getToken = () => ecosystemToken()

export function AccessGate({ children }: { children: ReactNode }) {
  const eco = useEcosystem()
  const whopResult = useWhopResult()
  // Sin conexión, Supabase no puede renovar una sesión caducada y avisa «sin sesión», pero la deja guardada:
  // con ella vale el último acceso bueno de este dispositivo (3 días como máximo).
  const offline = useOffline()
  const userId = eco.account.status === 'signedIn' ? eco.account.userId : eco.account.status === 'signedOut' && offline ? storedUserId() : null
  const access = useAccess(userId, getToken)
  // Privacidad, Términos y Reembolsos se leen sin cuenta ni suscripción.
  const legal = isLegalPath(usePathname())

  if (legal) return <>{children}</>
  if (eco.account.status === 'checking') return <Frame><AppLoading text="Cargando…" /></Frame>
  if (!userId) return <SignIn />
  if (access.status === 'checking') return <Frame><AppLoading text="Comprobando tu suscripción…" /></Frame>
  if (access.status === 'ok') return <>{children}</>

  if (access.status === 'unreachable') {
    return (
      <Screen
        icon={<WifiOff className="h-11 w-11" color="var(--primary-foreground)" strokeWidth={1.75} aria-hidden />}
        title="No se ha podido comprobar tu suscripción"
        text="Conéctate a internet para abrir AXTHLETICS. Sin conexión solo se abre si la comprobaste en los últimos 3 días. Tus datos siguen guardados en este móvil."
      >
        <PrimaryButton onClick={access.recheck}>Reintentar</PrimaryButton>
      </Screen>
    )
  }
  if (access.reason === 'signed-out') return <SignIn />

  const linked = access.reason === 'no-subscription'
  const notice =
    access.reason === 'not-configured'
      ? 'AXTHLETICS no está bien configurado ahora mismo. Inténtalo más tarde.'
      : whopResult === 'linked' && linked
        ? 'Tu cuenta de Whop está vinculada, pero no tiene AXTHLETICS ni el Pack completo activos.'
        : whopResult === 'error'
          ? 'No se ha podido vincular tu compra. Inténtalo otra vez.'
          : null
  return <Paywall email={eco.account.status === 'signedIn' ? eco.account.email : null} productUrl={access.productUrl ?? FALLBACK_PRODUCT_URL} linked={linked} notice={notice} onSignOut={() => void eco.signOut()} />
}

/** El mismo marco que la app (app/page.tsx): a pantalla completa en el móvil, un móvil dibujado en la tablet. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-neutral-100 sm:py-8 lg:block lg:bg-background lg:py-0">
      <div className="relative flex h-dvh w-full max-w-[400px] flex-col overflow-hidden bg-background sm:h-[860px] sm:rounded-[44px] sm:border-8 sm:border-neutral-900 sm:shadow-2xl lg:h-dvh lg:max-w-none lg:rounded-none lg:border-0 lg:shadow-none">
        <main className="no-scrollbar flex flex-1 flex-col overflow-y-auto pt-2 lg:mx-auto lg:w-full lg:max-w-[480px] lg:pt-8">{children}</main>
      </div>
    </div>
  )
}

function Screen({ icon, title, text, children, foot }: { icon?: ReactNode; title: string; text: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <Frame>
      <div className="flex flex-1 flex-col px-6 pb-6">
        <header className="flex min-h-11 items-center pt-2">
          <span className="flex h-11 items-center gap-2.5">
            <BrandTile />
            <span className="text-headline font-extrabold tracking-[-0.03em] text-foreground">axthletics</span>
          </span>
        </header>
        <div className="ax-enter flex flex-1 flex-col justify-center py-8 text-center">
          <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-[28px] bg-primary shadow-card-lg">
            {icon ?? <AxisMark className="h-12 w-12" color="var(--primary-foreground)" />}
          </span>
          <h1 className="mt-8 text-title-lg font-bold text-balance">{title}</h1>
          <p className="mx-auto mt-3 max-w-sm text-body leading-relaxed text-muted-foreground text-pretty">{text}</p>
        </div>
        <div className="grid gap-2">
          {children}
          {foot}
          <LegalLinks />
        </div>
      </div>
    </Frame>
  )
}

function SignIn() {
  const eco = useEcosystem()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <Screen title="Entra en AXTHLETICS" text="Entra con tu cuenta de Google: la misma de AXIS, Finax y Mentax. Lo que ya tengas en este móvil se queda tal cual.">
      <PrimaryButton
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError(null)
          const failure = await eco.enter()
          if (failure) {
            setError(failure)
            setBusy(false)
          }
        }}
      >
        {busy ? 'Abriendo Google…' : 'Entrar con Google'}
        {!busy && <ArrowRight className="h-4 w-4" />}
      </PrimaryButton>
      {error && <p className="text-center text-footnote text-error">No se ha podido abrir Google: {error}</p>}
    </Screen>
  )
}

function Paywall({ email, productUrl, linked, notice, onSignOut }: { email: string | null; productUrl: string; linked: boolean; notice: string | null; onSignOut: () => void }) {
  const [busy, setBusy] = useState(false)
  const link = () => {
    setBusy(true)
    window.location.assign(`${AXIS_LINK_URL}/?vincular=${encodeURIComponent(window.location.origin)}`)
  }
  return (
    <Screen
      title="AXTHLETICS necesita una suscripción"
      text={
        linked
          ? 'Tu cuenta de Whop no tiene una suscripción activa a AXTHLETICS ni al Pack completo (Axthletics, Mentax, Finax y AXIS).'
          : 'Para usar AXTHLETICS necesitas una suscripción activa a AXTHLETICS o al Pack completo. Tus datos siguen guardados en este móvil.'
      }
      foot={
        <p className="mt-1 text-center text-footnote text-muted-foreground">
          {email ? `Has entrado como ${email}. ` : ''}
          <button type="button" onClick={onSignOut} className="ax-press min-h-11 font-semibold text-foreground underline underline-offset-2">
            Usar otra cuenta
          </button>
        </p>
      }
    >
      {notice && (
        <p role="status" className="rounded-[20px] bg-surface px-4 py-3 text-center text-subhead text-muted-foreground shadow-card">
          {notice}
        </p>
      )}
      <a href={productUrl} className="ax-press flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary text-callout font-bold text-primary-foreground shadow-action">
        Ver en Whop
        <ExternalLink className="h-4 w-4" aria-hidden />
      </a>
      <button
        type="button"
        onClick={link}
        disabled={busy}
        className="ax-press flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-surface text-subhead font-semibold text-foreground shadow-card disabled:opacity-40"
      >
        <Link2 className="h-4 w-4" aria-hidden />
        {busy ? 'Abriendo AXIS…' : linked ? 'Vincular otra cuenta de Whop' : 'Ya pagué: vincular mi compra'}
      </button>
      <p className="text-center text-caption text-muted-foreground">La compra se vincula una vez en la app AXIS, que te devuelve aquí.</p>
    </Screen>
  )
}
