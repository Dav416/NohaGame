# Landscapes that change along the run (stage 4 and 10)

Branch `feat/landscapes`. One merge at the end, after the user approves; push is of the user. Tests: `npm test` in `prototipo/`, and the pages of `prototipo/tests/` in a browser.

## Specs

- S1. A new landscape every 600 m, in both modes. Route agreed: autumn park, snowy pine forest (mist and rays of light), mountain lake in spring (pines, flowers), stone village (blue hour, lamps), high mountain (rock, wind, clouds below, no snow), park at night; then autumn again.
- S2. "la idea es que sean imagenes para que no nos cueste el rendimiento": trees and backdrops of the new landscapes are pictures made in Blender. Target: no landscape costs more than the park.
- S3. The change happens in the middle of a run without a hitch (nothing is built or compiled then).
- S4. Obstacles change their look, not their size nor the way to dodge them: `src/rules.js` does not change.
- S5. First only the snowy forest, whole, with its way in from the park. The others follow the same recipe after the user approves it. Meanwhile the route is autumn, snow, autumn.
- S6. docs/PLAN.md and docs/OPTIMIZACION.md tell the agreed route.

## Tasks

- [x] T1 (S1, S6) The plan in the documents. Inline.
- [x] T2 (S2) Pictures: pines and winter backdrop, with their Blender scripts. Inline.
- [x] T3 (S1-S5) The forest in the game and the change of landscape. Inline.
- [ ] T4 (S2-S4) Checks, pictures for the user, measures. The Redmi is measured by the user.

## Log

- L1 (2026-12-30), user: "continuemos con Noha: Por el momento vamos a añadir dos mapas más uno en primavera con pinos y otro en inverno también con pinos pero cubierto de nieve, luego del otoño va a seguir el de nieve y luego el de primavera, el de primavera con flores y un lago en la decoración, luego volveria a empezar es decir vuelve otoño, la idea es que el mapa cambie cada que se cumpla cierta cantidad de metros, cual es la cantidad de metros recomendada?"
- L2, user: "Me gusta el plan que teniamos de los paisajes, podemos tomar en cuenta lo que te mencione para hacer mejoras de ser necesario pero ese plan de 6 paisajes esta bueno"
- L3, user, to the six landscapes every 600 m, starting with the snowy forest: "si me parece, y la idea es que sean imagenes para que no nos cueste el rendimiento"
- L4, built. Snow costs less than the park: 57k triangles against 233k; 0.43 ms a frame against 0.54 (GTX 1650), 1.95 against 2.91 (Intel UHD). A first reading said 82 % and then 125 %: noise, so the page now alternates nine rounds.
- L5, found by the new page and also present in main: the first tree on the path prepared a shadow program in the middle of the run (85 ms on the Intel). three.js shares one depth material and rebuilds it depending on draw order. Fixed with SHADOW in src/stage.js: 15 ms.
- L6, checks: `npm test` 120/120; live, offline, settings, modes, phones, sound, parts and landscapes pages passed. Autumn compared with main: under 0.5 % of points differ by more than 12. Contrast in snow, target 25: log 30-34, bin 29-36, rock 23-32, branch 23-27, tree 23-25, bench 20-26. Next: the user approves the look and measures the Redmi.
