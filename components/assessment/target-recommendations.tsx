'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { AxisBadge } from '@/components/axis-symbol'
import { HOLLOW_HOLD_ID, PULL_UP_ID, recommendTargets, SINGLE_LEG_SQUAT_ID } from '@/lib/domain/assessment/targets'
import type { Assessment } from '@/lib/domain/assessment/types'
import { formatShortDate } from '@/lib/domain/shared/dates'
import { findExercise } from '@/lib/domain/workouts/catalog'
import { equipmentOf } from '@/lib/domain/workouts/equipment'
import { bestSetOf } from '@/lib/domain/workouts/targets'
import { useAxtlhetics } from '@/lib/state/store'

/**
 * Los objetivos que AXIS propone con un test (D-040): uno por prueba, con la
 * marca de partida y la cifra a la que llegar. Desde D-116 también después del
 * primero, cuando hay uno que sirve más (la sentadilla a una pierna en lugar de
 * más tiempo en la pared, o las dominadas con barra). Se añaden todos con un
 * toque y se quitan o se cambian desde Perfil.
 */
/** Los objetivos que sirven más que los de siempre (D-116): los únicos que se proponen tras el primer test. */
const USEFUL_IDS = [SINGLE_LEG_SQUAT_ID, HOLLOW_HOLD_ID, PULL_UP_ID]

export function TargetRecommendations({ assessment, first }: { assessment: Assessment; first: boolean }) {
  const { profile, addTargets, sessions, assessments, today } = useAxtlhetics()
  const [added, setAdded] = useState(false)
  const [saving, setSaving] = useState(false)
  const current = profile?.targets ?? []
  const all = recommendTargets(assessment, current, {
    gear: equipmentOf(profile),
    bestOf: (exerciseId) => bestSetOf(exerciseId, sessions, assessments.assessments),
    today,
  })
  // Después del primer test, solo los que sirven más (D-116): no se vuelve a proponer lo que se quitó.
  const drafts = first ? all : all.filter((draft) => USEFUL_IDS.includes(draft.exerciseId))

  if (added) {
    return (
      <p className="mt-6 flex items-start gap-2 text-subhead leading-relaxed text-muted-foreground text-pretty">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.5} />
        Objetivos añadidos. Los verás en Entrenamiento, con cómo vas, y los meto en tus sesiones.
      </p>
    )
  }
  if (drafts.length === 0 || !profile) return null

  const add = async () => {
    setSaving(true)
    await addTargets(drafts)
    setSaving(false)
    setAdded(true)
  }

  return (
    <section className="mt-7">
      <h2 className="text-body font-semibold">Objetivos que te propongo</h2>
      <p className="mt-2 flex items-start gap-2 text-footnote leading-relaxed text-muted-foreground text-pretty">
        <AxisBadge size="sm" />
        {first
          ? 'Con tu primer test ya sé de dónde partes. Te propongo mejorar cada prueba en unas 8 semanas: llegarás a los dos tests siguientes con algo concreto que mirar.'
          : 'Con lo que ya haces, estos objetivos te hacen avanzar más que seguir sumando segundos o repeticiones a lo de siempre.'}
      </p>
      <ul className="mt-4 divide-y divide-border">
        {drafts.map((draft) => {
          const replaced = draft.replaces ? current.find((target) => target.id === draft.replaces) : undefined
          return (
            <li key={draft.exerciseId} className="flex items-baseline justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block text-callout font-medium">{findExercise(draft.exerciseId)?.name ?? draft.exerciseId}</span>
                {replaced && (
                  <span className="block text-caption text-muted-foreground">
                    En lugar de {findExercise(replaced.exerciseId)?.name.toLowerCase() ?? 'tu objetivo anterior'}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-footnote tabular-nums text-muted-foreground">
                {draft.startValue} → <span className="font-semibold text-foreground">{draft.target}</span> {draft.unit}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-1 text-caption text-muted-foreground">
        Hasta el {formatShortDate(drafts[0].deadline).toLowerCase()}. Puedes quitarlos o cambiarlos en tu perfil.
      </p>
      <button
        type="button"
        onClick={() => void add()}
        disabled={saving}
        className="ax-press mt-4 flex min-h-11 w-full items-center justify-center rounded-full bg-surface text-subhead font-semibold text-primary disabled:opacity-40"
      >
        {saving ? 'Añadiendo…' : 'Añadir estos objetivos'}
      </button>
    </section>
  )
}
