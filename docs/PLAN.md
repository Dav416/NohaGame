# Plan de Noha

Noha pasa de tener niveles con final a ser un paseo infinito: relajante en el modo libre y retador en el competitivo. El cambio se hace por etapas, para que el juego crezca de manera uniforme y siempre se pueda jugar.

**Ahora:** las etapas 1 y 2 están terminadas. Antes de la 3 se renovó la base visual (rama `perf/visual-base`), que falta aprobar y medir en el celular. **Al volver:** sigue los pasos de [Para retomar](#para-retomar).

## Etapas

| Etapa | Qué trae | Estado |
|---|---|---|
| 1. Paseo infinito | Modos libre y competitivo, récord con estandarte, celebración y salida desde la pausa | Terminada |
| 2. Huesos | Tres trozos completan un hueso, que recupera medio corazón | Terminada |
| 3. Peligros nuevos | Árboles que se caen y conejos que se atraviesan | Pendiente |
| 4. Puntuaciones | Base de datos y tabla con los tres primeros lugares | Pendiente; falta elegir dónde guardar los datos |
| 5. Paisajes | Preparar el juego para cambiar de apariencia según los metros | Pendiente; los paisajes se definen después |
| 6. Motor | Estudiar si conviene un motor más potente | Estudiado: se sigue con three.js y cambia la forma de construir el paisaje |
| 7. Online y pantalla dividida | Carreras contra otra persona, en la misma computadora o por internet | A futuro |
| 8. Tiendas | Play Store y Steam | A futuro |

La [investigación de rendimiento, online y tiendas](INVESTIGACION.md) explica las opciones, los costos y el orden propuesto para llegar hasta ahí. Ese orden todavía no está aprobado.

Las puntuaciones van después de los huesos y los peligros porque estos cambian hasta dónde se puede llegar: las marcas anteriores dejarían de ser comparables.

## Para retomar

1. **Medir en el celular.** Abrir `tests/phone.html` en el Redmi Note 17. La meta es calidad Media a 60 fps; si no llega, se ajustan los niveles antes de seguir.
2. **Empezar la etapa 3** en una rama nueva creada desde `main`.
3. **Antes de la etapa 4**, elegir dónde guardar las puntuaciones. Es la única etapa que espera una decisión para empezar.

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

### 3. Peligros nuevos

- [ ] Solo en competitivo.
- [ ] Árboles que se caen.
- [ ] Conejos que se atraviesan, hacen tropezar y quitan el control por unos instantes.

### 4. Puntuaciones

- [ ] Guardar quién jugó, cuántos metros recorrió y su mejor marca.
- [ ] Mostrar los tres primeros: estrella de oro con el 1, de plata con el 2 y de bronce con el 3.
- [ ] Decidir la base de datos. Las opciones son SQLite o Supabase. Para comparar marcas entre jugadores, los datos tienen que estar en un lugar común en internet y protegidos contra marcas falsas.

### 5. Paisajes

- [ ] El juego puede cambiar de apariencia al pasar ciertos metros, sin tirones.

### 6. Motor

- [x] Comparar el motor actual (three.js) y las alternativas.
- [x] Recomendar un camino sencillo de mantener: seguir con three.js. Si el Redmi no alcanza la meta, la alternativa es un motor nativo, Godot o Unity: PlayCanvas tendría el mismo límite del navegador.

### 7. Online y pantalla dividida

- [ ] Los dos jugadores reciben el mismo camino. Hoy se separa a partir de los 1000 m si uno pierde vida.
- [ ] Pantalla dividida en la misma computadora.
- [ ] Carrera por internet.

### 8. Tiendas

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
| Base visual | `perf/visual-base` | No |
