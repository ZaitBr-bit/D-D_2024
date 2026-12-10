// Regra pura (#161): registra o que um talento concedeu para desfazer ao removê-lo.
// Só vale para talentos adicionados depois do registro existir; sem DOM e sem ler o `char` global.
import { aplicarDeltaSistema } from './ficha-edicoes.js';

export const CAMPOS_LISTA_CONCESSAO = [
  'pericias_proficientes', 'pericias_expertise', 'salvaguardas_proficientes',
  'proficiencias_ferramentas', 'proficiencias_instrumentos', 'proficiencias_extra', 'idiomas'
];

/** Fotografa atributos, listas de proficiência e chaves de parâmetros/recursos de talento antes de aplicar um talento. */
export function fotografarConcessoes(p) {
  const listas = {};
  for (const campo of CAMPOS_LISTA_CONCESSAO) listas[campo] = Array.isArray(p?.[campo]) ? [...p[campo]] : [];
  return {
    atributos: { ...(p?.atributos || {}) },
    listas,
    parametros: Object.keys(p?.talentos_parametros || {}),
    recursos: Object.keys(p?.recursos?.talentos || {})
  };
}

/** Compara a ficha com a fotografia e grava em `p.talentos_concessoes` o que o talento acrescentou; registro vazio não é gravado. */
export function registrarConcessao(p, nome, antes) {
  const atributos = {};
  for (const [id, valor] of Object.entries(p?.atributos || {})) {
    const delta = (Number(valor) || 0) - (Number(antes?.atributos?.[id]) || 0);
    if (delta !== 0) atributos[id] = delta;
  }
  const adicionados = {};
  for (const campo of CAMPOS_LISTA_CONCESSAO) {
    const anterior = [...(antes?.listas?.[campo] || [])];
    const novos = [];
    for (const item of (Array.isArray(p?.[campo]) ? p[campo] : [])) {
      const i = anterior.indexOf(item);
      if (i >= 0) anterior.splice(i, 1);
      else novos.push(item);
    }
    if (novos.length) adicionados[campo] = novos;
  }
  const parametros = Object.keys(p?.talentos_parametros || {}).filter(k => !(antes?.parametros || []).includes(k));
  const recursos = Object.keys(p?.recursos?.talentos || {}).filter(k => !(antes?.recursos || []).includes(k));
  const vazio = !Object.keys(atributos).length && !Object.keys(adicionados).length && !parametros.length && !recursos.length;
  if (vazio) return;
  if (!Array.isArray(p.talentos_concessoes)) p.talentos_concessoes = [];
  p.talentos_concessoes.push({ nome, atributos, adicionados, parametros, recursos });
}

/** Indica se o desfazer é seguro: registros do talento `nome` em igual número às cópias dele em `p.talentos`. */
export function temConcessao(p, nome) {
  const registros = (p?.talentos_concessoes || []).filter(r => r?.nome === nome).length;
  if (!registros) return false;
  const copias = (p?.talentos || []).filter(t => (typeof t === 'string' ? t : t?.nome) === nome).length;
  return registros === copias;
}

/** Desfaz o último registro do talento `nome` (LIFO): atributo pelo mesmo mecanismo que o aplicou, itens uma vez cada. */
export function desfazerConcessao(p, nome) {
  const lista = p?.talentos_concessoes;
  if (!Array.isArray(lista)) return { sucesso: false };
  // Registros e cópias em número diferente: não há como saber qual cópia tem registro; nada é desfeito.
  if (!temConcessao(p, nome)) return { sucesso: false };
  let pos = -1;
  for (let i = lista.length - 1; i >= 0; i--) if (lista[i]?.nome === nome) { pos = i; break; }
  if (pos < 0) return { sucesso: false };
  const registro = lista[pos];
  for (const [id, delta] of Object.entries(registro.atributos || {})) {
    // Sem teto superior: delta negativo não precisa dele e valor acima de 20 (dádiva) não pode ser cortado.
    aplicarDeltaSistema(p, `atributos.${id}`, -delta, Infinity);
  }
  for (const [campo, itens] of Object.entries(registro.adicionados || {})) {
    if (!Array.isArray(p[campo])) continue;
    for (const item of itens) {
      const i = p[campo].indexOf(item);
      if (i >= 0) p[campo].splice(i, 1);
    }
  }
  for (const k of registro.parametros || []) if (p.talentos_parametros) delete p.talentos_parametros[k];
  for (const k of registro.recursos || []) if (p.recursos?.talentos) delete p.recursos.talentos[k];
  lista.splice(pos, 1);
  return { sucesso: true, registro };
}
