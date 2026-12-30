// ============================================================
// PV e CA no cabeçalho e faixa de atalhos da ficha.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirBlocosRecursos, abrirFicha, assentar, clicarBotaoFicha, clicarSeletorFicha } from './helpers-regras.mjs';
import { semearPersonagem } from '../helpers.mjs';

const BASE = { xp: 0, atributos: ATRIBUTOS_REGRAS, pericias_proficientes: ['Atletismo', 'História'] };
const MAGO = { ...BASE, classe: 'Mago', nivel: 5, nome: 'Elora', pv_max: 32, pv_atual: 20, pv_temporario: 5 };
const GUERREIRO = { ...BASE, classe: 'Guerreiro', subclasse: 'Campeão', nivel: 8, pv_max: 76, pv_atual: 52 };
const DRUIDA = {
  classe: 'Druida', nivel: 3, xp: 900, atributos: ATRIBUTOS_REGRAS, pericias_proficientes: ['Natureza', 'Sobrevivência'],
  magias_preparadas: [{ nome: 'Curar Ferimentos', circulo: 1, classe: 'Druida' }],
};

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** Abre a ficha e espera a faixa de atalhos. */
async function ficha(context, campos, id) {
  const lado = await abrirFicha(context, campos, id);
  await assentar(lado.page).catch(() => {});
  await expect(lado.page.locator('#ficha-atalhos')).toBeVisible();
  return lado;
}

/** Falha se houve erro de console ou de página. */
function semErros(erros) {
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
}

/** Retângulo do elemento em coordenadas da janela. */
const caixa = (alvo) => alvo.evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
});

/** Espera a rolagem ficar parada. */
async function rolagemParada(page) {
  await page.evaluate(() => new Promise((ok) => {
    let anterior = -1;
    let iguais = 0;
    const olhar = () => {
      iguais = window.scrollY === anterior ? iguais + 1 : 0;
      anterior = window.scrollY;
      if (iguais >= 8) ok(); else setTimeout(olhar, 30);
    };
    olhar();
  }));
}

/** Distância do topo do destino à base da faixa, e se a página chegou ao fim. */
const posicao = (page, seletor) => page.evaluate((s) => ({
  folga: document.querySelector(s).getBoundingClientRect().top - document.getElementById('ficha-atalhos').getBoundingClientRect().bottom,
  noFim: window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2,
}), seletor);

/** Quais blocos recolhíveis estão abertos. */
const abertos = (page) => page.evaluate(() => [...document.querySelectorAll('#app-content details[open]')].map((d) => d.dataset.detailsId || ''));

/** Botão do atalho. */
const atalho = (page, chave) => page.locator(`#ficha-atalhos [data-atalho-ficha="${chave}"]`);

/** Confere que o elemento está inteiro dentro da largura da tela, sem texto cortado. */
async function inteiro(page, seletor) {
  const r = await caixa(page.locator(seletor));
  const largura = page.viewportSize().width;
  expect(r.left, seletor).toBeGreaterThanOrEqual(0);
  expect(r.right, seletor).toBeLessThanOrEqual(largura);
  expect(r.width, seletor).toBeGreaterThan(0);
  expect(await page.locator(seletor).evaluate((el) => el.scrollWidth - el.clientWidth), seletor).toBeLessThanOrEqual(0);
}

test('PV e CA no cabeçalho acompanham o card e continuam visíveis ao rolar', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-pv');
  const acoes = page.locator('#header-acoes');
  const ca = (await page.locator('#card-combate .combate-numeros .stat-box').first().locator('.stat-value').innerText()).trim();
  await expect(acoes).toContainText('20/32 +5');
  await expect(acoes.locator('.topo-ca')).toHaveText(`CA ${ca}`);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await rolagemParada(page);
  await expect(acoes.locator('.topo-pv')).toBeInViewport();
  await expect(acoes.locator('.topo-ca')).toBeInViewport();
  await clicarBotaoFicha(page, 'hp-minus', { esperar: '#btn-aplicar-dano' });
  await page.locator('#input-dano-manual').fill('6');
  await page.locator('#input-dano-manual').blur();
  await page.locator('#btn-aplicar-dano').click();
  await expect(acoes).toContainText('19/32');
  await expect(acoes).not.toContainText('+');
  semErros(erros);
});

test('nome longo é cortado, PV, CA e reportar bug ficam inteiros, e o selo de versão some na ficha', async ({ context }) => {
  const nome = 'Brennadora Escudorrocha da Montanha Partida das Sete Colinas';
  expect(nome.length).toBe(60);
  const { page, erros } = await ficha(context, { ...GUERREIRO, nome, pv_max: 176, pv_atual: 152, pv_temporario: 25 }, 'barra-nome');
  const titulo = page.locator('#header-titulo');
  for (const largura of [390, 320]) {
    await page.setViewportSize({ width: largura, height: 844 });
    expect(await titulo.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis')).toBe(true);
    await expect(page.locator('#header-acoes')).toContainText('152/176 +25');
    for (const seletor of ['#header-acoes .topo-pv', '#header-acoes .topo-ca', '#btn-reportar-bug']) await inteiro(page, seletor);
    const estouro = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(estouro, `sem rolagem lateral em ${largura}`).toBeLessThanOrEqual(0);
  }
  await expect(page.locator('.header-versao')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });

  await page.locator('details[data-details-id="ficha-identidade"] > summary').click();
  await page.locator('#btn-editar-ficha').click();
  await page.locator('[data-edicao-secao="detalhes"]').click();
  await page.locator('[data-edicao-identidade="nome"]').fill('Nome Trocado');
  await page.locator('[data-edicao-identidade="nome"]').blur();
  await page.locator('#btn-salvar-edicao-ficha').click();
  await expect(titulo).toContainText('Nome Trocado');

  await page.evaluate(() => { window.location.hash = '#home'; });
  await expect(page.locator('.header-versao')).toBeVisible();
  semErros(erros);
});

test('cor do PV tem contraste de 4,5 ou mais nos três estados', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'barra-contraste');
  for (const [pv, estado] of [[70, 'ok'], [30, 'alerta'], [10, 'critico']]) {
    await page.evaluate(async (valor) => {
      const { char } = await import(new URL('./js/sheet/estado.js', location.href).href);
      const { renderFichaCompleta } = await import(new URL('./js/sheet/ficha.js', location.href).href);
      char.pv_atual = valor;
      renderFichaCompleta();
    }, pv);
    await expect(page.locator(`#header-acoes .topo-pv-${estado}`)).toBeVisible();
    const razao = await page.locator('#header-acoes .topo-pv').evaluate((el) => {
      const rgb = (s) => s.match(/[\d.]+/g).map(Number);
      const lum = (c) => c.slice(0, 3).map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      let no = el;
      while (no && rgb(getComputedStyle(no).backgroundColor)[3] === 0) no = no.parentElement;
      const [a, b] = [lum(rgb(getComputedStyle(el).color)), lum(rgb(getComputedStyle(no).backgroundColor))];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(razao, estado).toBeGreaterThanOrEqual(4.5);
  }
  semErros(erros);
});

for (const [rotulo, campos, chaves] of [
  ['Mago', MAGO, ['combate', 'magias', 'pericias', 'tracos', 'itens']],
  ['Guerreiro', GUERREIRO, ['combate', 'pericias', 'tracos', 'itens']],
]) {
  test(`atalhos do ${rotulo}: levam ao bloco, marcam e não abrem nada`, async ({ context }) => {
    const { page, erros } = await ficha(context, campos, `barra-atalhos-${rotulo.toLowerCase()}`);
    const botoes = page.locator('#ficha-atalhos [data-atalho-ficha]');
    await expect(botoes).toHaveCount(chaves.length);
    expect(await botoes.evaluateAll((els) => els.map((e) => e.dataset.atalhoFicha))).toEqual(chaves);
    for (const botao of await botoes.all()) expect((await caixa(botao)).height).toBeGreaterThanOrEqual(44);
    const destinos = { magias: '#card-magias', pericias: '#card-pericias', tracos: '#card-talentos', itens: '#secao-inventario' };
    const antes = await abertos(page);
    for (const chave of [...chaves.slice(1), 'combate']) {
      await atalho(page, chave).click();
      await rolagemParada(page);
      if (chave === 'combate') {
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      } else {
        const { folga, noFim } = await posicao(page, destinos[chave]);
        if (chave !== 'itens' || !noFim) {
          expect(folga, chave).toBeGreaterThanOrEqual(0);
          expect(folga, chave).toBeLessThanOrEqual(24);
        }
      }
      await expect(atalho(page, chave)).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('#ficha-atalhos [aria-current="true"]')).toHaveCount(1);
      expect(await abertos(page)).toEqual(antes);
    }
    // Tela alta: a página acaba antes de o Inventário chegar à faixa.
    await page.setViewportSize({ width: 390, height: 1600 });
    await atalho(page, 'itens').click();
    await rolagemParada(page);
    const fim = await posicao(page, '#secao-inventario');
    expect(fim.noFim).toBe(true);
    expect(fim.folga).toBeGreaterThan(24);
    await expect(atalho(page, 'itens')).toHaveAttribute('aria-current', 'true');
    semErros(erros);
  });
}

test('redesenho mantém a posição, a marcação e uma só faixa', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-redesenho');
  await atalho(page, 'pericias').click();
  await rolagemParada(page);
  const antes = await page.evaluate(() => window.scrollY);
  await clicarBotaoFicha(page, 'hp-minus', { esperar: '#btn-aplicar-dano' });
  await page.locator('#input-dano-manual').fill('1');
  await page.locator('#input-dano-manual').blur();
  await page.locator('#btn-aplicar-dano').click();
  await expect(page.locator('#header-acoes')).toContainText('20/32 +4');
  await rolagemParada(page);
  expect(Math.abs(await page.evaluate(() => window.scrollY) - antes)).toBeLessThanOrEqual(2);
  await expect(atalho(page, 'pericias')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#ficha-atalhos')).toHaveCount(1);
  semErros(erros);
});

test('sair da ficha limpa a barra, e um redesenho atrasado não a devolve', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-saida');
  await semearPersonagem(page, { ...GUERREIRO, nome: 'Brenna' }, 'barra-saida-2');

  /** Confere que a lista de personagens não tem nada da ficha. */
  const limpo = async () => {
    await expect(page.locator('#header-titulo')).toContainText('Personagens');
    await expect(page.locator('#header-acoes')).toBeEmpty();
    await expect(page.locator('#ficha-atalhos')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/ficha-aberta/);
  };
  /** Abre a primeira ficha pelo hash. */
  const voltarAFicha = async () => {
    await page.evaluate(() => { window.location.hash = '#ficha/barra-saida'; });
    await expect(page.locator('#header-acoes')).toContainText('20/32 +5');
    await expect(page.locator('#ficha-atalhos')).toHaveCount(1);
  };

  await page.locator('#btn-voltar').click();
  await limpo();
  await voltarAFicha();
  await page.goBack();
  await limpo();
  await voltarAFicha();
  await page.evaluate(() => { window.location.hash = '#personagens'; });
  await limpo();

  await page.evaluate(async () => {
    const { renderFichaCompleta } = await import(new URL('./js/sheet/ficha.js', location.href).href);
    renderFichaCompleta();
  });
  await expect(page.locator('#header-acoes')).toBeEmpty();
  await expect(page.locator('#ficha-atalhos')).toHaveCount(0);

  await voltarAFicha();
  await page.evaluate(() => { window.location.hash = '#ficha/barra-saida-2'; });
  await expect(page.locator('#header-acoes')).toContainText('52/76');
  await expect(page.locator('#header-titulo')).toContainText('Brenna');
  await expect(page.locator('#ficha-atalhos')).toHaveCount(1);
  await expect(atalho(page, 'magias')).toHaveCount(0);
  semErros(erros);
});

test('ficha excluída em outro aparelho: a tela de não encontrado fica sem PV, CA e faixa', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-excluida');
  await page.evaluate(async () => {
    const store = await import(new URL('./js/store.js', location.href).href);
    store.substituirPersonagemLocal(null, 'barra-excluida');
    window.dispatchEvent(new CustomEvent('personagem-atualizado-da-nuvem', { detail: { id: 'barra-excluida', excluido: true } }));
  });
  await expect(page.locator('#app-content')).toContainText('Personagem não encontrado');
  await expect(page.locator('#header-acoes')).toBeEmpty();
  await expect(page.locator('#ficha-atalhos')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/ficha-aberta/);
  await expect(page.locator('#header-titulo')).toContainText('Ficha');
  await expect(page.locator('#header-titulo')).not.toContainText('Elora');
  semErros(erros);
});

test('redesenho com falha na carga dos dados mantém PV e CA no cabeçalho', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-falha');
  const ca = await page.locator('#header-acoes .topo-ca').innerText();
  await page.evaluate(async () => {
    const store = await import(new URL('./js/store.js', location.href).href);
    // Classe inválida na versão da nuvem: a carga dos dados lança erro no meio do redesenho.
    store.substituirPersonagemLocal({ ...store.getPersonagem('barra-falha'), classe: 5, classes: [] }, 'barra-falha');
    window.dispatchEvent(new CustomEvent('personagem-atualizado-da-nuvem', { detail: { id: 'barra-falha' } }));
  });
  await expect.poll(() => erros.join('; ')).toContain('toLowerCase');
  await expect(page.locator('#header-acoes .topo-pv')).toHaveText('PV 20/32 +5');
  await expect(page.locator('#header-acoes .topo-ca')).toHaveText(ca);
  await expect(page.locator('#ficha-atalhos')).toHaveCount(1);
});

const ADAGA = {
  nome: 'Adaga', tipo: 'arma', quantidade: 1, equipado: true, descricao: '',
  dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante', propriedades: 'Acuidade, Leve', peso: '0,5 kg' },
};
const TURNO = { ...BASE, especie: 'Humano', inventario: [ADAGA] };

/** Semente multiclasse na ordem dada: [classe, subclasse, nível]. */
const multi = (...lista) => ({
  ...TURNO, classe: lista[0][0], nivel: lista.reduce((soma, c) => soma + c[2], 0), schema_versao: 2,
  classes: lista.map(([classe, subclasse, nivel], ordem) => ({ classe, subclasse, nivel, ordem })),
});

const FICHAS_ALTURA = [
  ['Guerreiro 8', { ...TURNO, classe: 'Guerreiro', subclasse: 'Campeão', nivel: 8, pv_max: 76, pv_atual: 52 }],
  ['Mago 5', { ...TURNO, classe: 'Mago', subclasse: 'Evocador', nivel: 5, pv_max: 32, pv_atual: 32 }],
  ['Paladino 5', { ...TURNO, classe: 'Paladino', subclasse: 'Juramento da Devoção', nivel: 5, pv_max: 44, pv_atual: 44 }],
  ['Clérigo 5 / Mago 5', multi(['Clérigo', 'Domínio da Vida', 5], ['Mago', 'Evocador', 5])],
  ['Guerreiro 8 / Mago 1', multi(['Guerreiro', 'Campeão', 8], ['Mago', '', 1])],
];

for (const [i, [rotulo, campos]] of FICHAS_ALTURA.entries()) {
  test(`altura do ${rotulo}: o primeiro bloco do turno começa até 540 px e os botões têm 36 px`, async ({ context }) => {
    const { page, erros } = await ficha(context, campos, `barra-altura-${i}`);
    await expect(page.locator('#btn-levelup')).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const botoes = await page.locator('#card-combate').locator('button, summary, #inspiracao-toggle').evaluateAll((els) => els
      .map((el) => ({ id: el.id || el.textContent.trim(), altura: el.getBoundingClientRect().height }))
      .filter((b) => b.altura > 0 && document.getElementById(b.id)?.checkVisibility() !== false));
    for (const id of ['btn-levelup', 'Detalhes', 'hp-temp', 'inspiracao-toggle', 'btn-descansar', 'btn-usar-dv',
      'hp-max-override', 'btn-modificadores', 'btn-gerenciar-condicoes', 'btn-gerenciar-defesas', 'hp-minus', 'hp-plus']) {
      expect(botoes.map((b) => b.id), rotulo).toContain(id);
    }
    expect(botoes.filter((b) => b.altura < (['hp-minus', 'hp-plus'].includes(b.id) ? 44 : 36))).toEqual([]);
    const topo = await page.locator('#card-magias, #secao-ataques').first().evaluate((el) => el.getBoundingClientRect().top);
    console.log(`altura ${rotulo}: ${Math.round(topo)} px`);
    expect(topo, rotulo).toBeLessThanOrEqual(540);
    await page.locator('#btn-descansar').click();
    for (const id of ['#btn-descanso-curto', '#btn-descanso-longo']) {
      expect((await caixa(page.locator(id))).height, id).toBeGreaterThanOrEqual(36);
    }
    semErros(erros);
  });
}

const RETRATO = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#8e44ad"/></svg>')}`;

/** Escreve no indicador de sincronização o mesmo HTML que o app usa. */
const indicar = (page, texto) => page.evaluate((t) => {
  document.getElementById('sync-status-indicator').innerHTML = `<span>${t}</span>`;
}, texto);

for (const [i, [rotulo, campos]] of [FICHAS_ALTURA[0], FICHAS_ALTURA[3]].entries()) {
  test(`altura do ${rotulo} com imagem e "Salvo" à vista: até 540 px`, async ({ context }) => {
    const { page, erros } = await ficha(context, { ...campos, imagem: RETRATO }, `barra-imagem-${i}`);
    await indicar(page, '✓ Salvo');
    await expect(page.locator('#sync-status-indicator')).toBeVisible();
    expect((await caixa(page.locator('.identidade-avatar'))).width).toBe(40);
    const topo = await page.locator('#card-magias, #secao-ataques').first().evaluate((el) => el.getBoundingClientRect().top);
    console.log(`altura com imagem ${rotulo}: ${Math.round(topo)} px`);
    expect(topo, rotulo).toBeLessThanOrEqual(540);
    semErros(erros);
  });
}

test('o indicador de sincronização aparece sem mover Dano nem mudar a altura do card', async ({ context }) => {
  const { page, erros } = await ficha(context, FICHAS_ALTURA[0][1], 'barra-sync');
  const medir = async () => [(await caixa(page.locator('#hp-minus'))).top, (await caixa(page.locator('#card-combate'))).height];
  const antes = await medir();
  for (const texto of ['⟳ Salvando...', '✓ Salvo', '! Erro ao salvar (ver erro)']) {
    await indicar(page, texto);
    await expect(page.locator('#sync-status-indicator')).toBeInViewport();
    const depois = await medir();
    for (const [j, valor] of depois.entries()) expect(Math.abs(valor - antes[j]), texto).toBeLessThanOrEqual(1);
  }
  semErros(erros);
});

for (const width of [390, 1440]) {
  test(`${width} px: os seis botões de ação têm a mesma largura`, async ({ context }) => {
    const { page, erros } = await ficha(context, FICHAS_ALTURA[0][1], `barra-larguras-${width}`);
    await page.setViewportSize({ width, height: 844 });
    const larguras = await page.locator('#hp-temp, #inspiracao-toggle, #btn-descansar, #btn-usar-dv, #hp-max-override, #btn-modificadores')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(larguras).toHaveLength(6);
    expect(Math.max(...larguras) - Math.min(...larguras), larguras.join(' ')).toBeLessThanOrEqual(1);
    semErros(erros);
  });
}

test('valor de PV temporário tem contraste de 4,5 ou mais', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-contraste-temp');
  const razao = await page.locator('#hp-temp .hp-sub-value').evaluate((el) => {
    const rgb = (s) => s.match(/[\d.]+/g).map(Number);
    const lum = (c) => c.slice(0, 3).map((v) => v / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [a, b] = [lum(rgb(getComputedStyle(el).color)), lum(rgb(getComputedStyle(el.closest('button')).backgroundColor))];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(razao).toBeGreaterThanOrEqual(4.5);
  semErros(erros);
});

test('320 px: cinco números em 3 + 2 e avisos de pelo menos 0.6rem', async ({ context }) => {
  const { page, erros } = await ficha(context, FICHAS_ALTURA[0][1], 'barra-320');
  await page.setViewportSize({ width: 320, height: 844 });
  const caixas = page.locator('#card-combate .combate-numeros .stat-box');
  const topos = await caixas.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(topos.slice(0, 3)).size).toBe(1);
  expect(new Set(topos.slice(3)).size).toBe(1);
  expect(topos[3]).toBeGreaterThan(topos[0]);
  const aviso = caixas.nth(1).getByText('Vantagem');
  expect(await aviso.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(9.6);
  semErros(erros);
});

test('janelas abrem por cima da faixa', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-janela');
  await clicarBotaoFicha(page, 'hp-minus', { esperar: '#btn-aplicar-dano' });
  const coberta = await page.evaluate(() => {
    const r = document.getElementById('ficha-atalhos').getBoundingClientRect();
    return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#modal-overlay');
  });
  expect(coberta).toBe(true);
  semErros(erros);
});

test('Forma Selvagem: o card da forma para abaixo da faixa', async ({ context }) => {
  const { page, erros } = await ficha(context, DRUIDA, 'barra-forma');
  await abrirBlocosRecursos(page);
  await clicarSeletorFicha(page, '[data-druida-forma-acao="ativar"]', { esperar: '#btn-salvar-formas-conhecidas' });
  await page.locator('#btn-salvar-formas-conhecidas').click();
  await page.waitForSelector('#btn-confirmar-forma-selvagem', { state: 'visible' });
  // A ficha fica rolada para a rolagem automática ter o que desfazer.
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.locator('[data-familiar-toggle="Lobo"]').click();
  await page.locator('#btn-confirmar-forma-selvagem').click();
  await expect(page.locator('#card-forma-selvagem')).toBeVisible();
  await rolagemParada(page);
  const { folga } = await posicao(page, '#card-forma-selvagem');
  expect(folga).toBeGreaterThanOrEqual(0);
  expect(folga).toBeLessThanOrEqual(24);
  semErros(erros);
});

test('Forma Selvagem com reduzir movimento: a rolagem até o card não é animada', async ({ context }) => {
  const { page, erros } = await ficha(context, DRUIDA, 'barra-forma-movimento');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    Element.prototype.scrollIntoView = function (opcoes) { if (this.id === 'card-forma-selvagem') window.__rolagem = opcoes.behavior; };
  });
  await abrirBlocosRecursos(page);
  await clicarSeletorFicha(page, '[data-druida-forma-acao="ativar"]', { esperar: '#btn-salvar-formas-conhecidas' });
  await page.locator('#btn-salvar-formas-conhecidas').click();
  await page.locator('[data-familiar-toggle="Lobo"]').click();
  await page.locator('#btn-confirmar-forma-selvagem').click();
  await expect.poll(() => page.evaluate(() => window.__rolagem)).toBe('auto');
  semErros(erros);
});

test('com reduzir movimento, o destino é alcançado no quadro seguinte', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'barra-movimento');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const folga = await page.evaluate(() => new Promise((ok) => {
    document.querySelector('[data-atalho-ficha="pericias"]').click();
    requestAnimationFrame(() => ok(document.getElementById('card-pericias').getBoundingClientRect().top
      - document.getElementById('ficha-atalhos').getBoundingClientRect().bottom));
  }));
  expect(folga).toBeGreaterThanOrEqual(0);
  expect(folga).toBeLessThanOrEqual(24);
  semErros(erros);
});

test.describe('computador', () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false });

  test('a faixa ocupa a largura toda e alinha com o conteúdo', async ({ context }) => {
    const { page, erros } = await ficha(context, MAGO, 'barra-desktop');
    const largura = await page.evaluate(() => document.documentElement.clientWidth);
    expect((await caixa(page.locator('#ficha-atalhos'))).width).toBe(largura);
    const botao = (await caixa(page.locator('#ficha-atalhos [data-atalho-ficha]').first())).left;
    const conteudo = (await caixa(page.locator('#card-combate'))).left;
    expect(Math.abs(botao - conteudo)).toBeLessThanOrEqual(2);
    semErros(erros);
  });
});
