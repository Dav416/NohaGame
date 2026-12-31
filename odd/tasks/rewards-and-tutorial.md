# Rewards (stages 7 and 8) and a guided tutorial

In the app only, while the user reviews the landscapes. Branches: `feat/treats-and-trophies` from main, and `feat/tutorial` on top of it. Neither depends on `feat/spring-lake`. Delivery: ask-on-risk; the user pushes and approves merges.
Runner: `godot --headless --path app -s res://tests/<name>.gd`; touch.gd needs a window and runs one part at a time.

## Specs

- S1. Stage 7 of docs/PLAN.md: kibble is given at the end of a walk, in both modes, according to the metres; the last screen shows how much, why, and the total; it is kept on the device in a format that lets other rewards be added.
- S2. Stage 8: medals and trophies by metres, with the goals of the table of docs/PLAN.md; a hall to see them; at the end, what was won and how much is missing for the next one; each trophy gives extra kibble once.
- S3. The numbers marked "Propuesta" in the plan are not approved: they are used as they are and live at the top of `app/src/rewards.gd`.
- S4. "en lugar de tener un menú de instrucciones, hacer un un tutorial corto guiado donde la app le muestre al usuario como jugar y qu el usuario debe seguir es decir por ejemplo muevete a la izquierda, derecha y que el usuario lo haga, birncar, esquivar, coger los huesos , etc."
- S5. "que no cuente los metros mientras el usuario acaba esa parte, esto seria la primera vez que el usuario ingresa"

## Tasks

- [x] T1 (S1, S3) Kibble. Inline.
- [x] T2 (S2, S3) Medals, trophies and their hall. Inline.
- [x] T3 (S4, S5) Guided tutorial instead of the page of instructions. Inline.
- [x] T4 (S2) The hall complete: how many of each mode, and each one up close. Inline.
- [ ] T5 The user plays it and approves the numbers and the words.

## Log

- L1 (2026-12-31), the user: "revisa y avanza en otra rama otras partes del plan que puedas hacer independientes y luego revisamos"
- L2 (2026-12-31), the user, while T1 was being made: "puedes avanzar en algo también y es que en lugar de tener un menú de instrucciones, hacer un un tutorial corto guiado donde la app le muestre al usuario como jugar y qu el usuario debe seguir es decir por ejemplo muevete a la izquierda, derecha y que el usuario lo haga, birncar, esquivar, coger los huesos , etc. y que no cuente los metros mientras el usuario acaba esa parte, esto seria la primera vez que el usuario ingresa"
- L3, why stages 7 and 8: they need neither the lake nor the Redmi. Stage 6 (new dangers) changes the rules and how hard the game is, so it waits for the user. The goals may move after stage 6: they are data.
- L4, decisions: kibble is also given when leaving from the pause, as the plan proposes, and nothing before the chase starts. Records from before win their medals, with their prizes, the first time. Checks: rewards.gd 23, touch.gd menu and run pass, pictures upright and lying down.
- L5 (2026-12-31), the user: "Y si acabas esto puedes seguir con el salón de premios es decir trofeos y medallas"
- L6, the tutorial (app/src/lesson.gd) is the rules of the game with an empty path where each obstacle comes from a lesson. It takes only the gesture it asks for, time almost stops at the last moment to act, a miss is asked again, and nobody loses. The page of instructions was removed. It can be skipped with "Omitir", and leaving it halfway shows it again next time. Whoever already closed the old page does not get it by itself: it is in "Cómo jugar", which is no longer in the pause because it would lose the run.
- L7, checks on feat/tutorial: rewards.gd, lesson.gd, steps.gd and the parity of the rules (63061 lines the same) pass; touch.gd passes in its three parts, menu, run and lesson. Not tried on a phone nor with a person who has never played.
- L8 (2026-12-31), the user, after playing 0.3.0 on the Redmi (Medium): "Me gusta, se ve bien, el tutorial está bien también, me gusta la animación de las vidas la coger el hueso completo, la sala de trofeos está bonita, el mundo nuevo del lago está chévere, no se sintieron jalones, el juego no se pega, se deja jugar en calidad media, el celular si se vuelve algo lento con el juego eso lo noté pero ya viene desde antes puede ser por la calidad media en la que juego en el redmi, veo que la animación del final cuando noha se voltea si se pega un poco". Said nothing about the numbers of kibble and goals: T5 stays open for them.
- L9, the end of the run: at the fall `_dress()` in app/src/main.gd changes Noha and the gnome from the cheap material (matte) to the full one. Drawn by the processor, Medium, close-up of her face: both cheap 36.2 ms, only Noha full 41.3, only the gnome full 40.1, both full 46.3. It is the likely cause, not proven on the Redmi. The card could not be measured: WSL hung at every start. Nothing changed yet: the user decides the look.
- L10 (2026-12-31), the user, to the two ways of making the end lighter: "Podemos reducir solo el gnomo, igualmente esto solo sucede al final de la carrera". Done in medium, version 0.3.1 (code 6), which keeps what was won in 0.3.0. Checks: touch.gd run 20 and menu 21, steps.gd 47, keeps.gd 7, rewards.gd 23, lesson.gd 24, rules 63061 lines the same. touch.gd lesson was not run again. Next: the user tries the end on the Redmi.
- L11 (2026-12-31), the user, about the kibble: "las croquetas de momento veo que se ganan bien así". What a run gives is approved for now. T5 stays open for the goals of medals and trophies.
- L12 (2026-12-31), the user: "bueno tenemos una propuesta para mejorar bastante el rendimiento del final, que tal si es una imagen el paisaje, el gnomo ahi no es importante seria imagen también y conservamos la animación de Noha, asi bajamos costos y subimos rendimiento y calidad"; and to changing the glide of the camera for a cut: "si hazlo asi y como dices el gnomo al final no se tiene que ver".
- L13, built in 0.3.2 (code 7), in every level. When Noha stops the camera cuts to her and stays still; Stage.keep draws the scenery once, with every pixel of the screen, and again only if the camera or the size change (a second cut, when the panel comes). The shadows of what moves are left out of the picture and stage_floor.gdshader adds them on the path. Drawn by the processor, Medium: 32.8 to 17.6 ms while she turns, 35.2 to 16.8 on her face. Against the same view drawn alive, the floor differs 1.5 to 4.1 of 255 on average; the worst is the snow, where shadows are a little lighter. Checks: touch.gd run 25, menu 21, lesson 9, steps.gd 47, keeps.gd 7, rewards.gd 23, lesson.gd 24, rules 63061 lines the same; the three new checks of the end fail without the change. Not measured on the Redmi. In the middle of her turn her head goes out of an upright screen for a moment.
- L14 (2026-12-31), the user: "Aleja un poco la cámara, que no se corte la cara de noha". In 0.3.3 (code 8) the distance follows the width of an upright screen, 3.4 m on one like that of the Redmi instead of 2.5, and the camera looks a little to the side she turns to. touch.gd follows her nose through the whole turn (it failed before the change).
- L15 (2026-12-31), the user, after 0.3.3 on the Redmi: "Se ve bien y no se pega la animación, vamos a subir esta parte, dame un resumen de lo que tenemos". Version 0.4.0 (code 9): the fresh start of the trial is gone and Store.give_back returns the old records, keeping the best of each mode; the medals of those records are won, with their prizes, the first time it opens. Merged into local main; the push is of the user. Open: the goals of medals and trophies, and why the phone gets slow.
