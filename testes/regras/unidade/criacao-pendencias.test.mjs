// ============================================================
// Passos que existem para o personagem em criação e o que falta em cada um
// (site/js/regras-criacao-pendencias.js).
//
// Cada condição que hoje bloqueia o Próximo ou o Criar tem um caso aqui.
// ============================================================
import test from 'node:test';
import assert from 'node:assert/strict';
import { modulosApp } from './harness.mjs';
import {
  ANTECEDENTES, BASE, CLASSES, CLASSE_DATA, ESPECIES, catalogoDe, estadoCompleto,
} from './criacao-estados.mjs';

const { criacaoPendencias, criacaoTroca, criacaoCatalogo, store, utils } = await modulosApp();
const { PASSOS, passosDaCriacao, pendenciasDoPasso, linhaDePendencias } = criacaoPendencias;
const COMPLETO = 'Tudo certo neste passo';

/** Pendências do passo, com o catálogo da classe do estado. */
function lista(id, estado, catalogo = catalogoDe(estado.personagem.classe)) {
  return pendenciasDoPasso(id, estado, catalogo);
}

/** Linha "Falta" do passo. */
function linha(id, estado, catalogo) {
  return linhaDePendencias(lista(id, estado, catalogo));
}

/** Estado completo depois de `mudar(personagem, escolhas)`. */
function estadoCom(classe, especie, antecedente, mudar = () => {}, opcoes) {
  const estado = estadoCompleto(classe, especie, antecedente, null, opcoes);
  mudar(estado.personagem, estado.escolhas);
  return estado;
}

/** Estado de quem acabou de abrir a criação. */
function estadoVazio() {
  return { personagem: store.criarPersonagemVazio(), escolhas: {} };
}

/** Passos do personagem completo com essas opções. */
function passos(classe, especie, antecedente, opcoes) {
  return passosDaCriacao(estadoCompleto(classe, especie, antecedente, null, opcoes), catalogoDe(classe));
}

/** Tira do personagem tudo o que se escolhe no passo Magias. */
function semMagias(p) {
  Object.assign(p, { magias_conhecidas: [], magias_preparadas: [], grimorio: [] });
  delete p.iniciado_em_magia_instancias;
}

const TODOS = [0, 1, 2, 3, 4, 5, 6];
const SEM_MAGIAS = [0, 1, 2, 3, 4, 6];

test('PASSOS: os sete de hoje, na mesma ordem', () => {
  assert.deepEqual(PASSOS.map((p) => p.id),
    ['classe', 'especie', 'antecedente', 'atributos', 'equipamento', 'magias', 'detalhes']);
  assert.deepEqual(PASSOS.map((p) => p.label),
    ['Classe', 'Espécie', 'Antecedente', 'Atributos', 'Equipamento', 'Magias', 'Detalhes']);
});

test('passo Magias só existe para quem tem magia a escolher', () => {
  assert.deepEqual(passosDaCriacao(estadoVazio(), BASE), TODOS);
  assert.deepEqual(passos('Guerreiro', 'Anão', 'Soldado'), SEM_MAGIAS);
  assert.deepEqual(passos('Guerreiro', 'Humano', 'Soldado', { versatil: 'Habilidoso' }), SEM_MAGIAS);
  assert.deepEqual(passos('Guerreiro', 'Anão', 'Acólito'), TODOS);
  assert.deepEqual(passos('Guerreiro', 'Humano', 'Soldado'), TODOS);
  for (const classe of CLASSES.filter((c) => BASE.classes[c].conjurador)) {
    assert.deepEqual(passos(classe, 'Anão', 'Soldado'), TODOS, classe);
  }
});

test('conjurador cuja tabela não dá truque nem magia no nível não tem o passo Magias', () => {
  const classeData = { ...CLASSE_DATA['Bardo'], tabela_caracteristicas: [{ 'Nível': '1', Truques: '—', 'Magias Preparadas': '—' }] };
  const catalogo = criacaoCatalogo.montarCatalogo({ antecedentes: ANTECEDENTES, especies: ESPECIES, classeData });
  const estado = estadoCom('Bardo', 'Anão', 'Soldado', semMagias);
  assert.deepEqual(passosDaCriacao(estado, catalogo), SEM_MAGIAS);
  assert.deepEqual(lista('magias', estado, catalogo), []);
});

test('personagem completo não tem pendência em nenhum passo, nas 13 classes', () => {
  assert.equal(CLASSES.length, 13);
  for (const classe of CLASSES) {
    for (const [especie, antecedente] of [['Anão', 'Sábio'], ['Humano', 'Nobre'], ['Kenku', 'Artista'], ['Warforged', 'Soldado']]) {
      const estado = estadoCompleto(classe, especie, antecedente);
      for (const { id } of PASSOS) assert.equal(linha(id, estado), COMPLETO, `${classe}/${especie}/${antecedente}: ${id}`);
    }
  }
});

test('toda pendência tem texto, alvo e mensagem', () => {
  const vazios = [estadoVazio(), estadoCom('Mago', 'Humano', 'Sábio', semMagias)];
  for (const estado of vazios) {
    for (const { id } of PASSOS) {
      for (const p of lista(id, estado)) {
        assert.ok(p.texto && p.alvo && p.mensagem, JSON.stringify(p));
      }
    }
  }
});

test('classe: sem classe e sem a escolha obrigatória', () => {
  assert.deepEqual(lista('classe', estadoVazio(), BASE),
    [{ texto: 'classe', alvo: '#grid-classes', mensagem: 'Selecione uma classe' }]);
  const semOrdem = estadoCom('Clérigo', 'Anão', 'Sábio', (p) => { p.escolhas_classe = {}; p.ordem_divina = ''; });
  assert.deepEqual(lista('classe', semOrdem),
    [{ texto: 'Ordem Divina', alvo: '#btn-alterar-classe', mensagem: 'Selecione 1 opção(ões) de Ordem Divina' }]);
  const umaDeDuas = estadoCom('Ladino', 'Anão', 'Sábio', (p) => { p.escolhas_classe.especialista.pop(); });
  assert.equal(linha('classe', umaDeDuas), 'Falta: Especialização (1 de 2)');
});

test('classe: escolha de nível 2 não é cobrada no nível 1', () => {
  const estado = estadoCom('Guardião', 'Anão', 'Sábio', (p) => { p.escolhas_classe = {}; });
  assert.equal(linha('classe', estado), COMPLETO);
  estado.personagem.nivel = 2;
  assert.equal(lista('classe', estado).length, 2);
});

test('espécie: sem espécie, sem traço e sem o que o popup pede', () => {
  const [semEspecie] = lista('especie', estadoVazio(), BASE);
  assert.equal(semEspecie.texto, 'espécie');
  assert.equal(semEspecie.mensagem, 'Selecione uma espécie');
  const semTraco = estadoCom('Mago', 'Elfo', 'Sábio', (p) => { p.tracos_escolhidos = []; });
  assert.deepEqual(lista('especie', semTraco),
    [{ texto: 'Linhagem Élfica', alvo: '#btn-alterar-especie, #btn-recarregar-especies', mensagem: 'Selecione 1 traço(s) de Linhagem Élfica' }]);

  const humano = (mudar) => linha('especie', estadoCom('Mago', 'Humano', 'Sábio', mudar, { versatil: 'Habilidoso' }));
  assert.equal(humano((p) => { delete p.pericia_especie; }), 'Falta: 1 perícia de Hábil');
  assert.equal(humano((p) => { delete p.talento_versatil; }), 'Falta: talento de Versátil');
  assert.equal(humano((p) => { p.escolhas_talento.versatil.pop(); }), 'Falta: 1 escolha de Habilidoso');
  assert.equal(humano((p) => { delete p.escolhas_talento; }), 'Falta: 3 escolhas de Habilidoso');
  assert.equal(linha('especie', estadoCom('Mago', 'Kenku', 'Sábio', (p) => { p.pericias_especie = []; })),
    'Falta: 2 perícias de Memória Kenku');
  assert.equal(linha('especie', estadoCom('Mago', 'Warforged', 'Sábio', (p) => { delete p.ferramenta_especie; })),
    'Falta: ferramenta de Projeto Especializado');
});

test('antecedente: sem antecedente, sem ferramenta e sem as escolhas do talento', () => {
  assert.deepEqual(lista('antecedente', estadoVazio(), BASE),
    [{ texto: 'antecedente', alvo: '#grid-antecedentes, #btn-recarregar-antecedentes', mensagem: 'Selecione um antecedente' }]);
  const semJogo = estadoCom('Mago', 'Anão', 'Soldado', (p) => { p.escolhas_antecedente = {}; });
  assert.deepEqual(lista('antecedente', semJogo),
    [{ texto: 'Kit de Jogos', alvo: '#btn-alterar-antecedente, #btn-recarregar-antecedentes', mensagem: 'Selecione Kit de Jogos' }]);
  const umaEscolha = estadoCom('Mago', 'Anão', 'Nobre', (p) => { p.escolhas_talento.antecedente.length = 1; });
  assert.equal(linha('antecedente', umaEscolha), 'Falta: 2 escolhas de Habilidoso');
});

test('antecedente: bônus de atributos nos dois modos', () => {
  const falta = (bonus, escolhas) => {
    const estado = estadoCom('Mago', 'Anão', 'Sábio', (p, e) => {
      p.bonus_antecedente = bonus;
      for (const chave of ['modo_bonus', 'bonus2', 'bonus1', 'bonus111']) delete e[chave];
      Object.assign(e, escolhas);
    });
    return lista('antecedente', estado).map(({ texto, alvo }) => [texto, alvo]);
  };
  assert.deepEqual(falta({}, {}), [['bônus de atributos', '#antecedente-distribuicao']]);
  assert.deepEqual(falta(undefined, {}), [['bônus de atributos', '#antecedente-distribuicao']]);
  assert.deepEqual(falta({ inteligencia: 2 }, { bonus2: 'Inteligência' }), [['escolher o +1', '#bonus-1']]);
  assert.deepEqual(falta({ inteligencia: 2 }, { modo_bonus: '2-1' }), [['escolher o +1', '#bonus-1']]);
  assert.deepEqual(falta({ inteligencia: 1 }, { bonus1: 'Inteligência' }), [['escolher o +2', '#bonus-2']]);
  assert.deepEqual(falta({ inteligencia: 1 }, { bonus111: ['Inteligência'] }), [['mais 2 atributos com +1', '#dist-atributos']]);
  // O modo gravado vale mais que a sobra do outro modo.
  assert.deepEqual(falta({ inteligencia: 1, sabedoria: 1 }, { modo_bonus: '1-1-1', bonus2: 'Inteligência' }),
    [['mais 1 atributo com +1', '#dist-atributos']]);
  assert.deepEqual(falta({ inteligencia: 1, sabedoria: 1, constituicao: 1 }, { modo_bonus: '1-1-1' }), []);
});

test('atributos: Conjunto Padrão e perícias da classe', () => {
  const umaPericia = estadoCom('Guerreiro', 'Anão', 'Soldado', (p, e) => { e.pericias_classe_sel.pop(); });
  assert.deepEqual(lista('atributos', umaPericia), [{
    texto: '1 perícia', alvo: '#pericias-content', mensagem: 'Selecione 2 perícias da classe (1 selecionadas)' }]);
  const quatroDeSeis = estadoCom('Guerreiro', 'Anão', 'Soldado', (p, e) => {
    delete e.stdAssign.destreza;
    delete e.stdAssign.carisma;
    e.pericias_classe_sel = [];
  });
  assert.equal(linha('atributos', quatroDeSeis), 'Falta: 2 atributos, 2 perícias');
  assert.equal(lista('atributos', quatroDeSeis)[0].alvo, '[data-attr-key="destreza"]');
  assert.equal(lista('atributos', quatroDeSeis)[0].mensagem,
    'Distribua todos os valores do Conjunto Padrão (4/6 atribuídos)');
  // Passo nunca aberto: sem método gravado, vale o Padrão.
  const nunca = estadoCom('Guerreiro', 'Anão', 'Soldado', (p, e) => {
    for (const chave of ['attrMode', 'stdAssign', 'pericias_classe_sel']) delete e[chave];
  });
  assert.equal(linha('atributos', nunca), 'Falta: 6 atributos, 2 perícias');
});

test('atributos: Compra de Pontos exige gastar tudo, sem passar', () => {
  const compra = (pbValues) => linha('atributos', estadoCom('Guerreiro', 'Anão', 'Soldado', (p, e) => {
    Object.assign(e, { attrMode: 'pointbuy', pbValues });
  }));
  const base = { forca: 15, destreza: 15, constituicao: 15, inteligencia: 8, sabedoria: 8, carisma: 8 };
  assert.equal(compra(base), COMPLETO);
  assert.equal(compra({ ...base, constituicao: 12, carisma: 10 }), 'Falta: gastar 3 pontos');
  assert.equal(compra({ ...base, constituicao: 14, carisma: 9 }), 'Falta: gastar 1 ponto');
  assert.equal(compra({ ...base, carisma: 10 }), 'Falta: tirar 2 pontos');
  assert.equal(compra(undefined), 'Falta: gastar 27 pontos');
});

test('atributos: Rolagem exige os seis valores', () => {
  const rolagem = (rolagemValores) => lista('atributos', estadoCom('Guerreiro', 'Anão', 'Soldado', (p, e) => {
    Object.assign(e, { attrMode: 'rolagem', rolagemValores });
  }));
  const todos = { forca: 10, destreza: 11, constituicao: 12, inteligencia: 13, sabedoria: 14, carisma: 15 };
  assert.deepEqual(rolagem(todos), []);
  const { carisma, ...cinco } = todos;
  assert.deepEqual(rolagem(cinco), [{ texto: 'rolar 1 atributo', alvo: '[data-rolar-key="carisma"]',
    mensagem: 'Role os dados para todos os atributos (5/6 rolados)' }]);
  assert.equal(linhaDePendencias(rolagem(undefined)), 'Falta: rolar 6 atributos');
});

test('atributos: no Manual, valor que passa de 20 com o bônus é pendência', () => {
  const manual = (inteligencia, attrMode = 'manual') => lista('atributos', estadoCom('Mago', 'Anão', 'Sábio', (p, e) => {
    e.attrMode = attrMode;
    p.atributos_base.inteligencia = inteligencia;
    p.bonus_antecedente = { inteligencia: 2, sabedoria: 1 };
  }));
  const [p, ...resto] = manual(19);
  assert.equal(p.texto, 'Inteligência passa de 20');
  assert.equal(p.alvo, '[data-manual-key="inteligencia"]');
  assert.deepEqual(resto, []);
  assert.deepEqual(manual(18), []);
});

test('equipamento: pacote da classe, instrumento e pacote do antecedente', () => {
  const nada = estadoCom('Bardo', 'Anão', 'Sábio', (p) => {
    Object.assign(p, { escolha_equip_classe: null, escolha_equip_antecedente: null, instrumento_classe_escolhido: null });
  });
  assert.deepEqual(lista('equipamento', nada), [
    { texto: 'equipamento da classe', alvo: '[data-equip-tipo="classe"]',
      mensagem: 'Selecione o equipamento inicial da classe' },
    { texto: 'instrumento', alvo: '#escolha-instrumento-classe',
      mensagem: 'Escolha um Instrumento Musical para o equipamento da classe' },
    { texto: 'equipamento do antecedente', alvo: '[data-equip-tipo="antecedente"]',
      mensagem: 'Selecione o equipamento do antecedente' },
  ]);
  // Como hoje, o instrumento é cobrado também na opção só de dinheiro.
  for (const letra of ['A', 'B']) {
    const semInstrumento = estadoCom('Bardo', 'Anão', 'Sábio', (p) => {
      Object.assign(p, { escolha_equip_classe: letra, instrumento_classe_escolhido: null });
    });
    assert.equal(linha('equipamento', semInstrumento), 'Falta: instrumento');
  }
});

test('equipamento: texto do livro sem opções não cobra escolha', () => {
  const catalogo = criacaoCatalogo.montarCatalogo({
    antecedentes: ANTECEDENTES.map((a) => ({ ...a, equipamento: '50 PO' })), especies: ESPECIES,
    classeData: { ...CLASSE_DATA['Guerreiro'], tracos_basicos: { 'Equipamento Inicial': '75 PO' } },
  });
  const estado = estadoCom('Guerreiro', 'Anão', 'Soldado', (p) => {
    Object.assign(p, { escolha_equip_classe: null, escolha_equip_antecedente: null });
  });
  assert.equal(linha('equipamento', estado, catalogo), COMPLETO);
});

test('magias: Mago vazio, com Sábio', () => {
  const estado = estadoCom('Mago', 'Anão', 'Sábio', semMagias);
  assert.equal(linha('magias', estado), 'Falta: 3 truques, 6 do grimório, 4 preparadas, '
    + 'atributo do talento, 2 truques do talento, 1 magia do talento');
  assert.deepEqual(lista('magias', estado).map((p) => p.mensagem), [
    'Selecione 3 truques (0 selecionados)',
    'Selecione 6 magias de 1º círculo para o grimório (0 selecionadas)',
    'Selecione 4 magias (0 selecionadas)',
    'Iniciado em Magia: selecione o atributo de conjuração',
    'Iniciado em Magia: selecione 2 truques',
    'Iniciado em Magia: selecione 1 magia de 1o círculo',
  ]);
});

test('magias: truques e preparadas incompletos, no singular', () => {
  assert.equal(linha('magias', estadoCom('Bardo', 'Anão', 'Soldado', (p) => {
    p.magias_conhecidas.pop();
    p.magias_preparadas.pop();
  })), 'Falta: 1 truque, 1 magia');
  assert.equal(linha('magias', estadoCom('Paladino', 'Anão', 'Soldado', semMagias)), 'Falta: 2 magias');
});

test('magias: o truque extra da Ordem Divina e da Primal é cobrado, como na tela', () => {
  for (const [classe, campo, comTruque] of [['Clérigo', 'ordem_divina', 'Taumaturgo'], ['Druida', 'ordem_primal', 'Xamã']]) {
    for (const ordem of ['Protetor', comTruque]) {
      const estado = estadoCom(classe, 'Anão', 'Soldado', (p) => {
        const config = BASE.escolhasClasse[classe][campo];
        p.escolhas_classe[campo] = [ordem];
        p[campo] = ordem;
        p.extras_classe = { ordem, ...config.opcoes.find((o) => o.nome === ordem).efeito };
        p.magias_conhecidas = [];
      });
      const total = catalogoDe(classe).limitesMagia(1).truques + utils.getBonusTruquesOrdem(estado.personagem);
      assert.equal(linha('magias', estado), `Falta: ${total} truques`, ordem);
    }
  }
});

test('magias: grimório só com 6 magias de 1º círculo', () => {
  const grimorio = (mudar) => lista('magias', estadoCom('Mago', 'Anão', 'Soldado', mudar));
  const textos = (mudar) => grimorio(mudar).map((p) => p.texto);
  // A última do grimório não está preparada.
  assert.deepEqual(textos((p) => { p.grimorio.pop(); }), ['1 do grimório']);
  assert.deepEqual(textos((p) => { p.grimorio[5].circulo = 2; }), ['1 do grimório']);
  assert.deepEqual(textos((p) => { p.grimorio.push({ nome: 'Extra', circulo: 1 }); }), ['tirar 1 do grimório']);
  assert.deepEqual(textos((p) => { p.grimorio.push({ nome: 'Extra', circulo: 2 }); }), ['tirar 1 do grimório']);
  assert.deepEqual(textos((p) => { p.grimorio = undefined; }), ['6 do grimório', '4 preparadas']);
});

test('magias: preparadas do Mago têm de estar no grimório', () => {
  const textos = (mudar) => lista('magias', estadoCom('Mago', 'Anão', 'Soldado', mudar));
  const fora = textos((p) => { p.magias_preparadas[0].nome = 'Fora do grimório'; });
  assert.deepEqual(fora.map((p) => p.texto), ['1 preparada']);
  assert.equal(fora[0].mensagem, 'Selecione 4 magias preparadas que também estejam no grimório');
  const demais = textos((p) => { p.magias_preparadas.push({ nome: p.grimorio[4].nome, circulo: 1 }); });
  assert.deepEqual(demais.map((p) => p.texto), ['tirar 1 preparada']);
});

test('magias: Iniciado em Magia de quem não conjura', () => {
  const semMagia = estadoCom('Guerreiro', 'Anão', 'Acólito', (p) => { p.iniciado_em_magia_instancias[0].magia = ''; });
  assert.equal(linha('magias', semMagia), 'Falta: 1 magia do talento');
  const umTruque = estadoCom('Guerreiro', 'Anão', 'Acólito', (p) => { p.iniciado_em_magia_instancias[0].truques.pop(); });
  assert.equal(linha('magias', umTruque), 'Falta: 1 truque do talento');
  const semLista = estadoCom('Guerreiro', 'Humano', 'Soldado', (p) => { delete p.iniciado_em_magia_instancias; });
  assert.equal(linha('magias', semLista),
    'Falta: lista do talento, atributo do talento, 2 truques do talento, 1 magia do talento');
  assert.equal(linha('magias', estadoCom('Guerreiro', 'Anão', 'Soldado')), COMPLETO);
});

test('magias: lista fixa do antecedente substitui a gravada e as magias dela não contam', () => {
  const estado = estadoCom('Guerreiro', 'Anão', 'Acólito', (p) => { p.iniciado_em_magia_instancias[0].lista = 'Mago'; });
  assert.equal(linha('magias', estado), 'Falta: 2 truques do talento, 1 magia do talento');
});

test('magias: duas instâncias do talento dizem qual está incompleta e não repetem a lista', () => {
  const com = (mudar) => lista('magias', estadoCom('Guerreiro', 'Humano', 'Acólito', (p) => mudar(p.iniciado_em_magia_instancias
    .find((im) => im.origem === 'versatil'))));
  assert.deepEqual(com(() => {}), []);
  assert.deepEqual(com((im) => { im.atributo = ''; }), [{ texto: 'atributo do talento (2)', alvo: '#im-atributo-1', aba: 'talento-1',
    mensagem: 'Iniciado em Magia (2): selecione o atributo de conjuração' }]);
  assert.deepEqual(com((im) => { im.lista = 'Clérigo'; }), [{ texto: 'outra lista no talento (2)', alvo: '#im-lista-1', aba: 'talento-1',
    mensagem: 'Iniciado em Magia: cada instância deve usar uma lista de magias diferente' }]);
});

test('magias: escolhas inválidas do Iniciado em Magia bloqueiam', () => {
  const com = (mudar) => linha('magias', estadoCom('Guerreiro', 'Humano', 'Soldado', (p) => mudar(p.iniciado_em_magia_instancias[0])));
  for (const mudar of [
    (im) => { im.lista = 'Bardo'; },
    (im) => { im.atributo = 'forca'; },
    (im) => { im.truques = [im.truques[0], im.truques[0]]; },
    (im) => { im.truques.push('Luz'); },
  ]) assert.equal(com(mudar), 'Falta: rever o talento');
});

test('detalhes: nome e idiomas', () => {
  const detalhes = (mudar) => lista('detalhes', estadoCom('Mago', 'Anão', 'Sábio', mudar));
  for (const nome of ['', '   ', undefined, 'Sem Nome']) {
    assert.equal(linhaDePendencias(detalhes((p) => { p.nome = nome; p.idiomas = ['Comum', 'Anão']; })),
      'Falta: nome, 1 idioma');
  }
  assert.deepEqual(detalhes((p) => { p.nome = ''; p.idiomas = undefined; }), [
    { texto: 'nome', alvo: '#det-nome', mensagem: 'Informe o nome do personagem' },
    { texto: '2 idiomas', alvo: '#det-idiomas-grid', mensagem: 'Selecione 2 idiomas adicionais (0 selecionados)' },
  ]);
});

test('antecedente: sem a lista do livro, a tela não tem os campos do bônus e o alvo é o botão Alterar ou o de recarregar', () => {
  const catalogo = criacaoCatalogo.montarCatalogo({ antecedentes: null, especies: ESPECIES, classeData: CLASSE_DATA['Mago'] });
  for (const bonus of [{}, { inteligencia: 2 }, { inteligencia: 1 }]) {
    const estado = estadoCom('Mago', 'Anão', 'Sábio', (p) => { p.bonus_antecedente = bonus; });
    assert.deepEqual(lista('antecedente', estado, catalogo).map((p) => p.alvo), ['#btn-alterar-antecedente, #btn-recarregar-antecedentes']);
  }
});

test('livro que não carregou não quebra nem inventa pendência', () => {
  for (const vazio of [null, []]) {
    const catalogo = criacaoCatalogo.montarCatalogo({ antecedentes: vazio, especies: vazio, classeData: null });
    const completo = estadoCompleto('Mago', 'Humano', 'Sábio');
    for (const { id } of PASSOS) {
      assert.deepEqual(lista(id, completo, catalogo), [], id);
    }
    // Sem classe nem antecedente não há perícia, equipamento, magia nem idioma a cobrar.
    assert.deepEqual(PASSOS.map(({ id }) => linha(id, estadoVazio(), catalogo)), [
      'Falta: classe', 'Falta: espécie', 'Falta: antecedente', 'Falta: 6 atributos', COMPLETO, COMPLETO, 'Falta: nome',
    ]);
    // Sem a tabela da classe não se sabe se há magia a escolher: o passo continua, como hoje.
    assert.deepEqual(passosDaCriacao(completo, catalogo), TODOS);
  }
});

test('o que a troca devolve para escolher de novo vira pendência no passo certo', () => {
  // As perícias livres do Humano ocupam a lista do Clérigo; a troca libera as vagas.
  const antes = estadoCom('Mago', 'Humano', 'Nobre', (p, e) => {
    e.pericias_classe_sel = ['Arcanismo', 'Investigação'];
    p.pericia_especie = 'Medicina';
    p.escolhas_talento = { versatil: ['Intuição', 'Religião', 'Atletismo'], antecedente: ['Acrobacia', 'Furtividade', 'Atuação'] };
  }, { versatil: 'Habilidoso' });
  const proposto = structuredClone(antes);
  proposto.personagem.classe = 'Clérigo';
  const { estado, refazer } = criacaoTroca.aplicarTroca(antes, proposto, catalogoDe('Clérigo', 'Mago'));
  assert.ok(refazer.includes('Hábil') && refazer.includes('Talento Habilidoso'), refazer.join(' | '));
  assert.equal(linha('classe', estado), 'Falta: Ordem Divina');
  assert.equal(linha('especie', estado), 'Falta: 1 perícia de Hábil, 2 escolhas de Habilidoso');
  assert.equal(linha('antecedente', estado), COMPLETO);
  assert.equal(linha('atributos', estado), 'Falta: 2 perícias');
  assert.equal(linha('equipamento', estado), 'Falta: equipamento da classe');
});

test('a regra não altera o estado recebido', () => {
  const estado = estadoCom('Mago', 'Humano', 'Acólito', (p) => { p.iniciado_em_magia_instancias[0].lista = 'Druida'; });
  const copia = structuredClone(estado);
  for (const { id } of PASSOS) lista(id, estado);
  passosDaCriacao(estado, catalogoDe('Mago'));
  assert.deepEqual(estado, copia);
});

test('magias: cada pendência diz a aba e, nas da classe, o alvo é a própria aba', () => {
  const pontos = (classe, antecedente) => lista('magias', estadoCom(classe, 'Anão', antecedente, semMagias))
    .map((p) => [p.aba, p.alvo]);
  const aba = (id) => [id, `#tabs-magias [data-aba="${id}"]`];
  assert.deepEqual(pontos('Mago', 'Sábio'), [
    aba('truques'), aba('grimorio'), aba('preparadas'),
    ['talento-0', '#im-atributo-0'], ['talento-0', '#tabs-im-0 [data-im-tab="truques"]'],
    ['talento-0', '#tabs-im-0 [data-im-tab="c1"]'],
  ]);
  assert.deepEqual(pontos('Paladino', 'Soldado'), [aba('magias')]);
  const demais = lista('magias', estadoCom('Mago', 'Anão', 'Soldado', (p) => {
    p.grimorio.push({ nome: 'Extra', circulo: 1 });
    p.magias_preparadas.push({ nome: p.grimorio[4].nome, circulo: 1 });
  }));
  assert.deepEqual(demais.map((p) => p.aba), ['grimorio', 'preparadas']);
});

test('linha de pendências: sem nada faltando mostra o texto pedido', () => {
  assert.equal(linhaDePendencias([], 'Anão Guerreiro, Soldado. PV 13'), 'Anão Guerreiro, Soldado. PV 13');
  assert.equal(linhaDePendencias([{ texto: 'nome' }], 'Anão Guerreiro'), 'Falta: nome');
});
