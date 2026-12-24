/**
 * Preguntas generales (D-097): lo que el motor no sabe y no debe fingir que sabe.
 *
 * El motor reconoce intenciones por palabras sueltas. Con una pregunta de
 * alimentación o de conocimiento general eso falla de la peor manera: no dice
 * «no lo sé», sino que contesta otra cosa. «He comido 2100 kcal, 95 g de
 * proteína… ¿qué debería mejorar?» llevaba «proteína» y «hoy» y acababa en
 * «tu recuperación está en 86». «¿Es malo entrenar con agujetas?» llevaba
 * «entrenar» y acababa en la sesión de hoy.
 *
 * Aquí se reconocen antes que cualquier intención y van a la IA, que contesta
 * con libertad y con los datos del usuario (sus objetivos, su alimentación de
 * hoy y sus objetivos de comida). Lo médico se mira antes y sigue en el
 * determinista. Sin IA, se dice con honestidad que no se puede contestar bien.
 *
 * Este módulo es puro: solo lee el mensaje.
 */

import { normalizeQuestion } from './intents'

export type GeneralTopic = 'nutrition' | 'knowledge'

/**
 * Alimentación: el motor no tiene nada que decir de ella, así que cualquier
 * mención va a la IA. El agua no está: la hidratación es de Recuperación.
 */
const NUTRITION_PATTERNS: readonly RegExp[] = [
  /\bagua\b[^.;]*\b(beber|bebo|tomar|debo|deberia|hay que)\b/,
  /\b(comer|comido|comi|comiendo|comida|comidas|comes)\b/,
  /\b(recetas?|cocin\w+)\b/,
  /\bque (como|ceno|desayuno|almuerzo|meriendo|tomo|bebo)\b/,
  /\b(desayuno|desayunar|almuerzo|merienda|cena|cenar|cenado|picoteo|snack)\b/,
  /\b(kcal|calorias?|proteinas?|carbohidratos?|hidratos|grasas?|macros?|fibra|azucar(es)?)\b/,
  /\b(dieta|alimentacion|nutricion|nutriente|suplementos?|creatina|batidos?|whey|vitaminas?|cafeina|bebida energetica)\b/,
  /\b(fruta|verdura|legumbres|bolleria|comida basura|ultraprocesad)/,
]

/**
 * Lo que es del plan del usuario y sí sabe el motor: si aparece, una pregunta
 * de conocimiento se deja a las intenciones de siempre («¿cómo mejoro la
 * sesión de hoy?» es un cambio, no una charla).
 */
const PLAN_WORDS = /\b(hoy|manana|ayer|sesion|semana|toca|tocaba|propones|propuesta|plan|planning|test|escaner)\b/

/** Conocimiento general de entrenamiento, recuperación o deporte. */
const KNOWLEDGE_PATTERNS: readonly RegExp[] = [
  /\b(es|son|seria) (malo|mala|malos|bueno|buena|buenos|normal|recomendable|mejor|peor|sano|sana|necesario|peligroso)\b/,
  /\bcomo (puedo |podria |hago (para )?|se )?(mejor\w*|gan\w*|aument\w*|perd\w*|baj\w*|sub\w*|crec\w*|consig\w*|evit\w*|preven\w*|ser mas|tener mas|correr mas|saltar mas)/,
  /\b(masa muscular|ganar musculo|ganar peso|perder peso|perder grasa|definir|crecer mas)\b/,
  /\b(cuant[oa]s?|que) (tengo que|debo|deberia|hay que|necesito|se debe|conviene)\b/,
  /\b(antes|despues) de (entrenar|correr|jugar|un partido|competir|nadar|dormir|un entreno)\b/,
  /\bestiramientos\b/,
  // Técnica, salto, crecer y lo que ha aprendido de él (D-152): el motor no lo sabe explicar.
  /\bcomo (salto|corro|respiro|caliento|estiro|duermo)\b/,
  /\bcomo (se respira|se calienta|hay que (respirar|calentar))\b/,
  /\b(pesas?|entrenar|fuerza|gimnasio)\b.*\b(crecimiento|crecer|estatura|altura)\b/,
  /\bpor que no (progreso|mejoro|avanzo|gano)\b/,
  /\bpor que\b.*\b(mas|menos) series\b/,
  /\bque (has aprendido|sabes) de mi\b/,
  /\b(vale la pena|sirve de algo|que opinas de|que piensas de|que te parecen?|te gustan?|que me recomiendas para)\b/,
]

/** Cuánto se descansa entre series (D-131): conocimiento, aunque diga «hoy». El motor lo leía como recuperación. */
const REST_BETWEEN_SETS = /\bdescans\w*\b[^.;]*\bentre (las )?(series?|ejercicios)\b/

/**
 * No avanza, se aburre o está nervioso por un partido (D-153): un «¿qué hago?» o un «hoy» detrás no lo convierte en
 * preguntar por la sesión.
 */
const REAL_TOPIC =
  /\bno (me |le )?(crec\w+|engord\w+|sub\w+ de peso|gan\w+ (nada de )?(peso|musculo|fuerza)|mejor\w+|progres\w+|avanz\w+)\b|\b(me aburr\w+|me he estancado|estoy estancad[oa]|nervios[oa]?)\b/

/** A qué hora conviene entrenar (D-152): «por la mañana» no es «mañana». */
const TIME_OF_DAY = /\b(es|seria) (mejor|peor|malo|bueno)\b.*\bpor la (manana|tarde|noche)\b|\bmejor hora\b/

/**
 * El tema general del mensaje, o `null` si es algo que el motor sabe responder.
 *
 * Quien llama comprueba antes lo médico y lo ajeno: esto no los ve.
 */
export function detectGeneral(message: string): GeneralTopic | null {
  const text = normalizeQuestion(message)
  if (NUTRITION_PATTERNS.some((pattern) => pattern.test(text))) return 'nutrition'
  if (REST_BETWEEN_SETS.test(text) || TIME_OF_DAY.test(text) || REAL_TOPIC.test(text)) return 'knowledge'
  if (PLAN_WORDS.test(text)) return null
  if (KNOWLEDGE_PATTERNS.some((pattern) => pattern.test(text))) return 'knowledge'
  return null
}

/** Sin IA, la respuesta honesta: mejor eso que contestar otra cosa. */
export const GENERAL_FALLBACK_TEXT =
  // Sin la causa (auditoría CH4): se usa sin conexión y también cuando la respuesta no pasa el filtro.
  'Ahora mismo no sé contestarte bien a eso. Prueba otra vez en un momento o pregúntamelo de otra forma. Mientras, si quieres, te cuento qué toca hoy o cómo vas de recuperación.'

/** Lo mismo, para lo que no es de entrenar (D-140). */
export const OPEN_FALLBACK_TEXT =
  'Eso ahora mismo no te lo sé decir. Prueba otra vez en un momento. Mientras, si quieres, te cuento qué toca hoy o cómo vas de recuperación.'

/** Vocabulario para la corrección de faltas (D-026). */
export const GENERAL_VOCABULARY: readonly string[] = [
  'comer',
  'comido',
  'comida',
  'desayuno',
  'merienda',
  'cena',
  'calorias',
  'proteina',
  'proteinas',
  'carbohidratos',
  'hidratos',
  'grasas',
  'macros',
  'dieta',
  'alimentacion',
  'nutricion',
  'suplementos',
  'creatina',
  'batido',
  'vitaminas',
  'verdura',
  'fruta',
  'estiramientos',
  'masa muscular',
]
