/**
 * Reglas de decisión de AXIS.
 *
 * Reglas explícitas, conservadoras y ordenadas por prioridad. Nada de fisiología
 * inventada ni de afirmaciones médicas: son heurísticas de sentido común sobre los
 * datos que el usuario ha registrado, y cada una explica por qué se aplica.
 *
 * La primera regla que se cumple decide el tipo de recomendación.
 */

import { RECOVERY_BAND_THRESHOLDS } from '../recovery/weights'
import { formatMinutesOfDay } from '../shared/dates'
import type { MuscleGroup, SessionFocus, SessionIntensity } from '../workouts/types'
import { ACTIVITY_BUFFER_MINUTES, MIN_SESSION_MINUTES } from './facts'
import { describeFocus, FOCUS_MUSCLE_GROUPS } from './knowledge/focus'
import { isMuscleGroup } from './knowledge/muscles'
import { describeSportMuscles } from './knowledge/sport-profiles'
import type { AxisFacts, AxisFactor, AxisRecommendationType } from './types'

/** Nivel de fatiga a partir del cual AXIS deja de proponer una sesión normal. */
export const HIGH_FATIGUE_LEVEL = 4

/** Nivel de fatiga que, por sí solo, empuja a recuperar. */
export const VERY_HIGH_FATIGUE_LEVEL = 5

/** Margen mínimo antes de una actividad exigente para que quepa entrenar. */
export const ACTIVITY_CONFLICT_MINUTES = 90

export type RuleOutcome = {
  type: AxisRecommendationType
  /** Regla que ha decidido. Se guarda para poder depurar y para los tests. */
  rule: string
  factors: AxisFactor[]
}

type Rule = {
  id: string
  evaluate(facts: AxisFacts): RuleOutcome | null
}

// ---------------------------------------------------------------------------
// Reglas, en orden de prioridad
// ---------------------------------------------------------------------------

const alreadyTrainedToday: Rule = {
  id: 'already_trained_today',
  evaluate(facts) {
    if (facts.trainedToday) {
      return {
        type: 'REST',
        rule: 'already_trained_today',
        factors: [
          {
            key: 'trained_today',
            label: 'Ya has entrenado hoy',
            detail: 'Has completado una sesión hoy.',
            direction: 'limits',
          },
        ],
      }
    }

    /*
     * Un test de evolución completado o interrumpido es actividad física del día
     * (D-021): proponer después otro entrenamiento sería ignorarlo. No se le
     * atribuye ninguna carga: no hay esfuerzo, volumen ni duración registrados
     * que la sostengan, y la Carga solo lee sesiones.
     */
    if (facts.assessmentCompletedToday || facts.assessmentInterruptedToday) {
      return {
        type: 'REST',
        rule: 'assessment_today',
        factors: [
          {
            key: 'assessment_today',
            label: 'Test de evolución hoy',
            detail: facts.assessmentCompletedToday
              ? 'Has completado un test de evolución hoy, así que no necesitas otro entrenamiento.'
              : 'Hoy ya has hecho parte de un test de evolución, así que no necesitas otro entrenamiento.',
            direction: 'limits',
          },
        ],
      }
    }
    return null
  },
}

const lowRecovery: Rule = {
  id: 'low_recovery',
  evaluate(facts) {
    const veryFatigued = facts.fatigueLevel !== null && facts.fatigueLevel >= VERY_HIGH_FATIGUE_LEVEL
    const lowScore =
      facts.recoveryValue !== null && facts.recoveryValue < RECOVERY_BAND_THRESHOLDS.moderate

    if (!veryFatigued && !lowScore) return null

    const factors: AxisFactor[] = []
    if (lowScore) {
      factors.push({
        key: 'recovery_score',
        label: 'Recuperación baja',
        detail: `Llegas con ${facts.recoveryValue} de recuperación.`,
        direction: 'limits',
      })
    }
    if (veryFatigued) {
      factors.push({
        key: 'muscle_fatigue',
        label: 'Fatiga muscular muy alta',
        detail: 'Tienes la fatiga muscular muy alta.',
        direction: 'limits',
      })
    }
    return { type: 'RECOVERY', rule: 'low_recovery', factors }
  },
}

const notAvailableToday: Rule = {
  id: 'not_available_today',
  evaluate(facts) {
    if (facts.isAvailableToday) return null
    return {
      type: 'REST',
      rule: 'not_available_today',
      factors: [
        {
          key: 'availability',
          label: 'Día sin entrenamiento',
          detail: 'Hoy no es uno de los días que has marcado para entrenar.',
          direction: 'limits',
        },
      ],
    }
  },
}

// ---------------------------------------------------------------------------
// La semana como un todo (D-096): entrenos y deporte suman
// ---------------------------------------------------------------------------

/** Días seguidos de entreno o deporte a partir de los que hoy toca un día libre. */
export const MAX_ACTIVE_STREAK = 6

/**
 * Seis días seguidos entre entrenos y deporte: hoy, día libre. El cuerpo
 * mejora al recuperar, no al entrenar; sin un día libre a la semana, la fatiga
 * se acumula. Si hoy hay deporte, se juega; lo que no se suma es otro entreno.
 */
const activeStreak: Rule = {
  id: 'active_streak',
  evaluate(facts) {
    if (facts.activeStreak < MAX_ACTIVE_STREAK) return null
    return {
      type: 'REST',
      rule: 'active_streak',
      factors: [
        {
          key: 'active_streak',
          label: 'Días seguidos',
          detail: `Llevas ${facts.activeStreak} días seguidos entre entrenos y deporte: hoy toca un día libre para que el cuerpo asimile lo hecho.`,
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Las sesiones de la semana ya están hechas: el resto es descanso. Cuántas
 * tocan lo dicen la experiencia, la edad y el deporte (`weeklySessionCap`), no
 * los días marcados, que dicen cuándo se puede.
 */
const weeklyCapReached: Rule = {
  id: 'weekly_cap_reached',
  evaluate(facts) {
    if (facts.weeklySessionCap <= 0 || facts.sessionsThisWeek < facts.weeklySessionCap) return null
    const done = facts.sessionsThisWeek
    return {
      type: 'REST',
      rule: 'weekly_cap_reached',
      factors: [
        {
          key: 'weekly_cap',
          label: 'Semana hecha',
          detail: `Esta semana ya llevas ${done} ${done === 1 ? 'entrenamiento' : 'entrenamientos'}, ${facts.weeklySessionCap === 1 ? 'el que te toca' : `los ${facts.weeklySessionCap} que te tocan`} con tu nivel, tu edad y tu deporte. El resto de la semana es para recuperar.`,
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Hoy hay deporte de exigencia media o alta y quedan días libres para las sesiones pendientes: hoy no se
 * suma otro entreno. Un día con deporte y entreno es un día doble; si caben en
 * días sin deporte, mejor allí.
 */
const sportDayWithRoom: Rule = {
  id: 'sport_day_with_room',
  evaluate(facts) {
    const activity = facts.todayActivity
    // Un deporte suave no hace del día un día doble.
    if (!activity || activity.intensity === 'baja') return null
    const pending = facts.weeklySessionCap - facts.sessionsThisWeek
    if (pending <= 0 || facts.freeTrainingDaysAhead < pending) return null
    return {
      type: 'REST',
      rule: 'sport_day_with_room',
      factors: [
        {
          key: 'scheduled_activity',
          label: activity.name,
          detail: `Hoy ya tienes ${activity.name.toLowerCase()} y quedan días sin deporte esta semana para entrenar, así que hoy no sumo otra sesión.`,
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Entre dos días de deporte exigente (D-098): ayer y mañana hay deporte de
 * exigencia media o alta, hoy no, y las sesiones pendientes caben en días
 * libres más adelante. Hoy se descansa. Un entreno aquí no puede cargar piernas
 * por ninguno de los dos lados y gasta un hueco de la semana: con fútbol martes
 * y jueves, lunes, miércoles y viernes eran tres sesiones de tren superior y la
 * pierna no llegaba nunca.
 */
const betweenSports: Rule = {
  id: 'between_sports',
  evaluate(facts) {
    if (facts.todayActivity) return null
    const before = facts.yesterdayActivity
    const after = facts.tomorrowActivity
    if (!before || !after || before.intensity === 'baja' || after.intensity === 'baja') return null
    const pending = facts.weeklySessionCap - facts.sessionsThisWeek
    if (pending <= 0 || facts.freeTrainingDaysAhead < pending) return null
    return {
      type: 'REST',
      rule: 'between_sports',
      factors: [
        {
          key: 'scheduled_activity',
          label: `${before.name} y ${after.name.toLowerCase()}`,
          detail: `Ayer tuviste ${before.name.toLowerCase()} y mañana tienes ${after.name.toLowerCase()}: hoy descansas y guardo el entreno para un día libre de la semana, donde sí puedo trabajar piernas.`,
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * El día después de un deporte exigente, con la fatiga alta o tras un día
 * doble (deporte y entreno): hoy se recupera. Una sesión de otra zona no quita
 * el cansancio general.
 */
const afterDemandingSport: Rule = {
  id: 'after_demanding_sport',
  evaluate(facts) {
    const activity = facts.yesterdayActivity
    if (activity?.intensity !== 'alta') return null
    const tired = facts.fatigueLevel !== null && facts.fatigueLevel >= HIGH_FATIGUE_LEVEL
    const doubleDay = facts.daysSinceLastWorkout === 1
    if (!tired && !doubleDay) return null
    const name = activity.name.toLowerCase()
    return {
      type: 'RECOVERY',
      rule: 'after_demanding_sport',
      factors: [
        {
          key: 'activity_yesterday',
          label: activity.name,
          detail: tired
            ? `Ayer tuviste ${name} exigente y hoy tienes la fatiga muscular alta: hoy toca recuperar.`
            : `Ayer tuviste ${name} exigente y además entrenaste: después de un día doble, hoy toca recuperar.`,
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Describe una actividad con el detalle que realmente se conoce.
 *
 * Si hay horas registradas se dicen; si no, se dice el día. Nunca se inventa una
 * hora para que la frase quede más redonda.
 */
export function describeActivity(activity: {
  name: string
  startMinute: number | null
  endMinute: number | null
  loadsMuscleGroups?: readonly string[]
}): string {
  const name = activity.name.toLowerCase()
  // Qué carga, si se sabe (D-093): «Hoy tienes baloncesto, que carga piernas, glúteos y core.»
  const loads = loadsNote(activity, ', que carga ')
  if (activity.startMinute === null || activity.endMinute === null) {
    return `Hoy tienes ${name}${loads}.`
  }
  return `Hoy tienes ${name} de ${formatMinutesOfDay(activity.startMinute)} a ${formatMinutesOfDay(activity.endMinute)}${loads}.`
}

/** `${prefix}piernas, glúteos y core`, o nada si no carga ningún grupo conocido (D-093). */
function loadsNote(activity: { loadsMuscleGroups?: readonly string[] }, prefix: string): string {
  const groups = (activity.loadsMuscleGroups ?? []).filter(isMuscleGroup)
  return groups.length > 0 ? `${prefix}${describeSportMuscles(groups)}` : ''
}

const demandingActivityToday: Rule = {
  id: 'demanding_activity_today',
  evaluate(facts) {
    const activity = facts.todayActivity
    if (!activity || activity.intensity !== 'alta') return null

    // Con hora registrada se sabe si ya ha terminado; sin ella se asume que el
    // deporte sigue pendiente, que es lo conservador.
    const finished = facts.minutesUntilActivity !== null && facts.minutesUntilActivity < 0
    if (finished) return null

    const factors: AxisFactor[] = [
      {
        key: 'scheduled_activity',
        label: activity.name,
        detail: describeActivity(activity),
        direction: 'limits',
      },
    ]

    // Solo se puede hablar de «queda poco margen» si hay hora.
    const tight =
      facts.minutesUntilActivity !== null &&
      facts.minutesUntilActivity < ACTIVITY_CONFLICT_MINUTES

    if (tight) {
      return { type: 'RECOVERY', rule: 'activity_too_close', factors }
    }
    return { type: 'MODIFIED_TRAINING', rule: 'demanding_activity_today', factors }
  },
}

/**
 * Deporte exigente mañana.
 *
 * No impide entrenar hoy, pero sí baja el listón: llegar fundido a un partido es
 * peor que haber entrenado un poco menos el día antes.
 */
const demandingActivityTomorrow: Rule = {
  id: 'demanding_activity_tomorrow',
  evaluate(facts) {
    const activity = facts.tomorrowActivity
    if (!activity || activity.intensity !== 'alta') return null

    // Si la recuperación es mala, deciden las reglas de arriba; si no hay dato,
    // tampoco corresponde a esta regla resolver el día.
    if (!facts.recoveryKnown) return null

    return {
      type: 'LIGHT_TRAINING',
      rule: 'demanding_activity_tomorrow',
      factors: [
        {
          key: 'activity_tomorrow',
          label: activity.name,
          detail: `Mañana tienes ${activity.name.toLowerCase()}, así que hoy conviene no vaciarse${loadsNote(activity, ' ni cargar ')}.`,
          direction: 'limits',
        },
      ],
    }
  },
}

const notEnoughTime: Rule = {
  id: 'not_enough_time',
  evaluate(facts) {
    // Una actividad de hoy, con hora, que no deja ni la sesión mínima antes (más su
    // margen): la tarjeta proponía 20 minutos que no caben (auditoría M1).
    const activity = facts.todayActivity
    const until = facts.minutesUntilActivity
    if (activity && until !== null && until >= 0 && until - ACTIVITY_BUFFER_MINUTES < MIN_SESSION_MINUTES) {
      return {
        type: 'RECOVERY',
        rule: 'no_time_before_activity',
        factors: [
          {
            key: 'scheduled_activity',
            label: activity.name,
            detail: `Antes de ${activity.name.toLowerCase()} no queda tiempo para una sesión con su margen, así que no te propongo entrenar antes. Si después te apetece, algo de movilidad suave.`,
            direction: 'limits',
          },
        ],
      }
    }
    if (facts.availableMinutes > MIN_SESSION_MINUTES) return null
    return {
      type: 'MODIFIED_TRAINING',
      rule: 'not_enough_time',
      factors: [
        {
          key: 'session_duration',
          label: 'Poco tiempo disponible',
          detail: `Hoy dispones de unos ${facts.availableMinutes} minutos.`,
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Agujetas en casi todo (D-117): ninguna zona de fuerza da para una sesión sin
 * trabajarlas. Hoy, movilidad suave, que es lo que las alivia.
 */
const soreAllOver: Rule = {
  id: 'sore_all_over',
  evaluate(facts) {
    if (!isSoreAllOver(facts)) return null
    return {
      type: 'LIGHT_TRAINING',
      rule: 'sore_all_over',
      factors: [
        {
          key: 'soreness',
          label: 'Agujetas',
          detail: 'Tienes agujetas en casi todo el cuerpo: hoy, movilidad suave, que ayuda a soltarlas mejor que cargar.',
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Carga de los últimos 7 días alta (D-034): hoy una sesión más suave para
 * asimilarla. No manda descansar: eso lo deciden la recuperación y el calendario.
 */
const highTrainingLoad: Rule = {
  id: 'high_training_load',
  evaluate(facts) {
    if (facts.trainingLoadBand !== 'alta' || !facts.recoveryKnown) return null
    return {
      type: 'LIGHT_TRAINING',
      rule: 'high_training_load',
      factors: [
        {
          key: 'training_load',
          label: 'Carga alta',
          detail: 'Tu carga de los últimos 7 días está alta: hoy, una sesión más suave para asimilarla.',
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Ayer se comió muy poco (D-066): un día completo apuntado por debajo del 70 %
 * de las calorías objetivo. Sin energía no se rinde ni se recupera: hoy, una
 * sesión más suave. No manda descansar.
 */
const lowIntake: Rule = {
  id: 'low_intake',
  evaluate(facts) {
    const intake = facts.lowIntakeYesterday
    if (!intake) return null
    return {
      type: 'LIGHT_TRAINING',
      rule: 'low_intake',
      factors: [
        {
          key: 'low_intake',
          label: 'Comiste poco ayer',
          detail: `Ayer apuntaste unas ${intake.kcal.toLocaleString('es-ES')} kcal, muy por debajo de tus ${intake.targetKcal.toLocaleString('es-ES')}: hoy, una sesión más suave, y come bien antes de entrenar.`,
          direction: 'limits',
        },
      ],
    }
  },
}

/**
 * Sin la recuperación de hoy (D-049): una sesión normal, avisando, salvo que
 * los días anteriores fueran malos, mañana haya un deporte exigente o la carga
 * esté alta; entonces, ligera como antes. Nunca día fuerte: eso exige datos.
 */
const unknownRecovery: Rule = {
  id: 'unknown_recovery',
  evaluate(facts) {
    if (facts.recoveryKnown) return null

    const cautious =
      facts.recentLowRecovery ||
      facts.trainingLoadBand === 'alta' ||
      facts.tomorrowActivity?.intensity === 'alta'
    if (cautious) {
      // Si lo que la hace ligera es el deporte de mañana, se dice cuál (D-106): sin eso no se entiende por qué.
      const tomorrow = facts.tomorrowActivity?.intensity === 'alta' ? facts.tomorrowActivity : null
      return {
        type: 'LIGHT_TRAINING',
        rule: 'unknown_recovery',
        factors: [
          {
            key: 'recovery_unknown',
            label: 'Sin datos de recuperación',
            detail: facts.recentLowRecovery
              ? 'No sé cómo llegas hoy y los últimos días no llegabas bien.'
              : tomorrow
                ? `Todavía no sé cómo llegas hoy y mañana tienes ${tomorrow.name.toLowerCase()}, así que hoy conviene no vaciarse${loadsNote(tomorrow, ' ni cargar ')}.`
                : 'Todavía no sé cómo llegas hoy.',
            direction: 'neutral',
          },
        ],
      }
    }

    return {
      type: 'TRAINING',
      rule: 'unknown_recovery_normal',
      factors: [
        {
          key: 'recovery_unknown',
          label: 'Sin datos de recuperación',
          detail: 'No sé cómo llegas hoy. Si estás cansado, dímelo y lo ajusto.',
          direction: 'neutral',
        },
      ],
    }
  },
}

/**
 * Recuperación aceptable (D-091): de aquí a «buena», sin la fatiga alta, la
 * sesión es normal. Mucha gente vive en 60–70: mandarla siempre a ligera es no
 * acercarse nunca a lo que hace progresar. Nunca es día fuerte: eso pide «buena».
 */
export const ACCEPTABLE_RECOVERY = 60

const acceptableRecovery: Rule = {
  id: 'acceptable_recovery',
  evaluate(facts) {
    if (facts.recoveryValue === null) return null
    if (facts.recoveryValue < ACCEPTABLE_RECOVERY || facts.recoveryValue >= RECOVERY_BAND_THRESHOLDS.good) return null
    if (facts.fatigueLevel !== null && facts.fatigueLevel >= HIGH_FATIGUE_LEVEL) return null
    return {
      type: 'TRAINING',
      rule: 'acceptable_recovery',
      factors: [
        {
          key: 'recovery_score',
          label: 'Recuperación aceptable',
          detail: `Llegas con ${facts.recoveryValue} de recuperación: da para una sesión normal.`,
          direction: 'supports',
        },
      ],
    }
  },
}

const moderateRecovery: Rule = {
  id: 'moderate_recovery',
  evaluate(facts) {
    if (facts.recoveryValue === null) return null
    if (facts.recoveryValue >= RECOVERY_BAND_THRESHOLDS.good) return null

    const factors: AxisFactor[] = [
      {
        key: 'recovery_score',
        label: 'Recuperación moderada',
        detail: `Llegas con ${facts.recoveryValue} de recuperación.`,
        direction: 'limits',
      },
    ]
    if (facts.fatigueLevel !== null && facts.fatigueLevel >= HIGH_FATIGUE_LEVEL) {
      factors.push({
        key: 'muscle_fatigue',
        label: 'Fatiga alta',
        detail: 'Tienes la fatiga muscular alta.',
        direction: 'limits',
      })
    }
    return { type: 'LIGHT_TRAINING', rule: 'moderate_recovery', factors }
  },
}

const goodRecovery: Rule = {
  id: 'good_recovery',
  evaluate(facts) {
    if (facts.recoveryValue === null) return null
    if (facts.recoveryValue < RECOVERY_BAND_THRESHOLDS.good) return null

    const factors: AxisFactor[] = [
      {
        key: 'recovery_score',
        label: 'Buena recuperación',
        detail: `Llegas con ${facts.recoveryValue} de recuperación.`,
        direction: 'supports',
      },
    ]
    if (facts.daysSinceLastWorkout !== null && facts.daysSinceLastWorkout >= 1) {
      factors.push({
        key: 'days_since_last_workout',
        label: 'Descanso suficiente',
        detail: describeRest(facts.daysSinceLastWorkout),
        direction: 'supports',
      })
    }
    return { type: 'TRAINING', rule: 'good_recovery', factors }
  },
}

/** Última red: si ninguna regla anterior aplica, la opción conservadora es la ligera. */
const fallback: Rule = {
  id: 'fallback_light',
  evaluate() {
    return {
      type: 'LIGHT_TRAINING',
      rule: 'fallback_light',
      factors: [
        {
          key: 'recovery_unknown',
          label: 'Sin señales claras',
          detail: 'Sin datos suficientes para ajustar la intensidad, empezamos suave.',
          direction: 'neutral',
        },
      ],
    }
  },
}

/** El orden **es** la prioridad. La primera regla que devuelve algo decide. */
export const AXIS_RULES: readonly Rule[] = [
  alreadyTrainedToday,
  lowRecovery,
  notAvailableToday,
  activeStreak,
  weeklyCapReached,
  sportDayWithRoom,
  betweenSports,
  afterDemandingSport,
  demandingActivityToday,
  demandingActivityTomorrow,
  notEnoughTime,
  soreAllOver,
  highTrainingLoad,
  lowIntake,
  unknownRecovery,
  acceptableRecovery,
  moderateRecovery,
  goodRecovery,
  fallback,
]

export function evaluateRules(facts: AxisFacts): RuleOutcome {
  for (const rule of AXIS_RULES) {
    const outcome = rule.evaluate(facts)
    if (outcome) return outcome
  }
  // `fallback` siempre responde, así que esto es inalcanzable en la práctica.
  return fallback.evaluate(facts) as RuleOutcome
}

// ---------------------------------------------------------------------------
// Selección de foco
// ---------------------------------------------------------------------------

const FOCUS_ROTATION: readonly SessionFocus[] = [
  'tren_superior',
  'tren_inferior',
  'cuerpo_completo',
]

/** Cuánto pesa ir por delante del objetivo semanal frente a haber trabajado la zona hace poco (D-034). */
const WEEKLY_WEIGHT = 1.5
/** Tope semanal de un grupo (D-108): 1,5 × su objetivo de series (D-034). */
export const WEEKLY_GROUP_CAP = 1.5
/** Lo que pesa cada grupo pasado de tope: más que el reparto de la semana, menos que una zona inalcanzable. */
const OVER_CAP_WEIGHT = 20

/**
 * Cuánto pesa repetir una zona que se trabajó ayer entera (D-087). Va por encima
 * de lo reciente y de la semana, para no repetir zona en días seguidos, y por
 * debajo de un deporte que carga esos grupos: eso sigue mandando.
 */
const YESTERDAY_WEIGHT = 5

/** Cada grupo que cargó el deporte intenso de ayer (D-089): ni cuerpo completo los salva, y un partido de hoy pesa más. */
const INTENSE_SPORT_YESTERDAY_WEIGHT = 3
/** Cuánto pesa una zona trabajada entera en los últimos días (D-089). */
const RECENT_WEIGHT = 4
/** Repetir la zona de la última sesión de fuerza, por lejana que sea (D-089): así se alternan. */
const LAST_FOCUS_WEIGHT = 2
/**
 * Lo que pesan las agujetas (D-117), según la parte de los ejercicios del foco que
 * tocan: más que haberlo trabajado ayer, menos que un partido de hoy por grupo.
 */
const SORE_WEIGHT = 8
/** Con agujetas en esta parte de los ejercicios de pierna, hoy no es el día de piernas (D-117). */
const SORE_LEG_DAY_SHARE = 0.5
/** Con pocos días, cada sesión es de cuerpo completo: si no, una zona se queda sin trabajar (D-089). */
const FULL_BODY_MAX_DAYS = 2
const SPLIT_WITH_FEW_DAYS_WEIGHT = 4
/** Con tres días o más se reparte por zonas; cuerpo completo queda como salida. */
const FULL_BODY_WITH_MANY_DAYS_WEIGHT = 1.5

/**
 * Elige el foco cuyos grupos musculares llevan más tiempo sin trabajarse, y evita
 * los grupos que carga una actividad fija de hoy. Desde D-034, entre focos
 * parecidos gana el que más va por detrás de su objetivo semanal de series.
 *
 * Lo reciente y lo de ayer se miran en proporción (D-087, D-089): contar grupos
 * sueltos favorecía siempre al foco que tiene menos, y el tren superior, con el
 * doble de grupos, podía no salir nunca.
 */
export function chooseFocus(
  facts: AxisFacts,
  /** Focos que una zona a cuidar deja sin ejercicios suficientes (D-051). */
  blocked: readonly SessionFocus[] = [],
): SessionFocus {
  const avoid = muscleGroupsToAvoid(facts)
  // Con pocos días, o principiante con 3 sesiones o menos (D-116), cada sesión es de cuerpo completo.
  const fewDays =
    (facts.availableDaysPerWeek !== null && facts.availableDaysPerWeek <= FULL_BODY_MAX_DAYS) || facts.fullBodyWeek === true

  // Con deporte de pierna, las piernas no se quedan sin día (D-108): el primero con
  // 48 h hasta el próximo partido, si van por debajo de la mitad de su objetivo.
  const sore = (focus: SessionFocus) => facts.soreFocuses?.[focus] ?? { share: 0, blocked: false }
  // Grupos del foco que ya pasaron su tope semanal (D-108).
  const overCapGroups = (focus: SessionFocus) =>
    FOCUS_MUSCLE_GROUPS[focus].filter((group) => (facts.gymFulfilment?.[group] ?? 0) >= WEEKLY_GROUP_CAP).length
  const legsSore = sore('tren_inferior').share >= SORE_LEG_DAY_SHARE
  if (facts.legDayDue && !legsSore && !blocked.includes('tren_inferior') && !avoid.includes('piernas')) {
    // En una semana de cuerpo completo (D-116), el día de piernas es uno de cuerpo completo: también las lleva.
    // Salvo que lo de arriba ya haya pasado su tope: entonces, solo piernas (D-143).
    if (facts.fullBodyWeek === true && !blocked.includes('cuerpo_completo')) {
      return overCapGroups('cuerpo_completo') > 0 && overCapGroups('tren_inferior') === 0 ? 'tren_inferior' : 'cuerpo_completo'
    }
    if (!fewDays) return 'tren_inferior'
  }

  const scored = FOCUS_ROTATION.map((focus) => {
    const groups = FOCUS_MUSCLE_GROUPS[focus]
    const recent = groups.filter((group) => facts.recentMuscleGroups.includes(group)).length / groups.length
    const conflict = groups.filter((group) => avoid.includes(group)).length
    // Media de lo cumplido de la semana en esos grupos, con techo: pasarse no resta más.
    const weekly =
      groups.reduce((total, group) => total + Math.min(facts.weeklyFulfilment?.[group] ?? 0, 1.5), 0) / groups.length
    const yesterday = groups.filter((group) => facts.yesterdayMuscleGroups.includes(group)).length / groups.length
    const unreachable = blocked.includes(focus) || sore(focus).blocked ? 100 : 0
    const sport = facts.yesterdayActivity?.intensity === 'alta' ? facts.yesterdayActivity.loadsMuscleGroups : []
    const tired = groups.filter((group) => sport.includes(group)).length * INTENSE_SPORT_YESTERDAY_WEIGHT
    const repeated = facts.lastStrengthFocus === focus ? LAST_FOCUS_WEIGHT : 0
    // Pasado el tope semanal de un grupo, más series no suman: se busca otra zona (D-108).
    const overCap = overCapGroups(focus) * OVER_CAP_WEIGHT
    const split =
      focus === 'cuerpo_completo'
        ? fewDays ? 0 : FULL_BODY_WITH_MANY_DAYS_WEIGHT
        : fewDays ? SPLIT_WITH_FEW_DAYS_WEIGHT : 0
    return {
      focus,
      penalty:
        recent * RECENT_WEIGHT +
        yesterday * YESTERDAY_WEIGHT +
        tired +
        repeated +
        split +
        conflict * 10 +
        sore(focus).share * SORE_WEIGHT +
        overCap +
        weekly * WEEKLY_WEIGHT +
        unreachable,
    }
  })

  scored.sort((a, b) => a.penalty - b.penalty)
  return scored[0].focus
}

/** `true` si las agujetas no dejan ninguna zona de fuerza con sesión (D-117). */
export function isSoreAllOver(facts: Pick<AxisFacts, 'soreFocuses'>): boolean {
  return FOCUS_ROTATION.every((focus) => facts.soreFocuses?.[focus]?.blocked === true)
}

/**
 * Grupos que conviene no cargar hoy: los de una actividad de hoy que aún no ha
 * terminado y, desde D-050, los de un deporte exigente de mañana, para no
 * llegar al partido con las piernas cargadas.
 */
export function muscleGroupsToAvoid(facts: AxisFacts): MuscleGroup[] {
  const groups = new Set<MuscleGroup>()
  const add = (activity: { loadsMuscleGroups: readonly string[] }) => {
    for (const group of activity.loadsMuscleGroups.filter(isMuscleGroup)) groups.add(group)
  }

  // Las de hoy que carguen de verdad, mientras no hayan terminado.
  const finished = facts.minutesUntilActivity !== null && facts.minutesUntilActivity < 0
  if (!finished) {
    for (const activity of facts.todayActivities) if (activity.intensity !== 'baja') add(activity)
  }
  // Las de mañana que carguen de verdad (D-093): antes de un entreno medio tampoco se cargan esos músculos.
  for (const activity of facts.tomorrowActivities) if (activity.intensity !== 'baja') add(activity)
  return [...groups]
}

export function intensityFor(type: AxisRecommendationType): SessionIntensity {
  switch (type) {
    case 'TRAINING':
      return 'moderada'
    case 'MODIFIED_TRAINING':
      return 'moderada'
    case 'LIGHT_TRAINING':
      return 'ligera'
    default:
      return 'ligera'
  }
}

// ---------------------------------------------------------------------------
// Redacción
// ---------------------------------------------------------------------------

export function describeRest(days: number): string {
  if (days <= 0) return 'Has entrenado hoy.'
  if (days === 1) return 'Ayer entrenaste, hoy llegas con un día de margen.'
  return `Han pasado ${days} días desde tu último entrenamiento.`
}

export { describeFocus }

