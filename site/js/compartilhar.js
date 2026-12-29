// Compartilhamento de ficha na nuvem (`compartilhados/{codigo}`) e o registro local dos códigos.
import { iniciarAuth, getUsuario, getDb, getFirestoreModules } from './auth.js';
import { getPersonagem, migrarMoedasLegado, migrarEdicoesLegado, motivoPersonagemInvalido } from './store.js';
import { envioPendente } from './sync.js';
import { sanearFicha } from './regras-sanear-ficha.js';
import { normalizarTabelasInventario } from './regras-tabelas-item.js';
import { gerarCodigoFicha, codigoDaEntrada, fichaPublica } from './regras-compartilhar.js';

const REGISTRO_KEY = 'dnd_compartilhadas';
const COLECAO = 'compartilhados';
const LIMITE_MS = 10000;

const MENSAGENS = {
  'nao-encontrada': 'Nenhuma ficha com esse código.',
  'sem-conexao': 'Sem conexão com a nuvem. Tente de novo.',
  'dados-invalidos': 'A ficha tem dados inesperados.',
  'permission-denied': 'A nuvem recusou o compartilhamento.',
  pendente: 'Sem resposta da nuvem. Confira de novo em instantes.',
  'sem-conta': 'Entre com sua conta para compartilhar.',
  'sem-ficha': 'Ficha não encontrada neste aparelho.',
};

/** Códigos apagados nesta sessão: impede que uma consulta anterior à exclusão os devolva ao registro. */
const _encerrados = new Set();

/** Erro com `codigo` de `MENSAGENS`. */
function _falha(codigo) {
  return Object.assign(new Error(MENSAGENS[codigo]), { codigo });
}

/** Resultado de falha das ações; erro de rede ou desconhecido vira falta de conexão. */
function _resultadoDeFalha(err) {
  const codigo = err?.codigo ?? (err?.code === 'permission-denied' ? 'permission-denied' : 'sem-conexao');
  if (!err?.codigo) console.warn('Falha no compartilhamento:', err);
  return { ok: false, erro: MENSAGENS[codigo], codigo };
}

/** Rejeita com `pendente` se a nuvem não responder no prazo; a operação segue no SDK. */
function _comPrazo(promessa) {
  let timer;
  const prazo = new Promise((_, rejeitar) => { timer = setTimeout(() => rejeitar(_falha('pendente')), LIMITE_MS); });
  return Promise.race([promessa, prazo]).finally(() => clearTimeout(timer));
}

/** Acesso ao Firestore da conta aberta; lança sem conta ou sem rede. */
async function _contexto() {
  await iniciarAuth();
  const usuario = getUsuario();
  if (!usuario) throw _falha('sem-conta');
  if (globalThis.navigator?.onLine === false) throw _falha('sem-conexao');
  const fs = await getFirestoreModules();
  return { fs, db: getDb(), uid: usuario.uid };
}

/** Registro `{ pid: [codigo] }` da conta; o de outra conta vale como vazio. */
function _lerRegistro(uid) {
  try {
    const guardado = JSON.parse(localStorage.getItem(REGISTRO_KEY));
    return guardado?.uid === uid ? Object(guardado.fichas) : {};
  } catch {
    return {};
  }
}

/** Grava o registro se a conta segue aberta e algo mudou; avisa a tela e devolve se mudou. */
function _gravarRegistro(uid, fichas) {
  if (getUsuario()?.uid !== uid) return false;
  const limpo = {};
  for (const pid of Object.keys(fichas).sort()) {
    const codigos = [...new Set(fichas[pid])].filter((c) => !_encerrados.has(c)).sort();
    if (codigos.length) limpo[pid] = codigos;
  }
  if (JSON.stringify(limpo) === JSON.stringify(_lerRegistro(uid))) return false;
  localStorage.setItem(REGISTRO_KEY, JSON.stringify({ uid, fichas: limpo }));
  window.dispatchEvent(new CustomEvent('compartilhamentos-mudaram'));
  return true;
}

/** Acrescenta códigos à ficha no registro. */
function _anotar(uid, pid, codigos) {
  const fichas = _lerRegistro(uid);
  fichas[pid] = [...(fichas[pid] ?? []), ...codigos];
  _gravarRegistro(uid, fichas);
}

/** Tira do registro um código que não existe mais na nuvem. */
function _esquecer(uid, codigo) {
  _encerrados.add(codigo);
  _gravarRegistro(uid, _lerRegistro(uid));
}

/** Código do compartilhamento da ficha na conta aberta, ou ''. */
export function codigoDaFicha(pid) {
  const uid = getUsuario()?.uid;
  return uid ? _lerRegistro(uid)[pid]?.[0] ?? '' : '';
}

/** Referência do documento compartilhado. */
const _doc = (ctx, codigo) => ctx.fs.doc(ctx.db, COLECAO, codigo);

/** Documentos de ficha da conta (todos ou os de uma ficha), lidos do servidor. */
async function _consultar(ctx, pid) {
  const filtros = [ctx.fs.where('dono_uid', '==', ctx.uid)];
  if (pid !== undefined) filtros.push(ctx.fs.where('ficha_id', '==', pid));
  const consulta = ctx.fs.query(ctx.fs.collection(ctx.db, COLECAO), ...filtros);
  const snap = await _comPrazo(ctx.fs.getDocsFromServer(consulta));
  return snap.docs.map((d) => ({ codigo: d.id, ...d.data() })).filter((d) => d.tipo === 'ficha');
}

/** Carimbo de recência em milissegundos. */
const _tempo = (carimbo) => new Date(carimbo || 0).getTime();

/** Documento publicado a partir da ficha, sem array aninhado (recusado pelo Firestore). */
function _documento(ctx, ficha) {
  const copia = fichaPublica(ficha);
  normalizarTabelasInventario(copia.inventario);
  return {
    tipo: 'ficha', versao: 1, dono_uid: ctx.uid, ficha_id: ficha.id, ficha: copia,
    atualizado_em: ficha.atualizado_em || ficha.criado_em || new Date(0).toISOString(),
  };
}

/** Regrava a cópia se a publicada não for mais nova; documento ausente sai do registro, sem ser recriado. */
async function _atualizar(ctx, codigo, ficha) {
  const ref = _doc(ctx, codigo);
  const novo = _documento(ctx, ficha);
  // Transação: falha sem rede e relê o documento se outra gravação ou exclusão passar na frente.
  const existe = await _comPrazo(ctx.fs.runTransaction(ctx.db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    // Carimbo igual regrava: dois salvamentos no mesmo milissegundo têm o mesmo.
    if (_tempo(snap.data().atualizado_em) <= _tempo(novo.atualizado_em)) tx.set(ref, novo);
    return true;
  }));
  if (!existe) _esquecer(ctx.uid, codigo);
}

/** Cria o documento da ficha com código novo e o anota no registro. */
async function _criar(ctx, ficha) {
  const codigo = gerarCodigoFicha();
  const ref = _doc(ctx, codigo);
  const documento = _documento(ctx, ficha);
  // Anota na confirmação, mesmo que ela chegue depois do prazo.
  const gravacao = ctx.fs.runTransaction(ctx.db, async (tx) => { tx.set(ref, documento); })
    .then(() => _anotar(ctx.uid, ficha.id, [codigo]));
  await _comPrazo(gravacao);
  return codigo;
}

/** Publica a ficha e devolve o código; compartilhamento já existente é reaproveitado. */
export async function compartilharFicha(pid) {
  try {
    const ctx = await _contexto();
    const ficha = getPersonagem(pid);
    if (!ficha) throw _falha('sem-ficha');
    const existentes = (await _consultar(ctx, pid)).map((d) => d.codigo).sort();
    if (existentes.length) {
      _anotar(ctx.uid, pid, existentes);
      return { ok: true, codigo: existentes[0] };
    }
    const codigo = await _criar(ctx, ficha);
    // Edição salva durante a criação não encontrou o código no registro.
    const atual = getPersonagem(pid);
    if (atual && atual.atualizado_em !== ficha.atualizado_em && !envioPendente(pid)) aoGravarNaNuvem(atual);
    return { ok: true, codigo };
  } catch (err) {
    return _resultadoDeFalha(err);
  }
}

/** Apaga os documentos da ficha, pela consulta e pelo registro local; lança a primeira falha. */
async function _apagarTudo(ctx, pid) {
  const daNuvem = (await _consultar(ctx, pid)).map((d) => d.codigo);
  const codigos = new Set([...daNuvem, ...(_lerRegistro(ctx.uid)[pid] ?? [])]);
  const resultados = await Promise.allSettled([...codigos].map(async (codigo) => {
    await _comPrazo(ctx.fs.runTransaction(ctx.db, async (tx) => { tx.delete(_doc(ctx, codigo)); }));
    _esquecer(ctx.uid, codigo);
  }));
  const falhas = resultados.filter((r) => r.status === 'rejected').map((r) => r.reason);
  // A recusa não deve esconder uma falha que pede nova tentativa.
  if (falhas.length) throw falhas.find((e) => e?.code !== 'permission-denied') ?? falhas[0];
}

/** Encerra o compartilhamento da ficha; só dá sucesso com a confirmação da nuvem. */
export async function encerrarCompartilhamento(pid) {
  try {
    await _apagarTudo(await _contexto(), pid);
    return { ok: true };
  } catch (err) {
    return _resultadoDeFalha(err);
  }
}

/** Lê a ficha compartilhada do servidor, sem exigir conta, e a valida como a de outra pessoa. */
export async function lerCompartilhada(codigo) {
  try {
    const canonico = codigoDaEntrada(codigo);
    if (!canonico) throw _falha('nao-encontrada');
    /** Carrega o Firebase e lê o documento. */
    const ler = async () => {
      await iniciarAuth();
      if (!getDb() || globalThis.navigator?.onLine === false) throw _falha('sem-conexao');
      const fs = await getFirestoreModules();
      return fs.getDocFromServer(_doc({ fs, db: getDb() }, canonico));
    };
    const snap = await _comPrazo(ler());
    if (!snap.exists() || snap.data().tipo !== 'ficha') throw _falha('nao-encontrada');
    const { ficha, ficha_id, dono_uid, versao } = snap.data();
    try {
      if (versao !== 1) throw new Error('formato desconhecido');
      sanearFicha(ficha);
      migrarMoedasLegado(ficha);
      migrarEdicoesLegado(ficha);
      if (ficha.id !== ficha_id || motivoPersonagemInvalido(ficha)) throw new Error('ficha inválida');
    } catch {
      throw _falha('dados-invalidos');
    }
    const ehMinha = getUsuario()?.uid === dono_uid && !!getPersonagem(ficha_id);
    return { ok: true, ficha, ehMinha };
  } catch (err) {
    return _resultadoDeFalha(err);
  }
}

/** Refaz o registro pela consulta e republica a cópia atrasada; devolve true se o registro mudou. */
export async function conferirCompartilhamentos() {
  // Sem conta aberta não inicia o Firebase.
  if (!getUsuario()) return false;
  try {
    const ctx = await _contexto();
    const antes = _lerRegistro(ctx.uid);
    const docs = await _consultar(ctx);
    const fichas = {};
    for (const d of docs) (fichas[d.ficha_id] ??= []).push(d.codigo);
    // Código criado durante a consulta não veio nela.
    for (const [pid, codigos] of Object.entries(_lerRegistro(ctx.uid))) {
      const novos = codigos.filter((c) => !antes[pid]?.includes(c));
      if (novos.length) (fichas[pid] ??= []).push(...novos);
    }
    const mudou = _gravarRegistro(ctx.uid, fichas);
    for (const d of docs) {
      const ficha = getPersonagem(d.ficha_id);
      // Envio pendente republica por `aoGravarNaNuvem`; ficha ausente pode só não ter sido baixada.
      if (!ficha || envioPendente(ficha.id) || _tempo(d.atualizado_em) >= _tempo(ficha.atualizado_em)) continue;
      await _atualizar(ctx, d.codigo, ficha).catch((err) => console.warn('Falha ao republicar o compartilhamento:', err?.message));
    }
    return mudou;
  } catch (err) {
    console.warn('Falha ao conferir os compartilhamentos:', err?.message);
    return false;
  }
}

/** A nuvem confirmou a ficha original: regrava as cópias dela. Nunca lança. */
export async function aoGravarNaNuvem(ficha) {
  try {
    const uid = getUsuario()?.uid;
    if (!uid || !_lerRegistro(uid)[ficha.id]) return;
    const ctx = await _contexto();
    for (const codigo of _lerRegistro(ctx.uid)[ficha.id] ?? []) {
      await _atualizar(ctx, codigo, ficha).catch((err) => console.warn('Falha ao atualizar o compartilhamento:', err?.message));
    }
  } catch (err) {
    console.warn('Falha ao atualizar o compartilhamento:', err?.message);
  }
}

/**
 * A ficha foi excluída na nuvem da conta `uid`: apaga as cópias.
 * Lança, inclusive se a conta mudou ou saiu, para a entrada continuar na fila de envio.
 */
export async function aoExcluirNaNuvem(pid, uid) {
  /** Lança se a conta aberta não é mais a da exclusão. */
  const conferirConta = () => {
    if (!uid || getUsuario()?.uid !== uid) throw new Error('A conta mudou durante a exclusão.');
  };
  conferirConta();
  try {
    await _apagarTudo(await _contexto(), pid);
    conferirConta();
  } catch (err) {
    // A recusa causada pela troca de conta mantém a entrada na fila.
    conferirConta();
    // Regras ainda não publicadas não podem prender a exclusão da ficha.
    if (err?.code !== 'permission-denied') throw err;
    console.warn('A nuvem recusou apagar o compartilhamento:', err.message);
  }
}
