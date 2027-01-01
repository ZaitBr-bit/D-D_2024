// ============================================================
// Criador: trocar classe, espécie ou antecedente.
//
// Os popups editam o personagem em construção e só valem quando confirmados.
// Troca com algo a refazer ou a sair mostra o aviso #troca-aviso.
// ============================================================
import { expect, test } from '@playwright/test';
import {
  confirmarPopup, estado, irPara, passoClasse, passoEspecie, preencherAte, preencherSelects,
} from './criador-helpers.mjs';
import { abrirSite, assentar, lerToastErro, passoAtual, personagemEmCriacao, personagemSalvo } from './helpers-regras.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const MAGO = {
  classe: 'Mago', pericias: 2, equip: ['A', 'A'], truques: 3, magias: 6, preparadasMago: 4,
  especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
  iniciado: [{ atributo: 'inteligencia' }],
};
const CLERIGO = {
  classe: 'Clérigo', escolhasClasse: ['Protetor'], pericias: 2, equip: ['A', 'A'], truques: 3, magias: 4,
  especie: 'Anão', antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'],
};
const GUERREIRO = {
  classe: 'Guerreiro', escolhasClasse: ['Arquearia'], pericias: 2, equip: ['A', 'A'],
  especie: 'Anão', antecedente: 'Nobre', escolhaAnt: 'Baralho', bonus: ['Força', 'Carisma'],
};
const BARBARO_PEQUENINO = {
  classe: 'Bárbaro', pericias: 2, equip: ['A', 'A'], especie: 'Pequenino',
  antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
// Escolhas do popup do Humano, sem tamanho.
const HUMANO = { especie: 'Humano', selects: { '#select-pericia-especie': 'Medicina' }, versatil: 'Vigoroso' };

/** Total da carteira em peças de ouro. */
async function ouro(page) {
  return (await personagemEmCriacao(page)).moedas.po;
}

/** Abre o popup do Nobre, faz as escolhas dele e confirma. Devolve o estado de antes do popup. */
async function trocarParaNobre(page) {
  const antes = await estado(page);
  await page.locator('[data-antecedente="Nobre"]').click();
  await page.locator('[data-opcao-ant="Baralho"]').click();
  await preencherSelects(page, '.escolha-talento-antecedente');
  await page.locator('#popup-confirmar-antecedente').click();
  await expect(page.locator('#troca-aviso')).toBeVisible();
  return antes;
}

/** Lista do aviso com o título informado. */
function listaDoAviso(page, titulo) {
  return page.locator('#troca-aviso section').filter({ has: page.getByText(titulo, { exact: true }) });
}

test('trocar Guerreiro por Clérigo mantém a Ordem Divina escolhida no popup', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, GUERREIRO);
  await page.locator('[data-classe="Clérigo"]').click();
  await page.locator('[data-escolha-classe][data-opcao="Protetor"]').click();
  await page.locator('#popup-confirmar-classe').click();
  await expect(listaDoAviso(page, 'Sai do personagem')).toContainText('Estilo de Luta');
  await page.locator('[data-troca-acao="trocar"]').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await page.locator('#btn-next').click();

  await expect.poll(() => passoAtual(page), 'o Próximo foi recusado').toBe(1);
  const p = await personagemEmCriacao(page);
  expect(p.classe).toBe('Clérigo');
  expect(p.escolhas_classe).toEqual({ ordem_divina: ['Protetor'] });
  expect(p.ordem_divina).toBe('Protetor');
  expect(erros).toEqual([]);
});

test('aviso da troca de antecedente: listas, Manter e Trocar', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, MAGO, 5);
  await irPara(page, 2);

  await test.step('o aviso mostra as três listas', async () => {
    const antes = await trocarParaNobre(page);
    await expect(listaDoAviso(page, 'Continua como está')).toContainText('Classe Mago');
    await expect(listaDoAviso(page, 'Você escolhe de novo')).toContainText('Equipamento do antecedente');
    await expect(listaDoAviso(page, 'Sai do personagem')).toContainText('Iniciado em Magia');
    await expect(page.locator('[data-troca-acao="trocar"]')).toHaveText('Trocar para Nobre');
    await expect(page.locator('[data-troca-acao="manter"]')).toHaveText('Manter Sábio');
    const sobra = await page.locator('.sub-modal-overlay .modal-container').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sobra, 'o aviso não pode rolar para o lado').toBeLessThanOrEqual(0);
    await page.locator('[data-troca-acao="manter"]').click();
    await expect(page.locator('#troca-aviso')).toHaveCount(0);
    await expect(page.locator('#modal-overlay')).toBeHidden();
    expect(await estado(page)).toBe(antes);
  });

  await test.step('fechar o aviso volta ao popup; Cancelar desfaz', async () => {
    const antes = await trocarParaNobre(page);
    await page.locator('.sub-modal-overlay [data-fechar-sub]').click();
    await expect(page.locator('#troca-aviso')).toHaveCount(0);
    await expect(page.locator('#popup-confirmar-antecedente')).toBeVisible();
    await page.locator('#modal-acoes').getByText('Cancelar').click();
    expect(await estado(page)).toBe(antes);
  });

  await test.step('Trocar aplica o antecedente novo e mantém o resto', async () => {
    const antes = JSON.parse(await trocarParaNobre(page)).personagem;
    await page.locator('[data-troca-acao="trocar"]').click();
    await expect(page.locator('#modal-overlay')).toBeHidden();
    await expect(page.locator('.selecao-resumo')).toContainText('Nobre');
    const p = await personagemEmCriacao(page);
    expect(p.antecedente).toBe('Nobre');
    expect(p.classe).toBe(antes.classe);
    expect(p.especie).toBe(antes.especie);
    expect(p.atributos_base).toEqual(antes.atributos_base);
    expect(p.atributos, 'sem o bônus do Sábio').toEqual(antes.atributos_base);
    expect(p.grimorio).toHaveLength(6);
    expect(p.talentos).toEqual(['Habilidoso']);
    expect(p.inventario.some((i) => i.origemTipo === 'antecedente')).toBe(false);
  });
  expect(erros).toEqual([]);
});

test('cancelar, × e tocar fora desfazem a escolha marcada no popup', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, CLERIGO);
  const antes = await estado(page);
  const saidas = {
    Cancelar: () => page.locator('#modal-acoes').getByText('Cancelar').click(),
    '×': () => page.locator('#modal-container .modal-fechar').click(),
    'tocar fora': () => page.locator('#modal-overlay').click({ position: { x: 10, y: 10 } }),
  };
  for (const [nome, sair] of Object.entries(saidas)) {
    await page.locator('#btn-alterar-classe').click();
    const taumaturgo = page.locator('[data-escolha-classe][data-opcao="Taumaturgo"]');
    await taumaturgo.click();
    await expect(taumaturgo).toHaveClass(/selecionada/);
    await sair();
    await expect(page.locator('#modal-overlay')).toBeHidden();
    expect(await estado(page), `sair por ${nome}`).toBe(antes);
    expect((await personagemEmCriacao(page)).ordem_divina).toBe('Protetor');
  }
  expect(erros).toEqual([]);
});

test('olhar outra classe e cancelar mantém os dados da classe escolhida', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, GUERREIRO);
  await page.locator('[data-classe="Mago"]').click();
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  await irPara(page, 1);
  await preencherAte(page, GUERREIRO, 3);
  await irPara(page, 4);
  await expect(page.locator('[data-equip-tipo="classe"][data-equip-letra="A"]')).toContainText('Cota de Malha');
  expect(erros).toEqual([]);
});

test('classe trocada sem nada a perder não mostra aviso', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Bárbaro' });
  await passoClasse(page, { classe: 'Monge' });
  await expect(page.locator('#troca-aviso')).toHaveCount(0);
  expect((await personagemEmCriacao(page)).classe).toBe('Monge');
  expect(erros).toEqual([]);
});

test('trocar o instrumento do Bardo muda só o item, não a carteira', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, {
    classe: 'Bardo', pericias: 3, especie: 'Anão', antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'],
  }, 3);
  await irPara(page, 4);
  await page.locator('[data-equip-tipo="classe"][data-equip-letra="A"]').click();
  await expect(page.locator('[data-equip-tipo="classe"][data-equip-letra="A"]')).toHaveClass(/selecionada/);
  const carteira = await ouro(page);
  expect(carteira).toBe(19);
  await page.locator('.inv-item', { hasText: 'Adaga' }).locator('[data-equip-idx]').check();

  for (const instrumento of ['Lira', 'Tambor', 'Violino']) {
    await page.selectOption('#select-instrumento-classe', instrumento);
    await expect(page.locator('#lista-inventario')).toContainText(instrumento);
    expect(await ouro(page), `carteira depois de ${instrumento}`).toBe(carteira);
  }
  const { inventario } = await personagemEmCriacao(page);
  const nomes = inventario.map((i) => i.nome);
  expect(nomes.filter((n) => ['Lira', 'Tambor', 'Violino', 'Instrumento Musical'].includes(n))).toEqual(['Violino']);
  expect(inventario.find((i) => i.nome === 'Adaga').equipado, 'o resto do pacote não muda').toBe(true);
  expect(erros).toEqual([]);
});

test('trocar o jogo do antecedente atualiza o item do pacote sem mexer no dinheiro', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 4);
  await page.locator('.inv-item', { hasText: 'Perfume' }).locator('[data-remover-idx]').click();
  await page.locator('#btn-confirmar-rem-inv').click();
  const carteira = await ouro(page);
  await irPara(page, 2);

  await page.locator('#btn-alterar-antecedente').click();
  await page.locator('[data-opcao-ant="Xadrez de Dragão"]').click();
  await confirmarPopup(page, 'popup-confirmar-antecedente');
  const p = await personagemEmCriacao(page);
  const nomes = p.inventario.filter((i) => i.origemTipo === 'antecedente').map((i) => i.nome);
  expect(nomes.join('|')).toContain('Xadrez de Dragão');
  expect(nomes.join('|')).not.toContain('Baralho');
  expect(nomes, 'item já removido não volta').not.toContain('Perfume');
  expect(p.proficiencias_ferramentas).toEqual(['Xadrez de Dragão']);
  expect(await ouro(page)).toBe(carteira);
  expect(erros).toEqual([]);
});

test('reabrir o popup do antecedente mostra as escolhas já feitas no talento', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 3);
  const antes = await estado(page);
  const { escolhas_talento: { antecedente } } = await personagemEmCriacao(page);
  await irPara(page, 2);
  await page.locator('#btn-alterar-antecedente').click();
  const marcadas = await page.locator('.escolha-talento-antecedente').evaluateAll((els) => els.map((e) => e.value));
  expect(marcadas).toEqual(antecedente);
  await confirmarPopup(page, 'popup-confirmar-antecedente');
  expect(JSON.parse(await estado(page))).toEqual(JSON.parse(antes));
  expect(erros).toEqual([]);
});

test('talento repetido é recusado e o personagem não muda', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, GUERREIRO);
  await irPara(page, 1);
  await passoEspecie(page, {
    especie: 'Humano', selects: { '#select-pericia-especie': 'Arcanismo' }, versatil: 'Alerta',
  });
  await irPara(page, 2);
  const antes = await estado(page);
  await page.locator('[data-antecedente="Criminoso"]').click();
  await page.locator('#popup-confirmar-antecedente').click();
  await expect.poll(() => lerToastErro(page)).toContain('já está selecionado como Versátil');
  expect(await estado(page)).toBe(antes);
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  expect(await estado(page)).toBe(antes);
  expect(erros).toEqual([]);
});

test('ferramenta marcada no antecedente some das opções do talento', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 1);
  await irPara(page, 2);
  await page.locator('[data-antecedente="Artista"]').click();
  const selects = page.locator('.escolha-talento-antecedente');
  for (const [i, nome] of ['Lira', 'Tambor', 'Violino'].entries()) await selects.nth(i).selectOption(nome);
  await page.locator('[data-opcao-ant="Lira"]').click();
  await expect(selects.nth(0), 'a escolha repetida fica vaga').toHaveValue('');
  await expect(page.locator('.escolha-talento-antecedente option[value="Lira"]')).toHaveCount(0);
  await selects.nth(0).selectOption('Flauta');
  await confirmarPopup(page, 'popup-confirmar-antecedente');
  expect((await personagemEmCriacao(page)).escolhas_talento.antecedente).toEqual(['Flauta', 'Tambor', 'Violino']);
  expect(erros).toEqual([]);
});

test('mudar uma escolha da mesma classe avisa do truque que sai', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, { ...CLERIGO, escolhasClasse: ['Taumaturgo'], truques: 4 }, 5);
  const ultimo = (await personagemEmCriacao(page)).magias_conhecidas.at(-1).nome;
  await irPara(page, 0);
  await page.locator('#btn-alterar-classe').click();
  await page.locator('[data-escolha-classe][data-opcao="Protetor"]').click();
  await page.locator('#popup-confirmar-classe').click();
  await expect(listaDoAviso(page, 'Sai do personagem')).toContainText(`Truque ${ultimo}`);
  await expect(page.locator('[data-troca-acao="trocar"]')).toHaveText('Trocar para as novas escolhas');
  await expect(page.locator('[data-troca-acao="manter"]')).toHaveText('Manter as escolhas atuais');
  await page.locator('[data-troca-acao="trocar"]').click();
  const p = await personagemEmCriacao(page);
  expect(p.ordem_divina).toBe('Protetor');
  expect(p.magias_conhecidas).toHaveLength(3);
  expect(erros).toEqual([]);
});

test('trocar de espécie tira o que a antiga deu; cancelar não muda nada', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, GUERREIRO);
  await irPara(page, 1);
  await passoEspecie(page, {
    especie: 'Warforged', selects: { '#select-pericia-especie': 'Acrobacia', '#select-ferramenta-especie': 'Kit de Veneno' },
  });
  const antes = await estado(page);
  await page.locator('#btn-alterar-especie').click();
  await expect(page.locator('#select-pericia-especie')).toHaveValue('Acrobacia');
  await expect(page.locator('#select-ferramenta-especie')).toHaveValue('Kit de Veneno');
  await page.selectOption('#select-pericia-especie', 'Arcanismo');
  await page.locator('#modal-acoes').getByText('Cancelar').click();
  expect(await estado(page)).toBe(antes);

  await page.locator('[data-especie="Kenku"]').click();
  await page.selectOption('#select-kenku-pericia-1', 'Atuação');
  await page.selectOption('#select-kenku-pericia-2', 'Furtividade');
  await page.locator('#popup-confirmar-especie').click();
  await expect(listaDoAviso(page, 'Sai do personagem')).toContainText('Kit de Veneno');
  await page.locator('[data-troca-acao="trocar"]').click();
  const p = await personagemEmCriacao(page);
  expect(p.especie).toBe('Kenku');
  expect(p.pericias_especie).toEqual(['Atuação', 'Furtividade']);
  expect('pericia_especie' in p || 'ferramenta_especie' in p).toBe(false);
  expect(erros).toEqual([]);
});

test('ir ao primeiro passo e voltar ao último não altera o personagem', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, { ...MAGO, bonus: null }, 6);
  await page.locator('#det-historia').fill('Nasceu na torre.');
  await page.locator('#btn-prev').click();
  await expect.poll(() => passoAtual(page)).toBe(5);
  const antes = await estado(page);
  expect(JSON.parse(antes).personagem).toMatchObject({
    nome: 'Mago de Referência', historia_personagem: 'Nasceu na torre.',
  });
  await irPara(page, 0);
  await irPara(page, 2);
  await expect(page.locator('[name="dist-mode"][value="1-1-1"]')).toBeChecked();
  await irPara(page, 6);
  expect(await estado(page)).toBe(antes);
  await expect(page.locator('#det-historia')).toHaveValue('Nasceu na torre.');
  expect(erros).toEqual([]);
});

test('mudar o bônus do antecedente depois dos atributos refaz o total', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 3);
  await irPara(page, 2);
  await page.selectOption('#bonus-1', '');
  await page.selectOption('#bonus-2', 'Carisma');
  await page.selectOption('#bonus-1', 'Força');
  const p = await personagemEmCriacao(page);
  expect(p.bonus_antecedente).toEqual({ carisma: 2, forca: 1 });
  expect(p.atributos.carisma).toBe(p.atributos_base.carisma + 2);
  expect(p.atributos.forca).toBe(p.atributos_base.forca + 1);
  expect(erros).toEqual([]);
});

test('trocar o pacote com o dinheiro já gasto zera a carteira antes de somar o novo', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 4);
  await page.locator('[data-equip-tipo="antecedente"][data-equip-letra="B"]').click();
  await expect(page.locator('[data-equip-tipo="antecedente"][data-equip-letra="B"]')).toHaveClass(/selecionada/);
  await page.locator('#input-moeda-po').fill('5');
  await page.locator('[data-equip-tipo="antecedente"][data-equip-letra="A"]').click();
  await expect(page.locator('[data-equip-tipo="antecedente"][data-equip-letra="A"]')).toHaveClass(/selecionada/);
  expect(await ouro(page)).toBe(29);
  await expect(page.locator('#toast-container')).toContainText('já foi gasta');
  expect(erros).toEqual([]);
});

/** Textos das opções de um select que estão em `nomes`. */
async function ofertadas(select, nomes) {
  const valores = await select.locator('option').evaluateAll((ops) => ops.map((o) => o.value));
  return nomes.filter((n) => valores.includes(n));
}

/** Aplica a troca do aviso aberto e devolve o personagem e as perícias da classe que restaram. */
async function trocarELer(page) {
  await expect(page.locator('#troca-aviso')).toBeVisible();
  await page.locator('[data-troca-acao="trocar"]').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  const { personagem, escolhas } = JSON.parse(await estado(page));
  return { p: personagem, daClasse: escolhas.pericias_classe_sel };
}

/** Marca em Atributos as perícias da classe informadas. */
async function marcarPericias(page, nomes) {
  for (const nome of nomes) await page.locator(`#pericias-content [data-pericia="${nome}"]`).click();
}

test('Habilidoso do Nobre só oferece ao Clérigo o que a troca mantém', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, CLERIGO, 2);
  await irPara(page, 3);
  await page.locator('#btn-dist-sugerida').click();
  await marcarPericias(page, ['História', 'Persuasão']);
  await irPara(page, 2);
  await page.locator('[data-antecedente="Nobre"]').click();
  await page.locator('[data-opcao-ant="Baralho"]').click();
  const caixas = page.locator('.escolha-talento-antecedente');
  const livres = ['Intuição', 'Medicina', 'Religião'];
  expect(await ofertadas(caixas.nth(0), livres)).toEqual(livres);
  await caixas.nth(0).selectOption('Intuição');
  expect(await ofertadas(caixas.nth(1), livres), 'a classe precisa das duas que restam').toEqual([]);
  await caixas.nth(1).selectOption('Acrobacia');
  await caixas.nth(2).selectOption('Arcanismo');
  await page.locator('#popup-confirmar-antecedente').click();
  const { p, daClasse } = await trocarELer(page);
  expect(p.escolhas_talento.antecedente).toEqual(['Intuição', 'Acrobacia', 'Arcanismo']);
  expect(daClasse).toEqual([]);
  expect(erros).toEqual([]);
});

test('Memória Kenku: a escolha do popup vence a da classe e não a deixa sem opções', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, { ...CLERIGO, antecedente: 'Nobre', escolhaAnt: 'Baralho', bonus: ['Força', 'Carisma'] }, 2);
  await irPara(page, 3);
  await page.locator('#btn-dist-sugerida').click();
  await marcarPericias(page, ['Intuição', 'Religião']);
  await irPara(page, 1);
  await page.locator('[data-especie="Kenku"]').click();
  const [primeira, segunda] = [page.locator('#select-kenku-pericia-1'), page.locator('#select-kenku-pericia-2')];
  await primeira.selectOption('Intuição');
  expect(await ofertadas(segunda, ['Intuição', 'Medicina', 'Religião', 'Percepção'])).toEqual(['Percepção']);
  await primeira.selectOption('Percepção');
  expect(await ofertadas(segunda, ['Medicina', 'Religião']), 'a caixa se refaz').toEqual(['Medicina', 'Religião']);
  await primeira.selectOption('Intuição');
  await segunda.selectOption('Percepção');
  await page.locator('#popup-confirmar-especie').click();
  const { p, daClasse } = await trocarELer(page);
  expect(p.pericias_especie).toEqual(['Intuição', 'Percepção']);
  expect(daClasse).toEqual(['Religião']);
  expect(erros).toEqual([]);
});

test('trocar o talento do Versátil com escolhas mostra o aviso', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  const humano = { ...BARBARO_PEQUENINO, ...HUMANO, versatil: 'Habilidoso' };
  await preencherAte(page, humano, 1);
  const antes = await estado(page);
  const trocarTalento = async () => {
    await page.locator('#btn-alterar-especie').click();
    await page.locator('#versatil-talento-lista .opcao-card[data-opcao="Vigoroso"] .opcao-check').click();
    await page.locator('#popup-confirmar-especie').click();
    await expect(listaDoAviso(page, 'Sai do personagem').locator('li')).toHaveText(['Talento Habilidoso']);
  };
  await trocarTalento();
  await page.locator('[data-troca-acao="manter"]').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect(await estado(page)).toBe(antes);

  await trocarTalento();
  await page.locator('[data-troca-acao="trocar"]').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  const p = await personagemEmCriacao(page);
  expect(p.talento_versatil).toBe('Vigoroso');
  expect(p.escolhas_talento?.versatil).toBeUndefined();
  expect(erros).toEqual([]);
});

for (const recarregar of [false, true]) {
  test(`Pequenino com Detalhes visitado vira Humano Médio${recarregar ? ', com o rascunho restaurado' : ''}`, async ({ context }) => {
    const { page, erros } = await abrirSite(context, '#criar');
    await preencherAte(page, BARBARO_PEQUENINO, 6);
    expect((await personagemEmCriacao(page)).tamanho).toBe('Pequeno');
    await irPara(page, 1);
    await passoEspecie(page, { ...BARBARO_PEQUENINO, ...HUMANO });
    if (recarregar) {
      // Maior que a espera de 200 ms de aoMudarCriacao.
      await page.waitForTimeout(300);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#btn-rascunho-continuar').click();
      await expect(page.locator('#criador-falta')).toHaveText(/^(Falta|Tudo certo)/);
    }
    // Da trilha direto para Criar Personagem, sem tocar em nada de Detalhes.
    await page.locator('.wizard-step[data-step="6"]').click();
    await page.locator('#btn-finalizar').click();
    await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#ficha\//);
    expect(await personagemSalvo(page)).toMatchObject({ especie: 'Humano', tamanho: 'Médio' });
    expect(erros).toEqual([]);
  });
}

test('Humano: Hábil e Habilidoso do Versátil dividem as opções da classe', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, { ...CLERIGO, antecedente: 'Nobre', escolhaAnt: 'Baralho', bonus: ['Força', 'Carisma'] }, 2);
  await irPara(page, 1);
  await page.locator('[data-especie="Humano"]').click();
  await page.locator('#versatil-talento-lista .opcao-card[data-opcao="Habilidoso"] .opcao-check').click();
  const habil = page.locator('#select-pericia-especie');
  const caixas = page.locator('.escolha-talento-versatil');
  await expect(caixas).toHaveCount(3);
  const livres = ['Intuição', 'Medicina', 'Religião'];
  await caixas.nth(0).selectOption('Medicina');
  expect(await ofertadas(habil, livres), 'o talento tomou a vaga').toEqual([]);
  const habilidoso = page.locator('#versatil-talento-lista .opcao-card[data-opcao="Habilidoso"] .opcao-check');
  await habilidoso.click();
  await expect(caixas).toHaveCount(0);
  expect(await ofertadas(habil, livres), 'sem o talento, a vaga volta').toEqual(livres);
  await habilidoso.click();
  await expect(caixas).toHaveCount(3);
  await habil.selectOption('Religião');
  expect(await ofertadas(caixas.nth(0), livres), 'a Hábil tomou a vaga').toEqual([]);
  await habil.selectOption('Percepção');
  expect(await ofertadas(caixas.nth(0), livres)).toEqual(livres);
  expect(erros).toEqual([]);
});

test('Hábil e Habilidoso do Versátil não repetem perícia', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, CLERIGO);
  await irPara(page, 1);
  await page.locator('[data-especie="Humano"]').click();
  const habil = page.locator('#select-pericia-especie');
  await habil.selectOption('Arcanismo');
  await page.locator('#versatil-talento-lista .opcao-card[data-opcao="Habilidoso"] .opcao-check').click();
  const caixas = page.locator('.escolha-talento-versatil');
  await expect(caixas).toHaveCount(3);
  for (let i = 0; i < 3; i++) expect(await ofertadas(caixas.nth(i), ['Arcanismo', 'Acrobacia'])).toEqual(['Acrobacia']);
  await caixas.nth(0).selectOption('Acrobacia');
  expect(await ofertadas(habil, ['Arcanismo', 'Acrobacia'])).toEqual(['Arcanismo']);
  await caixas.nth(1).selectOption('Atletismo');
  await caixas.nth(2).selectOption('Furtividade');
  await confirmarPopup(page, 'popup-confirmar-especie');
  const p = await personagemEmCriacao(page);
  expect([p.pericia_especie, ...p.escolhas_talento.versatil]).toEqual(['Arcanismo', 'Acrobacia', 'Atletismo', 'Furtividade']);
  expect(erros).toEqual([]);
});

test('antecedente que concede a perícia da Hábil avisa e pede outra na espécie', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, CLERIGO);
  await irPara(page, 1);
  await passoEspecie(page, { ...HUMANO, selects: { '#select-pericia-especie': 'Arcanismo' } });
  await irPara(page, 2);
  const antes = await estado(page);
  await page.locator('[data-antecedente="Sábio"]').click();
  await page.locator('#popup-confirmar-antecedente').click();
  await expect(page.locator('#troca-aviso .info-box.warning'))
    .toHaveText('Arcanismo já vem do antecedente: escolha outra em Hábil.');
  await expect(listaDoAviso(page, 'Você escolhe de novo')).toContainText('Hábil');
  // Primeira escolha de antecedente: o aviso não fala em trocar nem em manter.
  await expect(page.locator('[data-troca-acao="trocar"]')).toHaveText('Escolher Sábio');
  await expect(page.locator('[data-troca-acao="manter"]')).toHaveText('Cancelar');
  await page.locator('[data-troca-acao="manter"]').click();
  expect(await estado(page), 'cancelar desfaz').toBe(antes);

  await page.locator('[data-antecedente="Sábio"]').click();
  await confirmarPopup(page, 'popup-confirmar-antecedente', { trocar: true });
  expect((await personagemEmCriacao(page)).pericia_especie).toBeUndefined();
  await irPara(page, 1);
  await expect(page.locator('#app-content')).toContainText(/Falta.*Hábil/);
  await page.locator('[data-especie="Humano"]').click();
  const habil = page.locator('#select-pericia-especie');
  expect(await ofertadas(habil, ['Arcanismo', 'História', 'Natureza'])).toEqual(['Natureza']);
  await habil.selectOption('Natureza');
  await confirmarPopup(page, 'popup-confirmar-especie');
  expect(await personagemEmCriacao(page)).toMatchObject({ pericia_especie: 'Natureza', antecedente: 'Sábio' });
  expect(erros).toEqual([]);
});

test('outro modal aberto durante a carga da classe: o popup dela não abre por cima', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, CLERIGO);
  const antes = await estado(page);
  let liberar;
  const espera = new Promise((ok) => { liberar = ok; });
  await page.route('**/classes/druida.json', async (rota) => { await espera; await rota.continue(); });
  await page.locator('[data-classe="Druida"]').click();
  await page.evaluate(async () => {
    const { abrirModal } = await import(new URL('./js/utils.js', location.href).href);
    abrirModal('Outro', '<p>outro modal</p>');
  });
  const carga = page.waitForResponse('**/classes/druida.json');
  liberar();
  await (await carga).finished();
  await assentar(page);
  await expect(page.locator('.sub-modal-overlay')).toHaveCount(0);
  await page.locator('#modal-container .modal-fechar').click();
  expect(await estado(page)).toBe(antes);

  await page.locator('[data-classe="Mago"]').click();
  await expect(page.locator('#popup-confirmar-classe')).toHaveText('Selecionar Mago');
  expect(erros).toEqual([]);
});

test('sair da criação pelo navegador fecha o popup e a criação nova começa limpa', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#home');
  await page.evaluate(() => { location.hash = '#criar'; });
  await page.locator('[data-classe="Clérigo"]').click();
  await page.locator('[data-escolha-classe][data-opcao="Protetor"]').click();
  await page.goBack();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await page.goForward();
  await expect(page.locator('[data-classe="Clérigo"]')).toBeVisible();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect((await personagemEmCriacao(page)).escolhas_classe?.ordem_divina).toBeUndefined();
  await passoClasse(page, CLERIGO);
  expect((await personagemEmCriacao(page)).ordem_divina).toBe('Protetor');
  expect(erros).toEqual([]);
});

test('criador redesenhado com popup aberto descarta a edição antiga', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await page.locator('[data-classe="Clérigo"]').click();
  await page.locator('[data-escolha-classe][data-opcao="Protetor"]').click();
  await page.evaluate(async () => {
    const { renderCreator } = await import(new URL('./js/pages/creator.js', location.href).href);
    await renderCreator(document.getElementById('app-content'));
  });
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect((await personagemEmCriacao(page)).escolhas_classe?.ordem_divina).toBeUndefined();
  await passoClasse(page, CLERIGO);
  expect(erros).toEqual([]);
});

test('sem os dados da classe nova, a troca não acontece', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, GUERREIRO);
  const antes = await estado(page);
  await page.route('**/classes/monge.json', (rota) => rota.abort());
  await page.locator('[data-classe="Monge"]').click();
  await expect.poll(() => lerToastErro(page)).toContain('Não foi possível carregar essa classe');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect(await estado(page)).toBe(antes);
  // A falha de rede provocada aqui é o único erro esperado no console.
  expect(erros.filter((e) => !/monge\.json|ERR_FAILED/.test(e))).toEqual([]);
});

test('Sentidos Aguçados oferece perícia nova quando só sobravam as já concedidas', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, { classe: 'Guardião' });
  await irPara(page, 1);
  await passoEspecie(page, { especie: 'Anão' });
  await irPara(page, 2);
  await page.locator('[data-antecedente="Escriba"]').click();
  for (const [i, pericia] of ['Atletismo', 'Furtividade', 'Natureza'].entries()) {
    await page.locator('.escolha-talento-antecedente').nth(i).selectOption(pericia);
  }
  await confirmarPopup(page, 'popup-confirmar-antecedente');

  await irPara(page, 1);
  await page.locator('[data-especie="Elfo"]').click();
  const opcoes = page.locator('#select-pericia-especie option');
  await expect.poll(() => opcoes.evaluateAll((els) => els.map((o) => o.value).filter(Boolean)))
    .toEqual(['Intuição', 'Sobrevivência']);
  await page.locator('[data-traco-escolha]').first().click();
  await page.selectOption('#select-pericia-especie', 'Intuição');
  await page.locator('#popup-confirmar-especie').click();
  await expect(listaDoAviso(page, 'Você escolhe de novo')).toContainText('Talento Habilidoso');
  await page.locator('[data-troca-acao="trocar"]').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  const p = await personagemEmCriacao(page);
  expect(p.pericia_especie).toBe('Intuição');
  expect(p.escolhas_talento.antecedente).toEqual([]);
  expect(erros).toEqual([]);
});
