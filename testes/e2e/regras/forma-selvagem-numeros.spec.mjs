// ============================================================
// Forma Selvagem: a ficha inteira mostra os números da Fera (combate,
// atributos, salvaguardas, perícias, sentidos e defesas) com o selo "Fera".
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirBlocosRecursos, abrirFicha, assentar, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';
import { PASSIVOS_VERSAO } from '../../../site/js/regras-recursos-itens.js';

const ATRIBUTOS = { forca: 8, destreza: 14, constituicao: 14, inteligencia: 10, sabedoria: 18, carisma: 12 };

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** Estado salvo da forma assumida. */
const emForma = (forma, extra = {}) => ({ druida: {
  forma_selvagem_ativa: true,
  forma_selvagem_atual: { forma, horas: 3, pv_temporarios: 18, ...extra },
} });

/** Druida 6 do Círculo da Lua, Humano. */
const druida = (campos = {}) => ({
  classe: 'Druida', subclasse: 'Círculo da Lua', nivel: 6, especie: 'Humano', xp: 14000,
  atributos: ATRIBUTOS, pericias_proficientes: ['Percepção'], pv_max: 45, pv_atual: 45,
  ...campos,
});

/** Item mágico equipado e sintonizado com os efeitos passivos dados. */
const itemMagico = (nome, efeitos) => ({
  nome, tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true,
  dados: { magico_id: 'teste', requer_sintonizacao: true, passivos_versao: PASSIVOS_VERSAO, recursos: null, magias: null, efeitos },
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

/** Caixa do card de combate pelo rótulo. */
const numero = (page, rotulo) => page.locator('#card-combate .combate-numeros .stat-box')
  .filter({ has: page.locator('.stat-label', { hasText: new RegExp(`^${rotulo}$`) }) });
const valorDe = (page, rotulo) => numero(page, rotulo).locator('.stat-value');
const atributo = (page, chave) => page.locator(`[data-atributo="${chave}"]`);
const pericia = (page, nome) => page.locator('#card-pericias .pericia-item')
  .filter({ has: page.locator('.pericia-nome', { hasText: new RegExp(`^${nome}$`) }) });

/** Altura de cada caixa de atributo. */
const alturas = (page) => page.locator('#card-atributos .atributo-box')
  .evaluateAll((caixas) => caixas.map((c) => Math.round(c.getBoundingClientRect().height)));

test('Urso Pardo: a ficha inteira mostra os números da Fera e volta ao sair', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ recursos: emForma('Urso Pardo') }), 'forma-numeros-urso');

  await expect(valorDe(page, 'CA')).toHaveText('17');
  await expect(valorDe(page, 'Iniciativa')).toHaveText('+1');
  await expect(valorDe(page, 'Deslocamento')).toContainText(/^12/);
  await expect(numero(page, 'Deslocamento')).toContainText(/Escalada 9\s?m/);
  for (const rotulo of ['CA', 'Iniciativa', 'Deslocamento']) await expect(numero(page, rotulo).locator('.selo-fera')).toHaveCount(1);
  await expect(page.locator('#header-acoes')).toContainText('CA 17');
  await expect(page.locator('#card-forma-selvagem')).toContainText('CA 17');

  await expect(atributo(page, 'forca').locator('.atributo-valor')).toContainText(/^17/);
  await expect(atributo(page, 'forca').locator('.atributo-valor .selo-fera')).toHaveText('Fera');
  await expect(atributo(page, 'sabedoria').locator('.atributo-valor')).toHaveText('18');
  await expect(atributo(page, 'sabedoria').locator('.selo-fera')).toHaveCount(0);
  await expect(atributo(page, 'constituicao').locator('.salva-item .pericia-bonus')).toHaveText('+6');
  await expect(atributo(page, 'constituicao').locator('.salva-item .selo-fera')).toHaveCount(1);

  await expect(pericia(page, 'Percepção').locator('.pericia-bonus')).toHaveText('+7');
  await expect(pericia(page, 'Percepção').locator('.selo-fera')).toHaveCount(0);
  await expect(pericia(page, 'Atletismo').locator('.pericia-bonus')).toHaveText('+3');
  await expect(pericia(page, 'Atletismo').locator('.selo-fera')).toHaveCount(1);
  await expect(page.locator('.pericias-passivas')).toContainText('Percepção 17');
  await expect(page.locator('.pericias-passivas')).toContainText(/Visão no Escuro 18\s?m/);
  await expect(page.locator('#card-atributos [data-atributo-item]')).toHaveCount(0);
  await expect(page.locator('#card-combate [data-ca-acao]')).toHaveCount(0);

  await numero(page, 'CA').locator('.selo-fera').click();
  await expect(page.locator('#toast-container')).toContainText('13');
  await expect(page.locator('#toast-container')).toContainText('Sabedoria');

  const comForma = await alturas(page);
  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
  await assentar(page).catch(() => {});
  await expect(valorDe(page, 'CA')).toHaveText('12');
  await expect(atributo(page, 'forca').locator('.atributo-valor')).toHaveText('8');
  await expect(page.locator('.selo-fera')).toHaveCount(0);
  expect(await alturas(page), 'o selo não aumenta a altura das caixas em 390 px').toEqual(comForma);
  semErros(erros);
});

test('Anão em forma: traços e resistências da espécie ficam sem efeito', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    especie: 'Anão', resistencias: ['Venenoso'], recursos: emForma('Lobo'),
  }), 'forma-numeros-anao');
  await expect(page.locator('#card-defesas')).toHaveCount(0);
  await expect(page.locator('#card-combate #btn-gerenciar-defesas')).toHaveText('Defesas: nenhuma');
  await expect(page.locator('.pericias-passivas')).toContainText(/Visão no Escuro 18\s?m/);
  await expect(page.locator('#card-talentos [data-details-id="tracos-especie"], #card-talentos [data-origem="tracos-especie"]').first())
    .toContainText('Sem efeito em Forma Selvagem');
  semErros(erros);
});

test('Texugo: a resistência da Fera entra em Defesas com o selo', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    especie: 'Anão', resistencias: ['Venenoso'], recursos: emForma('Texugo'),
  }), 'forma-numeros-texugo');
  await expect(page.locator('#card-defesas')).toContainText('Venenoso Fera');
  await expect(page.locator('#card-defesas .selo-fera')).toHaveCount(1);
  semErros(erros);
});

test('Anel de Proteção em uso soma na CA da forma', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    subclasse: 'Círculo da Terra', recursos: emForma('Lobo', { equipamento: 'usado' }),
    inventario: [itemMagico('Anel de Proteção', [{ alvo: 'ca', valor: 1 }])],
  }), 'forma-numeros-anel');
  await expect(valorDe(page, 'CA')).toHaveText('13');
  await expect(numero(page, 'CA').locator('.selo-fera'), 'a CA é a da forma').toHaveCount(1);
  semErros(erros);
});

test('forma sem escolha de equipamento conta como fundido: item não vale nem marca o atributo', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    subclasse: 'Círculo da Terra', recursos: emForma('Lobo'),
    inventario: [
      itemMagico('Anel de Proteção', [{ alvo: 'ca', valor: 1 }]),
      itemMagico('Manoplas', [{ alvo: 'atributo', atributo: 'forca', minimo: 19 }]),
    ],
  }), 'forma-numeros-legado');
  await expect(valorDe(page, 'CA')).toHaveText('12');
  await expect(atributo(page, 'forca').locator('.atributo-valor')).toContainText(/^14/);
  await expect(page.locator('#card-atributos [data-atributo-item]')).toHaveCount(0);
  semErros(erros);
});

test('Amuleto da Saúde: entrar e sair da forma não muda o PV', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    recursos: { druida: { formas_conhecidas: ['Lobo'] } },
    inventario: [itemMagico('Amuleto da Saúde', [{ alvo: 'atributo', atributo: 'constituicao', minimo: 19 }])],
  }), 'forma-numeros-amuleto');
  await abrirBlocosRecursos(page);
  const pv = async () => {
    const p = await personagemSalvo(page);
    return { max: p.pv_max, override: p.pv_max_override, atual: p.pv_atual };
  };
  const antes = await pv();
  expect(antes.max, 'o bônus do item foi aplicado').toBeGreaterThan(45);

  await clicarSeletorFicha(page, '[data-druida-forma-acao="ativar"]', { esperar: '#btn-confirmar-forma-selvagem' });
  await page.locator('[data-familiar-toggle="Lobo"]').click();
  await page.locator('#btn-confirmar-forma-selvagem').click();
  await assentar(page).catch(() => {});
  await expect(atributo(page, 'constituicao').locator('.atributo-valor')).toContainText(/^12/);
  expect(await pv()).toEqual(antes);

  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
  await assentar(page).catch(() => {});
  await expect(atributo(page, 'constituicao').locator('.atributo-valor')).toHaveText('19');
  expect(await pv()).toEqual(antes);
  semErros(erros);
});

test('Contido em forma: deslocamento 0, sem Escalada', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ condicoes: ['Contido'], recursos: emForma('Urso Pardo') }), 'forma-numeros-contido');
  await expect(valorDe(page, 'Deslocamento')).toContainText(/^0/);
  await expect(numero(page, 'Deslocamento')).not.toContainText('Escalada');
  await expect(atributo(page, 'forca').locator('.atributo-valor'), 'a ficha está em forma').toContainText(/^17/);
  semErros(erros);
});

test('Monge 2 / Druida 2 em Lobo: Movimento sem Armadura soma ao da Fera', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    classe: 'Monge', subclasse: '', nivel: 4, schema_version: 2, recursos: emForma('Lobo'),
    classes: [{ classe: 'Monge', subclasse: '', nivel: 2, ordem: 0 }, { classe: 'Druida', subclasse: '', nivel: 2, ordem: 1 }],
  }), 'forma-numeros-monge');
  await expect(valorDe(page, 'Deslocamento')).toContainText(/^15/);
  semErros(erros);
});

test('Fera que não existe nos dados: números do druida e aviso no card', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ recursos: emForma('Inexistente') }), 'forma-numeros-sem-fera');
  await expect(valorDe(page, 'CA')).toHaveText('12');
  await expect(atributo(page, 'forca').locator('.atributo-valor')).toHaveText('8');
  await expect(page.locator('#card-forma-selvagem')).toContainText('Fera não encontrada');
  await expect(page.locator('#card-forma-selvagem'), 'sem a Fera, o card não fala das estatísticas dela').not.toContainText('estatísticas de jogo são as da Fera');
  await expect(page.locator('#card-forma-selvagem')).toContainText('Você mantém');
  await expect(page.locator('#card-forma-selvagem [data-druida-forma-acao="encerrar"]')).toBeVisible();
  await expect(page.locator('.selo-fera')).toHaveCount(0);
  semErros(erros);
});

const COTA = { nome: 'Cota de Malha', tipo: 'armadura', quantidade: 1, equipado: true, descricao: '', dados: { categoria: 'Pesada', ca: '16' } };

/** Bárbaro 1 / Druida 2 em Lobo, com a escolha de equipamento dada. */
const barbaroEmForma = (equipamento, extra = {}) => druida({
  classe: 'Bárbaro', subclasse: '', nivel: 3, schema_version: 2, inventario: [COTA],
  classes: [{ classe: 'Bárbaro', subclasse: '', nivel: 1, ordem: 0 }, { classe: 'Druida', subclasse: '', nivel: 2, ordem: 1 }],
  recursos: { ...emForma('Lobo', { equipamento }), ...extra },
});

/** Chip da Fúria, com o estado, os avisos e o botão. */
const chipFuria = (page) => page.locator('[data-recurso-info="barbaro-furia"]');
const furiaAtiva = async (page) => !!(await personagemSalvo(page)).recursos?.furia_ativa;

test('armadura pesada fundida não impede a Fúria nem gera aviso', async ({ context }) => {
  const { page, erros } = await ficha(context, barbaroEmForma('fundido'), 'forma-numeros-furia-fundido');
  await abrirBlocosRecursos(page);
  await expect(chipFuria(page)).not.toContainText('Armadura pesada equipada');
  await clicarSeletorFicha(page, '[data-furia-toggle="ativar"]');
  await assentar(page).catch(() => {});
  await expect.poll(() => furiaAtiva(page)).toBe(true);
  semErros(erros);
});

test('armadura pesada em uso continua impedindo a Fúria', async ({ context }) => {
  const { page, erros } = await ficha(context, barbaroEmForma('usado'), 'forma-numeros-furia-usado');
  await abrirBlocosRecursos(page);
  await expect(chipFuria(page)).toContainText('Armadura pesada equipada');
  await clicarSeletorFicha(page, '[data-furia-toggle="ativar"]');
  await assentar(page).catch(() => {});
  await expect(page.locator('#toast-container')).toContainText('armadura pesada');
  expect(await furiaAtiva(page)).toBe(false);
  semErros(erros);
});

for (const [equipamento, continua] of [['fundido', true], ['usado', false]]) {
  test(`equipar armadura pesada em forma (${equipamento}): a Fúria ${continua ? 'continua' : 'termina'}`, async ({ context }) => {
    const campos = barbaroEmForma(equipamento, { furia_ativa: true });
    campos.inventario = [{ ...COTA, equipado: false }];
    const { page, erros } = await ficha(context, campos, `forma-numeros-furia-equipar-${equipamento}`);
    await page.locator('.inv-item', { hasText: 'Cota de Malha' }).locator('[data-sheet-equip]').check();
    await assentar(page).catch(() => {});
    await expect.poll(() => furiaAtiva(page)).toBe(continua);
    semErros(erros);
  });
}

/** Multiclasse com o Druida como segunda classe. */
const duasClasses = (classe, subclasse, nivel, extra = {}, nivelDruida = 2) => druida({
  classe, subclasse, nivel: nivel + nivelDruida, schema_version: 2,
  classes: [{ classe, subclasse, nivel, ordem: 0 }, { classe: 'Druida', subclasse: '', nivel: nivelDruida, ordem: 1 }],
  ...extra,
});

/** Item fundido que daria Sabedoria e Carisma 22 se contasse. */
const TIARA = itemMagico('Tiara', [{ alvo: 'atributo', atributo: 'sabedoria', minimo: 22 }, { alvo: 'atributo', atributo: 'carisma', minimo: 22 }]);
const FRACO = { ...ATRIBUTOS, destreza: 8 };

/** CDs em forma: a de atributo físico usa a Fera; a mental ignora o item fundido. */
const CDS = [
  ['CD de magia do Druida', druida({ recursos: emForma('Lobo'), inventario: [TIARA], magias_preparadas: [{ nome: 'Emaranhar', circulo: 1, classe: 'Druida' }] }),
    /CD Magia\s*15/],
  ['Guerreiro, Superioridade', duasClasses('Guerreiro', 'Mestre da Batalha', 3, { recursos: emForma('Urso Pardo') }), /\(d8\) · CD 14/],
  ['Ladino, Golpe Astuto', duasClasses('Ladino', 'Assassino', 5, { atributos: FRACO, recursos: emForma('Lobo') }), /Golpe Astuto \(CD 13\)/],
  ['Monge, Foco', duasClasses('Monge', 'Combatente da Mão Espalmada', 5, { inventario: [TIARA], recursos: emForma('Lobo') }), /Salvaguarda Constituição CD 15|CD 15 \| Recupera/],
  ['Bardo, Magia Fascinante', duasClasses('Bardo', 'Colégio do Glamour', 3, { inventario: [TIARA], recursos: emForma('Lobo') }), /CD 12 \(SAB\)/],
];

test('CDs em forma', async ({ context }) => {
  for (const [nome, campos, esperado] of CDS) {
    await test.step(nome, async () => {
      const { page, erros } = await ficha(context, campos, `forma-cd-${CDS.findIndex((c) => c[0] === nome)}`);
      await abrirBlocosRecursos(page);
      await expect.soft(page.locator('#app-content'), nome).toContainText(esperado);
      semErros(erros);
      await page.close();
    });
  }
});

test('Envenenador em forma: a CD usa a Destreza da Fera', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    atributos: FRACO, recursos: emForma('Lobo'),
    talentos: ['Envenenador'], talentos_parametros: { envenenador: { atributo: 'destreza' } },
  }), 'forma-numeros-envenenador');
  await expect(page.locator('#card-talentos')).toContainText(/CD:\s*13/);
  semErros(erros);
});

test('sair da forma vestindo armadura pesada encerra a Fúria', async ({ context }) => {
  const { page, erros } = await ficha(context, barbaroEmForma('fundido', { furia_ativa: true }), 'forma-numeros-furia-sair');
  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
  await assentar(page).catch(() => {});
  await expect.poll(() => furiaAtiva(page)).toBe(false);
  semErros(erros);
});

test('Bárbaro como segunda classe: equipar armadura pesada encerra a Fúria', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    subclasse: '', nivel: 3, schema_version: 2, inventario: [{ ...COTA, equipado: false }], recursos: { furia_ativa: true },
    classes: [{ classe: 'Druida', subclasse: '', nivel: 2, ordem: 0 }, { classe: 'Bárbaro', subclasse: '', nivel: 1, ordem: 1 }],
  }), 'forma-numeros-furia-segunda');
  await page.locator('.inv-item', { hasText: 'Cota de Malha' }).locator('[data-sheet-equip]').check();
  await assentar(page).catch(() => {});
  await expect.poll(() => furiaAtiva(page)).toBe(false);
  semErros(erros);
});

test('resistência que a subclasse também concede continua em forma', async ({ context }) => {
  const { page, erros } = await ficha(context, duasClasses('Artífice', 'Alquimista', 15, {
    especie: 'Anão', resistencias: ['Venenoso', 'Ácido'], recursos: emForma('Lobo'),
  }), 'forma-numeros-subclasse');
  await expect(page.locator('#card-defesas')).toContainText('Venenoso');
  semErros(erros);
});

/** Números da folha gerada para a ficha aberta, em somente leitura quando é para leitura. */
const lerFolha = (page, paraLeitura) => page.evaluate(async (paraLeitura) => {
  const estado = await import(new URL('./js/sheet/estado.js', location.href).href);
  const { gerarHtmlImpressao } = await import(new URL('./js/sheet/impressao.js', location.href).href);
  estado.definirSomenteLeitura(paraLeitura);
  const html = await gerarHtmlImpressao(paraLeitura ? { paraLeitura } : undefined);
  estado.definirSomenteLeitura(false);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const marcados = [...doc.querySelectorAll('.selo-fera')].length;
  const comMarca = (item, rotulo) => [...doc.querySelectorAll(item)]
    .filter((b) => b.querySelector('.selo-fera')).map((b) => b.querySelector(rotulo).textContent.trim()).sort();
  const marcas = {
    atributos: comMarca('.print-attr-box', '.print-attr-name'),
    salvas: comMarca('.print-save-item', 'span:not(.print-save-bonus)'),
    pericias: comMarca('.print-skill-item', '.print-skill-name'),
  };
  // Lido antes de tirar as marcas: a linha do tamanho leva "Fera" em forma.
  const tamanho = [...doc.querySelectorAll('.print-char-sub')].map((l) => l.textContent.replace(/\s+/g, ' ').trim())
    .find((t) => t.startsWith('Tamanho:'));
  doc.querySelectorAll('.selo-fera').forEach((s) => s.remove());
  const pares = (item, rotulo, valor) => Object.fromEntries([...doc.querySelectorAll(item)]
    .map((b) => [b.querySelector(rotulo).textContent.trim(), b.querySelector(valor).textContent.trim()]));
  return {
    marcados,
    marcas,
    tamanho,
    stats: pares('.print-stat-box', '.print-stat-label', '.print-stat-value'),
    atributos: pares('.print-attr-box', '.print-attr-name', '.print-attr-val'),
    salvas: pares('.print-save-item', 'span:not(.print-save-bonus)', '.print-save-bonus'),
    pericias: pares('.print-skill-item', '.print-skill-name', '.print-skill-bonus'),
    sentidos: pares('.print-sense-item', '.print-sense-label', '.print-sense-value'),
    magiasDeItens: [...doc.querySelectorAll('.print-item-magia .print-inv-effect')].map((e) => e.textContent.trim()),
    texto: doc.body.textContent.replace(/\s+/g, ' '),
  };
}, paraLeitura);

/** Perícias, salvaguardas e sentidos que a ficha do jogador mostra. */
const lerTela = (page) => page.evaluate(() => {
  const texto = (el, s) => el.querySelector(s).textContent.trim();
  const nomes = { forca: 'Força', destreza: 'Destreza', constituicao: 'Constituição', inteligencia: 'Inteligência', sabedoria: 'Sabedoria', carisma: 'Carisma' };
  return {
    pericias: Object.fromEntries([...document.querySelectorAll('#card-pericias .pericia-item')]
      .map((i) => [texto(i, '.pericia-nome'), texto(i, '.pericia-bonus')])),
    salvas: Object.fromEntries([...document.querySelectorAll('#card-atributos [data-atributo]')]
      .filter((c) => c.querySelector('.salva-item'))
      .map((c) => [nomes[c.dataset.atributo], texto(c, '.salva-item .pericia-bonus')])),
    sentidos: Object.fromEntries([...document.querySelectorAll('.pericias-passivas .sentido-item')]
      .map((i) => [texto(i, '.sentido-nome'), texto(i, '.pericia-bonus')])),
    marcados: document.querySelectorAll('#card-pericias .selo-fera, #card-atributos .selo-fera').length,
    marcas: {
      atributos: [...document.querySelectorAll('#card-atributos [data-atributo]')]
        .filter((c) => c.querySelector('.atributo-valor .selo-fera')).map((c) => nomes[c.dataset.atributo]).sort(),
      salvas: [...document.querySelectorAll('#card-atributos [data-atributo]')]
        .filter((c) => c.querySelector('.salva-item .selo-fera')).map((c) => nomes[c.dataset.atributo]).sort(),
      pericias: [...document.querySelectorAll('#card-pericias .pericia-item')]
        .filter((i) => i.querySelector('.selo-fera')).map((i) => texto(i, '.pericia-nome')).sort(),
    },
  };
});

/** Exige perícias, salvaguardas e sentidos iguais na folha de leitura e na ficha. */
async function conferirIgualdade(page) {
  const tela = await lerTela(page);
  const folha = await lerFolha(page, true);
  expect(Object.keys(tela.pericias)).toHaveLength(18);
  expect(Object.keys(tela.salvas)).toHaveLength(6);
  expect(folha.pericias).toEqual(tela.pericias);
  expect(folha.salvas).toEqual(tela.salvas);
  expect(folha.marcas).toEqual(tela.marcas);
  expect(folha.sentidos).toEqual(tela.sentidos);
  return { tela, folha };
}

test('folha de leitura em forma traz os números da Fera; sem a opção, os do druida', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ tamanho: 'Médio', recursos: emForma('Urso Pardo') }), 'forma-numeros-leitura');
  const leitura = await lerFolha(page, true);
  expect(leitura.tamanho).toMatch(/^Tamanho: Grande Fera( \||$)/);
  expect(leitura.stats.CA).toBe('17');
  expect(leitura.stats.Iniciativa).toBe('+1');
  expect(leitura.stats.Deslocamento).toMatch(/^12 m.*Escalada 9 ?m/);
  expect(leitura.atributos['Força']).toBe('17');
  expect(leitura.atributos['Sabedoria']).toBe('18');
  expect(leitura.marcados).toBeGreaterThan(3);
  expect(leitura.texto).toContain('Sem efeito em Forma Selvagem');
  const papel = await lerFolha(page, false);
  expect(papel.tamanho).toMatch(/^Tamanho: Médio( \||$)/);
  expect(papel.stats.CA).toBe('12');
  expect(papel.atributos['Força']).toBe('8');
  expect(papel.marcados).toBe(0);
  expect(papel.texto).not.toContain('Sem efeito em Forma Selvagem');
  semErros(erros);
});

for (const [nome, campos, emFera] of [
  ['em forma', druida({ recursos: emForma('Urso Pardo') }), true],
  ['fora da forma', druida(), false],
  ['Druida como segunda classe', duasClasses('Guerreiro', 'Mestre da Batalha', 3, { recursos: emForma('Urso Pardo') }), true],
]) {
  test(`folha de leitura igual à ficha: ${nome}`, async ({ context }) => {
    const { page, erros } = await ficha(context, campos, `forma-folha-${nome.replace(/\W+/g, '-')}`);
    const { tela, folha } = await conferirIgualdade(page);
    expect(tela.marcados > 0).toBe(emFera);
    expect(folha.marcados > 0).toBe(emFera);
    if (emFera) expect(folha.atributos['Força']).toBe('17');
    semErros(erros);
  });
}

/** Bastão com bônus de CD e ataque de magia e uma magia própria, que usa a CD de quem o porta. */
const BASTAO = itemMagico('Bastão', [{ alvo: 'cd_magia', valor: 2 }, { alvo: 'ataque_magia', valor: 2 }]);
BASTAO.dados.magias = [{ nome: 'Teia', circulo_base: 2, custo: 'livre', conjuracao: 'sua' }];

test('CD e ataque de magia na folha de leitura em forma não contam item fundido', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    recursos: emForma('Urso Pardo'), inventario: [TIARA, BASTAO],
    magias_preparadas: [{ nome: 'Emaranhar', circulo: 1, classe: 'Druida' }],
  }), 'forma-folha-cd');
  const tela = await page.evaluate(() => {
    const caixas = [...document.querySelectorAll('.conjuracao-linha .stat-value')].map((v) => v.textContent.trim());
    return { cd: caixas[0], ataque: caixas[1], item: document.querySelector('.magias-de-itens .magia-item').textContent };
  });
  expect(tela.cd).toBe('15');
  const folha = await lerFolha(page, true);
  expect(folha.stats['CD Magia']).toBe(tela.cd);
  expect(folha.stats['Atq Magia']).toBe(tela.ataque);
  expect(folha.magiasDeItens).toHaveLength(1);
  expect(folha.magiasDeItens[0]).toContain(`CD ${tela.cd}`);
  expect(tela.item).toContain(`CD ${tela.cd}`);
  semErros(erros);
});

test('Fera que não existe nos dados: a folha de leitura traz os números do druida', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ recursos: emForma('Inexistente') }), 'forma-folha-sem-fera');
  const leitura = await lerFolha(page, true);
  expect(leitura.marcados).toBe(0);
  expect(leitura.stats.CA).toBe('12');
  expect(leitura.atributos['Força']).toBe('8');
  const nomes = await page.evaluate(async () => {
    const { formaIndisponivel } = await import(new URL('./js/sheet/forma-numeros.js', location.href).href);
    return formaIndisponivel();
  });
  expect(nomes).toBe('Inexistente');
  semErros(erros);
});

test('Bárbaro em Fúria: a leitura traz as perícias da ficha, o papel as de sempre', async ({ context }) => {
  const { page, erros } = await ficha(context, {
    classe: 'Bárbaro', nivel: 3, especie: 'Humano', atributos: { ...ATRIBUTOS, forca: 18, destreza: 10 },
    pv_max: 30, pv_atual: 30, recursos: { furia_ativa: true },
  }, 'forma-folha-furia');
  const { folha } = await conferirIgualdade(page);
  const papel = await lerFolha(page, false);
  expect(folha.pericias['Furtividade']).toBe('+4');
  expect(papel.pericias['Furtividade']).toBe('+0');
  expect(folha.texto).toContain('Cortante (Fúria)');
  expect(papel.texto).not.toContain('(Fúria)');
  semErros(erros);
});

test('impressão de ficha em forma mantém CA, Força e deslocamento do druida', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ recursos: emForma('Urso Pardo') }), 'forma-numeros-impressao');
  const folha = await page.evaluate(async () => {
    const { gerarHtmlImpressao } = await import(new URL('./js/sheet/impressao.js', location.href).href);
    const doc = new DOMParser().parseFromString(await gerarHtmlImpressao(), 'text/html');
    const caixa = (rotulo) => [...doc.querySelectorAll('.print-stat-box')]
      .find((b) => b.querySelector('.print-stat-label').textContent === rotulo)?.querySelector('.print-stat-value').textContent;
    const forca = [...doc.querySelectorAll('.print-attr-box')]
      .find((b) => b.querySelector('.print-attr-name').textContent.includes('Força'))?.querySelector('.print-attr-val').textContent;
    return { ca: caixa('CA'), deslocamento: caixa('Deslocamento'), forca };
  });
  expect(folha.ca).toBe('12');
  expect(folha.forca?.trim()).toBe('8');
  expect(folha.deslocamento).toMatch(/^9 m/);
  expect(folha.deslocamento).not.toContain('Escalada');
  semErros(erros);
});

test('as caixas do card Combate têm a mesma altura em forma e fora dela', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ recursos: emForma('Lobo') }), 'forma-numeros-altura');
  const medir = () => page.locator('#card-combate .combate-numeros .stat-box')
    .evaluateAll((caixas) => caixas.map((c) => Math.round(c.getBoundingClientRect().height)));
  await expect(page.locator('#card-combate .selo-fera')).toHaveCount(3);
  const comForma = await medir();
  await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
  await assentar(page).catch(() => {});
  await expect(page.locator('#card-combate .selo-fera')).toHaveCount(0);
  expect(await medir()).toEqual(comForma);
  semErros(erros);
});

const ESPADA = { nome: 'Espada Curta', tipo: 'arma', quantidade: 1, equipado: true, descricao: '',
  dados: { categoria: 'Armas Marciais Corpo a Corpo', dano: '1d6 Perfurante', propriedades: 'Acuidade, Leve', peso: '1 kg' } };
const AVISO_USADO = 'Em forma, armas, escudo e itens de mão não contam.';

/** Linha da Espada Curta no inventário. */
const linhaEspada = (page) => page.locator('#sheet-inventario .inv-item', { hasText: 'Espada Curta' }).first();

for (const equipamento of ['fundido', 'usado']) {
  test(`inventário em forma (${equipamento}): a arma fica sem números de ataque e eles voltam ao sair`, async ({ context }) => {
    const { page, erros } = await ficha(context, druida({
      condicoes: ['Envenenado'], inventario: [ESPADA], recursos: emForma('Urso Pardo', { equipamento }),
    }), `forma-numeros-inventario-${equipamento}`);
    const linha = linhaEspada(page);
    await expect(linha).toContainText('Acuidade, Leve');
    await expect(linha.locator('.badge-prof-sm, .badge-no-prof-sm')).toHaveCount(1);
    await expect(linha).not.toContainText(/Atq|Dano|1d6|Desvantagem/);
    await expect(linha.locator('[data-selo-atributo]')).toHaveCount(0);
    await expect(page.getByText(AVISO_USADO)).toHaveCount(equipamento === 'usado' ? 1 : 0);

    await clicarSeletorFicha(page, '#card-forma-selvagem [data-druida-forma-acao="encerrar"]');
    await assentar(page).catch(() => {});
    await expect(linha).toContainText('Atq');
    await expect(linha).toContainText('Dano 1d6');
    await expect(linha).toContainText('Desvantagem');
    await expect(linha.locator('[data-selo-atributo]')).toHaveCount(1);
    await expect(page.getByText(AVISO_USADO)).toHaveCount(0);
    semErros(erros);
  });
}

test('inventário em somente leitura com a forma ativa: a arma fica sem números e há o aviso de uso', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    inventario: [ESPADA], recursos: emForma('Urso Pardo', { equipamento: 'usado' }),
  }), 'forma-numeros-inventario-leitura');
  await page.evaluate(async () => {
    const estado = await import(new URL('./js/sheet/estado.js', location.href).href);
    const tela = await import(new URL('./js/sheet/ficha.js', location.href).href);
    estado.definirSomenteLeitura(true);
    tela.renderFichaCompleta();
  });
  await expect(linhaEspada(page)).not.toContainText('Atq');
  await expect(page.getByText(AVISO_USADO)).toHaveCount(1);
  semErros(erros);
});

test('deslocamento em forma: a Escalada sai sem parêntese externo; o texto do card fica à esquerda', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ recursos: emForma('Urso Pardo') }), 'forma-numeros-desloc-texto');
  await expect(numero(page, 'Deslocamento').getByText('Escalada 9 m (6 q)', { exact: true })).toHaveCount(1);
  const card = page.locator('#card-forma-selvagem');
  await expect(card.locator('.badge', { hasText: 'Escalada' })).toHaveText('12 m (8 q), Escalada 9 m (6 q)');
  await expect(card.getByText('Suas estatísticas de jogo')).toHaveCSS('text-align', 'left');
  semErros(erros);
});

test('Exaustão zera o deslocamento terrestre e mantém a Natação da forma', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ exaustao: 1, recursos: emForma('Cavalo Marinho Gigante') }), 'forma-numeros-natacao');
  await expect(valorDe(page, 'Deslocamento')).toContainText(/^0/);
  await expect(numero(page, 'Deslocamento')).toContainText(/Natação 10,5\s?m/);
  await expect(page.locator('#card-forma-selvagem')).toContainText(/0 m.*Natação 10,5 m/);
  await numero(page, 'Deslocamento').locator('.selo-fera').click();
  await expect(page.locator('#toast-container')).toContainText(/: 0 metros, Natação 10,5m\./);
  semErros(erros);
});

test('Contido em forma: a Natação da Fera também zera', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ condicoes: ['Contido'], recursos: emForma('Cavalo Marinho Gigante') }), 'forma-numeros-natacao-contido');
  await expect(valorDe(page, 'Deslocamento')).toContainText(/^0/);
  await expect(numero(page, 'Deslocamento')).not.toContainText('Natação');
  await expect(page.locator('#card-forma-selvagem')).not.toContainText('Natação');
  semErros(erros);
});

test('Canção da Lâmina em forma: o selo de Concentração ignora o item fundido', async ({ context }) => {
  const { page, erros } = await ficha(context, duasClasses('Mago', 'Lâmina Cantante', 3, {
    inventario: [itemMagico('Tiara do Intelecto', [{ alvo: 'atributo', atributo: 'inteligencia', minimo: 19 }])],
    recursos: { ...emForma('Lobo'), mago: { subclasses: { lamina_cantante: { ativa: true } } } },
  }), 'forma-numeros-cancao');
  await expect(atributo(page, 'constituicao').locator('.vantagem-nota')).toHaveText('+1C');
  semErros(erros);
});

test('Sorvedouro de Vida em forma: a cura usa a Constituição do personagem', async ({ context }) => {
  const { page, erros } = await ficha(context, duasClasses('Bruxo', '', 9, {
    atributos: { ...ATRIBUTOS, constituicao: 16 }, pv_atual: 20,
    recursos: { ...emForma('Lobo'), bruxo: { invocacoes: [{ nome: 'Pacto da Lâmina' }, { nome: 'Sorvedouro de Vida' }] } },
  }), 'forma-numeros-sorvedouro');
  await abrirBlocosRecursos(page);
  await clicarSeletorFicha(page, '[data-bruxo-invocacao-acao="sorvedouro-vida"]', { esperar: '#btn-confirmar-sorvedouro' });
  await page.locator('#sorvedouro-curar').check();
  await clicarSeletorFicha(page, '#btn-confirmar-sorvedouro');
  await expect(page.locator('#modal-corpo')).toContainText('+ 3 (Constituição)');
  semErros(erros);
});

/** Item com um uso que recupera espaço de magia e cargas. */
const itemComUsos = () => {
  const item = itemMagico('Pérola de Teste', []);
  item.dados.recursos = {
    cargas: { max: 3, recupera: 'todas' },
    usos: [{ nome: 'Recuperar', max: 1, recupera: 'amanhecer', efeito: 'recuperar_espaco_magia', circulo_max: 3 }],
  };
  return item;
};

for (const [rotulo, seletor] of [['Usar', '[data-uso-item]'], ['gastar carga', '[data-cargas-menos]']]) {
  test(`item fundido: ${rotulo} avisa e não gasta`, async ({ context }) => {
    const { page, erros } = await ficha(context, druida({
      inventario: [itemComUsos()], espacos_magia: { conjuracao: { 1: 1 }, pacto: {} }, recursos: emForma('Lobo'),
    }), `forma-item-${seletor.length}`);
    const antes = await personagemSalvo(page);
    await clicarSeletorFicha(page, seletor);
    await expect(page.locator('#toast-container')).toContainText('fundido à forma');
    await expect(page.locator('#modal-overlay')).toBeHidden();
    const depois = await personagemSalvo(page);
    expect(depois.inventario).toEqual(antes.inventario);
    expect(depois.espacos_magia).toEqual(antes.espacos_magia);
    semErros(erros);
  });
}

test('item em uso: gastar carga continua valendo na forma', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({
    inventario: [itemComUsos()], recursos: emForma('Lobo', { equipamento: 'usado' }),
  }), 'forma-item-usado');
  await clicarSeletorFicha(page, '[data-cargas-menos]');
  await expect(page.locator('[data-cargas-valor]')).toContainText('2/3');
  semErros(erros);
});

test('Detalhes mostra o tamanho da Fera em forma', async ({ context }) => {
  const { page, erros } = await ficha(context, druida({ tamanho: 'Médio', recursos: emForma('Urso Pardo') }), 'forma-tamanho');
  await expect(page.locator('#card-identidade')).toContainText('Tamanho: Grande');
  expect((await personagemSalvo(page)).tamanho).toBe('Médio');
  await clicarSeletorFicha(page, '[data-druida-forma-acao="encerrar"]');
  await expect(page.locator('#card-identidade')).toContainText('Tamanho: Médio');
  semErros(erros);
});

test('Artilheiro em forma: a CD do canhão e de Detonar não contam item de Inteligência fundido', async ({ context }) => {
  // Artífice 9 / Druida 2 (proficiência +4), Inteligência 10; o item eleva a 19 (+4).
  const { page, erros } = await ficha(context, {
    classe: 'Artífice', subclasse: 'Artilheiro', nivel: 11, especie: 'Humano', xp: 85000, atributos: ATRIBUTOS, pv_max: 60, pv_atual: 60,
    classes: [{ classe: 'Artífice', subclasse: 'Artilheiro', nivel: 9, ordem: 0 }, { classe: 'Druida', subclasse: '', nivel: 2, ordem: 1 }],
    inventario: [itemMagico('Tiara de Teste', [{ alvo: 'atributo', atributo: 'inteligencia', minimo: 19 }])],
    recursos: { ...emForma('Lobo'), artifice: { companheiros: { 'canhao-mistico': [{ pv_atual: 20 }] } } },
  }, 'forma-canhao');
  await clicarSeletorFicha(page, '[data-companheiro-cartao="canhao-mistico"] strong', { esperar: '#familiar-popup-sobreposicao' });
  await expect(page.locator('#familiar-popup-sobreposicao')).toContainText('CD 12');
  await clicarSeletorFicha(page, '[data-artifice-acao="canhao-detonar"]');
  await expect(page.locator('#toast-container')).toContainText('CD 12');
  semErros(erros);
});
