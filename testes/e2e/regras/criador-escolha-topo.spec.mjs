// ============================================================
// Criador: nos passos Classe, Espécie e Antecedente a escolha feita vem no topo,
// com os dados e os cards de informação; a grade fica em "Trocar" (390 px).
// ============================================================
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  abrirCard, confirmarPopup, estado, irPara, marcarOpcoes, passoAntecedente, passoClasse, passoEspecie,
} from './criador-helpers.mjs';
import { abrirSite, assentar } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const ANTECEDENTES = JSON.parse(readFileSync(new URL('../../../dados/origens/antecedentes.json', import.meta.url), 'utf8'))
  .antecedentes.map((a) => a.nome);
const BOM_PARA_MAGO = ['Acólito', 'Artesão', 'Criminoso', 'Escriba', 'Guarda', 'Mercador', 'Nobre', 'Sábio'];
const HUMANO = { especie: 'Humano', periciaEspecie: ['Arcanismo'], versatil: 'Habilidoso' };

const topo = (page) => page.locator('#wizard-content .selecao-resumo');
const trocar = (page, tipo) => page.locator(`details[data-details-id="criador-trocar-${tipo}"]`);
const subModal = (page) => page.locator('#modal-container');

/** Linha dos dados com o rótulo exato. */
const linha = (page, rotulo) => page.locator('#wizard-content .escolha-linha')
  .filter({ has: page.locator(`dt:text-is("${rotulo}")`) }).locator('dd');

/** Sem rolagem lateral em 360 e 390 px. */
async function semRolagemLateral(page) {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBeLessThanOrEqual(width);
  }
}

/** Nenhum bloco recolhível no popup aberto; fecha-o em seguida. */
async function popupSemDetails(page) {
  await expect(page.locator('#modal-overlay')).toBeVisible();
  await expect(page.locator('#modal-corpo details')).toHaveCount(0);
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

test('Classe: escolha no topo, dados e características em popup', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await expect(page.locator('#grid-classes')).toBeVisible();
  await expect(trocar(page, 'classe')).toHaveCount(0);
  await semRolagemLateral(page);

  await passoClasse(page, { classe: 'Mago' });
  await expect(topo(page)).toContainText('Mago');
  await expect(topo(page)).toContainText('d6 · Inteligência · Conjurador');
  await expect(page.locator('#wizard-content h3').first()).toHaveText('Sua classe');
  await expect.poll(async () => (await topo(page).boundingBox()).y).toBeLessThanOrEqual(200);
  await expect(page.locator('#grid-classes')).toBeHidden();
  await expect(trocar(page, 'classe').locator('summary')).toContainText('Trocar de classe');
  await expect(trocar(page, 'classe').locator('summary')).toContainText('13 opções');
  await expect(linha(page, 'Salvaguardas')).toHaveText('Inteligência, Sabedoria');
  await expect(linha(page, 'Armaduras')).toHaveText('Nenhuma');
  await expect(linha(page, 'Armas')).toHaveText('Simples');
  await expect(linha(page, 'Perícias')).toHaveText('2, escolhidas no passo Atributos');
  await expect(page.locator('#btn-alterar-classe')).toHaveText('Detalhes');
  await semRolagemLateral(page);

  await page.locator('#wizard-content [data-info="Recuperação Arcana"]').click();
  await expect(subModal(page)).toContainText('Você pode recuperar um pouco de sua energia mágica');
  await page.locator('#modal-container .modal-fechar').click();

  await page.locator('#btn-alterar-classe').click();
  await popupSemDetails(page);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Classe: "Trocar" continua aberto ao cancelar e fecha ao trocar', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Mago' });
  await abrirCard(page, 'classe', 'Clérigo');
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  await expect(topo(page)).toContainText('Mago');
  await expect(trocar(page, 'classe')).toHaveAttribute('open', '');

  await passoClasse(page, { classe: 'Clérigo', escolhasClasse: ['Protetor'] });
  await expect(topo(page)).toContainText('Clérigo');
  await expect(linha(page, 'Ordem Divina')).toHaveText('Protetor');
  await expect(trocar(page, 'classe')).not.toHaveAttribute('open', '');

  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#btn-rascunho-continuar').click();
  await expect(page.locator('#wizard-content [data-info="Conjuração"]')).toBeVisible();
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Espécie: a perícia que a troca de antecedente desfez aparece como "a escolher"', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Clérigo', escolhasClasse: ['Protetor'] });
  await irPara(page, 1);
  await expect(page.locator('#grid-especies')).toBeVisible();
  await semRolagemLateral(page);
  await expect(page.locator('#grid-especies [data-especie="Anão"]')).toContainText('4 traços');
  await passoEspecie(page, HUMANO);
  await expect(topo(page)).toContainText('Humano');
  await expect(page.locator('#grid-especies')).toBeHidden();
  await expect(linha(page, 'Hábil')).toHaveText('Arcanismo');
  await expect(linha(page, 'Versátil')).toHaveText('Habilidoso');
  await expect(linha(page, 'Escolhas de Habilidoso')).toContainText(', ');
  await expect(linha(page, 'Deslocamento')).toHaveText('9 metros');
  await expect(linha(page, 'Tamanho')).toHaveText('Médio ou Pequeno');
  await page.locator('#wizard-content [data-info="Eficiente"]').click();
  await expect(subModal(page)).toContainText('Inspiração');
  await page.locator('#modal-container .modal-fechar').click();
  await semRolagemLateral(page);
  await page.locator('#btn-alterar-especie').click();
  await popupSemDetails(page);

  await irPara(page, 2);
  await passoAntecedente(page, { antecedente: 'Sábio', bonus: ['Sabedoria', 'Constituição'] }, { trocar: true });
  await irPara(page, 1);
  const conferirVaga = async () => {
    await expect(linha(page, 'Hábil')).toHaveText('a escolher');
    await expect(linha(page, 'Hábil')).toHaveClass(/a-escolher/);
    await page.locator('#criador-falta').click();
    await expect(page.locator('#btn-alterar-especie')).toHaveClass(/criador-alvo/);
  };
  await conferirVaga();

  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#btn-rascunho-continuar').click();
  await expect(page.locator('#criador-falta')).toHaveText(/^Falta/);
  await assentar(page);
  await conferirVaga();
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Antecedente: "Bom para Mago" na grade, escolha no topo e talento em popup', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Mago' });
  await irPara(page, 1);
  await passoEspecie(page, { especie: 'Anão' });
  await irPara(page, 2);

  await expect(page.locator('#grid-antecedentes')).toBeVisible();
  await expect(page.locator('#wizard-content')).toContainText('O antecedente define suas perícias');
  const cards = page.locator('#grid-antecedentes [data-antecedente]');
  expect(await cards.evaluateAll((els) => els.map((e) => e.dataset.antecedente))).toEqual(ANTECEDENTES);
  expect(await cards.filter({ hasText: 'Bom para Mago' })
    .evaluateAll((els) => els.map((e) => e.dataset.antecedente))).toEqual(BOM_PARA_MAGO);
  await semRolagemLateral(page);

  await passoAntecedente(page, { antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'] });
  await expect(topo(page)).toContainText('Sábio');
  await expect(topo(page)).toContainText('Iniciado em Magia');
  await expect(page.locator('#grid-antecedentes')).toBeHidden();
  await expect(page.locator('#antecedente-distribuicao #bonus-2')).toBeVisible();
  await expect(linha(page, 'Ferramenta')).toHaveText('Suprimentos de Calígrafo');
  await expect(linha(page, 'Perícias')).toHaveText('Arcanismo, História');
  await expect(linha(page, 'Equipamento')).toContainText('Escolha A ou B');
  await semRolagemLateral(page);

  await page.locator('#wizard-content [data-info^="Iniciado em Magia"]').click();
  await expect(subModal(page)).toContainText('truques');
  await page.locator('#modal-container .modal-fechar').click();

  await page.locator('#btn-alterar-antecedente').click();
  await page.locator('#modal-corpo [data-info^="Iniciado em Magia"]').click();
  const detalhe = page.locator('.sub-modal-overlay');
  await expect(detalhe).toContainText('truques');
  await detalhe.locator('.modal-fechar').click();
  await popupSemDetails(page);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Antecedente: bônus de atributos em botões', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Mago' });
  await irPara(page, 1);
  await passoEspecie(page, { especie: 'Anão' });
  await irPara(page, 2);
  await abrirCard(page, 'antecedente', 'Sábio');
  await marcarOpcoes(page, 'escolha-talento-antecedente');
  await confirmarPopup(page, 'popup-confirmar-antecedente');

  const botao = (grupo, nome) => page.locator(`#${grupo} [data-bonus-atributo="${nome}"]`);
  const mais1 = page.locator('#bonus-1 [data-bonus-atributo]:visible');
  const situacao = page.locator('.bonus-situacao');
  const falta = page.locator('#criador-falta');
  const guardado = async () => JSON.parse(await estado(page));
  const bonus = async () => (await guardado()).personagem.bonus_antecedente;

  await expect.poll(async () => (await page.locator('#bonus-2').boundingBox()).y).toBeLessThanOrEqual(480);
  await expect(situacao).toHaveText('escolha os dois');
  await expect(page.locator('#bonus-2 [data-bonus-atributo]')).toHaveText(['Constituição', 'Inteligência', 'Sabedoria']);
  await expect(mais1).toHaveCount(3);

  await botao('bonus-2', 'Inteligência').click();
  await expect(botao('bonus-2', 'Inteligência')).toHaveAttribute('aria-pressed', 'true');
  await expect(botao('bonus-2', 'Inteligência')).toBeFocused();
  await expect(mais1).toHaveText(['Constituição', 'Sabedoria']);
  await expect(situacao).toHaveText('falta o +1');
  await expect(falta).toHaveText('Falta: escolher o +1');

  await botao('bonus-1', 'Sabedoria').click();
  await expect(botao('bonus-1', 'Sabedoria')).toBeFocused();
  await expect(falta).toHaveText('Tudo certo neste passo');
  await expect(situacao).toHaveText('');
  expect(await bonus()).toEqual({ inteligencia: 2, sabedoria: 1 });

  await botao('bonus-2', 'Sabedoria').click();
  await expect(mais1).toHaveText(['Constituição', 'Inteligência']);
  await expect(page.locator('#bonus-1 [aria-pressed="true"]')).toHaveCount(0);
  expect(await bonus()).toEqual({ sabedoria: 2 });
  expect((await guardado()).escolhas).toMatchObject({ bonus2: 'Sabedoria', bonus1: '' });

  await botao('bonus-2', 'Sabedoria').click();
  await expect(botao('bonus-2', 'Sabedoria')).toHaveAttribute('aria-pressed', 'false');
  await expect(situacao).toHaveText('escolha os dois');
  expect(await bonus()).toEqual({});
  await botao('bonus-1', 'Inteligência').click();
  await expect(situacao).toHaveText('falta o +2');
  await botao('bonus-2', 'Sabedoria').click();

  await page.locator('[name="dist-mode"][value="1-1-1"]').check();
  await expect(page.locator('#dist-atributos li')).toHaveText(['Constituição +1', 'Inteligência +1', 'Sabedoria +1']);
  await expect(page.locator('#dist-atributos button')).toHaveCount(0);
  await expect(situacao).toHaveText('');
  await expect(falta).toHaveText('Tudo certo neste passo');
  expect(await bonus()).toEqual({ constituicao: 1, inteligencia: 1, sabedoria: 1 });
  expect((await guardado()).escolhas).toMatchObject({
    modo_bonus: '1-1-1', bonus111: ['Constituição', 'Inteligência', 'Sabedoria'],
  });

  await page.locator('[name="dist-mode"][value="2-1"]').focus();
  await page.keyboard.press('Space');
  await expect(botao('bonus-2', 'Sabedoria')).toHaveAttribute('aria-pressed', 'true');
  await expect(botao('bonus-1', 'Inteligência')).toHaveAttribute('aria-pressed', 'true');
  expect(await bonus()).toEqual({ sabedoria: 2, inteligencia: 1 });
  expect((await guardado()).escolhas.modo_bonus).toBe('2-1');

  await semRolagemLateral(page);
  await page.setViewportSize({ width: 360, height: 844 });
  expect(await page.locator('.bonus-opcao:visible').evaluateAll(
    (els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent))).toEqual([]);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Espécie: a escolha parcial destaca só o que falta', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Clérigo', escolhasClasse: ['Protetor'] });
  await irPara(page, 1);
  await passoEspecie(page, { especie: 'Kenku', periciaEspecie: ['Arcanismo', 'Atletismo'] });
  await irPara(page, 2);
  await passoAntecedente(page, { antecedente: 'Sábio', bonus: ['Sabedoria', 'Constituição'] }, { trocar: true });
  await irPara(page, 1);
  await expect(linha(page, 'Memória Kenku')).toHaveText('Atletismo, a escolher');
  await expect(linha(page, 'Memória Kenku').locator('.a-escolher')).toHaveText('a escolher');
  await expect(linha(page, 'Memória Kenku')).not.toHaveClass(/a-escolher/);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('Espécie: perícia e ferramenta do mesmo traço têm rótulos distintos', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Clérigo', escolhasClasse: ['Protetor'] });
  await irPara(page, 1);
  await passoEspecie(page, { especie: 'Warforged', periciaEspecie: ['História'], ferramentaEspecie: 'Ferramentas de Ladrão' });
  await expect(linha(page, 'Projeto Especializado (perícia)')).toHaveText('História');
  await expect(linha(page, 'Projeto Especializado (ferramenta)')).toHaveText('Ferramentas de Ladrão');
  expect(erros, erros.join('; ')).toEqual([]);
});
