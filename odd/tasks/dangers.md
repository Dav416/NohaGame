# Dangers of each landscape (stage 6)

In the app only and in competitive only. Branch: `feat/dangers` from main. Delivery: ask-on-risk; the user pushes and approves merges.
Runner: `godot --headless --path app -s res://tests/<name>.gd`; touch.gd needs a window and runs one part at a time.

## Specs

- S1. "ajustarlos según el paisaje, por ejemplo en otoño que caigan arboles, en invierno seria que haya hielo en el piso, en el del lago charcos". Village: a barrel that rolls; mountain: rocks that roll; night: a lamp post that falls (approved: "si me gustan").
- S2. "el animal que se cruza para peder el equilibro también y el animal según el paisaje, por ejemplo en otoño puede ser un pato, en el del lago una rana, [...] en el parque de noche puede ser algo asi como un mapache, en la montaña una cabra, en el invierno un zorro". Village: "el gato lo podríamos cambiar por una gallina", "para que se atraviese en el pueblo".
- S3. What falls or rolls takes half a heart; what slips and the animals take the balance, not life. Each one warns before. Told to the user without objection.
- S4. Only in competitive. Never during a pull, with room afterwards. Animals are never hurt. The lamp goes out once, without flicker. The frog is drawn larger. Told to the user without objection.
- S5. "pienso que el pato, zorro, gallina, mapache, también son animales perseguibles para desbloquear, pero podemos empezar con esto y no importa que sean el mismo que se atraviese". To chase them belongs to stage 11, not to this one.
- S6. The path is the same for everyone with the same seed, and with the dangers off the rules stay the same as those of the prototype (docs/ONLINE.md, app/tools/parity.mjs).
- S7. "la dificultad en competitivo para todos  debe ser la misma": nothing in the rules depends on who plays or on how well. tests/dangers.gd checks that a good player and one who bumps into everything meet the same path.

## Tasks

- [x] T1 (S1-S4, S6) Rules of what falls, slips and crosses, for autumn, snow and lake, and how fair they are. Inline.
- [ ] T2 (S1, S2) Their models, warnings, shadows and sounds. Inline. The user approves pictures before the APK.
- [ ] T3 Trial APK in Drive for the Redmi.
- [ ] T4 (S1-S4) Village, mountain and night, with what rolls. After T3.
- [ ] T5 Measure again the goals of medals and trophies in competitive.

## Log

- L1 (2026-12-31), the user: "Bueno, ahora seguimos con los peligros nuevos y vamos a ajustarlos según el paisaje, por ejemplo en otoño que caigan arboles, en invierno seria que haya hielo en el piso, en el del lago charcos, en la montaña y en el parque de noche no se podríamos mirarlo y a parte de estos obstaculos ya sería el animal que se cruza para peder el equilibro también y el animal según el paisaje, por ejemplo en otoño puede ser un pato, en el del lago una rana, en el pueblo un gato, en el parque de noche puede ser algo asi como un mapache, en la montaña una cabra, en el invierno un zorro, revisemos esto juntos antes de codificar"
- L2 (2026-12-31), the user, to the barrel, the rocks and the lamp post: "si me gustan, el gato lo podríamos cambiar por una gallina"; then "para que se atraviese en el pueblo claro esta"; then S5, which is the go-ahead for the first delivery: autumn, snow and lake.
- L3 (2026-12-31), the user, while it was being measured: "la idea es que el den dificultad pero sea jugable claro esta".
- L4, the rules (app/src/rules.gd, `DANGERS` and what follows). The danger and the animal of each landscape take turns, 65 to 110 m apart, from 150 m on, at the end of a chain of obstacles. They have a chance of their own. Replacing a chain made the run easier (13 % further), so the danger comes on top of a chain and, with dangers, the obstacles of every chain are 12 % closer (`HASTE`, the number to change for more or less difficulty). Half of simulated runs, without and with dangers (tests/fair.gd, 600 runs, 80 for the skilled one): beginner 424 and 424 m, regular 1284 and 1192, skilled 7750 and 5630. They know every danger beforehand: a person does not. Checks: dangers.gd passes, and parity gives the same 63061 lines with the dangers off. The game does not turn them on yet: that comes with their models.
- L5 (2026-12-31), the user: "la dificultad en competitivo para todos  debe ser la misma" (S7). It already was: beginner, regular and skilled are simulated people to measure with, not levels.
- L6 (2026-12-31), T2 built, waiting for the user to approve the pictures (app/build/peligros, outside the repository). The animals and the sounds come from app/tools/dangers.mjs, without packages; they move in app/src/creature.gd; ice and puddles are app/shaders/slick.gdshader; the tree is the sapling with autumn leaves down its trunk, so that it is not taken for a log to jump. `--danger=` in app/src/main.gd stages any of them for a picture. Sounds use the volumes that exist: animals with the barks, the rest with the crashes. Checks: dangers.gd, rewards.gd, lesson.gd, keeps.gd, steps.gd, the three parts of touch.gd, and parity with the same 63061 lines. The ice was changed after them, and only seen in pictures. Not measured: what they cost to draw on the Redmi; nobody has heard the sounds yet.
