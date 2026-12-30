// ============================================================
// Card de combate: identidade, PV, cinco números, botões e menu Descansar.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirBlocosRecursos, abrirFicha, assentar, clicarSeletorFicha, marcarCondicao, personagemSalvo } from './helpers-regras.mjs';
import { PASSIVOS_VERSAO } from '../../../site/js/regras-recursos-itens.js';

// Ataques só aparece com arma equipada.
const ADAGA = {
  nome: 'Adaga', tipo: 'arma', quantidade: 1, equipado: true, descricao: '',
  dados: { categoria: 'Armas Simples Corpo a Corpo', dano: '1d4 Perfurante', propriedades: 'Acuidade, Leve', peso: '0,5 kg' },
};
const BASE = { xp: 0, atributos: ATRIBUTOS_REGRAS, pericias_proficientes: ['Atletismo', 'História'], inventario: [ADAGA] };
const GUERREIRO = { ...BASE, classe: 'Guerreiro', subclasse: 'Campeão', nivel: 8, pv_max: 76, pv_atual: 52 };

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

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

/** Retângulo do elemento em coordenadas da janela. */
const caixa = (alvo) => alvo.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height }; });

/** Fecha a janela aberta. */
async function fecharJanela(page) {
  await page.evaluate(() => window.fecharModal());
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

test('card único: identidade no card de combate e Detalhes recolhido que sobrevive ao redesenho', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'card-unico');
  const identidade = page.locator('#card-combate #card-identidade');
  await expect(identidade).toHaveCount(1);
  await expect(identidade.locator('.identidade-resumo')).toBeVisible();
  await expect(identidade.locator('.identidade-resumo')).toContainText('Guerreiro 8');
  await expect(identidade.locator('.identidade-resumo')).toContainText('Campeão');
  await expect(page.locator('#btn-levelup')).toBeVisible();
  const bloco = page.locator('details[data-details-id="ficha-identidade"]');
  await expect(bloco).not.toHaveAttribute('open', '');
  await expect(bloco.locator('summary')).toHaveText('Detalhes');
  await bloco.locator('summary').click();
  for (const seletor of ['#char-nome-display', '#btn-editar-ficha', '#btn-print', '#xp-display']) {
    await expect(page.locator(seletor)).toBeVisible();
  }
  await page.locator('#hp-minus').click();
  await page.locator('#input-dano-manual').fill('1');
  await page.locator('#input-dano-manual').blur();
  await page.locator('#btn-aplicar-dano').click();
  await assentar(page).catch(() => {});
  await expect(page.locator('.hp-pv-value')).toHaveText(/51\s*\/\s*76/);
  await expect(bloco).toHaveAttribute('open', '');
  semErros(erros);
});

test('PV: número, barra proporcional e botões de 44 px', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'card-pv');
  await expect(page.locator('.hp-pv-value')).toHaveText(/^\s*52\s*\/\s*76\s*$/);
  const trilho = (await caixa(page.locator('.hp-barra'))).width;
  const valor = (await caixa(page.locator('.hp-barra-valor'))).width;
  expect(Math.abs(valor / trilho * 100 - 68)).toBeLessThanOrEqual(1);
  for (const seletor of ['#hp-minus', '#hp-plus']) {
    expect((await caixa(page.locator(seletor))).height).toBeGreaterThanOrEqual(44);
  }
  semErros(erros);
});

test('PV máximo sobrescrito mostra a base', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO, pv_max_override: 80 }, 'card-pv-override');
  await expect(page.getByText('Base: 76')).toBeVisible();
  await expect(page.getByText('Bônus: +4')).toBeVisible();
  semErros(erros);
});

test('PV acima do máximo não estoura a barra', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO, pv_atual: 90 }, 'card-pv-acima');
  const trilho = (await caixa(page.locator('.hp-barra'))).width;
  expect((await caixa(page.locator('.hp-barra-valor'))).width).toBeLessThanOrEqual(trilho + 0.5);
  semErros(erros);
});

test('cinco números em colunas iguais', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'card-numeros');
  const caixas = page.locator('#card-combate .stat-box');
  await expect(caixas).toHaveCount(5);
  const medidas = await caixas.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.top, r.width]; }));
  for (const [topo, largura] of medidas) {
    expect(Math.abs(topo - medidas[0][0])).toBeLessThanOrEqual(1);
    expect(Math.abs(largura - medidas[0][1])).toBeLessThanOrEqual(1);
  }
  const rotulos = await page.locator('#card-combate .stat-box .stat-label').allTextContents();
  expect(rotulos.map((t) => t.trim())).toEqual(['CA', 'Iniciativa', 'Deslocamento', 'Ataques', 'Prof.']);
  semErros(erros);
});

test('botões do card: PV temporário, Inspiração, Usar DV, PV máx. e Modificadores', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO, dados_vida_usados: 1 }, 'card-botoes');
  await page.locator('#hp-temp').click();
  await expect(page.locator('#modal-overlay')).toContainText('PV Temporário');
  await fecharJanela(page);

  await page.locator('#inspiracao-toggle').click();
  await expect(page.locator('#inspiracao-toggle')).toContainText('Inspirada!');
  await expect.poll(async () => (await personagemSalvo(page)).inspiracao_heroica).toBe(true);

  await page.locator('#btn-usar-dv').click();
  await expect(page.locator('#modal-overlay')).toContainText('Dado');
  await page.locator('#btn-aplicar-dv').click();
  await expect(page.locator('.hp-dv-box .hp-sub-value')).toContainText('6 / 8');

  await page.locator('#hp-max-override').click();
  await expect(page.locator('#modal-overlay')).toContainText('Sobrescrever PV Máximo');
  await expect(page.locator('#btn-aplicar-pv-max')).toBeVisible();
  await fecharJanela(page);

  await marcarCondicao(page, 'Envenenado');
  await expect(page.locator('#btn-modificadores')).toHaveCount(1);
  await expect(page.locator('#card-combate #btn-modificadores')).toHaveCount(1);
  await page.locator('#btn-modificadores').click();
  await expect(page.locator('#mod-alvo')).toBeVisible();
  semErros(erros);
});

test('Descansar abre os dois descansos e não há botão flutuante', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'card-descansar');
  const botao = page.locator('#btn-descansar');
  const curto = page.locator('#btn-descanso-curto');
  await expect(curto).toHaveCount(1);
  await expect(curto).toBeHidden();
  await botao.click();
  await expect(curto).toBeVisible();
  await expect(page.locator('#btn-descanso-longo')).toBeVisible();
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  await botao.click();
  await expect(curto).toBeHidden();
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
  await botao.click();
  await page.locator('#btn-descanso-longo').click();
  await expect(page.locator('#modal-overlay')).toContainText('Descanso Longo');
  await expect(page.locator('.fab-descanso')).toHaveCount(0);
  semErros(erros);
});

test('multiclasse: as duas classes na identidade e uma reserva de Dados de Vida por tipo', async ({ context }) => {
  const { page, erros } = await ficha(context, {
    ...BASE, classe: 'Clérigo', nivel: 10, schema_versao: 2,
    classes: [{ classe: 'Clérigo', subclasse: '', nivel: 5, ordem: 0 }, { classe: 'Mago', subclasse: '', nivel: 5, ordem: 1 }],
  }, 'card-multiclasse');
  const resumo = page.locator('.identidade-resumo');
  await expect(resumo).toContainText('Clérigo 5');
  await expect(resumo).toContainText('Mago 5');
  await expect(page.locator('.hp-dv-box .hp-sub-value')).toContainText('d8');
  await expect(page.locator('.hp-dv-box .hp-sub-value')).toContainText('d6');
  semErros(erros);
});

for (const width of [320, 390, 1440]) {
  test(`${width} px: sem rolagem lateral nem botão cortado`, async ({ context }) => {
    const { page, erros } = await ficha(context, GUERREIRO, `card-largura-${width}`);
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator('#card-combate #btn-descansar')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const cortados = await page.locator('#card-combate button').evaluateAll((bs) => bs
      .filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.id || b.textContent.trim()));
    expect(cortados).toEqual([]);
    semErros(erros);
  });
}

test('Forma Selvagem fica acima do card de combate', async ({ context }) => {
  const { page, erros } = await ficha(context, {
    ...BASE, classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 5,
    recursos: { druida: { formas_conhecidas: ['Lobo'] } },
  }, 'card-druida');
  await abrirBlocosRecursos(page);
  await clicarSeletorFicha(page, '[data-druida-forma-acao="ativar"]', { esperar: '#btn-confirmar-forma-selvagem' });
  await page.locator('[data-familiar-toggle="Lobo"]').click();
  await page.locator('#btn-confirmar-forma-selvagem').click();
  await assentar(page).catch(() => {});
  await expect(page.locator('#card-forma-selvagem')).toContainText('Lobo');
  expect((await caixa(page.locator('#card-forma-selvagem'))).bottom)
    .toBeLessThanOrEqual((await caixa(page.locator('#card-combate'))).top);
  semErros(erros);
});

test('aviso de Dádiva Épica fica acima do card de combate', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO, nivel: 19, xp: 305000 }, 'card-dadiva');
  const aviso = page.locator('#btn-recuperar-dadiva-epica');
  await expect(aviso).toBeVisible();
  expect((await caixa(aviso)).bottom).toBeLessThanOrEqual((await caixa(page.locator('#card-combate'))).top);
  await aviso.click();
  await expect(page.locator('#modal-overlay')).toBeVisible();
  semErros(erros);
});

const PESO_MORTO = { nome: 'Bigorna', tipo: 'item', quantidade: 1, equipado: false, descricao: '', dados: { peso: '900 kg' } };

for (const width of [320, 390, 1440]) {
  test(`${width} px: o aviso de Sobrecarga não cobre metros e quadrados`, async ({ context }) => {
    const { page, erros } = await ficha(context, {
      ...BASE, classe: 'Bárbaro', nivel: 5, inventario: [ADAGA, PESO_MORTO], config: { sobrecarga_afeta_deslocamento: true },
    }, `card-sobrecarga-${width}`);
    await page.setViewportSize({ width, height: 844 });
    const aviso = page.locator('#card-combate .stat-box').getByText('Sobrecarga');
    await expect(aviso).toBeVisible();
    expect((await caixa(aviso)).top).toBeGreaterThanOrEqual((await caixa(page.locator('#card-combate .stat-unit'))).bottom);
    semErros(erros);
  });
}

for (const width of [320, 390]) {
  test(`${width} px: multiclasse com subclasses longas mostra as duas classes`, async ({ context }) => {
    const { page, erros } = await ficha(context, {
      ...BASE, especie: 'Humano', classe: 'Bárbaro', nivel: 10, schema_versao: 2,
      classes: [
        { classe: 'Bárbaro', subclasse: 'Caminho do Coração Selvagem', nivel: 5, ordem: 0 },
        { classe: 'Monge', subclasse: 'Guerreiro da Mão Espalmada', nivel: 5, ordem: 1 },
      ],
    }, `card-resumo-longo-${width}`);
    await page.setViewportSize({ width, height: 844 });
    const completo = 'Humano, Bárbaro 5 / Monge 5 (Caminho do Coração Selvagem / Guerreiro da Mão Espalmada)';
    const resumo = page.locator('.identidade-resumo');
    await expect(resumo).toHaveText(completo);
    await expect(resumo).toHaveAttribute('title', completo);
    // Retângulo do trecho "Monge 5" dentro da área que o corte de linhas deixa à vista.
    const visivel = await resumo.evaluate((el) => {
      const no = el.firstChild;
      const inicio = no.textContent.indexOf('Monge 5');
      const trecho = document.createRange();
      trecho.setStart(no, inicio);
      trecho.setEnd(no, inicio + 'Monge 5'.length);
      const area = el.getBoundingClientRect();
      return inicio >= 0 && [...trecho.getClientRects()].every((r) => r.width > 0
        && r.top >= area.top - 1 && r.bottom <= area.bottom + 1 && r.right <= area.right + 1);
    });
    expect(visivel).toBe(true);
    semErros(erros);
  });
}

const GUERREIRO_5 = { ...GUERREIRO, nivel: 5 };

/** Item mágico equipado e sintonizado com os efeitos passivos dados. */
const itemMagico = (nome, efeitos) => ({
  nome, tipo: 'magico', quantidade: 1, equipado: true, sintonizado: true,
  dados: { magico_id: 'teste', requer_sintonizacao: true, passivos_versao: PASSIVOS_VERSAO, recursos: null, magias: null, efeitos },
});

test('estados vazios: dois botões no card, cada um abre a sua janela Gerenciar', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO_5, 'estados-vazios');
  const condicoes = page.locator('#card-combate #btn-gerenciar-condicoes');
  const defesas = page.locator('#card-combate #btn-gerenciar-defesas');
  await expect(condicoes).toHaveText('Condições: nenhuma');
  await expect(defesas).toHaveText('Defesas: nenhuma');
  await expect(page.locator('#app-content h2', { hasText: /^(Condições|Defesas)/ })).toHaveCount(0);
  await condicoes.click();
  await expect(page.locator('#modal-titulo')).toHaveText('Gerenciar Condicoes');
  await fecharJanela(page);
  await defesas.click();
  await expect(page.locator('#modal-titulo')).toHaveText('Gerenciar Defesas');
  semErros(erros);
});

test('condição marcada: card abaixo do combate e botão de Defesas na linha inteira', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO_5, 'estados-condicao');
  await marcarCondicao(page, 'Envenenado');
  const card = page.locator('#card-combate + .card');
  await expect(card.locator('h2')).toHaveText('Condições (1)');
  await expect(page.locator('#card-combate #btn-gerenciar-condicoes')).toHaveCount(0);
  const linha = (await caixa(page.locator('.combate-estados'))).width;
  const botao = (await caixa(page.locator('#card-combate #btn-gerenciar-defesas'))).width;
  expect(Math.abs(linha - botao)).toBeLessThanOrEqual(2);
  await marcarCondicao(page, 'Envenenado');
  await expect(page.locator('#card-combate #btn-gerenciar-condicoes')).toHaveText('Condições: nenhuma');
  await expect(page.locator('#app-content h2', { hasText: /^Condições/ })).toHaveCount(0);
  semErros(erros);
});

test('concentração: card Condições no alto, e Quebrar devolve o botão', async ({ context }) => {
  const { page, erros } = await ficha(context, {
    ...BASE, classe: 'Mago', nivel: 5, efeitos_magicos: [{ nome: 'Bênção', tipo: 'buff_d20', dado: '1d4', concentracao: true }],
  }, 'estados-concentracao');
  await expect(page.locator('#card-combate + .card h2')).toHaveText('Condições');
  await expect(page.locator('#card-combate #btn-gerenciar-condicoes')).toHaveCount(0);
  await page.locator('[data-quebrar-concentracao]').click();
  await assentar(page).catch(() => {});
  await expect(page.locator('#card-combate #btn-gerenciar-condicoes')).toHaveText('Condições: nenhuma');
  await expect(page.locator('[data-quebrar-concentracao]')).toHaveCount(0);
  semErros(erros);
});

/** Card Defesas, que só existe com conteúdo. */
const cardDefesas = (page) => page.locator('#card-defesas');

test('Defesas com conteúdo: sai do card de combate, vira card abaixo e volta a botão ao esvaziar', async ({ context }) => {
  const { page, erros } = await ficha(context, {
    ...GUERREIRO_5, resistencias: ['Necrótico', 'Ígneo'], vulnerabilidades: ['Gélido'],
  }, 'estados-defesas');
  await expect(page.locator('#card-combate + .card')).toHaveId('card-defesas');
  await expect(page.locator('#card-combate')).not.toContainText('Defesas');
  await expect(cardDefesas(page)).toContainText('Necrótico, Ígneo');
  await expect(cardDefesas(page)).toContainText('Vulnerabilidades: Gélido');
  // Sozinho na linha, o botão de Condições ocupa a largura inteira.
  const linha = (await caixa(page.locator('.combate-estados'))).width;
  const botao = (await caixa(page.locator('#card-combate #btn-gerenciar-condicoes'))).width;
  expect(Math.abs(linha - botao)).toBeLessThanOrEqual(2);

  await cardDefesas(page).locator('#btn-gerenciar-defesas').click();
  await expect(page.locator('#modal-titulo')).toHaveText('Gerenciar Defesas');
  await page.locator('[data-defesa-toggle="resistencia"][data-tipo="Ígneo"]').click();
  await page.locator('#btn-salvar-defesas').click();
  await expect(cardDefesas(page)).not.toContainText('Ígneo');
  await expect(cardDefesas(page)).toContainText('Necrótico');

  await cardDefesas(page).locator('#btn-gerenciar-defesas').click();
  await page.locator('[data-defesa-toggle="resistencia"][data-tipo="Necrótico"]').click();
  await page.locator('[data-defesa-toggle="vulnerabilidade"][data-tipo="Gélido"]').click();
  await page.locator('#btn-salvar-defesas').click();
  await expect(page.locator('#card-combate #btn-gerenciar-defesas')).toHaveText('Defesas: nenhuma');
  await expect(cardDefesas(page)).toHaveCount(0);
  semErros(erros);
});

test('Condições e Defesas com conteúdo: dois cards na ordem e nenhuma linha de botões vazia', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO_5, condicoes: ['Petrificado'] }, 'estados-ambos');
  await expect(page.locator('#card-combate + .card h2')).toHaveText('Condições (1)');
  await expect(page.locator('#card-combate + .card + .card')).toHaveId('card-defesas');
  await expect(page.locator('.combate-estados')).toHaveCount(0);
  semErros(erros);
});

test('escolha de item pendente aparece no card Defesas', async ({ context }) => {
  const anel = itemMagico('Anel de Resistência', [{ alvo: 'resistencia', escolha: ['Ácido', 'Gélido'] }]);
  const { page, erros } = await ficha(context, { ...GUERREIRO_5, inventario: [ADAGA, anel] }, 'estados-pendente');
  await expect(cardDefesas(page)).toContainText('Escolha o tipo de resistência em Anel de Resistência');
  semErros(erros);
});

test('origem do item aparece em texto e nome com HTML não vira elemento', async ({ context }) => {
  const nome = '<img src=x onerror=alert(1)>';
  const item = itemMagico(nome, [{ alvo: 'resistencia', tipo_dano: 'Ígneo' }]);
  const { page, erros } = await ficha(context, { ...GUERREIRO_5, inventario: [ADAGA, item] }, 'estados-escape');
  await expect(cardDefesas(page)).toContainText(`Ígneo (Item) de ${nome}`);
  await expect(cardDefesas(page).locator('span[title]')).toHaveAttribute('title', nome);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  semErros(erros);
});

for (const [caso, campos] of [
  ['Petrificado', { condicoes: ['Petrificado'] }],
  ['textos longos', { vulnerabilidades: ['Contundente', 'Energético'] }],
]) {
  test(`320 px com ${caso}: card Defesas sem corte nem rolagem lateral`, async ({ context }) => {
    const { page, erros } = await ficha(context, { ...GUERREIRO_5, ...campos }, `estados-320-${caso.replace(' ', '-')}`);
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await cardDefesas(page).evaluate((c) => c.scrollWidth - c.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    semErros(erros);
  });
}

const MAGO = { ...BASE, classe: 'Mago', nivel: 5, pv_max: 27, pv_atual: 27 };
const CLERIGO_MAGO = {
  ...BASE, classe: 'Clérigo', nivel: 10, schema_versao: 2,
  classes: [{ classe: 'Clérigo', subclasse: '', nivel: 5, ordem: 0 }, { classe: 'Mago', subclasse: '', nivel: 5, ordem: 1 }],
};

/** Texto do rótulo curto desenhado por ::after e o tamanho do rótulo por extenso. */
const rotuloCurto = (alvo) => alvo.evaluate((el) => [getComputedStyle(el, '::after').content, getComputedStyle(el).fontSize]);

test('CD e ataque mágico ficam no topo do card Magias, com rótulo curto em qualquer largura', async ({ context }) => {
  const { page, erros } = await ficha(context, MAGO, 'card-cd-mago');
  const caixas = page.locator('#card-magias .stat-box');
  await expect(caixas).toHaveCount(2);
  await expect(caixas.locator('.stat-label')).toHaveText(['CD Magia', 'Atq. Magia']);
  await expect(caixas.locator('.stat-value')).toHaveText(['12', '+4']);
  await expect(page.locator('#card-magias .conjuracao-linha')).toContainText('Mago (Inteligência)');
  await expect(page.locator('#card-combate')).not.toContainText('CD Magia');
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await rotuloCurto(caixas.nth(0).locator('.stat-label'))).toEqual(['"CD" / ""', '0px']);
    expect(await rotuloCurto(caixas.nth(1).locator('.stat-label'))).toEqual(['"Ataque" / ""', '0px']);
  }
  semErros(erros);
});

test('multiclasse: uma linha de conjuração por classe, sem rolagem lateral em 320 px', async ({ context }) => {
  const { page, erros } = await ficha(context, CLERIGO_MAGO, 'card-cd-multiclasse');
  const linhas = page.locator('#card-magias .conjuracao-linha');
  await expect(linhas).toHaveCount(2);
  await expect(linhas.nth(0)).toContainText('Clérigo (Sabedoria)');
  await expect(linhas.nth(1)).toContainText('Mago (Inteligência)');
  await expect(linhas.nth(0).locator('.stat-label')).toHaveText(['CD Magia (Clérigo)', 'Atq. Magia (Clérigo)']);
  await expect(linhas.nth(1).locator('.stat-label')).toHaveText(['CD Magia (Mago)', 'Atq. Magia (Mago)']);
  await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  semErros(erros);
});

test('quem não conjura não tem card Magias', async ({ context }) => {
  const { page, erros } = await ficha(context, GUERREIRO, 'card-cd-guerreiro');
  await expect(page.locator('#card-magias')).toHaveCount(0);
  semErros(erros);
});

test('Proficiências: card recolhido depois de Traços de Espécie, que continua aberto após o redesenho', async ({ context }) => {
  const { page, erros } = await ficha(context, { ...GUERREIRO, especie: 'Humano' }, 'card-proficiencias');
  const bloco = page.locator('details[data-details-id="proficiencias-equipamento"]');
  await expect(bloco).toHaveCount(1);
  await expect(bloco).not.toHaveAttribute('open', '');
  const titulos = (await page.locator('.card-header h2').allTextContents()).map((t) => t.trim());
  const posicao = (inicio) => titulos.findIndex((t) => inicio.test(t));
  expect(posicao(/^Traços de Espécie/)).toBeGreaterThanOrEqual(0);
  expect(posicao(/^Proficiências de armas e armaduras/)).toBeGreaterThan(posicao(/^Traços de Espécie/));
  expect(posicao(/^Invent[aá]rio/)).toBeGreaterThan(posicao(/^Proficiências de armas e armaduras/));
  await bloco.locator('summary').click();
  await expect(bloco.locator('.prof-equip-armadura', { hasText: 'Pesada' })).toBeVisible();
  await page.locator('#hp-minus').click();
  await page.locator('#input-dano-manual').fill('1');
  await page.locator('#input-dano-manual').blur();
  await page.locator('#btn-aplicar-dano').click();
  await assentar(page).catch(() => {});
  await expect(page.locator('.hp-pv-value')).toHaveText(/51\s*\/\s*76/);
  await expect(bloco).toHaveAttribute('open', '');
  semErros(erros);
});

for (const width of [320, 390]) {
  for (const primeira of ['Clérigo', 'Feiticeiro']) {
    test(`${width} px: CD e ataque de ${primeira} e Mago não se separam`, async ({ context }) => {
      const classes = [{ classe: primeira, subclasse: '', nivel: 5, ordem: 0 }, { classe: 'Mago', subclasse: '', nivel: 5, ordem: 1 }];
      const { page, erros } = await ficha(context, { ...CLERIGO_MAGO, classe: primeira, classes }, `card-cd-par-${primeira === 'Clérigo' ? 'clerigo' : 'feiticeiro'}-${width}`);
      await page.setViewportSize({ width, height: 844 });
      const linhas = page.locator('#card-magias .conjuracao-linha');
      await expect(linhas).toHaveCount(2);
      const medidas = await linhas.evaluateAll((els) => els.map((el) => ({
        top: el.getBoundingClientRect().top,
        caixas: [...el.querySelectorAll('.stat-box')].map((c) => { const r = c.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }),
      })));
      for (const { caixas } of medidas) {
        expect(Math.abs(caixas[0].top - caixas[1].top)).toBeLessThanOrEqual(1);
      }
      expect(medidas[1].top).toBeGreaterThanOrEqual(Math.max(...medidas[0].caixas.map((c) => c.bottom)));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      semErros(erros);
    });
  }
}

const MAGO_BRUXO = {
  ...BASE, classe: 'Mago', nivel: 8, schema_versao: 2,
  classes: [{ classe: 'Mago', subclasse: '', nivel: 7, ordem: 0 }, { classe: 'Bruxo', subclasse: '', nivel: 1, ordem: 1 }],
};

for (const [width, colunas] of [[320, 1], [390, 2], [1440, 2]]) {
  test(`${width} px: espaços de magia em ${colunas} coluna(s), com o Pacto separado e o toque funcionando`, async ({ context }) => {
    const { page, erros } = await ficha(context, MAGO_BRUXO, `card-espacos-${width}`);
    await page.setViewportSize({ width, height: 844 });
    const grupos = page.locator('#card-magias .slots-grupo');
    await expect(grupos).toHaveCount(5);
    const medidas = await grupos.evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), sobra: el.scrollWidth - el.clientWidth };
    }));
    expect(new Set(medidas.map((m) => m.left)).size).toBe(colunas);
    expect(new Set(medidas.map((m) => m.top)).size).toBe(Math.ceil(5 / colunas));
    expect(medidas.every((m) => m.sobra <= 0)).toBe(true);
    await expect(grupos.locator('label')).toHaveText(['1º Círculo', '1º Círculo (Pacto)', '2º Círculo', '3º Círculo', '4º Círculo']);
    const pacto = grupos.filter({ has: page.locator('[data-slot-fonte="pacto"]') });
    await pacto.locator('.slot-bolha').click();
    await expect(pacto).toContainText('0/1');
    await expect(grupos.first()).toContainText('4/4');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    semErros(erros);
  });
}

// Rótulos dos espaços por coluna, de cima para baixo.
const ORDENS_ESPACOS = [
  ['Pacto no 1º círculo', MAGO_BRUXO, [['1º', '1º Pacto', '2º'], ['3º', '4º']]],
  ['Pacto no meio da divisão', {
    ...MAGO_BRUXO, nivel: 12,
    classes: [{ classe: 'Mago', subclasse: '', nivel: 7, ordem: 0 }, { classe: 'Bruxo', subclasse: '', nivel: 5, ordem: 1 }],
  }, [['1º', '2º'], ['3º', '3º Pacto', '4º']]],
  ['nove círculos', { ...BASE, classe: 'Mago', nivel: 20 }, [['1º', '2º', '3º', '4º', '5º'], ['6º', '7º', '8º', '9º']]],
];
for (const [nome, campos, colunas] of ORDENS_ESPACOS) {
  test(`espaços de magia descem a coluna da esquerda e seguem na da direita: ${nome}`, async ({ context }) => {
    const { page, erros } = await ficha(context, campos, `card-espacos-ordem-${colunas.flat().length}-${campos.nivel}`);
    for (const [width, esperado] of [[390, colunas], [1440, colunas], [320, [colunas.flat()]]]) {
      await page.setViewportSize({ width, height: 844 });
      const lidas = await page.locator('#card-magias .slots-grupo').evaluateAll((els) => {
        const porColuna = new Map();
        const itens = els.map((el) => ({ r: el.getBoundingClientRect(), rotulo: el.querySelector('label').dataset.curto }));
        itens.sort((a, b) => a.r.left - b.r.left || a.r.top - b.r.top);
        for (const { r, rotulo } of itens) {
          const x = Math.round(r.left);
          porColuna.set(x, [...(porColuna.get(x) || []), rotulo]);
        }
        return [...porColuna.values()];
      });
      expect(lidas, `${width} px`).toEqual(esperado);
    }
    semErros(erros);
  });
}

for (const width of [320, 390]) {
  test(`${width} px: espaços extras de Fonte de Magia quebram linha sem sair da coluna`, async ({ context }) => {
    const { page, erros } = await ficha(context, { ...BASE, classe: 'Feiticeiro', nivel: 9, espacos_magia_extras: { 1: 5 } }, `card-espacos-fm-${width}`);
    await page.setViewportSize({ width, height: 844 });
    const grupos = page.locator('#card-magias .slots-grupo');
    await expect(grupos.first()).toContainText('(+5 FM)');
    const fora = await grupos.evaluateAll((els) => els.filter((el) => {
      const limite = el.getBoundingClientRect().right + 1;
      return [...el.querySelectorAll('*')].some((f) => f.getBoundingClientRect().right > limite);
    }).length);
    expect(fora).toBe(0);
    semErros(erros);
  });
}
