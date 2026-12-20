/** Lo propio de AXTHLETICS en los textos legales (`lib/legal/content.ts`). */
import type { LegalApp } from './content'

export const LEGAL_APP: LegalApp = {
  name: 'AXTHLETICS',
  url: 'https://axthletics-app.vercel.app',
  what: 'una app de entrenamiento y recuperación que te dice qué hacer cada día para acercarte a tus objetivos físicos, con AXIS como entrenador.',
  access: 'AXTHLETICS se abre con la suscripción a AXTHLETICS o con el Pack completo. La compra se vincula una vez en la app AXIS.',
  local:
    'Lo que apuntas en AXTHLETICS se guarda en tu dispositivo: tu perfil (nombre, edad, medidas, objetivos), tu calendario, tus entrenamientos, tu recuperación, tus tests, tus escaneos corporales y sus fotos, y lo que AXIS recuerda de ti.',
  cloud: [
    'Una copia de tus datos de AXTHLETICS (todo lo anterior salvo el entrenamiento en curso y las fotos de los escaneos), para tenerlos en otro dispositivo. Puedes borrarla desde Perfil («Borrar copia»).',
    'Si lo activas en Perfil, un resumen semanal para la app AXIS, solo con los datos que eliges (el peso está desactivado de inicio). Nunca series, notas, conversaciones, salud, escaneos, fotos ni comidas. «Dejar de compartir» lo borra.',
  ],
  ai: 'Cuando hablas con AXIS o pides una explicación, la IA recibe un resumen de tu entrenamiento sin tu nombre. Lo que escribes sobre tu salud y tus objetivos se envía solo, sin nada más, para clasificarlo. Lo procesa Cloudflare Workers AI y, si falla, Groq.',
  aiProviders: ['Cloudflare: la IA principal.', 'Groq: la IA de reserva, solo si la principal falla.'],
  extras: [
    'Si activas los recordatorios de entrenamiento, se guardan la suscripción de notificaciones de tu navegador, tus días de entreno, la hora del aviso y tu zona horaria. Los avisos se envían sin contenido: el texto lo escribe tu propio dispositivo. Se borran al desactivarlos.',
    'Para frenar abusos, se cuenta cuántas peticiones hace cada conexión con una huella cifrada de la dirección IP, que no permite saber cuál es.',
  ],
  extraProviders: ['Upstash: los recordatorios y el límite de uso.'],
  warnings: [
    'AXTHLETICS no es consejo médico ni sustituye a un médico, fisioterapeuta o entrenador titulado. Si tienes una lesión, una enfermedad o dudas sobre tu salud, consulta a un profesional antes de entrenar.',
    'Si notas dolor, mareo o algo raro mientras entrenas, para.',
  ],
}
