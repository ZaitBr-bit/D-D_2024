// ============================================================
// Pastas das fichas: registro único no aparelho, copiado para a conta.
// Não grava em ficha nenhuma nem usa a fila de sync.
// ============================================================
import { registroVazio, normalizarRegistro, somarRegistros, juntarRegistros, esquecerFicha } from './regras-pastas.js';
import { getUsuario, buscarPreferencia, salvarPreferencia } from './auth.js';

const CHAVE = 'dnd_pastas';
const CHAVE_BACKUP = 'dnd_pastas_backup';
const CHAVE_SOMADO = 'dnd_pastas_somado';
const CHAVE_BASE = 'dnd_pastas_base';
const NOME_NUVEM = 'pastas';

let _envio = null;
let _alterado = false;
let _sessao = 0;
const MAX_PASSADAS = 5;

/** Registro guardado no aparelho; ausente ou ilegível vira vazio. */
export function lerPastas() {
  try {
    return normalizarRegistro(JSON.parse(localStorage.getItem(CHAVE)));
  } catch {
    return registroVazio();
  }
}

/** JSON de uma chave do aparelho, ou null se ausente ou ilegível. */
function _lerJson(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave));
  } catch {
    return null;
  }
}

/** Indica registro gravado por uma versão mais nova do app: não pode ser sobrescrito. */
function _versaoFutura(bruto) {
  return Number(bruto?.versao) > 1;
}

/** Grava o registro no aparelho. */
function _gravar(registro) {
  if (_versaoFutura(_lerJson(CHAVE))) return;
  localStorage.setItem(CHAVE, JSON.stringify(registro));
}

/** Conteúdo do registro sem o carimbo, para comparar dois registros. */
function _conteudo(r) {
  return JSON.stringify([r.pastas, Object.entries(r.fichas).sort(), r.ordem]);
}

/** Soma o aparelho à conta no login e anota o que foi somado. */
function _somarNoLogin(local, conta) {
  const { uid } = getUsuario();
  const anotado = _lerJson(CHAVE_SOMADO);
  localStorage.setItem(CHAVE_SOMADO, JSON.stringify({ uid, registro: local }));
  if (!conta) return local;
  const anterior = anotado?.uid === uid ? normalizarRegistro(anotado.registro) : registroVazio();
  return somarRegistros(local, conta, anterior);
}

/** Última versão sincronizada com esta conta; vazia se não houver. */
function _lerBase() {
  const anotado = _lerJson(CHAVE_BASE);
  return anotado?.uid === getUsuario().uid ? normalizarRegistro(anotado.registro) : registroVazio();
}

/** Guarda a versão que aparelho e conta têm em comum. */
function _gravarBase(registro) {
  localStorage.setItem(CHAVE_BASE, JSON.stringify({ uid: getUsuario().uid, registro }));
}

/** Carimbo de agora, sempre posterior ao da conta (relógios diferentes entre aparelhos). */
function _carimboApos(anterior) {
  return new Date(Math.max(Date.now(), (Date.parse(anterior) || 0) + 1)).toISOString();
}

/** Aplica `fn` ao registro, carimba, grava e envia à conta. */
export function alterarPastas(fn) {
  const novo = { ...fn(lerPastas()), atualizado_em: new Date().toISOString() };
  _gravar(novo);
  _alterado = true;
  sincronizarPastas();
  return novo;
}

/**
 * Uma passada: no primeiro login soma aparelho e conta; depois junta o que mudou de cada lado.
 * @returns {Promise<boolean>} true se o registro do aparelho mudou.
 */
async function _passada() {
  const sessao = _sessao;
  const bruto = await buscarPreferencia(NOME_NUVEM);
  // Saiu da conta durante a leitura: o registro restaurado não pode ser sobrescrito.
  if (sessao !== _sessao) return false;
  if (_versaoFutura(bruto) || _versaoFutura(_lerJson(CHAVE))) return false;
  // Documento ilegível conta como ausente: tratá-lo como vazio excluiria as pastas do aparelho.
  const conta = bruto?.versao === 1 && Array.isArray(bruto.pastas) ? normalizarRegistro(bruto) : null;
  const local = lerPastas();
  const primeiroLogin = localStorage.getItem(CHAVE_BACKUP) === null;
  let final = local;
  if (primeiroLogin) {
    localStorage.setItem(CHAVE_BACKUP, JSON.stringify(local));
    final = _somarNoLogin(local, conta);
  } else if (conta) {
    final = juntarRegistros(_lerBase(), local, conta);
  }
  // Registro nunca alterado não sobe.
  const enviar = conta ? _conteudo(final) !== _conteudo(conta) : !!final.atualizado_em;
  if (conta) final = enviar ? { ...final, atualizado_em: _carimboApos(conta.atualizado_em) } : conta;
  const mudou = _conteudo(final) !== _conteudo(local);
  if (JSON.stringify(final) !== JSON.stringify(local)) _gravar(final);
  _gravarBase(conta || registroVazio());
  if (!enviar) return mudou;
  const { gravado } = await salvarPreferencia(NOME_NUVEM, final, bruto?.atualizado_em ?? '');
  if (sessao !== _sessao) return mudou;
  if (gravado) _gravarBase(final);
  // Outro aparelho gravou no intervalo: a próxima passada junta com a versão dele.
  else _alterado = true;
  return mudou;
}

/**
 * Reconcilia as pastas com a conta. Falha ou recusa da nuvem só vai para o console.
 * @returns {Promise<boolean>} true se o registro do aparelho mudou.
 */
export function sincronizarPastas() {
  if (!getUsuario()) return Promise.resolve(false);
  if (_envio) return _envio;
  const sessao = _sessao;
  const envio = (async () => {
    let mudou = false;
    let passadas = 0;
    try {
      do {
        _alterado = false;
        mudou = (await _passada()) || mudou;
      } while (_alterado && ++passadas < MAX_PASSADAS && sessao === _sessao && getUsuario());
    } catch (err) {
      console.warn('Pastas não sincronizadas:', err?.message);
    } finally {
      // Envio de uma sessão encerrada não libera o da sessão atual.
      if (sessao === _sessao) _envio = null;
    }
    return mudou;
  })();
  _envio = envio;
  return envio;
}

/** Tira da pasta a ficha excluída, sem carimbar o registro se ela não estava em nenhuma. */
export function esquecerFichaExcluida(pid) {
  if (lerPastas().fichas[pid]) alterarPastas((r) => esquecerFicha(r, pid));
}

/** Ao sair da conta, volta o registro que o aparelho tinha antes do login. */
export function restaurarPastasLocais() {
  _sessao++;
  // Um envio preso (sem rede) não pode segurar a sincronização da próxima sessão.
  _envio = null;
  const backup = localStorage.getItem(CHAVE_BACKUP);
  if (backup !== null) localStorage.setItem(CHAVE, backup);
  localStorage.removeItem(CHAVE_BACKUP);
  localStorage.removeItem(CHAVE_BASE);
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => sincronizarPastas());
}
