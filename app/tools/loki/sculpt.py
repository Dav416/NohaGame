"""Joins the sculpting tools of the prototype with the shape of Loki (shape.mjs) and his coat (coat.py). See loki.sh, which runs every step."""
import os
import sys

FROM, TO = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def write(path, text):
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


t = read(FROM + '/bake.mjs')
t = t[:t.index('function bakeModels()')]
for a, b in [("import { addLightModels } from './lod.mjs';\n", ''), ("import { pack } from './pack.mjs';\n", "import { smallNormals, smallWeights } from './pack.mjs';\n"), ('noha_uv.json', 'loki_uv.json'), ('const BUDGET = {', 'const BUDGET = { lokiBody: 12000, lokiHead: 9500, lokiJaw: 1400, lokiStrap: 3000, lokiVest: 3400, lokiMouth: 400, lokiNose: 1100,')]:
    assert t.count(a) == 1, a
    t = t.replace(a, b)
write(TO + '/bake.mjs', t + read(HERE + '/shape.mjs'))

t = read(FROM + '/noha.py')
i, j = t.index('# ---------- which way the hair lies'), t.index('# ---------- meshes')
t = t[:i] + read(HERE + '/coat.py') + '\n\n' + t[j:]
for a, b in [('"noha_', '"loki_'), ('"dog', '"loki'), ('0.45 + 0.55 * smooth(0.06, 0.45, root[:, 1])', '0.55 + 0.45 * smooth(0.03, 0.24, root[:, 1])'), ('[0.030, 0.015, 0.011]', '[0.012, 0.011, 0.012]')]:
    assert a in t, a
    t = t.replace(a, b)
write(TO + '/loki.py', t)
