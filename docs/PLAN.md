# Plan de Noha

Noha pasa de tener niveles con final a ser un paseo infinito: relajante en el modo libre y retador en el competitivo. El cambio se hace por etapas, para que el juego crezca de manera uniforme y siempre se pueda jugar.

**Ahora:** etapa 3. La base visual ya se renovó (rama `perf/visual-base`) y Media llega a 55 fps en el Redmi; falta el último tramo hasta 60 y aprobar cómo se ve. **Al volver:** sigue los pasos de [Para retomar](#para-retomar).

## Etapas

El orden pone primero el **rendimiento y la calidad**, después lo **sencillo** y al final lo que **se apoya en lo anterior**. Las etapas 1 (paseo infinito) y 2 (huesos) están terminadas.

### Lo más importante: rendimiento y calidad

| Etapa | Qué trae | Estado |
|---|---|---|
| 3. Rendimiento en el celular | Media a 60 fps en el Redmi, y la decisión del motor | 55 de 60 fps en Media |
| 4. Calidad: el primer paisaje realista | Un paisaje con la calidad final y el paso desde el parque | Pendiente |

### Lo sencillo: mucho resultado con poco trabajo

| Etapa | Qué trae | Estado |
|---|---|---|
| 5. Inmunidad visible y camino parejo | El enano parpadea al estar inmune, y un camino que no depende de la vida | Pendiente |
| 6. Peligros nuevos | Árboles que caen y conejos que se atraviesan, en competitivo | Pendiente |
| 7. Croquetas | Se recolectan en el camino y se acumulan | Pendiente |
| 8. Medallas, trofeos y salón | Metas por metros y la vista para verlas | Pendiente |

### Lo que sigue: se apoya en lo anterior

| Etapa | Qué trae | Estado |
|---|---|---|
| 9. Tienda y colección | Comprar con croquetas lo que no se gana por distancia, y ver lo desbloqueado | Pendiente |
| 10. Más paisajes | El mundo cambia a medida que se avanza | Pendiente |
| 11. Más para desbloquear | Paseadores, razas, animales, ropa y música | Pendiente |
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
2. **Volver a medir en el celular** con `tests/parts.html`. El camino tiene una luz nueva (`quickPath`, en `src/quick.js`) y la lista muestra qué ahorraría quitarle el relieve, las sombras en movimiento o parte del filtro de su textura. El ahorro de 2,2 ms «sin relieve» que figuraba aquí no era válido: en esa prueba el camino no se dibujaba. La meta es Media a 60 fps, y después 10 minutos seguidos.
3. **Comprobar en el celular la elección automática de calidad**: en Configuración, restablecer los valores y ver qué nivel elige. Ya no cuenta lo que tarda en responder la gráfica (`drawingTime`, en `src/quality.js`).
4. **Dibujar el pasto lejano como imagen**, si todavía hace falta: cuesta 1,2 ms en el Redmi.
5. **Aprobar cómo se ve** Media en el celular y unir la rama a `main`, que publica el juego.
6. **Confirmar las propuestas** marcadas en este plan.
7. **Antes de la etapa 12**, elegir dónde guardar las puntuaciones.

### Continuar en otra computadora

1. Descargar la rama: `git clone -b perf/visual-base https://github.com/Dav416/NohaGame.git`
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
| `TUNING.boneEvery` | Metros entre un trozo y el siguiente | 200 |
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
- [x] Personajes y obstáculos sin reflejos en Media y Baja: de 35 a 55 fps.
- [ ] Media a 60 fps en el Redmi, y después 10 minutos seguidos.
- [ ] Que la elección automática de calidad acierte en celulares.
- [ ] Aprobar la base visual y unirla a `main`.
- [ ] Aplicar lo que falta: hojas ajustadas a su silueta, camino más barato y filtrado de texturas. La lista está en [OPTIMIZACION.md](OPTIMIZACION.md#qué-falta-optimizar).
- [ ] Con esos números, confirmar three.js o probar un motor nativo, **antes** de crear más contenido. Las condiciones están en [OPTIMIZACION.md](OPTIMIZACION.md#motor).

### 4. Calidad: el primer paisaje realista

- [ ] Un paisaje nuevo con la calidad final: luz calculada en Blender y materiales tomados de la realidad.
- [ ] El paso desde el parque, sin tirones.
- [ ] Media fluida en el Redmi, igual que en el parque.
- [ ] El parque actual, llevado a la misma calidad.
- [ ] Propuesta: bosque de pinos con niebla. El detalle está en [OPTIMIZACION.md](OPTIMIZACION.md#primer-paso-propuesto-un-paisaje-de-muestra).

### 5. Inmunidad visible y camino parejo

- [ ] **Inmunidad visible:** después de un golpe, el enano parpadea durante 1 segundo.
  - La inmunidad de 1 segundo ya existe en las reglas (`TUNING.safeTime`); falta mostrarla.
  - Propuesta: 3 parpadeos suaves. Más de tres destellos por segundo pueden afectar a personas fotosensibles, según la [guía de Xbox](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118).
  - Propuesta: si el equipo pide menos movimiento, un brillo fijo en lugar del parpadeo.
- [ ] El camino usa un azar propio, separado del de los huesos. Los peligros, las croquetas y el online lo necesitan. La razón está en [ONLINE.md](ONLINE.md#la-ventaja-que-ya-tenemos).

### 6. Peligros nuevos

- [ ] Solo en competitivo.
- [ ] **Árboles que caen.** Propuesta: crujen, se inclinan y su sombra marca los carriles antes de caer. Una vez en el suelo, se esquivan como cualquier obstáculo.
- [ ] **Conejos que se atraviesan**, hacen tropezar y quitan el control por unos instantes. Propuesta: antes se mueve el arbusto del que salen, y no quitan vida.
- [ ] Propuesta: ninguno aparece durante un jalón de Noha.
- [ ] `node tools/difficulty.mjs` confirma que el competitivo sigue siendo justo.

### 7. Croquetas

- [ ] Croquetas en el camino, en los dos modos. Se suman al total del jugador al terminar el paseo.
- [ ] Todo se guarda en el dispositivo, en un formato que permita agregar recompensas sin perder lo anterior.
- [ ] Propuesta: las filas de croquetas muestran el carril seguro; algunas, con más premio, piden arriesgarse.

### 8. Medallas, trofeos y salón

- [ ] **Salón de trofeos y medallas**, ganados por metas de metros.
- [ ] En libre hay más medallas que trofeos; en competitivo, más trofeos que medallas.
- [ ] Al terminar el paseo se ve qué se ganó y cuánto falta para lo siguiente.

Metas propuestas, según lo que alcanzan los jugadores simulados:

| Modo | Medallas | Trofeos |
|---|---|---|
| Libre | 8: a los 250, 500, 1000, 1500, 2000, 3000, 4000 y 7500 m | 3: a los 5000, 10 000 y 15 000 m |
| Competitivo | 3: a los 250, 500 y 750 m | 8: a los 1000, 1500, 2000, 3000, 4000, 5000, 7500 y 10 000 m |

| Jugador simulado | Libre, en la mitad de sus paseos | Competitivo, en la mitad de sus paseos |
|---|---|---|
| Principiante | 500 m | 444 m |
| Normal | 1496 m | 1342 m |
| Experto | 11 676 m | 10 438 m |

Son mediciones sin los peligros de la etapa 6: hay que repetirlas antes de fijar las metas.

### 9. Tienda y colección

- [ ] **Tienda de recompensas:** con las croquetas se compra lo que no se gana por distancia.
  - Dividida en las mismas categorías que la colección.
  - Muestra las croquetas que tienes, el precio y una vista previa antes de comprar.
  - Se abre desde el inicio y al terminar un paseo.
- [ ] Recompensas por metros superados.
- [ ] Cada elemento se consigue de una sola manera: por metros o en la tienda.
- [ ] **Colección** de elementos desbloqueados, dividida por categorías. Desde ahí se elige cuál usar.
- [ ] Lo que falta se ve en silueta, con la meta de metros o el precio en la tienda.
- [ ] Propuesta: lo desbloqueado cambia la apariencia, nunca la dificultad. Así el competitivo es igual para todos.
- [ ] Propuesta: solo croquetas, sin dinero real.

| Categoría | Ejemplos | Cómo se consigue (propuesta) |
|---|---|---|
| Medallas y trofeos | Ver la etapa 8 | Metros; nunca se compran |
| Paisajes | Los que ya se alcanzaron, para empezar ahí un paseo libre | Metros |
| Animales para perseguir | Gato, paloma, lagartija | Metros en libre |
| Paseadores | Otros personajes que llevan la correa | Tienda |
| Razas | Otros perros | Tienda |
| Ropa de la mascota | Pañuelo, arnés, gorro, abrigo | Tienda |
| Música | Otras melodías del inicio | Tienda |

**Precios (propuesta):** se fijan en paseos, no en números sueltos. La primera prenda, después de unos 3 paseos normales; una raza o un paseador, después de unos 15. Un simulador como `tools/difficulty.mjs` puede contar cuántas croquetas junta cada tipo de jugador.

### 10. Más paisajes

- [ ] El mundo cambia a medida que se avanza.
- [ ] Cada paisaje copia la receta de la etapa 4 y respeta su presupuesto.
- [ ] Propuesta: uno nuevo cada 1000 m. El recorrido está en [OPTIMIZACION.md](OPTIMIZACION.md#paisajes-que-cambian-durante-el-paseo).

### 11. Más para desbloquear

- [ ] Paseadores, razas, animales para perseguir, ropa de la mascota y música.
- [ ] Propuesta: empezar con dos por categoría y sumar en tandas.
- [ ] Propuesta: que los animales para perseguir no incluyan conejos, para no confundirlos con el peligro del competitivo.
- [ ] Solo se carga lo que el jugador eligió.

### 12. Puntuaciones

- [ ] Guardar quién jugó, cuántos metros recorrió y su mejor marca.
- [ ] Mostrar los tres primeros: estrella de oro con el 1, de plata con el 2 y de bronce con el 3.
- [ ] **Trofeo especial para los tres primeros del competitivo:** más grande y detallado que los demás, en oro, plata o bronce según el puesto.
- [ ] Propuesta: ocupa el centro del salón mientras se conserva el puesto. Si alguien lo supera, queda una placa con la mejor posición y la fecha.
- [ ] Decidir la base de datos. Las opciones están en [ONLINE.md](ONLINE.md#dónde-alojarlo). Las marcas tienen que estar en internet y protegidas contra trampas.

### 13. Online y pantalla dividida

- [ ] Los dos jugadores reciben el mismo camino. Hoy se separa a partir de los 1000 m si uno pierde vida.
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
| 3, base visual | `perf/visual-base` | No |
