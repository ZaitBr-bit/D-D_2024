// Regras puras do compartilhamento de ficha: sem DOM, sem Firestore e sem ler `char`.
import { gerarCodigoConvite, normalizarCodigo, codigoValido, semVinculoDeMesa } from './regras-campanha.js';

// 12 caracteres: o código dá leitura sem conta, por isso é maior que o de convite.
const TAMANHO_CODIGO_FICHA = 12;
const ROTA = '#compartilhada/';

/** Gera o código de uma ficha compartilhada. */
export function gerarCodigoFicha() {
  return gerarCodigoConvite(undefined, TAMANHO_CODIGO_FICHA);
}

/** Confere só o formato do código de ficha. */
export function codigoFichaValido(codigo) {
  return codigoValido(codigo, TAMANHO_CODIGO_FICHA);
}

/** Extrai o código canônico do texto digitado ou do link colado; '' se não houver. */
export function codigoDaEntrada(texto) {
  let entrada = typeof texto === 'string' ? texto : '';
  const rota = entrada.indexOf(ROTA);
  if (rota >= 0) entrada = entrada.slice(rota + ROTA.length);
  const codigo = normalizarCodigo(entrada);
  return codigoFichaValido(codigo) ? codigo : '';
}

/** Código em grupos de 4 para exibir e ditar. */
export function formatarCodigo(codigo) {
  return normalizarCodigo(codigo).match(/.{1,4}/g)?.join('-') ?? '';
}

/** Monta o link da ficha compartilhada. */
export function linkDaFicha(base, codigo) {
  return `${base}${ROTA}${codigo}`;
}

/** Cópia profunda da ficha sem anotações, histórico de níveis nem vínculo de mesa; `undefined` não é aceito pelo Firestore. */
export function fichaPublica(p) {
  const { notas, historico_niveis, ...resto } = semVinculoDeMesa(p);
  return JSON.parse(JSON.stringify(resto));
}
