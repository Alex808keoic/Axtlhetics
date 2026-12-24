/**
 * AXIS — tipos del sistema de decisión.
 *
 * AXIS no es un chatbot. Recibe un contexto, aplica reglas explícitas y devuelve
 * una propuesta con su razón. Toda la lógica vive detrás de la interfaz
 * `AxisEngine`, para que el motor determinista de Core v0.1 pueda sustituirse
 * más adelante por uno basado en IA sin tocar la aplicación.
 */

import type { ScheduledActivity, UserProfile } from '../profile/types'
import type { Assessment } from '../assessment/types'
import type { ScanRecord } from '../scanner/types'
import type { LearnedEffect } from '../recovery/learned-effects'
import type { RecoveryInputs, RecoveryScore } from '../recovery/types'
import type { DayKey } from '../shared/dates'
import type { Exercise, MuscleGroup, PlannedSession, SessionFocus, WorkoutSession } from '../workouts/types'
import type { SoreFocus, SoreMuscle } from '../workouts/soreness'
import type { TrainingLoadBand } from '../workouts/load'
import type { PhysiquePlan } from '../scanner/physique'
import type { BodyBuild } from '../body/build'

export type AxisRecommendationType =
  | 'TRAINING'
  | 'LIGHT_TRAINING'
  | 'MODIFIED_TRAINING'
  | 'RECOVERY'
  | 'REST'

/** Recomendaciones en las que la acción principal NO es entrenar. */
export const NON_TRAINING_TYPES: readonly AxisRecommendationType[] = ['RECOVERY', 'REST']

export function isTrainingRecommendation(type: AxisRecommendationType): boolean {
  return !NON_TRAINING_TYPES.includes(type)
}

/** Qué miró AXIS para decidir. Se usa para explicar, no para decorar. */
export type AxisFactorKey =
  | 'recovery_score'
  | 'recovery_unknown'
  | 'sleep'
  | 'energy'
  | 'muscle_fatigue'
  /** Dónde tiene agujetas hoy (D-117). */
  | 'soreness'
  | 'stress'
  | 'hydration'
  | 'days_since_last_workout'
  | 'trained_today'
  /** Hoy hubo un test de evolución, completo o interrumpido (D-021). */
  | 'assessment_today'
  | 'recent_muscle_groups'
  | 'scheduled_activity'
  | 'activity_tomorrow'
  /** El deporte exigente de ayer decide qué se deja descansar hoy (D-089). */
  | 'activity_yesterday'
  | 'availability'
  | 'goal'
  | 'session_duration'
  | 'progression'
  /** Semana de descarga tras varias semanas cargadas (D-031). */
  | 'deload_week'
  /** Ayer se comió muy por debajo del objetivo (D-066). */
  | 'low_intake'
  /** Carga de los últimos 7 días alta (D-034). */
  | 'training_load'
  /** Lo que el escaneo corporal pide a las sesiones (D-041). */
  | 'body_scan'
  /** Hoy es día fuerte (D-048). */
  | 'hard_day'
  /** Algo que a esta persona le pasa factura y hoy se cumple (D-149). */
  | 'learned_effect'
  /** Se afloja para llegar fresco a algo importante (D-151). */
  | 'taper'
  /** Zonas que el usuario cuida (D-051). */
  | 'care_zones'
  /** Una respuesta de salud con «sí» sin visto bueno del médico (D-058). */
  | 'health_check'
  /** Las primeras sesiones de quien empieza o vuelve tras un parón (D-058). */
  | 'ramp_up'
  /** Días seguidos entre entrenos y deporte (D-096). */
  | 'active_streak'
  /** Las sesiones de la semana ya están hechas (D-096). */
  | 'weekly_cap'
  /** Peso para la altura y la edad (D-096). */
  | 'body_build'
  | 'leg_day'
  | 'hamstrings'
  /** Lo que cambia por la edad (D-096). */
  | 'youth'
  /** Lo que el usuario quiere conseguir, con su plazo (D-123). */
  | 'focus_goal'

/**
 * `supports` empuja hacia entrenar más, `limits` hacia entrenar menos.
 * Permite explicar la decisión sin exponer números internos al usuario.
 */
export type AxisFactorDirection = 'supports' | 'limits' | 'neutral'

export type AxisFactor = {
  key: AxisFactorKey
  label: string
  detail: string
  direction: AxisFactorDirection
}

export type AxisProposal = {
  id: string
  dayKey: DayKey
  createdAt: string
  type: AxisRecommendationType
  /** Frase corta y accionable. Es el protagonista de la tarjeta de AXIS. */
  headline: string
  /** Por qué. Siempre presente: AXIS nunca recomienda sin explicar. */
  reason: string
  /** La sesión concreta. `null` cuando la recomendación es no entrenar. */
  session: PlannedSession | null
  factors: AxisFactor[]
  /** Etiqueta corta para la lista de alternativas: `Más ligera`, `Recuperación`… */
  label: string
  /**
   * Qué decidió esta propuesta: el id de la regla que ganó (`good_recovery`,
   * `low_recovery`…) o, en una alternativa, por qué existe (`alternative_lighter`).
   * Sirve para explicar, depurar y testar; nunca se muestra tal cual.
   */
  rule: string
}

/**
 * Resultado completo de una decisión: la propuesta principal y las alternativas
 * que el usuario puede elegir desde «Habla con AXIS».
 *
 * Las alternativas también las genera AXIS. No hay editor manual de rutinas.
 */
export type AxisDecision = {
  primary: AxisProposal
  alternatives: AxisProposal[]
}

/**
 * Todo lo que AXIS puede mirar. Se construye en `buildAxisContext` a partir de los
 * repositorios, de modo que el motor sea una función pura del contexto.
 */
export type AxisContext = {
  dayKey: DayKey
  /** Minutos desde medianoche en el momento de decidir. Para las actividades del día. */
  minuteOfDay: number
  profile: UserProfile | null
  recoveryInputs: RecoveryInputs | null
  recoveryScore: RecoveryScore | null
  /** Sesiones recientes, de la más nueva a la más antigua. */
  recentSessions: readonly WorkoutSession[]
  activities: readonly ScheduledActivity[]
  /**
   * Nombres de actividades que hoy no ocurren, según ha dicho el usuario.
   *
   * No se quitan de `activities`: siguen estando registradas, y AXIS debe poder
   * decir que las tienes aunque hoy no las juegues. Lo que hacen es no contar
   * para la decisión de hoy.
   */
  cancelledToday: readonly string[]
  /** Los que ayer no ocurrieron (D-089): un partido cancelado no cansa las piernas de hoy. */
  cancelledYesterday?: readonly string[]
  catalog: readonly Exercise[]
  /**
   * Minutos que el usuario ha dicho tener hoy, confirmados en la conversación
   * (D-022). Solo pueden bajar el tiempo disponible, nunca subirlo. Ausente o
   * `null` si no ha dicho nada.
   */
  availableMinutesToday?: number | null
  /**
   * El entrenamiento de ayer se movió a hoy (D-022). Hace de hoy un día
   * disponible aunque no esté marcado en el perfil; el resto de reglas sigue
   * mandando.
   */
  movedFromYesterday?: boolean
  /**
   * Hoy se entrena sin material (D-046): «estoy de viaje», confirmado en la
   * conversación. Solo cuenta para hoy; el perfil no cambia.
   */
  withoutEquipmentToday?: boolean
  /** La recuperación registrada de días anteriores a hoy (D-049). */
  recentRecovery?: readonly RecoveryInputs[]
  /** Ayer, un día completo por debajo del 70 % de las calorías objetivo (D-066). */
  lowIntakeYesterday?: { kcal: number; targetKcal: number } | null
  /**
   * Los tests de evolución guardados (D-021): modelos del dominio, nunca filas del
   * almacén. AXIS solo deriva de ellos si hoy hubo test y si el siguiente está
   * disponible; no los usa para elegir ni para cargar una sesión.
   */
  assessments?: readonly Assessment[]
  /**
   * Los escaneos corporales guardados (D-023). AXIS solo los explica y ofrece
   * opciones cuando se le pregunta; el motor no los lee para decidir (`P-017`).
   */
  scans?: readonly ScanRecord[]
  /** El peso con el que trabajar hoy (D-060, D-096): el último apuntado o el del perfil. */
  weightKg?: number | null
}

/**
 * La frontera que hace sustituible el motor.
 *
 * Un motor con IA externa implementaría esta misma interfaz; la aplicación no
 * distingue cuál está detrás.
 */
export type AxisEngine = {
  readonly id: string
  decide(context: AxisContext): AxisDecision
}

/** Hechos derivados del contexto. Los calcula `deriveFacts` y los usan las reglas. */
export type AxisFacts = {
  recoveryValue: number | null
  recoveryKnown: boolean
  /**
   * Ayer o anteayer la recuperación registrada estuvo por debajo de «buena»
   * (D-049). Sin la de hoy, decide si el día es normal o ligero.
   */
  recentLowRecovery: boolean
  /** Lo que se comió ayer si fue muy poco (D-066). */
  lowIntakeYesterday: { kcal: number; targetKcal: number } | null
  fatigueLevel: number | null
  /** Dónde tiene agujetas hoy (D-117). */
  soreMuscles?: SoreMuscle[]
  /** Cómo dejan las agujetas cada foco: cuánto tocan y si aún da para una sesión (D-117). */
  soreFocuses?: Partial<Record<SessionFocus, SoreFocus>>
  energyLevel: number | null
  stressLevel: number | null
  sleepHours: number | null
  trainedToday: boolean
  /** Hoy se completó un test de evolución (D-021). Cuenta como actividad del día. */
  assessmentCompletedToday: boolean
  /** Hay un test de hoy a medias. Se reanuda; no es actividad todavía. */
  assessmentInProgressToday: boolean
  /** Hoy se interrumpió un test con algo registrado. Cuenta como actividad del día. */
  assessmentInterruptedToday: boolean
  daysSinceLastWorkout: number | null
  /** Grupos trabajados en las sesiones recientes, del más reciente al más antiguo. */
  recentMuscleGroups: MuscleGroup[]
  /**
   * Los trabajados ayer u hoy (D-087) y los que cargó el deporte de ayer (D-089):
   * piden más descanso que los de hace dos o tres días.
   */
  yesterdayMuscleGroups: MuscleGroup[]
  /**
   * Lo que cargó el deporte de intensidad media o alta en los últimos días
   * (`RECENT_HISTORY_DAYS`, sin contar hoy), y cómo se llama. Para juzgar un
   * cambio de zona: el baloncesto del miércoles también cansa las piernas el viernes.
   */
  recentSportMuscleGroups?: MuscleGroup[]
  recentSportNames?: string[]
  /** El deporte más exigente de ayer, si no fue de intensidad baja (D-089). */
  yesterdayActivity: ScheduledActivity | null
  /** La zona de la última sesión de fuerza, por lejana que sea (D-089). */
  lastStrengthFocus: SessionFocus | null
  /** Días a la semana que el usuario puede entrenar. `null` sin perfil. */
  availableDaysPerWeek: number | null
  isAvailableToday: boolean
  /** Actividad más exigente de hoy, si la hay. */
  todayActivity: ScheduledActivity | null
  /** Todas las actividades de hoy: puede haber más de un deporte el mismo día. */
  todayActivities: ScheduledActivity[]
  /** La más exigente de mañana. Condiciona cuánta carga conviene meter hoy. */
  tomorrowActivity: ScheduledActivity | null
  tomorrowActivities: ScheduledActivity[]
  /** Minutos hasta que empieza esa actividad. Negativo si ya ha terminado. */
  minutesUntilActivity: number | null
  /** Minutos realmente disponibles para entrenar hoy. */
  availableMinutes: number
  /**
   * Cuánto lleva cada grupo de su objetivo semanal de series, de 0 en adelante
   * (1 = cumplido). Ordena qué zona toca (D-034).
   */
  weeklyFulfilment: Record<MuscleGroup, number>
  /**
   * Lo mismo contando solo el entrenamiento, sin el deporte (D-108): el deporte
   * cansa, pero no hace las series de fuerza. Mide el tope semanal por grupo y
   * si las piernas van atrasadas.
   */
  gymFulfilment?: Record<MuscleGroup, number>
  /** Series de más o de menos a la semana que le van bien, por grupo (D-146). */
  volumeAdjust?: Partial<Record<MuscleGroup, number>>
  /** Algo que a esta persona le pasa factura y hoy se cumple (D-149). */
  effectToday?: LearnedEffect | null
  /** Lo importante para lo que se afloja estos días (D-151). */
  taper?: { name: string; date: DayKey } | null
  /**
   * Con un deporte fuerte de pierna en el calendario (D-108): las piernas no
   * llegan a la mitad de su objetivo semanal en el entrenamiento, hoy no hay
   * deporte de pierna, mañana tampoco uno fuerte (≥ 48 h) y ayer no se
   * entrenaron. Entonces hoy es el día de piernas.
   */
  legDayDue?: boolean
  /** Banda de la Carga de los últimos 7 días (D-008), o `null` sin sesiones en la ventana. */
  trainingLoadBand: TrainingLoadBand | null
  /** Lo que el último escaneo pide a las sesiones (D-041), o `null` sin escaneo reciente. */
  physique: PhysiquePlan | null
  /**
   * Las zonas de los enfoques que se priorizan ahora (D-123, principales según
   * D-124): buscan más series a la semana y entran en cada sesión donde encajan.
   * Opcional: vacío si no hay ninguno.
   */
  focusGroups?: MuscleGroup[]
  /** Las de los enfoques que se mantienen hasta que les toque (D-124): +20 % de series, nada más. */
  focusBaseGroups?: MuscleGroup[]
  /**
   * Días seguidos con entreno o deporte justo antes de hoy (D-096), de ayer
   * hacia atrás, como mucho 7. El deporte de ayer que no se jugó no cuenta.
   */
  activeStreak: number
  /** Días con una sesión completada esta semana, de lunes a ayer (D-096). */
  sessionsThisWeek: number
  /** Las sesiones que tocan esta semana (D-096): experiencia, edad y deporte. */
  weeklySessionCap: number
  /**
   * Un principiante con 3 sesiones o menos a la semana (D-116): cada sesión es
   * de cuerpo completo, para trabajar cada músculo más de una vez a la semana.
   * Ausente en los hechos de antes: entonces cuenta solo el número de días.
   */
  fullBodyWeek?: boolean
  /** Días disponibles que quedan esta semana después de hoy sin ningún deporte (D-096). */
  freeTrainingDaysAhead: number
  /** La edad del perfil, o `null`. */
  age: number | null
  /** Peso para la altura y la edad (D-096), o `null` sin datos. */
  bodyBuild: BodyBuild | null
}
