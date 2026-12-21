# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Usuario principal: Alex (creador y Product Owner) y suscriptores con un perfil parecido.** La app nació para un único usuario, su creador, y se sigue diseñando a partir de sus necesidades reales; desde D-122 la pagan otras personas por Whop, así que cada decisión tiene que valer también para ellas.
- **Situación:** personas que entrenan fuerza **en casa** con poco material y que a menudo practican además un deporte con calendario propio (entrenos de equipo, partidos de un día concreto). Usan la app en el móvil a diario: al despertar para ver qué toca, durante el entreno para seguir series y descansos, y después para apuntar recuperación.
- **Trabajo que hacen con ella:** saber en segundos **qué hacer hoy** para acercarse a sus objetivos físicos, hacerlo guiados y entender por qué.
- **Edades:** el motor contempla menores (reglas de juventud por debajo de 16 y 18, consentimiento parental por debajo de 14 en los Términos) y mayores de 65. Ningún texto puede empujar a un menor a comer menos.

## Product Purpose

AXTHLETICS es **el sistema operativo de tu cuerpo**: una app de entrenamiento y recuperación que hace de entrenador personal en el móvil. El problema que resuelve no es la falta de datos sino el **exceso de decisiones**: las apps de entreno obligan a navegar y decidir demasiado. Aquí siempre está claro el siguiente paso.

El éxito es que, en menos de cinco segundos tras abrir la app, el usuario sepa qué entrenamiento hacer (o que hoy toca recuperar), lo haga sin pensar en la logística y vea con el tiempo que progresa, con constancia y sin lesionarse.

## Positioning

- **AXIS decide el día.** El usuario no elige rutina: AXIS, un motor determinista, decide la sesión de hoy con su recuperación, su historial, su semana y sus objetivos, y **siempre explica por qué**. El usuario puede negociarla; AXIS cede salvo riesgo (D-001, D-030).
- **Fuerza en casa con el material que hay.** Peso corporal, silla, pesas, gomas, barra, banco, comba o bici; nada de máquinas de gimnasio (D-046).
- **Alrededor de tu deporte.** El plan se organiza con los partidos y entrenos del calendario: piernas antes de un partido, bloque de saltos para deportes de salto, descansos entre días de deporte (D-033, D-096, D-108).
- **Parte del ecosistema AXIS.** Comparte familia visual, cuenta de Google y suscripción (Pack) con Finax y Mentax, y puede mandar un resumen semanal a la app AXIS (D-076, D-077, D-122).

## Operating Context

- **PWA instalada en el móvil**, pensada primero para móvil; funciona sin conexión (D-101) y desde 1024 px se reorganiza para ordenador con la barra como dock (D-102).
- **Durante el entreno:** el móvil está a mano entre series; la pantalla se mantiene encendida, el temporizador de descanso vibra y avisa (D-089), y el chat con AXIS en el entreno es **escrito, no por voz** (D-104).
- **Avisos:** recordatorio diario en el calendario del teléfono (D-039) y notificaciones push opcionales de entreno (D-044).
- **Acceso:** se entra con Google y una suscripción activa de Whop a AXTHLETICS o al Pack (D-122); sin red abre con el último acceso bueno hasta 3 días.
- **Idioma:** toda la interfaz y AXIS están en español (`lang="es"`).
- **Proceso de producto:** Alex decide; ninguna decisión está cerrada hasta que se escribe en `docs/product/AXTHLETICS_DECISIONS_V1.md`.

## Capabilities and Constraints

**Lo que hace hoy:**
- Cuatro pestañas, y solo cuatro: **Inicio, Entrenamiento, Recuperación, Historial**. El resumen del entreno, el perfil, el chat de AXIS, el test de evolución y el escáner son flujos internos, nunca pestañas.
- Sesión del día decidida por AXIS (calentamiento, progresión, descargas, bloques, superseries, cardio suave), entreno guiado con temporizadores y pregunta de reserva por serie, y resumen posterior con nivel/XP (D-071, sin rachas, rankings ni insignias).
- Recuperación con **Recovery Score** 0–100 orientativo (nunca médico), hidratación en 8 vasos, mapa de agujetas, alimentación con cifras y registro de comidas.
- Historial con series como trabajo y fuerza estimada como rendimiento (D-119); objetivos medibles, enfoques con plazo, peso y medidas, test de evolución y escáner corporal en el dispositivo.
- Conversación con AXIS: el motor decide y la IA solo redacta (D-070).

**Restricciones duraderas:**
- **Local-first.** Los datos viven en IndexedDB del dispositivo; la copia en la nube y el resumen para AXIS van con la cuenta y lo que el usuario activa (D-081, D-076). Las **fotos del escáner nunca salen del móvil**.
- **IA de texto solo gratuita** (hoy Cloudflare Workers AI → Groq), con respuesta determinista si falla. No se proponen modelos de texto de pago salvo que Alex lo pida.
- AXIS **no es un chatbot genérico** ni sustituye a un médico: nunca diagnostica, nunca inventa datos, nunca afirma algo del usuario que no sepa.
- Sin funciones de roadmap no aprobadas: social, wearables, gamificación más allá del nivel, editor o gestor de rutinas.
- Push a producción solo con permiso de Alex: Vercel publica desde `main` y cambia la app que usa.

**Decisiones abiertas:**
- **Gimnasio:** hoy el catálogo es solo de casa (un test lo vigila). El gimnasio puede llegar más adelante, pero solo con su propia decisión registrada.
- Imagen de proyección a 1 año: única pieza de IA de pago prevista; aún no está en el código.
- Puntos pendientes del registro de decisiones (`P-008`, `P-011`, `P-015`): no se resuelven sin Alex.

**Terminología:**
- **AXIS** tiene dos sentidos: el entrenador dentro de AXTHLETICS y la app aparte que une AXTHLETICS, Finax y Mentax. No confundirlos.
- El repositorio y la carpeta se llaman `Axtlhetics` (con ese error); el producto es **AXTHLETICS**.
- Inicio, Entrenamiento, Recuperación, Historial, «Tu progreso», «Tus enfoques», Recovery Score, Carga, día fuerte, descarga, bloque.

## Brand Commitments

- **Nombre:** AXTHLETICS en mayúsculas en los textos; «axthletics» en minúscula junto a la ficha de marca en la cabecera, como «finax» y «Mentax».
- **Logo:** la «A» con la flecha que sube (D-029), en `docs/design/AXTHLETICS_LOGO.svg`. AXIS se firma con el símbolo «Three Elements» del ecosistema sobre su recuadro de tinta (D-077).
- **Familia visual AXIS (D-077):** estricta con Finax y Mentax; solo cambia el color de cada app. La fuente de verdad visual es `docs/design/DESIGN_SYSTEM_AXTHLETICS.md` y la referencia `docs/design/AXTHLETICS_VISUAL_REFERENCE.png`. El diseño aprobado se pule, no se rediseña sin aprobación (D-006, D-004).
- **Personalidad:** un entrenador personal calmado y seguro, no un dashboard SaaS ni una app de fitness cargada de métricas.
- **Voz de AXIS (D-074, D-094):** primera persona, natural, como un entrenador («yo hoy iría a tren superior»). La primera frase es el veredicto; siempre da el porqué y una salida. Sin emojis, sin exclamaciones, sin cumplidos de apertura, sin lenguaje médico ni de sistema («registrado», «tus datos», «el motor»). Cree lo que le dice el usuario.

## Evidence on Hand

- Registro de decisiones `docs/product/AXTHLETICS_DECISIONS_V1.md` (D-001 a D-126) y Documento Maestro `docs/product/DOCUMENTO_MAESTRO_AXTHLETICS.docx`.
- Design System `docs/design/DESIGN_SYSTEM_AXTHLETICS.md`, referencia visual `docs/design/AXTHLETICS_VISUAL_REFERENCE.png`, logo `docs/design/AXTHLETICS_LOGO.svg` (y `AXTHLETICS_LOGO_SOURCE.png`), iconos de la app en `public/icon-*.png`.
- Figura animada de cada ejercicio, dibujada en el dispositivo (`lib/exercise-figure/poses.ts`, D-024) e ilustración anatómica `public/anatomy-upper.png`.
- Textos legales reales en `lib/legal/` (Privacidad, Términos, Reembolsos).
- **No hay** testimonios, métricas de usuarios, cifras de suscriptores, prensa ni precios en el repositorio (el precio vive en Whop). No se inventan.

## Product Principles

1. **Menos decisiones, no más datos.** Cada pantalla tiene un protagonista y una acción principal; una función nueva no puede complicar la experiencia.
2. **AXIS decide y explica; el usuario manda.** Toda recomendación lleva su porqué. Si el usuario pide otra cosa, AXIS avisa y cede; solo se niega ante un riesgo real.
3. **Salud por encima del rendimiento.** Nada se presenta como diagnóstico, no se inventa un dato que falta y nunca se empuja a un menor a hacer dieta.
4. **Tus datos son tuyos.** Viven en el dispositivo; lo que sale lo activa el usuario o lo exige la función, y se puede borrar.
5. **Honestidad y constancia antes que motivación vacía.** Sin publicidad, sin rachas ni rankings, sin felicitaciones de relleno: el progreso se demuestra con lo que el usuario hizo.

## Accessibility & Inclusion

- Texto de tamaño adecuado, botones grandes y buen contraste (Documento Maestro, Parte III.8); objetivo táctil mínimo de 44 × 44 px.
- Se respeta «reducir movimiento»: la figura de los ejercicios y el símbolo de AXIS se quedan quietos (D-024, D-080).
- Estados claros de carga, éxito, error y ausencia de datos; los errores dicen qué hacer o dejan reintentar.
- Interfaz en español (`lang="es"`).
