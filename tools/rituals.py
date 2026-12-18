import re, json, sys
EL = "CONHECIMENTO|ENERGIA|MORTE|SANGUE|MEDO"
ELMAP = {"CONHECIMENTO": "knowledge", "ENERGIA": "energy", "MORTE": "death", "SANGUE": "blood", "MEDO": "fear"}

def clean(lines):
    out = []
    for l in lines:
        s = l.rstrip()
        if s.startswith("=== PAG") or s.startswith("--- col2") or "@" in s or re.fullmatch(r"\s*\d{1,3}\s*", s):
            continue
        out.append(s)
    return out

def parse(lines, source):
    L = clean(lines)
    heads = []
    for i in range(1, len(L)):
        if re.fullmatch(rf"\s*(({EL})\s+\d\s*)+", L[i]) and L[i-1].strip() and len(L[i-1]) < 40:
            heads.append(i - 1)
    res = []
    for k, h in enumerate(heads):
        end = heads[k + 1] if k + 1 < len(heads) else min(h + 60, len(L))
        name = L[h].strip()
        name = re.sub(r"([a-zà-ú])([A-ZÀ-Ú])", r"\1 \2", name)
        if name.isupper():
            name = " ".join(w.capitalize() if len(w) > 2 or j == 0 else w.lower() for j, w in enumerate(name.split()))
        els = re.findall(rf"({EL})\s+(\d)", L[h + 1])
        body = L[h + 2:end]
        # junta palavras quebradas com hífen (soft hyphen ou "-") no fim da linha
        joined = []
        for x in body:
            x = x.strip()
            if joined and re.search(r"[\u00ad-]$", joined[-1]) and x[:1].islower():
                joined[-1] = re.sub(r"[\u00ad-]$", "", joined[-1]) + x
            else:
                joined.append(x)
        body = [x.replace("\u00ad", "") for x in joined]
        block = " ".join(body)
        fields = {}
        LABELS = ["Execução", "Alcance", "Alvos?", "Área", "Efeito", "Duração", "Resistência"]
        head_lines = []
        for x in body:
            if not x:
                if head_lines: break
                continue
            if re.match(r"(Execução|Alcance|Alvos?|Área|Efeito|Duração|Resistência)\b", x) or (head_lines and x[:1].islower() and len(head_lines) < 8):
                head_lines.append(x)
            elif head_lines:
                break
        head = " ".join(head_lines)
        for part in re.split(r";|\s(?=(?:Execução|Alcance|Alvos?|Área|Efeito|Duração|Resistência)[: ])", head):
            m = re.match(r"\s*(Execução|Alcance|Alvos?|Área|Efeito|Duração|Resistência):?\s+(.*)", part)
            if m:
                k = {"Alvos": "Alvo"}.get(m.group(1), m.group(1))
                fields[k] = m.group(2).strip(" .;")
        def field(label):
            v = fields.get(label, "")
            return re.sub(r"^ação ", "", v)
        def form(label):
            m = re.search(rf"{label} \(\+(\d+) PE\)", block)
            if not m:
                return None
            tail = block[m.end(): m.end() + 400]
            nxt = re.search(r"(Discente|Verdadeiro) \(\+", tail)
            if nxt: tail = tail[: nxt.start()]
            r = re.search(r"Requer (\d)º círculo", tail)
            return {"extra": int(m.group(1)), "requires": int(r.group(1)) if r else None, "affinity": "afinidade" in tail}
        res.append({
            "name": name,
            "elements": [ELMAP[e] for e, _ in els],
            "circle": int(els[0][1]) if els else None,
            "execution": field("Execução"),
            "range": field("Alcance"),
            "target": field("Alvo"),
            "area": field("Área") or field("Efeito"),
            "duration": field("Duração"),
            "resistance": field("Resistência"),
            "student": form("Discente"),
            "true": form("Verdadeiro"),
            "source": source,
        })
    return res

if __name__ == "__main__":
    out = []
    for path, start, stop, src in [("/home/user/livros/cols/regras.txt", 13209, 15400, "Livro de Regras"), ("/home/user/livros/cols/sah.txt", 4526, 6200, "Sobrevivendo ao Horror")]:
        lines = open(path, encoding="utf8").read().split("\n")[start:stop]
        out += parse(lines, src)
    json.dump(out, open(sys.argv[1], "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(len(out))
