# Landscapes that change along the run (stage 4 and 10)

Branch `feat/landscapes`. One merge at the end, after the user approves; push is of the user. Tests: `npm test` in `prototipo/`, and the pages of `prototipo/tests/` in a browser.

## Specs

- S1. A new landscape every 600 m, in both modes. Route agreed: autumn park, snowy pine forest (mist and rays of light), mountain lake in spring (pines, flowers), stone village (blue hour, lamps), high mountain (rock, wind, clouds below, no snow), park at night; then autumn again.
- S2. "la idea es que sean imagenes para que no nos cueste el rendimiento": trees and backdrops of the new landscapes are pictures made in Blender. Target: no landscape costs more than the park.
- S3. The change happens in the middle of a run without a hitch (nothing is built or compiled then).
- S4. Obstacles change their look, not their size nor the way to dodge them: `src/rules.js` does not change.
- S5. First only the snowy forest, whole, with its way in from the park. The others follow the same recipe after the user approves it. Meanwhile the route is autumn, snow, autumn.
- S6. docs/PLAN.md and docs/OPTIMIZACION.md tell the agreed route.
- S7. Autumn: "podemos cambiar el pasto por puras hojas regadas del otoño y que sean de los colores del otoño y los árboles se ven mucho mejor en el mundo de nieve": no grass, the ground covered with leaves in autumn colours, and trees made like those of the snow.
- S8. After the lake, tested and "que no comprometa el rendimiento": "seguir con los otros paisajes irlos alistando", and "aunque los termines no tienes que conectarlos todos aún". They stay out of the route of the run until the user has seen them.

## Tasks

- [x] T1 (S1, S6) The plan in the documents. Inline.
- [x] T2 (S2) Pictures: pines and winter backdrop, with their Blender scripts. Inline.
- [x] T3 (S1-S5) The forest in the game and the change of landscape. Inline.
- [x] T4 (S2-S4) Checks, pictures for the user, measures. The Redmi was measured by the user. Commits 9f61102, 0273918, 83759c8.
- [x] T5 (S2, S7) Autumn made again with pictures. Inline.
- [x] T6 (S7) The user approves the new autumn and measures it on the Redmi. Commits 45c578d, 4a3cf0b, 18b89f8.
- [x] T7 (S1-S4) Mountain lake in spring, in the app: pictures, light and change of landscape. Inline. Approved by the user on the Redmi, see L21. Commits e523646, 55bf278. Pictures: prototipo/tools/spring.py and `valley.py -- 3072 64 spring`; look of each landscape: LOOKS in app/src/landscapes.gd.
- [ ] T8 (S1-S4) The same lake in the prototype, after the user approves its look. Inline.
- [x] T9 (S8) Stone village, prepared and not connected. Inline. See L17.
- [x] T10 (S8) High mountain, prepared and not connected. Inline. See L17.
- [x] T11 (S8) Park at night, prepared and not connected. Inline. See L17.

## Log

- L1 (2026-12-30), user: "continuemos con Noha: Por el momento vamos a añadir dos mapas más uno en primavera con pinos y otro en inverno también con pinos pero cubierto de nieve, luego del otoño va a seguir el de nieve y luego el de primavera, el de primavera con flores y un lago en la decoración, luego volveria a empezar es decir vuelve otoño, la idea es que el mapa cambie cada que se cumpla cierta cantidad de metros, cual es la cantidad de metros recomendada?"
- L2, user: "Me gusta el plan que teniamos de los paisajes, podemos tomar en cuenta lo que te mencione para hacer mejoras de ser necesario pero ese plan de 6 paisajes esta bueno"
- L3, user, to the six landscapes every 600 m, starting with the snowy forest: "si me parece, y la idea es que sean imagenes para que no nos cueste el rendimiento"
- L4, built. Snow costs less than the park: 57k triangles against 233k; 0.43 ms a frame against 0.54 (GTX 1650), 1.95 against 2.91 (Intel UHD). A first reading said 82 % and then 125 %: noise, so the page now alternates nine rounds.
- L5, found by the new page and also present in main: the first tree on the path prepared a shadow program in the middle of the run (85 ms on the Intel). three.js shares one depth material and rebuilds it depending on draw order. Fixed with SHADOW in src/stage.js: 15 ms.
- L6, checks: `npm test` 120/120; live, offline, settings, modes, phones, sound, parts and landscapes pages passed. Autumn compared with main: under 0.5 % of points differ by more than 12. Contrast in snow, target 25: log 30-34, bin 29-36, rock 23-32, branch 23-27, tree 23-25, bench 20-26. Next: the user approves the look and measures the Redmi.
- L7, user, with the Redmi (Medium): park 16.09 ms, snow 11.14, while it changes 18.79; 52-53 fps; nothing prepared: "Quedó espectacular, y teniendo en cuenta ese mapa podemos mejorar el de otoño, podemos cambiar el pasto por puras hojas regadas del otoño y que sean de los colores del otoño y los árboles se ven mucho mejor en el mundo de nieve". The snowy forest is approved.
- L8, autumn built. Park 231k to 53k triangles; 0.51 to 0.38 ms (GTX 1650), 3.89 to 3.12 (Intel UHD); while it changes 0.48 to 0.37 and 4.14 to 3.07. landscapes.html now keeps the quietest round, since the median moved with the noise of the PC. Contrast in autumn 25-42. The snow looks as approved (mean difference 1.8 of 255). Grass and flowers removed; they are in git before this change if spring needs them.
- L9, user, with the Redmi (Medium): 59 fps in both changes, 0 late frames of 1147; usual cost: park 10.40 ms, snow 10.02, while it changes 10.86: "Quedó súper bonito también, revisa el informe de rendimiento de la imagen, aún no empieces con el lago en primavera, vamos a integrarlo hasta acá , actualizando la documentación y hagamos un backup de engram". Autumn approved; merged into main.
- L10 (2026-12-31), user: "seguimos, ahora si con el nuevo mapa". T7 starts. Decision of the agent, to be confirmed by the user: first in the app, which is what the user plays now; the pictures are shared, and the prototype follows once the look is approved. The green pines stand where the autumn trees do: their shade is already baked, and the gaps on the left let the lake be seen.
- L11 (2026-12-31), user: "listo, entonces sigue con eso revisalo bien, testealo que quede funcionando y que no comprometa el rendimiento, de ser necesario le dedicas el tiempo a revisar eso y luego puedes seguir con los otros paisajes irlos alistando y podemos revisar al final, para que sigas trabajando en eso independiente y luego lo revisamos juntos, aunque los termines no tienes que conectarlos todos aún, es para adelantar trabajo pero tenemos que estar en pro de la funcionalidad y rendimiento"
- L12 (2026-12-31), lake built in the app. LOOKS in app/src/landscapes.gd describes each landscape; the shaders only know the two of the nearest border, so more landscapes do not cost more per frame. Checks: rules 63061 lines the same; steps.gd, keeps.gd and touch.gd (17 and 14) pass; autumn and snow identical to main, 0.00 % of points differ. Cost (cost.gd, Medium, Iris Xe, new and old in turns): autumn 5.5-6.3 ms, snow 5.7-6.2, lake 6.1, before 4.7-6.3: the same within the noise; nothing new is prepared at the borders; pictures 217 to 244 MB. Not measured on the Redmi. Not reviewed by the user.
- L13, learned: inside WSL Godot draws with the processor unless GALLIUM_DRIVER=d3d12 is set. The view of an upright phone is 14 degrees to each side, so what is on the left needs the ground to fall (`drop`) and slim trees. Between two landscapes with no snow a short mist (`veil`) hides the city that showed through the water.
- L14 (2026-12-31, 01:49), mountain (T10) and night (T11) prepared in LOOKS and NOT in ROUTE. See them with `godot --path app -- --route=mountain` or `--route=night`. Only the trees of the landscapes in ROUTE are loaded. Seen in pictures at 300 m only. Checks after this: autumn and snow 0.00 % different from main, steps.gd passes. Pending for both: touch.gd, keeps.gd, parity, cost, borders with their neighbours, contrast of the obstacles, low quality.
- L15, the backdrops hills, clouds and city are DRAFTS (1536 pixels, 12 samples) and rocks and scree too (16 samples). city.webp was made before the lights of `night` in valley.py were raised. Final: `valley.py -- 3072 40 dusk|peaks|night` and `rocks.py -- 48`, then stamp, import and import_settings.py. The village (T9) has only its backdrop.
- L16, GALLIUM_DRIVER=d3d12 hangs at times before the first picture. With empty caches and two games at once the version of main hung in 4 of 5 starts and the new one in 4 of 5, so it is not a defect of the landscapes; the driver of WSL is the likely cause, not proven. Pictures are taken with the processor; the card is only for cost.gd, one game at a time.
- L17 (2026-12-31, 02:05), village built, and mountain and night with their final pictures; this replaces what L14 and L15 left pending, except where said here. The houses are real shapes (World._house) folded out of village.webp. Checks: steps.gd 47, keeps.gd 4, touch.gd 17 and 14 (the run through village, mountain and night), parity 63061 lines the same, npm test 116/116, autumn and snow 0.00 % different from main. Run keeps.gd and the menu part of touch.gd apart: both use the saved game, and together one of them failed once.
- L18, obstacles against what is behind (sight.gd, colour distance at 20 m, a new measure, not that of L6); lowest of each: autumn 26.8, snow 21.3 (approved), lake 26.5, mountain 23.2, night 23.3, village 21.6. The rock is the weakest in the three prepared ones.
- L19, cost on the Iris Xe, Medium: village 5.93 ms, mountain 6.02, night 5.44, against autumn 5.91 and snow 6.45. Pictures: 244 MB with three landscapes, 302 with six. Before connecting them, measure the memory on the Redmi and decide whether to load each one shortly before it is seen. First-time stalls at the borders of the prepared ones were not measured. Next: the user reviews all; then T8.
- L20, the Engram mirror of this file is pending since L9: this file is the source.
- L21 (2026-12-31), the user, after playing 0.3.0 on the Redmi (Medium): "el mundo nuevo del lago está chévere, no se sintieron jalones". The whole message is in L8 of rewards-and-tutorial.md. The three prepared landscapes are still to be seen.
