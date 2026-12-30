// ============================================================
// Quais linhas do card "Traços e talentos" ficam à vista (têm uso para
// gastar) e quais vão para o grupo recolhido da sua origem.
// ============================================================

// Atributos dos botões de escolha permanente, que não gastam uso.
const ESCOLHA_PERMANENTE = /\s(?:data-config-maestrias|data-escolher-estilo-luta-extra|data-talento-acao|data-editar-im|data-clerigo-golpes-opcao)(?=[\s=>])|\sdata-(?:ladino-acao="escolher-especializacao"|feiticeiro-acao="afinidade-elemental")/;
const CONTROLE = /<(?:button|select|input)\b(?:"[^"]*"|'[^']*'|[^'">])*>/g;

/** Texto do `<summary>` da linha, sem as marcações. */
function textoDoTitulo(html) {
  const titulo = html.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/)?.[1] ?? '';
  return titulo.replace(/<[^>]*>/g, ' ');
}

/** Contador N/M do título como `[N, M]`, ou null. */
function contador(html) {
  const m = textoDoTitulo(html).match(/(\d+)\s*\/\s*(\d+)/);
  return m && [Number(m[1]), Number(m[2])];
}

/** A linha é de maestrias, cujo contador é de escolhas. */
const ehMaestria = (html) => /\sdata-config-maestrias(?=[\s=>])/.test(html);

/** A linha tem uso: contador no título ou controle que não seja de escolha permanente. */
export function temUsoNaLinha(html) {
  if ((html.match(CONTROLE) || []).some((tag) => !ESCOLHA_PERMANENTE.test(tag))) return true;
  return !ehMaestria(html) && contador(html) !== null;
}

/** Golpes Abençoados sem opção: nenhum dos dois botões tem o destaque da escolhida. */
function faltaGolpesAbencoados(html) {
  const opcoes = (html.match(CONTROLE) || []).filter((tag) => tag.includes('data-clerigo-golpes-opcao='));
  return opcoes.length > 0 && !opcoes.some((tag) => tag.includes('btn-accent'));
}

/** A linha tem escolha por fazer: aviso no título, botão que só existe enquanto ela falta ou maestrias abaixo do máximo. */
function temEscolhaPendente(html) {
  // O botão da Especialização só é desenhado enquanto ela falta.
  if (/\sdata-ladino-acao="escolher-especializacao"/.test(html)) return true;
  // "Não definida" é o título da Afinidade Elemental sem o tipo de dano.
  if (/a escolher|Não definida/.test(textoDoTitulo(html)) || faltaGolpesAbencoados(html)) return true;
  const [escolhidas, maximo] = (ehMaestria(html) && contador(html)) || [0, 0];
  return escolhidas < maximo;
}

/**
 * Separa por origem as linhas com uso das demais, na ordem recebida; grupo sem linha sai.
 * @param {Array<{id: string, titulo: string, linhas: string[]}>} grupos
 * @returns {{aVista: Array<{id, titulo, linhas}>, recolhidos: Array<{id, titulo, linhas, pendentes: number}>}}
 */
export function separarPorUso(grupos) {
  const filtrar = (comUso) => grupos
    .map(({ id, titulo, linhas }) => ({ id, titulo, linhas: linhas.filter((html) => temUsoNaLinha(html) === comUso) }))
    .filter((grupo) => grupo.linhas.length);
  return {
    aVista: filtrar(true),
    recolhidos: filtrar(false).map((grupo) => ({ ...grupo, pendentes: grupo.linhas.filter(temEscolhaPendente).length })),
  };
}
