// ============================================================
// Iniciado em Magia no passo Magias: lista, atributo, 2 truques e 1 magia de
// 1º círculo de cada instância do talento.
// ============================================================
import { ATRIBUTOS_NOMES } from '../dados-classes.js';
import { getMagiasClasse } from '../db.js';
import { abrirModal, escHtml, fecharModal, nomesMagiaCirculo1Conhecidas, toast } from '../utils.js';
import { casarInstancias, origensIniciadoEmMagia } from '../regras-criacao-troca.js';
import { cartaoMagia, ligarCartoes } from './magias-cartao.js';
import { obterTruquesEspecie } from './comum.js';
import { personagem } from './wizard.js';

const LISTAS = ['Clérigo', 'Druida', 'Mago'];
const ATRIBUTOS = ['inteligencia', 'sabedoria', 'carisma'];
const DADOS_DO_CARD = ['data-im-magia', 'data-im-check', 'data-im-info'];

/** Deixa uma instância por talento, na ordem deles, com a lista fixa do antecedente. */
export function sincronizarInstancias() {
  // Migra o formato antigo (objeto único).
  if (personagem.iniciado_em_magia?.lista && !(personagem.iniciado_em_magia_instancias || []).length) {
    personagem.iniciado_em_magia_instancias = [{ ...personagem.iniciado_em_magia }];
  }
  delete personagem.iniciado_em_magia;

  // Casa pela origem do talento e, sem ela, pela posição.
  const origens = origensIniciadoEmMagia(personagem);
  const casadas = casarInstancias(personagem.iniciado_em_magia_instancias, origens);
  personagem.iniciado_em_magia_instancias = origens.map(({ origem, listaFixa }, i) => {
    const im = casadas[i] || { lista: '', atributo: '', truques: [], magia: '' };
    im.origem = origem;
    if (listaFixa && im.lista !== listaFixa) {
      im.lista = listaFixa;
      im.truques = [];
      im.magia = '';
    }
    return im;
  });
}

/** Nomes já obtidos em outra fonte (outra instância, classe ou espécie). */
function nomesJaEscolhidos(indice, truque) {
  const nomes = new Set();
  personagem.iniciado_em_magia_instancias.forEach((outra, i) => {
    if (i === indice) return;
    if (truque) (outra.truques || []).forEach((n) => nomes.add(n));
    else if (outra.magia) nomes.add(outra.magia);
  });
  if (truque) {
    (personagem.magias_conhecidas || []).filter((m) => m.circulo === 0).forEach((m) => nomes.add(m.nome));
    obterTruquesEspecie(personagem.especie, personagem.tracos_escolhidos).forEach((n) => nomes.add(n));
  } else {
    nomesMagiaCirculo1Conhecidas(personagem).forEach((n) => nomes.add(n));
  }
  return nomes;
}

/** Barra de opções; `opcoes` são { valor, rotulo, desabilitada }. */
function barra(id, titulo, opcoes, atual) {
  return `
    <div class="segmentado" id="${id}" role="radiogroup" aria-label="${titulo}">
      ${opcoes.map(({ valor, rotulo, desabilitada }) => `
        <label><input type="radio" name="${id}" value="${valor}" ${valor === atual ? 'checked' : ''} ${desabilitada ? 'disabled' : ''}><span>${rotulo}</span></label>`).join('')}
    </div>`;
}

/**
 * Desenha a aba do talento de índice `indice` em `el`.
 *
 * @param {HTMLElement} el Conteúdo da aba.
 * @param {number} indice Posição em `personagem.iniciado_em_magia_instancias`.
 * @param {Function} aoMudar Chamada quando os cards ou as escolhas mudam.
 */
export async function desenharTalento(el, indice, aoMudar) {
  const instancias = personagem.iniciado_em_magia_instancias;
  const im = instancias[indice];
  const { listaFixa, origem } = origensIniciadoEmMagia(personagem)[indice];
  const idLista = `im-lista-${indice}`;
  const listas = LISTAS.map((lista) => {
    const usada = instancias.some((outra, i) => i !== indice && outra.lista === lista);
    return { valor: lista, rotulo: usada ? `${lista} (já usada)` : lista, desabilitada: usada };
  });

  el.innerHTML = `
    <div class="magias-talento">
      <h4 class="magias-talento-titulo">Iniciado em Magia${instancias.length > 1 ? ` (${indice + 1} de ${instancias.length})` : ''}</h4>
      <p class="magias-campo">Lista de magias</p>
      ${listaFixa
        ? `<p class="magias-lista-fixa" id="${idLista}">Lista do ${listaFixa}, dada ${origem === 'antecedente' ? 'pelo antecedente' : 'pela espécie'}</p>`
        : barra(idLista, 'Lista de magias', listas, im.lista)}
      <p class="magias-campo">Atributo de conjuração</p>
      ${barra(`im-atributo-${indice}`, 'Atributo de conjuração',
        ATRIBUTOS.map((a) => ({ valor: a, rotulo: ATRIBUTOS_NOMES[a] })), im.atributo)}
      <div id="im-magias-area-${indice}"></div>
    </div>`;

  /** Marca na barra a lista gravada no personagem. */
  const marcarListaGravada = () => el.querySelectorAll(`input[name="${idLista}"]`)
    .forEach((radio) => { radio.checked = radio.value === im.lista; });

  /** Grava a lista nova, sem as magias da anterior, e redesenha a aba. */
  const aplicarLista = (lista) => {
    Object.assign(im, { lista, truques: [], magia: '' });
    desenharTalento(el, indice, aoMudar);
    el.querySelector(`input[name="${idLista}"]:checked`)?.focus({ preventScroll: true });
    aoMudar();
  };

  /** Troca a lista; com truque ou magia marcada, pede confirmação. */
  const trocarLista = (lista) => {
    // Seta do teclado com o aviso aberto não empilha outro.
    if (document.getElementById('modal-overlay').style.display === 'flex') { marcarListaGravada(); return; }
    const saem = [...im.truques, im.magia].filter(Boolean);
    if (!saem.length) { aplicarLista(lista); return; }
    let trocou = false;
    abrirModal('Trocar lista de magias',
      `<p>Trocar a lista para ${lista}? Saem: ${saem.map(escHtml).join(', ')}.</p>`,
      `<button type="button" class="btn btn-primary" id="btn-trocar-lista">Trocar</button>
       <button type="button" class="btn btn-secondary" id="btn-manter-lista" onclick="fecharModal()">Manter ${escHtml(im.lista)}</button>`,
      () => { if (!trocou) marcarListaGravada(); });
    document.getElementById('btn-trocar-lista').addEventListener('click', () => {
      if (trocou) return;
      trocou = true;
      fecharModal();
      if (el.isConnected) aplicarLista(lista);
    });
    document.getElementById('btn-manter-lista').focus();
  };

  el.querySelectorAll(`input[name="${idLista}"]`).forEach((radio) => {
    radio.addEventListener('change', () => trocarLista(radio.value));
  });
  el.querySelectorAll(`input[name="im-atributo-${indice}"]`).forEach((radio) => {
    radio.addEventListener('change', () => { im.atributo = radio.value; });
  });

  await desenharEscolhas(el, indice, aoMudar);
}

/** Abas "Truques" e "1º círculo" com os cards da lista escolhida. */
async function desenharEscolhas(el, indice, aoMudar) {
  const im = personagem.iniciado_em_magia_instancias[indice];
  const area = el.querySelector(`#im-magias-area-${indice}`);
  if (!im.lista) {
    area.innerHTML = '<p class="magias-vazio">Selecione uma lista de magias acima</p>';
    aoMudar();
    return;
  }

  const dados = await getMagiasClasse(im.lista);
  // A aba pode ter sido trocada ou redesenhada durante a carga.
  if (!area.isConnected) return;
  if (!dados?.lista_magias) {
    area.innerHTML = `
      <div class="info-box warning">Não foi possível carregar as magias agora. Tente recarregar a lista.</div>
      <button type="button" class="btn btn-primary" id="btn-recarregar-magias">Recarregar magias</button>`;
    area.querySelector('#btn-recarregar-magias').addEventListener('click', () => desenharEscolhas(el, indice, aoMudar));
    aoMudar();
    return;
  }

  const porAba = {
    truques: (dados.lista_magias['Truques'] || []).map((m) => (typeof m === 'string' ? { nome: m } : m)),
    c1: (dados.lista_magias['1º Círculo'] || []).map((m) => (typeof m === 'string' ? { nome: m } : m)),
  };
  area.innerHTML = `
    <div class="tabs" id="tabs-im-${indice}" role="tablist">
      <button type="button" class="tab" role="tab" data-im-tab="truques">Truques <span></span></button>
      <button type="button" class="tab" role="tab" data-im-tab="c1">1º círculo <span></span></button>
    </div>
    <div id="im-lista-magias-${indice}"></div>`;
  const lista = area.querySelector(`#im-lista-magias-${indice}`);
  let aba = 'truques';

  /** Desenha os cards da aba aberta e os contadores das duas. */
  const desenhar = () => {
    const truque = aba === 'truques';
    const jaEscolhidos = nomesJaEscolhidos(indice, truque);

    area.querySelectorAll('[data-im-tab]').forEach((botao) => {
      const ativa = botao.dataset.imTab === aba;
      botao.classList.toggle('active', ativa);
      botao.setAttribute('aria-selected', String(ativa));
      botao.querySelector('span').textContent = botao.dataset.imTab === 'truques'
        ? `${im.truques.length} de 2` : `${im.magia ? 1 : 0} de 1`;
    });
    lista.innerHTML = porAba[aba].length
      ? `<div class="opcao-grid densa">${porAba[aba].map((magia) => {
        const marcada = truque ? im.truques.includes(magia.nome) : im.magia === magia.nome;
        const conhecida = !marcada && jaEscolhidos.has(magia.nome);
        return cartaoMagia({
          magia, dados: DADOS_DO_CARD, marcada, bloqueada: truque && conhecida,
          motivo: conhecida ? ' (já conhecido)' : '',
        });
      }).join('')}</div>`
      : '<p class="magias-vazio">Nenhuma magia disponível</p>';
    ligarCartoes(lista, truque ? 0 : 1, marcar);
    aoMudar();
  };

  /** Marca ou desmarca o truque ou a magia. */
  const marcar = (nome) => {
    if (aba === 'truques') {
      const i = im.truques.indexOf(nome);
      if (i >= 0) im.truques.splice(i, 1);
      else if (nomesJaEscolhidos(indice, true).has(nome)) {
        toast(`"${nome}" já é conhecido por outra fonte — escolha um diferente`, 'error');
        return;
      } else if (im.truques.length >= 2) { toast('Máximo de 2 truques para Iniciado em Magia', 'error'); return; }
      else im.truques.push(nome);
    } else if (im.magia === nome) {
      im.magia = '';
    } else if (personagem.iniciado_em_magia_instancias.some((outra, i) => i !== indice && outra.magia === nome)) {
      toast(`"${nome}" já foi escolhido por outra instância de Iniciado em Magia — escolha outra`, 'error');
      return;
    } else {
      im.magia = nome;
    }
    desenhar();
  };

  area.querySelectorAll('[data-im-tab]').forEach((botao) => botao.addEventListener('click', () => {
    aba = botao.dataset.imTab;
    desenhar();
  }));
  desenhar();
}
