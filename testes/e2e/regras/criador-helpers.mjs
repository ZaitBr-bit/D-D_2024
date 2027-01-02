// ============================================================
// Preenche cada passo do criador pelos controles da tela, a partir de um
// roteiro com as escolhas (classe, especie, antecedente, bonus, equip...).
// Usado por criador-equivalencia, criador-troca e criador-navegacao.
// ============================================================
import { expect } from '@playwright/test';
import { assentar, passoAtual } from './helpers-regras.mjs';

/** Clica no botão de confirmar do popup e espera o popup fechar. Com `trocar`, confirma também o aviso de troca. */
export async function confirmarPopup(page, id, { trocar = false } = {}) {
  await page.locator(`#${id}`).click();
  if (trocar) await page.locator('[data-troca-acao="trocar"]').click();
  await expect(page.locator('#modal-overlay'), `o popup de #${id} deveria fechar`).toBeHidden();
}

/**
 * Marca cards numa lista de escolha do popup; o card já marcado fica como está.
 * Sem `nomes`, marca as primeiras livres até o máximo do contador; lista ausente é ignorada.
 */
export async function marcarOpcoes(page, idConteiner, nomes) {
  const caixa = page.locator(`#${idConteiner}`);
  if (!nomes && !await caixa.count()) return;
  for (const nome of nomes || []) {
    const card = caixa.locator(`[data-opcao="${nome}"]`);
    if (!/selecionada/.test(await card.getAttribute('class'))) await card.locator('.opcao-check').click();
    await expect(card).toHaveClass(/selecionada/);
  }
  if (nomes) return;
  const [feitas, max] = (await caixa.locator('.opcao-contagem').first().innerText()).split(' de ').map(Number);
  for (let i = feitas; i < max; i++) {
    await caixa.locator('[data-opcao]:not(.selecionada)').first().locator('.opcao-check').click();
    await expect(caixa.locator('[data-opcao].selecionada')).toHaveCount(i + 1);
  }
}

/** Nomes das opções que a lista de escolha mostra, marcadas ou não. */
export function opcoesOferecidas(page, idConteiner) {
  return page.locator(`#${idConteiner} [data-opcao]`).evaluateAll((els) => els.map((e) => e.dataset.opcao));
}

/** Clica no card da grade de `tipo` ('classe', 'especie' ou 'antecedente'), abrindo "Trocar" se preciso. */
export async function abrirCard(page, tipo, nome) {
  const card = page.locator(`[data-${tipo}="${nome}"]`);
  await card.waitFor({ state: 'attached' });
  const trocar = page.locator(`details[data-details-id="criador-trocar-${tipo}"]:not([open]) > summary`);
  if (await trocar.count()) await trocar.click();
  await card.click();
}

// `opcoes` dos três passos com popup vai para confirmarPopup.

/** Passo Classe: abre o popup, marca as escolhas da classe e confirma. */
export async function passoClasse(page, c, opcoes) {
  await abrirCard(page, 'classe', c.classe);
  await page.locator('#popup-confirmar-classe').waitFor();
  for (const opcao of c.escolhasClasse || []) {
    await page.locator(`[data-escolha-classe][data-opcao="${opcao}"]`).click();
  }
  await confirmarPopup(page, 'popup-confirmar-classe', opcoes);
}

/** Passo Espécie: traço, perícia e ferramenta da espécie, talento Versátil e as escolhas dele. */
export async function passoEspecie(page, c, opcoes) {
  await abrirCard(page, 'especie', c.especie);
  await page.locator('#popup-confirmar-especie').waitFor();
  if (c.traco) await page.locator(`[data-traco-escolha="${c.traco}"]`).click();
  if (c.periciaEspecie) await marcarOpcoes(page, 'escolha-pericia-especie', c.periciaEspecie);
  if (c.ferramentaEspecie) await marcarOpcoes(page, 'escolha-ferramenta-especie', [c.ferramentaEspecie]);
  if (c.versatil) {
    await page.locator(`#versatil-talento-lista .opcao-card[data-opcao="${c.versatil}"] .opcao-check`).click();
    await marcarOpcoes(page, 'escolha-talento-versatil');
  }
  await confirmarPopup(page, 'popup-confirmar-especie', opcoes);
}

/** Toca nos botões de bônus do antecedente; o atributo já marcado fica como está. */
export async function marcarBonus(page, mais2, mais1) {
  for (const [grupo, nome] of [['bonus-2', mais2], ['bonus-1', mais1]]) {
    const botao = page.locator(`#${grupo} [data-bonus-atributo="${nome}"]`);
    if (await botao.getAttribute('aria-pressed') !== 'true') await botao.click();
    await expect(botao).toHaveAttribute('aria-pressed', 'true');
  }
}

/** Passo Antecedente: ferramenta, escolhas do talento e bônus (null = +1/+1/+1). */
export async function passoAntecedente(page, c, opcoes) {
  await abrirCard(page, 'antecedente', c.antecedente);
  await page.locator('#popup-confirmar-antecedente').waitFor();
  if (c.escolhaAnt) await page.locator(`[data-opcao-ant="${c.escolhaAnt}"]`).click();
  await marcarOpcoes(page, 'escolha-talento-antecedente', c.talento);
  await confirmarPopup(page, 'popup-confirmar-antecedente', opcoes);
  if (c.bonus) {
    await marcarBonus(page, ...c.bonus);
  } else {
    await page.locator('[name="dist-mode"][value="1-1-1"]').check();
  }
}

/** Passo Atributos: distribuição sugerida e as primeiras perícias livres da classe. */
export async function passoAtributos(page, c) {
  await page.locator('#btn-dist-sugerida').click();
  const livres = await page.locator('#pericias-content [data-pericia]')
    .evaluateAll((els) => els.map((e) => e.dataset.pericia));
  for (const nome of livres.slice(0, c.pericias)) {
    await page.locator(`#pericias-content [data-pericia="${nome}"] .opcao-check`).click();
  }
}

/** Marca o instrumento da classe nos cards; o já marcado fica como está. */
export async function escolherInstrumento(page, nome) {
  await marcarOpcoes(page, 'escolha-instrumento-classe', [nome]);
}

/** Abre o bloco "Comprar ou adicionar itens" do passo Equipamento, se estiver fechado. */
export async function abrirComprar(page) {
  const fechado = page.locator('details[data-details-id="criador-comprar"]:not([open]) > summary');
  if (await fechado.count()) await fechado.click();
}

/** Remove o item da linha pelo popup dele, com a confirmação. */
export async function removerDoInventario(page, nome) {
  await page.locator('#lista-inventario .inv-item', { hasText: nome }).locator('[data-info-inv]').click();
  await page.locator('#modal-corpo [data-remover-idx]').click();
  await page.locator('#btn-confirmar-rem-inv').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

/** Passo Equipamento: pacote da classe, instrumento (se houver) e pacote do antecedente. */
export async function passoEquipamento(page, c) {
  const marcar = async (tipo, letra) => {
    const card = page.locator(`[data-equip-tipo="${tipo}"][data-equip-letra="${letra}"]`);
    await card.click();
    await expect(card).toHaveClass(/selecionada/);
  };
  if (c.instrumento) await escolherInstrumento(page, c.instrumento);
  await marcar('classe', c.equip[0]);
  await marcar('antecedente', c.equip[1]);
}

/** Marca os `qtd` primeiros cards livres, relendo a tela a cada clique (ela é redesenhada). */
export async function marcarPrimeiros(page, cards, alvo, qtd) {
  for (let i = 0; i < qtd; i++) {
    const card = page.locator(`${cards}:not(.selecionada):not(.bloqueada)`).first();
    await (alvo ? card.locator(alvo) : card).click();
    await expect(page.locator(`${cards}.selecionada`)).toHaveCount(i + 1);
  }
}

/** Abre a aba do passo Magias, se ela não é a atual. */
export async function abrirAba(page, id) {
  const botao = page.locator(`#tabs-magias [data-aba="${id}"]`);
  await botao.click();
  await expect(botao).toHaveAttribute('aria-selected', 'true');
}

/** Passo Magias: truques, magias da classe, preparadas do Mago e Iniciado em Magia. */
export async function passoMagias(page, c) {
  if (c.truques !== undefined) {
    if (c.truques) {
      await abrirAba(page, 'truques');
      await marcarPrimeiros(page, '#magias-lista [data-magia-nome]', '[data-creator-check]', c.truques);
    }
    await abrirAba(page, c.preparadasMago ? 'grimorio' : 'magias');
    await marcarPrimeiros(page, '#magias-lista [data-magia-nome]', '[data-creator-check]', c.magias);
    if (c.preparadasMago) {
      await abrirAba(page, 'preparadas');
      await marcarPrimeiros(page, '#magias-lista [data-mago-preparada]', '[data-creator-check]', c.preparadasMago);
    }
  }
  for (const [i, im] of (c.iniciado || []).entries()) {
    await abrirAba(page, `talento-${i}`);
    if (im.lista) await page.locator(`#im-lista-${i} input[value="${im.lista}"]`).check();
    await page.locator(`#im-lista-magias-${i} [data-im-magia]`).first().waitFor();
    await page.locator(`#im-atributo-${i} input[value="${im.atributo}"]`).check();
    await marcarPrimeiros(page, `#im-lista-magias-${i} [data-im-magia]`, '[data-im-check]', 2);
    await page.locator(`#tabs-im-${i} [data-im-tab="c1"]`).click();
    await marcarPrimeiros(page, `#im-lista-magias-${i} [data-im-magia]`, '[data-im-check]', 1);
  }
}

/** Passo Detalhes: nome e os dois primeiros idiomas livres. */
export async function passoDetalhes(page, c) {
  await page.locator('#det-nome').fill(`${c.classe} de Referência`);
  for (let i = 0; i < 2; i++) {
    await page.locator('[data-idioma]:not(:checked):not(:disabled)').first().check();
  }
}

/** Preenchimento de cada passo, na ordem do data-step (0 a 6). */
export const PASSOS = [passoClasse, passoEspecie, passoAntecedente, passoAtributos,
  passoEquipamento, passoMagias, passoDetalhes];

/** Clica num passo da trilha (ou no botão de avançar) e espera o passo ficar ativo. */
export async function irPara(page, passo) {
  while (await passoAtual(page) < passo) {
    const atual = await passoAtual(page);
    await page.locator('#btn-next').click();
    await expect.poll(() => passoAtual(page), `o passo ${atual} deveria avançar`).toBeGreaterThan(atual);
    await assentar(page);
  }
  if (await passoAtual(page) > passo) await page.locator(`.wizard-step[data-step="${passo}"]`).click();
  await expect.poll(() => passoAtual(page)).toBe(passo);
  await assentar(page);
}

/** Preenche do passo atual até `ultimo`, inclusive, e fica nele. O passo que a trilha não tem é pulado. */
export async function preencherAte(page, c, ultimo) {
  // Sem a trilha desenhada o passo atual é -1 e o preenchimento do primeiro passo seria pulado.
  await page.locator('.wizard-step.active').waitFor();
  for (let passo = await passoAtual(page); passo <= ultimo; passo++) {
    if (!await page.locator(`.wizard-step[data-step="${passo}"]`).count()) continue;
    await irPara(page, passo);
    await PASSOS[passo](page, c);
  }
}

/** Estado da criação em JSON: personagem, escolhas e a classe cujos dados estão carregados. */
export function estado(page) {
  return page.evaluate(async () => {
    const wizard = await import(new URL('./js/creator/wizard.js', location.href).href);
    const regra = await import(new URL('./js/regras-criacao-troca.js', location.href).href);
    return JSON.stringify({
      personagem: wizard.personagem,
      escolhas: regra.recortarEscolhas(wizard.dadosCache),
      classeData: wizard.dadosCache.classeData?.nome,
    });
  });
}
