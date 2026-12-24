/**
 * Motor determinista de AXIS.
 *
 * Es una función pura del contexto: mismo contexto, misma decisión. No toca React,
 * ni IndexedDB, ni la red. Implementa `AxisEngine`, que es la costura por la que un
 * motor con IA externa podrá entrar más adelante sin tocar la aplicación.
 */

import { createId, nowIso } from '../shared/ids'
import { EXERCISE_CATALOG, exercisesForFocus, isAvailable } from '../workouts/catalog'
import { gearToday } from './context'
import { deloadReason, describeDeloadReason, isDeloadWeek, type DeloadReason } from '../workouts/deload'
import { blockAnchors } from '../workouts/blocks'
import { seasonQuota } from '../workouts/season'
import { openingAnchors, repeatedlyChanged } from '../workouts/exercise-fit'
import { JUMP_SPORT_TERMS } from './knowledge/sports'
import { sportProfileFor } from './knowledge/sport-profiles'
import { planSummary, type PhysiquePlan } from '../scanner/physique'
import { isOpenTarget, targetProgress } from '../workouts/targets'
import { frequentlySkipped } from '../workouts/history'
import {
  describeQuota,
  focusForGoal,
  GOAL_NOUNS,
  goalForToday,
  isStrengthGoal,
  resistanceFocusFor,
  weekProgress,
  type GoalProgress,
} from '../workouts/weekly-plan'
import { plannedSessionsPerWeek } from '../workouts/weekly-cap'
import { BODY_BUILD_TEXT, bodyStartFactor, isLean, isYouth } from '../body/build'
import { isStrengthLowRepGoal } from './session-builder'
import type { TrainingGoal } from '../profile/types'
import { isHardDay } from './hard-day'
import { describeEffect } from '../recovery/learned-effects'
import { isRampUp, needsMedicalClearance, RAMP_UP_SESSIONS } from '../profile/screening'
import { CARE_ZONE_LABELS, type CareZone } from '../profile/types'
import { availableEquipment } from '../workouts/equipment'
import { hasGentleOptions, loadsCareZone } from '../workouts/joints'
import { soreMuscleNames, soreMusclesIn, type SoreMuscle } from '../workouts/soreness'
import { listNames } from '../shared/text'
import type { PlannedSession, SessionFocus, SessionIntensity } from '../workouts/types'
import { FOCUS_MUSCLE_GROUPS, isEnduranceFocus, isMainExercise, MUSCLE_GROUP_LABELS, SESSION_FOCUS_LABELS, type MuscleGroup } from '../workouts/types'
import { formatDayInSentence, startOfWeek, type DayKey } from '../shared/dates'
import { focusPlan } from '../profile/focus-goals'
import { deriveFacts, MIN_SESSION_MINUTES } from './facts'
import { isMuscleGroup } from './knowledge/muscles'
import {
  chooseFocus,
  describeFocus,
  evaluateRules,
  intensityFor,
  isSoreAllOver,
  muscleGroupsToAvoid,
} from './rules'
import { BALANCE_WARMUP_AGE, buildSession, EASED_ON_BAD_DAY, EASED_ON_TAPER, DEFAULT_EXPERIENCE, DEFAULT_GOALS, HAMSTRING_EXERCISES } from './session-builder'
import { levelsFromAssessments } from '../workouts/levels'
import type {
  AxisContext,
  AxisDecision,
  AxisEngine,
  AxisFactor,
  AxisFacts,
  AxisProposal,
  AxisRecommendationType,
} from './types'
import { isTrainingRecommendation } from './types'

/** Duración de la alternativa corta que se ofrece en un día de recuperación. */
const SHORT_SESSION_MINUTES = 25

export const DETERMINISTIC_ENGINE_ID = 'axis-deterministic-v1'

export function createDeterministicAxisEngine(): AxisEngine {
  return {
    id: DETERMINISTIC_ENGINE_ID,
    decide,
  }
}

export function decide(context: AxisContext): AxisDecision {
  const facts = deriveFacts(context)
  const outcome = evaluateRules(facts)
  const week = weekPlanFor(context)
  const blocked = blockedFocuses(context)
  const goal = goalOfTheDay(context, facts, outcome.type, week, blocked)
  const deloadWhy = deloadReason(context.recentSessions, context.dayKey)
  const deload = deloadWhy !== null

  // La evaluación inicial (D-058): sin visto bueno del médico, o al empezar, no se aprieta.
  const clearance = needsMedicalClearance(context.profile)
  const rampUp = isRampUp(context.profile, context.recentSessions)

  // La resistencia, en cardio suave o en intervalos (D-120). Un día suave, nunca intervalos.
  const resistance = resistanceFocusFor(context.recentSessions, {
    light: outcome.type === 'LIGHT_TRAINING' || clearance,
    intervalsBlocked: intervalsBlocked(facts, blocked),
    cardioBlocked: blocked.includes('cardio_suave'),
  })
  const plan: DayPlan = { week, goal, blocked, resistance }

  // Día fuerte (D-048): un día normal en el que todo acompaña. El cardio suave nunca lo es (D-120).
  const cardioToday = goal === 'resistencia' && resistance === 'cardio_suave'
  const hard = !clearance && !rampUp && !cardioToday && isHardDay({
    facts,
    rule: outcome.rule,
    goal,
    experience: context.profile?.experience ?? DEFAULT_EXPERIENCE,
    deload,
    sessions: context.recentSessions,
    today: context.dayKey,
  })

  // La descarga no cambia qué se decide hoy, sino cuánto: se explica la primera (D-031).
  const training = isTrainingRecommendation(outcome.type)
  const scanFactor = training && facts.physique ? physiqueFactor(facts.physique) : null
  const weekFactor = training ? weeklyGoalFactor(week, goal) : null
  const careFactor = training ? careZonesFactor(context.profile?.careZones ?? []) : null
  const screeningFactor = training ? (clearance ? healthFactor() : rampUp ? rampUpFactor() : null) : null
  const sportFactor = training ? yesterdaySportFactor(facts, plan) : null
  // En una semana de cuerpo completo (D-116), el día de piernas es uno de cuerpo completo.
  const legFocus = focusForGoal(plan.goal, plan.resistance) ?? chooseFocus(facts, plan.blocked)
  const legFactor = training && facts.legDayDue && (legFocus === 'tren_inferior' || (facts.fullBodyWeek === true && legFocus === 'cuerpo_completo')) ? legDayFactor() : null
  const bodyFactor = training ? bodyBuildFactor(facts) : null
  const ageFactor = training ? youthFactor(facts, goal) : null
  const taperFactor = training && !deload && facts.taper ? taperFactorFor(facts.taper) : null
  const effectFactor = !taperFactor && outcome.type === 'TRAINING' && !rampUp && !clearance && !deload && isStrengthGoal(goal) ? learnedEffectFactor(facts) : null
  const [firstRule, ...otherRules] = outcome.factors
  const factors = [
    ...(deloadWhy && training ? [deloadFactor(deloadWhy)] : []),
    ...(firstRule ? [firstRule] : []),
    ...(screeningFactor ? [screeningFactor] : []),
    ...(sportFactor ? [sportFactor] : []),
    ...(legFactor ? [legFactor] : []),
    // Por qué hoy se aprieta (D-048), antes que el reparto de la semana.
    ...(hard ? [hardDayFactor()] : []),
    // Aflojar para algo importante (D-151).
    ...(taperFactor ? [taperFactor] : []),
    // Lo que a esta persona le pasa factura y hoy se cumple (D-149).
    ...(effectFactor ? [effectFactor] : []),
    // Qué toca hoy de la semana (D-047), justo después de por qué se entrena así.
    ...(weekFactor ? [weekFactor] : []),
    // La edad y el peso explican cómo se ajusta la sesión, no por qué se entrena (D-096).
    ...(bodyFactor ? [bodyFactor] : []),
    ...(ageFactor ? [ageFactor] : []),
    // Lo que se cuida se aplica siempre (D-051), pero no ocupa cada día el motivo: va tras lo que explica el día (D-099).
    ...(careFactor ? [careFactor] : []),
    ...otherRules,
    // El escaneo va después: explica cómo se ajusta la sesión, no por qué se entrena hoy (D-041).
    ...(scanFactor ? [scanFactor] : []),
  ]

  const primary = buildProposal(
    context,
    facts,
    plan,
    outcome.type,
    factors,
    'Recomendada',
    outcome.rule,
    // Quien empieza o vuelve: una sesión normal se hace con margen, ligera (D-058).
    hard ? { intensity: 'alta' } : rampUp && outcome.type === 'TRAINING' ? { intensity: 'ligera' } : {},
  )
  // Los isquios de quien salta (D-108): se explica solo si de verdad entran hoy.
  const hamstring = primary.session?.exercises.find((item) => isMainExercise(item) && HAMSTRING_EXERCISES.includes(item.exerciseId))
  if (hamstring && protectsHamstrings(context)) primary.factors.push(hamstringFactor(hamstring.name))
  // Un enfoque (D-123): se explica solo si hoy entra algo de su zona.
  const focusFactor = focusGoalFactor(primary, facts.focusGroups ?? [], context)
  if (focusFactor) primary.factors.push(focusFactor)
  const alternatives = buildAlternatives(context, facts, plan, outcome.type, primary)

  return { primary, alternatives }
}

/**
 * Tu enfoque (D-123): qué entra hoy por él y hasta cuándo. Solo cuando la sesión
 * de hoy lleva un ejercicio principal de sus zonas: un día de descanso o de
 * otra zona no lo menciona.
 */
function focusGoalFactor(proposal: AxisProposal, groups: readonly MuscleGroup[], context: AxisContext): AxisFactor | null {
  if (groups.length === 0 || !proposal.session) return null
  const catalog = context.catalog.length > 0 ? context.catalog : EXERCISE_CATALOG
  const worked = proposal.session.exercises.filter(isMainExercise).flatMap((item) => {
    const exercise = catalog.find((entry) => entry.id === item.exerciseId)
    const hits = exercise ? groups.filter((group) => exercise.primaryMuscles.includes(group)) : []
    return hits.length > 0 ? [{ name: item.name, groups: hits }] : []
  })
  if (worked.length === 0) return null
  const touched = groups.filter((group) => worked.some((item) => item.groups.includes(group)))
  const plan = focusPlan(context.profile?.focusGoals, context.dayKey)
  const until = plan
    .filter((item) => item.phase === 'principal' && item.goal.groups.some((group) => touched.includes(group)))
    .map((item) => item.goal.deadline)
    .sort()[0]
  const zones = zoneNames(touched)
  const names = listNames(worked.slice(0, 2).map((item) => item.name.toLowerCase()))
  // Lo que se mantiene en base y cuándo le toca (D-124): primero lo que llega antes.
  const later = plan.filter((item) => item.phase === 'base').sort((a, b) => a.priorityFrom.localeCompare(b.priorityFrom))[0]
  const next = later
    ? ` ${capitalize(zoneNames(later.goal.groups))} lo mantengo de base y paso a priorizarlo desde el ${formatDayInSentence(later.priorityFrom)}.`
    : ''
  return {
    key: 'focus_goal',
    label: 'Tu enfoque',
    detail: `Te estás enfocando en ${zones}${until ? ` hasta el ${formatDayInSentence(until)}` : ''}: hoy entra ${names} y esa zona busca más series esta semana.${next}`,
    direction: 'neutral',
  }
}

function zoneNames(groups: readonly MuscleGroup[]): string {
  return listNames(groups.map((group) => (group === 'core' ? 'el core' : MUSCLE_GROUP_LABELS[group].toLowerCase())))
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Con deporte de pierna, el día de piernas que no se queda sin hacer (D-108). */
function legDayFactor(): AxisFactor {
  return {
    key: 'leg_day',
    label: 'Día de piernas',
    detail: 'Las piernas van por debajo de la mitad de lo que toca esta semana y hoy tienes al menos 48 horas hasta el próximo partido: es el día para hacerlas.',
    direction: 'supports',
  }
}

function hamstringFactor(name: string): AxisFactor {
  return {
    key: 'hamstrings',
    label: 'Isquios',
    detail: `Con tu deporte, unos isquios fuertes protegen de tirones; esta semana aún no los has trabajado, así que hoy va ${name.toLowerCase()}.`,
    direction: 'supports',
  }
}

/**
 * Con un deporte de salto o carrera y sin ningún ejercicio de isquios de verdad
 * en la semana (D-108), la sesión de pierna lleva uno.
 */
function protectsHamstrings(context: AxisContext): boolean {
  if (!practicesJumpSport(context.activities)) return false
  const monday = startOfWeek(context.dayKey)
  return !context.recentSessions.some(
    (session) =>
      session.status === 'completed' &&
      session.dayKey >= monday &&
      session.exercises.some((item) => isMainExercise(item) && HAMSTRING_EXERCISES.includes(item.exerciseId) && item.sets.some((set) => set.completed)),
  )
}

/**
 * «Ayer tuviste básquet: hoy dejo descansar piernas y glúteos» (D-089). Solo con
 * un deporte de intensidad alta y si la sesión de hoy de verdad evita lo que cargó.
 */
function yesterdaySportFactor(facts: AxisFacts, plan: DayPlan): AxisFactor | null {
  const activity = facts.yesterdayActivity
  if (activity?.intensity !== 'alta') return null
  const loaded = activity.loadsMuscleGroups.filter(isMuscleGroup)
  if (loaded.length === 0) return null
  const focus = focusForGoal(plan.goal, plan.resistance) ?? chooseFocus(facts, plan.blocked)
  if (FOCUS_MUSCLE_GROUPS[focus].some((group) => loaded.includes(group))) return null
  const names = listNames(loaded.map((group) => MUSCLE_GROUP_LABELS[group].toLowerCase()))
  return {
    key: 'activity_yesterday',
    label: activity.name,
    detail: `Ayer tuviste ${activity.name.toLowerCase()}: hoy dejo descansar ${names}.`,
    direction: 'limits',
  }
}

/**
 * Quien va justo de peso para su edad y altura (D-096): lo que importa hoy es
 * comer suficiente. Nunca habla de estética.
 */
function bodyBuildFactor(facts: AxisFacts): AxisFactor | null {
  if (!isLean(facts.bodyBuild)) return null
  return {
    key: 'body_build',
    label: 'Peso para tu altura',
    detail: `${BODY_BUILD_TEXT[facts.bodyBuild!.band]}: come bien hoy, sobre todo antes de entrenar, para que el entreno sume músculo.`,
    direction: 'limits',
  }
}

/** Un menor de 16 con un objetivo de fuerza (D-096): técnica y repeticiones medias, sin cargas máximas. */
function youthFactor(facts: AxisFacts, goal: TrainingGoal): AxisFactor | null {
  if (!isYouth(facts.age) || !isStrengthLowRepGoal(goal)) return null
  return {
    key: 'youth',
    label: 'Tu edad',
    detail: `Con ${facts.age} años, la fuerza se trabaja con buena técnica y repeticiones medias, sin cargas máximas: así se progresa sin riesgo mientras creces.`,
    direction: 'limits',
  }
}

/** «El sábado 9 tienes partido…: esta semana van menos series» (D-151). */
function taperFactorFor(event: { name: string; date: DayKey }): AxisFactor {
  return {
    key: 'taper',
    label: 'Llegar fresco',
    detail: `El ${formatDayInSentence(event.date)} tienes ${event.name.toLowerCase()}, que marcaste como importante: estos días van menos series y sin día fuerte, para que llegues con energía.`,
    direction: 'limits',
  }
}

/** «Cuando duermes menos de 7 h…: hoy va alguna serie menos» (D-149). */
function learnedEffectFactor(facts: AxisFacts): AxisFactor | null {
  if (!facts.effectToday) return null
  return {
    key: 'learned_effect',
    label: 'Lo que he visto en ti',
    detail: `${describeEffect(facts.effectToday)} Hoy es uno de esos días, así que no aprieto y va alguna serie menos.`,
    direction: 'limits',
  }
}

/** Una respuesta de salud con «sí» (D-058). Nunca diagnostica. */
function healthFactor(): AxisFactor {
  return {
    key: 'health_check',
    label: 'Visto bueno médico',
    detail: 'Por lo que me contaste de tu salud, consulta con tu médico antes de apretar. Hasta que me digas que te ha dado el visto bueno, solo te propongo sesiones suaves.',
    direction: 'limits',
  }
}

/** Las primeras sesiones de quien empieza o vuelve (D-058). */
function rampUpFactor(): AxisFactor {
  return {
    key: 'ramp_up',
    label: 'Empiezas con margen',
    detail: `En tus primeras ${RAMP_UP_SESSIONS} sesiones dejamos 3 o más repeticiones en reserva: primero la técnica, luego la carga.`,
    direction: 'limits',
  }
}

function hardDayFactor(): AxisFactor {
  return {
    key: 'hard_day',
    label: 'Día fuerte',
    detail: 'Hoy es día fuerte: llegas bien recuperado y no tienes nada exigente cerca, así que va una serie más y una variante más exigente.',
    direction: 'supports',
  }
}

// ---------------------------------------------------------------------------
// El reparto de la semana (D-047)
// ---------------------------------------------------------------------------

/** Lo que se reparte esta semana y lo que ya está hecho. */
function weekPlanFor(context: AxisContext): GoalProgress[] {
  const goals = context.profile?.goals ?? DEFAULT_GOALS
  // Las sesiones que tocan (D-096), no los días marcados.
  const days = plannedSessionsPerWeek(context.profile, context.activities, context.dayKey)
  // Con el acento de la fase (D-151).
  const quota = seasonQuota({
    goals,
    trainingDays: days,
    profile: context.profile,
    sessions: context.recentSessions,
    today: context.dayKey,
    jumpSport: practicesJumpSport(context.activities),
  })
  return weekProgress(quota, context.recentSessions, context.dayKey)
}

/**
 * El objetivo de hoy. Un día suave con la movilidad pendiente es de movilidad;
 * el acondicionamiento no toca si hoy hay que evitar las piernas ni en un día
 * de recuperación o descanso, cuya sesión corta tiene que ser tranquila.
 */
function goalOfTheDay(
  context: AxisContext,
  facts: AxisFacts,
  type: AxisRecommendationType,
  week: readonly GoalProgress[],
  blocked: readonly SessionFocus[],
): TrainingGoal {
  // Con agujetas en casi todo, lo que toca es moverse suave (D-117).
  if (isSoreAllOver(facts)) return 'movilidad'
  // Tras un deporte intenso de piernas (D-089), los intervalos tampoco tocan.
  const legsTired = facts.yesterdayActivity?.intensity === 'alta' && facts.yesterdayActivity.loadsMuscleGroups.includes('piernas')
  const legsBusy = legsTired || muscleGroupsToAvoid(facts).includes('piernas')
  const resting = !isTrainingRecommendation(type)
  // Sin intervalos ni cardio suave posibles, no toca resistencia (D-051, D-117, D-120).
  const noConditioning = intervalsBlocked(facts, blocked) && blocked.includes('cardio_suave')
  return goalForToday(week, context.recentSessions, {
    light: type === 'LIGHT_TRAINING' || resting,
    exclude: legsBusy || resting || noConditioning ? ['resistencia'] : [],
  })
}

/** Con agujetas en esta parte de los intervalos, hoy no hay intervalos (D-117). */
const SORE_CONDITIONING_SHARE = 0.5

/**
 * Sin intervalos hoy: una zona a cuidar los deja sin ejercicios (D-051) o las
 * agujetas están donde trabajan la mayoría (D-117). La resistencia, entonces,
 * en cardio suave (D-120).
 */
function intervalsBlocked(facts: AxisFacts, blocked: readonly SessionFocus[]): boolean {
  const sore = facts.soreFocuses?.acondicionamiento
  return blocked.includes('acondicionamiento') || sore?.blocked === true || (sore?.share ?? 0) >= SORE_CONDITIONING_SHARE
}

/**
 * El reparto, el objetivo de hoy, los focos sin ejercicios y con qué se entrena
 * hoy la resistencia (D-120), que comparten la propuesta y sus alternativas.
 */
type DayPlan = { week: GoalProgress[]; goal: TrainingGoal; blocked: SessionFocus[]; resistance: SessionFocus }

/** Ejercicios mínimos para que un foco tenga sesión. */
const MIN_FOCUS_EXERCISES = 3

/**
 * Los focos que, con el material de hoy y sin lo que carga una zona a cuidar,
 * se quedan con menos de 3 ejercicios (D-051). AXIS no los elige.
 */
export function blockedFocuses(context: AxisContext): SessionFocus[] {
  const zones = context.profile?.careZones ?? []
  if (zones.length === 0) return []
  const catalog = context.catalog.length > 0 ? context.catalog : EXERCISE_CATALOG
  const equipment = availableEquipment(gearToday(context))
  const focuses: SessionFocus[] = ['tren_superior', 'tren_inferior', 'cuerpo_completo', 'acondicionamiento', 'cardio_suave']
  return focuses.filter(
    (focus) =>
      exercisesForFocus(focus, catalog).filter((exercise) => isAvailable(exercise, equipment) && !loadsCareZone(exercise.id, zones))
        // El cardio suave es un solo bloque: le basta una forma de hacerlo (D-120).
        .length < (focus === 'cardio_suave' ? 1 : MIN_FOCUS_EXERCISES),
  )
}

/**
 * «Cuido tu rodilla…» (D-051). Nunca diagnostica. Es un ajuste del perfil, no
 * una molestia de hoy: sin «si la molestia sigue…», que repetido cada día
 * sonaba a aviso (D-099).
 */
function careZonesFactor(zones: readonly CareZone[]): AxisFactor | null {
  if (zones.length === 0) return null
  const names = listNames(zones.map((zone) => CARE_ZONE_LABELS[zone].toLowerCase()))
  const plural = zones.length > 1
  return {
    key: 'care_zones',
    label: 'Zonas a cuidar',
    detail: `Cuido tu ${names}: dejo fuera los ejercicios que ${plural ? 'las' : 'la'} cargan${hasGentleOptions(zones) ? ` y ${plural ? 'las' : 'la'} trabajo con ejercicios suaves, sin impacto` : ''}.`,
    direction: 'limits',
  }
}

/**
 * El objetivo de una sesión con un foco elegido: el propio del foco, o, en uno
 * de fuerza, el de hoy si es de fuerza y si no el de fuerza que más falte.
 */
function goalForFocus(focus: SessionFocus, plan: DayPlan, context: AxisContext): TrainingGoal {
  if (isEnduranceFocus(focus)) return 'resistencia'
  if (focus === 'core_movilidad') return 'movilidad'
  if (isStrengthGoal(plan.goal)) return plan.goal
  return goalForToday(plan.week, context.recentSessions, { exclude: ['resistencia', 'movilidad'] })
}

/**
 * «Esta semana: 2 de fuerza y 1 de resistencia. Hoy toca resistencia: llevas
 * 0 de 1.» Solo cuando la semana tiene más de un tipo de sesión.
 */
function weeklyGoalFactor(week: readonly GoalProgress[], goal: TrainingGoal): AxisFactor | null {
  if (week.length <= 1) return null
  const today = week.find((item) => item.goal === goal)
  const count = today ? ` llevas ${today.done} de ${today.sessions}.` : ''
  return {
    key: 'goal',
    label: `Hoy, ${GOAL_NOUNS[goal]}`,
    detail: `Esta semana: ${describeQuota(week)}. Hoy toca ${GOAL_NOUNS[goal]}${count ? ':' + count : '.'}`,
    direction: 'neutral',
  }
}

// ---------------------------------------------------------------------------
// Construcción de propuestas
// ---------------------------------------------------------------------------

function buildProposal(
  context: AxisContext,
  facts: AxisFacts,
  plan: DayPlan,
  type: AxisRecommendationType,
  factors: AxisFactor[],
  label: string,
  rule: string,
  overrides: ProposalOverrides = {},
): AxisProposal {
  const session = isTrainingRecommendation(type)
    ? planSession(context, facts, plan, type, overrides)
    : null
  const explained = session ? withSoreness(factors, session, facts.soreMuscles ?? []) : factors

  return {
    id: createId(),
    dayKey: context.dayKey,
    createdAt: nowIso(),
    type,
    headline: headlineFor(type, session),
    reason: reasonFor(type, explained, session?.intensity),
    session,
    factors: explained,
    label,
    rule,
  }
}

/**
 * Las agujetas, en el motivo de la sesión (D-117): segundas, justo detrás de lo que
 * decide el día. Se mira la sesión ya montada, para decir solo lo que es verdad: si
 * el usuario pide una zona que las tiene, se le avisa en vez de prometer descanso.
 */
function withSoreness(factors: AxisFactor[], session: PlannedSession, sore: readonly SoreMuscle[]): AxisFactor[] {
  if (sore.length === 0 || factors.some((factor) => factor.key === 'soreness')) return factors
  const worked = soreMusclesIn(session, sore)
  const detail =
    worked.length > 0
      ? `Esta sesión trabaja ${soreMuscleNames(worked)}, donde tienes agujetas: empieza suave y, si pasa a ser dolor, para.`
      : `Tienes agujetas en ${soreMuscleNames(sore)}: hoy ${sore.length > 1 ? 'dejo descansar esas zonas' : 'dejo descansar esa zona'}.`
  return [...factors.slice(0, 1), { key: 'soreness', label: 'Agujetas', detail, direction: 'limits' }, ...factors.slice(1)]
}

/** Lo que una propuesta puede fijar en vez de dejarlo al día: zona, minutos o intensidad (D-048). */
type ProposalOverrides = { focus?: SessionFocus; minutes?: number; intensity?: SessionIntensity }

function planSession(
  context: AxisContext,
  facts: AxisFacts,
  plan: DayPlan,
  type: AxisRecommendationType,
  overrides: ProposalOverrides,
): PlannedSession {
  // El objetivo decide el tipo de sesión (D-047); la fuerza elige su zona como siempre.
  const focus = overrides.focus ?? focusForGoal(plan.goal, plan.resistance) ?? chooseFocus(facts, plan.blocked)
  const goal = overrides.focus ? goalForFocus(overrides.focus, plan, context) : plan.goal
  // Sin visto bueno del médico, solo sesiones suaves (D-107).
  const intensity = needsMedicalClearance(context.profile) ? 'ligera' : (overrides.intensity ?? intensityFor(type))

  const catalog = context.catalog.length > 0 ? context.catalog : EXERCISE_CATALOG
  const baseMinutes = overrides.minutes ?? facts.availableMinutes
  const minutes =
    type === 'LIGHT_TRAINING'
      ? Math.max(MIN_SESSION_MINUTES, Math.round(baseMinutes * 0.7))
      : baseMinutes

  return buildSession({
    focus,
    intensity,
    availableMinutes: minutes,
    goals: context.profile?.goals ?? DEFAULT_GOALS,
    goal,
    experience: context.profile?.experience ?? DEFAULT_EXPERIENCE,
    // Lo que se puede hacer con su material, y con qué kilos (D-046).
    gear: gearToday(context),
    avoidMuscleGroups: muscleGroupsToAvoid(facts),
    catalog: context.catalog.length > 0 ? context.catalog : EXERCISE_CATALOG,
    history: context.recentSessions,
    // Para que la señal de un ejercicio saltado caduque en la rotación (D-020).
    today: context.dayKey,
    deload: isDeloadWeek(context.recentSessions, context.dayKey),
    jumpSport: practicesJumpSport(context.activities),
    // Desde los 65, equilibrio en el calentamiento (D-106).
    balanceWarmup: (context.profile?.age ?? 0) >= BALANCE_WARMUP_AGE,
    protectHamstrings: protectsHamstrings(context),
    // Los objetivos medibles abiertos tienen preferencia en su zona (D-035).
    priorityExerciseIds: (context.profile?.targets ?? [])
      .map((target) => targetProgress(target, context.recentSessions, context.dayKey, context.assessments ?? []))
      .filter(isOpenTarget)
      .map((progress) => progress.target.exerciseId),
    // Las zonas de los enfoques en marcha (D-123).
    focusGroups: facts.focusGroups ?? [],
    // Cuántas series le van bien a cada músculo (D-146).
    volumeAdjust: facts.volumeAdjust ?? {},
    // Antes de algo importante (D-151), o si hoy se cumple algo que le pasa factura (D-149).
    easeSets: facts.taper ? EASED_ON_TAPER : facts.effectToday ? EASED_ON_BAD_DAY : 0,
    // Los principales del bloque abren la sesión (D-057).
    anchorExerciseIds: anchorsFor(context, focus, intensity, catalog),
    // Lo que el escaneo pide (D-041).
    warmupExtras: facts.physique?.warmupExtras ?? [],
    // Lo que prepara para su deporte (D-093).
    sportWarmup: sportWarmupFor(context.activities),
    preferUnilateral: facts.physique?.unilateral ?? false,
    // Lo que el usuario cuida y su sexo (D-051).
    careZones: context.profile?.careZones ?? [],
    // Lo que hoy tiene agujetas descansa (D-117).
    soreMuscles: facts.soreMuscles ?? [],
    sex: context.profile?.sex ?? null,
    // La edad y el peso para la altura (D-096).
    youth: isYouth(facts.age),
    noJumps: facts.bodyBuild?.band === 'obesidad',
    bodyStartFactor: bodyStartFactor(facts.age, context.weightKg ?? context.profile?.weightKg),
    // Brazos y hombros también en fuerza, si lo pidió (D-092).
    strengthAccessories: context.profile?.strengthAccessories ?? false,
    // El nivel que el usuario eligió en cada familia (D-065).
    // El test fija desde qué variante se parte; lo elegido a mano manda (D-106, D-065).
    exerciseLevels: { ...levelsFromAssessments(context.assessments ?? [], catalog), ...(context.profile?.exerciseLevels ?? {}) },
    // Lo que no gusta: lo dicho, lo que se salta a menudo (D-037) y lo que siempre cambia (D-150).
    dislikedExerciseIds: [
      ...(context.profile?.dislikedExercises ?? []),
      ...frequentlySkipped(context.recentSessions, context.dayKey, catalog),
      ...repeatedlyChanged(context.recentSessions, context.dayKey, catalog),
    ],
  })
}

/** Los principales del bloque (D-057) o, al empezar uno, lo que mejor le funciona (D-150). */
function anchorsFor(context: AxisContext, focus: SessionFocus, intensity: SessionIntensity, catalog: AxisContext['catalog']): string[] {
  const anchors = blockAnchors(context.recentSessions, context.dayKey, focus, catalog)
  // Un día suave no abre bloque (D-098): ahí se varía.
  return anchors.length > 0 || intensity === 'ligera' ? anchors : openingAnchors(context.recentSessions, context.dayKey, focus, catalog)
}

/**
 * `true` si alguna actividad del calendario es un deporte de salto o de cambio
 * de dirección (D-033). Se mira el nombre, sin tildes ni mayúsculas.
 */
export function practicesJumpSport(activities: readonly { name: string }[]): boolean {
  return activities.some((activity) => {
    // Lo que AXIS sabe del deporte manda (D-093); la lista de siempre, para lo que no conoce.
    const known = sportProfileFor(activity.name)
    if (known) return known.jumps
    const name = activity.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    return JUMP_SPORT_TERMS.some((term) => name.includes(term))
  })
}

const SPORT_INTENSITY_RANK: Record<string, number> = { baja: 0, media: 1, alta: 2 }

/**
 * La movilidad que prepara para el deporte principal (D-093): el más exigente
 * de los que conoce AXIS y, a igualdad, el que más días ocupa. Una sola, para no
 * alargar el calentamiento.
 */
export function sportWarmupFor(activities: readonly { name: string; intensity: string }[]): string[] {
  const byId = new Map<string, { warmup: readonly string[]; rank: number; days: number }>()
  for (const activity of activities) {
    const sport = sportProfileFor(activity.name)
    if (!sport || sport.warmup.length === 0) continue
    const current = byId.get(sport.id) ?? { warmup: sport.warmup, rank: 0, days: 0 }
    current.rank = Math.max(current.rank, SPORT_INTENSITY_RANK[activity.intensity] ?? 0)
    current.days += 1
    byId.set(sport.id, current)
  }
  const main = [...byId.values()].sort((a, b) => b.rank - a.rank || b.days - a.days)[0]
  return main ? [main.warmup[0]] : []
}

/**
 * Alternativas para «Habla con AXIS».
 *
 * Todas las genera AXIS. No hay edición manual de ejercicios: el usuario elige
 * entre propuestas, no construye una rutina.
 *
 * Desde D-030 cubren cada cosa que se puede pedir —más suave, más intensa, cada
 * zona, movilidad, recuperar—, porque AXIS cede salvo riesgo y solo puede ceder
 * con una sesión que exista. Cada una es un tipo y un foco distintos: es lo que
 * las identifica (`findProposal`).
 */
function buildAlternatives(
  context: AxisContext,
  facts: AxisFacts,
  plan: DayPlan,
  primaryType: AxisRecommendationType,
  primary: AxisProposal,
): AxisProposal[] {
  const alternatives: AxisProposal[] = []
  // El foco de la propuesta, que ya puede no ser de fuerza (D-047); sin sesión, el que tocaría.
  const primaryFocus = primary.session?.focus ?? focusForGoal(plan.goal, plan.resistance) ?? chooseFocus(facts, plan.blocked)

  if (isTrainingRecommendation(primaryType)) {
    // En un día fuerte, la misma sesión a intensidad normal (D-048).
    if (primary.session?.intensity === 'alta') {
      alternatives.push(
        buildProposal(context, facts, plan, 'MODIFIED_TRAINING', normalFactors(), 'Versión normal', 'alternative_normal', {
          focus: primaryFocus,
        }),
      )
    }
    if (primaryType !== 'LIGHT_TRAINING') {
      alternatives.push(
        buildProposal(context, facts, plan, 'LIGHT_TRAINING', lighterFactors(), 'Más ligera', 'alternative_lighter'),
      )
    }
    // Sin visto bueno del médico no hay versión más intensa (D-107).
    if (primaryType !== 'TRAINING' && !needsMedicalClearance(context.profile)) {
      alternatives.push(
        buildProposal(context, facts, plan, 'TRAINING', harderFactors(), 'Más intensa', 'alternative_harder'),
      )
    }

    for (const otherFocus of otherFocuses(primaryFocus, plan.blocked)) {
      alternatives.push(
        buildProposal(
          context,
          facts,
          plan,
          primaryType === 'LIGHT_TRAINING' ? 'LIGHT_TRAINING' : 'MODIFIED_TRAINING',
          otherFocusFactors(otherFocus),
          SESSION_FOCUS_LABELS[otherFocus],
          'alternative_other_focus',
          { focus: otherFocus },
        ),
      )
    }

    if (primaryFocus !== 'core_movilidad') alternatives.push(mobility(context, facts, plan))

    // Siempre se puede pedir cardio (D-047).
    if (primaryFocus !== 'acondicionamiento' && !plan.blocked.includes('acondicionamiento')) {
      alternatives.push(
        buildProposal(
          context,
          facts,
          plan,
          primaryType === 'LIGHT_TRAINING' ? 'LIGHT_TRAINING' : 'MODIFIED_TRAINING',
          conditioningFactors(),
          SESSION_FOCUS_LABELS.acondicionamiento,
          'alternative_conditioning',
          { focus: 'acondicionamiento' },
        ),
      )
    }

    // Y cardio suave, la base de la resistencia y de la salud (D-120).
    if (primaryFocus !== 'cardio_suave' && !plan.blocked.includes('cardio_suave')) {
      alternatives.push(
        buildProposal(
          context,
          facts,
          plan,
          primaryType === 'LIGHT_TRAINING' ? 'LIGHT_TRAINING' : 'MODIFIED_TRAINING',
          cardioFactors(),
          SESSION_FOCUS_LABELS.cardio_suave,
          'alternative_cardio',
          { focus: 'cardio_suave' },
        ),
      )
    }

    alternatives.push(
      buildProposal(context, facts, plan, 'RECOVERY', recoveryChoiceFactors(), 'Recuperación', 'alternative_recovery'),
    )
  } else {
    alternatives.push(
      buildProposal(
        context,
        facts,
        plan,
        'LIGHT_TRAINING',
        shortSessionFactors(),
        'Sesión corta',
        'alternative_short',
        { minutes: SHORT_SESSION_MINUTES },
      ),
    )
    // Sesiones cortas de las otras zonas, para quien quiere moverse con una zona en mente.
    for (const otherFocus of otherFocuses(primaryFocus, plan.blocked)) {
      alternatives.push(
        buildProposal(
          context,
          facts,
          plan,
          'LIGHT_TRAINING',
          otherFocusFactors(otherFocus),
          SESSION_FOCUS_LABELS[otherFocus],
          'alternative_other_focus',
          { focus: otherFocus, minutes: SHORT_SESSION_MINUTES },
        ),
      )
    }
    if (primaryFocus !== 'core_movilidad') alternatives.push(mobility(context, facts, plan))
  }

  return alternatives
}

function mobility(context: AxisContext, facts: AxisFacts, plan: DayPlan): AxisProposal {
  return buildProposal(
    context,
    facts,
    plan,
    'LIGHT_TRAINING',
    mobilityFactors(),
    'Movilidad',
    'alternative_mobility',
    { focus: 'core_movilidad', minutes: SHORT_SESSION_MINUTES },
  )
}

/** Las zonas de fuerza que no son la de hoy. Movilidad va aparte. */
const STRENGTH_FOCUSES: readonly SessionFocus[] = ['tren_superior', 'tren_inferior', 'cuerpo_completo']

/** Las otras zonas de fuerza, sin las que una zona a cuidar deja sin sesión (D-051; auditoría M2). */
function otherFocuses(focus: SessionFocus, blocked: readonly SessionFocus[]): SessionFocus[] {
  return STRENGTH_FOCUSES.filter((other) => other !== focus && !blocked.includes(other))
}

// ---------------------------------------------------------------------------
// Factores de las alternativas
// ---------------------------------------------------------------------------

function lighterFactors(): AxisFactor[] {
  return [
    {
      key: 'session_duration',
      label: 'Versión más suave',
      detail: 'Menos series y menos duración que la sesión recomendada.',
      direction: 'neutral',
    },
  ]
}

/** Cómo ajusta el escaneo la sesión (D-041), o `null` si no pide nada. */
function physiqueFactor(plan: PhysiquePlan): AxisFactor | null {
  const summary = planSummary(plan)
  if (!summary) return null
  return {
    key: 'body_scan',
    label: 'Tu escaneo corporal',
    detail: `Por tu escaneo, ${summary}.`,
    direction: 'neutral',
  }
}

function deloadFactor(reason: DeloadReason): AxisFactor {
  return {
    key: 'deload_week',
    label: 'Semana de descarga',
    detail: `${describeDeloadReason(reason)}: esta semana es de descarga, con una serie menos por ejercicio y sin subir, para asimilar lo acumulado.`,
    direction: 'limits',
  }
}

function harderFactors(): AxisFactor[] {
  return [
    {
      key: 'session_duration',
      label: 'Versión más intensa',
      detail: 'La sesión a intensidad normal, en lugar de la versión adaptada de hoy.',
      direction: 'neutral',
    },
  ]
}

function otherFocusFactors(focus: SessionFocus): AxisFactor[] {
  return [
    {
      key: 'recent_muscle_groups',
      label: SESSION_FOCUS_LABELS[focus],
      detail: `Cambia el foco de la sesión a ${describeFocus(focus)}.`,
      direction: 'neutral',
    },
  ]
}

function normalFactors(): AxisFactor[] {
  return [
    {
      key: 'session_duration',
      label: 'Versión normal',
      detail: 'La misma sesión sin la serie de más ni la variante más exigente.',
      direction: 'neutral',
    },
  ]
}

function conditioningFactors(): AxisFactor[] {
  return [
    {
      key: 'goal',
      label: 'Acondicionamiento',
      detail: 'Intervalos por tiempo, con tu peso corporal, para trabajar la resistencia.',
      direction: 'neutral',
    },
  ]
}

function cardioFactors(): AxisFactor[] {
  return [
    {
      key: 'goal',
      label: 'Cardio suave',
      detail: 'Un bloque seguido a ritmo de conversación: caminar rápido, trote suave, bici o comba.',
      direction: 'neutral',
    },
  ]
}

function recoveryChoiceFactors(): AxisFactor[] {
  return [
    {
      key: 'recovery_score',
      label: 'Priorizar recuperación',
      detail: 'Dedicar el día a recuperar en lugar de entrenar.',
      direction: 'neutral',
    },
  ]
}

function shortSessionFactors(): AxisFactor[] {
  return [
    {
      key: 'session_duration',
      label: 'Sesión corta',
      detail: 'Una sesión breve y suave si aun así quieres moverte.',
      direction: 'neutral',
    },
  ]
}

function mobilityFactors(): AxisFactor[] {
  return [
    {
      key: 'recent_muscle_groups',
      label: 'Movilidad',
      detail: 'Trabajo de core y movilidad, sin carga.',
      direction: 'neutral',
    },
  ]
}

// ---------------------------------------------------------------------------
// Redacción de la recomendación
// ---------------------------------------------------------------------------

export function headlineFor(
  type: AxisRecommendationType,
  session: PlannedSession | null,
): string {
  const focusName = session ? describeFocus(session.focus) : ''

  // El día fuerte se dice (D-048).
  if (session?.intensity === 'alta') {
    return session.focus === 'acondicionamiento'
      ? 'Día fuerte: intervalos de acondicionamiento.'
      : `Día fuerte: entrena ${focusName}.`
  }

  // El cardio suave, con sus minutos y cómo se dosifica (D-120). Nunca es un día fuerte.
  if (session?.focus === 'cardio_suave') {
    const minutes = session.estimatedMinutes
    switch (type) {
      case 'TRAINING':
        return `Hoy toca cardio suave: ${minutes} minutos a ritmo de conversación.`
      case 'LIGHT_TRAINING':
        return `Hoy, cardio suave: ${minutes} minutos tranquilos.`
      case 'MODIFIED_TRAINING':
        return `Cardio suave adaptado a tu día: ${minutes} minutos.`
    }
  }

  // Los intervalos se dicen por su nombre (D-047).
  if (session?.focus === 'acondicionamiento') {
    switch (type) {
      case 'TRAINING':
        return 'Hoy toca acondicionamiento: intervalos.'
      case 'LIGHT_TRAINING':
        return 'Hoy, intervalos suaves de acondicionamiento.'
      case 'MODIFIED_TRAINING':
        return 'Intervalos de acondicionamiento adaptados a tu día.'
    }
  }

  switch (type) {
    case 'TRAINING':
      return `Entrena ${focusName} con intensidad moderada.`
    case 'LIGHT_TRAINING':
      return `Hoy, una sesión ligera de ${focusName}.`
    case 'MODIFIED_TRAINING':
      return `Sesión de ${focusName} adaptada a tu día.`
    case 'RECOVERY':
      return 'Hoy prioriza la recuperación.'
    case 'REST':
      return 'Hoy toca descansar.'
  }
}

/**
 * La explicación se compone a partir de los factores que realmente decidieron.
 * Si AXIS no tiene nada que explicar, lo dice; no rellena con frases genéricas.
 */
export function reasonFor(
  type: AxisRecommendationType,
  factors: AxisFactor[],
  intensity?: SessionIntensity,
): string {
  // Un día fuerte se explica sin perder el reparto de la semana: una frase más (D-048).
  const limit = factors.some((factor) => factor.key === 'hard_day') ? 3 : 2
  const details = factors.map((factor) => factor.detail).filter(Boolean).slice(0, limit)
  // Un día fuerte no es «entrenar con normalidad» (D-048).
  const unknown = factors.some((factor) => factor.key === 'recovery_unknown')
  const closing =
    intensity === 'alta'
      ? 'Aprieta, pero con buena técnica.'
      : unknown && type === 'TRAINING'
        ? 'Sesión normal, sin apretar de más.'
        : closingFor(type)

  if (details.length === 0) return closing
  return `${details.join(' ')} ${closing}`.trim()
}

function closingFor(type: AxisRecommendationType): string {
  switch (type) {
    case 'TRAINING':
      return 'Buen día para entrenar.'
    case 'LIGHT_TRAINING':
      return 'Mejor algo suave que pasarse.'
    case 'MODIFIED_TRAINING':
      return 'Te he ajustado la sesión para que encaje.'
    case 'RECOVERY':
      return 'Mejor recuperar hoy y volver con ganas.'
    case 'REST':
      return 'Descansar también forma parte del plan.'
  }
}
