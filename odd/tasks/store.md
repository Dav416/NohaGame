# Store and collection (stage 9, first delivery)

In the app only. Branch: `feat/store` from main. Delivery: ask-on-risk; the user pushes and approves merges.
Runner: `godot --headless --path app -s res://tests/<name>.gd`; touch.gd needs a window.

## Specs

- S1. The store sells "paseadores, razas, arnés de mascota, animales para perseguir" and the clothes ("Esa ropa que mencionas si me interesa para agregarla a la tienda también"). No prizes of music or landscapes. First delivery, "una tanda chica": harness colours, one scarf and one animal to chase.
- S2. Prices in kibble, never real money: "Arneses a 400", clothes 2000, animals to chase "unos 8000".
- S3. "no cambiamos dificultad": what is unlocked only changes how things look.
- S4. From docs/PLAN.md, stage 9: the same categories in the store and the collection; the kibble he has, the price and a preview before buying; it opens from the menu and at the end of a walk; from the collection he chooses what to use; what is missing is a silhouette with its price.
- S5. Nothing already won may be lost: purchases live with the kibble, in the same write.
- S6 (assumption, told to the user in the report). The animal is the fox: "el pato, zorro, gallina, mapache, también son animales perseguibles para desbloquear" (dangers.md, S5). What is bought is put on at once.

## Tasks

- [x] T1 (S1-S3, S5) Catalogue, buying and wearing, without graphics. Inline.
- [x] T2 (S1, S3, S6) Harness colours, scarf and fox in the game. Inline.
- [x] T3 (S4) The screen of the store and the collection, with the live preview. Inline.
- [ ] T4 Trial APK 0.10.0 for the Redmi: built and copied to Drive, hash checked. T1 to T3 are in commit 13d9d8d. Waiting for the user to play it.

Later deliveries: achievements with Loki and his golden statuette, then more breeds. See docs/PLAN.md.

## Log

- L1 (2026-12-31), the user: "El premio de música lo quitamos y el de paisajes también en la tienda estarían paseadores, razas,  arnés de mascota, animales para perseguir. - Los precios de momento están bien. - no cambiamos dificultad. - pago con croquetas. - la tienda la podemos hacer con una tanda chica como primer entregable como dices."
- L2, the user: "Esa ropa que mencionas si me interesa para agregarla a la tienda también"; then "Súbele el precio a los animales a perseguir podría ser unos 8000"; then "Arneses a 400 e inicia con la entrega 1", the go-ahead.
- L3, done: 296 checks pass (goods 18, rewards 42, steps 47, dangers 39, lesson 24, keeps 13, warm 6, setout 22, touch 27 + 26 + 9 + 23) and parity is the same in 63,061 lines. Seen in pictures at 393x800, 320x568 and 800x360. Frames per second were not measured: this computer draws by software in WSL. setup/import_settings.py also changes the settings of sounds and medals already approved; those changes were undone.
