# La app nativa (Godot)

La carpeta `app/` es el juego de `prototipo/` hecho en Godot 4, sin webview. Es una réplica: mismo diseño, jugabilidad y sonidos. **Si algo se ve distinto, manda el prototipo.**

## Instalarla en un celular

1. Copiar `app/build/noha.apk` al celular (Android 7 o posterior).
2. Abrirla y aceptar la instalación de origen desconocido. Está firmada solo para pruebas.

Los récords del navegador no pasan a la app: empieza de cero.

## Compilarla

| Herramienta | Versión | Dónde está |
|---|---|---|
| Godot y sus plantillas de exportación | 4.8 estable | `~/.local/opt/godot/4.8/` y `~/.local/share/godot/export_templates/` |
| Java | 17 | `~/.local/opt/jdk-17` |
| SDK de Android | `build-tools;36.1.0` y `platforms;android-36` | `~/Android/Sdk` |

Las rutas de Java y del SDK se indican una vez en la configuración del editor de Godot, en *Export > Android*.

```bash
godot --headless --path app --import
godot --headless --path app --export-debug Android build/noha.apk
```

Con el SDK configurado, Godot a veces no se cierra al terminar. Cuando el registro dice `DONE`, se puede cerrar con Ctrl+C.

## Comprobar que sigue igual al prototipo

| Qué | Cómo | Resultado del 30/12/2026 |
|---|---|---|
| Reglas | `node app/tools/parity.mjs` | 63.061 líneas idénticas |
| Sonido | `godot --headless --path app -s res://tests/sound.gd` | Diferencia máxima de 0,8 dB |
| Uso con el dedo | `app/tests/touch.gd`, en dos partes | 27 de 27 |
| Pantallas | `app/tools/screens.sh` y `app/tools/compare.html` | Ver abajo |

El comando completo de cada prueba está al principio de su archivo.

**Pantallas:** se comparan fotos de las dos versiones en vertical, horizontal y tablet. Las quietas (pausa, ajustes, menú) difieren entre un 1 % y un 4 % de los píxeles, casi todo por el borde de las letras y la respiración de Noha. En las de movimiento la diferencia es mayor porque las fotos no caen en el mismo instante.

## Qué falta comprobar

- **En el Redmi:** fluidez, sonido real, vibración y bordes de la pantalla. En la computadora no se puede medir.
- **Letra:** la app usa la del celular, como el navegador. Se comparó con la de Windows.

Antes de publicar hay que confirmar el nombre del paquete (`com.nohagame.paseo`), que después no se puede cambiar, y firmar con una llave propia.
