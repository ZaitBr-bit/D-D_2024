// ============================================================
// Criador: trilha de passos, linha "Falta" e navegação sem perda.
//
// Voltar e avançar não apagam nada; a linha #criador-falta diz o que bloqueia
// o passo, e tocar nela ou em Próximo leva ao ponto que falta.
// ============================================================
import { expect, test } from '@playwright/test';
import {
  abrirCard,
  PASSOS, confirmarPopup, estado, irPara, passoAntecedente, passoAtributos, passoClasse, passoDetalhes, passoEspecie,
  marcarOpcoes, passoEquipamento, preencherAte,
} from './criador-helpers.mjs';
import { abrirSite, assentar, lerToastErro, passoAtual, personagemEmCriacao } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const MAGO = {
  classe: 'Mago', pericias: 2, equip: ['A', 'A'], truques: 3, magias: 6, preparadasMago: 4,
  especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
  iniciado: [{ atributo: 'inteligencia' }],
};
const GUERREIRO = {
  classe: 'Guerreiro', escolhasClasse: ['Arquearia'], pericias: 2, equip: ['A', 'A'],
  especie: 'Anão', antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
const CLERIGO = {
  classe: 'Clérigo', escolhasClasse: ['Protetor'], pericias: 2, equip: ['A', 'A'], truques: 3, magias: 4,
  especie: 'Anão', antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'],
};
const ACOLITO = { antecedente: 'Acólito', bonus: ['Sabedoria', 'Carisma'] };

/** Botão da trilha com o índice fixo do passo (data-step). */
function daTrilha(page, passo) {
  return page.locator(`.wizard-step[data-step="${passo}"]`);
}

/** Toca num passo da trilha e espera ele ficar ativo. */
async function tocarNaTrilha(page, passo) {
  await daTrilha(page, passo).click();
  await expect.poll(() => passoAtual(page)).toBe(passo);
  await assentar(page);
}

/** O alvo está destacado e o começo dele fica entre a trilha e o rodapé, sem nada por cima. */
async function esperarAlvo(page, seletor) {
  const alvo = page.locator(seletor).first();
  await expect(alvo).toHaveClass(/criador-alvo/);
  await expect.poll(() => alvo.evaluate((el) => {
    const caixa = el.getBoundingClientRect();
    const topo = document.querySelector('.wizard-steps').getBoundingClientRect().bottom;
    const base = document.querySelector('.wizard-nav-fixed').getBoundingClientRect().top;
    const cabe = caixa.height <= base - topo;
    return caixa.top >= topo - 1 && (cabe ? caixa.bottom <= base + 1 : caixa.top < base);
  }), `${seletor} deveria estar visível entre a trilha e o rodapé`).toBe(true);
}

/** Troca o antecedente pelo aviso de troca, com as escolhas do popup. */
async function trocarAntecedente(page, { antecedente, escolhaAnt }) {
  await abrirCard(page, 'antecedente', antecedente);
  if (escolhaAnt) await page.locator(`[data-opcao-ant="${escolhaAnt}"]`).click();
  await marcarOpcoes(page, 'escolha-talento-antecedente');
  await page.locator('#popup-confirmar-antecedente').click();
  await page.locator('[data-troca-acao="trocar"]').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
}

/** Abre o criador e preenche até o passo Atributos, com os valores distribuídos e sem perícia. */
async function ateFaltarPericias(page) {
  await preencherAte(page, GUERREIRO, 2);
  await irPara(page, 3);
  await page.locator('#btn-dist-sugerida').click();
}

test('ir ao primeiro passo e voltar não muda o personagem, pela trilha e pelo Anterior', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 6);
  await page.locator('#det-nome').fill('Elandra');
  await expect(page.locator('#criador-falta')).toHaveText('Anão Mago, Sábio. PV 9');
  const antes = await estado(page);
  expect(JSON.parse(antes).personagem.nome).toBe('Elandra');

  await test.step('pela trilha, para trás e para a frente', async () => {
    await tocarNaTrilha(page, 0);
    await tocarNaTrilha(page, 6);
    await expect(page.locator('#det-nome')).toHaveValue('Elandra');
    expect(await estado(page)).toBe(antes);
  });

  await test.step('por Anterior até o começo', async () => {
    for (let passo = 5; passo >= 0; passo--) {
      await page.locator('#btn-prev').click();
      await expect.poll(() => passoAtual(page)).toBe(passo);
      await assentar(page);
    }
    await tocarNaTrilha(page, 6);
    await expect(page.locator('#det-nome')).toHaveValue('Elandra');
    expect(await estado(page)).toBe(antes);
  });
  expect(erros).toEqual([]);
});

test('a linha "Falta" acompanha cada escolha', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  const falta = page.locator('#criador-falta');
  await expect(falta).toHaveText('Falta: classe');
  await ateFaltarPericias(page);
  await expect(falta).toHaveText('Falta: 2 perícias');
  const pericias = page.locator('#pericias-content [data-pericia]');
  await pericias.nth(0).locator('.opcao-check').click();
  await expect(falta).toHaveText('Falta: 1 perícia');
  await expect(daTrilha(page, 4), 'com pendência, o passo seguinte não abre pela trilha').toBeDisabled();
  await pericias.nth(1).locator('.opcao-check').click();
  await expect(falta).toHaveText('Tudo certo neste passo');
  await tocarNaTrilha(page, 4);
  expect(erros).toEqual([]);
});

for (const [nome, gatilho] of [['Próximo', '#btn-next'], ['a linha "Falta"', '#criador-falta']]) {
  test(`${nome} com pendência leva ao ponto que falta, sem aviso flutuante`, async ({ context }) => {
    const { page, erros } = await abrirSite(context, '#criar');
    await ateFaltarPericias(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator(gatilho).click();
    await esperarAlvo(page, '#pericias-content');
    await expect(page.locator('#pericias-content')).toHaveCSS('outline-style', 'solid');
    expect(await passoAtual(page)).toBe(3);
    await expect(page.locator('.toast')).toHaveCount(0);

    await page.locator('#pericias-content [data-pericia] .opcao-check').nth(0).click();
    await page.locator('#pericias-content [data-pericia] .opcao-check').nth(1).click();
    await expect(page.locator('.criador-alvo'), 'o destaque sai quando nada mais falta').toHaveCount(0);
    expect(erros).toEqual([]);
  });
}

test('troca de antecedente marca "!" e Criar Personagem leva ao primeiro passo pendente', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 6);
  await tocarNaTrilha(page, 2);
  await trocarAntecedente(page, { antecedente: 'Nobre', escolhaAnt: 'Baralho' });
  await expect(daTrilha(page, 4).locator('.wizard-step-num')).toHaveText('!');
  await expect(daTrilha(page, 4)).toHaveAccessibleName('Equipamento, falta preencher');
  await expect(daTrilha(page, 0)).toHaveAccessibleName('Classe, completo');

  await tocarNaTrilha(page, 6);
  await page.locator('#btn-finalizar').click();
  await expect.poll(() => passoAtual(page)).toBe(2);
  await esperarAlvo(page, '#antecedente-distribuicao');
  expect(await page.evaluate(() => localStorage.getItem('dnd_personagens') || '[]')).toBe('[]');
  await expect(page).toHaveURL(/#criar$/);
  expect(erros).toEqual([]);
});

test('o passo Magias só existe para quem tem magia a escolher', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 4);
  await expect(page.locator('.wizard-step')).toHaveCount(6);
  await page.locator('#btn-next').click();
  await expect.poll(() => passoAtual(page)).toBe(6);
  await expect(daTrilha(page, 6)).toContainText('6. Detalhes');
  await expect(page.locator('.wizard-nav-fixed')).toContainText('6 de 6');
  await expect(page.locator('#wizard-content')).toContainText('magias de outras fontes');

  await tocarNaTrilha(page, 2);
  await trocarAntecedente(page, ACOLITO);
  await expect(page.locator('.wizard-step')).toHaveCount(7);
  await expect(page.locator('.wizard-nav-fixed')).toContainText('3 de 7');
  await tocarNaTrilha(page, 6);
  await expect(page.locator('#wizard-content')).not.toContainText('magias de outras fontes');
  await page.locator('#btn-prev').click();
  await expect.poll(() => passoAtual(page)).toBe(5);
  expect(erros).toEqual([]);
});

test('nome do passo atual inteiro e sem rolagem lateral em 390 e 360 px; todos os nomes em 1.440 px', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  for (let passo = 0; passo < PASSOS.length; passo++) {
    await irPara(page, passo);
    for (const [width, height] of [[390, 844], [360, 740]]) {
      await page.setViewportSize({ width, height });
      const medidas = await page.evaluate(() => {
        const nome = document.querySelector('.wizard-step.active .wizard-step-label');
        const trilha = document.querySelector('.wizard-steps');
        return {
          cortado: nome.scrollWidth > nome.clientWidth,
          sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          sobraDaTrilha: trilha.scrollWidth - trilha.clientWidth,
          toque: [...document.querySelectorAll('.wizard-step')].every((el) => {
            const { width: w, height: h } = el.getBoundingClientRect();
            return w >= 36 && h >= 44;
          }),
        };
      });
      expect(medidas, `passo ${passo} em ${width} px`).toEqual({ cortado: false, sobra: 0, sobraDaTrilha: 0, toque: true });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const nome of await page.locator('.wizard-step-label').all()) {
      await expect(nome).toBeVisible();
      expect(await nome.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await PASSOS[passo](page, MAGO);
  }
  expect(erros).toEqual([]);
});

test('o modo do bônus e o método dos atributos continuam ao sair e voltar', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, { ...GUERREIRO, bonus: null }, 2);
  await irPara(page, 3);
  const metodo = (valor) => page.locator(`[name="attr-mode"][value="${valor}"]`);
  const base = async () => (await personagemEmCriacao(page)).atributos_base;

  await page.locator('#btn-dist-sugerida').click();
  const padrao = await base();
  await metodo('pointbuy').check();
  expect(Object.values(await base())).toEqual([8, 8, 8, 8, 8, 8]);
  for (let i = 0; i < 5; i++) await page.locator('[data-pb-key="forca"][data-dir="+1"]').click();
  const comprados = await base();
  expect(comprados.forca).toBe(13);

  await tocarNaTrilha(page, 2);
  await expect(page.locator('[name="dist-mode"][value="1-1-1"]')).toBeChecked();
  await irPara(page, 3);
  await expect(metodo('pointbuy')).toBeChecked();
  expect(await base()).toEqual(comprados);

  await metodo('standard').check();
  expect(await base()).toEqual(padrao);
  const p = await personagemEmCriacao(page);
  expect(p.atributos.forca).toBe(padrao.forca + 1);

  await metodo('manual').check();
  await page.locator('[data-manual-key="forca"]').fill('11');
  await metodo('pointbuy').check();
  expect(await base()).toEqual(comprados);
  await metodo('manual').check();
  expect(await base()).toEqual({ ...padrao, forca: 11 });
  expect(erros).toEqual([]);
});

test('apagar o nome mostra "Falta: nome", e Criar Personagem leva ao campo', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 6);
  await expect(page.locator('#criador-falta')).toHaveText('Anão Guerreiro, Soldado. PV 13');
  await page.locator('#det-nome').fill('');
  await expect(page.locator('#criador-falta')).toHaveText('Falta: nome');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.locator('#btn-finalizar').click();
  await esperarAlvo(page, '#det-nome');
  await expect(page.locator('#det-nome')).toBeFocused();
  await expect(page.locator('#det-nome'), 'o destaque aparece mesmo com o campo em foco').toHaveCSS('outline-style', 'solid');
  expect(erros).toEqual([]);
});

test('no modo Manual, valor que passa de 20 com o bônus novo fica pendente até o jogador mudar', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 3);
  await page.locator('[name="attr-mode"][value="manual"]').check();
  await page.locator('[data-manual-key="destreza"]').fill('20');
  await tocarNaTrilha(page, 2);
  await page.locator('#bonus-1 [data-bonus-atributo="Destreza"]').click();
  await irPara(page, 3);
  await expect(page.locator('#criador-falta')).toHaveText('Falta: Destreza passa de 20');
  for (let i = 0; i < 2; i++) {
    await page.locator('#btn-next').click();
    await esperarAlvo(page, '[data-manual-key="destreza"]');
  }
  expect(await passoAtual(page)).toBe(3);
  await expect(page.locator('[data-manual-key="destreza"]')).toHaveValue('20');
  await page.locator('[data-manual-key="destreza"]').fill('19');
  await expect(page.locator('#criador-falta')).toHaveText('Tudo certo neste passo');
  expect(erros).toEqual([]);
});

test('a trilha funciona pelo teclado e marca o passo atual e os indisponíveis', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await expect(daTrilha(page, 0)).toHaveAttribute('aria-current', 'step');
  await expect(daTrilha(page, 1)).toBeDisabled();
  await passoClasse(page, GUERREIRO);
  await expect(daTrilha(page, 1)).toBeEnabled();
  await expect(daTrilha(page, 2)).toBeDisabled();
  await daTrilha(page, 1).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => passoAtual(page)).toBe(1);
  await expect(daTrilha(page, 1)).toHaveAttribute('aria-current', 'step');
  await expect(daTrilha(page, 1), 'o foco continua no passo escolhido').toBeFocused();
  await expect(daTrilha(page, 0)).not.toHaveAttribute('aria-current', 'step');
  expect(erros).toEqual([]);
});

test('sem a lista de antecedentes, a linha leva ao botão de recarregar, que traz a lista', async ({ context }) => {
  await context.route('**/origens/antecedentes.json', (rota) => rota.abort());
  const { page } = await abrirSite(context, '#criar');
  await passoClasse(page, GUERREIRO);
  await irPara(page, 1);
  await passoEspecie(page, GUERREIRO);
  await irPara(page, 2);
  await page.locator('#criador-falta').click();
  await esperarAlvo(page, '#btn-recarregar-antecedentes');
  await context.unroute('**/origens/antecedentes.json');
  await page.locator('#btn-recarregar-antecedentes').click();
  await passoAntecedente(page, GUERREIRO);
  await expect(page.locator('#criador-falta')).toHaveText('Tudo certo neste passo');
});

test('o alvo que aparece depois de uma carga lenta é esperado; o que não aparece vira mensagem', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, { ...GUERREIRO, ...ACOLITO, escolhaAnt: undefined }, 4);
  await context.route('**/classes/magias_clerigo.json', async (rota) => {
    await new Promise((resolve) => { setTimeout(resolve, 1200); });
    await rota.continue();
  });
  await page.locator('#btn-next').click();
  await page.locator('#im-atributo-0 input[value="sabedoria"]').check();
  await expect(page.locator('#tabs-im-0'), 'controle: as abas ainda não carregaram').toHaveCount(0);
  await page.locator('#btn-next').click();
  await esperarAlvo(page, '#tabs-im-0 [data-im-tab="truques"]');
  await expect(page.locator('.toast')).toHaveCount(0);

  await page.evaluate(() => document.querySelector('#tabs-im-0').remove());
  await page.locator('#criador-falta').click();
  await expect.poll(() => lerToastErro(page)).toBe('Iniciado em Magia: selecione 2 truques');
  expect(erros).toEqual([]);
});

test('sair da criação logo depois de uma escolha não dá erro', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await abrirCard(page, 'classe', 'Guerreiro');
  await page.locator('[data-escolha-classe][data-opcao="Arquearia"]').click();
  await confirmarPopup(page, 'popup-confirmar-classe');
  await page.evaluate(() => { location.hash = 'personagens'; });
  await expect(page.locator('#wizard-content')).toHaveCount(0);
  // Maior que a espera de 200 ms de aoMudarCriacao.
  await page.waitForTimeout(400);
  expect(erros).toEqual([]);
});

test('personagem completo é criado depois de resolver a pendência apontada', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 2);
  await irPara(page, 3);
  await passoAtributos(page, GUERREIRO);
  await irPara(page, 4);
  await passoEquipamento(page, GUERREIRO);
  await irPara(page, 6);
  await page.locator('#btn-finalizar').click();
  await esperarAlvo(page, '#det-nome');
  await passoDetalhes(page, GUERREIRO);
  await page.locator('#btn-finalizar').click();
  await expect(page).toHaveURL(/#ficha\//);
  expect(erros).toEqual([]);
});

test('com o passo carregando, a linha avisa e Próximo responde em até 3 segundos', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, CLERIGO, 4);
  let liberar;
  const porta = new Promise((resolve) => { liberar = resolve; });
  await context.route('**/classes/magias_clerigo.json', async (rota) => { await porta; await rota.continue(); });
  await page.locator('#btn-next').click();
  await expect.poll(() => passoAtual(page)).toBe(5);
  await expect(page.locator('#criador-falta')).toHaveText('Carregando…');
  await expect(page.locator('#criador-falta')).toBeDisabled();

  const inicio = Date.now();
  await page.locator('#btn-next').click();
  await expect(page.locator('.toast')).toHaveCount(1, { timeout: 12_000 });
  expect(Date.now() - inicio, 'um limite só por toque').toBeLessThan(4500);
  expect(await passoAtual(page)).toBe(5);

  liberar();
  await expect(page.locator('#criador-falta')).toHaveText(/^Falta: /);
  expect(erros).toEqual([]);
});

test('o foco do teclado fica na navegação quando o botão usado some ou desabilita', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 4);
  await page.locator('#btn-next').press('Enter');
  await expect.poll(() => passoAtual(page)).toBe(6);
  await expect(page.locator('#btn-finalizar')).toBeFocused();
  for (const passo of [4, 3, 2, 1]) {
    await page.locator('#btn-prev').press('Enter');
    await expect.poll(() => passoAtual(page)).toBe(passo);
    await expect(page.locator('#btn-prev')).toBeFocused();
  }
  await page.locator('#btn-prev').press('Enter');
  await expect.poll(() => passoAtual(page)).toBe(0);
  await expect(daTrilha(page, 0)).toBeFocused();
  expect(erros).toEqual([]);
});

test('no modo Manual, o destaque continua quando outro campo estava em edição', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 3);
  await page.locator('[name="attr-mode"][value="manual"]').check();
  await page.locator('[data-manual-key="destreza"]').fill('20');
  await tocarNaTrilha(page, 2);
  await page.locator('#bonus-1 [data-bonus-atributo="Destreza"]').click();
  await irPara(page, 3);
  await page.locator('[data-manual-key="forca"]').fill('12');
  // Toque que não tira o foco do campo, como no Safari do iPhone.
  await page.evaluate(() => document.getElementById('btn-next').click());
  await esperarAlvo(page, '[data-manual-key="destreza"]');
  await expect(page.locator('[data-manual-key="destreza"]')).toBeFocused();
  await expect(page.locator('[data-manual-key="forca"]')).toHaveValue('12');

  await page.locator('[data-manual-key="destreza"]').fill('15');
  await page.evaluate(() => document.getElementById('btn-next').click());
  await expect.poll(() => passoAtual(page), 'o valor em edição conta no mesmo toque').toBe(4);
  expect((await personagemEmCriacao(page)).atributos_base).toMatchObject({ forca: 12, destreza: 15 });
  expect(erros).toEqual([]);
});

test('dois toques em Criar Personagem criam uma vez só, e a criação seguinte funciona', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, CLERIGO, 6);
  await page.evaluate(() => {
    const botao = document.getElementById('btn-finalizar');
    const anterior = document.getElementById('btn-prev');
    botao.click();
    anterior.click();
    botao.click();
  });
  await expect(page).toHaveURL(/#ficha\//);
  const salvos = await page.evaluate(() => JSON.parse(localStorage.getItem('dnd_personagens')));
  expect(salvos.map((p) => p.proficiencias_extra)).toEqual([['Armas Marciais', 'Armadura Pesada']]);
  await expect(page.locator('.toast.success')).toHaveCount(1);

  await page.evaluate(() => { location.hash = 'criar'; });
  await expect(page.locator('#criador-falta')).toHaveText('Falta: classe');
  await passoClasse(page, GUERREIRO);
  await irPara(page, 1);
  expect(erros).toEqual([]);
});

test('se a ficha criada não entra na mesa, o aviso aparece e a ficha abre', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar/mesa-inexistente');
  await preencherAte(page, GUERREIRO, 6);
  await page.locator('#btn-finalizar').click();
  await expect.poll(() => lerToastErro(page)).not.toBe('');
  await expect(page).toHaveURL(/#ficha\//);
});

test('o texto de atribuição no fim da página fica acima do rodapé, sem espaço duplo', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await ateFaltarPericias(page);
  const umaLinha = 'Falta: 2 perícias';
  await expect(page.locator('#criador-falta')).toHaveText(umaLinha);
  for (const [width, height] of [[390, 844], [360, 740], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const linhas of [1, 3]) {
      await page.locator('#criador-falta').evaluate((el, [texto, n]) => {
        el.textContent = texto;
        const altura = el.scrollHeight;
        // Três linhas passam da altura mínima do botão em mais de 20 px.
        while (n > 1 && el.scrollHeight < altura + 20) el.textContent += ', Destreza passa de 20';
      }, [umaLinha, linhas]);
      await expect.poll(() => page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        const caixa = (seletor) => document.querySelector(seletor).getBoundingClientRect();
        const atribuicao = caixa('#rodape-atribuicao p:last-child');
        const folga = caixa('.wizard-nav-fixed').top - atribuicao.bottom;
        const acima = caixa('#rodape-atribuicao p').top - caixa('#pericias-content').bottom;
        // Em 1.440 px o passo é mais curto que a tela: a altura mínima da página já separa o texto.
        return { livre: folga >= 0, folgaCurta: folga < 48, semEspacoDuplo: innerWidth > 1000 || acima < 80 };
      }), `${width} px, ${linhas} linha(s)`).toEqual({ livre: true, folgaCurta: true, semEspacoDuplo: true });
    }
  }

  await page.evaluate(() => { location.hash = 'personagens'; });
  await expect(page.locator('#wizard-content')).toHaveCount(0);
  await expect(page.locator('#rodape-atribuicao'), 'fora da criação nada muda').toHaveCSS('padding-bottom', '24px');
  expect(erros).toEqual([]);
});
