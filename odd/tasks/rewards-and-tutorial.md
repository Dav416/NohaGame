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
- [ ] T3 (S4, S5) Guided tutorial instead of the page of instructions. Inline.
- [ ] T4 Documents, and the user plays it.

## Log

- L1 (2026-12-31), the user: "revisa y avanza en otra rama otras partes del plan que puedas hacer independientes y luego revisamos"
- L2 (2026-12-31), the user, while T1 was being made: "puedes avanzar en algo también y es que en lugar de tener un menú de instrucciones, hacer un un tutorial corto guiado donde la app le muestre al usuario como jugar y qu el usuario debe seguir es decir por ejemplo muevete a la izquierda, derecha y que el usuario lo haga, birncar, esquivar, coger los huesos , etc. y que no cuente los metros mientras el usuario acaba esa parte, esto seria la primera vez que el usuario ingresa"
- L3, why stages 7 and 8: they need neither the lake nor the Redmi. Stage 6 (new dangers) changes the rules and how hard the game is, so it waits for the user. The goals may move after stage 6: they are data.
- L4, decisions: kibble is also given when leaving from the pause, as the plan proposes, and nothing before the chase starts. Records from before win their medals, with their prizes, the first time. Checks: rewards.gd 23, touch.gd menu and run pass, pictures upright and lying down.
