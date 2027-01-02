# Plan de Noha

Noha pasa de tener niveles con final a ser un paseo infinito: relajante en el modo libre y retador en el competitivo. El cambio se hace por etapas, para que el juego crezca de manera uniforme y siempre se pueda jugar.

**La app nativa:** el juego ya existe también como app de Android hecha en Godot, en `app/`. Partió como réplica del prototipo y ya lo mejora en calidad, carga, corazones y la cara de Noha, aprobada el 30/12/2026. Su versión actual es la 0.8.1: ver [APP.md](APP.md).

**Ahora:** la app tiene seis paisajes, y en competitivo cada uno trae su peligro y su animal. Todo está aprobado en el Redmi, donde Media va a unos 44 cuadros por segundo, sin tirones. Las etapas 1, 2, 5 y 6 están terminadas, y la 7 y la 8, hechas en la app. La versión integrada es la 0.11.15: cinco arneses más, los arneses a 800 croquetas y Fácil a la mitad de lo que paga Normal. **Lo que sigue:** decidir lo pendiente del [ritmo de las croquetas](#ritmo-de-las-croquetas) y seguir con la entrega 3 de la etapa 9. De la 3 queda lo que está en [Para retomar](#para-retomar).

## Etapas

El orden pone primero el **rendimiento y la calidad**, después lo **sencillo** y al final lo que **se apoya en lo anterior**. Las etapas 1 (paseo infinito), 2 (huesos) y 5 están terminadas.

### Lo más importante: rendimiento y calidad

| Etapa | Qué trae | Estado |
|---|---|---|
| 3. Rendimiento en el celular | Media a 60 fps en el Redmi, y la decisión del motor | En pausa: 59 de 60 fps en Media; falta probarlo 10 minutos seguidos |
| 4. Calidad: el primer paisaje realista | Un paisaje con la calidad final y el paso desde el parque | En la app, seis paisajes aprobados (0.5.1); la versión web sigue con dos |

### Lo sencillo: mucho resultado con poco trabajo

| Etapa | Qué trae | Estado |
|---|---|---|
| 5. Inmunidad visible, camino parejo e instrucciones | El enano brilla al estar inmune, un camino que no depende de la vida y una ventana que enseña a jugar | Terminada |
| 6. Peligros nuevos | Lo que cae, resbala o se atraviesa según el paisaje | Terminada: en competitivo (0.8.0) y en libre, con tres dificultades (0.9.1) |
| 7. Croquetas | Se ganan al terminar cada paseo, según los metros, y se acumulan | Hecha en la app, aprobada por ahora |
| 8. Medallas, trofeos y salón | Metas por metros y la vista para verlas | Hecha en la app; salón aprobado y metas medidas con los peligros |

### Lo que sigue: se apoya en lo anterior

| Etapa | Qué trae | Estado |
|---|---|---|
| 9. Tienda, logros y colección | Comprar con croquetas, ganar razas y estatuillas con logros, y ver lo desbloqueado | Entrega 1 aprobada (0.10.0). Entrega 2 aprobada para integrar (0.11.10) |
| 10. Más paisajes | El mundo cambia a medida que se avanza | Pendiente |
| 11. Más para desbloquear | Más paseadores, razas, arneses, ropa, animales y logros | Pendiente |
| 12. Puntuaciones | Tabla competitiva, con un trofeo especial para los tres primeros | Pendiente |
| 13. Online y pantalla dividida | Carreras contra otra persona | A futuro |
| 14. Publicación | Play Store y Steam | A futuro |

**Por qué ese orden**

- **El celular va primero** porque decide el motor: crear contenido antes puede significar hacerlo dos veces.
- **Un solo paisaje al principio y los demás después:** con uno se aprende cuánto realismo soporta el Redmi y cuánto trabajo lleva.
- **Los peligros van antes que las medallas** porque cambian hasta dónde se puede llegar, y con eso las metas.
- **Las puntuaciones esperan** porque necesitan internet y marcas protegidas. Lo demás funciona sin conexión.

## Para retomar

1. **Preparar el equipo.** Seguir [Continuar en otra computadora](#continuar-en-otra-computadora) si es la primera vez.
2. **Instalar la app 0.11.17 en el Redmi** y revisar lo que está en [APP.md](APP.md#qué-falta-comprobar). El archivo no está en el repositorio: en otra computadora hay que [compilarlo](APP.md#compilarla).
3. **Seguir la etapa 4.** Los obstáculos, los árboles nuevos y el final del paseo están terminados y aprobados. El otoño nuevo, el bosque nevado y el lago en primavera también. El pueblo, la alta montaña y el parque de noche también: los seis paisajes están conectados y aprobados en la 0.5.1, que en el Redmi corre sin tirones. La versión web se queda con dos paisajes: actualizarla quedó para mucho después (decidido el 31/12/2026). Los pasos están en [OPTIMIZACION.md](OPTIMIZACION.md#cómo-agregar-el-próximo-paisaje).

Cuando se retome el rendimiento:

1. **Corregir la elección automática de calidad en el celular.** El Redmi recibía Baja: medía de 16,9 a 19 ms y el límite es 16,7. Con el otoño nuevo Media cuesta unos 10,4 ms, así que quizá ya se corrigió solo: hay que comprobarlo borrando los datos del juego en el celular. El límite no se sube (decidido): un celular más lento recibiría Media y no iría fluido. Se corrige con una medida más exacta o abaratando Media.
2. **Ganar margen en Media.** Las sombras en movimiento sobre el camino cuestan 0,8 ms y la luz de Noha y el enano, 0,7. Quedan además unos 5,5 ms fijos sin explicar. La meta es 60 fps, y después 10 minutos seguidos.
3. **Encontrar el tirón a 34 fps** que apareció jugando y no en `tests/pulls.html`, donde el juego corre solo, sin toques, choques ni sonido.

Sin fecha:

- **Confirmar las propuestas** marcadas en este plan.
- **Antes de la etapa 12**, elegir dónde guardar las puntuaciones.

### Continuar en otra computadora

1. Descargar la rama: `git clone https://github.com/Dav416/NohaGame.git`
2. Abrir el juego: `cd NohaGame/prototipo`, `node tools/serve.mjs` y visitar http://localhost:8123.
3. Comprobar que todo funciona: `npm test`. No hace falta instalar nada.
4. Solo para volver a generar modelos o imágenes: `npm install` y Blender 4.5.

Para medir en el celular, el juego se tiene que servir a la red local; `serve.mjs` solo responde en la misma computadora. Con XAMPP, la carpeta va dentro de `htdocs` y el celular abre `http://<IP de la computadora>/NohaGame/prototipo/tests/parts.html`. El resultado también queda en el registro de Apache (`access.log`), en la línea con `?result=`.

El detalle de cada paso está en `odd/tasks/visual-base.md`.

Para ajustar los huesos, los valores están en `prototipo/src/rules.js`:

| Valor | Qué cambia | Hoy |
|---|---|---|
| `bones`, en cada modo de `ENDLESS` | Metros antes del primer trozo | 1000 |
| `guard`, en cada modo de `ENDLESS` | Obstáculos seguidos que protegen el último trozo | 4 en libre, 6 en competitivo |
| `TUNING.boneEvery` | Metros entre un lugar para un trozo y el siguiente | 200 |
| `TUNING.boneWait` | Metros sin trozos después del primer hueso | 800 |
| `TUNING.boneLonger` | Metros que se suman a esa espera con cada hueso | 200 |
| `TUNING.boneTrap` | Segundos hasta que se cierra el carril de los dos primeros trozos | 0,6 |
| `TUNING.pile` | Segundos que dura el cruce de la pila de troncos | 0,24 |

Después de cambiarlos, `npm test` y `node tools/difficulty.mjs` muestran si el juego sigue siendo justo y hasta dónde llega cada tipo de jugador.

## Qué se espera de cada etapa

Lo marcado como **propuesta** todavía no está aprobado.

### 1. Paseo infinito

- [x] Metros sin límite en los dos modos.
- [x] La dificultad sube siempre; en competitivo, el doble de rápido y con un tope más alto.
- [x] El modo libre conserva un reto moderado, con menos obstáculos y más tiempo para reaccionar.
- [x] Un estandarte rojo con la moneda de Noha marca el récord de cada modo en el camino.
- [x] Superar el récord se celebra en grande, y queda marcado al pausar, salir o terminar.
- [x] Los tres niveles anteriores se retiraron: el modo libre ocupa su lugar.

### 2. Huesos

- [x] En los dos modos; en libre, el último trozo está menos protegido.
- [x] Tres trozos completan un hueso, que recupera medio corazón. Un indicador arriba a la derecha se llena con ellos.
- [x] Aparecen desde los 1000 m, solo cuando falta vida, cada 200 m más o menos.
- [x] Los dos primeros tientan a un carril que se cierra; el último está detrás de un súper obstáculo o de varios seguidos.
- [x] Cada golpe hace perder un trozo.
- [x] Después de cada hueso hay una espera, cada vez más larga.
- [x] Probados y aprobados jugando.

### 3. Rendimiento en el celular

- [x] Medir en el Redmi Note 17 qué cuesta cada parte, con `tests/parts.html`.
- [x] Personajes y obstáculos sin reflejos en Media y Baja: de 36 a 56 fps en Media.
- [ ] Media a 60 fps en el Redmi, y después 10 minutos seguidos.
- [ ] Que la elección automática de calidad acierte en celulares.
- [x] Aprobar la base visual y unirla a `main`.
- [ ] Aplicar lo que falta: hojas ajustadas a su silueta, camino más barato y filtrado de texturas. La lista está en [OPTIMIZACION.md](OPTIMIZACION.md#qué-falta-optimizar).
- [ ] Con esos números, confirmar three.js o probar un motor nativo, **antes** de crear más contenido. Las condiciones están en [OPTIMIZACION.md](OPTIMIZACION.md#motor).

### 4. Calidad: el primer paisaje realista

- [x] Un paisaje nuevo, el bosque de pinos nevado, con sus árboles y su fondo hechos en Blender como imágenes.
- [x] El paso desde el parque, sin preparar nada en plena carrera.
- [ ] Media fluida en el Redmi, igual que en el parque.
- [ ] El parque actual, llevado a la misma calidad.
- [x] El otoño rehecho de la misma manera: árboles como imágenes y hojas en lugar de pasto.
- [x] Medido en el Redmi: 59 fps al cambiar de paisaje. El detalle está en [OPTIMIZACION.md](OPTIMIZACION.md#cómo-están-hechos-el-otoño-y-el-bosque-nevado).

### 5. Inmunidad visible, camino parejo e instrucciones

- [x] **Inmunidad visible:** después de un golpe, el enano parpadea durante 1 segundo (`TUNING.safeTime`) con un brillo dorado.
  - Son 3 parpadeos suaves (`src/blink.js`). Más de tres destellos por segundo pueden afectar a personas fotosensibles, según la [guía de Xbox](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118).
  - Si el equipo pide menos movimiento, el brillo queda fijo.
- [x] **Camino parejo:** con la misma semilla, el camino es el mismo pase lo que pase con cada jugador. Los peligros y el online lo necesitan. La razón está en [ONLINE.md](ONLINE.md#la-ventaja-que-ya-tenemos).
  - Cada 200 m, más o menos, hay un lugar para un trozo de hueso: dos para los primeros y uno para el último, siempre en ese orden. El trozo aparece solo si al jugador le sirve.
  - Por eso la pila de troncos y la fila larga de obstáculos ahora también le salen a quien tiene la vida completa.
  - El hueso del camino tiene la misma forma, colores y contorno que el marcador que se llena (`src/bone.js`).
  - Quien pierde un trozo puede esperar más: al último hay que llegar con los otros dos. En la simulación, un jugador hábil completa menos huesos (3,8 en vez de 5,1 en libre y 3,1 en vez de 4,7 en competitivo) y llega cerca de un 16 % menos lejos.
- [x] **Instrucciones:** la ventana **Cómo jugar** se abre sola la primera vez y queda en el inicio y en la pausa. Muestra teclas o gestos según el equipo.
  - En la app la reemplaza un **tutorial jugable**, aprobado: el primer paseo pide cada movimiento y sigue cuando el jugador lo hace. Sus metros no cuentan. Se repite desde **Cómo jugar**.
- [x] Probada y aprobada jugando.

### 6. Peligros nuevos

Solo en la app. En competitivo la dificultad es la misma para todos; el modo libre también los tiene desde la 0.9.0, según la [dificultad elegida](#dificultades-del-modo-libre). Lo que cae quita medio corazón; lo que resbala y los animales hacen perder el equilibrio, sin quitar vida.

| Paisaje | Peligro | Animal | Estado |
|---|---|---|---|
| Otoño | Árbol que cae | Pato | Aprobado (0.6.1) |
| Nieve | Hielo | Zorro | Aprobado (0.6.1) |
| Lago | Charco | Rana | Aprobado (0.6.1) |
| Pueblo | Barriles que ruedan | Gallina | Aprobado (0.7.0) |
| Alta montaña | Rocas que caen por la ladera | Cabra | Aprobado (0.7.0) |
| Parque de noche | Farol que cae | Mapache | Aprobado (0.7.0) |

- [x] Ninguno aparece durante un jalón de Noha.
- [x] Aspecto, sonidos y animaciones, aprobados en el Redmi con la 0.6.0.
- [x] Van en medio de una cadena: después de resbalar siempre hay algo que esquivar, y se llega a tiempo si se reacciona enseguida.
- [x] Los animales ocupan un carril, salen de golpe y se cruzan en el carril donde está el jugador.
- [x] Pruebas de reglas, vista, sonido y costo de dibujo: [APP.md](APP.md#peligros-por-paisaje).
- [x] Dificultad aprobada jugando en el Redmi (0.6.1 y 0.7.0).
- [x] Pueblo, alta montaña y parque de noche: los barriles y el farol se saltan; las rocas se esquivan.
- [x] En el Redmi, con la 0.7.1: sonido nuevo del farol y llegada a la noche sin tirón.
- [x] Metas del competitivo medidas otra vez con los peligros (etapa 8): no hizo falta cambiarlas.

### Dificultades del modo libre

Hechas solo en la app. Se eligen en el inicio y al terminar un paseo, y cada una guarda su récord; los anteriores del modo libre quedan en Normal.

En la 0.9.0, probada en el Redmi, Fácil gustó, pero se llegaba sin esfuerzo a 10 088 m en Normal y a más de 11 000 en Difícil. La 0.9.1, aprobada por ahora jugando, aprieta el final de las tres, en Fácil solo un poco: el comienzo de Fácil y el de Normal siguen igual de tranquilos.

| | Fácil | Normal | Difícil | Competitivo |
|---|---|---|---|---|
| Velocidad, de inicio a tope | 9 a 16 m/s | 9,5 a 21 | 11 a 26 | 12,5 a 29,5 |
| Croquetas cada 100 m | 5 | 10 | 15 | 20 |
| Medallas y trofeos | No | Sí | Los de Normal, con el mismo premio | Los suyos |
| Principiante simulado, mitad de los paseos | 515 m | 462 m | 395 m | 384 m |
| Jugador normal simulado | 1286 m, 134 s | 1298 m, 108 s | 1125 m, 77 s | 1079 m, 63 s |
| Veterano simulado, ajustado a las marcas del Redmi | Más de 12 900 m, 15 min o más | 7078 m, 7 min | 5218 m, 4,6 min | 4860 m, 3,5 min |

- **No alcanza con subir la velocidad:** los obstáculos están separados por segundos, así que quien va más rápido solo llega más lejos. Por eso también cambia el respiro entre ellos. Los números están en `ENDLESS`, en `app/src/rules.gd`.
- **Cada medalla y trofeo paga una sola vez, y lo mismo en cualquier dificultad** (0.11.16). En el modo libre hay un solo juego de premios: da igual ganarlos en Normal o en Difícil. La dificultad se premia en los metros.
- **Lo ganado antes no cambia:** entre la 0.9.1 y la 0.11.15, Difícil pagaba 1,5 veces cada premio y competitivo, el doble. Quien los ganó entonces conserva esas croquetas.
- [ ] Más adelante, Difícil dará además otras recompensas, y el competitivo, todas y algunas más especiales (etapas 9 y 11).

### 7. Croquetas

Hecha solo en la app, con los números propuestos aquí. Están al principio de `app/src/rewards.gd`.

- [x] Se entregan al terminar el paseo, en los dos modos, calculadas según los metros recorridos. No aparecen en el camino.
- [x] La pantalla final muestra cuántas se ganaron, por qué, y el total del jugador.
- [x] Ganar un trofeo da un premio extra de croquetas. Se agrega con los trofeos, en la etapa 8.
- [x] Todo se guarda en el dispositivo, en un formato que permita agregar recompensas sin perder lo anterior.
- [x] 1 croqueta cada 10 m en Normal. Fácil da la mitad; Difícil, una vez y media lo de Normal, y competitivo, el doble: ver [la tabla](#dificultades-del-modo-libre).
- [x] Propuesta: al salir desde la pausa también se entregan las de los metros recorridos, igual que se guarda el récord.

### 8. Medallas, trofeos y salón

Hecha solo en la app. El premio es de un quinto de los metros en los trofeos y de un veinteavo en las medallas, igual en todos los modos. Los récords anteriores reciben sus medallas la primera vez.

- [x] **Salón de trofeos y medallas**, ganados por metas de metros.
- [x] Cada modo tiene 4 medallas y 8 trofeos, sin repetir material dentro de cada grupo (0.11.17). Los últimos del modo libre cuentan un paseo que avanza con el día; las piedras preciosas y la lava son solo de competitivo.
- [x] **Especiales**, aparte y más grandes: el Fénix y la Aurora, que se ganan una sola vez. Ver [los logros](#logros).
- [x] Al terminar el paseo se ve qué se ganó y cuánto falta para lo siguiente.
- [x] Cada trofeo da un premio extra de croquetas, una sola vez. Propuesta: más croquetas cuanto más lejos está su meta, y un premio menor por cada medalla.

Metas desde la 0.11.17, con sus croquetas. El salón nuevo está aprobado en el Redmi (01/01/2027):

| Premio | Libre: Normal y Difícil | Competitivo |
|---|---|---|
| Medallas | Bronce 250 m (15), plata 500 (25), oro 1000 (50), platino 1500 (75) | Bronce 250 m (15), plata 500 (25), oro 750 (40), platino 1000 (50) |
| Trofeos comunes | Bronce 2000 m (200), plata 3000 (300), oro 4000 (400), platino 5000 (1000) | Oro 1500 m (300), platino 2000 (400) |
| Trofeos valiosos | Amanecer 7500 m (1500), atardecer 10 000 (2000), luna 12 500 (2500), galaxia 15 000 (3000) | Amatista 3000 m (600), zafiro 4000 (800), rubí 5000 (1000), esmeralda 7500 (1500), diamante 10 000 (2000), obsidiana y lava 12 000 (2400) |

Los trofeos de 2000, 3000 y 4000 m del modo libre pagan la mitad que en competitivo, porque ahí son más fáciles. Lo que ya se había ganado se conserva con el dibujo nuevo, sin cobrar ni devolver la diferencia.

Qué parte de los paseos del veterano simulado llega, con peligros (100 paseos en Normal y en Difícil, 500 en competitivo):

| | 2000 m | 3000 m | 4000 m | 5000 m | 7500 m | 10 000 m | 12 000 m | 12 500 m | 15 000 m |
|---|---|---|---|---|---|---|---|---|---|
| Normal | 100 % | 99 % | 95 % | 88 % | 53 % | 26 % | Sin contar | 8 % | 3 % |
| Difícil | 100 % | 94 % | 74 % | 55 % | 27 % | 10 % | Sin contar | 6 % | 0 % |
| Competitivo | 96 % | 84 % | 69 % | 57 % | 26 % | 11 % | 5 % | Sin contar | 1 % |

El jugador normal simulado llega a 2000 m en cerca de 1 de cada 10 paseos, y a 3000 m, casi nunca.

Medición anterior, de la 0.8.0:

| Jugador simulado | Libre, en la mitad de sus paseos | Competitivo, en la mitad de sus paseos |
|---|---|---|
| Principiante | 500 m | 392 m |
| Normal | 1496 m | 1140 m |
| Experto | 11 676 m | 5747 m |

El competitivo está medido con los peligros de la etapa 6 (`tests/fair.gd`). La primera medalla la alcanza el 91 % de los paseos del principiante; el primer trofeo, el 60 % de los del normal, y el último, el 17 % de los del experto. Por eso las metas se quedaron entonces como estaban.

### 9. Tienda, logros y colección

Decidido el 31/12/2026: no hay premios de música ni de paisajes, lo desbloqueado nunca cambia la dificultad y todo se paga con croquetas, sin dinero real.

- [ ] **Tienda de recompensas:** paseadores, razas, arneses y ropa de la mascota, y animales para perseguir.
  - Dividida en las mismas categorías que la colección.
  - Muestra las croquetas que tienes, el precio y una vista previa antes de comprar.
  - Se abre desde el inicio y al terminar un paseo.
- [ ] **Logros:** retos de metros con una condición, en Difícil y en competitivo. Regalan razas y estatuillas: ver [la tabla](#logros).
- [ ] Cada elemento se consigue de una sola manera: por metros, con un logro o en la tienda. Las razas de los logros no se venden.
- [ ] **Colección** de elementos desbloqueados, dividida por categorías. Desde ahí se elige cuál usar.
- [ ] Lo que falta se ve en silueta, con su meta, su logro o su precio.

| Categoría | Ejemplos | Cómo se consigue |
|---|---|---|
| Medallas y trofeos | Ver la etapa 8 | Metros; nunca se compran |
| Paseadores | Otros personajes que llevan la correa | Tienda |
| Razas | Otros perros | Unas en la tienda y otras, como Loki, con logros |
| Arneses y ropa de la mascota | Colores y modelos de arnés, pañuelo, gorro, abrigo | Tienda |
| Animales para perseguir | Gato, paloma, lagartija | Tienda |
| Estatuillas doradas | Una por cada raza de los logros | Logros en competitivo |

**Precios, aprobados por ahora:** según la rareza, pensados en paseos. Solo cuentan las croquetas por metros; las medallas y los trofeos adelantan, pero se cobran una vez.

| Rareza | Ejemplos | Precio | Jugador normal, en Normal (137 por paseo) | Veterano, en competitivo (1128 por paseo) |
|---|---|---|---|---|
| Común | Colores del arnés | 800 | 6 paseos | 1 |
| Raro | Ropa | 2000 | 15 | 2 |
| Épico | Paseadores, animales para perseguir | 8000 | 58 | 7 |
| Legendario | Razas, personajes especiales | 20 000 | 146 | 18 |

Desde la 0.11.17, ganar todas las medallas y trofeos del modo libre da 11 065 croquetas, y los de competitivo, 9130. Con el Fénix (3000) y la Aurora (1000) son 24 195, más que toda la tienda (17 200), pero 14 900 salen de los seis más difíciles (atardecer, luna, galaxia, diamante, lava y Fénix), que casi nadie gana. Conviene sumar objetos a la tienda. Ver [el ritmo de las croquetas](#ritmo-de-las-croquetas).

#### Ritmo de las croquetas

Medido el 01/01/2027 con los números de la 0.11.16, antes de los premios de la 0.11.17; los tiempos hay que volver a medirlos: Fácil paga 5 croquetas cada 100 m, los arneses cuestan 800 y los premios son iguales en todos los modos. Son jugadores simulados, con peligros y entre 40 y 200 paseos por caso, así que las cifras son aproximadas. El veterano está ajustado a las marcas del Redmi.

**Cuánto se gana:**

| | Fácil | Normal | Difícil | Competitivo |
|---|---|---|---|---|
| Croquetas cada 1000 m | 50 | 100 | 150 | 200 |
| Todas las medallas y trofeos, una sola vez (0.11.17) | 0 | 11 065 | Los mismos de Normal | 9130 |
| Por minuto, jugador normal | 30 | 76 | 141 | 220 |
| Por minuto, veterano | 43 | 109 | 201 | 308 |

Difícil comparte las metas y los premios con Normal: cada uno se cobra una sola vez. Las filas por minuto no incluyen los premios.

**Cuánto hay que jugar para desbloquear algo de cada categoría,** desde cero, ahorrando solo para eso y con los premios incluidos:

| Objeto | Cuesta | Jugador normal, en Fácil | Jugador normal, en Normal | Jugador normal, en competitivo | Veterano, en competitivo |
|---|---|---|---|---|---|
| Arnés | 800 | 28 min | 9 min | 3 min | 4 min |
| Ropa (pañuelo) | 2000 | 1 h 7 min | 24 min | 7 min | 4 min |
| Animal para perseguir (zorro) | 8000 | 4 h 26 min | 1 h 43 min | 33 min | 13 min |
| Toda la tienda | 17 200 | 9 h 30 min | 3 h 43 min | 1 h 14 min | 37 min |
| Raza (Loki), medido con la 0.11.4 | 1000 m sin perder vida | No se puede | No se puede | Casi imposible | 17 min |
| Estatuilla de Loki, medido con la 0.11.4 | 1250 m sin perder vida | No se puede | No se puede | Casi imposible | 20 min |

**Lo que se observó:**

- Los premios de los dos modos se suman. Antes daban 24 800 croquetas, más que toda la tienda; en la 0.11.16, 14 245. Alternando Difícil y competitivo, el veterano la vacía en 40 minutos en lugar de 25, y el jugador normal, en 1 h 31 min en lugar de 1 h 25 min.
- Fácil paga 2,5 veces menos por minuto que Normal, y no da medallas: sirve para avanzar sin apuro, pero no conviene para acumular.
- Loki queda fuera del alcance del jugador normal: en Difícil lo logra cerca de 1 de cada 300 paseos.
- El jugador normal, en Normal, tiene un ritmo razonable.

**Por decidir:**

- [x] Bajar a la mitad los premios de competitivo e igualar los de Difícil a los de Normal, sin tocar lo ya ganado (0.11.16). Aprobado en el Redmi con la 0.11.17.
- [x] Ajustar lo que paga Fácil: 50 croquetas cada 1000 m, y los arneses pasan de 400 a 800 (0.11.15).
- [ ] Que las razas de los logros también se puedan ganar en Normal, con una meta más moderada, pedido el 01/01/2027. La estatuilla sigue siendo solo de competitivo.
- [ ] Volver a medir estas tablas después de cualquier cambio.

**Ya decidido:** reiniciar desde la pausa hace perder las croquetas, las medallas y el récord de ese paseo, para que no sirva para acumular. Salir los conserva.

Los números están al principio de `app/src/rewards.gd` (`TIMES`, `MEDAL`, `TROPHY`); los precios, en `app/src/goods.gd`, y los jugadores simulados, en `app/tests/fair.gd`.

#### Logros

Cada logro regala una raza. Cumplirlo en Difícil da la raza; en competitivo, además, una meta más lejana da su **estatuilla dorada**, para la colección, con croquetas.

Hay además dos trofeos especiales, que se ven en el salón.

| Logro | En Normal | En Difícil | En competitivo |
|---|---|---|---|
| Loki, perro salchicha: sin perder vida | No se puede | 1000 m | 800 m |
| Estatuilla dorada de Loki y 1000 croquetas: sin perder vida | No se puede | No se puede | 1250 m |
| Trofeo Aurora y 1000 croquetas: sin perder vida | No se puede | 2000 m | 1500 m |
| Trofeo Fénix y 3000 croquetas: solo llegar | 18 000 m | 17 000 m | 15 000 m |
| Otros, por definir | | Otra raza | Esa raza y su estatuilla dorada |

- **La Aurora es una sorpresa:** hasta ganarla, el salón y el cartel del paseo muestran una silueta con una interrogación y la meta, sin su nombre.
- **El Fénix es el más difícil:** el veterano simulado lo gana en menos de 1 de cada 100 paseos, en cualquiera de los tres modos. Por eso no tiene cartel durante el paseo.
- **Ideas guardadas:** los trofeos Eclipse y Prisma, dibujados en [trofeos](trofeos/), para futuros logros sorpresa.

- [ ] Los logros son datos (metros, condición y premio), para sumar razas sin tocar las reglas.
- [ ] Propuesta: «sin perder vida» es no recibir ningún golpe hasta la meta. Recuperar el corazón con un hueso no lo arregla, y resbalar no cuenta, porque no quita vida.
- [ ] Propuesta: durante el paseo se ve si el logro sigue en pie, y se celebra en el momento de cumplirlo.

Cuántos paseos llegan sin perder vida, con jugadores simulados y los peligros de la 0.9.1 (300 paseos del principiante y del normal; 100 de los otros, así que son cifras aproximadas):

| Jugador simulado | 1000 m, Difícil | 2200 m, Difícil | 1000 m, competitivo | 2200 m, competitivo |
|---|---|---|---|---|
| Principiante | 0 % | 0 % | 0 % | 0 % |
| Normal | 0,3 % | 0 % | 0 % | 0 % |
| Experto | 24 % | 11 % | 26 % | 10 % |
| Veterano, ajustado a las marcas del Redmi | 35 % | 11 % | 17 % | 3 % |

Con 2200 m resultó demasiado difícil en el Redmi (el mejor intento en competitivo fue de 1400 m), y se separó en dos: Loki a los 1000 m y la estatuilla a los 1250 m. Desde la 0.11.17, Loki se gana en competitivo a los 800 m, lo que sube de 20 a 26 % los paseos del veterano que lo logran (1000 paseos). Con la meta anterior, el veterano ganaba a Loki en el 35 % de los paseos en Difícil y en el 20 % en competitivo, y la estatuilla, en el 13 % (120 y 150 paseos).

**Loki, según sus fotos y videos:** salchicha azul y fuego. Cuerpo largo y patas cortas; lomo muy oscuro, casi negro, y cabeza gris azulada con el hocico plateado. Fuego en las cejas, los lados del hocico, el pecho, las patas y debajo de la cola. Orejas largas con flecos ondulados, trufa marrón, ojos oscuros y cola larga y fina, que lleva en alto. Arnés azul oscuro con cintas grises y ribete reflectante.

#### Entregas

1. **Tienda y colección, con una tanda chica:** cuatro colores de arnés, un pañuelo y el zorro. Hecha en la 0.10.0 y aprobada en el Redmi. La 0.11.15 agrega cinco arneses, cuatro de ellos con las correas de otro color, según fotos de una tienda, aprobada en el Redmi el 01/01/2027.
2. **Logros y Loki:** el sistema de logros, la raza y su estatuilla. Hecha en la 0.11.0; desde la 0.11.2, Loki se gana a los 1000 m y la estatuilla a los 1250 m; la 0.11.3 le da el pelaje gris, el cuello más corto y los mechones sin blanco. Aprobada para integrar en la 0.11.10; falta medir en el Redmi los cuadros por segundo con Loki.
3. **Más razas con sus logros**, paseadores y el resto, en la etapa 11.

### 10. Más paisajes

- [ ] El mundo cambia a medida que se avanza.
- [ ] Cada paisaje copia la receta de la etapa 4 y respeta su presupuesto.
- [x] Uno nuevo cada 600 m (`src/landscapes.js`), en los dos modos. El recorrido, de seis paisajes, está en [OPTIMIZACION.md](OPTIMIZACION.md#paisajes-que-cambian-durante-el-paseo).

### 11. Más para desbloquear

- [ ] Más paseadores, razas, arneses, ropa y animales para perseguir, en tandas.
- [ ] Más logros, cada uno con su raza y su estatuilla dorada.
- [ ] Más logros sorpresa, con los trofeos Eclipse y Prisma que están guardados en [trofeos](trofeos/).
- [ ] Propuesta: que los animales para perseguir no incluyan conejos, para no confundirlos con el peligro del competitivo.
- [ ] Anotado el 01/01/2027: que la barra de recorrido y la moneda del récord muestren la cara del perro que se pasea, y no siempre la de Noha.
- [ ] Solo se carga lo que el jugador eligió.

### 12. Puntuaciones

- [ ] Guardar quién jugó, cuántos metros recorrió y su mejor marca.
- [ ] Mostrar los tres primeros: estrella de oro con el 1, de plata con el 2 y de bronce con el 3.
- [ ] **Trofeo especial para los tres primeros del competitivo:** más grande y detallado que los demás, en oro, plata o bronce según el puesto.
- [ ] Propuesta: ocupa el centro del salón mientras se conserva el puesto. Si alguien lo supera, queda una placa con la mejor posición y la fecha.
- [ ] Decidir la base de datos. Las opciones están en [ONLINE.md](ONLINE.md#dónde-alojarlo). Las marcas tienen que estar en internet y protegidas contra trampas.

### 13. Online y pantalla dividida

- [x] Los dos jugadores reciben el mismo camino, aunque uno pierda vida (etapa 5).
- [ ] Pantalla dividida en la misma computadora.
- [ ] Carrera por internet.

### 14. Publicación

- [ ] Play Store.
- [ ] Steam, con mando.

## Cómo se trabaja cada etapa

1. Se desarrolla en su propia rama, con pruebas.
2. Se juega y se ajusta hasta aprobarla.
3. Se une a `main` con un commit de merge, para que el historial muestre qué trajo cada etapa.

| Etapa | Rama | En `main` |
|---|---|---|
| 1 | `feat/endless` | Sí |
| 2 | `feat/bones` | Sí |
| 3, base visual | `perf/visual-base` | Sí |
| 5 | `feat/guide-and-safe` | Sí |
