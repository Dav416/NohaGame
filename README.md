# Noha

Juego 3D para el navegador. Un duende saca a pasear a Noha, una braco alemán con muchísima fuerza. El paseo empieza tranquilo, hasta que ella ve una ardilla y lo arrastra por todo el parque.

Hoy tiene dos paisajes (un parque en otoño y un bosque nevado) y dos modos sin final, **Libre** y **Competitivo**, donde el reto es superar tu propio récord.

Hay dos versiones: el **prototipo** para el navegador, en `prototipo/`, que es lo que explica esta página, y la **app para Android** hecha en Godot, en `app/`: ver [la app nativa](docs/APP.md).

El estado de cada etapa, lo que viene y cómo retomar el desarrollo están en el [plan por etapas](docs/PLAN.md). La investigación está en dos documentos: [optimización, realismo y paisajes](docs/OPTIMIZACION.md), y [online, pantalla dividida y tiendas](docs/ONLINE.md). También hay un [recuerdo de las primeras versiones](docs/historia/README.md), con imágenes.

## Cómo jugar

Necesitas [Node.js](https://nodejs.org). No hace falta instalar nada más.

```bash
cd prototipo
node tools/serve.mjs
```

Abre <http://localhost:8123/>. Con doble clic en `index.html` no funciona.

| Acción | Teclado | Celular |
|---|---|---|
| Mover la correa | Flechas izquierda y derecha, o A y D | Deslizar a los lados |
| Saltar | Flecha arriba, W o espacio | Deslizar hacia arriba |
| Agacharse | Flecha abajo o S | Deslizar hacia abajo |
| Pausa | P o Esc | Botón de pausa. Desde ahí, **Salir** vuelve al inicio |
| Activar o quitar el sonido | M | **Configuración**, en el inicio o en la pausa |
| Quitar solo la música del inicio | Botón del altavoz | Botón del altavoz |

- La primera vez se abre **Cómo jugar**, con los controles y las reglas. Después queda en el inicio y en la pausa.
- En el inicio suena la música. Casi todos los navegadores esperan al primer toque o tecla para dejarla sonar. El altavoz de arriba a la derecha la apaga ahí, no en el paseo, y se recuerda.
- En el celular puedes encadenar movimientos sin levantar el dedo y usar los dos pulgares.
- Tienes 3 corazones y cada golpe quita medio. El paseo termina cuando se acaban. Después de un golpe, el enano brilla durante un segundo y nada le hace daño.
- Al terminar, Noha arrastra al enano unos metros, frena y se da vuelta a mirarlo, jadeando. Después sale el aviso con los metros y el récord.
- Cuando Noha jale hacia un lado, mueve la correa hacia el contrario para frenarla. Si no lo haces, te lanza de costado y pierdes el control por un instante.

### Modos

Se eligen en el inicio o al terminar un paseo.

| Modo | Cómo es |
|---|---|
| Libre | Sin final. Menos obstáculos y más tiempo para frenar a Noha; se complica poco a poco |
| Competitivo | Sin final. La dificultad sube el doble de rápido y llega más lejos |

En los dos modos, desde los 1000 m y cuando te falta vida, Noha puede oler trozos de **hueso**. Tres trozos completan un hueso, que recupera medio corazón. El hueso de arriba a la derecha muestra cuántos llevas.

- Cada 200 m, más o menos, hay un lugar para un trozo, siempre a un lado del camino: dos para los primeros y uno para el último, siempre en ese orden. El trozo está solo si te sirve; si se te escapa, espera al siguiente.
- Los dos primeros están en un carril que se cierra enseguida: atrápalo y sal de ahí.
- El último está detrás de varios obstáculos seguidos (cuatro en libre, seis en competitivo) o de un súper obstáculo: una pila larga de troncos que hay que saltar en el momento justo.
- Cada golpe te hace perder un trozo.
- Al completar un hueso no hay trozos durante unos 800 m, y cada hueso alarga esa espera 200 m más. Después aparecen en el siguiente lugar para un primer trozo. Mientras tanto, el hueso de arriba se ve apagado.

Un estandarte rojo con la cara de Noha y tus metros cruza el camino donde quedó tu récord, y una bandera lo marca al final de la barra de arriba. Al superarlo hay fanfarria y confeti, y los metros quedan en dorado. Cada modo tiene el suyo y se guarda en ese navegador, aunque dejes la partida en pausa y te vayas.

## Configuración

Se abre con el botón **Configuración**, en el inicio, en la pausa o al terminar un paseo. Lo que elijas se guarda en ese navegador.

| Sección | Qué ajusta |
|---|---|
| General | Calidad de la imagen y el interruptor **Sonido**, que silencia todo |
| Noha | Ladridos (con el mordisco al hueso), jadeo, pasos y jalones |
| Ambiente | Música (con la fanfarria del récord y las campanas del hueso), viento, pasos del enano y choques |

- Cada sonido va de 0 a 150 %; 100 % es la mezcla original. Al mover un volumen escuchas una muestra.
- El botón del altavoz silencia un sonido o una sección completa, y al reactivarlo vuelve a su volumen.
- **Restablecer** devuelve los sonidos a su valor original y vuelve a medir el equipo para proponer la calidad.
- Con audífonos, los jalones se oyen del lado hacia el que tira Noha.

## Calidad

Se elige en **Configuración**. La primera vez, el juego mide el equipo y propone un nivel; después recuerda el que elijas.

| Nivel | Para qué equipos | Cómo se ve |
|---|---|---|
| Baja | Celulares modestos | Paisaje a menor resolución, sin sombras de personajes ni obstáculos y con sombras fijas del parque. Durante la carrera, los personajes usan modelos y texturas más simples |
| Media | La mayoría | Personajes con todas sus texturas y todas las sombras; la resolución del paisaje se ajusta al equipo |
| Alta | Computadoras con tarjeta gráfica dedicada | Además, personajes y casi todos los obstáculos que reflejan el cielo, rayos de sol, resplandor de atardecer, baldosas que reflejan la luz, bordes suaves y sombras más finas |

Mediciones anteriores al paisaje en imágenes, que varían entre partidas:

| Equipo | Nivel | Fluidez |
|---|---|---|
| Redmi Note 17 (Snapdragon 6s 4G Gen 2) | Baja, paisaje al 40% | 60 fps |
| Computadora con Intel UHD, ventana de tamaño celular | Media, paisaje al 60% | 60 fps |
| Computadora con GTX 1650, 1080p | Alta, paisaje al 100% | 138 fps |

Antes y después del paisaje en imágenes, en la misma computadora y con el juego corriendo solo:

| Equipo | Nivel | Antes | Después |
|---|---|---|---|
| Intel Iris Xe, 1262x624 | Baja | 73 fps | 85 fps |
| Intel Iris Xe, 1262x624 | Media | 50 fps | 68 fps |
| Intel Iris Xe, 1902x984 | Media | 32 fps | 43 fps |
| Sin tarjeta gráfica, 900x500 | Media | unos 160 ms por cuadro | 88 ms por cuadro |

En el Redmi Note 17 (30 de diciembre de 2026, paisaje al 60 %), con los personajes y obstáculos sin reflejos:

| Media en el Redmi | Antes | Ahora |
|---|---|---|
| Fluidez | 36 fps | 56 fps |
| Dibujar un cuadro | 27 ms | 16 ms |
| Cuadros a tiempo | 37 % | 93 % |

Desde entonces, los árboles y el suelo del otoño pasaron a ser imágenes: dibujar un cuadro toma 10,4 ms y Media va a 59 fps, sin cuadros tardíos al cambiar de paisaje (`tests/landscapes.html`).

En el mismo celular, Baja va a 60 fps y Alta a 13. La primera vez el juego puede elegir Baja en celulares que soportan Media: se cambia en **Configuración**.

La meta es Media a 60 fps: está a un paso, y todavía no se midió con el celular caliente. Para repetir la medida, abre `tests/phone.html` en el celular; `tests/parts.html` muestra cuánto cuesta cada parte del juego.

Si va lento y tu computadora tiene dos tarjetas gráficas, elige **Alto rendimiento** para tu navegador en Configuración de Windows → Sistema → Pantalla → Gráficos.

## Cómo está hecho

Para que sea fluido, casi todo queda listo durante la carga: el parque completo, sus sombras y la calidad que el equipo puede sostener. En la partida solo se calculan las sombras de lo que se mueve, los árboles, el valle y la ciudad son imágenes, y no se dibuja lo que queda fuera de la cámara. La calidad solo baja en plena partida si el juego va realmente lento.

Los modelos están separados por paquetes (`park`, `props`, `noha` y `gnome`), para agregar otros paisajes o personajes sin cargar todo. Con `https` o en `localhost`, el navegador guarda el juego: la siguiente vez abre sin volver a descargar los modelos y funciona sin conexión.

Usa [three.js](https://threejs.org) (incluido en `vendor/`, licencia MIT), sin paso de compilación. Los modelos y texturas se generan con código, y el pelaje de Noha, el tronco, la banca y la rama que cruza el camino se hacen en [Blender](https://www.blender.org). Esos tres obstáculos llevan su luz pintada en la textura; los demás obstáculos reciben un poco de luz del lado del jugador. Así se distinguen del camino incluso en la sombra.

| Dentro de `prototipo/` | Qué contiene |
|---|---|
| `src/rules.js` | Reglas, modos y dificultad (`ENDLESS` y `TUNING`), sin gráficos |
| `src/records.js` | Récord de cada modo |
| `src/swipes.js` | Convierte los gestos de los dedos en acciones, sin gráficos |
| `src/mixer.js`, `src/settings.js` | Volumen de cada sonido, silencio y valores por defecto; se recuerdan en el navegador |
| `src/pant.js` | Medidas del jadeo de un perro real, tomadas de "Dog Panting" de onehugeeye (freesound.org/s/511319, CC0) |
| `src/sound.js` | Pasos, jadeo, ladridos, viento, jalones, choques y música, hechos con código, sin archivos de audio |
| `src/ending.js` | El final del paseo: cuánto lo arrastra Noha, dónde frenan para no quedar sobre un obstáculo y cuándo sale el aviso |
| `src/noha.js`, `src/gnome.js` | Movimiento de los personajes |
| `src/world.js`, `src/materials.js` | Paisaje, luz y superficies |
| `src/quick.js` | La luz económica de las plantas, el camino, los obstáculos y el suelo cubierto de hojas |
| `src/pictures.js` | El cielo, con el valle o las montañas nevadas delante |
| `src/landscapes.js` | Qué paisaje toca en cada metro: uno nuevo cada 600 m |
| `src/forest.js` | Los árboles de cada paisaje, que son imágenes, y los copos y rayos de luz de la nieve |
| `src/park.js` | Arma el parque en tramos que se repiten cada 160 m y calcula sus sombras una sola vez, al cargar |
| `src/stage.js` | Dibuja el paisaje a su propia resolución, los personajes a la de la pantalla y los efectos de luz de la calidad alta |
| `src/framing.js` | Calcula dónde poner la cámara para que Noha se vea completa en el inicio de cualquier celular |
| `src/quality.js` | Niveles de calidad (baja, media y alta); mide el equipo al cargar y evita cambios en plena partida |
| `sw.js` | Guarda el juego en el dispositivo |
| `tools/bake.mjs` | Genera `assets/`, menos lo que se hace en Blender (requiere `npm install`). `textures leaf,bark` rehace solo esas texturas |
| `tools/lod.mjs` | Crea las versiones livianas de los personajes; `bake.mjs` lo usa al terminar |
| `tools/pack.mjs` | Separa los modelos en paquetes y los reduce; `bake.mjs` lo usa al terminar |
| `tools/stamp.mjs` | Marca cada archivo de `assets/` según su contenido, para que los dispositivos sepan cuál cambió |
| `tools/valley.py` | Dibuja el valle y la ciudad en Blender 4.5; con `winter`, las montañas nevadas |
| `tools/autumn.py`, `tools/pines.py` | Hacen crecer los árboles de otoño y los pinos nevados en Blender 4.5, hoja por hoja, y los fotografían. El primero también hace el suelo de hojas |
| `tools/studio.py` | Lo que comparten: luz, cámara y colores finales |
| `tools/obstacles.py` | Modela el tronco, la banca y la rama en Blender 4.5 y pinta su luz en la textura |
| `tools/noha.py` | Hace crecer el pelaje de Noha en Blender 4.5 y lo pasa al modelo liviano |
| `tools/difficulty.mjs` | Estima la dificultad con jugadores simulados |

```bash
npm test                     # pruebas de las reglas, los huesos, los récords, los gestos, el encuadre, la calidad, el sonido, los volúmenes y el guardado en el dispositivo
node tools/difficulty.mjs    # metros que alcanzan los jugadores simulados en cada modo
```

Para rehacer a Noha después de cambiar su forma o su pelaje, desde `prototipo/`:

```bash
npm install
node tools/bake.mjs shapes
blender -b --factory-startup --python tools/noha.py -- tools/work
node tools/bake.mjs models
```

Para rehacer el valle (tarda alrededor de un minuto y medio):

```bash
blender -b --factory-startup --python tools/valley.py
blender -b --factory-startup --python tools/valley.py -- 2048 40 winter
blender -b --factory-startup --python tools/pines.py
blender -b --factory-startup --python tools/autumn.py
node tools/stamp.mjs
```

Para rehacer el tronco, la banca y la rama (tarda alrededor de un minuto):

```bash
blender -b --factory-startup --python tools/obstacles.py
node tools/stamp.mjs
```

Ejecuta `node tools/stamp.mjs` siempre que cambies algo en `assets/`; si falta, `npm test` avisa.

Con el servidor abierto, `tests/live.html` juega la página real, `tests/landscapes.html` pasa por los cambios de paisaje y compara cuánto cuesta cada uno (también en un celular), `tests/quality.html` prueba los tres niveles de calidad, `tests/sound.html` mide el sonido, `tests/settings.html` usa la configuración, `tests/modes.html` prueba los modos y los récords, `tests/phones.html` muestra el juego en varios tamaños de celular y comprueba que nada se corte ni se encime (con `?show=pause`, `end` o `play` muestra otras pantallas) `tests/offline.html` comprueba que todo quede guardado en el dispositivo, `tests/phone.html` mide la fluidez en un celular y `tests/perf.html` mide el costo de cada parte. Los resultados salen en la consola del navegador.

Para medir sin que la calidad cambie, agrega `?fixed=1` a la dirección: el paisaje queda al 100 % y **Configuración** no muestra los niveles de calidad. Para jugar, usa la dirección sin eso.
