// ============================================================
// Helpers da suíte de regras: versões de um site só dos helpers de
// paridade, que sempre operam em pares. Reusa o que dá de ../helpers.mjs.
// ============================================================
import { expect } from '@playwright/test';
import {
  assentar, semearPersonagem, satisfazerPasso, passoAtual,
  confirmarModal, lerToastErro, resolverModalAberto,
} from '../helpers.mjs';

export {
  assentar, satisfazerPasso, passoAtual,
  confirmarModal, lerToastErro, resolverModalAberto,
};

export const NOVO = 'http://127.0.0.1:8802/site/';

/** Abre o menu ⋯ (`Locator`) e escolhe a ação pelo seletor dela no popup. */
export async function escolherNoMenu(page, botao, seletorDaAcao) {
  await botao.click();
  await page.locator(`#modal-corpo ${seletorDaAcao}`).click();
}

// ---------- Navegação e sementes compartilhadas do level-up ----------
//
// Achado I1 (fix wave de 2026-08-06): talentos-repetivel.spec.mjs mantinha
// uma cópia PRÓPRIA e mais fraca desta navegação (waitForTimeout(700) fixo
// + `#modal-acoes button:not([disabled])`.last()), enquanto
// talentos-levelup.spec.mjs já tinha uma versão endurecida (escrita depois
// de reproduzir falha de corrida sob carga -- ver comentário abaixo). A
// versão fraca nunca foi atualizada: rodar
// `npx playwright test --config=regras/playwright.config.mjs
// talentos-repetivel --repeat-each=4 --workers=4` dava ~11% de falha
// ("não chegou à tela de ASI/talento"). Extraído para cá e importado
// pelos DOIS specs -- uma cópia só não tem como divergir de novo.

// Todos os seis atributos em 13+: todo pré-requisito de atributo do
// catálogo (Talentos.md) pede exatamente "13 ou superior" num ou noutro
// atributo -- com carisma 10 e sabedoria 12 (valores originais), Ator
// (carisma 13) e Líder Inspirador (sabedoria OU carisma 13) nunca
// apareciam no dropdown, e o teste deles nunca chegava a exercitar a
// tela. 13/14/15 continuam abaixo do teto de 20 em todo lugar que os
// testes de ASI mexem.
export const ATRIBUTOS_REGRAS = {
  forca: 15, destreza: 14, constituicao: 14,
  inteligencia: 13, sabedoria: 13, carisma: 13,
};
const PERICIAS_PROFICIENTES_REGRAS = ['Atletismo', 'História'];

// Guerreiro nível 3 → 4 ganha ASI; nível 18 → 19 exige Dádiva Épica.
// Paladino cobre os mesmos dois saltos para os talentos que exigem
// Característica de Conjuração -- é conjurador, mas "preparado" e sem
// truques, então nunca precisa do passo de seleção de magias
// (levelup-flow.js:305-320: truquesGanhos sempre 0, não é Mago, sem
// subclasse arcana).
export const SEMENTES_REGRAS = {
  normal: { classe: 'Guerreiro', nivel: 3, xp: 355000, atributos: ATRIBUTOS_REGRAS,
            pericias_proficientes: PERICIAS_PROFICIENTES_REGRAS },
  epico: { classe: 'Guerreiro', nivel: 18, xp: 355000, atributos: ATRIBUTOS_REGRAS,
           pericias_proficientes: PERICIAS_PROFICIENTES_REGRAS },
  conjurador: { classe: 'Paladino', nivel: 3, xp: 355000, atributos: ATRIBUTOS_REGRAS,
                pericias_proficientes: PERICIAS_PROFICIENTES_REGRAS },
  conjuradorEpico: { classe: 'Paladino', nivel: 18, xp: 355000, atributos: ATRIBUTOS_REGRAS,
                      pericias_proficientes: PERICIAS_PROFICIENTES_REGRAS },
};

/**
 * Escolhe a semente certa para o talento: nível/classe que satisfaçam o
 * pré-requisito do livro (nível 4 vs. 19, Característica de Conjuração
 * exigida ou não). Compartilhado entre talentos-levelup.spec.mjs (todo
 * talento com `escolhas`) e talentos-repetivel.spec.mjs (achado M8: os
 * casos repetíveis precisam da MESMA seleção de semente, ou Adepto
 * Elemental/Aumento no Valor de Atributo nunca apareceriam no dropdown
 * por motivo de pré-requisito, mascarando a checagem de repetibilidade).
 */
export function sementeParaTalento(entrada, nome) {
  // Aumento no Valor de Atributo só entra no dropdown quando
  // `ctx.exigeDadivaEpica` é true -- levelup-cards.js filtra esse nome
  // fora do dropdown em QUALQUER outro nível, mesmo satisfazendo o
  // pré-requisito de nível 4 do livro.
  if (nome === 'Aumento no Valor de Atributo') return SEMENTES_REGRAS.epico;
  const epico = entrada.categoria === 'de Dádiva Épica';
  const exigeConjurador = entrada.prerequisito?.conjurador === true;
  if (epico) return exigeConjurador ? SEMENTES_REGRAS.conjuradorEpico : SEMENTES_REGRAS.epico;
  return exigeConjurador ? SEMENTES_REGRAS.conjurador : SEMENTES_REGRAS.normal;
}

/**
 * Abre o modal de level-up, com retentativa de clique. Extraído de
 * `irAteEscolhaDeTalento` (achado N3 da revisão final da Task 8): antes
 * dessa extração, `testes/e2e/regras/classes-trocas-ui.spec.mjs` tinha sua
 * PRÓPRIA cópia deste clique, sem a retentativa -- exatamente o tipo de
 * cópia divergente que já causou um flake real neste projeto (ver
 * comentário de `irAteEscolhaDeTalento`, abaixo, e o achado I1 do cabeçalho
 * deste arquivo). Com 4 workers em paralelo, cada um abrindo uma ficha
 * inteira no mesmo servidor de arquivos estático, um único clique sem
 * retentativa falha sob carga (o clique pode chegar antes do listener de
 * `#btn-levelup` estar pronto) -- sintoma: `TimeoutError` esperando
 * `#modal-overlay` ficar visível, intermitente, não reproduzível isolado.
 * Um timeout generoso (20s) mais uma segunda tentativa de clique cobre o
 * pior caso sob carga. Toda spec que abre o level-up deve chamar ESTA
 * função (ou algo que a chame), nunca reimplementar o clique.
 *
 * PASSA O STEP "Classe do Nível" POR PADRÃO. Esse step (sub-projeto 5,
 * Tarefa 7) é o novo PRIMEIRO passo do assistente: ele pergunta em qual
 * classe o nível entra. Num personagem de CLASSE ÚNICA a resposta já vem
 * marcada e o passo é só um "Próximo" -- as telas seguintes, e a ordem
 * delas, são exatamente as de antes. Toda spec deste diretório que dirige
 * o assistente contando cliques em "Próximo" foi escrita contra um modal
 * que ABRIA em "Ganhos do Nível"; avançar aqui, num lugar só, preserva
 * essa contagem em todas elas em vez de espalhar um clique extra por
 * cada uma (e de deixar os comentários "passo 3 -> passo 4" mentindo).
 * Quem QUER medir o seletor de classe (multiclasse-subida.spec.mjs) passa
 * `{ pularEscolhaDeClasse: false }`.
 *
 * @param {import('@playwright/test').Page} page
 * @param {{pularEscolhaDeClasse?: boolean}} opcoes
 * @returns {Promise<boolean>} true se o modal abriu
 */
export async function abrirModalLevelUp(page, { pularEscolhaDeClasse = true } = {}) {
  const clicarLevelup = () => page.evaluate(() => {
    localStorage.setItem('feature.levelup.flow.v2', '1');
    document.getElementById('btn-levelup')?.click();
  });
  await clicarLevelup();
  let abriu = await page.waitForSelector('#modal-overlay', { state: 'visible', timeout: 20_000 })
    .then(() => true, () => false);
  if (!abriu) {
    await clicarLevelup();
    abriu = await page.waitForSelector('#modal-overlay', { state: 'visible', timeout: 20_000 })
      .then(() => true, () => false);
  }
  if (!abriu || !pularEscolhaDeClasse) return abriu;
  // Só avança se o step da classe estiver mesmo na tela E "Próximo"
  // habilitado -- num personagem multiclasse nada vem marcado e o botão
  // nasce desabilitado, então o passo NÃO é pulado (o teste vê a tela como
  // o jogador veria). Este helper NUNCA atravessa um portão insatisfeito.
  //
  // O PREÇO DESTE `if`, explicitado: quando o card não está na tela, a
  // função volta em silêncio. Se o step 'escolha_classe' parar de
  // renderizar por regressão, as ~13 specs que dirigem o assistente por
  // aqui continuam TODAS verdes, porque nenhuma delas afirma nada sobre
  // esse step -- elas voltariam a medir o modal de antes, sem sinal
  // nenhum. A única rede contra isso é o cenário 1 de
  // `multiclasse-subida.spec.mjs` ("classe única: o step ... já vem com a
  // classe marcada"), que abre com `{ pularEscolhaDeClasse: false }` e
  // exige o card no DOM. Se aquele cenário for apagado ou enfraquecido,
  // ninguém mais guarda a existência do step.
  const card = page.locator('#levelup-escolha-classe');
  if (!await card.count()) return abriu;
  const proximo = page.locator('#btn-step-proximo');
  if (!await proximo.isEnabled().catch(() => false)) return abriu;
  await proximo.click();
  await card.waitFor({ state: 'detached', timeout: 10_000 }).catch(() => {});
  await assentar(page).catch(() => {});
  return abriu;
}

/**
 * Abre o modal de level-up (via `abrirModalLevelUp`, com retentativa) e
 * navega até a tela de ASI/talento, confirmando as telas anteriores que
 * aparecerem. Detecta a chegada por `#levelup-talento-lista` (Task 13: o
 * `<select id="levelup-talento-select">` virou cards de montarSeletor), não
 * pelos rádios de modo -- em Dádiva Épica os rádios nem existem
 * (levelup-cards.js: exigeDadivaEpica omite o toggle inteiro).
 *
 * O loop de "Próximo" abaixo tem a mesma disciplina sob carga: um
 * `waitForTimeout` fixo e curto é instável -- a tela demora para
 * renderizar sob carga, `#btn-step-proximo` ainda não existe, e um loop
 * que desiste cedo demais nunca dá tempo do modal abrir (sintoma: falha um
 * talento DIFERENTE a cada corrida -- sinal de timing, não de talento
 * específico).
 */
export async function irAteEscolhaDeTalento(page) {
  await abrirModalLevelUp(page);
  for (let i = 0; i < 10; i++) {
    if (await page.locator('#levelup-talento-lista').count()) return true;
    const proximo = page.locator('#btn-step-proximo');
    if (await proximo.count()) await proximo.click();
    await page.waitForTimeout(500);
  }
  return (await page.locator('#levelup-talento-lista').count()) > 0;
}

/**
 * Clica um botão da FICHA por JS, com as duas proteções que `page.click`
 * sozinho não dá aqui.
 *
 * 1. Vários botões da ficha vivem dentro de um `<details>` recolhido. O
 *    Playwright recusa clicar em elemento invisível e o teste estoura em
 *    timeout, o que parece bug do produto e não é. Por isso o clique é por
 *    JS, e o `waitForSelector` espera 'attached', não 'visible'.
 * 2. `getElementById(...)?.click()` puro é um no-op SILENCIOSO se o botão
 *    ainda não foi renderizado -- o teste segue e falha lá na frente
 *    acusando o produto. Com 4 workers no mesmo servidor estático isso
 *    acontece de verdade: os specs de troca e de sobreposição no modal
 *    passavam sozinhos e falhavam em paralelo, sempre com a mesma cara
 *    ("o modal não abriu"). Daí a espera antes e a retentativa do efeito.
 *
 * Vive AQUI, e não copiado em cada spec, pela mesma razão do achado I1 no
 * cabeçalho deste arquivo: foi exatamente uma cópia divergente que já
 * causou um flake real neste projeto. Mesma disciplina de
 * `abrirModalLevelUp`.
 *
 * @param {string} id id do botão (sem o `#`)
 * @param {string|null} esperar seletor que prova que o clique surtiu efeito
 */
export async function clicarBotaoFicha(page, id, { esperar = null } = {}) {
  await page.waitForSelector(`#${id}`, { state: 'attached', timeout: 20_000 });
  const clicar = () => page.evaluate((alvo) => document.getElementById(alvo)?.click(), id);
  await clicar();
  if (!esperar) return;
  const chegou = await page.waitForSelector(esperar, { state: 'visible', timeout: 10_000 })
    .then(() => true, () => false);
  if (!chegou) {
    await clicar();
    await page.waitForSelector(esperar, { state: 'visible', timeout: 20_000 });
  }
}

/**
 * Abre os blocos de recursos de classe (`.recursos-grupo`), que nascem
 * recolhidos. Specs que afirmam visibilidade ou clicam num botão desses
 * blocos chamam isto depois de abrir a ficha.
 */
export async function abrirBlocosRecursos(page) {
  await page.waitForSelector('.recursos-grupo', { state: 'attached', timeout: 20_000 });
  await page.evaluate(() => {
    document.querySelectorAll('.recursos-grupo').forEach((d) => { d.open = true; });
  });
}

/**
 * Mesma disciplina de `clicarBotaoFicha`, para botões que a ficha
 * identifica por atributo (`[data-mago-acao="..."]`, `[data-config-maestrias]`)
 * em vez de `id` -- é o caso dos botões dentro dos cards de característica
 * de classe. Vive aqui, e não copiado no spec, pelo motivo do cabeçalho
 * deste arquivo: sob 4 workers um clique sem espera/retentativa dispara
 * antes de a ficha terminar de renderizar, o `?.click()` não acha nada e o
 * teste falha de forma intermitente.
 */
export async function clicarSeletorFicha(page, seletor, { esperar = null } = {}) {
  await page.waitForSelector(seletor, { state: 'attached', timeout: 20_000 });
  const clicar = () => page.evaluate((alvo) => document.querySelector(alvo)?.click(), seletor);
  await clicar();
  if (!esperar) return;
  const chegou = await page.waitForSelector(esperar, { state: 'visible', timeout: 10_000 })
    .then(() => true, () => false);
  if (!chegou) {
    await clicar();
    await page.waitForSelector(esperar, { state: 'visible', timeout: 20_000 });
  }
}

/**
 * Marca uma condição no gerenciador de condições da ficha (clique real):
 * abre o modal ("Gerenciar"), clica no card da condição, salva. Usado
 * pelos specs da issue #94 (efeitos mecânicos das condições).
 */
export async function marcarCondicao(page, nome) {
  await page.locator('#btn-gerenciar-condicoes').click();
  await page.waitForSelector('#modal-overlay', { state: 'visible' });
  await page.locator(`[data-condicao-toggle="${nome}"]`).click();
  await page.locator('#btn-salvar-condicoes').click();
  await assentar(page).catch(() => {});
}

/**
 * Texto do card Defesas; sem defesas o card não existe e a resposta é ''.
 */
export async function textoDefesas(page) {
  await page.waitForSelector('#card-combate', { state: 'attached', timeout: 20_000 });
  const card = page.locator('#card-defesas');
  return await card.count() ? card.innerText() : '';
}

// Abre o site coletando erros de console/página — qualquer erro
// derruba o teste no final (mesma disciplina da paridade).
export async function abrirSite(context, hash = '') {
  const page = await context.newPage();
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
  await page.goto(NOVO + hash, { waitUntil: 'domcontentloaded' });
  await assentar(page);
  return { page, erros };
}

// Semeia um personagem pela fábrica do próprio app e abre a ficha dele.
// Espera #card-identidade: na troca de hash a tela anterior já satisfaz o assentar.
export async function abrirFicha(context, campos, id = 'regras-teste-1') {
  const lado = await abrirSite(context);
  await semearPersonagem(lado.page, campos, id);
  await lado.page.goto(`${NOVO}#ficha/${id}`, { waitUntil: 'domcontentloaded' });
  await assentar(lado.page);
  await lado.page.waitForSelector('#card-identidade', { state: 'attached', timeout: 20_000 });
  return lado;
}

/**
 * Registra na página um tratador que abre o bloco "Magias de Itens" (nasce
 * fechado) sempre que uma ação o encontra recolhido (abre por propriedade, sem clique). Retorna o `lado` recebido.
 */
export async function abrirMagiasDeItensSozinho(lado) {
  await lado.page.addLocatorHandler(
    lado.page.locator('details[data-details-id="magias-de-itens"]:not([open]) > summary'),
    async (resumo) => { await resumo.evaluate((el) => { el.parentElement.open = true; }); },
  );
  return lado;
}

// ---------- Navegação compartilhada do domínio Antecedentes ----------

/**
 * Avança o wizard do passo 1 (classe) até os cards de antecedente
 * aparecerem, escolhendo Guerreiro (classe simples, não-conjuradora, sem
 * escolhas próprias que atrapalhem o driver genérico). Usado por
 * antecedentes.spec.mjs -- lição 7 do guia: vive aqui, importado, em vez
 * de copiado em cada spec (foi exatamente uma cópia divergente que causou
 * um flake real neste projeto).
 */
export async function irAtePassoAntecedente(page) {
  await page.click('[data-classe="Guerreiro"]');
  await confirmarModal(page, 'popup-confirmar-classe').catch(() => {});
  for (let i = 0; i < 8; i++) {
    if (await page.locator('[data-antecedente]').count()) return true;
    if (!await satisfazerPasso(page)) return false;
    await assentar(page).catch(() => {});
  }
  return page.locator('[data-antecedente]').count() > 0;
}

// ---------- Navegação compartilhada do passo de Equipamento ----------

/**
 * Avança o wizard do passo 1 (classe) até o passo de equipamento, com a
 * `classe` pedida escolhida.
 *
 * Mesma lição 7 do helper acima -- e a mesma razão concreta: esta função
 * nasceu copiada dentro de um spec e a cópia divergia justamente no
 * `confirmarModal('popup-confirmar-classe')`. Sem ele o popup fica aberto,
 * o driver genérico o resolve escolhendo a PRIMEIRA opção da tela, e o
 * teste acaba medindo o pacote inicial do Bárbaro achando que mediu o do
 * Ladino. Aconteceu de verdade na Tarefa 9.
 *
 * Devolve `true` quando os cards de opção do equipamento inicial da classe
 * estão na tela.
 */
export async function irAtePassoEquipamento(page, classe) {
  await page.waitForSelector(`[data-classe="${classe}"]`, { state: 'visible', timeout: 20_000 });
  await page.click(`[data-classe="${classe}"]`);
  await confirmarModal(page, 'popup-confirmar-classe').catch(() => {});
  for (let i = 0; i < 10; i++) {
    if (await page.locator('[data-equip-tipo="classe"]').count()) return true;
    if (!await satisfazerPasso(page)) break;
    await assentar(page).catch(() => {});
  }
  return (await page.locator('[data-equip-tipo="classe"]').count()) > 0;
}

// Lê o personagem salvo (o único) direto do store do app.
export async function personagemSalvo(page) {
  return page.evaluate(async () => {
    const store = await import(new URL('./js/store.js', location.href).href);
    return store.listarPersonagens()[0] || null;
  });
}

// Lê o personagem EM CONSTRUÇÃO direto do módulo do wizard do criador --
// o mesmo objeto vivo que passo-antecedente.js/passo-especie.js mutam ao
// confirmar um popup. Diferente de personagemSalvo, não exige terminar o
// wizard nem gravar no store: prova que uma escolha feita num passo
// REALMENTE gravou no estado (e não só desapareceu do DOM ao fechar o
// modal), no mesmo objeto que o resto do wizard lê depois (ex.: perícias
// da classe, distribuição final de proficiências).
export async function personagemEmCriacao(page) {
  return page.evaluate(async () => {
    const wizard = await import(new URL('./js/creator/wizard.js', location.href).href);
    return wizard.personagem;
  });
}

/**
 * Abre todas as seções recolhidas do formulário de item personalizado
 * (clique real no summary). A criação nasce com as seções fechadas (issue
 * #101) e `fill` em campo de seção fechada não funciona.
 */
export async function abrirSecoesItemCustom(page) {
  const secoes = page.locator('details.ic-secao');
  const n = await secoes.count();
  for (let i = 0; i < n; i++) {
    const s = secoes.nth(i);
    if (!(await s.evaluate(el => el.open))) await s.locator('> summary').click();
  }
}

/** Abre as seções `details.mc-secao` do formulário de magia personalizada (nascem fechadas) antes do `fill`. */
export async function abrirSecoesMagiaCustom(page) {
  const secoes = page.locator('details.mc-secao');
  const n = await secoes.count();
  for (let i = 0; i < n; i++) {
    const s = secoes.nth(i);
    if (!(await s.evaluate(el => el.open))) await s.locator('> summary').click();
  }
}

/**
 * Abre o bloco "Detalhes do personagem" do cabeçalho da ficha (espécie, classes,
 * antecedente, idiomas, XP), que nasce fechado. Specs que leem ou clicam nesses
 * dados chamam isto depois de abrir a ficha.
 */
export async function abrirIdentidade(page) {
  await page.waitForSelector('#card-identidade details', { state: 'attached', timeout: 20_000 });
  await page.evaluate(() => { document.querySelector('#card-identidade details').open = true; });
}

/** Linha "espécie, classes e nível" do cabeçalho (dentro do bloco de detalhes). */
export function linhaClassesDaFicha(page) {
  return page.locator('#card-identidade details > div > div:not(.no-print)').first();
}

/**
 * Abre os grupos recolhidos do card "Traços e talentos". Specs que clicam em
 * característica passiva, talento ou Proficiências chamam isto depois de abrir a ficha.
 */
export async function abrirGruposTracos(page) {
  await page.waitForSelector('#card-talentos .tracos-grupo', { state: 'attached', timeout: 20_000 });
  await page.evaluate(() => {
    document.querySelectorAll('#card-talentos .tracos-grupo').forEach((d) => { d.open = true; });
  });
}

/** Abre o popup do item pela linha do inventário (o espaço dele precisa estar aberto). */
export async function abrirPopupItem(page, nome) {
  await page.locator('.inv-item[data-idx]', { hasText: nome }).first().locator('[data-info-inv-sheet]').click();
  await expect(page.locator('#modal-overlay')).toBeVisible();
}

/** Remove o item pelo popup dele, confirmando. */
export async function removerItemPeloPopup(page, nome) {
  await abrirPopupItem(page, nome);
  await page.locator('#modal-acoes [data-sheet-rem-inv]').click();
  await page.locator('#btn-confirmar-rem-inv-sheet').click();
  await expect(page.locator('.modal-overlay:visible')).toHaveCount(0);
}

/** Leva o item ao espaço `idLocal` ('' = Mochila) pelo "Mover para" do popup. */
export async function moverItemPeloPopup(page, nome, idLocal) {
  await abrirPopupItem(page, nome);
  await page.locator('#modal-acoes [data-mover-inv]').selectOption(idLocal);
  await expect(page.locator('.modal-overlay:visible')).toHaveCount(0);
}
