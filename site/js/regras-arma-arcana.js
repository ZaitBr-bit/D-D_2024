// ============================================================
// Regras puras da Arma de Fogo Arcana (Artilheiro 5+): objeto vinculado e
// magias que recebem o 1d8. Sem DOM; o personagem vem por parâmetro.
// ============================================================
import { classesDe, nivelNa, subclasseDe } from './regras-multiclasse.js';

const CLASSE = 'Artífice';
const SUBCLASSE = 'Artilheiro';

/** Magias de Artífice e de Artilheiro que têm rolagem de dano; `Resistência` fica fora (o dado reduz dano). */
export const MAGIAS_ARTIFICE_COM_DANO = new Set([
  'Bolha Ácida', 'Chicote de Espinhos', 'Raio de Fogo', 'Raio de Gelo', 'Rajada de Veneno', 'Toque Chocante', 'Trovão',
  'Onda Trovejante', 'Alterar-se', 'Arma Elemental', 'Aumentar/Reduzir', 'Despedaçar', 'Esquentar Metal', 'Raio Ardente',
  'Teia', 'Sopro de Dragão', 'Glifo de Proteção', 'Muralha de Vento', 'Bola de Fogo', 'Muralha de Fogo',
  'Tempestade Glacial', 'Cão Fiel de Mordenkainen', 'Cone de Frio', 'Mão de Bigby',
]);

// Sempre preparadas do Artilheiro (tabela "Magias de Artilheiro"): a entrada pode não ter `classe` gravada.
const MAGIAS_DE_ARTILHEIRO = new Set([
  'Escudo Arcano', 'Onda Trovejante', 'Raio Ardente', 'Despedaçar', 'Bola de Fogo', 'Muralha de Vento',
  'Tempestade Glacial', 'Muralha de Fogo', 'Cone de Frio', 'Muralha de Energia',
]);

// Os itens mágicos não gravam o tipo na ficha: o nome identifica Bastão, Cajado e Varinha; "Cetro" é o foco Rod do livro.
const NOME_DE_OBJETO = /^(bastão|cajado|varinha|cetro)(?![\p{L}])/iu;
// Item personalizado não tem o tipo do catálogo: a palavra vale em qualquer posição do nome.
const PALAVRA_DE_OBJETO = /(?<![\p{L}])(bastão|cajado|varinha|cetro)(?![\p{L}])/iu;

// Origens de magia sem `classe` que vêm da própria classe; origem fora da lista (talento, espécie, item) não vale.
const ORIGEM_DE_CLASSE = /^($|manual$|sempre$|dominio$|subclasse|caracteristica_classe$)/;

/** Indica se o personagem tem a característica (Artilheiro de nível de Artífice 5 ou mais). */
export function temArmaArcana(p) {
  return nivelNa(p, CLASSE) >= 5 && subclasseDe(p, CLASSE) === SUBCLASSE;
}

/** Indica se o item do inventário serve de Arma de Fogo Arcana. */
export function podeSerArmaArcana(item) {
  if (!item) return false;
  if (/marcia(l|is).*dist/i.test(item.dados?.categoria || '')) return true;
  return (item.tipo === 'customizado' ? PALAVRA_DE_OBJETO : NOME_DE_OBJETO).test(item.nome || '');
}

/** Item marcado como Arma de Fogo Arcana, ou null. */
export function armaArcana(p) {
  return (p?.inventario || []).find(i => i?.dados?.arma_arcana === true) || null;
}

/** Tira a marca do objeto vinculado. */
export function encerrarArmaArcana(p) {
  for (const i of p?.inventario || []) if (i?.dados) delete i.dados.arma_arcana;
}

/** Marca o item como a arma, desfazendo a anterior; devolve false para item que não serve. */
export function vincularArmaArcana(p, item) {
  if (!podeSerArmaArcana(item)) return false;
  encerrarArmaArcana(p);
  if (!item.dados) item.dados = {};
  item.dados.arma_arcana = true;
  return true;
}

/** Indica se a entrada de magia é conjurada como magia de Artífice. */
function ehMagiaDeArtifice(p, magia) {
  // A concessão da subida mantém a `classe` anterior da entrada: a tabela do Artilheiro vale sobre ela.
  const concedida = /^(sempre|dominio)$/.test(magia.origem || '') && MAGIAS_DE_ARTILHEIRO.has(magia.nome);
  if (concedida || magia.classe === CLASSE) return true;
  if (magia.classe || !ORIGEM_DE_CLASSE.test(magia.origem || '')) return false;
  return classesDe(p).length === 1;
}

/** Indica se a magia recebe o 1d8: característica ativa, arma equipada e magia de Artífice com dano. */
export function magiaRecebeArmaArcana(p, magia) {
  if (!magia || !temArmaArcana(p) || !armaArcana(p)?.equipado) return false;
  return MAGIAS_ARTIFICE_COM_DANO.has(magia.nome) && ehMagiaDeArtifice(p, magia);
}
