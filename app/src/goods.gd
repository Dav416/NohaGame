class_name Goods
## What the store sells and the collection keeps. To sell something new, add it here; its picture is made by setup/build_goods.gd. Nothing here changes the rules of a walk.

const SHELVES := { "harness": "Arneses", "clothes": "Ropa", "prey": "Animales" }
## What each shelf has on before anything is bought. Only what starts with nothing can be taken off.
const START := { "harness": "orange", "clothes": "", "prey": "squirrel" }
## price: in kibble. tells: one line for the store. color: of the harness. spotted: what is said when she sees it.
const LIST := {
	"orange": { "shelf": "harness", "price": 0, "name": "Arnés naranja", "tells": "El de siempre.", "color": "#e8560a" },
	"blue": { "shelf": "harness", "price": 400, "name": "Arnés azul", "tells": "Como el cielo del lago.", "color": "#1d62d0" },
	"green": { "shelf": "harness", "price": 400, "name": "Arnés verde", "tells": "Como los pinos.", "color": "#1f9440" },
	"pink": { "shelf": "harness", "price": 400, "name": "Arnés rosa", "tells": "Se ve de lejos.", "color": "#ea4f96" },
	"violet": { "shelf": "harness", "price": 400, "name": "Arnés violeta", "tells": "Como la noche en el parque.", "color": "#7438cc" },
	"scarf": { "shelf": "clothes", "price": 2000, "name": "Pañuelo rojo", "tells": "Con lunares y nudo atrás." },
	"squirrel": { "shelf": "prey", "price": 0, "name": "Ardilla", "tells": "La de siempre.", "spotted": "¡Una ardilla!" },
	"fox": { "shelf": "prey", "price": 8000, "name": "Zorro", "tells": "Noha lo persigue en lugar de la ardilla.", "spotted": "¡Un zorro!" },
}

## Those of a shelf, in order. sold: only what has a price.
static func on(shelf: String, sold := false) -> Array: return LIST.keys().filter(func(id: String) -> bool: return LIST[id].shelf == shelf and (LIST[id].price > 0 or not sold))
