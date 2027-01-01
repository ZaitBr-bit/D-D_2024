// ============================================================
// Rascunho da criação: um por aparelho, só no localStorage.
//
// Não vai para a nuvem nem para a exportação, que leem outras chaves.
// Armazenamento cheio, bloqueado ou com texto corrompido nunca lança erro.
// ============================================================
import { PASSOS } from '../regras-criacao-pendencias.js';
import { recortarEscolhas } from '../regras-criacao-troca.js';

export const CHAVE_RASCUNHO = 'dnd_rascunho_criacao';
const VERSAO = 1;

// Tipo de cada escolha guardada em dadosCache; as que não estão aqui são texto.
const ESCOLHAS_EM_LISTA = ['pericias_classe_sel', 'bonus111', 'pericias_antecedente', 'atributos_antecedente'];
const ESCOLHAS_EM_NUMEROS = ['stdAssign', 'pbValues', 'rolagemValores', 'rolagemAssign', 'manualValores'];
const ESCOLHAS_EM_OBJETO = [...ESCOLHAS_EM_NUMEROS, 'rolagemDados', 'ferramentaAntecedenteAtual'];

/** True para objeto que não é lista nem null. */
function ehObjeto(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

/** Copia de `mapa` só as entradas em que `aceita(valor)` é verdadeiro. */
function filtrarMapa(mapa, aceita) {
  return Object.fromEntries(Object.entries(mapa).filter(([, valor]) => aceita(valor)));
}

/** Copia de um mapa só os números finitos. */
export function soNumeros(mapa) {
  return filtrarMapa(mapa, Number.isFinite);
}

/** True para a rolagem de um atributo com a lista de dados só com números. */
function ehRolagem(valor) {
  return Array.isArray(valor?.dados) && valor.dados.every(Number.isFinite);
}

/** Copia as escolhas conhecidas e descarta as de tipo errado. */
function limparEscolhas(escolhas) {
  const limpas = recortarEscolhas(ehObjeto(escolhas) ? escolhas : {});
  for (const [chave, valor] of Object.entries(limpas)) {
    if (ESCOLHAS_EM_LISTA.includes(chave) && Array.isArray(valor)) {
      limpas[chave] = valor.filter((x) => typeof x === 'string');
      continue;
    }
    const serve = ESCOLHAS_EM_OBJETO.includes(chave) ? ehObjeto(valor)
      : !ESCOLHAS_EM_LISTA.includes(chave) && typeof valor === 'string';
    if (!serve) delete limpas[chave];
    else if (ESCOLHAS_EM_NUMEROS.includes(chave)) limpas[chave] = soNumeros(valor);
    else if (chave === 'rolagemDados') limpas[chave] = filtrarMapa(valor, ehRolagem);
  }
  return limpas;
}

/** True se `valor` é o índice de um passo da criação. */
function ehPasso(valor) {
  return Number.isInteger(valor) && valor >= 0 && valor < PASSOS.length;
}

/**
 * Grava o rascunho no lugar do anterior. Sem espaço, tenta de novo sem a foto.
 * @param {{estado: {personagem: object, escolhas: object}, passo: number, visitados: number[]}} rascunho
 * @param {Storage} [armazenamento] Padrão: localStorage.
 * @returns {boolean} False se não gravou.
 */
export function gravarRascunho({ estado, passo, visitados }, armazenamento) {
  const semFoto = { ...estado, personagem: { ...estado.personagem, imagem: '' } };
  for (const versaoDoEstado of [estado, semFoto]) {
    try {
      // O próprio acesso a localStorage lança quando ele está bloqueado.
      (armazenamento ?? localStorage).setItem(CHAVE_RASCUNHO,
        JSON.stringify({ versao: VERSAO, estado: versaoDoEstado, passo, visitados }));
      return true;
    } catch { /* sem espaço: tenta sem a foto */ }
  }
  return false;
}

/** Texto gravado na chave do rascunho, sem interpretar; null se ausente ou bloqueado. */
export function textoDoRascunho(armazenamento) {
  try {
    return (armazenamento ?? localStorage).getItem(CHAVE_RASCUNHO);
  } catch {
    return null;
  }
}

/**
 * Lê o rascunho, com passo, visitados e escolhas de tipo errado trocados por valores seguros.
 * @param {Storage} [armazenamento] Padrão: localStorage.
 * @returns {{versao: 1, estado: object, passo: number, visitados: number[]}|null}
 *   Null para ausente, corrompido, de outra versão ou sem classe.
 */
export function lerRascunho(armazenamento) {
  try {
    const lido = JSON.parse(textoDoRascunho(armazenamento));
    const personagem = lido?.estado?.personagem;
    if (lido?.versao !== VERSAO || !ehObjeto(personagem)) return null;
    if (!personagem.classe || typeof personagem.classe !== 'string') return null;
    return {
      versao: VERSAO,
      estado: { personagem, escolhas: limparEscolhas(lido.estado.escolhas) },
      passo: ehPasso(lido.passo) ? lido.passo : 0,
      visitados: Array.isArray(lido.visitados) ? lido.visitados.filter(ehPasso) : [],
    };
  } catch {
    return null;
  }
}

/** Apaga o rascunho. Sem armazenamento, não faz nada. */
export function apagarRascunho(armazenamento) {
  try {
    (armazenamento ?? localStorage).removeItem(CHAVE_RASCUNHO);
  } catch { /* armazenamento bloqueado: não há rascunho a apagar */ }
}
