// ============================================================
// Histórico de níveis na ficha: botão, lista de níveis e confirmação da volta.
// As regras ficam em regras-historico-niveis.js.
// ============================================================
import { getClasse, getItensMagicos } from '../db.js';
import { compararNiveis, removerItensDoNivel, restaurarNivel } from '../regras-historico-niveis.js';
import { classesDe, nivelNa, nivelTotal } from '../regras-multiclasse.js';
import { ehArmeiroAprimorado, itensMagicosMax, itensReplicados } from '../regras-planos-artifice.js';
import { salvarPersonagem } from '../store.js';
import { renderSheet } from '../pages/sheet.js';
import { abrirModal, escHtml, fecharModalTodos, toast } from '../utils.js';
import { char, containerRef, definirChar } from './estado.js';

/** Acima deste tamanho a lista de um grupo vai para um bloco recolhido. */
const MAX_NOMES_A_VISTA = 6;

/** Botão que abre o histórico; vazio quando a ficha não tem foto. */
export function botaoHistoricoNiveis() {
  if (!char.historico_niveis?.length) return '';
  return '<button class="btn btn-sm btn-secondary no-print" id="btn-historico-niveis" title="Histórico de níveis">↩ Níveis</button>';
}

/** Liga o botão do histórico; chamado a cada render da ficha. */
export function ligarHistoricoNiveis() {
  document.getElementById('btn-historico-niveis')?.addEventListener('click', abrirLista);
}

/** Divisão de classes de um nível, já escapada. */
function textoClasses(classes) {
  return (classes || []).map((c) => `${escHtml(c.classe)} ${escHtml(c.nivel)}`).join(' / ');
}

/** Data da foto em pt-BR; vazio se não houver data legível. */
function textoData(em) {
  const data = new Date(em || '');
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleDateString('pt-BR');
}

/** Card de um nível; o atual não tem ação e os de cima são do caminho anterior. */
function cardNivel(nivel, classes, detalhe, atual) {
  if (nivel === atual) {
    return `<div class="opcao-card selecionada" style="cursor:default;text-align:left;font-size:inherit"><strong>Nível ${nivel}</strong> · ${textoClasses(classes)} <span class="badge">atual</span></div>`;
  }
  const selo = nivel > atual ? ' <span class="badge">caminho anterior</span>' : '';
  return `<button type="button" class="opcao-card" data-historico-nivel-acao="ver" data-nivel="${nivel}" style="display:block;width:100%;text-align:left">`
    + `<strong>Nível ${nivel}</strong> · ${textoClasses(classes)}${selo}<div style="font-size:0.75rem;color:var(--text-muted)">${detalhe}</div></button>`;
}

/** Popup com um card por nível, do maior para o menor. */
function abrirLista() {
  const atual = nivelTotal(char);
  const niveis = char.historico_niveis
    .filter((f) => f.nivel !== atual)
    .map((f) => ({ nivel: f.nivel, classes: Array.isArray(f.classes) ? f.classes : classesDe(f.dados), detalhe: textoData(f.em) }));
  niveis.push({ nivel: atual, classes: classesDe(char), detalhe: '' });
  const cards = niveis.sort((a, b) => b.nivel - a.nivel).map((n) => cardNivel(n.nivel, n.classes, n.detalhe, atual)).join('');
  abrirModal('Histórico de níveis', `<div style="display:flex;flex-direction:column;gap:8px">${cards}</div>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Fechar</button>');
  document.querySelectorAll('[data-historico-nivel-acao="ver"]').forEach((botao) => {
    botao.addEventListener('click', async () => {
      // Desabilitado enquanto carrega: um segundo toque empilharia outra confirmação.
      botao.disabled = true;
      try {
        await confirmarVolta(Number(botao.dataset.nivel));
      } catch (err) {
        avisarErro(err);
      } finally {
        botao.disabled = false;
      }
    });
  });
}

/** Mostra a falha ao montar ou gravar a volta. */
function avisarErro(err) {
  console.warn('Histórico de níveis:', err?.message);
  const semEspaco = err?.name === 'QuotaExceededError';
  toast(`Não foi possível voltar de nível${semEspaco ? ': sem espaço no aparelho' : ''}.`, 'error');
}

/** Ficha como ficará no `nivel`, já sem os itens que o nível não sustenta; null se não há foto. */
async function montarCopia(nivel) {
  const copia = restaurarNivel(char, nivel);
  if (!copia) return null;
  let ctx = { acervo: [], maxItens: 0, armeiro: false };
  if (itensReplicados(copia).length && nivelNa(copia, 'Artífice')) {
    const [classe, acervo] = await Promise.all([getClasse('Artífice'), getItensMagicos()]);
    // Sem os dados, o corte por limite apagaria item que o nível ainda sustenta.
    if (!classe?.tabela_caracteristicas || !acervo?.itens) throw new Error('dados do Artífice não carregados');
    ctx = {
      acervo: acervo.itens, maxItens: itensMagicosMax(classe?.tabela_caracteristicas, copia),
      armeiro: ehArmeiroAprimorado(copia),
    };
  }
  removerItensDoNivel(copia, ctx);
  return copia;
}

/** Um grupo de nomes: linha simples ou bloco recolhido quando é longo. */
function htmlGrupo(sentido, { grupo, nomes }) {
  const lista = nomes.map(escHtml).join(', ');
  if (nomes.length <= MAX_NOMES_A_VISTA) return `<div><strong>${escHtml(grupo)}:</strong> ${lista}</div>`;
  const id = `historico-nivel-${sentido}-${grupo.toLowerCase().replace(/\s+/g, '-')}`;
  return `<details data-details-id="${escHtml(id)}"><summary><strong>${escHtml(grupo)}</strong> (${nomes.length})</summary>${lista}</details>`;
}

/** Seção com título; vazia quando não há linhas. */
function htmlSecao(titulo, linhas) {
  return linhas.length ? `<div class="section-divider mt-2"><span>${titulo}</span></div>${linhas.join('')}` : '';
}

/** Popup de confirmação com o que muda, sai, volta e fica. */
async function confirmarVolta(nivel) {
  const copia = await montarCopia(nivel);
  if (!copia) throw new Error(`a foto do nível ${nivel} está incompleta`);
  const { muda, sai, volta, itens, reaplicar } = compararNiveis(char, copia);
  const corpo = `<div style="overflow-wrap:anywhere;font-size:0.9rem">
    ${htmlSecao('Muda', muda.map((m) => `<div><strong>${escHtml(m.rotulo)}:</strong> ${escHtml(m.de ?? '–')} → ${escHtml(m.para ?? '–')}</div>`))}
    ${htmlSecao('Sai', sai.map((g) => htmlGrupo('sai', g)))}
    ${htmlSecao('Volta', volta.map((g) => htmlGrupo('volta', g)))}
    ${htmlSecao('Itens que somem', itens.map((nome) => `<div>${escHtml(nome)}</div>`))}
    ${htmlSecao('Aumento de atributo desfeito', reaplicar.map((nome) => `<div>${escHtml(nome)}: pode ser aplicado de novo.</div>`))}
    <div class="info-box info" style="margin-top:10px">Itens, dinheiro, XP, textos e condições ficam como estão.</div>
    <div class="info-box info">Espaços e usos voltam como estavam naquele nível; um Descanso Longo os recupera.</div>
  </div>`;
  abrirModal(`Voltar ao nível ${nivel}?`, corpo,
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-accent" id="btn-voltar-nivel">Voltar</button>');
  document.getElementById('btn-voltar-nivel')?.addEventListener('click', (ev) => voltar(nivel, ev.currentTarget));
}

/** Grava a ficha no nível escolhido e a reabre; sem espaço, nada muda. */
async function voltar(nivel, botao) {
  if (botao.disabled) return;
  botao.disabled = true;
  try {
    const copia = await montarCopia(nivel);
    if (!copia) return;
    salvarPersonagem(copia);
    // Troca o objeto em uso antes de redesenhar: um toque na tela velha não regrava o nível anterior.
    definirChar(copia);
  } catch (err) {
    botao.disabled = false;
    avisarErro(err);
    return;
  }
  fecharModalTodos();
  try {
    await renderSheet(containerRef, char.id);
    toast(`Personagem de volta ao nível ${nivel}.`, 'success');
  } catch (err) {
    console.warn('Histórico de níveis: ficha não redesenhada:', err?.message);
    toast(`Voltou ao nível ${nivel}, mas a ficha não foi redesenhada. Recarregue a página.`, 'error');
  }
}
