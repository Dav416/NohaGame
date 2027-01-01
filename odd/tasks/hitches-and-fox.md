# Hitches and the fox

Objective: no hitch on entering the night park or on passing the record flag, a trial build that measures the frames per second with Loki, and an animal that no longer goes through things. Branch fix/hitches-and-fox. Tests: Godot scripts in app/tests, each with its command at the top.

## Specs

- S1. "Los tirones: al entrar al parque de noche con Loki y al pasar los banderines del récord."
- S2. "De paso, preparo la medición de los cuadros por segundo con Loki para que la hagas en el Redmi."
- S3. "El zorro que atraviesa objetos."
- S4. "no vaya a ser que persiguiendo la zorro sea más fácil esquivar todo, revisa eso"
- S5. "si uno escoge otra raza y vuelve no debería salir el resumen si no la pantalla de Noha Game para no confundir"
- S6. "El zorro hace saltos raros, pareciera que se tildara en el aire y luego baja rápido y hay algunos saltos de objetos no cuadran bien" and "la ardilla también se traba al saltar hasta por un momento desapareció"
- S7. "Cuando Perro te tira un jalón y mueves al lado contrario para detenerlo, no solo evitas el tiron o detienes al Perro, noté que cancelabamos el movimiento del animal que estamos persiguiendo."
- S8. "al brincar el charco o el charco congelado mientras el enano esta en el aire se nota como pegado esa animación, el juego no se pega, pero se nota que se ve afectada la animación de ese brinco visualmente como si el paisaje se tildara un poco mientras estás en el aire."

## Tasks

- [x] T1 (S1) Nothing is compiled or read from the disk in the middle of a run. Inline.
- [x] T2 (S3) The animal that is chased goes around, over or under what is on the path. Inline.
- [x] T3 (S2) Trial APK with the meter, which says the dog and lends Loki. Inline.
- [x] T4 (S4) The chased animal does not show the way. Inline.
- [x] T5 (S5) Back from the store, the start and not the last summary. Inline.
- [x] T6 (S6) The leaps of the chased animal are whole arcs. Inline.
- [x] T7 (S7) The animal goes on with its dart when he holds the dog. Inline.
- [x] T8 (S8) Ice and puddles: cheaper, and the tiles go by under them; the gnome moves in the air. Inline.

## Log

- L1 (2027-01-01), the user: "Seguimos con 1. Los tirones: al entrar al parque de noche con Loki y al pasar los banderines del récord. De paso, preparo la medición de los cuadros por segundo con Loki para que la hagas en el Redmi. 2. El zorro que atraviesa objetos." From their notes: with Loki in normal, a hitch before the night park, which did not come back the second time; and another on passing the flags, in normal and not in easy.
- L2 (2027-01-01), measured on the computer with an empty shader cache. Night: the falling lamp post was prepared 3 m to the side, out of the camera of the menu, so it was not drawn, and its shader was compiled when the first one came into sight (247 ms with Loki, 59 with Noha): it does not depend on the dog. Record: the golden letters had a shader of their own, not the one the load draws. Everywhere: the meshes of an obstacle were let go with the last one that used them and read again from the disk for the next (5 to 10 ms each piece, 15 to 80 ms an obstacle).
- L3 (2027-01-01): T1 and T2 done, version 0.11.11 (code 33). warm.gd fails in 21 checks with the code before and in none now: the ice and the puddles were not ready either. Played on the computer with Loki and an empty cache, from 2960 to 3130 m and from 0 to 260 m: no shader is prepared and no tick takes over 8 ms (before, up to 80). The computer draws by software there, so its frames per second say nothing about the phone. prey.gd: the fox went through about a third of what it met (53 of 174 in normal, 41 of 169 in competitive); now through none of 3445, in 20 runs over the four modes. It crouches under the branches. Also observed: steps, goods, keeps, rewards, lesson, feats, setout, meter, danger_sound, dangers in normal and competitive, touch in its five parts (the menu failed once with the computer busy, and passed when repeated) and parity (63061 lines). Risk: none.
- L4 (2027-01-01): commit c60218c holds T1, T2 and the meter of T3. Native assessment: medium, under budget, no review due. The trial APK, noha-0.11.11-prueba.apk, is on Drive with the same signature as 0.11.10 and the same hash as the local one; the feature "trial" was on only to build it. T3 stays open until the user measures it on the Redmi, with Loki and with Noha. Next: read those numbers, then build 0.11.11 without the meter and merge when the user says so.
- L5 (2027-01-01), the user, with pictures of both measures: "No veo tirones, el zorro ya no atraviesa obstáculos los rodea, pero esto funcionaba así con la ardilla ? Porque no vaya a ser que persiguiendo la zorro sea más fácil esquivar todo, revisa eso, lago que noté es que cuando finalizó la partida voy a la tienda y cambio de raza por ejemplo Noha, queda el letrero del final de Loki, me parece que si uno escoge otra raza y vuelve no debería salir el resumen si no la pantalla de Noha Game para no confundir". Redmi, Normal, Medium, 60 %: Loki 42 to 46 fps in 3111 m, Noha 40 to 45 in 3255 m. One frame of 98 ms on setting out with Loki, not with Noha: not explained.
- L6 (2027-01-01): T4 and T5 done, version 0.11.12 (code 34). The user was right: in 0.11.11 both animals took the open lane, and whoever only copied them got to 6000 m; before it, to about 190. Now they leap over rocks, bins and barrels and slip by the trunks; tests/hint.gd fails with 0.11.11 in the four modes and passes now (466 m in normal, and 383 with an animal that looks at nothing). prey.gd: none through in 18 runs. The store always comes back to the start, also with the same dog, for the kibble of the summary was old too. Observed: touch in its five parts, goods, feats, rewards, lesson. Risk: none.
- L7 (2027-01-01), the user, with 0.11.12: "El zorro hace saltos raros, pareciera que se tildara en el aire y luego baja rápido y hay algunos saltos de objetos no cuadran bien, el cambio de raza funciona mejor ahora la pantalla principal aparece luego de cambiar, la ardilla también se traba al saltar hasta por un momento desapareció". Then: "El celular está vez no se pegó la estar en calidad media" and "Haz las pruebas para que verifiques que todo quede en orden una vez acabas el arreglo".
- L8 (2027-01-01): T6 done, version 0.11.13 (code 35). Causes: the height was worked out in each frame from the lane, with a flat top, so changing lanes cut it (1.59 m in a frame, 250 times in 6 km); the animal slowed down with her after a blow, in the air; after a branch it got up in one frame. It was never hidden nor out of the picture in 6 km; what could hide the squirrel is a rock that it lands behind. Now at most 0.26 m in a frame. Not run: cost.gd, danger_cost.gd (this computer draws by software) and fair.gd (the rules did not change). Risk: none.
- L9 (2027-01-01), the user, with 0.11.13 in competitive: "Los movimientos del zorro y la ardilla mejoraron y se ve bien", S7, S8, "La dificultad de competitivo esta muy bien.", "Hice las pruebas con Noha, Loki, y con la ardilla y el zorro y los saltos se vieron naturales hasta donde logre apreciar." and "No llegué a los 3mil kilometros."
- L10 (2027-01-01): T7 and T8 done, version 0.11.14 (code 36). S7: the animal ran to a side only while there was a pull; the new check in prey.gd failed before (-1.05 and -0.78 m instead of 1.5 or more to the side of the pull) and passes now. S8: pictures of the whole jump showed half of the screen in one plain blue, and they were drawn at full resolution while the scenery goes at 60 %. Cost not measured on the phone. Risk: none.
- L11 (2027-01-01), the user: "Corrección integremos esto". Merged into main with a merge commit, not pushed. Still to be seen on the Redmi: 3000 m in competitive.
