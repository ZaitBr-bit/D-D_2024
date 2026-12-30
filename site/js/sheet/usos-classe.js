// ============================================================
// Lista de usos de classe e subclasse do personagem aberto, sem HTML. Lê os
// mesmos estados e regras dos chips de recurso e das Características.
// ============================================================
import { classesDe } from '../regras-multiclasse.js';
import { contadoresArmeiro, armaduraArcanaAtiva } from '../regras-subclasses-artifice.js';
import { estadoArtifice, usosFunileiro, usosLampejo, cargasArmazenar } from '../regras-artifice.js';
import { usosGolpeArcano, usosRepararDefensor } from '../regras-criaturas-artifice.js';
import { cancaoAtiva, usosMaxCancao, usosRestantesCancao } from '../regras-lamina-cantante.js';
import { maldicaoAtiva } from '../regras-lamina-maldita.js';
import { getEstadoFuria, usosCampeaoDeuses } from './classes/barbaro.js';
import { getEstadoInspiracaoBardo } from './classes/bardo.js';
import { getEstadoRecursosBruxo } from './classes/bruxo.js';
import { getEstadoRecursosClerigo, getEstadoSubclassesClerigo } from './classes/clerigo.js';
import { getEstadoRecursosDruida } from './classes/druida.js';
import { getEstadoRecursosFeiticeiro, usosRestaurarEquilibrio } from './classes/feiticeiro.js';
import { getEstadoRecursosGuardiao } from './classes/guardiao.js';
import { getEstadoRecursosGuerreiro } from './classes/guerreiro.js';
import { getEstadoRecursosLadino } from './classes/ladino.js';
import { dadosDeProdigio, getEstadoRecursosMago, usosAssinatura } from './classes/mago.js';
import { getEstadoRecursosMonge } from './classes/monge.js';
import { getEstadoRecursosPaladino, usosDefesaGloriosa } from './classes/paladino.js';
import { caracteristicasDaClasse, caracteristicasDaSubclasse } from './caracteristicas.js';
import { contextosDeClasse } from './contexto-classe.js';
import { char } from './estado.js';
import { renderFeatureItem } from './habilidades.js';
import { reservasDeEspacos } from './reservas-espacos.js';

/** Valor `disponíveis/total`. */
const de = (disponiveis, total) => `${disponiveis}/${total}`;
/** Valor de recurso de uso único. */
const unico = (usado) => (usado ? '0/1' : '1/1');

/** Fúria e reservas das trilhas do Bárbaro. */
function usosBarbaro({ tem, add, nivel }) {
  const e = getEstadoFuria();
  const r = char.recursos || {};
  if (tem('Fúria')) add('Fúria', de(e.usosDisponiveis, e.usosMax), e.ativa);
  if (tem('Campeão dos Deuses')) {
    const c = usosCampeaoDeuses(nivel);
    add('Campeão dos Deuses', de(c.disponiveis, c.max));
  }
  if (tem('Presença Intimidante')) add('Presença Intimidante', unico(r.presenca_intimidante_usada));
  if (tem('Presença Zelosa')) add('Presença Zelosa', unico(r.presenca_zelosa_usada));
  if (tem('Concentração Fanática')) add('Concentração Fanática', unico(r.concentracao_fanatica_usada));
  if (tem('Fúria dos Deuses')) add('Fúria dos Deuses', unico(r.furia_deuses_usada), !!r.furia_deuses_ativa);
}

/** Inspiração e usos do Colégio do Glamour. */
function usosBardo({ tem, add }) {
  const e = getEstadoInspiracaoBardo();
  const g = char.recursos?.bardo?.subclasses?.glamour || {};
  if (tem('Inspiração de Bardo')) add('Inspiração de Bardo', de(e.usosDisponiveis, e.usosMax));
  if (tem('Magia Fascinante')) add('Magia Fascinante', unico(g.magia_fascinante_usada));
  if (tem('Majestade Inquebrável')) add('Majestade Inquebrável', unico(g.majestade_inquebravel_usada));
}

/** Astúcia, Arcana, invocações com uso e reservas dos patronos. */
function usosBruxo({ tem, add, nivel }) {
  const e = getEstadoRecursosBruxo();
  if (tem('Astúcia Mágica')) add('Astúcia Mágica', unico(e.astuciaUsada));
  for (const c of e.circulosArcanum) add(`Arcana Mística ${c}º`, unico(e.arcanum[c]?.usado));
  if (nivel >= 9 && e.invocacoes.some((i) => i.nome === 'Presente dos Protetores')) {
    add('Presente dos Protetores', unico(e.protetoresUsado));
  }
  if (tem('Passos Feéricos')) add('Passos Feéricos', de(e.passosFeericosDisponiveis, e.passosFeericosMax));
  if (tem('Fuga em Névoa')) add('Fuga em Névoa', unico(e.fugaNeVoaUsada));
  if (tem('Defesas Sedutoras')) add('Defesas Sedutoras', unico(e.defesasSedutorasUsada));
  if (tem('Luz Medicinal')) add('Luz Medicinal', de(e.luzMedicinalDadosDisponiveis, e.luzMedicinalDadosMax));
  if (tem('Vingança Calcinante')) add('Vingança Calcinante', unico(e.vingancaCalcinanteUsada));
  if (tem('Combatente Clarividente')) add('Combatente Clarividente', unico(e.combatenteClarividenteUsado));
  if (tem('A Sorte do Próprio Tenebroso')) add('A Sorte do Próprio Tenebroso', de(e.sorteTenebrosoDisponiveis, e.sorteTenebrosoMax));
  if (tem('Lançar no Inferno')) add('Lançar no Inferno', unico(e.lancarInfernoUsado));
  const maldita = char.recursos?.lamina_maldita || {};
  if (tem('Maldição da Lâmina Maldita')) add('Maldição da Lâmina Maldita', unico(maldita.maldicao_usada), maldicaoAtiva(char));
  if (tem('Espectro Amaldiçoado')) add('Espectro Amaldiçoado', unico(maldita.espectro_usado), !!maldita.espectro_ativo);
}

/** Canalizar, Intervenção e usos dos domínios do Clérigo. */
function usosClerigo({ tem, add }) {
  const e = getEstadoRecursosClerigo();
  const s = getEstadoSubclassesClerigo();
  if (tem('Canalizar Divindade')) add('Canalizar Divindade', de(e.canalizarDivindadeUsosDisponiveis, e.canalizarDivindadeMax));
  // A Maior substitui a Intervenção Divina: as duas gravam a mesma recarga.
  const intervencao = ['Intervenção Divina Maior', 'Intervenção Divina'].find(tem);
  if (intervencao) add(intervencao, unico(e.intervencaoDivinaBloqueada));
  if (tem('Sacerdote da Guerra')) add('Sacerdote da Guerra', de(s.guerra.sacerdoteUsosDisponiveis, s.guerra.sacerdoteUsosMax));
  if (tem('Labareda Protetora')) add('Labareda Protetora', de(s.luz.labaredaUsosDisponiveis, s.luz.labaredaUsosMax));
  if (tem('Coroa de Luz')) add('Coroa de Luz', de(s.luz.coroaUsosDisponiveis, s.luz.coroaUsosMax));
  if (tem('Bênção do Trapaceiro') && s.trapaca.bencaoTrapaceiroAtiva) add('Bênção do Trapaceiro', '', true);
  if (tem('Invocar Duplicidade') && s.trapaca.invocarDuplicidadeAtiva) add('Invocar Duplicidade', '', true);
}

/** Forma Selvagem e usos dos círculos do Druida. */
function usosDruida({ tem, add }) {
  const e = getEstadoRecursosDruida();
  if (tem('Forma Selvagem')) add('Forma Selvagem', de(e.usosDisponiveis, e.usosMax), e.formaSelvagemAtiva);
  if (tem('Companheiro Selvagem') && e.companheiroSelvagemAtivo) add('Companheiro Selvagem', '', true);
  if (tem('Ressurgimento Selvagem')) add('Ressurgimento Selvagem', unico(e.ressurgimentoSlotRecuperadoHoje));
  if (tem('Passo Lunar')) add('Passo Lunar', de(e.passoLunarDisponiveis, e.passoLunarMax));
  if (tem('Recuperação Natural')) {
    add('Recuperação Natural (magia)', unico(e.recuperacaoNaturalMagiaUsada));
    add('Recuperação Natural (espaços)', unico(e.recuperacaoNaturalSlotsUsada));
  }
  if (tem('Presságio Cósmico')) add('Presságio Cósmico', de(e.pressagioDisponiveis, e.pressagioMax));
}

/** Pontos, Feitiçaria Inata e usos das origens do Feiticeiro. */
function usosFeiticeiro({ tem, add }) {
  const e = getEstadoRecursosFeiticeiro();
  const { aberrante, draconica, mecanica, selvagem } = e.subclasses;
  if (tem('Fonte de Magia')) add('Fonte de Magia', de(e.pontosAtuais, e.pontosMax));
  if (tem('Feitiçaria Inata')) add('Feitiçaria Inata', de(e.feiticariaInataUsosDisponiveis, e.feiticariaInataUsosMax), e.feiticariaInataAtiva);
  if (tem('Restauração Feiticeira')) add('Restauração Feiticeira', unico(e.restauracaoFeiticeiraUsada));
  if (tem('Fala Telepática') && aberrante.telepatia_ativa) add('Fala Telepática', '', true);
  if (tem('Revelação em Carne') && aberrante.revelacao_carne_ativa) add('Revelação em Carne', '', true);
  if (tem('Asas de Dragão')) add('Asas de Dragão', unico(draconica.asas_usada_desde_descanso), !!draconica.asas_ativas);
  if (tem('Companheiro Dracônico')) add('Companheiro Dracônico', unico(draconica.companheiro_draconico_usado));
  if (tem('Restaurar Equilíbrio')) {
    const r = usosRestaurarEquilibrio(e);
    add('Restaurar Equilíbrio', de(r.disponiveis, r.max));
  }
  if (tem('Transe da Ordem')) add('Transe da Ordem', unico(mecanica.transe_ordem_usado_desde_descanso), !!mecanica.transe_ordem_ativo);
  if (tem('Marés do Caos')) add('Marés do Caos', unico(!selvagem.mares_caos_disponivel));
  if (tem('Surto Controlado')) add('Surto Controlado', unico(selvagem.surto_controlado_usado));
}

/** Inimigo Favorito e usos dos conclaves do Guardião. */
function usosGuardiao({ tem, add }) {
  const e = getEstadoRecursosGuardiao();
  if (tem('Inimigo Favorito')) add('Inimigo Favorito', de(e.inimigoFavoritoDisponiveis, e.inimigoFavoritoMax), e.marcaPredadorAtiva);
  if (tem('Incansável')) add('Incansável', de(e.incansavelDisponiveis, e.incansavelMax));
  if (tem('Véu da Natureza')) add('Véu da Natureza', de(e.veuNaturezaDisponiveis, e.veuNaturezaMax));
  if (tem('Emboscador das Sombras')) add('Emboscador das Sombras', de(e.golpeTerrivelDisponiveis, e.golpeTerrivelMax));
}

/** Fôlego, Surto, Indomável, superioridade e dados psiônicos do Guerreiro. */
function usosGuerreiro({ tem, add }) {
  const e = getEstadoRecursosGuerreiro();
  if (tem('Recuperar Fôlego')) add('Recuperar Fôlego', de(e.recuperarFolegoDisponiveis, e.recuperarFolegoMax));
  if (tem('Surto de Ação')) add('Surto de Ação', de(e.surtoDisponiveis, e.surtoMax));
  if (tem('Indomável')) add('Indomável', de(e.indomavelDisponiveis, e.indomavelMax));
  if (e.ehMestreBatalha && e.dadosSuperioridadeMax > 0) {
    add('Superioridade em Combate', de(e.dadosSuperioridadeDisponiveis, e.dadosSuperioridadeMax));
  }
  if (e.conhecaInimigoAtivo) add('Conheça Seu Inimigo', unico(e.conhecaInimigoUsado));
  if (!e.ehCombatentePsiquico || !e.dadosPsionicosMaxG) return;
  add('Poder Psiônico', de(e.dadosPsionicosDisponiveisG, e.dadosPsionicosMaxG));
  add('Movimento Telecinético', unico(e.movimentoTelecineticoUsado));
  if (e.adeptoTelecineticoAtivo) add('Adepto Telecinético', unico(e.saltoImpulsaoUsado));
  if (e.baluarteEnergiaAtivo) add('Baluarte de Energia', unico(e.baluarteUsado));
  if (e.mestreTelecineticoAtivo) add('Mestre Telecinético', unico(e.mestreTelecineticoUsado));
}

/** Golpe de Sorte e usos da Adaga Espiritual. */
function usosLadino({ tem, add }) {
  const e = getEstadoRecursosLadino();
  if (tem('Golpe de Sorte')) add('Golpe de Sorte', unico(e.golpeSorteUsado));
  if (!e.ehAdagaEspiritual || !e.dadosPsionicosMaxL) return;
  add('Poder Psiônico', de(e.dadosPsionicosDisponiveisL, e.dadosPsionicosMaxL));
  add('Sussurros Psíquicos', unico(e.sussurrosGratisUsado));
  if (e.veuPsiquicoAtivo) add('Véu Psíquico', unico(e.veuPsiquicoUsado));
  if (e.rasgarMenteAtivo) add('Rasgar Mente', unico(e.rasgarMenteUsado));
}

/** Recuperação Arcana e usos das escolas do Mago. */
function usosMago({ tem, add, nivel }) {
  const e = getEstadoRecursosMago();
  if (tem('Recuperação Arcana')) add('Recuperação Arcana', unico(e.recuperacaoArcanaUsada));
  if (e.assinaturaMagicaAtiva) {
    const { definidas, prontas } = usosAssinatura(e);
    if (definidas) add('Assinatura Mágica', de(prontas, definidas));
  }
  if (tem('Proteção Arcana') && e.protecaoCriada) add('Proteção Arcana', de(e.protecaoPvAtual, e.protecaoPvMax));
  if (tem('Prodígio')) {
    const d = dadosDeProdigio(e);
    add('Prodígio', de(d.disponiveis, d.total));
  }
  if (tem('O Terceiro Olho')) add('O Terceiro Olho', unico(e.terceiroOlhoUsado));
  if (tem('Autoimagem Ilusória')) add('Autoimagem Ilusória', unico(e.autoimagemUsada));
  if (nivel >= 14 && tem('Mestre da Morte')) {
    add('Mestre da Morte', unico(char.recursos?.mago?.subclasses?.necromante?.fortalecer_usado));
  }
  if (tem('Canção da Lâmina')) {
    add('Canção da Lâmina', de(usosRestantesCancao(char), usosMaxCancao(char)), cancaoAtiva(char));
  }
}

/** Foco e usos das tradições do Monge. */
function usosMonge({ tem, add }) {
  const e = getEstadoRecursosMonge();
  if (tem('Foco do Monge')) add('Foco do Monge', de(e.pontosAtuais, e.pontosMax));
  if (tem('Metabolismo Incomum')) add('Metabolismo Incomum', unico(e.metabolismoUsado));
  if (tem('Integridade Corporal') && e.integridadeAtiva) add('Integridade Corporal', de(e.integridadeDisponiveis, e.integridadeMax));
  if (tem('Torrente de Cura e Dolo') && e.torrenteAtiva) add('Torrente de Cura e Dolo', de(e.torrenteDisponiveis, e.torrenteMax));
  if (tem('Mão da Misericórdia Final') && e.misericordiaFinalAtiva) add('Mão da Misericórdia Final', unico(e.misericordiaFinalUsada));
  if (tem('Palma Vibrante') && e.palmaVibranteAtiva) add('Palma Vibrante', '', true);
  if (tem('Sintonia Elemental') && e.sintoniaAtiva) add('Sintonia Elemental', '', true);
}

/** Mãos Consagradas, Canalizar e usos dos juramentos do Paladino. */
function usosPaladino({ tem, add }) {
  const e = getEstadoRecursosPaladino();
  const s = char.recursos?.paladino?.subclasses || {};
  if (tem('Mãos Consagradas')) add('Mãos Consagradas', de(e.maosAtuais, e.maosMax));
  if (tem('Canalizar Divindade') && e.canalizarMax > 0) add('Canalizar Divindade', de(e.canalizarDisponiveis, e.canalizarMax));
  if (tem('Defesa Gloriosa')) {
    const d = usosDefesaGloriosa();
    add('Defesa Gloriosa', de(d.disponiveis, d.max));
  }
  if (tem('Lenda Viva')) add('Lenda Viva', unico(s.gloria?.lenda_viva_usada));
  if (tem('Anjo Vingador')) add('Anjo Vingador', unico(s.vinganca?.anjo_vingador_usado));
  if (tem('Sentinela Imortal')) add('Sentinela Imortal', unico(s.ancioes?.sentinela_imortal_usada));
  if (tem('Campeão Ancestral')) add('Campeão Ancestral', unico(s.ancioes?.campeao_ancestral_usado));
  if (tem('Arma Sagrada') && s.devocao?.arma_sagrada_ativa) add('Arma Sagrada', '', true);
  if (tem('Resplendor Sagrado')) {
    add('Resplendor Sagrado', unico(s.devocao?.resplendor_sagrado_usado), !!s.devocao?.resplendor_sagrado_ativo);
  }
}

/** Contadores do Artífice e das suas especialidades. */
function usosArtifice({ tem, add }) {
  const e = estadoArtifice(char);
  /** Inclui um contador `{max, disponiveis}`. */
  const contador = (nome, c) => add(nome, de(c.disponiveis, c.max));
  if (tem('Magia de Funileiro')) contador('Magia de Funileiro', usosFunileiro(char));
  if (tem('Lampejo de Genialidade')) contador('Lampejo de Genialidade', usosLampejo(char));
  if (tem('Item de Armazenar Magia') && e.armazenar) contador('Item de Armazenar Magia', cargasArmazenar(char));
  if (tem('Defensor de Aço')) contador('Reparar (Defensor de Aço)', usosRepararDefensor(char));
  if (tem('Golpe Arcano')) contador('Golpe Arcano', usosGolpeArcano(char));
  if (tem('Canhão Místico')) add('Canhão Místico', unico(e.canhao_gratis_usado));
  if (tem('Armadura Arcana') && armaduraArcanaAtiva(char)) add('Armadura Arcana', '', true);
  if (tem('Modelo de Armadura')) {
    for (const c of contadoresArmeiro(char)) contador(c.nome, c);
  }
}

const USOS_DA_CLASSE = {
  'Artífice': usosArtifice,
  'Bárbaro': usosBarbaro,
  'Bardo': usosBardo,
  'Bruxo': usosBruxo,
  'Clérigo': usosClerigo,
  'Druida': usosDruida,
  'Feiticeiro': usosFeiticeiro,
  'Guardião': usosGuardiao,
  'Guerreiro': usosGuerreiro,
  'Ladino': usosLadino,
  'Mago': usosMago,
  'Monge': usosMonge,
  'Paladino': usosPaladino,
};

// Características cujo uso já entra acima com outro nome, ou que são espaços de magia.
const SEM_CONTADOR_PROPRIO = new Set(['Arcana Mística', 'Conjuração', 'Magia de Pacto', 'Recuperação Natural']);

/**
 * Usos por classe, na ordem de aquisição; `valor` é `disponíveis/total` ('' em ativo sem contador).
 * Nome presente em mais de uma classe leva a classe entre parênteses.
 * @returns {Array<{nome: string, valor: string, ativo: boolean}>}
 */
export function listaDeUsos() {
  const contextos = new Map(contextosDeClasse().map((c) => [c.classe, c]));
  const porClasse = classesDe(char).map(({ classe }) => {
    const ctx = contextos.get(classe);
    if (!ctx) return [];
    const caracteristicas = [
      ...caracteristicasDaClasse(ctx).map((f) => [f, 'classe']),
      ...caracteristicasDaSubclasse(ctx).map((f) => [f, 'subclasse']),
    ];
    const nomes = new Set(caracteristicas.map(([f]) => f.nome));
    const usos = new Map();
    /** Inclui o recurso uma vez por classe: a primeira leitura prevalece. */
    const add = (nome, valor, ativo = false) => {
      if (!usos.has(nome)) usos.set(nome, { nome, valor, ativo: !!ativo });
    };
    USOS_DA_CLASSE[classe]?.({ tem: (nome) => nomes.has(nome), add, nivel: ctx.nivelClasse });
    for (const [f, source] of caracteristicas) {
      if (SEM_CONTADOR_PROPRIO.has(f.nome)) continue;
      renderFeatureItem(f, source, ctx, (valor, nome = f.nome) => add(nome, valor));
    }
    return [...usos.values()].map((uso) => ({ classe, uso }));
  }).flat();
  const nomesDosUsos = porClasse.map(({ uso }) => uso.nome);
  return porClasse.map(({ classe, uso }) => (
    nomesDosUsos.indexOf(uso.nome) === nomesDosUsos.lastIndexOf(uso.nome)
      ? uso
      : { ...uso, nome: `${uso.nome} (${classe})` }));
}
