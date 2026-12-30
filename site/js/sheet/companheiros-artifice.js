// ============================================================
// Ficha: grupo "Companheiros do Artífice" do card "Em campo" -- linhas do Defensor
// de Aço, Canhão Místico e Servo Homúnculo; ficha e outras ações no popup.
// ============================================================
import { char, salvar } from './estado.js';
import { personagemDaTela } from './forma-numeros.js';
import { escHtml, toast, bonusProficiencia } from '../utils.js';
import { getCriaturasArtifice } from '../db.js';
import { nivelNa, nivelTotal } from '../regras-multiclasse.js';
import { modInt } from '../regras-artifice.js';
import { comQuadrados } from '../regras-distancia.js';
import {
  companheirosDisponiveis, estadoCompanheiros, estatisticasCriatura, maxInstancias, criarCompanheiro,
  dispensarCompanheiro, ajustarPVCompanheiro, usarRepararDefensor, reviverDefensor, usosRepararDefensor, vagasCanhao,
} from '../regras-criaturas-artifice.js';
import { consumirEspacoMagiaDisponivel } from './magias.js';
import { reservasDeEspacos } from './reservas-espacos.js';
import { renderFichaCompleta } from './ficha.js';
import { abrirModalPVCriatura } from './pv-criatura.js';
import { abrirPopupCriatura, linhaCriatura } from './criatura-linha.js';

let _criaturas = [];

/** Carrega criaturas.json uma vez (chamado antes do primeiro render da ficha). */
export async function carregarCriaturasArtifice() {
  if (!_criaturas.length) _criaturas = (await getCriaturasArtifice())?.criaturas || [];
}

/** Círculo usado para o Servo Homúnculo: o da instância, ou 2. */
function circuloServo(inst) {
  return Number(inst?.circulo) || 2;
}

/** Nome exibido: número do canhão e círculo do servo. */
function nomeInstancia(criatura, i, inst) {
  const id = criatura.id;
  return `${criatura.nome}${maxInstancias(id, char) > 1 ? ` ${i + 1}` : ''}${id === 'servo-homunculo' ? ` (${circuloServo(inst)}º círculo)` : ''}`;
}

/** Se a instância é o Defensor de Aço em 0 PV. */
function estaDestruido(id, inst) {
  return id === 'defensor-de-aco' && inst.pv_atual <= 0;
}

/** Linha de uma instância: Dano e Cura, ou só Reviver no defensor destruído. */
function linha(criatura, i, inst) {
  const est = estatisticasCriatura(criatura, personagemDaTela(), { circulo: circuloServo(inst) });
  const id = criatura.id;
  const destruido = estaDestruido(id, inst);
  const dados = `data-companheiro="${escHtml(id)}" data-i="${i}" data-pv-max="${est.pvMax}"`;
  return linhaCriatura({
    nome: nomeInstancia(criatura, i, inst),
    detalhes: [`PV ${inst.pv_atual}/${est.pvMax}`, `CA ${est.ca}`, ...(destruido ? ['Destruído'] : [])],
    atributos: `data-companheiro-cartao="${escHtml(id)}" data-i="${i}"`,
    acoesHtml: destruido
      ? '<button class="btn btn-sm btn-accent" data-artifice-acao="defensor-reviver">Reviver (gasta espaço)</button>'
      : `<button class="btn btn-sm btn-danger" data-artifice-acao="companheiro-dano" ${dados}>Dano</button>
        <button class="btn btn-sm btn-success" data-artifice-acao="companheiro-cura" ${dados}>Cura</button>`,
  });
}

/** Popup da instância: deslocamento, ações, traços, reações e as demais ações. */
function abrirFichaCompanheiro(id, i) {
  const criatura = _criaturas.find((c) => c.id === id);
  const inst = (estadoCompanheiros(char).companheiros[id] || [])[i];
  if (!criatura || !inst) return;
  const est = estatisticasCriatura(criatura, personagemDaTela(), { circulo: circuloServo(inst) });
  const { max: maxReparar, disponiveis: restantes } = usosRepararDefensor(char);
  const corpo = `
    ${criatura.deslocamento ? `<p style="color:var(--text-muted)">${escHtml(comQuadrados(criatura.deslocamento))}</p>` : ''}
    ${est.acoes.filter((a) => !a.nome.startsWith('Reparar')).map((a) => `<p><strong>${escHtml(a.nome)}.</strong> ${escHtml(a.texto)}</p>`).join('')}
    ${(criatura.tracos || []).map((t) => `<p><strong>${escHtml(t.nome)}.</strong> ${escHtml(t.descricao)}</p>`).join('')}
    ${est.reacoes.map((t) => `<p><strong>${escHtml(t.nome)} (Reação).</strong> ${escHtml(t.texto)}</p>`).join('')}`;
  const acoes = `
    ${id === 'defensor-de-aco' && !estaDestruido(id, inst) ? `<button class="btn btn-sm btn-accent" data-artifice-acao="defensor-reparar"${restantes ? '' : ' disabled'}>Reparar (${restantes}/${maxReparar})</button>` : ''}
    ${id === 'canhao-mistico' && (nivelNa(char, 'Artífice') || 0) >= 9 ? `<button class="btn btn-sm btn-danger" data-artifice-acao="canhao-detonar" data-i="${i}">Detonar</button>` : ''}
    <button class="btn btn-sm btn-secondary" data-artifice-acao="companheiro-dispensar" data-companheiro="${escHtml(id)}" data-i="${i}">Dispensar</button>`;
  abrirPopupCriatura(nomeInstancia(criatura, i, inst), corpo, acoes, setupEventosCompanheirosArtifice);
}

/** Botões de criação de um companheiro (canhão: grátis ou, depois de usada a criação grátis, gastando espaço). */
function botoesCriar(id, e) {
  if (id === 'canhao-mistico') {
    return e.canhao_gratis_usado
      ? `<button class="btn btn-sm btn-secondary" data-artifice-acao="companheiro-criar-espaco" data-companheiro="${escHtml(id)}">${vagasCanhao(char) > 1 ? 'Criar 2 canhões gastando 2 espaços' : 'Criar gastando espaço'}</button>`
      : `<button class="btn btn-sm btn-accent" data-artifice-acao="companheiro-criar" data-companheiro="${escHtml(id)}">${vagasCanhao(char) > 1 ? 'Criar 2 canhões (grátis)' : 'Criar canhão (grátis)'}</button>`;
  }
  if (id === 'servo-homunculo') {
    return `<select class="form-input" style="width:auto" id="servo-circulo">${[2, 3, 4, 5].map((c) => `<option value="${c}">${c}º círculo</option>`).join('')}</select>
           <button class="btn btn-sm btn-accent" data-artifice-acao="companheiro-criar" data-companheiro="${escHtml(id)}">Registrar servo</button>
           <span style="font-size:0.75rem;color:var(--text-muted)">Magia já lançada na lista de magias</span>`;
  }
  return `<button class="btn btn-sm btn-accent" data-artifice-acao="companheiro-criar" data-companheiro="${escHtml(id)}">Criar</button>`;
}

/** HTML do grupo; vazio quando o personagem não tem companheiro disponível. */
export function renderSecaoCompanheirosArtifice() {
  const ids = companheirosDisponiveis(char);
  if (!ids.length || !_criaturas.length) return '';
  const e = estadoCompanheiros(char);
  const blocos = ids.map((id) => {
    const criatura = _criaturas.find((c) => c.id === id);
    if (!criatura) return '';
    const lista = e.companheiros[id] || [];
    const criar = lista.length < maxInstancias(id, char) ? botoesCriar(id, e) : '';
    const botoes = criar ? `<div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">${criar}</div>` : '';
    return `${lista.map((inst, i) => linha(criatura, i, inst)).join('')}${botoes}`;
  }).join('');
  return `<div id="secao-companheiros-artifice">${blocos}</div>`;
}

/** PV máximo da instância (para criar e aplicar PV). */
function pvMaxDe(id, inst) {
  const criatura = _criaturas.find((c) => c.id === id);
  return criatura ? estatisticasCriatura(criatura, personagemDaTela(), { circulo: circuloServo(inst) }).pvMax : 0;
}

/**
 * Cria o companheiro. O espaço de magia só é gasto quando o canhão já usou a
 * criação grátis e ainda há vaga; devolve false (sem gastar nada) se não puder criar.
 */
function criarPelaFicha(id, gastouEspaco) {
  const e = estadoCompanheiros(char);
  const circulo = id === 'servo-homunculo' ? Number(document.getElementById('servo-circulo')?.value || 2) : 2;
  if (id === 'canhao-mistico') {
    const vaga = (e.companheiros[id] || []).length < maxInstancias(id, char);
    if (!vaga) { toast('Não é possível criar agora.', 'error'); return false; }
    if (gastouEspaco && !e.canhao_gratis_usado) { toast('A criação grátis ainda está disponível.', 'error'); return false; }
    if (!gastouEspaco && e.canhao_gratis_usado) { toast('A criação grátis já foi usada neste Descanso Longo.', 'error'); return false; }
    if (gastouEspaco) {
      // Um espaço por canhão criado; confere todos antes de gastar qualquer um.
      const necessarios = vagasCanhao(char);
      const disponiveis = reservasDeEspacos().filter((r) => r.fonte === 'conjuracao').reduce((s, r) => s + r.disponiveis, 0);
      if (disponiveis < necessarios) { toast(`Sem espaço de magia suficiente (${necessarios} necessário(s)).`, 'error'); return false; }
      for (let k = 0; k < necessarios; k++) consumirEspacoMagiaDisponivel(1);
    }
  }
  if (!criarCompanheiro(char, id, pvMaxDe(id, { circulo }), { circulo, gastouEspaco })) { toast('Não é possível criar agora.', 'error'); return false; }
  return true;
}

/** Reviver o Defensor de Aço em 0 PV: gasta um espaço de magia e restaura todos os PV. Falha sem gastar nada se ele não está em 0 PV ou não há espaço. */
function reviverPelaFicha() {
  const inst = (estadoCompanheiros(char).companheiros['defensor-de-aco'] || [])[0];
  if (!inst || inst.pv_atual > 0) { toast('O defensor não está destruído.', 'error'); return false; }
  if (!consumirEspacoMagiaDisponivel(1)) { toast('Sem espaço de magia disponível.', 'error'); return false; }
  reviverDefensor(char, pvMaxDe('defensor-de-aco', inst));
  toast('Defensor de Aço restaurado com todos os PV.', 'success');
  return true;
}

/**
 * Liga as linhas e os botões do grupo, na ficha ou no popup (o ouvinte geral de
 * setupEventosArtifice ignora estas ações).
 */
export function setupEventosCompanheirosArtifice(raiz = document) {
  // Na página, só o grupo: outros botões do Artífice também usam data-artifice-acao.
  const escopo = raiz === document ? '#secao-companheiros-artifice ' : '';
  raiz.querySelectorAll(`${escopo}[data-companheiro-cartao]`).forEach((el) => el.addEventListener('click', (ev) => {
    if (ev.target.closest('button, input')) return;
    abrirFichaCompanheiro(el.dataset.companheiroCartao, Number(el.dataset.i));
  }));
  raiz.querySelectorAll(`${escopo}[data-artifice-acao]`).forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const acao = btn.dataset.artificeAcao;
      const id = btn.dataset.companheiro;
      const i = Number(btn.dataset.i);
      if (acao === 'companheiro-criar' || acao === 'companheiro-criar-espaco') {
        if (!criarPelaFicha(id, acao === 'companheiro-criar-espaco')) return;
      } else if (acao === 'companheiro-dispensar') {
        dispensarCompanheiro(char, id, i);
      } else if (acao === 'companheiro-dano' || acao === 'companheiro-cura') {
        // Mesmo modal de dano/cura do personagem; grava e redesenha só ao confirmar.
        const dano = acao === 'companheiro-dano';
        const pvMax = Number(btn.dataset.pvMax);
        const criatura = _criaturas.find((c) => c.id === id);
        abrirModalPVCriatura({
          nome: criatura?.nome || 'Companheiro', tipo: dano ? 'dano' : 'cura',
          aoAplicar: (valor) => {
            ajustarPVCompanheiro(char, id, i, dano ? -valor : valor, pvMax);
            salvar();
            renderFichaCompleta();
          },
        });
        return;
      } else if (acao === 'defensor-reparar') {
        if (!usarRepararDefensor(char)) { toast('Reparar esgotado até o Descanso Longo.', 'error'); return; }
        toast('Reparar: 2d8 + mod. Int PV (role e aplique).', 'info');
      } else if (acao === 'defensor-reviver') {
        if (!reviverPelaFicha()) return;
      } else if (acao === 'canhao-detonar') {
        dispensarCompanheiro(char, 'canhao-mistico', i);
        const cdDetonar = 8 + bonusProficiencia(nivelTotal(char)) + modInt(personagemDaTela());
        toast(`Quando o canhão sofre dano, Detonar (Reação, você a até 18 m dele): criaturas a até 6 m do canhão fazem salvaguarda de Destreza (CD ${cdDetonar}); 3d10 de dano Energético (metade no sucesso).`, 'info');
      } else return;
      salvar();
      renderFichaCompleta();
    });
  });
}
