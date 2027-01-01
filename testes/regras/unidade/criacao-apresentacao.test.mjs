// ============================================================
// Textos e marcas dos primeiros passos da criação
// (site/js/regras-criacao-apresentacao.js) e os exemplos de perícia do livro.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { modulosApp, RAIZ } from './harness.mjs';
import { ANTECEDENTES, BASE, CLASSES } from './criacao-estados.mjs';

const { db, dadosClasses } = await modulosApp();
const { antecedenteBomPara, origemDasPericias } = await import(
  pathToFileURL(resolve(RAIZ, 'site/js/regras-criacao-apresentacao.js')).href
);

/** Nomes dos antecedentes marcados como bons para a classe, em ordem alfabética. */
function bonsPara(classe) {
  return ANTECEDENTES.filter((a) => antecedenteBomPara(a, BASE.classes[classe]))
    .map((a) => a.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Estado mínimo da criação para as frases de origem. */
function estado(personagem, periciasAntecedente) {
  return { personagem, escolhas: { pericias_antecedente: periciasAntecedente } };
}

test('atributo primário único: basta o antecedente listar o atributo', () => {
  assert.deepEqual(bonsPara('Mago'),
    ['Acólito', 'Artesão', 'Criminoso', 'Escriba', 'Guarda', 'Mercador', 'Nobre', 'Sábio']);
});

test('"A e B" exige os dois atributos', () => {
  assert.deepEqual(bonsPara('Monge'), ['Andarilho', 'Escriba', 'Guia', 'Marinheiro']);
  assert.deepEqual(bonsPara('Paladino'), ['Artista', 'Nobre']);
});

test('"A ou B" aceita qualquer um dos dois', () => {
  const fora = ['Acólito', 'Eremita', 'Mercador', 'Sábio'];
  assert.deepEqual(bonsPara('Guerreiro'),
    ANTECEDENTES.map((a) => a.nome).filter((n) => !fora.includes(n)).sort((a, b) => a.localeCompare(b, 'pt-BR')));
});

test('toda classe tem antecedente marcado e nenhuma marca todos', () => {
  assert.equal(ANTECEDENTES.length, 16);
  for (const classe of CLASSES) {
    const total = bonsPara(classe).length;
    assert.ok(total > 0 && total < ANTECEDENTES.length, `${classe}: ${total}`);
  }
});

test('sem antecedente ou sem classe nada é marcado', () => {
  assert.equal(antecedenteBomPara(null, BASE.classes.Mago), false);
  assert.equal(antecedenteBomPara(ANTECEDENTES[0], undefined), false);
});

test('uma frase por fonte: antecedente, espécie e talento, sem a ferramenta do Habilidoso', () => {
  const sabio = ANTECEDENTES.find((a) => a.nome === 'Sábio').pericias.split(',').map((x) => x.trim());
  const frases = origemDasPericias(estado({
    antecedente: 'Sábio', especie: 'Humano', pericia_especie: 'Natureza', talento_versatil: 'Habilidoso',
    escolhas_talento: { versatil: ['Acrobacia', 'Kit de Veneno'] },
  }, sabio), BASE);
  assert.deepEqual(frases, [
    'Arcanismo e História já vêm do Sábio.',
    'Natureza já vem de Hábil.',
    'Acrobacia já vem do talento Habilidoso.',
  ]);
});

test('Kenku: as duas perícias do traço saem numa frase', () => {
  const frases = origemDasPericias(estado({ especie: 'Kenku', pericias_especie: ['Furtividade', 'Percepção'] }), BASE);
  assert.deepEqual(frases, ['Furtividade e Percepção já vêm de Memória Kenku.']);
});

test('mesmo talento nos dois contextos vira uma frase, com vírgula antes do "e"', () => {
  const frases = origemDasPericias(estado({
    talento_antecedente: 'Habilidoso', talento_versatil: 'Habilidoso',
    escolhas_talento: { antecedente: ['Atletismo', 'Furtividade'], versatil: ['Medicina'] },
  }), BASE);
  assert.deepEqual(frases, ['Atletismo, Furtividade e Medicina já vêm do talento Habilidoso.']);
});

test('fonte sem perícia não gera frase', () => {
  assert.deepEqual(origemDasPericias(estado({ especie: 'Anão' }), BASE), []);
  assert.deepEqual(origemDasPericias(estado({
    especie: 'Humano', talento_versatil: 'Artifista',
    escolhas_talento: { versatil: ['Ferramentas de Ferreiro'] },
  }, []), BASE), []);
});

test('exemplos de perícia: falha de rede devolve {} e a chamada seguinte carrega', async () => {
  const fetchOriginal = globalThis.fetch;
  const erroOriginal = console.error;
  globalThis.fetch = async () => { throw new Error('sem rede'); };
  console.error = () => {};
  try {
    assert.deepEqual(await db.getExemplosPericias(), {});
  } finally {
    globalThis.fetch = fetchOriginal;
    console.error = erroOriginal;
  }

  const exemplos = await db.getExemplosPericias();
  assert.deepEqual(Object.keys(exemplos).sort(), dadosClasses.PERICIAS.map((p) => p.nome).sort());
  assert.equal(exemplos.Arcanismo.atributo, 'Inteligência');
  assert.match(exemplos.Arcanismo.exemplos, /magias/);
});
