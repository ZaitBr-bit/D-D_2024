// Magia adicionada manualmente: modal de inclusão, motivo e remoção.
import { montarSeletor } from '../ui-opcoes.js';
import { deMagias } from '../opcoes-dominio.js';
import { abrirModal, escHtml, fecharModalTodos, toast } from '../utils.js';
import {
  ORIGEM_MAGIA_MANUAL, circuloMaximoDasReservas, listaDestinoMagiaManual,
  magiasAdicionaveis, montarEntradaMagiaManual, nomesDeMagiasDoPersonagem,
} from '../regras-magias-manuais.js';
import { char, indiceMagiasCache, salvar } from './estado.js';
import { reservasDeEspacos } from './reservas-espacos.js';
import { superficiesDaFicha } from './contexto-classe.js';
import { renderFichaCompleta } from './ficha.js';

/** Entrada manual com este nome nas preparadas ou nos truques, ou undefined. */
function entradaManual(nome) {
  return [...(char.magias_preparadas || []), ...(char.magias_conhecidas || [])]
    .find(m => m.nome === nome && m.origem === ORIGEM_MAGIA_MANUAL);
}

/** Bloco com o motivo da adição, ou '' quando não há. */
export function motivoMagiaManualHtml(nome) {
  const motivo = entradaManual(nome)?.observacao;
  return motivo ? `<div class="magia-motivo-manual" style="margin-bottom:6px"><strong>Motivo:</strong> ${escHtml(motivo)}</div>` : '';
}

/** Segundo passo: motivo e classe da magia escolhida, sobre o seletor. */
function abrirModalConfirmarMagiaManual(magia) {
  const classes = superficiesDaFicha(char).map(s => s.classe);
  abrirModal(`Adicionar ${escHtml(magia.nome)}`, `
    ${classes.length > 1 ? `
      <label class="form-label" for="magia-manual-classe">Classe (define CD e ataque)</label>
      <select class="form-input" id="magia-manual-classe">
        ${classes.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('')}
      </select>` : ''}
    <label class="form-label" for="magia-manual-motivo">Motivo (opcional)</label>
    <textarea class="form-input" id="magia-manual-motivo" rows="3"></textarea>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Voltar</button><button class="btn btn-primary" id="btn-salvar-magia-manual">Salvar</button>');

  document.getElementById('btn-salvar-magia-manual').addEventListener('click', () => {
    const lista = listaDestinoMagiaManual(magia.circulo);
    if (!Array.isArray(char[lista])) char[lista] = [];
    char[lista].push(montarEntradaMagiaManual({
      nome: magia.nome,
      circulo: magia.circulo,
      observacao: document.getElementById('magia-manual-motivo').value,
      classe: document.getElementById('magia-manual-classe')?.value || classes[0],
    }));
    fecharModalTodos();
    salvar();
    renderFichaCompleta();
    toast(`${magia.nome} adicionada.`, 'success');
  });
}

/** Abre o modal de inclusão: seletor de cards até o círculo máximo do personagem. */
export function abrirModalAdicionarMagiaManual() {
  const teto = circuloMaximoDasReservas(reservasDeEspacos());
  const disponiveis = magiasAdicionaveis(indiceMagiasCache, teto)
    .slice().sort((a, b) => a.circulo - b.circulo || a.nome.localeCompare(b.nome, 'pt-BR'));
  const opcoes = deMagias(disponiveis, { jaTem: nomesDeMagiasDoPersonagem(char) });

  abrirModal('Adicionar Magia', `
    <p style="font-size:0.8rem;color:var(--text-muted)">Fica sempre preparada e não conta no limite.</p>
    <div id="magia-manual-seletor"></div>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-confirmar-magia-manual" disabled>Adicionar</button>');

  const botao = document.getElementById('btn-confirmar-magia-manual');
  let escolhida = null;
  montarSeletor(document.getElementById('magia-manual-seletor'), {
    opcoes,
    busca: true,
    filtros: [...new Set(opcoes.map(o => o.grupo))],
    aoMudar: (ids) => {
      escolhida = disponiveis.find(m => m.nome === ids[0]) || null;
      botao.disabled = !escolhida;
    },
  });

  botao.addEventListener('click', () => {
    if (escolhida) abrirModalConfirmarMagiaManual(escolhida);
  });
}

/** Pede confirmação e remove a magia adicionada manualmente. */
export function removerMagiaManual(nome) {
  abrirModal('Remover magia adicionada', `<p>Remover <strong>${escHtml(nome)}</strong>?</p>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-danger" id="btn-confirmar-remover-magia-manual">Remover</button>');
  document.getElementById('btn-confirmar-remover-magia-manual')?.addEventListener('click', () => {
    const manter = m => !(m.nome === nome && m.origem === ORIGEM_MAGIA_MANUAL);
    char.magias_preparadas = (char.magias_preparadas || []).filter(manter);
    char.magias_conhecidas = (char.magias_conhecidas || []).filter(manter);
    window.fecharModal();
    salvar();
    renderFichaCompleta();
    toast(`${nome} removida.`, 'success');
  });
}

/** Liga o botão de inclusão e os botões de remover dos cards. */
export function setupEventosMagiasManuais() {
  document.getElementById('btn-add-magia-manual')?.addEventListener('click', () => abrirModalAdicionarMagiaManual());
  document.querySelectorAll('[data-magia-manual-acao="remover"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      removerMagiaManual(btn.dataset.magiaManualNome);
    });
  });
}
