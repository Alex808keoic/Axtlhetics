import { Phone } from 'lucide-react'

import { CRISIS_LINE, CRISIS_NOTICE_TEXT } from '@/lib/domain/axis/conversation/crisis'
import { cn } from '@/lib/utils'

/**
 * «Llamar al 024» (D-127): el mismo botón en toda la app —chat, chat del
 * entreno, nota de salud y «Tus enfoques»—. Es un enlace `tel:` y no hace nada
 * más: abre el teléfono con el número puesto.
 */
export function CallCrisisLine({ className }: { className?: string }) {
  return (
    <a
      href={`tel:${CRISIS_LINE}`}
      className={cn(
        'ax-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-primary px-4 text-subhead font-medium text-primary',
        className,
      )}
    >
      <Phone aria-hidden className="h-4 w-4" />
      Llamar al {CRISIS_LINE}
    </a>
  )
}

/**
 * El aviso de la nota de salud y de «Tus enfoques» (D-127): la tarjeta de los
 * avisos de la app, con el texto fijo y el botón. No impide guardar.
 */
export function CrisisNotice({ className }: { className?: string }) {
  return (
    <div role="note" className={cn('rounded-2xl bg-surface shadow-card px-4 py-3', className)}>
      <p className="text-footnote leading-relaxed text-pretty">{CRISIS_NOTICE_TEXT}</p>
      <CallCrisisLine className="mt-3 w-full" />
    </div>
  )
}
