// ============================================================
// Passo 6: uma aba por escolha de magia (truques, grimório, preparadas ou
// magias, e cada Iniciado em Magia).
// ============================================================
import { CLASSES_INFO } from '../dados-classes.js';
import { getClasse, getIndiceMagias, getMagiasClasse } from '../db.js';
import { escHtml, getEspacosMagia, semAcento, toast } from '../utils.js';
import { abasDeMagias } from '../regras-criacao-apresentacao.js';
import { pendenciasDoPasso } from '../regras-criacao-pendencias.js';
import { INICIADO, nomeBaseTalento } from '../regras-criacao-troca.js';
import { montarCatalogo } from './catalogo.js';
import { obterTruquesEspecie } from './comum.js';
import { cartaoMagia, ligarCartoes, mostrarDetalheMagia } from './magias-cartao.js';
import { desenharTalento, sincronizarInstancias } from './magias-talento.js';
import { aoMudarCriacao, dadosCache, personagem } from './wizard.js';

const DADOS_DA_CLASSE = ['data-magia-nome', 'data-creator-check', 'data-creator-info'];
const DADOS_DA_PREPARADA = ['data-mago-preparada', 'data-creator-check', 'data-creator-info'];
const NOTAS = {
  grimorio: 'Depois escolha as preparadas na aba Preparadas.',
  preparadas: 'Escolha entre as magias registradas no grimório.',
};

// Aba aberta e magias da classe; refeitas a cada entrada no passo.
let aberta = '';
let daClasse = { truques: [], circulo1: [] };

/** Abas do passo com o que já foi escolhido em cada uma. */
function abas() {
  return abasDeMagias({ personagem }, montarCatalogo(dadosCache));
}

/** Total da aba `id`: o mesmo limite no contador e no bloqueio ao marcar. */
function totalDa(id) {
  return abas().find((a) => a.id === id)?.total || 0;
}

/** Truques e magias de 1º círculo da lista da classe, como objetos { nome }. */
function separarPorCirculo(lista, indice) {
  /** Nome solto vira objeto. */
  const objetos = (magias) => (magias || []).map((m) => (typeof m === 'string' ? { nome: m } : m));
  if (lista['Truques'] || lista['1º Círculo']) {
    return { truques: objetos(lista['Truques']), circulo1: objetos(lista['1º Círculo']) };
  }
  // Lista única em "9º Círculo": o círculo vem do índice; sem ele, a magia conta como truque.
  const todas = objetos(lista['9º Círculo']).filter((m) => m?.nome);
  /** Círculo da magia no índice. */
  const circulo = (magia) => indice.find((x) => x.nome === magia.nome)?.circulo || 0;
  return { truques: todas.filter((m) => circulo(m) === 0), circulo1: todas.filter((m) => circulo(m) === 1) };
}

/** Desenha o passo Magias; abre a primeira aba com falta. */
export async function renderStepMagias(el) {
  const classe = personagem.classe;
  const info = CLASSES_INFO[classe];
  const temIniciadoEmMagia = (personagem.talentos || []).some((t) => nomeBaseTalento(t) === INICIADO);
  const indice = (await getIndiceMagias())?.magias || [];
  dadosCache.indiceMagias = indice;

  let linha = `<div class="info-box info">A classe <strong>${escHtml(classe)}</strong> não é conjuradora, mas você possui o talento <strong>Iniciado em Magia</strong>.</div>`;
  if (info?.conjurador) {
    const classeData = dadosCache.classeData || await getClasse(classe);
    const lista = (await getMagiasClasse(classe))?.lista_magias;
    if (!el.isConnected) return;
    const tabela = classeData?.tabela_caracteristicas;
    if (!tabela || !lista) { desenharFalha(el); return; }
    dadosCache.classeData = classeData;
    daClasse = separarPorCirculo(lista, indice);
    const espacos = getEspacosMagia(tabela, personagem.nivel)[1]?.total;
    linha = `<p class="magias-atributo">Atributo de conjuração: ${info.atributo_conjuracao}${
      espacos ? ` · ${espacos} ${espacos === 1 ? 'espaço' : 'espaços'} de 1º círculo` : ''}</p>`;
  }
  if (!el.isConnected) return;
  if (temIniciadoEmMagia) sincronizarInstancias();

  const lista = abas();
  const [pendente] = pendenciasDoPasso('magias', { personagem, escolhas: dadosCache }, montarCatalogo(dadosCache));
  aberta = lista.find((a) => a.id === pendente?.aba)?.id || lista[0]?.id || '';

  el.innerHTML = `
    <div class="criador-magias">
      <h3 class="escolha-titulo">${info?.conjurador ? `Magias do ${escHtml(classe)}` : 'Magias'}</h3>
      ${linha}
      <div class="criador-colunas">
        <div class="criador-principal">
          <div class="magias-abas" id="tabs-magias" role="tablist" aria-label="Escolhas de magia">
            ${lista.map((a) => `
              <button type="button" class="magias-aba" role="tab" data-aba="${a.id}" aria-controls="magias-painel">
                <span class="magias-aba-rotulo">${a.rotulo}</span><span class="magias-aba-conta"></span>
              </button>`).join('')}
          </div>
          <div class="search-box"><input type="text" id="busca-magia" placeholder="Buscar magia..." aria-label="Buscar magia" class="form-input"></div>
          <div id="magias-painel" role="tabpanel"></div>
        </div>
        <div id="magias-escolhidas" class="criador-lateral"></div>
      </div>
    </div>`;

  el.querySelectorAll('[data-aba]').forEach((botao) => botao.addEventListener('click', () => {
    if (botao.dataset.aba !== aberta) abrirAba(el, botao.dataset.aba);
  }));
  el.querySelector('#busca-magia').addEventListener('input', () => filtrar(el));
  el.querySelector('#magias-escolhidas').addEventListener('click', (e) => {
    const nome = e.target.closest('[data-magia-info]');
    if (nome) mostrarDetalheMagia(nome.dataset.magiaInfo, Number(nome.dataset.circulo));
  });
  await abrirAba(el, aberta);
}

/** Aviso de carga que falhou, com o botão que tenta de novo. */
function desenharFalha(el) {
  el.innerHTML = `
    <h3 class="escolha-titulo">Magias</h3>
    <div class="info-box warning">Não foi possível carregar as magias agora. Tente recarregar a lista.</div>
    <button type="button" class="btn btn-primary" id="btn-recarregar-magias">Recarregar magias</button>`;
  el.querySelector('#btn-recarregar-magias').addEventListener('click', async () => {
    await renderStepMagias(el);
    aoMudarCriacao();
  });
}

/** Mostra a aba `id`, com a busca limpa. */
async function abrirAba(el, id) {
  aberta = id;
  el.querySelectorAll('[data-aba]').forEach((botao) => {
    botao.setAttribute('aria-selected', String(botao.dataset.aba === id));
  });
  el.querySelector('#busca-magia').value = '';
  const painel = el.querySelector('#magias-painel');
  if (id.startsWith('talento-')) {
    // Conteúdo novo por abertura: a carga de uma aba abandonada não escreve na atual.
    const conteudo = document.createElement('div');
    painel.replaceChildren(conteudo);
    atualizar(el);
    await desenharTalento(conteudo, Number(id.split('-')[1]), () => atualizar(el));
    return;
  }
  painel.innerHTML = '<div id="magias-lista"></div>';
  desenharLista(el);
}

/** Atualiza os contadores das abas, a lista "Escolhidas" e a busca. */
function atualizar(el) {
  if (!el.isConnected) return;
  const lista = abas();
  for (const a of lista) {
    el.querySelector(`[data-aba="${a.id}"] .magias-aba-conta`).textContent = `${a.feitas} de ${a.total}`;
  }
  desenharEscolhidas(el, lista);
  filtrar(el);
}

/** Aplica a busca aos cards da aba aberta e diz quantos ela tem. */
function filtrar(el) {
  const busca = el.querySelector('#busca-magia');
  const cards = el.querySelectorAll('#magias-painel .opcao-card');
  const termo = semAcento(busca.value);
  cards.forEach((card) => { card.style.display = semAcento(card.textContent).includes(termo) ? '' : 'none'; });
  busca.placeholder = cards.length
    ? `Buscar entre ${cards.length} ${cards.length === 1 ? 'magia' : 'magias'}...` : 'Buscar magia...';
}

/** Uma seção por aba, com o contador e os nomes escolhidos. Só aparece a partir de 1.100 px. */
function desenharEscolhidas(el, lista) {
  /** Círculo da magia escolhida na aba, para o popup. */
  const circulo = (aba, nome) => {
    if (aba === 'truques') return 0;
    if (!aba.startsWith('talento-')) return 1;
    return personagem.iniciado_em_magia_instancias?.[Number(aba.split('-')[1])]?.magia === nome ? 1 : 0;
  };
  el.querySelector('#magias-escolhidas').innerHTML = `
    <h4>Escolhidas</h4>
    ${lista.map((a) => `
      <section>
        <h5>${a.rotulo} <span>${a.feitas} de ${a.total}</span></h5>
        ${a.nomes.length
          ? `<ul>${a.nomes.map((nome) => `<li><button type="button" data-magia-info="${escHtml(nome)}" data-circulo="${circulo(a.id, nome)}">${escHtml(nome)}</button></li>`).join('')}</ul>`
          : '<p>Nenhuma ainda</p>'}
      </section>`).join('')}`;
}

/** Nomes que outra fonte já dá, e que a classe não deve repetir. */
function jaObtidos(truque) {
  const instancias = personagem.iniciado_em_magia_instancias || [];
  const porTalento = new Set((personagem.talentos || []).some((t) => nomeBaseTalento(t) === INICIADO)
    ? instancias.flatMap((im) => (truque ? im.truques || [] : [im.magia])) : []);
  const pelaEspecie = new Set(truque ? obterTruquesEspecie(personagem.especie, personagem.tracos_escolhidos) : []);
  return { porTalento, pelaEspecie };
}

/** Cards da aba de classe aberta. */
function desenharLista(el) {
  const alvo = el.querySelector('#magias-lista');
  const preparando = aberta === 'preparadas';
  const truque = aberta === 'truques';
  const nota = aberta === 'magias'
    ? `Magias ${CLASSES_INFO[personagem.classe]?.tipo_conjuracao === 'conhecidas' ? 'conhecidas' : 'preparadas'} de 1º círculo.`
    : NOTAS[aberta];
  const notaHtml = nota ? `<p class="magias-nota">${nota}</p>` : '';

  const grimorio = Array.isArray(personagem.grimorio) ? personagem.grimorio : [];
  if (preparando && !grimorio.length) {
    alvo.innerHTML = `
      <p class="magias-vazio">Escolha primeiro as ${totalDa('grimorio')} magias do grimório.</p>
      <button type="button" class="btn btn-primary" id="btn-ir-grimorio">Ir para o grimório</button>`;
    alvo.querySelector('#btn-ir-grimorio').addEventListener('click', () => abrirAba(el, 'grimorio'));
    atualizar(el);
    return;
  }

  const magias = preparando
    ? grimorio.map((m) => daClasse.circulo1.find((x) => x.nome === m.nome) || { nome: m.nome })
    : truque ? daClasse.truques : daClasse.circulo1;
  const escolhidas = truque
    ? (personagem.magias_conhecidas || []).filter((m) => m.circulo === 0)
    : aberta === 'grimorio' ? grimorio : personagem.magias_preparadas || [];
  const nomes = new Set(escolhidas.map((m) => m.nome));
  const { porTalento, pelaEspecie } = preparando ? { porTalento: new Set(), pelaEspecie: new Set() } : jaObtidos(truque);

  alvo.innerHTML = notaHtml + (magias.length
    ? `<div class="opcao-grid densa">${magias.map((magia) => {
      const marcada = nomes.has(magia.nome);
      const doTalento = !marcada && porTalento.has(magia.nome);
      const daEspecie = !marcada && pelaEspecie.has(magia.nome);
      return cartaoMagia({
        magia, dados: preparando ? DADOS_DA_PREPARADA : DADOS_DA_CLASSE, marcada,
        bloqueada: doTalento || daEspecie,
        motivo: `${doTalento ? ' (já conhecido)' : ''}${daEspecie ? ' (já concedido pela espécie)' : ''}`,
        circulo: preparando ? '1º Círculo' : '',
      });
    }).join('')}</div>`
    : '<p class="magias-vazio">Nenhuma magia disponível neste círculo</p>');

  ligarCartoes(alvo, truque ? 0 : 1, (nome) => {
    if (!nomes.has(nome) && porTalento.has(nome)) {
      toast(`"${nome}" já é conhecido por Iniciado em Magia — escolha um diferente`, 'error');
      return;
    }
    if (!nomes.has(nome) && pelaEspecie.has(nome)) {
      toast(`"${nome}" já é concedido gratuitamente pela sua espécie — escolha um diferente`, 'error');
      return;
    }
    alternarMagia(nome);
    desenharLista(el);
  });
  atualizar(el);
}

/** Marca ou desmarca a magia na aba aberta, respeitando o limite dela. */
function alternarMagia(nome) {
  const limite = totalDa(aberta);
  if (aberta === 'truques') {
    const circulo = 0;
    const idx = (personagem.magias_conhecidas || []).findIndex(m => m.nome === nome);
    if (idx >= 0) {
      personagem.magias_conhecidas.splice(idx, 1);
    } else {
      const truquesAtual = personagem.magias_conhecidas.filter(m => m.circulo === 0).length;
      if (truquesAtual >= limite) { toast(`Máximo de ${limite} truques`, 'error'); return; }
      // No criador o personagem tem uma classe só: o espelho `personagem.classe` é o correto aqui.
      personagem.magias_conhecidas.push({ nome, circulo, ...(personagem.classe ? { classe: personagem.classe } : {}) });
    }
  } else if (aberta === 'grimorio') {
    if (!Array.isArray(personagem.grimorio)) personagem.grimorio = [];
    const idx = personagem.grimorio.findIndex((m) => m.nome === nome);
    if (idx >= 0) {
      personagem.grimorio.splice(idx, 1);
      // Fora do grimório, a magia deixa de estar preparada.
      personagem.magias_preparadas = (personagem.magias_preparadas || []).filter((m) => m.nome !== nome);
    } else if (personagem.grimorio.length >= limite) {
      toast(`Máximo de ${limite} magias no grimório`, 'error');
    } else {
      personagem.grimorio.push({ nome, circulo: 1 });
    }
  } else {
    const idx = (personagem.magias_preparadas || []).findIndex((m) => m.nome === nome);
    const conhecidas = aberta === 'magias' && CLASSES_INFO[personagem.classe]?.tipo_conjuracao === 'conhecidas';
    if (idx >= 0) {
      personagem.magias_preparadas.splice(idx, 1);
    } else if (personagem.magias_preparadas.length >= limite) {
      toast(`Máximo de ${limite} magias ${conhecidas ? 'conhecidas' : 'preparadas'}`, 'error');
    } else {
      personagem.magias_preparadas.push({ nome, circulo: 1, ...(personagem.classe ? { classe: personagem.classe } : {}) });
    }
  }
}
