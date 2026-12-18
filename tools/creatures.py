#!/usr/bin/env python3
"""Extrai blocos de estatística de ameaças das meias-páginas (pdftotext -layout recortado).
Saída: JSON com números/regras apenas (sem texto descritivo). Revisão manual depois."""
import re, json, sys, glob, os

ELEM = {'SANGUE':'blood','MORTE':'death','CONHECIMENTO':'knowledge','ENERGIA':'energy','MEDO':'fear'}
SIZE = {'MINÚSCULO':'tiny','MINUSCULO':'tiny','PEQUENO':'small','MÉDIO':'medium','MEDIO':'medium','GRANDE':'large','ENORME':'huge','COLOSSAL':'colossal'}
TYPE = {'CRIATURA':'creature','PESSOA':'person','ANIMAL':'animal'}
ACT = {'PADRÃO':'standard','MOVIMENTO':'movement','COMPLETA':'full','LIVRE':'free','REAÇÃO':'reaction'}
DMG = {'corte':'cuttingDamage','impacto':'impactDamage','perfuração':'piercingDamage','balístico':'ballisticDamage','sangue':'bloodDamage','morte':'deathDamage','conhecimento':'knowledgeDamage','energia':'energyDamage','medo':'fearDamage','fogo':'fireDamage','eletricidade':'eletricDamage','frio':'coldDamage','químico':'chemicalDamage','mental':'mentalDamage','químico':'chemicalDamage'}
DICE = r'([–-]?\d*)O\s*([+-–]\s*\d+)?'

def roll(s):
    m = re.match(r'\s*([–-]?)(\d*)O\s*(?:([+-–])\s*(\d+))?', s)
    if not m: return None
    d = int(m.group(2) or 1) * (-1 if m.group(1) else 1)
    m = type('M', (), {'group': lambda self, i, _m=m: _m.group(i + 1)})(); b = int(m.group(3) or 0) * (-1 if m.group(2) in ('-','–') else 1)
    return [d, b]

KEYWORDS = {'PRESENÇA PERTURBADORA','SENTIDOS','DEFESA','PONTOS DE VIDA','RESISTÊNCIAS','VULNERABILIDADES','ATRIBUTOS','PERÍCIAS','DESLOCAMENTO','AÇÕES','IMUNIDADES','ENIGMA DE MEDO','ENIGMA DO MEDO'}

def parse_block(lines, src):
    txt = '\n'.join(lines)
    flat = re.sub(r'\s+', ' ', txt)
    c = {'src': src}
    m = re.search(r'VD\s*(\d+)', flat); c['vd'] = int(m.group(1)) if m else None
    m = re.search(r'(CRIATURA|PESSOA|ANIMAL)\s+(MINÚSCULO|PEQUENO|MÉDIO|GRANDE|ENORME|COLOSSAL)', flat, re.I)
    if m: c['type'] = TYPE[m.group(1).upper()]; c['size'] = SIZE[m.group(2).upper()]
    head = flat[:flat.find(m.group(0))] if m else flat[:200]
    c['headElems'] = [ELEM[w] for w in re.findall(r'\b(SANGUE|MORTE|CONHECIMENTO|ENERGIA|MEDO)\b', head)]
    c['head'] = head.strip()[:120]
    m = re.search(r'PRESENÇA PERTURBADORA\s*DT\s*(\d+)\s+(\d+d\d+)\s*mental(?:\s+NEX\s*(\d+)%)?', flat)
    if m: c['presence'] = {'dt': int(m.group(1)), 'dmg': m.group(2), 'immuneNex': int(m.group(3) or 0)}
    m = re.search(r'PERCEPÇÃO\s+' + DICE, flat, re.I); c['perception'] = roll(m.group(0).split(None,1)[1]) if m else None
    m = re.search(r'INICIATIVA\s+' + DICE, flat, re.I); c['initiative'] = roll(m.group(0).split(None,1)[1]) if m else None
    m = re.search(r'Percepção\s+(às\s+cegas|no escuro|na penumbra)', flat); c['senses'] = m.group(1) if m else ''
    sens = []
    for k, key in [('às cegas','blindsight'),('escuro','darkvision'),('penumbra','lowLightVision'),('Faro','smell')]:
        if re.search(r'(Percepção|Visão)[^|.]{0,12}' + k, flat) or (k=='Faro' and re.search(r'\bFaro\b', flat)): sens.append(key)
    c['traits'] = sens
    m = re.search(r'DEFESA\s+(\d+)', flat); c['defense'] = int(m.group(1)) if m else None
    for k, key in [('FORTITUDE','resilience'),('REFLEXOS','reflexes'),('VONTADE','will')]:
        m = re.search(k + r'\s+' + DICE, flat, re.I); c[key] = roll(m.group(0).split(None,1)[1]) if m else None
    m = re.search(r'PONTOS DE VIDA\s+(\d+)', flat); c['hp'] = int(m.group(1)) if m else None
    m = re.search(r'RESISTÊNCIAS?\s+(.*?)(?=VULNERABILIDADES|ATRIBUTOS|AGI\s+-?\d|IMUNIDADES|PONTOS DE VIDA)', flat)
    c['resist'] = m.group(1).strip() if m else ''
    m = re.search(r'Resistência a\s+(.*?)(?=PONTOS DE VIDA|AGI\s+-?\d)', flat)
    if m and not c['resist']: c['resist'] = m.group(1).strip()
    m = re.search(r'IMUNIDADES?\s+(.*?)(?=VULNERABILIDADES|RESISTÊNCIAS|ATRIBUTOS|AGI\s+-?\d)', flat); c['immune'] = m.group(1).strip() if m else ''
    m = re.search(r'VULNERABILIDADES?\s+(.*?)(?=ATRIBUTOS|AGI\s+-?\d|RESISTÊNCIA)', flat); c['vuln'] = m.group(1).strip() if m else ''
    attrs = {}
    for k, key in [('AGI','dex'),('FOR','str'),('INT','int'),('PRE','pre'),('VIG','vit')]:
        m = re.search(r'\b' + k + r'\s+(-?\d+|—|-)\b', flat)
        attrs[key] = (int(m.group(1)) if m and re.match(r'-?\d+$', m.group(1)) else 0) if m else None
    c['attrs'] = attrs
    m = re.search(r'PERÍCIAS\s+(.*?)(?=DESLOCAMENTO|AÇÕES)', flat)
    sk = []
    if m:
        for n, d in re.findall(r'([A-Za-zÀ-ú ]+?)\s+(\d*O\s*(?:[+-]\s*\d+)?)\s*(?:,|$)', m.group(1)):
            sk.append([n.strip().title(), roll(d)])
    c['skills'] = sk
    m = re.search(r'DESLOCAMENTO\s+(.*?)(?=\s[A-ZÇÃÉÍÓÚÂÊÔÕ]{3,}\s[A-ZÇÃÉÍÓÚ]|$)', flat)
    c['speedRaw'] = m.group(1)[:60] if m else ''
    m = re.search(r'DESLOCAMENTO\s+(\d+)\s*m', flat); c['speed'] = int(m.group(1)) if m else None
    for k, key in [('voo','fly'),('escalada','climb'),('natação','swim'),('escavar','burrow')]:
        mm = re.search(r'(?:' + k + r')\s+(\d+)\s*m', c['speedRaw'], re.I)
        if mm: c[key] = int(mm.group(1))
    # habilidades e ações
    abil, acts = [], []
    i0 = next((i for i,l in enumerate(lines) if re.match(r'\s*DESLOCAMENTO', l)), 0)
    cur = None; prev = None; prev_cur = None
    for l in lines[i0+1:]:
        s = l.strip()
        if not s: continue
        ma = re.match(r'(PADRÃO|MOVIMENTO|COMPLETA|LIVRE|REAÇÃO)\s+(.+)$', s)
        if ma:
            cur = {'act': ACT[ma.group(1)], 'name': ma.group(2).strip().title(), 'attacks': []}; acts.append(cur); continue
        mw0 = re.match(r"(Corpo a corpo|À distância|A distância)(?:\s+x(\d+))?(?:\s+(CURTO|MÉDIO|LONGO|EXTREMO))?", s)
        if mw0 and prev and (cur or prev_cur):
            cur = cur or prev_cur
            cur['attacks'].append({'name': prev.title(), 'melee': mw0.group(1).startswith('Corpo'), 'n': int(mw0.group(2) or 1), 'range': (mw0.group(3) or '').lower()})
            if abil and abil[-1] == prev.title(): abil.pop()
            prev = None; continue
        prev = s if re.match(r"^[A-ZÀ-Ú'’\- ]{3,}$", s) else None
        prev_cur = cur if prev else None
        mw = re.match(r"([A-ZÀ-Ú0-9'’\- ]{3,}?)\s+(Corpo a corpo|À distância|A distância)(?:\s+x(\d+))?(?:\s+(CURTO|MÉDIO|LONGO|EXTREMO))?", s)
        if mw and cur is not None:
            cur['attacks'].append({'name': mw.group(1).strip().title(), 'melee': mw.group(2).startswith('Corpo'), 'n': int(mw.group(3) or 1), 'range': (mw.group(4) or '').lower()}); continue
        mt = re.search(r'Teste\s+(\d*O\s*(?:[+-]\s*\d+)?)(?:,\s*crítico\s*([\d/x]+))?', s, re.I)
        if mt and cur is not None and cur['attacks']:
            cur['attacks'][-1]['test'] = roll(mt.group(1))
            if mt.group(2): cur['attacks'][-1]['crit'] = mt.group(2)
        md = re.search(r'Dano\s+(\d+d\d+(?:\s*[+-]\s*\d+)?|\d+)\s+([a-zà-ú]+)(?:\s*\+\s*(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+([a-zà-ú]+))?', s, re.I)
        if md and cur is not None and cur['attacks']:
            cur['attacks'][-1]['damage'] = md.group(1).replace(' ', ''); cur['attacks'][-1]['dtype'] = DMG.get(md.group(2).lower(), md.group(2).lower())
            if md.group(3): cur['attacks'][-1]['extra'] = [md.group(3).replace(' ',''), DMG.get(md.group(4).lower(), md.group(4).lower())]
            continue
        if mt: continue
        mh = re.match(r"([A-ZÀ-Ú][A-ZÀ-Ú'’\-]+(?:\s+[A-ZÀ-Ú'’\-]+)*)(?:\s|$)", s)
        if mh and len(mh.group(1)) >= 4 and mh.group(1) not in KEYWORDS and not mh.group(1).startswith('AÇÕES') and mh.group(1) == mh.group(1).upper() and not re.match(r'(TESTE|DANO|CRIATURA|PESSOA)\b', mh.group(1)):
            if cur is None: abil.append(mh.group(1).title())
            else: cur = None; abil.append(mh.group(1).title())
    c['abilities'] = abil
    c['actions'] = acts
    c['riddle'] = bool(re.search(r'ENIGMA D[EO] MEDO', flat))
    return c

PUA = re.compile('[\ue000-\uf8ff]')
def norm(t):
    t = PUA.sub('  ', t)
    for a,b in [('MÉDIA','MÉDIO'),('MINÚSCULA','MINÚSCULO'),('PEQUENA','PEQUENO')]: t = t.replace(a,b)
    t = re.sub(r'(\d)\.(\d{3})\b', r'\1\2', t)
    return t

def blocks_lines(L):
    # cabeçalhos: linhas com VD + número (ou VD numa linha e número na próxima)
    heads = []
    for i, l in enumerate(L):
        if re.search(r'\bVD\s*\d+', l) or re.search(r'PESSOA\s+NÍVEL', l) or (re.search(r'\bVD\s*$', l) and i+1 < len(L) and re.match(r'\s*\d+', L[i+1])):
            heads.append(i)
    out = []
    for j, h in enumerate(heads):
        start = h
        # sobe até 6 linhas para pegar o nome
        k = h
        while k > 0 and h - k < 6 and L[k-1].strip() and not re.search(r'[a-z]{4,}', L[k-1]): k -= 1
        start = k
        end = heads[j+1] - 6 if j+1 < len(heads) else len(L)
        if j+1 < len(heads):
            kk = heads[j+1]
            while kk > 0 and heads[j+1]-kk < 6 and L[kk-1].strip() and not re.search(r'[a-z]{4,}', L[kk-1]): kk -= 1
            end = kk
        seg = L[start:end]
        if any('PONTOS DE VIDA' in x for x in seg):
            out.append(seg)
    return out

SKIP = {'regras-33','regras-37','regras-41','sah-31','sah-111','sah-112','sah-113','sah-132','sah-133'}
EXTRA = {'regras-286': ['regras-287']}
res = []
d = sys.argv[1]
pages = sorted({os.path.basename(f)[:-6] for f in glob.glob(d + '/*-L.txt')}, key=lambda x: (x.split('-')[0], int(x.split('-')[1])))
rd = lambda n: norm(open(f'{d}/{n}.txt').read()).split('\n')
for pg in pages:
    if pg in SKIP: continue
    L, R = rd(pg + '-L'), rd(pg + '-R')
    full = L + R
    n = sum('PONTOS DE VIDA' in x for x in full)
    if pg == 'sah-160':
        cut = next(i for i,x in enumerate(R) if x.strip().startswith('INVESTIGADOR'))
        res.append(parse_block(L + R[:cut], pg))
        nxt = rd('sah-161-L'); end = next(i for i,x in enumerate(nxt) if x.strip().startswith('MÉDICO'))
        res.append(parse_block(R[cut:] + nxt[:end], 'sah-160-R'))
        continue
    if pg == 'sah-161':
        L = L[next(i for i,x in enumerate(L) if x.strip().startswith('MÉDICO')):]
    if n == 1:
        seg = L + R
        for e in EXTRA.get(pg, []):
            seg += rd(e + '-L') + rd(e + '-R')
        res.append(parse_block(seg, pg))
    else:
        for side, H in (('L', L), ('R', R)):
            for seg in blocks_lines(H):
                res.append(parse_block(seg, pg + '-' + side))
json.dump(res, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
print(len(res))
