import json, re, sys
sys.path.insert(0, '.')
import rituals as R

def pages(path):
    txt = open(path, encoding='utf8').read()
    out = {}
    for m in re.finditer(r"=== PAG (\d+) ===\n(.*?)(?==== PAG|\Z)", txt, re.S):
        out[int(m.group(1))] = m.group(2)
    return out

def find_page(pgs, name, start_pdf, offset):
    key = name.upper()
    for p in sorted(pgs):
        if p < start_pdf: continue
        lines = [l.strip().upper() for l in pgs[p].split('\n')]
        if key in lines:
            return p - offset
    return None

cols_l = open('/home/user/livros/cols/regras.txt', encoding='utf8').read().split('\n')
liv = R.parse(cols_l[13209:15400], 'Livro de Regras')
raw = open('/home/user/livros/sah-raw.txt', encoding='utf8').read().split('\n')
a = [i for i, l in enumerate(raw) if l.startswith('RITUAIS DE SANGUE')][-1]
b = [i for i, l in enumerate(raw) if l.startswith('MILAGRE IONIZANTE')][0] + 60
sah = R.parse(raw[a:b], 'Sobrevivendo ao Horror')
pl, ps = pages('/home/user/livros/cols/regras.txt'), pages('/home/user/livros/cols/sah.txt')
# deslocamento entre página do PDF e número impresso
off_l = 132 - 124
# SAH: descobre pelo número impresso na página onde aparece "RITUAIS DE SANGUE"
off_s = None
for p in sorted(ps):
    if 'RITUAIS DE SANGUE' in ps[p]:
        nums = [int(x) for x in re.findall(r"^\s*(\d{1,3})\s*$", ps[p], re.M)]
        if nums: off_s = p - nums[0]
        break
print('offsets', off_l, off_s, file=sys.stderr)
out = []
for r in liv:
    r['page'] = find_page(pl, r['name'], 130, off_l)
    out.append(r)
for r in sah:
    r['page'] = find_page(ps, r['name'], 40, off_s or 0)
    out.append(r)
# limpeza final
for r in out:
    for k in ['execution', 'range', 'target', 'area', 'duration', 'resistance']:
        r[k] = re.sub(r"\s+", " ", r[k]).strip(" ,;")
    r['duration'] = r['duration'].replace('instantânea/ veja texto', 'instantânea (veja texto)')
    if r['name'] == 'Dissipar Ritual' and r['target'] == 'ou': r['target'] = 'veja texto'
    r['sustained'] = 'sustentada' in r['duration']
json.dump(out, open(sys.argv[1], 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(len(out), sum(1 for r in out if r['page'] is None), 'sem página', file=sys.stderr)
