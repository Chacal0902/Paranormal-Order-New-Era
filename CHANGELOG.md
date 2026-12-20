# Changelog

## 0.6.0 (2026-12-20) — fichas como documentos da Ordo
- Correção importante: a ficha Dossiê nunca era registrada num Foundry real (o Foundry só preenche a lista de fichas depois do init, e o módulo procurava a ficha do sistema nessa lista). Por isso aparecia a ficha cinza do sistema. Agora o módulo pega as fichas no momento em que o sistema as registra.
- Ficha de Agente nova: papel envelhecido, "Ficha de Agente" com número de arquivo, carimbo CONFIDENCIAL, foto 3×4 presa com clipe, campos preenchidos em "tinta azul" de máquina de escrever, PV/SAN/PE como caixas, NEX como carimbo, abas como orelhas de pasta.
- Dossiê de Criatura novo (ficha padrão das ameaças): papel escuro manchado na cor do elemento, foto de evidência com fita, nível de ameaça em barras pelo VD, Presença Perturbadora em faixa de perigo, perícias com pontilhado, resistências como etiquetas. Ataques, habilidades, enigmas e efeitos continuam os do sistema.
- Modos do dossiê (botão ao lado do carimbo): Criatura, Indivíduo Hostil (pessoas) e Aliado (papel claro, carimbo verde, sem Presença se a DT for 0). Ameaças com token amistoso abrem como Aliado.
- Fontes livres de máquina de escrever (Special Elite, Courier Prime) e texturas próprias geradas pelo módulo.
- Pacote opcional e privado "Arquivos" com papéis, logo, clipe, fita, sigilos dos elementos e fonte do Arquivos Confidenciais (não vai para o GitHub).
- Configurações: Dossiê de Criatura como padrão; texturas nas fichas (por usuário).
- 107 testes e prints das fichas no navegador.

## 0.5.0 (2026-12-19) — fluxo de automação completo (o "MidiQOL/DAE" de Ordem Paranormal)
- Ataque que acerta rola o dano sozinho (crítico com o multiplicador da arma; rajadas, um dano por acerto). Se o alvo tem reação (Esquiva/Bloqueio/Contra-ataque), espera a resposta antes de rolar.
- O mestre ativo aplica o dano sozinho com RD, Bloqueio, imunidade, vulnerabilidade e PV temporários, e manda um card com Desfazer. Danos de tipos misturados também.
- Rituais automatizados: 44 rituais dos livros e do Terror Medieval com dano, condições, áreas e diferenças de Discente/Verdadeiro. Testes de resistência dos alvos contra a DT (pedidos ao jogador dono, ou rolados pelo mestre se ele não responder), metade/anula/parcial, PV a 0, cura, PV temporários e efeitos.
- Áreas: esfera, cone, linha e emanação desenhadas no mapa seguindo o mouse; quem está dentro vira alvo.
- Efeitos dos itens no estilo do DAE: "Aplicar em" alvos atingidos, alvos que falharem ou no usuário, com expressões @ do conjurador; `macro.execute` com on/off.
- Ritual sustentado: efeitos e área ficam ligados a ele e somem quando a sustentação acaba.
- Macros por etapa no item (preAttack, postAttack, postDamage, preSave, postSave, postApply, cast); devolver false cancela.
- Editor "Automação" no cabeçalho de rituais e habilidades para criar automação caseira sem código.
- Card-resumo por alvo (teste, dano, efeitos) com Desfazer; modo Assistido em que o mestre confere e clica em Aplicar.
- Ganchos novos para outros módulos: `opDossie.threatData`, `opDossie.itemData`, `opDossie.wf.<etapa>`.
- 101 testes e 9 simulações novas no navegador.

## 0.4.0 (2026-12-19) — Terror Medieval, criação estilo C.R.I.S., Quadro Investigativo e Escudo do Mestre
- Suplemento Terror Medieval (fã): 30 criaturas no Bestiário, 10 rituais, 10 trilhas, 10 origens, 10 fichas prontas, Arsenal (itens, artefatos, 28 talismãs, armas de trilha, itens manuais, poderes coletivos).
- Regras automatizadas com interruptor próprio: Luz contra Escuridão (HUD), Portas da Morte, Combate Brutal (mira e lesões), Estresse e Teste da Mente, Acampamento, limite de talismãs, patentes medievais, tormentos.
- Gerador de áreas e missões pelas tabelas do suplemento, com importação das ameaças sorteadas.
- Criar Agente em 4 passos (Atributos, Origem, Classe, Toques Finais) com prévia ao vivo, lendo os compêndios do sistema.
- Criar Ameaça com sugestões por VD, edição posterior e cópia de ameaças do bestiário.
- Escudo do Mestre: agentes, combate, investigação, relatórios com prestígio, dados salvos e anotações.
- Quadro Investigativo sincronizado: fios, fita, marcador, lupa, lanterna, luz negra, maleta com senha, cards escondidos, superfícies, minimapa, exportar/importar.
- Integrações: Sequencer/JB2A, Paranormal Toolkit e Paranormal FX; ganchos públicos do Dossiê.
- Correção: efeitos de perícia agora valem nas 5 perícias que têm nome diferente na ficha de Agente (Adestramento, Atletismo, Atualidades, Intuição, Pilotagem).
- Textos em pt-BR e inglês; 66 testes e 21 simulações no navegador.

## 0.3.0 (2026-12-17) — bestiário, automação e Argon
- Bestiário com 96 ameaças dos dois livros (62 criaturas, 21 pessoas, 13 animais), convertidas para o tipo Ameaça do sistema com ataques, resistências, imunidades, vulnerabilidades, sentidos, perícias e página do livro. Importar, colocar na cena ou gerar compêndio.
- Calculadora de encontro (soma de VD × soma de NEX do grupo).
- Presença Perturbadora: card com DT, teste de Vontade e dano mental; opção de postar ao iniciar combate.
- Painel de ameaça na ficha (VD, elementos, chefe, perícias extras, deslocamentos, imunidade a condições).
- Motor de automação no lugar do MidiQOL/DAE (que só ativam em D&D 5e): 128 chaves de efeito, RD/imunidade/vulnerabilidade por tipo de dano também para Agentes, RD de proteção pesada, bônus de ataque/dano/crítico, durações especiais.
- Penalidade das condições agora vale também nos ataques.
- Oficina: 19 modificações e 33 maldições do livro aplicadas aos itens, com categoria automática e efeitos automatizados.
- Adaptador do Argon Combat HUD específico de Ordem Paranormal (ações Padrão/Movimento/Completa/Reação/Livre, PV/SAN/PE, rituais com custo, gaveta de perícias).

## 0.2.0 (2026-12-17) — regras dos livros
- Tabela de 98 rituais (Livro de Regras + Sobrevivendo ao Horror): círculo, elementos, execução, alcance, alvo, duração, resistência, custos exatos de Discente/Verdadeiro, requisitos e página.
- Grimório: busca por nome/elemento/círculo e adiciona rituais à ficha já preenchidos.
- Conjuração: custos exatos do livro, bloqueio de forma por círculo (NEX 25/55/85%) e afinidade, condição de conjuração (proteção leve = ruim, pesada = terrível) com teste de Vontade DT 15/20 + custo, aviso de elemento opressor contra o alvo.
- Rituais sustentados: marcados na ficha, lembrete com botões Manter (1 PE) / Encerrar no início do turno.
- Interlúdio completo: pratos (Favorito, Nutritivo, Energético, Rápido), Relaxar em grupo (+1 SAN por participante), uma vez Dormir/Relaxar, bônus +1d6 de Exercitar-se (até Vigor) e Ler (até Intelecto) guardados na ficha.
- Seletor de afinidade na aba Rituais.

## 0.1.0 (2026-12-17)
- Ficha nova de Agente (Dossiê) com 7 abas.
- Gasto automático de PE/PD em habilidades e rituais (formas Discente/Verdadeiro, Alquebrado, limite por rodada).
- 39 condições do livro como status do token, com penalidade de d20, Defesa e deslocamento.
- Machucado, Morrendo, Perturbado e Enlouquecendo automáticos; lembretes de início de turno.
- Janela de Interlúdio, comando /interludio e janela de dano rápido.
