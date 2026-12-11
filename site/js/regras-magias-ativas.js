// Registro de magias ativas em `efeitos_magicos`. Regra pura: sem DOM e sem ler `char`.
// A entrada `tipo: 'magia_ativa'` é só informativa: nenhum cálculo de CA, atributo, deslocamento ou V/D a lê.

import { duracaoDeUmMinutoOuMais } from './regras-metamagia.js';

/** Tipos de entrada de `efeitos_magicos` que não representam uma magia (modificador manual, nota de Metamagia). */
const TIPOS_QUE_NAO_SAO_MAGIA = ['modificador_manual', 'metamagia_info'];

/**
 * Nome da magia sem o sufixo de efeito composto, ex.: "Aura de Vida (PV Máx)" vira "Aura de Vida".
 * @param {string} nome
 * @returns {string}
 */
function nomeBase(nome) {
  return String(nome || '').replace(/ \(.*\)$/, '');
}

/**
 * Diz se uma magia com esta duração fica registrada como ativa: 1 minuto ou mais,
 * "Até ser dissipada" ou "Até ser ativada". Instantânea e rodadas ficam de fora.
 * @param {string} duracao campo `duracao` do índice de magias
 * @returns {boolean}
 */
export function magiaPodeFicarAtiva(duracao) {
  return duracaoDeUmMinutoOuMais(duracao);
}

/**
 * Diz se a entrada de `efeitos_magicos` representa uma magia (exclui nota de Metamagia e modificador manual).
 * @param {object} e entrada de `efeitos_magicos`
 * @returns {boolean}
 */
function ehEntradaDeMagia(e) {
  return !!e && !e.manual && !TIPOS_QUE_NAO_SAO_MAGIA.includes(e.tipo);
}

/**
 * Entrada de magia de `efeitos_magicos` cujo nome base é o da magia, de qualquer tipo.
 * @param {object} p personagem
 * @param {string} nome nome da magia
 * @returns {object|null}
 */
export function magiaEstaAtiva(p, nome) {
  const base = nomeBase(nome);
  return (p?.efeitos_magicos || []).find(e => ehEntradaDeMagia(e) && nomeBase(e.nome) === base) || null;
}

/**
 * Registra a magia como ativa; false se a duração é curta ou se já há entrada de outro tipo.
 * Substitui uma `magia_ativa` anterior do mesmo nome.
 * @param {object} p personagem
 * @param {{nome: string, circulo: number, duracao: string}} magia
 * @returns {boolean} true se registrou
 */
export function registrarMagiaAtiva(p, { nome, circulo, duracao }) {
  if (!p || !nome || !magiaPodeFicarAtiva(duracao)) return false;
  const existente = magiaEstaAtiva(p, nome);
  if (existente && existente.tipo !== 'magia_ativa') return false;
  const base = nomeBase(nome);
  p.efeitos_magicos = (p.efeitos_magicos || []).filter(e => !(e?.tipo === 'magia_ativa' && nomeBase(e.nome) === base));
  p.efeitos_magicos.push({
    nome, tipo: 'magia_ativa', concentracao: false, circulo: Number(circulo) || 0,
    duracao, rotulo: `Ativa: ${duracao}`,
  });
  return true;
}

/**
 * Remove a entrada `magia_ativa` do nome; entradas de outros tipos ficam.
 * @param {object} p personagem
 * @param {string} nome nome da magia
 * @returns {boolean} true se havia entrada para remover
 */
export function encerrarMagiaAtiva(p, nome) {
  const base = nomeBase(nome);
  const antes = (p?.efeitos_magicos || []).length;
  if (!antes) return false;
  p.efeitos_magicos = p.efeitos_magicos.filter(e => !(e?.tipo === 'magia_ativa' && nomeBase(e.nome) === base));
  return p.efeitos_magicos.length < antes;
}

/**
 * Magias que aparecem na faixa de ativas: `magia_ativa`, `concentracao_generica` e as da
 * lista curada, uma por nome base.
 * @param {object} p personagem
 * @returns {Array<{nome: string, circulo: number, duracao: string, concentracao: boolean}>}
 */
export function listaMagiasAtivas(p) {
  const vistos = new Set();
  const lista = [];
  for (const e of p?.efeitos_magicos || []) {
    if (!ehEntradaDeMagia(e)) continue;
    const base = nomeBase(e.nome);
    if (vistos.has(base)) continue;
    vistos.add(base);
    lista.push({ nome: base, circulo: Number(e.circulo) || 0, duracao: e.duracao || '', concentracao: !!e.concentracao });
  }
  return lista;
}
