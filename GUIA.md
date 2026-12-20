# Ordem Paranormal: Dossiê — Guia (v0.6.0)

Módulo de melhorias para o sistema **Ordem Paranormal** (de SouOWendel) no Foundry VTT.
Funciona por cima do sistema, sem alterar os arquivos dele. Requer Foundry 13 ou 14 e o sistema 8.0+.

## O que vem nesta versão

### Fichas como documentos da Ordo (novo na 0.6)
- **Ficha de Agente:** abre sozinha nos agentes (se ainda abrir a do sistema, clique em *Ficha* no topo da janela e escolha "Dossiê (Ordem Paranormal)" como padrão). Clique na foto para trocar o retrato.
- **Dossiê de Criatura:** ficha padrão das ameaças. O botão abaixo do carimbo troca o documento: Criatura → Indivíduo Hostil → Aliado. Ameaças com token amistoso já abrem como Aliado.
- **Arte opcional (privada):** instale o pacote `op-dossie-arquivos` (veja o LEIA-ME dele) para usar os papéis, o logo da Ordo, o clipe, a fita e os sigilos do Arquivos Confidenciais. Sem ele, as fichas usam texturas próprias.
- Em computador fraco, desligue *Texturas nas fichas* nas configurações do módulo.

### Fluxo de automação (novo na 0.5)
O MidiQOL e o DAE só funcionam em D&D 5e, então o Dossiê faz o mesmo papel em Ordem Paranormal:
- **Ataques:** marque o alvo (T) e ataque. Acertou, o dano é rolado sozinho (crítico incluso) e o mestre aplica com RD, Bloqueio, imunidade, vulnerabilidade e PV temporários. Se o alvo é agente com reação disponível, o dano espera ele escolher Esquiva/Bloqueio/Contra-ataque.
- **Rituais:** ao conjurar, o Dossiê pega os alvos marcados (ou desenha a área no mapa: clique para colocar, Esc cancela), pede o teste de resistência a cada jogador dono do alvo (com tempo limite; depois o mestre rola), rola o dano uma vez, aplica metade/anula, condições com duração em rodadas, cura, PV temporários e efeitos. 44 rituais já vêm prontos, inclusive as formas Discente e Verdadeira.
- **Card-resumo** no chat com teste, dano e efeitos de cada alvo, e o botão **Desfazer** (só o mestre vê).
- **Modo Assistido:** tudo é rolado e mostrado, mas só vale quando o mestre clica em **Aplicar nos alvos**.
- **Automação caseira:** botão **Automação** no cabeçalho da ficha de ritual ou habilidade: fórmula (aceita `@attributes.pre.value`), tipo, cura, PV temporários, resistência, condição, área e macros.
- **Efeitos nos alvos (DAE):** na aba Efeitos de um item, cada efeito tem "Aplicar em": alvos atingidos, alvos que falharem ou o usuário. Valores com @ usam os dados de quem usou. A chave `macro.execute` com o valor `NomeDaMacro arg1` roda a macro com `args[0]` = "on" ao entrar e "off" ao sair.
- **Sustentado:** efeitos e área do ritual sustentado somem quando você para de sustentar.
- **Macros por etapa:** `postApply|Minha Macro; cast|Outra`. A macro recebe `actor`, `item`, `token`, `stage` e `workflow`; devolver `false` em preAttack ou cast cancela.

### Terror Medieval (novo na 0.4)
Suporte ao suplemento de fã **Terror Medieval** (OPRPG Toca dos Monstros). Liga em *Configurar Mundo → Módulos → Terror Medieval*; cada regra tem o seu interruptor. O módulo traz só números, nomes, páginas e resumos curtos: o texto completo, as artes e as músicas são do suplemento.
- **30 criaturas** no Bestiário (filtro "Terror Medieval"), com ataques, resistências, Presença Perturbadora, fases, loot, PE e Enigma de Medo quando o suplemento tem. Variações ficam ligadas à criatura base.
- **10 rituais** novos no Grimório, **10 trilhas**, **10 origens** e **10 fichas prontas** (NEX 65%).
- **Luz contra Escuridão:** HUD no topo da tela com o nível de luz da cena (automático pela escuridão da cena ou escolhido pelo mestre). Penalidades e Estresse para agentes, bônus para criaturas, Presença mais forte no escuro.
- **Portas da Morte:** a 0 PV o agente fica de pé (Enjoado, Alquebrado); cada dano pede Vigor com DT 10 +2 por teste, e qualquer cura encerra. Opcional para ameaças.
- **Combate Brutal:** escolha no HUD a região mirada (cabeça, tronco, barriga, braços, pernas). O dano gera lesões com condições, tabela d10 e botão "Lesão tratada". Sem mira, o mestre recebe um card para escolher a região.
- **Estresse no lugar da Sanidade:** perder SAN vira Estresse. Na metade, aviso; no limite, Teste da Mente (Aflição ou Virtude); no dobro, ataque cardíaco. Selo de Estresse na ficha.
- **Acampamento:** provisões, refeições, pontos de ação, ações de classe e trilha, Encorajamento e chance de emboscada.
- **Gerador de áreas e missões:** região, terreno, clima, ameaças pelo NEX do grupo, perigos e recompensas pelas tabelas; as 3 missões prontas sorteiam e posicionam as ameaças.
- **Arsenal Medieval:** itens, artefatos, 28 talismãs (limite de 1, ou 2 a partir de NEX 50%, efeito só quando equipado), armas de trilha, itens manuais e poderes coletivos, com busca.
- **Tormentos** (vampiro, lobisomem, fada, fantasma) por estágio de NEX e **patentes medievais** (Novato a Campeão).

### Criação no estilo do C.R.I.S. (novo na 0.4)
- **Criar Agente** (botão no diretório de Atores ou `/agente`): Atributos → Origem → Classe → Toques Finais, com prévia ao vivo de PV, PE, SAN, Defesa e perícias. Lê as origens, classes e trilhas dos compêndios do sistema (Livro de Regras, Sobrevivendo ao Horror, Arquivos Secretos) e do Terror Medieval. Confere pontos de atributo, perícias repetidas (vira uma livre) e quantidade de perícias livres. Cria a ficha com os itens de classe, origem e trilha.
- **Criar Ameaça** (mestre, `/ameaca`): formulário com botão **Sugerir** que preenche PV, Defesa, testes, Presença e ataque pela mediana das ameaças dos livros para o VD escolhido. Ações, habilidades, perícias, resistências, sentidos e Enigma de Medo, com ficha de prévia. Dá para partir de qualquer ameaça do bestiário e editar depois (botão no cabeçalho da ficha).
- **Escudo do Mestre** (`/escudo`): abas Agentes (barras e ajuste rápido de PV/SAN/PE, condições, Estresse), Combate (iniciativa, próximo turno, adicionar tokens, derrotado), Investigação (quadros e pistas com DT), Relatórios (vira diário e dá pontos de prestígio aos agentes), Dados (rolagens salvas, só para o mestre ou públicas) e Anotações (Geral, Futuras, Anteriores).

### Quadro Investigativo (novo na 0.4)
Inspirado no quadro da Hips & Hops. Botão no diretório de Atores e no de Diários, ou `/quadro`. Cada quadro é um diário da pasta "Quadros Investigativos".
- Notas, pistas, fotos (link, arquivo arrastado ou envio pelo Foundry) e documentos do Foundry arrastados (ator, diário, item), que abrem com clique duplo.
- Ferramentas: mover (V), fio (C) com cores, fita (T), marcador (M), lupa (L), lanterna (K) e luz negra (B), que revela a "tinta invisível". Girar, redimensionar, duplicar (Ctrl+D), apagar (Del), desfazer do mestre (Ctrl+Z), enquadrar (0), minimapa (Shift+M), zoom na roda do mouse.
- Superfícies (cortiça, madeira, feltro, escuro) e iluminação (normal, sala escura, transparente).
- **Maleta com senha:** o mestre define a senha e a dica; o conteúdo só aparece para os jogadores quando alguém acerta.
- Cards escondidos dos jogadores. O mestre decide se os jogadores podem editar.
- Tudo sincroniza na hora entre os jogadores; quem grava é o mestre. Exporta e importa em JSON.

### Integrações (novo na 0.4)
- **Sequencer + JB2A** (opcionais): animações nas Portas da Morte, lesões e Teste da Mente.
- **Paranormal Toolkit** e **Paranormal FX**: convivem com o Dossiê; com o FX ativo, o Dossiê deixa as animações para ele.
- Ganchos para outros módulos e macros: `opDossie.deathDoor`, `opDossie.lesion`, `opDossie.mindTest`, `opDossie.boardUnlock`.

### Ficha nova de Agente ("Dossiê")
- Cabeçalho de arquivo da Ordem: retrato com carimbo, nome, Origem/Classe/Trilha (clique para abrir; vazio abre o compêndio).
- Barras de PV, SAN e PE (ou PD na regra sem Sanidade) com botões − e + ao passar o mouse (Shift = de 5 em 5).
- Anel de NEX, limite de PE por rodada (quanto ainda dá para gastar), Defesa, Esquiva, Deslocamento, DT de ritual e Carga sempre à vista.
- Aba **Agente**: os 5 atributos no círculo (clique na sigla para testar) e as perícias em duas colunas com cor por grau (T, V, E), atributo e quantidade de d20, total e modificador. Filtro "Só treinadas".
- Aba **Combate**: Defesa, Esquiva, Bloqueio, armas com botão Atacar e painel completo de condições.
- Aba **Habilidades**: poderes agrupados (classe, trilha, origem, gerais, paranormais) com custo e botão Usar.
- Aba **Rituais**: agrupados por círculo, com a cor do elemento (Sangue, Morte, Conhecimento, Energia, Medo) e botão Conjurar.
- Aba **Inventário**: barra de carga, patente, limites por categoria, quantidade e equipado direto na lista.
- Abas Dossiê (biografia) e Efeitos continuam as do sistema.
- A ficha do sistema continua disponível: troque no botão de configurar ficha do ator.

### Grimório e rituais dos livros (novo na 0.2)
- Botão **Grimório** na aba Rituais: 98 rituais do Livro de Regras e do Sobrevivendo ao Horror, com busca por nome, círculo e elemento. Marque e clique em "Adicionar à ficha": o ritual entra com círculo, elemento, execução, alcance, alvo, duração, resistência, formas e a página do livro. O efeito em si não vem junto (é texto do livro): copie do livro para a descrição se quiser.
- **Conjurar** usa os custos exatos do livro (ex.: Zerar Entropia Verdadeiro +11 PE). Para ocultistas, bloqueia formas que exigem um círculo acima do NEX (2º em 25%, 3º em 55%, 4º em 85%) ou afinidade que o agente não tem.
- **Condição de conjuração**: proteção leve marca "ruim" (Vontade DT 15 + custo) e pesada marca "terrível" (DT 20 + custo); o card traz o botão de rolar Vontade.
- **Sustentados**: ao conjurar, o ritual fica marcado; no início de cada turno aparece Manter (1 PE) ou Encerrar.
- **Afinidade**: escolha o elemento na aba Rituais. Com um alvo marcado, o card avisa se o elemento do ritual oprime o da criatura (−2d20 na resistência) ou é o mesmo (+2d20).

### Bestiário dos livros (novo na 0.3)
- **96 ameaças** do Livro de Regras (65) e do Sobrevivendo ao Horror (31): 62 criaturas paranormais, 21 pessoas (cultistas, agentes, policiais etc.), 13 animais, incluindo os chefes de VD 400.
- Botão **Bestiário** no diretório de Atores (só mestre) ou `api.bestiary()`. Filtros por nome, elemento, tipo e livro.
- Cada ficha vem pronta no tipo Ameaça do sistema: VD, tamanho (e token no tamanho certo), elementos, Defesa, PV, atributos, Percepção, Iniciativa, Fortitude/Reflexos/Vontade, perícias extras, deslocamento, resistências, imunidades e vulnerabilidades por tipo de dano, sentidos (faro, visão no escuro, percepção às cegas, incorpóreo, cura acelerada), Presença Perturbadora e o enigma do medo.
- Ataques viram armas da ficha com teste, dano, tipo, crítico, número de ataques e dano extra (ex.: +1d6 Sangue). Habilidades e ações viram itens de habilidade com nome e execução. O texto das habilidades não vem (é do livro): a ficha mostra a página para consultar.
- Os dados de teste seguem o livro mesmo quando não batem com o atributo (ex.: Percepção 3d20+5 com Presença 2).
- **Importar**, **Colocar na cena** (cria o ator e os tokens no centro da tela) ou **Gerar compêndio** (pacote "Bestiário (Dossiê)" no mundo).
- **Calculadora de encontro**: informe os NEX do grupo e marque as ameaças. Mostra a soma de VD contra a soma de NEX e a dificuldade (fácil, equilibrado, difícil, mortal).

### Presença Perturbadora e painel de ameaça (novo na 0.3)
- Na ficha de Ameaça aparece um painel com VD, elementos, página do livro, chefe, perícias extras clicáveis, deslocamentos especiais e condições a que é imune.
- Botão **Presença**: manda no chat o card com a DT, o botão de Vontade para cada jogador e o botão de aplicar o dano mental (em SAN, ou em PD na regra sem Sanidade), respeitando "imune com NEX X%".
- Opcional: postar a Presença automaticamente ao começar o combate.

### Motor de automação no lugar do MidiQOL e do DAE (novo na 0.3)
O MidiQOL e o DAE só ativam em mundos de D&D 5e (o próprio manifesto deles trava o sistema), então eles não carregam num mundo de Ordem Paranormal. O Dossiê traz o equivalente, feito para as regras de OP:
- **Chaves de efeito** (128) para usar em Efeitos Ativos, todas com o prefixo `flags.op-dossie.`. A janela de efeito mostra a lista ao digitar a chave. Exemplos:
  - `dice.all`, `dice.<perícia>`, `dice.attr.<atributo>`: +/− d20 nos testes.
  - `bonus.all`, `bonus.<perícia>`: bônus fixo.
  - `attack.bonus`, `attack.dice`, `attack.melee`, `attack.ranged`: ataques.
  - `damage.bonus`, `damage.dice`, `damage.formula` (ex.: `1d6[blood]`): dano extra.
  - `crit.margin`, `crit.mult`: margem e multiplicador de crítico.
  - `rd.all`, `rd.physical`, `rd.<tipo>`; `immune.<tipo>`; `vulnerable.<tipo>`: resistência a dano, inclusive para Agentes (o sistema não tem).
  - `cost.ritual`, `cost.ability`, `dt.ritual`, `defense`, `speed`, `pv`, `san`, `pe`, `peLimit`.
- **Proteção pesada** dá RD 2 a balístico, corte, impacto e perfuração automaticamente.
- **Dano recebido**: imunidade zera, vulnerabilidade dobra, RD dos efeitos soma à do sistema; o chat avisa o que aconteceu.
- **Ataques**: bônus, dados e crítico dos efeitos e das modificações entram na rolagem; a penalidade das condições agora também vale nos ataques; condição aplicada ao acertar (ex.: maldições).
- **Durações especiais** (caixas na janela do efeito): início do turno, fim do turno, fim da rodada, fim do combate, próximo teste, próximo ataque, próximo dano, ao sofrer dano, no interlúdio.
- Se um dia o DAE carregar no mundo, as chaves também aparecem no autocompletar dele.

### Oficina: modificações e maldições (novo na 0.3)
- Botão da chave inglesa no inventário (e no cabeçalho da ficha do item).
- 19 modificações do livro (armas corpo a corpo, armas de fogo, munição e proteções) e 33 maldições (armas, proteções e acessórios, por elemento).
- Ao aplicar, a categoria sobe sozinha (+1 por modificação/maldição) e os efeitos viram automação: bônus de ataque e dano, margem e multiplicador de crítico (Predadora dobra a margem: 19 vira 17), dano extra de elemento, condições ao acertar, RD, Defesa, bônus de perícia e de PV/PE/SAN. Maldições com custo perguntam se você quer ativar e descontam o PE.

### Argon Combat HUD com cara de Ordem Paranormal (novo na 0.3)
Com o módulo **Argon - Combat HUD (CORE)** ativo, o Dossiê registra um HUD próprio:
- Retrato com NEX, classe e trilha (ou VD e elemento da ameaça), PV, SAN, PE (ou PD), PE gasto na rodada e Defesa; botões de condições e Presença.
- Gaveta com atributos, resistências e perícias para rolar.
- Painéis por ação de OP: **Padrão, Movimento, Completa, Reação e Livre**, com marcadores que contam as ações usadas na rodada. Armas atacam com clique esquerdo e rolam dano com o direito; rituais e habilidades mostram o custo e descontam PE ao usar. Reação lembra Esquiva/Bloqueio/Contra-ataque; Movimento tem o botão de encerrar rituais sustentados.
- Deslocamento em metros, conjuntos de armas e botão de passar o turno.

### Gasto automático de PE/PD
- **Usar** uma habilidade com custo desconta o PE/PD e manda o card do sistema.
- **Conjurar** abre uma janela com as formas Normal, Discente e Verdadeiro. Custos: 1º círculo 1, 2º 3, 3º 6, 4º 10. O acréscimo das formas vem pré-preenchido (padrão: custo do círculo exigido) e é editável.
- **Alquebrado** soma +1 automaticamente.
- **Limite por rodada** (NEX/5): em combate o módulo soma o que foi gasto na rodada. Configurável: ignorar, avisar e perguntar, ou bloquear.

### Condições do livro no token
- As 39 condições de Ordem Paranormal substituem os ícones de status do Foundry (HUD do token).
- Efeitos reais: penalidade de d20 nos testes de perícia e atributo (Abalado, Apavorado, Fraco, Debilitado, Frustrado, Esmorecido, Cego, Fascinado, Ofuscado, Surdo, Desprevenido), Defesa (Desprevenido −5, Vulnerável −2, Indefeso −10) e deslocamento (Lento, Imóvel).
- Condições compostas incluem as outras (Fatigado = Fraco + Vulnerável; Exausto = Debilitado + Lento + Vulnerável).
- Shift + clique numa condição da ficha evolui (Fraco → Debilitado, Abalado → Apavorado, Fatigado → Exausto).
- O chat mostra de onde veio a penalidade (ex.: "−2d20: Abalado, Fraco").

### Condições automáticas e turnos
- PV na metade: **Machucado**. PV 0: **Morrendo**. SAN na metade: **Perturbado** (com aviso para rolar insanidade). SAN 0: **Enlouquecendo**.
- No início do turno: contagem de Morrendo/Enlouquecendo (no 3º turno, morte ou insanidade), dano de **Em Chamas** (1d6 fogo), botão de Vigor para **Sangrando**, rolagem de **Confuso**.

### Interlúdio e dano rápido
- Botão da xícara: escolha até duas ações, a refeição (Prato Favorito, Nutritivo, Energético ou Rápido) e quantos relaxaram juntos (+1 SAN por participante). Exercitar-se e Ler guardam +1d6 na ficha (até Vigor/Intelecto), que você clica para usar.
- Ações (Dormir, Relaxar, Alimentar-se, Exercitar-se, Ler, Revisar caso, Manutenção). Dormir recupera PV e PE; Relaxar recupera SAN. Base = limite de PE × multiplicador da condição de descanso (Precária ½, Normal ×1, Confortável ×2, Luxuosa ×3, conforme o livro; configurável).
- Comando de chat `/interludio` para o token selecionado.
- Botão do coração partido: dano com RD do sistema, dano mental na SAN, perda de PE ou cura.

## Configurações (Configurar Mundo → Módulos)
Fluxo de automação (Automático, Assistido ou Desligado), rolar dano ao acertar, testes pedidos ao jogador ou rolados direto e o tempo de espera, áreas no mapa, apagar áreas de rituais instantâneos, efeitos dos itens nos alvos; Terror Medieval e cada regra dele, ficha padrão, gasto automático, limite por rodada, condições no token, penalidades, condições automáticas, lembretes de turno, multiplicadores de descanso, automação de ataque/dano, Presença automática no início do combate, painel de ameaça e HUD do Argon.

## Para macros
Na 0.5: `workflow.run(ator, item, {form})`, `workflow.placeArea(ator, {t, d, self})`, `workflow.requestSave(ator, perícia, DT)`, `workflow.config(item)`, `workflow.endSustained(ator, itemId)`, `workflow.rituals` (tabela de automação) e `workflow.rules`.
`game.modules.get("op-dossie").api` tem: `spendEffort(actor, custo)`, `castRitual(actor, item)`, `useAbility(actor, item)`, `toggleCondition(actor, id)`, `hurt()`, `interlude()`, `conditionsDialog()`, `bestiary()`, `threats`, `importThreats(lista)`, `buildCompendium()`, `encounterDifficulty(somaVD, [NEX...])`, `presence(ator)`, `applyMental(fórmula)`, `workshop(item)`, `applyUpgrades(item, ids)`, `upgrades`, `effectKeys()`, `quickEffect(...)` e as regras em `rules`.
Na 0.4: `wizard()`, `threatCreator()`, `shield()`, `boards()`, `board(id)`, `createBoard(nome)`, `createPregens()` e `medieval` (luz, `lesion`, `mindTest`, `campDialog`, `missionDialog`, `arsenal`, `setTorment`, regras e dados do suplemento).

## Limites conhecidos
- Testado com Foundry simulado (Node + navegador), ainda não num Foundry real. Se der erro, abra o console (F12) e mande o texto.
- MidiQOL e DAE não funcionam em Ordem Paranormal (são só de D&D 5e); o fluxo de automação do Dossiê faz esse papel.
- Rituais com parte narrativa (ex.: Olho por Olho, Rei dos Ratos, Transfusão Vital) mostram o lembrete no card e deixam essa parte com a mesa. Pira Humana não soma sozinha o +1d6 por 5 pontos de perícia do alvo.
- PV temporários ficam guardados no ator (flag) e absorvem dano depois da RD; não aparecem na barra do token.
- Algumas fichas do livro têm habilidades que dependem de narração (ex.: enigmas, efeitos de cena); elas entram como itens com o nome e a página, sem automação.
- Terror Medieval: as regras de narração (desmembramento, doenças, perigos complexos) aparecem como cards e tabelas, sem automação completa.
- Ameaças: só Machucado/Morrendo automáticos; a Defesa delas não é alterada pelas condições.
