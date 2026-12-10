// Texto do livro das opções de Metamagia (PHB 2024), lido de
// dados/classes/feiticeiro.json (campo texto_completo). Sem DOM e sem `char`.

/**
 * Diz se a duração de uma magia é de 1 minuto ou mais (requisito da Magia Persistente).
 * "Instantânea" e durações em rodadas ficam de fora.
 * @param {string} duracao campo `duracao` do índice de magias
 * @returns {boolean}
 */
export function duracaoDeUmMinutoOuMais(duracao) {
  return /minuto|hora|dia|dissipad|ativad/i.test(String(duracao || ''));
}

/**
 * Extrai o texto de cada opção da seção "## Opções de Metamagia" do texto completo
 * do Feiticeiro. Devolve { [nome da opção]: texto sem a linha de custo }.
 * @param {string} textoCompleto
 * @returns {Record<string, string>}
 */
export function textosMetamagia(textoCompleto) {
  const texto = String(textoCompleto || '');
  const inicio = texto.indexOf('## Opções de Metamagia');
  if (inicio < 0) return {};
  const resto = texto.slice(inicio + 2);
  const fim = resto.search(/\n## /);
  const secao = fim < 0 ? resto : resto.slice(0, fim);
  const textos = {};
  for (const bloco of secao.split(/\n### /).slice(1)) {
    const [titulo, ...linhas] = bloco.split('\n');
    const corpo = linhas.join('\n')
      .replace(/^\s*\*Custo:[^*]*\*\s*/m, '')
      .trim();
    if (titulo.trim() && corpo) textos[titulo.trim()] = corpo;
  }
  return textos;
}
