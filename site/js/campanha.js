// ============================================================
// Mesa na nuvem: campanhas, convites, vínculos e escuta das fichas.
// Nenhuma função lança: as de ação devolvem {ok:false, erro, codigo}.
// ============================================================
import { iniciarAuth, getUsuario, getDb, getFirestoreModules, buscarPersonagemCloud } from './auth.js';
import { enfileirarSync, aguardarEnvio, adotarVersaoDaNuvem, temBase, envioPendente } from './sync.js';
import {
  getPersonagem, listarPersonagens, definirVinculoDeMesa, migrarMoedasLegado, migrarEdicoesLegado,
  motivoPersonagemInvalido, lerSaidasPendentes, removerSaidaPendente,
} from './store.js';
import { sanearFicha } from './regras-sanear-ficha.js';
import {
  JANELA_MS, lerFilaHistorico, gravarFilaHistorico, novoIdDeEntrada, agendarEnvioDoHistorico, descartarEntradas,
} from './fila-historico.js';
import { mudancasSeguras } from './regras-historico-mesa.js';
import { gerarCodigoConvite, normalizarCodigo, codigoValido, papelNaCampanha, perfilPublico } from './regras-campanha.js';

const JA_NA_MESA = 'Essa ficha já está na mesa; duplique a ficha e coloque a cópia.';
const TENTATIVAS_DE_CODIGO = 5;
const TAMANHO_LOTE = 400;
const NOVA_TENTATIVA_MS = 30000;
const LIMITE_GRAVACAO_MS = 10000;
const MAX_RECUSAS = 5;
const UM_DIA_MS = 86400000;

export { registrarAlteracao } from './fila-historico.js';

const NOMES_KEY = 'dnd_mesas_nomes';

/** Nomes de mesa guardados neste aparelho, por id. */
function _lerNomes() {
  try {
    return Object(JSON.parse(localStorage.getItem(NOMES_KEY)));
  } catch {
    return {};
  }
}

/** Guarda o nome da mesa para a lista de personagens; sem espaço, só não guarda. */
function _guardarNome(cid, nome) {
  try {
    localStorage.setItem(NOMES_KEY, JSON.stringify({ ..._lerNomes(), [cid]: texto(nome) }));
  } catch (err) {
    console.warn('Mesa: nome não guardado:', err?.message);
  }
}

/** Nome da mesa guardado neste aparelho, ou ''. */
export function nomeGuardadoDaMesa(cid) {
  const nomes = _lerNomes();
  return Object.hasOwn(nomes, cid) ? texto(nomes[cid]) : '';
}

/** Busca na nuvem os nomes que faltam, só com a conta aberta; true se algum chegou. */
export async function completarNomesDasMesas(cids) {
  const faltam = [...new Set(cids)].filter((cid) => idValido(cid) && !nomeGuardadoDaMesa(cid));
  if (!faltam.length || !getUsuario()) return false;
  const lidos = await _seguro(async () => {
    const ctx = await _contexto();
    return Promise.all(faltam.map(async (cid) => [cid, texto((await _lerSeAcessivel(ctx, 'users', ctx.uid, 'campanhas', cid))?.nome)]));
  });
  if (!Array.isArray(lidos)) return false;
  const achados = lidos.filter(([, nome]) => nome);
  achados.forEach(([cid, nome]) => _guardarNome(cid, nome));
  return achados.length > 0;
}

/** Fichas com vínculo sendo criado: a conferência não as desvincula nesse intervalo. */
const _vinculando = new Set();

/** Diz se o valor pode compor um caminho de documento. */
const idValido = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]+$/.test(v);

/** Texto de um campo gravado por outra pessoa; o que não for string vira ''. */
const texto = (v) => (typeof v === 'string' ? v : '');

/** Erro com mensagem pronta para o jogador. */
function _falha(mensagem) {
  return Object.assign(new Error(mensagem), { amigavel: true });
}

/** Mensagem exibível de um erro. */
function _mensagem(err) {
  if (err?.amigavel) return err.message;
  if (err?.code === 'permission-denied') return 'A mesa recusou o acesso.';
  if (err?.code === 'unavailable') return 'Sem conexão com a nuvem. Tente de novo.';
  return `Não foi possível concluir: ${err?.message || err}`;
}

/** Erro de gravação ainda sem confirmação da nuvem. */
function _semResposta() {
  return Object.assign(
    _falha('Sem resposta da nuvem. A gravação será concluída quando a rede voltar; mantenha o app aberto.'),
    { code: 'pendente' });
}

/** Espera a gravação até o limite; sem resposta o SDK a mantém e envia quando a rede voltar. */
function _gravar(promessa) {
  let relogio;
  const limite = new Promise((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(_semResposta()), LIMITE_GRAVACAO_MS);
  });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
}

/** Mesas (conta e id) com troca de código ou retirada em execução. */
const _emCurso = new Set();

/** Lotes de corte e de troca de código ainda sem confirmação, contados por conta e mesa. */
const _semConfirmacao = new Map();

/** Conta o lote até a promessa real do commit terminar, mesmo depois do limite de `_gravar`. */
function _acompanhar(ctx, cid, envio) {
  const chave = `${ctx.uid}/${cid}`;
  _semConfirmacao.set(chave, (_semConfirmacao.get(chave) || 0) + 1);
  /** Desconta o lote e libera a mesa no último. */
  const terminar = () => {
    const restam = _semConfirmacao.get(chave) - 1;
    if (restam) _semConfirmacao.set(chave, restam);
    else _semConfirmacao.delete(chave);
  };
  envio.then(terminar, terminar);
  return envio;
}

/** Roda uma ação do mestre por vez na mesa; ocupada ou com lote sem confirmação, lança 'pendente'. */
async function _comVaga(ctx, cid, acao) {
  const chave = `${ctx.uid}/${cid}`;
  if (_emCurso.has(chave) || _semConfirmacao.has(chave)) throw _semResposta();
  _emCurso.add(chave);
  try {
    return await acao();
  } finally {
    _emCurso.delete(chave);
  }
}

/** Executa uma ação e converte qualquer erro em {ok:false}. */
async function _seguro(acao) {
  try {
    return await acao();
  } catch (err) {
    console.warn('Mesa:', err?.message || err);
    return { ok: false, erro: _mensagem(err), codigo: err?.code || '' };
  }
}

/** Inicia o login e devolve {db, fs, uid, nome}; lança sem sessão ou sem rede. */
async function _contexto() {
  await iniciarAuth();
  const usuario = getUsuario();
  if (!usuario) throw _falha('Entre com sua conta para usar as mesas.');
  // Sem rede as gravações do Firestore ficam pendentes e a promessa não resolve.
  if (globalThis.navigator?.onLine === false) throw _falha('Sem conexão. Tente de novo quando a rede voltar.');
  const fs = await getFirestoreModules();
  return { db: getDb(), fs, uid: usuario.uid, nome: texto(usuario.displayName) };
}

/** Referência de documento. */
const _doc = (ctx, ...partes) => ctx.fs.doc(ctx.db, partes.join('/'));

/** Referência de coleção. */
const _colecao = (ctx, ...partes) => ctx.fs.collection(ctx.db, partes.join('/'));

/** Lê do servidor (nunca do cache) e devolve os dados, ou null se não existe. */
async function _ler(ctx, ...partes) {
  const snap = await ctx.fs.getDocFromServer(_doc(ctx, ...partes));
  return snap.exists() ? snap.data() : null;
}

/** Como `_ler`, mas acesso negado também vira null: mesa apagada ou da qual não se faz parte. */
async function _lerSeAcessivel(ctx, ...partes) {
  try {
    return await _ler(ctx, ...partes);
  } catch (err) {
    if (err?.code === 'permission-denied') return null;
    throw err;
  }
}

/** Cria a mesa com convite, inscrição do mestre e índice num lote só. */
export function criarCampanha(nome) {
  return _seguro(async () => {
    const titulo = texto(nome).trim().slice(0, 60);
    if (!titulo) throw _falha('Dê um nome à mesa.');
    const ctx = await _contexto();
    const cid = ctx.fs.doc(_colecao(ctx, 'campanhas')).id;
    let ultimoErro;
    for (let i = 0; i < TENTATIVAS_DE_CODIGO; i++) {
      const codigo = gerarCodigoConvite();
      const agora = new Date().toISOString();
      const lote = ctx.fs.writeBatch(ctx.db);
      lote.set(_doc(ctx, 'campanhas', cid), {
        nome: titulo, mestre_uid: ctx.uid, mestre_nome: ctx.nome || 'Mestre', codigo, criada_em: agora, excluindo: false,
      });
      // Código em uso: a gravação vira update, que a regra do convite recusa.
      lote.set(_doc(ctx, 'convites', codigo), { campanha_id: cid, mestre_uid: ctx.uid });
      lote.set(_doc(ctx, 'campanhas', cid, 'membros', ctx.uid), {
        uid: ctx.uid, nome: ctx.nome || 'Mestre', papel: 'mestre', codigo, entrou_em: agora,
      });
      lote.set(_doc(ctx, 'users', ctx.uid, 'campanhas', cid), { nome: titulo, papel: 'mestre' });
      try {
        await _gravar(lote.commit());
        return { ok: true, cid, codigo };
      } catch (err) {
        if (err?.code !== 'permission-denied') throw err;
        ultimoErro = err;
      }
    }
    throw ultimoErro;
  });
}

/** Entradas em andamento, por conta e código. */
const _entrando = new Map();

/** Inscreve o usuário na mesa do código; chamadas simultâneas dividem a mesma entrada. */
export function entrarNaCampanha(codigo) {
  return _seguro(async () => {
    const convidado = normalizarCodigo(codigo);
    if (!codigoValido(convidado)) throw _falha('Código de convite inválido.');
    const ctx = await _contexto();
    const chave = `${ctx.uid}/${convidado}`;
    if (!_entrando.has(chave)) _entrando.set(chave, _entrar(ctx, convidado).finally(() => _entrando.delete(chave)));
    return _entrando.get(chave);
  });
}

/** Grava a inscrição (se faltar) e o índice; repetir só regrava o índice. */
async function _entrar(ctx, convidado) {
  const cid = (await _ler(ctx, 'convites', convidado))?.campanha_id;
  if (!idValido(cid)) throw _falha('Nenhuma mesa com esse código.');
  // Só membro e mestre leem a mesa: acesso negado indica que falta a inscrição.
  let mesa = await _lerSeAcessivel(ctx, 'campanhas', cid);
  if (!mesa) {
    try {
      await _gravar(ctx.fs.setDoc(_doc(ctx, 'campanhas', cid, 'membros', ctx.uid), {
        uid: ctx.uid, nome: ctx.nome || 'Jogador', papel: 'jogador', codigo: convidado, entrou_em: new Date().toISOString(),
      }));
    } catch (err) {
      if (err?.code !== 'permission-denied') throw err;
      // Inscrição feita por outra aba: a regravação é recusada, mas a mesa já abre.
      if (!await _lerSeAcessivel(ctx, 'campanhas', cid)) {
        // O mestre pode ter trocado o código depois da leitura do convite.
        if ((await _ler(ctx, 'convites', convidado))?.campanha_id !== cid) throw _falha('Nenhuma mesa com esse código.');
        throw err;
      }
    }
    mesa = await _ler(ctx, 'campanhas', cid);
  }
  if (!mesa) throw _falha('Mesa não encontrada.');
  const papel = mesa.mestre_uid === ctx.uid ? 'mestre' : 'jogador';
  if (mesa.excluindo && papel !== 'mestre') throw _falha('A mesa está sendo excluída.');
  await _gravar(ctx.fs.setDoc(_doc(ctx, 'users', ctx.uid, 'campanhas', cid), { nome: texto(mesa.nome), papel }));
  return { ok: true, cid, nome: texto(mesa.nome), papel };
}

/** Mesas do usuário em qualquer aparelho; as apagadas saem do índice. */
export function listarMinhasCampanhas() {
  return _seguro(async () => {
    const ctx = await _contexto();
    const indice = await ctx.fs.getDocs(_colecao(ctx, 'users', ctx.uid, 'campanhas'));
    const lidas = await Promise.all(indice.docs.map(async (item) => {
      const mesa = await _lerSeAcessivel(ctx, 'campanhas', item.id);
      if (!mesa) {
        // Limpeza do índice sem espera: não segura a lista.
        ctx.fs.deleteDoc(item.ref).catch((err) => console.warn('Mesa: índice não limpo:', err?.message));
        return null;
      }
      const mestre = mesa.mestre_uid === ctx.uid;
      // Em exclusão só o mestre a vê, para retomar.
      if (mesa.excluindo && !mestre) return null;
      return {
        id: item.id, nome: texto(mesa.nome), papel: mestre ? 'mestre' : 'jogador',
        mestre_nome: texto(mesa.mestre_nome), codigo: texto(mesa.codigo), excluindo: mesa.excluindo === true,
      };
    }));
    const campanhas = lidas.filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return { ok: true, campanhas };
  });
}

/** Dados da mesa, o papel do usuário e os membros; `convitePendente`: há lote sem confirmação. */
export function carregarCampanha(cid) {
  return _seguro(async () => {
    if (!idValido(cid)) throw _falha('Mesa não encontrada.');
    const ctx = await _contexto();
    // Visto antes da leitura: com lote pendente, o código lido pode ser recusado.
    const convitePendente = _semConfirmacao.has(`${ctx.uid}/${cid}`);
    const mesa = await _lerSeAcessivel(ctx, 'campanhas', cid);
    if (!mesa) throw _falha('Mesa não encontrada ou você não faz parte dela.');
    const inscritos = await ctx.fs.getDocs(_colecao(ctx, 'campanhas', cid, 'membros'));
    const membros = inscritos.docs.map((d) => {
      const m = d.data();
      return { uid: d.id, nome: texto(m.nome), papel: texto(m.papel), entrou_em: texto(m.entrou_em) };
    });
    const campanha = {
      id: cid, nome: texto(mesa.nome), mestre_uid: texto(mesa.mestre_uid), mestre_nome: texto(mesa.mestre_nome),
      codigo: texto(mesa.codigo), excluindo: mesa.excluindo === true,
    };
    return { ok: true, campanha, papel: papelNaCampanha(campanha, membros, ctx.uid), membros, convitePendente };
  });
}

/** Apaga as referências num lote; recusado, tenta em metades. */
async function _apagarLote(ctx, refs) {
  const lote = ctx.fs.writeBatch(ctx.db);
  refs.forEach((ref) => lote.delete(ref));
  try {
    await _gravar(lote.commit());
  } catch (err) {
    if (refs.length === 1 || err?.code === 'unavailable' || err?.code === 'pendente') throw err;
    const meio = Math.ceil(refs.length / 2);
    await _apagarLote(ctx, refs.slice(0, meio));
    await _apagarLote(ctx, refs.slice(meio));
  }
}

/** Apaga as referências em lotes de até 400. */
async function _apagarEmLotes(ctx, refs) {
  for (let i = 0; i < refs.length; i += TAMANHO_LOTE) await _apagarLote(ctx, refs.slice(i, i + TAMANHO_LOTE));
}

/** Referências de todos os documentos de uma coleção ou consulta. */
async function _referencias(ctx, consulta) {
  return (await ctx.fs.getDocs(consulta)).docs.map((d) => d.ref);
}

/** Exclui a mesa e tudo dela; interrompida, continua ao ser chamada de novo. */
export function excluirCampanha(cid) {
  return _seguro(async () => {
    if (!idValido(cid)) throw _falha('Mesa não encontrada.');
    const ctx = await _contexto();
    const indice = _doc(ctx, 'users', ctx.uid, 'campanhas', cid);
    const mesa = await _lerSeAcessivel(ctx, 'campanhas', cid);
    if (mesa) {
      if (mesa.mestre_uid !== ctx.uid) throw _falha('Só o mestre exclui a mesa.');
      // Gravação isolada: as regras só liberam as exclusões com a marca já gravada.
      if (!mesa.excluindo) await _gravar(ctx.fs.updateDoc(_doc(ctx, 'campanhas', cid), { excluindo: true }));

      const vinculos = await ctx.fs.getDocs(ctx.fs.query(
        _colecao(ctx, 'campanhas', cid, 'vinculos'), ctx.fs.where('mestre_uid', '==', ctx.uid)));
      // Um vínculo por lote (limite de get() das regras), e o histórico antes dele.
      for (const vinculo of vinculos.docs) {
        await _apagarEmLotes(ctx, await _referencias(ctx, _colecao(ctx, 'campanhas', cid, 'vinculos', vinculo.id, 'historico')));
        await _apagarEmLotes(ctx, [vinculo.ref]);
      }
      await _apagarEmLotes(ctx, await _referencias(ctx, _colecao(ctx, 'campanhas', cid, 'perfis')));
      await _apagarEmLotes(ctx, await _referencias(ctx, _colecao(ctx, 'campanhas', cid, 'membros')));
      // Relê após a marca: outro aparelho pode ter trocado o código no intervalo.
      const codigo = normalizarCodigo((await _lerSeAcessivel(ctx, 'campanhas', cid) || mesa).codigo);
      // O código pode já ter sido apagado e reaproveitado por outro mestre.
      if (codigoValido(codigo) && (await _ler(ctx, 'convites', codigo))?.mestre_uid === ctx.uid) {
        await _gravar(ctx.fs.deleteDoc(_doc(ctx, 'convites', codigo)));
      }
      await _gravar(ctx.fs.deleteDoc(_doc(ctx, 'campanhas', cid)));
    }
    await _gravar(ctx.fs.deleteDoc(indice));
    listarPersonagens().filter((p) => p.campanha_id === cid).forEach((p) => _desvincularLocal(p, ctx.uid));
    return { ok: true };
  });
}

/** Diz se o vínculo da cópia local foi criado por outra conta. */
const _deOutraConta = (ficha, uid) => Boolean(ficha?.campanha_dono) && ficha.campanha_dono !== uid;

/** Move `campanha_id` para `mesas_anteriores` na ficha local e em `p`; a de outra conta fica. */
function _desvincularLocal(p, uid) {
  const ficha = getPersonagem(p.id);
  if (!ficha?.campanha_id || _deOutraConta(ficha, uid)) return;
  const anteriores = Array.isArray(ficha.mesas_anteriores) ? ficha.mesas_anteriores : [];
  definirVinculoDeMesa(p, null, [...new Set([...anteriores, ficha.campanha_id])]);
}

/**
 * Coloca a ficha na mesa. Ela é enviada com `campanha_id` e confirmada na nuvem antes do
 * vínculo: na ordem inversa a escuta do mestre é negada.
 */
export function vincularPersonagem(cid, p) {
  return _seguro(async () => {
    if (!idValido(cid) || !idValido(p?.id)) throw _falha('Ficha ou mesa inválida.');
    const ctx = await _contexto();
    const pid = p.id;
    if (!getPersonagem(pid)) throw _falha('Ficha não encontrada neste aparelho.');
    const mesa = await _lerSeAcessivel(ctx, 'campanhas', cid);
    if (!mesa) throw _falha('Mesa não encontrada ou você não faz parte dela.');
    if (mesa.excluindo) throw _falha('A mesa está sendo excluída.');
    _guardarNome(cid, mesa.nome);

    // Membro lê vínculo livre ou o próprio; negado é o de outra conta.
    let vinculo;
    try {
      vinculo = await _ler(ctx, 'campanhas', cid, 'vinculos', pid);
    } catch (err) {
      if (err?.code === 'permission-denied') throw _falha(JA_NA_MESA);
      throw err;
    }
    if (vinculo && vinculo.dono_uid !== ctx.uid) throw _falha(JA_NA_MESA);

    _vinculando.add(pid);
    let pendente = false;
    try {
      const anterior = getPersonagem(pid).campanha_id;
      if (anterior && anterior !== cid) {
        const saida = await _seguro(() => _retirar(anterior, pid, true));
        if (!saida.ok) return saida;
      }
      const antes = getPersonagem(pid);
      const jaNaMesa = antes.campanha_id === cid;
      const ficha = definirVinculoDeMesa(p, cid, antes.mesas_anteriores, ctx.uid);
      // Devolve a ficha ao estado sem mesa; a que já estava nesta mesa fica como está.
      const desfazer = () => {
        if (!jaNaMesa && getPersonagem(pid)?.campanha_id === cid) definirVinculoDeMesa(p, null, antes.mesas_anteriores);
      };

      enfileirarSync(ficha);
      let naNuvem = null;
      try {
        if (await aguardarEnvio(pid)) naNuvem = await buscarPersonagemCloud(pid);
      } catch (err) {
        desfazer();
        throw err;
      }
      if (naNuvem?.campanha_id !== cid) {
        desfazer();
        throw _falha('Não foi possível enviar a ficha para a nuvem. Tente de novo.');
      }

      const atual = getPersonagem(pid);
      const lote = ctx.fs.writeBatch(ctx.db);
      lote.set(_doc(ctx, 'campanhas', cid, 'vinculos', pid), {
        dono_uid: ctx.uid,
        mestre_uid: mesa.mestre_uid,
        nome: perfilPublico(atual).nome,
        ativo: true,
        desde: (vinculo?.ativo && vinculo.desde) || new Date().toISOString(),
      });
      lote.set(_doc(ctx, 'campanhas', cid, 'perfis', pid), { ...perfilPublico(atual), dono_uid: ctx.uid });
      // Recolocar a ficha que já está ativa não é uma entrada na mesa.
      if (!vinculo?.ativo) _anotarNoLote(ctx, lote, cid, pid, 'jogador', 'entrou na mesa');
      const envio = lote.commit();
      try {
        await _gravar(envio);
      } catch (err) {
        if (err?.code === 'pendente') {
          // O vínculo ainda pode chegar: a conferência não o desfaz enquanto o envio não termina.
          pendente = true;
          envio.catch(() => {}).finally(() => _vinculando.delete(pid));
          throw err;
        }
        desfazer();
        if (err?.code === 'permission-denied') throw _falha(JA_NA_MESA);
        throw err;
      }
      return { ok: true };
    } finally {
      if (!pendente) _vinculando.delete(pid);
    }
  });
}

/** Inclui no lote a entrada de histórico da entrada ou saída da mesa. */
function _anotarNoLote(ctx, lote, cid, pid, papel, evento) {
  lote.set(_doc(ctx, 'campanhas', cid, 'vinculos', pid, 'historico', novoIdDeEntrada()), {
    autor_uid: ctx.uid,
    autor_nome: ctx.nome || (papel === 'mestre' ? 'Mestre' : 'Jogador'),
    papel,
    em: new Date().toISOString(),
    mudancas: [{ campo: 'Ficha', antes: '', depois: evento }],
  });
}

/** Desativa o vínculo, apaga o perfil e anota a saída num lote só. */
async function _cortarVinculo(ctx, cid, pid, ativo, papel) {
  const ref = _doc(ctx, 'campanhas', cid, 'vinculos', pid);
  /** Lote do corte, com ou sem a exclusão do perfil e a entrada de histórico. */
  const cortar = (comPerfil, comHistorico) => {
    const lote = ctx.fs.writeBatch(ctx.db);
    if (ativo) lote.update(ref, { ativo: false });
    if (comPerfil) lote.delete(_doc(ctx, 'campanhas', cid, 'perfis', pid));
    if (ativo && comHistorico) _anotarNoLote(ctx, lote, cid, pid, papel, 'saiu da mesa');
    return _gravar(_acompanhar(ctx, cid, lote.commit()));
  };
  // Fora da mesa, apagar perfil ausente é negado; mesa em exclusão nega o histórico.
  const tentativas = ativo ? [[true, true], [false, true], [true, false], [false, false]] : [[true, false]];
  for (const [i, [comPerfil, comHistorico]] of tentativas.entries()) {
    try {
      await cortar(comPerfil, comHistorico);
      return;
    } catch (err) {
      if (err?.code !== 'permission-denied') throw err;
      if (ativo && i === tentativas.length - 1) throw err;
    }
  }
}

/** Saída da mesa; com `soPropria`, o vínculo de outro dono não é tocado. */
async function _retirar(cid, pid, soPropria) {
  if (!idValido(cid) || !idValido(pid)) throw _falha('Ficha ou mesa inválida.');
  const ctx = await _contexto();
  const local = getPersonagem(pid);
  let vinculo;
  try {
    vinculo = await _ler(ctx, 'campanhas', cid, 'vinculos', pid);
  } catch (err) {
    // Mesa apagada ou usuário fora dela: resta soltar a ficha local que aponta para ela.
    if (err?.code !== 'permission-denied' || local?.campanha_id !== cid) throw err;
    _desvincularLocal(local, ctx.uid);
    return { ok: true };
  }
  const meu = !vinculo || vinculo.dono_uid === ctx.uid;
  if (soPropria && !meu) return { ok: true };
  if (vinculo) await _cortarVinculo(ctx, cid, pid, vinculo.ativo, meu ? 'jogador' : 'mestre');
  if (meu && local?.campanha_id === cid) _desvincularLocal(local, ctx.uid);
  return { ok: true };
}

/** Retira a ficha da mesa a pedido: o dono retira a própria; o mestre, a de qualquer jogador. */
export function retirarPersonagem(cid, pid) {
  return _seguro(() => _retirar(cid, pid, false));
}

/** Lê a mesa no servidor para uma ação do mestre; lança se não é dele ou está em exclusão. */
async function _mesaDoMestre(ctx, cid) {
  const mesa = await _lerSeAcessivel(ctx, 'campanhas', cid);
  if (!mesa) throw _falha('Mesa não encontrada ou você não faz parte dela.');
  if (mesa.mestre_uid !== ctx.uid) throw _falha('Só o mestre faz isso.');
  if (mesa.excluindo) throw _falha('A mesa está sendo excluída.');
  return mesa;
}

/** Exclusões de inscrição ainda sem confirmação, por mesa e jogador. */
const _saindo = new Map();

/** Registra a inscrição em saída até a promessa real do commit terminar. */
function _marcarSaida(cid, uid, envio) {
  const chave = `${cid}/${uid}`;
  _saindo.set(chave, envio);
  /** Retira o registro, se ainda for deste lote. */
  const terminar = () => { if (_saindo.get(chave) === envio) _saindo.delete(chave); };
  envio.then(terminar, terminar);
}

/** Troca o código num lote só (mesa, convites e, com `sairUid`, a inscrição) e devolve o novo. */
async function _renovarConvite(ctx, cid, sairUid = null) {
  let ultimoErro;
  for (let i = 0; i < TENTATIVAS_DE_CODIGO; i++) {
    // Relê a cada volta: outro aparelho pode ter trocado o código.
    const mesa = await _mesaDoMestre(ctx, cid);
    // Após uma recusa, outro aparelho do mestre pode já ter retirado o jogador.
    if (i && sairUid && !await _ler(ctx, 'campanhas', cid, 'membros', sairUid)) return texto(mesa.codigo);
    const codigo = gerarCodigoConvite();
    const antigo = normalizarCodigo(mesa.codigo);
    const lote = ctx.fs.writeBatch(ctx.db);
    lote.update(_doc(ctx, 'campanhas', cid), { codigo });
    lote.set(_doc(ctx, 'convites', codigo), { campanha_id: cid, mestre_uid: ctx.uid });
    if (codigoValido(antigo)) lote.delete(_doc(ctx, 'convites', antigo));
    if (sairUid) lote.delete(_doc(ctx, 'campanhas', cid, 'membros', sairUid));
    try {
      const envio = _acompanhar(ctx, cid, lote.commit());
      if (sairUid) _marcarSaida(cid, sairUid, envio);
      await _gravar(envio);
      return codigo;
    } catch (err) {
      // Só a recusa (código em uso ou já trocado) pede outro código.
      if (err?.code !== 'permission-denied') throw err;
      ultimoErro = err;
    }
  }
  throw ultimoErro;
}

/** Troca o código de convite da mesa; o anterior deixa de valer. */
export function trocarCodigo(cid) {
  return _seguro(async () => {
    if (!idValido(cid)) throw _falha('Mesa não encontrada.');
    const ctx = await _contexto();
    return _comVaga(ctx, cid, async () => ({ ok: true, codigo: await _renovarConvite(ctx, cid) }));
  });
}

/** Retira da mesa do mestre todas as fichas ativas do jogador. */
async function _cortarFichasDe(ctx, cid, uid) {
  const ativos = await ctx.fs.getDocsFromServer(ctx.fs.query(_colecao(ctx, 'campanhas', cid, 'vinculos'),
    ctx.fs.where('mestre_uid', '==', ctx.uid), ctx.fs.where('ativo', '==', true)));
  for (const vinculo of ativos.docs.filter((d) => d.data().dono_uid === uid)) {
    await _cortarVinculo(ctx, cid, vinculo.id, true, 'mestre');
  }
}

/** Passos da retirada: fichas, inscrição com código novo e nova conferência das fichas. */
async function _retirarDaMesa(ctx, cid, uid) {
  const mesa = await _mesaDoMestre(ctx, cid);
  if (uid === mesa.mestre_uid) throw _falha('O mestre não pode ser retirado da mesa.');
  // As fichas saem antes: enquanto há inscrição o jogador continua na lista para repetir.
  await _cortarFichasDe(ctx, cid, uid);
  const codigo = await _ler(ctx, 'campanhas', cid, 'membros', uid)
    ? await _renovarConvite(ctx, cid, uid)
    : texto((await _mesaDoMestre(ctx, cid)).codigo);
  try {
    // Ficha recolocada entre o primeiro corte e a saída da inscrição.
    await _cortarFichasDe(ctx, cid, uid);
  } catch (err) {
    console.warn('Mesa: ficha do jogador retirado não conferida:', err?.message);
  }
  return { ok: true, codigo };
}

/** Retira o jogador e troca o código; interrompida, conclui ao ser chamada de novo. */
export function retirarJogador(cid, uid) {
  return _seguro(async () => {
    if (!idValido(cid) || !idValido(uid)) throw _falha('Mesa ou jogador inválido.');
    const ctx = await _contexto();
    return _comVaga(ctx, cid, () => _retirarDaMesa(ctx, cid, uid));
  });
}

/** Diz se a nuvem encerrou o vínculo; falha de rede e outros erros não encerram. */
async function _vinculoEncerrado(ctx, cid, pid) {
  try {
    const vinculo = await _ler(ctx, 'campanhas', cid, 'vinculos', pid);
    if (!vinculo || vinculo.dono_uid !== ctx.uid || vinculo.ativo !== true) return true;
    const mesa = await _ler(ctx, 'campanhas', cid);
    return !mesa || mesa.excluindo === true;
  } catch (err) {
    return err?.code === 'permission-denied';
  }
}

/** Solta a ficha cuja mesa a removeu, foi excluída ou nega o acesso; true se desvinculou. */
export async function desvincularSeEncerrada(p) {
  if (!p?.campanha_id || !idValido(p.id)) return false;
  try {
    const ctx = await _contexto();
    const ficha = getPersonagem(p.id);
    const cid = ficha?.campanha_id;
    // Ficha de outra conta no mesmo aparelho: o acesso negado não diz que ela saiu.
    if (!idValido(cid) || _vinculando.has(p.id) || _deOutraConta(ficha, ctx.uid)) return false;
    if (!await _vinculoEncerrado(ctx, cid, p.id)) return false;
    const naNuvem = await _ler(ctx, 'users', ctx.uid, 'personagens', p.id);
    // Daqui em diante sem `await`: a troca local não se intercala com o pull da abertura.
    const atual = getPersonagem(p.id);
    if (atual?.campanha_id !== cid || _vinculando.has(p.id)) return false;
    // Sem edição pendente, a versão mais nova da nuvem entra antes da saída ser carimbada.
    const marca = (f) => new Date(f?.atualizado_em || 0).getTime();
    if (naNuvem && !temBase(p.id) && marca(naNuvem) > marca(atual)) adotarVersaoDaNuvem(p.id, naNuvem);
    const adotada = getPersonagem(p.id);
    if (!adotada) {
      // Lápide adotada: `p` deixa de apontar para a mesa, para o perfil não ser republicado.
      delete p.campanha_id;
      return false;
    }
    if (adotada.campanha_id !== cid) {
      // A nuvem já tinha saído desta mesa (ou ido para outra).
      delete p.campanha_id;
      return !adotada.campanha_id;
    }
    _desvincularLocal(p, ctx.uid);
    return true;
  } catch (err) {
    console.warn('Não foi possível conferir a mesa da ficha:', err?.message);
    return false;
  }
}

/** Regrava o perfil público da ficha em mesa quando nome, classe ou imagem mudaram. */
export async function atualizarPerfilSeMudou(p) {
  if (!idValido(p?.campanha_id) || !idValido(p.id)) return { ok: true, atualizado: false };
  return _seguro(async () => {
    const ctx = await _contexto();
    const ficha = getPersonagem(p.id) || p;
    const publicado = await _lerSeAcessivel(ctx, 'campanhas', p.campanha_id, 'perfis', p.id);
    const perfil = perfilPublico(ficha);
    // Sem perfil próprio publicado não há vínculo a atualizar.
    if (publicado?.dono_uid !== ctx.uid || Object.keys(perfil).every((c) => publicado[c] === perfil[c])) {
      return { ok: true, atualizado: false };
    }
    await _gravar(ctx.fs.setDoc(_doc(ctx, 'campanhas', p.campanha_id, 'perfis', p.id), { ...perfil, dono_uid: ctx.uid }));
    return { ok: true, atualizado: true };
  });
}

/** Desativa os vínculos das fichas excluídas neste aparelho. */
export async function processarSaidasPendentes() {
  if (!lerSaidasPendentes().length) return { ok: true };
  return _seguro(async () => {
    const ctx = await _contexto();
    for (const { cid, pid, uid } of lerSaidasPendentes()) {
      if (uid && uid !== ctx.uid) continue;
      // Ficha de mesmo id recolocada na mesa: a saída antiga não vale mais.
      if (getPersonagem(pid)?.campanha_id !== cid) {
        const saida = await _seguro(() => _retirar(cid, pid, true));
        // Só a recusa das regras encerra a pendência; outra falha tenta de novo depois.
        if (!saida.ok && saida.codigo !== 'permission-denied') continue;
      }
      removerSaidaPendente(cid, pid);
    }
    return { ok: true };
  });
}

/**
 * Abre uma escuta depois do login e devolve a função que a encerra. `ligar(ctx)` devolve a
 * função de encerramento; falha na preparação vai para `aoFalhar`.
 */
function _escuta(cid, ligar, aoFalhar) {
  let encerrada = false;
  let parar = null;
  (async () => {
    if (!idValido(cid)) throw _falha('Mesa não encontrada.');
    const ctx = await _contexto();
    if (!encerrada) parar = ligar(ctx);
  })().catch((err) => { if (!encerrada) aoFalhar?.(_mensagem(err)); });
  return () => {
    encerrada = true;
    parar?.();
  };
}

/** Escuta os perfis públicos da mesa; devolve a função que encerra. */
export function escutarPerfis(cid, aoMudar, aoFalhar) {
  return _escuta(cid, (ctx) => ctx.fs.onSnapshot(_colecao(ctx, 'campanhas', cid, 'perfis'), (snap) => {
    const perfis = snap.docs.map((d) => {
      const perfil = d.data();
      const imagem = texto(perfil.imagem);
      return {
        pid: d.id, nome: texto(perfil.nome), classe: texto(perfil.classe),
        imagem: imagem.startsWith('data:image/') ? imagem : '', dono_uid: texto(perfil.dono_uid),
      };
    });
    try {
      aoMudar(perfis);
    } catch (err) {
      console.error('Falha ao exibir os perfis da mesa:', err);
    }
  }, (err) => aoFalhar?.(_mensagem(err))), aoFalhar);
}

/** Escuta os jogadores inscritos (sem o mestre), em ordem de nome; devolve a função que encerra. */
export function escutarJogadores(cid, aoMudar, aoFalhar) {
  return _escuta(cid, (ctx) => {
    const colecao = _colecao(ctx, 'campanhas', cid, 'membros');
    let docs = [];
    let mostrados = [];
    let encerrada = false;

    /** Entrega a lista; a exclusão local sem confirmação não tira o jogador dela. */
    const emitir = () => {
      if (encerrada) return;
      const atuais = new Map(docs
        .filter((d) => d.data().papel !== 'mestre')
        .map((d) => [d.id, { uid: d.id, nome: texto(d.data().nome) }]));
      for (const jogador of mostrados) {
        const envio = !atuais.has(jogador.uid) && _saindo.get(`${cid}/${jogador.uid}`);
        if (!envio) continue;
        atuais.set(jogador.uid, jogador);
        envio.then(reler, reler);
      }
      mostrados = [...atuais.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      try {
        aoMudar(mostrados);
      } catch (err) {
        console.error('Falha ao exibir os jogadores da mesa:', err);
      }
    };

    /** Relê do servidor depois do commit: a confirmação ou a recusa pode não gerar snapshot. */
    const reler = async () => {
      try {
        docs = (await ctx.fs.getDocsFromServer(colecao)).docs;
      } catch (err) {
        console.warn('Mesa: jogadores não relidos:', err?.message);
      }
      emitir();
    };

    const parar = ctx.fs.onSnapshot(colecao, (snap) => {
      docs = snap.docs;
      emitir();
    }, (err) => aoFalhar?.(_mensagem(err)));
    return () => {
      encerrada = true;
      parar();
    };
  }, aoFalhar);
}

/** Escuta a inscrição do usuário e chama `aoSair` uma vez quando ela deixa de existir. */
export function escutarMinhaInscricao(cid, aoSair) {
  return _escuta(cid, (ctx) => {
    let avisado = false;
    /** Avisa a saída uma única vez. */
    const sair = () => {
      if (avisado) return;
      avisado = true;
      try {
        aoSair();
      } catch (err) {
        console.error('Falha ao avisar a saída da mesa:', err);
      }
    };
    // Os metadados trazem a confirmação do servidor; ausência só do cache é ignorada.
    return ctx.fs.onSnapshot(_doc(ctx, 'campanhas', cid, 'membros', ctx.uid), { includeMetadataChanges: true }, (snap) => {
      if (!snap.exists() && snap.metadata.fromCache === false) sair();
    }, (err) => {
      if (err?.code === 'permission-denied') sair();
    });
  });
}

/** Valida e saneia a ficha de outra pessoa; lança se o formato não serve. */
function _fichaDeOutro(snap, pid) {
  if (!snap.exists()) throw _falha('Ficha não encontrada na nuvem.');
  const ficha = snap.data();
  if (ficha.removido === true) throw _falha('A ficha foi excluída.');
  sanearFicha(ficha);
  migrarMoedasLegado(ficha);
  migrarEdicoesLegado(ficha);
  if (ficha.id !== pid || motivoPersonagemInvalido(ficha)) throw _falha('A ficha tem dados inesperados.');
  return ficha;
}

/**
 * Escuta as fichas ativas na mesa do mestre; devolve a função que encerra. `aoMudar` recebe
 * `[{pid, dono_uid, ficha, erro, doCache}]` (`doCache`: não confirmado) e se a lista é do cache.
 */
export function escutarFichas(cid, aoMudar, aoFalhar) {
  return _escuta(cid, (ctx) => {
    const fichas = new Map();
    let listaDoCache = false;
    // Sem isto a passagem para o cache (rede caída) não gera evento.
    const comMetadados = { includeMetadataChanges: true };

    /** Entrega a lista atual; erro de quem consome não derruba a escuta. */
    const emitir = () => {
      try {
        aoMudar([...fichas.values()].map(({ pid, dono_uid, ficha, erro, doCache }) => (
          { pid, dono_uid, ficha, erro, doCache: listaDoCache || doCache })), listaDoCache);
      } catch (err) {
        console.error('Falha ao exibir as fichas da mesa:', err);
      }
    };

    /** Encerra a escuta e a nova tentativa de uma ficha. */
    const fechar = (entrada) => {
      entrada.parar?.();
      entrada.parar = null;
      clearTimeout(entrada.espera);
    };

    /** Escuta a ficha; a falha marca só ela e tenta de novo em 30 s. */
    const abrir = (entrada) => {
      entrada.parar = ctx.fs.onSnapshot(_doc(ctx, 'users', entrada.dono_uid, 'personagens', entrada.pid), comMetadados, (snap) => {
        entrada.doCache = snap.metadata.fromCache;
        // Ausência vinda só do cache não diz que a ficha sumiu.
        if (!snap.exists() && snap.metadata.fromCache) return;
        try {
          entrada.ficha = _fichaDeOutro(snap, entrada.pid);
          entrada.erro = null;
        } catch (err) {
          entrada.ficha = null;
          entrada.erro = err?.amigavel ? err.message : 'A ficha tem dados inesperados.';
        }
        emitir();
      }, (err) => {
        entrada.parar = null;
        entrada.ficha = null;
        entrada.doCache = false;
        entrada.erro = _mensagem(err);
        entrada.espera = setTimeout(() => abrir(entrada), NOVA_TENTATIVA_MS);
        emitir();
      });
    };

    const ativos = ctx.fs.query(_colecao(ctx, 'campanhas', cid, 'vinculos'),
      ctx.fs.where('mestre_uid', '==', ctx.uid), ctx.fs.where('ativo', '==', true));
    const pararVinculos = ctx.fs.onSnapshot(ativos, comMetadados, (snap) => {
      listaDoCache = snap.metadata.fromCache;
      const vigentes = new Map(snap.docs
        .map((d) => [d.id, d.data().dono_uid])
        .filter(([pid, dono]) => idValido(pid) && idValido(dono)));
      // Vínculo inativo sai da consulta: a escuta da ficha é encerrada aqui.
      for (const [pid, entrada] of fichas) {
        if (vigentes.get(pid) === entrada.dono_uid) continue;
        fechar(entrada);
        fichas.delete(pid);
      }
      for (const [pid, dono_uid] of vigentes) {
        if (fichas.has(pid)) continue;
        const entrada = { pid, dono_uid, ficha: null, erro: null, doCache: false, parar: null, espera: null };
        fichas.set(pid, entrada);
        abrir(entrada);
      }
      emitir();
    }, (err) => {
      fichas.forEach(fechar);
      fichas.clear();
      aoFalhar?.(_mensagem(err));
    });

    return () => {
      pararVinculos();
      fichas.forEach(fechar);
      fichas.clear();
    };
  }, aoFalhar);
}

// --- Histórico ---

let _enviandoHistorico = null;

/** Grava a mudança de uma entrada da fila, sem mexer nas demais. */
function _atualizarNaFila(id, mudar) {
  gravarFilaHistorico(lerFilaHistorico().flatMap((e) => (e.id === id ? mudar(e) : [e])));
}

/** Diz se o vínculo existe e está inativo; sem acesso a ele, não se sabe. */
async function _vinculoInativo(ctx, cid, pid) {
  try {
    return (await _ler(ctx, 'campanhas', cid, 'vinculos', pid))?.ativo === false;
  } catch (err) {
    if (err?.code !== 'permission-denied') throw err;
    return false;
  }
}

/** Avisa o app de que a ficha saiu da mesa, para a conferência que a desvincula. */
function _avisarVinculoEncerrado(pid) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  window.dispatchEvent(new CustomEvent('mesa-vinculo-encerrado', { detail: { pid } }));
}

/**
 * Recusa das regras: a entrada já gravada conta como entregue (não há update); com o vínculo
 * inativo, a fila da ficha é descartada. Nos demais casos só desiste após várias recusas em um dia.
 */
async function _tratarRecusa(ctx, entrada) {
  let gravada = null;
  try {
    gravada = await _ler(ctx, 'campanhas', entrada.cid, 'vinculos', entrada.pid, 'historico', entrada.id);
  } catch (err) {
    if (err?.code !== 'permission-denied') throw err;
  }
  if (!gravada && await _vinculoInativo(ctx, entrada.cid, entrada.pid)) {
    descartarEntradas(entrada.pid, entrada.cid);
    _avisarVinculoEncerrado(entrada.pid);
    return;
  }
  const recusas = (entrada.recusas || 0) + 1;
  const desiste = recusas >= MAX_RECUSAS && Date.now() - entrada.criada > UM_DIA_MS;
  if (!gravada && desiste) console.warn('Mesa: entrada de histórico recusada e descartada:', entrada.id);
  _atualizarNaFila(entrada.id, (e) => (gravada || desiste ? [] : [{ ...e, recusas }]));
}

/** Envia as entradas fechadas (todas, com `tudo`) da conta atual. */
async function _enviarHistorico(tudo) {
  /** Diz se a ficha da entrada ainda não subiu; após um dia a entrada é enviada assim mesmo. */
  const retida = (e) => envioPendente(e.pid) && Date.now() - e.criada < UM_DIA_MS;
  /** Diz se a entrada já pode ser enviada: janela fechada e edição confirmada na nuvem. */
  const fechada = (e) => (tudo || e.enviando || Date.now() - e.criada >= JANELA_MS) && !retida(e);
  const fila = lerFilaHistorico();
  // Sem entradas não há login nem download do Firebase.
  if (!fila.some(fechada)) {
    if (fila.length) agendarEnvioDoHistorico();
    return { ok: true };
  }
  const ctx = await _contexto();
  for (const { id } of fila) {
    // Relê: a entrada pode ter recebido outro salvamento desde o começo do envio.
    const entrada = lerFilaHistorico().find((e) => e.id === id);
    if (!entrada || entrada.dono !== ctx.uid || !fechada(entrada)) continue;
    if (![entrada.cid, entrada.pid, entrada.id].every(idValido)) {
      _atualizarNaFila(id, () => []);
      continue;
    }
    _atualizarNaFila(id, (e) => [{ ...e, enviando: true }]);
    try {
      await _gravar(ctx.fs.setDoc(_doc(ctx, 'campanhas', entrada.cid, 'vinculos', entrada.pid, 'historico', id), {
        autor_uid: ctx.uid,
        autor_nome: ctx.nome || 'Jogador',
        papel: 'jogador',
        em: entrada.em,
        mudancas: entrada.mudancas,
      }));
      _atualizarNaFila(id, () => []);
    } catch (err) {
      // Entrada que o Firestore não aceita nunca passaria e seguraria as seguintes.
      if (err?.code === 'invalid-argument') {
        console.warn('Mesa: entrada de histórico inválida e descartada:', id, err.message);
        _atualizarNaFila(id, () => []);
        continue;
      }
      if (err?.code !== 'permission-denied') throw err;
      await _tratarRecusa(ctx, entrada);
    }
  }
  if (lerFilaHistorico().some((e) => e.dono === ctx.uid && !e.recusas)) agendarEnvioDoHistorico();
  return { ok: true };
}

/** Envia a fila do histórico, uma passada por vez; com `tudo`, sem esperar a janela de junção. */
export async function processarFilaHistorico({ tudo = false } = {}) {
  while (_enviandoHistorico) await _enviandoHistorico;
  if (!lerFilaHistorico().length || globalThis.navigator?.onLine === false) return { ok: true };
  _enviandoHistorico = _seguro(() => _enviarHistorico(tudo)).then((resposta) => {
    // Falha de rede com sessão: tenta de novo mais tarde.
    if (!resposta.ok && getUsuario()) agendarEnvioDoHistorico(NOVA_TENTATIVA_MS);
    return resposta;
  }).finally(() => { _enviandoHistorico = null; });
  return _enviandoHistorico;
}

/** Entradas do histórico da ficha, da mais nova para a mais antiga; `apos` é o `cursor` anterior. */
export function listarHistorico(cid, pid, { limite = 100, apos } = {}) {
  return _seguro(async () => {
    if (!idValido(cid) || !idValido(pid)) throw _falha('Ficha ou mesa inválida.');
    const ctx = await _contexto();
    const partes = [ctx.fs.orderBy('em', 'desc'), ...(apos ? [ctx.fs.startAfter(apos)] : []), ctx.fs.limit(limite + 1)];
    const snap = await ctx.fs.getDocsFromServer(
      ctx.fs.query(_colecao(ctx, 'campanhas', cid, 'vinculos', pid, 'historico'), ...partes));
    const docs = snap.docs.slice(0, limite);
    const entradas = docs.map((d) => {
      const e = d.data();
      return {
        id: d.id, autor_nome: texto(e.autor_nome), papel: texto(e.papel),
        em: texto(e.em), mudancas: mudancasSeguras(e.mudancas),
      };
    });
    return { ok: true, entradas, cursor: docs.at(-1) || null, temMais: snap.docs.length > limite };
  });
}

/** Fichas com vínculo encerrado na mesa do mestre: `[{pid, nome}]`. */
export function listarFichasQueSairam(cid) {
  return _seguro(async () => {
    if (!idValido(cid)) throw _falha('Mesa não encontrada.');
    const ctx = await _contexto();
    const snap = await ctx.fs.getDocsFromServer(ctx.fs.query(_colecao(ctx, 'campanhas', cid, 'vinculos'),
      ctx.fs.where('mestre_uid', '==', ctx.uid), ctx.fs.where('ativo', '==', false)));
    const fichas = snap.docs.map((d) => ({ pid: d.id, nome: texto(d.data().nome) || 'Sem nome' }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return { ok: true, fichas };
  });
}

/** Nome da mesa, ou '' quando ela foi excluída ou o usuário não faz mais parte. */
export function nomeDaMesa(cid) {
  return _seguro(async () => {
    if (!idValido(cid)) return { ok: true, nome: '' };
    const ctx = await _contexto();
    return { ok: true, nome: texto((await _lerSeAcessivel(ctx, 'campanhas', cid))?.nome) };
  });
}
