// ============================================================
// Cartão "Histórico da mesa" da ficha e a lista de entradas usada também pela tela da mesa.
// Autor e mudanças vêm da nuvem: toda interpolação passa por escHtml().
// ============================================================
import { listarHistorico, processarFilaHistorico, nomeDaMesa } from '../campanha.js';
import { descreverMudanca } from '../regras-historico-mesa.js';
import { getUsuario } from '../auth.js';
import { aguardarEnvio } from '../sync.js';
import { escHtml } from '../utils.js';
import { char } from './estado.js';

/** Histórico já carregado do cartão aberto: `{chave, secoes}`; sobrevive ao redesenho da ficha. */
let _cache = null;

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('hashchange', () => { _cache = null; });

/** Data e hora de uma entrada; '—' quando o carimbo não é uma data. */
function _quando(iso) {
  const data = new Date(iso);
  return Number.isNaN(data.getTime())
    ? '—'
    : data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/** HTML das entradas: data, autor com o papel e o que mudou. */
export function htmlEntradas(entradas) {
  if (!entradas.length) return '<p class="mesa-nota">Nenhuma alteração registrada.</p>';
  return entradas.map((e) => `
    <div class="historico-entrada">
      <div class="historico-quem">${escHtml(_quando(e.em))} · ${escHtml(e.autor_nome || 'Sem nome')} (${e.papel === 'mestre' ? 'mestre' : 'jogador'})</div>
      ${e.mudancas.map((m) => `<div>${escHtml(descreverMudanca(m))}</div>`).join('')}
    </div>`).join('');
}

/** Mesas com histórico desta ficha: a atual e as anteriores. */
function _mesas() {
  const anteriores = Array.isArray(char?.mesas_anteriores) ? [...char.mesas_anteriores].reverse() : [];
  return [...new Set([char?.campanha_id, ...anteriores])].filter((c) => typeof c === 'string' && c);
}

/** Identifica de quem é o histórico carregado: ficha, conta e mesas. */
const _chave = () => `${char.id}/${getUsuario()?.uid || ''}/${_mesas().join(',')}`;

/** HTML de uma mesa dentro do cartão. */
function _htmlSecao({ cid, nome, entradas, temMais, erro, erroMais, carregando }) {
  return `
    <h3 class="historico-mesa-nome">${escHtml(nome || 'Mesa anterior')}</h3>
    ${erro ? `<p class="mesa-nota">${escHtml(erro)}</p>` : htmlEntradas(entradas)}
    ${erroMais ? `<p class="mesa-alerta" role="alert">${escHtml(erroMais)}</p>` : ''}
    ${temMais ? `<button type="button" class="btn btn-sm btn-secondary" data-historico-acao="mais" data-cid="${escHtml(cid)}"${carregando ? ' disabled' : ''}>${erroMais ? 'Tentar de novo' : 'Carregar mais'}</button>` : ''}`;
}

/** Conteúdo do cartão a partir do que já foi carregado. */
function _htmlCorpo() {
  if (!_cache?.secoes) return '<p class="mesa-nota">Carregando o histórico…</p>';
  return _cache.secoes.map(_htmlSecao).join('');
}

/** Redesenha o corpo do cartão que estiver na tela, se ainda for da mesma ficha. */
function _pintar(cache) {
  const corpo = document.getElementById('historico-mesa-corpo');
  if (corpo && _cache === cache && corpo.dataset.pid === char?.id) corpo.innerHTML = _htmlCorpo();
}

/** Mensagem de uma mesa cujo histórico não pôde ser lido. */
const _motivo = (r) => (r.codigo === 'permission-denied'
  ? 'O histórico desta mesa não está disponível (mesa excluída ou ficha de outra conta).' : r.erro);

/** Envia o que está na fila e lê a primeira página de cada mesa. */
async function _carregar() {
  const cache = { chave: _chave(), secoes: null };
  _cache = cache;
  const pid = char.id;
  const mesas = _mesas();
  _pintar(cache);
  // A entrada só é enviada depois da ficha.
  if (navigator.onLine !== false) await aguardarEnvio(pid, 5000);
  await processarFilaHistorico({ tudo: true });
  const secoes = await Promise.all(mesas.map(async (cid) => {
    const [mesa, historico] = await Promise.all([nomeDaMesa(cid), listarHistorico(cid, pid)]);
    return {
      cid, nome: mesa.nome,
      ...(historico.ok ? historico : { entradas: [], temMais: false, erro: _motivo(historico) }),
    };
  }));
  cache.secoes = secoes;
  // A conta pode ter respondido durante a carga.
  cache.chave = `${pid}/${getUsuario()?.uid || ''}/${mesas.join(',')}`;
  _pintar(cache);
}

/** Acrescenta a página seguinte de uma mesa. */
async function _carregarMais(botao) {
  const cache = _cache;
  const secao = cache?.secoes?.find((s) => s.cid === botao.dataset.cid);
  // A marca fica na seção: o redesenho da ficha recria o botão.
  if (!secao || secao.carregando) return;
  secao.carregando = true;
  botao.disabled = true;
  const pagina = await listarHistorico(secao.cid, char.id, { apos: secao.cursor });
  secao.carregando = false;
  secao.erroMais = pagina.ok ? '' : _motivo(pagina);
  if (pagina.ok) {
    secao.entradas = [...secao.entradas, ...pagina.entradas];
    secao.cursor = pagina.cursor;
    secao.temMais = pagina.temMais;
  }
  _pintar(cache);
}

/** Cartão fechado "Histórico da mesa"; '' na ficha que nunca esteve em mesa. */
export function renderCartaoHistorico() {
  if (!_mesas().length) return '';
  return `
    <div class="card no-print">
      <details class="card-recolhivel" data-details-id="historico-mesa">
        <summary class="card-header card-recolhivel-titulo"><h2>Histórico da mesa</h2><span class="card-recolhivel-chevron">&#9660;</span></summary>
        <div id="historico-mesa-corpo" data-pid="${escHtml(char.id)}">${_cache?.chave === _chave() ? _htmlCorpo() : ''}</div>
      </details>
    </div>`;
}

/** Carrega o histórico ao abrir o cartão e liga o "Carregar mais". */
export function setupEventosMesa() {
  const cartao = document.querySelector('details[data-details-id="historico-mesa"]');
  if (!cartao) return;
  cartao.addEventListener('toggle', () => {
    if (!cartao.isConnected) return;
    // Fechar descarta: reabrir lê de novo.
    if (!cartao.open) _cache = null;
    else if (_cache?.chave !== _chave()) _carregar();
    else _pintar(_cache);
  });
  cartao.addEventListener('click', (ev) => {
    const botao = ev.target.closest('[data-historico-acao="mais"]');
    if (botao) _carregarMais(botao);
  });
}
