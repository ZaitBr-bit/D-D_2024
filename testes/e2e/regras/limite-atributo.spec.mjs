// ============================================================
// Limite padrão de atributo (30) e a aba "Regras da casa" do modal de edição.
//
// Semente: Guerreiro nível 5, Constituição 14, PV 44/44 (a mesma de
// edicao-manual-atributos.spec.mjs). Viewport de celular.
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirFicha, abrirIdentidade, assentar, clicarBotaoFicha, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const SEMENTE = {
  classe: 'Guerreiro', nivel: 5, antecedente: 'Soldado',
  bonus_antecedente: { destreza: 1 },
  atributos_base: { forca: 12, destreza: 15, constituicao: 14, inteligencia: 10, sabedoria: 10, carisma: 8 },
  atributos: { forca: 12, destreza: 16, constituicao: 14, inteligencia: 10, sabedoria: 10, carisma: 8 },
  configuracao_criacao: { atributos: { metodo: 'rolagem', valoresBase: { forca: 12, destreza: 15, constituicao: 14, inteligencia: 10, sabedoria: 10, carisma: 8 }, rolagens: { forca: 12, destreza: 15, constituicao: 14, inteligencia: 10, sabedoria: 10, carisma: 8 } } },
  pericias_proficientes: ['Atletismo', 'História'],
  pv_max: 44, pv_atual: 44,
};

/** Abre o modal de edição na aba inicial (Atributos). */
async function abrirEdicao(page) {
  await abrirIdentidade(page);
  await page.click('#btn-editar-ficha');
  await page.waitForSelector('#modal-overlay', { state: 'visible' });
}

/** Abre o modal já no modo de edição manual. */
async function abrirEdicaoManual(page) {
  await abrirEdicao(page);
  await page.click('#btn-edicao-modo-manual');
}

/** Digita o valor no campo manual e confirma com Tab (dispara o `change`). */
async function digitar(page, chave, valor) {
  const campo = page.locator(`[data-edicao-manual-atributo="${chave}"]`);
  await campo.fill(String(valor));
  await campo.press('Tab');
}

/** Troca para a aba "Regras da casa". */
async function abaRegras(page) {
  await page.click('[data-edicao-secao="regras"]');
  await expect(page.locator('#edicao-ignora-limite')).toBeVisible();
}

/** Clica em Salvar, espera o modal fechar e devolve o personagem gravado. */
async function salvarModal(page) {
  await page.click('#btn-salvar-edicao-ficha');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await assentar(page).catch(() => {});
  return personagemSalvo(page);
}

/** Abre a aba, marca ou desmarca a opção e salva. */
async function definirOpcao(page, ligada) {
  await abrirEdicao(page);
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').setChecked(ligada);
  return salvarModal(page);
}

/** Confere modificador e valor mostrados no card de um atributo da ficha. */
async function conferirCard(page, chave, mod, valor) {
  const caixa = page.locator(`#card-atributos .atributo-box[data-atributo="${chave}"]`);
  await expect(caixa.locator('.atributo-mod')).toHaveText(mod);
  await expect(caixa.locator('.atributo-valor')).toContainText(String(valor));
}

/** Recarrega a ficha mantendo o que foi salvo. */
async function recarregar(page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assentar(page);
  await page.waitForSelector('#card-identidade', { state: 'attached', timeout: 20_000 });
}

test('Força 45: aviso na caixa leva à aba, e marcar na mesma edição grava as duas mudanças', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-1');
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 45);

  const caixa = page.locator('.modal-corpo .atributo-box[data-key="forca"]');
  await expect(caixa).toContainText('limitado a 30');
  await expect(caixa.locator('.atributo-mod')).toHaveText('+10');
  expect(await page.inputValue('[data-edicao-manual-atributo="forca"]'), 'o campo mostra o valor real').toBe('45');

  await caixa.locator('[data-edicao-abrir-regras]').click();
  await expect(page.locator('#edicao-ignora-limite')).not.toBeChecked();
  await expect(page.locator('.modal-corpo')).toContainText('Ignorar limite padrão dos atributos (30)');
  await expect(page.locator('.modal-corpo')).toContainText('Força: 45, hoje vale 30');

  await page.locator('#edicao-ignora-limite').check();
  const salvo = await salvarModal(page);
  expect(salvo.atributos.forca).toBe(45);
  expect(salvo.config.ignora_limite_atributo).toBe(true);
  await conferirCard(page, 'forca', '+17', 45);

  // Com a opção marcada, a caixa manual marca o valor como acima de 30.
  await abrirEdicaoManual(page);
  await expect(caixa).toContainText('acima de 30');
  await expect(caixa.locator('.atributo-mod')).toHaveText('+17');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('salvar sem marcar guarda 45 e a ficha usa 30', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-2');
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 45);
  const salvo = await salvarModal(page);
  expect(salvo.atributos.forca).toBe(45);
  await conferirCard(page, 'forca', '+10', 30);

  await abrirEdicaoManual(page);
  expect(await page.inputValue('[data-edicao-manual-atributo="forca"]')).toBe('45');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('o toque direto na aba depois de digitar não se perde', async ({ context }) => {
  const { page } = await abrirFicha(context, SEMENTE, 'regras-limite-toque');
  await abrirEdicaoManual(page);
  await page.fill('[data-edicao-manual-atributo="forca"]', '45');
  await abaRegras(page);
  await expect(page.locator('.modal-corpo')).toContainText('Força: 45, hoje vale 30');
});

test('valor acima de 999 volta a 999 com aviso', async ({ context }) => {
  const { page } = await abrirFicha(context, SEMENTE, 'regras-limite-3');
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 1200);
  expect(await page.inputValue('[data-edicao-manual-atributo="forca"]')).toBe('999');
  await expect(page.locator('.toast', { hasText: 'O máximo é 999.' })).toBeVisible();
});

test('Constituição 45 com a opção marcada na mesma edição: prévia e PV 119', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-4');
  await abrirEdicaoManual(page);
  await digitar(page, 'constituicao', 45);
  await abaRegras(page);
  await expect(page.locator('.modal-corpo')).not.toContainText('PV máximo:');
  await page.locator('#edicao-ignora-limite').check();
  await expect(page.locator('.modal-corpo')).toContainText('PV máximo: 84 → 119');
  const salvo = await salvarModal(page);
  expect([salvo.pv_max, salvo.pv_atual]).toEqual([119, 119]);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('desmarcar com Força 45 volta o card a 30 e mantém o valor salvo', async ({ context }) => {
  const semente = { ...SEMENTE, atributos: { ...SEMENTE.atributos, forca: 45 }, config: { ignora_limite_atributo: true } };
  const { page } = await abrirFicha(context, semente, 'regras-limite-5');
  await conferirCard(page, 'forca', '+17', 45);
  const salvo = await definirOpcao(page, false);
  expect(salvo.atributos.forca).toBe(45);
  expect(salvo.config.ignora_limite_atributo).toBe(false);
  await conferirCard(page, 'forca', '+10', 30);
});

test('ficha sem atributo acima de 30: sem lista, e salvar não muda nada', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-6');
  await abrirEdicao(page);
  await abaRegras(page);
  await expect(page.locator('[data-regras-acima]')).toHaveCount(0);
  const antes = await personagemSalvo(page);
  const salvo = await salvarModal(page);
  expect(salvo.pv_max).toBe(antes.pv_max);
  expect(salvo.atributos).toEqual(antes.atributos);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('marcar, recarregar, desmarcar e recarregar: valores calculados como antes de marcar', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-7');
  await abrirEdicaoManual(page);
  await digitar(page, 'constituicao', 45);
  await digitar(page, 'forca', 45);
  await salvarModal(page);

  await definirOpcao(page, true);
  await recarregar(page);
  await conferirCard(page, 'forca', '+17', 45);
  await conferirCard(page, 'constituicao', '+17', 45);

  await definirOpcao(page, false);
  await recarregar(page);
  await conferirCard(page, 'forca', '+10', 30);
  await conferirCard(page, 'constituicao', '+10', 30);
  let salvo = await personagemSalvo(page);
  expect([salvo.pv_max, salvo.pv_atual]).toEqual([84, 84]);
  expect([salvo.atributos.forca, salvo.atributos.constituicao]).toEqual([45, 45]);

  salvo = await definirOpcao(page, true);
  expect([salvo.pv_max, salvo.pv_atual]).toEqual([119, 119]);
  await conferirCard(page, 'forca', '+17', 45);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Constituição 999 sem a opção e reversão: PV volta a 44/44', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-8');
  await abrirEdicaoManual(page);
  await digitar(page, 'constituicao', 999);
  expect((await salvarModal(page)).atributos.constituicao).toBe(999);
  await abrirEdicao(page);
  await page.click('[data-reverter-atributos]');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  const salvo = await personagemSalvo(page);
  expect(salvo.atributos.constituicao).toBe(14);
  expect([salvo.pv_max, salvo.pv_atual]).toEqual([44, 44]);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('PV máximo temporário: aviso na aba e valor mantido ao marcar e desmarcar', async ({ context }) => {
  const semente = { ...SEMENTE, atributos: { ...SEMENTE.atributos, constituicao: 45 }, pv_max: 84, pv_atual: 94, pv_max_override: 94 };
  const { page, erros } = await abrirFicha(context, semente, 'regras-limite-9');
  await abrirEdicao(page);
  await abaRegras(page);
  await expect(page.locator('.modal-corpo')).toContainText('PV máximo temporário de 94 continua valendo. Ele não muda com esta opção.');
  await page.locator('#edicao-ignora-limite').check();
  expect((await salvarModal(page)).pv_max_override).toBe(94);
  const salvo = await definirOpcao(page, false);
  expect(salvo.pv_max_override).toBe(94);
  expect(salvo.pv_max).toBe(84);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('a opção alterada é gravada ao salvar por outra aba', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-10');
  for (const aba of ['pericias', 'idiomas', 'detalhes']) {
    const antes = (await personagemSalvo(page)).config?.ignora_limite_atributo === true;
    await abrirEdicao(page);
    await abaRegras(page);
    await page.locator('#edicao-ignora-limite').setChecked(!antes);
    await page.click(`[data-edicao-secao="${aba}"]`);
    const salvo = await salvarModal(page);
    expect(salvo.config.ignora_limite_atributo, aba).toBe(!antes);
  }
  expect(erros, erros.join('; ')).toEqual([]);
});

/** Semente sem método de criação registrado (ficha antiga). */
const SEM_METODO = { ...SEMENTE, configuracao_criacao: { atributos: { metodo: null, valoresBase: null, rolagens: null } } };

/** Caixa manual de um atributo dentro do modal. */
const caixaModal = (page, chave) => page.locator(`.modal-corpo .atributo-box[data-key="${chave}"]`);

test('ficha sem método: a opção marcada é gravada pela aba Atributos', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEM_METODO, 'regras-limite-sem-metodo');
  await abrirEdicao(page);
  await page.click('#btn-salvar-edicao-ficha');
  await expect(page.locator('.toast', { hasText: 'Informe o método de criação.' }), 'sem mudança na opção, o aviso continua').toBeVisible();
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').check();
  await page.click('[data-edicao-secao="atributos"]');
  expect((await salvarModal(page)).config.ignora_limite_atributo).toBe(true);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('método que não valida os valores atuais não barra a opção', async ({ context }) => {
  const semente = { ...SEMENTE, configuracao_criacao: { atributos: { metodo: 'pointbuy', valoresBase: SEMENTE.atributos_base } } };
  const { page } = await abrirFicha(context, semente, 'regras-limite-pointbuy');
  await abrirEdicao(page);
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').check();
  await page.click('[data-edicao-secao="atributos"]');
  expect((await salvarModal(page)).config.ignora_limite_atributo).toBe(true);
});

const ABAS = {
  pericias: {
    mudar: async (page) => {
      await page.locator('[data-edicao-pericia="História"]').uncheck();
      await page.locator('[data-edicao-pericia="Percepção"]').check();
    },
    conferir: (salvo) => expect(salvo.pericias_proficientes).toContain('Percepção'),
  },
  idiomas: {
    mudar: async (page) => {
      await page.fill('#edicao-idioma-novo', 'Idioma de Teste');
      await page.click('#btn-edicao-idioma-add');
    },
    conferir: (salvo) => expect(salvo.idiomas).toContain('Idioma de Teste'),
  },
  detalhes: {
    mudar: (page) => page.fill('[data-edicao-identidade="nome"]', 'Nome Novo'),
    conferir: (salvo) => expect(salvo.nome).toBe('Nome Novo'),
  },
};

for (const [aba, { mudar, conferir }] of Object.entries(ABAS)) {
  test(`edição manual pendente é gravada ao salvar pela aba ${aba}`, async ({ context }) => {
    const { page, erros } = await abrirFicha(context, SEMENTE, `regras-limite-aba-${aba}`);
    await abrirEdicaoManual(page);
    await digitar(page, 'forca', 45);
    await abaRegras(page);
    await page.locator('#edicao-ignora-limite').check();
    await page.click(`[data-edicao-secao="${aba}"]`);
    await mudar(page);
    const salvo = await salvarModal(page);
    expect(salvo.atributos.forca).toBe(45);
    expect(salvo.config.ignora_limite_atributo).toBe(true);
    conferir(salvo);
    expect(erros, erros.join('; ')).toEqual([]);
  });
}

test('perícia inválida não grava nada, nem na memória', async ({ context }) => {
  const { page } = await abrirFicha(context, SEMENTE, 'regras-limite-atomico');
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 45);
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').check();
  await page.click('[data-edicao-secao="pericias"]');
  await page.locator('[data-edicao-pericia="Percepção"]').check();
  await page.click('#btn-salvar-edicao-ficha');
  await expect(page.locator('.toast.error')).toBeVisible();
  await page.click('#modal-acoes button:has-text("Cancelar")');
  // Um salvamento posterior persiste o que tiver ficado alterado em memória.
  await abrirEdicao(page);
  await page.click('[data-edicao-secao="idiomas"]');
  const salvo = await salvarModal(page);
  expect(salvo.atributos.forca).toBe(12);
  expect(salvo.config?.ignora_limite_atributo).toBeFalsy();
});

test('temporário da aba considera a edição manual pendente', async ({ context }) => {
  const amuleto = { nome: 'Relíquia de Teste', tipo: 'magico', equipado: true, sintonizado: true,
    dados: { requer_sintonizacao: true, efeitos: [{ alvo: 'atributo', atributo: 'constituicao', minimo: 19 }] } };
  const semente = { ...SEMENTE, inventario: [amuleto], pv_atual: 94, pv_max_override: 94 };
  const { page } = await abrirFicha(context, semente, 'regras-limite-temp-item');
  await abrirEdicaoManual(page);
  await digitar(page, 'constituicao', 45);
  await abaRegras(page);
  await expect(page.locator('.modal-corpo')).toContainText('PV máximo temporário de 94 continua valendo.');
  await page.locator('#edicao-ignora-limite').check();
  expect((await salvarModal(page)).pv_max_override).toBe(94);
});

test('mudar o valor e tocar direto no aviso abre a aba', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-aviso');
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 45);
  await page.fill('[data-edicao-manual-atributo="forca"]', '50');
  await caixaModal(page, 'forca').locator('[data-edicao-abrir-regras]').click();
  await expect(page.locator('#edicao-ignora-limite')).toBeVisible();
  await expect(page.locator('.modal-corpo')).toContainText('Força: 50, hoje vale 30');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Tab depois de mudar o valor mantém o foco no modal', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-foco');
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 45);
  await digitar(page, 'forca', 50);
  await expect(caixaModal(page, 'forca')).toContainText('⚠ 50, limitado a 30');
  expect(await page.evaluate(() => !!document.activeElement.closest('.modal-corpo'))).toBe(true);
  expect(erros, erros.join('; ')).toEqual([]);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`o aviso não muda a altura da caixa em ${viewport.width} px`, async ({ context }) => {
    const { page } = await abrirFicha(context, SEMENTE, `regras-limite-altura-${viewport.width}`);
    await page.setViewportSize(viewport);
    await abrirEdicaoManual(page);
    const altura = async () => (await caixaModal(page, 'carisma').boundingBox()).height;
    const antes = await altura();
    await digitar(page, 'carisma', 45);
    await expect(caixaModal(page, 'carisma')).toContainText('limitado a 30');
    expect(await altura()).toBe(antes);
  });
}

test('reverter atributos ou um campo grava a opção marcada', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-reverter');
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 14);
  await salvarModal(page);
  await abrirEdicao(page);
  await page.click('[data-edicao-secao="detalhes"]');
  await page.fill('[data-edicao-identidade="nome"]', 'Nome Novo');
  await salvarModal(page);

  await abrirEdicao(page);
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').check();
  await page.click('[data-edicao-secao="atributos"]');
  await page.click('[data-reverter-atributos]');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect((await personagemSalvo(page)).config.ignora_limite_atributo).toBe(true);

  await abrirEdicao(page);
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').uncheck();
  await page.click('[data-edicao-secao="detalhes"]');
  await page.click('[data-reverter-campo="nome"]');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect((await personagemSalvo(page)).config.ignora_limite_atributo).toBe(false);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('marcar a opção pelo teclado mantém o foco', async ({ context }) => {
  const { page } = await abrirFicha(context, SEMENTE, 'regras-limite-teclado');
  await abrirEdicao(page);
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#edicao-ignora-limite')).toBeChecked();
  await expect(page.locator('#edicao-ignora-limite')).toBeFocused();
});

test('método inválido não grava nada, nem na memória', async ({ context }) => {
  const { page } = await abrirFicha(context, SEM_METODO, 'regras-limite-atomico-metodo');
  await abrirEdicao(page);
  await page.selectOption('#edicao-metodo-atributos', 'pointbuy');
  await page.click('#btn-salvar-edicao-ficha');
  await expect(page.locator('.toast.error')).toContainText('27 pontos');
  await page.click('#modal-acoes button:has-text("Cancelar")');
  await abrirEdicao(page);
  await page.click('[data-edicao-secao="idiomas"]');
  const salvo = await salvarModal(page);
  expect(salvo.configuracao_criacao.atributos.metodo).toBeNull();
  expect(salvo.configuracao_criacao.atributos.valoresBase).toBeNull();
});

/** Acrescenta um idioma pela aba Idiomas, já aberta ou não. */
async function acrescentarIdioma(page) {
  await page.click('[data-edicao-secao="idiomas"]');
  await page.fill('#edicao-idioma-novo', 'Idioma de Teste');
  await page.click('#btn-edicao-idioma-add');
}

test('redistribuição pendente é gravada ao salvar por outra aba', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEMENTE, 'regras-limite-redistribuir');
  await abrirEdicao(page);
  // Troca Força (12) com Constituição (14): libera um índice antes de reusá-lo.
  await page.selectOption('[data-edicao-atributo="forca"]', '');
  await page.selectOption('[data-edicao-atributo="constituicao"]', '0');
  await page.selectOption('[data-edicao-atributo="forca"]', '2');
  await acrescentarIdioma(page);
  const salvo = await salvarModal(page);
  expect([salvo.atributos.forca, salvo.atributos.constituicao]).toEqual([14, 12]);
  expect(salvo.idiomas).toContain('Idioma de Teste');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('redistribuição inválida salva por outra aba mostra o erro e não grava nada', async ({ context }) => {
  const { page } = await abrirFicha(context, SEMENTE, 'regras-limite-redistribuir-invalida');
  await abrirEdicao(page);
  await page.selectOption('[data-edicao-atributo="forca"]', '');
  await acrescentarIdioma(page);
  await page.click('#btn-salvar-edicao-ficha');
  await expect(page.locator('.toast.error')).toBeVisible();
  await expect(page.locator('#modal-overlay')).toBeVisible();
  const salvo = await personagemSalvo(page);
  expect(salvo.atributos.forca).toBe(12);
  expect(salvo.idiomas || []).not.toContain('Idioma de Teste');
});

test('o método escolhido sobrevive à troca de aba e é gravado', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, SEM_METODO, 'regras-limite-metodo-aba');
  await abrirEdicao(page);
  await page.selectOption('#edicao-metodo-atributos', 'manual');
  await page.click('[data-edicao-secao="idiomas"]');
  await page.click('[data-edicao-secao="atributos"]');
  await expect(page.locator('#edicao-metodo-atributos')).toHaveValue('manual');
  await page.click('[data-edicao-secao="idiomas"]');
  const salvo = await salvarModal(page);
  expect(salvo.configuracao_criacao.atributos.metodo).toBe('manual');
  expect(erros, erros.join('; ')).toEqual([]);
});

/** Simula a nuvem entregando versão mais nova da ficha com o modal aberto. */
async function chegarDaNuvem(page, id, { atributos, ...resto }) {
  await page.evaluate(async ({ id, atributos, resto }) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    const p = store.getPersonagem(id);
    store.substituirPersonagemLocal({ ...p, ...resto,
      atributos: { ...p.atributos, ...atributos }, atributos_base: { ...p.atributos_base, ...atributos } }, id);
    window.dispatchEvent(new CustomEvent('personagem-atualizado-da-nuvem', { detail: { id } }));
  }, { id, atributos, resto });
  await expect(page.locator('.toast', { hasText: 'versão mais nova na nuvem' }).last()).toBeVisible();
}

const DA_NUVEM = { atributos: { forca: 14, constituicao: 12 }, config: { ignora_limite_atributo: true } };

for (const aba of ['idiomas', 'atributos']) {
  test(`salvar sem mexer pela aba ${aba} mantém o que veio da nuvem`, async ({ context }) => {
    const id = `regras-limite-nuvem-${aba}`;
    const { page, erros } = await abrirFicha(context, SEMENTE, id);
    await abrirEdicao(page);
    await page.click(`[data-edicao-secao="${aba}"]`);
    await chegarDaNuvem(page, id, DA_NUVEM);
    const salvo = await salvarModal(page);
    expect([salvo.atributos.forca, salvo.atributos.constituicao]).toEqual([14, 12]);
    expect(salvo.config.ignora_limite_atributo).toBe(true);
    expect(erros, erros.join('; ')).toEqual([]);
  });
}

test('edição manual grava só o campo alterado sobre o que veio da nuvem', async ({ context }) => {
  const id = 'regras-limite-nuvem-manual';
  const { page, erros } = await abrirFicha(context, SEMENTE, id);
  await abrirEdicaoManual(page);
  await digitar(page, 'forca', 45);
  await chegarDaNuvem(page, id, DA_NUVEM);
  await abaRegras(page);
  await expect(page.locator('.modal-corpo')).toContainText('Força: 45, hoje vale 45');
  await expect(page.locator('#edicao-ignora-limite'), 'opção não tocada mostra a que veio da nuvem').toBeChecked();
  await page.click('[data-edicao-secao="atributos"]');
  expect(await page.inputValue('[data-edicao-manual-atributo="constituicao"]')).toBe('12');
  const salvo = await salvarModal(page);
  expect([salvo.atributos.forca, salvo.atributos.constituicao]).toEqual([45, 12]);
  expect(salvo.config.ignora_limite_atributo).toBe(true);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('edição manual: digitar o valor da abertura depois da nuvem grava o digitado', async ({ context }) => {
  const id = 'regras-limite-nuvem-digitar-abertura';
  const { page, erros } = await abrirFicha(context, SEMENTE, id);
  await abrirEdicaoManual(page);
  await chegarDaNuvem(page, id, DA_NUVEM);
  await abaRegras(page);
  await page.click('[data-edicao-secao="atributos"]');
  await expect(page.locator('[data-edicao-manual-atributo="forca"]')).toHaveValue('14');
  await digitar(page, 'forca', 12);
  const salvo = await salvarModal(page);
  expect([salvo.atributos.forca, salvo.atributos.constituicao]).toEqual([12, 12]);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('edição manual: redigitar o valor ainda exibido depois da nuvem grava o digitado', async ({ context }) => {
  const id = 'regras-limite-nuvem-campo-antigo';
  const { page, erros } = await abrirFicha(context, SEMENTE, id);
  await abrirEdicaoManual(page);
  await chegarDaNuvem(page, id, DA_NUVEM);
  await digitar(page, 'forca', 12);
  expect((await salvarModal(page)).atributos.forca).toBe(12);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('edição manual: campo digitado igual ao total atual não é pendência', async ({ context }) => {
  const id = 'regras-limite-nuvem-digitar-atual';
  const { page, erros } = await abrirFicha(context, SEMENTE, id);
  await abrirEdicaoManual(page);
  await chegarDaNuvem(page, id, DA_NUVEM);
  await digitar(page, 'forca', 14);
  await chegarDaNuvem(page, id, { atributos: { forca: 16 } });
  expect((await salvarModal(page)).atributos.forca).toBe(16);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('aba Atributos sem pendência mostra o que veio da nuvem ao renderizar de novo', async ({ context }) => {
  const id = 'regras-limite-nuvem-metodo';
  const { page, erros } = await abrirFicha(context, SEMENTE, id);
  await abrirEdicao(page);
  await chegarDaNuvem(page, id, DA_NUVEM);
  await abaRegras(page);
  await page.click('[data-edicao-secao="atributos"]');
  await expect(caixaModal(page, 'forca').locator('.atributo-total')).toHaveText('14');
  await expect(caixaModal(page, 'constituicao').locator('.atributo-total')).toHaveText('12');
  expect(erros, erros.join('; ')).toEqual([]);
});

/** Semente com Força 45, sem a opção. */
const FORCA_45 = { ...SEMENTE, atributos: { ...SEMENTE.atributos, forca: 45 } };

/** Aviso de limite de um atributo no card da ficha. */
const avisoCard = (page, chave) => page.locator(`#card-atributos [data-limite-atributo="${chave}"]`);

/** Caixa de um atributo no card da ficha. */
const caixaCard = (page, chave) => page.locator(`#card-atributos .atributo-box[data-atributo="${chave}"]`);

test('aviso no card abre o popup, que leva à aba; marcado, vira "acima de 30"', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, FORCA_45, 'regras-limite-card');
  const aviso = avisoCard(page, 'forca');
  await expect(aviso).toHaveText('⚠ 45, limitado a 30');
  await expect(page.locator('#card-atributos [data-limite-atributo]')).toHaveCount(1);

  // Toque 9 px acima do texto: a área de toque tem 44 px.
  await aviso.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const area = await aviso.boundingBox();
  await page.mouse.click(area.x + area.width / 2, area.y - 9);
  await expect(page.locator('#modal-corpo')).toContainText('No livro, 30 é o valor mais alto de um atributo. Força está em 45, mas a ficha usa 30. Nenhum valor é apagado da ficha. Para usar o 45, marque Ignorar limite padrão dos atributos (30) em Regras da casa.');
  await page.click('#btn-abrir-regras-casa');
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await expect(page.locator('#edicao-ignora-limite')).toBeVisible();

  await page.locator('#edicao-ignora-limite').check();
  await salvarModal(page);
  await expect(aviso).toHaveCount(0);
  await expect(caixaCard(page, 'forca')).toContainText('acima de 30');
  await expect(caixaCard(page, 'destreza')).not.toContainText('acima de 30');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('390 px: "+494" e "999" nas seis caixas sem rolagem lateral', async ({ context }) => {
  const seis = Object.fromEntries(Object.keys(SEMENTE.atributos).map((chave) => [chave, 999]));
  const semente = { ...SEMENTE, atributos: seis, config: { ignora_limite_atributo: true } };
  const { page, erros } = await abrirFicha(context, semente, 'regras-limite-999');
  const caixas = page.locator('#card-atributos .atributo-box');
  await expect(caixas).toHaveCount(6);
  for (const caixa of await caixas.all()) {
    await expect(caixa.locator('.atributo-mod')).toHaveText('+494');
    await expect(caixa.locator('.atributo-mod')).toBeVisible();
    await expect(caixa).toContainText('acima de 30');
    expect(await caixa.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Forma Selvagem: atributo da Fera sem aviso, atributo próprio com aviso', async ({ context }) => {
  const semente = {
    ...SEMENTE, classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 6,
    atributos: { ...SEMENTE.atributos, forca: 45, sabedoria: 45 },
    recursos: { druida: { forma_selvagem_ativa: true, forma_selvagem_atual: { forma: 'Urso Pardo', horas: 3, pv_temporarios: 18 } } },
  };
  const { page } = await abrirFicha(context, semente, 'regras-limite-fera');
  await expect(avisoCard(page, 'sabedoria')).toHaveText('⚠ 45, limitado a 30');
  await expect(caixaCard(page, 'forca').locator('.selo-fera').first()).toBeVisible();
  await expect(avisoCard(page, 'forca')).toHaveCount(0);
});

/** Troca a tela pela folha para leitura da ficha salva; devolve a moldura. */
async function lerFicha(page, id) {
  await page.evaluate(async (id) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    const { renderSheet } = await import(new URL('./js/pages/sheet.js', location.href).href);
    await renderSheet(document.getElementById('app-content'), id,
      { personagem: { ...store.getPersonagem(id) }, somenteLeitura: true });
  }, id);
  const moldura = page.frameLocator('iframe.ficha-leitura');
  await expect(moldura.locator('.print-char-name')).toBeAttached();
  return moldura;
}

for (const [opcao, texto] of [[false, '⚠ 45, limitado a 30'], [true, 'acima de 30']]) {
  test(`folha para leitura com a opção ${opcao ? 'marcada' : 'desmarcada'}: "${texto}" em texto, sem botão`, async ({ context }) => {
    const id = `regras-limite-leitura-${opcao}`;
    const { page } = await abrirFicha(context, { ...FORCA_45, config: { ignora_limite_atributo: opcao } }, id);
    const moldura = await lerFicha(page, id);
    const forca = moldura.locator('.print-attr-box', { hasText: 'Força' });
    await expect(forca.locator('.print-attr-val')).toHaveText(opcao ? '45' : '30');
    await expect(forca).toContainText(texto);
    await expect(moldura.locator('.print-attr-grid button')).toHaveCount(0);
  });
}

test('impressão comum: Força 30, sem aviso', async ({ context }) => {
  const { page } = await abrirFicha(context, FORCA_45, 'regras-limite-impressao');
  const grade = await page.evaluate(async () => {
    const { gerarHtmlImpressao } = await import(new URL('./js/sheet/impressao.js', location.href).href);
    const doc = new DOMParser().parseFromString(await gerarHtmlImpressao(), 'text/html');
    const forca = [...doc.querySelectorAll('.print-attr-box')].find((el) => el.textContent.includes('Força'));
    return { valor: forca.querySelector('.print-attr-val').textContent.trim(), texto: doc.querySelector('.print-attr-grid').textContent };
  });
  expect(grade.valor).toBe('30');
  expect(grade.texto).not.toContain('limitado');
  expect(grade.texto).not.toContain('acima de 30');
});

/** Contraste (WCAG) entre a cor do texto e o primeiro fundo opaco atrás dele. */
const contraste = (locator) => locator.evaluate((el) => {
  const rgb = (cor) => cor.match(/[\d.]+/g).map(Number);
  const luz = (cor) => rgb(cor).slice(0, 3).map((v) => v / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((soma, v, i) => soma + v * [0.2126, 0.7152, 0.0722][i], 0);
  let alvo = el;
  while (alvo && rgb(getComputedStyle(alvo).backgroundColor)[3] === 0) alvo = alvo.parentElement;
  const a = luz(getComputedStyle(el).color);
  const b = luz(alvo ? getComputedStyle(alvo).backgroundColor : 'rgb(255, 255, 255)');
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
});

test('contraste do aviso no card e no modal, e da marca "acima de 30"', async ({ context }) => {
  const { page } = await abrirFicha(context, FORCA_45, 'regras-limite-contraste');
  expect.soft(await contraste(avisoCard(page, 'forca')), 'aviso do card').toBeGreaterThanOrEqual(4.5);
  await abrirEdicaoManual(page);
  const avisoModal = caixaModal(page, 'forca').locator('.atributo-limite span');
  await expect(avisoModal).toHaveText('⚠ 45, limitado a 30');
  expect.soft(await contraste(avisoModal), 'aviso do modal').toBeGreaterThanOrEqual(4.5);
  await abaRegras(page);
  await page.locator('#edicao-ignora-limite').check();
  await salvarModal(page);
  const marca = caixaCard(page, 'forca').locator('.atributo-acima');
  expect.soft(await contraste(marca), 'marca "acima de 30"').toBeGreaterThanOrEqual(4.5);
});

test('Banquete de Heróis com a opção marcada, desmarcar e Descanso Longo: o PV máximo volta ao de antes', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    ...SEMENTE, classe: 'Clérigo', nivel: 11, xp: 85000, pv_max: 90, pv_atual: 90,
    atributos: { ...SEMENTE.atributos, constituicao: 45, sabedoria: 16 },
    magias_preparadas: [{ nome: 'Banquete de Heróis', circulo: 6, classe: 'Clérigo' }],
  }, 'regras-limite-banquete');
  expect((await definirOpcao(page, true)).pv_max, '90 + 7 x 11').toBe(167);
  await page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await clicarSeletorFicha(page, '[data-conjurar="Banquete de Heróis"]', { esperar: '#alvo-self' });
  await page.locator('#alvo-self').click();
  await page.locator('#pv-soma-dados').fill('15');
  await page.locator('#btn-pv-dados').click();
  await assentar(page).catch(() => {});
  expect((await personagemSalvo(page)).pv_max_override, '167 + 15').toBe(182);
  await abrirEdicao(page);
  await abaRegras(page);
  await expect(page.locator('.modal-corpo')).not.toContainText('PV máximo temporário');
  await page.locator('#edicao-ignora-limite').uncheck();
  const desmarcada = await salvarModal(page);
  expect([desmarcada.pv_max, desmarcada.pv_max_override]).toEqual([90, 105]);
  await expect(page.locator('.hp-pv-base')).toHaveText('(Base: 90 | Bônus: +15)');
  await clicarBotaoFicha(page, 'btn-descanso-longo', { esperar: '#btn-pular-troca-dl' });
  await page.click('#btn-pular-troca-dl');
  await expect(page.locator('.hp-pv-base')).toHaveCount(0);
  const salvo = await personagemSalvo(page);
  expect([salvo.pv_max, salvo.pv_max_override, salvo.pv_atual]).toEqual([90, undefined, 90]);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('temporário menor que o PV máximo mostra "Ajuste: -46"', async ({ context }) => {
  const semente = { ...SEMENTE, atributos: { ...SEMENTE.atributos, constituicao: 45 }, pv_max: 84, pv_atual: 73, pv_max_override: 73 };
  const { page } = await abrirFicha(context, semente, 'regras-limite-ajuste');
  await definirOpcao(page, true);
  await expect(page.locator('.hp-pv-base')).toHaveText('(Base: 119 | Ajuste: -46)');
});

const COM_CARGA = { ...SEMENTE, inventario: [{ nome: 'Bigorna', tipo: 'item', quantidade: 1, equipado: false, descricao: '', dados: { peso: '900 kg' } }] };

test('sobrecarga: o atalho do Inventário abre Regras da casa, e a opção só vale ao salvar', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, COM_CARGA, 'regras-sobrecarga');
  const atalho = page.locator('#btn-regra-sobrecarga');
  const aviso = page.locator('#card-combate .stat-box').getByText('Sobrecarga');
  await expect(atalho).toHaveText('Sobrecarga: desligada');
  await expect(aviso).toHaveCount(0);

  // Toque 12 px acima do texto: a área de toque é maior que o botão visível.
  await atalho.scrollIntoViewIfNeeded();
  const caixa = await atalho.boundingBox();
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y - 12);
  const opcao = page.locator('#edicao-sobrecarga');
  await expect(opcao).not.toBeChecked();
  await opcao.check();
  // Trocar de aba não perde a escolha.
  await page.click('[data-edicao-secao="atributos"]');
  await abaRegras(page);
  await expect(opcao).toBeChecked();
  const salvo = await salvarModal(page);
  expect(salvo.config.sobrecarga_afeta_deslocamento).toBe(true);
  expect(salvo.config.ignora_limite_atributo ?? false).toBe(false);
  await expect(aviso).toBeVisible();
  await expect(atalho).toHaveText('Sobrecarga: ligada');
  await expect(page.locator('#sheet-peso-valor')).toContainText('Sobrecarregado');

  await clicarSeletorFicha(page, '#btn-regra-sobrecarga');
  await opcao.uncheck();
  expect((await salvarModal(page)).config.sobrecarga_afeta_deslocamento).toBe(false);
  await expect(aviso).toHaveCount(0);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(largura, 'sem rolagem lateral em 390 px').toBeLessThanOrEqual(0);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('sobrecarga: cancelar não grava, e salvar pela aba Atributos sem método não é barrado', async ({ context }) => {
  const { page } = await abrirFicha(context, { ...COM_CARGA, configuracao_criacao: {} }, 'regras-sobrecarga-sem-metodo');
  await clicarSeletorFicha(page, '#btn-regra-sobrecarga');
  await page.locator('#edicao-sobrecarga').check();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  expect((await personagemSalvo(page)).config?.sobrecarga_afeta_deslocamento ?? false).toBe(false);

  await clicarSeletorFicha(page, '#btn-regra-sobrecarga');
  await expect(page.locator('#edicao-sobrecarga')).not.toBeChecked();
  await page.locator('#edicao-sobrecarga').check();
  await page.click('[data-edicao-secao="atributos"]');
  expect((await salvarModal(page)).config.sobrecarga_afeta_deslocamento).toBe(true);
});
