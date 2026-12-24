/**
 * Qué te afecta de verdad (D-149).
 *
 * Dormir poco no le pasa factura igual a todo el mundo. Aquí se comparan las
 * sesiones de los días en que faltó algo —sueño, energía, calma, o el día
 * después de un deporte— con las de los demás días: cuántas repeticiones de las
 * previstas salieron y cuánto costó.
 *
 * Solo se dice con datos: varias sesiones de cada tipo y una diferencia que no
 * se explique por casualidad. Se miran semanas ya cerradas, para que no cambie
 * de un día a otro, y todo sale de lo guardado, sin almacén propio. Es una
 * relación, no una causa, y así se cuenta.
 */

import { asPlayed } from '../profile/sport-log'
import { activityOccursOn, type ScheduledActivity } from '../profile/types'
import { addDays, startOfWeek, type DayKey } from '../shared/dates'
import { isMainExercise, type WorkoutSession } from '../workouts/types'
import { formatSleepHours, sleepReferenceForAge, DEFAULT_SLEEP_AGE } from './scales'
import type { RecoveryInputs } from './types'

export type EffectKey = 'sleep' | 'energy' | 'stress' | 'sport'

export type LearnedEffect = {
  key: EffectKey
  /** Horas por debajo de las que se nota. Solo en el sueño. */
  sleepBelow?: number
  /** Repeticiones de menos por serie esos días; 0 si lo que cambia es cuánto cuesta. */
  repsLost: number
}

/** Lo que se mira hacia atrás: medio año. */
export const EFFECT_WINDOW_DAYS = 180
/** Sesiones de cada tipo para poder comparar. */
export const MIN_EFFECT_SESSIONS = 6
/** Menos de un 6 % de repeticiones o de medio punto de esfuerzo no se nota. */
const MIN_REPS_SHARE = 0.06
const MIN_EFFORT_GAP = 0.5
/** Cuántas veces mayor que el azar tiene que ser la diferencia (t de Welch). */
const MIN_CERTAINTY = 2.8
/** Pasarse mucho en una serie no compensa quedarse corto en otra. */
const MAX_SET_SHARE = 1.2

type Sample = { day: DayKey; share: number | null; reps: number | null; effort: number | null }

function sampleOf(session: WorkoutSession): Sample {
  const shares: number[] = []
  const reps: number[] = []
  for (const performed of session.exercises) {
    const target = performed.targetReps
    if (!isMainExercise(performed) || !target) continue
    for (const set of performed.sets) {
      if (!set.completed) continue
      shares.push(Math.min(set.reps / target, MAX_SET_SHARE))
      reps.push(target)
    }
  }
  return { day: session.dayKey, share: mean(shares), reps: mean(reps.filter((value) => value <= 30)), effort: session.effort ?? null }
}

function mean(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((total, value) => total + value, 0) / values.length
}

function variance(values: readonly number[]): number {
  const average = mean(values) ?? 0
  return values.reduce((total, value) => total + (value - average) ** 2, 0) / (values.length - 1)
}

/** Cuánto baja de `good` a `bad`, o `null` si no hay datos o puede ser casualidad. */
function gapOf(good: readonly number[], bad: readonly number[], least: number): number | null {
  if (good.length < MIN_EFFECT_SESSIONS || bad.length < MIN_EFFECT_SESSIONS) return null
  const gap = mean(good)! - mean(bad)!
  if (gap < least) return null
  const error = Math.sqrt(variance(good) / good.length + variance(bad) / bad.length)
  return gap / Math.max(error, 1e-9) >= MIN_CERTAINTY ? gap : null
}

const isNumber = (value: number | null): value is number => value !== null

function compare(samples: readonly Sample[], isBad: (day: DayKey) => boolean | null): { repsLost: number } | null {
  const marked = samples.map((sample) => ({ ...sample, bad: isBad(sample.day) })).filter((sample) => sample.bad !== null)
  const pick = (bad: boolean, value: (sample: Sample) => number | null) => marked.filter((sample) => sample.bad === bad).map(value).filter(isNumber)
  const lost = gapOf(pick(false, (sample) => sample.share), pick(true, (sample) => sample.share), MIN_REPS_SHARE)
  if (lost !== null) {
    const usual = mean(marked.map((sample) => sample.reps).filter(isNumber)) ?? 0
    return { repsLost: Math.round(lost * usual) }
  }
  // Más esfuerzo es peor: se compara al revés.
  const harder = gapOf(pick(false, (sample) => -(sample.effort ?? NaN)).filter((value) => !Number.isNaN(value)), pick(true, (sample) => -(sample.effort ?? NaN)).filter((value) => !Number.isNaN(value)), MIN_EFFORT_GAP)
  return harder === null ? null : { repsLost: 0 }
}

export type EffectInput = {
  sessions: readonly WorkoutSession[]
  recovery: readonly RecoveryInputs[]
  activities: readonly ScheduledActivity[]
  age: number | null | undefined
  today: DayKey
}

/**
 * Dónde partir el sueño: lo que toca a su edad o, si casi siempre duerme menos,
 * su propia noche normal. Así también se aprende de quien nunca llega.
 */
function sleepCut(hours: readonly number[], age: number | null | undefined): number | null {
  if (hours.length < MIN_EFFECT_SESSIONS * 2) return null
  const reference = sleepReferenceForAge(age ?? DEFAULT_SLEEP_AGE).min
  if (hours.filter((value) => value >= reference).length >= MIN_EFFECT_SESSIONS) return reference
  const sorted = [...hours].sort((a, b) => a - b)
  return Math.min(reference, Math.round(sorted[Math.floor(sorted.length / 2)] * 2) / 2)
}

export function learnedEffects({ sessions, recovery, activities, age, today }: EffectInput): LearnedEffect[] {
  const until = startOfWeek(today)
  const from = addDays(until, -EFFECT_WINDOW_DAYS)
  // Los días ligeros y las descargas piden menos a propósito (D-109).
  const samples = sessions
    .filter((session) => session.status === 'completed' && session.dayKey >= from && session.dayKey < until)
    .filter((session) => session.intensity !== 'ligera' && session.proposal?.deload !== true)
    .map(sampleOf)
  if (samples.length < MIN_EFFECT_SESSIONS * 2) return []

  const byDay = new Map(recovery.map((inputs) => [inputs.dayKey, inputs]))
  const found: LearnedEffect[] = []
  const cut = sleepCut(samples.map((sample) => byDay.get(sample.day)?.sleepHours ?? null).filter(isNumber), age)
  const sleep = cut === null ? null : compare(samples, (day) => {
    const hours = byDay.get(day)?.sleepHours ?? null
    return hours === null ? null : hours < cut
  })
  if (sleep && cut !== null) found.push({ key: 'sleep', sleepBelow: cut, ...sleep })

  const energy = compare(samples, (day) => below(byDay.get(day)?.energy))
  if (energy) found.push({ key: 'energy', ...energy })
  const stress = compare(samples, (day) => above(byDay.get(day)?.stress))
  if (stress) found.push({ key: 'stress', ...stress })
  const sport = compare(samples, (day) => playedYesterday(activities, day))
  if (sport) found.push({ key: 'sport', ...sport })
  return found
}

const below = (level: number | null | undefined) => (typeof level === 'number' ? level <= 2 : null)
const above = (level: number | null | undefined) => (typeof level === 'number' ? level >= 4 : null)

/** Solo cuenta lo que el usuario contó (D-147): el calendario de hoy no dice qué pasó hace meses. */
function playedYesterday(activities: readonly ScheduledActivity[], day: DayKey): boolean | null {
  const yesterday = addDays(day, -1)
  const logs = activities.flatMap((activity) => (activity.logs ?? []).filter((log) => log.dayKey === yesterday).map((log) => ({ activity, log })))
  if (logs.length > 0) return logs.some(({ activity, log }) => log.amount !== 'nada' && asPlayed(activity, yesterday).intensity !== 'baja')
  return activities.some((activity) => activityOccursOn(activity, yesterday)) ? null : false
}

/** El efecto aprendido que hoy se cumple, o `null`. Uno solo: no se suman. */
export function effectToday(effects: readonly LearnedEffect[], today: { inputs: RecoveryInputs | null; sportYesterday: boolean }): LearnedEffect | null {
  return (
    effects.find((effect) => {
      if (effect.key === 'sport') return today.sportYesterday
      if (!today.inputs) return false
      if (effect.key === 'sleep') return today.inputs.sleepHours !== null && today.inputs.sleepHours < (effect.sleepBelow ?? 0)
      return effect.key === 'energy' ? below(today.inputs.energy) === true : above(today.inputs.stress) === true
    }) ?? null
  )
}

const WHEN: Record<Exclude<EffectKey, 'sleep'>, string> = {
  energy: 'Cuando llegas con poca energía',
  stress: 'Los días con mucho estrés',
  sport: 'El día después de hacer deporte',
}

/** «Cuando duermes menos de 7 h te salen unas 2 repeticiones menos por serie.» */
export function describeEffect(effect: LearnedEffect): string {
  const when = effect.key === 'sleep' ? `Cuando duermes menos de ${formatSleepHours(effect.sleepBelow ?? null)}` : WHEN[effect.key]
  if (effect.repsLost >= 2) return `${when} te salen unas ${effect.repsLost} repeticiones menos por serie.`
  if (effect.repsLost === 1) return `${when} te sale alrededor de 1 repetición menos por serie.`
  return `${when} el mismo entreno te cuesta más.`
}
