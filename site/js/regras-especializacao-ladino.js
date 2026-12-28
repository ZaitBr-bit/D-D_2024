// Regra pura da entrada em Ladino por multiclasse (issue #162): Especialização e
// Gíria do Ladrão do nível 1. Sem DOM; o personagem vem sempre por parâmetro.
import { IDIOMAS_COMUNS, IDIOMAS_RAROS } from './dados-classes.js';
import { classeInicial, temClasse } from './regras-multiclasse.js';

export const IDIOMA_GIRIA_LADROES = 'Gíria dos Ladrões';

/** Perícias proficientes (mais a escolhida agora) que ainda não têm Especialização. */
export function periciasParaEspecializacao(personagem, periciaNova = '') {
  const comEspecializacao = new Set(personagem?.pericias_expertise || []);
  const todas = [...(personagem?.pericias_proficientes || []), periciaNova].filter(Boolean);
  return [...new Set(todas)].filter((p) => !comEspecializacao.has(p));
}

/** Quantas Especializações exigir: 2, ou só as elegíveis quando há menos. */
export function quantidadeEspecializacoes(elegiveis) {
  return Math.min(2, elegiveis.length);
}

/** Idiomas que a Gíria do Ladrão ainda pode conceder a este personagem. */
export function idiomasParaEscolher(personagem) {
  const conhecidos = new Set([...(personagem?.idiomas || []), IDIOMA_GIRIA_LADROES]);
  return [...IDIOMAS_COMUNS, ...IDIOMAS_RAROS].filter((i) => !conhecidos.has(i));
}

/** Mensagem do que falta ou está errado nas escolhas de entrada; `null` quando completas. */
export function erroEntradaLadino(personagem, { pericia, especializacoes, idioma } = {}) {
  const elegiveis = periciasParaEspecializacao(personagem, pericia);
  const quantidade = quantidadeEspecializacoes(elegiveis);
  const lista = especializacoes || [];
  if (lista.length !== quantidade || new Set(lista).size !== lista.length
      || lista.some((p) => !elegiveis.includes(p))) {
    return `Escolha ${quantidade} perícia(s) proficiente(s) para a Especialização de Ladino.`;
  }
  const idiomas = idiomasParaEscolher(personagem);
  if (idiomas.length && !idiomas.includes(idioma)) {
    return 'Escolha 1 idioma da Gíria do Ladrão.';
  }
  return null;
}

/** Grava a Especialização do nível 1 de Ladino e o registro de que já foi escolhida. */
export function gravarEspecializacaoLadino(personagem, pericias) {
  if (!personagem.pericias_expertise) personagem.pericias_expertise = [];
  for (const p of pericias) {
    if (!personagem.pericias_expertise.includes(p)) personagem.pericias_expertise.push(p);
  }
  if (!personagem.escolhas_classe) personagem.escolhas_classe = {};
  personagem.escolhas_classe.especialista_ladino = [...pericias];
}

/** Ladino de multiclasse que ainda não escolheu a Especialização do nível 1. */
export function faltaEspecializacaoLadino(personagem) {
  return temClasse(personagem, 'Ladino')
    && classeInicial(personagem)?.classe !== 'Ladino'
    && !Array.isArray(personagem?.escolhas_classe?.especialista_ladino)
    && periciasParaEspecializacao(personagem).length > 0;
}
