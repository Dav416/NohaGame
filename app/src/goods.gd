class_name Goods
## What the store sells and the collection keeps. To sell something new, add it here; its picture is made by setup/build_goods.gd. What has a feat is never sold: see Feats. Nothing here changes the rules of a walk.

const SHELVES := { "breed": "Razas", "harness": "Arneses", "clothes": "Ropa", "prey": "Animales", "statue": "Estatuillas" }
## What each shelf has on before anything is bought. Only what starts with nothing can be taken off.
const START := { "breed": "noha", "harness": "orange", "clothes": "", "prey": "squirrel", "statue": "" }
const KEPT := ["statue"] ## to be looked at, and never on
## price: in kibble. feat: the achievement that gives it, instead. treats: the kibble that comes with it. tells: one line for the store. color: of the harness. trim: of its straps, when they are not black. spotted: what is said when she sees it. him: whether it is a he.
const LIST := {
	"noha": { "shelf": "breed", "price": 0, "name": "Noha", "tells": "Braco alemán. Una fuerza de la naturaleza.", "him": false },
	"loki": { "shelf": "breed", "feat": "unhurt", "name": "Loki", "tells": "Salchicha azul y fuego. Corto de patas, no de ganas.", "him": true },
	"orange": { "shelf": "harness", "price": 0, "name": "Arnés naranja", "tells": "El de siempre.", "color": "#e8560a" },
	"blue": { "shelf": "harness", "price": 800, "name": "Arnés azul", "tells": "Como el cielo del lago.", "color": "#1d62d0" },
	"green": { "shelf": "harness", "price": 800, "name": "Arnés verde", "tells": "Como los pinos.", "color": "#1f9440" },
	"pink": { "shelf": "harness", "price": 800, "name": "Arnés rosa", "tells": "Se ve de lejos.", "color": "#ea4f96" },
	"violet": { "shelf": "harness", "price": 800, "name": "Arnés violeta", "tells": "Como la noche en el parque.", "color": "#7438cc" },
	"lilac": { "shelf": "harness", "price": 800, "name": "Arnés lila", "tells": "Con correas moradas.", "color": "#c596dc", "trim": "#5a239f" },
	"sky": { "shelf": "harness", "price": 800, "name": "Arnés celeste", "tells": "Con correas azules.", "color": "#86bce6", "trim": "#1560c4" },
	"teal": { "shelf": "harness", "price": 800, "name": "Arnés turquesa", "tells": "Con correas verde lima.", "color": "#127f80", "trim": "#9be010" },
	"red": { "shelf": "harness", "price": 800, "name": "Arnés rojo", "tells": "Un clásico, con correas negras.", "color": "#cf1524" },
	"black": { "shelf": "harness", "price": 800, "name": "Arnés negro", "tells": "Con correas verde lima.", "color": "#1b1c21", "trim": "#b4e612" },
	"scarf": { "shelf": "clothes", "price": 2000, "name": "Pañuelo rojo", "tells": "Con lunares y nudo atrás." },
	"squirrel": { "shelf": "prey", "price": 0, "name": "Ardilla", "tells": "La de siempre.", "spotted": "¡Una ardilla!" },
	"fox": { "shelf": "prey", "price": 8000, "name": "Zorro", "tells": "Corre en lugar de la ardilla.", "spotted": "¡Un zorro!" },
	"gold_loki": { "shelf": "statue", "feat": "unhurt_gold", "treats": 1000, "name": "Loki de oro", "tells": "Por 1250 m sin perder vida en competitivo." },
}

## Those of a shelf, in order. sold: only what has a price.
static func on(shelf: String, sold := false) -> Array: return LIST.keys().filter(func(id: String) -> bool: return LIST[id].shelf == shelf and (price(id) > 0 or not sold))
## 0 for what is not sold.
static func price(id: String) -> int: return LIST[id].get("price", 0)
## The colour of the straps of a harness.
static func trim(id: String) -> String: return LIST[id].get("trim", "#15161a")
static func shelves(sold := false) -> Array: return SHELVES.keys().filter(func(s: String) -> bool: return not on(s, sold).is_empty())
## How what an achievement gives is won.
static func asks(id: String) -> String:
	var f: Dictionary = Feats.LIST[LIST[id].feat]
	var more := " Da %s croquetas." % Rewards.number(LIST[id].treats) if LIST[id].has("treats") else ""
	return "%s, %s.%s" % [f.tells, " o ".join(f.gives.keys().filter(func(m: String) -> bool: return id in f.gives[m]).map(func(m: String) -> String: return Feats.MODES[m])), more]
