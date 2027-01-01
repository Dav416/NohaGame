"""How Godot has to import each picture, so that shaders read the same as in the prototype. Run it after the first import, and import again. With names, only those: import_settings.py loki_normal"""
import glob, os, re, sys

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
HALF = {'path_normal': 768, 'path_rough': 768, 'bark_normal': 512, 'noha_normal': 1024, 'loki_normal': 1024}  # relief at half its size, as phones had it
PREMULTIPLIED = {'valley', 'winter', 'lake', 'hills', 'clouds', 'city', 'pines', 'autumn', 'spring', 'rocks', 'village'}
SMOOTH = {'valley', 'winter', 'lake', 'hills', 'clouds', 'city', 'sky'}  # always seen at about their own size
for path in glob.glob(HERE + '/*.import') + glob.glob(HERE + '/ui/*.import'):
    name, ui = os.path.basename(path).split('.')[0], os.sep + 'ui' + os.sep in path
    if name == 'rigs' or sys.argv[1:] and name not in sys.argv[1:]: continue
    want = {'compress/mode': 0, 'mipmaps/generate': name not in SMOOTH, 'process/fix_alpha_border': ui, 'process/premult_alpha': name in PREMULTIPLIED, 'process/size_limit': HALF.get(name, 0), 'detect_3d/compress_to': 0}
    text = open(path, encoding='utf-8').read()
    for key, value in want.items(): text = re.sub(re.escape(key) + '=.*', f'{key}={str(value).lower()}', text)
    open(path, 'w', encoding='utf-8').write(text)

# Sounds whole: the compression of Godot takes 3 dB from noise, and half of these are noise
for path in glob.glob(HERE + '/sounds/*.import') if not sys.argv[1:] else []:
    text = open(path, encoding='utf-8').read()
    open(path, 'w', encoding='utf-8').write(re.sub('compress/mode=.*', 'compress/mode=0', text))
