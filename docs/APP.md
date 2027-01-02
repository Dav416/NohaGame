# La app nativa (Godot)

La carpeta `app/` es el juego de `prototipo/` hecho en Godot 4, sin webview. Partió como una réplica: mismo diseño, jugabilidad y sonidos. **Si algo se ve distinto, manda el prototipo**, salvo lo que se cambió a pedido: ver [En qué se aparta del prototipo](#en-qué-se-aparta-del-prototipo).

## Instalarla en un celular

1. Copiar `app/build/noha.apk` al celular (Android 7 o posterior).
2. Abrirla y aceptar la instalación de origen desconocido. Está firmada solo para pruebas.

Los récords del navegador no pasan a la app: empieza de cero.

## Compilarla

| Herramienta | Versión | Dónde está |
|---|---|---|
| Godot y sus plantillas de exportación | 4.8 estable | `~/.local/opt/godot/4.8/` y `~/.local/share/godot/export_templates/` |
| Java | 17 | `~/.local/opt/jdk-17` |
| SDK de Android | `build-tools;36.1.0` y `platforms;android-36` | `~/Android/Sdk` |

Las rutas de Java y del SDK se indican una vez en la configuración del editor de Godot, en *Export > Android*.

```bash
godot --headless --path app --import
godot --headless --path app --export-debug Android build/noha.apk
```

Con el SDK configurado, Godot a veces no se cierra al terminar. Cuando el registro dice `DONE`, se puede cerrar con Ctrl+C.

## Comprobar que sigue igual al prototipo

| Qué | Cómo | Resultado del 30/12/2026 |
|---|---|---|
| Reglas, con los números del prototipo | `node app/tools/parity.mjs` | 63.061 líneas idénticas |
| Sonido | `godot --headless --path app -s res://tests/sound.gd` | Diferencia máxima de 0,8 dB |
| Uso con el dedo | `app/tests/touch.gd`, en dos partes | 31 de 31 |
| Pantallas | `app/tools/screens.sh` y `app/tools/compare.html` | Ver abajo |

El comando completo de cada prueba está al principio de su archivo.

**Pantallas:** se comparan fotos de las dos versiones en vertical, horizontal y tablet. Las quietas (pausa, ajustes, menú) difieren entre un 1 % y un 4 % de los píxeles, casi todo por el borde de las letras y la respiración de Noha. En las de movimiento la diferencia es mayor porque las fotos no caen en el mismo instante.

## En qué se aparta del prototipo

A pedido, después de probarla en el Redmi (versión 0.2.0):

- **Nada aparece de golpe:** las hojas crecen y los árboles se completan con la distancia, en todos los niveles. Antes, en los pasos livianos de Media, las hojas aparecían a 8 metros.
- **Calidad baja más nítida:** empieza a resolución completa y también se enfoca. Solo se reduce si el celular no puede.
- **La calidad se corrige sola:** si la medición inicial sale mal, cada partida fluida recupera un paso. Cada cambio se guarda en el momento.
- **Primera vez:** prepara los shaders y mide el celular con el avance a la vista. Después lo recuerda, hasta que cambie la versión del juego o del controlador gráfico.
- **Sin tirón al pasar el récord:** las letras de los avisos y de la celebración se preparan durante la carga.
- **La cara de Noha:** se esculpió según fotos suyas de frente y la silueta de la moneda, y está aprobada. Pupila grande con el ámbar como un anillo, cejas en relieve y no pintadas, y orejas totalmente cafés. El prototipo conserva la cara anterior.
- **Su café, más claro (0.2.1):** el pelaje café es algo más brillante y cálido; los pelos blancos no cambian. El anillo ámbar del ojo también se aclaró (0.2.2), para que se distinga del pelaje. Al final del paseo queda a contraluz, así que al darse vuelta recibe luz desde el lado del jugador (`light_her`, en `materials.gd`).
- **Pantalla principal (0.2.1):** Noha se ve casi de frente y desde arriba, y mira a quien juega.
- **Tutorial, croquetas, medallas y trofeos (0.4.0, aprobados; las metas, medidas con los peligros en la 0.8.0):** solo están en la app. El tutorial está en `src/lesson.gd` y lo que dice, en `src/coach.gd`; los premios, en `src/rewards.gd`, y sus dibujos se hacen con `tools/badges.mjs`.
- **Tercer paisaje (0.4.0, aprobado):** a los 1200 m aparece el lago de montaña en primavera. Desde la 0.5.0 siguen el pueblo, la alta montaña y el parque de noche, aprobados en la 0.5.1. El prototipo todavía tiene dos paisajes.
- **Final de la carrera más liviano (0.4.0, aprobado):** cuando Noha frena, la cámara corta directo a ella y se queda quieta. El paisaje se dibuja una sola vez, a resolución completa, y queda como una imagen detrás (`Stage.keep`); solo Noha se sigue moviendo, y su sombra se agrega sobre el camino. El gnomo ya no se ve en ese momento.
- **Tres dificultades en el modo libre, con peligros (0.9.1):** desde ahí, Normal ya no usa los números del prototipo; ver [PLAN.md](PLAN.md#dificultades-del-modo-libre).
- **Tienda y colección (0.10.0, aprobada en el Redmi):** qué se vende está en `src/goods.gd`; la pantalla, en `src/shop.gd`, y las compras se guardan junto con las croquetas, en `src/rewards.gd`. Ver [Tienda](#tienda).
- **Logros, Loki y su estatuilla (0.11.10, aprobada para integrar):** ver [Logros y razas](#logros-y-razas).
- **Títulos (0.11.10, aprobada para integrar):** el inicio dice el nombre del juego y el final del paseo, el nombre del perro, los dos dibujados con `tools/logo.mjs`. Con un récord, en lugar del nombre dice «¡Nuevo récord!» en dorado, con una sola moneda, y el aviso del paseo se quita para no tapar al perro; acostado y con premios, se quita también la pastilla del modo (0.11.26). Al final no quedan los corazones, los metros, la barra ni la pausa: el resumen ya lo dice.
- **Reiniciar (0.11.10, aprobada para integrar):** la pausa tiene una chapita que empieza el mismo paseo desde 0 m, con las vidas completas y sin pasar por el menú. Se pierden las croquetas, las medallas y el récord del paseo que se deja, para que reiniciar no sirva para acumular; un logro ya ganado se conserva. Al salir, en cambio, todo queda guardado. En el tutorial, empieza el tutorial otra vez. Antes pregunta «¿Reiniciar?», con dos botones: «Volver», en el lugar de «Seguir», y «Sí, reiniciar» (0.11.23). Dos toques rápidos no confirman; «Volver» y el botón atrás llevan a la pausa.
- **Persecución, charcos y vuelta de la tienda (0.11.14, aprobada en el Redmi):** el zorro y la ardilla saltan en arcos enteros, no atraviesan nada, no muestran el camino y siguen su carrera aunque se frene a la perra; bajo el hielo y los charcos se ven pasar las baldosas, y al volver de la tienda sale el inicio. Ver [Peligros por paisaje](#peligros-por-paisaje).
- **Menú nuevo y nombre «¡Vamos, Noha!» (0.11.26, aprobado en el Redmi):** el inicio muestra a Noha o a Loki con el nombre dibujado justo debajo del arnés, las croquetas (llevan a la tienda) y una pastilla con el modo. El botón «¡A pasear!» la hace ladrar dos veces; seguir después de una pausa, no. La pastilla abre «Elige tu paseo», con los modos como tarjetas, las dificultades en huesos y su explicación; también está al final del paseo. El nombre se dibuja con `tools/logo.mjs` y la letra Lilita One (licencia SIL OFL 1.1), convertida en formas; las tarjetas, con `tools/badges.mjs`. Debajo del ícono del celular sigue diciendo «Noha».
- **Menú con íconos (0.11.26, aprobado en el Redmi):** Cómo jugar, Ajustes, Trofeos, Tienda, Reiniciar y Salir son chapitas de collar con su nombre debajo, en una sola fila. Se dibujan con `tools/badges.mjs`, que con nombres al final hace solo esas imágenes.
- **Botón de volver:** al terminar un paseo, lleva al inicio.
- **Corazones de vidrio:** se generan con `godot --path app -s res://setup/build_hearts.gd`.

Para rehacer a Noha después de cambiar `app/tools/noha/sculpt.py` o antes de la primera vez que se usen `build_assets.gd` y `build_colors.gd` (necesita Blender 4.5 y tarda unos tres minutos):

```bash
bash app/tools/noha/noha.sh ~/noha-face
godot --headless --path app -s res://setup/build_assets.gd -- noha
godot --headless --path app -s res://setup/build_colors.gd -- noha_color
```

`godot --headless --path app -s res://tests/steps.gd` comprueba las distancias y los pasos de calidad, y `tests/keeps.gd`, que la música siga después de una pausa y que lo guardado no se pierda.

## Paisajes

Cómo se ve cada uno está en `LOOKS`, en `app/src/landscapes.gd`: fondo, suelo, árboles, luz, aire y cielo. `ROUTE` dice en qué orden aparecen.

**Solo hay dos a la vista:** el de antes y el de después del límite más cercano. El juego mezcla siempre esos dos, así que sumar paisajes no encarece cada cuadro. Sí ocupa memoria, porque todas las imágenes se cargan al principio.

Para sumar uno:

1. Hacer las imágenes en Blender y copiarlas a `app/assets/`. Los fondos salen de `prototipo/tools/valley.py`; las plantas, de `spring.py`, `pines.py` o `autumn.py`; las rocas, de `rocks.py`, y las casas, de `village.py`.
2. Importar, correr `python3 app/setup/import_settings.py` (con el nombre nuevo en sus listas) e importar otra vez. Los suelos se preparan con `build_colors.gd`.
3. Agregarlo a `LOOKS`, y a `ROUTE` cuando esté aprobado.
4. Comprobar los límites con `tests/steps.gd`, el costo con `tests/cost.gd` y que los obstáculos se distingan con `tests/sight.gd`.

Los seis están en el recorrido desde la 0.5.0, que es una versión de prueba. Para ver solo algunos:

```
godot --path app -- --route=village
godot --path app -- --route=mountain,night
```

| Media, 540 x 1100, Intel Iris Xe (31/12/2026) | Tiempo de dibujo |
|---|---|
| Otoño | 5,5 a 6,3 ms |
| Nieve | 5,7 a 6,2 ms |
| Lago | 6,1 a 6,3 ms |
| Pueblo | 5,9 ms |
| Alta montaña (la anterior; la nueva no se pudo medir ahí) | 6,0 ms |
| Parque de noche | 5,4 ms |

La medida varía cerca de 20 % de una vez a otra, así que todos cuestan lo mismo. Las imágenes ocupaban 217 MB de memoria con dos paisajes; ocupan 244 con tres y 299 con los seis. **Falta medirlo en el Redmi.**

## Peligros por paisaje

Cuáles son está en `DANGERS`, en `src/rules.gd`; los animales se mueven en `src/creature.gd`, y sus modelos y sonidos se hacen con:

```bash
node app/tools/dangers.mjs
godot --headless --path app -s res://setup/build_assets.gd -- dangers
```

| Prueba | Qué comprueba |
|---|---|
| `tests/dangers.gd` | Reglas: ninguno es imposible. Con `--mode=`, en cada dificultad |
| `tests/fair.gd` | Hasta dónde llegan jugadores simulados, con y sin peligros. Con `--mode=`, en cada dificultad |
| `tests/danger_sight.gd` | Que se distingan a tiempo, comparados con los obstáculos ya aprobados |
| `tests/danger_sound.gd` | Que cada uno suene cuando le toca, por encima del viento y la música, y sin saturar |
| `tests/danger_cost.gd` | Cuánto suma cada uno al dibujo |
| `tests/warm.gd` | Que la carga dibuje una vez cada cambio de paisaje y cada obstáculo, y que sus mallas no se lean otra vez, para que nada se prepare a media carrera |
| `tests/prey.gd` | Que el animal que se persigue rodee, salte o pase por debajo de lo que hay en el camino, sin atravesarlo, que sus saltos sean arcos enteros y que siga corriendo aunque se frene a la perra. Con `--mode=` y con `--wear=fox` o `squirrel` |
| `tests/hint.gd` | Que ese animal no muestre el camino: hasta dónde llega quien solo lo copia |
| `tests/setout.gd` | Que al salir a pasear no quede nada por pintar ni cargar: el banderín del récord y los dibujos de su barra están listos antes |

**En el Redmi (0.7.0, 31/12/2026, Media, escala 60 %):** 43 a 44 cuadros por segundo, parejo por minuto. Las rocas son lo que más pesa: 40 a 41 mientras se ven. Hubo un tirón de 728 ms entre los 2663 y los 3216 m: la carga no preparaba los dos últimos cambios de paisaje. Corregido en la 0.7.1 y confirmado ahí en cinco paseos: pasados los 2600 m, el peor cuadro fue de 44 ms. Quedaba un salto de 59 a 102 ms en el primer metro. En la computadora venía de pintar ahí el banderín del récord y de cargar los dibujos de su barra; la 0.8.1 los deja listos antes (de 135 ms a 34, como los demás cuadros). Medido en el Redmi en tres paseos: el cuadro del toque tarda de 59 a 72 ms, pero es el del panel, y los del paseo empiezan en 30 a 35 y bajan a 21-25. Un solo cuadro de 67 ms, el sexto de uno de los tres, quedó sin explicar.

**En el Redmi (0.6.0, 31/12/2026, unos 17 minutos en Media, escala 60 %):** 43 a 44 cuadros por segundo sin peligros a la vista y 41 a 47 con ellos, sin bajar con los minutos de cada paseo y sin tirones. Se calienta algo después de un buen rato. Media ya está ahí en su último paso.

**Tirones al entrar a la noche y al pasar el récord (0.11.11, confirmado en el Redmi):** no dependían de Loki. El farol que cae quedaba fuera de la vista durante la carga, y su shader se preparaba al aparecer el primero. Las letras doradas del récord tenían un shader propio, que se preparaba al pasar los banderines. Además, las mallas de cada obstáculo se leían otra vez del disco. Ahora todo queda listo en la carga.

**El animal que se persigue (0.11.12):** por dónde pasa lo decide `src/flight.gd`, que solo lee las reglas y no las cambia. No debe mostrar el camino: salta las rocas, los basureros y los barriles, que el jugador tiene que rodear, y pasa rozando los troncos sin elegir el carril libre. En la 0.11.11 sí lo mostraba: bastaba con copiarlo para llegar a 6000 m. Vale igual para la ardilla y el zorro.

**Sus saltos (0.11.13):** cada uno es un arco entero que se decide al despegar y que nada corta. Antes la altura se calculaba en cada cuadro según el carril: subía de golpe, se quedaba quieta arriba y podía caer 1,59 m en un solo cuadro. Si Noha tropieza, el animal termina el salto a su velocidad y se adelanta un poco, en vez de quedar colgado. Dos obstáculos muy seguidos se pasan de un solo salto, si hay lugar. `tests/prey.gd` falla si cambia más de 0,30 m de altura en un cuadro o si pasa más de un segundo en el aire.

**El jalón (0.11.14):** la perra tira porque el animal se lanza hacia un lado. Frenarla la detiene a ella, no a él: el animal sigue su carrera 1,2 segundos (`Flight.aim`). Antes la cortaba al mismo tiempo. Lo comprueba `tests/prey.gd`.

**El hielo y el charco (0.11.14):** al saltarlos en competitivo el paisaje parecía detenerse. En pleno salto ocupan media pantalla, y el charco era de un solo color: nada pasaba de largo. Ahora, vistos desde arriba, dejan ver las baldosas; de lejos no cambian. Además se dibujaban con todos los puntos de la pantalla y ahora van con el paisaje, a su escala, y su ruido sale de una textura (`Materials.grains`) en vez de calcularse en cada punto. En esta computadora, a escala 60 %, el hielo pasó de sumar 10,7 % a 5,9 %, y el charco, de 11,5 % a 7,9 %; en el Redmi no está medido. El enano ya no mantiene una sola pose en el aire: empuja, recoge las piernas y las estira al caer.

**En el Redmi (0.11.11, 01/01/2027, Normal, Media, escala 60 %):** con Loki, 42 a 46 cuadros por segundo en 3111 m; con Noha, 40 a 45 en 3255 m, y parejo por minuto. Sin tirones al llegar a la noche ni al pasar los banderines. Queda un cuadro de 98 ms al salir a pasear con Loki; con Noha, no. No se conoce la causa y jugando no se nota.

**En el Redmi (0.11.14, 01/01/2027):** un paseo de 3558 m, ya dentro del parque de noche, sin problemas. La 0.11.13 se jugó en competitivo con Noha, Loki, la ardilla y el zorro: sin tirones, con saltos naturales y con la dificultad aprobada.

**Medidor de las versiones de prueba:** la 0.9.1 no lo lleva. Dice con qué perro se corrió y presta todas las razas, para medir cada una. Con `custom_features="trial"` en `export_presets.cfg`, al pausar o terminar aparece un recuadro con los cuadros por segundo de ese celular, con y sin peligros a la vista, minuto a minuto y cuadro por cuadro al arrancar: tres del panel, entre paréntesis el del toque, y nueve del paseo (`src/meter.gd`). Esa versión guarda aparte, en una copia de los datos (`noha-prueba.cfg`), y cada vez que se abre empieza sin récord, para superarlo fácil; el récord real no se toca. **Hay que quitar `trial` antes de publicar.** En la computadora se activa con `--meter`.

## Tienda

Noha se prueba en vivo lo que se elige, antes de comprarlo. Nada de lo que se vende cambia las reglas del paseo.

Para vender algo nuevo:

1. Agregarlo a `LIST`, en `src/goods.gd`. Un color de arnés no necesita nada más que su imagen; con `trim`, sus correas llevan otro color en lugar de negro. La tienda muestra hasta diez por estante, en dos filas: con más, hay que revisar que quepan en horizontal.
2. Un animal nuevo tiene que estar en `KINDS`, en `src/creature.gd`, y en `ANIMALS`, en `src/main.gd`, que dice cuánto lugar ocupa en la vista previa.
3. Hacer las imágenes: `godot --path app --rendering-method gl_compatibility -s res://setup/build_goods.gd`.

El pañuelo se hace con `setup/build_scarf.gd`, apoyado sobre el cuerpo y el arnés; hay que rehacerlo si cambia el cuello de Noha.

`tests/goods.gd` comprueba los precios, que nada se cobre dos veces y que lo comprado no se pierda. `tests/touch.gd`, con `--part=shop`, compra con el dedo.

## Logros y razas

Un logro es una meta en metros con una condición, y entrega razas o estatuillas, que no se venden. Hay cuatro. Tres son sin perder vida: llegar a 1000 m en Difícil o a 800 m en competitivo da a Loki; llegar a 1250 m, solo en competitivo, su estatuilla dorada y 1000 croquetas; y llegar a 2000 m en Difícil o a 1500 m en competitivo, el trofeo Aurora y 1000 croquetas. El cuarto, el trofeo Fénix con 3000 croquetas, solo pide llegar a 18 000 m en Normal, 17 000 en Difícil o 15 000 en competitivo. Los dos trofeos se ven en el salón, en Especiales, y la Aurora es una sorpresa hasta ganarla. El paseo muestra un solo cartel, el del más cercano, y al ganarlo pasa al siguiente. Un golpe lo pierde hasta el próximo paseo aunque un hueso cure; resbalar no cuenta. Los logros no cambian la dificultad.

Para agregar otro:

1. Anotarlo en `LIST`, en `src/feats.gd`, con sus metros en cada modo, su condición y lo que da. Con `quiet`, el paseo no muestra su cartel.
2. Anotar sus premios en `src/goods.gd`, con `feat` en lugar de `price`, y `treats` si trae croquetas. Un trofeo va en el estante `hall`, con `secret` si es una sorpresa; su imagen, `trophy_<nombre>.png`, se agrega en `tools/badges.mjs`, y su silueta sin brillo termina en `_dark`.
3. Una raza nueva necesita su modelo, con los mismos huesos que Noha, y su entrada en `BREEDS`, en `src/noha.gd`. Su nombre para el final del paseo se agrega en `tools/logo.mjs`, que lo dibuja con la chapita en la «o»; sin ese dibujo, sale en letras comunes. Su moneda se agrega en `tools/coins.mjs`, que hace la de la barra, la del aviso de récord y la del final; sin ella, sale la de Noha. El banderín del récord, el logo y el ícono de la app llevan siempre a Noha: son el emblema del juego, y el récord se guarda por modo, no por perro. La estatuilla sale de ese modelo con `setup/build_statue.gd`.
4. Hacer las imágenes con `setup/build_goods.gd`; con nombres al final, hace solo esas.

Para rehacer a Loki (necesita Blender 4.5; `keep` en lugar de 2048 conserva el pelaje):

```bash
app/tools/loki/loki.sh ~/loki 2048
godot --headless --path app -s res://setup/build_assets.gd -- loki
godot --headless --path app -s res://setup/build_scarf.gd
godot --headless --path app -s res://setup/build_statue.gd
godot --headless --path app -s res://setup/build_colors.gd -- loki_color
godot --headless --path app --import
```

Qué tan difícil es lo dice `tests/fair.gd`: el jugador simulado que se ajustó con marcas reales gana a Loki en el 40 % de los paseos en Difícil y en el 26 % en competitivo; la estatuilla, en el 15 %, y la Aurora, en el 12 % en Difícil y el 11 % en competitivo (1000 paseos por modo).

`tests/feats.gd` comprueba las reglas, y `tests/touch.gd`, con `--part=feats`, gana los premios y elige a Loki con el dedo.

## Qué falta comprobar

- **Los logros en el Redmi:** el cartel durante el paseo, también con la interrogación, y llegar de verdad a las metas sin golpes.
- **El cuadro de 98 ms al salir con Loki:** encontrar la causa, si algún día se nota.
- **Lo general en el Redmi:** que la segunda apertura sea más rápida, sonido real, vibración y bordes de la pantalla.
- **Letra:** la app usa la del celular, como el navegador. Se comparó con la de Windows.

Antes de publicar hay que confirmar el nombre del paquete (`com.nohagame.paseo`), que después no se puede cambiar, y firmar con una llave propia.
