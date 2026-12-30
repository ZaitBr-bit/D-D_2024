// ============================================================
// Forma Selvagem, conjunto: ida e volta sem resíduo no personagem, impressão,
// edição e subida de nível com os números do druida, e largura da ficha.
// ============================================================
import { test, expect } from '@playwright/test';
import {
  abrirBlocosRecursos, abrirFicha, assentar, clicarSeletorFicha, irAteEscolhaDeTalento, personagemSalvo,
} from './helpers-regras.mjs';
import { PASSIVOS_VERSAO } from '../../../site/js/regras-recursos-itens.js';

const ATRIBUTOS = { forca: 8, destreza: 14, constituicao: 14, inteligencia: 10, sabedoria: 18, carisma: 12 };

/** Item mágico equipado e sintonizado com os efeitos passivos dados. */
const itemMagico = (nome, efeitos) => ({
  nome, tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true,
  dados: { magico_id: 'teste', requer_sintonizacao: true, passivos_versao: PASSIVOS_VERSAO, recursos: null, magias: null, efeitos },
});

const INVENTARIO = [
  { nome: 'Espada Curta', tipo: 'arma', quantidade: 1, equipado: true, descricao: '',
    dados: { categoria: 'Armas Marciais Corpo a Corpo', dano: '1d6 Perfurante', propriedades: 'Acuidade, Leve', peso: '1 kg' } },
  { nome: 'Cota de Malha', tipo: 'armadura', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Pesada', ca: '16' } },
  { nome: 'Escudo', tipo: 'armadura', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Escudo', ca: '+2' } },
  itemMagico('Anel de Proteção', [{ alvo: 'ca', valor: 1 }]),
  itemMagico('Amuleto da Saúde', [{ alvo: 'atributo', atributo: 'constituicao', minimo: 19 }]),
];

/** Estado salvo da forma assumida. */
const emForma = (forma) => ({ druida: {
  forma_selvagem_ativa: true, forma_selvagem_usos_gastos: 1,
  forma_selvagem_atual: { forma, horas: 3, pv_temporarios: 18, equipamento: 'fundido' },
} });

/** Guerreiro 5 / Druida 6 do Círculo da Lua, com o Druida como segunda classe. */
const multiclasse = (campos = {}) => ({
  classe: 'Guerreiro', subclasse: '', nivel: 11, especie: 'Humano', xp: 85000, schema_version: 2,
  classes: [
    { classe: 'Guerreiro', subclasse: '', nivel: 5, ordem: 0 },
    { classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 6, ordem: 1 },
  ],
  atributos: ATRIBUTOS, pericias_proficientes: ['Percepção'], pv_max: 90, pv_atual: 90, inventario: INVENTARIO,
  recursos: { druida: { formas_conhecidas: ['Lobo'] } },
  ...campos,
});

/** Druida 7 do Círculo da Lua, com o equipamento acima, na forma dada. */
const druida = (forma) => ({
  classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 7, especie: 'Humano', xp: 23000,
  atributos: ATRIBUTOS, atributos_base: ATRIBUTOS, pv_max: 52, pv_atual: 52, inventario: INVENTARIO, recursos: emForma(forma),
});

/** Abre a ficha e espera a página assentar. */
async function ficha(context, campos, id) {
  const lado = await abrirFicha(context, campos, id);
  await assentar(lado.page).catch(() => {});
  return lado;
}

/** Falha se houve erro de console ou de página. */
function semErros(erros) {
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
}

/** Sai da forma pelo botão do card. */
async function sair(page) {
  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
  await assentar(page).catch(() => {});
  await expect(page.locator('#card-forma-selvagem')).toHaveCount(0);
}

/** Personagem salvo sem o que a ida e volta pode mudar: usos, PV temporários, carimbo e chaves da forma. */
async function semResiduoEsperado(page) {
  const p = await personagemSalvo(page);
  delete p.pv_temporario;
  delete p.atualizado_em;
  for (const chave of ['forma_selvagem_atual', 'forma_selvagem_ativa', 'forma_selvagem_usos_gastos']) {
    delete p.recursos?.druida?.[chave];
  }
  return p;
}

for (const equipamento of ['fundido', 'usado']) {
  test(`ida e volta (${equipamento}): Guerreiro 5 / Druida 6 volta igual depois de sair`, async ({ context }) => {
    const { page, erros } = await ficha(context, multiclasse(), `forma-conjunto-volta-${equipamento}`);
    await abrirBlocosRecursos(page);
    const antes = await semResiduoEsperado(page);

    await clicarSeletorFicha(page, '[data-druida-forma-acao="ativar"]', { esperar: '#btn-confirmar-forma-selvagem' });
    await page.locator('[data-familiar-toggle="Lobo"]').click();
    await page.locator(`[data-forma-equipamento="${equipamento}"]`).click();
    await page.locator('#btn-confirmar-forma-selvagem').click();
    await assentar(page).catch(() => {});
    await expect(page.locator('#card-forma-selvagem')).toContainText('Lobo');
    await expect(page.locator('#secao-ataques h3.card-title')).toHaveText('Ataques da Fera');

    await sair(page);
    expect((await personagemSalvo(page)).recursos.druida.forma_selvagem_usos_gastos, 'o uso foi gasto').toBe(1);
    expect(await semResiduoEsperado(page)).toEqual(antes);
    semErros(erros);
  });
}

/** HTML que a ficha manda para a impressão. */
const htmlDeImpressao = (page) => page.evaluate(async () =>
  (await import(new URL('./js/sheet/impressao.js', location.href).href)).gerarHtmlImpressao());

test('impressão: a folha em forma é igual à da mesma ficha fora da forma', async ({ context }) => {
  const { page, erros } = await ficha(context, multiclasse({ recursos: emForma('Urso Pardo'), pv_temporario: 18 }),
    'forma-conjunto-impressao');
  await expect(page.locator('#card-forma-selvagem')).toContainText('Urso Pardo');
  const emFormaHtml = await htmlDeImpressao(page);
  await sair(page);
  const foraHtml = await htmlDeImpressao(page);
  expect(foraHtml).toContain('Espada Curta');
  expect(emFormaHtml).toBe(foraHtml);
  semErros(erros);
});

test('Editar ficha em forma de Urso Pardo mostra a Força do druida', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Urso Pardo'), 'forma-conjunto-edicao');
  await expect(page.locator('[data-atributo="forca"] .atributo-valor')).toContainText(/^17/);
  await clicarSeletorFicha(page, '#btn-editar-ficha', { esperar: '#modal-overlay' });
  await expect(page.locator('#modal-overlay .atributo-box[data-key="forca"] .atributo-total')).toHaveText('8');
  semErros(erros);
});

test('Subir nível em forma de Urso Pardo parte dos atributos do druida', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Urso Pardo'), 'forma-conjunto-nivel');
  expect(await irAteEscolhaDeTalento(page), 'chegou à tela de atributo ou talento').toBe(true);
  for (const chave of ['forca', 'destreza', 'constituicao']) {
    await expect(page.locator(`label[for="levelup-attr-${chave}"] + div`)).toHaveText(String(ATRIBUTOS[chave]));
  }
  semErros(erros);
});

for (const [largura, altura] of [[390, 844], [1440, 900]]) {
  for (const forma of ['Urso Pardo', 'Verme-Veludo Gigante']) {
    test(`${forma} em ${largura} px: sem rolagem lateral`, async ({ context }) => {
      const { page, erros } = await ficha(context, druida(forma), 'forma-conjunto-largura');
      await page.setViewportSize({ width: largura, height: altura });
      await expect(page.locator('#secao-ataques h3.card-title')).toHaveText('Ataques da Fera');
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(sobra).toBeLessThanOrEqual(0);
      semErros(erros);
    });
  }
}
