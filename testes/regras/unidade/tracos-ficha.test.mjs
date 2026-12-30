// ============================================================
// Card "Traços e talentos": o que tem uso para gastar fica à vista e o
// resto em grupos por origem, em todas as classes, espécies e talentos.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp, personagemMulticlasse, lerTalentosDados } from './harness.mjs';

const { sheetEstado, sheetCaracteristicas, sheetMigracoes, talentosFicha, efeitos, dadosClasses, multiclasse, db } = await modulosApp();
const { separarPorUso, temUsoNaLinha } = await import('../../../site/js/regras-tracos-ficha.js');
const { renderCardTracos } = await import('../../../site/js/sheet/card-tracos.js');

/** Linha mínima no formato das características da ficha. */
const linha = (resumo, corpo = '') => `<details><summary>${resumo}</summary>${corpo}</details>`;

// ---------- Regra pura ----------

test('controle de uso no corpo deixa a linha à vista', () => {
  for (const controle of [
    '<button data-toggle-uso="x">Usar</button>',
    '<select data-aspecto-selvagem="escolha"><option>a</option></select>',
    '<input type="number" data-qualquer="1">',
    '<button data-feiticeiro-acao="metamagia-config">Configurar</button>',
    '<button data-talento-recurso="ritual-rapido">Marcar uso</button>',
    '<button data-ladino-acao="outra">Usar</button>',
  ]) assert.equal(temUsoNaLinha(linha('Nome', controle)), true, controle);
});

test('contador N/M no título deixa a linha à vista; fora do título não', () => {
  assert.equal(temUsoNaLinha(linha('Nome <span>2/3</span>')), true);
  assert.equal(temUsoNaLinha(linha('Nome <span>4/4 d8</span>')), true);
  assert.equal(temUsoNaLinha(linha('Nome', '<p>role 1/2 do dano</p>')), false);
  assert.equal(temUsoNaLinha(linha('Nome <span title="1/2">x</span>')), false);
});

test('selo que não é contador e descrição não contam como uso', () => {
  for (const resumo of ['Nome <span>+1d8 Radiante</span>', 'Nome <span>+3 (3 m)</span>', 'Nome <span>Ver Magias</span>']) {
    assert.equal(temUsoNaLinha(linha(resumo, '<p>texto</p>')), false, resumo);
  }
});

test('escolha permanente não conta como uso', () => {
  for (const controle of [
    '<button class="btn" data-config-maestrias="1">Definir</button>',
    '<button data-classe="Guerreiro" data-escolher-estilo-luta-extra="1">Escolher</button>',
    '<button data-ladino-acao="escolher-especializacao">Escolher</button>',
    '<button data-talento-acao="remover" data-talento-nome="a &gt; b">Remover</button>',
    '<button data-editar-im="0">Substituir</button>',
  ]) assert.equal(temUsoNaLinha(linha('Nome', controle)), false, controle);
  assert.equal(temUsoNaLinha(linha('Nome', '<button data-editar-im="0">a</button><button data-x="1">b</button>')), true,
    'um controle de uso ao lado da escolha mantém a linha à vista');
});

test('contador de maestrias é de escolhas, não de usos', () => {
  const maestria = (contador, extra = '') => linha(`Maestria <span>${contador}</span>`, `<button data-config-maestrias="1">Definir</button>${extra}`);
  assert.equal(temUsoNaLinha(maestria('1/3')), false);
  assert.equal(temUsoNaLinha(maestria('1/3', '<button data-toggle-uso="x">Usar</button>')), true);
});

test('Especialização do Ladino por escolher conta como pendente', () => {
  const especialista = linha('Especialista', '<button data-classe="Ladino" data-ladino-acao="escolher-especializacao">Escolher</button>');
  const { recolhidos } = separarPorUso([{ id: 'l', titulo: 'Ladino', linhas: [especialista, linha('p', '<button data-editar-im="0">Substituir</button>')] }]);
  assert.equal(recolhidos[0].pendentes, 1);
});

test('Golpes Abençoados: recolhido e pendente só enquanto nenhuma opção está marcada', () => {
  const golpes = (a, b) => linha('Golpes', `<button class="btn btn-sm ${a}" data-clerigo-golpes-opcao="Conjuração Poderosa">x</button><button class="btn btn-sm ${b}" data-clerigo-golpes-opcao="Golpe Divino">y</button>`);
  for (const [html, pendentes] of [[golpes('btn-secondary', 'btn-secondary'), 1], [golpes('btn-accent', 'btn-secondary'), 0], [golpes('btn-secondary', 'btn-accent'), 0]]) {
    assert.equal(temUsoNaLinha(html), false);
    assert.equal(separarPorUso([{ id: 'c', titulo: 'C', linhas: [html] }]).recolhidos[0].pendentes, pendentes);
  }
});

test('separarPorUso: ordem, grupo vazio e pendentes', () => {
  const uso = (nome) => linha(`${nome} 1/1`);
  const maestria = (contador) => linha(`Maestria ${contador}`, '<button data-config-maestrias="1">Definir</button>');
  const estilo = linha('Estilo <span>a escolher</span>', '<button data-escolher-estilo-luta-extra="1">Escolher</button>');
  const { aVista, recolhidos } = separarPorUso([
    { id: 'a', titulo: 'A', linhas: [linha('p1'), uso('u1'), maestria('1/3'), estilo] },
    { id: 'b', titulo: 'B', linhas: [uso('u2')] },
    { id: 'c', titulo: 'C', linhas: [] },
    { id: 'd', titulo: 'D', linhas: [maestria('3/3'), linha('p2', 'texto a escolher no corpo')] },
  ]);
  assert.deepEqual(aVista, [{ id: 'a', titulo: 'A', linhas: [uso('u1')] }, { id: 'b', titulo: 'B', linhas: [uso('u2')] }]);
  assert.deepEqual(recolhidos, [
    { id: 'a', titulo: 'A', linhas: [linha('p1'), maestria('1/3'), estilo], pendentes: 2 },
    { id: 'd', titulo: 'D', linhas: [maestria('3/3'), linha('p2', 'texto a escolher no corpo')], pendentes: 0 },
  ]);
});

// ---------- Catálogo renderizado de verdade ----------

const CLASSES = await Promise.all(Object.keys(dadosClasses.CLASSES_INFO).map((nome) => db.getClasse(nome)));
const especies = await db.getEspecies();
sheetEstado.definirClassesData(new Map(CLASSES.map((c) => [c.nome, c])));
sheetEstado.definirEspecies(especies);
sheetEstado.definirTalentos(await db.getTalentos());

const ESCOLHAS = [
  'data-config-maestrias', 'data-escolher-estilo-luta-extra', 'data-talento-acao', 'data-editar-im',
  'data-clerigo-golpes-opcao', 'data-feiticeiro-acao="afinidade-elemental"',
];

/** Controles da linha que não são de escolha permanente, sem usar a regra testada. */
function controlesDeUso(html) {
  return [...html.matchAll(/<(?:button|select|input)\b[^>]*>/g)].map((m) => m[0])
    .filter((tag) => !ESCOLHAS.some((a) => tag.includes(a)) && !tag.includes('"escolher-especializacao"'));
}

/** Título "nível|nome" de cada característica, na ordem em que o HTML as mostra. */
const titulosDe = (html) => [...html.matchAll(/>Nv\.(\d+)<\/span>\s*([^\n]+?)\s*\n/g)].map((m) => `${m[1]}|${m[2]}`);

/** Características que o personagem deve ver, lidas do catálogo. */
function esperadas(roteiro) {
  return roteiro.flatMap(({ classe, subclasse, nivel }) => {
    const dados = CLASSES.find((c) => c.nome === classe);
    const deSubclasses = new Set(dados.subclasses.flatMap((s) => s.caracteristicas.map((f) => f.nome)));
    const sub = dados.subclasses.find((s) => s.nome === subclasse);
    return [...dados.caracteristicas.filter((f) => !deSubclasses.has(f.nome)), ...sub.caracteristicas]
      .filter((f) => f.nivel <= nivel).map((f) => `${f.nivel}|${f.nome}`);
  });
}

/** Personagem com as classes do roteiro; o harness não tem os traços básicos do Artífice. */
async function personagem(roteiro) {
  const p = await personagemMulticlasse([{ classe: 'Guerreiro', nivel: 1 }]);
  p.classes = roteiro.map((r, ordem) => ({ ...r, ordem }));
  multiclasse.sincronizarEspelhos(p);
  return p;
}

/** Põe o personagem no estado da ficha e devolve todas as linhas e o card pronto. */
function montar(p) {
  sheetEstado.definirChar(p);
  sheetMigracoes.migrarMulticlasse();
  sheetEstado.definirPassivosTalentos(efeitos.resolverPassivosTalentos(p));
  const grupos = [
    ...sheetCaracteristicas.gruposDeCaracteristicas(), ...sheetCaracteristicas.gruposDeSubclasse(),
    ...sheetCaracteristicas.gruposDeTracosEspecie(), ...talentosFicha.gruposDeTalentos(),
  ];
  return { grupos, card: renderCardTracos() };
}

/** Confere que nenhuma linha se perde ou se repete e que uso nenhum fica recolhido. */
function conferir({ grupos, card }, rotulo) {
  const linhas = grupos.flatMap((g) => g.linhas);
  const { aVista, recolhidos } = separarPorUso(grupos);
  assert.deepEqual([...aVista, ...recolhidos].flatMap((g) => g.linhas).sort(), [...linhas].sort(), rotulo);
  for (const html of recolhidos.flatMap((g) => g.linhas)) {
    assert.deepEqual(controlesDeUso(html), [], `${rotulo}: controle de uso em grupo recolhido`);
  }
  assert.equal(new Set(grupos.map((g) => g.id)).size, grupos.length, `${rotulo}: id de grupo repetido`);
  const ids = [...card.matchAll(/data-details-id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${rotulo}: data-details-id repetido abriria duas linhas juntas`);
  const [alto, ...resto] = card.split('<details class="card-recolhivel tracos-grupo"');
  const origens = alto.split('<div class="tracos-origem"').slice(1);
  for (const [i, g] of aVista.entries()) {
    assert.ok(origens[i].includes(`>${g.titulo}</h3>`), `${rotulo}: ${g.id} sem o rótulo da origem`);
    for (const html of g.linhas) assert.ok(origens[i].includes(html), `${rotulo}: uso fora da origem no alto do card`);
  }
  for (const html of linhas) assert.equal(card.split(html).length, 2, `${rotulo}: linha ausente ou repetida no card`);
  assert.equal(resto.length, recolhidos.length + 1, `${rotulo}: grupos recolhidos e Proficiências`);
}

test('o catálogo carregado tem as 13 classes, com subclasses de expansão', () => {
  assert.equal(CLASSES.length, 13);
  assert.ok(CLASSES.every((c) => c.subclasses.length >= 4), 'toda classe tem subclasses no catálogo');
  assert.ok(CLASSES.find((c) => c.nome === 'Mago').subclasses.some((s) => s.nome === 'Necromante'));
});

for (const classe of CLASSES) {
  for (const { nome: subclasse } of classe.subclasses) {
    test(`${classe.nome} 20 ${subclasse}: usos à vista, cada característica uma vez`, async () => {
      const roteiro = [{ classe: classe.nome, nivel: 20, subclasse }];
      const montado = montar(await personagem(roteiro));
      conferir(montado, subclasse);
      assert.deepEqual(titulosDe(montado.card).sort(), esperadas(roteiro).sort());
    });
  }
}

/** Confere que a característica está no grupo recolhido e quantas escolhas o grupo diz faltar. */
function conferirEscolha(p, idGrupo, controle, pendentes) {
  const { grupos, card } = montar(p);
  const { aVista, recolhidos } = separarPorUso(grupos);
  assert.ok(!aVista.flatMap((g) => g.linhas).some((html) => html.includes(controle)), 'escolha à vista');
  const grupo = recolhidos.find((g) => g.linhas.some((html) => html.includes(controle)));
  assert.equal(grupo?.id, idGrupo);
  assert.equal(grupo.pendentes, pendentes);
  const titulo = card.split(`data-details-id="${idGrupo}"`)[1].split('</summary>')[0];
  assert.equal(titulo.includes(`${pendentes} a escolher`), pendentes > 0);
}

test('Golpes Abençoados do Clérigo, como classe única e como segunda classe', async () => {
  for (const roteiro of [
    [{ classe: 'Clérigo', nivel: 7, subclasse: 'Domínio da Vida' }],
    [{ classe: 'Guerreiro', nivel: 3, subclasse: 'Campeão' }, { classe: 'Clérigo', nivel: 7, subclasse: 'Domínio da Vida' }],
  ]) {
    const p = await personagem(roteiro);
    conferirEscolha(p, 'tracos-classe-Clérigo', 'data-clerigo-golpes-opcao', 1);
    for (const opcao of ['Conjuração Poderosa', 'Golpe Divino']) {
      p.recursos.clerigo.golpes_abencoados_opcao = opcao;
      conferirEscolha(p, 'tracos-classe-Clérigo', 'data-clerigo-golpes-opcao', 0);
    }
  }
});

test('Afinidade Elemental do Feiticeiro, como classe única e como segunda classe', async () => {
  const subclasse = CLASSES.find((c) => c.nome === 'Feiticeiro').subclasses.find((s) => /Drac/.test(s.nome)).nome;
  for (const roteiro of [
    [{ classe: 'Feiticeiro', nivel: 6, subclasse }],
    [{ classe: 'Guerreiro', nivel: 3, subclasse: 'Campeão' }, { classe: 'Feiticeiro', nivel: 6, subclasse }],
  ]) {
    const p = await personagem(roteiro);
    conferirEscolha(p, `tracos-subclasse-${subclasse}`, 'data-feiticeiro-acao="afinidade-elemental"', 1);
    p.recursos.feiticeiro.subclasses.draconica.afinidade_elemental = 'Ígneo';
    conferirEscolha(p, `tracos-subclasse-${subclasse}`, 'data-feiticeiro-acao="afinidade-elemental"', 0);
  }
});

test('escolha trocável em descanso continua à vista', async () => {
  for (const [classe, sub, nome] of [
    ['Guardião', 'Caçador', 'Presa do Caçador'], ['Guardião', 'Caçador', 'Táticas Defensivas'],
    ['Bárbaro', 'Trilha do Coração Selvagem', 'Aspecto dos Selvagens'],
  ]) {
    const { grupos } = montar(await personagem([{ classe, nivel: 10, subclasse: sub }]));
    const aVista = separarPorUso(grupos).aVista.flatMap((g) => g.linhas);
    assert.ok(aVista.some((html) => html.split('</summary>')[0].includes(nome)), nome);
  }
});

test('o nome da subclasse aparece no card em todo nível a partir do 3', async () => {
  for (const classe of CLASSES) {
    for (const { nome } of classe.subclasses) {
      for (let nivel = 3; nivel <= 20; nivel++) {
        const { card } = montar(await personagem([{ classe: classe.nome, nivel, subclasse: nome }]));
        assert.match(card, new RegExp(`<h3[^>]*>${nome}[ <]`), `${nome} ${nivel}`);
      }
    }
  }
});

test('Sortudo fica sob "Talentos", com ou sem outro talento à vista', async () => {
  const p = await personagem([{ classe: 'Guerreiro', nivel: 5, subclasse: 'Campeão' }]);
  const rotulos = () => [...montar(p).card.matchAll(/<h3 class="tracos-origem-titulo">([^<]*)/g)].map((m) => m[1]);
  p.talentos = ['Sortudo'];
  assert.deepEqual(rotulos(), ['Guerreiro', 'Talentos']);
  p.talentos = ['Sortudo', 'Conjurador Ritualista'];
  p.recursos = { talentos: { conjurador_ritualista: { ritual_rapido_usado: false } } };
  assert.deepEqual(rotulos(), ['Guerreiro', 'Talentos']);
});

test('talento repetido: cada linha com data-details-id próprio e estável', async () => {
  const p = await personagem([{ classe: 'Guerreiro', nivel: 5, subclasse: 'Campeão' }]);
  const ids = () => [...montar(p).card.matchAll(/data-details-id="(traco-talento-[^"]+)"/g)].map((m) => m[1]);
  p.talentos = ['Iniciado em Magia', 'Alerta', 'Habilidoso', { nome: 'Iniciado em Magia', origem: 'Sábio' }, 'Habilidoso'];
  const antes = ids();
  assert.equal(new Set(antes).size, 5);
  conferir(montar(p), 'talentos repetidos');
  p.talentos.splice(1, 1);
  assert.deepEqual(ids(), antes.filter((id) => !id.includes('Alerta')), 'remover outro talento não muda os ids');
});

test('multiclasse 10/10: cada subclasse com uma da classe seguinte', async () => {
  for (const [i, a] of CLASSES.entries()) {
    const b = CLASSES[(i + 1) % CLASSES.length];
    for (const [j, sub] of a.subclasses.entries()) {
      const roteiro = [
        { classe: a.nome, nivel: 10, subclasse: sub.nome },
        { classe: b.nome, nivel: 10, subclasse: b.subclasses[j % b.subclasses.length].nome },
      ];
      const montado = montar(await personagem(roteiro));
      conferir(montado, `${sub.nome} e ${roteiro[1].subclasse}`);
      assert.equal(montado.grupos.length, 5, 'duas classes, duas subclasses e talentos');
      assert.deepEqual(titulosDe(montado.card).sort(), esperadas(roteiro).sort());
    }
  }
});

test('espécies no nível 20: usos à vista, sem linha perdida', async () => {
  for (const esp of especies.especies) {
    const p = await personagem([{ classe: 'Guerreiro', nivel: 20, subclasse: 'Campeão' }]);
    p.especie = esp.nome;
    const montado = montar(p);
    assert.ok(montado.grupos.find((g) => g.id === 'tracos-especie')?.linhas.length, esp.nome);
    conferir(montado, esp.nome);
  }
});

test('talentos: todos juntos, com os quatro que têm uso à vista', async () => {
  const p = await personagem([{ classe: 'Guerreiro', nivel: 20, subclasse: 'Campeão' }]);
  p.talentos = lerTalentosDados().map((t) => t.nome);
  p.recursos = { talentos: {
    conjurador_ritualista: { ritual_rapido_usado: false }, dadiva_recuperacao: { dados_vitalidade_gastos: 0 },
    dadiva_destino: { usado: false }, dadiva_proeza_combate: { usado_no_turno: false },
  } };
  const montado = montar(p);
  assert.equal(montado.grupos.find((g) => g.id === 'tracos-talentos').linhas.length, p.talentos.length);
  conferir(montado, 'talentos');
  const alto = montado.card.split('<details class="card-recolhivel tracos-grupo"')[0];
  assert.equal(alto.match(/data-talento-recurso=/g).length, 5);
  assert.equal(alto.match(/data-sortudo-acao=/g).length, 2);
});
