/**
 * El examen (D-148): cada persona hace durante ocho semanas lo que AXIS propone,
 * respondiendo como respondería ella, y se comprueba lo que un buen entrenador
 * no se saltaría nunca. Devuelve los fallos en frases que se entienden.
 */

import { activityOccursOn } from '../../profile/types'
import { addDays, todayKey, type DayKey } from '../../shared/dates'
import { findExercise, isAvailable } from '../../workouts/catalog'
import { availableEquipment, equipmentOf, loadsFor } from '../../workouts/equipment'
import { loadsCareZone } from '../../workouts/joints'
import { patternOf } from '../../workouts/patterns'
import { exerciseHistory } from '../../workouts/progress'
import { isMainExercise, usesLoad, type PlannedSession, type WorkoutSession } from '../../workouts/types'
import { buildAxisContext } from '../context'
import { decide } from '../engine'
import { isTrainingRecommendation } from '../types'
import type { Person } from './people'

export const EXAM_WEEKS = 8
const START = new Date(2027, 0, 4, 10, 0) // lunes

export type ExamDay = { dayKey: DayKey; session: PlannedSession | null }
export type ExamResult = { person: Person; days: ExamDay[]; history: WorkoutSession[] }

function asDone(session: PlannedSession, dayKey: DayKey, { response }: Person): WorkoutSession {
  const easy = session.intensity === 'ligera' || session.deload === true
  const tired = response === 'cansada' && !easy
  const reserve = easy || response === 'mejora' ? ('tres_mas' as const) : ('una_dos' as const)
  return {
    id: `exam-${dayKey}`, dayKey, startedAt: `${dayKey}T18:00:00.000Z`, completedAt: `${dayKey}T19:00:00.000Z`,
    durationSeconds: session.estimatedMinutes * 60, focus: session.focus, title: session.title, intensity: session.intensity, goal: session.goal,
    muscleGroups: session.muscleGroups, totalVolumeKg: 0, status: 'completed', perceivedEffort: null, effort: tired ? 5 : 3, modifications: [], notes: null,
    proposal: { proposalId: 'x', type: 'TRAIN', headline: '', reason: '', focus: session.focus, intensity: session.intensity, ...(session.deload ? { deload: true } : {}) },
    exercises: session.exercises.map((planned) => {
      const reps = tired && isMainExercise(planned) ? Math.max(3, Math.round(planned.reps * 0.75)) : planned.reps
      return {
        exerciseId: planned.exerciseId, name: planned.name, targetSets: planned.sets, targetReps: planned.reps,
        sets: Array.from({ length: planned.sets }, () => ({ reps, weightKg: planned.suggestedWeightKg, completed: true, ...(tired ? {} : { reserve }) })),
        ...(tired ? {} : { reserve }),
        ...(planned.phase ? { phase: planned.phase } : {}), ...(planned.warmupPart ? { warmupPart: planned.warmupPart } : {}),
      }
    }),
  }
}

export function examine(person: Person, weeks: number = EXAM_WEEKS): ExamResult {
  let history: WorkoutSession[] = []
  const days: ExamDay[] = []
  for (let i = 0; i < weeks * 7; i++) {
    const now = new Date(START)
    now.setDate(now.getDate() + i)
    const dayKey = todayKey(now)
    const tired = person.response === 'cansada'
    const context = buildAxisContext({
      profile: person.profile, activities: person.activities, recentSessions: history, now,
      recoveryInputs: { dayKey, sleepHours: tired ? 7 : 8, energy: tired ? 3 : 4, muscleFatigue: tired ? 3 : 2, stress: 2, hydrationGlasses: 8, updatedAt: `${dayKey}T09:00:00.000Z` },
    })
    const { primary } = decide(context)
    const session = isTrainingRecommendation(primary.type) ? primary.session : null
    days.push({ dayKey, session })
    if (session) history = [asDone(session, dayKey, person), ...history]
  }
  return { person, days, history }
}

const STRENGTH = ['tren_superior', 'tren_inferior', 'cuerpo_completo']
const MAX_PER_PATTERN = 3

export function faultsOf({ person, days, history }: ExamResult): string[] {
  const { profile, activities } = person
  const faults: string[] = []
  const gear = equipmentOf(profile)
  const equipment = availableEquipment(gear)
  const zones = profile.careZones ?? []
  const say = (day: string, text: string) => faults.push(`${person.name} · ${day}: ${text}`)

  let previous = ''
  let repeated = 0
  for (const [index, { dayKey, session }] of days.entries()) {
    if (!session) continue
    const main = session.exercises.filter(isMainExercise)
    if (!profile.availableWeekdays.includes((index % 7) as never)) say(dayKey, 'entrena un día que no puede')
    if (session.estimatedMinutes > profile.typicalSessionMinutes) say(dayKey, `${session.estimatedMinutes} min y tiene ${profile.typicalSessionMinutes}`)
    if (new Set(main.map((item) => item.exerciseId)).size < main.length) say(dayKey, 'repite un ejercicio en la sesión')
    if (STRENGTH.includes(session.focus) && main.length < (profile.typicalSessionMinutes >= 30 ? 3 : 2)) say(dayKey, `solo ${main.length} ejercicios`)
    for (const item of session.exercises) {
      const exercise = findExercise(item.exerciseId)
      if (!exercise) { say(dayKey, `${item.exerciseId} no existe`); continue }
      if (!isAvailable(exercise, equipment)) say(dayKey, `${item.name} pide material que no tiene`)
      if (item.suggestedWeightKg !== null && !loadsFor(exercise, gear).includes(item.suggestedWeightKg)) say(dayKey, `${item.name} con ${item.suggestedWeightKg} kg, que no tiene`)
      if (loadsCareZone(item.exerciseId, zones)) say(dayKey, `${item.name} carga una zona a cuidar`)
    }
    const patterns = new Map<string, number>()
    for (const item of main) {
      const exercise = findExercise(item.exerciseId)!
      const pattern = patternOf(exercise)
      if (pattern) patterns.set(pattern, (patterns.get(pattern) ?? 0) + 1)
      if (session.focus !== 'cardio_suave' && (item.sets < 1 || item.sets > 6)) say(dayKey, `${item.name}: ${item.sets} series`)
      if (!item.isTimed && (item.reps < 3 || item.reps > 30)) say(dayKey, `${item.name}: ${item.reps} repeticiones`)
      if (profile.age < 16 && usesLoad(exercise) && !item.isTimed && item.reps < 6) say(dayKey, `${item.name}: ${item.reps} repeticiones con carga a los ${profile.age}`)
    }
    for (const [pattern, count] of patterns) if (count > MAX_PER_PATTERN) say(dayKey, `${count} ejercicios de ${pattern}`)
    const tomorrow = addDays(dayKey, 1)
    const match = activities.some((activity) => activityOccursOn(activity, tomorrow) && activity.intensity === 'alta' && activity.loadsMuscleGroups.includes('piernas'))
    if (match && ['tren_inferior', 'cuerpo_completo'].includes(session.focus)) say(dayKey, 'piernas la víspera de un deporte exigente')
    const signature = `${session.focus}:${main.map((item) => item.exerciseId).sort().join()}`
    repeated = STRENGTH.includes(session.focus) && signature === previous ? repeated + 1 : 0
    // Con tres ejercicios, los principales del bloque (D-057) son casi toda la sesión: puede salir igual dos veces, no tres.
    if (repeated > (main.length <= 3 ? 1 : 0)) say(dayKey, 'la misma sesión que la anterior')
    previous = signature
  }

  const cap = profile.age < 16 ? 3 : profile.age < 18 || profile.age >= 65 ? 4 : 5
  const trained = Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7).filter((day) => day.session).length)
  trained.forEach((count, week) => {
    if (count > cap) say(`semana ${week + 1}`, `${count} sesiones, el tope es ${cap}`)
    if (count === 0) say(`semana ${week + 1}`, 'ni un entreno')
  })
  if (Math.min(...trained) >= 2 && !days.some((day) => day.session?.deload)) say('8 semanas', 'ninguna descarga')

  // Quincenas con todo el cuerpo: empuje, tirón, pierna y core.
  const strengthOnly = !profile.goals.includes('resistencia') || profile.goals.length > 1
  for (let from = 0; strengthOnly && from < days.length / 7; from += 2) {
    const items = days.slice(from * 7, from * 7 + 14).flatMap((day) => day.session?.exercises.filter(isMainExercise) ?? [])
    const has = (test: (id: string) => boolean) => items.some((item) => test(item.exerciseId))
    const category = (name: string) => has((id) => findExercise(id)?.category === name)
    const label = `semanas ${from + 1}-${from + 2}`
    if (!category('empuje')) say(label, 'nada de empuje')
    if (!category('tiron')) say(label, 'nada de tirón')
    if (!category('piernas')) say(label, 'nada de pierna')
    if (!has((id) => patternOf({ id }) === 'core')) say(label, 'nada de abdominales')
  }

  // Quien hace todo y le sobra tiene que ir a más; a quien no le salen, se le baja.
  if (person.response !== 'igual' && strengthOnly) {
    const ids = [...new Set(history.flatMap((session) => session.exercises.filter(isMainExercise).map((item) => item.exerciseId)))]
    const harder = ids.some((id) => {
      const points = exerciseHistory(id, history.filter((session) => session.intensity !== 'ligera' && !session.proposal?.deload))
      const kilos = history.flatMap((session) => session.exercises.filter((item) => item.exerciseId === id).map((item) => item.sets[0]?.weightKg ?? 0)).reverse()
      return points.length > 1 && (points[points.length - 1].best > points[0].best || kilos[kilos.length - 1] > kilos[0])
    })
    if (person.response === 'mejora' && !harder) say('8 semanas', 'no progresa en nada aunque le sobra')
  }
  return faults
}
