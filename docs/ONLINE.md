# Online, pantalla dividida y tiendas

Cómo jugar contra otra persona, compartir una tabla de puntuaciones confiable y publicar Noha en Play Store y Steam. Investigado el 30 de diciembre de 2026. Es investigación para más adelante: nada de esto está aprobado para construir.

**[n]** es una fuente de la [lista final](#fuentes), **medido** es una prueba nuestra y **criterio** es una opinión que falta comprobar.

El rendimiento y los paisajes están en [OPTIMIZACION.md](OPTIMIZACION.md); las etapas, en [PLAN.md](PLAN.md).

## Recomendación

1. **Una carrera, no un mundo compartido:** los dos reciben el mismo camino y cada equipo mueve a su propia Noha.
2. **Preparar las reglas antes de agregar conejos y árboles que caen.** Es barato ahora y caro después.
3. **Pantalla dividida en la misma computadora antes que por internet.** Es más simple, y Steam permite jugarla a distancia.
4. **Capacitor para Play Store y Electron para Steam**, desde el mismo código.

## La ventaja que ya tenemos

`src/rules.js` no conoce los gráficos ni el reloj, y el camino sale de una semilla. Dos equipos pueden crear el mismo camino sin enviarlo. Antes de la etapa 5 lo comprobamos con 40 semillas durante 1500 m (medido):

| Comparación entre dos jugadores | ¿Ven el mismo camino? |
|---|---|
| Uno a 60 cuadros por segundo y otro a 144 | Sí, en las 40 |
| Uno perdió un corazón a los 300 m | **No, en ninguna.** Se separa desde los 1000 m |

**Causa:** los huesos aparecían según la vida de cada uno y usaban el mismo azar que los obstáculos. **Ya está corregido:** el camino es el mismo para quien está sano, herido, choca con todo o juega a 144 cuadros. Lo comprueba `tests/path.test.mjs`.

### Qué hay que cambiar en las reglas

- [x] Un azar solo para el camino. Los huesos ya no usan ninguno.
- [ ] Un azar propio para cada extra que venga, como los conejos. Las croquetas no lo necesitan: se calculan con los metros al terminar.
- [x] Lugares para los huesos decididos por la semilla. Si no te falta vida, el lugar queda vacío, pero el camino no cambia.
- [ ] Un paso de tiempo fijo, para poder repetir una carrera exacta a partir de sus movimientos.
- [x] Una prueba que compare los caminos de dos jugadores distintos.

## Conexión

| Opción | Cómo funciona | Para Noha |
|---|---|---|
| Sincronía exacta (*lockstep*) | Se envían solo los movimientos; cada uno espera a los demás [1] | No: un retraso frenaría a los dos |
| **Estados con interpolación** | Cada equipo envía dónde está; el otro lo muestra con una pequeña demora | **Sí:** los jugadores no chocan entre sí |
| Servidor que decide todo | El servidor simula a todos | Solo si más adelante se pueden estorbar |

Con 10 envíos por segundo conviene mostrar al rival unos 0,3 s atrasado, para tolerar mensajes perdidos [2]. Quién ganó se decide por los metros y tiempos registrados, no por lo que se ve en pantalla.

### Dónde alojarlo

| Servicio | Precio | Comentario |
|---|---|---|
| **Cloudflare Durable Objects** | Gratis hasta 100 000 solicitudes y 13 000 GB-s por día; después, desde 5 USD al mes [3] | Una sala por carrera; puede guardar también las puntuaciones |
| Colyseus | Libre (MIT) en un servidor propio; su nube, desde 15 USD al mes [4] | Trae salas y emparejamiento, y sirve también para Unity y Godot |
| Supabase | Gratis con 200 conexiones; se pausa tras una semana sin uso. Pro, desde 25 USD al mes [5] | Bueno para puntuaciones y cuentas |

**Recomendación:** Cloudflare para empezar. Una carrera de 3 minutos entre dos jugadores, con 10 mensajes por segundo cada uno, son 3600 mensajes, que se cobran como 180 solicitudes [3]. El plan gratis alcanza para **unas 500 carreras por día** (cálculo propio, con salas de 128 MB).

## Puntuaciones confiables

El trofeo especial de los tres primeros puestos solo vale si nadie puede inventar su marca.

- **Repetir la carrera en el servidor.** El equipo envía la semilla y los movimientos; el servidor los juega con las mismas reglas y calcula los metros.
- **Enviar una marca por paseo**, al terminar. Google pide no hacerlo cada segundo en corredores infinitos [6].
- **Falta comprobar** que el resultado sea igual en todos los navegadores: los decimales pueden variar entre equipos [7].

Las tiendas tienen sus propias tablas. Steam permite que solo un servidor de confianza escriba marcas [8], y Google oculta las que parecen alteradas [9]. Conviene una **tabla propia y común** para web, Android y Steam, y usar las de las tiendas como complemento.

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

- **Si los dos van por paisajes distintos**, hay que tener ambos en memoria. En celular conviene que compartan el paisaje del que va adelante.
- **En un celular vertical**, cada mitad deja menos distancia para reaccionar. Hay que probarlo jugando.
- **En Steam**, Remote Play Together permite jugar por internet un juego de pantalla dividida local, y solo uno necesita tenerlo [10].

## Play Store

**Cómo empaquetarlo:** con Capacitor, que incluye los archivos en la app y permite usar funciones del teléfono. La alternativa, Trusted Web Activity, abre el sitio publicado en Chrome a pantalla completa [11]. Hay que medir las dos en el Redmi.

| Requisito | Detalle |
|---|---|
| Cuenta | 25 USD, una sola vez [12] |
| Prueba previa | En cuentas personales nuevas: 12 personas durante 14 días seguidos [13] |
| Versión de Android | Apuntar a Android 16 (API 36) [14] |
| Páginas de memoria de 16 KB | Obligatorio para apps con código nativo; desde el 1 de febrero de 2027 bloquea actualizaciones [15] |
| Tamaño | 500 MB en el módulo base [16]. Nuestros archivos ocupan 7,1 MB |
| Logros, si se usa Play Games | Al menos 10; 40 recomendados, y no más de uno en los primeros 5 minutos [17] [18] |
| Público infantil | Si se dirige también a niños, rigen reglas estrictas de datos y anuncios, y no puede ser solo una página dentro de una app [19] |

**Decisión para más adelante:** a qué edades se dirige. Afecta los nombres en la tabla, los anuncios y el online.

## Steam

**Cómo empaquetarlo:** con Electron, que lleva su propio Chromium y se comporta igual en cada equipo. *Savanna Sam*, hecho con three.js, llegó así a Steam; su autor dice que funciona en Steam Deck [20].

| Tema | Detalle |
|---|---|
| Costo | 100 USD por juego; se recuperan al llegar a 1000 USD de ingresos [21] |
| Tiempos | La página «Próximamente» debe estar visible al menos dos semanas; enviarla a revisión 7 días hábiles antes [22] |
| Logros | Hasta 100 al principio; el límite sube cuando el juego crece [23] |
| Amigos y salas | Con `steamworks-ffi-node`; su ventana de Steam dentro de Electron figura como experimental [24] |
| Steam Deck | Control completo con mando, 1280x800, letra legible y 30 fps [25] |

Lo que nos falta: jugar con mando, menús sin ratón, pantalla completa y guardado en la nube.

## Lo que no sabemos

- El costo real de la pantalla dividida y si resulta cómoda en un celular.
- La diferencia de fluidez entre Chrome y una app con Capacitor.
- Si las reglas dan exactamente lo mismo en todos los navegadores.
- Si Google mide las sesiones lentas en juegos web empaquetados.
- La política de Google sobre funcionalidad mínima: la página no se pudo leer.

## Fuentes

Consultadas el 30 de diciembre de 2026. Precios y requisitos cambian: hay que revisarlos antes de publicar. De las fuentes 23 y 25, parte se leyó resumida, no textual.

1. [Gaffer On Games: sincronía exacta](https://gafferongames.com/post/deterministic_lockstep/)
2. [Gaffer On Games: interpolación](https://gafferongames.com/post/snapshot_interpolation/)
3. [Cloudflare: precios de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)
4. [Colyseus: precios](https://colyseus.io/pricing/)
5. [Supabase: precios](https://supabase.com/pricing)
6. [Google Play Games: lista de calidad](https://developer.android.com/games/pgs/quality)
7. [Gaffer On Games: decimales entre equipos](https://gafferongames.com/post/floating_point_determinism/)
8. [Steam: tablas de puntuación](https://partner.steamgames.com/doc/features/leaderboards)
9. [Google Play Games: tablas de puntuación](https://developer.android.com/games/pgs/leaderboards)
10. [Steam: Remote Play Together](https://partner.steamgames.com/doc/features/remoteplay)
11. [Chrome: Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity/)
12. [Google Play: registro](https://support.google.com/googleplay/android-developer/answer/6112435)
13. [Google Play: prueba en cuentas personales](https://support.google.com/googleplay/android-developer/answer/14151465)
14. [Google Play: versión de Android](https://developer.android.com/google/play/requirements/target-sdk)
15. [Android: páginas de 16 KB](https://developer.android.com/guide/practices/page-sizes)
16. [Google Play: límites de tamaño](https://support.google.com/googleplay/android-developer/answer/9859372)
17. [Google Play Games: logros](https://developer.android.com/games/pgs/achievements)
18. [Google Play Games: lista de calidad](https://developer.android.com/games/pgs/quality)
19. [Google Play: política de familias](https://support.google.com/googleplay/android-developer/answer/9893335)
20. [Savanna Sam, en el foro de three.js](https://discourse.threejs.org/t/3d-action-browser-game-made-with-three-js-savanna-sam/81902)
21. [Steam: costo de publicación](https://partner.steamgames.com/doc/gettingstarted/appfee)
22. [Steam: «Próximamente»](https://partner.steamgames.com/doc/store/coming_soon)
23. [Steam: logros](https://partner.steamgames.com/doc/features/achievements)
24. [steamworks-ffi-node](https://github.com/ArtyProf/steamworks-ffi-node)
25. [Steam Deck: compatibilidad](https://partner.steamgames.com/doc/steamdeck/compat)

### Videos para ver

Encontrados en YouTube por título y descripción. **No se vieron**, así que ninguna recomendación se apoya en ellos.

- [Cloudflare Workers para un juego multijugador](https://www.youtube.com/watch?v=RjTUuV96VgU)
- [Juegos multijugador con Colyseus, Node.js y TypeScript](https://www.youtube.com/watch?v=7aROQubvwJc)
