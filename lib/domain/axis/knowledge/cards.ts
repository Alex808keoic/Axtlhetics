/**
 * Las fichas de AXIS (D-152): lo que un buen entrenador sabe, en pocas frases.
 *
 * El modelo es gratuito y pequeño: solo, a veces contesta vaguedades. Con la
 * ficha del tema delante contesta con fundamento. Viajan como mucho dos por
 * mensaje, las del tema de la pregunta, así que las instrucciones siguen cortas.
 *
 * Al escribir una:
 * - Sin cifras: las únicas permitidas son las de `general-figures.ts`.
 * - Sin las palabras que la puerta rechaza (D-129): el modelo copia lo que lee.
 *   Un test pasa cada ficha por la puerta como si fuera la respuesta.
 * - Solo lo que está asentado. Lo dudoso, no se escribe o se dice que lo es.
 *
 * De dónde sale lo delicado: pesas y crecimiento, la guía de la Academia
 * Americana de Pediatría (2020); bebidas energéticas, su informe de 2011;
 * creatina en menores, su página para familias; estirar y agujetas, la revisión
 * Cochrane de 2011; llegar o no al fallo, el metaanálisis PMC9935748; saltos en
 * jóvenes que juegan al baloncesto, el metaanálisis PMC11457583.
 */

export type KnowledgeCard = {
  id: string
  /** De qué habla la pregunta, ya sin tildes ni mayúsculas. */
  about: RegExp
  text: string
  /** Para quién. Sin esto, para todos; sin edad se trata como menor. */
  ages?: 'minor' | 'adult'
}

/** Van por orden: primero lo más concreto. */
export const KNOWLEDGE_CARDS: readonly KnowledgeCard[] = [
  // --- Crecer y entrenar ----------------------------------------------------
  {
    id: 'crecimiento',
    about: /\b(crecimiento|crecer|crezco|estatura|quedarse? bajit\w+|(frena\w*|para\w*|afecta\w*) .*\b(altura|crec\w+))\b|\ba mi edad\b/,
    text: 'Entrenar fuerza bien hecho no frena el crecimiento: lo que hace falta es buena técnica, peso que se controle y alguien que sepa mirando al principio. Mientras se crece, nada de probar el peso máximo a una repetición. Dormir y comer suficiente es lo que más ayuda a crecer.',
  },
  // --- Suplementos ----------------------------------------------------------
  {
    id: 'creatina-menor',
    ages: 'minor',
    about: /\bcreatina\b/,
    text: 'Antes de los dieciocho no la recomiendo por mi cuenta: hay pocos estudios a esa edad y no hace falta para progresar. Lo que da resultado es entrenar con constancia, comer suficiente y dormir. Si le interesa, que lo hable en casa y con un médico.',
  },
  {
    id: 'creatina-adulto',
    ages: 'adult',
    about: /\bcreatina\b/,
    text: 'Es de los suplementos con más estudios detrás: ayuda algo en esfuerzos cortos e intensos, como las series de fuerza. No sustituye a entrenar, comer y dormir bien. Con algún problema de riñón o tomando medicación, primero el médico.',
  },
  {
    id: 'cafeina',
    about: /\b(cafeina|cafe|bebidas? energeticas?|monster|red ?bull|preentreno|pre entreno)\b/,
    text: 'Las bebidas energéticas no son para menores: llevan mucha cafeína y otros estimulantes, y quitan sueño. Para rendir más funciona mejor haber dormido, llegar comido y calentar bien. En adultos, un café antes puede ayudar algo si no es por la tarde.',
  },
  {
    id: 'proteina-polvo',
    about: /\b(batidos?|whey|proteinas? en polvo|suplementos?)\b/,
    text: 'Los batidos son comida cómoda, no algo especial: no hacen nada que no hagan los huevos, la leche, el yogur, el pollo, el pescado o las legumbres. Primero, proteína en cada comida del día. Los quemagrasas y los productos milagro, fuera.',
  },
  // --- Comer ----------------------------------------------------------------
  {
    id: 'comer-antes',
    about: /\b(antes de|previo a)\b.*\b(entren\w+|partido|jugar|competir|correr)\b|\bpre ?partido\b/,
    text: 'Antes de hacer deporte, una comida normal con tiempo para la digestión: pasta, arroz, patata o pan, algo de proteína y poca grasa. Si falta poco rato, algo pequeño y fácil, como un plátano o una tostada. El día de un partido no se prueba nada nuevo. Y beber durante el día, no solo al final.',
  },
  {
    id: 'comer-despues',
    about: /\bdespues de\b.*\b(entren\w+|partido|jugar|competir|correr)\b/,
    text: 'Después, una comida normal con proteína e hidratos: arroz con pollo, tortilla con pan, lentejas, yogur con fruta. No hay que correr a comer en cuanto acabas: cuenta más lo que se come en todo el día. También beber y dormir bien esa noche.',
  },
  {
    id: 'zona-que-no-crece',
    about: /\bno (me |le )?crec\w+\b.*\b(brazos?|biceps|triceps|pecho|espalda|hombros?|piernas?|gluteos?|gemelos?|musculos?)\b|\bmas (brazos?|biceps|triceps|pecho|espalda|hombros?|gluteos?)\b/,
    text: 'Una zona que no crece suele pedir tres cosas: trabajo directo un par de veces por semana, ir subiendo poco a poco repeticiones o peso, y comer suficiente. En los brazos cuentan los remos y las flexiones, pero hace falta además algo directo para bíceps y para tríceps, que es la parte más grande del brazo. Mejor los mismos ejercicios unas semanas que cambiar cada vez.',
  },
  {
    id: 'ganar-musculo',
    about: /\b(gan\w+|aument\w+|sac\w+|coger|crear)\b.*\b(musculos?|muscular|masa|peso|volumen|brazos?|pecho|espalda|piernas?|gluteos?)\b|\bmasa muscular\b|\bponerme (fuerte|grande)\b/,
    text: 'El músculo crece con tres cosas a la vez: entrenar cada zona varias veces por semana, ir a un poco más con el tiempo (una repetición o algo más de peso) y comer suficiente con proteína en cada comida. Las series cuentan cuando acaban cerca del límite, sin llegar siempre a fallar. Se nota en meses, no en días.',
  },
  // --- Progresar ------------------------------------------------------------
  {
    id: 'estancado',
    about: /\b(no (progreso|mejoro|avanzo|subo|gano)|estancad\w+|estancamiento|plateau)\b/,
    text: 'Cuando uno se queda parado, casi siempre es dormir o comer poco, saltarse entrenos, cambiar de ejercicios cada dos por tres o ir siempre al límite. Se arregla mirando eso primero, repitiendo los mismos ejercicios unas semanas, apuntando lo que sale y aflojando una semana si se arrastra cansancio.',
  },
  {
    id: 'al-fallo',
    about: /\b(al fallo|hasta fallar|hasta no poder|al limite|reserva)\b/,
    text: 'No hace falta llegar al fallo: parando cuando quedan una o dos repeticiones se gana prácticamente lo mismo y se llega mejor al siguiente entreno. Al fallo, si acaso, la última serie de un ejercicio sencillo y seguro, nunca con una carga encima sin ayuda.',
  },
  {
    id: 'fuerza',
    about: /\b(fuerza|mas fuerte|fuerte)\b/,
    text: 'La fuerza sale de repetir pocos ejercicios grandes con buena técnica y subir la dificultad poco a poco, descansando bien entre series. Sin pesas, se sube cambiando a una variante más difícil, bajando más despacio o haciendo una pausa abajo. Es una habilidad: la constancia gana a los días heroicos.',
  },
  {
    id: 'series-descanso',
    about: /\b(cuant\w+ (series|repeticiones|descans\w+)|descans\w+ .*\bentre\b)/,
    text: 'Los ejercicios grandes piden más descanso que los pequeños; si la siguiente serie se cae mucho, ha faltado descanso. Más series no siempre es mejor: valen las que se hacen con ganas y buena técnica. Para fuerza, menos repeticiones y más exigentes; para músculo sirve un rango amplio si se acaba cerca del límite.',
  },
  // --- Deporte --------------------------------------------------------------
  {
    id: 'saltar',
    about: /\b(salt\w+|mate|explosiv\w+|potencia|impulso)\b/,
    text: 'Para saltar más: piernas fuertes y saltos de calidad, pocos, descansados y al principio del entreno. Primero se aprende a caer: suave, en silencio y con las rodillas en la línea de los pies. Muchos saltos cansado no dan más salto. Quien ya salta mucho en su deporte necesita menos.',
  },
  {
    id: 'velocidad',
    about: /\b(velocidad|rapid\w+|sprints?|esprint\w*|correr mas|agilidad|aceler\w+)\b/,
    text: 'La velocidad se entrena fresco y con descansos largos: carreras cortas a tope, no muchas carreras cansado. Ayudan unas piernas fuertes, sobre todo la parte de atrás del muslo y el glúteo. Para cambiar de dirección, frenar bien es la mitad: baja la cadera y apoya con control.',
  },
  {
    id: 'aguante',
    about: /\b(resistencia|aguant\w+|fondo|cardio|me ahogo|me canso)\b/,
    text: 'El aguante se construye con mucho ritmo suave, de poder hablar, y un poco de intervalos fuertes. Casi todo el mundo va demasiado rápido los días suaves. Quien ya hace deporte varios días tiene ahí buena parte hecha. Sube el tiempo poco a poco, no de golpe.',
  },
  {
    id: 'dia-partido',
    about: /\b(partido|competicion|torneo|final)\b/,
    text: 'El día antes de un partido no se ponen piernas a tope ni se prueba nada nuevo: algo suave o descanso, cenar normal y dormir. El mismo día, calentar de menos a más hasta llegar al ritmo de juego. Los nervios son normales: ayuda tener siempre la misma rutina y respirar despacio.',
  },
  // --- Técnica --------------------------------------------------------------
  {
    id: 'tecnica-dominada',
    about: /\b(dominadas?|colgarme|barra)\b/,
    text: 'Para la primera dominada: colgarse con los hombros activos, bajadas lentas desde arriba y remos. Se empieza tirando de los codos hacia abajo, con el pecho hacia la barra. Errores típicos: balancearse, encoger los hombros hacia las orejas y quedarse a mitad del recorrido.',
  },
  {
    id: 'tecnica-flexion',
    about: /\b(flexion(es)?|push ?ups?|press)\b/,
    text: 'En las flexiones, el cuerpo va como una tabla: glúteos y abdomen apretados, manos algo más abiertas que los hombros y codos en diagonal, no en cruz. Errores típicos: hundir la cadera, adelantar la cabeza y bajar a medias. Si se pierde la postura, manos más altas y recorrido completo.',
  },
  {
    id: 'tecnica-sentadilla',
    about: /\b(sentadillas?|squats?|zancadas?|bulgaras?)\b/,
    text: 'En la sentadilla, el pie entero en el suelo, las rodillas siguen la línea de los pies y se baja con control hasta donde la espalda se mantiene firme. Errores típicos: levantar los talones, juntar las rodillas y bajar deprisa. En la zancada, paso largo y empujar con la pierna de delante.',
  },
  {
    id: 'tecnica-bisagra',
    about: /\b(peso muerto|hip thrust|puente|buenos dias|isquios?|gluteos?)\b/,
    text: 'En el peso muerto, el movimiento es de cadera: culo atrás, espalda larga y el peso pegado a las piernas. Se nota detrás del muslo, no en la parte baja de la espalda. Errores típicos: redondear la espalda, convertirlo en sentadilla y separar el peso del cuerpo. En el puente, aprieta arriba sin arquear.',
  },
  {
    id: 'tecnica-remo',
    about: /\b(remos?|tiron|espalda)\b/,
    text: 'En el remo, espalda larga y quieta, y se tira con el codo hacia la cadera, no con la mano hacia el hombro. Un instante arriba y bajar despacio. Errores típicos: girar el tronco para ayudarse, encoger el hombro y usar tanto peso que se convierte en un tirón.',
  },
  {
    id: 'abdominales',
    about: /\b(abdominal(es)?|abdomen|six ?pack|core|planchas?|barriga)\b/,
    text: 'El abdomen trabaja sobre todo aguantando la postura: planchas, dead bug, planchas laterales. Errores típicos: hundir la zona baja de la espalda y aguantar la respiración. Con abdominales no se elige de dónde se pierde grasa. Pocas series bien hechas, varias veces por semana, valen más que cientos.',
  },
  {
    id: 'respirar',
    about: /\b(respir\w+)\b/,
    text: 'La regla sencilla: coge aire al bajar y suéltalo en la parte que cuesta. En los ejercicios de aguantar postura, respiración corta y seguida, sin bloquearla. Si no puedes respirar con control, la serie es demasiado dura.',
  },
  // --- Antes y después ------------------------------------------------------
  {
    id: 'calentar',
    about: /\b(calent\w+|calient\w+)\b/,
    text: 'Un buen calentamiento va de menos a más: moverse suave para entrar en calor, movilidad de lo que toca y una o dos series fáciles del primer ejercicio. Tiene que dejarte con ganas, no cansado. Antes de un deporte, acaba con carreras y saltos suaves que suben de ritmo.',
  },
  {
    id: 'estirar',
    about: /\b(estir\w+|flexibilidad|movilidad)\b/,
    text: 'Estirar no evita acabar cargado al día siguiente. Antes de entrenar va mejor moverse que quedarse mucho rato quieto en un estiramiento; los estiramientos largos, al acabar o en otro momento. Para ganar movilidad cuenta la constancia y hacer los ejercicios con todo el recorrido.',
  },
  {
    id: 'agujetas',
    about: /\bagujetas\b/,
    text: 'Las agujetas salen al hacer algo nuevo o más de lo normal y se van solas. No son señal de buen entreno ni hay que buscarlas. Ayuda moverse suave, dormir y comer bien; se puede entrenar otra zona. Si es un pinchazo en un punto o va a más, que lo vea un médico o un fisio.',
  },
  {
    id: 'dormir',
    about: /\b(dorm\w+|duerm\w+|sueño|sueno|insomnio|siesta|desvel\w+)\b/,
    text: 'Dormir es cuando el cuerpo asimila el entreno. Lo que más ayuda: la misma hora de levantarse cada día, luz por la mañana, el móvil lejos en el último rato y nada de cafeína por la tarde. Tras una mala noche se puede entrenar, con menos exigencia. Una siesta corta y temprana suma.',
  },
  {
    id: 'cuando-entrenar',
    about: /\b(por la (manana|tarde|noche)|mejor hora|que hora|en ayunas)\b/,
    text: 'La mejor hora es la que puedes mantener. Por la tarde el cuerpo suele rendir algo más; por la mañana hay que calentar con más calma. Muy tarde, mejor algo que no te active tanto si luego te cuesta dormir. En ayunas no se gana nada especial, y quien está creciendo rinde mejor habiendo comido.',
  },
  {
    id: 'constancia',
    about: /\b(motiva\w+|pereza|constancia|constante|rutina|habito)\b/,
    text: 'La motivación va y viene; lo que funciona es ponerlo fácil: día y hora fijos, la ropa preparada y un mínimo pequeño para los días malos. Fallar un día no importa; lo que cuenta es volver al siguiente.',
  },
]

export const MAX_CARDS = 2

/** Las fichas del tema de la pregunta, como mucho `MAX_CARDS`. La pregunta llega ya con `normalizeQuestion`. */
export function cardsFor(question: string, age: number | null | undefined): KnowledgeCard[] {
  const group = typeof age === 'number' && age >= 18 ? 'adult' : 'minor'
  return KNOWLEDGE_CARDS.filter((card) => (card.ages === undefined || card.ages === group) && card.about.test(question)).slice(0, MAX_CARDS)
}

/** Las fichas, para añadir al final de las instrucciones. Vacío si no hay ninguna del tema. */
export function describeCards(question: string, age: number | null | undefined): string {
  const cards = cardsFor(question, age)
  if (cards.length === 0) return ''
  return ['LO QUE SABES DE ESTO. Es cierto: apóyate en ello, con tus palabras y solo en lo que responda a su pregunta.', ...cards.map((card) => `- ${card.text}`)].join('\n')
}
