// Regras puras da magia adicionada manualmente na ficha (sem DOM, sem `char`).

export const ORIGEM_MAGIA_MANUAL = 'adicionada_manual';

/** Botão de remover do card; '' para magia de outra origem. */
export function botaoRemoverMagiaManualHtml(magia) {
  if (magia?.origem !== ORIGEM_MAGIA_MANUAL) return '';
  const nome = String(magia.nome).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<button class="btn btn-sm btn-danger btn-icon" data-magia-manual-acao="remover" data-magia-manual-nome="${nome}" title="Remover magia adicionada">&times;</button>`;
}

/**
 * Restaura a origem manual quando a concessão que assumiu a entrada é revogada.
 * Devolve true quando a entrada deve permanecer na ficha.
 */
export function devolverAdicaoManual(magia) {
  if (!magia?.adicao_manual) return false;
  magia.origem = ORIGEM_MAGIA_MANUAL;
  delete magia.gratis_usado;
  delete magia.preparada_manual;
  return true;
}

/** Maior círculo entre as reservas de espaço; 0 quando não há reserva. */
export function circuloMaximoDasReservas(reservas) {
  return (reservas || []).reduce((max, r) => Math.max(max, Number(r.circulo) || 0), 0);
}

/** Nomes já presentes nas listas de preparadas e de truques do personagem. */
export function nomesDeMagiasDoPersonagem(personagem) {
  return new Set([...(personagem?.magias_preparadas || []), ...(personagem?.magias_conhecidas || [])]
    .map(m => m.nome));
}

/** Truques e magias do índice até o círculo máximo informado. */
export function magiasAdicionaveis(indice, circuloMax) {
  return (indice || []).filter(m => m.circulo <= circuloMax);
}

/** Entrada a gravar no personagem; motivo e classe vazios são omitidos. */
export function montarEntradaMagiaManual({ nome, circulo, observacao, classe }) {
  const motivo = (observacao || '').trim();
  return {
    nome,
    circulo,
    origem: ORIGEM_MAGIA_MANUAL,
    adicao_manual: true,
    ...(motivo ? { observacao: motivo } : {}),
    ...(classe ? { classe } : {}),
  };
}

/** Lista do personagem que recebe a entrada: truques em conhecidas, o resto em preparadas. */
export function listaDestinoMagiaManual(circulo) {
  return circulo === 0 ? 'magias_conhecidas' : 'magias_preparadas';
}
