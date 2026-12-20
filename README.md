# Paranormal-Order-New-Era

Um módulo feito de fã para fã, sem fins lucrativos, para Foundry VTT, com a função de trazer aprimoramentos visuais e mecânicos para o sistema de Ordem Paranormal 1.

No Foundry o módulo aparece como **Ordem Paranormal: Dossiê** (id `op-dossie`). Ele funciona por cima do [sistema Ordem Paranormal](https://foundryvtt.com/packages/ordemparanormal), sem alterar os arquivos dele.

## Instalação

No Foundry, em **Módulos Complementares → Instalar Módulo**, cole no campo *URL do Manifesto*:

```
https://github.com/Chacal0902/Paranormal-Order-New-Era/releases/latest/download/module.json
```

Requisitos: Foundry VTT 13 ou 14 e o sistema Ordem Paranormal 8.0 ou mais novo. Recomendado: Argon - Combat HUD (CORE).

## O que traz

- Fichas como documentos da Ordo: Ficha de Agente em papel envelhecido (carimbo, foto com clipe, máquina de escrever) e Dossiê de Criatura escuro, na cor do elemento, com modos Indivíduo Hostil e Aliado.
- Gasto automático de PE/PD em habilidades e rituais, com limite por rodada.
- As 39 condições do livro no token, com penalidades em testes, ataques, Defesa e deslocamento.
- Grimório com os 98 rituais do Livro de Regras e do Sobrevivendo ao Horror.
- Bestiário com 96 ameaças dos dois livros, Presença Perturbadora e calculadora de encontro.
- Fluxo de automação no estilo MidiQOL/DAE: dano rolado e aplicado sozinho ao acertar, rituais com testes de resistência dos alvos contra a DT, metade/anula, condições, áreas desenhadas no mapa, efeitos passados aos alvos, ritual sustentado, macros por etapa e Desfazer.
- Motor de efeitos (RD, imunidade, vulnerabilidade, bônus de ataque/dano/crítico, durações especiais).
- Oficina com as modificações e maldições de itens do livro.
- Interlúdio completo e adaptador do Argon Combat HUD feito para Ordem Paranormal.
- Criação de agentes e ameaças no estilo do C.R.I.S., Escudo do Mestre e Quadro Investigativo sincronizado (fios, lupa, lanterna, luz negra, maleta com senha).
- Suplemento de fã Terror Medieval: 30 criaturas, rituais, trilhas, origens, Arsenal e regras de luz, Portas da Morte, Combate Brutal, Estresse, acampamento e gerador de missões.

Detalhes em [GUIA.md](GUIA.md) e novidades em [CHANGELOG.md](CHANGELOG.md).

## Desenvolvimento

- Testes: `node --test tests/*.test.mjs`
- Simulações no navegador (Playwright): `node tests/preview/v04.cjs /tmp/prints`
- Gerar os textos de idioma: `node tools/gen-lang.mjs`
- Pacote da release: um zip `op-dossie.zip` com `module.json` na raiz, mais `scripts`, `templates`, `styles`, `lang`. Anexe o zip e o `module.json` a uma release com tag `vX.Y.Z` (v minúsculo, igual ao campo `download`).

## Créditos

Ordem Paranormal é criação de Rafael Lange (Cellbit), publicada pela Jambô Editora. O sistema para Foundry VTT é de SouOWendel. Terror Medieval é um suplemento de fã (OPRPG Toca dos Monstros). Este módulo não é oficial e não contém o texto dos livros nem do suplemento, só números, nomes e referências de página; consulte os livros para as descrições.
