'use client'

import type { LucideIcon } from 'lucide-react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * La lista del perfil (D-113), como los ajustes de Mentax: grupos con título y
 * filas que abren su apartado. Cada fila dice qué hay dentro, para encontrar las
 * cosas sin abrirlas todas.
 */

export function SettingsGroup({ title, foot, children }: { title?: string; foot?: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      {title && <h2 className="mb-2 px-1 text-footnote font-semibold text-muted-foreground">{title}</h2>}
      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-surface shadow-card">{children}</div>
      {foot && <p className="mt-2 px-1 text-caption leading-relaxed text-muted-foreground text-pretty">{foot}</p>}
    </section>
  )
}

export function SettingsRow({
  icon: Icon,
  title,
  summary,
  trail,
  onClick,
  tone = 'default',
}: {
  icon: LucideIcon
  title: string
  /** Lo que hay dentro, en una línea. */
  summary?: string
  /** Un valor corto a la derecha: «2», «Activados». */
  trail?: string
  onClick: () => void
  tone?: 'default' | 'danger'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="ax-press flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left"
    >
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fill',
          tone === 'danger' ? 'text-error' : 'text-foreground',
        )}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-callout font-semibold', tone === 'danger' && 'text-error')}>{title}</span>
        {summary && <span className="block truncate text-footnote text-muted-foreground">{summary}</span>}
      </span>
      {trail && <span className="shrink-0 text-footnote text-muted-foreground tabular-nums">{trail}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-nontext" aria-hidden="true" />
    </button>
  )
}
