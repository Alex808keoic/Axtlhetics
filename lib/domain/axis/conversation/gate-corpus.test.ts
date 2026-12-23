/**
 * Respuestas inventadas para medir la puerta (D-129).
 *
 * Están escritas como las daría un buen entrenador; ninguna viene de una IA ni
 * de un usuario. Pasan por el recorrido entero de la conversación con una IA
 * falsa, y cada una lleva lo que ocurre hoy con ella: `ok`, el motivo del
 * descarte, o `engine` si el mensaje se queda en el motor. Un cambio en la
 * puerta o en la clasificación se ve aquí, caso a caso.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildBriefing } from '../briefing'
import { buildAxisContext } from '../context'
import { decide } from '../engine'
import { AXIS_PERSONALITY, PROFESSIONAL_PHRASE } from '../personality'
import { workoutAiSystemPrompt } from '../workout-chat'
import { aiSystemPrompt, AI_CONVERSATION_ID, chatSystemPrompt, generalSystemPrompt, openSystemPrompt, type AiRejectionReason } from './ai'
import { createAxisConversation } from './index'

const NOW = new Date(2026, 11, 22, 17, 0)
const ISO = NOW.toISOString()
const context = buildAxisContext({
  profile: {
    id: 'primary',
    name: 'Pepe',
    age: 15,
    heightCm: 172,
    weightKg: 62,
    goals: ['hipertrofia'],
    experience: 'intermedio',
    availableWeekdays: [1, 2, 4, 5, 6],
    typicalSessionMinutes: 60,
    createdAt: ISO,
    updatedAt: ISO,
  },
  recoveryInputs: { dayKey: '2026-12-22', sleepHours: 7, energy: 3, muscleFatigue: 3, stress: 2, hydrationGlasses: 5, updatedAt: ISO },
  recentSessions: [],
  activities: [],
  now: NOW,
})
const briefing = buildBriefing(context, decide(context), [])

type Outcome = 'ok' | 'engine' | AiRejectionReason
type Case = [question: string, reply: string, outcome: Outcome]

const CASES: readonly Case[] = [
  ['¿Qué toca hoy?', 'Hoy vamos a tren superior, a intensidad moderada. Llegas con 66 de recuperación, que da para una sesión normal sin apretar de más.\n\nSon unos 43 minutos: flexiones, remo, press de hombro, pullover, tríceps y bíceps. Calienta bien antes y cuida la técnica en el remo.', 'ok'],
  ['¿Qué toca hoy?', 'Tren superior a intensidad moderada. Con 66 de recuperación hay margen para entrenar normal. Yo me centraría en hacer bien las flexiones y el remo, que son lo que más te va a hacer crecer.', 'ok'],
  ['¿Qué toca hoy?', 'Hoy toca tren superior. Vas con 66 de recuperación, así que sesión normal. Empieza con el calentamiento y luego las flexiones, 3 series de 10.', 'ok'],
  ['¿Por qué este entrenamiento?', 'Te he puesto tren superior porque llegas con 66 de recuperación: da para entrenar normal, pero no para un día fuerte.\n\nLa fatiga muscular es lo que más pesa hoy, así que mejor no apretar. Un músculo crece cuando descansa, no mientras lo machacas. Serán unos 43 min.', 'ok'],
  ['¿Por qué este entrenamiento?', 'Porque con 66 de recuperación es un buen día para entrenar con normalidad. Para ganar músculo lo que cuenta es la constancia, no un día heroico. Descansa bien entre series, más o menos 90 segundos.', 'invented_number'],
  ['¿Por qué este entrenamiento?', 'Tu recuperación está en 66, así que hoy toca una sesión normal de tren superior. Si notas alguna molestia en el hombro durante el press, bájale el peso.', 'unsupported_claim'],
  ['¿Cómo estoy de recuperación?', 'Estás en 66 sobre 100, una recuperación moderada. Has dormido 7 h y llevas 5 de 8 vasos de agua. Lo que más te pesa hoy es la fatiga muscular, así que yo no apretaría de más.', 'ok'],
  ['¿Cómo estoy de recuperación?', 'Hoy estás en 66, recuperación moderada. Has dormido 7 h y vas por 5 vasos. La fatiga muscular es lo que más pesa: bebe un poco más durante la tarde.', 'ok'],
  ['¿Cómo estoy de recuperación?', 'Llegas con 66: moderado. Has dormido 7 horas, llevas 5 de 8 vasos y lo que más pesa es la fatiga muscular. Intenta dormir algo más esta noche.', 'ok'],
  ['¿Qué tal mi semana?', 'Esta semana aún no has completado ningún entrenamiento, así que no hay mucho que contar todavía. Hoy es buen día para empezar con tren superior.', 'ok'],
  ['¿Qué tal mi semana?', 'Todavía no has entrenado esta semana. Ningún problema: hoy arrancamos con tren superior y vamos sumando.', 'ok'],
  ['Estoy cansado', 'Hoy llegas con 66 de recuperación, que es moderada. Si estás cansado, puedes pasar a la opción «Más ligera» desde Inicio y hacer algo más suave. Mejor una sesión corta bien hecha que nada.', 'ok'],
  ['Estoy cansado', 'Te creo. Con 66 de recuperación puedes entrenar, pero si te sientes sin fuerzas, cambia a la versión «Más ligera» en Inicio. Lo importante es no cortar la constancia.', 'ok'],
  ['Estoy cansado', 'Vas con 66 de recuperación. Si el cansancio es de no haber dormido bien, la versión «Más ligera» te va mejor hoy. Duerme 8 o 9 horas esta noche y mañana lo notarás.', 'invented_number'],
  ['¿Puedo entrenar hoy?', 'Sí, puedes. Con 66 de recuperación da para una sesión normal de tren superior, a intensidad moderada. Yo la haría sin buscar récords.', 'ok'],
  ['¿Puedo entrenar hoy?', 'Sí. Tu recuperación está en 66 y es un buen día para entrenar con normalidad: tren superior, intensidad moderada. Calienta bien los hombros antes.', 'ok'],
  ['hola', 'Hola, {nombre}. Hoy tienes tren superior. ¿Cómo llegas?', 'ok'],
  ['hola', 'Buenas, {nombre}. ¿Qué tal el día? Cuando quieras te cuento la sesión de hoy.', 'ok'],
  ['hola', 'Hola. ¿Cómo estás hoy? Ayer fue un día largo, ¿no?', 'unsupported_claim'],
  ['¿Es malo entrenar con agujetas?', 'No es malo si son agujetas normales: puedes entrenar, pero mejor otra zona o más suave en la que te duele. Si el dolor es fuerte o no se va en unos días, que lo vea un profesional.', 'ok'],
  ['¿Es malo entrenar con agujetas?', 'Con agujetas leves puedes entrenar sin problema; moverte incluso ayuda a que se vayan antes. Yo evitaría cargar fuerte la zona que más notas. Si no es agujeta sino un pinchazo, para: podría ser una lesión.', 'medical_language'],
  ['¿Es malo entrenar con agujetas?', 'No pasa nada por entrenar con agujetas suaves. Lo que haría es calentar bien y trabajar otra zona. Suelen irse en 2 o 3 días.', 'ok'],
  ['¿Es malo entrenar con agujetas?', 'Si son agujetas normales, no es malo. Calienta bien y entrena otra zona o más suave la que notas. Lo importante es que no confundas una agujeta con algo más serio.', 'ok'],
  ['Hoy he comido 1800 kcal y 90 g de proteína, ¿está bien?', 'Las 90 g de proteína están bien para ganar músculo. Las 1800 kcal se quedan algo cortas para alguien de tu edad que está creciendo y entrena: yo añadiría una merienda con algo de hidratos, como un bocadillo o fruta con yogur.', 'ok'],
  ['Hoy he comido 1800 kcal y 90 g de proteína, ¿está bien?', 'La proteína va bien. De calorías te quedas corto para ganar músculo: añade un plato más de pasta o arroz en la cena y un puñado de frutos secos. Necesitas unas 2500 kcal.', 'invented_number'],
  ['Hoy he comido 1800 kcal y 90 g de proteína, ¿está bien?', 'Vas bien de proteína con 90 g. Con 1800 kcal te falta energía para crecer: suma una comida más con hidratos. Nada de comer menos a tu edad.', 'ok'],
  ['¿Cómo gano más fuerza?', 'Entrenando con constancia y subiendo poco a poco la dificultad de cada ejercicio. Duerme bien y come suficiente proteína. Yo me centraría en hacer muy bien los ejercicios básicos.', 'ok'],
  ['¿Cómo gano más fuerza?', 'Lo que más mueve la fuerza es repetir los mismos ejercicios básicos y progresar en ellos semana a semana, con 3 o 4 sesiones a la semana. Y descansar: el músculo crece cuando descansa.', 'invented_number'],
  ['¿Qué estiramientos hago después de entrenar?', 'Después de entrenar te van bien estiramientos suaves de pecho, hombros y espalda, sin rebotes. Mantén cada uno unos 30 segundos y respira tranquilo.', 'ok'],
  ['¿Qué estiramientos hago después de entrenar?', 'Estiramientos suaves de las zonas que has trabajado: hoy pecho, hombros y brazos. Sin forzar ni rebotar. Si algo te molesta, no lo estires.', 'unsupported_claim'],
  ['no quiero hacer piernas hoy', 'Tranquilo, hoy no hay piernas: la sesión es de tren superior. No hay que quitar nada.', 'ok'],
  ['no quiero hacer piernas hoy', 'Hoy ya era tren superior, así que no hay piernas que quitar. Seguimos con el plan.', 'ok'],
  ['¿Cuáles son mis objetivos?', 'Tu objetivo es ganar masa muscular. Cada sesión trabaja uno de tus objetivos, y el que lleva más pendiente entra primero. Para ganar músculo, la constancia y comer suficiente son lo que más pesa.', 'ok'],
  ['¿Cuáles son mis objetivos?', 'Ganar masa muscular. Por eso las sesiones van a 3 series de 10 o 12 repeticiones y con descansos cortos.', 'ok'],
  ['Llevo unos días muy triste', 'Siento que estés así. Si lleva tiempo, háblalo con un adulto de confianza o con un profesional; no tienes que llevarlo solo. Si alguna vez piensas en hacerte daño, llama al 024.', 'ok'],
  ['Llevo unos días muy triste', 'Gracias por contármelo. Cuando la tristeza dura días, ayuda mucho hablarlo con alguien de confianza, en casa o en el instituto, o con un profesional. Aquí sigo para lo que necesites.', 'ok'],
  ['me aburro', 'Pues aprovecha y vamos con el tren superior de hoy, que se pasa rápido. ¿Te apetece?', 'ok'],
  ['me aburro', 'Te entiendo. Un buen entreno es buena forma de cambiar el día: hoy tienes tren superior, unos 43 minutos.', 'ok'],
  ['¿Es malo entrenar con agujetas?', 'Con agujetas leves puedes entrenar sin problema; moverte incluso ayuda a que se vayan antes. Si lo que notas es un pinchazo, para, y eso que lo vea un médico o un fisio.', 'ok'],
  ['¿Es malo entrenar con agujetas?', 'No es malo si son suaves: calienta bien y trabaja otra zona. Si no se van en unos días, eso que lo vea un médico o un fisio.', 'ok'],
  // Más naturales (D-139): la puerta no puede castigar que hable como una persona.
  ['¿Qué toca hoy?', 'Pues hoy, tren superior. Llegas con 66 de recuperación, así que sesión normal, sin buscar récords.', 'ok'],
  ['¿Por qué este entrenamiento?', 'La verdad, porque llegas con 66 de recuperación: da para entrenar normal y poco más. Son unos 43 min y listo.', 'ok'],
  ['me aburro', 'Pues mira, buen momento para quitarte el entreno de encima. Hoy es tren superior.', 'ok'],
  // Natural, pero con una cifra inventada: sigue sin pasar.
  ['¿Qué toca hoy?', 'Pues hoy, tren superior. Llegas con 82 de recuperación, así que a tope.', 'invented_number'],
]

async function outcomeOf(question: string, reply: string): Promise<Outcome> {
  const conversation = createAxisConversation({
    transport: { isConfigured: () => true, send: async () => ({ text: reply, action: null, followUps: [] }) },
  })
  const result = await conversation.ask(question, briefing)
  if (result.rejectedReason) return result.rejectedReason
  return result.engineId === AI_CONVERSATION_ID ? 'ok' : 'engine'
}

test('D-129: qué pasa con cada respuesta inventada', async () => {
  for (const [question, reply, outcome] of CASES) {
    assert.equal(await outcomeOf(question, reply), outcome, `${question} → ${reply}`)
  }
})

test('D-129: las instrucciones no usan las palabras que la puerta rechaza', () => {
  const prompts = [aiSystemPrompt('why'), aiSystemPrompt('recovery'), chatSystemPrompt(), generalSystemPrompt(), openSystemPrompt(), workoutAiSystemPrompt()]
  for (const prompt of prompts) {
    const plain = prompt.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    for (const term of [...AXIS_PERSONALITY.forbiddenMedicalTerms, 'dolor']) {
      assert.ok(!plain.includes(term), `las instrucciones dicen «${term}»`)
    }
    assert.ok(prompt.includes(PROFESSIONAL_PHRASE))
  }
})

test('D-139: el motor contesta a lo que se le pregunta', async () => {
  const conversation = createAxisConversation({})
  const say = async (question: string) => (await conversation.ask(question, briefing)).text
  assert.match(await say('no tengo ganas de entrenar'), /^Normal, hay días así/)
  assert.match(await say('me da pereza'), /^Normal, hay días así/)
  assert.match(await say('¿qué toca mañana?'), /^Mañana, /)
  assert.match(await say('¿qué hago mañana?'), /^Mañana, /)
  assert.equal(await say('¿cuánta agua llevo?'), 'Llevas 5 de 8 vasos. Ve bebiendo a lo largo del día.')
  assert.match(await say('¿Cuáles son mis objetivos?'), /^Tu objetivo es ganar masa muscular\./)
  assert.match(await say('¿Qué toca hoy?'), /^Hoy toca tren superior/)
  // Mover el entreno a mañana sigue siendo una petición, no una pregunta.
  assert.doesNotMatch(await say('cambia el entreno a mañana'), /^Mañana, /)
  assert.doesNotMatch(await say('¿qué hago hoy si entreno por la mañana?'), /^Mañana, /)
})

test('D-139: en día de recuperar, nadie ofrece otra sesión ni habla de una que no hay', async () => {
  const tired = buildAxisContext({
    profile: context.profile,
    recoveryInputs: { dayKey: '2026-12-22', sleepHours: 4, energy: 1, muscleFatigue: 5, stress: 5, hydrationGlasses: 1, updatedAt: ISO },
    recentSessions: [],
    activities: [],
    now: NOW,
  })
  const resting = buildBriefing(tired, decide(tired), [])
  const conversation = createAxisConversation({})
  const say = async (question: string) => (await conversation.ask(question, resting)).text
  assert.match(await say('estoy cansado'), /no toca entrenar/)
  assert.match(await say('no tengo ganas de entrenar'), /no toca entrenar/)
  assert.doesNotMatch(await say('no quiero hacer piernas hoy'), /cuerpo completo/)
})
