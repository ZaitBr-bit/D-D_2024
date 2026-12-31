// ============================================================
// Issue #164: Arma de Fogo Arcana do Artilheiro -- vincular um objeto, selo "+1d8"
// nas magias de Artífice com dano e encerrar o vínculo. Os botões novos são clicados.
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirFicha, assentar, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';

const ATR = { forca: 8, destreza: 13, constituicao: 14, inteligencia: 16, sabedoria: 12, carisma: 10 };
const VARINHA = { nome: 'Varinha', tipo: 'equipamento', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Foco Arcano' } };
const ORBE = { nome: 'Orbe', tipo: 'equipamento', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Foco Arcano' } };
const truque = (nome, classe = 'Artífice') => ({ nome, circulo: 0, classe });

/** Artilheiro 5 com Varinha e Orbe, e os truques Raio de Fogo e Luz. */
const ARTILHEIRO = {
  classe: 'Artífice', subclasse: 'Artilheiro', nivel: 5, xp: 6500, atributos: ATR,
  inventario: [ORBE, VARINHA],
  magias_conhecidas: [truque('Raio de Fogo'), truque('Luz')],
  // Formato gravado pela subida de nível para a magia sempre preparada, sem `classe` (ficha antiga).
  magias_preparadas: [{ nome: 'Raio Ardente', circulo: 2, origem: 'sempre' }],
};

/** Varinha com magia própria, no formato curado do acervo (sem `classe` nem `origem`). */
const VARINHA_DE_ITEM = {
  nome: 'Varinha de Bolas de Fogo', tipo: 'magico', quantidade: 1, equipado: true, descricao: '',
  dados: { tipo_item: 'Item Mágico', magias: [{ nome: 'Bola de Fogo', circulo: 3, custo: { cargas: 1 } }], descricao_magica: 'Esta varinha tem 7 cargas.' },
};

/** Selos da arma arcana nas linhas da magia dada, dentro do card Magias. */
const selos = (page, magia) => page.locator('#card-magias .magia-item', { hasText: magia }).locator('[data-selo-arma-arcana]');

/** Vincula a Varinha (índice 1 do inventário) pelo popup. */
async function vincular(page) {
  await clicarSeletorFicha(page, '[data-artifice-acao="arma-arcana"]', { esperar: '#btn-confirmar-arma-arcana' });
  await expect(page.locator('#arma-arcana-lista [data-opcao="0"]'), 'Orbe não serve').toHaveCount(0);
  await page.locator('#arma-arcana-lista [data-opcao="1"]').click();
  await page.locator('#btn-confirmar-arma-arcana').click();
  await assentar(page).catch(() => {});
}

test('vincular a Varinha põe o selo nas magias com dano e encerrar tira', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, ARTILHEIRO, 'arma-arcana');
  await expect(page.locator('[data-selo-arma-arcana]')).toHaveCount(0);

  await vincular(page);
  expect((await personagemSalvo(page)).inventario[1].dados.arma_arcana).toBe(true);
  await expect(selos(page, 'Raio de Fogo')).toHaveCount(1);
  await expect(selos(page, 'Raio Ardente'), 'sempre preparada do Artilheiro').toHaveCount(1);
  await expect(selos(page, 'Luz')).toHaveCount(0);
  await expect(page.locator('[data-arma-arcana-atual]')).toContainText('Varinha');

  await clicarSeletorFicha(page, '[data-artifice-acao="arma-arcana-encerrar"]');
  await expect.poll(async () => (await personagemSalvo(page)).inventario[1].dados.arma_arcana).toBeUndefined();
  await expect(page.locator('[data-selo-arma-arcana]')).toHaveCount(0);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('objeto desequipado não põe selo', async ({ context }) => {
  const inventario = [ORBE, { ...VARINHA, equipado: false, dados: { ...VARINHA.dados, arma_arcana: true } }];
  const { page, erros } = await abrirFicha(context, { ...ARTILHEIRO, inventario }, 'arma-arcana-guardada');
  await expect(page.locator('[data-arma-arcana-atual]')).toContainText('desequipada');
  await expect(page.locator('[data-selo-arma-arcana]')).toHaveCount(0);
  expect(erros, erros.join('; ')).toEqual([]);
});

test('sem objeto que sirva, o popup explica o que adicionar', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, { ...ARTILHEIRO, inventario: [ORBE] }, 'arma-arcana-vazia');
  await clicarSeletorFicha(page, '[data-artifice-acao="arma-arcana"]', { esperar: '#btn-confirmar-arma-arcana' });
  await expect(page.locator('[data-arma-arcana-vazio]')).toContainText('Marcial à Distância');
  expect(erros, erros.join('; ')).toEqual([]);
});

test('magia de item e de talento não recebem o selo; o card do objeto abre os detalhes', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    ...ARTILHEIRO,
    inventario: [VARINHA_DE_ITEM, { ...VARINHA, dados: { ...VARINHA.dados, arma_arcana: true } }],
    magias_conhecidas: [truque('Raio de Fogo'), { nome: 'Toque Chocante', circulo: 0, origem: 'iniciado_em_magia' }],
  }, 'arma-arcana-origens');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await expect(selos(page, 'Raio de Fogo')).toHaveCount(1);
  await expect(selos(page, 'Toque Chocante')).toHaveCount(0);
  await expect(page.locator('.magia-item', { hasText: 'Bola de Fogo' }).first()).toBeAttached();
  await expect(page.locator('.magia-item', { hasText: 'Bola de Fogo' }).locator('[data-selo-arma-arcana]')).toHaveCount(0);

  await clicarSeletorFicha(page, '[data-artifice-acao="arma-arcana"]', { esperar: '#btn-confirmar-arma-arcana' });
  await page.locator('#arma-arcana-lista [data-opcao="0"] .opcao-nome').click();
  await expect(page.getByText('Esta varinha tem 7 cargas.').last()).toBeVisible();
  expect(erros, erros.join('; ')).toEqual([]);
});

test('multiclasse Artífice/Mago: só a magia do Artífice recebe o selo', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Artífice', subclasse: 'Artilheiro', nivel: 10, xp: 64000, atributos: ATR,
    classes: [{ classe: 'Artífice', subclasse: 'Artilheiro', nivel: 5, ordem: 0 }, { classe: 'Mago', subclasse: '', nivel: 5, ordem: 1 }],
    inventario: [ORBE, { ...VARINHA, dados: { ...VARINHA.dados, arma_arcana: true } }],
    magias_conhecidas: [truque('Raio de Fogo'), truque('Toque Chocante', 'Mago')],
    magias_preparadas: [
      { nome: 'Teia', circulo: 2, classe: 'Mago' },
      // Já preparada pelo Mago quando o Artilheiro a concedeu: a subida mantém a classe.
      { nome: 'Raio Ardente', circulo: 2, classe: 'Mago', origem: 'sempre', preparada_manual: true },
    ],
  }, 'arma-arcana-multi');
  await expect(selos(page, 'Raio de Fogo')).toHaveCount(1);
  await expect(selos(page, 'Toque Chocante')).toHaveCount(0);
  await expect(selos(page, 'Teia'), 'com dano, mas de Mago').toHaveCount(0);
  await expect(selos(page, 'Raio Ardente')).toHaveCount(1);
  expect(erros, erros.join('; ')).toEqual([]);
});
