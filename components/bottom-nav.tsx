'use client'

import { Home, Dumbbell, Heart, BarChart3 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { BrandTile } from './axis-mark'

export type Tab = 'inicio' | 'entrenamiento' | 'recuperacion' | 'historial'

const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'entrenamiento', label: 'Entrenamiento', icon: Dumbbell },
  { id: 'recuperacion', label: 'Recuperación', icon: Heart },
  { id: 'historial', label: 'Historial', icon: BarChart3 },
]

/**
 * Las mismas cuatro pestañas en el ordenador (D-102): arriba, en una barra horizontal
 * con la marca, en lugar de abajo. Sin barra lateral (D-006).
 */
export function TopNav({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="border-b border-border bg-surface/95 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[960px] items-center justify-between px-6">
        <span className="flex items-center gap-2.5">
          <BrandTile />
          <span className="text-headline font-extrabold tracking-[-0.03em] text-foreground">axthletics</span>
        </span>
        <div className="flex items-center gap-1">
          {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = id === active
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChange(id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'ax-press flex h-11 items-center gap-2 rounded-full px-4 text-subhead transition-colors duration-200',
                  isActive ? 'bg-secondary font-bold text-primary' : 'font-semibold text-muted-foreground hover:bg-fill',
                )}
              >
                <Icon
                  className="h-[18px] w-[18px]"
                  strokeWidth={isActive ? 2 : 1.75}
                  fill={id === 'recuperacion' && isActive ? 'currentColor' : 'none'}
                />
                {label}
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

export function BottomNav({
  active,
  onChange,
}: {
  active: Tab
  onChange: (t: Tab) => void
}) {
  const activeIndex = TABS.findIndex((t) => t.id === active)

  return (
    <nav className="border-t border-border bg-surface/95 backdrop-blur-xl">
      <div className="relative flex items-stretch px-2 pt-2 pb-[max(env(safe-area-inset-bottom),20px)]">
        {/*
          Indicador del tab activo (D-075). Una sola pieza que se desliza de un
          tab a otro en lugar de cuatro que se encienden y apagan: el ojo sigue
          el movimiento y entiende dónde ha ido.
        */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-2 flex h-8 justify-center"
          style={{
            width: 'calc((100% - 16px) / 4)',
            transform: `translateX(${activeIndex * 100}%)`,
            transition: 'transform var(--ax-slide) var(--ax-spring)',
          }}
        >
          <span className="h-full w-14 rounded-full bg-secondary" />
        </span>

        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = id === active
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className="ax-press relative flex flex-1 flex-col items-center gap-1"
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="flex h-8 items-center justify-center">
                <Icon
                  className={cn(
                    'h-[21px] w-[21px] transition-colors duration-200',
                    isActive ? 'text-primary' : 'text-muted-nontext',
                  )}
                  strokeWidth={isActive ? 2 : 1.75}
                  fill={id === 'recuperacion' && isActive ? 'currentColor' : 'none'}
                />
              </span>
              <span
                className={cn(
                  'text-overline transition-colors duration-200',
                  isActive ? 'font-bold text-primary' : 'font-semibold text-muted-foreground',
                )}
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
