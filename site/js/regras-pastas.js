// ============================================================
// Pastas de fichas (issue #137): regra pura, sem DOM nem armazenamento.
// Nenhuma função muta o argumento; as que alteram devolvem registro novo.
// ============================================================
import { classesDe } from './regras-multiclasse.js';
import { moverEspacoPara } from './espacos-inventario.js';
import { semAcento } from './utils.js';

export const TAMANHO_MAX_NOME = 40;
export const CRITERIOS = ['nome', 'criacao', 'nivel', 'classe', 'especie', 'alteracao'];
/** Total de fichas a partir do qual a lista mostra a busca. */
export const MINIMO_PARA_BUSCA = 8;

/** Registro sem pastas, na ordem padrão. */
export function registroVazio() {
  return { versao: 1, pastas: [], fichas: {}, ordem: { criterio: 'nome', invertida: false }, atualizado_em: '' };
}

/** Objeto simples (não nulo, não lista). */
const _ehObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Registro lido do aparelho ou da nuvem em formato confiável. Formato desconhecido
 * vira vazio; vínculo com pasta inexistente é descartado.
 */
export function normalizarRegistro(bruto) {
  const vazio = registroVazio();
  if (!_ehObjeto(bruto) || bruto.versao !== 1 || !Array.isArray(bruto.pastas)) return vazio;
  const vistos = new Set();
  const pastas = bruto.pastas
    .filter((p) => _ehObjeto(p) && typeof p.id === 'string' && p.id && typeof p.nome === 'string' && p.nome.trim())
    .filter((p) => !vistos.has(p.id) && vistos.add(p.id))
    .map((p) => ({ id: p.id, nome: p.nome }));
  const ids = new Set(pastas.map((p) => p.id));
  const fichas = Object.fromEntries(
    Object.entries(_ehObjeto(bruto.fichas) ? bruto.fichas : {}).filter(([, pasta]) => ids.has(pasta)),
  );
  const criterio = CRITERIOS.includes(bruto.ordem?.criterio) ? bruto.ordem.criterio : vazio.ordem.criterio;
  return {
    versao: 1,
    pastas,
    fichas,
    ordem: { criterio, invertida: bruto.ordem?.invertida === true },
    atualizado_em: typeof bruto.atualizado_em === 'string' ? bruto.atualizado_em : '',
  };
}

/** Nome comparável: sem espaços nas pontas, sem acento e em minúsculas. */
const _chaveNome = (nome) => semAcento(String(nome || '').trim()).toLowerCase();

/** Motivo para recusar o nome de uma pasta, ou null. `ignorarId` é a própria pasta. */
function _erroNome(registro, nome, ignorarId) {
  const limpo = String(nome || '').trim();
  if (!limpo) return 'Dê um nome à pasta.';
  if (limpo.length > TAMANHO_MAX_NOME) return `O nome pode ter até ${TAMANHO_MAX_NOME} caracteres.`;
  const chave = _chaveNome(limpo);
  const repetido = registro.pastas.some((p) => p.id !== ignorarId && _chaveNome(p.nome) === chave);
  return repetido ? 'Já existe uma pasta com esse nome.' : null;
}

/** Acrescenta uma pasta no fim. */
export function criarPasta(registro, nome, id) {
  const erro = _erroNome(registro, nome, null);
  if (erro) return { registro, erro };
  return { registro: { ...registro, pastas: [...registro.pastas, { id, nome: nome.trim() }] }, erro: null };
}

/** Troca o nome de uma pasta. */
export function renomearPasta(registro, id, nome) {
  if (!registro.pastas.some((p) => p.id === id)) return { registro, erro: 'Pasta não encontrada.' };
  const erro = _erroNome(registro, nome, id);
  if (erro) return { registro, erro };
  const pastas = registro.pastas.map((p) => (p.id === id ? { id, nome: nome.trim() } : p));
  return { registro: { ...registro, pastas }, erro: null };
}

/** Remove a pasta; as fichas dela voltam para "Sem pasta". */
export function excluirPasta(registro, id) {
  const fichas = Object.fromEntries(Object.entries(registro.fichas).filter(([, pasta]) => pasta !== id));
  return { ...registro, pastas: registro.pastas.filter((p) => p.id !== id), fichas };
}

/** Põe a ficha em uma pasta; `null` ou pasta inexistente a deixam sem pasta. */
export function moverFicha(registro, pid, pastaId) {
  const fichas = { ...registro.fichas };
  delete fichas[pid];
  if (registro.pastas.some((p) => p.id === pastaId)) fichas[pid] = pastaId;
  return { ...registro, fichas };
}

/** Remove o vínculo de uma ficha excluída. */
export function esquecerFicha(registro, pid) {
  return moverFicha(registro, pid, null);
}

/** Move a pasta para a posição de outra (arrastar e soltar). */
export function moverPastaPara(registro, id, alvoId) {
  const porId = new Map(registro.pastas.map((p) => [p.id, p]));
  const ordem = moverEspacoPara(registro.pastas.map((p) => p.id), id, alvoId);
  return { ...registro, pastas: ordem.map((x) => porId.get(x)) };
}

/** Compara textos como o português ordena. */
const _texto = (a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR', { sensitivity: 'base' });

/** Nível total da ficha, somando as classes. */
const _nivelTotal = (p) => classesDe(p).reduce((soma, c) => soma + c.nivel, 0) || Number(p.nivel) || 0;

/** Classe em que o personagem começou. */
const _classeInicial = (p) => [...classesDe(p)].sort((a, b) => a.ordem - b.ordem)[0]?.classe || '';

// Sentido padrão de cada critério: datas e níveis começam pelo maior.
const COMPARADORES = {
  nome: (a, b) => _texto(a.nome, b.nome),
  criacao: (a, b) => _texto(b.criado_em, a.criado_em),
  nivel: (a, b) => _nivelTotal(b) - _nivelTotal(a),
  classe: (a, b) => _texto(_classeInicial(a), _classeInicial(b)),
  especie: (a, b) => _texto(a.especie, b.especie),
  alteracao: (a, b) => _texto(b.atualizado_em, a.atualizado_em),
};

/** Cópia ordenada das fichas. `invertida` inverte o critério, não o desempate por nome. */
export function ordenarFichas(fichas, ordem) {
  const comparar = COMPARADORES[ordem?.criterio] || COMPARADORES.nome;
  const sinal = ordem?.invertida ? -1 : 1;
  // Na ordem por alteração, ficha sem data fica no fim também com a ordem invertida.
  const semData = (p) => ordem?.criterio === 'alteracao' && !p.atualizado_em;
  return [...fichas].sort((a, b) => semData(a) - semData(b) || sinal * comparar(a, b) || _texto(a.nome, b.nome));
}

/**
 * Fichas em que cada palavra do termo aparece no nome, espécie, classes, subclasses ou mesa,
 * sem diferenciar acento nem maiúscula. `nomeDaMesa(campanha_id)` devolve o nome ou ''.
 */
export function filtrarFichas(fichas, termo, nomeDaMesa) {
  const palavras = _chaveNome(termo).split(/\s+/).filter(Boolean);
  return fichas.filter((p) => {
    const classes = classesDe(p).flatMap((c) => [c.classe, c.subclasse]);
    const mesa = p.campanha_id ? nomeDaMesa(p.campanha_id) : '';
    const alvo = _chaveNome([p.nome, p.especie, ...classes, mesa].join(' '));
    return palavras.every((palavra) => alvo.includes(palavra));
  });
}

/** Distribui as fichas pelas pastas, na ordem das pastas e com as fichas ordenadas. */
export function agrupar(fichas, registro) {
  const ordenadas = ordenarFichas(fichas, registro.ordem);
  const ids = new Set(registro.pastas.map((p) => p.id));
  return {
    pastas: registro.pastas.map((p) => ({
      id: p.id, nome: p.nome, fichas: ordenadas.filter((f) => registro.fichas[f.id] === p.id),
    })),
    semPasta: ordenadas.filter((f) => !ids.has(registro.fichas[f.id])),
  };
}

/**
 * Junta o registro do aparelho ao da conta no login: a conta vence nos conflitos.
 * `anterior` é o que o aparelho já somou antes: só entra o que mudou desde então.
 */
export function somarRegistros(local, conta, anterior = registroVazio()) {
  const porNome = new Map(conta.pastas.map((p) => [_chaveNome(p.nome), p.id]));
  const naConta = new Set(conta.pastas.map((p) => p.id));
  const jaSomadas = new Set(anterior.pastas.map((p) => p.id));
  const idNovo = new Map();
  const pastas = [...conta.pastas];
  for (const p of local.pastas) {
    const existente = naConta.has(p.id) ? p.id : porNome.get(_chaveNome(p.nome));
    if (existente) idNovo.set(p.id, existente);
    else if (!jaSomadas.has(p.id)) {
      idNovo.set(p.id, p.id);
      pastas.push(p);
    }
  }
  const fichas = {};
  for (const [pid, pasta] of Object.entries(local.fichas)) {
    if (anterior.fichas[pid] !== pasta && idNovo.has(pasta)) fichas[pid] = idNovo.get(pasta);
  }
  Object.assign(fichas, conta.fichas);
  return {
    versao: 1,
    pastas,
    fichas,
    ordem: conta.pastas.length || conta.atualizado_em ? conta.ordem : local.ordem,
    atualizado_em: [local.atualizado_em, conta.atualizado_em].sort().pop(),
  };
}

/** Valor deste aparelho se ele mudou desde a base; senão, o da conta. */
const _escolher = (base, local, conta) => (JSON.stringify(local) !== JSON.stringify(base) ? local : conta);

/** Ids das pastas na ordem deste aparelho se ele reordenou; senão, na ordem da conta. */
function _ordemDasPastas(base, local, conta) {
  const ids = (r) => r.pastas.map((p) => p.id);
  const comuns = new Set(ids(base).filter((id) => ids(local).includes(id)));
  const reordenou = String(ids(local).filter((id) => comuns.has(id))) !== String(ids(base).filter((id) => comuns.has(id)));
  const [primeira, segunda] = reordenou ? [ids(local), ids(conta)] : [ids(conta), ids(local)];
  return [...new Set([...primeira, ...segunda])];
}

/**
 * Aplica na conta o que este aparelho mudou desde `base`, a última versão sincronizada.
 * Exclusão vale dos dois lados; no mesmo item mudado nos dois, vence este aparelho.
 */
export function juntarRegistros(base, local, conta) {
  const porId = (r) => new Map(r.pastas.map((p) => [p.id, p]));
  const [antes, aqui, la] = [porId(base), porId(local), porId(conta)];
  const nomesDaConta = new Map(conta.pastas.map((p) => [_chaveNome(p.nome), p.id]));
  const idNovo = new Map();
  const pastas = [];
  for (const id of _ordemDasPastas(base, local, conta)) {
    const [b, l, c] = [antes.get(id), aqui.get(id), la.get(id)];
    if (l && c) pastas.push({ id, nome: _escolher(b?.nome, l.nome, c.nome) });
    else if (b) continue; // excluída em um dos lados
    else if (c) pastas.push(c);
    else {
      // Criada aqui: se a conta já tem uma com o mesmo nome, as duas viram uma.
      const igual = nomesDaConta.get(_chaveNome(l.nome));
      if (igual) idNovo.set(id, igual);
      else pastas.push(l);
    }
  }
  const ids = new Set(pastas.map((p) => p.id));
  const fichas = {};
  for (const pid of Object.keys({ ...base.fichas, ...local.fichas, ...conta.fichas })) {
    const pasta = _escolher(base.fichas[pid], local.fichas[pid], conta.fichas[pid]);
    const destino = idNovo.get(pasta) || pasta;
    if (ids.has(destino)) fichas[pid] = destino;
  }
  return {
    versao: 1,
    pastas,
    fichas,
    ordem: {
      criterio: _escolher(base.ordem.criterio, local.ordem.criterio, conta.ordem.criterio),
      invertida: _escolher(base.ordem.invertida, local.ordem.invertida, conta.ordem.invertida),
    },
    atualizado_em: conta.atualizado_em,
  };
}
