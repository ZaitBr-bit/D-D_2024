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

/** Preenche os selects do seletor com `nomes`, na ordem; sem eles, cada um recebe a primeira opção livre. */
export async function preencherSelects(page, seletor, nomes = []) {
  const selects = page.locator(seletor);
  for (let i = 0; i < await selects.count(); i++) {
    const valores = await selects.nth(i).locator('option')
      .evaluateAll((ops) => ops.filter((o) => o.value && !o.disabled).map((o) => o.value));
    await selects.nth(i).selectOption(nomes[i] ?? valores[0]);
  }
}

// `opcoes` dos três passos com popup vai para confirmarPopup.

/** Passo Classe: abre o popup, marca as escolhas da classe e confirma. */
export async function passoClasse(page, c, opcoes) {
  await page.locator(`[data-classe="${c.classe}"]`).click();
  await page.locator('#popup-confirmar-classe').waitFor();
  for (const opcao of c.escolhasClasse || []) {
    await page.locator(`[data-escolha-classe][data-opcao="${opcao}"]`).click();
  }
  await confirmarPopup(page, 'popup-confirmar-classe', opcoes);
}

/** Passo Espécie: traço, selects da espécie, talento Versátil e as escolhas dele. */
export async function passoEspecie(page, c, opcoes) {
  await page.locator(`[data-especie="${c.especie}"]`).click();
  await page.locator('#popup-confirmar-especie').waitFor();
  if (c.traco) await page.locator(`[data-traco-escolha="${c.traco}"]`).click();
  for (const [seletor, valor] of Object.entries(c.selects || {})) await page.selectOption(seletor, valor);
  if (c.versatil) {
    await page.locator(`#versatil-talento-lista .opcao-card[data-opcao="${c.versatil}"] .opcao-check`).click();
    await preencherSelects(page, '.escolha-talento-versatil');
  }
  await confirmarPopup(page, 'popup-confirmar-especie', opcoes);
}

/** Passo Antecedente: ferramenta, escolhas do talento e bônus (null = +1/+1/+1). */
export async function passoAntecedente(page, c, opcoes) {
  await page.locator(`[data-antecedente="${c.antecedente}"]`).click();
  await page.locator('#popup-confirmar-antecedente').waitFor();
  if (c.escolhaAnt) await page.locator(`[data-opcao-ant="${c.escolhaAnt}"]`).click();
  await preencherSelects(page, '.escolha-talento-antecedente', c.talento);
  await confirmarPopup(page, 'popup-confirmar-antecedente', opcoes);
  if (c.bonus) {
    await page.selectOption('#bonus-2', c.bonus[0]);
    await page.selectOption('#bonus-1', c.bonus[1]);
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
    await page.locator(`#pericias-content [data-pericia="${nome}"]`).click();
  }
}

/** Passo Equipamento: pacote da classe, instrumento (se houver) e pacote do antecedente. */
export async function passoEquipamento(page, c) {
  const marcar = async (tipo, letra) => {
    const card = page.locator(`[data-equip-tipo="${tipo}"][data-equip-letra="${letra}"]`);
    await card.click();
    await expect(card).toHaveClass(/selecionada/);
  };
  if (c.instrumento) await page.selectOption('#select-instrumento-classe', c.instrumento);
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

/** Passo Magias: truques, magias da classe, preparadas do Mago e Iniciado em Magia. */
export async function passoMagias(page, c) {
  if (c.truques !== undefined) {
    await marcarPrimeiros(page, '#magias-lista [data-magia-nome]', '[data-creator-check]', c.truques);
    await page.locator('[data-tab-circ="1"]').click();
    await marcarPrimeiros(page, '#magias-lista [data-magia-nome]', '[data-creator-check]', c.magias);
    if (c.preparadasMago) await marcarPrimeiros(page, '[data-mago-preparada]', null, c.preparadasMago);
  }
  // Cada clique acima redesenha o bloco do talento de forma assíncrona.
  await assentar(page);
  for (const [i, im] of (c.iniciado || []).entries()) {
    if (im.lista) await page.selectOption(`#im-lista-${i}`, im.lista);
    await page.locator(`#im-lista-magias-${i} [data-im-magia]`).first().waitFor();
    await page.selectOption(`#im-atributo-${i}`, im.atributo);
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
