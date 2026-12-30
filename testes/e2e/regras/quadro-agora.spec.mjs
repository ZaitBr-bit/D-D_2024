// ============================================================
// Quadro "Agora": topo da folha lida pelo mestre e pelo link, com os mesmos
// valores que a ficha do jogador mostra. A leitura passa por renderSheet
// (saneamento e moldura sem scripts), como na mesa.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar } from './helpers-regras.mjs';

const ID = 'regras-quadro';
const HOSTIL = '<img src=x onerror="window.top.__xss=1">';

/** Estado salvo da forma assumida. */
const emForma = (forma) => ({
  forma_selvagem_ativa: true,
  forma_selvagem_atual: { forma, horas: 3, pv_temporarios: 18 },
});

const ESPADA = {
  nome: 'Espada Longa', tipo: 'arma', quantidade: 1, equipado: true,
  dados: { dano: '1d8 Cortante', propriedades: 'Versátil (1d10)', categoria: 'Marcial Corpo a Corpo', maestria: 'Drenar' },
};

/** Druida 6 da Lua/Bárbaro 1 em Urso Pardo, com o quadro todo preenchido. */
const DRUIDA = {
  nome: 'Brisa', especie: 'Humano', classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 7, schema_versao: 2,
  classes: [
    { classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 6, ordem: 0 },
    { classe: 'Bárbaro', subclasse: '', nivel: 1, ordem: 1 },
  ],
  atributos: { forca: 8, destreza: 14, constituicao: 14, inteligencia: 10, sabedoria: 18, carisma: 12 },
  pv_max: 52, pv_atual: 45, pv_temporario: 21,
  condicoes: ['Envenenado', 'Exaustão'], exaustao: 2,
  efeitos_magicos: [{ nome: 'Raio Lunar', tipo: 'concentracao_generica', concentracao: true }],
  espacos_magia: { conjuracao: { 1: 2 }, pacto: {} },
  recursos: { druida: emForma('Urso Pardo'), furia_ativa: true },
};

const GUERREIRO = {
  nome: 'Bruna', especie: 'Humano', classe: 'Guerreiro', nivel: 3, atributos: ATRIBUTOS_REGRAS,
  pv_max: 30, pv_atual: 30, inventario: [ESPADA],
};

/** Abre a ficha do jogador com os campos dados. */
async function abrir(context, campos) {
  const lado = await abrirFicha(context, campos, ID);
  await assentar(lado.page).catch(() => {});
  return lado;
}

// A automação tenta rodar script na moldura sem scripts e o Chrome registra o bloqueio.
const semBloqueioDaMoldura = (erros) => erros.filter((e) => !e.includes("Blocked script execution in 'about:srcdoc'"));

/** Troca a tela pela leitura da ficha salva, como a mesa faz; devolve a moldura. */
async function lerFicha(page, mudancas = {}) {
  await page.evaluate(async ([id, novos]) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    const { renderSheet } = await import(new URL('./js/pages/sheet.js', location.href).href);
    const personagem = { ...store.getPersonagem(id), ...novos };
    await renderSheet(document.getElementById('app-content'), id, { personagem, somenteLeitura: true });
  }, [ID, mudancas]);
  const moldura = page.frameLocator('iframe.ficha-leitura');
  await expect(moldura.locator('.print-char-name')).toBeAttached();
  return moldura;
}

/** Texto com os espaços colapsados de cada linha do quadro, na ordem. */
async function linhas(moldura) {
  const pares = await moldura.locator('.quadro-agora .agora-linha').evaluateAll((els) => els.map((el) => [
    el.className.replace('agora-linha agora-', ''), el.textContent.replace(/\s+/g, ' ').trim(),
  ]));
  return Object.fromEntries(pares);
}

/** Números de combate e Percepção passiva que a ficha do jogador mostra. */
async function numerosDaFicha(page) {
  const valor = async (rotulo) => (await page.locator('#card-combate .combate-numeros .stat-box')
    .filter({ has: page.locator('.stat-label', { hasText: new RegExp(`^${rotulo}$`) }) })
    .locator('.stat-value').innerText()).trim();
  return {
    ca: await valor('CA'),
    iniciativa: await valor('Iniciativa'),
    deslocamento: (await valor('Deslocamento')).split(/\s/)[0],
    percepcao: (await page.locator('.pericias-passivas').innerText()).match(/Percepção (\d+)/)[1],
  };
}

/** Nome, Atq e Dano de cada linha de ataque da ficha do jogador. */
async function ataquesDaFicha(page, seletor) {
  return page.locator(`#secao-ataques ${seletor}`).evaluateAll((els) => els.map((el) => ({
    nome: el.querySelector('strong').textContent.trim(),
    selos: [...el.querySelectorAll('.badge')].map((b) => b.textContent.trim()).filter((t) => /^(Atq|Dano|CD) /.test(t)),
  })));
}

/** Afirma que o quadro repete os números e os ataques lidos da ficha. */
function conferirIguais(quadro, numeros, ataques) {
  expect(quadro.numeros).toContain(`CA ${numeros.ca} `);
  expect(quadro.numeros).toContain(`Inic. ${numeros.iniciativa} `);
  expect(quadro.numeros).toContain(`Desl. ${numeros.deslocamento} `);
  expect(quadro.numeros).toContain(`Percep. pass. ${numeros.percepcao}`);
  expect(ataques.length).toBeGreaterThan(0);
  for (const a of ataques) {
    if (a.selos.length) expect(quadro.ataques).toContain(`${a.nome} ${a.selos.join(' ')}`);
  }
}

test('druida/bárbaro em Urso Pardo: todas as linhas, com os valores da ficha', async ({ context }) => {
  const { page, erros } = await abrir(context, DRUIDA);
  const numeros = await numerosDaFicha(page);
  const ataques = await ataquesDaFicha(page, '.ataque-fera');

  const moldura = await lerFicha(page);
  const quadro = await linhas(moldura);
  expect(Object.keys(quadro)).toEqual(
    ['pv', 'numeros', 'forma', 'ataques', 'defesas', 'condicoes', 'concentracao', 'usos', 'espacos']);
  expect(quadro.pv).toBe('PV 45/52 +21 temp.');
  conferirIguais(quadro, numeros, ataques);
  expect(quadro.numeros).toContain(`CA ${numeros.ca} Fera`);
  expect(quadro.forma).toBe('Forma Selvagem: Urso Pardo · Equipamento fundido');
  expect(quadro.defesas).toContain('(Fúria)');
  expect(quadro.defesas).toContain('Resistências:');
  await expect(moldura.locator('.print-defenses')).toContainText('Resistências:');
  expect(quadro.ataques).toMatch(
    /^Ataques Ataques Múltiplos O urso realiza um ataque usando Mordida e um ataque usando Garras\. Garras /);
  expect(quadro.condicoes).toBe('Condições Envenenado Exaustão 2');
  expect(quadro.concentracao).toBe('Concentração Raio Lunar');
  expect(quadro.usos).toMatch(/Forma Selvagem \d\/\d ativa/);
  expect(quadro.usos).toMatch(/Fúria \d\/2 ativa/);
  expect(quadro.espacos).toBe('Espaços 1º 2/4 2º 3/3 3º 3/3');
  expect(semBloqueioDaMoldura(erros), erros.join('; ')).toEqual([]);
});

test('guerreiro: ataque igual ao do card Ataques, sem forma e sem espaços', async ({ context }) => {
  const { page, erros } = await abrir(context, GUERREIRO);
  const numeros = await numerosDaFicha(page);
  const ataques = await ataquesDaFicha(page, '.ataque-item');

  const quadro = await linhas(await lerFicha(page));
  conferirIguais(quadro, numeros, ataques);
  expect(quadro.ataques).toContain('Espada Longa Atq ');
  expect(quadro.usos).toContain('Recuperar Fôlego');
  expect(Object.keys(quadro)).not.toContain('forma');
  expect(Object.keys(quadro)).not.toContain('espacos');
  expect(Object.keys(quadro)).not.toContain('morte');
  expect(semBloqueioDaMoldura(erros), erros.join('; ')).toEqual([]);
});

test('0 PV com a forma ativa: salvaguardas contra a morte e a forma continua', async ({ context }) => {
  const { page } = await abrir(context, DRUIDA);
  const moldura = await lerFicha(page, { pv_atual: 0, pv_temporario: 0, morte_sucessos: 1, morte_falhas: 2 });

  const quadro = await linhas(moldura);
  expect(quadro.pv).toBe('PV 0/52');
  expect(quadro.morte).toBe('Morte Sucessos 1/3 · Falhas 2/3');
  expect(quadro.forma).toContain('Forma Selvagem: Urso Pardo');
  await expect(page.getByText('Forma Selvagem encerrada')).toHaveCount(0);
});

test('ficha sem recursos, condições, efeitos e inventário: só PV e números', async ({ context }) => {
  const { page, erros } = await abrir(context, {
    nome: 'Antiga', especie: 'Humano', classe: 'Ladino', nivel: 1, atributos: ATRIBUTOS_REGRAS, pv_max: 9, pv_atual: 9,
  });
  const quadro = await linhas(await lerFicha(page, {
    recursos: undefined, condicoes: undefined, efeitos_magicos: undefined, inventario: undefined,
  }));
  expect(Object.keys(quadro)).toEqual(['pv', 'numeros']);
  expect(semBloqueioDaMoldura(erros), erros.join('; ')).toEqual([]);
});

test('forma inexistente nos dados: nome e aviso, com os números do druida', async ({ context }) => {
  const { page } = await abrir(context, DRUIDA);
  const quadro = await linhas(await lerFicha(page, { recursos: { druida: emForma('Fera Sumida') } }));
  expect(quadro.forma).toBe('Forma Selvagem: Fera Sumida · números da Fera indisponíveis');
  expect(quadro.numeros).not.toContain('Fera');
});

test('Ataques Múltiplos com texto longo: texto visível, sem rolagem horizontal em 390 px', async ({ context }) => {
  const { page } = await abrir(context, DRUIDA);
  await page.setViewportSize({ width: 390, height: 900 });
  const moldura = await lerFicha(page, { recursos: { druida: emForma('Tarântula Monstruosa') } });
  const linha = moldura.locator('.agora-ataque').first();
  const texto = (await linha.textContent()).replace('Ataques Múltiplos', '').trim();
  expect(texto.length).toBeGreaterThan(80);
  await expect(linha).not.toHaveAttribute('title');
  const sobra = await moldura.locator('.quadro-agora').evaluate((el) => ({
    quadro: el.scrollWidth - el.clientWidth,
    pagina: el.ownerDocument.documentElement.scrollWidth - el.ownerDocument.documentElement.clientWidth,
  }));
  expect(sobra.quadro).toBeLessThanOrEqual(0);
  expect(sobra.pagina).toBeLessThanOrEqual(0);
});

test('arma chamada Ataques Múltiplos, fora da forma, aparece junto das demais', async ({ context }) => {
  const { page } = await abrir(context, GUERREIRO);
  const quadro = await linhas(await lerFicha(page, { inventario: [ESPADA, { ...ESPADA, nome: 'Ataques Múltiplos' }] }));
  expect(quadro.ataques).toContain('Espada Longa Atq ');
  expect(quadro.ataques).toContain('Ataques Múltiplos Atq ');
});

test('imunidade a condição sem nome: a folha abre e as outras defesas aparecem', async ({ context }) => {
  const { page } = await abrir(context, GUERREIRO);
  const moldura = await lerFicha(page, {
    resistencias: ['Frio'],
    efeitos_magicos: [{ tipo: 'imunidade_condicao', condicao: 'Amedrontado', concentracao: true }],
  });
  const quadro = await linhas(moldura);
  expect(quadro.defesas).toContain('Resistências: Frio');
  expect(quadro.defesas).toContain('Amedrontado (Magia)');
  await expect(moldura.locator('.print-defenses')).toContainText('Frio');
});

test('nomes com HTML aparecem como texto', async ({ context }) => {
  const { page } = await abrir(context, GUERREIRO);
  await lerFicha(page, {
    classe: 'Druida', classes: [{ classe: 'Druida', subclasse: '', nivel: 3, ordem: 0 }], schema_versao: 2,
    condicoes: [HOSTIL], inventario: [{ ...ESPADA, nome: HOSTIL }], recursos: { druida: emForma(HOSTIL) },
  });
  // HTML antes do saneamento: o escape não depende dele.
  const cru = await page.evaluate(async () => {
    const { gerarHtmlImpressao } = await import(new URL('./js/sheet/impressao.js', location.href).href);
    const quadro = new DOMParser().parseFromString(await gerarHtmlImpressao({ paraLeitura: true }), 'text/html')
      .querySelector('.quadro-agora');
    return {
      imagens: quadro.querySelectorAll('img').length,
      textos: Object.fromEntries(['forma', 'ataques', 'condicoes']
        .map((n) => [n, quadro.querySelector(`.agora-${n}`)?.textContent || ''])),
    };
  });
  expect(cru.imagens).toBe(0);
  for (const texto of Object.values(cru.textos)) expect(texto).toContain(HOSTIL);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test('aspas em concentração, resistência e origem de item não criam atributos', async ({ context }) => {
  const { page } = await abrir(context, GUERREIRO);
  const aspas = (rotulo) => `${rotulo}" onmouseover="window.top.__xss=1`;
  await lerFicha(page, {
    resistencias: [aspas('Resiste')],
    efeitos_magicos: [{ nome: aspas('Magia'), tipo: 'concentracao_generica', concentracao: true }],
    inventario: [{
      nome: aspas('Anel'), tipo: 'item', quantidade: 1, equipado: true,
      dados: { efeitos: [{ alvo: 'resistencia', tipo_dano: 'Fogo' }] },
    }],
  });
  const cru = await page.evaluate(async () => {
    const { gerarHtmlImpressao } = await import(new URL('./js/sheet/impressao.js', location.href).href);
    const quadro = new DOMParser().parseFromString(await gerarHtmlImpressao({ paraLeitura: true }), 'text/html')
      .querySelector('.quadro-agora');
    return {
      eventos: [quadro, ...quadro.querySelectorAll('*')]
        .flatMap((el) => el.getAttributeNames()).filter((a) => a.startsWith('on')),
      origens: [...quadro.querySelectorAll('.agora-defesas [title]')].map((el) => el.getAttribute('title')),
      defesas: quadro.querySelector('.agora-defesas')?.textContent || '',
      concentracao: quadro.querySelector('.agora-concentracao')?.textContent || '',
    };
  });
  expect(cru.eventos).toEqual([]);
  expect(cru.origens).toContain(aspas('Anel'));
  expect(cru.defesas).toContain(aspas('Resiste'));
  expect(cru.concentracao).toContain(aspas('Magia'));
});

test('defeito na lista de usos tira só a linha de usos', async ({ context }) => {
  const assinatura = 'export function listaDeUsos() {';
  await context.route('**/js/sheet/usos-classe.js', async (rota) => {
    const resposta = await rota.fetch();
    const corpo = await resposta.text();
    expect(corpo).toContain(assinatura);
    await rota.fulfill({ response: resposta, body: corpo.replace(assinatura, `${assinatura} throw new Error('defeito');`) });
  });
  const { page } = await abrir(context, DRUIDA);
  const moldura = await lerFicha(page);
  expect(Object.keys(await linhas(moldura))).toEqual(
    ['pv', 'numeros', 'forma', 'ataques', 'defesas', 'condicoes', 'concentracao', 'espacos']);
  await expect(moldura.locator('.print-attr-grid')).toBeAttached();
});

test('a folha da impressão não leva o quadro e mantém o rótulo', async ({ context }) => {
  const { page } = await abrir(context, { ...DRUIDA, resistencias: ['Frio'] });
  const html = await page.evaluate(async () =>
    (await import(new URL('./js/sheet/impressao.js', location.href).href)).gerarHtmlImpressao());
  expect(html).not.toContain('quadro-agora');
  expect(html).toContain('<strong>Resistencias:</strong>');
});

for (const largura of [390, 1440]) {
  test(`${largura} px: o quadro não passa da largura da moldura`, async ({ context }) => {
    const { page } = await abrir(context, DRUIDA);
    await page.setViewportSize({ width: largura, height: 900 });
    const moldura = await lerFicha(page);
    const medidas = await moldura.locator('.quadro-agora').evaluate((el) => ({
      direita: el.getBoundingClientRect().right,
      janela: el.ownerDocument.documentElement.clientWidth,
      sobraQuadro: el.scrollWidth - el.clientWidth,
      sobraPagina: el.ownerDocument.documentElement.scrollWidth - el.ownerDocument.documentElement.clientWidth,
      colunas: getComputedStyle(el).gridTemplateColumns.split(' ').length,
    }));
    expect(medidas.direita).toBeLessThanOrEqual(medidas.janela);
    expect(medidas.sobraQuadro).toBeLessThanOrEqual(0);
    expect(medidas.sobraPagina).toBeLessThanOrEqual(0);
    expect(medidas.colunas).toBe(largura < 700 ? 1 : 2);
    const emLinhas = await moldura.locator('.agora-ataque').first()
      .evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    expect(emLinhas).toBeLessThanOrEqual(2.1);
  });
}
