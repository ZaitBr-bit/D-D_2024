// ============================================================
// Contas de apresentação da ficha (sem DOM e sem ler o personagem).
// ============================================================

/** Faixa do PV para a cor: até 25% do máximo é crítico, até 50% é alerta. */
export function estadoPv(atual, max) {
  if (atual <= max * 0.25) return 'critico';
  if (atual <= max * 0.5) return 'alerta';
  return 'ok';
}

/** Percentual inteiro da barra de PV, de 0 a 100; máximo nulo ou negativo dá 0. */
export function percentualPv(atual, max) {
  if (!(max > 0)) return 0;
  return Math.min(100, Math.max(0, Math.round((atual / max) * 100)));
}

/** Atalho marcado: o último bloco com topo até o limite; no fim da página, sempre Itens. */
export function atalhoVisivel(blocos, limite, noFim) {
  if (noFim) return 'itens';
  return blocos.filter((b) => b.topo <= limite).at(-1)?.chave ?? 'combate';
}
