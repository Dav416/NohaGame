# Optimización, realismo y paisajes

Cómo lograr que Noha se vea cada vez más real, con paisajes que cambian durante el paseo, y que siga fluida en un celular modesto. Investigado el 30 de diciembre de 2026. Es investigación: nada de esto está aprobado para construir.

**[n]** es una fuente de la [lista final](#fuentes), **medido** es una prueba nuestra y **criterio** es una opinión que falta comprobar.

El juego online y las tiendas están en [ONLINE.md](ONLINE.md); las etapas, en [PLAN.md](PLAN.md).

## Recomendación

1. **Calcular la belleza antes de jugar.** Luz, sombras suaves y fondos se preparan en Blender; el celular solo los muestra. Es lo que permite acercarse al realismo sin una tarjeta gráfica.
2. **Un paisaje nuevo cada 600 m**, con la luz y el aire que cambian poco a poco en el límite.
3. **Hacer primero un solo paisaje, con la calidad final**, y medirlo en el Redmi. Los demás copian la receta.
4. **Seguir con three.js mientras el Redmi sostenga Media a 60 fps.** Si no llega, pasar a un motor nativo.

## Dónde estamos

La meta es el Redmi Note 17: Snapdragon 6s 4G Gen 2 con gráfica Adreno 610, de gama baja [1]. Casi todo nuestro costo está en pintar píxeles, no en las reglas ni en la cantidad de triángulos (medido).

| Prueba (medido) | Antes | Ahora |
|---|---|---|
| Intel integrada, 1262x624, Media | 50 fps | 68 fps |
| Intel integrada, 1902x984, Media | 32 fps | 43 fps |
| Sin tarjeta gráfica, 900x500, Media | unos 160 ms por cuadro | 88 ms por cuadro |
| Redmi Note 17, Media | 35 fps, 27 ms por cuadro | 55 fps, 16,2 ms por cuadro |

### Qué cuesta cada parte en el Redmi (medido)

Media, paisaje al 60 %, 30 de diciembre de 2026, **antes de rehacer el otoño**: ya no hay pasto y los árboles son imágenes. Margen de error: 0,9 ms.

| Parte | Cuesta |
|---|---|
| Camino, suelo y cordón | 2,8 ms |
| Obstáculos | 1,9 ms |
| Árboles | 1,9 ms |
| Pasto cercano | 1,5 ms |
| Noha | 1,5 ms |
| Pasto lejano | 1,2 ms |
| Enano | 0,8 ms |
| Cielo, valle y ciudad | cerca de 0,6 ms (una sola vuelta válida) |
| Sombras en movimiento | 0,5 ms |
| Faroles, flores y hojas | cerca de 0,4 ms (una sola vuelta válida) |

- **Lo que más pesaba eran los reflejos** de personajes y obstáculos: 10,6 ms por cuadro. Ahora solo están en Alta.
- **Obstáculos lejanos como imagen:** no conviene, el ahorro queda dentro del margen de error.
- **El procesador** usa 7,9 ms por cuadro, con picos de 31. La mayor parte (6,2) es pedir los dibujos.
- **Medir siempre en el celular:** en una Intel integrada los reflejos costaban 1,6 ms. Y no se debe esperar a la gráfica en cada dibujo: en el Redmi eso daba 66 ms en vez de 28.

## Realismo que un celular puede mostrar

El ojo reconoce como real la **luz**, los **materiales** y las **siluetas**, más que la cantidad de polígonos (criterio). Por orden de resultado contra costo:

| Mejora | Costo al jugar | Cómo |
|---|---|---|
| Luz rebotada y sombras suaves | Casi nulo; suma descarga | Calcularlas en Blender y guardarlas en las texturas, como sugiere Google [2] |
| Materiales tomados de la realidad | Bajo | Piedra, tierra y corteza escaneadas. Poly Haven las ofrece con licencia CC0, también para uso comercial [3] |
| Fondos de gran detalle | Bajo | Montañas, bosque y ciudad en imágenes hechas con Blender. Ya funciona con el valle |
| Árboles mejor modelados | Medio de cerca, bajo de lejos | De cerca, modelo; de lejos, imágenes desde varios ángulos |
| Aire: niebla, contraluz y partículas | Bajo | Un color de aire por paisaje, con pocas partículas |
| Animación tomada de perros reales | Bajo | Videos de referencia propios |
| Reflejos, rayos de sol y pelaje denso | Alto | Solo en Alta |

**El límite honesto:** en el Redmi se puede lograr un paisaje rico y creíble. El hiperrealismo completo, con luz y pelo calculados en vivo, queda para computadoras y celulares de gama alta. Los dos parten del mismo paisaje de Blender.

### Lo que descartamos por ahora

- **Escaneos en nubes de puntos (*Gaussian splatting*).** Se ven casi como fotos, pero con WebGL 2 un millón de puntos da 38 fps en un iPhone 13 Pro Max [4], mucho más potente que el Redmi. Sí pueden servir en Blender para crear los fondos.
- **WebGPU.** En un reporte de 2024, el mismo ejemplo de three.js daba 13 fps con WebGPU y 25 con WebGL en un Galaxy S20 FE [5]. Sin mediciones más nuevas, conviene esperar.

## Paisajes que cambian durante el paseo

### Cada cuánto

Los metros salen de nuestros jugadores simulados y del ritmo del juego, sin contar tropiezos (medido):

| Metros | Libre | Competitivo | Quién llega |
|---|---|---|---|
| 500 | 0:47 | 0:31 | La mitad de los principiantes en libre |
| 1000 | 1:26 | 0:54 | Los jugadores normales |
| 1500 | 2:00 | 1:14 | Cerca de la mitad de los normales |
| 2500 | unos 3:00 | unos 1:50 | Uno de cada diez normales |
| 10 000 | 9:25 | 6:04 | La mitad de los expertos |

**Decidido: un paisaje nuevo cada 600 m**, en los dos modos. Con 1000 m, el jugador normal típico (1441 m en libre) solo conocería dos. Con 600 llega al tercero, y el cambio coincide con los saltos de velocidad: cada 600 m en libre y cada 300 en competitivo.

- Después del último vuelve el primero.
- **Al llegar a un paisaje se desbloquea** para empezar ahí un paseo libre (propuesta). Así es parte del recorrido y también una recompensa.

### El recorrido

| Metros | Paisaje | Luz | Estado |
|---|---|---|---|
| 0 | Parque sobre la ciudad, en otoño | Atardecer dorado | Aprobado |
| 600 | Bosque de pinos nevado | Niebla fría con rayos de sol | Aprobado |
| 1200 | Lago de montaña en primavera, con pinos y flores | Mañana clara, reflejo pintado en el fondo | Hecho en la app, aprobado; falta en el prototipo |
| 1800 | Pueblo de piedra | Hora azul, faroles encendidos | En la app, gustó en fotos; falta medirlo en el Redmi |
| 2400 | Alta montaña: roca, pinos, flores y nubes por debajo | Mañana cálida, de costado | En la app, diseño aprobado; falta medirlo en el Redmi |
| 3000 | Parque de noche | Luna y ciudad iluminada | En la app, gustó en fotos; falta medirlo en el Redmi |

En el prototipo solo están los dos primeros: después de la nieve vuelve el otoño.

### Cómo están hechos el otoño y el bosque nevado

- **Los árboles son imágenes.** Se modelan en Blender hoja por hoja (`tools/autumn.py`, `tools/pines.py`) y en el juego cada uno es una lámina de dos triángulos que mira al jugador. El fondo y el suelo de hojas también son imágenes. Ya no hay pasto ni flores en 3D.
- **En el Redmi** (30 de diciembre de 2026, Media, lo habitual de nueve rondas):

| | Con el parque anterior | Con el otoño nuevo |
|---|---|---|
| Parque | 16,1 ms | 10,4 ms |
| Nieve | 11,1 ms | 10,0 ms |
| Mientras cambia | 18,8 ms | 10,9 ms |
| Fluidez al cambiar | 52-53 fps | 59 fps |
| Cuadros tardíos | 3 de 1009 | 0 de 1147 |

  La nieve no cambió entre las dos medidas: su diferencia, cerca de 10 %, es lo que varía el celular de una vez a otra. La mejora del parque y del cambio es mucho mayor.
- **En la computadora** (Media, la ronda más limpia):

| | Antes | Ahora |
|---|---|---|
| Triángulos del parque | 231 mil | 53 mil |
| Parque, GTX 1650 | 0,51 ms | 0,38 ms |
| Parque, Intel UHD | 3,89 ms | 3,12 ms |
| Mientras cambia, GTX 1650 | 0,48 ms | 0,37 ms |
| Mientras cambia, Intel UHD | 4,14 ms | 3,07 ms |

- **El cambio no prepara nada en plena carrera.** Todo se carga al principio; en el límite solo cambian números: dónde empieza la nieve, la luz y el aire. `tests/landscapes.html` lo comprueba y también sirve en el celular.
- **Los obstáculos son los mismos**, más oscuros y con nieve encima para destacar sobre el blanco. Diferencia de color con lo que tienen detrás: en otoño, de 25 a 42; en la nieve, tronco 30-34, tacho 29-36, piedra 23-32, rama 23-27, árbol 23-25, banca 20-26. La meta es 25.

Con más paisajes, cargar todo al principio dejará de alcanzar. Entonces hará falta lo que sigue.

### Cómo agregar el próximo paisaje

1. **Árboles:** copiar `tools/autumn.py`, que usa la luz y la cámara de `tools/studio.py`. Tres árboles altos y dos plantas bajas en una sola imagen.
2. **Fondo:** una opción nueva en `tools/valley.py`, como `winter`. El lago va aquí, con su reflejo pintado.
3. **Suelo:** una imagen de 4 x 4 m que se repite, sin luz, como la de las hojas.
4. **Dónde aparece:** su nombre en `ROUTE`, en `src/landscapes.js`.
5. **Plantarlo:** una llamada a `grove()` en `src/world.js`, con su luz y su aire en `weather()`.
6. **Antes de sumar el tercero:** hoy el juego solo sabe mezclar dos paisajes (`uniform snow` en `src/park.js`) y carga todo al principio. Hay que ampliar esa mezcla y decidir qué se carga por adelantado.
7. **Comprobar:** `npm test`, `tests/landscapes.html` en la computadora y en el celular.

### Cómo cambiar sin tirones

1. **Cargar con tiempo:** unos 400 m antes, en partes pequeñas entre cuadro y cuadro.
2. **Tener solo dos paisajes en memoria:** el actual y el que viene.
3. **Pasar por una entrada** que tape el horizonte. Mientras tanto se cambian el fondo, los árboles y el suelo.
4. **Mezclar la luz y el aire** durante unos 100 m.
5. **Soltar el anterior** cuando ya no se ve.

Subway Surfers City también carga su mundo por tramos y los reutiliza [6].

**Lo que hoy lo impide:** las sombras fijas y las imágenes de árboles lejanos se calculan durante la carga inicial. Hacerlo en plena carrera produciría un tirón. Hay que guardarlas ya calculadas en cada paquete o repartir ese trabajo en muchos cuadros.

### Presupuesto de cada paisaje (criterio, por comprobar)

| Recurso | Límite en Media |
|---|---|
| Descarga | 4 MB |
| Triángulos en pantalla, con personajes | 230 000 (el parque actual) |
| Llamadas de dibujo | 100 |
| Tiempo por cuadro | No superar al parque actual |

`npm test` puede revisar los tres primeros. Los obstáculos cambian de apariencia, pero **no** de tamaño ni de forma de esquivarse.

## Qué falta optimizar

### Lo que recomiendan Google y Qualcomm

| Consejo | En Noha | Qué falta |
|---|---|---|
| Superficies opacas siempre que se pueda [7]; los recortes por transparencia pueden anular el descarte de lo tapado en Adreno [8] | Los árboles y las hojas usan recorte | Ajustar la malla a la silueta de las hojas: un autor midió cerca de 30 % menos píxeles con 5 vértices [9] |
| Pasar trabajo del píxel al vértice [7] | Hecho en plantas y suelo | Camino, cordón y corteza |
| Texturas comprimidas ASTC o ETC2 [2] [8] | No | Hacerlo con el primer paisaje nuevo |
| Filtrado anisotrópico de 2x como máximo [2] | Color a 4x, relieve a 1x | Bajar el color a 2x en equipos modestos |
| Poco relieve en gama baja [2] | A la mitad de tamaño en equipos modestos | Probar sin relieve en Baja |
| Media precisión en los cálculos [8] | No | Probar en los materiales propios |
| Pocas pasadas de dibujo [8] | Paisaje, personajes y sombras | Medir el paso final en el Redmi |
| Entre 100 y 200 llamadas de dibujo en gama baja [10] | 105 en Media (medido) | Juntar las de los obstáculos |

**Texturas comprimidas:** se descartaron en la renovación visual porque su lector suma unos 0,6 MB. Con varios paisajes cambia la cuenta: ocupan cerca de un cuarto de la memoria (cálculo: 1 byte por píxel contra 4).

### Lo que ya hacemos como los juegos grandes

Subway Surfers City funcionaba al principio en el 16 % de los equipos previstos. Después de optimizar llegó al 95 %, a 60 fps [6]. Reemplazó su ciudad de fondo, de 260 000 vértices, por una superficie plana con imágenes; simplificó la luz en equipos modestos y limitó los polígonos por tramo. Noha ya aplica las dos primeras.

### El calor

Un celular puede empezar a 60 fps y bajar a los pocos minutos. Google recomienda reducir la carga antes de que se caliente demasiado [11]. Una página web no puede leer la temperatura; una app sí.

- **Prueba necesaria:** 10 minutos seguidos en el Redmi.
- **Opción útil:** un modo de 30 fps estables para ahorrar batería.
- **Mínimo de Play Store:** es lenta la sesión con más del 25 % de sus cuadros por debajo de 20 fps. Google anuncia que dejará de recomendar esos juegos a esos equipos [12].

## Más perros, ropa y animales

- **Un esqueleto por tamaño de perro**, para compartir animaciones entre razas.
- **Ropa sujeta al esqueleto**, con ajustes por talla. Hacer cada prenda para cada raza multiplica el trabajo: 6 razas por 8 prendas serían 48 modelos.
- **Solo se carga lo elegido.** Un paquete por raza, paseador, animal y paisaje; la base ya existe en `tools/pack.mjs`.
- **La música no pesa:** se genera con código, así que cada melodía nueva casi no suma descarga.

## Motor

| Opción | A favor | En contra |
|---|---|---|
| **three.js** (actual) | Todo lo hecho sirve; un código para web, Android y Steam | En Android depende del navegador |
| PlayCanvas u otro motor web | Editor y herramientas | Mismo límite del navegador, y hay que rehacer lo gráfico |
| Godot 4 | Gratis y libre; app nativa; complementos de Google Play mantenidos por la fundación [13] | Rehacer lo gráfico; en la web solo ofrece su modo compatible con WebGL 2 [14] |
| Unity 6 | Probado en gama baja por juegos del mismo género [6]; gratis hasta 200 000 USD al año [15] | Rehacer todo; Pro cuesta 2310 USD al año por persona [15] |

No encontramos una comparación independiente en un Adreno 610, así que decide una prueba propia: `tests/phone.html` en el Redmi, en Chrome y dentro de una app de prueba, y después 10 minutos en Media.

| Resultado en Media | Decisión (criterio) |
|---|---|
| 55 fps o más en ambos | Seguir con three.js |
| Entre 40 y 55 fps | Aplicar lo que falta optimizar y volver a medir |
| Menos de 40 fps después de eso | Construir un tramo del parque en Godot y medirlo. Probar Unity si Godot no alcanza |

## Primer paso propuesto: un paisaje de muestra

Un tramo de 160 m del bosque de pinos, con la calidad final:

- [ ] Luz y sombras suaves calculadas en Blender.
- [ ] Materiales escaneados y texturas comprimidas.
- [ ] Hojas ajustadas a su silueta.
- [ ] Entrada desde el parque, sin tirones.
- [ ] Tres niveles de calidad.
- [ ] Medido en el Redmi y comparado con el parque.

**Qué responde:** cuánto realismo soporta el Redmi, cuánto trabajo lleva un paisaje y si el motor alcanza.

## Lo que no sabemos

- Si la fluidez del Redmi se mantiene con el calor.
- La diferencia entre Chrome y una app: no hay datos confiables.
- Si los límites de cada paisaje son realistas.

## Fuentes

Consultadas el 30 de diciembre de 2026. De la fuente 8, parte se leyó resumida, no textual.

1. [Notebookcheck: Snapdragon 6s 4G Gen 2](https://www.notebookcheck.net/Qualcomm-Snapdragon-6s-4G-Gen-2-Processor-Benchmarks-and-Specs.1407634.0.html)
2. [Android: texturas](https://developer.android.com/games/optimize/textures)
3. [Poly Haven: licencia](https://polyhaven.com/license)
4. [PlayCanvas: rendimiento de SuperSplat](https://blog.playcanvas.com/new-in-supersplat-webgpu-and-streaming-bring-huge-performance-wins)
5. [three.js: WebGPU y WebGL en Android, reporte 29580](https://github.com/mrdoob/three.js/issues/29580)
6. [Unity: optimización de Subway Surfers City](https://unity.com/resources/sybo-subway-surfers-city)
7. [Android: materiales](https://developer.android.com/games/optimize/materials)
8. [Qualcomm: buenas prácticas para Adreno](https://docs.qualcomm.com/bundle/publicresource/80-78185-2/topics/mobile_best_practices.md)
9. [Foro de three.js: bosque de imágenes desde varios ángulos](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735)
10. [PlayCanvas: guía de optimización](https://developer.playcanvas.com/user-manual/optimization/guidelines/)
11. [Android: temperatura](https://developer.android.com/games/optimize/adpf/thermal)
12. [Android: sesiones lentas](https://developer.android.com/games/optimize/vitals/slow-session)
13. [Godot: novedades en móviles, abril de 2026](https://godotengine.org/article/godot-mobile-update-apr-2026/)
14. [Godot: exportar a la web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
15. [Unity: planes y precios](https://unity.com/products/pricing-updates)

### Videos para ver

Encontrados en YouTube por título y descripción. **No se vieron**, así que ninguna recomendación se apoya en ellos.

- [De Blender a three.js: guía completa para precalcular luz y texturas](https://www.youtube.com/watch?v=fBH8SYA1aTI)
- [Precalcular luz con Blender para three.js](https://www.youtube.com/watch?v=w2XvGYxQiOk)
- [Three.js Grassworks: pasto realista (serie)](https://www.youtube.com/playlist?list=PLBZ2CAONpf7g)
- [Ciclo de día y noche con luz precalculada en Unity](https://www.youtube.com/watch?v=tHRab6a_pZU)
- [Corredor infinito en Godot, con tramos de paisaje](https://www.youtube.com/watch?v=0amclwspR0w)
