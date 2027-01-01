// ============================================================
// Edição nos popups de classe, espécie e antecedente.
//
// O popup altera o personagem vivo sobre uma fotografia: sair sem confirmar
// a restaura; confirmar passa pela regra de troca (regras-criacao-troca.js)
// e mostra o aviso quando há algo a refazer ou a sair.
// ============================================================
import { carregarDadosEquipSheet } from '../itens-seletor.js';
import { aplicarTroca } from '../regras-criacao-troca.js';
import { abrirModal, escHtml, fecharModalTodos, toast } from '../utils.js';
import { montarCatalogo } from './catalogo.js';
import { trocarItemDaFerramenta } from './passo-equipamento.js';
import { aoMudarCriacao, dadosCache, definirEstado, estadoAtual, personagem } from './wizard.js';

// { estado, vivo, confirmando }: estado de antes do popup, o personagem que ele edita
// e se uma confirmação espera a carga do acervo.
let fotografia = null;

/** Guarda o estado da criação antes de um popup alterar o personagem. */
export function abrirEdicao() {
  fotografia = { estado: estadoAtual(), vivo: personagem };
}

/** True enquanto um popup edita o personagem; criador reaberto descarta a edição anterior. */
export function edicaoAberta() {
  return fotografia !== null && fotografia.vivo === personagem;
}

/** Volta o personagem à fotografia. Sem edição aberta (ou já confirmada), não faz nada. */
export function desfazerEdicao() {
  if (edicaoAberta()) definirEstado(fotografia.estado);
  fotografia = null;
}

/** HTML de uma lista do aviso; vazio quando não há itens. */
function listaDoAviso(titulo, itens) {
  if (!itens.length) return '';
  return `
    <section class="troca-lista">
      <h3>${titulo}</h3>
      <ul>${itens.map((item) => `<li>${escHtml(item)}</li>`).join('')}</ul>
    </section>`;
}

/** Abre sobre o popup o aviso com o efeito da troca. "Manter" fecha os dois e desfaz a edição. */
function abrirAviso({ refazer, sai, continua, avisos }, { nome, atual, aoTrocar }) {
  // Primeira escolha: não há opção anterior a manter.
  const [titulo, manter, trocar] = !atual ? [`Escolher ${nome}`, 'Cancelar', `Escolher ${nome}`]
    : atual === nome ? ['Mudar escolhas', 'Manter as escolhas atuais', 'Trocar para as novas escolhas']
      : [`Trocar ${atual} por ${nome}`, `Manter ${atual}`, `Trocar para ${nome}`];
  const corpo = `
    <div id="troca-aviso">
      ${avisos.map((aviso) => `<div class="info-box warning">${escHtml(aviso)}</div>`).join('')}
      ${listaDoAviso('Continua como está', continua)}
      ${listaDoAviso('Você escolhe de novo', refazer)}
      ${listaDoAviso('Sai do personagem', sai)}
    </div>`;
  abrirModal(titulo, corpo, `
    <button class="btn btn-secondary" data-troca-acao="manter">${escHtml(manter)}</button>
    <button class="btn btn-primary" data-troca-acao="trocar">${escHtml(trocar)}</button>
  `);
  document.querySelector('[data-troca-acao="manter"]').addEventListener('click', fecharModalTodos);
  document.querySelector('[data-troca-acao="trocar"]').addEventListener('click', aoTrocar);
}

/**
 * Confirma o popup: aplica a regra de troca e, havendo algo a refazer ou a sair, pergunta antes.
 * As escolhas do popup já devem estar no personagem; a opção em si (`nome`) ainda não.
 * @param {{tipo: 'classe'|'especie'|'antecedente', nome: string, classeData?: object, aoConcluir: Function}} opcoes `classeData` só vale para 'classe'.
 */
export async function confirmarEdicao({ tipo, nome, classeData, aoConcluir }) {
  if (!edicaoAberta() || fotografia.confirmando) return;
  const edicao = fotografia;
  const antes = edicao.estado;
  const proposto = estadoAtual();
  proposto.personagem[tipo] = nome;
  const dadosDaClasse = tipo === 'classe' ? classeData : dadosCache.classeData;
  const troca = aplicarTroca(antes, proposto, montarCatalogo({
    antecedentes: dadosCache.antecedentes,
    especies: dadosCache.especies,
    especiesIncompletas: dadosCache.especiesIncompletas,
    classeData: dadosDaClasse,
    classeDataAnterior: dadosCache.classeData,
  }));

  if (troca.remontarPacote) {
    edicao.confirmando = true;
    const acervo = await carregarDadosEquipSheet();
    edicao.confirmando = false;
    // Popup fechado durante a carga: a edição já foi desfeita.
    if (fotografia !== edicao || !edicaoAberta()) return;
    trocarItemDaFerramenta(troca.estado.personagem, antes.personagem.escolhas_antecedente, acervo);
  }

  /** Grava o resultado da troca, fecha os popups e redesenha o passo, a trilha e a linha "Falta". */
  const concluir = () => {
    definirEstado(troca.estado);
    dadosCache.classeData = dadosDaClasse;
    fotografia = null;
    fecharModalTodos();
    aoConcluir();
    aoMudarCriacao();
  };
  if (troca.refazer.length || troca.sai.length) {
    abrirAviso(troca, { nome, atual: antes.personagem[tipo], aoTrocar: concluir });
    return;
  }
  concluir();
  troca.avisos.forEach((aviso) => toast(aviso, 'info'));
}
