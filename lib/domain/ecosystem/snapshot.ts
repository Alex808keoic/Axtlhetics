/**
 * Resúmenes semanales para la app AXIS (D-076, contrato axis.snapshot.v1).
 *
 * Función pura: recibe los datos del dispositivo y devuelve un snapshot por semana,
 * desde la primera semana con algún dato hasta la actual. Solo lleva las métricas
 * que el usuario ha activado; nunca registros sueltos, nombres ni texto libre.
 */
import type { BackupContents } from '../backup/backup'
import { computeRecoveryScore } from '../recovery/score'
import type { RecoveryInputs } from '../recovery/types'
import { addDays, startOfWeek, type DayKey } from '../shared/dates'
import { findExercise } from '../workouts/catalog'
import { targetProgress } from '../workouts/targets'
import { plannedSessionsPerWeek } from '../workouts/weekly-cap'
import { SNAPSHOT_SCHEMA, type MetricValue, type Snapshot, type SessionMinutes, type SnapshotGoal, type TrainingDay } from './contract'
import type { AxthleticsMetric } from './sharing'

export type SnapshotInput = {
  data: Pick<BackupContents, 'profile' | 'sessions' | 'recovery' | 'measurements' | 'assessments'> & Partial<Pick<BackupContents, 'activities'>>
  metrics: readonly AxthleticsMetric[]
  today: DayKey
  generatedAt: string
  appVersion: string
  /**
   * La semana en curso tal como la enseña Inicio (D-048): qué entreno toca cada día y si está hecho. Solo viaja
   * si se comparten los entrenos (`sessions_completed`), para que Mentax lo ponga en su plan (D-028 de AXIS).
   */
  trainingDays?: readonly TrainingDay[]
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Media de los valores registrados, con su cobertura. Sin ninguno: `null`, nunca 0. */
function average(values: readonly (number | null)[], round: (n: number) => number = round1): MetricValue {
  const present = values.filter((v): v is number => v !== null)
  if (present.length === 0) return { value: null, n: 0 }
  return { value: round(present.reduce((a, b) => a + b, 0) / present.length), n: present.length }
}

function inWeek(dayKey: DayKey, weekStart: DayKey): boolean {
  return dayKey >= weekStart && dayKey <= addDays(weekStart, 6)
}

/**
 * Las sesiones que tocaban esa semana (D-096), las mismas que usan la revisión semanal (D-059) y el nivel (D-071),
 * con el perfil y los deportes de hoy. Sin dato antes de tener perfil y en la semana en que se creó: esa semana
 * empezó a medias y AXIS no debe juzgarla.
 */
function plannedSessions(weekStart: DayKey, input: SnapshotInput): number | null {
  const profile = input.data.profile
  if (!profile) return null
  const createdDay = profile.createdAt.slice(0, 10) as DayKey
  const createdWeek = startOfWeek(createdDay)
  if (weekStart < createdWeek || (weekStart === createdWeek && createdDay !== createdWeek)) return null
  return plannedSessionsPerWeek(profile, input.data.activities ?? [], weekStart)
}

/** Los días de la semana con algún entreno terminado, en orden (D-029 de AXIS). */
function sessionDaysOf(weekStart: DayKey, input: SnapshotInput): DayKey[] {
  return [...new Set(input.data.sessions.filter((s) => s.status === 'completed' && inWeek(s.dayKey, weekStart) && s.dayKey <= input.today).map((s) => s.dayKey))].sort()
}

/** Los minutos entrenados cada día con algún entreno terminado (D-030 de AXIS). */
function sessionMinutesOf(weekStart: DayKey, input: SnapshotInput): SessionMinutes[] {
  const byDay = new Map<DayKey, number>()
  for (const s of input.data.sessions) {
    if (s.status !== 'completed' || !inWeek(s.dayKey, weekStart) || s.dayKey > input.today) continue
    byDay.set(s.dayKey, (byDay.get(s.dayKey) ?? 0) + s.durationSeconds)
  }
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([date, seconds]) => ({ date, minutes: Math.min(1440, Math.round(seconds / 60)) }))
}

function weekMetrics(weekStart: DayKey, input: SnapshotInput): Partial<Record<AxthleticsMetric, MetricValue>> {
  const { data } = input
  const sessions = data.sessions.filter((s) => inWeek(s.dayKey, weekStart))
  const completed = sessions.filter((s) => s.status === 'completed')
  const recovery: RecoveryInputs[] = data.recovery.filter((r) => inWeek(r.dayKey, weekStart))
  const age = data.profile?.age
  const weights = data.measurements
    .filter((m) => inWeek(m.dayKey, weekStart) && m.weightKg !== null)
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey))

  const all: Record<AxthleticsMetric, () => MetricValue> = {
    sessions_completed: () => ({ value: completed.length }),
    sessions_abandoned: () => ({ value: sessions.filter((s) => s.status === 'abandoned').length }),
    training_minutes: () => ({ value: Math.round(completed.reduce((sum, s) => sum + s.durationSeconds, 0) / 60) }),
    volume_kg: () => ({ value: Math.round(completed.reduce((sum, s) => sum + s.totalVolumeKg, 0)) }),
    sessions_modified: () => ({ value: completed.filter((s) => s.modifications.length > 0).length }),
    sleep_hours_avg: () => average(recovery.map((r) => r.sleepHours)),
    energy_avg: () => average(recovery.map((r) => r.energy)),
    stress_avg: () => average(recovery.map((r) => r.stress)),
    muscle_fatigue_avg: () => average(recovery.map((r) => r.muscleFatigue)),
    recovery_score_avg: () =>
      average(
        recovery.map((r) => {
          const score = computeRecoveryScore(r, { age })
          return score.status === 'ok' ? score.value : null
        }),
        Math.round,
      ),
    weight_kg: () => ({ value: weights.length > 0 ? weights[weights.length - 1].weightKg : null }),
    sessions_planned: () => ({ value: plannedSessions(weekStart, input) }),
  }

  const metrics: Partial<Record<AxthleticsMetric, MetricValue>> = {}
  for (const key of input.metrics) metrics[key] = all[key]()
  // Lo que tocaba viaja con lo hecho: sin «Sesiones hechas» no tiene sentido y no se pide aparte (D-029 de AXIS).
  if (input.metrics.includes('sessions_completed')) metrics.sessions_planned = all.sessions_planned()
  return metrics
}

/** Los objetivos medibles (D-035) tal como están hoy. Solo van en el snapshot de la semana actual. */
function currentGoals(input: SnapshotInput): SnapshotGoal[] {
  const { profile, sessions, assessments } = input.data
  return (profile?.targets ?? []).map((target) => {
    const progress = targetProgress(target, sessions, input.today, assessments)
    const span = target.target - target.startValue
    const ratio = span > 0 ? (progress.current - target.startValue) / span : progress.current >= target.target ? 1 : 0
    const name = findExercise(target.exerciseId)?.name ?? 'Objetivo'
    return {
      id: target.id,
      title: `${name}: ${target.target}`,
      progress: Math.min(1, Math.max(0, Math.round(ratio * 100) / 100)),
      target: target.target,
      deadline: target.deadline,
      status: progress.status === 'achieved' ? 'completed' : 'active',
    }
  })
}

/** La primera semana con algún dato que interese a AXIS, o la actual si no hay ninguno. */
function firstWeek(input: SnapshotInput): DayKey {
  const days = [
    ...input.data.sessions.map((s) => s.dayKey),
    ...input.data.recovery.map((r) => r.dayKey),
    ...input.data.measurements.filter((m) => m.weightKg !== null).map((m) => m.dayKey),
  ].filter((day) => day <= input.today)
  const first = days.length > 0 ? days.reduce((a, b) => (a < b ? a : b)) : input.today
  return startOfWeek(first)
}

export function buildWeeklySnapshots(input: SnapshotInput): Snapshot[] {
  const current = startOfWeek(input.today)
  const snapshots: Snapshot[] = []
  for (let week = firstWeek(input); week <= current; week = addDays(week, 7)) {
    snapshots.push({
      schema: SNAPSHOT_SCHEMA,
      app: 'axthletics',
      appVersion: input.appVersion,
      weekStart: week,
      complete: addDays(week, 6) < input.today,
      generatedAt: input.generatedAt,
      metrics: weekMetrics(week, input),
      goals: week === current ? currentGoals(input) : [],
      ...(input.metrics.includes('sessions_completed') ? { sessionDays: sessionDaysOf(week, input) } : {}),
      ...(input.metrics.includes('sessions_completed') && input.metrics.includes('training_minutes') ? { sessionMinutes: sessionMinutesOf(week, input) } : {}),
      ...(week === current && input.trainingDays && input.metrics.includes('sessions_completed') ? { trainingDays: input.trainingDays.filter((d) => inWeek(d.date, week)).slice(0, 7).map((d) => ({ date: d.date, title: d.title ? d.title.slice(0, 120) : null, done: d.done })) } : {}),
    })
  }
  return snapshots
}
