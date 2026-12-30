# Plan de Noha

Noha pasa de tener niveles con final a ser un paseo infinito: relajante en el modo libre y retador en el competitivo. El cambio se hace por etapas, para que el juego crezca de manera uniforme y siempre se pueda jugar.

**Ahora:** las etapas 1 y 2 están terminadas. Antes de la 3 se renovó la base visual (rama `perf/visual-base`), que falta aprobar y medir en el celular. **Al volver:** sigue los pasos de [Para retomar](#para-retomar).

## Etapas

| Etapa | Qué trae | Estado |
|---|---|---|
| 1. Paseo infinito | Modos libre y competitivo, récord con estandarte, celebración y salida desde la pausa | Terminada |
| 2. Huesos | Tres trozos completan un hueso, que recupera medio corazón | Terminada |
| 3. Peligros nuevos | Árboles que caen y conejos que se atraviesan, en competitivo; se nota cuando el enano está inmune | Pendiente |
| 4. Croquetas, recompensas y tienda | Premios por metros, y una tienda para comprar con croquetas lo que no se gana por distancia | Pendiente |
| 5. Salón y colección | Una vista de trofeos y medallas, y otra de lo desbloqueado | Pendiente |
| 6. Paisajes | El mundo cambia a medida que se avanza | Pendiente; propuesta en [OPTIMIZACION.md](OPTIMIZACION.md) |
| 7. Puntuaciones | Tabla competitiva, con un trofeo especial para los tres primeros | Pendiente; falta elegir dónde guardar los datos |
| 8. Más para desbloquear | Paseadores, razas, animales, ropa y música | Pendiente |
| 9. Online y pantalla dividida | Carreras contra otra persona | A futuro; propuesta en [ONLINE.md](ONLINE.md) |
| 10. Publicación | Play Store y Steam | A futuro; propuesta en [ONLINE.md](ONLINE.md) |

- **Los peligros van antes que las metas** porque cambian hasta dónde se puede llegar.
- **El salón va antes que el catálogo grande** para que cada cosa nueva tenga dónde mostrarse.
- **Las puntuaciones van después**, porque necesitan internet y marcas protegidas. Las demás recompensas funcionan sin conexión.

El estudio del motor terminó: se sigue con three.js mientras el Redmi alcance la meta. Las condiciones para cambiarlo están en [OPTIMIZACION.md](OPTIMIZACION.md#motor).

## Para retomar

1. **Medir en el celular.** Abrir `tests/phone.html` en el Redmi Note 17. La meta es calidad Media a 60 fps; si no llega, se ajustan los niveles antes de seguir.
2. **Confirmar las propuestas** marcadas en este plan.
3. **Empezar la etapa 3** en una rama nueva creada desde `main`, separando primero el azar del camino. La razón está en [ONLINE.md](ONLINE.md#la-ventaja-que-ya-tenemos).
4. **Antes de la etapa 7**, elegir dónde guardar las puntuaciones.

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

Lo marcado como **propuesta** todavía no está aprobado.

### 3. Peligros nuevos

- [ ] Solo en competitivo.
- [ ] **Árboles que caen.** Propuesta: crujen, se inclinan y su sombra marca los carriles antes de caer. Una vez en el suelo, se esquivan como cualquier obstáculo.
- [ ] **Conejos que se atraviesan**, hacen tropezar y quitan el control por unos instantes. Propuesta: antes se mueve el arbusto del que salen, y no quitan vida.
- [ ] Propuesta: ninguno aparece durante un jalón de Noha.
- [ ] **Inmunidad visible:** después de un golpe, el enano parpadea durante 1 segundo.
  - La inmunidad de 1 segundo ya existe en las reglas (`TUNING.safeTime`); falta mostrarla.
  - Propuesta: 3 parpadeos suaves. Más de tres destellos por segundo pueden afectar a personas fotosensibles, según la [guía de Xbox](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118).
  - Propuesta: si el equipo pide menos movimiento, un brillo fijo en lugar del parpadeo.
- [ ] `node tools/difficulty.mjs` confirma que el competitivo sigue siendo justo.

### 4. Croquetas, recompensas y tienda

- [ ] Croquetas en el camino, en los dos modos. Se suman al total del jugador al terminar el paseo.
- [ ] Recompensas por metros superados.
- [ ] **Tienda de recompensas:** con las croquetas se compra lo que no se gana por distancia.
  - Dividida en las mismas categorías que la colección.
  - Muestra las croquetas que tienes, el precio y una vista previa antes de comprar.
  - Se abre desde el inicio y al terminar un paseo.
- [ ] Cada elemento se consigue de una sola manera: por metros o en la tienda.
- [ ] Al terminar el paseo se ve qué se ganó y cuánto falta para lo siguiente.
- [ ] Todo se guarda en el dispositivo, en un formato que permita agregar recompensas sin perder lo anterior.
- [ ] Propuesta: las filas de croquetas muestran el carril seguro; algunas, con más premio, piden arriesgarse.
- [ ] Propuesta: lo desbloqueado cambia la apariencia, nunca la dificultad. Así el competitivo es igual para todos.
- [ ] Propuesta: solo croquetas, sin dinero real.

| Categoría | Ejemplos | Cómo se consigue (propuesta) |
|---|---|---|
| Medallas y trofeos | Ver la etapa 5 | Metros; nunca se compran |
| Paisajes | Los que ya se alcanzaron, para empezar ahí un paseo libre | Metros |
| Animales para perseguir | Gato, paloma, lagartija | Metros en libre |
| Paseadores | Otros personajes que llevan la correa | Tienda |
| Razas | Otros perros | Tienda |
| Ropa de la mascota | Pañuelo, arnés, gorro, abrigo | Tienda |
| Música | Otras melodías del inicio | Tienda |

**Precios (propuesta):** se fijan en paseos, no en números sueltos. La primera prenda, después de unos 3 paseos normales; una raza o un paseador, después de unos 15. Un simulador como `tools/difficulty.mjs` puede contar cuántas croquetas junta cada tipo de jugador.

### 5. Salón y colección

- [ ] **Salón de trofeos y medallas**, ganados por metas de metros.
- [ ] En libre hay más medallas que trofeos; en competitivo, más trofeos que medallas.
- [ ] **Colección** de elementos desbloqueados, dividida por categorías. Desde ahí se elige cuál usar.
- [ ] Lo que falta se ve en silueta, con la meta de metros o el precio en la tienda.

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

Son mediciones sin los peligros de la etapa 3: hay que repetirlas antes de fijar las metas.

### 6. Paisajes

- [ ] El paisaje cambia a medida que se avanza, sin tirones.
- [ ] Con el realismo como meta y Media fluida en el Redmi.
- [ ] Propuesta: un paisaje nuevo cada 1000 m. El recorrido está en [OPTIMIZACION.md](OPTIMIZACION.md#paisajes-que-cambian-durante-el-paseo).
- [ ] Propuesta: empezar por un solo paisaje de muestra y medirlo.

### 7. Puntuaciones

- [ ] Guardar quién jugó, cuántos metros recorrió y su mejor marca.
- [ ] Mostrar los tres primeros: estrella de oro con el 1, de plata con el 2 y de bronce con el 3.
- [ ] **Trofeo especial para los tres primeros del competitivo:** más grande y detallado que los demás, en oro, plata o bronce según el puesto.
- [ ] Propuesta: ocupa el centro del salón mientras se conserva el puesto. Si alguien lo supera, queda una placa con la mejor posición y la fecha.
- [ ] Decidir la base de datos. Las opciones están en [ONLINE.md](ONLINE.md#dónde-alojarlo). Las marcas tienen que estar en internet y protegidas contra trampas.

### 8. Más para desbloquear

- [ ] Paseadores, razas, animales para perseguir, ropa de la mascota y música.
- [ ] Propuesta: empezar con dos por categoría y sumar en tandas.
- [ ] Propuesta: que los animales para perseguir no incluyan conejos, para no confundirlos con el peligro del competitivo.
- [ ] Solo se carga lo que el jugador eligió.

### 9. Online y pantalla dividida

- [ ] Los dos jugadores reciben el mismo camino. Hoy se separa a partir de los 1000 m si uno pierde vida.
- [ ] Pantalla dividida en la misma computadora.
- [ ] Carrera por internet.

### 10. Publicación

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
