#!/usr/bin/env python3
"""creatures-raw.json + creature-meta.json -> scripts/data/threats.mjs (só números e nomes)."""
import json, re, sys, unicodedata
raw = json.load(open(sys.argv[1])); meta = json.load(open(sys.argv[2])); out = sys.argv[3]
DMGW = {'balístico':'ballisticDamage','balística':'ballisticDamage','corte':'cuttingDamage','impacto':'impactDamage','perfuração':'piercingDamage','sangue':'bloodDamage','morte':'deathDamage','conhecimento':'knowledgeDamage','energia':'energyDamage','fogo':'fireDamage','eletricidade':'eletricDamage','frio':'coldDamage','químico':'chemicalDamage','mental':'mentalDamage','medo':'fearDamage'}
PHYS = ['ballisticDamage','cuttingDamage','impactDamage','piercingDamage']
def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')
def dmgkeys(txt):
    t = txt.lower(); ks = []
    if re.search(r'\bdano\b(?! e efeitos de)', t) and not re.search(r'dano (de|e) ', t): ks.append('all')
    if 'físico' in t or 'fisico' in t: ks += PHYS
    for w,k in DMGW.items():
        if re.search(r'\b' + w + r'\b', t) and k not in ks: ks.append(k)
    return ks
def resist(txt):
    r = {}
    for grp, n in re.findall(r'([A-Za-zÀ-ú ,]+?)\s+(\d+)', txt.replace(' e ', ', ')):
        for k in dmgkeys(grp): 
            if k != 'all': r[k] = int(n)
    return r
SMALL = {'De','Da','Do','Das','Dos','E','A','O','Em','Na','No','Nas','Nos','Pelo','Pela','Pelos','Pelas','Para','Por','Ao','À','Às','Com','Um','Uma'}
def tc(n):
    w = n.split(' ')
    return ' '.join([w[0]] + [x.lower() if x in SMALL else x for x in w[1:]])
seen = {}
res = []
for c in raw:
    k = c['src']; seen[k] = seen.get(k, -1) + 1
    m = meta.get(f"{k}#{seen[k]}") or meta.get(k)
    if not m: print('sem meta', k, c['head'][:40]); continue
    book, pg = k.split('-')[0], int(k.split('-')[1])
    page = pg - 8 if book == 'regras' else pg - 1
    attrs = dict(c['attrs']); attrs.update(m.get('attrs', {}))
    attrs = {a: (v if v is not None else 0) for a, v in attrs.items()}
    name = m['name']
    abil = []
    for a in c['abilities']:
        a = re.sub(r'\s{2,}.*$', '', a).strip(); a = re.sub(r'\s+O$', '', a)
        if not a or slug(a) in slug(name) or len(a) < 4 or re.search(r'\b(Vd|Criatura|Animal)\b', a): continue
        if a in ('Movimento','De Lodo','Esqueleto','Enigma') : continue
        a = tc(a)
        if a not in abil: abil.append(a)
    if k == 'sah-193': abil = []
    acts = []
    for a in c['actions']:
        atks = []
        for t in a['attacks']:
            if 'test' not in t: continue
            if 'damage' not in t:
                if name == 'Chefe de Polícia' and t['name'] == 'Espingarda': t['damage'], t['dtype'] = '4d6+12', 'ballisticDamage'
                else: continue
            t['name'] = tc(t['name']); atks.append({kk: t[kk] for kk in ('name','melee','n','range','test','crit','damage','dtype','extra') if kk in t and t[kk] not in ('', None)})
        acts.append({'act': a['act'], 'name': tc(a['name']), 'attacks': atks})
    imm = c.get('immune','')
    vuln = c.get('vuln','')
    d = {
      'id': slug(name), 'name': name, 'book': 'LR' if book == 'regras' else 'SaH', 'page': page,
      'vd': m.get('vd', c['vd'] if c['vd'] is not None else 0), 'type': m.get('type', c.get('type','creature')), 'size': m.get('size', c.get('size','medium')),
      'elements': m.get('el', []), 'presence': c.get('presence'), 'defense': m.get('defense', c['defense'] or 0), 'hp': m.get('hp', c['hp']),
      'attrs': attrs, 'perception': c['perception'], 'initiative': c['initiative'],
      'saves': {'resilience': c['resilience'], 'reflexes': c['reflexes'], 'will': c['will']},
      'skills': c['skills'], 'speed': c['speed'] or 0,
      'move': {kk: c[kk] for kk in ('fly','climb','swim','burrow') if c.get(kk)},
      'resist': resist(c['resist']), 'immune': dmgkeys(imm) if imm else [], 'immuneText': imm, 'immuneConditions': 'condiç' in imm.lower(),
      'vuln': [x for x in dmgkeys(vuln) if x != 'all'], 'senses': c['traits'],
      'abilities': abil, 'actions': acts, 'riddle': c['riddle'],
    }
    for f in ('boss','relic','adventure'):
        if m.get(f): d[f] = True
    if d['presence'] is None: del d['presence']
    res.append(d)
res.sort(key=lambda x: (x['type'] != 'creature', x['vd'], x['name']))
js = "// Gerado por tools/build-threats.py a partir dos livros (só números, nomes e páginas; sem texto descritivo).\n"
js += "// Dados: [dados, bônus] = XO+B. Use o livro para o texto das habilidades.\n"
js += "export const THREATS = " + json.dumps(res, ensure_ascii=False, indent=0).replace('\n','') + ";\n"
js = js.replace('}, {', '},\n{')
open(out, 'w').write(js)
print(len(res), 'ameaças;', sum(1 for r in res if r['type']=='creature'), 'criaturas')
