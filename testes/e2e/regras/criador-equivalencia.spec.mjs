// ============================================================
// Criador: o personagem salvo é igual ao de referência, e o que trocou
// de classe, espécie ou antecedente é igual ao criado direto.
//
// Sem trocas: percorre a criação com as 13 classes, sem voltar e sem trocar nada, com
// escolhas fixas, e compara o personagem gravado com
// testes/regras/dados-esperados/criacao-sem-troca.json (comportamento
// anterior à entrega 1 do novo fluxo de criação).
// Com trocas: cada troca conclui pela tela e é comparada com uma criação
// direta que termina com as mesmas escolhas.
//
// Gravar a referência de novo: GRAVAR_REFERENCIA=1 com --workers=1.
// ============================================================
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  abrirAba, PASSOS, irPara, passoAntecedente, passoClasse, passoEspecie, preencherAte,
} from './criador-helpers.mjs';
import { abrirSite, assentar, passoAtual, personagemEmCriacao, personagemSalvo } from './helpers-regras.mjs';

const REFERENCIA = resolve(dirname(fileURLToPath(import.meta.url)),
  '..', '..', 'regras', 'dados-esperados', 'criacao-sem-troca.json');
const GRAVAR = process.env.GRAVAR_REFERENCIA === '1';

// Escolhas de cada criação. O que não está aqui (perícias, magias, idiomas, escolhas
// de talento) é sempre a primeira opção livre da tela, na quantidade indicada.
const CRIACOES = [
  { classe: 'Bárbaro', pericias: 2, equip: ['A', 'A'], especie: 'Orc',
    antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'] },
  { classe: 'Bardo', pericias: 3, equip: ['A', 'B'], instrumento: 'Lira', truques: 2, magias: 4,
    especie: 'Humano', periciaEspecie: ['Natureza'], versatil: 'Iniciado em Magia',
    antecedente: 'Artista', escolhaAnt: 'Tambor', bonus: ['Carisma', 'Destreza'],
    iniciado: [{ lista: 'Druida', atributo: 'sabedoria' }] },
  { classe: 'Bruxo', pericias: 2, equip: ['B', 'A'], truques: 2, magias: 2,
    especie: 'Tiferino', traco: 'Abissal', antecedente: 'Charlatão', bonus: ['Carisma', 'Constituição'] },
  { classe: 'Clérigo', escolhasClasse: ['Protetor'], pericias: 2, equip: ['A', 'A'], truques: 3, magias: 4,
    especie: 'Anão', antecedente: 'Acólito', bonus: ['Sabedoria', 'Carisma'],
    iniciado: [{ atributo: 'sabedoria' }] },
  { classe: 'Druida', escolhasClasse: ['Xamã'], pericias: 2, equip: ['A', 'A'], truques: 3, magias: 4,
    especie: 'Elfo', traco: 'Alto Elfo', periciaEspecie: ['Percepção'],
    antecedente: 'Guia', bonus: ['Sabedoria', 'Constituição'], iniciado: [{ atributo: 'sabedoria' }] },
  { classe: 'Feiticeiro', pericias: 2, equip: ['A', 'B'], truques: 4, magias: 2,
    especie: 'Draconato', traco: 'Azul', antecedente: 'Nobre', escolhaAnt: 'Xadrez de Dragão', bonus: null },
  { classe: 'Guardião', pericias: 3, equip: ['A', 'A'], truques: 0, magias: 2,
    especie: 'Pequenino', antecedente: 'Andarilho', bonus: ['Destreza', 'Sabedoria'] },
  { classe: 'Guerreiro', escolhasClasse: ['Arquearia'], pericias: 2, equip: ['B', 'A'],
    especie: 'Golias', traco: 'Resistência da Pedra (Gigante da Pedra)',
    antecedente: 'Artesão', escolhaAnt: 'Ferramentas de Ferreiro', bonus: ['Força', 'Destreza'] },
  { classe: 'Ladino', escolhasClasse: ['Furtividade', 'Percepção'], pericias: 4, equip: ['A', 'B'],
    especie: 'Kenku', periciaEspecie: ['Acrobacia', 'Atuação'],
    antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'] },
  { classe: 'Mago', pericias: 2, equip: ['A', 'A'], truques: 3, magias: 6, preparadasMago: 4,
    especie: 'Gnomo', traco: 'Gnomo do Bosque', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
    iniciado: [{ atributo: 'inteligencia' }] },
  { classe: 'Monge', pericias: 2, equip: ['A', 'A'],
    especie: 'Humano', periciaEspecie: ['Natureza'], versatil: 'Habilidoso',
    antecedente: 'Eremita', bonus: ['Sabedoria', 'Constituição'] },
  { classe: 'Paladino', pericias: 2, equip: ['A', 'B'], truques: 0, magias: 2,
    especie: 'Renascido', traco: 'Necrótico', periciaEspecie: ['Arcanismo'],
    antecedente: 'Guarda', escolhaAnt: 'Conjunto de Dados', bonus: ['Força', 'Sabedoria'] },
  { classe: 'Artífice', escolhasClasse: ['Ferramentas de Ferreiro'], pericias: 2, equip: ['A', 'A'],
    truques: 2, magias: 2, especie: 'Warforged',
    periciaEspecie: ['Acrobacia'], ferramentaEspecie: 'Kit de Veneno',
    antecedente: 'Escriba', bonus: ['Inteligência', 'Destreza'] },
];

/**
 * Cria o personagem do primeiro ao último passo e devolve o que foi salvo.
 * Guia-se pelo data-step ativo: o passo Magias pode não existir para quem não tem magia.
 */
async function criar(page, c) {
  const visitados = [];
  for (let passo = await passoAtual(page); ; passo = await passoAtual(page)) {
    visitados.push(passo);
    await PASSOS[passo](page, c);
    if (passo === PASSOS.length - 1) break;
    await page.locator('#btn-next').click();
    await expect.poll(() => passoAtual(page), `o passo ${passo} deveria avançar`).toBeGreaterThan(passo);
    await assentar(page);
  }
  const semMagias = PASSOS.map((_, i) => i).filter((i) => i !== 5 || visitados.includes(5));
  expect(visitados, 'nenhum passo além de Magias pode ser pulado').toEqual(semMagias);
  return concluir(page);
}

/** Toca em Criar Personagem e devolve o que foi salvo. */
async function concluir(page) {
  // Abrir a ficha migra e regrava o personagem: sem a navegação, lê-se o que o criador salvou.
  await page.evaluate(() => { window.navegar = (rota) => { window.__rotaFinal = rota; }; });
  await page.locator('#btn-finalizar').click();
  await expect.poll(() => page.evaluate(() => window.__rotaFinal)).toMatch(/^ficha\//);
  return personagemSalvo(page);
}

/** Tira do personagem o que muda a cada criação (id e datas). */
function comparavel(personagem) {
  const { id, criado_em, atualizado_em, ...resto } = structuredClone(personagem);
  return resto;
}

/** Lê a referência gravada; devolve um objeto vazio quando o arquivo não existe. */
function lerReferencia() {
  return existsSync(REFERENCIA) ? JSON.parse(readFileSync(REFERENCIA, 'utf-8')) : {};
}

for (const c of CRIACOES) {
  test(`criador sem trocas: ${c.classe} sai igual à referência`, async ({ context }) => {
    const { page, erros } = await abrirSite(context, '#criar');
    const criado = comparavel(await criar(page, c));
    expect(criado.classe).toBe(c.classe);
    expect(erros, erros.join('; ')).toEqual([]);

    if (GRAVAR) {
      mkdirSync(dirname(REFERENCIA), { recursive: true });
      const tudo = { ...lerReferencia(), [c.classe]: criado };
      writeFileSync(REFERENCIA, `${JSON.stringify(tudo, null, 1)}\n`);
      return;
    }
    const esperado = lerReferencia()[c.classe];
    expect(esperado, `falta a referência de ${c.classe} em ${REFERENCIA}`).toBeTruthy();
    expect(criado).toEqual(esperado);
  });
}

// ---------- Com trocas ----------

const INICIADO_MAGO = { atributo: 'inteligencia', truques: ['Amigos', 'Mensagem'], magia: 'Alarme' };
const INICIADO_DRUIDA = { lista: 'Druida', atributo: 'sabedoria', truques: ['Orientação', 'Resistência'], magia: 'Bom Fruto' };

// As escolhas são todas pelo nome: a primeira opção livre depende da ordem em que os passos foram feitos.
const MAGO = {
  classe: 'Mago', especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
  atributos: [8, 12, 13, 15, 14, 10], pericias: ['Intuição', 'Religião'], equip: ['A', 'A'],
  truques: ['Bolha Ácida', 'Raio de Fogo', 'Trovão'],
  grimorio: ['Armadura Arcana', 'Detectar Magia', 'Escudo Arcano', 'Graxa', 'Identificar', 'Sono'],
  preparadas: ['Armadura Arcana', 'Escudo Arcano', 'Graxa', 'Sono'],
  iniciado: [INICIADO_MAGO], idiomas: ['Élfico', 'Gnômico'],
};
const GUERREIRO = {
  classe: 'Guerreiro', escolhasClasse: ['Arquearia'], especie: 'Anão', antecedente: 'Sábio',
  bonus: ['Inteligência', 'Constituição'], atributos: MAGO.atributos, pericias: ['Intuição', 'Acrobacia'],
  equip: ['A', 'A'], iniciado: [INICIADO_MAGO], idiomas: MAGO.idiomas,
};
// Luz é truque do Aasimar: escolhida pelo Mago Humano, precisa sair na troca.
const MAGO_HUMANO = {
  ...MAGO, especie: 'Humano', periciaEspecie: ['Medicina'], versatil: 'Iniciado em Magia',
  truques: ['Bolha Ácida', 'Raio de Fogo', 'Luz'], iniciado: [INICIADO_MAGO, INICIADO_DRUIDA], tamanho: 'Pequeno',
};
const MAGO_AASIMAR = { ...MAGO, especie: 'Aasimar', tamanho: 'Pequeno' };
// Sem `tamanho`: o Pequenino é sempre Pequeno e o Humano fica com o padrão de Detalhes.
const MAGO_PEQUENINO = { ...MAGO, especie: 'Pequenino' };
const MAGO_HUMANO_PADRAO = { ...MAGO_HUMANO, truques: MAGO.truques, tamanho: undefined };
const MAGO_NOBRE = {
  ...MAGO, antecedente: 'Nobre', escolhaAnt: 'Xadrez de Dragão', talento: ['Furtividade', 'Medicina', 'Percepção'],
  bonus: ['Inteligência', 'Carisma'], equip: ['A', 'B'], iniciado: [],
};

// Na troca de classe o pacote do antecedente fica, e o da classe entra depois dele no inventário.
const ANTECEDENTE_PRIMEIRO = { pacotes: ['antecedente', 'classe'] };
// [passo da troca, escolhas antes, escolhas depois, a troca mostra o aviso]
const TROCAS = [
  [0, GUERREIRO, { ...MAGO, ...ANTECEDENTE_PRIMEIRO }, true],
  [0, MAGO, { ...GUERREIRO, ...ANTECEDENTE_PRIMEIRO }, true],
  [1, MAGO_HUMANO, MAGO_AASIMAR, true],
  // O Aasimar não escolhe nada que se perca.
  [1, MAGO_AASIMAR, { ...MAGO_HUMANO, truques: MAGO.truques }, false],
  [1, MAGO_PEQUENINO, MAGO_HUMANO_PADRAO, false],
  [2, MAGO, MAGO_NOBRE, true], [2, MAGO_NOBRE, MAGO, true],
];

/** Clica em `alvo` dentro do card se ele ainda não está escolhido, e espera a classe `marca` nele. */
async function marcar(card, { alvo, marca = /selecionada/ } = {}) {
  if (marca.test(await card.getAttribute('class'))) return;
  await (alvo ? card.locator(alvo) : card).click();
  await expect(card).toHaveClass(marca);
}

/** Atributos do Conjunto Padrão, na ordem da ficha, e perícias da classe. */
async function completarAtributos(page, c) {
  for (const [i, campo] of ['forca', 'destreza', 'constituicao', 'inteligencia', 'sabedoria', 'carisma'].entries()) {
    await page.selectOption(`[data-attr-key="${campo}"]`, { label: String(c.atributos[i]) });
  }
  for (const nome of c.pericias) {
    await marcar(page.locator(`#pericias-content [data-pericia="${nome}"]`), { alvo: '.opcao-check' });
  }
}

/** Pacotes de equipamento, na ordem de `c.pacotes`; `c.equip` traz a letra da classe e a do antecedente. */
async function completarEquipamento(page, c) {
  for (const tipo of c.pacotes || ['classe', 'antecedente']) {
    const letra = c.equip[tipo === 'classe' ? 0 : 1];
    await marcar(page.locator(`[data-equip-tipo="${tipo}"][data-equip-letra="${letra}"]`));
  }
}

/** Truques, grimório e preparadas do Mago, e cada instância do Iniciado em Magia. */
async function completarMagias(page, c) {
  const daClasse = async (nomes) => {
    for (const nome of nomes) {
      await marcar(page.locator(`#magias-lista [data-magia-nome="${nome}"]`), { alvo: '[data-creator-check]' });
      await assentar(page);
    }
  };
  if (c.truques) {
    await abrirAba(page, 'truques');
    await daClasse(c.truques);
    await abrirAba(page, 'grimorio');
    await daClasse(c.grimorio);
    await abrirAba(page, 'preparadas');
    for (const nome of c.preparadas) {
      await marcar(page.locator(`[data-mago-preparada="${nome}"]`), { alvo: '[data-creator-check]' });
    }
  }
  for (const [i, im] of c.iniciado.entries()) {
    const magia = (nome) => page.locator(`#im-lista-magias-${i} [data-im-magia="${nome}"]`);
    await abrirAba(page, `talento-${i}`);
    if (im.lista) await page.locator(`#im-lista-${i} input[value="${im.lista}"]`).check();
    await page.locator(`#im-atributo-${i} input[value="${im.atributo}"]`).check();
    for (const nome of im.truques) await marcar(magia(nome), { alvo: '[data-im-check]' });
    await page.locator(`#tabs-im-${i} [data-im-tab="c1"]`).click();
    await marcar(magia(im.magia), { alvo: '[data-im-check]' });
  }
}

/** Nome, idiomas e, quando a espécie deixa escolher, o tamanho. */
async function completarDetalhes(page, c) {
  await page.locator('#det-nome').fill('Personagem Comparado');
  for (const idioma of c.idiomas) await page.locator(`[data-idioma="${idioma}"]`).check();
  if (c.tamanho) await page.locator(`[name="det-tamanho"][value="${c.tamanho}"]`).check();
}

/** Preenche os três passos de popup ainda vazios e completa os seguintes com o que falta de `c`. */
async function completar(page, c) {
  const passos = [passoClasse, passoEspecie, passoAntecedente,
    completarAtributos, completarEquipamento, completarMagias, completarDetalhes];
  const feito = await personagemEmCriacao(page);
  for (const [i, campo] of ['classe', 'especie', 'antecedente'].entries()) {
    if (feito[campo]) passos[i] = async () => {};
  }
  for (const [passo, preencher] of passos.entries()) {
    if (!await page.locator(`.wizard-step[data-step="${passo}"]`).count()) continue;
    await irPara(page, passo);
    await preencher(page, c);
  }
}

for (const [passo, antes, depois, trocar] of TROCAS) {
  const campo = ['classe', 'especie', 'antecedente'][passo];
  test(`trocar ${antes[campo]} por ${depois[campo]} e concluir sai igual a criar direto`, async ({ browser }) => {
    test.setTimeout(180_000);
    /** Conclui uma criação em contexto próprio; com `troca`, passa antes pelas escolhas de `antes`. */
    const criarAte = async (troca) => {
      const context = await browser.newContext({ serviceWorkers: 'block' });
      const { page, erros } = await abrirSite(context, '#criar');
      if (troca) {
        await completar(page, antes);
        await irPara(page, passo);
        await [passoClasse, passoEspecie, passoAntecedente][passo](page, depois, { trocar });
      }
      await completar(page, depois);
      const salvo = comparavel(await concluir(page));
      expect(erros, erros.join('; ')).toEqual([]);
      await context.close();
      return salvo;
    };
    const direto = await criarAte(false);
    expect(direto).toMatchObject({ classe: depois.classe, especie: depois.especie, antecedente: depois.antecedente });
    expect(await criarAte(true)).toEqual(direto);
  });
}

test('ir ao primeiro passo e voltar ao último antes de concluir sai igual à referência', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  const mago = CRIACOES.find((c) => c.classe === 'Mago');
  await preencherAte(page, mago, PASSOS.length - 1);
  await irPara(page, 0);
  await irPara(page, PASSOS.length - 1);
  expect(comparavel(await concluir(page))).toEqual(lerReferencia().Mago);
  expect(erros, erros.join('; ')).toEqual([]);
});
