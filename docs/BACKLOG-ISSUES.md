# Backlog de Issues — ZaitBr-bit/D-D_2024

> Revalidado em 2026-12-31, a partir da API do GitHub (issues abertas, sem PRs).
> Ordenado por **tipo** (Bug / Melhoria) e depois por **complexidade**. Ticket
> aqui é a issue do GitHub — ver [`TRIAGEM-ISSUES.md`](TRIAGEM-ISSUES.md) para
> o procedimento de investigar e corrigir.
>
> Uso: marque `[x]` ao fechar uma issue, ou risque a linha. Atualize a
> complexidade se a investigação real divergir da estimativa.
>
> **Revalidação de 2026-09-20 (à tarde)**: #85, #86, #87, #89, #91, #37, #75,
> #82, #92 foram corrigidas e fechadas pelo commit `2e334ee` (`Closes #N`,
> versão 3.0.10) — removidas desta lista (issue fechada não fica aqui, ver
> nota no rodapé). Uma issue nova entrou desde a triagem da manhã: **#95**.
> Depois disso, #84, #90 e #77 também foram corrigidas e fechadas pelo
> commit `3006455` (versão 3.0.11) — ver notas de manutenção.
>
> **Revalidação de 2026-09-20 (à noite)**: seis issues novas — **#96 a
> #101**. #96 e #97 foram corrigidas e fechadas pelo commit `a0f9c53`
> (versão 3.0.12) — ver notas de manutenção. #100 e #101 continuam sendo
> follow-up direto da correção do #82/#37; #98 é do mesmo cluster geral
> "magia/truque personalizado", mas pedido novo, não follow-up de #75/#92.
>
> **Revalidação de 2026-09-20 (mais tarde)**: nenhuma issue nova desde a
> última checagem — só a confirmação de que #96/#97 fecharam de verdade
> no GitHub (28 issues abertas, contagem batendo uma a uma com esta lista).
>
> **#59 planejada e implementada em 2026-09-20**: multiclasse Clérigo/
> Druida ganhou o passo de Ordem Divina/Primal no assistente de subida
> (commit `daa8b9e`, versão 3.0.13). Um usuário externo comentou na issue
> ainda aberta relatando o comportamento antigo — era a versão publicada
> (3.0.12, sem a correção ainda), não um bug novo. O dono do produto testou
> a correção na hora e achou um segundo gap real: o auto-abrir de "Preparar
> Magias" só cobria ENTRADA NOVA via multiclasse, não subida de nível comum
> (ex.: Clérigo classe única indo do nível 1 pro 2) — corrigido na sequência
> (versão 3.0.14, commit `743df4e`) — ver notas de manutenção. #59 e #94
> (3.0.15, commit `362cd36`) já estão fechadas no GitHub.
>
> **Revalidação de 2026-09-22**: treze issues novas — **#102 a #114** (39
> abertas no total, contagem batendo uma a uma com esta lista). Todas
> investigadas contra o código nesta revalidação e com **prioridade
> declarada** (só as novas; as antigas seguem ordenadas só por
> complexidade):
>
> - **P1** — fazer primeiro: bug que corrompe ficha ou impede backup.
> - **P2** — ganho alto por custo baixo, ou só resposta/fechamento na issue.
> - **P3** — melhoria real, sem urgência.
> - **P4** — depende de decisão do dono do produto ou fora do escopo.
>
> Ordem sugerida: #102, #110 e #106 (P2).
>
> **Mais tarde em 2026-09-22**: #114 corrigida na 3.0.16 (commit `8779e84`)
> e fechada no GitHub junto com a #70; #108 e #112 (já existiam no app)
> respondidas e fechadas — 35 abertas, contagem batendo com esta lista. Ver
> notas de manutenção.
>
> **Revalidação de 2026-10-02**: dez issues novas — **#115 a #124**, todas
> abertas na 3.0.17 (42 abertas no total, contagem batendo uma a uma com esta
> lista). #113 foi fechada no GitHub como concluída, sem commit nem nota
> nossa (a pendência de decisão de produto some junto). Seis bugs e quatro
> melhorias, investigados contra o código nesta revalidação, com prioridade
> (mesma escala acima). Quatro bugs têm causa raiz confirmada no código
> (#116, #119, #121 e a hipótese forte de #115); #122, #117 e #124 não foram
> reproduzidos.
>
> Ordem sugerida: **#115** (P1, PV errado), **#122** (P1, investigar perda de
> dados), depois #121, #116 e #119 (P2, correções pequenas e certas).
>
> #115, #116, #117 e #121 foram corrigidas na 3.0.18, e #119, #122 e #124 na 3.0.19 — ver notas de manutenção. As melhorias #99, #102, #110, #118, #123, #98, #106 e #111 foram entregues na 3.0.20, e #120, #100, #104, #101, #80 e #83 na 3.0.21.
>
> **Revalidação de 2026-10-05**: 33 issues abertas (contagem conferida na API).
> Entraram **#125 a #138** (menos #132, que não está aberta), todas abertas na
> 3.0.21 e **ainda sem triagem** — ver a seção "Novas, sem triagem" abaixo.
> A **3.1.0 (itens mágicos)** foi uma melhoria do dono do produto, **sem issue
> própria**; ela toca duas issues antigas: **#103** (parte (a) respondida) e
> **#93** (parte dos sentidos por item entregue) — ver as entradas.
>
> **Triagem e correção de 2026-10-05 (tarde)**: backlog conferido na API (33
> abertas, lista batendo uma a uma; #126 ganhou dois comentários, sugerindo
> compartilhar magias/itens personalizados entre fichas da conta). Dos cinco
> bugs novos, quatro tinham causa raiz no código e foram corrigidos com oráculo
> vermelho antes (#130, #131, #135, #138); #129 não reproduziu.
>
> **Revalidação de 2026-10-16**: 27 issues abertas (contagem conferida na API,
> lista batendo uma a uma). Saíram onze: #130, #131, #135, #138 (3.0.22),
> #128, #133, #134 (3.1.1), #125 (3.1.3), #95 (Artífice, 3.2.0), #129
> (fechada pelo dono sem commit, "acredito que foi corrigido") e #93 (fechada
> no GitHub em 2026-10-03, antes da revalidação anterior, que a listou por
> engano). Entraram cinco: **#139 a #143** — dois bugs abertos na 3.3.5 e
> três melhorias de conteúdo/homebrew. Detalhe das fechadas nas notas de
> manutenção.
>
> **Mudança de escopo**: desde a 3.2.0 o app traz conteúdo de fora do PHB 2024
> (`dados/tasha/` com o Artífice, `dados/arcana-unleashed/`, `dados/ravenloft/`
> com o Renascido, selo de origem do livro na seleção). "Fora do PHB 2024"
> deixou de bastar para fechar pedido de conteúdo: cada livro é decisão do dono
> (P4). Ver a seção "Conteúdo de outros livros".
>
> **Revalidação de 2026-10-19**: 28 issues abertas (contagem conferida na API,
> lista batendo uma a uma). Saiu uma: **#143** (corrigida na 3.3.6 e fechada em
> 2026-10-16, ver notas de manutenção). Entraram duas, ambas abertas na 3.3.7:
> **#144** (PDF de ficha multiclasse com nível e características da primeira
> classe) e **#145** (importar ficha por JSON some ou dá "personagem não
> encontrado"). Na #142 o dono pediu dados ao autor em 2026-10-16, sem resposta
> até agora. Última versão publicada: 3.3.7.
>
> **Mais tarde em 2026-10-19**: #144 e #145 corrigidas no working tree, com
> oráculo vermelho antes, ainda sem versão nem commit. O sintoma "clico em
> Gerar PDF e nada acontece até recarregar" (#144, reproduzido pelo dono) tinha
> causa própria e provavelmente explica também a #142. Junto: o título passou de
> "Ficha 5e" para "Ficha 5.5" e a importação com problema abre um relatório
> copiável que pede o `.json` na issue.
>
> Ordem sugerida: publicar as correções e fechar #144 e #145; na #142, pedir
> ao autor que teste a versão nova.
>
> **Revalidação de 2026-11-07**: 29 issues abertas (contagem conferida na API,
> lista batendo uma a uma). Saíram **#144** e **#145**, fechadas pelo dono em
> 2026-10-19 com a 3.3.8 (sem `Closes`; detalhe nas notas de manutenção).
> Entraram três: **#146** (bug, PDF não baixa, aberta já na 3.3.8), **#148**
> (capacidade de carga do Golias) e **#149** (níveis 21 a 40). Última versão
> publicada: 3.3.8. Das três novas, só a #148 foi corrigida.
>
> **Mais tarde em 2026-11-07**: #148 corrigida na 3.3.9 (commit `a6c36a6`,
> `Closes #148`) e fechada no GitHub — 28 abertas. Ver notas de manutenção.
> Última versão publicada: 3.3.9.
>
> **Revalidação de 2026-11-07 (noite)**: 26 issues abertas (contagem conferida
> na API, lista batendo uma a uma). Saíram **#142** e **#146**, fechadas pelo
> dono às 22:46 (UTC) como concluídas, sem commit nem PR; nenhuma entrou. Não
> há bug aberto. Todas as abertas são melhorias. Ver notas de manutenção.
>
> Ordem sugerida: nenhuma urgente; o que sobra é decisão de produto (homebrew
> #40/#38/#41/#23, ver a seção de conteúdo de outros livros).
>
> **Mais tarde em 2026-11-07**: Warforged entregue na 3.4.0 (junto com Magias de
> Itens recolhível, ordem das Perícias e botão de novo personagem no topo da
> lista). A **#26** fecha com o commit (`Closes #26`): 25 abertas. Depois disso a **#141** (Lâmina Maldita) também fecha com o commit (`Closes #141`): 24 abertas. Última versão
> publicada: 3.4.0.
>
> **Revalidação de 2026-12-10**: 36 issues abertas (contagem conferida na API,
> lista batendo uma a uma). Nenhuma saiu. Entraram doze, **#150 a #161**, todas
> abertas na 3.4.1, que é a última versão publicada (Lâmina Maldita). Todas foram
> triadas contra o código. Três têm causa confirmada: **#161** (talento não
> sai), **#157/#158** (texto e efeito das metamagias) e **#159** (Estilo de Luta
> na multiclasse de Guerreiro, rotulada melhoria, mas é bug). A **#156** é
> hipótese, sem reprodução. Consolidações: #157 + #158, #153 + #154 com a #149,
> e #152 com a #23. A **#150** pede algo que já existe (Invocações do Bruxo, 3.3.0).
>
> Ordem sugerida: **#159** (correção pequena e certa), **#157/#158** e **#161**
> (P2); depois a **#156** (reproduzir primeiro); responder a **#150**.
>
> **Mais tarde em 2026-12-10** (commit `ebb34d7`, versão 3.4.2): fechadas no GitHub pelo commit,
> com `Closes`, **#127, #151, #156, #157, #158, #159, #160 e #161**; a **#150** foi
> respondida e fechada por comentário. Saíram 9 e não entrou nenhuma: **27 issues
> abertas** (contagem conferida na API). Não há bug aberto. Junto, sem issue: o
> modal da Recuperação Arcana avisa que o orçamento não usado se perde. Ver notas
> de manutenção. Última versão publicada: 3.4.2.
>
> **Revalidação de 2026-12-28**: 34 issues abertas (contagem conferida na API,
> lista batendo uma a uma). Nenhuma saiu. Entraram sete, **#162 a #168**, triadas
> por leitura do código, sem reprodução em tela. Os dois bugs têm causa
> confirmada: **#165** (Surto de Ação não desconta) e **#162** (Ladino por
> multiclasse sem Especialização). Consolidação: #167 com #47 + #32. A **#163** é
> atendida em parte pela 3.4.3. Última versão: 3.4.3 (2026-12-14); a busca de
> invocações em inglês (`3d09072`, 2026-12-17) entrou depois, sem versão própria.
>
> Ordem sugerida: **#165** (P1, correção de uma linha), **#162** (P2), **#166** e
> **#163** (P2); a **#164** depois. A **#168** é decisão do dono (P4).
>
> **Mais tarde em 2026-12-28** (commit `d5962f1`, versão 3.4.4): fechadas no
> GitHub pelo commit, com `Closes`, **#162, #163, #165 e #166**: **30 issues
> abertas** (contagem conferida na API). Não há bug aberto. Última versão
> publicada: 3.4.4. Ordem sugerida: **#164**; a **#168** é decisão do dono (P4).
>
> **Depois, ainda em 2026-12-28** (commit `a3f1d97`, versão 3.5.0): fechada a
> **#137** pelo commit, com `Closes`.
>
> **Mais tarde em 2026-12-30** (commit `fdd4a91`, versão 3.6.8): fechadas no
> GitHub pelo commit, com `Closes`, **#14, #65 e #69**; a **#56** foi fechada
> pelo dono como concluída, sem commit. **25 issues abertas** (contagem conferida
> na API, lista batendo uma a uma). Não há bug aberto. Última versão publicada:
> 3.6.8. Ordem sugerida: **#164**; a **#168** é decisão do dono (P4).
>
> **Em 2026-12-31** (commit `6777e43`, versão 3.6.9): fechada a **#164** pelo
> commit, com `Closes`. **24 issues abertas** (contagem conferida na API, lista
> batendo uma a uma). Não há bug aberto. Última versão publicada: 3.6.9. Ordem
> sugerida: modo escuro (**#22** + **#136**); a **#168** é decisão do dono (P4).
>
> **Mais tarde em 2026-12-31** (versão 3.7.0): fechadas a **#153** e a **#154**
> pelo commit, com `Closes`. **22 issues abertas**. Não há bug aberto.

---

## 🐛 Bugs

_(nenhum bug aberto no momento — ver notas de manutenção)_

---

## ✨ Melhorias

### Baixa

_(nenhuma nesta faixa no momento — ver notas de manutenção)_

### Baixa–Média

_(nenhuma nesta faixa no momento — ver notas de manutenção)_

### Média

- [ ] **#22** + **#136** — Modo escuro. **Consolidar as duas** (#136 é o mesmo pedido). Nenhum `prefers-color-scheme`/`data-theme` hoje; exige tokenizar cores em CSS custom properties. Ao fazer, revisar `COR_MOEDA` (`moedas.js`), calibrada contra fundo branco.
- [ ] **#107** (2026-09-21, **P3**) — Aba de registro de campanha: missões realizadas, histórico de XP (comentário acrescenta criaturas encontradas). Investigado: hoje só existe `char.xp` numérico (editado em `sheet/edicao.js`), sem histórico. Seção nova de diário com entradas datadas; o log de XP pode alimentar `char.xp`.
- [ ] **#126** — Passar magias e itens de uma ficha para outra (hoje é um a um). Os dois comentários pedem compartilhar magias/itens **personalizados** entre as fichas da conta.
  **Anotação do dono (2026-12-31)**, ainda sem desenho:
  - **Biblioteca da conta (base)**: magias e itens personalizados organizados em grupos e subgrupos, por exemplo por campanha (Campanha X: magias 1, 2 e 3; Campanha Y: magias 4, 5 e 6). Ao criar, escolher se fica disponível em todas as fichas da conta ou não.
  - **Mesas (depois da base pronta)**: o dono da mesa disponibiliza complementos aos jogadores, tanto grupos inteiros quanto itens e magias individuais.
  - **Entrada na mesa**: configuração do dono define se os complementos são obrigatórios ou não para entrar.
  - **Notificação**: quem já está na mesa é avisado quando o dono adiciona ou atualiza itens e magias.
  - **Tela de complementos**: na mesa, o dono e os jogadores têm uma tela com os complementos dela.
  - **Regras da casa da mesa**: o mestre define as regras da casa que valem para as fichas da mesa (ex.: ignorar o limite padrão dos atributos, sobrecarga). A decidir no desenho: se são obrigatórias ou só sugeridas. Hoje cada jogador marca na própria ficha (`char.config`); o histórico da mesa mostra a mudança.
  - A parte das mesas se apoia na #168 (`campanha.js`, `pages/campanhas.js`, `firestore.rules`).

### Alta

- [ ] **#38** + **#52** — Talentos customizados/criação de talentos. **Consolidar as duas.**
- [ ] **#41** + **#140** — Antecedentes customizados (concede atributo + perícia + talento de origem + equipamento — 4 integrações no criador). **Consolidar as duas**: #140 (2026-10-13) pede o mesmo, citando a regra do livro (3 atributos, 1 ferramenta, 2 perícias, 1 talento de origem).
- [ ] **#53** — Montaria na ficha (entidade nova, bloco de estatísticas de criatura). `dados/monstros/criaturas.json` (3.3.0) já traz blocos de criatura que podem servir de base.
- [ ] **#23** + **#152** — Espécie customizada. **Consolidar as duas**: a #152 (2026-11-10) pede o mesmo, para homebrew e para espécies de livros que ainda não estão no app. (A #26, Warforged, foi entregue na 3.4.0 e fechada; espécie alimenta deslocamento, sentidos, truques, resistências). #139 pede espécies de suplementos; a customizada atenderia. **Warforged entregue na 3.4.0** (`dados/eberron/`, Eberron pág. 46). Outras espécies do Eberron já têm texto no PDF e não estão no app: Changeling, Kalashtar, Khoravar e Shifter (págs. 42 a 45).

### Muito alta

- [ ] **#40** — Classe e subclasse customizadas (núcleo do app: progressão, conjuração, dado de vida, características por nível). Comentário de 2026-10-14 apoia o pedido.
- [ ] **#47** + **#32** + **#167** — Homebrew geral com alteração de bônus / homebrew de raças-classes-origens + compartilhar. **Guarda-chuva de #23/#38/#40/#41** — considerar fechar como duplicata se as específicas cobrirem o pedido. A #167 (NOVA, 2026-12-22) pede espécies, classes e subclasses homebrew: coberta por #23/#152 e #40.
- [ ] **#168** (2026-12-23, **P4**) — Mesas online. **Entregue em parte.** 3.6.0: mesa com convite por código ou link, fichas ao vivo e só para leitura para o mestre, histórico, troca do código e retirada de jogador (`campanha.js`, `pages/campanhas.js`). 3.6.1: ficha avulsa compartilhada por link ou código, lida sem conta, com cópia (`compartilhar.js`, `pages/compartilhada.js`). Permissões em `firestore.rules`. Falta: mestre editar as fichas, convite e compartilhamento por e-mail, grupo em que todos veem as fichas e o jogador sair da mesa por conta própria. Relacionada à #126 (passar magias e itens entre fichas), que o compartilhamento não atende. Os complementos da mesa (itens e magias do dono para os jogadores) estão anotados na #126.

### Conteúdo de outros livros (P4 — decisão do dono por livro)

Até a 3.1 estas ficavam "fora do escopo" por não serem do PHB 2024. Com
Tasha's, Arcana Unleashed e Ravenloft já no app, cada pedido depende de o dono
decidir trazer o livro; enquanto isso, a resposta é apontar o homebrew (#40,
#38/#52, #23/#26).

**Conferência nos PDFs de `Informacoes Separadas/PDF` (2026-11-07)** — só os
pedidos que citam raça, classe ou subclasse específica. Texto extraído com
`pdftotext`; o PDF de Ravenloft é só imagem, e foi lido pela renderização das
páginas. "No app" = já em `dados/`.

| Issue | Pedido | Livro e página do PDF | Existe? | No app |
|---|---|---|---|---|
| #18 | Paladino, Juramento dos Gênios Nobres | Heroes of Faerûn | **Não** (livro fora dos PDFs) | Não |
| #155 | Guerreiro, Cavaleiro do Dragão Púrpura | Heroes of Faerûn (Forgotten Realms, 2025) | **Não** (livro fora dos PDFs) | Não |
| #28 | Guerreiro, Cavaleiro do Eco | Explorer's Guide to Wildemount | **Não** (livro fora dos PDFs) | Não |
| #141 | Bruxo, Lâmina Maldita | Guia de Xanathar, págs. 19–22 | **Sim** (PT-BR, 5e 2014) | **Sim**, entregue (fecha com o commit) |
| #109 | Guerreiro, Cavaleiro Rúnico e demais de Tasha's | Tasha's, págs. 60–62 (Rúnico) | **Sim** (PT-BR, 5e 2014) | Só Artífice e Mago (Lâmina Cantante) |
| #139, #23, #26 | Warforged | Eberron: Forge of the Artificer, pág. 46 | **Sim** (5.5e, formato 2024) | **Sim, 3.4.0** |
| #139 | Tabaxi, Tritão, Genasi, Minotauro, Goblin, Hobgoblin, Firbolg, Aarakocra | — | **Não** como espécie jogável | Não |

Subclasses de Tasha's presentes no PDF e ausentes do app (16): Bárbaro —
Magia Selvagem; Bardo — Criação, Eloquência; Bruxo — O Insondável, O Gênio;
Clérigo — Ordem, Paz, Crepúsculo; Druida — Esporos, Fogo Selvagem; Guerreiro —
Cavaleiro Rúnico; Monge — Forma Astral; Paladino — Vigilância; Guardião —
Portador do Enxame; Ladino — Fantasma; Mago — Ordem dos Escribas. As demais
de Tasha's já entraram pelo Livro do Jogador 2024 (Psíquico, Misericórdia,
Glória, Estrelas, Aberrante, Mecânica, Andarilho Feérico, Adaga Espiritual) ou
pela 3.3.7 (Lâmina Cantante). A Trilha da Besta virou Coração Selvagem em 2024.

Disponíveis nos PDFs sem pedido aberto: Eberron — Changeling, Kalashtar,
Khoravar, Shifter (págs. 42–45); Ravenloft (pág. 17) — Dhampir, Hexblood,
Lupin (Renascido já está no app), 7 subclasses (nomes do livro em inglês:
Reanimator, College of Spirits, Grave Domain, Hollow Warden, Phantom, Shadow
Sorcery, Undead Patron) e 4 antecedentes (Haunted One, Investigator, Mist
Wanderer, Spirit Medium).

- [ ] **#18** — Subclasse Paladino Juramento dos Gênios Nobres (Heroes of Faerûn). **PDFs (2026-11-07): não existe.** O Juramento dos Gênios Nobres é de Heroes of Faerûn, que não está entre os PDFs. Tasha's só cita "gênios nobres" no texto do patrono O Gênio (Bruxo, pág. 33).
- [ ] **#155** (NOVA, 2026-11-29) — Subclasse de Guerreiro Cavaleiro do Dragão Púrpura (Forgotten Realms Player's Guide, 2025). **PDFs (2026-12-10): não existe.** É do Heroes of Faerûn, o mesmo livro da #18, que não está entre os PDFs.
- [ ] **#28** — Subclasse Guerreiro do Eco (Wildemount, 5e 2014 — sem versão 2024). **PDFs (2026-11-07): não existe.** O Cavaleiro do Eco é do Explorer's Guide to Wildemount; nenhum dos 7 PDFs o traz.
- [ ] **#109** (2026-09-22) — Conteúdo de "Tasha's Cauldron of Everything" (subclasses como Guerreiro Rúnico, talentos). O Artífice de Tasha's entrou na 3.2.0 (`dados/tasha/artifice/`) e, na 3.3.7, o Mago (Lâmina Cantante e 13 magias novas, `dados/tasha/mago/`); o resto do livro não. Três comentários apontam homebrew (#40, #38/#52). **PDFs (2026-11-07): existe.** O PDF de Tasha's (PT-BR) traz o Cavaleiro Rúnico (págs. 60 a 62 do PDF) e mais 15 subclasses que o app ainda não tem; lista na tabela abaixo.
- [ ] **#139** (NOVA, 2026-10-10) — Mais espécies de suplementos (Tabaxi, Warforged, Tritão, Genasi, Minotauro, Goblin, Hobgoblin, Firbolg, Aarakocra...). Sobrepõe #23; hoje só o Renascido (Ravenloft) e o Warforged (Eberron, 3.4.0) vieram de fora do PHB. **PDFs (2026-11-07):** só o Warforged existe (Eberron, pág. 46 do PDF). Tabaxi, Tritão, Genasi, Minotauro, Goblin, Hobgoblin, Firbolg e Aarakocra não são espécies jogáveis em nenhum PDF (aparecem só como monstro ou citação).

### Fora do escopo atual

- [ ] **#149** (2026-11-05, **P4**) — Níveis 21 a 40. O livro termina no nível 20 e as tabelas de classe, espaços de magia e proficiência do app também; seria regra da casa em todas as classes (progressão, dado de vida, conjuração, bônus de proficiência), no peso da #40. Decisão do dono: recusar, ou aceitar como homebrew (#47).

---

## Notas de manutenção

- **Fechadas em 2026-12-31** (#153, #154; versão 3.7.0): **atributo acima de 30**, como regra da casa. O atributo aceita até 999; a ficha usa 30 até o jogador marcar "Ignorar limite padrão dos atributos (30)" na aba Regras da casa (`char.config.ignora_limite_atributo`, `regras-casa.js`). O card avisa "limitado a 30" ou marca "acima de 30". O limite é aplicado na leitura (`atributoEfetivo`); o PV máximo gravado contém a Constituição limitada, salvo com a opção marcada (`pv_con_sem_limite`), e o temporário de magia acompanha a opção (`regras-pv-temporario.js`). A opção de sobrecarga foi do Inventário para a mesma aba. Testes: `limite-atributo.test.mjs` e `limite-atributo.spec.mjs`.

- **Fechada em 2026-12-31** (#164; commit `6777e43`, versão 3.6.9): **Arma de Fogo Arcana** do Artilheiro. O botão "Arma de fogo" marca o objeto (`item.dados.arma_arcana`), e as magias de Artífice com dano mostram o selo "+1d8 arma arcana" com o objeto equipado; o dado é rolado na mesa. O livro dá o bônus a **uma** rolagem de dano, não a todas como o pedido dizia. A lista das magias com dano é fixa (`MAGIAS_ARTIFICE_COM_DANO`, `regras-arma-arcana.js`): magia de dano nova para o Artífice entra ali. Item é reconhecido pelo nome (Bastão, Cajado, Varinha, Cetro) ou pela categoria Marcial à Distância. Testes: `arma-arcana.test.mjs` e `artifice-arma-arcana.spec.mjs`.

- **Fechadas em 2026-12-30** (#14, #65, #69; commit `fdd4a91`, versão 3.6.8): **voltar de nível**. Cada subida guarda uma foto da ficha em `char.historico_niveis`, e o botão "↩ Níveis" volta para qualquer nível com foto. Itens, dinheiro, XP, PV atual e textos são mantidos (`CAMPOS_QUE_FICAM`, `regras-historico-niveis.js`); o que foi ganho com o nível ou fora dele (magias copiadas, talentos dados pelo mestre) sai, com aviso antes. Subir de novo substitui as fotos acima. Níveis subidos antes da 3.6.8 não têm foto. Tela em `sheet/historico-niveis.js`. Ficam como estão: o Artífice que perde níveis mantém itens sintonizados acima do novo limite, e os elixires e itens do Funileiro duram até o próximo Descanso Longo. Testes: `historico-niveis.test.mjs` e `historico-niveis.spec.mjs`. Spec e plano em `docs/superpowers/` (não versionados).

- **Fechada em 2026-12-30** (#56, iOS 15): fechada pelo dono no GitHub como concluída, sem commit. O autor não respondeu aos dados pedidos em 2026-12-10.

- **Fechada em 2026-12-28** (#137; commit `a3f1d97`, versão 3.5.0): a tela inicial passa a ter os cartões Personagens, Mesas e HomeBrew, e a lista de fichas vai para `#personagens`, com pastas e ordenação (`pastas.js`, `regras-pastas.js`, `arrastar.js`, `conta.js`). As pastas ficam em `users/{uid}/preferencias/pastas`, que precisa estar liberado nas regras do Firestore. Testes: `pastas*.test.mjs`, `tela-inicial.spec.mjs` e `pastas-*.spec.mjs`. A campanha (#168) usa o cartão Mesas; spec e plano em `docs/superpowers/` (não versionados).

- **Fechadas em 2026-12-28** (#165, #162, #163, #166; commit `d5962f1`, versão 3.4.4): **#165**: o atributo `data-guerreiro-ação` do botão do Surto de Ação perdeu o acento; guarda `atributos-data-sem-acento.test.mjs` e `guerreiro-surto-acao.spec.mjs`. **#162**: entrar em Ladino por multiclasse pede 2 Especializações e o idioma da Gíria do Ladrão (`regras-especializacao-ladino.js`, registro em `escolhas_classe.especialista_ladino`); quem já subiu tem o botão "Escolher Especialização" na característica Especialista (`sheet/ladino-especializacao.js`). Testes: `multiclasse-ladino-especializacao` (unidade e e2e) e `ladino-especializacao-ficha-antiga.spec.mjs`. **#163**: em Consultar Magias, a magia de círculo escolhida tem check de remover enquanto a classe estiver acima do limite (`consultar-magias-excedente.spec.mjs`). **#166**: o PDF lista as Invocações Místicas com o texto do livro (`impressao-invocacoes-bruxo.spec.mjs`); o histórico por nível fica para #69/#65/#14. Spec e plano em `docs/superpowers/` (não versionados).

- **Entregas sem issue entre 2026-12-14 e 2026-12-17**: **Adicionar Magia** (commit `9d358bd`, versão 3.4.3): o botão inclui truque ou magia do livro, até o maior círculo de espaço do personagem, como sempre preparado e fora do limite, com motivo opcional e remoção (`regras-magias-manuais.js`, `sheet/magias-manuais.js`, origem `adicionada_manual`); o motivo e a classe passaram para uma segunda janela (`3c4c1c6`). Testes: `magias-manuais.test.mjs` e `magia-adicionada-manualmente.spec.mjs`. **Busca de invocações do Bruxo** (commit `3d09072`, sem versão nova): aceita o nome em inglês e avisa quando não há resultado (`regras-busca-invocacoes.js`). Testes: `regras-busca-invocacoes.test.mjs` e `bruxo-busca-invocacoes.spec.mjs`.

- **Magias ativas visíveis, 2026-12-10** (pedido do dono, sem issue; commit `a4ffe31`, versão 3.4.3): toda magia conjurada com duração de 1 minuto ou mais passa a ficar registrada em `char.efeitos_magicos` como `tipo: 'magia_ativa'` (`regras-magias-ativas.js`; registro por um helper único em `sheet/magias.js`, em todas as rotas de conjuração). Antes só a magia da lista curada e a de Concentração ficavam registradas, e o Cão Fiel de Mordenkainen não deixava rastro. O card ganha a classe `magia-ativa`, o selo "ATIVA · duração" (`marcaMagiaAtivaHtml`) e o botão Encerrar; o topo de Magias ganha a faixa `#faixa-magias-ativas`. Magia ativa por Concentração ou efeito curado mostra o selo, mas não o Encerrar (já têm o × da ficha e o Quebrar). Sem contagem regressiva da duração. Adiados: o rollback de pagamento de item apaga a marca de uma conjuração anterior do mesmo nome; `duracaoDeUmMinutoOuMais` usa `/dia/` e casaria "imediata" em magia personalizada de texto livre; o layout das linhas Encerrar + Conjurar em 390 px não foi conferido visualmente. Testes: `magias-ativas.test.mjs`, `magia-ativa-visivel.spec.mjs` e `magia-ativa-listas.spec.mjs`.

- **Conjurador Bélico e Mente Mística, 2026-12-10** (relato do dono, sem issue; commits `02fe872` e `ba1476b`, versão 3.4.3): o talento marcava a flag `conjurador_belico_concentracao` (`talentos-effects.js`), mas nada a lia, e a invocação Mente Mística do Bruxo só aparecia como texto. `calcVantagemDesvantagemSalvaguarda` (`sheet/combate.js`) passou a incluir a nota "<fonte>: Vantagem para manter a Concentração" (selo V*, fora do cálculo de V/D) na salvaguarda de Constituição com Concentração ativa, para as duas fontes. Testes: `conjurador-belico-concentracao.spec.mjs` e `mente-mistica-concentracao.spec.mjs`.

- **Melhorias #151, #127, #160 e #161 ampliada, 2026-12-10** (commit `ebb34d7`, versão 3.4.2; #150 respondida e fechada no GitHub): **#151**: botão "Trocar terreno" no card do Círculo da Terra (`trocarTerrenoCirculoTerra`, `levelup.js`); trocar tira as magias sempre preparadas do terreno antigo e concede as do novo no nível de Druida. Junto, corrigido `extrairMagiasSemprePreparadasTabela`, que devolvia lista vazia para o Círculo da Terra (nenhum terreno concedia magia, nem na subida). **#127**: campo `conjuracao_circulo` (bloco "Conjurando como Magia de Círculo.") e formulário compacto em seções recolhidas (`details.mc-secao`). **#160**: arma do Pacto da Lâmina (`regras-pacto-lamina.js`): vincular arma do inventário ou conjurar do catálogo; proficiência, Carisma (se maior) no ataque e dano e tipo de dano Necrótico/Psíquico/Radiante; só vale com o Pacto da Lâmina ativo. **#161**: remover talento agora desfaz atributo e proficiências dos talentos adicionados DAQUI EM DIANTE (`char.talentos_concessoes`, `regras-talento-concessoes.js`), pela ficha e pela subida de nível; talento antigo e talento de origem do criador não têm registro (aviso antigo); PV de Vigoroso e Dádiva da Fortitude não são desfeitos. **#159**: o adicional do Campeão passou a ter campo próprio (`escolhas_classe.estilo_luta_campeao`) e a fixture `subida-classe-unica.json` foi regenerada. **Decisão do dono (2026-12-10)**: o vínculo do Pacto da Lâmina é só com arma MÁGICA, como no livro (`armaEhMagica`: `magico_id` ou `bonus_ataque` diferente de zero); arma comum entra por "Conjurar arma", que nasce desequipada se não couber nas mãos. Também corrigidos os pontos menores da revisão: terreno ida e volta sem perder magia preparada à mão (`preparada_manual`), cache `magiasSempreCache` atualizado ao trocar terreno, helper único `blocosCirculoMagiaHtml`, desfazer na vaga livre da consulta de magias (#156) e `danoComTipoPacto` robusto. Testes novos: `druida-terra-trocar-terreno.spec.mjs`, `magia-personalizada-conjuracao-circulo.spec.mjs`, `pacto-lamina.test.mjs` + `pacto-lamina-arma.spec.mjs`, `talento-concessoes.test.mjs` e `talento-remover.spec.mjs`.

- **Recuperação Arcana, 2026-12-10** (pedido do dono, sem issue; commit `ebb34d7`, versão 3.4.2): o relato "recuperei 1 espaço de 1º círculo com orçamento 3 e o botão desabilitou" não era bug. Pelo PHB 2024 (Mago nível 1), os espaços são escolhidos de uma vez, e a característica só volta no Descanso Longo; o orçamento não usado se perde. O modal passou a avisar quando o total fica abaixo do máximo: "Os N círculos restantes não ficam guardados..." (`#recuperar-aviso-sobra`, `sheet/habilidades.js`). Teste novo em `recuperacao-arcana-botoes.spec.mjs`, vermelho antes.

- **Corrigidas em 2026-12-10** (commit `ebb34d7`, versão 3.4.2): **#159**: `exigeEstiloLuta` (`levelup.js`) pede o estilo no Guerreiro nível 1 (entrada por multiclasse); o estilo novo entra ao lado do que já existe, e o já possuído aparece travado na grade (`levelup-ui.js`). **#157/#158**: o popup de cada Metamagia mostra o texto do livro, lido de `dados/classes/feiticeiro.json` (`textosMetamagia`, `site/js/regras-metamagia.js`). Os resumos do modal de conjuração foram reescritos, e a Persistente mantém a Concentração (com selo V* na salvaguarda de Constituição) e vale para duração de 1 minuto ou mais. **#161**: botão "Remover talento" em cada talento, com confirmação (`removerTalentoDaFicha`, `sheet/talentos.js`); no Iniciado em Magia saem também a instância e as magias dela; atributo e proficiências não são desfeitos (o popup avisa). **#156**: na consulta de Bardo, Bruxo e Feiticeiro, a vaga sobrando em truques ou magias ganha check para adicionar até o limite (`sheet/grimorio.js`). Decisões em `docs/PERGUNTAS-PENDENTES.txt`. Testes: `multiclasse-guerreiro-estilo-luta.spec.mjs`, `metamagia-texto-livro.spec.mjs` + `.test.mjs`, `talento-remover.spec.mjs` + `.test.mjs`, `preparar-magias-vaga-livre.spec.mjs` e um caso novo em `multiclasse-subida.test.mjs`.

- **Entregas sem issue em 2026-11-08**: versão 3.4.1 publicada (notas da Lâmina Maldita, commit `533bc25`). Distâncias da ficha em metros e quadrados do grid, como "9 m (6 q)": deslocamento, sentidos, alcance de magias, invocações e selos de item (`111e889`), e também no texto das descrições de magia (`19e0043`).

- **Fechada em 2026-11-08**: **#141**, `Closes #141` (versão e nota de versão ainda não definidas pelo dono). Patrono de Bruxo Lâmina Maldita (Hexblade) do Guia de Xanathar em `dados/xanathar/bruxo/subclasses_bruxo.json`, fonte "Suplemento 6", níveis 3/6/10/14 do app (o livro de 2014 dá no 1). Magias sempre preparadas (10 magias já existentes no app), Guerreiro Maldito (proficiências por `proficiencias_extra`, inclusive para quem cria o personagem em nível 3+ via `migracoes.js`), Maldição ativa com selo "+N amaldiçoado · crítico 19–20" nos ataques (o +N não entra no total de dano), Espectro Amaldiçoado com ficha técnica, Armadura de Maldições (d6) e Mestre das Maldições. Estado em `char.recursos.lamina_maldita`; regras em `site/js/regras-lamina-maldita.js` e tela em `site/js/sheet/lamina-maldita.js`. A Maldição encerra ao ficar Incapacitado, ao cair a 0 PV e nos descansos. **Atenção:** o Espectro simples (ND 1) não existe nos PDFs do projeto (o Monsters Manual traz só o Dread Specter); as estatísticas em `dados/xanathar/criaturas.json` vieram de memória e precisam de conferência no livro. Fora do escopo: as invocações do Xanathar's (Maldição Enlouquecedora e Maldição Incansável, entre outras). Testes: `regras-lamina-maldita.test.mjs`, `lamina-maldita-dados.test.mjs`, `lamina-maldita.spec.mjs` e `lamina-maldita-multiclasse.spec.mjs`. A suíte completa tem 3 specs que já falhavam antes (`druida-mapa-estelar-gratis`, `ilusionista-espectrais-gratis`, `guardiao-inimigo-favorito-gratis`).

- **Fechada em 2026-11-07** (noite): **#26**, versão 3.4.0 (`Closes #26`). Espécie Warforged do Eberron: Forge of the Artificer (pág. 46 do PDF) em `dados/eberron/especies.json`, fonte "Suplemento 5", com +1 na CA (`bonusCADaEspecie`, `site/js/regras-bonus-especie.js`, somado em `calcCA`), Resistência a Venenoso (`resistenciasDaEspecie`), Vantagem contra Envenenado (`sheet/combate.js`) e escolha de perícia e ferramenta no criador (`ferramenta_especie`). Construto ficou só como texto. Não foi preciso trazer magias nem itens: o Servo Homúnculo e os 9 itens do Eberron já estavam em `dados/tasha/artifice/`. Pontos menores da revisão sem correção: o +1 de CA entra depois do piso da Pele-Casca (CA 12 vira 18, não 17); a ferramenta é escolhida antes do antecedente e, se ele der a mesma, a escolha se perde sem aviso; nenhum teste conclui o assistente inteiro com Warforged. Testes: `warforged.test.mjs` e `warforged.spec.mjs`.

- **Fechadas em 2026-11-07** (revalidação da noite): **#142** e **#146**, ambas "PDF da ficha não baixa" (Android, Chrome), do mesmo autor, fechadas pelo dono como concluídas, sem commit nem PR. O autor nunca respondeu aos dados pedidos; a causa provável era o botão "Gerar PDF" sem listener após re-render, corrigido na 3.3.8 (#144). A #146 foi respondida em 2026-10-19 (a opção de PDF fica dentro da ficha).

- **Fechada em 2026-11-07**: **#148**, versão 3.3.9 (commit `a6c36a6`, `Closes #148`). O traço Porte Poderoso do Golias (`dados/origens/especies.json:187`) não era lido: a carga usava só `char.tamanho` (Força 17 × 7 = 119 kg). `tamanhoParaCarga(tamanho, especie)` (`site/js/regras-carga.js`) sobe um tamanho na carga (× 13,5, Grande = 229,5 kg) e é usada em `getEstadoCarga` (`sheet/inventario.js`), no popup `mostrarCalculoCarga` (`sheet/combate.js`, "Médio, conta como Grande" e o nome do traço) e no criador (`passo-detalhes.js`, `passo-equipamento.js`); `char.tamanho` não muda. A Vantagem para escapar de Imobilizado (Atletismo ou Acrobacia, glossário "Imobilizando") entrou como nota V* nessas perícias só com a condição marcada (`notaEscaparImobilizado`, decisão do dono), fora do cálculo de V/D. Testes, vermelhos antes: `carga-tamanho-especie.test.mjs` (com guarda que varre `dados/` atrás de outra espécie com o traço) e `carga-golias.spec.mjs` (clica no peso do inventário, marca Imobilizado e clica no V*). Sem teste: as duas telas do criador. Fora: carga com Forma Grande ativa (o app não muda o tamanho nela).

- **Fechadas em 2026-10-19** (revalidação de 2026-11-07): **#144** e **#145**, fechadas pelo dono no GitHub com a versão 3.3.8 (commits `43ac1b0` e `4b64e31`, sem `Closes #N`). Causas e testes: #144 — `sheet/impressao.js` montava Características de Classe e Subclasse só com a classe inicial e o nível total (agora percorre `contextosDeClasse()`), e `#btn-print` perdia o listener a cada re-render (delegação no `document`, `_ligarBotoesRecriadosNoRender`); testes `impressao-multiclasse-caracteristicas.spec.mjs` e `pdf-botao-apos-render.spec.mjs`. #145 — `importarPersonagensDetalhado` (`store.js`) carimba `atualizado_em` na importação, para a lápide antiga da nuvem não remover a ficha; relatório copiável em `importacao-ui.js`; testes `importar-personagens.test.mjs` e `home-importar-erro.spec.mjs`. Após a 3.3.8, a #146 relata de novo o PDF sem baixar (ver entrada).

- **Suíte completa em 2026-10-19** (com as correções de #144/#145 no working tree): unidade 5452 testes, 5193 passaram, 257 pulados, 2 falhas; e2e 917, 910 passaram (14,8 min), 7 falhas. Todas as falhas já existiam antes desta rodada:
  - Desatualizadas pela 3.3.6/3.3.7 e corrigidas: a exceção `sheet/migracoes.js:108` em `testes/regras/catalogo/magias-preparo.mjs` virou `:109`, porque o import de `migrarTabelasItensMagicos` (3.3.6) empurrou a linha; isso derrubava os 2 testes de unidade. `grimorio-mago.spec.mjs` passou a esperar "3º Círculo (35)", que são 32 do livro base mais 3 do Tasha. `magias-lista-classe.spec.mjs` passou a aceitar os truques e o 1º círculo de `dados/tasha/mago/magias.json`.
  - Intermitentes, que falham também no código do HEAD: `druida-mapa-estelar-gratis`, `itens-magicos-atributo` ("Amuleto da Saúde", já conhecida), `truque-de-dominio-descricao`, `ilusionista-espectrais-gratis` e `usos-gratis-efeitos-visiveis`. Passam isoladas na maior parte das rodadas. Não investigadas.

- **Fechadas entre 2026-10-05 e 2026-10-19** (revalidações de 2026-10-16 e 2026-10-19):
  - **#143** (3.3.5, P1), corrigida na 3.3.6 e fechada em 2026-10-16: ficha não sincronizava entre aparelhos; o relatório de erro de salvamento trazia `FirebaseError invalid-argument: Nested arrays are not supported` (tentativa 19, documento de 14,2 KB, inventário 9 KB). **Causa raiz no código**: `camposMagicos` (`itens-magicos-catalogo.js:154`, desde a 3.1.0, commit `6dda28c`) copia `tabelas` do acervo para `dados` da instância no inventário, e `tabelas[].dados` é lista de linhas (array de arrays), que o Firestore recusa no `tx.set` de `salvarPersonagemCloud` (`auth.js`), que não sanitiza. 55 dos 350 itens mágicos têm tabela (Amuleto dos Planos, Anel de Resistência, Armadura Encantada, Baralho das Muitas Coisas, Cajado da Cura...). A gravação local funciona, então só a nuvem fica para trás; a divergência relatada (itens e PO diferentes no outro aparelho) é consequência direta. A varredura de `dados/` não achou outro array aninhado. Sem reprodução com Firebase real. **Correção**: cada linha da tabela passa a ser gravada como `{ celulas: [...] }` (`site/js/regras-tabelas-item.js`: `tabelasParaGravar`, `celulasDaLinha`, `normalizarTabelasInventario`), em três pontos: na origem (`camposMagicos`), na abertura da ficha (`migrarTabelasItensMagicos`, `sheet/migracoes.js`) e no envio à nuvem (`salvarPersonagemCloud`, para ficha ainda na fila ou não reaberta). `htmlTabelasItemMagico` lê os dois formatos (o acervo continua em array). Testes, ambos vermelhos antes: `item-magico-sem-array-aninhado.test.mjs` (todos os 55 itens com tabela, montados por `montarItemInventario`) e `item-magico-tabela-sincroniza.spec.mjs` (ficha no formato antigo é migrada e o detalhe, aberto por clique, mostra a tabela). O envio à nuvem não tem prova automatizada (não há Firebase nos testes). Regressão: 109 testes de unidade (catálogo, `multiclasse-fundacao`, sync, store) e 133 e2e de itens mágicos, pergaminho e Artífice; 1 falha, a intermitente "Amuleto da Saúde: PV máximo" (`itens-magicos-atributo.spec.mjs`), que falhou também sem a correção (1 de 5 rodadas isoladas).
  - **#125**, versão 3.1.3 (commit `570d7bf`): o modal "Item Customizado" ganhou o bloco "Pagar" no rodapé da criação (valor + moeda, padrão PO; o campo de preço em texto livre saiu do formulário; itens antigos continuam exibindo o preço gravado). Cobra sempre que há valor, só depois de o formulário validar, e não grava nada no item; o modal de edição não tem o bloco. Lógica comum em `preco-informado-ui.js` (`htmlCampoPrecoInformado`, `cobrarPrecoInformado`), usada também pelo modal do item mágico. Testes: `item-customizado-compra.spec.mjs`, `item-magico-preco-informado.spec.mjs`.
  - **#128**, versão 3.1.1 (commit `0320f9d`): a troca de truque é regra da casa (o livro só permite ao Mago). `avisoTrocaTruqueForaDoLivro` (`regras-preparo-magias.js`) gera o aviso; `hp-descanso.js` e `grimorio.js` o exibem para quem não é Mago. Regra da casa mantida (`PERGUNTAS-PENDENTES.txt`). Testes: `troca-truque-aviso.test.mjs`, `troca-truque-aviso-livro.spec.mjs`.
  - **#133**, versão 3.1.1: `moedas.js` ganhou `proximaDenominacaoMenor` e `converterParaMenor` (usam as taxas customizadas); botão "↓" (`data-moeda-conv-baixo`) em cada linha da Carteira, linha ajustada para 360 px. Testes: `moedas-converter-menor.test.mjs`, `carteira-converter-baixo.spec.mjs`.
  - **#134**, versão 3.1.1: item personalizado de Armadura grava `tipo_armadura`, `requisito_forca` e `furtividade` (`TIPOS_ARMADURA` em `item-customizado-form.js`); `sheet/inventario.js` mostra o selo de proficiência e `htmlResumoItemCustomizado` (CA, requisito, furtividade, custo e peso). CA e penalidades não mudaram. Testes: `item-customizado-armadura.test.mjs` e `.spec.mjs`.
  - **#130, #131, #135, #138**, versão 3.0.22 (commit `cad4033`): ver a nota da 3.0.22 abaixo. #130: `padding-right: 24px` e `overflow-wrap: anywhere` em `.opcao-grid.densa .opcao-card > .opcao-nome`. #131: `mostrarBuscaMagia` cruza entrada do grimório sem par no acervo com `magias_customizadas`. #135: `htmlPropriedadesEMaestria` fora do `if (d.categoria)`. #138: `tempoConjuracaoMagiaValido` olha só o trecho antes da primeira vírgula.
  - **#103**, fechada em 2026-10-05: parte (b) na 3.1.1 (`Refs #103`), parte (a) respondida na issue (as 10 variantes do Pergaminho Mágico estão em Itens Mágicos desde a 3.1.0). Regra pura em `regras-pergaminho.js`; grade de cards em `pergaminho-ui.js`; o Pergaminho sai da listagem de Equipamento só na ficha (`ctx.permitirMagicos`); `consumirPergaminho` (`regras-magias-itens.js`) após conjuração confirmada. Testes: `pergaminho-magico.test.mjs` e `.spec.mjs`. Limitação: a grade não filtra pela lista de classe do leitor.
  - **#95**, versão 3.2.0 (commit `e803623`, `Closes #95`): classe Artífice (Tasha's, versão 2024) com as cinco subclasses e Replicar Item Mágico; o pedido alternativo (classe customizada) segue em #40.
  - **#129**: fechada pelo dono em 2026-10-05 sem commit, após a triagem não reproduzir (`mago-mestre-das-armas-descanso.spec.mjs`); se o autor reabrir, perguntar se o Mago tinha magias preparadas de círculo 1+.
  - **#93**: fechada como concluída no GitHub em 2026-10-03, sem commit nosso. O que ficou de fora quando fechou (entregue só a parte dos itens, na 3.1.0): sentidos concedidos por magia e por traço/subclasse, Sismoconsciência, e o Guardião 18 só entra pela classe. Se voltar a ser pedido, abrir issue nova.
- **Entregas sem issue entre 3.2.0 e 3.3.5 (2026-10-06 a 2026-10-09)**: Artífice e selo de origem do livro (3.2.0); ataques, mãos e atributo do modificador por item (3.2.1); Necromante, Familiar, Forma Selvagem, Invocações do Bruxo e espécie Renascido (3.3.0); cabeçalho retrátil no celular; correções de CA com Armadura Arcana e Invocar Morto-Vivo (3.3.1); sincronização que não sobrescreve a nuvem com cópia antiga e relatório do erro ao salvar (3.3.2 — é esse relatório que trouxe o diagnóstico da #143); espaços do inventário reordenáveis e categoria Componentes de Magia (3.3.3); itens mágicos de mão (3.3.4); Vitalidade Vazia e Banquete de Heróis (3.3.5); Recuperação Arcana com botões, truque concedido por subclasse e fontes com rótulos genéricos/atribuição do SRD 5.2.1. Detalhe nos commits.

- **Rodada 3 (2026-10-05), sem issue própria além da #125**: (1) a Poção de Cura sai da listagem de Equipamento na ficha, como o Pergaminho Mágico: o filtro agora vale para todo registro reaproveitado pelo acervo mágico (`nomesReaproveitadosDoEquipamento`), só com `ctx.permitirMagicos`; o criador lista tudo; fichas antigas não precisam de migração (`pocao-cura-so-magicos.spec.mjs`, `itens-nomes-so-magicos.test.mjs`). Isto resolve o item "pendente de aprovação do dono" da rodada 2. (2) Cada moeda tem cor própria no cabeçalho do inventário e no saldo do modal da Carteira (`COR_MOEDA` e `htmlCarteira` em `moedas.js`, contraste >= 4,5:1 contra branco); `formatarCarteira` segue texto puro para impressão/PDF/"Disponível" do grimório (`moedas-html-carteira.test.mjs`, `carteira-cores.spec.mjs`). Ao mudar o tema/fundo do app, revisar `COR_MOEDA`.

- **Seletor de itens no celular (versão 3.1.2, 2026-10-05)** — pedido do dono, sem issue: modal "Adicionar Item" com altura fixa e categoria em dropdown, categoria "Todos" (busca em todas as categorias, limite de 80 resultados), ajuste ao teclado virtual (`site/js/modal-teclado.js`), destaque da raridade ativa e botões "Loja" e "Novo Espaço". Teclado virtual provado só por simulação de `visualViewport`; falta conferir em iPhone/Android reais.

- **Entregues em 2026-10-05 (rodada 2), versão 3.1.1**: #128, #133, #134, parte (b) da #103 e, sem issue própria, o preço informado ao adicionar item mágico e a auditoria de itens duplicados. Causas, arquivos e testes na nota "Fechadas entre 2026-10-05 e 2026-10-16", acima. **Preço informado**: o modal de item mágico (`itens-magicos-ui.js`) ganhou campo de preço no rodapé (`interpretarPrecoInformado` em `moedas.js`); cobra sempre que há valor, independe do flag Comprar e não grava nada no item; também ganhou trava contra abertura/confirmação em duplicidade. Testes: `preco-informado.test.mjs`, `item-magico-preco-informado.spec.mjs`. **Auditoria de duplicados**: `scripts/auditar_itens_duplicados.py` gera `docs/AUDITORIA-ITENS-DUPLICADOS.md` (o script regera A, B e C e preserva a seção D, escrita à mão); duplicatas reais: Pergaminho Mágico (Truque), Pergaminho Mágico (1º Círculo) e Poção de Cura; teste-guarda `itens-duplicados-catalogo.test.mjs`. **Pendente de aprovação do dono**: tirar a Poção de Cura da listagem de Equipamento (hoje continua listada); qualquer filtro generalizado deve valer só com `ctx.permitirMagicos`. #107 fora desta rodada. **Regressão**: 230 e2e nas suítes de troca de truque, carteira, item customizado, pergaminho, trocas, descanso, itens mágicos, loja, inventário e ficha (229 passaram na primeira rodada; `itens-magicos-atributo.spec.mjs` "Amuleto da Saúde: PV máximo sobe ao sintonizar" falhou uma vez sob carga e passou nas três reexecuções isoladas, uma delas só no retry: intermitente); unidade 5106 testes, 4848 passam, 1 falha antiga (`gatilhos-ui-cobertos`).

- **Corrigidas em 2026-10-05 (versão 3.0.22)**: #130, #131, #135, #138 (bugs abertos na 3.0.21). Causas e testes na nota "Fechadas entre 2026-10-05 e 2026-10-16", acima. Regressão: 208 e2e nas suítes de grimório, magia, item customizado, descanso, trocas e inventário (0 falhas); unidade 5065 testes, 1 falha antiga (`gatilhos-ui-cobertos`). #129 segue aberta, não reproduzida.

- **Entregue na versão 3.1.0 (2026-10-05)** — melhoria do dono do produto, **sem issue**: itens mágicos do Livro do Mestre (capítulo 7). 350 itens traduzidos e catalogados (`dados/livro-do-mestre/capitulo7/`, extração e curadoria em `scripts/livro-do-mestre/`); na ficha: categoria Itens Mágicos no Adicionar Item, bônus automáticos (CA, salvaguardas, ataque/CD de magia, ataque/dano de arma), atributo em jogo (Cinturão de Força do Gigante, Amuleto da Saúde, Pedras Ioun, aumentos permanentes de Manuais/Tomos/Livros), cargas e usos com recuperação no Descanso Longo, magias conjuradas pelo item, resistências/imunidades/deslocamento/sentidos/vantagens passivos e aviso de sintonização restrita. Dez planos de implementação (em `docs/superpowers/plans/`, não versionados). Corrigidos no caminho, sem issue: PV com o Amuleto da Saúde ao editar Constituição/reverter/ASI/talento/dádiva, rótulo "(Rolado: N)" do level-up, Exaustão nos Deslocamentos especiais fixos, Visão às Cegas do Guardião multiclasse e itens duplicados em Deslocamento/Condições. **Limitações de modelo conhecidas** (itens que exigem vocabulário novo: voo condicional do Manto do Morcego, imunidade à magia Mísseis Mágicos do Broche Protetor, Visão no Escuro a 30 cm dos Olhos de Visão Minuciosa, aliados em auras, restrições de uso das magias de itens, Túnica das Estrelas, Cubo de Invocação, Lâmina e Pedra da Boa Sorte, Cabras de Marfim, Elmo do Brilho) estão em `scripts/livro-do-mestre/GUIA-MECANICA.md`. Tocam as issues abertas **#103** (parte (a) respondida) e **#93** (sentidos por item entregues), registradas nas entradas delas.

- **Entregues na versão 3.0.21 (2026-10-03)**: #120, #100, #104, #101, #80, #83 — oráculo vermelho antes de cada uma.
  - **#120**: `equipamento_aventura.json` tinha 12 de 82 itens com descrição e `ferramentas.json` só a tabela. `scripts/extrair_descricoes_equipamento.py` preenche as descrições (só onde estavam vazias) e os `detalhes` (Usar Objeto, Fabricação, Variantes) a partir de `Equipamento.md`; a loja ganhou a categoria Ferramentas (`montarFerramentasLoja`, uma entrada por variante de Instrumento Musical e Kit de Jogos). Testes: `equipamento-descricoes.test.mjs`, `loja-ferramentas.spec.mjs`.
  - **#100**: categorias que não são arma ficam em `dados.tipo_item` (`TIPOS_ITEM`), separadas de `dados.categoria`, que continua só de arma (decide proficiência/ataque). Testes: `item-customizado-form.test.mjs`, `item-customizado-categoria.spec.mjs`.
  - **#104**: propriedades como chips (lista do livro + personalizada com nome/descrição); `dados.propriedades` segue string, `dados.propriedades_personalizadas` guarda as descrições. Testes: `item-customizado-propriedades.test.mjs` e `.spec.mjs`.
  - **#101**: Categoria, Atributos e Raridade/sintonização em `<details class="ic-secao">` (criação recolhida; edição abre a seção com dado; erro de dano abre Atributos). Nome, Descrição e Preço ficam fora. Helper de teste `abrirSecoesItemCustom`. Teste: `item-customizado-secoes.spec.mjs`.
  - **#80**: `char.inventario_locais[]` (`{id, nome, conta_peso}`) + `item.local`; seção por local, seletor "mover para" por item, editar/remover (itens voltam à Mochila); `getPesoTotalInventario(inventario, locais)` ignora local com `conta_peso:false`. O "peso da própria linha" do pedido é o do item-bolsa, que continua contando. Testes: `inventario-locais.test.mjs` e `.spec.mjs`.
  - **#83**: modal "Modificadores" no card de Condições; entradas manuais em `efeitos_magicos` (`modificador_manual` para CA, iniciativa, ataque e CD de magia; `tipo:'deslocamento'` para deslocamento, voo, natação e escalada), todas `temporario:true` (saem no Descanso Longo). Fora do escopo: bônus no ataque com arma e CA base de aliado. Testes: `modificadores-manuais.test.mjs` e `.spec.mjs`.
  - Texto: a guarda `ui-textos-acentuados.test.mjs` passou a olhar também texto antes de `${...}` e achou mais rótulos sem acento (Condições, Espécie, Nível...), corrigidos.
- **Entregues na versão 3.0.20 (2026-10-03)**: melhorias #102, #110, #118, #106, #99, #98, #111, #123 — oráculo vermelho antes de cada uma.
  - **#102**: o catálogo já traz "Usando um Espaço de Magia de Círculo Superior." no início do `circulo_superior` (134 magias), então trocar só o rótulo duplicaria a frase. `circuloSuperiorHtml(texto, circulo)` (`utils.js`) monta o bloco inteiro: frase do livro em negrito e depois a descrição (acrescenta a frase quando a magia personalizada não a tem; truque mantém "Aprimoramento de Truque."); substituiu `rotuloCirculoSuperiorHtml` nos 8 pontos de exibição. `dados/` não mudou.
  - **#110**: `open` fixo nos `<details data-details-id="grimorio-mago-circulo-N">` de `sheet/magias.js`. Spec: `grimorio-mago-recolhido.spec.mjs`.
  - **#118**: três telas já mostravam "Classes:"; `classesDaMagiaHtml` (`utils.js`) passou a servir todas e entrou no cartão expandido da ficha, nos dois modais de troca do Descanso Longo e no seletor da subida de nível.
  - **#106**: só o Aasimar (as 3 formas viram descrições dentro do card da Revelação Celestial; a impressão lista traços em linha e já os mostrava). Os 6 sub-traços da Ancestralidade Gigante ficaram como estão.
  - **#99**: não era dado gravado, eram ~85 rótulos fixos sem acento em ~20 arquivos de `site/js`. Guarda `ui-textos-acentuados.test.mjs` (varre só texto exibido: nós HTML, title/placeholder, toast, label/rotulo/titulo/texto/msg/erro/dica) e spec `textos-acentuados-ficha.spec.mjs`.
  - **#98/#111/#123**: campos opcionais `circulo_superior`, `fonte` (até 40 caracteres) e `classes` (só classes conjuradoras, `CLASSES_CONJURADORAS` em `dados-classes.js`) em `magias_customizadas[]`, normalizados por `normalizarMagiaPersonalizada`. `classes` vazio = todas (fichas antigas inalteradas); a grade de Preparar Magias filtra por classe da superfície ativa e a injeção ao salvar "ocupa vaga" só acontece se a classe da superfície estiver marcada. Testes: `magia-personalizada-campos-novos.test.mjs` e `.spec.mjs`.
- **Corrigidas na versão 3.0.19 (2026-10-03)**: #119, #124, #122 — todas com oráculo vermelho antes da correção.
  - **#119**: o passo de troca do Descanso Longo só existia para as cinco classes com Maestria em Arma, e `maestrias_arma` é um array único. O talento ganhou vaga própria (`char.maestria_talento`, gravada em `aplicarEfeitoTalento`) e passo próprio (`abrirModalTrocaMaestriaTalento`, botão "Trocar Arma do Talento"); ficha antiga sem o campo oferece todas as maestrias atuais como "a que sai". Testes: `maestria-talento-troca.test.mjs`, `mestre-das-armas-troca-descanso.spec.mjs`.
  - **#124**: desde a #46 a personalizada "ocupa vaga" não tinha cartão em nenhuma grade fora do Mago. `personalizadasOcupaVagaParaGrade` (`grimorio.js`) a põe na grade de círculos das superfícies `preparadas`, com badge "Personalizada"; "sempre preparada" continua fora. Na 3.0.20 o #123 entrou nesse mesmo ponto: com `classes` marcadas na magia, ela só aparece nas classes marcadas. Testes: `magia-personalizada-grade-preparadora.test.mjs`, `magia-customizada-preparar-preparadora.spec.mjs`.
  - **#122**: três causas. (1) `salvarPersonagem` carimbava `atualizado_em` mesmo sem mudança e `renderSheet` grava em várias migrações a cada abertura: agora conteúdo idêntico não carimba/envia, e a abertura da ficha grava com `preservarCarimbo`. (2) A exclusão era `deleteDoc`, e o outro aparelho recriava o personagem ("só local"): agora é lápide no mesmo documento (`removido`, `removido_em`), reconciliada por `site/js/sync-merge.js`. (3) A nuvem só era consultada ao renderizar a home: a ficha agora puxa o documento da nuvem antes de abrir (limite de 2,5 s) e a home sincroniza ao voltar ao primeiro plano. Sem merge por campo (ver `PERGUNTAS-PENDENTES.txt`). Testes: `store-salvar-sem-mudanca.test.mjs`, `sync-merge.test.mjs`, `ficha-abrir-nao-carimba.spec.mjs`. O caminho com Firebase real não tem prova automatizada: roteiro manual no plano `2026-10-03-bugs-media-e-media-alta-119-124-122.md` (Task 6, Step 5).
- **Corrigidas na versão 3.0.18 (2026-10-02)**: #121, #116, #115, #117 — todas com oráculo vermelho antes da correção.
  - **#121**: `pagarCusto` (`moedas.js`) sempre passava por `retirarValor`, que soma tudo em cobre e redistribui. Passou a delegar a `removerQuantidadeMoeda(moedas, c.tipo, c.qtd)` (só converte quando a pilha da denominação não cobre); custo de quantidade 0 continua com sucesso. Testes: `moedas-pagar-custo.test.mjs` (novo, nasceu com 2 falhas) e teste novo em `itens-seletor-ficha.spec.mjs` com clique em comprar (nasceu vermelho).
  - **#116**: a quebra automática de concentração só reconhecia a condição literal Incapacitado. Novo `site/js/regras-condicoes.js` (`estaIncapacitado`: Incapacitado, Atordoado, Inconsciente, Paralisado, Petrificado), usado na transição em `sheet/condicoes.js` (compara antes/depois, então trocar Paralisado por Atordoado não quebra de novo) e na exceção do Sentido de Perigo em `sheet/combate.js`. Testes: 3 de unidade em `condicao-concentracao.test.mjs` (nasceram vermelhos) e 2 e2e em `condicao-concentracao.spec.mjs` (Paralisado quebra, Caído não; vermelho confirmado revertendo só o gatilho). Sem teste da troca Paralisado→Atordoado, pois a transição está inline no handler do modal.
  - **#115**: hipótese confirmada. Em `subirDeNivel` (`levelup.js`) o PV retroativo era calculado antes de `aplicarASITalento`, então o +1 CON do talento (ex.: Resistente) ficava sem retroativo. Agora o delta restante de CON após o talento é aplicado uma vez e `modConDepois` é atualizado (o bloco da capstone não recontabiliza). Teste: `talento-asi-con-pv-retroativo.test.mjs` (novo; o caso do talento nasceu com `0 !== 12`, o caso de ASI padrão é guarda de regressão). Fichas que subiram de nível com esse talento antes da 3.0.18 continuam com o PV antigo (1 PV por nível para cada +1 de modificador que faltou); a nota de versão informa o fato sem apontar tela. Pendente: caminho de correção para fichas já afetadas — nenhum campo edita o PV máximo de forma permanente, e "⚙ PV Max" (`pv_max_override`) é um override temporário que não acompanha subidas de nível seguintes.
  - **#117**: reproduzida (a triagem dizia "não reproduzida"). Print da issue: modal "Descanso Longo Concluído" de Mago com três botões, "Manter Tudo" cortado na borda esquerda. Causa: `.modal-acoes` (`css/app.css`) é flex com `justify-content: flex-end` e `.btn` tem `white-space: nowrap`; a soma dos botões maior que a largura vaza pela esquerda, área sem rolagem. Medido `left` de -70 px em 360 px e -46 px em 384 px. Correção: `flex-wrap: wrap` em `.modal-acoes`, que vale para todo rodapé de modal. Teste: `modal-acoes-celular.spec.mjs` (novo, 3 viewports, clica em "Manter Tudo"; 3 falhas antes, 3 passam depois). Outros modais com muitos botões não foram conferidos um a um.
  - Regressão: unidade 4366 testes, 4108 passaram, 1 falha pré-existente e não relacionada (`gatilhos-ui-cobertos.test.mjs`, "a lista de gatilhos sem cobertura só encolhe": `druida-forma-acao=encerrar`, `sortudo-acao=vantagem`, `sortudo-acao=desvantagem`); e2e `itens-seletor-ficha`, `condicao-concentracao`, `modal-acoes-celular`, `notas-versao` e `reportar-problema` — 28 specs, 0 falhas. Não rodada a suíte e2e inteira.
- **Fechadas na versão 3.0.17 (2026-09-22)**: #105, #61. **Causa raiz**: truque e magia concedida gravados sem carimbo `classe` em vários pontos (criador, assistente de subida, troca de truque do grimório e ganho automático de magia de subclasse) — com uma única superfície de conjuração o contador tolerava o campo ausente (RULING R-B), mas ao ganhar a 2ª classe conjuradora todo truque/magia sem carimbo virava ambíguo entre as classes, zerando a contagem das duas em "Preparar Magias" e liberando escolher truques a mais. Três decisões do dono do produto fecharam o desenho: (1) truque/magia de ficha antiga sem `classe`, quando ambíguo entre as classes atuais do personagem, pergunta ao jogador em vez de adivinhar; (2) truque da outra classe aparece travado na grade, e o excedente (truque a mais já gravado) fica marcado em vermelho em vez de escondido; (3) em "Preparar Magias", cada classe mostra só as próprias, com a magia concedida por subclasse presa à classe dona e talento/espécie agrupados em "Outras origens". Regressão completa (Step 5 da Task 6): unidade 4357 testes, 4099 passaram, 1 falha pré-existente e não relacionada em `gatilhos-ui-cobertos.test.mjs` (a lista de gatilhos sem cobertura só pode encolher — 3 itens ainda pendentes, já presentes antes desta rodada: `druida-forma-acao=encerrar`, `sortudo-acao=vantagem`, `sortudo-acao=desvantagem`); e2e das suítes tocadas (multiclasse, levelup, magia, grimorio, truque, criador, preparar, issue105, trocas) — 260 specs, 0 falhas. **Correção posterior ao commit inicial (2026-09-23, achado de campo — ficha real do usuário, Bardo 3/Bruxo 1)**: caster do tipo "conhecidas" (Bardo, Bruxo, Feiticeiro — `tipo_conjuracao` em `dados-classes.js`) abre o modal em modo consulta (`somenteConsulta`), que nunca renderiza `data-truque-check` — truque desse tipo de classe é escolhido no assistente de subida, não marcado nesta tela. O excedente de truques (decisão 2, acima) também acontece numa classe assim, e sem check nenhum o jogador não tinha NENHUM caminho nesta tela para tirar o excedente ("não consigo nem selecionar nem desmarcar"). Corrigido em `sheet/grimorio.js`: o cartão selecionado E acima do limite libera o check para REMOVER (nunca para adicionar); fora do excedente, a classe "conhecidas" continua sem check nenhum, como sempre foi. Regressão: 263 e2e nas mesmas suítes (0 falhas), unidade sem falha nova.
- **#76, fechada na versão 3.0.9** (commit `59dc133`, 2026-09-20): mapeadas 17 características de classe/subclasse com uso grátis limitado, em 9 classes. 8 corrigidas de verdade:
  - **Uso ÚNICO** (`gratis_usado` booleano, via `featureConcedeUsoGratisSemEspaco`/`_concederMagiaAutomatica` em levelup.js): Contatar Patrono (Bruxo 9), Destruição do Paladino (Paladino 2), Montaria Fiel (Paladino 5).
  - **Uso MÚLTIPLO/escalado por atributo** (adaptador novo, `site/js/regras-usos-gratis-magia.js`, lido por sheet/magias.js — lê/escreve o MESMO `char.recursos.<classe>.*` que os painéis de recursos já liam): Inimigo Favorito e Reforços Feéricos/Andarilho Nebuloso (Guardião), Mapa Estelar (Druida/Círculo das Estrelas).
  - **Migração de verdade** (não só correção nova): Criaturas Espectrais (Ilusionista), Manto de Majestade (Bardo/Glamour) e Destruição do Paladino tinham BOOKKEEPING PRÓPRIO com botão dedicado que só toastava "conjurado gratuitamente" sem tocar no `gratis_usado` real — achado em revisão, não no comentário original da issue. Os três botões antigos (e o estado que eles liam) foram APAGADOS, não só desligados; o card de Características de Classe agora mostra "Ver Magias" para essas, e o botão real vive só na lista de Magias.
  - Suprimido também o toggle/contador GENÉRICO do card (`data-toggle-uso`/`data-usar-habilidade`, `char.usos_habilidades`) para as 8 características acima — sem isso, o card abriria uma terceira/quarta UI, desincronizada, para o mesmo uso.
  - **Fora desta rodada, de propósito**: Companheiro Dracônico (Feiticeiro 18) — a magia (Invocar Dragão) não é concedida automaticamente, o bônus de uso grátis só existe SE o jogador já a escolheu por outro caminho; teria de ser um mecanismo novo (detectar se já conhece, marcar retroativo), não os dois já construídos. Terceiro Olho (Mago 10) — é um efeito temporário ESCOLHIDO por Ação Bônus (3 opções, só 1 é magia), não uma conjuração; não tem onde pendurar um botão "Grátis" de magia. Intervenção Divina (Clérigo) e Recuperação Natural (Druida) ficaram fora por decisão do dono do produto — "conjure qualquer magia que você já conheça" pede um seletor que não existe hoje.
  - Cobertura: 4257 testes de unidade (0 falhas), 456 specs e2e (0 falhas, 1 flake sob paralelismo confirmado — passa consistente isolado). 3 bugs reais de dupla-contabilidade encontrados e corrigidos em revisão ANTES do commit (Manto de Majestade, colisão de nome "Passo Nebuloso" com o talento Tocado Por Fadas, Destruição do Paladino) — nenhum chegou a ser publicado.
- **Fechadas na versão 3.0.8** (commit `ea43e7d`, 2026-09-18): #81, #67, #78, #62 (corrigidas com teste); #79 e #66 (investigadas, não reproduziram — fechadas com teste de regressão, sem alteração de produção). Histórico do que cada uma era fica só no commit e no GitHub a partir daqui; esta lista não guarda issue fechada.
- **Cluster "magia/truque personalizado"**: #68, #71, #73, #74 fechados na 3.0.7; #78 fechado na 3.0.8; #75/#92 fechados na 3.0.10; #77 fechado na 3.0.11. #98 (círculo superior em magia personalizada), #111 (fonte/livro), #123 (classes com acesso) e #124 (aparecer em "Preparar Magias" do Clérigo) são os membros abertos do cluster — #123 é pré-requisito de #124 e #118; planejar como uma rodada só.
- **Cluster "item personalizado"** (triagem de 2026-09-22): #100 (categorias), #101 (seções colapsáveis), #104 (seletor de propriedades) mexem no mesmo formulário — planejar como uma rodada só para não refazer o layout três vezes.
- **Triagem de #102–#114 em 2026-09-22**: dos dois bugs, #105 teve causa raiz confirmada no código (truque gravado sem carimbo `classe`) e #114 tinha hipótese forte sem reprodução em dispositivo (âncora de download revogada antes do navegador móvel ler o blob) — corrigida e fechada no mesmo dia, ver abaixo. Duas melhorias pedem algo que já existe (#108, #112) e uma é conteúdo de livro fora do escopo (#109).
- **Triagem de #82–#94 em 2026-09-20**: as 5 marcadas bug (#85, #86, #87, #89, #91) foram todas CONFIRMADAS com causa raiz no código — nenhuma virou "não reproduz" ou "não é bug". Duas (#91, e o #76 antes dela) compartilham o mesmo padrão: característica com escolha entre sub-opções, card genérico não oferece seletor. #89 foi confirmada por teste isolado (harness de unidade), sem precisar reproduzir em navegador. As 7 melhorias (#82-#84, #90, #92-#94) tiveram o pedido conferido contra o código (não é "bug", não tem causa raiz a achar) — duas boas candidatas a consolidar com issues já na lista (#82→#37, #92→#75).
- **Fechadas na versão 3.0.10** (commit `2e334ee`, 2026-09-20): #85, #86, #87, #89, #91, #37, #82, #75, #92 — todas corrigidas com TDD (RED confirmado antes de cada GREEN) e e2e com clique real para toda mudança visível. Item customizado com categoria de arma decidiu mostrar a maestria como badge INFORMATIVO, não gated por `char.maestrias_arma` — esse array só aceita nomes de armas do catálogo (o modal de escolha de maestria, `sheet/maestrias.js`, nunca ofereceria um item customizado), gatear do mesmo jeito deixaria o campo sempre inerte. Regressão completa: 4279 testes de unidade (1 falha pré-existente e não relacionada, `druida-forma-acao=encerrar` em `gatilhos-ui-cobertos.test.mjs`, já presente antes desta rodada — não investigada, fora do escopo destas 9 issues), e2e sem falhas nas suítes tocadas (item-customizado, magia-personalizada, aasimar, modal-rodape, pv-max-override, vigoroso-levelup, edicao-manual-atributos, multiclasse-caracteristicas/handlers). `iniciar_servidor.ps1` ficou modificado no repo desde antes desta rodada, sem relação com nenhuma destas issues — não commitado de propósito.
- **Fechadas na versão 3.0.11** (commit `3006455`, 2026-09-20): #84, #90, #77 — as três "mais tranquilas" que sobraram depois da rodada anterior.
  - **#84**: renomeou só o texto do botão (`inventario.js`), sem lógica nova.
  - **#90**: os dois cards "Trocar Magias/Truques (Opcional)" do assistente de level-up (`levelup-cards.js`) viraram `<details>` sem `open` — nascem minimizados, clique real no `<summary>` revela o conteúdo. Dois specs e2e pré-existentes (`levelup-trocas-multiplas.spec.mjs`, `trocas-conjurador.spec.mjs`) precisaram de um clique de expansão a mais para continuar achando `.opcao-card` visível.
  - **#77**: reverteu PARCIALMENTE a decisão da #46 em `mostrarBuscaGrimorio` (`sheet/grimorio.js`) — a #46 excluiu TODA magia personalizada da lista paga de cópia, mas só tinha em mente a personalizada "sempre preparada" (nunca sai do grimório de verdade). A personalizada "ocupa vaga" (`sempre_preparada:false`, issue #71) PODE sair do grimório, e agora que sai, volta a aparecer na lista paga (50 PO/círculo), com uma badge "Personalizada" para não confundir com o acervo. A personalizada "sempre preparada" continua de fora (teste de contraste específico para isso). O caminho de volta GRÁTIS que já existia (re-marcar "sempre preparada" no formulário de edição) não foi removido — a issue pediu só para adicionar o caminho pago em `mostrarBuscaGrimorio`, não para fechar o outro; ver se o dono do produto quer essa segunda parte numa rodada futura.
  - Regressão: unidade sem novas falhas (mesma 1 pré-existente de sempre); e2e 61/61 nas suítes tocadas (levelup, troca, grimório, magia-customizada, item-customizado).
- **Fechadas na versão 3.0.12** (commit `a0f9c53`, 2026-09-20): #97, #96.
  - **#97**: `rotuloCirculoSuperiorHtml(circulo)` (utils.js, função pura, nova) decide o rótulo — vazio pra truque (círculo 0), "Em círculos superiores:" pra magia de círculo 1+. Substituído em OITO pontos que renderizavam `magia.circulo_superior` com o rótulo fixo hardcoded: `sheet/grimorio.js` (3×), `sheet/impressao.js`, `sheet/magias.js`, `levelup-ui.js`, `opcoes-dominio.js`, `creator/passo-magias.js` (achado ao conferir de novo depois do relatório de exploração inicial, que só tinha listado sete).
  - **#96**: dois pedidos na mesma issue. (a) o modal de detalhe de item do inventário (`mostrarDetalheItemSheet`) ganhou uma função extraída, `htmlPropriedadesEMaestria`, que já existia só pro bloco de arma de CATÁLOGO — agora reusada também pro bloco de item CUSTOMIZADO com categoria, então a arma personalizada mostra a descrição de cada propriedade e da maestria, formatada, igual a uma arma do livro. (b) a badge "Maestria: X" de uma arma customizada voltou a ser CONDICIONAL, gated por `char.maestrias_arma` (mesma regra da arma de catálogo, revertendo a decisão "informativa incondicional" tomada na correção do #82) — e pra essa condição fazer sentido de verdade, `armasCustomizadasDoInventario` (`regras-equipamento.js`, função pura, nova) faz a arma customizada com categoria ENTRAR na lista de escolha do modal "Definir Maestrias" (`sheet/maestrias.js`, dois call sites: o modal completo e a troca por Descanso Longo), filtrada pela MESMA regra de proficiência (`armasElegiveisMaestria`) que já decide isso pra arma de catálogo.
  - Achado durante a regressão: dois specs e2e pré-existentes quebraram por motivos NÃO relacionados a #96/#97, mas a rodadas anteriores do mesmo dia — `item-customizado-arma-magia.spec.mjs` (issue #96 mudou a regra da badge; atualizado pra refletir) e `magia-classe.spec.mjs` (issue #90, cedo mais hoje, não tinha pego esse terceiro lugar que checa `#levelup-troca-magia`; corrigido com o mesmo clique de expansão dos outros dois).
  - Regressão: unidade sem novas falhas (mesma 1 pré-existente de sempre, 4287 testes); e2e sem falhas nas suítes tocadas (maestria, grimório, magia-customizada, magia-classe, multiclasse-handlers, impressão, item-customizado, truque, pdf, criador).
- **Fechada na versão 3.0.13** (commit `daa8b9e`, 2026-09-20): #59.
  - Planejada em modo Plan antes de implementar (escopo tocava 6 arquivos do motor de level-up) — o plano copiou o padrão já pronto e funcional do step `proficiencias_classe_nova` (`levelup-flow.js`), que o próprio backlog tinha registrado errado como "buraco" numa triagem anterior: já estava corrigido.
  - Novo módulo puro `site/js/regras-ordem-classe.js` (`ORDEM_CLASSE`) extrai Ordem Divina/Primal de `creator/comum.js` — `levelup-flow.js` (roda dentro da FICHA) não podia importar `CLASSES_ESCOLHAS` direto do criador porque `creator/comum.js` importa `creator/wizard.js` de volta (import circular com efeito colateral de estado do criador). `creator/comum.js` passou a montar `CLASSES_ESCOLHAS.Clérigo.ordem_divina`/`Druida.ordem_primal` a partir do módulo novo — mesmos valores, testado byte a byte.
  - Novo step `ordem_classe_nova` (`levelup-flow.js`/`levelup-cards.js`/`levelup-ui.js`/`levelup-validations.js`/`levelup.js`), mesmo gate de `proficiencias_classe_nova` (só no primeiro nível NAQUELA classe, nunca no primeiro nível do personagem). Grava `escolhas_classe.ordem_divina`/`ordem_primal` e, para "Protetor", empurra `'Armas Marciais'`/`'Armadura Pesada'`(ou `'Armadura Média'` pra Druida) em `proficiencias_extra` — mesmo texto literal que `creator/wizard.js` já grava na criação, lido pelas mesmas `temProficienciaArma`/`temProficienciaArmadura` (`regras-equipamento.js`) que já existiam.
  - **Achado durante a implementação**: `montarConjuracao` (`levelup-flow.js`) tinha um comentário documentando `getBonusTruquesOrdem` como NO-OP no cálculo de truques ganhos, com a premissa explícita "ordem_divina/ordem_primal não muda dentro de uma mesma chamada de subirDeNivel" — a #59 quebra exatamente essa premissa (a Ordem passa a ser escolhida NA MESMA sessão que a classe entra). Corrigido: o lado "truques Novo" agora simula a escolha PENDENTE desta sessão (ainda não gravada no personagem); o lado "truques Atual" nunca recebe essa simulação (antes da subida a ordem realmente não existia). De quebra, corrigido um segundo defeito latente no mesmo trecho: a chamada não passava a classe QUE SOBE para `getBonusTruquesOrdem` (usava o default, o espelho da classe inicial) — um personagem cuja classe inicial tem Ordem mas está subindo noutra classe conjuradora checava a Ordem errada.
  - **Decisão do usuário** (pergunta feita antes de implementar): a metade "preparar magias" da issue não é bug — classes preparadoras nunca escolhem magias preparadas no assistente, em classe única ou multiclasse, isso é intencional. O usuário escolheu, em vez disso, abrir "Preparar Magias" automaticamente ao fechar o modal "Subida de Nível Concluída", para qualquer classe conjuradora PREPARADORA (Clérigo/Druida/Paladino/Guardião) que tenha entrado como classe nova nesta subida — usa o `onClose` nativo de `abrirModal` (`utils.js`) e a MESMA `mostrarBuscaMagia()` (`sheet/grimorio.js`) por trás do botão "Preparar Magias" da ficha.
  - Regressão: unidade sem novas falhas (mesma 1 pré-existente de sempre, 4297 testes); e2e 136/136 nas suítes de multiclasse/level-up/maestrias/magias/criador, mais os 2 specs novos desta issue.
- **Fechada na versão 3.0.14 (commit `743df4e`), 2026-09-20**: ampliação do gatilho de "Preparar Magias" da 3.0.13.
  - Um usuário externo comentou na issue #59 (ainda aberta na época) mostrando o comportamento antigo na versão publicada — não era bug novo, só a 3.0.13 ainda não tinha sido enviada/deployada. O dono do produto testou a correção na hora, criando um Clérigo e subindo de nível 1 pra 2 (classe única, sem multiclasse nenhum), e achou que "Preparar Magias" não abria sozinho ali.
  - Causa: a condição original só checava `ehPrimeiroNivelNaClasse && !ehPrimeiroNivelDoPersonagem` (entrada NOVA via multiclasse) — uma subida comum dentro da MESMA classe (o caso mais frequente de todos) nunca disparava, mesmo ganhando vagas de magia preparada novas (Clérigo nível 1→2: 4→5 magias preparadas, pela tabela do livro).
  - Corrigido trocando a condição por `calcularConjuracao(ctx, state).magiasNovo > magiasAtual` (com `tipoConj === 'preparadas'`) — a MESMA função que já decide o resto da tela de magia do assistente (`levelup-flow.js`), em vez de reimplementar "é entrada nova?" à parte. Cobre os dois casos (entrada nova E subida comum) com uma condição só.
  - **Achado durante o RED-check desta correção**: o primeiro teste e2e escrito pro caso "classe única sobe de nível" dava falso-negativo — o teste esquecia de clicar no botão "OK" do modal "Subida de Nível Concluída" antes de checar se "Preparar Magias" abriu, e o auto-abrir só dispara no `onClose` desse modal (ao fechá-lo), não antes. Log de depuração temporário confirmou que a condição já estava calculando certo (`magiasNovo:5 > magiasAtual:4`) — o bug era só do teste, não do código.
  - Regressão: unidade sem novas falhas (mesma 1 pré-existente de sempre, 4297 testes); e2e 137/137 nas mesmas suítes da 3.0.13, mais o 3º spec novo (classe única subindo de nível).
- **Fechada na versão 3.0.15 (commit `362cd36`), 2026-09-21**: #94, em 6 fases separadas, cada uma com TDD completo (RED confirmado antes do GREEN) e varredura e2e própria.
  - **Contexto**: `CONDICOES_DESCRICAO` (`sheet/condicoes.js`) já tinha o texto certo do livro pras 14 condições, mas quase nenhum efeito mecânico real era aplicado em cálculo nenhum — só o rótulo exibido ao marcar a condição. Revalidação desta rodada confirmou e ampliou a triagem original, inclusive um achado novo: não existia NENHUMA função de vantagem/desvantagem em jogadas de ATAQUE (ao contrário de perícia e salvaguarda).
  - **Fase 1 — Deslocamento zerado** (`getDeslocamentoFinal`, `sheet/combate.js`): Contido/Imobilizado/Paralisado/Petrificado/Inconsciente zeram o Deslocamento, posicionado depois de todo bônus de valor base e antes das velocidades derivadas (Voo/Escalada/Natação também zeram junto).
  - **Fase 2 — Falha automática em salvaguarda** (`calcVantagemDesvantagemSalvaguarda`, nova função extraída do bloco inline que existia em `ficha.js`): Atordoado/Inconsciente/Paralisado/Petrificado forçam falha automática em salvaguardas de Força e Destreza (a ÚNICA regra do livro escrita como trava fixa por atributo). Novo badge visual "Falha automática" (terceiro estado, além de Vantagem/Desvantagem). **Decisão consciente de escopo**: Cego/Surdo NÃO ganharam falha automática de perícia — o texto do livro ("testes que dependam de visão/audição") é situacional por teste concreto, não uma trava fixa por nome de perícia; aplicar isso como lista fixa seria inventar regra.
  - **Fase 3 — Resistências/imunidades de Petrificado** (`renderSecaoDefesas`, `sheet/condicoes.js`): resistência aos 13 tipos de dano + imunidade a Envenenado, badge "(Petrificado)", mesmo padrão que as resistências dinâmicas da Fúria já usavam.
  - **Fase 4 — Concentração quebrada automaticamente por Incapacitado**: `quebrarConcentracaoAtiva()` extraída do botão manual "Quebrar" (`sheet/hp-descanso.js`) e reusada por `sheet/condicoes.js` ao salvar o gerenciador de condições com Incapacitado recém-marcado (só na transição, não a cada salvamento com a condição já presente).
  - **Fase 5 — Iniciativa**: Invisível dá Vantagem (`getModIniciativa`, `sheet/combate.js`), mesmo campo booleano que Instintos Primitivos/Atleta Extraordinário já usavam. "Desvantagem se surpreso" (Incapacitado) ficou de fora — a ficha não modela o estado de "surpreso" no início do combate.
  - **Fase 6 — Vantagem/desvantagem em jogadas de ataque** (maior peça, infraestrutura nova): `calcVantagemDesvantagemAtaque()`, nova função em `sheet/combate.js` — Amedrontado/Envenenado/Caído/Contido/Imobilizado/Cego dão Desvantagem no ataque do próprio personagem, sem a ressalva por alvo que o livro faz em alguns casos (mesma simplificação que a perícia de Amedrontado já usava). Combinada em `sheet/inventario.js` com as fontes de vantagem que já existiam por arma (Ataque Imprudente, Caçador Preciso), com o mesmo padrão de anular V com D que perícia/salvaguarda usam. **Fora do escopo**: avisos de "ataques CONTRA você" (Atordoado/Cego/Contido/Inconsciente/Invisível/Paralisado/Petrificado) e a penalidade de Exaustão (-2×nível em d20) — a primeira exigiria uma UI nova sem lugar natural pra morar; a segunda é um malus numérico transversal a TODOS os d20, não uma condição no sentido desta issue.
  - Cobertura: 4338 testes de unidade (mesma 1 falha pré-existente e não relacionada, `druida-forma-acao=encerrar`), 491/491 e2e na varredura ampla final (mais 15 specs novos: 6 de unidade + 6 e2e específicos das fases, incluindo os contrastes de "condição errada não deveria mudar nada").
- **Fechadas em 2026-09-22**: #114 (corrigida na versão 3.0.16, commit `8779e84`) e #70 (fechada junto, mesmo tema de download no Android).
  - **#114**: os dois exports da home (`pages/home.js`) clicavam numa `<a download>` fora do documento e revogavam o blob logo após o `a.click()`. `baixarArquivo(blob, nome)` (`utils.js`, nova) concentra o padrão que o PDF já usava (âncora no documento, revoke 60 s depois), e os dois exports e `baixarPdfFicha` passam a chamá-la. Spec novo `home-exportar-download-robusto.spec.mjs` (toque real nos dois botões, `a.click()`/`revokeObjectURL` instrumentados) nasceu vermelho nos dois casos. O Chromium desktop tolera o padrão antigo, por isso `home-exportar-importar.spec.mjs` passava com o defeito. Não houve reprodução em aparelho: a validação no Opera GX Android ficou para produção.
  - **#70**: relatada na 3.0.4, quando o download do PDF já usava o padrão robusto (desde `f68f24d`) — causa diferente da #114, não encontrada. Na emulação Android o PDF gera e baixa. Se voltar a ser relatado, o caminho é teste em aparelho (`adb reverse` + `chrome://inspect`).
  - O commit saiu com `Refs #114` em vez de `Closes #114`; as duas foram fechadas à mão no GitHub.
  - Regressão: 19/19 e2e de export/PDF; unidade com a mesma 1 falha pré-existente (`druida-forma-acao=encerrar`).
- **Fechadas sem alteração de código em 2026-09-22**: #108 (talento Combate com Duas Armas já existe, como talento de Estilo de Luta) e #112 (trocar foto já existe em Editar ficha → Identidade). Pendência lateral registrada na triagem: o handler de `#btn-edit-header` (`sheet/edicao.js`) não tem botão renderizado — código morto.
- **Triagem de #115–#124 em 2026-10-02**: todas abertas na 3.0.17. Dos seis bugs, #121 e #116 têm causa raiz lida no código (sem teste ainda); #119 é lacuna de gate (a troca de maestria só olha as 5 classes); #115 é hipótese forte de ordem de operações no level-up; #122, #117 e #124 não foram reproduzidos. #116 é efeito colateral da 3.0.15 (a quebra de concentração só reconhece a condição literal Incapacitado). Na #109 entraram três comentários (2026-09-22 a 09-27) que reforçam apontar para homebrew (#40/#38/#52) — a resposta e o fechamento como duplicata seguem pendentes. **#113 foi fechada no GitHub sem commit nosso**; se a decisão da #59 (Preparar Magias abre depois do assistente) for revista, reabrir.
- Ao fechar uma issue por commit, o formato de mensagem e o `Closes #N` estão documentados em [`TRIAGEM-ISSUES.md`](TRIAGEM-ISSUES.md#a-mensagem-de-commit-que-fecha-a-issue).
- Esta lista não inclui issues fechadas nem Pull Requests. Para atualizar do zero, repita a consulta:
  ```bash
  curl -s "https://api.github.com/repos/ZaitBr-bit/D-D_2024/issues?state=open&per_page=100"
  ```
