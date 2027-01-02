// ============================================================
// Textos e marcas dos primeiros passos da criação
// (site/js/regras-criacao-apresentacao.js) e os exemplos de perícia do livro.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { modulosApp, RAIZ } from './harness.mjs';
import { ANTECEDENTES, BASE, CLASSES, catalogoDe, estadoCompleto } from './criacao-estados.mjs';

const { db, dadosClasses } = await modulosApp();
const {
  abasDeMagias, antecedenteBomPara, avisoArmadura, linhaDoPersonagem, origemDasPericias, pvInicial, resumoDoPersonagem,
  textoDasMoedas,
} = await import(pathToFileURL(resolve(RAIZ, 'site/js/regras-criacao-apresentacao.js')).href);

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

test('aviso de armadura: só quando nenhuma armadura está equipada', () => {
  const cota = { nome: 'Cota de Malha', tipo: 'armadura', equipado: false };
  const couro = { nome: 'Couro', tipo: 'armadura', equipado: false };
  const escudo = { nome: 'Escudo', tipo: 'escudo', equipado: false };
  assert.equal(avisoArmadura([]), '');
  assert.equal(avisoArmadura(undefined), '');
  assert.equal(avisoArmadura([escudo]), '');
  assert.equal(avisoArmadura([cota, escudo]), 'Você leva Cota de Malha, mas não está vestindo.');
  assert.equal(avisoArmadura([cota, couro]), 'Você leva Cota de Malha e Couro, mas não está vestindo nenhuma.');
  assert.equal(avisoArmadura([cota, { ...couro, equipado: true }]), '');
  assert.equal(avisoArmadura([{ ...cota, equipado: true }]), '');
});

test('aviso de armadura: o Escudo do pacote inicial não conta como armadura', () => {
  const cota = { nome: 'Cota de Malha', tipo: 'armadura', equipado: false };
  // Formato de itensDoPacote: tipo 'armadura' e a categoria separa o escudo.
  const escudo = { nome: 'Escudo', tipo: 'armadura', equipado: false, dados: { categoria: 'Escudo' } };
  const aviso = 'Você leva Cota de Malha, mas não está vestindo.';
  assert.equal(avisoArmadura([escudo]), '');
  assert.equal(avisoArmadura([cota, escudo]), aviso);
  assert.equal(avisoArmadura([cota, { ...escudo, equipado: true }]), aviso);
  assert.equal(avisoArmadura([{ ...cota, equipado: true }, escudo]), '');
  assert.equal(avisoArmadura([{ ...escudo, nome: 'Escudo de Madeira' }]), '');
  assert.equal(avisoArmadura([{ nome: 'Escudo', tipo: 'armadura', equipado: false }]), '');
});

test('moedas: só as diferentes de zero, da platina ao cobre', () => {
  assert.equal(textoDasMoedas({ pl: 0, po: 18, pe: 0, pp: 0, pc: 0 }), '18 PO');
  assert.equal(textoDasMoedas({ po: 18, pl: 2 }), '2 PL e 18 PO');
  assert.equal(textoDasMoedas({ pl: 1, po: 2, pc: 3 }), '1 PL, 2 PO e 3 PC');
  assert.equal(textoDasMoedas({ pl: 0, po: 0, pe: 0, pp: 0, pc: 0 }), '0 PO');
  assert.equal(textoDasMoedas(undefined), '0 PO');
});

/** Abas de magia do personagem completo, depois de `mudar(personagem)`. */
function abas(classe, especie, antecedente, mudar = () => {}) {
  const estado = estadoCompleto(classe, especie, antecedente);
  mudar(estado.personagem);
  return abasDeMagias(estado, catalogoDe(classe));
}

/** "id total" de cada aba. */
const totais = (lista) => lista.map((a) => `${a.id} ${a.total}`);

test('abas de magia: uma por escolha, na ordem, com o total de cada uma', () => {
  assert.deepEqual(totais(abas('Mago', 'Anão', 'Sábio')),
    ['truques 3', 'grimorio 6', 'preparadas 4', 'talento-0 3']);
  assert.deepEqual(totais(abas('Clérigo', 'Anão', 'Acólito', (p) => {
    p.extras_classe = { ordem: 'Taumaturgo', truques_extra: 1 };
  })), ['truques 4', 'magias 4', 'talento-0 3']);
  assert.deepEqual(totais(abas('Paladino', 'Anão', 'Soldado')), ['magias 2']);
  assert.deepEqual(totais(abas('Guerreiro', 'Anão', 'Acólito')), ['talento-0 3']);
  assert.deepEqual(abas('Guerreiro', 'Anão', 'Soldado'), []);
});

test('abas de magia: rótulos, escolhidas e dois Iniciado em Magia', () => {
  const mago = abas('Mago', 'Anão', 'Sábio', (p) => {
    p.magias_preparadas = p.magias_preparadas.slice(0, 1);
    p.iniciado_em_magia_instancias[0].truques = ['Luz'];
    p.iniciado_em_magia_instancias[0].magia = 'Alarme';
  });
  assert.deepEqual(mago.map((a) => a.rotulo), ['Truques', 'Grimório', 'Preparadas', 'Talento']);
  assert.deepEqual(mago.map((a) => a.feitas), [3, 6, 1, 2]);
  assert.equal(mago[2].nomes.length, 1);
  assert.deepEqual(mago[3].nomes, ['Luz', 'Alarme']);
  assert.deepEqual(abas('Bardo', 'Anão', 'Soldado').map((a) => a.rotulo), ['Truques', 'Magias']);

  const dois = abas('Mago', 'Humano', 'Acólito');
  assert.deepEqual(dois.map((a) => [a.id, a.rotulo]).slice(-2),
    [['talento-0', 'Talento 1'], ['talento-1', 'Talento 2']]);
  // Lista fixa do antecedente: as magias gravadas de outra lista não contam.
  const trocada = abas('Guerreiro', 'Anão', 'Acólito', (p) => { p.iniciado_em_magia_instancias[0].lista = 'Mago'; });
  assert.deepEqual([trocada[0].feitas, trocada[0].nomes], [0, []]);
});

/** Personagem mínimo para a conta de PV. */
function paraPv(classe, especie, constituicao, talentos = []) {
  return { classe, especie, nivel: 1, talentos, atributos: { constituicao } };
}

test('PV inicial: dado da classe, Constituição, Anão e Vigoroso', () => {
  assert.deepEqual(pvInicial(paraPv('Mago', 'Elfo', 14), BASE), { total: 8, anao: 0, vigoroso: 0 });
  assert.deepEqual(pvInicial(paraPv('Guerreiro', 'Anão', 15), BASE), { total: 13, anao: 1, vigoroso: 0 });
  assert.deepEqual(pvInicial(paraPv('Guerreiro', 'Humano', 14, ['Vigoroso']), BASE), { total: 14, anao: 0, vigoroso: 2 });
  assert.deepEqual(pvInicial(paraPv('Guerreiro', 'Humano', 14, [{ nome: 'Vigoroso' }]), BASE).vigoroso, 2);
  assert.deepEqual(pvInicial(paraPv('', 'Anão', 14), BASE), { total: 0, anao: 0, vigoroso: 0 });
});

test('PV inicial é o pv_max da referência de equivalência nas 13 classes', () => {
  const referencia = JSON.parse(readFileSync(resolve(RAIZ, 'testes/regras/dados-esperados/criacao-sem-troca.json'), 'utf-8'));
  assert.equal(Object.keys(referencia).length, 13);
  for (const [classe, p] of Object.entries(referencia)) {
    assert.equal(pvInicial(p, BASE).total, p.pv_max, classe);
  }
});

/** Linhas do resumo como "rótulo: valor". */
function linhas(estado) {
  return resumoDoPersonagem(estado, catalogoDe(estado.personagem.classe)).map((l) => `${l.rotulo}: ${l.valor}`);
}

/** Nomes das magias, separados por vírgula. */
const nomes = (lista) => lista.map((m) => m.nome).join(', ');

test('resumo do Mago Sábio: uma linha por passo, com as magias e o atributo do talento', () => {
  const estado = estadoCompleto('Mago', 'Anão', 'Sábio');
  const { personagem: p, escolhas: e } = estado;
  const [im] = p.iniciado_em_magia_instancias;
  const resumo = resumoDoPersonagem(estado, catalogoDe('Mago'));
  assert.deepEqual(resumo.map((l) => [l.passo, l.rotulo]), [
    [0, 'Classe'], [1, 'Espécie'], [2, 'Antecedente'], [3, 'Atributos'], [4, 'Equipamento'], [5, 'Magias'],
  ]);
  const valor = Object.fromEntries(resumo.map((l) => [l.rotulo, l.valor]));
  assert.equal(valor.Classe, 'Mago');
  assert.equal(valor['Espécie'], 'Anão');
  assert.equal(valor.Antecedente, 'Sábio; Suprimentos de Calígrafo; Iniciado em Magia (Mago)');
  const a = p.atributos;
  assert.equal(valor.Atributos, `For ${a.forca}, Des ${a.destreza}, Con ${a.constituicao}, Int ${a.inteligencia}, `
    + `Sab ${a.sabedoria}, Car ${a.carisma}. PV ${pvInicial(p, BASE).total}; ${e.pericias_classe_sel.join(', ')}`);
  assert.equal(valor.Magias, [
    `Truques: ${nomes(p.magias_conhecidas)}`,
    `Grimório: ${nomes(p.grimorio)}`,
    `Preparadas: ${nomes(p.magias_preparadas)}`,
    `Talento (Mago, Sabedoria): ${[...im.truques, im.magia].join(', ')}`,
  ].join('; '));
});

test('resumo do Guerreiro: sem linha de Magias; armadura guardada, itens e dinheiro', () => {
  const estado = estadoCompleto('Guerreiro', 'Anão', 'Soldado');
  const p = estado.personagem;
  p.moedas = { po: 18 };
  assert.deepEqual(linhas(estado).map((l) => l.split(':')[0]),
    ['Classe', 'Espécie', 'Antecedente', 'Atributos', 'Equipamento']);
  assert.equal(linhas(estado)[0], `Classe: Guerreiro (${Object.values(p.escolhas_classe).flat().join(', ')})`);
  const equipamento = () => linhas(estado)[4];
  const cota = { nome: 'Cota de Malha', tipo: 'armadura', equipado: false };
  p.inventario = [cota, { nome: 'Corda', tipo: 'equipamento', equipado: true }];
  assert.equal(equipamento(), 'Equipamento: Você leva Cota de Malha, mas não está vestindo; 2 itens; 18 PO');
  cota.equipado = true;
  p.inventario.push({ nome: 'Escudo', tipo: 'escudo', equipado: true });
  assert.equal(equipamento(), 'Equipamento: Cota de Malha, Escudo; 3 itens; 18 PO');
  p.inventario = [cota];
  assert.equal(equipamento(), 'Equipamento: Cota de Malha; 1 item; 18 PO');
  p.inventario = [];
  assert.equal(equipamento(), 'Equipamento: nenhum item; 18 PO');
});

test('resumo do Clérigo com dois talentos: ambos no Antecedente e uma parte por talento nas Magias', () => {
  const estado = estadoCompleto('Clérigo', 'Humano', 'Acólito');
  const p = estado.personagem;
  const valor = Object.fromEntries(resumoDoPersonagem(estado, catalogoDe('Clérigo')).map((l) => [l.rotulo, l.valor]));
  assert.equal(valor['Espécie'], `Humano; ${p.pericia_especie}, Iniciado em Magia`);
  assert.match(valor.Antecedente, /Iniciado em Magia \(Clérigo\), Iniciado em Magia$/);
  assert.match(valor.Magias, /Talento 1 \(Clérigo, Sabedoria\): .+; Talento 2 \(.+, Sabedoria\): /);
});

test('linha do personagem: espécie, classe, antecedente e PV', () => {
  const p = { ...paraPv('Mago', 'Aasimar', 14), antecedente: 'Sábio' };
  assert.equal(linhaDoPersonagem({ personagem: p, escolhas: {} }, BASE), 'Aasimar Mago, Sábio. PV 8');
  p.antecedente = '';
  assert.equal(linhaDoPersonagem({ personagem: p, escolhas: {} }, BASE), 'Aasimar Mago. PV 8');
});

test('alinhamentos: os nove, com o nome e o parágrafo do livro', async () => {
  const alinhamentos = await db.getAlinhamentos();
  assert.deepEqual(Object.keys(alinhamentos), ['OB', 'NB', 'CB', 'ON', 'N', 'CN', 'OM', 'NM', 'CM']);
  assert.equal(alinhamentos.CB.nome, 'Caótico e Bom');
  assert.equal(alinhamentos.N.nome, 'Neutro');
  assert.match(alinhamentos.OB.texto, /^Criaturas Ordeiras e Boas .+ Ordeiro e Bom\.$/);
  for (const { texto } of Object.values(alinhamentos)) assert.ok(texto.length > 60 && !texto.includes('**'));
});
