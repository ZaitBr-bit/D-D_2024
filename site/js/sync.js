// ============================================================
// Módulo de sincronização em nuvem
// Gerencia fila persistente, retry automático e status de sync
// ============================================================
import { getUsuario, salvarPersonagemCloud, removerPersonagemCloud } from './auth.js';
import { VERSAO_ATUAL } from './versao.js';
import { getPersonagem, substituirPersonagemLocal, atualizarBackup } from './store.js';
import { ehLapide, ehConflito } from './sync-merge.js';
import { descartarEntradas } from './fila-historico.js';

/**
 * A nuvem recusou a cópia da fila por ter versão mais nova: este aparelho adota a da nuvem
 * (ou remove a cópia, se for lápide), a menos que a cópia local tenha sido editada depois
 * dela. Avisa a ficha aberta pelo evento `personagem-atualizado-da-nuvem`.
 * @param {string} id Id do personagem.
 * @param {object} remoto Documento da nuvem.
 */
export function adotarVersaoDaNuvem(id, remoto) {
  const local = getPersonagem(id);
  const marca = (p) => new Date(p?.atualizado_em || 0).getTime();
  if (local && marca(local) > marca(remoto)) return;
  // Envio iniciado sem base pode voltar depois de uma edição: ela é descartada como conflito.
  if (resolverSeConflito(id, remoto)) return;
  substituirPersonagemLocal(ehLapide(remoto) ? null : remoto, id);
  _avisarAdocao({ id, excluido: ehLapide(remoto) });
}

/** Emite `personagem-atualizado-da-nuvem` para a tela, quando há janela. */
function _avisarAdocao(detail) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new CustomEvent('personagem-atualizado-da-nuvem', { detail }));
}

const SYNC_QUEUE_KEY = 'dnd_sync_queue';
const MAX_TENTATIVAS = 3;
const RETRY_DELAY_MS = 5000;

// Status possíveis: 'idle' | 'sincronizando' | 'ok' | 'erro' | 'offline'
let _status = 'idle';
let _statusCallbacks = [];
let _processando = false;

// Detalhe da última falha de sync (mostrado no popup de "Erro ao salvar"); também fica no
// localStorage para sobreviver a um F5.
const ULTIMO_ERRO_KEY = 'dnd_sync_ultimo_erro';
let _ultimoErro = null;

/**
 * Guarda o detalhe de uma falha de sync: o que falhou, o código e a mensagem do erro, o
 * tamanho do documento e os campos que mais pesam (limite de 1 MB do Firestore).
 * @param {object|null} entrada Item da fila (`{id, acao, dados, tentativas}`) ou null.
 * @param {*} err Erro capturado.
 */
function _registrarErro(entrada, err) {
  let tamanho = 0;
  let maiores = [];
  try {
    const d = entrada?.dados;
    if (d) {
      tamanho = JSON.stringify(d).length;
      maiores = Object.entries(d)
        .map(([campo, valor]) => [campo, (JSON.stringify(valor) || '').length])
        .sort((a, b) => b[1] - a[1]).slice(0, 3);
    }
  } catch { /* documento não serializável: o tamanho fica 0 */ }
  _ultimoErro = {
    quando: new Date().toISOString(),
    acao: entrada?.acao || 'salvar',
    id: entrada?.id || '',
    nome: entrada?.dados?.nome || '',
    tentativas: (entrada?.tentativas || 0) + 1,
    erro: err?.name || 'Error',
    codigo: err?.code || '',
    mensagem: String(err?.message ?? err ?? ''),
    pilha: String(err?.stack || '').split('\n').slice(0, 6).join('\n'),
    online: typeof navigator !== 'undefined' ? navigator.onLine : null,
    tamanho,
    maiores,
    versao: VERSAO_ATUAL,
    agente: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    pendentes: _lerFila().length,
  };
  try { localStorage.setItem(ULTIMO_ERRO_KEY, JSON.stringify(_ultimoErro)); } catch { /* sem armazenamento */ }
}

/**
 * Registra uma falha de salvamento e muda o status para 'erro'. Usado pelo próprio sync e por
 * quem precisar sinalizar que o salvamento falhou.
 * @param {*} err Erro capturado.
 * @param {object|null} [entrada] Item da fila relacionado, se houver.
 */
export function reportarFalhaSync(err, entrada = null) {
  _registrarErro(entrada, err);
  _setStatus('erro');
}

/** Detalhe da última falha de sync (memória ou localStorage), ou null. */
export function getUltimoErroSync() {
  if (_ultimoErro) return _ultimoErro;
  try { return JSON.parse(localStorage.getItem(ULTIMO_ERRO_KEY) || 'null'); } catch { return null; }
}

/**
 * Texto copiável da última falha de sync, para colar num relato de problema.
 * @returns {string} Texto em linhas "campo: valor"; aviso quando nada foi registrado.
 */
export function textoDoErroSync() {
  const e = getUltimoErroSync();
  if (!e) return 'Nenhum detalhe registrado para este erro.';
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  return [
    `Quando: ${e.quando}`,
    `Versão do app: ${e.versao}`,
    `Ação: ${e.acao} (tentativa ${e.tentativas})`,
    `Personagem: ${e.nome || '(sem nome)'} [${e.id}]`,
    `Erro: ${e.erro}${e.codigo ? ` / código ${e.codigo}` : ''}`,
    `Mensagem: ${e.mensagem}`,
    `Online: ${e.online}`,
    `Pendentes na fila: ${e.pendentes}`,
    `Tamanho do documento: ${kb(e.tamanho)} (limite da nuvem: 1024 KB)`,
    e.maiores?.length ? `Maiores campos: ${e.maiores.map(([c, n]) => `${c} ${kb(n)}`).join(', ')}` : '',
    `Navegador: ${e.agente}`,
    e.pilha ? `Pilha:\n${e.pilha}` : '',
  ].filter(Boolean).join('\n');
}

/** Retorna o status atual de sincronização */
export function getSyncStatus() {
  return _status;
}

/** Registra callback chamado a cada mudança de status. Retorna função para cancelar. */
export function onSyncStatusChange(cb) {
  _statusCallbacks.push(cb);
  return () => { _statusCallbacks = _statusCallbacks.filter(c => c !== cb); };
}

/** Lê a fila de sync do localStorage */
function _lerFila() {
  try {
    return JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}

/** Persiste a fila de sync no localStorage */
function _salvarFila(fila) {
  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(fila));
}

// Base de cada ficha de mesa: o carimbo anterior à primeira edição não confirmada na nuvem e os
// carimbos já enviados a partir dele. Fica no localStorage para valer após recarregar e sem login.
const BASE_KEY = 'dnd_sync_base';
const MAX_ENVIADOS = 50;

/** Lê as bases de todas as fichas. */
function _lerBases() {
  try {
    return JSON.parse(localStorage.getItem(BASE_KEY) || '{}');
  } catch {
    return {};
  }
}

/** Grava (ou apaga, com `marca` nula) a base de uma ficha. */
function _gravarBase(id, marca) {
  const bases = _lerBases();
  if (marca) bases[id] = marca;
  else if (bases[id]) delete bases[id];
  else return;
  localStorage.setItem(BASE_KEY, JSON.stringify(bases));
}

/** Guarda o carimbo anterior à edição, se a ficha ainda não tem base. */
export function registrarBase(id, carimbo) {
  if (carimbo && !_lerBases()[id]) _gravarBase(id, { base: carimbo, enviados: [] });
}

/** Diz se há edição desta ficha ainda não confirmada na nuvem. */
export function temBase(id) {
  return Boolean(_lerBases()[id]);
}

/** Diz se a ficha ainda tem envio na fila ou edição não confirmada na nuvem. */
export function envioPendente(id) {
  return temBase(id) || _lerFila().some(e => e.id === id && e.acao !== 'remover');
}

/** Esquece a base: a ficha foi confirmada, adotada da nuvem ou excluída. */
export function limparBase(id) {
  _gravarBase(id, null);
}

/** Cópia local trocada pela antiga (logout): a base passa ao envio pendente, se houver, e sai daqui. */
export function soltarBase(id) {
  const marca = _lerBases()[id];
  if (!marca) return;
  const fila = _lerFila();
  const pendente = fila.find(e => e.id === id && e.acao !== 'remover');
  if (pendente) {
    pendente.marca = marca;
    _salvarFila(fila);
  }
  limparBase(id);
}

/** Anota o carimbo antes do envio (resposta perdida não vira conflito) e devolve a base, ou null. */
function _marcarEnvio(entrada) {
  if (entrada.marca) return entrada.marca;
  const marca = _lerBases()[entrada.id];
  const carimbo = entrada.dados.atualizado_em;
  if (marca && !marca.enviados.includes(carimbo)) {
    marca.enviados = [...marca.enviados, carimbo].slice(-MAX_ENVIADOS);
    _gravarBase(entrada.id, marca);
  }
  return marca || null;
}

/** Após a gravação: sem edição mais nova a base sai; com ela, a base vira o carimbo enviado. */
function _confirmarEnvio(entrada) {
  const enviado = entrada.dados.atualizado_em;
  const marca = _lerBases()[entrada.id];
  // Sem base (ficha fora de mesa) a lista de fichas não é lida.
  if (!marca) return;
  const local = getPersonagem(entrada.id);
  // Base criada depois deste envio (cópia restaurada no logout) não avança com ele.
  if ((local?.atualizado_em !== enviado && !marca.enviados.includes(enviado))) return;
  _gravarBase(entrada.id, local && local.atualizado_em !== enviado ? { base: enviado, enviados: [] } : null);
}

/** A nuvem mudou por fora depois da base: adota-a, descarta o que havia neste aparelho e avisa. */
function _resolverConflito(entrada, remoto) {
  const nome = getPersonagem(entrada.id)?.nome || entrada.dados.nome || '';
  const daNuvem = ehLapide(remoto) ? null : remoto;
  // Lida antes da troca local, que apaga a base.
  const base = (entrada.marca || _lerBases()[entrada.id])?.base;
  substituirPersonagemLocal(daNuvem, entrada.id);
  atualizarBackup(entrada.id, daNuvem);
  // As edições posteriores à base não subiram e não viram histórico.
  descartarEntradas(entrada.id, null, base);
  _salvarFila(_lerFila().filter(e => e.id !== entrada.id || e.acao === 'remover'));
  _avisarAdocao({ id: entrada.id, conflito: true, nome });
}

/** Nuvem mais nova que será adotada sem conflito: sai o histórico das edições que não subiram. */
function _descartarHistoricoSubstituido(local, remoto, marca) {
  const carimbo = remoto?.atualizado_em;
  if (!(new Date(carimbo || 0).getTime() > new Date(local.atualizado_em || 0).getTime())) return;
  // Carimbo enviado por este aparelho: as edições até ele estão na nuvem.
  descartarEntradas(local.id, null, marca.enviados.includes(carimbo) ? carimbo : marca.base);
}

/**
 * Antes de trocar a cópia local pela da nuvem: se há edição não confirmada e a nuvem mudou por
 * outro aparelho, resolve como conflito (descarta o histórico dela e avisa) e devolve true.
 */
export function resolverSeConflito(id, remoto) {
  const marca = _lerBases()[id];
  if (!marca) return false;
  const local = getPersonagem(id);
  if (!local) return false;
  if (!ehConflito(local, remoto, marca)) {
    _descartarHistoricoSubstituido(local, remoto, marca);
    return false;
  }
  _resolverConflito({ id, dados: local }, remoto);
  return true;
}

/** Atualiza o status e notifica os callbacks registrados */
function _setStatus(novoStatus) {
  _status = novoStatus;
  _statusCallbacks.forEach(cb => cb(novoStatus));
}

/**
 * Enfileira um personagem para sincronização com a nuvem.
 * Faz upsert na fila (substitui versão anterior do mesmo personagem).
 * Não enfileira se o usuário não estiver logado.
 * Se estiver online, inicia processamento imediato.
 */
export function enfileirarSync(personagem) {
  if (!getUsuario()) return;

  const fila = _lerFila();
  const idx = fila.findIndex(e => e.id === personagem.id);
  const entrada = {
    id: personagem.id,
    dados: JSON.parse(JSON.stringify(personagem)),
    tentativas: 0
  };
  if (idx >= 0) {
    fila[idx] = entrada;
  } else {
    fila.push(entrada);
  }
  _salvarFila(fila);

  if (!navigator.onLine) {
    _setStatus('offline');
    return;
  }

  _processarFilaSync();
}

/**
 * Enfileira a remoção de um personagem na nuvem.
 * Cancela qualquer upsert pendente para o mesmo id.
 * Não enfileira se o usuário não estiver logado.
 */
export function enfileirarRemocao(id) {
  if (!getUsuario()) return;

  // Remover qualquer upsert pendente para o mesmo id antes de enfileirar a remoção
  const fila = _lerFila().filter(e => e.id !== id);
  fila.push({ id, acao: 'remover', tentativas: 0 });
  _salvarFila(fila);

  if (!navigator.onLine) {
    _setStatus('offline');
    return;
  }

  _processarFilaSync();
}

/**
 * Retorna o conjunto de IDs com remoção pendente na fila.
 * Usado pela reconciliação de home.js para não readicionar localmente
 * personagens que foram deletados offline.
 */
export function obterIdsPendentesRemocao() {
  return new Set(
    _lerFila()
      .filter(e => e.acao === 'remover')
      .map(e => e.id)
  );
}

/** Exportado para uso externo (ex: app.js ao detectar reconexão) */
export async function processarFilaSync() {
  await _processarFilaSync();
}

/** Espera a fila entregar a ficha; false se ela continuar pendente após `prazoMs`. */
export async function aguardarEnvio(id, prazoMs = 15000) {
  _processarFilaSync().catch(() => {});
  const limite = Date.now() + prazoMs;
  while (_lerFila().some(e => e.id === id)) {
    if (Date.now() > limite) return false;
    await new Promise(r => setTimeout(r, 100));
  }
  return true;
}

/**
 * Diz se duas entradas da fila são o mesmo envio: mesmo personagem, ação e conteúdo.
 * Compara o conteúdo porque dois salvamentos no mesmo milissegundo têm o mesmo carimbo.
 */
function _mesmoEnvio(a, b) {
  return a.id === b.id && a.acao === b.acao
    && JSON.stringify(a.dados) === JSON.stringify(b.dados);
}

/** Regrava a cópia compartilhada sem esperar; não afeta a fila nem o status. */
function _atualizarCompartilhada(ficha) {
  // Import dinâmico: compartilhar.js importa este módulo.
  import('./compartilhar.js').then((m) => m.aoGravarNaNuvem(ficha))
    .catch((err) => console.warn('Falha ao atualizar o compartilhamento:', err?.message));
}

/** Envia à nuvem as entradas da fila, uma passada por vez. */
async function _processarFilaSync() {
  if (_processando) return;

  const fila = _lerFila();
  if (fila.length === 0) {
    if (_status !== 'ok') _setStatus('idle');
    return;
  }

  const usuario = getUsuario();
  if (!usuario) return;

  _processando = true;
  _setStatus('sincronizando');

  const filaAtual = [..._lerFila()];
  let houveErro = false;

  // `finally`: uma falha fora do envio não pode travar a fila até recarregar.
  try {
    for (const entrada of filaAtual) {
      try {
        if (entrada.acao === 'remover') {
          // Lido antes da lápide: a limpeza só vale para a conta que a gravou.
          const uid = getUsuario()?.uid;
          await removerPersonagemCloud(entrada.id);
          // Falha aqui mantém a entrada na fila, para o link não sobreviver à ficha.
          await (await import('./compartilhar.js')).aoExcluirNaNuvem(entrada.id, uid);
        } else {
          const resultado = await salvarPersonagemCloud(entrada.dados, _marcarEnvio(entrada));
          if (resultado?.conflito) {
            _resolverConflito(entrada, resultado.remoto);
            continue;
          }
          if (resultado?.gravado) {
            _confirmarEnvio(entrada);
            _atualizarCompartilhada(entrada.dados);
          } else if (resultado?.remoto) adotarVersaoDaNuvem(entrada.id, resultado.remoto);
        }
        // Remove só o que foi enviado: salvar ou excluir durante o envio troca a entrada do mesmo id.
        const f = _lerFila();
        _salvarFila(f.filter(e => !_mesmoEnvio(e, entrada)));
      } catch (err) {
        console.warn(`Sync falhou para ${entrada.id} (tentativa ${(entrada.tentativas || 0) + 1}):`, err.message);
        _registrarErro(entrada, err);
        const f = _lerFila();
        const e = f.find(x => x.id === entrada.id);
        if (e) {
          e.tentativas = (e.tentativas || 0) + 1;
          _salvarFila(f);
          if (e.tentativas >= MAX_TENTATIVAS) {
            console.warn(`Sync falhou após ${MAX_TENTATIVAS} tentativas para ${entrada.id} — item permanece na fila`);
          }
        }
        houveErro = true;
      }
    }
  } finally {
    _processando = false;
  }
  const filaRestante = _lerFila();
  if (filaRestante.length === 0) {
    _setStatus(houveErro ? 'erro' : 'ok');
  } else if (!houveErro && getUsuario()) {
    // Sem falha, o que restou entrou na fila durante o envio: segue na hora.
    await _processarFilaSync();
  } else {
    _setStatus('erro');
    // Agendar retry com backoff
    setTimeout(() => _processarFilaSync(), RETRY_DELAY_MS);
  }
}

/**
 * Inicializa o módulo: registra eventos online/offline
 * e processa fila pendente se houver conectividade.
 * Deve ser chamado uma única vez no boot da aplicação.
 */
export function inicializarSync() {
  window.addEventListener('online', () => {
    _processarFilaSync();
  });

  window.addEventListener('offline', () => {
    if (_lerFila().length > 0) {
      _setStatus('offline');
    }
  });

  // Processar pendências da sessão anterior ao abrir o app
  if (navigator.onLine && _lerFila().length > 0) {
    _processarFilaSync();
  } else if (!navigator.onLine && _lerFila().length > 0) {
    _setStatus('offline');
  }
}
