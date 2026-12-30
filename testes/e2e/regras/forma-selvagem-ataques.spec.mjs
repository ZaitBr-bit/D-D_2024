// ============================================================
// Forma Selvagem: a seção "Ataques da Fera" substitui as armas e os cards das
// lâminas; o texto de cada linha abre em popup.
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirFicha, assentar, clicarSeletorFicha } from './helpers-regras.mjs';

const ATRIBUTOS = { forca: 8, destreza: 14, constituicao: 14, inteligencia: 10, sabedoria: 18, carisma: 12 };

const ESPADA = {
  nome: 'Espada Curta', tipo: 'arma', quantidade: 1, equipado: true, descricao: '',
  dados: { categoria: 'Armas Marciais Corpo a Corpo', dano: '1d6 Perfurante', propriedades: 'Acuidade, Leve', peso: '1 kg' },
};

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** Estado salvo da forma assumida. */
const emForma = (forma, extra = {}) => ({ druida: {
  forma_selvagem_ativa: true,
  forma_selvagem_atual: { forma, horas: 3, pv_temporarios: 21, ...extra },
} });

/** Druida 7 do Círculo da Lua com Espada Curta, na forma dada. */
const druida = (forma, campos = {}, extra = {}) => ({
  classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 7, especie: 'Humano', xp: 23000,
  atributos: ATRIBUTOS, pv_max: 52, pv_atual: 52, inventario: [ESPADA], recursos: emForma(forma, extra),
  ...campos,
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

/** Linha da seção pelo nome. */
const linha = (page, nome) => page.locator('#secao-ataques [data-ataque-fera]')
  .filter({ has: page.locator('strong', { hasText: nome }) });
const popup = (page) => page.locator('#familiar-popup-sobreposicao');

/** Rótulo do último grupo antes da linha do nome dado. */
const grupoDaLinha = (page, nome) => linha(page, nome).evaluate((el) => {
  let anterior = el.previousElementSibling;
  while (anterior && !anterior.classList.contains('ataques-fera-grupo')) anterior = anterior.previousElementSibling;
  return anterior?.textContent.trim() || '';
});
/** Fecha o popup aberto. */
async function fecharPopup(page) {
  await page.locator('#btn-fechar-familiar-popup').click();
  await expect(popup(page)).toHaveCount(0);
}

test('Urso Pardo: a seção lista as ações da Fera e a arma volta ao sair', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Urso Pardo'), 'forma-ataques-urso');
  const secao = page.locator('#secao-ataques');
  await expect(secao.locator('h3.card-title')).toHaveText('Ataques da Fera');
  await expect(secao.locator('[data-ataque-fera] strong')).toHaveText(['Ataques Múltiplos', 'Garras', 'Mordida']);
  await expect(linha(page, 'Garras')).toContainText('Atq +5');
  await expect(linha(page, 'Garras')).toContainText('Dano 5 (1d4 + 3) Cortante');
  await expect(linha(page, 'Mordida')).toContainText('Dano 7 (1d8 + 3) Perfurante');
  await expect(linha(page, 'Ataques Múltiplos')).not.toContainText('Atq +');
  await expect(secao).not.toContainText('Espada Curta');
  await expect(secao).not.toContainText('condição Caído');
  await expect(secao).toContainText('Ataque Primal');
  await expect(secao).toContainText('+1d8 de dano');
  await expect(secao).toContainText('Radiância Lunar');
  await expect(secao).toContainText('Radiante');

  await linha(page, 'Garras').tap();
  await expect(popup(page)).toContainText('condição Caído');
  await fecharPopup(page);
  await linha(page, 'Mordida').focus();
  await page.keyboard.press('Enter');
  await expect(popup(page)).toContainText('alcance 1,5 m');
  await fecharPopup(page);
  await linha(page, 'Garras').focus();
  await page.keyboard.press('Space');
  await expect(popup(page)).toContainText('condição Caído');
  await fecharPopup(page);

  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
  await assentar(page).catch(() => {});
  await expect(secao.locator('h3.card-title')).toHaveText('Ataques');
  await expect(secao).toContainText('Espada Curta');
  await expect(page.locator('[data-ataque-fera]')).toHaveCount(0);
  semErros(erros);
});

test('equipamento em uso: a arma continua fora da seção', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Urso Pardo', {}, { equipamento: 'usado' }), 'forma-ataques-usado');
  await expect(page.locator('#secao-ataques h3.card-title')).toHaveText('Ataques da Fera');
  await expect(page.locator('#secao-ataques')).not.toContainText('Espada Curta');
  await expect(page.locator('#btn-ataques-maos')).toHaveCount(0);
  semErros(erros);
});

test('Aranha Gigante: a Teia mostra a CD e os traços entram em grupo próprio', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Aranha Gigante'), 'forma-ataques-aranha');
  await expect(linha(page, /^Teia/)).toContainText('CD 13');
  await expect(linha(page, /^Teia/)).not.toContainText('Atq');
  await expect(page.locator('#secao-ataques .ataques-fera-grupo')).toHaveText(['Traços']);
  semErros(erros);
});

test('Lobo: Táticas de Grupo entre os traços', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Lobo'), 'forma-ataques-lobo');
  await expect(linha(page, 'Táticas de Grupo')).toHaveCount(1);
  expect(await grupoDaLinha(page, 'Táticas de Grupo')).toBe('Traços');
  await linha(page, 'Táticas de Grupo').tap();
  await expect(popup(page)).toContainText('Vantagem');
  semErros(erros);
});

test('Sapo-Boi Gigante: ataque sem dano mostra só Atq e não há rolagem lateral em 390 px', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Sapo-Boi Gigante'), 'forma-ataques-sapo');
  await expect(page.locator('#secao-ataques [data-ataque-fera]')).toHaveCount(5);
  await expect(linha(page, 'Língua')).toContainText('Atq +5');
  await expect(linha(page, 'Língua')).not.toContainText('Dano');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  // O índice é o da lista original: cada linha abre o próprio texto.
  await linha(page, 'Engolir').tap();
  await expect(popup(page)).toContainText('engole um alvo');
  semErros(erros);
});

test('Bruxo 3 Lâmina Maldita / Druida 2 em forma: o card da lâmina sai e volta', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Lobo', {
    classe: 'Bruxo', subclasse: 'Patrono Lâmina Maldita', nivel: 5, schema_version: 2,
    classes: [
      { classe: 'Bruxo', subclasse: 'Patrono Lâmina Maldita', nivel: 3, ordem: 0 },
      { classe: 'Druida', subclasse: '', nivel: 2, ordem: 1 },
    ],
  }), 'forma-ataques-lamina');
  await expect(page.locator('#secao-ataques h3.card-title')).toHaveText('Ataques da Fera');
  await expect(page.locator('[data-details-id="lamina-maldita"]')).toHaveCount(0);
  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
  await assentar(page).catch(() => {});
  await expect(page.locator('[data-details-id="lamina-maldita"]')).toHaveCount(1);
  semErros(erros);
});

for (const [forma, grupo, nome] of [['Elefante', 'Ações Bônus', 'Pisão'], ['Polvo', 'Reações', 'Nuvem de Tinta']]) {
  test(`${forma}: ${nome} aparece sob "${grupo}"`, async ({ context }) => {
    const { page, erros } = await ficha(context, druida(forma), 'forma-ataques-grupo');
    await expect(linha(page, nome)).toHaveCount(1);
    expect(await grupoDaLinha(page, nome)).toBe(grupo);
    semErros(erros);
  });
}

test('Fera que não existe nos dados: a seção mostra as armas', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Inexistente'), 'forma-ataques-sem-fera');
  await expect(page.locator('#card-forma-selvagem')).toContainText('Fera não encontrada');
  await expect(page.locator('#secao-ataques h3.card-title')).toHaveText('Ataques');
  await expect(page.locator('#secao-ataques')).toContainText('Espada Curta');
  await expect(page.locator('[data-ataque-fera]')).toHaveCount(0);
  semErros(erros);
});

test('somente leitura em forma: a seção mostra as armas', async ({ context }) => {
  const { page, erros } = await ficha(context, druida('Urso Pardo'), 'forma-ataques-leitura');
  await expect(page.locator('#secao-ataques h3.card-title')).toHaveText('Ataques da Fera');
  await page.evaluate(async () => {
    const estado = await import(new URL('./js/sheet/estado.js', location.href).href);
    const tela = await import(new URL('./js/sheet/ficha.js', location.href).href);
    estado.definirSomenteLeitura(true);
    tela.renderFichaCompleta();
  });
  await expect(page.locator('#secao-ataques h3.card-title')).toHaveText('Ataques');
  await expect(page.locator('#secao-ataques')).toContainText('Espada Curta');
  await expect(page.locator('[data-ataque-fera]')).toHaveCount(0);
  semErros(erros);
});
