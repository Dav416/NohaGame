# Plan de Noha

Noha pasa de tener niveles con final a ser un paseo infinito: relajante en el modo libre y retador en el competitivo. El cambio se hace por etapas, para que el juego crezca de manera uniforme y siempre se pueda jugar.

**Ahora:** el desarrollo está en pausa. La etapa 1 está terminada y la 2, los huesos, está construida y falta aprobarla jugando. **Al volver:** sigue los pasos de [Para retomar](#para-retomar).

## Etapas

| Etapa | Qué trae | Estado |
|---|---|---|
| 1. Paseo infinito | Modos libre y competitivo, récord con estandarte, celebración y salida desde la pausa | Terminada |
| 2. Huesos | Un premio que recupera medio corazón | En prueba |
| 3. Peligros nuevos | Árboles que se caen y conejos que se atraviesan | Pendiente |
| 4. Puntuaciones | Base de datos y tabla con los tres primeros lugares | Pendiente; falta elegir dónde guardar los datos |
| 5. Paisajes | Preparar el juego para cambiar de apariencia según los metros | Pendiente; los paisajes se definen después |
| 6. Motor | Estudiar si conviene un motor más potente | Pendiente; es un estudio, no una migración |

Las puntuaciones van después de los huesos y los peligros porque estos cambian hasta dónde se puede llegar: las marcas anteriores dejarían de ser comparables.

## Para retomar

1. **Cerrar la etapa 2.** Jugar en competitivo más allá de los 700 m, con algún corazón perdido, y decidir si el hueso se siente como un premio, muy fácil o muy difícil. Si se aprueba, se une `feat/bones` a `main`.
2. **Medir en el celular.** Falta comprobar la fluidez en el Redmi Note 17 con el sonido, el confeti del récord y los huesos.
3. **Empezar la etapa 3** en una rama nueva creada desde `main`.
4. **Antes de la etapa 4**, elegir dónde guardar las puntuaciones. Es la única etapa que espera una decisión para empezar.

Para ajustar los huesos, los valores están en `prototipo/src/rules.js`:

| Valor | Qué cambia | Hoy |
|---|---|---|
| `ENDLESS.competitive.bones` | Metros antes del primer hueso | 700 |
| `TUNING.boneEvery` | Metros entre el primero y el segundo | De 600 a 1100 |
| `TUNING.boneRarer` | Cuánto se alarga esa espera con cada hueso | 50 % |
| `TUNING.boneRow` | Obstáculos seguidos que hay que superar | 6 |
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

- [x] Solo en competitivo.
- [x] Recuperan medio corazón.
- [x] Aparecen como premio al superar un súper obstáculo o varios seguidos, y luego hay que atraparlos.
- [x] Llegan después de 700 m, solo cuando falta vida, y cada uno hace más raro al siguiente.
- [ ] Probados y aprobados jugando.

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

- [ ] Comparar con mediciones el motor actual (three.js) y las alternativas.
- [ ] Recomendar un camino sencillo de mantener. Cambiar de motor es una decisión aparte.

## Cómo se trabaja cada etapa

1. Se desarrolla en su propia rama, con pruebas.
2. Se juega y se ajusta hasta aprobarla.
3. Se une a `main` con un commit de merge, para que el historial muestre qué trajo cada etapa.

| Etapa | Rama | En `main` |
|---|---|---|
| 1 | `feat/endless` | Sí |
| 2 | `feat/bones` | No, falta aprobarla |
