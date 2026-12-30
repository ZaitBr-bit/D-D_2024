// ============================================================
// listaDeUsos(): contadores de classe e subclasse sem HTML, iguais aos que a
// ficha mostra nos chips de recurso e nos resumos das Características.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, NOVO, abrirFicha, assentar } from './helpers-regras.mjs';
import { semearPersonagem } from '../helpers.mjs';

// Contagens que não são uso de recurso e ficam fora da lista:
// Maestrias de Arma, Manobras, Invocações e nomes dos Protetores (escolhas),
// planos replicados do Artífice (escolhas) e magias ainda não escolhidas.
const CHIPS_FORA = ['Manobras', 'Invocações Místicas'];
const CARACTERISTICAS_FORA = ['Maestria em Arma', 'Manobras', 'Invocações Místicas', 'Replicar Item Mágico'];

// Chip cujo nome difere do nome da característica: a lista usa o da característica.
const NOME_DO_CHIP = {
  'Dados de Superioridade': 'Superioridade em Combate',
  'Pontos de Foco': 'Foco do Monge',
  'Pontos de Feitiçaria': 'Fonte de Magia',
  'Dados Psiônicos': 'Poder Psiônico',
  'Marca do Caçador': 'Inimigo Favorito',
  'Salto de Impulsão': 'Adepto Telecinético',
  'Ressurgimento': 'Ressurgimento Selvagem',
  'Presente dos Protetores': 'Presente dos Protetores',
};

// Características que mostram a reserva de outra.
const RESERVA_DA_CARACTERISTICA = { 'Forma Estrelada': 'Forma Selvagem' };

// Resumo com prefixo aponta a reserva compartilhada, contada uma vez.
const RESERVA_DO_PREFIXO = [
  [/^CD /, 'Canalizar Divindade'],
  [/^PF /, 'Fonte de Magia'],
  [/^Insp\. /, 'Inspiração de Bardo'],
  [/^Dados: /, 'Poder Psiônico'],
];

/** Lista de usos da ficha aberta. */
async function usos(page) {
  return page.evaluate(async () =>
    (await import(new URL('./js/sheet/usos-classe.js', location.href).href)).listaDeUsos());
}

/** Campos de um personagem semeado com as classes informadas. */
function campos(classes, extra = {}) {
  return {
    nome: 'Usos', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    classe: classes[0].classe, subclasse: classes[0].subclasse,
    nivel: classes.reduce((soma, c) => soma + c.nivel, 0),
    classes: classes.map((c, ordem) => ({ ...c, ordem })), schema_versao: 2, ...extra,
  };
}

/** Abre a ficha com as classes informadas. */
async function abrir(context, classes, id, extra) {
  const { page } = await abrirFicha(context, campos(classes, extra), id);
  await assentar(page).catch(() => {});
  return page;
}

/** Semeia e abre outra ficha na mesma página. */
async function trocarDeFicha(page, classes, id) {
  await semearPersonagem(page, campos(classes, {
    recursos: { bruxo: { invocacoes: [{ nome: 'Presente dos Protetores' }] } },
  }), id);
  await reabrir(page, id);
}

/** Recarrega a página na ficha do id informado. */
async function reabrir(page, id) {
  await page.goto('about:blank');
  await page.goto(`${NOVO}#ficha/${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#card-identidade', { state: 'attached', timeout: 20_000 });
  await assentar(page).catch(() => {});
}

/** Contadores que a ficha mostra: chips de recurso e resumos das Características. */
async function contadoresDaTela(page) {
  return page.evaluate(() => {
    const chips = [...document.querySelectorAll('[data-recurso-info]')].map((el) => ({
      nome: el.querySelector('.recurso-chip-nome').childNodes[0].textContent.trim(),
      texto: el.querySelector('.recurso-chip-estado')?.textContent.trim() || '',
    }));
    const resumos = [...document.querySelectorAll('details[data-details-id^="traco-"] > summary')].map((s) => {
      const det = s.parentElement.dataset.detailsId;
      const spans = [...s.querySelectorAll('span[style*="margin-left:auto"]')];
      return {
        nome: det.replace(/^traco-(classe|subclasse)-[^-]+-\d+-/, ''),
        texto: spans.at(-1)?.textContent.trim() || '',
      };
    });
    return { chips, resumos };
  });
}

/** Contadores da tela que faltam na lista (ou têm outro valor). */
function faltantes({ chips, resumos }, lista) {
  const tem = (nome, valor) => lista.some((u) => (u.nome === nome || u.nome.startsWith(`${nome} (`)) && valor.includes(u.valor));
  const faltam = [];
  for (const c of chips) {
    if (CHIPS_FORA.includes(c.nome)) continue;
    const contagem = c.texto.startsWith('Nomes ') ? null : c.texto.match(/(\d+)\s*\/\s*(\d+)/);
    const unico = /(^|· |: )(Disponível|Grátis disponível|Usad[oa]|Já usado)$/.exec(c.texto)?.[2];
    let valores = null;
    if (contagem) valores = [`${contagem[1]}/${contagem[2]}`];
    else if (unico) valores = [/isponível/.test(unico) ? '1/1' : '0/1'];
    const nome = NOME_DO_CHIP[c.nome] || c.nome;
    if (valores && !tem(nome, valores)) faltam.push(`${nome} ${valores[0]} (chip "${c.texto}")`);
  }
  for (const r of resumos) {
    if (CARACTERISTICAS_FORA.includes(r.nome) || /escolhidas/.test(r.texto)) continue;
    const contagem = r.texto.match(/(\d+)\s*\/\s*(\d+)/);
    if (!contagem) continue;
    const valor = `${contagem[1]}/${contagem[2]}`;
    const reserva = RESERVA_DA_CARACTERISTICA[r.nome] || RESERVA_DO_PREFIXO.find(([re]) => re.test(r.texto))?.[1];
    if (!tem(reserva || r.nome, [valor])) faltam.push(`${reserva || r.nome} ${valor} (resumo de ${r.nome})`);
  }
  return faltam;
}

for (const [parte, inicio, fim] of [[1, 0, 4], [2, 4, 8], [3, 8, 13]]) {
  test(`cobertura: todo contador da ficha está na lista (parte ${parte})`, async ({ context }) => {
    test.setTimeout(240_000);
    const page = await abrir(context, [{ classe: 'Guerreiro', subclasse: '', nivel: 1 }], 'usos-cobertura');
    const nomes = await page.evaluate(async () =>
      Object.keys((await import(new URL('./js/dados-classes.js', location.href).href)).CLASSES_INFO));
    expect(nomes).toHaveLength(13);
    const falhas = [];
    let n = 0;
    for (const classe of nomes.slice(inicio, fim)) {
      const subclasses = await page.evaluate(async (nome) =>
        ((await (await import(new URL('./js/db.js', location.href).href)).getClasse(nome))?.subclasses || []).map((s) => s.nome), classe);
      expect(subclasses.length, classe).toBeGreaterThan(0);
      for (const subclasse of subclasses) {
        await trocarDeFicha(page, [{ classe, subclasse, nivel: 20 }], `usos-cobertura-${parte}-${n++}`);
        const itens = await usos(page);
        for (const f of faltantes(await contadoresDaTela(page), itens)) {
          falhas.push(`${classe} / ${subclasse}: falta ${f}`);
        }
      }
    }
    expect(falhas, falhas.join('\n')).toEqual([]);
  });
}

test('Clérigo 6 da Guerra com 1 Canalizar gasto', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Clérigo', subclasse: 'Domínio da Guerra', nivel: 6 }], 'usos-clerigo',
    { recursos: { clerigo: { canalizar_divindade_usos_gastos: 1 } } });
  const lista = await usos(page);
  expect(lista).toContainEqual({ nome: 'Canalizar Divindade', valor: '2/3', ativo: false });
  expect(lista.map((u) => u.nome)).toContain('Sacerdote da Guerra');
  expect(lista.filter((u) => u.nome === 'Canalizar Divindade')).toHaveLength(1);
});

test('Guerreiro 9 sem subclasse: Fôlego, Surto e Indomável', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Guerreiro', subclasse: '', nivel: 9 }], 'usos-guerreiro',
    { recursos: { guerreiro: { surto_acao_usos_gastos: 1 } } });
  const lista = await usos(page);
  expect(lista).toContainEqual({ nome: 'Recuperar Fôlego', valor: '3/3', ativo: false });
  expect(lista).toContainEqual({ nome: 'Surto de Ação', valor: '0/1', ativo: false });
  expect(lista).toContainEqual({ nome: 'Indomável', valor: '1/1', ativo: false });
});

test('Druida 3 da Lua/Bárbaro 2 em Fúria: usos das duas classes, na ordem', async ({ context }) => {
  const page = await abrir(context, [
    { classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 3 },
    { classe: 'Bárbaro', subclasse: '', nivel: 2 },
  ], 'usos-druida-barbaro', { recursos: { furia_ativa: true, furia_usos_gastos: 1 } });
  const lista = await usos(page);
  expect(lista).toContainEqual({ nome: 'Forma Selvagem', valor: '2/2', ativo: false });
  expect(lista).toContainEqual({ nome: 'Fúria', valor: '1/2', ativo: true });
  const nomes = lista.map((u) => u.nome);
  expect(nomes.indexOf('Forma Selvagem')).toBeLessThan(nomes.indexOf('Fúria'));
});

test('regras puras: Artífice, Lâmina Cantante, Lâmina Maldita e Necromante', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Artífice', subclasse: 'Ferreiro de Batalha', nivel: 9 }], 'usos-artifice',
    { recursos: { artifice: { lampejo_gastos: 1, reparar_defensor_gastos: 2 } } });
  let lista = await usos(page);
  expect(lista).toContainEqual({ nome: 'Lampejo de Genialidade', valor: '0/1', ativo: false });
  expect(lista).toContainEqual({ nome: 'Reparar (Defensor de Aço)', valor: '1/3', ativo: false });
  expect(lista).toContainEqual({ nome: 'Golpe Arcano', valor: '1/1', ativo: false });

  await trocarDeFicha(page, [{ classe: 'Mago', subclasse: 'Lâmina Cantante', nivel: 5 }], 'usos-cantante');
  expect(await usos(page)).toContainEqual({ nome: 'Canção da Lâmina', valor: '3/3', ativo: false });

  await trocarDeFicha(page, [{ classe: 'Bruxo', subclasse: 'Patrono Lâmina Maldita', nivel: 6 }], 'usos-maldita');
  lista = await usos(page);
  expect(lista).toContainEqual({ nome: 'Maldição da Lâmina Maldita', valor: '1/1', ativo: false });
  expect(lista).toContainEqual({ nome: 'Espectro Amaldiçoado', valor: '1/1', ativo: false });

  await trocarDeFicha(page, [{ classe: 'Mago', subclasse: 'Necromante', nivel: 14 }], 'usos-necromante');
  expect(await usos(page)).toContainEqual({ nome: 'Mestre da Morte', valor: '1/1', ativo: false });
});

test('Ladino 1 não tem usos', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Ladino', subclasse: '', nivel: 1 }], 'usos-ladino');
  expect(await usos(page)).toEqual([]);
});

test('chamar a lista não altera os recursos da ficha aberta', async ({ context }) => {
  const page = await abrir(context, [
    { classe: 'Paladino', subclasse: 'Juramento da Glória', nivel: 12 },
    { classe: 'Bárbaro', subclasse: 'Trilha do Fanático', nivel: 8 },
  ], 'usos-sem-gravar');
  const ler = () => page.evaluate(async () =>
    JSON.stringify((await import(new URL('./js/sheet/estado.js', location.href).href)).char.recursos));
  const antes = await ler();
  expect((await usos(page)).length).toBeGreaterThan(0);
  expect(await ler()).toBe(antes);
});

test('nome repetido entre classes leva a classe; nome de uma só classe não', async ({ context }) => {
  const page = await abrir(context, [
    { classe: 'Clérigo', subclasse: '', nivel: 6 },
    { classe: 'Paladino', subclasse: '', nivel: 3 },
  ], 'usos-canalizar-duplo');
  let nomes = (await usos(page)).map((u) => u.nome);
  expect(nomes).toContain('Canalizar Divindade (Clérigo)');
  expect(nomes).toContain('Canalizar Divindade (Paladino)');
  expect(nomes).not.toContain('Canalizar Divindade');
  expect(nomes).toContain('Mãos Consagradas');

  await trocarDeFicha(page, [
    { classe: 'Guerreiro', subclasse: 'Combatente Psíquico', nivel: 3 },
    { classe: 'Ladino', subclasse: 'Adaga Espiritual', nivel: 3 },
  ], 'usos-psionico-duplo');
  nomes = (await usos(page)).map((u) => u.nome);
  expect(nomes).toContain('Poder Psiônico (Guerreiro)');
  expect(nomes).toContain('Poder Psiônico (Ladino)');
  expect(nomes).not.toContain('Poder Psiônico');
});

// Intervenção Divina e a Maior são o mesmo uso (mesmo campo de recarga).
test('Clérigo 20 lista só a Intervenção Divina Maior', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Clérigo', subclasse: '', nivel: 20 }], 'usos-intervencao');
  const nomes = (await usos(page)).map((u) => u.nome);
  expect(nomes).toContain('Intervenção Divina Maior');
  expect(nomes).not.toContain('Intervenção Divina');
});

test('recurso ativo sem contador: Arma Sagrada', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Paladino', subclasse: 'Juramento da Devoção', nivel: 3 }], 'usos-arma-sagrada',
    { recursos: { paladino: { subclasses: { devocao: { arma_sagrada_ativa: true } } } } });
  expect(await usos(page)).toContainEqual({ nome: 'Arma Sagrada', valor: '', ativo: true });
});

test('gastos de Prodígio, Canção e Defensor iguais aos da ficha', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Mago', subclasse: 'Adivinhador', nivel: 14 }], 'usos-prodigio', {
    recursos: { mago: { subclasses: { adivinhador: {
      prodigio_dado_1: 4, prodigio_dado_1_usado: true, prodigio_dado_2: 11, prodigio_dado_3: 17 } } } },
  });
  expect(await usos(page)).toContainEqual({ nome: 'Prodígio', valor: '2/3', ativo: false });
  await expect(page.locator('details[data-details-id$="-Prodígio"] > summary')).toContainText('2 / 3 disponíveis');

  await semearPersonagem(page, campos([{ classe: 'Mago', subclasse: 'Lâmina Cantante', nivel: 5 }],
    { recursos: { mago: { subclasses: { lamina_cantante: { usos_gastos: 1 } } } } }), 'usos-cancao-gasta');
  await reabrir(page, 'usos-cancao-gasta');
  expect(await usos(page)).toContainEqual({ nome: 'Canção da Lâmina', valor: '2/3', ativo: false });
  await expect(page.locator('details[data-details-id="lamina-cantante"] > summary')).toContainText('2/3');

  await semearPersonagem(page, campos([{ classe: 'Artífice', subclasse: 'Ferreiro de Batalha', nivel: 3 }],
    { recursos: { artifice: { reparar_defensor_gastos: 2, companheiros: { 'defensor-de-aco': [{ pv_atual: 5 }] } } } }), 'usos-defensor');
  await reabrir(page, 'usos-defensor');
  expect(await usos(page)).toContainEqual({ nome: 'Reparar (Defensor de Aço)', valor: '1/3', ativo: false });
  await page.locator('[data-companheiro-cartao="defensor-de-aco"]').evaluate((el) => el.click());
  await expect(page.locator('[data-artifice-acao="defensor-reparar"]')).toHaveText('Reparar (1/3)');
});

/** Item da característica no card Características, aberto. */
async function abrirCaracteristica(page, nome) {
  const item = page.locator(`[data-details-id$="-${nome}"]`).first();
  await item.evaluate((el) => { for (let d = el; d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true; });
  return item;
}

test('Bardo 5: Fonte de Inspiração não tem limite de uso próprio', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Bardo', subclasse: '', nivel: 5 }], 'usos-fonte');
  expect((await usos(page)).map((u) => u.nome)).not.toContain('Fonte de Inspiração');
  const item = await abrirCaracteristica(page, 'Fonte de Inspiração');
  await expect(item).toHaveCount(1);
  await expect(item.locator('[data-toggle-uso]')).toHaveCount(0);
});

test('Druida 20: o uso de Arquidruida aparece como Natureza Xamânica', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Druida', subclasse: '', nivel: 20 }], 'usos-arquidruida');
  expect(await usos(page)).toContainEqual({ nome: 'Natureza Xamânica', valor: '1/1', ativo: false });
  const botao = (await abrirCaracteristica(page, 'Arquidruida')).locator('[data-toggle-uso]');
  await expect(botao).toHaveText('Natureza Xamânica: ✓ Disponível');
  await botao.click();
  const lista = await usos(page);
  expect(lista).toContainEqual({ nome: 'Natureza Xamânica', valor: '0/1', ativo: false });
  expect(lista.map((u) => u.nome)).not.toContain('Arquidruida');
});

test('Guerreiro/Monge: Metabolismo Incomum tem um só estado no chip e na característica', async ({ context }) => {
  const classes = [
    { classe: 'Guerreiro', subclasse: '', nivel: 1 },
    { classe: 'Monge', subclasse: '', nivel: 2 },
  ];
  const page = await abrir(context, classes, 'usos-metabolismo', {
    recursos: { monge: { pontos_foco_gastos: 2, metabolismo_usado: false } },
  });
  const botao = (await abrirCaracteristica(page, 'Metabolismo Incomum')).locator('button');
  await expect(botao).toHaveCount(1);
  await botao.click();
  await expect(page.locator('[data-details-id$="-Metabolismo Incomum"] button')).toBeDisabled();
  const recursos = await page.evaluate(async () =>
    (await import(new URL('./js/sheet/estado.js', location.href).href)).char.recursos.monge);
  expect(recursos).toMatchObject({ pontos_foco_gastos: 0, metabolismo_usado: true });
  expect(await usos(page)).toContainEqual({ nome: 'Metabolismo Incomum', valor: '0/1', ativo: false });
});

test('Metabolismo Incomum gasto no botão antigo continua gasto', async ({ context }) => {
  const page = await abrir(context, [{ classe: 'Monge', subclasse: '', nivel: 2 }], 'usos-metabolismo-antigo', {
    usos_habilidades: { 'classe_Metabolismo Incomum': true },
  });
  const estado = await page.evaluate(async () => {
    const { char } = await import(new URL('./js/sheet/estado.js', location.href).href);
    return [char.recursos.monge.metabolismo_usado, 'classe_Metabolismo Incomum' in char.usos_habilidades];
  });
  expect(estado).toEqual([true, false]);
});
