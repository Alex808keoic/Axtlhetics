/**
 * Conversación con AXIS.
 *
 * AXIS no se convierte en un chatbot: responde **desde el briefing**, que es el
 * mismo contexto y la misma decisión que alimentan la pantalla de Inicio. No hay un
 * segundo sistema de decisión.
 */

import type { AiDiscardCode } from './discards'
import type { AxisActionEffect, AxisActionProposal, AxisActionTarget } from '../actions'
import type { AxisBriefing } from '../briefing'
import type { ReportedLoad } from '../memory'
import type { AxisAiMemory } from './memory-pack'

/** Lo que el usuario puede preguntar hoy. Cada intención se responde con datos reales. */
export type AxisIntent =
  | 'today'
  | 'why'
  | 'why_not'
  | 'factors'
  | 'recovery'
  | 'last_session'
  /** «Ayer no pude entrenar» (D-022). Informativa: no cambia nada. */
  | 'missed_yesterday'
  /** «Mañana tengo un partido» (D-022). */
  | 'match_tomorrow'
  /** Preguntas por el test de evolución (D-021). Solo si el usuario pregunta. */
  | 'assessment'
  /** Preguntas por el escáner corporal (D-023). Informa y ofrece opciones; el usuario decide. */
  | 'scan'
  | 'week'
  /** El plan previsto de esta semana o de la que viene (D-099). */
  | 'week_plan'
  | 'load'
  | 'goals'
  | 'sport_today'
  | 'sport_impact'
  | 'can_train'
  | 'tired'
  | 'change'
  | 'changed'
  | 'shorten'
  | 'medical'
  | 'out_of_scope'
  /** Pregunta por un ejercicio del catálogo: para qué sirve, qué trabaja, cómo se hace. */
  | 'exercise'
  /** «No me gustan las zancadas» (D-037): una preferencia sobre un ejercicio. */
  | 'preference'
  /** Saludos, «gracias», «¿qué tal?», despedidas (D-042): se responden como en una conversación. */
  | 'social'
  /** Pregunta general (D-097): alimentación o conocimiento de entrenamiento que el motor no sabe. La contesta la IA. */
  | 'general'
  /** Cualquier otra cosa que el motor no sabe (D-140): la contesta la IA. */
  | 'open'
  /** «Quiero un six pack para el verano» (D-123): un enfoque, con su botón de guardar. Determinista. */
  | 'focus_goal'
  | 'unknown'

export type AxisMessageRole = 'user' | 'axis'

export type AxisMessage = {
  id: string
  role: AxisMessageRole
  text: string
  createdAt: string
  /** Solo en las respuestas: de qué dato salió, para poder auditarla. */
  intent?: AxisIntent
  /** `true` cuando AXIS ha dicho explícitamente que no dispone del dato. */
  unknown?: boolean
  /**
   * Acción pendiente de confirmar, si este mensaje propone una.
   *
   * Viaja con el mensaje para que el botón aparezca dentro de la conversación, y
   * no en una pantalla aparte. Su presencia no cambia nada por sí sola.
   */
  action?: AxisActionProposal | null
  /**
   * `true` si el modelo de lenguaje propuso algo que el dominio no aprobó y se
   * respondió con el determinista. Queda en el mensaje, y por tanto guardado,
   * para que un modelo que discrepa deje rastro.
   */
  modelDisagreed?: boolean
  /** Por qué se descartó lo que escribió la IA, si se descartó (D-128). Solo el código. */
  discarded?: AiDiscardCode
  /** `true` si alguna petición de este mensaje llegó a la IA: ya llevó los descartes anteriores (D-128). */
  reachedAi?: boolean
  /** Las preguntas de seguimiento de esta respuesta (D-070): botones bajo el último mensaje. */
  followUps?: string[]
  /**
   * Quién escribió la respuesta (D-094): la IA o el motor local. Se enseña bajo
   * el mensaje, como en Finax. Ausente en los mensajes anteriores.
   */
  source?: 'ia' | 'local'
}

/**
 * Qué ha decidido AXIS sobre una petición de cambio.
 *
 * Es el dato que hace explicable la firmeza: un texto puede sonar a sí o a no,
 * pero el veredicto es uno de estos cuatro y no admite matices.
 */
export type AxisVerdict =
  /** Se cambia: la evidencia lo respalda. */
  | 'accept'
  /** Ni lo uno ni lo otro: se ofrece un punto intermedio. */
  | 'compromise'
  /** No se cambia, y se explica por qué. */
  | 'decline'
  /** Falta saber algo para poder decidir. */
  | 'need_info'

export type AxisAnswer = {
  text: string
  intent: AxisIntent
  /** Preguntas que el usuario podría hacer a continuación, propuestas por la IA (D-070). */
  followUps?: string[]
  /** `true` si la respuesta es «no tengo ese dato». */
  unknown: boolean
  /**
   * El veredicto, cuando la respuesta juzga una petición de cambio.
   *
   * Es lo que permite comprobar que una redacción externa no convierta un «no»
   * en un «sí»: el texto puede reescribirse, el veredicto no.
   */
  verdict?: AxisVerdict | null
  /**
   * La opción que AXIS propone para hoy, si ha llegado a una.
   *
   * **No se aplica sola.** La aplicación la convierte en una propuesta de acción
   * con su botón, y solo al pulsarlo cambia la sesión. Que el usuario escriba
   * «sí» en la conversación no basta: decirlo no es confirmarlo.
   *
   * `null` cuando no hay nada que proponer, incluido cuando AXIS se ha negado.
   */
  proposedTarget?: AxisActionTarget | null
  /** El motivo con el que AXIS defiende esa propuesta. Queda registrado. */
  proposedReason?: string
  /**
   * Una reorganización del día (D-022): fijar minutos, mover a mañana o
   * registrar el partido de mañana. Como `proposedTarget`, no se aplica sola:
   * la aplicación la convierte en una acción con botón.
   */
  proposedEffect?: AxisActionEffect | null
  /** La petición que se acaba de juzgar, para reconocer que insiste con la misma. */
  changeRequest?: { kind: string; focus: string | null } | null
  /**
   * La carga que el usuario ha contado en este mensaje, si la hay.
   *
   * La aplicación la guarda en la memoria del día para que siga contando en las
   * peticiones siguientes. Aquí solo se transporta.
   */
  reportedLoad?: ReportedLoad | null
  /**
   * Actividades del calendario que el usuario acaba de decir que hoy no ocurren.
   *
   * La aplicación las descarta y AXIS vuelve a decidir sin ellas. Reservar
   * piernas para un partido que se ha cancelado es decidir con datos falsos.
   */
  cancelledActivities?: string[]
  /**
   * Un ejercicio que el usuario dice que no le gusta, o que ya sí (D-037). La
   * aplicación lo guarda en el perfil y AXIS deja de proponerlo mientras haya
   * alternativas.
   */
  preference?: { exerciseId: string; liked: boolean } | null
  /**
   * La zona de una molestia que el usuario ha contado (D-037). Se apunta en la
   * memoria del día; no cambia el entrenamiento.
   */
  discomfort?: string | null
}

/**
 * Memoria mínima de la conversación.
 *
 * Solo lo necesario para entender una pregunta de seguimiento. No es un historial
 * ni un estado paralelo: la verdad sigue estando en el briefing.
 */
export type AxisConversationMemory = {
  lastIntent: AxisIntent | null
  /**
   * La conversación está acotada a cambiar el entrenamiento de hoy.
   *
   * Se activa al pulsar «Habla con AXIS». Mientras dura, un mensaje suelto
   * («ayer hice 20 km de bici, hoy piernas no») se lee como una petición de
   * cambio y no como una pregunta cualquiera.
   */
  changeMode?: boolean
  /**
   * Lo último que el usuario pidió cambiar.
   *
   * Sirve para no ceder por insistencia: si vuelve con «venga, porfa» sin aportar
   * nada nuevo, AXIS reconoce que es la misma petición y mantiene su veredicto en
   * lugar de preguntar otra vez qué quiere.
   */
  lastChangeRequest?: { kind: string; focus: string | null } | null
  /** Cuántos mensajes lleva el hilo: la charla cambia de forma de un mensaje a otro (D-042). */
  turn?: number
  /** Los últimos mensajes de hoy: la charla los lee para no repetirse (D-042). */
  recent?: { role: 'user' | 'axis'; text: string }[]
  /**
   * Lo que la IA necesita recordar de los días anteriores y del resto de la app
   * (D-070, bloque 2): viaja con el briefing, nunca con fotos ni con el nombre.
   */
  aiMemory?: AxisAiMemory
  /** Descartes que el servidor aún no conoce (D-128): viajan con la primera petición que llegue. */
  discarded?: readonly AiDiscardCode[]
}

/**
 * La costura por la que entraría un proveedor de IA.
 *
 * `isAvailable()` permite a la interfaz decir la verdad sobre el estado del motor
 * sin lanzar excepciones, y a la aplicación caer al determinista cuando toque.
 */
export type AxisConversationEngine = {
  readonly id: string
  isAvailable(): Promise<boolean>
  answer(
    question: string,
    briefing: AxisBriefing,
    memory?: AxisConversationMemory,
  ): Promise<AxisAnswer>
}

/** Sugerencia que la pantalla ofrece cuando la conversación está vacía. */
export type AxisSuggestion = {
  label: string
  question: string
}
