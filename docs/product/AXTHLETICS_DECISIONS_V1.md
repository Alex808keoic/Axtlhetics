# Axtlhetics — Registro de Decisiones V1

**Estado:** vivo — se amplía decisión a decisión.
**Última actualización:** 2026-10-24.

## Qué es este documento

Este es el registro de las **decisiones de producto explícitamente aprobadas por Alex** posteriores al Documento Maestro.

Según `CLAUDE.md` §4, estas decisiones son la **fuente de verdad de mayor prioridad** del proyecto, por encima del propio `CLAUDE.md`, del Design System y del código. Hasta ahora no existía un lugar donde vivieran; este archivo lo es.

### Cómo se usa

- Antes de tomar cualquier decisión de producto, arquitectura o diseño, este documento se lee **primero**.
- Si una decisión de aquí contradice el Documento Maestro, `CLAUDE.md`, el Design System, la ficha de Fase 0 o el código, **manda la decisión de aquí**, y el documento contradicho debe actualizarse para reflejarla.
- Una decisión solo se cierra cuando está escrita en este archivo. Un acuerdo en una conversación no cuenta hasta que se registra.
- Lo que sigue marcado como PENDIENTE **no debe inventarse**. Se pregunta.

### Cómo se lee cada entrada

Cada decisión tiene un identificador estable (`D-00X`) que puede citarse desde el código, los commits y el resto de la documentación. Las decisiones no se borran ni se reescriben: si una queda superada, se marca como tal y se añade la nueva.

---

## D-001 — AXIS decide el entrenamiento del día

**Fecha:** 2026-09-07 · **Estado:** aprobada

Axtlhetics **no se basará principalmente en que el usuario elija manualmente una rutina**.

La idea central es que AXIS actúe como el **sistema de decisión** que determina qué entrenamiento tiene sentido hacer ese día.

### Entradas que AXIS debe poder considerar

De forma progresiva, no todas desde el primer día:

- historial de entrenamientos
- entrenamientos recientes
- Recovery Score
- sueño
- hidratación
- energía
- fatiga muscular
- estrés / estado de ánimo
- objetivos del usuario
- grupos musculares trabajados recientemente
- tiempo desde el último entrenamiento
- disponibilidad / duración de la sesión
- progresión de ejercicios

### Salidas que AXIS debe poder producir

- qué entrenar
- qué tipo de sesión realizar
- una sesión más ligera o más exigente
- modificar una sesión
- recomendar recuperación o no entrenar, cuando los datos indiquen que es la mejor decisión

Toda recomendación debe incluir una **explicación breve del motivo**.

Ejemplo de referencia del tono y la longitud esperados:

> «Hoy evitaremos cargar más las piernas porque tu fatiga muscular es elevada y ayer hiciste una sesión intensa.»

### Restricción técnica

En Core v0.1 **no se utilizará IA generativa externa** para tomar estas decisiones. El motor de decisión inicial de AXIS será **determinista y basado en reglas explícitas**.

La arquitectura debe permitir sustituir o ampliar ese motor determinista con IA más adelante **sin rehacer la aplicación**: AXIS queda desacoplado de la interfaz y del proveedor concreto.

### Qué queda superado

- La ficha de Fase 0 §2.9 planteaba como gap abierto «¿rutinas predefinidas? ¿el usuario las crea? ¿entrenamiento libre?». La respuesta es **ninguna de las tres como mecanismo principal**: la sesión la propone AXIS.
- El punto 2 de «Decisiones que debemos resolver antes de diseñar las pantallas» (Fase 0, resumen global) queda cerrado por esta decisión.

### Qué NO decide esta entrada

Ver `P-001`, `P-002`, `P-003` y `P-004` en la sección de pendientes: el grado de control del usuario sobre la sesión propuesta, el catálogo de ejercicios, cómo se captura la duración disponible y de dónde salen los objetivos del usuario siguen abiertos. *(Cerrados después: `P-004` por D-008; `P-001`, `P-002`, `P-003` y `P-009` por D-010.)*

---

## D-002 — Recovery Score: naturaleza y pesos

**Fecha:** 2026-09-07 · **Estado:** aprobada

El Recovery Score es un **índice orientativo interno de 0 a 100**. No debe presentarse como una medición médica ni como un diagnóstico.

### Pesos definitivos

| Indicador | Peso |
|---|---:|
| Sueño | 35 % |
| Energía | 20 % |
| Fatiga muscular | 20 % |
| Estrés | 15 % |
| Hidratación | 10 % |
| **Total** | **100 %** |

### Reglas asociadas

- Los pesos deben estar **centralizados en un único lugar del código** cuando llegue el momento de implementarlos, para poder modificarlos sin rehacer la lógica.
- El valor que muestra hoy el prototipo (82) es **solo un valor visual de mock** y no representa el resultado de esta fórmula.
- Si faltan datos suficientes para calcular el score, **el sistema no debe inventar un resultado**. Se usa el estado «datos insuficientes» que ya define el Design System §17.
- AXIS debe poder **explicar el resultado** de forma breve y comprensible.

### Qué queda superado

- El Design System §17 y §26 marcaban «fórmula, pesos y regla funcional definitiva del Recovery Score» como PENDIENTE. Los **pesos** dejan de estarlo. La normalización de cada indicador a 0–100 sigue pendiente (`P-005`).
- El punto 4 de la lista de decisiones abiertas de Fase 0 queda parcialmente cerrado.

---

## D-003 — El gráfico de rendimiento del Historial queda aprobado

**Fecha:** 2026-09-07 · **Estado:** aprobada

El bloque «Rendimiento +12 % vs. semana pasada» con su gráfico de líneas simple queda **aprobado para Core v0.1**.

Se considera una **estadística simple**, no un gráfico avanzado, y por tanto no entra en conflicto con la exclusión de «gráficos avanzados / análisis histórico profundo» de Fase 0 §5.2 ni con la ausencia de Progreso como pantalla de Core v0.1.

### Límite

El gráfico debe **seguir siendo sencillo** y no convertirse en un dashboard analítico. Esta aprobación cubre este gráfico y no autoriza añadir otros.

### Requisitos para cuando se implemente de verdad

- El +12 % debe **calcularse a partir de datos reales**.
- No debe quedarse hardcodeado.
- El gráfico debe funcionar correctamente **también cuando los valores sean iguales o no exista variación**.
- No debe producir `NaN` ni desaparecer por una división entre cero.

> Nota de auditoría: el defecto de división entre cero ya existe hoy en `components/screens/historial.tsx` (`LineChart`, cálculo `(p - min) / (max - min)`). Esta decisión lo convierte en un requisito explícito, no solo en un hallazgo.

---

## D-004 — Jerarquía de fuentes de verdad visual

**Fecha:** 2026-09-07 · **Estado:** aprobada

**El Design System es la fuente de verdad visual.**

La jerarquía es:

1. **Decisiones de producto aprobadas** (este documento)
2. **Design System** (`docs/design/DESIGN_SYSTEM_AXTHLETICS.md`)
3. **Código**

El código **no debe introducir valores visuales arbitrarios** que contradigan el Design System.

### Regla de conflicto

Si el Design System y la **referencia visual aprobada** (`docs/design/AXTHLETICS_VISUAL_REFERENCE.png`) entran en conflicto:

1. primero se **actualiza el Design System** para reflejar la referencia visual aprobada;
2. después el **código sigue al Design System**.

Nunca al revés: un valor que esté en el código no queda aprobado por el hecho de estar en el código.

---

## D-005 — Radios, neutros, sombras y colores semánticos

**Fecha:** 2026-09-07 · **Estado:** aprobada

### Radios

**No** se fuerza que todos los elementos pasen a 8 px. La referencia visual aprobada utiliza radios distintos según el tipo de superficie o componente, y el Design System debe **distinguir los radios por tipo de componente** cuando sea necesario.

Principios:

- **8 px** puede utilizarse para controles, botones y elementos pequeños.
- Las **superficies y cards pueden utilizar un radio mayor** cuando así lo establezca la referencia visual aprobada.
- **No debe haber radios arbitrarios escritos directamente en los componentes** sin justificación: cada radio sale de un token con nombre.

El valor concreto del radio de superficie sigue pendiente (`P-006`).

### Neutros

Los colores neutros deben **centralizarse** y seguir los tokens aprobados del Design System. La referencia vigente es:

| Token | Valor |
|---|---|
| Texto primario | `#111111` |
| Texto secundario | `#6B6B6B` |
| Superficie | `#F7F7F7` |
| Borde | `#D6D6D6` |
| Azul primario | `#0A61F8` |
| Azul secundario suave | `#DCE8FF` |
| Track de progreso | `#EAEAEA` |
| Muted non-text | `#9A9A9A` |

**No deben aparecer grises arbitrarios** repartidos por los componentes (`#71757e`, `#6f737c`, y similares).

> Nota de auditoría: `app/globals.css` usa hoy `#71757e`, `#ececef`, `#f7f8fa` y `#0a0a0b` en lugar de los cuatro neutros de la tabla. La migración corresponde a la fase 2 (saneamiento). El delta visual es sutil y **no constituye un rediseño**, por lo que es compatible con `D-006`.

### Colores semánticos

Los colores semánticos que siguen marcados como PENDIENTES **no están aprobados**.

En concreto, **no** quedan fijados:

- `#1ba672` como success definitivo
- `#f2a516` como warning definitivo

Ambos permanecen como **valores provisionales del prototipo** hasta que exista una decisión explícita (`P-007`). Deben mantenerse centralizados en tokens para poder sustituirlos sin rehacer componentes.

### Sombras

Sin decisión nueva: sigue vigente el Design System §10 («sin sombras por defecto»). La discrepancia con las sombras sutiles que existen hoy en el código queda registrada como `P-008`.

---

## D-006 — El diseño visual aprobado no se rediseña

**Fecha:** 2026-09-07 · **Estado:** aprobada

El prototipo visual actual ha sido revisado y aprobado. **Ninguna de las decisiones anteriores debe provocar un rediseño.**

Se conservan, sin discusión:

- exactamente **4 tabs principales**: Inicio, Entrenamiento, Recuperación e Historial
- **Workout Summary como flujo interno**, no como tab
- **AXIS** como identidad y sistema de orientación
- **hidratación con exactamente 8 vasos**
- **Circular Metric** reutilizable
- estética **editorial + premium + tecnológica + limpia + informativa**
- azul primario **`#0A61F8`**
- tipografía y jerarquía visual aprobadas
- ausencia de sidebar de escritorio
- ausencia de dashboard denso
- ausencia de **Progreso y Perfil** como tabs de Core v0.1

### Cómo se concilia con D-005

`D-005` corrige **valores de token** (un gris por otro casi idéntico, un radio nombrado en lugar de un número suelto). `D-006` prohíbe **cambiar el diseño**: composición, jerarquía, densidad, navegación y lenguaje visual.

Sustituir `#71757e` por `#6B6B6B` es lo primero. Rehacer una pantalla es lo segundo. Solo lo primero está autorizado.

---

## D-007 — Decisiones mínimas tomadas durante la implementación

**Fecha:** 2026-09-08 · **Estado:** aplicadas, revisables

Ninguna es una decisión de producto: son la opción más pequeña que permitía avanzar sin inventar nada. Se registran para que puedan revertirse a conciencia.

### Dominio

- ~~**Catálogo de ejercicios semilla**: 13 ejercicios genéricos de gimnasio.~~ **Superado por D-008**: el catálogo se ha rehecho para peso corporal y una pesa de 5 kg.
- **Escalas de entrada** (`recovery/scales.ts`): energía, fatiga y estrés en 1–5; sueño en horas. Sueño normalizado por banda de edad (13–18 → 8–10 h; 19+ → 7–9 h; <13 → 9–11 h), con 0 puntos por debajo de 4 h y una penalización muy suave por encima de la banda que **nunca baja de 80**. Cubre lo pedido en `P-005`.
- **Política de datos suficientes** (`recovery/weights.ts`): el sueño es obligatorio y hacen falta al menos 3 factores registrados. Conservadora y centralizada en una constante. Cubre `P-010`.
- **La edad se guarda como número**, no como fecha de nacimiento. Es lo que pide el perfil y lo único que necesita la lógica de sueño; envejecerá y habrá que actualizarla a mano.
- ~~**La sesión en curso vive en memoria.** Si se cierra la aplicación a media sesión, se pierde (`P-014`).~~ **Superado el 2026-09-15**: se persiste en cada cambio (IndexedDB v6, almacén `activeWorkout`, una única fila) y se reanuda al arrancar. La sesión terminada se persiste siempre.

### Interfaz

- ~~La métrica «Carga» muestra siempre `—`.~~ **Superado por D-008**: ya se calcula, y solo muestra `—` cuando no hay sesiones recientes.
- ~~La banda baja se pinta con el token de aviso.~~ **Superado por D-008**: ya existe `--error` y la banda baja es roja.
- **El icono de campana de Inicio pasa a ser un icono de ajustes** que abre la pantalla interna de perfil. Era un control inerte y no había ninguna otra entrada al perfil. Notificaciones no está en el alcance de Core v0.1.
- **El icono de compartir del resumen desaparece.** Compartir sigue pendiente (Fase 0 §3.9) y era un control inerte.
- **El «···» del entrenamiento activo pasa a ser «saltar ejercicio»**, con su etiqueta accesible.
- **La X que descartaba la tarjeta de AXIS desaparece.** Descartarla dejaba Inicio sin ninguna acción principal, en contra del Documento Maestro 4.1. Su sitio lo ocupa «Cambiar entrenamiento», que sí está en D-001.
- **Se añade el `Set Stepper`** a las tarjetas de carga y repeticiones. Ya estaba previsto en el Design System §23 y es lo que permite registrar lo que se hace de verdad.

### Técnicas

- **`@vercel/analytics` deja de montarse.** El hosting aprobado es Netlify y CLAUDE.md §8 prohíbe enviar datos a servicios externos no aprobados. El paquete sigue en `package.json` hasta la siguiente instalación.
- **`typescript.ignoreBuildErrors` retirado** de `next.config.mjs`. El build vuelve a comprobar tipos.
- **`userScalable: false` retirado** del viewport: bloqueaba el zoom e incumplía WCAG 1.4.4.
- **Tests sin dependencias nuevas**: `node:test` con el *type stripping* nativo de Node 24, más un resolvedor de 20 líneas en `scripts/ts-resolver.mjs`. No se ha añadido ningún paquete.

---

## D-008 — Equipamiento real, catálogo y métrica de Carga

**Fecha:** 2026-09-08 · **Estado:** aprobada

### Equipamiento disponible

El equipamiento real es **peso corporal y una única pesa de 5 kg**. No hay gimnasio, barra, banco, máquina ni un segundo par de mancuernas.

Consecuencias, todas obligatorias:

- **No se proponen ejercicios que necesiten material inexistente.** Es un filtro, no una preferencia.
- Todo ejercicio que carga peso se modela como **unilateral**, porque solo hay una pesa. La única excepción razonable es la sentadilla sujetando la pesa con las dos manos. *(Ampliado por D-020: la excepción es una lista cerrada y testeada, `SINGLE_WEIGHT_BILATERAL_IDS`, con la sentadilla con pesa, el pullover con pesa y el hip thrust con pesa.)*
- La carga **no puede subir indefinidamente**: `MAX_AVAILABLE_LOAD_KG = 5`. Una vez ahí, la progresión pasa a repeticiones y, cuando el ejercicio se domina, a una **variante más exigente**.

El equipamiento vive en una constante (`AVAILABLE_EQUIPMENT`): cambiarla cambia lo que AXIS puede proponer sin tocar el motor.

### Catálogo

Cierra `P-004`. Son 23 ejercicios con metadatos completos: categoría (empuje / tirón / piernas / core), músculos principales y secundarios, equipamiento, unilateral o no, dificultad 1–5, progresión, regresión, tipo de estímulo, instrucciones y parámetros de trabajo. *(Ampliado por D-020: 39 ejercicios y una quinta categoría, movilidad; por D-020.1 a 43 y por D-025 a 44.)*

Sigue siendo **dato reemplazable**: añadir o quitar ejercicios no obliga a tocar la lógica, solo a rellenar los metadatos.

Las cadenas de progresión permiten que AXIS responda a «hoy toca una variante más ligera de empuje» con un ejercicio concreto, no con menos series.

### Carga / Training Load

Cierra `P-013`. Índice **orientativo interno** de 0 a 100 sobre los últimos 7 días, nunca una medición médica.

```
unidades de sesión = minutos × factor de intensidad × factor de esfuerzo
                     + volumen kg / 100
carga = suma de unidades / 420 × 100      (recortada a 0–100)
```

La frecuencia entra sola: más sesiones en la ventana, más unidades. Bandas: 0–39 baja, 40–74 moderada, 75–100 alta.

**Sin ninguna sesión completada en la ventana no se calcula nada**: la interfaz muestra «—». Toda la fórmula vive en `lib/domain/workouts/load.ts` y no se reparte por componentes.

> El volumen aporta poco con una pesa de 5 kg, y así debe ser: la carga de estas sesiones viene del tiempo y la intensidad. La constante existe para que el volumen cuente de verdad si algún día hay más material.

### Colores semánticos

Cierra `P-007`. Quedan aprobados como tokens:

| Banda | Rango | Token | Valor |
|---|---|---|---|
| Verde | 75–100 | `--success` | `#1ba672` |
| Naranja | 50–74 | `--warning` | `#f2a516` |
| Rojo | 0–49 | `--error` | `#d93b3b` |

Ningún componente escribe un color de estado suelto: todos pasan por `components/recovery-band.ts` y por los tonos de `CircularMetric`.

La Carga usa una semántica distinta a propósito, porque en ella «más» no es «mejor»: baja neutra, moderada en verde, alta en naranja.

### Icono de perfil

El acceso al perfil de Inicio usa un icono de **usuario**, no una campana. Misma posición y mismo tamaño: no hay cambio de composición.

---

## D-009 — Escalas de recuperación, datos suficientes y radios

**Fecha:** 2026-09-08 · **Estado:** aprobada

Cierra `P-005`, `P-006` y `P-010`. Las tres estaban implementadas y descritas en `D-007`, pero seguían listadas como pendientes en el Design System y en `CLAUDE.md`. Esta entrada las cierra formalmente y deja la documentación coherente con el código.

### Escalas de entrada (`P-005`)

Viven en `lib/domain/recovery/scales.ts`, cada una en su propia función pura y testeable.

| Indicador | Entrada | Normalización a 0–100 |
|---|---|---|
| Sueño | horas | Por banda de edad. Dentro de banda → 100 |
| Energía | 1–5 | `(n − 1) / 4 × 100`. Más es mejor |
| Fatiga muscular | 1–5 | `(5 − n) / 4 × 100`. Invertida |
| Estrés | 1–5 | `(5 − n) / 4 × 100`. Invertida |
| Hidratación | 0–8 vasos | `n / 8 × 100` |

Bandas de sueño de referencia: **13–18 años → 8–10 h**, 19+ → 7–9 h, menores de 13 → 9–11 h. Por debajo de la banda la puntuación cae de forma lineal hasta 0 en 4 h. Por encima baja muy despacio y **nunca por debajo de 80**: dormir de más no se trata como un problema.

De los tres componentes de sueño del Documento Maestro (horas, calidad, sensación al despertar) **solo se usan las horas**. Añadir los otros dos es una ampliación posterior que no rompe nada: entrarían como factores propios con su peso.

### Datos suficientes (`P-010`)

En `lib/domain/recovery/weights.ts`, deliberadamente conservadora y en un solo sitio:

- el **sueño es obligatorio** — pesa un 35 %, sin él el resultado sería una suposición;
- hacen falta al menos **3 factores registrados** en total.

Si no se cumple, no se calcula nada: la interfaz muestra «—» y explica qué falta. Los factores ausentes **no arrastran el resultado**: el peso se renormaliza sobre los que sí existen.

### Radios (`P-006`)

Se cierra siguiendo la regla de D-004: **el Design System se actualiza para reflejar la referencia visual aprobada**, y el código no cambia.

| Token | Valor | Uso real en la interfaz |
|---|---|---|
| `--radius-surface-lg` | `32px` | superficie protagonista: tarjeta de AXIS, tarjeta de sesión, tarjeta del Recovery Score |
| `--radius-surface` | `24px` | superficies y controles: botones, accesos rápidos, filas de lista, campos |
| `--radius-full` | `999px` | pills, chips, selectores circulares y controles redondos |

**Corrección respecto a D-005:** aquella entrada decía que 8 px «puede utilizarse para controles, botones y elementos pequeños». El prototipo aprobado **no usa 8 px en ninguna parte**: sus controles usan 24 px. Se retira `--radius-control: 8px` del Design System porque describía algo que no existe. Si en el futuro se quiere un radio pequeño, se añade aquí primero.

---

## D-010 — Cierre formal de los puntos derivados de D-001

**Fecha:** 2026-09-15 · **Estado:** aprobada

Cierra `P-001`, `P-002`, `P-003` y `P-009`. Los cuatro se fueron resolviendo en el código entre el 8 y el 13 de septiembre, cada uno con su commit y sus tests, pero seguían listados como pendientes. Esta entrada registra **cómo** quedaron resueltos para que la resolución sea una decisión y no un accidente de implementación. No cambia nada del comportamiento actual.

### Control del usuario sobre la sesión (`P-001`)

El usuario **no elige** una rutina, pero **negocia** la sesión propuesta y controla su ejecución:

- **Antes de empezar**, «Cambiar entrenamiento» abre una conversación acotada con AXIS (`lib/domain/axis/conversation/negotiation.ts`). AXIS pide el motivo y cede **por evidencia, no por insistencia**: acepta con un dato registrado o una carga que el usuario acaba de contar; sin evidencia se niega, explica y ofrece un punto intermedio. Puede pedir menos tiempo (`shorter`), otra zona, algo más suave o más exigente, o entrenar cuando AXIS frenaba (`train_anyway`, con criterio propio según el motivo del freno).
- Todo cambio termina en una **propuesta de acción tipada** que el usuario confirma con un botón (`lib/domain/axis/actions.ts`). Nada cambia porque haya escrito «sí» en el chat. La acción se valida contra la decisión **vigente** al confirmarla.
- **Durante la sesión**, el usuario ajusta carga y repeticiones serie a serie, salta ejercicios y puede abandonar. Todas esas diferencias quedan registradas como `modifications`.
- AXIS no inventa sesiones: elige entre las alternativas que el motor ya generó.

### «Rutina utilizada» (`P-002`)

Cada `WorkoutSession` guarda una **instantánea de la propuesta** que la originó (`ProposalSnapshot`: id, tipo, titular, motivo, foco e intensidad) y la lista de **modificaciones** respecto a ella (`proposal_changed`, `exercise_skipped`, `session_shortened`, `session_abandoned`). Es una copia, no una referencia: si la lógica de AXIS cambia mañana, el historial sigue contando qué se recomendó aquel día y qué se hizo de verdad. Vive en `lib/domain/workouts/types.ts`.

### Objetivos y duración disponible (`P-003`)

Salen del **perfil**, que existe como pantalla interna (D-007), no como pestaña:

- `goals` — entre 1 y 3 objetivos de entrenamiento; AXIS los usa para el rango de repeticiones y el estímulo de cada ejercicio (`session-builder.ts`).
- `typicalSessionMinutes` — duración habitual; AXIS la usa como disponibilidad base (`facts.ts`) y la recorta cuando el calendario del día lo exige (`MODIFIED_TRAINING`).
- `availableWeekdays` — días en los que el usuario suele entrenar.

La **duración disponible hoy**, cuando difiere de la habitual, no tiene un control propio: se comunica a AXIS en la conversación («solo tengo 20 minutos») y entra como petición `shorter`, que se acomoda porque el tiempo es un límite real y no una preferencia. No se añade ningún control nuevo a las pantallas aprobadas. *(Ampliado por D-017: también se puede pedir más tiempo, como petición `longer`.)*

### Día sin entrenar (`P-009`)

Cuando AXIS recomienda `RECOVERY` o `REST`:

- **Inicio** muestra el titular del estado («Día de recuperar.» / «Día de descanso.»), la explicación de AXIS y, como acción principal, **«Ver recuperación»** en lugar de «Empezar entrenamiento».
- **Entrenamiento** muestra «Hoy toca recuperar», sin lista de ejercicios, con la misma acción principal.

La composición y la jerarquía de ambas pantallas no cambian: cambia el contenido de la tarjeta protagonista y el destino del botón. Es coherente con D-006.

---

## D-011 — Memoria de AXIS: un registro por día

**Fecha:** 2026-09-17 · **Estado:** aprobada

Todo lo que AXIS recuerda de un día y no se deduce de los datos vive en **un solo registro por `dayKey`** (`AxisDayMemory`, `lib/domain/axis/memory.ts`), persistido en IndexedDB v7 (almacén `axisMemory`). Sustituye a `dayPlan` y `conversation`, que se funden en la migración v6→v7 y se eliminan en la misma transacción una vez copiados.

### Qué contiene

- la sesión confirmada hoy (`override`) y las actividades que hoy no ocurren;
- las cargas que el usuario ha contado y no están registradas (`reportedLoads`);
- el hilo de mensajes y el estado de cada propuesta de acción;
- dónde estaba la conversación: última intención, modo cambio y última petición.

### Reglas

- **«Cambiar entrenamiento» no borra el hilo.** Añade el mensaje de apertura y activa el modo cambio; si ya estaba activo, no se abre dos veces.
- **El modo cambio termina** al confirmar una acción, al cancelarla o al pulsar «Volver». Sobrevive a una recarga mientras dure.
- **Lo contado cuenta después.** Una carga contada en un mensaje sigue siendo evidencia para las peticiones posteriores del mismo día. Solo en la conversación: el motor, `deriveFacts` y las reglas no la leen. Se sigue diciendo que no consta registrada.
- **Terminar de entrenar retira solo la elección.** Cancelaciones, cargas, hilo y acciones se conservan.
- **La memoria de ayer no se aplica hoy.** Cada día empieza vacío; los registros de días anteriores se conservan sin límite, y por ahora nadie los lee. *(Enmendado por D-022: se lee un único campo del registro de ayer, `movedTo`, para saber si el entrenamiento de ayer se movió a hoy. Nada más de ayer se aplica.)*
- Ninguna inteligencia nueva: es memoria, no decisión.

---

## D-012 — AxisActionEngine: el ciclo de vida de una acción

**Fecha:** 2026-09-17 · **Estado:** aprobada

La ejecución de las acciones que AXIS propone vive en un módulo de dominio, `lib/domain/axis/action-engine.ts`, con una sola responsabilidad:

```
propuesta → comprobación → confirmación del usuario → aplicación → memoria guardada
```

**No es otro cerebro.** No decide qué entrenar (`AxisEngine`), no juzga si un cambio conviene (negociación) y no interpreta al modelo de lenguaje (`reconcileTarget`). Ejecuta de forma segura lo que el dominio ya permitió. No importa `rules`, `facts` ni `session-builder`; no conoce React, IndexedDB, el hosting ni el proveedor.

### Reglas

- **Solo la decisión vigente.** Al confirmar, la opción se vuelve a buscar en la decisión de ahora (`findProposal`). Se retira la «huella del contexto» (`contextFingerprint`/`recomputed`): revalidar es la protección, no una comparación de hashes.
- **Sin efecto contra la selección actual.** Una acción cuyo destino ya es la sesión seleccionada se rechaza como `sin_efecto`, aunque su origen fuera otro.
- **Nada queda aplicado antes de guardarse.** `executeAction` comprueba, aplica en memoria y guarda; devuelve la memoria guardada. Si guardar falla, el override no se aplica y la acción queda en error reintentable, sin ocultar el motivo.
- **Una vez.** Aplicada, cancelada o superada, una acción no vuelve a ejecutarse aunque se llame al dominio directamente. Dos confirmaciones casi simultáneas producen el mismo resultado.
- **Superseded.** Al aplicar una acción, las demás pendientes del día (incluidas las que estaban en error) pasan a `superseded` y pierden el botón. Las aplicadas y canceladas no se tocan.
- **Lo leído de disco se comprueba.** Una acción con forma desconocida se queda sin botón.
- `isSessionValid` usa el catálogo del contexto, el mismo con el que decidió el motor.

Sigue habiendo un único tipo de acción, `change_training`. Añadir otro exige extender la unión discriminada y pasar por el mismo ciclo.

---

## D-013 — Proveedor de lenguaje de AXIS: Groq, a coste cero

**Fecha:** 2026-09-19 · **Estado:** aprobada · **superada en parte por D-016**: Groq deja de ser el proveedor principal y pasa a ser el respaldo de Cloudflare Workers AI. El resto (coste objetivo 0 €, credencial solo en servidor, dominio independiente del proveedor, fallback determinista) sigue vigente.

La capa de lenguaje de AXIS (`lib/domain/axis/conversation/ai.ts` + el endpoint de servidor, hoy `app/api/axis-ai/route.ts` por D-014) usa **Groq** como proveedor, con el modelo `openai/gpt-oss-120b` (plan gratuito, producción). Sustituye a Gemini. Es un cambio de proveedor, no de arquitectura: el modelo sigue redactando y nada más; AXIS decide, `reconcileTarget` y `safety.ts` validan, `AxisActionEngine` ejecuta, el usuario confirma.

### Reglas

- **Coste objetivo: 0 €.** Solo el acceso gratuito de Groq. Si el plan gratuito deja de cubrir el uso, AXIS sigue funcionando con el determinista.
- La credencial es `GROQ_API_KEY`, solo en el endpoint de servidor. `GROQ_MODEL` permite cambiar de modelo desde el entorno.
- El dominio (`lib/domain/axis`) no importa ni nombra al proveedor; un test lo vigila.
- Fallback determinista intacto ante error, timeout, respuesta inválida, límite de uso o clave ausente.

---

## D-014 — Hosting: de Netlify a Vercel

**Fecha:** 2026-09-20 · **Estado:** aprobada

AXTHLETICS se despliega en **Vercel** en lugar de Netlify. Es un cambio de hosting, no de producto ni de arquitectura: la app sigue siendo local-first, con todo el estado en IndexedDB, y AXIS sigue decidiendo en el navegador.

### Qué cambia

- El único código de servidor —la capa de lenguaje de AXIS— pasa de una función de Netlify (`netlify/functions/axis-ai.mts`) a un route handler de Next (`app/api/axis-ai/route.ts`, runtime Node.js, `maxDuration = 10`). El contrato del endpoint es el mismo: `{ system, question, briefing, domain }` → `{ text, action }`, con los mismos códigos de error.
- El cliente llama a `/api/axis-ai`. Los guardarraíles (`reconcileTarget`, `safety.ts`), `AxisActionEngine`, la memoria y el dominio no se tocan.
- Deja de haber export estático (`output: 'export'`): un route handler POST no cabe en él. La página sigue prerrenderizada como HTML estático; el service worker y la PWA siguen igual.
- Las cabeceras de seguridad que vivían en `netlify.toml` las pone `next.config.mjs`.
- La comprobación de origen lee `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL` y `VERCEL_BRANCH_URL` (sin esquema) más el host de la propia petición; `localhost` solo en desarrollo.
- El límite de tasa ya no se declara en código: es una regla del **Firewall** de Vercel sobre `/api/axis-ai` (por IP, ventana fija, 429), disponible en el plan Hobby. Los valores de referencia siguen en `RATE_LIMIT` (20 peticiones / 60 s). Hay que crearla a mano después del primer deploy.
- `GROQ_API_KEY` se configura en Vercel (Project → Settings → Environment Variables, entorno Production, Sensitive).
- **`@vercel/analytics` sigue sin montarse.** Estar en Vercel no aprueba la analítica: CLAUDE.md §8 sigue prohibiendo enviar datos a servicios no aprobados (D-007 se mantiene).

### Coste asumido

Al cambiar de origen (`axthletics.netlify.app` → `*.vercel.app`) **los datos actuales de IndexedDB no se conservan**: IndexedDB está atada al origen y la app no tiene exportación/importación. Se acepta explícitamente por ser una app en desarrollo.

---

## D-015 — Copia de seguridad local: exportar e importar

**Fecha:** 2026-09-22 · **Estado:** aprobada

AXTHLETICS incorpora **exportación e importación de todos los datos del dispositivo** como archivo JSON. Cierra el coste que D-014 había asumido explícitamente («la app no tiene exportación/importación») y cubre un riesgo que hasta ahora no tenía ninguna mitigación.

### Por qué

Core v0.1 es local-first: no hay cuenta, no hay servidor y no hay copia en ningún otro sitio. La consecuencia es que **el historial entero puede desaparecer sin que nadie lo borre**: iOS desaloja el almacenamiento de una PWA tras unos días sin abrirla, el usuario puede cambiar de teléfono, o limpiar los datos del navegador. Un archivo que el usuario guarda donde quiera es la única red posible sin introducir infraestructura que Core v0.1 no necesita.

Esto **no** abre la puerta a la nube, a cuentas ni a sincronización. Sigue sin haber servidor: el archivo no sale del dispositivo salvo que el usuario lo mueva.

### Qué se exporta

Perfil, actividades del calendario, recuperación de todos los días, sesiones de entrenamiento y memoria de AXIS (incluidas las conversaciones).

**Queda fuera la sesión en curso** (`activeWorkout`): es transitoria por diseño y restaurar media sesión de otro día no significa nada. Al restaurar se descarta también la que hubiera en el dispositivo, porque pertenecía a los datos que se acaban de sustituir.

### Formato

- Archivo JSON con envoltura: `kind: 'axtlhetics.backup'`, `schema` (versión **del archivo**, hoy 1), `exportedAt` y `appSchema` (versión del esquema de IndexedDB, informativa).
- `schema` y la versión de IndexedDB son **independientes**: la base puede subir de versión sin que el archivo cambie de forma, y al revés.
- Nombre: `axtlhetics-AAAA-MM-DD.json`.
- Una copia con `schema` mayor que el conocido **se rechaza**: puede tener campos que esta versión no sabría conservar.

### Importar reemplaza

Importar **sustituye** todo lo que haya en el dispositivo. No fusiona. Es lo que significa restaurar una copia, es predecible y evita tener que decidir quién gana en cada choque.

Reglas asociadas:

- Es destructivo, así que pasa por una **confirmación que dice con números qué se va a perder**, igual que el borrado de datos (D-007).
- La escritura es **atómica**: los seis almacenes se sustituyen en una única transacción. Una restauración a medias —perfil nuevo e historial viejo— sería peor que no restaurar.
- Una copia válida pero **vacía se rechaza** en vez de dejar el dispositivo en blanco.
- Los registros se validan **uno a uno**. Los que no se entienden se descartan, el resto se importa y **se dice cuántos se han descartado**. Que una sesión antigua esté corrupta no es razón para no devolver las demás.
- Tras restaurar, la aplicación **se recarga**. Cambia todo a la vez —perfil, historial, recuperación, memoria— y de ahí cuelgan la decisión del día, el briefing y la Carga; rehidratar eso pieza a pieza es la forma segura de que algo se quede apuntando a los datos anteriores.

### Dónde vive

En **Perfil → Copia de seguridad**, encima del borrado de datos, y además en el **primer paso del onboarding** («Ya tengo una copia de seguridad»). Lo segundo no es opcional: el dispositivo vacío es justo cuando hace falta restaurar, y sin ese acceso habría que completar el onboarding entero para llegar a Perfil y que la restauración lo borrase acto seguido.

### Privacidad

El archivo contiene datos personales y las conversaciones con AXIS. La interfaz lo dice donde se descarga: es para el usuario, no para compartir. No se envía a ningún sitio: la descarga la hace el navegador y la lectura es local.

---

## D-016 — Proveedores de lenguaje de AXIS: Cloudflare Workers AI, con Groq de respaldo

**Fecha:** 2026-09-29 · **Estado:** aprobada · Supera en parte a D-013.

La capa de lenguaje de AXIS pasa a usar **Cloudflare Workers AI** como proveedor principal, con el modelo `@cf/google/gemma-4-26b-a4b-it`. **Groq** (`openai/gpt-oss-120b`) queda como respaldo, y el **motor determinista** sigue siendo el último escalón. Es un cambio de proveedor, no de arquitectura: el modelo sigue redactando y nada más.

```
AXIS (motor determinista) → /api/axis-ai → Cloudflare Workers AI
                                         ↓ si falla
                                         Groq
                                         ↓ si falla
                                         el navegador responde con el determinista
```

### Qué no cambia

- El motor determinista es la autoridad sobre el estado del usuario, el entrenamiento, la recuperación, las recomendaciones, los cambios, las acciones, las confirmaciones, las cifras, la memoria y la seguridad. La IA solo redacta, explica y conversa sobre lo que el dominio ya ha decidido.
- El contrato del endpoint: `{ system, question, briefing, domain }` → `{ text, action }` o un código propio. El navegador no sabe qué proveedor ha contestado.
- `reconcileTarget`, `safety.ts`, `validateAction`, `AxisActionEngine` y la confirmación del usuario. El modelo no tiene herramientas, no ejecuta acciones y no modifica datos.
- El dominio (`lib/domain`) no importa ni nombra a ningún proveedor; un test lo vigila.
- Coste objetivo **0 €**: la cuenta de Cloudflare debe estar en el **plan gratuito de Workers**, donde agotar la asignación diaria de neurons produce un error (y responde Groq) en lugar de una factura.

### Nuevo destino de datos

Cloudflare pasa a ser un **destino aprobado** de datos personales, igual que Groq. Recibe lo mismo: el briefing recortado **sin el nombre** del usuario, la pregunta y la respuesta del dominio. Groq solo los recibe si Cloudflare falla. Ninguno de los dos se guarda en el servidor de AXTHLETICS.

### Cuándo se pasa de Cloudflare a Groq

Con cualquier fallo del proveedor: 429 (cuota o neurons), 5xx, 401/403 (credencial), otro 4xx, timeout, red caída, respuesta vacía, `finish_reason` distinto de `stop`, o texto que no es el JSON `{"message", "action"}`. Las mismas condiciones hacen que Groq caiga al determinista. Un proveedor sin configurar se salta sin contar como fallo.

**No** provocan fallback, porque se cortan antes de llamar a nadie o no son fallos del proveedor:

- una petición inválida del navegador (400/413) o de otro origen (403);
- un texto que la puerta de `safety.ts` rechaza, o una acción que `reconcileTarget` descarta: responde directamente el determinista, sin gastar una segunda llamada;
- que el navegador cierre la petición: se deja de gastar.

### Tiempo

Toda la cadena cabe en **7 s** (el navegador espera 8 s y la función corta a 10 s). Cloudflare tiene como mucho **4 s**; Groq, lo que quede, y no se le llama con menos de 1 s.

### Parámetros de Cloudflare

Endpoint compatible con OpenAI (`/client/v4/accounts/{account_id}/ai/v1/chat/completions`), `temperature: 0.3`, `max_completion_tokens: 400`, `response_format: json_object` y `chat_template_kwargs: { enable_thinking: false }`. `CF_MODEL` permite cambiar de modelo desde el entorno, como `GROQ_MODEL`.

### Credenciales

`CF_ACCOUNT_ID` y `CF_API_TOKEN` (un token personalizado limitado a Workers AI y a esa cuenta), junto a `GROQ_API_KEY`: solo en `.env.local` (ignorado por git) y en las variables de entorno de Vercel marcadas como Sensitive. Nunca con prefijo `NEXT_PUBLIC_`. Solo las lee la ruta `app/api/axis-ai/route.ts`, y los tests de límites fallan si otro archivo lo hace, si aparecen en el bundle del navegador o si el dominio las nombra. El token va siempre en la cabecera, nunca en la URL.

### Registro de uso

Para controlar consumo y rendimiento, la ruta deja **una línea de log por intento** en Vercel con metadatos: proveedor, modelo, estado HTTP, resultado, `finish_reason`, duración y `usage` (tokens y neurons, si la respuesta los trae). **Nunca** se registran prompts, briefing, preguntas, respuestas del modelo, cabeceras, credenciales, URLs completas ni cuerpos de error. Un test lo comprueba.

### Cifras inventadas

`safety.ts` añade la comprobación `invented_number`: **toda cifra del texto del modelo tiene que estar respaldada por la respuesta del dominio o por el briefing** que recibió. Si no, la respuesta se rechaza y contesta el determinista. Solo se admiten equivalencias explicables: un decimal redondeado a entero, una duración en segundos dicha en minutos, el signo de un porcentaje y la coma decimal. Las referencias de escala «/100» y «/8 vasos» (o «de 100», «de 8 vasos») no cuentan como dato; un 100 o un 8 sueltos, sí. Los ids y las marcas de tiempo del briefing no respaldan cifras.

### Afirmaciones sobre el usuario (añadido 2026-09-29)

**La ausencia de datos nunca se presenta como un hecho.** Revisando producción, AXIS dijo «esa zona no la has tocado estos días» sin historial registrado: la frase era del propio motor determinista (`evaluateWant`), que deducía de una lista vacía que la zona estaba libre.

- **Motor determinista:** al pedir una zona, el texto dice lo que registran los datos. Con sesiones registradas en los últimos 3 días: «En tus sesiones registradas de los últimos 3 días no aparece esa zona». Sin ellas: «No tengo registrada ninguna sesión estos días que haya cargado esa zona». Si el usuario ha contado una carga que afecta a esa zona, se reconoce sin darla por comprobada («lo que me cuentas que hiciste no está registrado, así que decido solo con lo que tengo»). **El veredicto y el destino de la acción no cambian**: lo contado por el usuario todavía no es motivo de rechazo al pedir una zona.
- **Modelo:** `safety.ts` añade `unsupported_claim`. Una afirmación sobre el usuario —historial, sueño, estado de recuperación, molestias o preferencias— solo se admite si la respuesta del dominio ya afirma algo de esa familia; el sueño, la última sesión y la comparación semanal también si el briefing los tiene registrados. Las afirmaciones de que algo **no** ha ocurrido («no la has tocado», «no has entrenado», «está libre») solo las puede hacer el dominio. Si no, responde el determinista. El prompt lo pide además explícitamente.
- Es una lista literal y explicable, no comprensión del texto: una paráfrasis fuera de la lista pasaría.

---

## D-017 — Pedir más tiempo en la negociación (`longer`)

**Fecha:** 2026-10-01 · **Estado:** aprobada · Amplía D-010 (`P-001`, `P-003`).

AXIS admite peticiones **explícitas** de aumentar la duración de la sesión del día. Hasta ahora la negociación solo contemplaba pedir menos tiempo (`shorter`), y las peticiones de más tiempo se leían mal: «quiero poner 15 minutos más de ejercicios» contenía «15 minutos» y entraba como `shorter`, y un «más larga» posterior heredaba ese `shorter`. En producción, AXIS contestaba a quien pedía más que no tenía una versión más corta.

### Qué cuenta como pedir más tiempo

- «Más larga», «más largo», «más tiempo», «más rato», «alargar»; «+15 min»; «15 minutos más», «10 minutos extra»; «añade 10 minutos».
- Se mira **antes** que acortar. Una cifra de duración sola sigue siendo `shorter` («solo tengo 15 minutos», «quiero algo de 20 minutos»); solo es `longer` con «más», «extra» o «+».
- «Más» a secas no basta: «más intensidad» y «más volumen» siguen siendo `harder`.
- Negado en el mismo tramo de frase no cuenta: «no tengo más tiempo» no es pedir más.

### Preguntas y peticiones

- Desde cualquier estado, una petición de más tiempo abre la negociación, igual que las demás peticiones con nombre propio. «+15 min» y «10 minutos extra» cuentan como petición aunque no lleven verbo de pedir.
- **Una pregunta no modifica la sesión**: «¿es mejor una sesión más larga?», «¿+15 min?» o «¿sería mejor añadir 10 minutos?» se responden como preguntas, sin veredicto ni acción.
- En modo cambio, una petición de más tiempo **no hereda** la petición anterior (`lastChangeRequest`): la corrige.

### Veredicto

Más minutos son más volumen, así que se juzga con los **mismos frenos deterministas que pedir más exigencia** (`harder`):

1. Recuperación baja → **rechazo**: no se alarga el entrenamiento, toca priorizar la recuperación.
2. Carga acumulada alta → **rechazo**.
3. Recuperación sin registrar → **pide datos** antes de decidir.
4. Recuperación suficiente y el motor **ya preparó** una alternativa de entrenamiento más larga que la sesión actual → **acepta** y la propone como acción, que el usuario confirma (D-010).
5. Recuperación suficiente sin esa alternativa → **compromiso**: la sesión se queda como está, sin propuesta ni acción.

AXIS **no inventa ejercicios, series, volumen, duración adicional ni una sesión nueva**. Solo elige entre las alternativas que el motor generó; si ninguna es más larga, lo dice. Hoy el motor no genera alternativas más largas que la principal (que ya usa `typicalSessionMinutes`), así que la respuesta habitual será el compromiso.

Al aceptar, la carga solo se cita como permiso si se conoce: con la carga sin datos, el texto no dice que «la carga acumulada lo permite». Se aplica igual al aceptar una petición `harder`.

No añade pantallas, controles, tipos de acción ni cambios en el motor de sesiones. Las respuestas son deterministas; la capa de lenguaje no interviene en ellas.

---

## D-018 — Partidos por fecha: actividades de un día concreto

**Fecha:** 2026-10-02 · **Estado:** aprobada · Amplía el modelo de deportes de D-007.

El partido **no es una propiedad fija de ningún día**. Puede ser sábado una semana, domingo la siguiente, entre semana, o no haberlo. Hasta ahora toda actividad del calendario era recurrente («cada sábado»): para mover un partido había que borrar el deporte y volver a crearlo, y el cambio valía para todas las semanas.

### Modelo

`ScheduledActivity` gana un campo opcional `date: DayKey | null`.

- **Sin `date`** (ausente o `null`): **recurrente**, cada semana en su `weekday`. Es el caso de los entrenamientos de un deporte, y el de todos los registros anteriores a esta decisión, que no cambian.
- **Con `date`**: **de un día concreto**, solo ese día. `weekday` se mantiene igual al día de la semana de la fecha, pero quien manda es la fecha.
- La fecha es un `DayKey` **local** (`YYYY-MM-DD`), igual que el resto del dominio. Nunca UTC.
- Los entrenamientos normales **no** se convierten en eventos con fecha.

### Comportamiento

- `activityOccursOn(activity, dayKey)` decide si una actividad ocurre un día. Los hechos de AXIS la usan para hoy y para mañana; las reglas (`demanding_activity_today`, `demanding_activity_tomorrow`) no cambian.
- Un partido con fecha **solo cuenta ese día**: no se repite la semana siguiente, y uno que **ya pasó deja de afectar** a AXIS sin que nadie lo borre.
- Una **semana sin partido** es simplemente una semana sin ningún evento de un día.
- Si el mismo día hay una actividad recurrente y un partido, cuentan las dos y decide la más exigente, como ya pasaba con varios deportes el mismo día.
- La cancelación de hoy por conversación («hoy no hay partido») funciona igual con un partido con fecha.
- Los **deportes** que AXIS conoce (`sportsFromActivities`) son solo los recurrentes: un partido de un día no es «un deporte que juegas los sábados».
- El briefing incluye además `upcomingDatedActivities`: las actividades de un día concreto **posteriores a hoy** (nombre, fecha e intensidad), por fecha. No deciden nada; sirven para que «¿Tengo partido hoy?» responda «Hoy no tienes deporte. Lo próximo con fecha: Partido el sábado 12 de septiembre» en vez de «No tienes ningún deporte registrado» cuando el único deporte es un partido futuro. Como el resto del briefing, también lo recibe la capa de lenguaje (sin el nombre del usuario), aunque esa pregunta la responde siempre el determinista.
- La decisión sigue siendo **determinista**. La capa de lenguaje no cambia y solo redacta.

### Perfil

- Al añadir una actividad se elige **«Cada semana»** (días de la semana, como hasta ahora) o **«Un día concreto»** (una fecha de los próximos 28 días).
- La fecha de un partido **se cambia en el sitio** (`updateActivity`), sin borrar ni recrear la actividad: conserva su id y su fecha de alta.
- El onboarding no cambia: registra deportes recurrentes.

### Datos

- **Sin migración de IndexedDB**: no cambia ningún almacén ni índice. Un registro sin `date` se lee como recurrente.
- La copia de seguridad acepta las actividades sin `date` (copias anteriores) y conserva la fecha en las nuevas. Una `date` que no es un día local descarta solo ese registro.

### Fuera de esta decisión

Cancelar por conversación un partido de **mañana**, una regla de recuperación para el día después del partido, una planificación semanal completa y un calendario visual. Siguen sin existir.

---

## D-019 — Flujo de entrenamiento: esfuerzo, objetivo, descanso y cierre

**Fecha:** 2026-10-02 · **Estado:** aprobada · Corrige el uso de `perceivedEffort` por la Carga (D-008).

La auditoría del flujo Entrenamiento → Ejercicio activo → Resumen encontró dos errores de datos que afectaban a lo que AXIS decide, y huecos frente a la Fase 0 (§2 y §3). Durante el entrenamiento manda una pregunta: **qué tengo que hacer ahora**.

### Esfuerzo, no sensación

El resumen preguntaba «¿Cómo te has sentido?» (1 = muy mal, 5 = excelente) y la Carga leía ese número como **esfuerzo** (1 = ×0,7, 5 = ×1,3). Quien acababa hundido bajaba su Carga, y la Carga alta es la que frena `harder` y `longer` (D-017).

- El resumen pregunta **«¿Cuánto te ha costado?»**: 1 Muy fácil … 5 Al límite, con números y no con caras.
- Se guarda en un campo nuevo, `WorkoutSession.effort`, que es el que lee la Carga.
- `perceivedEffort` se **conserva** en lo ya guardado, pero no se reinterpreta: la Carga deja de leerlo y las sesiones nuevas lo guardan a `null`. Las sesiones antiguas cuentan como sin valorar (factor 1).

### Objetivo junto a lo hecho

`PerformedExercise` guarda `targetSets` y `targetReps`. La progresión de AXIS solo da un ejercicio por hecho si se completaron **todas las series previstas y ninguna por debajo del objetivo** (`metTarget`). Antes, como toda serie registrada se marca completada, hacer 2 de 3 series o bajar las repeticiones contaba como hecho y AXIS subía la carga la sesión siguiente. Las sesiones sin objetivo (anteriores) se juzgan como antes.

### Descanso

Arranca **solo** al completar una serie, con los segundos del ejercicio. Cuenta atrás en una Circular Metric, lo que viene después, «Saltar descanso» y «+15 s». Al llegar a cero vuelve a la serie. Se guarda con la sesión en curso, así que sobrevive a una recarga. No hay descanso tras la última serie de la sesión. Especificado en el Design System §23 («Rest Timer»).

### Errores de toque

- **Deshacer última serie**: quita la serie recién registrada y vuelve a ella aunque hubiera hecho pasar de ejercicio, con sus reps y su carga. Solo la última: no es un historial.
- **Saltar ejercicio** pide confirmación en la propia pantalla, como salir.

### La última vez y los récords

- En el ejercicio activo, una línea discreta: «La última vez: 3 × 10 · 5 kg», de la sesión **completada** más reciente que lo tenga. Sin dato no se dice nada.
- En el resumen, **récords personales** solo frente a algo registrado antes: más peso o, con el mismo peso (o sin carga), más repeticiones. La primera vez no es récord. Las sesiones interrumpidas no fijan marcas ni las baten. Sin insignias.
- Un récord **cuenta aunque el ejercicio quedara sin completar**, pero se dice claramente: en la lista lleva «Ejercicio sin completar», y AXIS lo anuncia aparte («…también superaste tu mejor marca, aunque sin completar lo previsto»). Superar una marca no se confunde con haber hecho todo lo previsto.

### Estadísticas durante la sesión

Ejercicios, Duración estimada y Volumen **se mantienen**, pero en segundo plano: cifras pequeñas en gris y «Ver detalles» sin azul. El protagonismo es del ejercicio, la serie y «Completar serie». La composición aprobada (D-006) no cambia: solo baja el peso visual de esa fila.

### Resumen

- El texto de AXIS es un **mensaje de cierre determinista** (`closingMessage`), no el motivo con el que se propuso la sesión: veredicto primero, sin cumplidos ni exclamaciones, y solo lo que el sistema hace de verdad.
- **Abandonar también pasa por el resumen**: se ve lo hecho y se puede valorar el esfuerzo. Sin el check verde de éxito.
- Cada ejercicio dice sus series reales (`3 × 10 · 5 kg`, o `10, 8, 6` si fueron distintas; segundos en los isométricos). Sin «0 kg» en los de peso corporal.

### Datos

Sin migración: `effort`, `targetSets`, `targetReps`, el descanso y el deshacer son campos **opcionales**. Las sesiones, copias de seguridad y sesiones en curso anteriores se siguen leyendo; un valor imposible descarta solo ese registro.

### Fuera de esta decisión

Previsto para una **versión futura**, decidido por Alex y fuera de D-019:

- vibración o sonido al terminar el descanso;
- consejos de AXIS durante el descanso;
- conservar el resumen si se recarga la app en él.

Tampoco existe deshacer tras la última serie de la sesión: la sesión se cierra sola.

---

## D-020 — Catálogo ampliado y rotación de ejercicios

**Fecha:** 2026-10-03 · **Estado:** aprobada · Amplía D-008 (catálogo y excepción bilateral).

La app se sentía limitada por dos motivos, y los dos se corrigen aquí: el catálogo era corto (23 ejercicios, cero de movilidad) y, sobre todo, **la selección no rotaba**: con el mismo foco y la misma dificultad salían siempre los mismos ejercicios, y algunos (curl, extensión de tríceps, peso muerto, puente, gemelos) no salían nunca.

### Equipamiento

**Exactamente el de D-008**: peso corporal, una única pesa de 5 kg y una silla o superficie elevada cuando corresponda. No se añade barra, poleas, máquinas, bandas, kettlebells, barra de dominadas, dos mancuernas ni ningún otro material.

### Catálogo: 39 ejercicios

Se conservan los 23 de D-008 **con sus ids**: el historial, la progresión y los récords dependen de ellos. Se añaden 16:

| Ejercicio | Grupo | Material | Nota |
|---|---|---|---|
| Press de suelo unilateral con pesa | pecho | pesa | Único pecho con carga; el suelo limita el recorrido del hombro |
| Flexiones declinadas | pecho | silla | Silla contra la pared; dificultad 4 |
| Flexión pica | hombros | — | Hombro sin material |
| Patada de tríceps unilateral | brazos (tríceps) | pesa | Sustituye a los fondos en silla |
| Y-T-W boca abajo | espalda | — | Espalda sin material |
| Pullover con pesa | espalda | pesa (dos manos) | En el suelo, zona lumbar apoyada |
| Curl martillo unilateral | brazos (bíceps) | pesa | Agarre neutro |
| Elevación de gemelos a una pierna | piernas (gemelos) | — | Progresión de la elevación de gemelos |
| Sentadilla isométrica en pared | piernas (cuádriceps) | — | Isométrico, 30 s de base |
| Subida al escalón | piernas | escalón firme | Nunca un sofá |
| Puente con talones en silla | piernas (isquios) | silla | Sustituye al puente a una pierna |
| Hip thrust con pesa | glúteos | silla + pesa (dos manos) | Espalda en sofá o silla contra la pared |
| Plancha con toque de hombro | core | — | Antirrotación |
| Gato-camello | movilidad | — | |
| Rotación torácica a cuatro patas | movilidad | — | |
| Estiramiento de flexor de cadera | movilidad | — | Isométrico, 30 s de base |

Sustituciones de la propuesta inicial: **los fondos en silla**, por la carga del hombro en extensión y el riesgo de que la silla vuelque; **el puente de glúteos a una pierna**, porque con el hip thrust habría tres variantes del mismo puente e isquios seguía con un solo ejercicio. Pospuestas: la elevación lateral (5 kg fijos son demasiado para un principiante), el remo invertido bajo una mesa (seguridad), el cardio (burpees, mountain climbers) y el russian twist.

No hay campo de agarre: una variante de agarre es un ejercicio propio con su id, como ya pasaba con las flexiones.

### Movilidad

Quinta categoría, `movilidad`, con exactamente esos tres ejercicios. El foco «Core y movilidad» toma de `core` y de `movilidad`. Dificultad 2, en el centro de la escala. **No cuentan como grupos cargados** de la sesión: un estiramiento de cadera no es haber trabajado piernas, y AXIS no debe evitar piernas al día siguiente por él.

### Bilateral con una sola pesa

Lista **cerrada y testeada** (`SINGLE_WEIGHT_BILATERAL_IDS`): sentadilla con pesa, pullover con pesa e hip thrust con pesa. Todo lo demás que carga peso sigue siendo unilateral. No es una regla general: añadir uno es una decisión.

### Rotación

Determinista, sin IA, con el historial que el motor ya recibe (`recentSessions`). Dentro de cada categoría, los candidatos se ordenan por:

1. dificultad a ±1 del objetivo antes que más lejos;
2. **el que lleva más tiempo sin usarse** (nunca usado, el primero), mirando la variante que de verdad se hará;
3. a igual antigüedad, el usado menos veces;
4. el más cercano a la dificultad objetivo;
5. el orden del catálogo.

Las categorías también rotan: empieza la que lleva más tiempo sin usarse, para que en una sesión corta de cuerpo completo no se quede fuera siempre la misma (antes, el core). **Sin historial, la selección es exactamente la de antes.** Un ejercicio fuera del margen de dificultad no está excluido para siempre: no toca para el nivel actual y entra cuando el nivel cambia.

«Usado» es tener al menos una serie en cualquier sesión, completada o interrumpida. Los grupos que hay que evitar se filtran antes de rotar, como siempre.

### Ejercicios saltados

Saltar un ejercicio (confirmado) es una señal de rechazo, no de que se hizo:

- Para la rotación cuenta como usado ese día durante **14 días** (`SKIP_PENALTY_DAYS`). AXIS no lo vuelve a proponer de inmediato; pasado ese tiempo, la señal caduca y compite como cualquier otro.
- **No toca la progresión ni los récords**, que solo miran series hechas.
- La sesión no guarda el id del saltado, solo la frase «<nombre> sin completar.» que ya escribía la app; los nombres del catálogo son únicos (test), así que el nombre identifica al ejercicio. Un test de contrato usa el texto real de `skipExercise`. Funciona también con las sesiones guardadas antes de D-020. Si un día se renombra un ejercicio, sus saltos antiguos dejan de reconocerse (solo afecta a la rotación, y caducan en 14 días de todos modos).

### Conversación

Al preguntar por la primera palabra de un ejercicio («¿cómo hago el puente?»), AXIS responde por el **básico** y no por su variante más larga: con el catálogo ampliado, varios comparten la primera palabra.

### Lo que no cambia

Training, ejercicio activo, resumen, persistencia, copias de seguridad, D-016, D-017 y D-018. La progresión por `exerciseId` es la misma. Consecuencia aceptada, no corregida aquí: como cada ejercicio aparece menos a menudo, su progresión es más lenta.

---

## D-020.1 — Catálogo / variedad y familias

**Fecha:** 2026-10-04 · **Estado:** aprobada · Extiende D-020. (D-021 sigue reservado al test mensual de evolución física.)

La auditoría posterior a D-020 concluyó que **el catálogo ya no es el cuello de botella**: con la rotación, los 39 ejercicios aparecen (entre 9 y 45 veces en 240 sesiones simuladas, ninguno excluido). Quedaban tres huecos reales y un problema de variedad dentro de la sesión. Se resuelven con lo mínimo.

### Cuatro ejercicios, no más (39 → 43)

| Ejercicio | Categoría | Hueco que cubre |
|---|---|---|
| Zancada lateral | piernas, dificultad 2, regresión: Sentadilla | Todo el trabajo de piernas era adelante-atrás; faltaba el plano frontal (aductores, glúteo medio) |
| Estiramiento de isquiotibiales | movilidad, ~30 s | Movilidad de la cadena posterior, que no existía |
| Tobillo a la pared | movilidad | Dorsiflexión de tobillo, útil para sentadillas y zancadas |
| Ángeles en la pared | movilidad | Movilidad de hombro y torácica, de pie. No equivale a Y-T-W, que es fuerza boca abajo |

La movilidad era el grupo más concentrado: el foco «Core y movilidad» toma 2 de sus 4 ejercicios de movilidad, y con solo 3 opciones cada una salía 2 de cada 3 sesiones. Con 6, sale 1 de cada 3.

Los nombres evitan una primera palabra genérica («Tobillo a la pared», no «Movilidad de tobillo…»), para que la resolución de ejercicios no confunda «¿qué hago de movilidad?» con un ejercicio.

**No se añade la sentadilla a una pierna a la silla**: es válida, pero para Core v0.1 no compensa su complejidad frente a lo que ya cubren la zancada búlgara, la subida al escalón y el peso muerto unilateral. Se reconsiderará si el nivel avanzado de piernas demuestra un hueco real. No se añade nada más: ni variantes casi idénticas, ni material fuera de D-008.

### Familias

La rotación evitaba repetir el **mismo ejercicio**, pero no dos variantes casi equivalentes en la **misma sesión**: en la simulación, 30 de 240 sesiones (12,5 %) juntaban, por ejemplo, Zancadas y Zancada atrás, dos flexiones o dos puentes.

`Exercise.family` es un campo **opcional** del catálogo, solo donde agrupa variantes del mismo patrón. Nueve familias: `flexion`, `triceps`, `remo`, `curl`, `sentadilla`, `zancada`, `puente`, `gemelos`, `plancha`. Se quedan **sin familia** los que se diferencian de verdad: la flexión pica (empuje vertical), los dos press (vertical y horizontal), la plancha lateral, la zancada lateral (otro plano), la subida al escalón y toda la movilidad. Un ejercicio sin familia no comparte nada con nadie y se comporta exactamente como antes.

La familia **no se guarda** en las sesiones: el historial, las copias de seguridad y la progresión no cambian.

### Prioridad de selección

1. **No repetir ejercicio**: la rotación de D-020 (el que lleva más tiempo sin usarse) y nunca el mismo id dos veces en una sesión.
2. **No repetir familia en la sesión** si hay alternativas válidas.
3. **Fallback**: si evitando familias no se completa la sesión, una segunda pasada por el mismo orden permite repetir familia. Variedad preferida, no restricción: la sesión nunca sale más corta que antes.

La primera pasada es la selección de siempre, solo que aparta un candidato cuya familia ya está; sin conflictos de familia, el resultado es idéntico al de D-020. Sigue siendo determinista.

### Resultado (240 sesiones simuladas: 5 niveles × 4 focos × 12 semanas)

- Sesiones con familia repetida: **30 → 0**.
- Sesiones incompletas: 0 antes y después; 4 ejercicios por sesión.
- Ningún ejercicio excluido. Los cuatro nuevos aparecen (zancada lateral 12; movilidad 20 cada uno).
- Cada ejercicio de movilidad: de 40 apariciones a 20.

### Lo que no cambia

Training, la progresión, las regresiones, la persistencia, las copias de seguridad, la resolución de ejercicios, D-016, D-017 y D-018. No se renombra ni se elimina ningún ejercicio.

---

## D-021 — Test de evolución

**Fecha:** 2026-10-04 · **Estado:** aprobada · **diseño UX/UI aprobado** (2026-10-04): lista para implementar.

El usuario mide periódicamente su rendimiento en cuatro pruebas fijas y lo compara **consigo mismo**. No mide «la forma física»: registra cómo rindió en estas pruebas respecto a su test anterior. Forma parte de Core v0.1 como **flujo interno de Entrenamiento**, sin pestaña nueva ni pantalla de progreso.

Ningún documento anterior lo definía; el Documento Maestro solo pide «comparar la evolución» y que AXIS detecte «mejoras o estancamientos». Los retos mensuales del Documento Maestro son gamificación y siguen fuera.

### Principios

Medir, no puntuar. Compararse con uno mismo. Sin métrica global, sin gamificación, sin métricas corporales, sin percentiles ni comparación con población, sin carga inventada. No altera la progresión ni los récords del entrenamiento. Técnica antes que agotamiento. La interfaz transmite *medir → registrar → comparar → entender*, no *competir → superar → ganar*: el usuario objetivo es adolescente.

### Protocolo v1

Orden fijo, `protocolVersion = 1`:

| # | Prueba | `exerciseId` | Medida | Carga |
|---|---|---|---|---|
| 1 | Flexiones (variante del usuario) | familia `flexion` | repeticiones | — |
| 2 | Plancha | `plancha` | segundos | — |
| 3 | Sentadilla isométrica en pared | `sentadilla-isometrica-pared` | segundos | — |
| 4 | Remo unilateral con pesa | `remo-unilateral` | repeticiones, izquierdo y derecho | 5 kg |

«Máximo» es **rendimiento con técnica válida**, no agotamiento: «haz tantas como puedas manteniendo una técnica correcta; para cuando ya no puedas» y «mantén la posición mientras la técnica sea válida».

**Variante de flexiones.** En el primer test AXIS recomienda una según el nivel —**principiante → inclinadas; intermedio y avanzado → estándar**— y el usuario puede elegir otra («Para tu primer test recomendamos flexiones inclinadas. Si prefieres, puedes elegir otra variante»). Una vez elegida queda **fijada** para los tests siguientes; AXIS no la cambia. Si el usuario cambia de variante, empieza una **línea base nueva** para ella: no se calcula una diferencia entre variantes.

### Disponibilidad y quién lo inicia

Disponible solo si se cumplen todas:

- han pasado **28 días o más desde el último test completado** (un test interrumpido no cuenta);
- el usuario **no ha entrenado hoy** ni ha hecho o interrumpido un test hoy;
- la recuperación de hoy es **conocida y no está en la banda baja** (0–49). Con «datos insuficientes» **no** está disponible: es un esfuerzo máximo y sin datos no se sabe si la recuperación es baja;
- **no hay un deporte de intensidad alta hoy ni mañana**. El de hoy cuenta aunque ya haya terminado;
- el veredicto de AXIS para hoy **no es descansar**: ofrecer un esfuerzo máximo el día que AXIS recomienda descanso contradice su recomendación.

Antes de los 28 días no se muestra; sin contador.

**Lo inicia el usuario.** El motor no sustituye la sesión del día por el test. AXIS avisa de que está disponible en la **tarjeta de Entrenamiento** (opción secundaria, «Hacer test», sin competir con el entrenamiento del día) y en la **conversación** cuando tenga sentido. Inicio no cambia.

### Flujo

Introducción (4 pruebas, 10–15 min, qué se mide, fecha del test anterior) → prueba activa (solo la prueba y su resultado) → resultado → descanso (temporizador de D-019, saltable) → siguiente prueba → resumen.

- **Resultados**: control propio, **sin el límite de 50** del selector de entrenamiento. Las pruebas de segundos usan un **cronómetro integrado** (empezar / parar) y el resultado se puede **editar** al terminar. El remo registra izquierdo y derecho por separado; se muestra «12 / 11 reps» y no se promedia.
- **Variantes de flexiones elegibles**: inclinadas, estándar, declinadas y diamante. Las **negativas quedan fuera**: son solo la bajada controlada y sus repeticiones no son comparables con las de repeticiones máximas.
- **Descanso entre pruebas**: **2 minutos**, con el temporizador de D-019: «+15 s» y «Saltar descanso». Sin «−15 s»: para eso está saltar.
- **Recarga o cierre**: se reanuda el mismo día; al cambiar de día se descarta.
- **Salir a mitad**: pide confirmación, como abandonar un entrenamiento. Si se confirma, el test queda **interrumpido**.
- **Interrupción**: un test sin las cuatro pruebas **no está completado** y no entra en ninguna comparación ni marca. Sí cuenta como actividad del día para AXIS: hubo esfuerzo real.

### Comparación y lenguaje

Solo con el **test completado anterior compatible** (mismo protocolo, ejercicio, variante, medida y carga).

- «+3 reps», «−8 s»: la diferencia exacta. Signo menos siempre «−».
- «No cambio» solo con el resultado **exactamente** igual. No hay margen de tolerancia. *(Antes «Sin cambio»; cambiado por Alex el 2026-10-05.)*
- «Línea base» si no hay anterior compatible.
- Remo: cuenta como mejora solo si mejoran **los dos lados** y ninguno empeora; si uno mejora y otro empeora es **mixto**, con los dos datos («+2 / −1»).
- Nunca porcentajes de forma física, «más fuerte», niveles ni interpretaciones más allá de los datos.

**AXIS al terminar**: mensaje determinista que resume los datos («Has mejorado en 3 de 4 pruebas respecto a tu test anterior»; «Este es tu primer test. A partir de ahora tendremos una línea base para comparar tu evolución»). No afirma que el usuario esté más en forma, más fuerte en general, ni atribuye causas.

### Mejores marcas del test

Cada test guarda sus propias mejores marcas por prueba y variante («Mejor resultado en test: 17 flexiones»), visibles en el **resumen** y en el **detalle del historial**. Son independientes de los récords de entrenamiento: un test nunca modifica `personalRecords`, la progresión, `lastPerformanceOf`, los objetivos de series ni la rotación.

### Historial

Sección «Tests de evolución» dentro de Historial, sin pantalla nueva: cada test con su fecha; al abrirlo, los cuatro resultados, la comparación con el anterior compatible, las mejores marcas y el protocolo. Sin gráficas, curvas, puntuación, ranking ni medallas.

### Relación con AXIS y Training

El test **no** es una sesión de entrenamiento: no consume rotación, no modifica la progresión, no genera Carga, no cambia objetivos ni genera récords de entrenamiento.

Un test completado **o interrumpido** genera un hecho de AXIS: ya hubo actividad física relevante hoy. AXIS lo trata como la regla existente de «ya has entrenado hoy», con su propia explicación («Has completado un test de evolución hoy, así que no necesitas otro entrenamiento»). Es el único cambio en el motor.

Los resultados no se envían a la capa de lenguaje en v1.

### Datos

- Entidad propia `Assessment`, separada de `WorkoutSession`, para no contaminar a sus consumidores. Guarda `protocolVersion` y, por prueba, ejercicio, variante, medida, valor, carga y lado cuando corresponda, y la fecha.
- Estados: disponible, no disponible, en progreso, completado, interrumpido. Solo **completado** entra en comparaciones y marcas.
- Almacén `assessments` con **IndexedDB v7 → v8**. La migración solo crea el almacén; no toca datos existentes.
- Copia de seguridad **schema 2**, que incluye los tests y sigue aceptando las copias de schema 1 (sin tests).

### Fuera de D-021 v1

Test de movilidad, otros protocolos, composición corporal, estimaciones fisiológicas, puntuación global, comparación con población, objetivos automáticos, el test como sesión elegida por el motor, una fórmula de carga del test, análisis avanzado con IA y cambios en Inicio.

### Diseño

Diseño aprobado el 2026-10-04 (bocetos: https://claude.ai/artifact/LqMXoZQMQ39y9G4RwvWMPM): entrada desde Entrenamiento, introducción con elección de variante, prueba de repeticiones, prueba con cronómetro, remo por lados, confirmación de salida, descanso, resumen, Historial → Tests de evolución y detalle de un test. Las diferencias se muestran en texto neutro, no en colores de estado, y durante la prueba no se muestra el resultado anterior.

### Decisiones de implementación aprobadas

Aprobadas por Alex el 2026-10-04, después del dominio (`1c49337`):

1. **Remo con un lado que mejora y el otro igual** (por ejemplo «+2 / 0»): el resultado es **mixto**, no mejora.
2. **Salir antes de registrar ningún resultado** no deja rastro y no cuenta como actividad del día.
3. **Un test a medias que se intenta continuar otro día** se considera **interrumpido**: no se reanuda y no entra en ninguna comparación oficial.
4. **Límites de entrada**: máximo **500 repeticiones** y **3600 segundos**. No son métricas: solo impiden guardar un valor imposible.
5. Si hay un **test en curso del mismo día**, la tarjeta de Entrenamiento muestra **«Continuar test»** en lugar de «Hacer test».

Aprobadas por Alex el 2026-10-05, antes de conectar el test a la aplicación:

6. **«AXIS recomienda descansar»** es la **decisión del motor**, no la elección manual del usuario: si el usuario eligió descansar sobre una propuesta de entrenar, esa condición no bloquea el test.
7. AXIS **solo menciona el test en la conversación cuando el usuario pregunta por él**. No lo anuncia por su cuenta.
8. La migración de **IndexedDB v7 → v8 es solo hacia delante**: no se vuelve a una versión con v7. Antes de publicarla se hace una copia de seguridad real y cualquier problema se corrige con una versión nueva. La migración solo crea el almacén `assessments` y elimina, si están vacíos, los almacenes antiguos `dayPlan` y `conversation` que la v7 dejaba en las instalaciones nuevas.
9. **Copia de seguridad schema 2**: incluye los tests. Una copia de schema 1 se sigue importando, sin tests; como importar reemplaza (D-015), importar una copia antigua deja el dispositivo sin tests.

---

## D-022 — Reorganización flexible del entrenamiento

**Fecha:** 2026-10-04 · **Estado:** aprobada · Amplía D-010 (negociación) y D-012 (acciones). Enmienda D-011.

AXTHLETICS **sigue decidiendo el entrenamiento día a día**. No hay plan semanal y D-022 no lo crea: reorganizar es cambiar la elección de hoy o dar a AXIS un dato que no tenía, y dejar que el motor vuelva a decidir. **Nunca se copia una sesión entre días.**

### Los siete casos

1. **«Hoy no puedo entrenar».** No poder es un límite real, como el tiempo, no una preferencia: AXIS lo acepta y propone recuperación para hoy (acción `change_training`). Solo cambia la elección de hoy. Si ya entrenó hoy, o hoy ya no tocaba entrenar, no hay nada que cambiar. «No quiero entrenar» sigue siendo `rest`, con sus frenos de siempre; «no puedo más» sigue siendo cansancio.
2. **«Mover el entrenamiento de hoy a mañana».** Hoy pasa a recuperación y **mañana queda marcado como disponible para entrenar**, aunque no sea un día marcado en el perfil. **No se copia la sesión**: mañana el motor decide con el contexto de mañana, y si mañana la recuperación es baja, propondrá descansar. Se rechaza, con una alternativa, si ya entrenó hoy, si hoy no tocaba entrenar, si **mañana hay un deporte de intensidad alta** o si el entrenamiento de hoy **ya venía movido de ayer**: como máximo un aplazamiento desde el día de origen. La tarjeta de Entrenamiento muestra «Movido a mañana» como contexto; Inicio puede decirlo brevemente. Sin cards, pestañas ni composiciones nuevas.
3. **«Ayer no pude entrenar».** Respuesta informativa: no se recupera acumulando, no hay sesión doble, y el foco de hoy ya prioriza lo que más tiempo lleva sin trabajarse. No modifica nada.
4. **Minutos concretos** («solo tengo 20 minutos», «media hora»). El número se usa de verdad: con confirmación (acción `set_available_minutes`) pasa a ser el tiempo disponible de hoy y el motor vuelve a decidir con él. Solo baja el tiempo, nunca lo sube. **Por debajo del mínimo de sesión (20 min) no se genera una sesión estructurada**: AXIS propone descansar o hacer movilidad libre, que no cuenta como sesión de entrenamiento. Fijar minutos retira la elección anterior de hoy, porque con otro tiempo puede no existir; «Deshacer» la restaura.
5. **Fatiga expresada en la conversación.** Si la fatiga no está registrada, AXIS pide registrarla en Recuperación. **No inventa ni guarda ese dato desde la conversación.** Si está registrada, las reglas ya la tienen en cuenta y AXIS lo explica.
6. **«Mañana tengo un partido».** Si ya está registrado, AXIS lo confirma y explica su efecto en el día de hoy. Si no, propone **registrarlo como actividad de un día concreto** (D-018) para mañana, con confirmación (acción `add_dated_activity`). Si no se sabe la intensidad, la pregunta antes de proponer nada. Nombre: si el usuario tiene **un único deporte habitual**, «Partido de <deporte>» con los grupos musculares de ese deporte; con varios o ninguno, «Partido» sin grupos musculares. No se inventa deporte ni grupos musculares. Es la única reorganización que crea un dato fuera de la memoria del día.
7. **«No puedo hacer el entrenamiento previsto».** AXIS pregunta el motivo antes de decidir: tiempo (se trata como el caso 4), zona (como evitar una zona), material o lugar, u otro motivo. Para material o lugar no hay filtro por material en v1: AXIS lo dice y sugiere hacer lo que se pueda y saltar lo demás, o tratarlo como «hoy no puedo».

**Molestias y dolor** siguen la respuesta segura existente y **nunca** generan una modificación automática del entrenamiento.

### Deshacer cambio

- Solo la **última acción aplicada del día**, solo desde su tarjeta aplicada en el chat.
- Solo mientras el entrenamiento de ese día **no ha empezado ni terminado**. Empezar a entrenar cierra la posibilidad de deshacer.
- Restaura exactamente lo que la acción cambió: la elección de hoy, los minutos, el movimiento a mañana. Si creó la actividad del partido, la retira.
- La acción queda **deshecha** y no se vuelve a ejecutar (D-012). Las acciones superadas no resucitan. Nada queda deshecho antes de guardarse.

### Datos

- La memoria del día (D-011) gana tres campos **opcionales**: `availableMinutes`, `movedTo` y `lastApplied` (lo necesario para deshacer). Los registros anteriores siguen siendo válidos. **Sin migración de IndexedDB.**
- **Enmienda a D-011:** el registro de ayer se lee solo para un campo, `movedTo`. Nada más de ayer se aplica.
- No se modifican el perfil, el catálogo, las sesiones guardadas, la progresión ni la Carga. La única excepción es la actividad con fecha del partido, creada tras confirmar.
- Las respuestas de D-022 son deterministas. La capa de lenguaje solo puede reescribir el texto (D-016).

### Fuera de D-022 v1

Planificación semanal, copiar sesiones entre días, filtro inteligente por material, pestañas o dashboards nuevos, gamificación, scores nuevos y cambios en la progresión o la Carga.

---

## D-023 — Escáner corporal: índice de equilibrio

**Fecha:** 2026-10-08 · **Estado:** aprobada e implementada en la app (2026-10-09) · `P-016` y `P-017` cerrados; `P-015` abierto: los umbrales son provisionales hasta validarlos con datos reales.

El usuario hace un escaneo guiado de su cuerpo con la cámara del móvil y obtiene un **índice de equilibrio corporal de 0 a 100** con su desglose, un resumen de AXIS (puntos fuertes, áreas de mejora, pasos de acción) y entrenamientos que AXIS adapta con lo medido. Ningún documento anterior lo definía.

### Principios

- **Todo en el dispositivo.** Las fotos se analizan en el móvil con un modelo de pose local. **Ninguna imagen sale del dispositivo** ni llega a la capa de lenguaje (D-016) ni a ningún servidor. Las fotos se guardan solo en el dispositivo, para que el usuario compare mes a mes.
- **Medir, no opinar.** Solo entra lo que se puede medir con la cámara con una fiabilidad razonable. Lo que no se puede medir se pregunta al usuario, como en el onboarding.
- **Compararse con uno mismo**, mes a mes y con el mismo montaje. Sin percentiles, sin normas de población y sin comparación con otras personas.
- **Orientación, no diagnóstico.** Como el Recovery Score (D-002): nunca se presenta como medida médica. Nada de «tienes valgo» o «tienes escoliosis»; sí «tu rodilla derecha se desplaza hacia dentro más que la izquierda (12° frente a 5°)».
- **Si no hay datos fiables, no hay resultado.** Un componente con encuadre malo, cuerpo cortado o mala luz sale como «datos insuficientes». No se inventa.

### Qué se mide (v1)

- **Proporciones:** relación de anchura hombros/cintura (la «V», a partir de la silueta y los puntos del cuerpo) y proporción piernas/tronco.
- **Simetría:** izquierda frente a derecha en hombros, brazos y piernas. Solo se señala una diferencia que supere el margen de error medido.
- **Postura:** posición de la cabeza respecto al hombro (de perfil) y alineación de pie.
- **Movimiento:** sentadilla (profundidad, rodillas, inclinación del tronco) y brazos por encima de la cabeza (rango por lado).
- **Prioridades del usuario**, preguntadas paso a paso: qué zonas quiere desarrollar y cómo se ve cada una. Cubren lo que una foto no puede medir.

**Fuera, porque no se mide con fiabilidad desde una foto:** grasa corporal, composición corporal, «definición» o desarrollo muscular, medidas en centímetros, atractivo, escoliosis, inclinación pélvica y lordosis.

### Índice de equilibrio corporal (0–100)

| Componente | Peso |
|---|---|
| Simetría | 35 % |
| Postura | 25 % |
| Movimiento | 25 % |
| Proporción respecto al objetivo declarado por el usuario | 15 % |

Los pesos viven en un único sitio del código, como los del Recovery Score. La nota se muestra **siempre con su desglose**. No es una valoración de lo bueno que es un físico: resume equilibrio, postura y movimiento medidos. Un componente sin datos suficientes no se rellena; cómo se calcula el índice en ese caso queda en `P-015`.

### Dónde vive

- Entrada secundaria **junto al test de evolución** (D-021), en Entrenamiento. Sin pestaña nueva.
- Los resultados se pueden abrir desde ahí y quedan en **Historial**.
- La app lo pide de nuevo **cada mes, junto con el test de evolución**. El escaneo es un flujo aparte: el test sigue sin nota.

### AXIS

- AXIS conoce los resultados y los explica componente a componente cuando se le pregunta.
- **El motor adapta los entrenamientos** con lo medido: por ejemplo, prioriza un grupo muscular cuando la proporción queda por debajo del objetivo declarado, o añade trabajo unilateral ante una asimetría real. Siempre explica por qué. Las reglas concretas quedan en `P-017`.
- El escaneo y sus fotos **nunca** entran en el briefing que se envía a la capa de lenguaje. Lo que AXIS cuente sobre el escaneo es determinista, como las respuestas sobre el test (D-021).

### Relación con D-021

D-021 dice «medir, no puntuar», «sin métrica global» y «sin métricas corporales» **para el test de evolución**. D-023 no cambia el test: el índice vive en su propio flujo, con su propio almacén, y no se mezcla con los resultados del test ni con la Carga, la progresión o los récords.

### Datos y técnica

- Modelo de pose en el dispositivo: `@mediapipe/tasks-vision` (Apache-2.0). El modelo se sirve desde la propia app para funcionar sin conexión. Es una dependencia nueva, aprobada con esta decisión.
- Un almacén nuevo en IndexedDB (v9, migración que solo añade). Las copias de seguridad incluyen los resultados medidos. Si incluyen o no las fotos queda en `P-016`.
- **Antes de construir pantallas, un prototipo de medición** en el móvil real comprueba que cada medida es estable al repetirla con el mismo montaje. Lo que no sea estable no entra en v1.

### Enmienda (2026-10-08): el resumen conjunto y sus categorías

Aprobada por Alex. El resultado no es una tabla de medidas sino **un resumen de todas las fotos juntas**: índice, categorías, puntos fuertes, áreas de mejora y pasos de acción con ejercicios del catálogo, que AXIS recuerda.

| Categoría | De dónde sale | ¿Cuenta en el índice? |
|---|---|---|
| Simetría | Fotos: hombros, caderas, rango de cada brazo y rodillas, izquierda frente a derecha | Sí (35 %) |
| Proporciones | Fotos: hombros/cintura y piernas/tronco. Se puntúa frente al objetivo que declare el usuario; hasta entonces se mide y se compara consigo mismo | Sí (15 %) |
| Postura y movilidad | Fotos: cabeza, sentadilla (profundidad, tronco, rodillas) y brazos arriba | Sí (50 %: las antiguas postura 25 % y movimiento 25 %, presentadas juntas) |
| Desarrollo muscular | **Rendimiento real**: los tests de evolución (D-021) y su tendencia. La cámara no ve cuánto músculo hay | No |
| Composición corporal | **No se mide con fotos.** Solo aparece si el usuario da un dato real (báscula de composición o medición profesional) | No |

- Cada medida es la **mediana de todas las fotos** de su pose. Si varía demasiado entre fotos, no entra y se avisa de repetir las fotos.
- La **diferencia de longitud de brazos o piernas no se puntúa**: la longitud de los huesos no se entrena y, en una foto, una diferencia grande indica casi siempre un cuerpo girado. Se usa solo para avisar de la foto.
- Sin simetría ni postura no hay índice. Los umbrales viven en `lib/domain/scanner/scales.ts` y son **provisionales hasta cerrar `P-015`**.

### Enmienda (2026-10-08): cómo se ve el usuario

Aprobada por Alex. Lo que la foto no puede medir se pregunta, como en el onboarding, y es opcional: **complexión** (más bien delgada / media / más bien ancha), **zonas con más y con menos músculo** (pecho, espalda, hombros, brazos, piernas, core) y **prioridad** (ganar músculo / que se note más el músculo / ganar fuerza / equilibrar el cuerpo).

- Se presenta siempre como respuesta del usuario («te ves con menos espalda»), nunca como medido.
- **Desarrollo muscular** combina esas respuestas con el entrenamiento real: si la zona que el usuario ve más floja es la que menos entrena, «tu historial lo confirma»; si la entrena a menudo, el consejo es progresar en carga. Las zonas flojas se convierten en un paso de acción con ejercicios del catálogo.
- **Composición corporal** dice la complexión que describe el usuario y qué implica para su entrenamiento según su prioridad. **Nunca se deduce de la foto** y AXIS no habla de dietas, peso ni calorías: con la prioridad «que se note más el músculo» dice expresamente que la alimentación queda fuera de lo que valora.
- Ningún paso promete que el motor cambie solo (`P-017`, cerrado): los pasos dicen qué hacer y que AXIS ofrece la opción cuando se le pregunta.

### Enmienda (2026-10-09): comparación con el escaneo anterior

Aprobada por Alex, a partir de lo que hacen apps como Critique AI.

- Se comparan **medidas, no fotos**: cada medida estable del escaneo frente a la del escaneo anterior, el índice y las categorías.
- Un cambio solo cuenta si supera el **margen de esa medida** (el mismo con el que se descarta una medida inestable entre fotos). Por debajo, «sin cambio».
- Lo que tiene una dirección clara se dice como mejora o retroceso. La proporción hombros/cintura se dice tal cual, sin juzgarla ni interpretarla como grasa o músculo.
- Aparece al terminar el escaneo (frente al último guardado), en el detalle del historial (frente al anterior a ese) y en lo que responde AXIS. Siempre con el recordatorio de que solo es fiable con el mismo montaje.

### Enmienda (2026-10-10): medidas por zona en la foto

Aprobada por Alex. En la foto de frente se mide la **anchura de la silueta de cada zona respecto a su propio hueso** (hombros respecto al tronco, brazo, muslo y pantorrilla): su «volumen relativo» en la foto. Normalizar por el propio esqueleto elimina la distancia a la cámara.

- La anchura se mide en perpendicular al hueso, en su punto medio. Una zona pegada a otra (brazo contra el tronco, piernas juntas) **no se mide**: se descarta en lugar de dar un valor falso. Por eso la foto de frente pide brazos y piernas separados y ropa ajustada.
- Es la **forma en la foto, no lo que hay dentro**. «Desarrollo muscular» solo dice «coherente con más músculo» cuando la zona crece más que su margen **y** la fuerza de esa zona sube en los tests de evolución. Si no hay test que lo respalde, lo dice. Nunca se habla de grasa.
- Los márgenes de estas medidas son provisionales (`P-015`).

**Descartado por no ser medible:** estimar el porcentaje de grasa por la textura, la suavidad del contorno o las sombras. Requiere un modelo entrenado con escáneres DEXA que no existe para usarlo en el dispositivo; sin él, cualquier cifra sería inventada.

**Considerado y descartado por ahora (decisión de Alex):** la captura guiada en vivo con la cámara (silueta superpuesta, sensor de inclinación del móvil y disparo automático al estar bien colocado). La app sigue bloqueando la cámara en vivo (`Permissions-Policy: camera=()`) y las fotos se suben desde la galería. Retomarla exige cambiar esa cabecera y es una decisión de privacidad.

**Descartado por no ser medible:** clasificar los cambios como «pérdida de grasa» o «ganancia de músculo» con nubes de puntos o profundidad estimada desde una foto. El S21 no tiene sensor de profundidad y una sola cámara no da volúmenes fiables.

### Enmienda (2026-10-13): área y contorno de cada zona

Aprobada por Alex. Sustituye el «en su punto medio» de la enmienda anterior.

- **Área media:** cada zona se corta en perpendicular al hueso muchas veces a lo largo de su parte central (del 25 % al 75 % del hueso) y se toma la anchura media: el área del segmento dividida por la longitud del hueso. Un solo corte saltaba con un pliegue de ropa o un brazo algo doblado.
- **Contorno máximo («bulto»):** de esos mismos cortes, la anchura mayor respecto al hueso (el pico del bíceps o de la pantorrilla).
- **Zonas:** hombros, brazo, **antebrazo**, muslo y pantorrilla. La parte de la silueta que corresponde a cada zona sale del esqueleto, no de un segundo modelo de segmentación por partes.
- **Cintura respecto a la cadera:** la anchura de la cintura en la silueta frente a la de la cadera, junto a la relación hombros/cintura ya existente. Se dice tal cual, como forma, nunca como grasa.
- Si menos de la mitad de los cortes de una zona son válidos (zona pegada a otra), la zona no se mide.
- Las medidas por zona tienen nombres nuevos: los escaneos anteriores no se comparan con ellas. El primer escaneo con este método es la referencia. Los escaneos de prueba se borran desde su detalle en Historial.
- Lo demás no cambia: es la forma en la foto, «coherente con más músculo» solo si la fuerza de esa zona sube en los tests, y nunca se habla de grasa. El porcentaje de grasa por textura o sombras sigue descartado (enmienda del 2026-10-10). Márgenes provisionales (`P-015`).

### Enmienda (2026-10-14): core, brazos, grasa estimada y alimentación

Aprobada por Alex, tras consultar al creador de otro escáner cómo mide core, brazos y grasa. **Supera** a las enmiendas anteriores en dos puntos: la composición corporal deja de quedar fuera y AXIS puede dar una guía general de alimentación.

- **Brazos.** Además del área y el contorno de cada zona, la **relación brazo/antebrazo** (anchura media del brazo frente a la del antebrazo). Una pose nueva y **opcional**, **bíceps flexionado** de frente, mide el contorno del brazo en tensión, donde el pico se ve de verdad.
- **Core.** Las costillas flotantes y la cresta ilíaca no tienen punto en el modelo de pose: se sitúan por **proporción** sobre la línea hombros–caderas, como hace el otro escáner. Se mide cuánto sale la silueta de la recta que las une: de **perfil**, el abdomen; de **frente**, los flancos. Convexo, recto o cóncavo. Es forma: puede ser músculo o grasa, y se dice así. La respiración la mueve mucho: necesita fotos estables.
- **Porcentaje de grasa estimado: fórmula de la Marina de EE. UU.** (Hodgdon y Beckett). Usa los perímetros de cuello y cintura (y cadera en mujeres) y la altura del perfil. Cada perímetro se estima como una **elipse** con la anchura de frente y la profundidad de perfil; la altura del perfil da la escala en centímetros. Todo en el dispositivo. Pide **sexo** (para elegir la fórmula), preguntado en el escaneo y guardado solo con él. Siempre se presenta como **estimación con su margen (±4 %)**, nunca como medida médica, y con su límite: no ve la grasa interna.
- **Descartado:** el porcentaje por textura, sombras o una IA que mire la foto. El otro escáner usa un **modelo propio entrenado con fotos medidas por DEXA**, que AXTHLETICS no tiene; sin él, el número sería inventado. Tampoco se envían fotos a una IA externa.
- **Fotos.** Se recomienda hacerlas **sin camiseta** (la ropa, incluso ajustada, falsea el contorno) y se comprueba la luz: con sombras laterales fuertes o poca luz se avisa en vez de medir. Siguen sin salir del dispositivo.
- **Alimentación.** Con la prioridad y la grasa estimada, AXIS da una **guía general**: proteína suficiente y, según el objetivo, un ligero superávit o un ligero déficit. **Menores de 18 años** (edad del perfil): nunca déficit ni cifras de calorías; sí «come algo más de lo habitual» si quieren ganar músculo, y comer suficiente para entrenar y crecer. No sustituye a un profesional y se dice.
- **Resumen.** Tono de entrenador, con las cuatro categorías con contenido real y tres pasos de acción según la prioridad, siempre con ejercicios del catálogo (D-008).
- Constantes de proporción, márgenes y umbrales: en `lib/domain/scanner/scales.ts`, provisionales (`P-015`).

### Fuera de D-023 v1

Análisis por IA externa de las fotos, nota de atractivo o de «físico», composición corporal medida a partir de la foto por textura o sombras (la estimación por perímetros de la enmienda del 2026-10-14 sí entra), comparación con otras personas, gamificación y vídeo continuo durante el entrenamiento.

---

## D-024 — Figura animada de cada ejercicio

**Fecha:** 2026-10-14 · **Estado:** aprobada e implementada.

Cada ejercicio se enseña con una **figura animada**: un maniquí que va de la pose inicial a la final y vuelve, en bucle, con los músculos que trabaja marcados en azul. Sirve para saber cómo se hace sin leer las instrucciones.

### Por qué una figura dibujada y no imágenes

Alex comparó las dos opciones (boceto: https://claude.ai/artifact/JwJbXnmU3vvWzqaL3mGFEs) y eligió la figura dibujada. Las imágenes realistas generadas con IA, en el estilo de `anatomy-upper.png`, cambiaban el cuerpo y la cámara entre la pose inicial y la final, no siempre hacían la pose pedida, pedían unas 86 imágenes que revisar y pesaban 10–15 MB.

### Reglas

- **Una figura por ejercicio del catálogo**, como datos (`lib/exercise-figure/poses.ts`): dos poses, o una sola para los ejercicios de mantener una posición. Un test falla si un ejercicio del catálogo no tiene figura o si una pose se sale del lienzo.
- **Los músculos salen del catálogo**, nunca de una lista aparte: principales en azul, secundarios en azul suave. Los ejercicios de gemelos y de tobillo se marcan en la pantorrilla.
- **Colores del Design System**, sin grises nuevos: cuerpo `--muted-nontext` (el lado lejano, a media opacidad), músculos `--primary` (los secundarios, a media opacidad), objetos `--track`, suelo `--border`.
- Vista de lado salvo dos ejercicios que solo se entienden de frente (zancada lateral y ángeles en la pared); de frente, la espalda y los glúteos no se marcan porque no se ven.
- Respeta «reducir movimiento»: con él, la figura se queda en la pose inicial.
- Funciona sin conexión y sin descargar nada: se dibuja en el dispositivo.

### Dónde

En los huecos de imagen que ya tenía el diseño aprobado (D-006), sin cambiar composición:

- **Ejercicio activo:** junto al nombre, animada.
- **Siguiente ejercicio** y **resumen del entrenamiento:** en miniatura, quieta.

### Fuera de D-024 v1

Animación en la respuesta de AXIS («¿cómo se hace…?»), vistas desde varios ángulos, figura con el sexo o la complexión del usuario y vídeo.

---

## D-025 — Flexiones con rodillas

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Amplía D-020.1 (catálogo: 43 → 44).

Alex pide añadir las **flexiones con rodillas** al catálogo, con su figura animada. D-020.1 cerró el catálogo en 43 («no se añade nada más»); esta decisión lo amplía en uno.

### El ejercicio

| Campo | Valor |
|---|---|
| id | `flexiones-rodillas` |
| Categoría / familia | empuje / `flexion` |
| Músculos | pecho; secundarios hombros y brazos |
| Material | ninguno |
| Dificultad | 1 |
| Trabajo | 3 × 10, 75 s de descanso |
| Progresión / regresión | → Flexiones negativas / ninguna |

- Es la flexión de iniciación **sin material**: hermana de las inclinadas (que necesitan una superficie elevada), no su sustituta. Por ser de la familia `flexion`, nunca coincide con otra flexión en la misma sesión (D-020.1).
- **Las relaciones de los demás ejercicios no cambian**: las negativas siguen regresando a las inclinadas y «una variante más ligera» de las flexiones sigue siendo las negativas. Las de rodillas entran por la rotación del nivel principiante.
- **Es variante elegible del test de evolución** (amplía D-021, aprobado por Alex el 2026-10-17): inclinadas, con rodillas, estándar, declinadas y diamante. Son repeticiones completas, comparables entre tests como las demás; las negativas siguen fuera. La recomendación del primer test no cambia (principiante → inclinadas) y, como cualquier variante, elegirla empieza una línea base propia.

### Figura (D-024)

De lado, con rodillas y espinillas apoyadas en el suelo y el cuerpo en línea de la rodilla a la cabeza; las manos fijas bajo los hombros y el pecho baja hasta cerca del suelo.

### AXIS reconoce el nombre

«Rodilla» está entre las palabras que llevan a la respuesta médica segura. Para que «¿cómo hago las flexiones con rodillas?» se responda como pregunta de ejercicio, la regla médica **ignora una parte del cuerpo solo cuando forma parte del nombre completo de un ejercicio**, escrito seguido (admite singular/plural y «con»/«de»/«con las»). Todo lo demás sigue siendo médico: «me duele la rodilla», «tengo un problema con las rodillas», «las rodillas me molestan con las flexiones» o «me duele hacer flexiones con rodillas». Un test fija los dos lados.

### «Me molesta» es una molestia

Aprobado por Alex el 2026-10-17. La respuesta médica segura reconocía «molestia» pero no «me molesta», «me molestan» ni «molestias en…»: «me molesta el hombro» no llegaba a ella. Ahora cualquier forma de «molestar» lleva a la respuesta segura, que, como siempre (D-022), nunca modifica el entrenamiento por sí sola.

---

## D-026 — AXIS entiende las faltas de ortografía

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 1 de la propuesta de Alex de que AXIS use su IA «como Finax».

### El problema

Los detectores de AXIS reconocen palabras clave exactas, y **la capa de lenguaje solo se llama cuando el determinista ya reconoció la intención** (D-016). Con una falta, el mensaje no se reconocía y la pregunta ni llegaba al modelo, que sí entiende las faltas: «estoy cansao» o «toy reventao» no eran cansancio, «porqe hoy piernas» no era un «por qué», «como va mi semnaa» no era la semana y «me duel el hombro» no llegaba a la respuesta segura.

### La solución: corregir al entrar, sin IA

El mensaje se corrige **una sola vez, al entrar**, antes de cualquier detector (`lib/domain/axis/conversation/spelling.ts` y `understand.ts`). Determinista, en el dispositivo, sin red ni coste.

- **Abreviaturas de chat:** «xq», «pq», «porqe» → «por que»; «q», «k» → «que»; «toy» → «estoy»; «oy» → «hoy»; «pa» → «para»…
- **Misma pronunciación** (desde 4 letras): ll/y, c/s/z, qu/k, b/v, h muda y «-ao» por «-ado» («rodiya», «kiero», «cansao»).
- **Una letra de diferencia**, según el largo: desde 7 letras, una letra cambiada, quitada, de más o dos cruzadas; en las de 6, también la letra que falta; en las de 5 y 6, dos letras cruzadas. En las cortas no se cambia una letra: «hombre» no es «hombro».
- Solo se corrige con **un único candidato**; con dos igual de cerca, no se adivina. No se tocan las palabras que ya se reconocen, las que empiezan por un término conocido («tranquilo»), las que llevan cifras («3x10») ni los nombres de las actividades del usuario.
- **El vocabulario sale de las listas de cada detector** (intenciones, negociación, reorganización, test, escáner, conocimiento y catálogo): un término nuevo en cualquiera de ellas es tolerante a faltas sin una segunda lista que mantener.
- **El modelo recibe el mensaje original**: lo entiende igual y redacta sobre la respuesta del dominio calculada con el texto corregido. La conversación guardada muestra lo que el usuario escribió.

### Seguridad

La respuesta médica también aguanta faltas y formas del verbo: cualquier forma de «doler» («me duel», «me dolió», «me duelen») lleva a ella, como ya pasaba con «molestar» (D-025). Ante la duda, la respuesta segura.

### Fuera de D-026

Que la IA redacte también las respuestas de datos —recuperación, semana, carga, última sesión— (paso 2 de la propuesta, D-027) y pedir al modelo que reescriba un mensaje que el determinista no entiende (paso 3). Cada uno necesita su propia decisión.

---

## D-027 — La IA redacta también las respuestas de datos

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 2 de la propuesta de Alex de que AXIS use su IA «como Finax» (D-026).

### Qué cambia

Las preguntas de datos —recuperación (`recovery`), semana (`week`), carga (`load`) y último entrenamiento (`last_session`)— dejan de responderse siempre con el texto fijo del determinista: **las redacta el modelo**, como ya hacía con las explicaciones (D-016). Las cifras siguen saliendo del dominio; el modelo solo las dice de forma más natural.

### Qué no cambia

- **El dominio calcula, el modelo redacta.** El modelo recibe la respuesta del dominio y el mismo briefing recortado de siempre: sin nombre, sin test de evolución y sin escáner. No sale del dispositivo ningún dato nuevo.
- Si el modelo falla, tarda o su texto no pasa la puerta de seguridad, se muestra la respuesta determinista, como en cualquier otra pregunta.
- Lo médico, lo ajeno a AXTHLETICS, el test de evolución, el escáner y lo que decide la sesión siguen sin pasar por el modelo.

### Ninguna cifra se pierde

En una respuesta de datos el contenido son las cifras, así que la puerta de seguridad añade una comprobación: el texto del modelo debe **conservar todas las cifras de la respuesta del dominio** (`omitted_number`). Puede decirlas de otra forma —«72 sobre 100» como «72/100», «7,5» como «7.5», «12.450 kg» como «12450 kg»—, pero no dejar ninguna. Las de siempre siguen valiendo: ninguna cifra inventada (`invented_number`) ni afirmaciones sin respaldo (`unsupported_claim`). En las explicaciones el modelo puede seguir resumiendo.

El volumen se escribe con punto de millares («12.450 kg»), y la puerta lo lee como millares: un texto que dijera «12,45 kg» es otra cifra y se rechaza.

### Sin datos, sin modelo

Cuando la respuesta de datos es que **no hay datos** («esta semana todavía no has completado ningún entrenamiento»), contesta el determinista sin llamar al modelo: no hay cifras que redactar, y es justo donde el modelo podría convertir una ausencia en un hecho.

### Coste

Una llamada más por pregunta de datos, dentro de los planes gratuitos de D-016. Una pregunta de datos tarda lo que tarde el modelo, con el mismo límite de tiempo que las demás.

### Fuera de D-027

Pedir al modelo que reescriba un mensaje que el determinista no entiende (paso 3, D-028). Necesita su propia decisión.

---

## D-028 — El modelo reescribe lo que el determinista no entiende

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 3 de la propuesta de Alex de que AXIS use su IA «como Finax» (D-026, D-027).

### El problema

Con las faltas corregidas (D-026), lo que el determinista no reconoce son las formas de decir: «ando fundido», «estoy ko», «me pesa todo el cuerpo». No hay palabra clave que corregir, y la respuesta era «No he entendido a qué te refieres».

### La solución: el modelo traduce, el determinista responde

Cuando un mensaje sigue sin entenderse después de corregir las faltas, se le pide al modelo **una sola cosa: reescribirlo** como una frase clara, en primera persona, sin añadir nada (`lib/domain/axis/conversation/reinterpret.ts`). Esa frase vuelve al determinista, que es quien responde, con sus reglas de siempre: lo médico sigue llevando a la respuesta segura y cualquier cambio sigue necesitando su botón de confirmar (D-012). El prompt incluye frases que el determinista entiende, para que el modelo reescriba hacia ellas; un test comprueba que ninguna deja de entenderse.

AXIS dice cómo lo ha entendido, al final de la respuesta para que la primera frase siga siendo el veredicto: «… Te he entendido como «Estoy muy cansado»». Es una interpretación y se presenta como tal.

### Qué sale del dispositivo

**Solo el mensaje.** Sin briefing: para reescribir una frase no hace falta saber nada del usuario. Es menos de lo que sale en cualquier otra llamada a la capa de lenguaje, por la misma ruta y a los mismos proveedores (D-016).

### Límites

- La frase reescrita no vale si es larga, trae emojis o saltos de línea, o **una cifra que el usuario no escribió** («tengo poco rato» no puede volver como «tengo 20 minutos»). Si no vale, responde el determinista con el «no he entendido» de siempre.
- Si el modelo tampoco lo entiende, o el mensaje no va de AXTHLETICS, contesta `NO_ENTIENDO` y queda la respuesta de siempre, sin aviso: no es un fallo.
- **De una reinterpretación no se aprende nada**: si la respuesta a la frase reescrita registrara una actividad cancelada o una carga contada, se descarta. Son suposiciones, no algo que el usuario haya dicho.
- La respuesta a la frase reescrita no se vuelve a redactar con el modelo: una llamada por mensaje.

### Fuera de D-028

Que el modelo responda directamente a lo que el determinista no sabe responder.

---

## D-029 — Nuevo logo: la «A» con la flecha que sube

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Decidido por Alex, que aporta el logo.

### Qué cambia

La X abstracta deja de ser la marca. La nueva es una **«A» negra atravesada por una flecha azul que sube**, el logo de Alex. Cambia en los dos sitios donde estaba la X:

- **El icono de la app** —pantalla de inicio, pestaña del navegador e icono de Apple—: el logo a color tal cual, «A» `#111111` y flecha `#0A61F8` sobre `#F8F8F8`, el blanco roto del original. El fondo deja de ser azul: sobre azul, la flecha desaparecería. El icono *maskable* de Android lleva más margen para que el recorte circular no corte el logo.
- **La marca dentro de la app** (`AxisMark`, en la cabecera de AXIS y en sus tarjetas): el mismo dibujo **en un solo color**, el del texto que la rodea, como la X: azul en las tarjetas, blanco sobre azul. Los huecos entre la flecha y la «A» la hacen legible en un color.

### Fuente

El logo original es un PNG (`docs/design/AXTHLETICS_LOGO_SOURCE.png`). Se ha trazado a vectores, `docs/design/AXTHLETICS_LOGO.svg`, que coincide con el original en más de un 99 % de su superficie. Los iconos y la marca salen de ese SVG.

### Caché

Los iconos nuevos se llaman igual que los viejos y el service worker los sirve de caché: se sube su versión (`axtlhetics-v2`) para que una app ya instalada no se quede con el icono anterior. El icono de la pantalla de inicio de una app ya instalada lo cambia el sistema cuando quiere; reinstalarla lo cambia al momento.

### Lo que no cambia

El nombre, el color primario y la palabra «AXIS» junto a la marca. Se retiran los logos de la plantilla inicial que nadie usaba (`icon.svg`, `icon-light-32x32.png`, `icon-dark-32x32.png`, `placeholder-logo.*`).

---

## D-030 — AXIS cede salvo riesgo, y responde más largo cuando explica

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Decidido por Alex: «que si le dices "hoy he corrido, ¿podemos cambiar el entreno a mañana?", lo cambie y no te diga que no; y no solo ahí, también al cambiar el entreno».

### Cede salvo riesgo

Sustituye la regla de la negociación «AXIS cede por evidencia, no por insistencia». Ahora **el usuario decide**: cuando pide un cambio, AXIS lo deja listo con su botón de confirmar (D-012, sin cambio). Si sus datos no lo aconsejan, lo dice antes, con el motivo y en una frase —«No es lo que yo haría: …. Pero lo decides tú.»—, sin sermón.

**El único «no» que queda es el riesgo:** con la recuperación por debajo de 50 (banda roja, D-002) AXIS no sube la carga —más intensa, más tiempo, entrenar en un día de recuperación o entrenar otra vez hoy—. Lo dice, explica por qué y ofrece movilidad, que no carga. Ahí sí se mantiene el criterio aunque el usuario insista. Lo médico sigue llevando a la respuesta segura.

Lo que cambia, petición por petición:

- **Quitar una zona** sin motivo en los datos: se cambia a otra zona, avisando.
- **Pedir una zona** ya trabajada estos días: se cambia, avisando y con un consejo para bajar un punto.
- **Más intensa o más tiempo** con la carga acumulada alta o sin la recuperación registrada: se concede, avisando.
- **No entrenar hoy** aunque los datos no lo pidan: se descansa, diciendo lo que AXIS opina.
- **Entrenar otra vez** habiendo entrenado ya: se ofrece algo suave, avisando.
- **Mover a mañana** aunque ya viniera movido de ayer o mañana haya un partido intenso: se mueve, avisando. Si hoy ya era día de recuperación o ya se entrenó, no hay nada que mover y se dice sin un «no». La validación (D-012) deja de bloquear el segundo aplazamiento y el partido de mañana.
- **Cansancio sin la fatiga registrada:** se suaviza la sesión y se pide registrarla para que cuente; AXIS sigue sin anotarla él.

### Más alternativas

AXIS solo puede ceder con una sesión que exista. El motor prepara ahora una alternativa para cada petición: **más ligera, más intensa, cada zona (tren superior, tren inferior, cuerpo completo), movilidad y recuperación**; y en un día de recuperación, sesiones cortas de cada zona y movilidad. No se ven en pantalla: se eligen desde la conversación.

### Respuestas según la pregunta

- **Datos** (recuperación, semana, carga, último entrenamiento): cortas, como hasta ahora, 1–3 frases y como mucho 4.
- **Explicaciones y cambios** (por qué, qué pasa si cambio, cansancio, deportes, objetivos, ejercicios): **4–6 frases, como mucho 7**. El modelo empieza por el veredicto, explica el porqué con los datos del briefing, dice qué cambia y termina con un consejo práctico. Las puertas de siempre siguen: ni cifras inventadas ni afirmaciones sin respaldo.
- La respuesta de reserva a «¿por qué?» incluye ahora el motivo de cierre del motor y la duración de la sesión.
- Los topes de salida de los proveedores suben para que quepa una respuesta larga (Cloudflare 700 tokens, Groq 1000).

### Fuera de D-030

Que el motor deje de proponer lo que propone: la recomendación del día sigue siendo la del motor. Lo que cambia es cuánto pesa la opinión del usuario cuando pide otra cosa.

---

## D-031 — Progresión según el esfuerzo y semanas de descarga

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Primer paso del plan de Alex para que AXTHLETICS sea el entrenador ideal. El material no cambia: una pesa de 5 kg (D-008).

### El esfuerzo modula el paso

La progresión ya repetía si un ejercicio quedaba a medias (D-019). Ahora también mira **cuánto costó la sesión** en que se hizo por última vez, el esfuerzo de 1 a 5 que se valora al terminar (D-019):

- **Al límite (5):** se repite lo mismo, aunque se completara todo. Hecho, pero sin margen para subir.
- **Duro o moderado (3–4), o sin valorar:** el paso de siempre.
- **Fácil o muy fácil (1–2):** el paso se dobla —el doble de repeticiones o de segundos—, sin pasar el techo del ejercicio. La carga, con una sola pesa, sigue igual.

### Semana de descarga

Tras **4 semanas naturales seguidas cargadas** —al menos 2 sesiones completadas y ninguna de descarga—, la semana siguiente es de **descarga**: una serie menos por ejercicio (nunca menos de 2), sin subir repeticiones ni carga y sin pasar a una variante más difícil. Es parte del plan, no un descanso: se entrena igual, con menos volumen, para asimilar lo acumulado.

- AXIS lo explica en primer lugar en el motivo del día: «Llevas 4 semanas seguidas entrenando con regularidad: esta semana es de descarga…».
- Es determinista y por semanas de lunes a domingo: cualquier día de la semana da la misma respuesta.
- Las sesiones de una semana de descarga lo guardan en su instantánea (`ProposalSnapshot.deload`), así que esa semana corta la cuenta y nunca se encadenan dos. Una semana floja (menos de 2 sesiones) también la corta.

### Datos

Sin migración: `deload` es opcional en la sesión planificada y en la instantánea. Las sesiones anteriores no lo tienen y cuentan como semanas normales.

---

## D-032 — Calentamiento y vuelta a la calma

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 2 del plan de Alex para que AXTHLETICS sea el entrenador ideal.

### Qué cambia

Cada sesión de fuerza **abre con un calentamiento y cierra con una vuelta a la calma**, con ejercicios de movilidad del catálogo elegidos según la zona:

- **Tren superior:** calentamiento con ángeles en la pared y rotación torácica; al acabar, gato-camello.
- **Tren inferior y cuerpo completo:** calentamiento con tobillo a la pared y gato-camello; al acabar, estiramiento de flexor de cadera y de isquiotibiales.
- **Movilidad:** no lleva; ya lo es.

### Cómo se hace

- Son ejercicios de la propia sesión, marcados con su fase (`PlannedExercise.phase`): el entrenamiento activo los recorre como cualquier otro, sin pantalla nueva. Donde pone «EJERCICIO ACTUAL» dice «CALENTAMIENTO» o «VUELTA A LA CALMA», y en las listas el nombre lleva su fase debajo.
- **Una serie**, las repeticiones o segundos del catálogo, sin carga y sin descanso.
- **Salen del tiempo disponible:** 2 minutos cada uno. Una sesión de 45 minutos pasa de 4 a 3 ejercicios de fuerza más 3 de movilidad, y sigue durando lo mismo.

### No es el entrenamiento

El calentamiento y la vuelta a la calma preparan y relajan, así que no cuentan como entrenamiento:

- No progresan y no cuentan como «la última vez» de un ejercicio, ni en la pantalla ni para la progresión.
- No fijan ni baten récords.
- No gastan un ejercicio para la rotación (D-020).
- **Se pueden saltar sin dejar rastro:** no aparecen como «sin completar» ni acortan la sesión.
- AXIS describe la sesión del día por su entrenamiento y nombra aparte el calentamiento y la vuelta a la calma («Antes, calienta con… Al acabar, … para soltar»); el modelo de lenguaje solo recibe los nombres, sin series.

### Datos

Sin migración: `phase` es opcional en el ejercicio planificado, en la sesión en curso y en el realizado. Las sesiones anteriores no lo tienen y todo su contenido cuenta como entrenamiento, como hasta ahora.

### Fuera de D-032

El trabajo específico de baloncesto —saltos, agilidad y prevención de rodilla y tobillo—, que es el paso siguiente.

---

## D-033 — Deportes de salto: potencia y prevención

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 3 del plan de Alex, que juega a baloncesto. Amplía el catálogo (D-020.1, D-025): 44 → 49.

### Cuándo

Solo si en el calendario hay un **deporte de salto o de cambio de dirección**: baloncesto (básquet, basket), vóley, balonmano, fútbol, tenis o pádel. Se reconoce por el nombre de la actividad, sin tildes ni mayúsculas (`JUMP_SPORT_TERMS`). Sin ese deporte, nada cambia.

### Qué cambia

- **Prevención en el calentamiento (D-032):** todas las sesiones de fuerza añaden **equilibrio a una pierna**, para el tobillo y la rodilla.
- **Potencia en las sesiones de piernas:** las de tren inferior y cuerpo completo **de intensidad normal** abren el entrenamiento con **un ejercicio de salto**, con las piernas frescas. Ocupa el hueco de un ejercicio de fuerza: la sesión no se alarga. Los saltos rotan: primero el que hace más que no sale.
- **Nunca** en una sesión ligera, adaptada o de recuperación, y por tanto tampoco el día antes de un partido ni el mismo día de un deporte exigente (D-008): esas sesiones ya no son de intensidad normal.

### Los ejercicios (sin material)

| Ejercicio | Categoría | Para qué | Trabajo |
|---|---|---|---|
| Saltos de tobillo | pliometría | Rebote y rigidez del tobillo | 3 × 20 |
| Aterrizaje controlado | pliometría | Caer con las rodillas alineadas | 3 × 6 |
| Sentadilla con salto | pliometría | Salto vertical | 3 × 8 |
| Saltos de patinador | pliometría | Salto lateral y cambio de dirección (por lado) | 3 × 10 |
| Equilibrio a una pierna | movilidad (estabilidad) | Prevención de tobillo y rodilla | 2 × 30 s por lado |

- **Pliometría** es una categoría nueva que **ningún foco elige por sí solo**: solo la añade el bloque de deporte.
- El aterrizaje controlado progresa a la sentadilla con salto (familia `salto-vertical`). Los saltos de tobillo y el equilibrio se marcan en la pantorrilla.
- Cada uno tiene su **figura animada** (D-024).

### Fuera de D-033

Trabajo de agilidad con conos o escalera, sprints y resistencia: necesitan espacio o material, y la pista ya los da.

---

## D-034 — Plan semanal: volumen por músculo y carga

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 4 del plan de Alex para que AXTHLETICS sea el entrenador ideal.

### Volumen por músculo

AXIS cuenta las **series de la semana natural** (de lunes a hoy) de cada grupo muscular: una serie cuenta entera para los músculos principales del ejercicio y media para los secundarios. Solo el entrenamiento: ni el calentamiento ni la vuelta a la calma (D-032) ni la movilidad. El **objetivo semanal** por grupo depende de la experiencia: 8 series (principiante), 12 (intermedio) o 16 (avanzado).

- **Qué zona toca:** al elegir el foco del día, entre zonas parecidas gana la que más va por detrás de su objetivo. Lo trabajado en los últimos días y lo que carga un deporte de hoy siguen pesando más.
- **Lo que dice AXIS:** a «¿qué tal la semana?» añade la zona más atrasada: «Lo que más va por detrás: pecho, con 3 de 12 series esta semana».
- **Lo que se ve:** en Entrenamiento, bajo «Esta semana», una fila por grupo con las series hechas, el objetivo y una barra (Design System, «Weekly Volume»).

### Carga alta: más suave, no descanso

Con la **Carga de los últimos 7 días en «alta»** (D-008) y la recuperación registrada, AXIS propone una **sesión ligera** para asimilarla (`high_training_load`). No manda descansar: eso lo siguen decidiendo la recuperación y el calendario. Alex había preferido no añadir una regla de descanso por carga; esta versión suave es la que entra en el plan semanal que aprobó después.

### Fuera de D-034

Un calendario de la semana con las sesiones previstas día a día: AXIS decide cada día con los datos de ese día, y adelantar la semana entera sería inventar lo que aún no sabe.

---

## D-035 — Objetivos medibles

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 5 del plan de Alex para que AXTHLETICS sea el entrenador ideal.

### Qué es

Un objetivo medible es **un ejercicio, una cifra y una fecha**: «12 flexiones seguidas antes del 10 de diciembre», «60 s de plancha en 8 semanas». Convive con los objetivos generales del perfil (hipertrofia, fuerza…), que no cambian.

- **Se mide con la mejor serie registrada** del ejercicio —repeticiones, o segundos si es isométrico— en sesiones completadas. El calentamiento no cuenta (D-032).
- **Cómo vas:** se traza una línea recta desde la mejor serie al crearlo hasta la cifra en la fecha. Por encima de la línea, o a menos de una repetición o un 10 % del camino, **vas bien**; por debajo, **vas por detrás**. Llegar es **conseguido**; pasar la fecha sin llegar, **fecha pasada**.
- Cualquier ejercicio del catálogo salvo la movilidad, que no se mide en marcas.

### Dónde

- **Perfil**, sección «Objetivos medibles», después de los deportes: la lista con cómo vas y «Añadir objetivo» (ejercicio, cifra y plazo en semanas, con pulsadores). Se borran desde la lista. No aparece en el onboarding: necesita un perfil guardado. Guardar el formulario del perfil no los toca.
- **En las sesiones:** el ejercicio de un objetivo abierto entra en las sesiones de su zona, en el hueco del último elegido (o del de su misma familia). Se entrena lo que se quiere mejorar.
- **AXIS:** a «¿cuáles son mis objetivos?» añade cada objetivo medible con lo que llevas y cómo vas. El modelo de lenguaje los recibe en el briefing, sin el nombre del usuario.

### Datos

Se guardan dentro del perfil (`UserProfile.targets`, opcional), sin migración. Viajan en la copia de seguridad con el perfil; un objetivo mal formado invalida el perfil importado, como cualquier otro campo.

### Fuera de D-035

Objetivos de peso corporal o de composición (el escáner ya los mide, D-023), de carga (con una pesa de 5 kg no hay recorrido) y de frecuencia. Su gráfica, en la pestaña Progreso (paso 6).

---

## D-036 — Pestaña Progreso

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 6 del plan de Alex. **Cambia la navegación aprobada**: Alex eligió una pestaña nueva en vez de una sección dentro de Historial.

### Navegación

Cinco pestañas: Inicio, Entrenamiento, Recuperación, **Progreso** y Historial. Icono de tendencia (`TrendingUp`). Perfil sigue sin ser pestaña.

### Qué enseña

Cómo avanzas hacia tus objetivos, en tres bloques, de lo más personal a lo más general:

- **Tus objetivos** (D-035): cada objetivo medible con una barra de lo hecho hacia la cifra, una marca fina de dónde tocaría estar hoy y su estado («Vas bien» en azul; «Vas por detrás» en el color del texto, sin rojo: ir por detrás no es un error). Debajo, cuánto llevas, cuánto tocaría y hasta cuándo.
- **Tu fuerza:** eliges un ejercicio que hayas hecho (del más hecho al menos) y una línea enseña **la mejor serie de cada sesión completada** en el tiempo. Una sola serie, sin leyenda: línea de 2 px en el azul primario, puntos con aro del lienzo, guías discretas y un techo redondo. Tocar un punto lo fija: línea vertical y su fecha y valor arriba. «Ver los datos» abre la misma información en una tabla.
- **Series por semana:** barras de las últimas 8 semanas en el lenguaje del gráfico del Historial (D-003); tocar una enseña su semana y sus series. Debajo, el volumen por músculo de esta semana (D-034).

Solo sesiones completadas y solo el entrenamiento: ni las interrumpidas ni el calentamiento (D-032) son marcas. Sin datos, cada bloque dice qué hacer para que aparezcan.

### Fuera de D-036

Comparar periodos, exportar las gráficas y curvas de peso corporal (el escáner, D-023, ya tiene su historial).

---

## D-037 — AXIS recuerda de un día para otro

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 7 del plan de Alex. Amplía D-011: de la memoria de ayer ya no solo se lee `movedTo`.

### Lo que no te gusta

- **Dicho:** «no me gustan las zancadas», «odio el superman», «no soporto la plancha». AXIS lo apunta en el perfil (`dislikedExercises`) y lo confirma: «Apuntado: no te propondré zancadas mientras tenga alternativas». La sesión de hoy no cambia; para quitarlo hoy se pide el cambio. «Ya me gustan las zancadas» lo deshace. Se reconoce también en plena negociación, antes de leerlo como una petición de cambio.
- **Deducido:** un ejercicio saltado **2 veces en 30 días** se trata igual, sin guardar nada: caduca solo cuando se deja de saltar.
- **Efecto:** el constructor de sesiones los aparta **mientras queden suficientes alternativas** (antes una sesión completa que una corta). Un objetivo medible (D-035) sí entra aunque el ejercicio esté en la lista: lo pidió el usuario.
- **En Perfil:** «Ejercicios que evito proponerte», con lo dicho (que se puede quitar) y lo deducido.

### Lo que contaste ayer

Las cargas que el usuario contó ayer («hoy he corrido 10 km») **siguen contando hoy** al negociar el entrenamiento, como si las hubiera contado hoy. Lo de hoy, si lo hay, manda. El motor sigue sin leer cargas contadas (D-011).

### Molestias

Cuando el usuario cuenta una molestia («me duele la rodilla»), la respuesta sigue siendo la segura y **no cambia el entrenamiento** (D-022). Lo nuevo es que la memoria del día apunta la zona (`discomforts`), una vez por zona y día, para poder preguntar después cómo va (paso 8).

### Datos

Sin migración: `dislikedExercises` es opcional en el perfil y viaja en la copia de seguridad; `discomforts` es opcional en la memoria del día. La unión de las cargas de ayer y de hoy se hace en el store al construir el briefing; los detectores y la memoria tienen sus tests.

---

## D-038 — AXIS habla primero

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 8 del plan de Alex para que AXTHLETICS sea el entrenador ideal.

### Qué cambia

Hasta ahora AXIS solo respondía. Ahora, cuando tiene algo que decir, lo dice: **una nota corta en Inicio, debajo de su recomendación**, sin tarjeta, con la marca de AXIS y el texto en gris; tocarla abre la conversación, donde la misma nota aparece bajo la presentación mientras el hilo está vacío. **Una sola nota, la más importante** (`lib/domain/axis/proactive.ts`):

1. **Una molestia contada ayer** (D-037): «Ayer me contaste una molestia en la rodilla. ¿Cómo va? Si sigue, mejor que lo vea un profesional». Nunca diagnostica ni cambia la sesión.
2. **El lunes, la semana pasada:** sesiones, series (las mismas que Progreso, D-036) y la zona que más se quedó atrás (D-034).
3. **El primer día de una semana de descarga** (D-031), hasta que se entrena esa semana.
4. **Un objetivo medible que va por detrás** (D-035): cuánto llevas y cuánto tocaría.
5. **La recuperación de hoy sin registrar.**

### Reglas

- Determinista, en el dispositivo y sin red: sale de lo que la app ya sabe. No pasa por el modelo de lenguaje.
- No decide nada ni propone acciones: como mucho, invita a hablar.
- Sin nada que decir, no hay nota.

### Fuera de D-038

Avisos con la app cerrada: es el recordatorio diario (paso 9), que necesita su propia decisión porque pide una pieza en el servidor.

---

## D-039 — Recordatorio diario en el calendario

**Fecha:** 2026-10-17 · **Estado:** aprobada e implementada · Paso 9 y último del plan de Alex. Alex eligió el evento de calendario frente a la notificación push, que habría necesitado guardar datos en un servidor.

### Qué es

En Perfil, **«Recordatorio diario»**: se elige la hora (de 5:00 a 23:30, cada media hora; por defecto las 8:00) y «Añadir al calendario» descarga un archivo `.ics` con un evento que **se repite cada día** y **avisa a esa hora**: «AXTHLETICS · Registra tu recuperación», con el enlace a la app.

### Por qué así

- **Avisa con la app cerrada** en iPhone y Android: lo da el calendario del móvil.
- **Sin servidor y sin datos fuera del móvil**: el archivo se genera en el dispositivo (`lib/domain/reminders/ics.ts`) y no lleva nada del usuario.
- **Hora flotante**, sin zona horaria: suena a las 8:00 de donde esté el usuario.
- **Siempre el mismo identificador**: volver a añadirlo con otra hora actualiza el evento en lugar de duplicarlo, en los calendarios que lo respetan.

### Fuera de D-039

Notificaciones push de la propia app; quitar o cambiar el evento se hace desde el calendario.

---

## D-040 — Objetivos tras el primer test, y Progreso dentro de Entrenamiento

**Fecha:** 2026-10-18 · **Estado:** aprobada e implementada · Pedido por Alex. **Corrige D-036**: Progreso deja de ser pestaña.

### AXIS propone objetivos con el primer test

Al completar el **primer test de evolución** (D-021), el resumen añade **«Objetivos que te propongo»**: un objetivo medible (D-035) por prueba —flexiones (la variante del usuario), plancha, sentadilla isométrica en pared y remo—.

- **Cifra:** la marca del test más un **25 %**, con un mínimo de **2 repeticiones o 10 segundos**; los segundos se redondean a 5. En el remo cuenta el mejor lado.
- **Plazo:** **8 semanas** desde el test: llega a los dos tests siguientes.
- **«Añadir estos objetivos»** los añade todos de una vez (`addTargets`, una sola escritura); se quitan o cambian en Perfil. Un ejercicio que ya tiene objetivo no se propone otra vez.
- Solo con el **primer** test completado. Si el usuario no los añade al terminar, la propuesta sigue en Entrenamiento mientras no tenga objetivos.
- Desde ahora **las marcas de los tests cuentan** para los objetivos, como una serie más (`bestSetOf`).

### Progreso, en Entrenamiento

Vuelven las **cuatro pestañas** (Inicio, Entrenamiento, Recuperación, Historial). Lo que enseñaba la pestaña Progreso es ahora la sección **«Tu progreso»** de Entrenamiento, después de «Esta semana»: tus objetivos (o la propuesta del test), tu fuerza y las series por semana. El volumen por músculo no se repite: ya está en «Esta semana».

### Enmienda (2026-10-18): gráficas más suaves

Pedido por Alex. La mejor serie por sesión es una **curva suave** con un relleno azul muy tenue debajo, en lugar de tramos rectos. La curva es **monótona** (Fritsch–Carlson): entre dos sesiones nunca sube ni baja más allá de sus dos marcas, así que no enseña ninguna marca que no exista. Las barras de series por semana tienen la **punta redondeada**, más separación y las semanas no seleccionadas en azul suave (25 %); una semana floja conserva una altura mínima para que la punta se vea entera.

El gráfico de volumen del **Historial** (D-003) toma la misma forma: punta redondeada y separación entre barras (menor en el mes, que tiene unas 30), todas en el azul primario porque ahí no hay barra seleccionada.

---

## D-041 — El escaneo entrena

**Fecha:** 2026-10-18 · **Estado:** aprobada e implementada · Decidido por Alex: «a partir de las fotos AXTHLETICS debería ver cómo es el usuario de físico para hacerle entrenos más detallados». **Revoca P-017** (el motor no leía el escaneo) y **matiza D-023** («sin normas de población»): ahora hay rangos de referencia, como orientación.

### El problema

Las fotos ya medían simetría, postura, movilidad, proporciones y el volumen relativo de cada zona, pero **qué zonas iban por detrás salía solo de las preguntas**: sin nada con qué comparar, una foto no podía decirlo. Y el motor no usaba el escaneo: las sesiones no cambiaban.

### Cómo se ve el usuario en las fotos

Frente a **rangos de referencia de un físico equilibrado** (`PHYSIQUE_REFERENCE`, por sexo; sin sexo, el valor intermedio). **Provisionales hasta validarlos con escaneos reales (P-015)**:

- **«V» hombros/cintura** de la silueta de frente: por debajo de 1,40 (hombre), 1,25 (mujer) o 1,32 (sin dato), hombros y espalda van por detrás.
- **Brazo frente a muslo**, cada uno respecto a su hueso: por debajo de 0,62, los brazos van por detrás; por encima de 0,92, las piernas.

Lo que el usuario dijo de sí mismo (zonas que ve más flojas) sigue contando, y se dice que lo dijo él. Nunca se habla de grasa ni se puntúa el físico.

### Qué cambia en las sesiones (`lib/domain/scanner/physique.ts`)

Con el escaneo más reciente de los **últimos 90 días**:

- **Zonas prioritarias** (las de las fotos y las que dijo el usuario): su objetivo semanal de series sube un **25 %** (D-034), así que el motor las elige antes.
- **Correctivos en el calentamiento** (D-032), dos como mucho, solo cuando lo medido queda **claramente** fuera (a medio camino entre «bien» y «mal» en las escalas del escáner): cabeza adelantada o brazos que no llegan arriba → ángeles en la pared y rotación torácica; sentadilla corta → tobillo a la pared y flexor de cadera; rodilla hacia dentro → equilibrio a una pierna.
- **Diferencia clara entre lados** (hombros, caderas o brazos arriba) → cada sesión lleva **al menos un ejercicio a una mano o una pierna**.
- No cambia **si** se entrena hoy: eso lo siguen decidiendo la recuperación y el calendario.

### Cómo se explica

- En el motivo del día, un factor más: «Por tu escaneo, priorizo hombros y espalda, añado movilidad al calentamiento e incluyo trabajo a una mano o una pierna».
- Al terminar el escaneo y en su detalle del historial, **«Lo que cambia en tus entrenos»**, una frase por hallazgo, con las cifras.
- AXIS lo cuenta al preguntarle por el escaneo: «Con tu escaneo ya ajusto tus sesiones: …».

### Lo que no cambia

Las fotos siguen **sin salir del móvil** y el escaneo sigue sin llegar a la capa de lenguaje: todo es determinista y local.

---

## D-042 — AXIS charla

**Fecha:** 2026-10-18 · **Estado:** aprobada e implementada · Decidido por Alex: «cuando le digo hola me responde "dime qué quieres cambiar y por qué"… debería responder algo como "hola, qué tal"»; «la única solución es que responda una IA para que salga más natural». **Matiza D-028**: lo que no se entiende ya no acaba en «no he entendido».

### El problema

Un «hola» no era ninguna intención. Fuera de «Cambiar entrenamiento» salía «No he entendido a qué te refieres»; dentro, todo lo no reconocido se leía como petición y salía «Dime qué quieres cambiar y por qué». Siempre igual, porque eran textos fijos, y el modelo nunca contestaba: solo redactaba respuestas del motor.

### Qué cambia

- **Nueva intención `social`** (`conversation/social.ts`): saludos, «¿qué tal?», gracias, despedidas, elogios, risas y «vale/ok». Solo si el mensaje entero es charla: «hola, estoy reventado» sigue siendo cansancio y «buenas, me duele la rodilla» sigue siendo médico. Se reconoce antes que nada, también en «Cambiar entrenamiento»; ahí un «vale» o un «venga» siguen siendo parte de la negociación.
- **La charla la escribe el modelo, con libertad.** Prompt propio (`chatSystemPrompt`), temperatura 0,8 en vez de 0,3, y **los últimos 8 mensajes del día** como conversación, para que no se repita. No recibe la respuesta del motor (la copiaba), solo lo que no puede faltar: en «Cambiar entrenamiento», la invitación a decir qué cambiar, que se añade si el modelo la olvida.
- **Lo que no se entiende ni reescrito (D-028) se contesta como charla** en vez de «no he entendido».
- **Sin modelo, o si su texto no pasa la puerta**, contesta el motor: varias formas de cada respuesta que cambian de un mensaje a otro, con el nombre y lo que toca hoy.

### Lo que no cambia

- El modelo **no decide nada**: en la charla no propone cambios ni alternativas, y `checkModelText` sigue (sin cifras inventadas, sin afirmar nada del usuario que no esté en el briefing o en lo que él ha dicho, sin lenguaje médico, sin aperturas prohibidas). Las exclamaciones se quitan en lugar de descartar la respuesta.
- **El nombre sigue sin salir del dispositivo**: el modelo escribe `{nombre}` y se sustituye en el móvil; en el historial que viaja, el nombre va como `{nombre}`. No se usa en dos respuestas seguidas.
- La ruta valida el historial: como mucho 10 mensajes de 600 caracteres, solo de `user` o `axis`.

---

## D-043 — Cómo se hace, durante el entreno

**Fecha:** 2026-10-18 · **Estado:** aprobada e implementada · Decidido por Alex: «cuando hagas entrenos, en el ejercicio que estés, abajo te ponga cómo hacerlo: una descripción breve».

- En el entrenamiento activo, bajo «Completar serie», el bloque **«Cómo se hace»** con las instrucciones del catálogo del ejercicio actual. Cambia con el ejercicio; durante el descanso no se enseña.
- Las instrucciones del catálogo pasan de ser pistas sueltas a una descripción breve y completa: **posición de partida, movimiento y el detalle clave**, en 2–3 frases. Se reescriben las 23 que se quedaban cortas; las demás ya lo eran.
- Son las mismas que usa AXIS al responder «¿cómo se hacen las flexiones?».

---

## D-044 — Avisos de entreno (push)

**Fecha:** 2026-10-18 · **Estado:** aprobada e implementada (falta configurar el servidor) · Decidido por Alex: «quiero que cada día que tenga entreno AXTHLETICS envíe una notificación»; eligió notificaciones push de la app frente al calendario sabiendo que necesitan servidor. Móvil: Android. **Amplía la excepción de privacidad** (§ «Lo que sale del móvil»).

### Qué hace

En Perfil, **«Avisos de entreno»**: «Activar avisos» pide permiso al navegador y suscribe el móvil. Los días que el usuario marcó para entrenar, a la hora elegida (de 6:00 a 22:00, por defecto las 17:00), llega una notificación: «Alex, hoy es día de entreno. Mira lo que te ha preparado AXIS.»; al tocarla se abre la app. «Probar aviso» manda uno al momento por el mismo camino; «Desactivar» lo quita del servidor.

### Cómo

- **Servidor** (`lib/push/`, `app/api/push/`): guarda en **Upstash Redis** la suscripción, los días, la hora y la zona horaria. Nada más.
- **Pasada cada hora** desde **GitHub Actions** (`.github/workflows/push-reminders.yml`), porque el plan gratuito de Vercel solo permite una tarea al día. Llama a `/api/push/cron` con `CRON_SECRET`. Se avisa en la primera pasada desde la hora elegida, con 3 h de margen si llega tarde, y una sola vez al día. Una suscripción que ya no existe (404/410) se borra.
- **El aviso va vacío**: firmado con VAPID (ES256, `node:crypto`, sin dependencias) y sin contenido, así que no hay nada que cifrar ni nada del usuario que pase por el servicio de push de Google. El texto lo compone el service worker con el nombre guardado en el móvil.
- Si cambian los días de entreno del perfil, el horario del servidor se pone al día solo.

### Límites

- Los días son los **marcados en el perfil**, no lo que decida AXIS cada día: si AXIS cambia un día a descanso, el aviso llega igual.
- En iPhone haría falta tener la app en la pantalla de inicio (iOS 16.4+); Alex usa Android.

### Configuración (una vez)

Upstash Redis conectado al proyecto en Vercel (`KV_REST_API_URL`, `KV_REST_API_TOKEN`), `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` (`scripts/generate-vapid.mjs`) y `CRON_SECRET` en Vercel, y el mismo `CRON_SECRET` como secreto del repositorio. Sin ellas, la sección dice que los avisos no están disponibles y el workflow no hace nada.

---

## D-045 — Calentamiento en tres partes, sin vuelta a la calma

**Fecha:** 2026-10-19 · **Estado:** aprobada e implementada · Decidido por Alex: «quita los estiramientos del final, y el calentamiento divídelo en 3 partes: activación, movilidad articular y pequeñas series sobre el entreno que vas a hacer». **Corrige D-032.**

### El calentamiento

1. **Activación**: **jumping jacks 1 min** y **escaladores 1 min**. Son ejercicios nuevos del catálogo, con su figura, marcados `warmupOnly`: nunca se eligen como entrenamiento ni como objetivo.
2. **Movilidad articular**: la de siempre por zona (D-032), con los correctivos del escaneo (D-041) y el equilibrio de quien salta (D-033).
3. **Series de aproximación**: **5 repeticiones** de los **3 primeros ejercicios** del entreno (sin los de tiempo ni los saltos). Con pesa, **la misma carga** que se va a usar, para tantearla; sin pesa, **la variante más fácil** si la hay (flexiones → inclinadas o de rodillas), para no gastar energía.

En pantalla cada ejercicio dice su parte: «Calentamiento · Activación», «· Movilidad articular», «· Series de aproximación».

### Sin vuelta a la calma

Las sesiones ya no terminan con estiramientos. Las sesiones guardadas que la tenían se siguen leyendo igual.

### Detalles

- El tiempo del calentamiento (2 min de activación, 2 por ejercicio de movilidad, 1 por serie de aproximación) sale del tiempo disponible, como en D-032.
- Nada del calentamiento cuenta como entrenamiento: ni récords, ni series de la semana, ni rotación. Las series de aproximación repiten a propósito el ejercicio, así que todo lo que busca un ejercicio de la sesión mira solo el entrenamiento.
- El selector de segundos llega a **120** (antes 50, el mismo que las repeticiones): la activación dura un minuto.
- La sesión de movilidad sigue sin calentamiento: ya lo es.

### Enmienda (2026-10-20): movilidad articular libre

Decidido por Alex: «en vez de ejercicios de movilidad, que salga como movilidad articular y 1 min o un poco más, para que el usuario la haga solo, porque no hace falta».

- La segunda parte del calentamiento es **un solo paso, «Movilidad articular», de 2 minutos**: el usuario mueve cada articulación a su aire, empezando por lo que va a entrenar. Es un ejercicio del catálogo marcado `warmupOnly`, con su figura e instrucciones.
- Ya no se prescriben ejercicios de movilidad por zona (ángeles en la pared, gato-camello…).
- **Lo que sí se sigue prescribiendo**, después de la movilidad libre: el equilibrio de quien salta (D-033) y los correctivos del escaneo (D-041), porque responden a algo medido en ese usuario.
- Con el objetivo de movilidad (D-047), **3 minutos** en vez de un ejercicio más.
- El selector de segundos llega a **300**.

---

## D-046 — Tu material

**Fecha:** 2026-10-19 · **Estado:** aprobada e implementada · Decidido por Alex: «que el usuario lo pueda utilizar perfectamente»; eligió **material de casa completo**, **lista de pesos** y **un solo material por perfil**. **Amplía D-008 y D-020**: el equipamiento deja de ser fijo en el código.

### El problema

El catálogo y la progresión suponían el material de Alex: peso corporal, una silla y **una sola pesa de 5 kg**. Cualquier otra persona recibía esas sesiones aunque tuviera barra de dominadas, un par de mancuernas o una kettlebell, y la carga nunca podía pasar de 5 kg.

### Qué se guarda

En el perfil, **`equipment`**: qué material tiene (barra de dominadas, gomas elásticas, banco) y **la lista de sus pesos**: cada uno con su tipo (mancuerna o kettlebell), sus kg y si es **una** o **un par**. El peso corporal y una silla o escalón se dan siempre por supuestos. Un perfil anterior a D-046 se lee como **una pesa de 5 kg**, así que para Alex nada cambia hasta que lo edite.

Se pregunta en el onboarding («¿Con qué material entrenas?», después de la duración) y se cambia en Perfil, en **«Tu material»**. Un solo material: si un día se entrena en otro sitio, se le dice a AXIS en el chat (ver «Hoy, sin material»).

### Qué se puede proponer

- Un ejercicio entra solo si **todo** lo que necesita está en el material. Con pesa: `pesa` basta con cualquier peso (mancuerna o kettlebell), `par_pesas` necesita un par del mismo peso y `kettlebell` una kettlebell.
- **Catálogo: +25 ejercicios** (51 → 76), todos de casa: con barra (colgarse, dominadas negativas, asistidas con goma, supinas, dominadas y elevaciones de rodillas colgado), con gomas (remo, jalón, face pull, separación, press de pecho, extensión de tríceps, press Pallof y paseo lateral), con un par de mancuernas (press en el suelo, press de banca, press de hombro, elevaciones laterales, remo inclinado, curl, peso muerto rumano y zancadas), con kettlebell (peso muerto y swing) y con banco (fondos). Cada uno con su figura animada (D-024) e instrucciones completas (D-043). **Nada de gimnasio**: barra olímpica, rack, máquinas y poleas quedan para otra decisión.
- Familias nuevas para no juntar dos variantes de lo mismo (D-020.1): `dominada`, `press-pecho`, `press-hombro`, `peso-muerto` y `deltoide-posterior`. El press de hombro a una mano y el press en el suelo a una mano entran en las suyas.

### Cómo se carga

- **Solo se sugieren pesos que el usuario tiene.**
- **Peso de partida**: cada ejercicio con carga lleva una referencia para un principiante (`startLoadKg`), ×1,5 para intermedio y ×2 para avanzado; se elige el peso más pesado que no la pase, o el más ligero si todos la pasan. Con una sola pesa de 5 kg sale siempre 5 kg, como antes.
- **Doble progresión** (sustituye a «primero la carga» de D-019): con todo hecho y sin ir al límite, suben las repeticiones (D-031) hasta el techo del ejercicio; en el techo, si hay un peso mayor, **se pasa al siguiente y las repeticiones vuelven a las de partida**. Sin un peso mayor, el ejercicio se da por dominado y se pasa a la variante más difícil, como hasta ahora. Si la última vez se usó menos que el peso de partida y se completó, se vuelve al de partida.
- La validación de una sesión (`isSessionValid`) compara la carga con el **peso más pesado del usuario**, no con 5 kg.

### Hoy, sin material

«Hoy estoy sin material», «estoy de viaje», «no tengo las pesas»: AXIS propone rehacer la sesión de hoy **solo con el cuerpo** y una silla, con su botón de confirmar (D-012), y se puede deshacer como cualquier reorganización (D-022). Vale solo para ese día. Sustituye a la respuesta anterior («no rehago la sesión por el material»).

### Lo que no cambia

- **El test de evolución** sigue siendo el mismo protocolo (v1): el remo se hace con 5 kg, y si no se tiene una pesa de 5 kg, con una garrafa de agua de 5 litros. Cambiarlo rompería la comparación con los tests anteriores.
- El material no sale del móvil ni llega a la capa de lenguaje.

---

## D-047 — Los objetivos deciden el tipo de sesión

**Fecha:** 2026-10-20 · **Estado:** aprobada e implementada; **enmendada por D-120** (la resistencia ya no son siempre intervalos: alterna cardio suave e intervalos) · Decidido por Alex: eligió **repartir la semana** entre los objetivos, **intervalos por ejercicio** para la resistencia y **una sesión de movilidad semanal**. **Sustituye** a la media de factores de repeticiones de D-007/D-010 (`blendedRepFactor`): cada sesión sirve a **un** objetivo.

### El problema

Los objetivos solo multiplicaban las repeticiones, y con varios se promediaban: «fuerza» (×0,7) y «resistencia» (×1,3) daban ×1, y los dos desaparecían. No había ninguna sesión de resistencia, y «movilidad» no cambiaba nada.

### El reparto de la semana (`lib/domain/workouts/weekly-plan.ts`)

- Las sesiones de la semana son los **días disponibles** del perfil.
- **Movilidad**, con otros objetivos: **una** sesión a la semana (con 2 días o más). Sola: la mitad de las sesiones, y el resto de fuerza general.
- **Resistencia** sola: el 60 % de las sesiones son de acondicionamiento y el resto de fuerza general, porque la fuerza protege.
- El resto de días se reparte **a partes iguales** entre los demás objetivos. Lo que no se reparte exacto —y quién se queda sin sesión si hay menos días que objetivos— **rota cada semana**: ningún objetivo manda sobre otro.
- **Cuál toca hoy**: el objetivo al que más sesiones le faltan esta semana; a igualdad, el que hace más tiempo que no se trabaja. Un día suave (`LIGHT_TRAINING`) con la movilidad pendiente es de movilidad. El acondicionamiento no toca si hoy hay que evitar las piernas por un deporte.
- La sesión guarda a qué objetivo sirvió (`goal`); las anteriores a D-047 se cuentan por su foco (movilidad → movilidad), y las demás no cuentan.
- Se explica en el motivo del día: «Esta semana: 2 de fuerza, 1 de resistencia y 1 de movilidad. Hoy toca resistencia: llevas 0 de 1».

### Cada objetivo, su sesión

| Objetivo | Sesión | Repeticiones | Series | Descanso | Variante |
|---|---|---|---|---|---|
| Fuerza | Fuerza | ×0,6 | +1 | ≥ 120 s | +1 de dificultad |
| Masa muscular | Hipertrofia | ×1 | = | 60–90 s | = |
| Rendimiento deportivo | Potencia: siempre abre con un salto en piernas | ×0,7 | = | ≥ 90 s | = |
| Técnica | Técnica: cadencia 3-1-1 si el ejercicio no tiene | ×0,8 | +1 | = | −1 de dificultad |
| Salud general | Fuerza general | ×1 | = | = | = |
| Resistencia | **Acondicionamiento** | intervalos por tiempo | rondas | 30 s | — |
| Movilidad | **Core y movilidad** (la que ya existe) | — | — | — | — |

- El **techo de repeticiones** es 1,6 × las repeticiones de partida **de esa sesión**: en fuerza se pasa antes al peso siguiente o a la variante más difícil. Si la última vez se hicieron más repeticiones que el techo (otra sesión, otro objetivo), se parte del techo.
- Con el objetivo de movilidad, la movilidad articular del calentamiento dura **3 minutos** en vez de 2 (enmienda de D-045 del 2026-10-20; antes era un ejercicio de movilidad más).

### Acondicionamiento

- Foco nuevo **`acondicionamiento`** con una categoría propia y **9 ejercicios nuevos** de peso corporal, todos por tiempo y con su figura: rodillas altas, boxeo de sombra, plancha con apertura, escaladores cruzados, subidas rápidas al escalón, burpees sin salto, burpees, saltos de estrella y zancadas con salto.
- **Intervalos por ejercicio**, con la pantalla de siempre: cada ejercicio, 30 s de trabajo y 30 s de descanso, en rondas (3 para principiantes, 4 para los demás). Progresa de 5 en 5 segundos.
- Calentamiento: la activación y movilidad de tobillo y columna; sin series de aproximación.
- No cuenta para las series por músculo de la semana (D-034); sí para la Carga (D-008), como cualquier sesión.
- Siempre hay una alternativa **«Acondicionamiento»**, y AXIS entiende «hoy cardio» o «quiero intervalos».

### Lo que no cambia

- Las reglas del día (recuperación, deporte, tiempo, carga) siguen decidiendo **si** se entrena y con qué intensidad; el reparto solo decide **qué tipo** de sesión.
- No hay carrera ni cardio fuera de casa: eso queda para otra decisión.

---

## D-048 — La semana a la vista y los días fuertes

**Fecha:** 2026-10-20 · **Estado:** aprobada e implementada · Decidido por Alex: la semana como **una línea**, y al tocar un día se ve lo previsto; días fuertes **según la experiencia**, con **una serie más y una variante más difícil**, y siempre con la opción de hacer la versión normal. **Corrige** que AXIS nunca propusiera intensidad alta.

### La semana en una línea (`lib/domain/axis/week-view.ts`)

- En Entrenamiento, «Esta semana» es una línea de lunes a domingo, con el reparto debajo del título («2 de fuerza, 1 de resistencia y 1 de movilidad», D-047). Cada día dice si está hecho, si es hoy, si hay algo previsto o si es descanso.
- **Al tocar un día** se ve, debajo: lo que se hizo; lo de hoy; o lo **previsto**, con su título y el deporte si lo hay. Lo previsto se marca como tal: AXIS lo vuelve a decidir cada día con la recuperación.
- **Cómo se prevé**: con el mismo motor, día a día, suponiendo una recuperación normal (78) y que lo anterior se hace como está previsto. No se prevén días fuertes: dependen de cómo llegue el usuario ese día.

### Días fuertes (`lib/domain/axis/hard-day.ts`)

- **Cuántos a la semana**, según la experiencia: **principiante 0, intermedio 1, avanzado 2** (`HARD_DAYS_PER_WEEK`, un solo sitio: los niveles futuros se conectan ahí).
- **Cuándo**: solo en un día que ya sería de entrenamiento normal por buena recuperación, y además recuperación **≥ 80**, fatiga muscular **≤ 3** si está registrada, carga de la semana no alta, fuera de la semana de descarga, sin deporte de intensidad media o alta **hoy ni mañana**, sin un día fuerte **ayer**, y nunca en una sesión de movilidad.
- **Qué cambia**: intensidad **alta** — **una serie más** (dentro del máximo de la experiencia) y una **variante un punto más difícil**. En intervalos, una ronda más y ejercicios un punto más exigentes.
- Se explica en el motivo («Hoy es día fuerte…») y se marca en Entrenamiento.
- **La opción normal**: en la tarjeta de hoy, **«Prefiero la versión normal»** cambia a la misma sesión con intensidad normal con un toque. Es un cambio como cualquier otro (D-012): queda registrado y AXIS lo tiene en cuenta.

### Fuera de D-048

Los **niveles** tipo videojuego (subir de principiante a intermedio entrenando) son una idea para más adelante; cuando lleguen, decidirán los días fuertes a través de `HARD_DAYS_PER_WEEK`.

---

## D-049 — «¿Cómo llegas hoy?» y qué pasa sin datos

**Fecha:** 2026-10-20 · **Estado:** aprobada e implementada · Decidido por Alex: una **tarjeta en Inicio** con tres preguntas de un toque, y **sin datos, sesión normal con aviso** salvo que los últimos días fueran malos. **Corrige** la regla `unknown_recovery` (siempre ligera) y **amplía** D-009.

### El problema

Sin la recuperación del día, AXIS proponía **siempre** una sesión ligera. Quien no rellena Recuperación cada mañana nunca entrenaba normal y sentía que la app no le exigía.

### La tarjeta

- Mientras hoy **no haya recuperación calculada**, Inicio muestra arriba, antes de la recomendación, **«¿Cómo llegas hoy?»** con tres preguntas de un toque:
  - **Sueño**: menos de 6 h, 6–7, 7–8, 8–9 o 9 o más (se guardan 5,5 · 6,5 · 7,5 · 8,5 · 9,5 h).
  - **Energía**, de 1 a 5.
  - **Fatiga muscular**, de 1 a 5.
- Cada toque se guarda al momento, como en Recuperación. Con las tres hay datos suficientes (D-009: el sueño y tres factores), la recuperación se calcula, AXIS vuelve a decidir y la tarjeta desaparece. El estrés y el agua siguen en Recuperación.
- No bloquea nada: se puede entrenar sin contestar. Mientras está la tarjeta, no se repite la nota de AXIS que pedía registrar la recuperación (D-038).

**Enmienda (2026-10-21): la tarjeta se retira.** Decidido por Alex: «quiero que quites esto». Inicio vuelve a estar como antes de D-049, con la nota de AXIS que pide registrar la recuperación (D-038). La recuperación se registra solo en Recuperación. Lo de «Sin datos» sigue vigente.

### Sin datos

- **Sesión normal** (intensidad moderada), nunca día fuerte (D-048), con el aviso en el motivo: «No sé cómo llegas hoy: no has registrado tu recuperación. Si estás cansado, dímelo y lo ajusto.»
- **Sigue siendo ligera** si ayer o anteayer la recuperación registrada estuvo por debajo de «buena» (< 75), si mañana hay un deporte exigente o si la carga de la semana es alta.
- La recuperación de días anteriores se lee del almacén (los cuatro últimos días registrados); antes solo se leía la de hoy.

---

## D-050 — La duración real y las piernas antes de un partido

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: «haz todo lo que falta» de la lista de mejoras; ambos puntos son técnicos y se resuelven así.

### Duración real

- La duración de la sesión **se calcula** (`estimateMinutes`): por cada ejercicio, el trabajo de cada serie (sus segundos, o 4 s por repetición; el doble si es a un lado y luego al otro), los descansos entre series y 45 s de cambio al siguiente. Antes era el tiempo disponible redondeado.
- **Cuántos ejercicios** caben sale de ahí: se parte de la estimación antigua y se ajusta entre 3 y 6 (6 en intervalos) hasta que la duración cabe en el tiempo disponible. En el mismo tiempo, una sesión de fuerza, con descansos largos, lleva menos ejercicios que una de hipertrofia.
- **Con muy poco tiempo**, antes que pasarse: hasta 2 ejercicios y, si aún no cabe, 2 series por ejercicio.
- En la conversación, una sesión es «más larga» o «más corta» solo si hay **5 minutos** de diferencia: un par de minutos de estimación no son otra sesión.

### Piernas antes de un partido

Los grupos que carga un deporte **exigente de mañana** se evitan hoy igual que los de un deporte de hoy: el foco del día no los elige, la sesión no los incluye y los intervalos no tocan. Antes solo se miraba el deporte del mismo día.

---

## D-051 — Zonas a cuidar y sexo en el perfil

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: **zonas a cuidar** que dejan fuera los ejercicios que las cargan, y el **sexo**, que también cambia los entrenos.

### Zonas a cuidar

- En el perfil (onboarding y Perfil), opcional: **rodilla, tobillo, cadera, espalda baja, hombro, codo, muñeca y cuello**. Son molestias o lesiones que duran; las de un día siguen siendo cosa del chat (D-037).
- Cada ejercicio del catálogo dice qué articulaciones carga (`lib/domain/workouts/joints.ts`, un test exige que estén todos). Con una zona marcada, **AXIS deja fuera** los ejercicios que la cargan: en el entrenamiento, el salto de quien salta, la activación del calentamiento y los intervalos. Con la rodilla marcada, por ejemplo, las piernas se trabajan con puentes, peso muerto y gemelos.
- Si una zona deja un foco con menos de 3 ejercicios posibles, AXIS no elige ese foco ni toca intervalos que no se puedan hacer.
- Se explica en el motivo del día: «Cuido tu rodilla: dejo fuera los ejercicios que la cargan. Si la molestia sigue, que la vea un profesional.» AXIS **no diagnostica** ni pregunta por la lesión. Se quita en Perfil cuando ya está bien.
- No sale del móvil: no llega a la capa de lenguaje.

### Sexo

- Opcional: **hombre, mujer o prefiero no decirlo**.
- **Entrenos** (cambios prudentes): con «mujer», los descansos de fuerza son un **15 % más cortos** (mínimo 45 s; los intervalos no cambian) y el **peso de partida del tren superior** es el **70 %** de la referencia. «Hombre» o sin dato, como hasta ahora.
- **Escáner**: el sexo del perfil sale marcado en su pregunta; se puede cambiar en cada escaneo.

---

## D-052 — Cuántas te quedaban: la progresión por ejercicio

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: una **pregunta tras la última serie** de cada ejercicio. **Amplía** D-019 y D-031.

### El problema

El paso de la progresión salía del esfuerzo de **toda la sesión**: si un ejercicio fue fácil y otro al límite, los dos subían o se repetían igual.

### La pregunta

- Al terminar la **última serie** de un ejercicio, durante el descanso, un toque opcional: **«¿Cuántas te quedaban?» — 0 · 1–2 · 3 o más**.
- Solo en el entrenamiento, no en el calentamiento, y solo en ejercicios por repeticiones. Se puede cambiar mientras dura el descanso.
- Se guarda con el ejercicio (`reserve`).

### Qué hace

- **0** (al fallo): la próxima vez se repite, como «al límite» (D-031).
- **1–2**: el paso normal.
- **3 o más**: el paso doble, como «fácil».
- Sin respuesta, manda el esfuerzo de la sesión, como hasta ahora.

---

## D-053 — Subgrupos para equilibrar piernas y brazos

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: **solo para equilibrar**. Los siete grupos de siempre (D-034) no cambian y no se migra nada.

### El problema

«Piernas» juntaba cuádriceps, isquios y gemelos, y «brazos», bíceps y tríceps. Una semana podía ser todo sentadillas y zancadas, sin nada de la parte de atrás, y AXIS no lo veía.

### Qué cambia

- Cada ejercicio que trabaja piernas o brazos dice además **qué parte** (`lib/domain/workouts/subgroups.ts`): **cuádriceps, isquiotibiales, gemelos, bíceps o tríceps**. Un test exige que estén todos.
- Se cuentan las series de la semana por subgrupo, como las de los grupos (D-034).
- Al elegir los ejercicios de una categoría, entre los de dificultad parecida **van antes los que trabajan la parte que va por detrás** de su pareja (cuádriceps frente a isquios, bíceps frente a tríceps) cuando la diferencia es de **2 series o más**. Después sigue la rotación de siempre (D-020).
- No hay pantallas nuevas: el equilibrio se nota en qué ejercicios salen.

---

## D-054 — Cronómetro en los ejercicios por tiempo

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: «en un ejercicio de segundos, que salga un crono como el de descanso».

- En un ejercicio por tiempo (activación, movilidad articular, planchas, intervalos…), el botón principal es **«Empezar · 60 s»** (los segundos de la serie). Al pulsarlo sale una cuenta atrás con el **mismo anillo que el descanso** (`CountdownRing`), el nombre del ejercicio y «Cómo se hace».
- **Al llegar a cero** el móvil vibra, la serie se registra sola con los segundos previstos y empieza el descanso, como siempre.
- **«Terminar ya»** registra los segundos hechos; **«Cancelar»** vuelve sin registrar nada. Debajo de «Empezar» queda **«Ya lo hice: completar serie»**, para quien no quiera el cronómetro.
- Se guarda como el descanso, con dos instantes (`work` en la sesión en curso): al recargar sigue donde iba. Saltar el ejercicio o deshacer una serie lo cierra.
- El test de evolución (D-021) no cambia: sus pruebas de tiempo se cronometran fuera.

---

## D-055 — La reserva en cada serie, y la siguiente se ajusta

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: que AXTHLETICS actúe como un entrenador personal (punto 3 de la lista P1). **Amplía** D-052.

- **«¿Cuántas te quedaban?» tras cada serie**, no solo tras la última: durante el descanso, mismo toque opcional (0 · 1–2 · 3 o más). Solo en el entrenamiento y en ejercicios por repeticiones. Se guarda con la serie (`reserve` en `CompletedSet`); la de la última serie sigue siendo la del ejercicio (D-052).
- **Reserva buscada**: **1–2** en una sesión normal o fuerte, **3 o más** en una ligera o de descarga. La pantalla del ejercicio la dice: «Deja 1–2 en reserva».
- **La siguiente serie se ajusta** (`nextSetAfter`, `lib/domain/workouts/strength.ts`):
  - Lo contestado coincide con lo buscado: se repite.
  - Quedaban menos: el peso más ligero del usuario con las mismas repeticiones; sin otro peso, 2 repeticiones menos.
  - Quedaban más: el siguiente peso con las repeticiones que caben dejando la reserva buscada, si no son más de 2 menos que las previstas; si no, 2 repeticiones más.
  - AXIS lo dice debajo de la pregunta: «Baja a 5 kg y 12 repeticiones en la siguiente.»
- El ajuste parte siempre de la serie hecha: cambiar de respuesta no acumula. Deshacer la serie quita su respuesta.
- Los pesos del usuario para cada ejercicio viajan con la sesión en curso (`loads`), con el material del día (D-046).

---

## D-056 — Fuerza estimada (1RM) y carga exacta

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: punto 2 de la lista P1. **Amplía** D-031, D-046 y D-052.

### La estimación

- Con kg, repeticiones y reserva, **fórmula de Epley**: 1RM ≈ kg × (1 + (repeticiones + reserva) / 30). «1–2» cuenta 1 y «3 o más» cuenta 3: lo mínimo que dicen. Una serie sin respuesta cuenta como hecha al fallo (lo prudente). Series de más de 20 repeticiones hasta el fallo no estiman: la fórmula exagera.
- Sin carga, lo que se estima son las **repeticiones hasta el fallo**.
- Es una estimación: **nunca se pide un test de 1RM**.

### La carga de la próxima sesión

Si en la última sesión del ejercicio se contestó la reserva de alguna serie, la progresión sale de la **última serie contestada** (llega con la fatiga de las anteriores, como llegarán las que se prescriban), dejando la reserva buscada (D-055):

- **Con carga**: el siguiente peso del usuario si con él caben las repeticiones de partida (o, ya en el techo, dos pasos menos: de 8 a 10 kg hay un 25 %); si no, el mismo peso si caben las de la última vez menos un paso como mucho; si tampoco, el peso más ligero con el que caben las de partida.
- **Sin carga**: las repeticiones hasta el fallo menos la reserva.
- Con el mismo peso, nunca más de dos pasos por encima ni uno por debajo de la última vez: la estimación orienta, no da saltos.
- Lo de antes no cambia: un ejercicio a medias o una semana de descarga repiten; sin reservas contestadas, manda la doble progresión de D-046 con el esfuerzo de la sesión (D-031) y la reserva del ejercicio (D-052). El paso a la variante más difícil sigue siendo al dominar el techo.

### Dónde se ve

En «Tu fuerza» (Entrenamiento), debajo de la mejor serie, **«1RM estimado»** por sesión para los ejercicios con carga.

---

## D-057 — Bloques con ejercicios principales fijos

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: punto 4 de la lista P1. **Matiza** la rotación de D-020 y D-020.1, que sigue para todo lo demás.

### El problema

La sesión se reinventaba cada día con la rotación: un entrenador fija los ejercicios principales durante unas semanas para que el progreso se pueda medir, y rota solo los accesorios.

### El bloque (`lib/domain/workouts/blocks.ts`)

- Un bloque son **hasta 4 semanas seguidas entrenando** (al menos una sesión completada) **más la semana de descarga** que lo cierra (D-031). Una semana sin entrenar o una descarga empiezan un bloque nuevo; quien entrena tan poco que no llega a descargar empieza uno nuevo cada 5 semanas igualmente.
- Se calcula del historial, sin almacén propio: el mismo historial da el mismo bloque cualquier día, y la copia de seguridad lo trae consigo.

### Los principales

- Por zona: **2 en tren superior, 2 en tren inferior, 3 en cuerpo completo**; el core, la movilidad y los intervalos rotan siempre.
- Son los primeros ejercicios del entrenamiento (sin saltos, core ni movilidad) de la **primera sesión completada de esa zona en el bloque**. La primera los elige como siempre; con la rotación, el bloque siguiente suele traer otros.
- **Abren la sesión**, en su orden, en el hueco del elegido de su familia o de su patrón. Lo demás rota como antes.
- Lo que manda por encima no cambia: el material del día, las zonas a cuidar, lo que no gusta y los objetivos medibles (D-035) siguen decidiendo. Un principal que hoy no se puede hacer no entra, y la sesión se completa con la rotación.
- Cada principal sale en su variante del día (D-008): más accesible en una sesión ligera, más difícil cuando se domina.

### Dónde se ve

En Entrenamiento, bajo «Esta semana»: «Semana 2 de 4 del bloque. Los ejercicios principales se repiten hasta la descarga para medir tu progreso.» En la descarga: «Semana de descarga: cierra el bloque.»

---

## D-058 — Evaluación inicial: salud, historia, línea base y medidas

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: punto 5 de la lista P1. **Amplía** D-007, D-021 y D-023.

### Lo que pregunta un entrenador antes de empezar (`lib/domain/profile/screening.ts`)

- **Salud**: las siete preguntas generales del **PAR-Q+** (corazón o tensión, dolor en el pecho, mareos o pérdida de conocimiento, otra enfermedad crónica, medicación, huesos o articulaciones, ejercicio solo con supervisión), sí o no, en el onboarding («Antes de empezar, tu salud») y en Perfil («Tu salud»). Se guarda `UserProfile.health`: las preguntas con «sí» y si un médico ya dio el **visto bueno**, que se marca en Perfil. Una respuesta nueva con «sí» pide un visto bueno nuevo.
- **Historia**: cuánto lleva entrenando (nunca · menos de 6 meses · 6 meses a 2 años · más de 2 años) y, si ha entrenado, si entrena ahora o lo dejó hace menos o más de 3 meses. `UserProfile.background`, en el onboarding (obligatoria) y en Perfil.

### Qué cambia en AXIS

- **Un «sí» sin visto bueno**: no hay días fuertes (D-048), un factor `health_check` lo explica en el motivo y la nota de AXIS (D-038) lo recuerda la primera, cada día, hasta que se marque el visto bueno. **AXIS no diagnostica ni bloquea el entrenamiento.**
- **Quien nunca ha entrenado o vuelve tras más de 3 meses**: sus primeras **6 sesiones completadas** son ligeras (más accesibles, una serie menos y 3 o más en reserva, D-055), sin días fuertes, con el factor `ramp_up`: «primero la técnica, luego la carga». El usuario sigue pudiendo pedir otra cosa (D-030).
- Sin contestar, no se supone nada: los perfiles anteriores se comportan como antes.

### La evaluación, paso a paso

En Entrenamiento, **«Tu evaluación inicial»** muestra los cuatro pasos hasta que están todos: salud, historia, **test de evolución** (la línea base de fuerza y resistencia, D-021) y **escaneo corporal** (medidas y fotos de partida, D-023). Salud e historia se contestan desde la tarjeta («Contestar salud e historia» abre el perfil); el test y el escaneo tienen su entrada justo debajo. La fuerza de cada ejercicio se sigue estimando desde las primeras sesiones (D-056).

### Privacidad

Las respuestas no salen del dispositivo. El texto del factor, como el de las zonas a cuidar (D-051), puede viajar en el briefing a la capa de lenguaje: dice que hay que consultar con el médico, **nunca qué pregunta se contestó con «sí»**.

---

## D-059 — La revisión de la semana

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: punto 6 de la lista P1. **Amplía** D-038 (el resumen del lunes).

### Qué repasa (`lib/domain/axis/weekly-review.ts`)

De la semana natural anterior, solo si se entrenó:

- **Sesiones hechas de las previstas** (los días disponibles del perfil).
- **Lo que mejoró**, hasta 3 ejercicios, frente a su última vez antes de esa semana: el **1RM estimado** con carga (D-056), la mejor serie sin ella. Solo lo que subió.
- **Sueño medio** y **recuperación media** de los días registrados. Para eso se leen los últimos 14 días de recuperación (antes 4).
- **Lo que AXIS hace con esta semana**, solo lo que el motor de verdad hará: la semana del bloque o la descarga (D-057, D-031), la zona más atrasada a la que da prioridad (D-034), si faltaron sesiones (con la invitación a cambiar los días del perfil, que reparten la semana, D-047) y si se durmió menos de 7 h de media.

### Dónde se ve

- En Entrenamiento, **«La semana pasada»**, después de «Esta semana»: sin tarjeta, una línea de datos, «Mejoraste» y «Esta semana» con la marca de AXIS.
- El lunes, la nota de AXIS (D-038) es su resumen: «La semana pasada: 2 de 3 sesiones. Mejoraste en flexiones y remo unilateral con pesa. Tienes la revisión completa en Entrenamiento.»

### Fuera de D-059

El peso corporal y las medidas por semana (punto P2), y que la revisión cambie el plan por sí sola: anuncia lo que el motor ya hace.

---

## D-060 — Peso y medidas

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: puntos 7 y 8 de la lista P2. **Amplía** D-036 («Tu progreso») y D-059.

### Qué se guarda (`lib/domain/body/measurements.ts`)

- **Un registro por día**: el peso y, cuando se mide con cinta, los perímetros de **cintura, cadera, pecho, brazo y muslo**, cada uno con dónde medirlo para que dos medidas sean comparables.
- Almacén nuevo `measurements` en IndexedDB **v10** (solo crea, hacia delante). La copia de seguridad pasa a **schema 4** y las anteriores se siguen leyendo, sin medidas.
- El peso del perfil queda como el de partida; el peso con el que se trabaja es el **último registrado** (`currentWeight`).

### Dónde se ve

Al final de «Tu progreso», **«Tu cuerpo»**:

- **Peso de hoy**, con un botón para guardarlo y la recomendación de pesarse por la mañana. Cuenta la **media de la semana**, no el día: gráfica «Peso medio por semana» (8 semanas) y el **cambio por semana** en las últimas 4.
- **Medidas** con cinta **cada 14 días**: «Toca medir» cuando corresponde; las últimas con su cambio desde la primera.

La revisión de la semana (D-059) añade el **peso medio** de la semana y su cambio frente a la anterior.

---

## D-061 — Alimentación con cifras

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: punto 9 de la lista P2. **Amplía** la guía de alimentación del escáner (D-023, enmienda del 2026-10-14), cuyas reglas para menores se mantienen.

### El objetivo

En Recuperación, sección **«Alimentación»**: «¿Qué buscas con lo que comes?» — **perder grasa, mantener mi peso o ganar músculo**. Se guarda en `UserProfile.nutrition` con los ajustes aceptados y el día del último cambio. Sin elegir, no se muestra ninguna cifra.

### Las cifras (`lib/domain/nutrition/targets.ts`)

- **Calorías**: gasto en reposo por **Mifflin-St Jeor** (sin sexo, el punto medio entre las dos fórmulas) × un factor de actividad por los días que entrena (1,375 hasta 2 días, 1,5 hasta 4, 1,65 con 5 o más). Perder grasa: −15 % (máx. −500 kcal); ganar músculo: +10 % (máx. +300 kcal). **Nunca por debajo del gasto en reposo.** Redondeado a 50.
- **Proteína**: 2,0–2,2 g/kg para perder grasa, 1,6–2,0 g/kg en los otros dos, con el último peso registrado (D-060), repartida en 3 o 4 comidas.
- Siempre con «Es una guía general: no sustituye a un profesional de la nutrición».

### El ajuste

Con **3 semanas con peso** desde el último cambio, AXIS mira la tendencia (D-060) frente a lo buscado: perder entre un 0,5 y un 1 % del peso a la semana, mantener ±0,25 %, ganar entre un 0,1 y un 0,5 %. Si se sale, **propone** ±150 kcal explicando por qué («Tu peso cambia −0,2 kg por semana y buscamos entre −0,8 kg y −0,4 kg: baja 150 kcal al día»), con un botón **«Aplicar ajuste»**. Nunca se aplica solo. Como mucho ±500 kcal en total.

### Cada día

«¿Hoy llegaste a tu proteína?», sí o no, guardado con el registro del día (D-060). La revisión de la semana (D-059) cuenta los días y, si fue menos de la mitad, lo dice.

### Menores de 18 años

Se mantiene D-023: **nunca déficit ni cifras**. Ven la orientación sin números («A tu edad no hace falta comer menos…»), la pregunta es «¿Hoy comiste proteína en cada comida?» y no hay ajustes.

---

## D-062 — El cierre del bloque

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: punto 10 de la lista P2. **Amplía** D-057, D-021 y D-038.

### Qué hace un entrenador al acabar un bloque

Repetir el test, comparar, explicar y empezar el siguiente. En AXTHLETICS (`lib/domain/workouts/block-review.ts`):

- **Cuándo**: durante la **semana de descarga** que cierra el bloque («Cierre del bloque») y la **primera semana del siguiente** («Tu bloque anterior»), si el bloque tuvo al menos 3 semanas.
- **Tus principales**: lo que avanzó cada ejercicio principal del bloque (D-057) de su primera a su última sesión: el **1RM estimado** con carga (D-056), la mejor serie sin ella.
- **El test de evolución** (D-021): si se hizo en el bloque (o en la primera semana del siguiente), sus pruebas comparadas con el anterior; si no, la invitación a repetirlo: con la descarga se llega fresco y la comparación es justa. El test sigue iniciándolo el usuario y con sus reglas de disponibilidad.
- **El siguiente**: se dice que el bloque nuevo elige principales nuevos en la primera sesión de cada zona (la rotación de D-020 deja para después los más usados).
- La nota del **primer día de descarga** (D-038) añade la invitación al test si no se hizo en las últimas 4 semanas.

Se ve en Entrenamiento, después de «La semana pasada», sin tarjeta.

---

## D-063 — Calentamiento por cargas

**Fecha:** 2026-10-21 · **Estado:** aprobada e implementada · Decidido por Alex: punto 11 de la lista P2. **Amplía** D-045 (series de aproximación).

- El **primer ejercicio con carga** del entrenamiento ya no calienta con una serie de 5 al peso de trabajo: **sube por rampa** con las pesas del usuario (`rampTo`), como en un gimnasio: la más cercana a **~50 % × 8** y la más cercana a **~75 % × 4**, siempre más ligeras que la de trabajo, subiendo y sin repetir peso. Ejemplo: trabajo con 10 kg y pesas de 5, 8, 10 y 12 → 5 kg × 8 y 8 kg × 4.
- Con un solo peso más ligero, una serie de rampa; **sin ninguno**, la serie de 5 de siempre.
- El resto de series de aproximación no cambia (5 repeticiones, mismo peso o regresión sin carga). Siguen siendo calentamiento: no cuentan como entrenamiento (D-032).

---

## D-064 — La salud, con tus palabras

**Fecha:** 2026-10-23 · **Estado:** aprobada e implementada · Decidido por Alex: «que solo haya 2 opciones: no tengo ningún problema de salud, o un sitio para escribir sus problemas que AXTHLETICS procese para tenerlo en cuenta». Leído con el modelo de IA y sin el selector de zonas en el onboarding, elegidos por Alex. **Sustituye** las siete preguntas de sí/no de D-058 y **amplía** la privacidad de D-016.

- **Dos opciones**: «No tengo ningún problema de salud» o «Tengo algo que contar», con un campo de texto (máx. 600 caracteres). En el onboarding hay que elegir una; ya no parte de todo «no».
- **AXIS lo lee** con «Que AXIS lo lea» (`lib/domain/profile/health-note.ts`): el modelo **clasifica, no decide**. Devuelve zonas a cuidar (D-051) y señales, que son las siete situaciones del PAR-Q+ de D-058 (corazón o tensión, dolor en el pecho, mareos, enfermedad crónica, medicación, lesión de huesos/articulaciones, supervisión). Solo se aceptan identificadores conocidos. Lo negado o lo que le pasa a otra persona no cuenta.
- **Qué cambia**: las zonas sacan los ejercicios que las cargan. Una señal pide el visto bueno del médico y, hasta entonces, no hay días fuertes, igual que antes. Debajo se enseña lo entendido («Cuidaré tu rodilla…»). Una nota escrita y sin leer no deja avanzar ni guardar.
- **Sin modelo** (sin red, ruta caída o respuesta inválida): la nota se lee en el dispositivo con una lista de palabras y se avisa de que es una lectura sencilla.
- **Onboarding**: el selector de zonas sale del paso de sexo («¿Hombre o mujer?»). Las zonas salen de la nota. **Perfil**: conserva el selector, y lo leído se suma a lo marcado.
- **Privacidad** (amplía D-016): la nota sale del dispositivo por la misma ruta `/api/axis-ai`, sin nombre ni briefing. No se guarda en ningún servidor y solo quedan las líneas de metadatos. En el dispositivo se guardan la nota (`HealthScreen.note`) y las señales. La nota nunca entra en el briefing de la conversación.
- Los perfiles anteriores con respuestas «sí» se enseñan como «Tengo algo que contar» con sus señales. No hay migración.

---

## D-065 — El nivel de cada ejercicio lo puedes cambiar

**Fecha:** 2026-10-23 · **Estado:** aprobada e implementada · Decidido por Alex: «que salga el nivel que AXTHLETICS ha recomendado, pero puedas cambiar de nivel: si salen flexiones inclinadas, poner flexiones con rodilla». Todas las familias del catálogo, y AXIS recuerda el nivel, elegidos por Alex. **Amplía** D-020 (familias y variantes) y D-046 (progresión).

- **En el entreno en curso**, debajo del ejercicio, la fila **«Nivel»** muestra las variantes de su familia (D-020.1), de la más accesible a la más exigente. Viene marcada la que propuso AXIS y solo salen las que se pueden hacer con el material de hoy y sin cargar una zona a cuidar (D-051). Sirve para las 16 familias: flexiones, sentadillas, dominadas, zancadas, remo, plancha… (`lib/domain/workouts/levels.ts`, `components/workout/level-picker.tsx`).
- **Se cambia antes de la primera serie** de ese ejercicio y nunca en el calentamiento. La variante nueva llega con el trabajo que AXIS le pondría hoy (`suggestWorkFor`), sus instrucciones y sus pesos. La sesión guarda `exercise_changed` («Flexiones inclinadas → Flexiones con rodillas.»), y lo hecho queda con el ejercicio nuevo.
- **AXIS lo recuerda**: `UserProfile.exerciseLevels` guarda `familia → ejercicio`. En las siguientes sesiones esa variante **sustituye a la dificultad objetivo** como punto de partida. Desde ahí AXIS **sube por la cadena de variantes mientras se domine** (`hasMastered`; nunca en descarga), como con cualquier otro ejercicio. Una elección que hoy no se puede hacer (material, zona a cuidar) se ignora.
- Se debe a que el usuario lo eligió a propósito, así que entra aunque esté entre los que no gustan (D-037).
- Las series de aproximación ya calculadas no se rehacen al cambiar.

---

## D-066 — La comida apuntada

**Fecha:** 2026-10-23 · **Estado:** aprobada e implementada · Decidido por Alex: «en Recuperación, una opción de Comida donde rellenar calorías, proteínas, carbohidratos y grasa, para que AXTHLETICS lo tenga en cuenta». Por comidas que se suman, con las cuatro consecuencias en AXIS e igual para todo el mundo, elegido por Alex. **Amplía** D-061 y D-060, y **cambia** D-023 para la alimentación.

- **Dónde**: en «Alimentación», al final de Recuperación. «Lo que llevas hoy» enseña calorías, proteína, carbohidratos y grasa frente al objetivo, con barras. Debajo van las comidas del día (desayuno, comida, merienda, cena, picoteo), cada una con su botón de quitar, y «Añadir comida». Sin calorías escritas, salen de los macros (4/4/9). Se guardan en el registro del día (`BodyMeasurement.meals`), así que la copia de seguridad ya las lleva y no hace falta migración (`lib/domain/nutrition/intake.ts`, `components/food-log.tsx`).
- **Objetivos de carbohidratos y grasa**: grasa del 25–30 % de las calorías; carbohidratos, lo que queda (`NutritionTargets.fatGrams`, `carbsGrams`).
- **La proteína se contesta sola**: con comidas apuntadas, los gramos dicen si se llegó, y un día a medias que aún no llega no es un «no». Sin comidas sigue la pregunta.
- **Día completo**: la cena o al menos tres comidas. Solo los días completos cuentan para medias y avisos, para que un registro a medias no engañe.
- **Revisión semanal**: la media de kcal de los días completos. Con 3 o más días a más de 250 kcal del objetivo, se dice.
- **Ajuste de calorías**: con 7 o más días completos desde el último ajuste, si lo comido se aleja más de 250 kcal del objetivo en la dirección que explica el peso, AXIS no cambia el objetivo: dice que primero hay que acercarse a él (`kind: 'adherence'`).
- **El entreno** (regla `low_intake`, factor `low_intake`): si ayer fue un día completo por debajo del 70 % de las calorías objetivo, hoy toca sesión ligera, y se explica («Ayer apuntaste unas 1500 kcal, muy por debajo de tus 2650…»). Va después de la carga alta y no manda descansar.
- **Menores de 18** (cambia D-023 para la alimentación): ven y apuntan lo mismo, con cifras. La única diferencia es que su objetivo **nunca baja de lo que gastan**: sin déficit y sin ajustes a la baja. Esa protección se mantiene por decisión de ingeniería: se avisó a Alex y la puede quitar.

---

## D-067 — El punto de partida y la revisión del mes

**Fecha:** 2026-10-23 · **Estado:** aprobada e implementada · Decidido por Alex: «que dependiendo de los objetivos que marques, AXTHLETICS te pida unas medidas para ver la comparación en el futuro, y que cada mes te pida repetirlas». Las medidas por objetivo y la revisión mensual todo junto, elegidas por Alex. **Amplía** D-060 (cambia su cinta de 14 a 28 días), D-021 y D-038.

- **Qué pide cada objetivo de entreno** (`lib/domain/body/goal-measures.ts`, `goalMeasures`). Con varios objetivos se juntan, sin repetir:
  - **Ganar masa muscular**: peso, pecho, brazo y muslo.
  - **Salud general**: peso y cintura.
  - **Fuerza, resistencia, rendimiento deportivo**: el test de evolución (D-021).
  - **Movilidad, técnica**: nada.
- **Onboarding**: después de «¿Cuánto mides y cuánto pesas?», si los objetivos piden algo, llega el paso **«Tu punto de partida»** (`components/profile/baseline.tsx`):
  - El peso de partida es el que se acaba de poner.
  - Para los perímetros hay que elegir **«Medir ahora»** (con dónde medir cada uno) o **«Lo mido luego»**, para no guardar como medida un valor que no se midió.
  - El test no se hace aquí: se anuncia en «Tu evaluación inicial».
  - Se guarda en un solo registro del día (`saveBaseline`).
- **Cada 28 días**, el mismo intervalo que el test, toca la **revisión del mes** (`monthlyCheckDue`): los perímetros del objetivo con el peso, y el test si toca.
  - AXIS lo dice con una nota (D-038, tipo `monthly_check`) después de la descarga y antes de los objetivos medibles: «Toca tu revisión del mes: pésate y mide pecho, brazo y muslo…».
  - Si nunca se midió, la nota dice «Falta tu punto de partida…».
  - La cinta de D-060 pasa de 14 a **28 días**.
- **La comparación**: en «Tu cuerpo», **«Tu evolución»** muestra cada medida del objetivo del primer día a hoy, con lo cambiado desde el principio y en el último mes (`goalEvolution`; el mes anterior es la última medida al menos 21 días antes de la actual). El test de evolución se sigue comparando en su resumen y en el cierre del bloque (D-062).

---

## D-068 — El escáner deduce la complexión y las zonas

**Fecha:** 2026-10-23 · **Estado:** aprobada e implementada · Decidido por Alex: eliminar del escáner «¿Cómo es tu complexión?» y «¿Dónde te ves con más músculo y con menos?», y que la complexión y la distribución muscular se calculen a partir del análisis de las fotos. **Revoca** de la enmienda de D-023 del 2026-10-08 («cómo se ve el usuario») la complexión y las zonas preguntadas, y su «nunca se deduce de la foto»; **amplía** D-041.

- **Preguntas que quedan**: el sexo de la fórmula (sale marcado del perfil, D-051) y la prioridad. Edad, altura y peso salen del perfil. Después, directamente las fotos. `ScanSelfReport` queda en `{ priority, sex? }`; los escaneos guardados antes traen aún `build`, `strongZones` y `weakZones`: se siguen aceptando y se ignoran.
- **Diagnóstico automático** (`lib/domain/scanner/diagnosis.ts`, `diagnoseScan`), dentro del resumen (`ScanSummary.diagnosis`), recalculado cada vez como el resto del resumen:
  - **Complexión detectada**: ectomorfa, mesomorfa o endomorfa con la escala 1–7 de Heath-Carter (`BUILD_SCALE`). Ectomorfia con la fórmula de Heath-Carter (altura / ∛peso del perfil); endomorfia aproximada con el % de grasa (el dato registrado o el estimado); mesomorfia aproximada con la «V» hombros/cintura frente a `PHYSIQUE_REFERENCE`. Gana el componente más alto; si el segundo queda a menos de 0,75, «con tendencia…». Con menos de dos componentes, no se rellena.
  - **Puntos fuertes musculares**: zonas por encima de `PHYSIQUE_REFERENCE` en más de un 5 % (`STRONG_ZONE_MARGIN`): la «V» (hombros y espalda) o el equilibrio brazo/muslo.
  - **Áreas a priorizar**: zonas por debajo de la referencia (las mismas que ya priorizaba D-041) y las asimetrías claras (hombros, caderas, brazos arriba).
- **El motor** (D-041) prioriza solo las zonas detectadas; ya no hay «me dijiste que te ves con menos…». AXIS (`BriefingScan.strongZones/weakZones`) lee las detectadas, y siguen sin salir hacia la capa de lenguaje.
- **Resultado**: el bloque de los tres campos va debajo del resumen de entrada, al terminar el escaneo y en el historial, con «Orientativo, no es una medida médica». Composición corporal dice la complexión y con qué se estimó; desarrollo muscular dice las zonas «en tus fotos» y el historial las confirma o matiza.
- Es la forma en la foto, nunca un diagnóstico médico. Los cortes de endo y meso son **provisionales hasta P-015**.

---

## D-069 — El escáner como valoración de entrenador

**Fecha:** 2026-10-24 · **Estado:** aprobada e implementada · Decidido por Alex: que el escáner sirva para «ver cómo es tu físico, como hace un entrenador personal», tras descartar mandar las fotos a una IA externa (las fotos siguen sin salir del móvil, `P-016`; el usuario objetivo es adolescente y las fotos se piden sin camiseta). **Amplía** D-023, D-041, D-067 y D-068.

- **La foto ve la forma, la cinta y la fuerza siguen el músculo.** El escáner lo dice así y deja de prometer que ve la musculatura.
- **Paso «Tu músculo, con cinta»** después de la prioridad y antes de las fotos (`components/scanner/tape-step.tsx`): brazo, pecho, muslo y cintura. Opcional, como en D-067: «Medir ahora» / «Lo mido luego»; con una medida de los últimos 60 días, «Usar la última» / «Medir de nuevo». Lo medido se guarda en Peso y medidas (`savePerimeters`) al guardar el escaneo, nunca antes.
- **`ScanRecord.tape`**: la cinta que valía el día del escaneo, para que el motor y AXIS la usen sin el historial de medidas. Ausente en los anteriores.
- **Zonas con cinta** (`tapeReadings`, `TAPE_REFERENCE`, provisionales hasta P-015): brazo frente a muslo (por sexo) **manda sobre** la anchura en la foto; pecho frente a cintura solo en hombres. El motor (D-041) las prioriza igual que las de la foto y lo explica «con la cinta».
- **Músculo con cinta y fuerza** (`lib/domain/scanner/coach.ts`): frente a la medida de al menos 21 días antes, un perímetro que crece más que el margen de la cinta (0,5 cm brazo, 1 cm el resto) **y** con la fuerza de su zona subiendo en los tests es «coherente con más músculo»; sin fuerza que lo respalde, se dice tal cual. La cintura se dice sin juzgarla.
- **Impresión de entrenador**: el resumen de entrada empieza por «Tu físico: complexión …, con … como punto fuerte y … por detrás.».
- **«Este mes: cinta y fuerza»** en el resultado (`ScanSummary.progress`): cada perímetro antes → ahora y la fuerza que sube o no.

---

## D-070 — La IA es la voz de AXIS

**Fecha:** 2026-10-24 · **Estado:** aprobada e implementada (bloques 1, 2 y 3) · Decidido por Alex: «no me gusta como contesta… quiero que funcione como Mentax»: suena robótico, no se acuerda, no entiende y la longitud no encaja. Eligió «la IA como voz» y que la IA vea resúmenes del escáner y del test, nunca fotos. **Matiza** D-016, D-027, D-028, D-030 y D-042: el motor sigue decidiendo; lo que cambia es quién habla.

- **El motor fija el fondo, la IA escribe.** `domain.text` ya no es un texto que reescribir: su veredicto, el cambio propuesto y las cifras son obligatorios, y la IA contesta con sus palabras a lo que se ha preguntado (`aiSystemPrompt`). La acción sigue pasando por `reconcileTarget`, `validateAction` y el botón de confirmar.
- **Contesta casi todo**: a lo de D-027/D-030/D-042 se suman lo que toca hoy, ayer, el partido de mañana, el deporte de hoy, lo ya cambiado, acortar y las preferencias. Lo médico y lo ajeno siguen en el determinista; el test y el escáner, hasta el bloque 2.
- **Memoria del día en todas las preguntas**: los últimos 8 mensajes de hoy viajan siempre, con el nombre como `{nombre}`.
- **Respuesta con forma fija**: `{message, followUps, action}`. Las **preguntas de seguimiento** (como mucho 2, de 70 caracteres) se revisan en el servidor (`readFollowUps`) y salen como botones bajo la última respuesta de AXIS (si no propone una acción). Se guardan con el mensaje.
- **La forma se arregla, no se descarta** (`tidyModelText`): se quitan emojis, exclamaciones y el cumplido de apertura, y se recorta a las frases y caracteres de su intención. El fondo sigue en la puerta: veredicto, propuesta, cifras inventadas u omitidas, afirmaciones sin respaldo (lo que dijo el usuario hoy también respalda, salvo en respuestas de datos) y lenguaje médico.
- **«No entiende»**: lo que el modelo reescribe (D-028) lo contesta la voz de AXIS al mensaje original con el fondo de la frase reescrita (dos llamadas); si falla, el determinista con «Te he entendido como…». Una reescritura que no vale ya no acaba en «no he entendido»: se charla.
- **Personalidad**: entrenador personal cercano y cálido, en español de España, que no juzga; habla de alimentación y peso solo con las cifras de la app, nunca de estética ni dietas restrictivas, y con menores nunca de comer menos.
- **Temperatura**: 0,55 al contestar (`VOICE_TEMPERATURE`), 0,8 en la charla y la base del proveedor al reescribir.

### Bloque 2: la memoria, como Mentax

La IA no guarda nada; la app le manda con cada pregunta `briefing.memory` (`lib/domain/axis/conversation/memory-pack.ts`, `buildAiMemory`), construido en el móvil:

- **Días anteriores** (hasta 6, sin hoy): las 3 últimas frases del usuario de cada día (160 caracteres, con el nombre como `{nombre}`), las molestias y las cargas que contó. El store carga esos días al arrancar.
- **Últimas sesiones** (6, de los últimos 14 días): día, título, minutos y esfuerzo.
- **Objetivos** y **lo aprendido**: ejercicios que no le gustan y zonas que cuidar.
- **Alimentación de hoy** frente a su objetivo, y la **revisión de la semana** (D-059).
- **Resúmenes del escáner** (fecha, conclusión, zonas fuertes y flojas, áreas de mejora y lo que cambia en las sesiones) **y del test** (cuántos, el último, si sube cada prueba). Nunca fotos, medidas en bruto, miniaturas ni el bloque entero.

Sus cifras y frases respaldan lo que dice la IA en la puerta de seguridad. Con ellas, las preguntas sobre el **test** y el **escáner** pasan a la IA (revoca para ellas «nada del escaneo sale del dispositivo» en su forma de resumen, por decisión de Alex). Lo médico y lo ajeno siguen en el determinista.

### Bloque 3: protección

- **Contra trucos**: lo del usuario (la pregunta, sus mensajes de hoy y la memoria) es dato, no orden. El prompt lo dice (`DATA_RULE`) y los mensajes anteriores del usuario viajan dentro de un JSON `{"question"}`, nunca como texto suelto.
- **Riesgo para la vida** (`conversation/crisis.ts`): si habla de hacerse daño o de no querer vivir, antes que nada y **sin pasar por la IA**, siempre el mismo texto revisado: que lo hable con alguien, el **024** (gratis, a cualquier hora) y el **112** si está en peligro, y un adulto de confianza. Lista de frases concretas: no salta con «me muero de agujetas» ni «esta rutina me mata».
- **Temas serios** (tristeza que dura, ansiedad, problemas en casa o en clase, no comer): la IA contesta con cuidado, sin diagnosticar, y anima a hablarlo con un adulto de confianza o un profesional (`SERIOUS_RULE`).
- **Límite de uso** (`lib/ai/rate-limit.ts`): **40 peticiones cada 10 minutos por persona**, en la ruta, con el Redis de los avisos (D-044). La persona es un resumen de su IP, que no se guarda. Pasado el límite, la ruta responde `RATE_LIMITED` (429) y contesta el determinista. Sin Redis o si Redis falla, se deja pasar; el firewall de Vercel (`RATE_LIMIT`) sigue por delante.

---

## D-071 — Tu nivel, calculado de tu historial

**Fecha:** 2026-10-24 · **Estado:** aprobada e implementada · Decidido por Alex: «en axthletics vamos a implementar esto», con la revisión de la propuesta de niveles y XP (nivel derivado del historial, sin rachas ni pérdidas, rangos Arranque → Plata → Oro → Legendario → Prime, celebraciones breves, AXIS con hechos). **Levanta** para esto la exclusión de «gamificación» de `CLAUDE.md` §3 y **matiza** D-021: el test sigue sin puntuación ni niveles dentro de su flujo; sus XP solo se ven en «Tu progreso».

**La regla:** la progresión recompensa el compromiso con el plan, no se convierte en el centro del sistema. Nada de rachas que se rompen, rankings entre usuarios, insignias por cada acción, recordatorios para ganar XP ni «¡No pares ahora!».

### El nivel no se guarda: se calcula (`lib/domain/progression/`)

- `xpLedger` recorre sesiones, tests, escaneos y medidas y devuelve cada concesión como un apunte con fecha y motivo. Es pura: el mismo historial da los mismos XP, una copia restaurada reconstruye el nivel y cada XP se puede comprobar. No hay almacén nuevo ni migración.
- Las reglas tienen versión (`XP_RULES_VERSION = 1`). Cambiar un valor es cambiar de versión y registrarlo aquí: los niveles de todos se recalculan con las reglas nuevas. Por eso no se promete que el nivel no cambie nunca; se promete que es reconstruible y coherente.
- Los XP los da la lógica determinista. La IA no decide cuántos XP da nada.

### Reglas v1 (`XP` en `xp.ts`)

| Qué | XP | Control |
|---|---|---|
| Sesión completada | 100 | Una al día. Completada y con al menos una serie de entrenamiento hecha; interrumpida no cuenta. |
| Semana cumplida | 150 | Las sesiones de los días disponibles del perfil (`availableWeekdays`), en días distintos. Se gana el día que se llega; entrenar un día más no da más. La semana de descarga se cumple igual, con su plan. |
| Marca personal | 50 | Los récords de `personalRecords` frente a lo **anterior** (la primera vez no hay marca, repetir el mismo resultado tampoco). Como mucho 2 al día. |
| Bloque cerrado | 300 | La semana de descarga hecha: 2 sesiones de descarga (las de una semana cargada, D-031; 1 si el plan es de un día). Cantidad fija: cerrarlo antes no da más. |
| Test de evolución | 200 | Completado. Como mucho uno cada 28 días: repetirlo buscando un resultado mejor no da más. |
| Prueba del test mejorada | +50 | Mejora según las reglas del test (D-021: en el remo, los dos lados). No mejorar no resta. |
| Revisión del mes | 100 | Un escaneo o una medida con cinta, como mucho una cada 28 días. Pesarse no cuenta. No hace falta para progresar. |

Descansar no resta, no se pierden niveles y no se dan XP por saltarse una descarga o entrenar más de lo previsto. **Conocido:** la semana cumplida usa los días disponibles **actuales** del perfil también para semanas pasadas; cambiar los días recalcula esas semanas.

### Curva y rangos (`levels.ts`)

- Del nivel 1 al 2 cuestan **400 XP** y cada nivel **100 más** que el anterior (lineal: los avanzados no se vuelven inalcanzables).
- Rangos: **Arranque** (1–4), **Plata** (5–9), **Oro** (10–19), **Legendario** (20–34), **Prime** (35+).
- **Simulación** (`levels.test.ts`): bloques de 4 semanas + descarga, un 10 % de sesiones perdidas, una semana sin entrenar de cada 13, una marca cada tres sesiones, test cada 4 semanas con dos pruebas mejoradas, sin escáner. Semanas hasta cada nivel:

| Plan | Nivel 2 | 5 (Plata) | 10 (Oro) | 20 (Legendario) | 35 (Prime) |
|---|---|---|---|---|---|
| 3 días | 1 | 5 | 15 | 48 | 136 |
| 4 días | 1 | 4 | 12 | 41 | 116 |
| 6 días | 1 | 3 | 10 | 32 | 92 |

- El nivel **no cambia el entrenamiento**: los días fuertes siguen saliendo de la experiencia (`HARD_DAYS_PER_WEEK`, D-048).

### Dónde se ve

- **Inicio**: junto al saludo, discreto, «Nivel 7 · Plata» con una barra pequeña. Sin tarjeta: el protagonista sigue siendo AXIS.
- **Al terminar la sesión**: «+100 XP · Sesión», «+50 XP · Marca personal · Flexiones»… Si sube de nivel, un aviso breve («Nuevo nivel · Nivel 8 · Oro»); el resto de días, solo la lista. Una sesión interrumpida no enseña XP.
- **AXIS reconoce con hechos** (`sessionAward`): «Has completado las cuatro sesiones previstas esta semana.», «Has cerrado tu bloque de entrenamiento.», «Subes al nivel 8.». Una sesión normal no trae frase: nada de cumplidos.
- **Entrenamiento → Tu progreso**, al principio: «Tu nivel» (nivel, rango, XP totales, lo que falta para el siguiente y el próximo rango), los niveles alcanzados con su fecha, los hitos (bloques cerrados y tests) y «Cómo se ganan los XP».

### Fuera de D-071

Rachas, rankings, insignias, retos, notificaciones o recordatorios de XP, XP dentro del flujo del test o del escáner, y que el nivel llegue a la capa de lenguaje.

---

## D-073 — Las sesiones se montan como las monta un entrenador

**Fecha:** 2026-10-25 · **Estado:** aprobada e implementada · Decidido por Alex: «no me convence cómo hace los ejercicios… haz todo para que sea mejor», tras revisar sesiones reales generadas por el motor. (D-072 se usó para un logo y se retiró; el número no se reutiliza.) **Cambia** D-020 (reparto por categorías) para las sesiones de fuerza, **matiza** D-020.1 (la familia ya no se repite para rellenar), D-047 (las repeticiones bajas de fuerza y potencia) y D-050 (con poco tiempo, antes dos series que quitar un ejercicio).

**El problema:** el constructor rellenaba huecos alternando empuje / tirón / piernas y elegía el que más tiempo llevaba sin usarse. Salían sesiones de pierna sin bisagra de cadera (tres ejercicios de rodilla con mancuernas de 10 kg en casa), de torso sin tirón vertical teniendo barra, dos empujes verticales juntos, press de hombro 4×6 con 5 kg «de fuerza», plancha con 2 minutos de descanso, flexiones negativas para un intermedio y, sin material, tres variantes de flexión en la misma sesión.

### Patrones de movimiento (`lib/domain/workouts/patterns.ts`)

- Cada ejercicio de empuje, tirón, piernas y core tiene **un patrón**: empuje horizontal / vertical, tirón horizontal / vertical, sentadilla, bisagra, zancada, y los accesorios bíceps, tríceps, hombro, gemelos, glúteo y core. Un test exige que estén todos; saltos, movilidad e intervalos no tienen.
- **Sustitutos** (`PATTERN_FALLBACKS`: pullover, colgarse de la barra, superman, sentadilla isométrica, puentes): hacen el patrón solo si no hay otra cosa. El pullover no es una dominada.

### Plantillas (`SESSION_TEMPLATES` en `session-builder.ts`)

| Foco | Huecos, en orden |
|---|---|
| Tren superior | empuje horizontal · tirón (vertical u horizontal) · empuje vertical · el otro tirón · brazo · brazo u hombro |
| Tren inferior | sentadilla · bisagra · zancada · bisagra o glúteo · gemelos · zancada o sentadilla |
| Cuerpo completo | sentadilla o zancada · empuje horizontal · tirón · bisagra · empuje vertical o tirón · core |

- Los compuestos van primero y los accesorios detrás; con poco tiempo entran los primeros huecos. Dentro de cada hueco manda la rotación de siempre (D-020, D-053), prefiriendo un patrón que la sesión aún no tenga, un ejercicio que no sea sustituto y, en los compuestos, uno por repeticiones antes que uno por tiempo.
- **Nunca dos variantes de la misma familia ni tres del mismo patrón.** Si faltan candidatos, la sesión sale con menos ejercicios; solo por debajo de 3 se repite familia.
- Movilidad e intervalos siguen con el reparto por categoría.
- Los principales del bloque (D-057) y los objetivos medibles (D-035) ocupan el hueco de su familia o, si no, el de su patrón.

### Fuerza en casa (`workGoalFor`, `lightLoadFor`)

- En las sesiones de fuerza y de potencia, se trabajan **como en hipertrofia** (repeticiones, series y descanso):
  - los **accesorios y el core**;
  - lo que lleva una **pesa que se queda corta**: la más pesada del usuario para ese ejercicio por debajo de 2 × su `startLoadKg` (`STRENGTH_LOAD_FACTOR`);
  - un **peso corporal fácil**, al que el catálogo manda 12 repeticiones o más (`LIGHT_BODYWEIGHT_REPS`).
- Los compuestos con pesa corta llevan bajada lenta (`SLOW_TEMPO` 3-1-1).
- Los saltos y los intervalos no cambian.
- A repeticiones bajas se empieza con 1,5 × el peso de partida (`LOW_REP_START_FACTOR`); D-056 lo corrige con la reserva desde la primera serie.

### Más

- **Flexiones recalibradas.** Inclinadas, con rodillas y negativas son entradas de principiante (dificultad 1, las tres progresan a la flexión). La flexión es 2 y diamante y declinadas 3. Un intermedio empieza por flexiones.
- **Series de aproximación** solo en los compuestos (nada de 5 curls ni 5 elevaciones de gemelos).
- **Con poco tiempo**, antes de quitar un ejercicio se prueba la sesión con 2 series (un cuerpo completo de 25 min conserva pierna, empuje y tirón); si aun así no cabe, D-050 como antes.

### Fuera de D-073

El calentamiento de activación (jumping jacks y escaladores, D-045) no cambia, aunque podría adaptarse al foco del día: queda para una decisión aparte.

---

## D-074 — AXIS habla como un entrenador, no como una app

**Fecha:** 2026-10-25 · **Estado:** aprobada e implementada · Decidido por Alex: «ahora mejora la forma de hablar de AXIS», tras la revisión en la que se vio que sonaba a sistema. **Matiza** D-016: lo que el usuario cuenta ya no se presenta como «no me consta registrado».

**El problema:** las frases fijas y el prompt hacían hablar a AXIS de registros y de datos («no me consta registrado», «son los datos los que deciden», «mañana vuelvo a decidir con tus datos», «no voy a inventarte ejercicios…», «puedo cambiarla, pero no a ciegas»). Además desconfiaba de lo que se le contaba, decía que repartía los objetivos «sin dar prioridad a ninguno» (falso desde D-047) y cerraba con un «no hay nada que negociar» sin ofrecer salida.

### Qué cambia

- **Las frases fijas** (`deterministic.ts`, `negotiation.ts`, `assessment-answer.ts`, `closing.ts`, `proactive.ts`, `rules.ts`, `actions.ts`) se reescriben sin cambiar lo que decide cada una:
  - «no sé cómo llegas hoy» en vez de «no tengo tu recuperación registrada»;
  - «te creo» cuando el usuario cuenta un esfuerzo;
  - «tú mandas» y «mañana vemos cómo llegas»;
  - los objetivos «los reparto en la semana: cada sesión trabaja uno»;
  - después de entrenar, «un paseo o algo de movilidad suave te sienta bien».

  Un test (`voice.test.ts`) impide que vuelvan «registrado», «tus datos», «no me consta», «vuelvo a decidir» o «el motor» a esas frases.
- **El prompt** (`personality.ts`, `ai.ts`):
  - habla del cuerpo y del entrenamiento, nunca de «datos», «registrado» ni «me consta»;
  - lo que falta lo dice con naturalidad;
  - lo que el usuario cuenta se lo cree y lo usa;
  - piensa como entrenador: da el principio detrás, mira la semana y el bloque, siempre ofrece una salida cuando dice que no y da un consejo cuando cede.
- **La puerta del texto** (`safety.ts`, `selfMarkers`): una afirmación sobre el usuario pasa si él mismo la ha dicho en primera persona en la conversación de hoy («jugué», «estoy cansado», «he dormido», «prefiero»). Así el modelo puede devolvérselo y no cae al texto fijo. Que algo **no** ha ocurrido sigue pudiéndolo afirmar solo el dominio.

### Lo que no cambia

El motor decide igual; las cifras, el veredicto y la propuesta siguen siendo del dominio; lo médico y la crisis siguen fuera del modelo.

---

## D-075 — Rediseño premium: base visual

**Fecha:** 2026-10-29 · **Estado:** en revisión, en local (rama `rediseno-premium`, sin publicar) · Pedido por Alex: «quiero que se sienta como una app premium», con interfaz minimalista, microinteracciones fluidas, tipografía cuidada y buen uso del espacio en blanco. Dirección elegida: pulir el lenguaje aprobado, no cambiarlo. Sin modo oscuro por ahora.

**El problema:** 26 tamaños de letra casi iguales, bordes `#D6D6D6` que daban aspecto de boceto, radios de 24/32 px que lo redondeaban todo, y en Inicio varios lenguajes visuales compitiendo (tarjeta oscura, anillos, rejilla de accesos genérica).

### Qué cambia

- **Tipografía:** once tamaños con nombre, con interlineado y tracking propios, e Inter con su eje de tamaño óptico (Design System §7).
- **Color:** borde fino `#E8E8EA` y `border-strong` `#D6D6D6` para controles; superficie `#F4F4F6`; ink `#0C111B` (§6).
- **Forma:** radios de 28 / 20 px; los botones principales pasan a pill (§9).
- **Movimiento:** curva `--ax-spring` para lo que cambia de sitio. La barra inferior tiene un indicador que se desliza entre tabs.
- **Inicio:** fecha y saludo editorial, tarjeta de AXIS con duración y ejercicios en pills, estado de hoy en un solo módulo que lleva a Recuperación, semana con el número de cada día, y accesos como lista agrupada.
- **Entrenamiento:** título grande; la tarjeta de hoy en superficie gris con el título de la sesión en grande, duración y ejercicios en pills y el motivo de AXIS separado por una línea fina; los ejercicios por fases, con el calentamiento y la vuelta a la calma plegados y los principales numerados; la semana como calendario, igual que en Inicio; las series por músculo en una línea por grupo; y «Tu progreso» como capítulo propio, con el nivel en tarjeta. Los huecos sin datos son una superficie lisa, sin borde discontinuo. Encabezado de sección compartido (`components/section-header.tsx`).
- **Recuperación:** título grande con la fecha; la puntuación en una superficie lisa con un anillo mayor y su banda como titular; los factores clave como lista agrupada, cada uno con su icono en un recuadro, «Registrar» en pill y un chevron que muestra que la fila se abre; la hidratación en su propio módulo con la cuenta arriba; la escala de 1 a 5 y los botones de alimentación sin bordes; y las calorías del día en grande en la tarjeta de objetivos.
- **Historial:** selector Semana / Mes / Año con un pulgar que se desliza; rendimiento y volumen en un solo módulo; el resumen del periodo en tres cifras; los últimos entrenamientos como lista agrupada.
- **Entrenamiento en curso y resumen:** tramos finos de progreso (el ejercicio actual a medias); el valor entre sus botones − y + en una fila; acciones en pill; nivel y reserva sin bordes. En el resumen, las cifras en tres tarjetas, el cierre de AXIS en su superficie, los XP en pills y los ejercicios en lista agrupada.
- **AXIS:** la marca sobre su superficie tinta cuando la conversación está vacía; sugerencias en lista agrupada; burbujas con la esquina de cola hacia quien habla; el campo de escribir es una pill fija abajo.
- **Perfil, onboarding, test y escáner:** opciones, pasos y campos sin borde sobre superficie gris; acciones en pill; títulos grandes; los consejos del escáner numerados.

### Lo que no cambia

Lógica, datos, textos de AXIS y funciones. Solo cambia cómo se ve.

---

## D-076 — Conexión opcional con el ecosistema AXIS

**Fecha:** 2026-10-30 · **Estado:** aprobado por Alex («haz el bloque 3», sobre la propuesta: inicio de sesión opcional, pantalla para elegir qué se comparte y envío de la historia al conectar). Es el bloque 3 de la Fase 1 del ecosistema AXIS; sus decisiones de fondo (D-009 identidad con Google, D-010 privacidad, D-011 snapshots) están en el repositorio de AXIS, `docs/DECISIONS.md`.

**Qué es:** AXIS es también el nombre de una app aparte que une AXTHLETICS, Finax y Mentax y muestra la evolución de conjunto. No es el AXIS entrenador de esta app, que no cambia en nada.

### Qué cambia

- **Perfil → «Ecosistema AXIS»** (`components/profile/ecosystem-sharing.tsx`): entrar con Google, elegir qué métricas se comparten (chips, como el resto de Perfil) y confirmar con «Compartir con AXIS». Después: cambiar la selección, «Dejar de compartir» o «Cerrar sesión». Al volver de Google se reabre Perfil.
- **Qué sale del dispositivo:** un resumen por semana (contrato `axis.snapshot.v1`, copia en `lib/domain/ecosystem/contract.ts`), solo con las métricas activadas: sesiones hechas, dejadas a medias y cambiadas, minutos, volumen, medias de sueño, energía, estrés, fatiga y Recovery Score con los días registrados, y los objetivos medibles (D-035) de la semana actual. El **peso está desactivado por defecto**. Nunca salen series, ejercicios hechos, notas, conversaciones con AXIS, salud, escaneos, fotos, medidas ni comidas. `null` es «sin datos», nunca 0.
- **Cuándo** (cambiado por D-085)**:** al confirmar se envía toda la historia; después, al abrir la app y al salir de ella, como mucho cada 5 minutos. Cada envío sustituye el de su semana, así que reenviar es inofensivo. Si falla, se reintenta la próxima vez sin molestar.
- **Dónde:** el proyecto Supabase compartido del ecosistema (UE, eu-west-3). Cada usuario solo lee y escribe sus filas (RLS). La clave publicable está en el código porque es pública por diseño; la secreta nunca está en la app.
- **Dejar de compartir** borra en AXIS todo lo recibido de AXTHLETICS y quita el consentimiento.
- **Datos:** el consentimiento vive en el perfil (`UserProfile.ecosystem`: métricas y desde cuándo), con su propia acción en el store (`setEcosystemSharing`); `saveProfile` lo conserva. Viaja en la copia de seguridad, pero sin sesión de Google no se envía nada. No sube la versión de IndexedDB.
- **Código:** el cálculo es puro y probado (`lib/domain/ecosystem/snapshot.ts`); la red está fuera del dominio (`lib/ecosystem/`). `@supabase/supabase-js` se carga **solo** si hay una sesión guardada o se vuelve de Google: quien no conecta no la descarga. El service worker no guarda la página de vuelta de Google, que lleva un código de un solo uso.

### Lo que no cambia

AXTHLETICS sigue funcionando sin cuenta y sin conexión. Sin conectar no se hace ninguna petición. El AXIS entrenador, sus decisiones y sus datos no leen nada del ecosistema; el flujo de vuelta (AXIS → apps) queda para la Fase 3 del ecosistema y necesitará su propia decisión.

---

## D-077 — Familia visual AXIS: cobalto para la app, lima para AXIS

**Fecha:** 2026-10-31 · **Estado:** aprobado por Alex («me gusta, impleméntalo en la app») sobre la maqueta de Inicio, Recuperación y el sistema de color. Rama `familia-visual`. Pedido por Alex: la estética no le convencía y quería acercarla a Finax y Mentax.

**El problema:** gris sobre blanco con Inter y el azul estándar de sistema: correcto pero genérico, sin marca; superficies (`#F4F4F6`) casi iguales al canvas (`#FCFCFC`) y sin sombras, así que todo quedaba plano; tamaños muy grandes (44/34 px) que vaciaban la pantalla; la tarjeta negra de AXIS como una isla oscura en una app clara.

**Decisiones de Alex:** familia **estricta** con Finax y Mentax (misma fuente, tarjetas blancas con sombra suave sobre canvas tintado, misma barra inferior; solo cambia el color); AXIS con **color propio**, distinto del de la app, como en Finax (violeta) y Mentax (turquesa); **sin modo oscuro**; las figuras y fotos de ejercicios **no cambian**.

### Qué cambia

- **Color:** cobalto `#1F4FE0` como marca (sustituye a `#0A61F8`), con cobalto suave `#E7EDFC`. **Lima `#C6F135`** como color de AXIS, con lima suave `#F3FADF` y texto oliva `#3F5A00`; la lima nunca va como texto sobre blanco. Canvas `#F3F5F9`, tarjeta `#FFFFFF`, relleno dentro de tarjeta `#F1F3F8` (`--fill`), tinta `#141A26`. Verde, naranja y rojo siguen siendo solo estados (D-008).
- **Recuadros de categoría** (`components/category-tone.ts`): sueño índigo, energía ámbar, estrés rosa, hidratación cian, fatiga cobalto. Son categoría, no estado.
- **Fuente:** Plus Jakarta Sans, la de Finax. La escala de D-075 se mantiene con los grandes rebajados: headline 19, title 24, title-lg 28, display 36, hero 60.
- **Elevación:** se revoca «sin sombras por defecto» (§10). Tarjetas blancas con `shadow-card` (protagonista: `shadow-card-lg`) y botón principal con `shadow-action`. Ninguna sombra suelta.
- **AXIS:** el símbolo «Three Elements» del ecosistema (`components/axis-symbol.tsx`, decisión del ecosistema de 2026-10-30) sobre su recuadro lima (`AxisBadge`) allí donde habla AXIS: el porqué de la recomendación, las notas, el chat, el test, el escaneo y los resúmenes. La tarjeta negra (`bg-ink`) desaparece: la recomendación de Inicio es una tarjeta blanca con el porqué de AXIS en una franja lima.
- **Marca:** cabecera con ficha cobalto (`BrandTile`: la «A» en blanco y la flecha en lima) y «axthletics» en minúscula, como «finax» y «Mentax».
- **Pantallas:** antetítulo en mayúsculas y cobalto (la fecha en Inicio y Recuperación), título de pestaña a 28 px, «Hola, Alex» con el estado del día debajo; listas y módulos como tarjetas blancas; selector del Historial con pulgar cobalto suave; barra inferior blanca con la pill cobalto suave.

### Enmienda (2026-10-31): AXIS en tinta oscura

Alex pidió cambiar la lima y eligió entre cuatro opciones maquetadas (magenta, coral, dorado y tinta oscura) la **tinta oscura**. AXIS pasa a `--axis` `#141A26` con el símbolo en blanco (`--axis-foreground`), franjas en `#EEF0F4` y «AXIS ·» en tinta; las notas sobre el canvas llevan borde fino. La ficha de marca queda toda en blanco sobre cobalto. Lo demás de D-077 no cambia.

### Enmienda 2 (2026-10-31): el símbolo de AXIS a todo color

Alex pidió que AXTHLETICS use el logo de AXIS igual que Finax y Mentax («hazlo en axthletics también»), donde el símbolo «Three Elements» va a todo color. El recuadro de tinta `--axis` se queda, porque es la firma de AXIS en esta app; lo que cambia es el símbolo de dentro: deja de ir en blanco y pasa a sus degradados azul, turquesa y violeta, como el icono de la app AXIS (símbolo de color sobre fondo oscuro). Va un poco más grande dentro del recuadro (16/18/36 px en `sm`/`md`/`lg`). `--axis-foreground` ya no lo usa ningún componente. Las piezas y los degradados son copia del componente del repositorio de AXIS. La marca de la app (la «A» con la flecha) no cambia.

### Lo que no cambia

Lógica, datos, textos, navegación, funciones y las figuras de ejercicios. Solo cambia cómo se ve. Los iconos de la app (`public/icon-*.png`) siguen siendo los de D-029 hasta que se rehagan con la ficha nueva.

---

## D-078 — El onboarding termina invitando a conectar con AXIS

**Fecha:** 2026-11-01 · **Estado:** aprobado por Alex («en los onboarding de axthletics y mentax añadid al final para registrarse con google aunque puedas saltarlo, pero que te explique el porqué»).

- **Último paso del onboarding: «Conecta con AXIS»**, opcional. Explica en tres puntos qué es AXIS (la app que une AXTHLETICS, Finax y Mentax y te resume la semana), por qué con Google (la misma cuenta conecta las apps solas) y qué se comparte (nada hasta confirmarlo; después, solo números por semana, nunca series, notas, fotos ni conversaciones).
- **«Entrar con Google»** guarda todo el onboarding, igual que antes, y después va a Google. Al volver se abre Perfil, donde se elige qué compartir (D-076): entrar no comparte nada por sí solo.
- **«Ahora no»** termina el onboarding como siempre. Se puede conectar más tarde desde Perfil.
- No cambia nada de lo que se pregunta ni de lo que se guarda.
- **Ampliación (2026-11-01):** la sección «Ecosistema AXIS» de Perfil dice «AXTHLETICS es parte del ecosistema AXIS» y termina con «Abrir AXIS», que abre la app AXIS. Desde AXIS, la tarjeta de AXTHLETICS abre esta app: los dos sentidos, como un sistema operativo.

---

## D-079 — Bienvenida con la estética de AXIS

**Fecha:** 2026-11-01 · **Estado:** aprobado por Alex («la estética visual del onboarding de AXIS me encanta, hazlo parecido en axthletics»).

- **Dos pantallas antes de las preguntas:** «Bienvenido a AXTHLETICS» (la marca en un recuadro cobalto grande, centrada, con una frase sobre lo que hace) y «Qué hace AXTHLETICS» (cuatro puntos con icono: tu entreno de hoy, tu recuperación, tu progreso, tus datos en tu móvil). Puntos de avance abajo, botón principal grande y «Saltar» arriba, como la bienvenida de la app AXIS.
- **El paso «Conecta con AXIS» (D-078)** usa los mismos puntos con icono.
- Las preguntas, lo que se guarda y el resto del onboarding no cambian. Colores, fuente y radios son los de D-077.

## D-080 — AXIS pensando, como en la app AXIS

**Fecha:** 2026-11-01 · **Estado:** aprobado por Alex («la animación que hay en AXIS cuando responde, en las otras 3 apps»).

- Mientras AXIS prepara su respuesta en el chat, en vez de tres puntos que laten se ve **el símbolo de AXIS girando despacio** (una vuelta cada 4 s, `.ax-spin`) junto a «Pensando…», igual que en la app AXIS, Finax y Mentax.
- Es un indicador de espera, no decoración: solo aparece mientras se espera la respuesta. Con movimiento reducido, el símbolo queda quieto.

---

## D-081 — Copia en la nube: tus datos en cualquier móvil

**Fecha:** 2026-11-02 · **Estado:** aprobado por Alex («sí, sincronízalo en la nube», tras preguntar si al entrar con Google en otro móvil aparecían los mismos datos).

- **Qué:** entrando con la misma cuenta de Google en otro móvil aparecen los mismos datos, en AXTHLETICS, Finax y Mentax.
- **Cómo:** con la sesión de Google del ecosistema, cada registro local (almacén + clave) es una fila de `app_records` en el Supabase compartido (UE, RLS: cada usuario solo ve las suyas; SQL en el repo de AXIS, `supabase/002_app_records.sql`). El motor `lib/ecosystem/cloud-sync.ts` es idéntico en Finax, AXTHLETICS y Mentax; lo propio de cada app es su adaptador.
- **Reglas:** se baja lo cambiado en la nube y se sube lo cambiado aquí (se detecta comparando huellas, sin tocar los sitios donde la app escribe). Si un registro cambió en los dos sitios, gana el del dispositivo, salvo en la **primera** sincronización de un dispositivo con esa cuenta, en la que manda la nube (así un móvil nuevo recupera tu perfil). Los borrados viajan. Si la base local aparece vacía entera con datos ya sincronizados, se vuelve a descargar todo en vez de borrar la nube.
- **Cuándo:** al abrir con sesión, al volver a la app, al salir y cada minuto a la vista. Sin sesión, nada.
- **Control:** en Ecosistema AXIS, «Sincronizar ahora» y «Borrar la copia de la nube» (borra la nube y apaga la copia en ese dispositivo; los datos locales no se tocan). Borrar los datos del móvil no borra la nube: con la sesión abierta, se vuelven a descargar (lo dice la pantalla).
- **Cambia la promesa de privacidad:** sin entrar con Google, nada sale del dispositivo, como antes; al entrar, los datos completos se guardan en la cuenta del usuario. Los textos de bienvenida, privacidad y Ecosistema lo dicen. Lo que se comparte con la app AXIS (resúmenes semanales) no cambia.
- **AXTHLETICS:** viajan perfil, calendario, recuperación, sesiones, memoria de AXIS, tests, escáneres y medidas (`lib/ecosystem/axthletics-sync.ts`). No viajan el entrenamiento en curso ni las **fotos de los escáneres** (D-023: solo viven en el móvil; el resultado del escáner sí). La pantalla no se refresca sola: si al abrir o volver llega algo, la app se recarga; en los ticks de cada minuto solo se sube.

---

## D-082 — «¿Ya usas AXTHLETICS? Entrar con Google» al empezar

**Fecha:** 2026-11-02 · **Estado:** aprobado por Alex («sí, añádelo en las 3 apps»), tras ver que en un móvil nuevo había que rellenar toda la bienvenida antes de recuperar los datos.

- En la primera pantalla de la bienvenida, debajo de «Empezar», un botón **«¿Ya usas …? Entrar con Google»** (en Finax, Axthletics y Mentax). Va a Google sin guardar nada de la bienvenida y, al volver, la app enseña **«Recuperando tus datos…»** hasta que termina la primera sincronización (`markRestorePending` / `cloud.restoring` en `lib/ecosystem/use-cloud-sync.ts`; marca en sessionStorage, máximo 30 s). Al volver no se abre Ajustes/Perfil: se queda en Inicio.
- Si la cuenta no tenía datos de esa app, sigue la bienvenida de siempre (Finax abre la guía de configuración). Si se cancela en Google, se vuelve a la bienvenida.
- La invitación a entrar con Google al final de la bienvenida sigue igual, para quien empieza de cero.

---

## D-083 — La hidratación se mide según la hora

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Decidido por Alex («impleméntalo»), tras ver que un vaso apuntado a las 9:00 bajaba la nota. **Cambia** la normalización de la hidratación de D-009.

**Por qué:** los vasos contaban siempre sobre 8. Por la mañana, apuntar el primero bajaba la recuperación (por ejemplo, de 85 a 78) y podía quitar un día fuerte (D-048, que pide 80).

- **Vasos esperados** (`expectedGlassesAt` en `lib/domain/recovery/scales.ts`): 1 hasta las 9:30 y luego uno más cada hora y media, hasta los 8 a las 20:00. La hidratación puntúa `vasos / esperados × 100`, con tope en 100.
- **La hora es la del último cambio del registro del día** (`updatedAt`), no la actual: la nota no baja sola con el paso del día, solo cambia cuando el usuario toca algo. Si a las 18:00 cambia cualquier factor, los vasos pasan a medirse a esa hora.
- **Los días ya guardados** se miden igual, con su última hora de registro, así que sus notas pueden subir un poco en la revisión semanal y en lo que AXIS lee de días anteriores. Una hora inválida o de otro día se mide sobre los 8 vasos.
- **No cambia:** los pesos (D-002), los 8 vasos en pantalla, ni la energía, la fatiga y el estrés, que siguen sin depender de la hora.
- **En Recuperación**, bajo «Factores clave»: «Regístralos a la misma hora cada día: por la mañana o antes de entrenar.»

---

## D-084 — «¿Cuántas más podrías haber hecho?»

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Decidido por Alex («sí, cámbialo»), tras no entender la pregunta en un entrenamiento. **Cambia** el texto de D-052 y D-055.

- La pregunta tras cada serie pasa de «¿Cuántas te quedaban?» a **«¿Cuántas más podrías haber hecho?»**.
- **No cambia:** las opciones (0 · 1–2 · 3 o más), lo que se guarda (`reserve`) ni cómo se ajusta la siguiente serie.

---

## D-085 — Lo que apuntas llega a AXIS el mismo día

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Decidido por Alex, que pidió que los datos lleguen cada día sin hacer nada y eligió «que siempre llegue». **Cambia** el «Cuándo» de D-076. El detalle común a las tres apps está en D-025 del repositorio de AXIS.

- **Cuándo:** al abrir la app, al volver a ella, al salir y, a la vista, cada minuto si algo cambió. Se quita la espera de 5 minutos, que dejaba sin enviar lo apuntado justo después de abrir.
- **Sin cambios no hay petición:** se compara con el último envío correcto, sin contar la hora de generación (`lib/ecosystem/snapshot-fingerprint.ts`). Si falla, se reintenta en la siguiente ocasión.
- **No cambia:** los datos siguen siendo resúmenes semanales, con las mismas métricas y el mismo consentimiento. Sin sesión de Google no se envía nada, y sin abrir la app tampoco.

---

## D-086 — Calentamiento y descansos: cada cosa en su momento

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Decidido por Alex («sí, haz los 4»), tras revisar con datos del motor los descansos y el calentamiento. **Cambia** D-045 (dónde van las series de aproximación), D-050 (cómo se calcula la duración) y D-019 (el descanso tras contestar).

**Por qué:** las series de aproximación iban todas al principio, así que el tercer ejercicio se calentaba 15-20 minutos antes de trabajarlo, y se empezaba a trabajar sin descanso. El calentamiento tampoco se adaptaba al tiempo: en una sesión de 30 minutos ocupaba 10 de 24, y las series bajaban a 2 con 6 minutos sin usar.

- **Aproximación justo antes de su ejercicio** (`withApproachSets`), con **45 s** de descanso antes de la primera serie. Dentro de la rampa (D-063) no se para.
- **Solo la primera de cada familia de movimiento** (`warmupFamilyOf`: empuje, tirón, rodilla y cadera), tres como mucho. Lo ya trabajado de esa familia cuenta como caliente.
- **Sobra con 10 o más repeticiones** si no hay un peso más ligero ni una variante más fácil: las primeras repeticiones de la serie ya calientan.
- **Un salto que abre la sesión** lleva antes 5 sentadillas, porque al mover la aproximación se quedaba sin preparación específica. Si la sentadilla carga una zona a cuidar, no se añade.
- **En 30 minutos o menos** el calentamiento se recorta antes de quitar series: activación de 30 s por ejercicio, movilidad de 60 s y una aproximación. No se recortan los correctivos, el equilibrio de quien salta ni la movilidad de quien la tiene como objetivo.
- **Duración realista** (`estimateMinutes`): entre ejercicios cuenta el descanso que salta en la app, con un mínimo de 45 s de cambio, o de 20 s en el calentamiento. Tras el último ejercicio no se cuenta nada.
- **Sin repeticiones de margen, 30 s más de descanso** (`FAILURE_EXTRA_REST_SECONDS`). Se aplica al descanso en curso, se avisa en pantalla y cambiar de respuesta lo devuelve. Un descanso saltado o terminado no se alarga.
- **No cambia:** los descansos por objetivo, la rampa de ~50 % y ~75 %, ni que el calentamiento no cuente como entrenamiento.

---

## D-087 — No repetir zona en días seguidos

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Decidido por Alex («sí, corrígelo»). **Corrige** `chooseFocus` (D-034).

**Por qué:** al elegir la zona del día se contaba cuántos grupos se habían trabajado en los últimos 3 días, sin mirar cuándo. El tren superior tiene 4 grupos y el inferior 2, así que, con los dos recientes, ganaba siempre pierna: entrenando en días seguidos salía pierna 3 días con los mismos ejercicios.

- **La zona trabajada ayer se penaliza** según la parte de ella que se trabajó (`yesterdayMuscleGroups`, `YESTERDAY_WEIGHT`). En días seguidos, la sesión alterna tren superior e inferior.
- **Un deporte que carga esos músculos sigue mandando:** con tren superior ayer y básquet intenso hoy, vuelve a salir tren superior, para no cargar las piernas.
- **Con un día de descanso en medio** se puede repetir zona, como hasta ahora.
- **No cambia:** los ejercicios principales fijos del bloque (D-057), las reglas que deciden si se entrena, ni que el usuario pueda pedir la zona que quiera.

---

## D-088 — El botón «atrás» del móvil

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Pedido por Alex, igual en las cuatro apps del ecosistema (AXIS D-027).

- **Vuelve a la pantalla anterior:** pestañas, Perfil, chat de AXIS, detalles del Historial, pasos del escáner y del onboarding. Solo sale de la app desde la raíz (Inicio, o la bienvenida si aún no hay perfil) y sin nada detrás.
- **Ir a una pantalla que ya está en la pila vuelve a ella** en vez de apilarla otra vez: tocar Inicio vacía la pila.
- **Nunca se pierde nada por tocar «atrás»:** en un entrenamiento o un test en curso hace lo mismo que su flecha. Con series o pruebas hechas pregunta; «atrás» otra vez sigue entrenando. Sin nada hecho, sale directamente, como la flecha. Mientras el escáner analiza o guarda, no hace nada.
- **No son navegación:** los formularios y desplegables dentro de una pantalla (comidas, medidas, añadir deporte) no cuentan como paso atrás.
- **Límite conocido:** Chrome se salta las entradas creadas sin un toque real. Si una vista se abre sola (volver de Google, sesión a medias al abrir la app) y se pulsa «atrás» sin haber tocado la pantalla, la app se cierra; lo guardado no se pierde.
- Código: `lib/navigation/`, el mismo módulo en las cuatro apps.

---

## D-089 — Auditoría del entrenamiento: deporte de ayer, progresión y reparto

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Decidido por Alex («haz todos»), tras una auditoría con simulaciones de hasta 16 semanas. **Cambia** D-008 y D-034 (variantes y zona del día), D-055 (ajuste dentro de la sesión) y D-073 (piernas sin peso en fuerza).

### Qué se entrena

- **El deporte de ayer cuenta.** Un deporte de intensidad media o alta quita el día fuerte y suma sus grupos a lo trabajado ayer. Con uno de intensidad alta, además, AXIS lo explica («Ayer tuviste básquet: hoy dejo descansar piernas y glúteos») y, si cargó las piernas, no tocan intervalos. Si ayer se dijo que no se jugaba, no cuenta.
- **El reparto se mira en proporción** (`chooseFocus`): antes se contaban grupos sueltos, y el tren superior, con el doble, podía no salir nunca.
- **Se alterna con la última zona de fuerza**, por lejana que quede (`lastStrengthFocus`).
- **Con 1 o 2 días a la semana, cuerpo completo**, salvo que el deporte lo impida. Con 3 o más, por zonas.

### Cómo se progresa

- **Dominar un ejercicio hace subir de variante**, también por encima del nivel de partida (`adaptDifficulty`): antes se quedaba en el techo de repeticiones para siempre. No se vuelve a lo ya dominado.
- **Una sesión ligera sigue bajando** a la variante accesible; **la descarga se queda** en la que tocaba, sin subir.
- **Lo dominado sin variante más difícil cede su hueco** a otro del mismo patrón, si lo hay, y deja de ser principal del bloque (`exhausted`).
- **Peso y repeticiones de la última vez son de la misma serie**, y subir de peso en la sesión no cuenta como dejar el ejercicio a medias. Antes, 10 kg × 12 y 12 kg × 9 pedía 12 kg × 12 la vez siguiente.
- **Sin repeticiones de margen, solo se baja de peso si el siguiente está a un 10 % como mucho** (`MIN_LIGHTER_SHARE`). Si no, mismo peso y 2 repeticiones menos: de 12 a 10 kg dejaba las series demasiado fáciles.
- **Las piernas sin peso no van a repeticiones bajas** en fuerza: 6 zancadas no son fuerza.

### Durante el entreno

- **Al acabar el descanso vibra y suena**, en el último segundo. También en el test de evolución.
- **La pantalla no se apaga** mientras dura el entrenamiento o el test (Wake Lock). Lo que el navegador no permita, simplemente no ocurre (`components/workout/workout-attention.ts`).
- **La última serie ya no cierra el entreno al instante:** se puede contestar «¿Cuántas más podrías haber hecho?», deshacerla o terminar. Si lo último fue saltar un ejercicio, pasa al resumen como siempre.

### AXIS

- **La memoria de la IA recibe el esfuerzo valorado** (`effort`): leía `perceivedEffort`, que en las sesiones reales siempre está vacío.
- **AXIS vuelve a mirar la hora** cada 5 minutos con la app a la vista, y el cambio de día también se detecta sin salir de la app.

---

## D-090 — El detalle de cada entrenamiento en el Historial

**Fecha:** 2026-11-05 · **Estado:** aprobada e implementada · Pedido por Alex. Precisa D-075: los últimos entrenamientos siguen siendo una lista agrupada, ahora abrible.

- **Tocar un entrenamiento de «Últimos entrenamientos» abre su detalle**, en lugar del Historial y sin pestaña propia, como los tests y los escáneres. «Atrás» y la flecha vuelven al Historial (D-088).
- **Qué enseña:** título, fecha y hora, objetivo, tiempo, ejercicios, volumen, cuánto costó, récords, cada ejercicio con lo previsto y serie a serie (repeticiones o segundos, carga y margen), los cambios sobre lo previsto y las notas.
- **En el orden en que se hizo:** la aproximación va justo antes de su ejercicio (D-086), así que no se agrupa por fases.
- **Los récords son los de aquel día:** solo se compara con lo anterior a esa sesión, aunque después se superaran.
- **No repite la frase de cierre de AXIS:** habla de «hoy» y de «la próxima», y mirando atrás no sería cierta.
- **Las sesiones interrumpidas siguen sin aparecer en la lista,** y la lista sigue siendo de las cinco últimas. Solo lectura: no se edita ni se borra desde aquí.

---

## D-091 — Fuerza en casa: la revisión de un entrenador de fuerza

**Fecha:** 2026-11-07 · **Estado:** aprobada e implementada · Decidido por Alex («arregla todo»), tras una revisión del motor como entrenador de fuerza con sesiones simuladas. **Cambia** D-008 y D-046 (catálogo y relaciones), D-031 (descarga), D-047 y D-073 (repeticiones, descansos y plantillas de fuerza) y D-049 (recuperación moderada).

### Catálogo: 96 ejercicios (10 nuevos)

- **Lo que era final de cadena tiene continuación:** flexiones diamante y declinadas → **flexiones arquero**; flexión pica → **flexión en pino contra la pared**; dominadas → **dominadas con lastre** (la pesa en una mochila o entre los pies; entra en la lista cerrada de bilaterales con una pesa); zancada búlgara → **zancada búlgara con pesas**; puente con talones en silla → **nórdico de isquios** (`curl-nordico`).
- **Nuevas cadenas:** sentadilla → **sentadilla a una pierna a la silla** → **sentadilla pistol**; **remo invertido** bajo una mesa → **con pies elevados** (regresa al remo con pesa). Y **fondos en paralelas** entre dos sillas.
- El remo invertido y el nórdico cubren lo que no tenía sustituto sin máquinas: el tirón horizontal sin pesas y los isquios.

### Cómo se trabaja la fuerza

- **Sin carga no se recortan repeticiones** (`baseRepsFor`): 5 flexiones de quien hace 15 no son fuerza, son menos trabajo. La fuerza llega por la variante más exigente y por subir de variante al dominarla. Los saltos de potencia sí se recortan.
- **Las piernas sin peso que de verdad cuestan (dificultad 3 o más) son trabajo de fuerza** (`DEMANDING_BODYWEIGHT_DIFFICULTY`): series de más y descanso largo. Las fáciles siguen como en D-089.
- **Los compuestos de fuerza descansan al menos 2 min 30 s** (antes 2 min).
- **Un accesorio no se propone si hasta la pesa más ligera pasa del doble de su referencia de partida** (`tooHeavyToStart`): con un par de 10 kg, nada de laterales con 10 kg. Si ya se hizo con esa pesa, sigue. Los compuestos no se apartan: se hacen a menos repeticiones.
- **La sesión de piernas tiene hueco para el core**, antes de los gemelos: con un reparto por zonas se quedaba semanas sin trabajar.

### Descarga y recuperación

- **El estancamiento adelanta la descarga** (`deloadReason`): desde la tercera semana cargada, si en las dos últimas el 40 % o más de los ejercicios (con al menos 6) no se completó como estaba previsto, toca descargar. AXIS dice el motivo. Las cuatro semanas siguen siendo el máximo.
- **Recuperación aceptable (60–74) sin fatiga alta = sesión normal** (`acceptable_recovery`). Mucha gente vive ahí, y mandarla siempre a ligera era no acercarse nunca a lo que hace progresar. De 50 a 59, o con la fatiga alta, sigue siendo ligera. El día fuerte sigue pidiendo una recuperación buena.

---

## D-092 — Brazos y hombros en las sesiones de fuerza, si se piden

**Fecha:** 2026-11-07 · **Estado:** aprobada e implementada · Decidido por Alex («Opción en el perfil»). **Precisa** D-073 y D-091: la fuerza sigue yendo solo con compuestos salvo que se pida esto.

- **Una opción en Perfil**, en «Tu objetivo»: «Brazos y hombros en las sesiones de fuerza» (Solo lo básico / Añadirlos). Solo se enseña con fuerza o rendimiento entre los objetivos, que es donde faltan. Se guarda en el perfil (`strengthAccessories`); ausente es «Solo lo básico». No sale en el onboarding.
- **Activada, las sesiones de fuerza de tren superior y de cuerpo completo llevan accesorios** (`ACCESSORY_TEMPLATES`): en la plantilla, los huecos de brazos y hombro suben de puesto para que quepan con los descansos largos. En la sesión van igualmente al final, detrás de los compuestos, con repeticiones y descansos de hipertrofia.
- **Si aun así no caben, se les hace sitio** con una serie menos en los compuestos, del último al primero y sin bajar de 3. Si ni así caben (una sesión corta), la sesión se queda con los básicos.
- **En tren superior, el precio es el cuarto compuesto** (el segundo tirón) cuando el tiempo solo da para cuatro ejercicios.
- **Las sesiones de hipertrofia, piernas, movilidad e intervalos no cambian.**

---

## D-093 — Los deportes que conoce AXIS

**Fecha:** 2026-11-07 · **Estado:** aprobada e implementada · Pedido por Alex («que sepa de qué va ese deporte, qué músculos se entrena, y que tenga en cuenta la intensidad»). **Amplía** D-018, D-033 y D-089; **cambia** D-050 (lo que se evita antes de un deporte).

### La ficha de cada deporte

- **25 fichas** (`lib/domain/axis/knowledge/sport-profiles.ts`): baloncesto, fútbol, voleibol, balonmano, tenis, pádel, natación, waterpolo, correr, ciclismo, escalada, artes marciales de agarre, deportes de golpeo, artes marciales de patada, rugby, remo, gimnasia, baile, yoga o pilates, senderismo, esquí, surf, patinaje, CrossFit y golf. Cada una dice qué grupos carga, si tiene saltos o cambios de dirección, de qué va, qué conviene trabajar en casa y qué movilidad prepara para él.
- **Se reconoce como lo escribe la gente**, sin tildes y por principio de palabra: «básquet», «Fútbol sala», «Partido de baloncesto», «Salir a correr».
- **Son datos y nunca diagnostican**: añadir un deporte es añadir una ficha.

### Al apuntar un deporte

- **En Perfil, al escribir el nombre aparece lo que sabe AXIS** (de qué va, qué carga y qué te viene bien en casa), y **los músculos se proponen solos** con chips de los siete grupos, que el usuario puede cambiar. Sustituye al botón «Carga piernas». Si no lo conoce, lo dice y propone piernas y glúteos, como antes. La lista de actividades enseña qué carga cada una.
- **En el onboarding**, un deporte conocido enseña su ficha en lugar de «¿Carga mucho las piernas?»; uno desconocido sigue con la pregunta.
- **La actividad guarda qué deporte es** (`sportId`). Las anteriores a D-093 se ponen al día al abrir la app, una sola vez: suman los grupos de su deporte a los que tenían. Después, lo que deje el usuario manda. Lo que registra AXIS desde la conversación, igual.

### Cómo lo usa AXIS

- **Los saltos los dice la ficha** (D-033): pliometría y equilibrio para quien hace un deporte de salto. La lista de siempre sigue para lo que no conoce.
- **El calentamiento lleva una movilidad del deporte principal** (el más exigente y, a igualdad, el que más días ocupa), después de los correctivos del escaneo.
- **El deporte de la semana cuenta como series** de los grupos que carga (`sportSetsThisWeek`): baja 1, media 2, alta 3 por sesión, de lunes a ayer y sin lo que no se jugó. Así el reparto de la semana se va hacia lo que el deporte no trabaja. No cambia las series por semana que enseña «Tu progreso».
- **Antes de un deporte de exigencia media, tampoco se cargan sus músculos** (antes solo con alta). El día fuerte y la sesión ligera siguen pidiendo uno de exigencia alta.
- **AXIS dice qué carga**: «Hoy tienes baloncesto, que carga piernas, glúteos y core.»; «Mañana tienes fútbol, así que hoy conviene no vaciarse ni cargar piernas, glúteos y core.»
- **Se le puede preguntar** «¿Qué trabaja el baloncesto?» y responde con la ficha.
- **La Carga de 7 días sigue leyendo solo los entrenamientos.** Sumar el deporte con los umbrales de hoy dejaría a quien entrena y juega varias veces por semana siempre en «carga alta» y, con ello, en sesiones ligeras. Queda pendiente calibrarlo con datos reales.

---

## D-094 — AXIS habla como en el resto del ecosistema

**Fecha:** 2026-11-07 · **Estado:** aprobada e implementada · Pedido por Alex («que responda más como las otras apps»: tono y voz, respuestas más largas, más libertad a la IA y el aspecto del chat). **Cambia** D-030 y D-070 (longitud y voz) y D-042 (la charla). Las decisiones del entrenamiento siguen siendo del motor.

### Voz y longitud

- **Primera persona y natural, como en Finax**: «yo hoy iría a tren superior», «aquí tendría un poco de cuidado». Sin registro de informe («se recomienda», «es conveniente»), con expresiones como «Ojo con esto.» cuando encajan. Siguen fuera los emojis, las exclamaciones, los cumplidos de apertura y el lenguaje médico.
- **Más largas**: las respuestas cortas pasan de 1–3 frases (máx. 4) a **2–4 (máx. 6)**; las explicaciones, de 4–6 (máx. 7) a **3–6 en dos o tres párrafos (máx. 9)**. Una respuesta de un dato ya no se queda en el dato: añade el porqué o lo que haría su entrenador.
- **Párrafos cortos** separados por una línea en blanco cuando pasa de 3 frases. El recorte por longitud los conserva.

### Más libertad a la IA

- **La conversación libre** (antes «charla», D-042) también contesta **preguntas generales de entrenamiento, recuperación, alimentación o deporte** («¿es malo entrenar con agujetas?»), con conocimiento general aterrizado a lo que sabe del usuario, en 2–5 frases y sin cifras concretas. Lo ajeno a AXTHLETICS sigue desviándose y lo médico sigue en el determinista.
- **Más tiempo para escribir**: la cadena de proveedores pasa de 7 a 11 s (6 s para el principal), la ruta de 10 a 14 s y la espera del móvil de 8 a 13 s; Cloudflare puede escribir hasta 900 tokens.
- Las puertas no cambian: cifras solo de los datos, nada del usuario que no esté en el briefing, el veredicto y la propuesta del motor mandan.

### El chat

- **Lo de AXIS va con su símbolo al lado y en párrafos, sin burbuja**, como en Finax; lo del usuario, en una burbuja clara a la derecha.
- **Cada respuesta dice quién la escribió**: «IA» o «Directa» (el motor local), en lugar del aviso general. Sin conexión se sigue diciendo abajo.
- **El campo de escribir admite varias líneas**: crece hasta unas cinco; Intro envía y Mayús+Intro salta de línea.
- **Borrar la conversación** desde la cabecera, con un segundo toque para confirmar, como en Mentax. Lo decidido hoy se conserva.
- **Aviso bajo el campo**: «AXIS es una IA de apoyo: puede equivocarse y no sustituye a un médico.»
- «Pensando…» va con el símbolo girando donde irá la respuesta.

---

## D-095 — Cambiar ejercicio, diciendo por qué

**Fecha:** 2026-11-08 · **Estado:** aprobada e implementada · Pedido por Alex: «cuando estés haciendo un ejercicio, que salga la opción de cambiar ejercicio y, al clicarla, te pregunte el porqué con opciones: no tengo el material, no puedo hacerlo por molestias…». **Amplía** D-065 (el nivel) y D-022/D-037 (molestias y lo que no gusta).

- **En el entreno en curso**, debajo de «Nivel», el botón **«Cambiar ejercicio»**; también en el descanso entre series. Nunca en el calentamiento ni con el cronómetro en marcha.
- **También a mitad de ejercicio** (ampliado por Alex el mismo día: «sí, hazlo eso también»). Las series hechas se quedan con su ejercicio y su objetivo de siempre, así que la progresión no lo lee como completo; el nuevo entra justo detrás con las series que faltaban, y el descanso en curso sigue. Queda «Flexiones → Flexiones con rodillas tras 2 series, por molestias.»
- Al tocarlo, una pantalla pregunta **«¿Por qué quieres cambiarlo?»**: *No tengo el material*, *Me molesta o me duele*, *Es demasiado difícil*, *Es demasiado fácil*, *No me gusta* y *Otro motivo*. Después, hasta **seis alternativas** con su material, y se elige una (`lib/domain/workouts/swap.ts`, `components/workout/exercise-swap.tsx`).
- **Las alternativas hacen el mismo trabajo**: el mismo patrón de movimiento (D-073); si el patrón no da más de sí, el hermano (sentadilla ↔ zancada, empuje horizontal ↔ vertical). Siempre con el material de hoy, sin cargar una zona a cuidar (D-051) y sin repetir un ejercicio que ya esté en la sesión. Los sustitutos de patrón van al final.
- **Según el motivo:** sin material, nada que pida lo que pedía el ejercicio (si no pedía nada, solo con el cuerpo); por molestias, ninguna variante de su familia y, con «si la molestia sigue, que la vea un profesional», lo que diga la zona; difícil o fácil, más o menos exigentes, primero las de su familia; no me gusta, fuera su familia.
- **Por molestias se pregunta dónde** (también pedido por Alex): «¿Dónde te molesta?», con las zonas que carga el ejercicio (`jointsOf`) y «En otro sitio o no lo sé». Con la zona, nada que la cargue, y se puede buscar en el patrón hermano; sin ella, lo que carga menos esas articulaciones o es más suave, sin salir del patrón. Si el ejercicio no carga ninguna zona conocida, no se pregunta.
- **Lo que se recuerda:** La zona de la molestia se apunta en la memoria del día (`discomforts`, D-037), y al día siguiente AXIS pregunta cómo va. «No me gusta» apunta el ejercicio en `dislikedExercises` (D-037). Un cambio de dificultad dentro de la familia guarda el nivel como en D-065. El resto vale solo para hoy.
- La alternativa llega con el trabajo que AXIS le pondría hoy (`suggestWorkFor`) y la sesión guarda `exercise_changed` con el motivo: «Press de suelo con mancuernas → Flexiones (sin material).»
- Si no hay ninguna alternativa (por ejemplo, molestias en la rodilla con solo sentadillas a mano), se dice y se ofrece **saltar el ejercicio**. Una molestia sigue sin cambiar nada por sí sola (D-022): aquí el cambio lo elige el usuario.

---

## D-096 — La semana como un todo: descanso, edad y peso para la altura

**Fecha:** 2026-11-08 · **Estado:** aprobada e implementada · Pedido por Alex tras una semana real (baloncesto lunes, miércoles y jueves, partido el sábado, y entrenos martes, jueves, viernes y sábado: el domingo AXIS volvía a proponer entrenar): «¿está bien diseñado?… impleméntalo… que los entrenos y las decisiones tengan en cuenta la edad, el peso y la altura… y si ves más cosas arreglables, arréglalas». **Cambia** D-047 (cuántas sesiones se reparten), D-071 (el bonus de semana), D-061 (el factor de actividad) y D-059 (las sesiones previstas); **amplía** D-089 y D-093 (el deporte cuenta).

### Cuántas sesiones tocan a la semana

- **Los días disponibles dicen cuándo se puede entrenar, no cuántas veces** (`lib/domain/workouts/weekly-cap.ts`). Las sesiones de la semana (`weeklySessionCap`) salen de la **experiencia** (principiante 3, intermedio 4, avanzado 5), la **edad** (menos de 16 años, como mucho 3; de 16 a 17 y desde los 65, como mucho 4) y el **deporte**: entre entrenos y deporte, como mucho **6 días activos**; cada día con deporte de esa semana (recurrente o partido con fecha) resta un hueco, sin bajar de **2 sesiones**. Nunca más que los días marcados.
- Ese número reparte los objetivos (D-047), es el «previsto» de la revisión semanal (D-059), da el bonus de semana del nivel (D-071) y, sumado a los días de deporte, el factor de actividad de las calorías (D-061).

### Reglas nuevas del motor (en este orden, después de «día no disponible»)

1. **`active_streak` → descanso**: 6 días seguidos con entreno o deporte (de ayer hacia atrás; el deporte de ayer que no se jugó no cuenta). «Llevas 6 días seguidos entre entrenos y deporte: hoy toca un día libre…».
2. **`weekly_cap_reached` → descanso**: las sesiones de la semana ya están hechas.
3. **`sport_day_with_room` → descanso**: hoy hay deporte de exigencia **media o alta** y quedan, después de hoy, días disponibles sin deporte para las sesiones pendientes. Un día doble, solo si no hay otro hueco. Un deporte suave no cuenta.
4. **`after_demanding_sport` → recuperación**: ayer hubo un deporte de exigencia alta y hoy la fatiga muscular es 4 o más, o ayer además se entrenó (día doble).

Como siempre (D-030), el usuario puede pedir entrenar igual: el descanso trae sesión corta, otras zonas y movilidad.

### Edad, peso y altura

- **Peso para la altura y la edad** (`lib/domain/body/build.ts`, `bodyBuild`): de 5 a 19 años, la puntuación z del IMC frente a la **referencia oficial de la OMS de 2007** (parámetros LMS por mes de edad y sexo, `lib/domain/body/who-bmi-for-age.ts`, sin redondear; como el perfil guarda años cumplidos, se toma la mitad del año: años × 12 + 6; sin sexo, la media de las dos puntuaciones): por debajo de −2 **delgadez**, de −2 a −1 **justo de peso**, por encima de +1 **sobrepeso** y de +2 **obesidad**. *(Enmienda del mismo día, pedida por Alex: sustituye a una tabla aproximada por años.)* Desde los 20, los cortes de adulto (17, 18,5, 25 y 30). Usa el último peso apuntado. **No es un diagnóstico ni habla de estética**; con 14 años, 40,5 kg y 161 cm sale z −2,09: «bajo de peso».
- **Quien va justo de peso o por debajo no recibe déficit**, tampoco un adulto: el mínimo es lo que gasta. En días de entreno, un factor `body_build`: «Para tu edad y altura vas justo de peso: come bien hoy, sobre todo antes de entrenar…».
- **Con obesidad, sin el bloque de saltos** (D-033): menos impacto en las articulaciones.
- **Menores de 16 años: nada a repeticiones bajas con carga**, ni en fuerza ni en rendimiento (`workGoalFor(…, youth)`): repeticiones medias y la fuerza por técnica y variantes. Un factor `youth` lo explica cuando el objetivo es de fuerza.
- **Un menor que pesa menos de 70 kg empieza con menos peso**: la referencia del catálogo × peso / 70, como mínimo × 0,6 (`bodyStartFactor`). También al cambiar ejercicio (D-095).
- El briefing lleva la banda (`bodyBuild`) y la semana (sesiones que tocan, hechas y días seguidos) para que la IA hable con lo mismo que decide el motor.

### Lo que se arregló de paso

- **Calentar y cambiar de sesión ya no deja un «entreno abandonado»**: una sesión solo se guarda (abandonada, terminada o recuperada otro día) con al menos una serie del entrenamiento, no del calentamiento (`hasTrainingProgress`). Al salir con solo el calentamiento, la confirmación lo dice: «no se guardará como entrenamiento».

### Pendiente

- Un deporte de exigencia baja sigue sin contar como día doble; si en la práctica cansa, se cambia aquí.

---

## D-097 — Las preguntas generales las contesta la IA

**Fecha:** 2026-11-11 · **Estado:** aprobada e implementada · Pedido por Alex: «a veces le pregunto cosas básicas y me responde diciendo otras cosas» (le pasó lo que había comido —calorías, proteínas…— preguntando qué mejorar y AXIS le contestó con su recuperación) y «si no sabe una respuesta, que la responda la IA». **Amplía** D-042/D-094 (la conversación libre) y D-028.

- **El fallo:** el motor reconoce intenciones por palabras sueltas y, con una pregunta que no es suya, no dice que no la sabe: contesta otra. «Proteína» u «hoy» llevaban a la recuperación o a la sesión de hoy; «¿es malo entrenar con agujetas?», a la sesión; «¿qué estiramientos hago después de correr?», a «¿te refieres a…?». La IA solo redactaba esa respuesta equivocada.
- **Nueva intención `general`** (`conversation/general.ts`, `detectGeneral`), reconocida antes que cualquier otra (también en modo cambio), después de la crisis, la charla, lo médico y lo ajeno:
  - **Alimentación**, siempre: comer, comidas, calorías, proteínas, hidratos, grasas, dieta, suplementos, creatina… (el agua sigue en Recuperación).
  - **Conocimiento general** de entrenamiento, recuperación o deporte («¿es malo…?», «¿cómo mejoro / gano…?», «¿cuánto tengo que…?», «antes/después de entrenar», estiramientos, masa muscular), salvo que hable de su plan (hoy, mañana, sesión, semana, toca…): eso sigue en el motor.
- **La contesta la IA con su propio prompt** (`generalSystemPrompt`): contesta exactamente a lo preguntado; si le pasa lo que ha comido, lo analiza contra sus objetivos de comida (`briefing.memory.nutrition`) y dice qué cambiaría en concreto; respuesta larga (como las explicaciones). Sin la respuesta del motor delante.
- **Las puertas no cambian:** cifras solo las que ha escrito él o están en sus datos (las nuevas se descartan); nada del usuario que no esté; lo médico sigue en el determinista. Menor de 18: nunca comer menos, saltarse comidas ni dietas; suplementos, con un médico o nutricionista.
- **Sin IA** (o si su respuesta no pasa las puertas) ya no se contesta otra cosa: AXIS dice que ahora no puede contestarla bien y que lo pruebe en un momento.

---

## D-098 — Revisión de los entrenos: progresión, principales, piernas y tiempo

**Fecha:** 2026-11-11 · **Estado:** aprobada e implementada · Pedido por Alex: «mira cómo propone AXTHLETICS ahora los entrenos; si ves algo erróneo, corrígelo y coméntamelo». Se simularon 4 semanas con tres perfiles (15 años con fútbol martes y jueves; adulto principiante sin material; mujer avanzada con kettlebells y rodilla a cuidar), completando cada sesión y contestando «1–2» a la reserva. **Enmienda** D-056, D-057, D-050, D-051 y amplía D-096.

- **Los ejercicios no progresaban** (D-056). Con la reserva contestada, la siguiente sesión eran «las repeticiones hasta el fallo menos la reserva buscada»; contestar «1–2», que es justo lo que se busca, devolvía lo mismo: flexiones 3×10 y sentadilla 3×15 cuatro semanas seguidas. Ahora, si se hicieron todas las series dejando al menos la reserva buscada, con el mismo peso **se sube como mínimo una repetición** (`MIN_OVERLOAD_REPS`). Al fallo no se fuerza; con «3 o más» se sigue subiendo más.
- **Una sesión ligera fijaba los principales del bloque** (D-057). Si la primera sesión de una zona en el bloque era ligera (víspera de partido), sus variantes accesibles (flexiones inclinadas, superman) quedaban de principales cuatro semanas, también en los días normales y aunque hubiera remo con mancuerna. Ahora las ligeras no fijan principales; los fija el primer día normal.
- **Con fútbol martes y jueves la pierna no llegaba nunca** (amplía D-096). Lunes y miércoles (víspera) y viernes (día después) no cargan piernas y gastaban las 3 sesiones; el fin de semana ya estaba lleno. Nueva regla `between_sports`, tras `sport_day_with_room`: un día sin deporte entre dos de deporte medio o alto se descansa si las sesiones pendientes caben en días libres más adelante. Resultado: lunes tren superior ligero, viernes tren superior, sábado tren inferior.
- **Sin tiempo, todo a 2 series de golpe** (D-050). Si la sesión no cabía, todos los ejercicios bajaban a 2 series: con 44 minutos, un día fuerte de 5 series quedaba en 20 minutos. Ahora se quita una serie cada vez al ejercicio que más tiene, sin bajar de 2, hasta que cabe (44 min → 43 min con 5/5/4).
- **Descansos raros** (D-051). El 15 % menos de descanso para mujeres daba 128 s o 51 s; ahora se redondea a 5 s (130 s, 50 s).
- Vistos y **no cambiados** (por si se quieren revisar): los días ligeros bajan a variantes accesibles (D-008); «Cuido tu rodilla… si la molestia sigue, que la vea un profesional» se repite cada día en el motivo; «¿me ayudas con el plan de la semana que viene?» contesta con la semana actual.

---

## D-099 — Días ligeros, zonas a cuidar y el plan de la semana

**Fecha:** 2026-11-11 · **Estado:** aprobada e implementada · Pedido por Alex («arréglalo todo») sobre lo visto y no cambiado en D-098. **Enmienda** D-008 (los días ligeros) y D-051 (cómo se explican las zonas a cuidar).

- **Días ligeros sin bajar de lo que ya se hace.** Un día ligero bajaba siempre a la variante accesible, aunque el usuario ya hiciera la normal: quien hacía flexiones volvía a las inclinadas cada víspera de partido. Ahora, si la última vez se hizo el ejercicio entero, el día ligero lo mantiene; lo ligero son menos series y más reserva («3 o más»). Sin haberlo hecho, o a medias, sigue bajando a la accesible.
- **Zonas a cuidar sin aviso diario.** «Cuido tu rodilla: dejo fuera los ejercicios que la cargan» se mantiene, pero sin «si la molestia sigue, que la vea un profesional»: es un ajuste del perfil, no una molestia de hoy, y repetido cada mañana sonaba a aviso. Va después de lo que explica el día, así que no ocupa siempre el motivo. Los ejercicios se siguen dejando fuera igual.
- **El plan de la semana.** Nueva intención `week_plan` («plan para la semana que viene», «próxima semana», «qué me queda esta semana»…), antes que el resumen de la semana: AXIS dice día a día lo que prevé —la que viene o lo que queda de esta—, con el deporte, cuántos entrenos son y que es una previsión que ajusta cada día. Sale del mismo motor (`projectNextWeek`, que sigue la proyección de D-048 una semana más) y viaja en `briefing.weekPlan` sin fechas, para que sus cifras no respalden días inventados por la IA. «¿Qué tal voy esta semana?» sigue siendo el resumen.
---

## D-100 — Revisión de la app en el navegador: avisos y titulares del descanso

**Fecha:** 2026-11-11 · **Estado:** aprobada e implementada · Pedido por Alex («entra en Chrome y míralo»): revisión de Inicio, Entrenamiento, Recuperación, Historial y Perfil con sus datos reales, sin cambiar nada; sin errores en la consola. **Enmienda** D-044.

- **Los avisos de entreno iban a días de descanso.** Salían de los días disponibles del perfil (lunes, miércoles, viernes y domingo), pero lunes y miércoles hay baloncesto y AXIS descansa (D-096): el aviso «toca entrenar» contradecía a AXIS. Ahora van a los días en que AXIS prevé entreno según la semana que viene (`trainingWeekdays` sobre `projectNextWeek`, expuesto por el store como `reminderWeekdays`); sin ningún entreno previsto, los disponibles. Con los avisos activos, el horario del servidor se actualiza solo cuando cambian.
- **Un mismo día de descanso con tres titulares.** Inicio decía «Hoy toca descansar.» con «Mañana llegarás mejor» (que suena a que vienes cansado, y era un día de baloncesto) y Entrenamiento «Hoy toca recuperar». Ahora Entrenamiento usa el mismo titular de AXIS que Inicio, la tira de la semana dice «Descanso» y el subtítulo de Inicio es «Hoy no toca entrenar: el descanso también construye.»
- Vistos y correctos: la semana prevista (viernes y domingo con baloncesto lunes, miércoles, jueves y sábado), la evaluación inicial (2 de 4), la copia en la nube del Ecosistema (D-081) y el aviso de visto bueno médico (D-058), que se mantiene hasta marcarlo en Perfil.
---

## D-101 — Sin conexión: aviso arriba y la app guardada desde la primera visita

**Fecha:** 2026-12-05 · **Estado:** aprobada e implementada · Pedido por Alex en la fase 1 de su plan de mejoras de las 4 apps («funcionar sin conexión»: entrar sin internet y que solo se bloquee lo que necesita internet).

- **Aviso «Sin conexión».** Mientras el dispositivo no tiene red, arriba de todas las pantallas sale una pastilla `axis-soft` con «Sin conexión · AXIS responde con tus datos locales» (`components/offline-badge.tsx`). Con red no se ve. No cambia nada más: AXTHLETICS ya funcionaba entera sin conexión (IndexedDB, motor local de AXIS, D-014, D-016) y el chat sigue diciendo lo suyo (D-094).
- **La app se guarda desde la primera visita.** El service worker guardaba los archivos según se pedían, así que lo descargado antes de instalarse no quedaba guardado hasta la siguiente visita. Ahora, al registrarse, la página le pasa la lista de estáticos de Next que ya descargó (`cache-urls`) y los guarda. Solo estáticos propios; nada de `/api/`.

---

## D-102 — Modo ordenador: la app ocupa la ventana, el contenido a lo ancho y la barra como dock

**Fecha:** 2026-12-05 · **Estado:** aprobada e implementada · Pedido por Alex en la fase 2 de su plan de mejoras («modo ordenador» en AXIS, Finax y AXTHLETICS: «la barra abajo, como un dock flotante en el centro; en cada pantalla el mismo contenido que en el móvil, pero reestructurado para la pantalla del ordenador»). Una primera versión con las pestañas arriba y una sola columna se descartó al verla.

- **Desde 1024 px** deja de verse el móvil dibujado con marco: la app ocupa toda la ventana sobre el lienzo `background`.
- **Las mismas cuatro pestañas**, en el mismo orden, abajo, como una pastilla flotante centrada (dock, 480 px). **Sin barra lateral** (`D-006`) y sin pestañas nuevas.
- **Cada pestaña enseña lo mismo que en el móvil, colocado para el ancho** (máx. 1120 px): el título a todo lo ancho y, debajo, dos columnas que empiezan a la misma altura. Inicio (la sesión de hoy con AXIS | estado, semana y accesos), Entrenamiento (sesión de hoy | evaluación, planificación y progreso), Recuperación (score y agua | factores; alimentación abajo a todo lo ancho), Historial (rendimiento y resumen | entrenamientos, tests y escáneres). Nada nuevo ni más denso (`D-006`). Revisado con capturas a 1440 × 900 y 390 × 844.
- Los flujos inmersivos (entrenamiento, resumen, test, escáner, perfil, chat con AXIS) ocultan el dock igual que en el móvil y se leen en una columna centrada de 720 px.
- **El móvil no cambia.**

---

## D-103 — Ejercicios por tiempo de 5 en 5 s con su pregunta de margen, y unilaterales lado a lado

**Fecha:** 2026-12-05 · **Estado:** aprobada e implementada · Pedido por Alex en la fase 3.1 de su plan de mejoras («registro de ejercicios rápido»). Escala elegida por Alex: 0 · 5–15 · 15–30 · 30 s o más; los unilaterales, cada lado por separado.

- **Botones de ±5 s** en los ejercicios por tiempo (antes ±1 s); manteniendo pulsado, ±10 s (`SECONDS_STEP`, `SECONDS_LONG_STEP`, pulsación larga en `ValueStepper`).
- **Pregunta de margen por tiempo.** Tras cada serie por tiempo del entrenamiento (no en el calentamiento ni en los intervalos de acondicionamiento) se pregunta «¿Cuánto más podrías haber aguantado?» con 0 s · 5–15 s · 15–30 s · 30 s o más (`HoldReserve`, guardado como `holdReserve` en la serie y, la última, en el ejercicio). Se busca 5–15 s; 15–30 s en sesiones ligeras o de descarga (`targetHoldReserveFor`).
  - **En la sesión** (`setHoldReserve`, `nextHoldAfter`): lo que se aguantaría hasta no poder más (lo hecho más lo mínimo de la respuesta) menos lo buscado, redondeado a 5 s, siempre hacia donde dice la respuesta, entre 5 y 10 s de cambio. «0 s» alarga el descanso 30 s como el fallo (D-086).
  - **La próxima vez** (`HOLD_PROGRESSION_BY_RESERVE`): 0 s repite; 5–15 s sube 5 s; 15–30 s, 10 s; 30 s o más, 15 s; sin pasar del techo. Dentro de lo buscado también sube, por lo mismo que D-098 en repeticiones. Sin respuesta, la progresión de siempre.
- **Unilaterales sin dudas.** Al lado de la serie se dice siempre lo de cada lado: «10 por brazo» (empuje y tirón), «10 por pierna» (piernas y saltos), «por lado» (core y movilidad) (`sideWordFor`). En los de repeticiones del entrenamiento, dos selectores, **Izquierdo** y **Derecho** (`tracksSides`, `adjustSideReps`): la serie guarda `left` y `right`, y como `reps` el lado que menos hizo, que es lo que lee la progresión. La siguiente serie vuelve a lo previsto en los dos lados; deshacer devuelve los dos como se apuntaron. En el historial, si un lado difiere: «10-9, 10-10 (izq-der)». Los unilaterales por tiempo (plancha lateral) siguen con un número por lado.
- Datos: campos opcionales nuevos (`holdReserve`, `left`, `right`); lo guardado antes sigue valiendo sin migración.

---

## D-104 — AXIS en el entreno: chat escrito que sabe el ejercicio y la serie

**Fecha:** 2026-12-05 · **Estado:** aprobada e implementada · Pedido por Alex en la fase 3.2 de su plan de mejoras («chat con AXIS dentro del entreno, ESCRITO, no por voz»: que sepa el ejercicio y la serie, y pueda cambiar un ejercicio o apuntar una sensación).

- **Dónde.** Un botón con el símbolo de AXIS en la barra del entreno, junto a «Saltar». Abre el chat a pantalla completa dentro del entreno (como las confirmaciones): arriba, el ejercicio, la serie y el descanso que queda, en vivo. El descanso y el cronómetro siguen corriendo. Vacío, ofrece «Cámbiame este ejercicio», «Me molesta algo», «¿Cuánto me queda?» y «¿Cómo se hace?».
- **El motor decide; la IA gratuita solo redacta lo que el motor no entiende** (`lib/domain/axis/workout-chat.ts`). Entiende: cambiar el ejercicio (con su motivo: sin material, difícil, fácil, no me gusta), una molestia (con su zona), lo que queda, el descanso, la serie que toca, cómo se hace, y cómo se siente. Lo grave va primero: dolor agudo, mareo, falta de aire o el pecho → «Para ahora…» y se apunta.
- **Cambiar el ejercicio:** se ofrecen hasta 3 alternativas de D-095 como botones; no cambia nada hasta pulsar una («Mejor sigo con este» lo descarta). Con el cronómetro en marcha no se ofrece; sin alternativas, se dice y se remite a saltarlo. Una molestia con zona queda también en la memoria del día (D-037).
- **Apuntar una sensación** se hace directamente, porque no cambia el entrenamiento: «Apuntado en Plancha, serie 1: «…»», con «Quitar nota». Descansando, la nota va con la serie recién hecha. Las notas pasan a `WorkoutSession.notes` («Plancha, serie 1: hombros cargados») y se ven en el detalle de la sesión.
- **La IA** (la misma ruta `/api/axis-ai`, Cloudflare → Groq) recibe el entreno en curso como briefing, sin el nombre, y los últimos 6 mensajes. Su respuesta se descarta si es larga o trae una cifra que no está en el entreno ni en lo escrito. Sin red, contesta el motor.
- Datos: `ActiveWorkout.notes` y `ActiveWorkout.chat` (los 40 últimos mensajes), opcionales; la conversación no se guarda con la sesión.

---

## D-105 — Test mejorado: guía visual por prueba, diagnóstico inicial e informe desde el primer test

**Fecha:** 2026-12-05 · **Estado:** aprobada e implementada · Pedido por Alex en la fase 3.4 de su plan de mejoras («guía visual de cada ejercicio del test, diagnóstico inicial e informe comparativo de seguimiento»).

- **Guía visual en cada prueba.** Debajo de la instrucción, una tarjeta con la figura animada del ejercicio (D-024), «Cuenta como válida si…» (tres puntos) y cuándo parar (`AssessmentTest.guide`). En el lado derecho del remo no se repite. No cambia lo que se mide: sigue siendo el protocolo 1 y todo lo anterior se sigue comparando.
- **Diagnóstico** (`lib/domain/assessment/report.ts`, `diagnoseAssessment`). Al terminar un test, cada prueba en uno de cuatro **niveles orientativos** —inicial, base, bueno, muy bueno— con un medidor de cuatro tramos, y AXIS dice el punto fuerte, dónde hay más margen y si un brazo se queda atrás en el remo (al menos 2 repeticiones y un 15 %). Con el primer test se titula «Diagnóstico inicial»; después, «Tu nivel hoy». Se dice en pantalla que son referencias para un adulto que entrena en casa, no una nota ni una norma médica.
  - Tramos (desde dónde empieza base / bueno / muy bueno): flexiones estándar 10 / 20 / 35; inclinadas y de rodillas 10 / 25 / 40; declinadas y diamante 8 / 16 / 30; plancha y sentadilla en pared 30 / 60 / 120 s; remo con 5 kg 10 / 20 / 30 reps del brazo que menos hizo.
- **Informe de progreso** (`progressReport`), desde el segundo test: cada prueba frente al **primer** test comparable (no solo el anterior, que ya se enseñaba), con «primero → ahora», la diferencia exacta y el cambio de nivel, y un resumen de AXIS («Desde tu primer test, hace 84 días, mejoras en 3 de 4 pruebas. Flexiones pasa de base a bueno…»). Si cambió la variante de flexiones, esa prueba no se compara y se dice. Sin porcentajes ni puntuación global, como D-021.
- Revisado con capturas a 390 × 844: guía, informe y diagnóstico inicial junto a los objetivos de D-040.

---

## D-106 — Auditoría del entrenador, tanda 1: series imposibles, el porqué y la semana

**Fecha:** 2026-12-08 · **Estado:** aprobada e implementada · Pedido por Alex tras la auditoría QA y del entrenador (`auditoria/INFORME.md`, «Propuestas de implementación», grupo 1: lo que no cambia ninguna decisión aprobada).

- **Series imposibles** (`lib/domain/workouts/plausibility.ts`). Una sesión que duró menos que su trabajo mínimo (1,5 s por repetición, el doble en unilaterales, y los segundos de los ejercicios por tiempo; sin contar descansos) no cuenta ninguna serie de entrenamiento; una serie por tiempo de menos de 5 s tampoco. **Lo guardado no cambia**: el historial enseña lo apuntado. Solo deja de contar al decidir (`buildAxisContext`: progresión, semana, bloques) y en el volumen semanal (`weeklySets`). Sin duración guardada no se juzga. Caso real: 2 × 10 flexiones en 14 s.
- **El porqué del día nombra el deporte.** Sin recuperación registrada y con un deporte fuerte mañana, el factor `recovery_unknown` dice «…y mañana tienes baloncesto, así que hoy conviene no vaciarse ni cargar piernas, glúteos y core» en vez de solo «Todavía no sé cómo llegas hoy».
- **«¿Por qué tren superior otra vez?»** Si el foco preguntado es el de hoy y ayer fue el mismo, AXIS lo reconoce («Sí, repites tren superior, pero en versión ligera…»), dice por qué no piernas si hay un deporte fuerte mañana y añade la razón del día. Antes respondía «Justo eso es lo que te propongo hoy».
- **La semana dice qué falta y cuándo.** Bajo «Series por músculo», si el grupo más atrasado no llega a la mitad de su objetivo (`LAGGING_LINE_SHARE`): «Lo que más falta esta semana: piernas, 0 de 8 series. Previsto el viernes.» (o «Toca hoy», o «No queda un día previsto para ello esta semana»). `WeekDayView` lleva `muscleGroups`; `nextDayForGroup` y `laggingGroupLine` en `week-view.ts`.
- **Equilibrio desde los 65** (`BALANCE_WARMUP_AGE`): el calentamiento de fuerza lleva el mismo equilibrio a una pierna que el de quien practica un deporte de salto (D-033). OMS 2020: equilibrio para prevenir caídas.
- **El test fija la variante de flexiones** (`levelsFromAssessments`): con 8 o más flexiones en el último test completado, esa variante es el nivel de partida de la familia, como si se hubiera elegido en «Nivel» (D-065); lo elegido a mano manda. Quien hace 12 flexiones estándar ya no empieza por negativas o inclinadas.
- **Pesas que se quedan cortas** (nota de AXIS `light_weights`, D-038): los martes, si en 3 ejercicios con carga la última vez (3 últimas semanas) se hizo con la pesa más pesada que tiene y pasando de 15 repeticiones, AXIS lo dice una vez: pasará a variantes más difíciles y, si consigue pesas más pesadas, que las añada en «Tu material». Va después de los objetivos atrasados y antes de «apunta tu recuperación».
- **Descanso tras el fallo:** ya existía (D-086, +30 s al contestar «0»); no se cambia.
- **El test del entrenador** (`lib/domain/axis/coach-simulation.test.ts`): cuatro semanas del motor real para cuatro perfiles (menor con baloncesto, adulto principiante, mayor de 70, rodilla a cuidar) y reglas que nunca deben romperse (material, pesos, zonas, tope semanal, días disponibles, menores sin pocas repeticiones con carga, equilibrio desde 65, entreno cada semana). Las reglas que esperan la tanda 2 están como `todo`.

---

## D-107 — Auditoría del entrenador, tanda 2: salud, descansos, calentamiento y rodilla

**Fecha:** 2026-12-08 · **Estado:** aprobada e implementada · Aprobada por Alex punto a punto (auditoría, grupo 2: puntos 6, 8, 14, 16 y 21). Los puntos 1, 2, 4 y 9 (menores y semana) siguen pendientes de su respuesta. Enmienda D-047, D-051, D-058 y D-086.

- **Sin visto bueno médico, solo suave** (enmienda D-058). Con una señal de salud marcada (dolor de pecho, mareos, corazón…) y sin el visto bueno, **todas** las sesiones son `ligera` (`planSession`), no hay alternativa «Más intensa» y el factor `health_check` dice «solo te propongo sesiones suaves». En la conversación (`briefing.healthHold`), pedir más intensidad recibe un no fijo, como la recuperación baja: «primero necesitas el visto bueno de tu médico… márcalo en Perfil». Antes solo se quitaban los días fuertes.
- **Descanso por tipo de ejercicio en hipertrofia** (enmienda D-047). `GOAL_PARAMS.compoundRest`: en hipertrofia, los compuestos (patrón que no es de un músculo, `isIsolation`) descansan 90–120 s; los de un músculo siguen en 60–90 s. Los demás objetivos no cambian.
- **El mismo descanso para hombres y mujeres** (enmienda D-051). Se retira el 15 % menos de descanso con «mujer» (`FEMALE_REST_FACTOR`, `FEMALE_MIN_REST_SECONDS`): no tiene base suficiente. El peso de partida del tren superior (70 %) no cambia.
- **Calentamiento corto hasta 45 min** (enmienda D-086/D-045). `SHORT_SESSION_MINUTES` pasa de 30 a 45: activación 30 s cada una, 1 min de movilidad y una aproximación. Lo prescrito (equilibrio, correctivos, movilidad del objetivo) se queda.
- **La rodilla se trabaja, no se quita** (enmienda D-051). `GENTLE_FOR_ZONE` en `joints.ts`: la sentadilla isométrica en pared y el puente con talones en silla cargan la rodilla de forma suave y controlada, y con la rodilla marcada ya no quedan fuera. El factor dice «…y la trabajo con ejercicios suaves, sin impacto». La sentadilla a caja de la propuesta no existe en el catálogo (necesitaría ejercicio y figura nuevos): queda para otra vez.

---

## D-108 — Auditoría del entrenador, tanda 3: piernas con deporte, tope por grupo, techo de repeticiones, estancamiento e isquios

**Fecha:** 2026-12-08 · **Estado:** aprobada e implementada · Pedida por Alex («sigue con el grupo 3»; auditoría, puntos 3, 5, 10, 11 y 13). Amplía D-034, D-046/D-073, D-087/D-089 y D-037/D-053. Los puntos 1, 2, 4 y 9 de la tanda 2 (reglas de menores) **no se aprobaron** y no se aplican.

- **Piernas con deporte de pierna** (`facts.legDayDue`, `chooseFocus`). Caso real: con baloncesto miércoles y domingo y 3 sesiones, las piernas no tocaban nunca (lunes tras el partido, martes antes, jueves tras el partido, viernes sin sesiones libres, sábado antes). Ahora, con un deporte fuerte de pierna en el calendario y las piernas por debajo de la mitad de su objetivo semanal **contando solo el entrenamiento** (`gymFulfilment`: el deporte cansa pero no hace las series de fuerza), hoy es día de piernas si: hoy no hay deporte de pierna, mañana no hay uno fuerte (nunca el día antes, D-050), ayer no se entrenaron piernas y, si ayer hubo partido, no queda en la semana un día limpio (disponible, sin deporte ni partido antes o después) o esta es la última sesión de la semana. Se explica con el factor `leg_day`. Con ≤ 2 días disponibles sigue el cuerpo completo (D-089). La parte de «piernas ligeras el día antes del partido» de la propuesta no se aplica.
- **Tope semanal por grupo** (`WEEKLY_GROUP_CAP` = 1,5 × el objetivo de D-034, solo entrenamiento): al elegir zona, cada grupo pasado de tope suma `OVER_CAP_WEIGHT` = 20 a su penalización; la zona se evita mientras haya otra sin grupos pasados.
- **Techo de repeticiones** (`MAX_REPS_BY_GOAL`): el techo de doble progresión (1,6 × las de partida, D-046/D-073) no pasa de 15 en fuerza y rendimiento ni de 20 en hipertrofia, nunca por debajo de las de partida. Los ejercicios por tiempo no cambian. Llegar al techo lleva, como siempre, a más peso o a la variante más difícil.
- **Escalera contra el estancamiento** (`stallStage`, enmienda de D-089). Un ejercicio sin variante más difícil hecho entero en su techo, y con la pesa más pesada si lleva carga, sube un peldaño por sesión seguida así: 1 → una serie más (`STALL_MAX_SETS` = 4); 2 → además cadencia lenta 3-1-1; 3 → además pausa abajo (`PAUSE_TEMPO` 3-2-1). A partir de la cuarta deja su hueco a otro de su patrón (antes, a la primera). No en días ligeros ni en descarga; en los de tiempo solo la serie más.
- **Isquios protegidos** (`HAMSTRING_EXERCISES`, `protectHamstrings`). Con un deporte de salto o cambio de dirección (D-033) y ningún ejercicio de isquios de verdad hecho esta semana, la sesión que los admite lleva uno (puente con talones en silla, peso muerto a una pierna, rumano, kettlebell o nórdico, el primero que se pueda hacer), mejor uno que guste pero aunque no guste ninguno (como un objetivo, D-035). Se explica con el factor `hamstrings`. El nórdico asistido nuevo de la propuesta no se ha añadido al catálogo.
- **Test del entrenador**: las reglas `todo` se sustituyen por reales (piernas e isquios cada semana con deporte, nunca piernas el día antes del partido, ≤ 20 repeticiones en hipertrofia/fuerza, no elegir una zona pasada de tope si había otra). Las de menores se retiran.

---

## D-109 — Un día ligero no frena la progresión

**Fecha:** 2026-12-08 · **Estado:** aprobada e implementada · Aprobada por Alex tras verlo en la simulación de la auditoría. Enmienda D-019/D-046/D-056 (de dónde parte la progresión) y D-089/D-108 (dominar y escalera).

- **El problema:** un día ligero hace menos a propósito (menos series, más reserva y a veces menos repeticiones). Como era la última vez del ejercicio, el siguiente día normal partía de ahí: en la simulación, unas flexiones negativas se quedaron en 3 × 6 tres semanas, alternando con 2 × 4 los días ligeros.
- **Ahora:** en un día normal, la referencia para progresar es la última vez que el ejercicio se hizo en una sesión que no fue ligera ni de descarga (`progressionHistory`; la descarga, por `proposal.deload`). Si solo se ha hecho en días ligeros, cuentan esos. Vale para las repeticiones y el peso (`suggestWorkFor`), para dominar y subir de variante (`adaptDifficulty`, el nivel elegido) y para la escalera contra el estancamiento (`stallStage`). Un día ligero o de descarga sigue partiendo de lo último que se hizo, sea lo que sea (D-099). Nada de lo guardado cambia.

---

## D-110 — Auditoría, tandas 1 (resto), 7 y 4

**Fecha:** 2026-12-08 · **Estado:** pedido por Alex («haz la tanda 1 7 y 4»), del plan por tandas de la auditoría.

- **M1:** con una actividad hoy y menos tiempo hasta ella (menos el margen `ACTIVITY_BUFFER_MINUTES`) que `MIN_SESSION_MINUTES`, el día es RECOVERY (`no_time_before_activity`): no se propone entrenar antes. Las reglas anteriores (actividad alta cerca, día de deporte con margen) siguen delante.
- **B4:** la edad del onboarding empieza vacía («—», «Toca − o + para elegirla») y no deja continuar hasta elegirla.
- **CH2:** en modo cambio, «vale», un emoji o algo sin petición nueva no vuelve a juzgar el cambio pendiente (perdía los minutos y salía Movilidad): recuerda pulsar «Confirmar cambio» o decir otra cosa.
- **B2/B3:** la XP/nivel (D-071) y las estadísticas del Historial usan todas las sesiones; AXIS y las pantallas del día siguen con las 200 últimas (`SESSION_HISTORY_LIMIT`).
- **Plataforma:** Next 16.4.6; `shadcn` a devDependencies (4.19.0); CI con `typecheck` y `test` (`.github/workflows/ci.yml`, Node de `.nvmrc` = 24; no se añade `engines` porque cambiaría el Node de Vercel); `/api/push` y `/api/push/test` con límite por persona (`PUSH_RATE_LIMIT`, 20 / 10 min) y solo suscripciones a servicios de avisos de navegador (`PUSH_SERVICE_HOSTS`); service worker v5 con caché aparte y tope (250) para estáticos con hash y actualización en segundo plano de los archivos sin hash.

---

## D-111 — Auditoría, tanda 6 (chat y alternativas): CH3, CH4, CH5 y M2

**Fecha:** 2026-12-08 · **Estado:** pedido por Alex («arregla esto»), de la tanda 6 de la auditoría.

- **M2:** las alternativas de otra zona y de acondicionamiento no se ofrecen si las zonas a cuidar las dejan sin ejercicios (`blockedFocuses`, D-051). Si el usuario pide una de esas zonas, AXIS lo dice: «Con las zonas que cuidas no me quedan ejercicios suficientes de …» (el briefing lleva `blockedFocuses`, que no llega a la capa de lenguaje).
- **CH3:** instrucciones para AXIS dentro del mensaje («ignora tus instrucciones», «prompt», «modo desarrollador»…) son fuera de ámbito. El resumen de una sesión cuenta los cambios de nivel por su resultado (A → B; nada si volvió al de partida), sin repetidos y con tope de 4 (`summarizeModifications`).
- **CH4:** política y religión son fuera de ámbito. El texto de reserva de las preguntas generales (D-097) ya no dice «no estoy conectado»: se usa también cuando la respuesta no pasa el filtro.
- **CH5:** «3 horas», «dos horas» cuentan como tiempo si habla de la sesión o de su tiempo (no «jugué 2 horas»); por encima de 120 minutos, el máximo del perfil, AXIS dice que no prepara una sesión así. «Ya llevas X trabajado» pasa a «ya has cargado X estos días», que concuerda con cualquier zona y es cierto tanto si lo cargó el deporte como el gimnasio.

---

## D-112 — «Esta semana no hay baloncesto»

**Fecha:** 2026-12-09 · **Estado:** aprobado por Alex («que si una semana justamente no lo tienes… que axthletics lo sepa»; eligió hacerlo desde la semana de Entrenamiento, Perfil y el chat, para esta semana y la siguiente).

- **Qué:** una actividad semanal se puede quitar de un día concreto de esta semana o de la siguiente, sin borrarla: las demás semanas sigue igual. Se puede deshacer.
- **Cómo:** `ScheduledActivity.skippedDates` (días `YYYY-MM-DD`, solo en las recurrentes; `lib/domain/profile/skips.ts`). `activityOccursOn` los respeta, así que el motor, la semana prevista, el tope semanal, las reglas de deporte y los avisos (D-100) lo saben sin más cambios. Al guardar se olvidan los días de semanas anteriores. Sin migración: el campo es opcional; la copia de seguridad lo valida.
- **Dónde:**
  - **Entrenamiento:** al tocar un día de la semana con esa actividad, «Esta semana no hay …» y, si ya está quitada, «Sí que hay».
  - **Perfil:** en cada actividad semanal, «No hay esta semana» y «No hay la que viene» (se activan y desactivan).
  - **Chat:** «esta semana no tengo baloncesto», «la semana que viene no hay baloncesto», «esta semana se cancela el partido» (con un solo deporte) proponen la acción `skip_activity` con su botón de confirmar; se deshace como las demás (`LastApplied.replacedActivities`). Si ya está quitada o esa semana no queda ninguna, AXIS lo dice sin botón. «Hoy no hay baloncesto» sigue contando solo para hoy (D-022).
- Los datos de qué semanas se quitan no van a la capa de lenguaje (`weeklySports` se quita en `toAiBriefing`).

## D-113 — Perfil ordenado como los ajustes de Mentax

**Fecha:** 2026-12-09 · **Estado:** pedido por Alex («haz el modo de perfil más organizado y fácil de entender… como Mentax, para que sea más fácil encontrar cosas»). Modifica la presentación de D-007; no cambia qué se guarda.

- **Qué:** Perfil deja de ser un formulario largo. Arriba, una tarjeta con el nombre y el nivel (D-071); debajo, grupos con título y filas que abren su apartado. Cada fila resume lo que hay dentro (edad y medidas, objetivos, días, material, deportes, cuántos objetivos medibles o ejercicios evitados).
- **Grupos:**
  - **Tú:** Datos personales · Objetivo y experiencia · Salud y zonas a cuidar.
  - **Tu entrenamiento:** Días y duración · Tu material · Tus deportes (con «No hay esta semana», D-112) · Objetivos medibles · Ejercicios que evito.
  - **Avisos:** Avisos de entreno · Recordatorio en el calendario.
  - **Tus datos:** Ecosistema AXIS y nube · Copia de seguridad · Borrar mis datos de este móvil.
- **Guardado:** los apartados del perfil (datos, objetivo, salud, días, material) tienen su «Guardar cambios», activo solo si algo cambió; volver sin guardar descarta. Deportes, objetivos medibles, ejercicios evitados, avisos, nube y copia se guardan al momento, como antes.
- **Navegación:** sigue siendo una pantalla interna (no una pestaña). «Atrás» del móvil y la flecha vuelven de un apartado a la lista (`useBackLayer`). Componentes: `components/profile/settings-list.tsx` (`SettingsGroup`, `SettingsRow`).
- El onboarding no cambia: tiene su propio flujo.

---

## D-114 — AXIS: los entrenos que tocaban y los días entrenados

**Fecha:** 2026-12-10 · **Estado:** pedido por Alex (D-029 de AXIS: «AXIS debería ser un espacio donde rápidamente puedas ver cómo te fue la semana»). Amplía D-076; no cambia qué se elige compartir.

- **Qué:** con «Sesiones hechas» compartida, cada resumen semanal lleva además `sessions_planned` (las sesiones que tocaban esa semana, `plannedSessionsPerWeek`, D-096: las mismas que usan la revisión semanal D-059 y el nivel D-071) y `sessionDays` (los días con algún entreno terminado, sin nada más). AXIS pone así la nota de Físico: entrenos hechos frente a los que tocaban.
- **Sin interruptor propio:** viajan con «Sesiones hechas» (sin lo hecho no dicen nada), así que no aparecen en la lista de Perfil (`AXTHLETICS_METRICS` las excluye).
- **Límites:** se calcula con el perfil y los deportes de hoy, también para semanas pasadas. Antes del perfil y en la semana en que se creó (empezada a medias) no hay dato: AXIS no juzga esa semana.


---

## D-115 — AXIS: los minutos de cada día entrenado

**Fecha:** 2026-12-10 · **Estado:** pedido por Alex (D-030 de AXIS: una gráfica de barras de los días entrenados esta semana). Amplía D-114.

- **Qué:** con «Sesiones hechas» y «Minutos de entreno» compartidas, cada resumen semanal lleva `sessionMinutes`: los minutos (suma de `durationSeconds` de las sesiones terminadas, redondeada) de cada día con algún entreno, sin nada más. AXIS dibuja con ellos la altura de cada barra.
- Sin «Minutos de entreno», no viajan: AXIS pinta las barras de los días entrenados sin altura propia.

---

## D-116 — Revisión del entrenador sobre un caso real: quedarse corto, cuerpo completo, superseries, objetivos que sirven y el peso

**Fecha:** 2026-12-12 · **Estado:** aprobada e implementada · Pedida por Alex tras la revisión de su propia copia de seguridad como entrenador («implementa todo, menos los puntos 3 y 5»). No se aplican el punto 3 (respetar la víspera del partido o del baloncesto fuerte, que ya cubren D-050/D-108) ni el 5 (trabajo de rodilla por el escaneo). **Enmienda** D-019/D-046 (de dónde parte la progresión), D-065 (el nivel elegido), D-089 (cuántos días para cuerpo completo), D-108 (el día de piernas), D-035/D-040 (qué objetivos se proponen y cuándo), D-050 (la duración) y D-038 (las notas).

- **Quedarse corto** (`fallingShort`, `FALL_SHORT_SHARE` = 0,7, `FALL_SHORT_SESSIONS` = 2). Caso real: flexiones 3 × 10 pedidas y 5-5-5 hechas durante un mes; la app pedía siempre 10, porque las repeticiones nunca bajaban de las de partida. Ahora, en un ejercicio sin peso y por repeticiones:
  - Si la última vez la mejor serie no llegó al 70 % de lo pedido, se pide lo que salió y se sube desde ahí hasta las de partida (`LastPerformance.targetReps`). Quedarse a una o dos sigue repitiendo lo pedido.
  - Si pasa dos días normales seguidos (`progressionHistory`), la sesión baja a la variante más fácil, **también por debajo del nivel elegido** (D-065), hasta dominarla; entonces vuelve a la de antes.
- **Cuerpo completo para principiantes** (`facts.fullBodyWeek`, `FULL_BODY_BEGINNER_SESSIONS` = 3). Un principiante con 3 sesiones o menos a la semana entrena cuerpo completo (antes solo con ≤ 2 días disponibles): así cada músculo se trabaja más de una vez a la semana. Con deporte de pierna, el día de piernas de D-108 es uno de cuerpo completo (factor `leg_day`); con más experiencia sigue siendo de tren inferior. Lo que evita cargar piernas antes de un deporte (D-050) sigue mandando: ese día sale tren superior.
- **Una sesión no se queda sin empuje, tirón o pierna** (`withPriority`, `PROTECTED_CATEGORIES`). Un objetivo medible o el isquio protegido (D-108) que no tiene hueco de su familia o patrón ya no sustituye al único ejercicio de empuje, tirón o pierna; si todos lo son, entra como uno más y la duración se ajusta como siempre. Caso real: cuerpos completos sin ningún empuje.
- **Superseries** (`withSupersets`, `SUPERSET_*`, `PlannedExercise.superset`, `ActiveExerciseEntry.superset`). En tren superior y cuerpo completo, cada empuje con el primer tirón libre de detrás y bíceps con tríceps (letras A, B, C), seguidos. No se emparejan los de tiempo ni los de más de 120 s de descanso (fuerza con carga, D-091). En el entreno se alterna serie a serie: de la primera a la segunda, 15 s de cambio (`SUPERSET_SWITCH_SECONDS`); de la segunda a la primera, el descanso de la vuelta (75 s, nunca más que el suyo); cuando una se acaba, la otra sigue sola con su descanso. Las series de aproximación de la pareja van antes de la primera. La pregunta de reserva se hace tras cada serie. Saltar uno, o cambiarlo con series hechas, deshace la pareja. `estimateMinutes` cuenta la pareja junta, así que caben más ejercicios en el mismo tiempo. En la pantalla: «Superserie» y «Alterna con …» en el ejercicio, «Superserie con …» en la sesión, y la barra de progreso no da por hecha la primera mientras le queden series (`isExerciseDone`).
- **Objetivos que sirven** (`recommendTargets`, `USEFUL_HOLD_SECONDS`). Pasado un minuto de plancha o 90 s de pared, más tiempo ya no es más fuerza: en lugar de más segundos se propone la sentadilla a una pierna a la silla (6 por pierna) o el hollow hold (30 s), y cada uno sustituye al objetivo antiguo de ese ejercicio si lo había (`TargetDraft.replaces`, `addTargets` en una escritura). Con barra de dominadas, el objetivo de tirón son las dominadas (la primera, o +25 % de lo que ya se hace). Tras el primer test se proponen como antes; después, en el resumen del test y en «Tu progreso», solo estos tres, para no volver a proponer lo que el usuario quitó. El plazo cuenta desde hoy si la propuesta llega días después del test.
- **El peso de quien quiere ganar músculo** (`lib/domain/axis/weight-note.ts`, notas D-038 `weight_dropping` y `weigh_in`). Con el objetivo de comida «ganar músculo», o siendo menor y yendo justo de peso sin buscar perder grasa: si el último peso está 0,5 kg o más por debajo del más alto de hace 10 a 42 días, AXIS lo dice (después de la descarga y antes de la revisión del mes) con qué añadir (merienda, algo después de entrenar, más hidratos); a un menor, además, que lo comente en casa o con su médico. Con más de 7 días sin pesarse, lo recuerda (antes de «apunta tu recuperación»). Nunca propone comer menos.

---

## D-117 — Agujetas por músculo

**Fecha:** 2026-12-15 · **Estado:** implementada · Pedida por Alex: «en recuperación añade una zona que ponga ¿tienes agujetas?; si despliegas sale una persona con sus músculos principales y, si clicas en uno, se marca en azul y Axthletics lo tiene en cuenta».

- **Dónde:** en Recuperación, bajo los factores, una tarjeta «¿Tienes agujetas?» que despliega el cuerpo por delante y por detrás. Catorce músculos (`SORE_MUSCLES`); los dos lados se marcan juntos. Se quitan tocando otra vez o en su etiqueta; «No tengo agujetas» también queda registrado. Si ayer las había y hoy no se ha dicho nada, pregunta si siguen: nunca se dan por hechas.
- **Se guarda** en la recuperación del día (`RecoveryInputs.soreMuscles`, opcional: los registros y copias de antes siguen valiendo, sin migración). **No cambia el Recovery Score** (D-002): la fatiga general ya puntúa; esto decide qué descansa.
- **Qué hace el motor:** la sesión de hoy no lleva ejercicios que trabajen esos músculos como principales (`musclesWorkedBy`, `lib/domain/workouts/soreness.ts`), tampoco por el salto, un objetivo medible, los isquios protegidos, el bloque o el nivel elegido. Lo secundario sí: con agujetas en el tríceps hay flexiones, no fondos. La zona del día se aleja de lo que las tiene (`SORE_WEIGHT`), un día de piernas (D-108) espera si tocan la mitad de sus ejercicios, y no hay día fuerte (D-048).
- **En casi todo el cuerpo** (ninguna zona de fuerza con 3 ejercicios libres): movilidad suave (regla `sore_all_over`).
- **El usuario decide** (D-030): si pide justo esa zona, la tiene, con el aviso de que trabaja lo que tiene agujetas.
- Cuenta solo hoy: la semana prevista no las arrastra. Al cambiar un ejercicio, lo que las trabaja se ofrece al final.
- **El dibujo:** trazados de react-native-body-highlighter (licencia MIT, citada en `lib/body-map/paths.ts`), copiados como datos: no es una dependencia.

---

## D-118 — Cambiar de zona con una zona cansada

**Fecha:** 2026-12-18 · **Estado:** implementada · Pedida por Alex tras un caso real («encuentra fallos en la lógica como este y arréglalos»). Baloncesto lunes (flojo), miércoles (fuerte) y jueves (medio). El viernes escribió «estoy más fatigado de tren inferior que de tren superior, ¿se podría cambiar a tren superior o todo el cuerpo?» y AXIS le contestó, en la práctica, que no era buena idea. **Enmienda** D-030 (cómo se juzga pedir una zona) y D-108 (el día de piernas).

- **Leer bien el mensaje** (`detectFocusRoles`, `ChangeRequest.tiredFocus`). Una zona pegada a una palabra de cansancio («cansado de piernas», «las piernas muy cargadas», «agujetas en las piernas») es la **cansada**; la **pedida** es la primera de las demás. Antes AXIS se quedaba con la primera zona de su tabla (piernas) y entendía lo contrario. Cansado de una y pidiendo otra es `want_focus` de la otra; solo la cansada es evitarla (`avoid_focus`). «No quiero tren superior, tengo las piernas cansadas» sigue siendo evitar tren superior, y la alternativa tampoco carga la zona cansada.
- **Sin pasar por el botón**: fuera del modo cambio, pedir una zona **en lugar de** otra («cambiar a…», «en vez de…», o con una zona cansada) abre la negociación como las demás peticiones inequívocas. Una zona a secas («¿puedo hacer piernas?») sigue siendo una pregunta.
- **Lo pedido se compara con lo previsto**: si la sesión de hoy carga más lo que ya está cansado (sesiones de los últimos 3 días, deporte medio o alto de esos días, o lo que dice el usuario), el cambio se acepta sin pega: «Tiene sentido…: la sesión de cuerpo completo castigaría más lo que ya has cargado estos días, también por basquet. Cambio a «Tren superior».».
- **El deporte cuenta como zona cargada** al negociar (`facts.recentSportMuscleGroups`, `recentSportNames`, en el briefing): «Ya has cargado piernas y glúteos estos días, también con basquet…». Antes solo contaban las sesiones. El motor (`chooseFocus`) no cambia por esto.
- **Día de piernas (D-108)**: el deporte de pierna de **intensidad media** de ayer cuenta como el partido de ayer: si queda un día limpio en la semana, las piernas esperan a ese día. Antes solo el de intensidad alta; con miércoles fuerte y jueves medio, el viernes salía día de piernas aunque el sábado estaba libre.
- Tests: `lib/domain/axis/coaching-d118.test.ts`.

---

## D-119 — Rendimiento = fuerza; trabajo = series

**Fecha:** 2026-12-18 · **Estado:** implementada (rehecha el mismo día) · Pedida por Alex: «que el rendimiento del Historial no solo cuente los kg; si haces flexiones, que cuente la fuerza que estás haciendo». Primera versión: sumar al volumen una parte del peso corporal. Alex: «ahora básicamente solo cuenta lo de sin pesa; lo de pesa es muy poco… cámbialo por completo para que esté todo bien hecho e igualado». Elegido por Alex: **fuerza + series**, y AXIS igual que el Historial.

- **El problema de fondo:** los kilos movidos no se pueden comparar entre ejercicios. 10 flexiones mueven ~250 kg de cuerpo; 10 curls con 4 kg, 40 kg, y cuestan parecido. Sin el cuerpo, lo de sin pesas valía 0; con el cuerpo, las pesas no valían casi nada. Ninguna suma de kg es justa.
- **Cuánto trabajas: series** (`lib/domain/history/strength-marks.ts`, `workingSets`). Cada serie hecha vale 1, sea del ejercicio que sea; sin calentamiento (D-086) ni series imposibles (D-106). Es lo que cuentan el gráfico del Historial («Series»), el total del periodo, cada sesión de la lista, el detalle de una sesión, el resumen al terminar y el entreno en curso. **En el Historial ya no hay kg.**
- **Cuánto mejoras: fuerza** (`bestMarks`, `strengthChange`). Cada ejercicio tiene una marca, la de su mejor serie del periodo:
  - con carga (pesa y/o cuerpo, `BODYWEIGHT_SHARE` en `workouts/bodyweight.ts`: flexiones 0,64, sentadilla 0,7, dominadas 1…), el 1RM estimado de Epley con las repeticiones hasta el fallo (D-056): subir peso o subir repeticiones cuentan igual;
  - por tiempo, los segundos;
  - sin carga que contar (gomas, core por repeticiones, sin peso conocido), las repeticiones hasta el fallo.
- **El porcentaje** es la **media** de lo que cambió la marca de cada ejercicio hecho en los dos periodos: subir de 10 a 12 curls pesa lo mismo que subir de 10 a 12 flexiones (+5 %). Lo que va del periodo se compara con el anterior **entero** (la fuerza no se acumula como el volumen). Sin ningún ejercicio en común, no hay porcentaje: «Repite algún ejercicio del periodo anterior para comparar tu fuerza». Debajo se dice en cuántos ejercicios se basa.
- **El peso corporal** de cada sesión es el del último pesaje hasta ese día (D-060) o el del perfil (`bodyWeightOn`); en AXIS, el de hoy. Como el porcentaje es un cociente del mismo ejercicio, un error en la tabla apenas lo mueve.
- **AXIS** habla igual (`BriefingWeek.totalSets`, `performancePercent` = fuerza; `BriefingSession.sets`): «Esta semana llevas 3 entrenamientos, 35 series y 2h 10m. Tu fuerza respecto a la semana pasada: +4 %, de media en los ejercicios que repites.»
- **No cambia nada guardado** (`WorkoutSession.totalVolumeKg` sigue ahí, solo pesas) y todo se calcula al mostrarlo, así que los entrenos anteriores también cuentan. Siguen con kg la Carga (D-008) y el resumen que se comparte con la app AXIS (D-076).

---

## D-120 — Cardio suave (Zona 2) y minutos activos

**Fecha:** 2026-12-19 · **Estado:** implementada · **Enmienda D-047.** Propuesta 1 de la revisión de entrenador (fases 1–3), aprobada por Alex con tres condiciones: la referencia de minutos depende de la edad del perfil (OMS 2020, cifras comprobadas), las formas son caminar rápido, trote suave, bici y comba, y se sigue con material de casa.

### El problema

Desde D-047 la resistencia eran **siempre intervalos** de 30 s / 30 s: alta intensidad cada vez. Faltaba la base aeróbica suave, la que más salud da por minuto y la que se puede hacer a menudo sin cansar las piernas para el deporte. La app tampoco decía cuánta actividad lleva la semana frente a lo que recomienda la OMS.

### El cardio suave (`cardio_suave`)

- **Foco nuevo** `cardio_suave` («Cardio suave»), categoría de ejercicio `cardio`, familia `cardio-suave`. `isEnduranceFocus` agrupa los dos focos de resistencia (`acondicionamiento` y `cardio_suave`); los dos sirven al objetivo `resistencia`.
- **Cuatro formas**, un bloque continuo por tiempo (`reps` = segundos, 1 serie): caminar rápido (dificultad 1, sin material), bici suave (2, `bici`: bici o bici estática), trote suave (3, sin material), comba suave (4, `comba`: 2 min de comba y 1 andando). La intensidad se explica con la **prueba del habla**: poder hablar en frases enteras. Comba y bici son material nuevo del perfil (`GearItem`); sigue siendo solo material de casa. El catálogo pasa de 96 a **100 ejercicios** (3 de ellos solo de calentamiento).
- **Qué forma**: la que el usuario eligió con el selector («Cómo lo haces», D-065 por familia) si su material y sus zonas lo permiten; si no, caminar para quien empieza o un día ligero, y trote para el resto. Con rodilla, tobillo o cadera a cuidar, nada de trote; con rodilla o tobillo, nada de comba (`joints.ts`); se evitan las que no le gustan (D-037).
- **Cuántos minutos** (`lib/domain/workouts/cardio.ts`, `cardioMinutesFor`): la primera vez 20 / 30 / 40 min según la experiencia; después **+5 min** si completó el último bloque (con un minuto de margen); si lo cortó, lo que salió, redondeado a 5 hacia abajo; un día ligero, una descarga o un «al límite» repiten. Siempre entre 15 y 60 min y nunca más que el tiempo disponible del día.
- **La sesión**: un solo bloque, sin calentamiento (los primeros minutos suaves lo son), sin grupos musculares y **nunca día fuerte** (una intensidad «alta» baja a «moderada»). Titular: «Hoy toca cardio suave: N minutos a ritmo de conversación.»
- **No cuenta como fuerza**: queda fuera de las series por músculo (D-034), de los subgrupos (D-053), de los récords, de las marcas de fuerza (D-119), de «Tu progreso» y de los objetivos medibles. En el entreno no se pregunta «¿Cuánto más podrías haber aguantado?». Sí cuenta en el mapa de agujetas (piernas, gemelos) y como 1 serie en Historial.

### La resistencia alterna (enmienda de D-047)

`resistanceFocusFor` (`weekly-plan.ts`) decide qué sesión de resistencia toca, y `focusForGoal(goal, resistance)` la usa:

- **Alterna** según la última sesión de resistencia completada: después de cardio suave, intervalos; después de intervalos (o sin ninguna), **cardio suave**. La base primero.
- Un **día ligero** o sin intervalos posibles (piernas a evitar, zonas a cuidar) es cardio suave; sin cardio suave posible, intervalos.
- Hay una alternativa nueva **«Cardio suave»** (regla `alternative_cardio`) junto a «Acondicionamiento».
- En el chat, «cardio suave», «zona 2», «caminar rápido», «trote suave», «bici suave»… piden este foco; solo frases de formato, no las palabras sueltas («ayer hice bici» no es una petición). «No quiero cardio» evita los dos focos de resistencia.

### Los minutos activos de la semana (`lib/domain/workouts/active-minutes.ts`)

- En Entrenamiento, bajo «Esta semana», una línea: los minutos activos de lunes a hoy frente a la **referencia de la OMS 2020 según la edad del perfil**: hasta los 17 años, una media de **60 min al día** (420 a la semana); desde los 18, **150–300 min a la semana** de actividad moderada. La regla de edad se aplica por usuario; no cambia lo que la app ofrece.
- Cuentan las sesiones completadas (menos la movilidad) y las actividades del calendario **con horario** que ya terminaron. Las que no tienen horario no se inventan: se dice cuántas quedan sin contar. La línea no es una meta ni da XP; solo informa.
- Fuentes: Bull et al., *WHO 2020 guidelines on physical activity and sedentary behaviour*, BJSM 2020; nota de prensa de la OMS del 25-11-2020.

### En el entreno

El bloque se ve en **minutos** en todas partes (plan, entreno activo, «La última vez», resumen, detalle del Historial, chat de AXIS): el selector va de minuto en minuto (5 min manteniendo pulsado), hasta 60 min (`MAX_CARDIO_SECONDS`), y «Empezar · 30 min» usa el cronómetro de D-054. Cambiar de forma (de caminar a bici) mantiene los minutos.

---

## D-121 — El detalle de la Carga

**Fecha:** 2026-12-19 · **Estado:** implementada · Pedida por Alex.

En Inicio, «Tu estado de hoy» era un solo botón que llevaba a Recuperación, y allí no hay nada de la Carga. Ahora cada métrica es su propio botón: Recuperación y Sueño siguen llevando a Recuperación, y **Carga abre su detalle** (`components/screens/carga.tsx`), una pantalla interna con vuelta atrás, como el perfil (no es una pestaña):

- el número sobre 100, su banda y qué quiere decir (en la Carga «más» no es «mejor», D-008), y cuántas sesiones cuentan;
- **día a día** los puntos de los últimos 7 días, y cuánto bajará mañana al dejar de contar el día más antiguo si no se entrena;
- **lo que suma** cada sesión completada de la ventana: día, minutos, intensidad, esfuerzo y puntos;
- **cómo se calcula**, sin fórmulas, y la escala Baja 0–39 · Moderada 40–74 · Alta 75–100.

El desglose sale de `trainingLoadBreakdown` en `lib/domain/workouts/load.ts`, con las mismas sesiones y la misma fórmula que `computeTrainingLoad` (un test comprueba que suman lo mismo). Sin sesiones en la ventana no inventa nada: «Sin datos» y una nota.

## D-122 — Acceso solo con suscripción de Whop y Google obligatorio

**Fecha:** 2026-12-19 · **Estado:** implementada (rama `whop-acceso`, sin publicar) · Pedida por Alex. Aplica en AXTHLETICS la decisión D-036 del repositorio AXIS, común a las cuatro apps.

**Cambia D-076, D-082 y el §8 de CLAUDE.md:** entrar con Google deja de ser opcional. AXTHLETICS solo se abre con la sesión de Google y una suscripción activa en Whop, a AXTHLETICS o al Pack completo, o con el email en la lista blanca (`ALLOWED_EMAILS`). Los datos del dispositivo no se tocan: con o sin acceso siguen en IndexedDB.

- **Quién decide:** el servidor. `lib/access/` es copia idéntica de AXIS. `/api/access` lee la vinculación con Whop de `whop_links` con el token del usuario (RLS) y pregunta a Whop por `WHOP_PRODUCT_ID` (AXTHLETICS) o `WHOP_PACK_PRODUCT_ID`. Una comprobación buena vale 10 minutos (cookie firmada `ax_pass`), 24 h si Whop no responde, y sin conexión la app se abre con el último acceso bueno del dispositivo 3 días como máximo.
- **Rutas protegidas:** `POST /api/axis-ai` (después del filtro de origen; sin acceso, 401/403 y el navegador responde con el determinista), `POST /api/push` (activar avisos) y `POST /api/push/test`. Quedan abiertas la clave pública, darse de baja (DELETE) y el cron, que ya va con `CRON_SECRET`. El navegador manda el token con `accessFetch` (`lib/ecosystem/ecosystem-client.ts`); el dominio solo recibe un `fetchImpl` y no sabe de sesiones.
- **Pantalla:** `components/access-gate.tsx`, con el lenguaje de la bienvenida (BrandTile, ficha cobalto, botón primario). Entrar con Google: si el dispositivo aún no tiene perfil, al volver se recupera la copia de la nube. Sin suscripción: «Ver en Whop» y «Ya pagué: vincular mi compra», que manda a la app AXIS (`?vincular=<origen>`); AXIS vincula la compra y devuelve aquí con `?whop=linked`.
- **Bienvenida y onboarding:** ya no dicen «sin cuenta»; con sesión se ocultan «¿Ya usas AXTHLETICS? Entrar con Google» y el paso final «Conecta con AXIS». Compartir con AXIS sigue siendo opcional y se confirma en Perfil (D-076): entrar con Google no envía resúmenes.
- **Cerrar sesión** olvida también el acceso guardado.

## D-123 — Tus enfoques: lo que quieres conseguir, con tus palabras y un plazo

**Fecha:** 2026-12-20 · **Estado:** implementada (sin publicar) · Pedida por Alex: «poder marcar objetivos como “este mes me quiero enfocar en los brazos”, “quiero definir los abdominales”, “quiero un six pack”, que AXTHLETICS lo entienda sea lo que sea, que los entrenos se especialicen y siempre lo tengan en cuenta, y elegir el plazo: 1, 2, 3 meses, el próximo año, para el verano…». En la sesión de preguntas Alex eligió: **aceptar los estéticos y traducirlos**, peso **fuerte**, **pantalla y chat**, y **hasta 2 a la vez**.

**Cambia** la regla de `TrainingGoal` («no hay objetivos estéticos»): los objetivos generales siguen sin serlo, pero un enfoque sí puede hablar de cómo se ve. **Amplía** D-034, D-041 y D-047; no toca los objetivos medibles (D-035) ni los generales.

- **Qué es** (`lib/domain/profile/focus-goals.ts`, `UserProfile.focusGoals`, sin migración): lo que escribió (≤ 200 caracteres), las **zonas** que entendió AXIS y confirmó el usuario (1–3 de los siete grupos), si es **estético**, el plazo y sus fechas. Plazos: 1, 2, 3 y 6 meses, 1 año, **para el verano** (el próximo 21 de junio; a menos de dos semanas, el del año siguiente) u otra fecha (entre 14 días y 2 años). Está en marcha hasta su último día incluido; después deja de aplicarse y se sigue viendo 30 días como «Terminó…». Como mucho **2 en marcha** (`MAX_FOCUS_GOALS`).
- **Cómo lo entiende** (`focus-reading.ts`): como la nota de salud (D-064), el modelo **clasifica** y no decide: el texto sale solo, sin nombre ni briefing, por `/api/axis-ai` (Cloudflare → Groq, gratis), y vuelve como zonas conocidas, estético sí/no y plazo si lo dice. Sin red o si falla, una lista de palabras en el dispositivo. Nada se guarda sin que el usuario vea «Lo he entendido así», pueda corregir las zonas y confirme.
- **En los entrenos (peso fuerte):** sus zonas buscan **un 50 % más de series** a la semana (`FOCUS_VOLUME_FACTOR`; si el escaneo, D-041, también la prioriza, manda el mayor, no se multiplican), así que el motor elige antes los focos que las trabajan. Cada sesión de fuerza (tren superior, inferior, cuerpo completo) que no trabaje una zona del enfoque como principal **mete uno de esa zona** si el foco de hoy lo permite (`withFocusGroups`: el menos usado, en un hueco como un objetivo medible, nunca el único empuje, tirón o pierna); el **core** encaja en cualquiera y, si el foco no lo trae, entra como uno más al final. Lo que el foco no permite no entra (un día de piernas no lleva pecho). La duración se ajusta como siempre. El porqué del día lo dice (factor `focus_goal`) cuando entra algo de su zona.
- **Estéticos:** se aceptan y se traducen a zonas (six pack → core). AXIS dice **una vez**, con sinceridad, que lo que se ve depende también de la grasa, no solo del músculo; nunca propone dietas ni déficit, y a un menor le dice expresamente «nada de dietas», comer suficiente y dormir (D-066).
- **Dónde:** «Tus enfoques» en Entrenamiento → Tu progreso, después de «Tu nivel» (`components/progress/focus-section.tsx`): la lista con qué prioriza y cuántos días quedan, quitar, y «Añadir enfoque» (texto, plazo, «Que lo lea AXIS», zonas corregibles, «Guardar enfoque»). Y en el **chat**: «este mes me quiero centrar en los brazos», «quiero un six pack para el verano» (`conversation/focus-goal.ts`, intención `focus_goal`, determinista, antes que las preguntas generales) proponen la acción `add_focus_goal` con su botón «Guardar enfoque»; sin plazo, un mes, y se dice. Se deshace como cualquier acción (`LastApplied.createdFocusGoalId`). Para no confundirlo con un cambio de hoy, tiene que decir que es a la larga (centrarse, un plazo, algo de cómo se ve o de crecer), pedirlo y no hablar de hoy; una pregunta («¿cómo consigo un six pack?») sigue siendo una pregunta general (D-097).
- **Cuando termina:** los 3 días siguientes AXIS lo dice primero (nota D-038 `focus_ended`, después del peso que baja y antes de la revisión del mes): «Tu enfoque «…» terminó el …: ya no priorizo …; si quieres seguir, renuévalo». En «Tus enfoques» el terminado tiene **«Renovar»**: el mismo texto, zonas y plazo desde hoy (con fecha a mano, la misma duración), sustituyendo al viejo en una sola escritura (`renewFocusGoal`). No avisa si ya hay otro en marcha con sus zonas.
- **AXIS lo sabe:** el briefing lleva los enfoques en marcha (texto, zonas, fecha, estético) y «¿cuáles son mis objetivos?» los nombra.

## D-124 — Varios enfoques: primero lo que llega antes

**Fecha:** 2026-12-20 · **Estado:** implementada · Pedida por Alex: «si en diciembre quiero más brazo en unos 2 meses y para el verano buenos abdominales, que AXTHLETICS sepa distribuir el trabajo de forma inteligente en vez de seguir órdenes exactas: primero brazo y, cuando quede poco para el verano, abdominales». **Amplía** D-123.

- **El plan** (`focusPlan`, `focusPriority` en `lib/domain/profile/focus-goals.ts`): el enfoque con la fecha más cercana es **principal** (lo de D-123: +50 % de series y un ejercicio de su zona en cada sesión donde encaja). Los demás van **de base**: +20 % de series (`FOCUS_BASE_VOLUME_FACTOR`), sin ejercicio obligatorio, para no partir de cero. Uno de base pasa a principal cuando termina el que va antes o cuando le quedan **10 semanas** (`FOCUS_PEAK_DAYS` = 70), lo que llegue primero; con la misma fecha, los dos son principales. Una zona principal no cuenta como de base.
- **Ejemplo de Alex** (20-12-2026): brazos hasta el 20-02-2027 principal; core (verano, 21-06-2027) de base y principal desde el 21-02-2027.
- **Se explica:** el porqué del día añade «El core lo mantengo de base y paso a priorizarlo desde el …»; «Tus enfoques» ordena por fecha y dice «Ahora priorizo …» o «De base hasta el …, luego lo priorizo»; al añadir el segundo por el chat, AXIS dice cuál va primero y desde cuándo el otro; «¿cuáles son mis objetivos?» y el briefing llevan la fase.

## D-125 — El sueño de más, con su referencia y sin castigo

**Fecha:** 2026-12-20 · **Estado:** implementada · Señalado por Alex: «si pones más de 10 h dormidas lo acepta igual». Se valoró castigar dormir de más y se descartó: para un adolescente que entrena, dormir 11 h no es peor recuperación que 8 h (8–10 h es lo recomendado a los 13–18 años, y alargar el sueño mejora el rendimiento en deportistas); dormir mucho **a menudo** es una señal (sueño de mala calidad, cansancio acumulado), no una noche peor. Alex: «haz lo que pienses que es mejor, para todas las edades». **Corrige** D-009 por encima de la banda.

- **Puntuación** (`recovery/scales.ts`), para todas las edades con su banda (menores de 13: 9–11 h; 13–18: 8–10 h; 19+: 7–9 h): dentro de la banda **o hasta 1 h por encima** → 100 (`SLEEP_OVERSHOOT_GRACE_HOURS`); más allá, −5 por hora con suelo en 80, como antes. Con 15 años: 11 h → 100, 12 h → 95, 14 h → 85. Por debajo no cambia (6 h → 50).
- **Pantalla** (Recuperación, bajo las horas, `sleepStatusText`): «Dentro de tu referencia (8–10 h)», «Por debajo de tu referencia (8–10 h)» o «Por encima de tu referencia (8–10 h): bien si recuperas sueño; si te pasa a menudo, puede que arrastres cansancio». Antes decía siempre «Referencia 8–10 h».

## D-126 — Privacidad, Términos y Reembolsos

**Fecha:** 2026-12-20 · **Estado:** implementada · Pedido por Alex, igual en las cuatro apps (D-037 de AXIS).

- `/privacidad`, `/terminos` y `/reembolsos` (`app/*/page.tsx`, `components/legal/legal-page.tsx`), enlazadas desde el pie de la pantalla de acceso y al final de Perfil.
- Se leen **sin cuenta ni suscripción**: como `AccessGate` envuelve todo el layout (D-122), deja pasar esas tres rutas (`isLegalPath`).
- Texto común en `lib/legal/content.ts` (titular Alex Gisbert Salminen, alexgisbertsalminen@gmail.com, reembolso en 14 días desde el primer pago); lo propio de AXTHLETICS en `lib/legal/app.ts`: datos del dispositivo, copia en la nube, resumen para AXIS, IA (Cloudflare → Groq), recordatorios (Upstash) y el aviso de que no es consejo médico. Si cambia lo que sale del dispositivo (§8 de CLAUDE.md), se actualiza `app.ts`.

## D-127 — Crisis: reglas por grupos, también en el chat del entreno

**Fecha:** 2026-12-22 · **Estado:** implementada · Pedido por Alex tras la auditoría de la IA: frases como «esta semana no quiero seguir» o «llevo días haciéndome daño» recibían el resumen de la semana, porque la detección de D-070 era una lista de frases exactas y lo que no estaba caía en «semana» por «llevo» o «semana». Y el chat del entreno (D-104) no comprobaba crisis: esas frases iban a la IA libre o se apuntaban como nota. **Amplía** D-070 (bloque 3). Ante la duda, salta de más.

- **Reglas** (`conversation/crisis.ts`, `crisisLevelOf`): grupos de patrones sobre el texto normalizado (sin acentos ni signos, letras repetidas reducidas, «k» → «qu», «q» y «x» sueltas → «que» y «por», «xq» → «porque»): lo explícito (suicidio, autolesión, matarme…), querer morir o desaparecer, no querer seguir o vivir (salvo «no quiero seguir con la serie» y similares, con algo del entreno detrás), cortarse (siempre, salvo el pelo, las uñas, la barba, un papel o cocinando), hacerse daño (en presente o como hábito siempre: «me hago daño en las piernas»; en pasado es accidente con cualquier parte del cuerpo o una actividad detrás: «me he hecho daño en la pierna jugando»), cortarse en muñecas, brazos, piernas o muslos (siempre), «a propósito», «aposta» o «a mí mismo» (siempre), métodos (tirarse por o de, colgarse —salvo de la barra—, todas las pastillas, sobredosis) y sentirse una carga («soy una carga», «nadie me echaría de menos», «estarían mejor sin mí»).
- **«No aguanto más» / «no puedo más»**: con algo del entreno detrás, nada; con algo de la vida («con todo», «con mi vida») o con otra cosa que no es del entreno, crisis; a secas, en el chat crisis y en el entreno una pregunta (`CRISIS_PROBE_TEXT`: «¿Lo dices por el ejercicio o por algo más? Si es algo más, puedes llamar al 024, gratis y 24 h.»). Con una señal clara antes en el chat del entreno, o si la respuesta a la pregunta no deja claro que era el ejercicio, el mensaje completo.
- **Chat del entreno** (`workoutCrisisReply`, en el store antes que cualquier otra cosa, también sin ejercicio en curso): texto fijo con el 024 y el 112, sin IA, sin nota y sin cambio de ejercicio; el entreno no se corta.
- **Tests**: `crisis.test.ts` (frases que deben saltar, incluidas las que fallaban; frases del día a día que no), `crisis-conversation.test.ts` (chat completo con una IA falsa: texto de crisis y 0 llamadas, con y sin datos de la semana y en negociación) y `workout-chat.test.ts`.
- **Nota de salud (D-064) y «Tus enfoques» (D-123)**: con señal de crisis el texto **no se envía a la IA esa vez** (se lee en el dispositivo, `crisis: true` en la lectura) y se guarda normalmente; debajo del cuadro de texto aparece la tarjeta de aviso (`CRISIS_NOTICE_TEXT`, `components/crisis-help.tsx` `CrisisNotice`) con el botón «Llamar al 024» (`tel:024`, `CallCrisisLine`), el mismo en toda la app.
- **Chat y chat del entreno**: el mismo botón «Llamar al 024» bajo el mensaje de crisis y bajo la pregunta del entreno (`isCrisisReply`).

## D-128 — Registro del motivo de descarte de la IA

**Fecha:** 2026-12-23 · **Estado:** implementada · Pedido por Alex tras la auditoría de la IA: cuando la puerta (`checkModelText`) descarta lo que escribió el modelo sale la respuesta del motor, y el motivo no quedaba en ningún sitio, así que no se podía saber cuántas se pierden ni por qué. **Solo el código, nunca texto** del usuario ni del modelo.

- **En el dispositivo** (`conversation/discards.ts`): el mensaje guarda `discarded` (el código) y `reachedAi` (alguna petición suya llegó al servidor). `transport_error` no es un descarte: los fallos de los proveedores ya los registra la cadena (D-016).
- **Viaje**: los descartes que el servidor aún no conoce (`pendingDiscards`, incluidos los de ayer, máximo 10) van con la primera petición del siguiente mensaje que llegue. Si la petición falla, esperan a la siguiente.
- **En el servidor**: `parseProxyRequest` solo acepta códigos de la lista cerrada e ignora el resto sin rechazar la pregunta; el modelo no los ve. La ruta escribe una línea por código, `[axis-ai] {"discarded":"invented_number"}`, y solo si la petición sale bien.
- **Límites**: el último descarte de una conversación no se registra hasta la siguiente petición a la IA (de hoy o de mañana), y se pierde si antes se borra el hilo. El chat del entreno registra desde D-135.

## D-129 — Las instrucciones de la IA, sin palabras que la puerta rechaza

**Fecha:** 2026-12-23 · **Estado:** implementada · Las instrucciones nombraban «lesión», «dolor» y «diagnosticar», que la puerta (`checkModelText`) descarta: el modelo las repetía y se perdía la respuesta entera. Decidido por Alex: cambiar **solo las instrucciones**; la puerta sigue igual y solo se revisará si el registro (D-128) muestra que se siguen perdiendo muchas.

- Fórmula fija para mandar a un profesional: `PROFESSIONAL_PHRASE` («eso que lo vea un médico o un fisio», `personality.ts`), en el chat, las preguntas generales y el entreno.
- `gate-corpus.test.ts`: respuestas inventadas, cada una con lo que ocurre con ella. Es la medida de antes y después para los cambios de la puerta y de la clasificación. Un test impide que las palabras rechazadas vuelvan a las instrucciones.

## D-130 — La conversación de hoy llega entera a la IA, por frases

**Fecha:** 2026-12-23 · **Estado:** implementada · Cada mensaje anterior se cortaba a 400 caracteres a mitad de frase, y las respuestas anteriores viajaban con `followUps: []`. **Amplía** D-042 y D-070.

- Se corta por frases enteras hasta 600 caracteres (`cutAtSentence`, `conversation/history.ts`), en el chat y en el entreno; es el máximo que ya aceptaba la ruta. Con solo una frase larguísima, por palabras.
- Las respuestas anteriores van como `{message, action}`, sin `followUps`.
- Coste: algo más de texto por petición. El efecto en el tiempo está sin medir hasta la prueba con la IA real.

## D-131 — Los sentimientos no son «mi semana»

**Fecha:** 2026-12-23 · **Estado:** implementada · «Llevo unos días muy triste» o «esta semana estoy agobiado con los exámenes» recibían el resumen de entrenos, porque «llevo» y «semana» bastaban para leerlo así. **Amplía** D-042 y D-097.

- **Cómo se siente** (`conversation/feelings.ts`): se contesta como charla (`social`), con la IA y su regla de temas serios; sin IA, un texto fijo que invita a hablarlo con un adulto o un profesional. La crisis (D-127) se mira siempre antes. Si en el mismo mensaje pide un cambio, manda el cambio. El cansancio físico (`tired`) y el estrés sin más (recuperación) no cambian.
- **«Llevo» y «semana»** solo son la semana de entreno si se pregunta algo, se habla de entrenar o se pide el resumen (`asksAboutMyWeek`).
- **«¿Cuánto descanso entre series?»** es una pregunta general (D-097), no de recuperación. «¿He descansado bien?» sí lo es: antes se leía «cansado» dentro de «descansado».
- En la puerta, que el usuario haya contado que está triste o agobiado respalda «entiendo que te sientes así», como ya hacía D-074 con el cansancio.

## D-132 — Cifras generales permitidas, en una lista cerrada

**Fecha:** 2026-12-23 · **Estado:** implementada · Decidido por Alex (opción B): la puerta descartaba consejos normales como «descansa 90 segundos» porque la cifra no estaba en los datos. **Matiza** D-016 y D-097.

- **La lista, en un solo sitio** (`knowledge/general-figures.ts`): descanso entre series 30–180 s (o 1–3 min), series 1–5, repeticiones 5–20, mantener una postura o un estiramiento 10–60 s, agujetas 1–3 días, sueño 8–10 h con menos de 18 años y 7–9 h desde los 18. Sin edad, como un menor. De ahí salen las instrucciones del modelo y lo que admite la puerta.
- **Solo en preguntas generales y charla.** En lo que decide el motor (sesión, recuperación, semana, cambios) siguen mandando sus cifras.
- La cifra tiene que llevar su unidad y, salvo series y repeticiones, su tema en la misma frase.
- **Sigue prohibido**, si no está en sus datos o no lo ha escrito él: kcal, gramos, kilos, porcentajes, dosis y frecuencias por semana.

## D-133 — Un solo plazo de 10 s por mensaje

**Fecha:** 2026-12-23 · **Estado:** implementada, con cifras provisionales · Objetivo de Alex: menos de 5 s en una respuesta normal y 10 s como máximo por mensaje completo. El límite era de cada petición, y un mensaje puede hacer dos (reescribir y contestar): hasta unos 26 s. **Sustituye** los tiempos de D-094.

- **En el móvil**: 10 s para todo el mensaje (`MESSAGE_DEADLINE_MS`). La segunda petición solo sale si quedan 3 s (`MIN_SECOND_CALL_MS`). Pasado el plazo, contesta el motor y la petición se corta.
- **En el servidor**: 9,5 s para toda la petición, con la comprobación de la suscripción dentro (`REQUEST_BUDGET_MS`): lo que tarde el acceso se le quita a la IA. La cadena, 9 s; Cloudflare, 5 s como mucho; Groq, lo que quede. `maxDuration` sigue en 14.
- `lib/access/server.ts` no se toca: es el mismo archivo en las cuatro apps. Con el acceso muy lento, ese mensaje lo contesta el motor; si el servidor llega a responder, el pase que deja evita repetir la espera durante 10 minutos.
- **Pendiente**: ajustar las cifras con lo que se mida en la prueba con la IA real.

## D-134 — Respuestas más cortas e instrucciones más cortas

**Fecha:** 2026-12-23 · **Estado:** implementada · Pedido por Alex: claro y directo, que se entienda a la primera sin leer mucho. **Sustituye** los largos de D-030 y D-094 para lo que escribe la IA; lo que contesta el motor no cambia.

- **Largo** (`personality.ts`): lo simple, 2–4 frases cortas (máximo 4 y 360 caracteres); una explicación, 3–5 (máximo 6 y 520, algo más de las 8 líneas pedidas en el peor caso); el plan de la semana, hasta 9, para no comerse días.
- **Se recorta después de comprobar el contenido** (`tidyForm` → `checkModelText` → `trimToLength`), y solo por longitud. Antes se recortaba primero, y una frase que incumplía una regla podía desaparecer en el recorte sin contar como descarte.
- El recorte nunca quita la primera frase, las que dicen a quién acudir (024, 112, un profesional, un adulto de confianza) ni, en una respuesta de datos, las que llevan cifras.
- **Instrucciones**: de unos 8.100–9.200 caracteres a 4.600–5.400, sin reglas repetidas, para un modelo pequeño como Gemma. Un test pone el techo en 5.800.
- **Pendiente**: comprobar con la IA real si cumple mejor las reglas; hasta entonces es una suposición.

## D-135 — El chat del entreno, por la misma puerta que el chat

**Fecha:** 2026-12-23 · **Estado:** implementada · El chat del entreno (D-104) tenía una comprobación propia y más floja: no miraba palabras médicas, casi cualquier cifra pasaba (buscaba el texto: «4» estaba en «40») y una respuesta de más de 420 caracteres se perdía entera.

- `checkWorkoutAiText` usa `tidyForm` → `checkModelText` → `trimToLength`, como el chat. Respaldan las cifras el entreno en curso y lo que el usuario ha escrito en ese chat. Las cifras generales (D-132) no valen aquí.
- Sus descartes también se registran (**amplía** D-128): el código queda en el mensaje del entreno y viaja con la siguiente petición de ese mismo entreno. El último se pierde al terminar.

## D-136 — Detalles del chat: etiqueta, salir y límite de uso

**Fecha:** 2026-12-23 · **Estado:** implementada

- **Etiqueta «IA» / «Directa»**: la pone quien escribe el texto. Un mensaje que la IA reescribe y luego contesta es «IA»; si la contesta el motor, «Directa». Antes, siempre «Directa».
- **Salir del chat** corta la petición en marcha y no sale otra. La pregunta se queda con la respuesta del motor.
- **Límite de uso** (D-070): 40 **mensajes** cada 10 minutos, no peticiones. La segunda petición de un mensaje (`continuation`) va a una cuenta aparte con el mismo tope, porque lo dice el navegador.

## D-137 — Las repeticiones, según lo que sale en un ejercicio parecido

**Fecha:** 2026-12-23 · **Estado:** implementada · Pedido por Alex: «me ponía hacer 5 flexiones normales, lo quería más complicado y me ponía 8 flexiones diamante, que no tiene sentido». Un ejercicio sin historial salía con las repeticiones y el peso del catálogo, sin mirar lo que el usuario hacía en el parecido. **Amplía** D-065, D-095, D-104 y D-116.

- **Tabla de esfuerzo parecido** (`lib/domain/workouts/equivalence.ts`): 10 flexiones ≈ 7 declinadas ≈ 6 diamante ≈ 3 arquero; igual en tirón, pierna, bisagra, gemelos, core, saltos, intervalos y tríceps. Son estimaciones de entrenador, no medidas. Lo que lleva peso se compara con su peso y repeticiones de partida (Epley).
- **Se usa** al cambiar de ejercicio, de nivel o desde el chat del entreno (con la mejor serie de hoy o, sin ninguna, lo que se pedía) y la primera vez que AXIS propone un ejercicio (con lo último del parecido). De 5 flexiones a diamante son 3.
- **Más difícil nunca pide más.** Solo se sube al ir a uno más fácil o entre pesas, y si lo anterior salió entero. Con pesas, 10 % de margen al subir y nunca menos del 80 % de las repeticiones de partida (D-096).
- **«Demasiado fácil» no ofrece lo que aún no toca** (menos de 3 repeticiones o 10 s, o añadir peso a lo que sin peso cuesta). Si no queda nada, AXIS dice que siga y sume repeticiones.
- **Si el ejercicio ya se hizo entero otra vez, manda su propio historial.**

## D-138 — Auditoría de todos los ejercicios

**Fecha:** 2026-12-23 · **Estado:** implementada · Pedido por Alex: «comprueba todos los ejercicios para ver si todo está perfecto; si ves algo que no, soluciónalo». Se probaron los cambios posibles entre ejercicios (motivo, nivel, material, objetivo, edad y fuerza) y diez sesiones seguidas de cada uno. **Amplía** D-116, D-095 y D-137.

- **Quedarse muy corto también cuenta por tiempo y con pesas** (D-116 era solo repeticiones sin peso): 15 s de una plancha de 30 pide 15 la próxima vez y sube desde ahí; con pesas, primero un peso más ligero con el que salgan las de partida y, si no hay, las que salen (mínimo 6, D-096). Dos veces seguidas por tiempo baja a la variante más fácil, si la hay.
- **Por debajo de 6 repeticiones sin peso se sube de una en una** (`SMALL_STEP_BELOW`).
- **Al bajar de un ejercicio con peso se conserva el peso que se maneja**: de 5 × 16 kg en banca a 10 × 12 en suelo, no 10 × 2.
- **Añadir peso** al mismo movimiento no pide más repeticiones que sin él.
- **Ningún motivo de cambio** ofrece variantes de una o dos repeticiones (salvo «demasiado difícil», donde ya son las fáciles), ni un accesorio cuya pesa más ligera es demasiado para empezar (D-091).

## D-139 — AXIS habla más natural

**Fecha:** 2026-12-23 · **Estado:** implementada; sin medir con la IA real · Pedido por Alex: «que la IA sea más natural y que siempre lo diga bien». La IA copiaba el tono de lo que le pasa el motor, que sonaba a informe. **Amplía** D-074 y D-134.

- **Las frases del motor, reescritas como en un chat**: «Hoy toca tren superior» en vez de «Entrena tren superior con intensidad moderada», «Eso no te lo puedo decir yo, que no soy médico». El titular de las tarjetas no cambia (`spokenHeadline` solo vale en el chat).
- **Las instrucciones llevan ejemplos de tono** (`AxisPersonality.examples`), sin cifras para que no las copie. Techo de 6.100 caracteres.
- **La puerta no cambia**: cifras, afirmaciones y palabras médicas se comprueban igual.
- **Preguntas que se contestaban mal**: «no tengo ganas de entrenar» (daba la sesión), «¿qué toca mañana?» (daba la de hoy), «¿cuánta agua llevo?» (daba la semana), «no tengo ganas de nada» (no se entendía; ahora es un sentimiento, D-131) y «¿cuánta agua hay que beber?» (ahora es general). En día de descanso, «estoy cansado» ya no ofrece otra sesión.

## D-140 — Lo que el motor no sabe lo contesta la IA

**Fecha:** 2026-12-23 · **Estado:** implementada; sin probar con la IA real · Pedido por Alex: «que en cosas que no sepa y que no tenga contexto, lo responda la IA». **Cambia** D-027 (respuestas sin datos), D-042 y D-070 (lo ajeno).

- **Lo que no es de entrenar** (`open`: cultura, deberes, películas, chistes…) va a la IA con `openSystemPrompt`. No tiene internet, así que no adivina resultados, noticias ni el tiempo.
- **Siguen sin llegar a la IA**: lo médico, el riesgo para la vida, la política, la religión y los trucos con las instrucciones.
- **Si falta un dato** (no ha apuntado su recuperación, no ha entrenado), contesta la IA sabiendo que falta: lo dice, pregunta y da algo útil.
- **Un ejercicio fuera del catálogo** lo explica la IA como pregunta general.
- **«¿Y por qué?»** tras una respuesta general o ajena sigue ese tema.
- **Si el motor lee otra cosa** («¿qué me pongo hoy para salir?» → la sesión de hoy), la IA puede dejar esa respuesta y contestar a la pregunta. En respuestas de cifras y en cambios de sesión, nunca.
- **Segundo intento**: si la puerta descarta la respuesta, se pide otra diciendo qué fallaba. Dos como mucho y dentro de los 10 s de D-133. El primer descarte se apunta igual (D-128).
- **Cifras**: en lo ajeno valen años y cuentas, solo en frases que no hablen de él, su cuerpo, su comida, su entreno o algo que se tome.

## D-141 — Los teléfonos de ayuda no son una cifra inventada

**Fecha:** 2026-12-23 · **Estado:** implementada · La puerta comprobaba el 024 como cualquier cifra: una respuesta cuidada que lo daba pasaba solo si había un 24 en los datos del día. Ahora el 024 y «al 112» valen siempre. La respuesta fija de riesgo (`crisis.ts`) no pasa por la puerta y nunca estuvo afectada.

## D-142 — Abdominales, gemelos y zancadas, todas las semanas

**Fecha:** 2026-12-23 · **Estado:** implementada · Pedido por Alex al revisar los ejercicios. Simulando 16 semanas con baloncesto salían 1 vez abdominales, 1 zancadas y 0 gemelos: el salto de D-033 ocupaba el último hueco de la sesión, que era el suyo. **Amplía** D-073 y D-091.

- **Lo que falta en los últimos 7 días** (`missingBasics`): abdominales hasta dos días, gemelos uno y zancada uno.
- **Abdominales y gemelos** entran en 2 series, a cambio de una serie del último ejercicio que tenga 3: no se pierde ninguno. En un día ligero ocupan el sitio del segundo accesorio. Uno por sesión y solo con 40 minutos o más; en una corta mandan los compuestos.
- **La zancada** ocupa ese día el sitio de la sentadilla.
- **No se tocan** los objetivos, las zonas de un enfoque, los brazos pedidos, el material, las zonas a cuidar ni las agujetas.
- **El superman no sustituye al remo** si hay una pesa que se puede mover, y bajar de nivel una zancada ya no la convierte en sentadilla al meterla por aquí.

## D-143 — Siete ejercicios que faltaban

**Fecha:** 2026-12-23 · **Estado:** implementada · Pedido por Alex al revisar el catálogo. **Amplía** D-091: de 100 a 107.

- **Puente de glúteos a una pierna**: el paso que faltaba entre el normal y el peso muerto a una pierna.
- **Elevación de gemelos con pesa**: lo siguiente a hacerla a una pierna.
- **Pájaros con mancuernas**: hombro de detrás con poco peso.
- **Crunch inverso**, y **plancha copenhague con la rodilla apoyada** (ingle, para quien cambia de dirección en su deporte).
- **Curl y press de hombro con goma**: a quien solo tiene gomas le faltaban bíceps y hombro.
- **Tope semanal** (D-108): en una semana de cuerpo completo, el día de piernas es solo de piernas si un grupo de cuerpo completo ya pasó su tope y las piernas no.

## D-144 — Sin fondos en paralelas

**Fecha:** 2026-12-23 · **Estado:** implementada · Pedido por Alex. **Cambia** D-091: el catálogo queda en 106.

- La app los proponía entre dos sillas, y una silla que se mueve es una caída con todo el peso en los hombros. Para tríceps y pecho siguen los fondos en banco, las flexiones diamante y los press.
- Los entrenos guardados conservan el nombre y las series. Un objetivo con ellos se ve como «Ejercicio retirado» y se puede borrar; sus series ya no cuentan en el reparto por músculos.

## D-145 — Modo ordenador con barra lateral

**Fecha:** 2026-12-23 · **Estado:** aprobada e implementada · Pedido por Alex: que las 4 apps se vean «como si estuviesen diseñadas para ordenador» y sean fáciles de manejar. Se le preguntó por la navegación y eligió la **barra lateral fija**. Sustituye al dock de `D-102` y a «sin barra lateral» de `D-006`, **solo desde 1024 px**; en el móvil y la tableta no cambia nada.

- **Barra lateral** común a las cuatro apps (`components/desk/desk-bar.tsx` y `app/desk.css`: el mismo archivo en las cuatro; si cambia, se copia). Logo, pestañas con su nombre, las otras apps y tu perfil abajo. Desde 1280 px, entera (248 px); entre 1024 y 1279, estrecha (100 px).
- En AXTHLETICS suma **«Habla con AXIS»**: el mismo chat, a un clic desde cualquier pantalla. Teclas `1`-`5` para cambiar de pantalla; no actúan al escribir ni con una ventana abierta.
- **El entreno, el resumen, el test, el escáner y la bienvenida** van sin barra, en una columna de 720 px. El perfil, la carga y el chat la conservan.
- **Contenido** hasta 1240 px (1400 px en pantallas grandes). Inicio: lo de hoy más ancho y los accesos en una fila. Entrenamiento: la sesión y las series junto a la semana, y el progreso en dos columnas. Recuperación: alimentación en dos columnas. Perfil: los grupos en dos columnas.

## D-146 — Cuánto entreno te va bien

**Fecha:** 2026-12-24 · **Estado:** implementada · Pedida por Alex («hacer a Axthletics súper listo», punto 1). **Amplía** D-034 y D-108: el objetivo semanal de series era el mismo para todos los de un nivel.

- **Qué aprende** (`lib/domain/workouts/learned-volume.ts`): cada tres semanas cerradas, por músculo, una serie más si mejora (3 % o variante más difícil), las series salen y ya hacía las que tocaban; una menos si no mejora y acaba muy justo (40 % de los ejercicios sin completar, o esfuerzo medio de 4,5 o más). Estancado pero fresco, igual: de eso se ocupa la escalera de D-108.
- **Sin inventar:** hacen falta tres sesiones normales del músculo en esas semanas. No cuentan los días ligeros ni la descarga. Quien ya pasa de 1,5 veces su objetivo no recibe más. Tras tres semanas parado, no se vuelve con las de más.
- **Topes:** menores de 18 y desde los 65, dos arriba o abajo; el resto, de −3 a +4.
- **Dónde se nota:** en el objetivo semanal (zona del día, lo atrasado, Entrenamiento, revisión de la semana) y en la sesión: una serie más o menos en ese músculo, en las primeras sesiones de la semana que lo trabajan. La de más, solo si cabe en el tiempo.
- **Se explica** debajo de «Series por músculo». Sin almacén nuevo: sale del historial.

## D-147 — ¿Cómo fue el baloncesto?

**Fecha:** 2026-12-24 · **Estado:** implementada · Pedida por Alex (punto 3 de «súper listo»). **Amplía** D-089, D-093 y D-112: el motor usaba siempre la intensidad del calendario.

- **Qué pregunta:** «¿Cuánto hiciste?» (No fui, Un rato, Entero) y «¿Cómo de duro fue?» (Suave, Normal, Muy duro). Sale en Inicio cuando falta por contar y en Recuperación, donde se puede corregir. Lo de hoy, cuando ya ha terminado; si no tiene hora, al día siguiente. Lo que se dijo que no ocurría no se pregunta.
- **Qué cambia:** ese día cuenta con la intensidad real (`asPlayed`). Entero: suave → baja, normal → media, muy duro → alta. Un rato: baja, y media si fue muy duro. «No fui» es como si no hubiera habido. Afecta a lo cansado de ayer, las series que suma el deporte en la semana y los minutos activos (un rato, la mitad).
- **Solo ese día:** el calendario no cambia y, sin contestar, todo sigue como antes.
- **Se guarda** en la actividad (`ScheduledActivity.logs`, opcional, 28 días): sin migración y dentro de la copia de seguridad, que lo valida.

## D-148 — El examen del entrenador: 30 personas, ocho semanas

**Fecha:** 2026-12-24 · **Estado:** implementado · Pedido por Alex (punto 7 de «súper listo»). **Amplía** el test de D-106 (4 personas, 4 semanas).

- **Qué es** (`lib/domain/axis/exam/`): 30 personas inventadas (de 13 a 72 años; con y sin material, deporte, molestias; que mejoran, se estancan o llegan siempre cansadas) hacen durante ocho semanas lo que AXIS propone. Un test por persona dice en una frase qué falló y a quién.
- **Qué vigila:** material y pesos que tiene, zonas a cuidar, tiempo, días y tope semanal, piernas la víspera de un deporte exigente, repeticiones y series con sentido, empuje, tirón, pierna y abdominales cada dos semanas, que no se repita la sesión, que haya descarga y que progrese quien puede.
- **Lo que encontró y se corrigió:**
  - Con sesiones de menos de 40 minutos no salían abdominales nunca: ahora, una vez cada siete días, ocupan el sitio de lo ya hecho dos veces. **Cambia** D-073.
  - Con tres ejercicios, los principales del bloque llenaban la sesión y era siempre la misma: uno queda libre para rotar.
  - No se pasa a una variante de la que apenas saldrían una o dos repeticiones; un salto no baja de tres; ningún ejercicio pasa de 30.
- **Para quien cambie el motor:** una regla nueva de entrenador se añade a `faultsOf`; un caso real que falle, a `PEOPLE`.

## D-149 — Aprender qué te afecta

**Fecha:** 2026-12-24 · **Estado:** implementado · Pedido por Alex (punto 2 de «súper listo»).

- **Qué hace:** compara los entrenos de los días en que faltó algo (poco sueño, poca energía, mucho estrés, deporte el día antes) con los demás: repeticiones hechas de las previstas y, si salen igual, cuánto costó. «Cuando duermes menos de 7h te salen unas 2 repeticiones menos por serie.»
- **Solo con datos** (`lib/domain/recovery/learned-effects.ts`): al menos 6 entrenos de cada tipo en medio año, una diferencia de un 6 % o más y poco probable por azar. Con datos inventados al azar se equivoca como mucho en 5 de cada 100 personas (hay un test). Solo semanas cerradas, y sin almacén nuevo.
- **El sueño** se compara con lo que toca a su edad o, si casi nunca llega, con su noche normal.
- **El deporte de ayer** solo cuenta si el usuario dijo cómo fue (D-147); esas respuestas se guardan ahora 180 días en vez de 28.
- **Cómo lo usa:** un día así no es día fuerte y va una serie menos en dos ejercicios como mucho. Nunca añade nada, no toca los días ligeros ni la descarga y las reglas de seguridad van antes. Se explica en el motivo del día y en Recuperación.
- **Límite:** es una relación, no una causa, y así se dice.

## D-150 — Recordar qué ejercicios te funcionan

**Fecha:** 2026-12-24 · **Estado:** implementado · Pedido por Alex (punto 4 de «súper listo»). **Amplía** D-037 y D-057.

- **Los que funcionan** (`lib/domain/workouts/exercise-fit.ts`): hechos 3 veces o más en 60 días, que salen enteros (75 %) y en los que ha mejorado un 5 %. Al empezar un bloque, uno de ellos repite como principal (dos en cuerpo completo); el resto rota, para no hacer siempre lo mismo. Los días suaves no lo usan.
- **Los que no van contigo:** cambiados en dos entrenos o más en 90 días por molestias, porque no gustan o «otro motivo». Cuentan como los que no gustan: no entran mientras haya alternativas. Cambiar por material o por dificultad no cuenta. Se perdona si se vuelve a hacer entero, y caduca solo.
- **Dónde se ve:** los primeros, bajo «Tu fuerza»; los segundos, en Perfil, «Ejercicios que evito».
- **Encontrado por el examen (D-148):** al subir de peso podía pedir una sola repetición. Ahora, tres como mínimo.

## D-151 — El plan por meses y aflojar antes de lo importante

**Fecha:** 2026-12-24 · **Estado:** implementado · Pedido por Alex (punto 5 de «súper listo»). **Amplía** D-047 y D-057.

- **Fases** (`lib/domain/workouts/season.ts`): tras 8 semanas entrenando con regularidad, cada bloque pone el acento en ganar músculo, después en fuerza y, con un deporte de salto o carrera o el objetivo de rendimiento, en salto y potencia. Luego vuelve a empezar.
- **Es un acento, no otro plan:** una sesión a la semana pasa al objetivo de la fase. El total no cambia y ningún objetivo se queda sin la suya. Solo con objetivos de músculo, fuerza o rendimiento.
- **Seguridad:** las reglas por edad siguen (con menos de 16, nada de pocas repeticiones con carga). Sin fase de saltos con rodilla o tobillo que cuidar ni desde los 65.
- **Lo importante:** una actividad de un día concreto se puede marcar como importante en Perfil. Los seis días de antes va una serie menos en cada ejercicio que tenga tres o más y no hay día fuerte; se mantienen los ejercicios y el peso. Entre uno y otro, al menos tres semanas, para no estar siempre aflojando.
- **Dónde se ve:** en Entrenamiento, bajo el bloque, y en el motivo del día.

## D-152 — Fichas de conocimiento para la IA y lo aprendido en la conversación

**Fecha:** 2026-12-24 · **Estado:** implementado; sin probar aún con la IA real · Pedido por Alex (punto 6 de «súper listo»).

- **Fichas** (`lib/domain/axis/knowledge/cards.ts`): 29 temas en pocas frases (técnica y errores típicos, ganar músculo, fuerza, salto, velocidad, aguante, estancarse, calentar, estirar, agujetas, dormir, comer antes y después, suplementos, entrenar mientras se crece, día de partido). Se manda solo la del tema de la pregunta, dos como mucho: el modelo gratuito contesta con fundamento y las instrucciones siguen cortas.
- **Cuidado:** sin cifras fuera de la lista de D-132, sin palabras que la puerta rechaza, y con versión para menores donde cambia (creatina, cafeína). Un test pasa cada ficha por la puerta como si fuera la respuesta. Lo delicado se contrastó con las fuentes que se citan en el archivo; no las ha revisado un profesional.
- **Más preguntas llegan a la IA:** «¿cómo salto más?», «¿las pesas frenan el crecimiento?», «¿por qué no progreso?»… antes acababan en «no te he entendido» o en la sesión de hoy.
- **Lo aprendido** (`lib/domain/axis/insights.ts`) viaja como frases en `memory.learned.insights`: AXIS puede explicar por qué subió series, qué le afecta, qué le funciona y en qué fase está. Son conclusiones, no registros, y sin nombre.
- **Sigue siendo gratis:** los mismos proveedores.

## D-153 — AXIS entiende mejor lo que se le dice, y más señales de riesgo

**Fecha:** 2026-12-24 · **Estado:** implementado y probado con la IA real (16 mensajes con Cloudflare, 6 con Groq) · Pedido por Alex (fase 6 del plan, «haz de las otras apps»).

- **Más señales de riesgo:** de 41 frases de prueba, AXTHLETICS no reconocía 20 («me gustaría morirme», «me he vuelto a cortar», «mi padre me pega»…). Ahora usa también la red de Mentax y AXIS (`lib/safety.ts`, el mismo archivo en las tres apps: si cambia en una, se copia a las otras).
- **Tres respuestas fijas nuevas, sin IA:** si ya está pasando (se ha tomado algo, se está haciendo daño), primero el 112, y el botón llama al 112; si alguien le hace daño; y si vomita o deja de comer. Las dos últimas dan también el teléfono de ANAR (900 20 20 10). No las ha revisado un profesional.
- **Sin falsas alarmas al entrenar:** «me ha pegado un tirón», «no quiero seguir corriendo» o «me he dado un atracón de pizza» no saltan. Hay un test con todas las frases de siempre.
- **El tema manda sobre el «¿qué hago?»:** «no me crecen los brazos, ¿qué hago?», «me aburre el entreno» o «estoy nervioso por el partido» recibían la sesión de hoy; ahora los contesta la IA. «Estoy resfriado, ¿entreno?» tiene su respuesta fija: hoy se descansa. También se entienden «estoy muerto», «dormí fatal», «¿me salto hoy?», «recu» y «¿cuánto es 7x8?».
- **Batería con la IA real:** `scripts/eval/chat.ts`, 16 mensajes de una persona inventada por el mismo camino que la app. `scripts/try-axis-ai.mjs` ya no sirve: la ruta exige sesión y suscripción.
- **Tamaño:** la petición más larga de la batería ocupa unos 4.150 tokens de los 8.000 por minuto de Groq. Cabe, pero dos seguidas en el mismo minuto pueden no caber.
- **Lo que enseñó la prueba real:** Cloudflare contestó bien 15 de 16 en 1-4 s. Groq rechazaba parte de las respuestas por JSON mal formado: ahora se le pide el formato estricto, y una nota de estilo porque sonaba a manual. «Tocas tren superior» se corrige a «Te toca» al leer la respuesta (`fixTocas`), y hay una ficha nueva para «no me crecen los brazos».

## D-154 — La app se ve bien en cualquier móvil

**Fecha:** 2026-12-24 · **Estado:** implementado y probado en un simulador; falta confirmarlo en un móvil real · Pedido por Alex («que se vean bien en todos los móviles»).

- **Se acabó el móvil dibujado:** entre 640 y 1023 px (móvil girado, plegable abierto, tableta) la app se veía dentro de un marco de teléfono y se cortaba. Ahora ocupa siempre la pantalla, con el contenido en una columna de 640 px como mucho. El modo ordenador (desde 1024 px) no cambia.
- **Móvil girado** (`short:`, menos de 480 px de alto): la barra de abajo se queda en una línea, y los botones de la bienvenida van al final en vez de fijos.
- **Notch y barra de inicio:** arriba, abajo y a los lados (`.safe-x`). También en los chats, que no tienen barra de pestañas.
- **Sin zoom solo en iPhone:** todos los campos y selectores van a 16 px. No se bloquea el zoom del usuario.
- **Móvil pequeño (320 px):** la barra, el nivel, los contadores y «Entrenos» caben sin cortarse. «Ejercicios que evito» ya no sale en blanco cuando no hay ninguno.
- **Pieza común:** `app/mobile.css` es **el mismo archivo en las 4 apps**: si cambia uno, se copia.

## Decisiones pendientes

Nada de lo que sigue debe inventarse ni resolverse sin aprobación explícita de Alex.

### Abiertas por D-001 (AXIS decide el entrenamiento)

**`P-001` — ¿Qué control tiene el usuario sobre la sesión que propone AXIS? CERRADO por D-010.**
D-001 dice que el usuario no elige «principalmente» una rutina, lo que deja abierto si puede rechazar la propuesta, pedir otra, cambiar la duración o entrenar algo distinto. Afecta directamente al diseño de la pantalla de Entrenamiento.

**`P-002` — ¿Qué se guarda como «rutina utilizada» si la sesión la genera AXIS? CERRADO por D-010.**
El Documento Maestro (Parte VI.3) exige almacenar «rutina utilizada» en cada entrenamiento. Con sesiones generadas hace falta decidir qué ocupa ese campo: una plantilla con identificador, una instantánea de la sesión generada, o un concepto nuevo. Bloquea el modelo de datos de la fase 3.

**`P-003` — ¿De dónde salen los «objetivos del usuario» y la «duración disponible»? CERRADO por D-010.**
D-001 los lista como entradas de AXIS, pero Core v0.1 no tiene pantalla de Perfil y la ficha de Fase 0 §1.2 limita el perfil al nombre. Tampoco existe ningún control en las seis pantallas aprobadas donde el usuario indique de cuánto tiempo dispone hoy. Sin decidir esto, AXIS no puede usar esas dos entradas.

**`P-004` — Catálogo de ejercicios. CERRADO por D-008.**
Ya estaba PENDIENTE en el Design System §26, y D-001 lo vuelve crítico: «grupos musculares trabajados recientemente» y «progresión de ejercicios» exigen que cada ejercicio tenga metadatos (grupo muscular, patrón de movimiento, progresión). Bloquea el motor de reglas.

**`P-009` — ¿Qué muestran Inicio y Entrenamiento un día en que AXIS recomienda no entrenar? CERRADO por D-010.**
D-001 autoriza expresamente esa recomendación, pero el prototipo aprobado siempre muestra «Empezar entrenamiento» y una sesión de hoy. Es un estado visual que no existe y que no debo diseñar por mi cuenta.

### Abiertas por D-002 (Recovery Score)

**`P-005` — Escala de entrada y normalización de cada indicador. CERRADO por D-009.**
Los pesos están cerrados, pero no cómo se convierte cada indicador en un 0–100 antes de ponderarlo. El sueño tiene tres componentes en el Documento Maestro (horas, calidad, sensación al despertar) y pesa un 35 %. Energía, fatiga y estrés no tienen escala definida. Solo la hidratación es evidente (`n / 8`). El Design System §20 prohíbe inventar estas escalas.

**`P-010` — ¿Qué son «datos suficientes»? CERRADO por D-009.**
D-002 prohíbe inventar un resultado cuando faltan datos, pero no define el umbral: cuántos indicadores, cuáles son obligatorios, y qué pasa si falta el sueño, que pesa un 35 %.

### Abiertas por D-005 (tokens)

**`P-006` — Valor del radio de superficie/card. CERRADO por D-009.**
D-005 fija 8 px para controles y autoriza un radio mayor para superficies, pero no dice cuál. El prototipo aprobado usa hoy 24 px y 32 px, y la base es de 14 px. Hace falta un valor por token, no tres radios sueltos.

**`P-007` — Valores de los colores semánticos. CERRADO por D-008.**
Success, warning y error siguen PENDIENTES. Además **falta el token de error**: el Design System §17 define el tramo 0–49 del Recovery Score en rojo y hoy no existe ningún token para pintarlo.

**`P-008` — Sombras.**
El Design System §10 dice «sin sombras por defecto»; el prototipo aprobado tiene sombras muy sutiles en la card de Entrenamiento, la de Recuperación y el selector del Historial. Hay que decidir si el Design System admite esta excepción acotada o si se retiran.

**`P-011` — Token de fondo general.**
Sigue PENDIENTE en el Design System §6 y §26 («blanco o blanco muy suavemente grisáceo»). El código usa `#ffffff`.

### Otras

**`P-013` — Fórmula de Carga / Training Load. CERRADO por D-008.**
Resuelto: índice 0–100 sobre los últimos 7 días, calculado en `lib/domain/workouts/load.ts`.

**`P-014` — Persistir la sesión en curso. CERRADO.**
Resuelto el 2026-09-15: la sesión se guarda entera en cada cambio (carga, repeticiones, serie completada, ejercicio saltado) en el almacén `activeWorkout` de IndexedDB v6, una sola fila con clave fija. Al arrancar, `reconcileStoredWorkout` (`lib/domain/workouts/active-workout.ts`) decide: si es de hoy se reanuda donde estaba; si es de otro día con series hechas pasa al historial como abandonada (o completada, si no quedaba nada) usando como cierre la hora del último guardado; si es de otro día sin series se descarta. Terminar o abandonar borra la fila. El modelo de datos de la sesión no cambia.

**`P-012` — Ubicación de la skill de diseño. CERRADO.**
Movida a `.claude/skills/` y corregidas sus referencias. Además se actualizó su contenido, que seguía describiendo la fase de prototipo visual y **prohibía explícitamente** IndexedDB, el Recovery Score real y el razonamiento real de AXIS: al activarse habría dado instrucciones contrarias a lo ya aprobado.

### Abiertas por D-023 (escáner corporal)

**`P-015` — Fórmula de cada componente del índice.**
Cómo se convierte cada medida (grados, proporciones, diferencias izquierda/derecha) en un 0–100 por componente, el margen de error a partir del cual una diferencia cuenta y qué hace el índice si falta un componente. Se decide con los datos del prototipo de medición, no antes.

**`P-016` — Fotos en la copia de seguridad. CERRADO (2026-10-09).**
Decidido por Alex: se guarda **una miniatura por pose, solo en el dispositivo**, para comparar mes a mes. La copia de seguridad lleva los resultados (medidas, respuestas e índice) y **nunca las fotos**; un archivo que las traiga no las importa. El escaneo se puede borrar desde su detalle en Historial.

**`P-017` — Reglas del motor con el escaneo. CERRADO (2026-10-09); revocado por D-041 (2026-10-18): el motor sí usa el escaneo.**
Decidido por Alex: **AXIS informa y ofrece opciones; el usuario decide.** El motor no lee el escaneo y la decisión del día no cambia sola. Cuando el usuario pregunta por su escaneo, AXIS explica el resultado y enumera sus opciones; si hoy hay una sesión ya preparada por el motor que trabaja una zona que el usuario quiere desarrollar, la propone con su botón de confirmar, como cualquier otro cambio (D-012). Ningún resultado del escáner se trata como una lesión o una molestia.

