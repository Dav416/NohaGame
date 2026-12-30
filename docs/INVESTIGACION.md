# Investigación: rendimiento, online y tiendas

Qué camino conviene para que Noha corra bien en celulares modestos, se vea cada vez más realista, se juegue online en pantalla dividida y llegue a Play Store y Steam. Investigado el 30 de diciembre de 2026.

Cada afirmación lleva su origen: **[n]** es una fuente de la [lista final](#fuentes), **medido** es una prueba nuestra y **criterio** es una opinión que falta comprobar.

## Recomendación

1. **Seguir con three.js por ahora**, con una prueba que decide: Media a 60 fps en el Redmi Note 17, tanto en Chrome como dentro de una app de prueba.
2. **Si no llega, pasar a un motor nativo** (Godot o Unity), no a otro motor web. Este es un cambio respecto del plan anterior, que proponía PlayCanvas: seguiría dentro del navegador, con el mismo límite.
3. **Preparar las reglas para el online antes de la etapa 3.** Es barato ahora y caro después de agregar conejos y árboles que caen.
4. **Online como carrera:** los dos reciben el mismo camino y cada equipo mueve a su propia Noha. No hace falta sincronizar cada cuadro.
5. **Play Store con Capacitor y Steam con Electron**, desde el mismo código.

## Dónde estamos

El Redmi Note 17 usa un Snapdragon 6s 4G Gen 2 con gráfica Adreno 610, de gama baja [1]. La mayor parte de nuestro costo está en pintar píxeles, no en las reglas ni en la cantidad de triángulos (medido).

| Prueba (medido) | Antes | Ahora |
|---|---|---|
| Intel integrada, 1262x624, Media | 50 fps | 68 fps |
| Intel integrada, 1902x984, Media | 32 fps | 43 fps |
| Sin tarjeta gráfica, 900x500, Media | unos 160 ms por cuadro | 88 ms por cuadro |
| Redmi Note 17 | Baja a 60 fps | **Sin medir** |

### Cómo lo hacen los juegos grandes

Subway Surfers City es el caso más parecido: un corredor infinito en 3D. Al principio funcionaba en el 16 % de los equipos previstos; después de optimizar, en el 95 % y a 60 fps [2].

| Lo que hicieron [2] | En Noha |
|---|---|
| Ciudad de fondo: de 260 000 vértices a una superficie plana con imágenes | Hecho: valle y ciudad en una imagen |
| Luz y efectos más simples en equipos modestos | Hecho: tres niveles de calidad |
| Límite de polígonos por modelo y por tramo | Parcial: se mide, pero no hay un límite escrito |
| Cargar el mundo por tramos y reutilizarlos | Parcial: un tramo que se repite y modelos en paquetes |
| Preparar los efectos antes de jugar | Hecho durante la carga |
| Bajar la calidad si el equipo no alcanza | Hecho |

## Optimización para celular

### Lo que recomiendan Google y Qualcomm

| Consejo | En Noha | Qué falta |
|---|---|---|
| Superficies opacas siempre que se pueda [3]; los recortes por transparencia pueden anular el descarte temprano de lo tapado en Adreno [4] | El pasto es geometría; las hojas usan recorte | Probar hojas con su forma recortada en la malla |
| Pasar trabajo del píxel al vértice [3] | Hecho en plantas y suelo: fue el mayor ahorro | Camino, cordón y corteza |
| Pocas pasadas de dibujo [4] | Una para el paisaje y otra para los personajes, más las sombras | Medir el paso final en el Redmi |
| Dibujar a menor resolución y ampliar [4] | Hecho en el paisaje | — |
| Usar media precisión en los cálculos [4] | No | Probar en los materiales propios |
| Texturas comprimidas ASTC o ETC2 [4] [5] | No | Ver abajo |
| Filtrado anisotrópico de 2x como máximo: más es muy costoso [5] | Color a 4x, relieve a 1x | Bajar el color a 2x en equipos modestos |
| Poco relieve (*normal maps*) en gama baja [5] | A la mitad de tamaño en equipos modestos | Probar sin relieve en Baja |
| Entre 100 y 200 llamadas de dibujo en gama baja [6] | 75 en Media (medido) | — |

### Texturas comprimidas: volver a evaluarlas

Se descartaron en la renovación visual porque su lector suma unos 0,6 MB. Con un solo paisaje era razonable. Con varios paisajes y perros cambia la cuenta: ocupan cerca de un cuarto de la memoria de una imagen común (cálculo: 1 byte por píxel contra 4) y también se leen más rápido. **Conviene incorporarlas en la etapa de paisajes.**

### El calor

Un celular que empieza a 60 fps puede bajar a los pocos minutos. Google recomienda reducir la carga antes de que se caliente demasiado [7]. Una página web no puede leer la temperatura; una app sí, con un complemento.

- **Prueba necesaria:** 10 minutos seguidos en el Redmi, no solo 20 segundos por nivel.
- **Opción útil:** un modo de 30 fps estables para ahorrar batería.
- **Mínimo de Play Store:** Google cuenta como lenta una sesión con más del 25 % de los cuadros por debajo de 20 fps, y anuncia que dejará de recomendar esos juegos a esos equipos [8].

### WebGPU no ayuda todavía

En el reporte que encontramos, el mismo ejemplo de three.js daba 13 fps con WebGPU y 25 con WebGL en un Galaxy S20 FE [9]. Es de 2024 y no hay mediciones más nuevas en esa discusión. Conviene seguir con WebGL2.

## Más realismo sin perder fluidez

Lo que se ve realista y cuesta poco es lo que se calcula **antes** de jugar. Google sugiere guardar sombras suaves y brillos dentro de las texturas [5].

| Mejora | Costo al jugar | Cuándo (criterio) |
|---|---|---|
| Luz y sombras suaves del parque calculadas en Blender | Casi nulo; suma descarga | Primera, junto con las texturas comprimidas |
| Árboles, rocas y flores mejor modelados y convertidos en imágenes a distancia | Bajo | Con cada paisaje |
| Variedad de color y desgaste en el camino | Bajo | Con cada paisaje |
| Animaciones más naturales, tomadas de referencias de perros reales | Bajo | Antes de sumar perros |
| Reflejos, rayos de sol y pelaje denso | Alto | Solo en Alta |

El límite honesto: en un Redmi se puede lograr un paisaje **creíble y rico**. El hiperrealismo completo, con luz y pelo en tiempo real, queda para computadoras y celulares de gama alta.

### Más perros, paseadores y animales

- Un presupuesto escrito por personaje, que `npm test` compruebe.
- Un mismo esqueleto por especie, para compartir animaciones.
- Un paquete por paisaje y por personaje. La base ya existe en `tools/pack.mjs`.
- Cargar el paisaje siguiente durante la carrera, poco a poco, para no producir tirones.

## Online

### La ventaja que ya tenemos

`src/rules.js` no conoce los gráficos ni el reloj, y el camino sale de una semilla. Dos equipos pueden crear el mismo camino sin enviarlo.

Lo comprobamos con 40 semillas durante 1500 m (medido):

| Comparación entre dos jugadores | ¿Ven el mismo camino? |
|---|---|
| Uno a 60 cuadros por segundo y otro a 144 | Sí, en las 40 |
| Uno perdió un corazón a los 300 m | **No, en ninguna.** Se separa desde los 1000 m |

**Causa:** los huesos aparecen según la vida de cada uno y usan el mismo azar que los obstáculos.

### Qué hay que cambiar en las reglas

- [ ] Un azar para el camino y otro para los huesos.
- [ ] Lugares para los huesos decididos por la semilla. Si no te falta vida, ese lugar queda vacío, pero el camino no cambia.
- [ ] Un paso de tiempo fijo, para poder repetir una carrera exacta a partir de sus movimientos.
- [ ] Una prueba que compare los caminos de dos jugadores distintos.

### Qué tipo de conexión usar

| Opción | Cómo funciona | Para Noha |
|---|---|---|
| Sincronía exacta (*lockstep*) | Se envían solo los movimientos y todos calculan lo mismo; cada uno espera a los demás [10] | No: un retraso frenaría a los dos |
| **Estados con interpolación** | Cada equipo envía dónde está; el otro lo muestra con una pequeña demora | **Sí:** los jugadores no chocan entre sí |
| Servidor que decide todo | El servidor simula a todos | Solo si más adelante se pueden estorbar |

Con 10 envíos por segundo conviene mostrar al rival unos 0,3 s atrasado, para tolerar mensajes perdidos [11]. No se nota, porque nadie choca con él. Quién ganó se decide por los metros y tiempos registrados, no por lo que se ve en pantalla.

### Dónde alojarlo

| Servicio | Precio | Comentario |
|---|---|---|
| **Cloudflare Durable Objects** | Gratis hasta 100 000 solicitudes y 13 000 GB-s por día; después, desde 5 USD al mes [12] | Una sala por carrera; puede guardar también las puntuaciones |
| Colyseus | Libre (MIT) en un servidor propio; su nube, desde 15 USD al mes [13] | Trae salas y emparejamiento, y sirve también para Unity y Godot |
| Supabase | Gratis con 200 conexiones; el proyecto se pausa tras una semana sin uso. Pro, desde 25 USD al mes [14] | Bueno para puntuaciones y cuentas |

**Recomendación:** Cloudflare para empezar. Una carrera de 3 minutos entre dos jugadores, con 10 mensajes por segundo cada uno, son 3600 mensajes, que se cobran como 180 solicitudes [12]. El plan gratis alcanza para **unas 500 carreras por día** (cálculo propio, con salas de 128 MB). Si se elige un motor nativo, Colyseus gana puntos.

### Marcas falsas

Las reglas pueden correr también en el servidor. Cada equipo envía la semilla y sus movimientos, y el servidor repite la carrera y calcula los metros. Esto protege tanto el online como la **etapa 4 (Puntuaciones)**, así que conviene diseñarlos juntos. Falta comprobar que el cálculo dé lo mismo en todos los navegadores: la aritmética con decimales puede variar entre equipos [15].

## Pantalla dividida

Medido en Intel integrada, en Media, a partir de vistas de medio tamaño dibujadas por separado:

| Vista | Tiempo por cuadro | Contra una sola |
|---|---|---|
| Una, 1902x984 | 13,6 ms | — |
| Dos, una arriba de la otra | unos 18,7 ms | 37 % más |
| Dos, una al lado de la otra | unos 20,9 ms | 54 % más |

No cuesta el doble porque los píxeles son los mismos; lo que se repite son los modelos. Es una estimación: falta construirlo.

| Dónde | Propuesta (criterio) |
|---|---|
| Computadora y Steam | Dos mitades, en la misma computadora u online |
| Celular potente | Dos mitades online: la propia en Media y la del rival en Baja |
| Redmi y similares | La propia en grande y el rival en un recuadro pequeño, o como una silueta en el mismo camino |

En un celular vertical, cada mitad deja menos distancia para reaccionar. Hay que probarlo jugando antes de decidirlo.

**Un atajo en Steam:** si el juego tiene pantalla dividida en la misma computadora, Remote Play Together permite jugar por internet con amigos, y solo uno necesita tener el juego [16]. La pantalla dividida local conviene **antes** que el online propio: es más simple y ya permite jugar a distancia en Steam.

## Motor

| Opción | A favor | En contra |
|---|---|---|
| **three.js** (actual) | Todo lo hecho sirve; un código para web, Android y Steam | En Android depende del navegador |
| PlayCanvas u otro motor web | Editor y herramientas | Mismo límite del navegador, y hay que rehacer lo gráfico |
| Godot 4 | Gratis y libre; app nativa; complementos de Google Play mantenidos por la fundación [17] | Rehacer todo lo gráfico; en la web solo ofrece su modo compatible con WebGL2 [18] |
| Unity 6 | Probado en gama baja por juegos del mismo género [2]; gratis hasta 200 000 USD al año [19] | Rehacer todo; más pesado; Pro cuesta 2310 USD al año por persona [19] |

No encontramos una comparación independiente entre estos motores en un Adreno 610. Por eso la decisión debe salir de una prueba propia.

### La prueba que decide

1. Medir en el Redmi con Chrome (`tests/phone.html`).
2. Medir lo mismo dentro de una app de prueba con Capacitor. No hay datos confiables que comparen ambos casos.
3. Repetir en Media durante 10 minutos seguidos.

| Resultado en Media | Decisión |
|---|---|
| 55 fps o más en ambos | Seguir con three.js |
| Entre 40 y 55 fps | Aplicar las mejoras pendientes y volver a medir |
| Menos de 40 fps después de esas mejoras | Construir un tramo del parque en Godot, medirlo y decidir. Probar Unity si Godot no alcanza |

Los límites de 55 y 40 fps son criterio. Si se cambia de motor, se conservan las reglas (hay que traducirlas), los modelos, las imágenes y lo aprendido.

## Play Store

**Cómo empaquetarlo:** con Capacitor, que incluye los archivos dentro de la app y permite usar funciones del teléfono. La alternativa, Trusted Web Activity, abre el sitio publicado en Chrome a pantalla completa [20]. Si en el Redmi rinde claramente mejor que Capacitor, conviene revisarlo.

| Requisito | Detalle |
|---|---|
| Cuenta | 25 USD, una sola vez [21] |
| Prueba previa | En cuentas personales nuevas: 12 personas durante 14 días seguidos [22] |
| Versión de Android | Apuntar a Android 16 (API 36) [23] |
| Páginas de memoria de 16 KB | Obligatorio para apps con código nativo; desde el 1 de febrero de 2027 bloquea actualizaciones [24] |
| Tamaño | 500 MB en el módulo base [25]. Nuestros archivos ocupan 7,1 MB |
| Público infantil | Si se dirige también a niños, rigen reglas estrictas de datos y anuncios, y no puede ser solo una página dentro de una app [26] |

**Decisión para más adelante:** a qué edades se dirige. Un juego con un perro y un duende puede atraer a niños, y eso afecta los nombres en la tabla, los anuncios y el online.

## Steam

**Cómo empaquetarlo:** con Electron, que lleva su propio Chromium y se comporta igual en cada equipo. *Savanna Sam*, hecho con three.js, llegó así a Steam; su autor dice que funciona en Steam Deck [27].

| Tema | Detalle |
|---|---|
| Costo | 100 USD por juego; se recuperan al llegar a 1000 USD de ingresos [28] |
| Tiempos | La página «Próximamente» debe estar visible al menos dos semanas; enviarla a revisión 7 días hábiles antes [29] |
| Logros, amigos y salas | Con `steamworks-ffi-node`; su ventana de Steam dentro de Electron figura como experimental [30] |
| Steam Deck | Control completo con mando, 1280x800, letra legible y 30 fps [31] |

Lo que nos falta: jugar con mando, menús sin ratón, pantalla completa y guardado en la nube. En Steam pesa más el contenido, así que conviene llegar con varios paisajes y la pantalla dividida.

## Orden propuesto

| Paso | Qué | Por qué ahí |
|---|---|---|
| 1 | Medir en el Redmi, en Chrome y en una app de prueba | Decide el motor antes de crear más contenido |
| 2 | Separar el azar y fijar el paso de tiempo en las reglas | Evita rehacer la etapa 3 |
| 3 | Etapa 3: peligros nuevos | Ya preparados para el online |
| 4 | Etapa 4: puntuaciones, con carreras repetidas en el servidor | Es la primera mitad del online |
| 5 | Etapa 5: paisajes, texturas comprimidas y luz de Blender | El salto visual |
| 6 | Play Store | El juego ya tiene contenido y tabla |
| 7 | Mando y pantalla dividida en la misma computadora | Base para Steam |
| 8 | Carrera online | Reutiliza los pasos 2, 4 y 7 |
| 9 | Steam | Llega con contenido, mando y juego a distancia |

Las 12 personas para la prueba de Play Store conviene buscarlas con tiempo.

## Lo que no sabemos

- La fluidez en el Redmi con los cambios actuales.
- La diferencia entre Chrome y una app con Capacitor.
- Si Google mide las sesiones lentas en juegos web empaquetados: su página no lo aclara.
- El costo real de la pantalla dividida y si resulta cómoda en un celular.
- Si las reglas dan exactamente lo mismo en todos los navegadores.
- La política de Google sobre funcionalidad mínima: la página no se pudo leer.

## Fuentes

Consultadas el 30 de diciembre de 2026. Precios y requisitos cambian: hay que revisarlos antes de publicar. De las fuentes 4 y 31, parte del contenido se leyó resumido, no textual.

1. [Notebookcheck: Snapdragon 6s 4G Gen 2](https://www.notebookcheck.net/Qualcomm-Snapdragon-6s-4G-Gen-2-Processor-Benchmarks-and-Specs.1407634.0.html)
2. [Unity: optimización de Subway Surfers City](https://unity.com/resources/sybo-subway-surfers-city)
3. [Android: materiales](https://developer.android.com/games/optimize/materials)
4. [Qualcomm: buenas prácticas para Adreno](https://docs.qualcomm.com/bundle/publicresource/80-78185-2/topics/mobile_best_practices.md)
5. [Android: texturas](https://developer.android.com/games/optimize/textures)
6. [PlayCanvas: guía de optimización](https://developer.playcanvas.com/user-manual/optimization/guidelines/)
7. [Android: temperatura](https://developer.android.com/games/optimize/adpf/thermal)
8. [Android: sesiones lentas](https://developer.android.com/games/optimize/vitals/slow-session)
9. [three.js: WebGPU y WebGL en Android, reporte 29580](https://github.com/mrdoob/three.js/issues/29580)
10. [Gaffer On Games: sincronía exacta](https://gafferongames.com/post/deterministic_lockstep/)
11. [Gaffer On Games: interpolación](https://gafferongames.com/post/snapshot_interpolation/)
12. [Cloudflare: precios de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)
13. [Colyseus: precios](https://colyseus.io/pricing/)
14. [Supabase: precios](https://supabase.com/pricing)
15. [Gaffer On Games: decimales entre equipos](https://gafferongames.com/post/floating_point_determinism/)
16. [Steam: Remote Play Together](https://partner.steamgames.com/doc/features/remoteplay)
17. [Godot: novedades en móviles, abril de 2026](https://godotengine.org/article/godot-mobile-update-apr-2026/)
18. [Godot: exportar a la web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
19. [Unity: planes y precios](https://unity.com/products/pricing-updates)
20. [Chrome: Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity/)
21. [Google Play: registro](https://support.google.com/googleplay/android-developer/answer/6112435)
22. [Google Play: prueba en cuentas personales](https://support.google.com/googleplay/android-developer/answer/14151465)
23. [Google Play: versión de Android](https://developer.android.com/google/play/requirements/target-sdk)
24. [Android: páginas de 16 KB](https://developer.android.com/guide/practices/page-sizes)
25. [Google Play: límites de tamaño](https://support.google.com/googleplay/android-developer/answer/9859372)
26. [Google Play: política de familias](https://support.google.com/googleplay/android-developer/answer/9893335)
27. [Savanna Sam, en el foro de three.js](https://discourse.threejs.org/t/3d-action-browser-game-made-with-three-js-savanna-sam/81902)
28. [Steam: costo de publicación](https://partner.steamgames.com/doc/gettingstarted/appfee)
29. [Steam: «Próximamente»](https://partner.steamgames.com/doc/store/coming_soon)
30. [steamworks-ffi-node](https://github.com/ArtyProf/steamworks-ffi-node)
31. [Steam Deck: compatibilidad](https://partner.steamgames.com/doc/steamdeck/compat)
