# Hitches and the fox

Objective: no hitch on entering the night park or on passing the record flag, a trial build that measures the frames per second with Loki, and an animal that no longer goes through things. Branch fix/hitches-and-fox. Tests: Godot scripts in app/tests, each with its command at the top.

## Specs

- S1. "Los tirones: al entrar al parque de noche con Loki y al pasar los banderines del récord."
- S2. "De paso, preparo la medición de los cuadros por segundo con Loki para que la hagas en el Redmi."
- S3. "El zorro que atraviesa objetos."

## Tasks

- [x] T1 (S1) Nothing is compiled or read from the disk in the middle of a run. Inline.
- [x] T2 (S3) The animal that is chased goes around, over or under what is on the path. Inline.
- [ ] T3 (S2) Trial APK with the meter, which says the dog and lends Loki. Inline.

## Log

- L1 (2027-01-01), the user: "Seguimos con 1. Los tirones: al entrar al parque de noche con Loki y al pasar los banderines del récord. De paso, preparo la medición de los cuadros por segundo con Loki para que la hagas en el Redmi. 2. El zorro que atraviesa objetos." From their notes: with Loki in normal, a hitch before the night park, which did not come back the second time; and another on passing the flags, in normal and not in easy.
- L2 (2027-01-01), measured on the computer with an empty shader cache. Night: the falling lamp post was prepared 3 m to the side, out of the camera of the menu, so it was not drawn, and its shader was compiled when the first one came into sight (247 ms with Loki, 59 with Noha): it does not depend on the dog. Record: the golden letters had a shader of their own, not the one the load draws. Everywhere: the meshes of an obstacle were let go with the last one that used them and read again from the disk for the next (5 to 10 ms each piece, 15 to 80 ms an obstacle).
- L3 (2027-01-01): T1 and T2 done, version 0.11.11 (code 33). warm.gd fails in 21 checks with the code before and in none now: the ice and the puddles were not ready either. Played on the computer with Loki and an empty cache, from 2960 to 3130 m and from 0 to 260 m: no shader is prepared and no tick takes over 8 ms (before, up to 80). The computer draws by software there, so its frames per second say nothing about the phone. prey.gd: the fox went through about a third of what it met (53 of 174 in normal, 41 of 169 in competitive); now through none of 3445, in 20 runs over the four modes. It crouches under the branches. Also observed: steps, goods, keeps, rewards, lesson, feats, setout, meter, danger_sound, dangers in normal and competitive, touch in its five parts (the menu failed once with the computer busy, and passed when repeated) and parity (63061 lines). Risk: none.
- L4 (2027-01-01): commit c60218c holds T1, T2 and the meter of T3. Native assessment: medium, under budget, no review due. The trial APK, noha-0.11.11-prueba.apk, is on Drive with the same signature as 0.11.10 and the same hash as the local one; the feature "trial" was on only to build it. T3 stays open until the user measures it on the Redmi, with Loki and with Noha. Next: read those numbers, then build 0.11.11 without the meter and merge when the user says so.
