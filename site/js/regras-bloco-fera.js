// ============================================================
// Leitura do bloco de estatísticas de uma Fera em números. Sem DOM.
// Os dados vêm como texto ("+2 (12)", "12 m, Escalada 9 m").
// ============================================================

const ATRIBUTOS = [
  ['forca', 'For'], ['destreza', 'Des'], ['constituicao', 'Con'],
  ['inteligencia', 'Int'], ['sabedoria', 'Sab'], ['carisma', 'Car'],
];

const GRUPOS = [['acao', 'acoes'], ['bonus', 'acoes_bonus'], ['reacao', 'reacoes'], ['traco', 'tracos']];

const lidos = new WeakMap();

/** Converte um texto numérico (sinal tipográfico, vírgula decimal) em número. */
function numero(texto) {
  return parseFloat(String(texto ?? '').replace(/[−–]/g, '-').replace(',', '.'));
}

/** Conteúdo da linha "**Rótulo** ..." do texto completo, ou ''. */
function linhaDoTexto(texto, rotulo) {
  const m = texto.match(new RegExp(`^\\*\\*${rotulo}:?\\*\\*:?(.*)$`, 'm'));
  return m ? m[1].trim() : '';
}

/** Separa uma lista separada por vírgula em itens preenchidos. */
function itens(texto) {
  return String(texto || '').split(/,\s+/).map((t) => t.trim()).filter(Boolean);
}

/** Valor, modificador e salvaguarda de um atributo, do campo ou da tabela. */
function atributo(criatura, texto, sigla) {
  const a = criatura.atributos?.[sigla]; // atributo-base: atributo da criatura, não do personagem
  let partes = a && [a.valor, a.modificador, a.salvaguarda];
  if (!partes) {
    const celula = '\\s*\\|\\s*([+\\-−–]?\\d+)';
    const m = texto.match(new RegExp(`\\|\\s*(?:\\*\\*)?${sigla}(?:\\*\\*)?${celula.repeat(3)}`));
    if (!m) return null;
    partes = m.slice(1);
  }
  const [valor, mod, sg] = partes.map(numero);
  return { valor, mod, sg };
}

/** Lê uma ação ou traço: bônus de ataque, trecho de dano e CD. */
function lerLinha(grupo, { nome, descricao }) {
  const texto = String(descricao || '');
  const ataque = texto.match(/([+\-−–]\d+) para acertar/);
  const dano = texto.match(/\*?Dano:\*?\s*(.*?)(?=, | ou | e o alvo|\. |\.?$)/s);
  const cd = texto.match(/\bCD (\d+)/);
  return {
    grupo, nome, texto,
    ataque: ataque ? numero(ataque[1]) : null,
    dano: dano ? dano[1] : null,
    cd: cd ? Number(cd[1]) : null,
  };
}

/** Converte a criatura do apêndice ou do bestiário no BlocoFera. */
function montarBloco(criatura) {
  const texto = String(criatura.texto_completo || '');
  const [base, ...outras] = itens(criatura.deslocamento);
  const pericias = {};
  for (const p of itens(criatura.pericias)) {
    const m = p.match(/^(.+?)\s+([+\-−–]?\d+)$/);
    if (m) pericias[m[1]] = numero(m[2]);
  }
  const sentidos = [];
  for (const s of itens(criatura.sentidos || linhaDoTexto(texto, 'Sentidos'))) {
    const m = s.match(/^(.+?)\s+(\d+(?:,\d+)?)\s*m$/);
    if (m) sentidos.push({ rotulo: m[1], metros: numero(m[2]) });
  }
  return {
    atributos: Object.fromEntries(ATRIBUTOS.map(([chave, sigla]) => [chave, atributo(criatura, texto, sigla)])),
    ca: parseInt(criatura.ca, 10),
    iniciativa: parseInt(String(criatura.iniciativa).replace(/[−–]/g, '-'), 10),
    deslocamento: numero(base),
    velocidades: outras.map((v) => {
      const m = v.match(/^(.+?)\s+(\d+(?:,\d+)?)\s*m$/);
      return m && { modo: m[1], metros: numero(m[2]) };
    }).filter(Boolean),
    pericias,
    sentidos,
    resistencias: itens(linhaDoTexto(texto, 'Resistências')),
    linhas: GRUPOS.flatMap(([grupo, campo]) => (criatura[campo] || []).map((l) => lerLinha(grupo, l))),
  };
}

/**
 * Bloco da Fera em números, guardado por criatura.
 * @param {object} criatura Criatura do apêndice ou do bestiário.
 * @returns {object} BlocoFera.
 */
export function lerBlocoFera(criatura) {
  if (!lidos.has(criatura)) lidos.set(criatura, montarBloco(criatura));
  return lidos.get(criatura);
}
