# Visual base: same look, far less work

Objective: make Noha much cheaper to draw without losing quality, then spend the savings on realism. Branch `perf/visual-base`.
Delivery: ask-on-risk; push and merge belong to the user. Tests: `npm test` in `prototipo/`, plus the pages in `prototipo/tests/`.

## Specs

- S1. "hay que buscar todo lo que nos ahorre costo de rendimiento y sin perder calidad". Every step is measured before and after, and compared in pictures of the same moment.
- S2. "el redmi note 17 debería poder jugarse minimo en calidad media y a 60fps". Low is only for very old phones. Only the real phone can prove it.
- S3. "los paisajes como dices en imagenes": what is always far away is drawn as a picture.
- S4. "buscamos que el rendimiento en el celular sea grandioso y obviamente también que en pc lo sea".
- S5. "claro que la calidad también queremos hiper realismo": the light of the park is worked out beforehand in Blender.
- S6. Later content (landscapes, dogs, walkers, animals) has to be loadable by parts. Stage 3 of docs/PLAN.md waits.

## Tasks

- [x] T1 (S1, inline): measure each part with its triangles; keep pictures of the current look.
- [ ] T2 (S1, S4, inline): lighter characters during the run, and light stand-ins for their shadows.
- [x] T3a (S1, S4, inline): grass. Fuller, no sudden change at a distance, 34 % fewer triangles. User still has to approve the look.
- [ ] T3b (S1, S4, inline): trees; leaves are the next largest cost.
- [ ] T4 (S3, inline): valley and city as a picture.
- [ ] T5 (S1, S4, inline): textures compressed for the graphics card.
- [ ] T6 (S5, inline): light of the park baked in Blender.
- [ ] T7 (S2, inline): a test the user can run on the Redmi, and the levels adjusted to its result.
- [ ] T8 (S6, inline): load landscapes and characters by parts, and keep them on the device.

## Log

- L1 (2026-12-29), user: "empieza y mejoremos este juego en grande, los paisajes como dices en imagenes deben ahorrar mucho, hay que buscar todo lo que nos ahorre costo de rendimiento y sin perder calidad"
- L2: estimate for medium, 458 000 triangles in all: grass about 185 000, characters about 150 000 (drawn again for their shadows), trees about 78 000, valley and city 30 000.
- L3 (2026-12-29), user: "hay que arreglar urgente lo del pasto". It did not say what was wrong; read as both its cost and its look.
- L4 (2026-12-29), user: "hay alguna forma en que me puedas notificar por celular los avances ? Para estar al tanto de cuando hay que probar y cuando ya termino una tarea?" PushNotification works once the user connects Remote Control.
- L5: Intel Iris Xe, medium, 1904x985. Grass 191 160 -> 126 000 triangles, but 2.5 -> 2.2 ms; whole frame 18.6 -> 18.6 ms. Half the scenery resolution gives 12.9 ms. On this chip painted pixels cost more than triangles, so the next steps go after pixels: leaves, path and soil shading, sky, valley. Not measured on the Redmi.
- L6: 95 unit tests; pages live 25, settings 30, sound 36, modes 36, quality 11, phones 15 (menu only): all pass.
- L7 (2026-12-29), user: "Me gusta el nuevo pasto, menos en resolución baja ya que se ve muy pobre, pero sigamos mejorando el rendimiento". Low now draws more than twice the blades.
- L8 (2026-12-29), user: "Creo que lo más caro sería el paisaje, y si primero lo cambiamos por imágenes para que haya mucho menos que renderizar?" Measured: scenery is about 80 % of the cost of what is drawn.
- L9 (2026-12-29), user: "haz todas las mejoras que planteamos y pruebalas y la puntuación de aceptación es mínimo del 95% , avísame cuando termines todas y las pruebo en conjunto [...] recuerda que te puedes ayudar con blender e imágenes para el paisaje"
