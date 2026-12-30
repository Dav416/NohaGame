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
- [x] T2 (S1, S4, inline): lighter characters during the run, and light stand-ins for their shadows. 5655667
- [x] T3a (S1, S4, inline): grass. Fuller, no sudden change at a distance, 34 % fewer triangles. 0e2a3c8. Approved except Low, which was made fuller and waits for approval.
- [x] T3b (S1, S4, inline): distant trees as pictures, plants and soil lit per corner. 5655667, 78e3bd8, and now in High too.
- [x] T4 (S3, inline): valley and city as a picture made in Blender. 0e75847
- [x] T5 (S1, S4, inline): less texture memory. Changed: relief at half its size on modest devices, not KTX2 (see L12).
- [x] T6 (S5, inline): covered-sky light on ground and plants. Changed: taken from the shade worked out while loading, not baked in Blender (see L12).
- [ ] T7 (S2, inline): Medium at 60 fps on the Redmi. 55 fps now (06cf7c5, 3569ea0), from 35. Next: cheaper path, far grass as a picture, and `cost()` in main.js.
- [x] T8 (S6, inline): load landscapes and characters by parts, and keep them on the device. 0e75847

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
- L10 (2026-12-29), user: "Pero no podemos depender de la gráfica, no tiene sentido, los celulares y muchos pcs no cuentan con una gráfica integrada no puedes fiarte de que todo tiene gráfica". Judged since then on Intel graphics and without a graphics card.
- L11: old -> new, the game playing itself. Intel Iris Xe 1262x624: Low 73 -> 85 fps, Medium 50 -> 68. Intel 1902x984 Medium 32 -> 43. Without a card, 900x500: Medium about 160 -> 88 ms, Low 91 -> 67 (one reading). High on Intel 1262x624: 25 -> 31 fps, so it stays for dedicated cards. Triangles in Medium 458 050 -> 227 552. Download of assets 9.6 -> 7.1 MB.
- L12: KTX2 left out: its reader adds about 0.6 MB and a build tool, and relief at half its size already saves memory. Blender light left out: the shade of the park is already worked out while loading, and a blurred copy of it gives the covered sky without another picture to download.
- L13: 99 unit tests; pages live 25, settings 30, sound 36, modes 36, quality 11, offline 4, phone 3, phones 15 (menu) and 10 each (pause, end, play): all pass. Not measured: the Redmi.
- L14 (2026-12-30), user: "queremos que se pueda jugar online en pantalla dividida y subirlo a steam y Playstore a futuro, investiga, aprende y documenta en docs en un archivo dedicado a esto". Written in docs/INVESTIGACION.md. If the Redmi misses the target, the way out is a native engine, no longer PlayCanvas.
- L15 (2026-12-30): research split in docs/OPTIMIZACION.md and docs/ONLINE.md (docs/INVESTIGACION.md retired); docs/PLAN.md now has ten stages with falling trees, rabbits, visible immunity, kibble, shop, trophy room, collection, changing landscapes and podium trophies.
- L16 (2026-12-30), user: "organiza el plan de etapas por puntos de importancia es decir primero lo más importante, luego lo que es sencillo de hacer y luego lo que sigue, ya sabemos que estamos en pro del rendimiento y calidad". docs/PLAN.md now has stages 3 to 14 in three groups; falling trees and rabbits are stage 6 (they were stage 3).
- L17 (2026-12-30), the user ran phone.html on the Redmi (537x1111). Low: 60 fps, 100 % on time, scenery at 40 %. Medium: 36 fps, 37 %, 60 %. High: 14 fps, 34 %, 85 %. Medium misses the target at its last step, so T7 stays open. New `tests/parts.html` measures each part on the device (noise under 1 ms in two runs on the Iris Xe). User: "y si el pasto también fuera imagen? Mejoraría más el rendimiento?": near and far grass are measured apart to decide.
- L18 (2026-12-30), first run of parts.html on the Redmi (Adreno 610, 768x1588): 36 fps in play, 8.7 ms of processor per frame (longest 23). Its list of parts is not valid: noise of 14.6 ms, because waiting for the chip after every drawing took 66 ms a frame instead of 28. The page now compares the pace of frames without waiting; on the Iris Xe the noise is 1.5 ms. To be run again on the Redmi; the result reaches the Apache log as ?result=.
- L19 (2026-12-30), second run on the Redmi (1620x652): 35 fps, 27.1 ms to draw a frame, processor 6.8. Saved without each part: obstacles 7.2, gnome 3.9, path and soil 3.2, Noha 3.1, near grass 1.8, sky 0.3, lamps, flowers and leaves 0.1, moving shadows none. Trees and far grass had one spoiled round each; the good ones say 1.6 and 1.3. User: "Los faroles, piso y decoraciones se pueden cambiar por imágenes" (they cost 0.1 ms: no gain) and "Los obstáculos también podrían ser imágenes supongo" (only the far ones; pending the next measure). Medium and Low now draw characters and obstacles without reflections (`mat.matte`); High keeps them. Iris Xe: obstacles 1.7 to 0.8 ms, whole frame 9.4 to 8.1. Pictures before and after look nearly the same. The Redmi has to confirm.
- L20 (2026-12-30), third run on the Redmi (768x1588): 35 fps, 27.0 ms, noise 0.7. It measured the OLD game: the Apache log shows the phone last asked for the code at 06:29 and the change is from 06:55. `tests/fresh.js` now downloads the game again before each phone test and gives a mark of its version. parts.html also tries what could come next: far obstacles hidden, plain light, path without relief, and reflections as before.
- L21 (2026-12-30), fourth run on the Redmi, new game (mark 4pj3h6): 52 fps in play, 86 % on time, 18.0 ms a frame, noise 1.4. With the reflections of before it costs 10.9 ms more. Left: path and soil 3.2, near grass 2.6, obstacles 1.9, Noha 1.8, gnome 1.7, trees 1.4, far grass 1.2. Would save: plain light on characters 1.6, on obstacles 1.1, path without relief 0.9, no obstacles beyond 30 m 0.5 (so far obstacles as pictures are not worth it). Second step, not measured on the Redmi: one shadow reading instead of up to thirteen on characters and obstacles, wool without the weave that is thinner than a pixel, relief of the path without working out its direction. Pictures look the same.
- Pending: the game chooses its level with `cost()`, which waits for the chip in the same way that ruined the first parts test (66 ms instead of 28), so on the Redmi it may choose a lower level or step than it can hold.
- L22 (2026-12-30), fifth run on the Redmi (mark 1ei3jbf, code of 3569ea0): 55 fps in play, 92 % on time, longest frame 34 ms, 16.2 ms a frame, noise 0.9. Processor 7.9 ms (6.2 to ask for the drawing), longest 31. Path and soil 2.8, obstacles 1.9, trees 1.9, near grass 1.5, Noha 1.5, far grass 1.2, gnome 0.8, moving shadows 0.5; sky and lamps had one spoiled round each (the good ones say about 0.6 and 0.4). Would save: path without relief 2.2, plain light on characters 0.6 and on obstacles 0.3, no obstacles beyond 30 m nothing.
- L23 (2026-12-30), user: "vamos a tener que continuar luego y desde otro PC". The branch is published to continue from it; the steps are in docs/PLAN.md, "Para retomar". Not approved yet: how Medium looks on the phone.
