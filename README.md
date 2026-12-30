# Noha

Juego 3D para el navegador. Un duende saca a pasear a Noha, una braco alemán con muchísima fuerza. El paseo empieza tranquilo, hasta que ella ve una ardilla y lo arrastra por todo el parque.

Es un prototipo: hoy tiene un paisaje (un parque en la montaña) y dos modos sin final, **Libre** y **Competitivo**, donde el reto es superar tu propio récord.

El estado de cada etapa, lo que viene y cómo retomar el desarrollo están en el [plan por etapas](docs/PLAN.md).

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

- En el inicio suena la música. Casi todos los navegadores esperan al primer toque o tecla para dejarla sonar. El altavoz de arriba a la derecha la apaga ahí, no en el paseo, y se recuerda.
- En el celular puedes encadenar movimientos sin levantar el dedo y usar los dos pulgares.
- Tienes 3 corazones y cada golpe quita medio. El paseo termina cuando se acaban.
- Cuando Noha jale hacia un lado, mueve la correa hacia el contrario para frenarla. Si no lo haces, te lanza de costado y pierdes el control por un instante.

### Modos

Se eligen en el inicio o al terminar un paseo.

| Modo | Cómo es |
|---|---|
| Libre | Sin final. Menos obstáculos y más tiempo para frenar a Noha; se complica poco a poco |
| Competitivo | Sin final. La dificultad sube el doble de rápido y llega más lejos |

En los dos modos, desde los 1000 m y cuando te falta vida, Noha puede oler trozos de **hueso**. Tres trozos completan un hueso, que recupera medio corazón. El hueso de arriba a la derecha muestra cuántos llevas.

- Aparece un trozo cada 200 m, más o menos, siempre a un lado del camino. Si se te escapa, espera al siguiente.
- Los dos primeros están en un carril que se cierra enseguida: atrápalo y sal de ahí.
- El último está detrás de varios obstáculos seguidos (cuatro en libre, seis en competitivo) o de un súper obstáculo: una pila larga de troncos que hay que saltar en el momento justo.
- Cada golpe te hace perder un trozo.
- Al completar un hueso no hay trozos durante 800 m, y cada hueso alarga esa espera 200 m más. Mientras tanto, el hueso de arriba se ve apagado.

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
| Baja | Celulares modestos | Paisaje a menor resolución y con menos pasto, sin sombras de personajes ni obstáculos. Durante la carrera, los personajes usan modelos y texturas más simples |
| Media | La mayoría | Personajes completos y todas las sombras; la resolución del paisaje se ajusta al equipo |
| Alta | Computadoras con tarjeta gráfica dedicada | Además, rayos de sol, resplandor de atardecer, baldosas que reflejan la luz, el doble de pasto, bordes suaves y sombras más finas |

Mediciones de referencia, hechas antes de agregar el sonido y que varían entre partidas:

| Equipo | Nivel | Fluidez |
|---|---|---|
| Redmi Note 17 (Snapdragon 6s 4G Gen 2) | Baja, paisaje al 40% | 60 fps |
| Computadora con Intel UHD, ventana de tamaño celular | Media, paisaje al 60% | 60 fps |
| Computadora con GTX 1650, 1080p | Alta, paisaje al 100% | 138 fps |

Si va lento y tu computadora tiene dos tarjetas gráficas, elige **Alto rendimiento** para tu navegador en Configuración de Windows → Sistema → Pantalla → Gráficos.

## Cómo está hecho

Para que sea fluido, casi todo queda listo durante la carga: el parque completo, sus sombras y la calidad que el equipo puede sostener. En la partida solo se calculan las sombras de lo que se mueve, los árboles lejanos usan modelos livianos y no se dibuja lo que queda fuera de la cámara. La calidad solo baja en plena partida si el juego va realmente lento.

Usa [three.js](https://threejs.org) (incluido en `vendor/`, licencia MIT), sin paso de compilación. Los modelos y texturas se generan con código, y el pelaje de Noha se hace en [Blender](https://www.blender.org).

| Dentro de `prototipo/` | Qué contiene |
|---|---|
| `src/rules.js` | Reglas, modos y dificultad (`ENDLESS` y `TUNING`), sin gráficos |
| `src/records.js` | Récord de cada modo |
| `src/swipes.js` | Convierte los gestos de los dedos en acciones, sin gráficos |
| `src/mixer.js`, `src/settings.js` | Volumen de cada sonido, silencio y valores por defecto; se recuerdan en el navegador |
| `src/pant.js` | Medidas del jadeo de un perro real, tomadas de "Dog Panting" de onehugeeye (freesound.org/s/511319, CC0) |
| `src/sound.js` | Pasos, jadeo, ladridos, viento, jalones, choques y música, hechos con código, sin archivos de audio |
| `src/noha.js`, `src/gnome.js` | Movimiento de los personajes |
| `src/world.js`, `src/materials.js` | Paisaje, luz y superficies |
| `src/park.js` | Arma el parque en tramos que se repiten cada 160 m y calcula sus sombras una sola vez, al cargar |
| `src/stage.js` | Dibuja el paisaje a su propia resolución, los personajes a la de la pantalla y los efectos de luz de la calidad alta |
| `src/framing.js` | Calcula dónde poner la cámara para que Noha se vea completa en el inicio de cualquier celular |
| `src/quality.js` | Niveles de calidad (baja, media y alta); mide el equipo al cargar y evita cambios en plena partida |
| `tools/bake.mjs` | Genera `assets/` (requiere `npm install`) |
| `tools/lod.mjs` | Crea las versiones livianas de los árboles lejanos y de los personajes; `bake.mjs` lo usa al terminar |
| `tools/noha.py` | Hace crecer el pelaje de Noha en Blender 4.5 y lo pasa al modelo liviano |
| `tools/difficulty.mjs` | Estima la dificultad con jugadores simulados |

```bash
npm test                     # pruebas de las reglas, los huesos, los récords, los gestos, el encuadre, la calidad, el sonido y los volúmenes
node tools/difficulty.mjs    # metros que alcanzan los jugadores simulados en cada modo
```

Para rehacer a Noha después de cambiar su forma o su pelaje, desde `prototipo/`:

```bash
npm install
node tools/bake.mjs shapes
blender -b --factory-startup --python tools/noha.py -- tools/work
node tools/bake.mjs models
```

Con el servidor abierto, `tests/live.html` juega la página real, `tests/quality.html` prueba los tres niveles de calidad, `tests/sound.html` mide el sonido, `tests/settings.html` usa la configuración, `tests/modes.html` prueba los modos y los récords, `tests/phones.html` muestra el juego en varios tamaños de celular y comprueba que nada se corte ni se encime (con `?show=pause`, `end` o `play` muestra otras pantallas) y `tests/perf.html` mide el costo de cada parte. Los resultados salen en la consola del navegador.

Para medir sin que la calidad cambie, agrega `?fixed=1` a la dirección: el paisaje queda al 100 % y **Configuración** no muestra los niveles de calidad. Para jugar, usa la dirección sin eso.
