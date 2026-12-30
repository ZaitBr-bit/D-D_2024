// ============================================================
// Quadro "Agora": HTML estático no topo da folha de leitura, com os números que
// valem na mesa. Usa os mesmos cálculos da ficha do jogador; nada é gravado.
// ============================================================
import { deslocamentoComQuadrados } from '../regras-distancia.js';
import { escHtml, fmtMod } from '../utils.js';
import { armasEquipadas } from './ataques.js';
import { calcularAtaqueItem } from './ataque-calculo.js';
import { textoDadosExtrasIniciativa } from './combate.js';
import { coletarCondicoes, coletarDefesas, listaDeSentidos, resistenciasPorOrigem } from './condicoes.js';
import { char } from './estado.js';
import { formaEmJogo, formaIndisponivel, numerosDeCombate } from './forma-numeros.js';
import { equipamentoDaForma } from '../regras-forma-selvagem.js';
import { reservasDeEspacos } from './reservas-espacos.js';

/** Marca "Fera" da folha de leitura; a explicação fica no title. */
export function marcaFera(explicacao) {
  return ` <span class="selo-fera" title="${escHtml(explicacao)}">Fera</span>`;
}

/** Defesas que valem agora, como pares [rótulo, partes em HTML], com as fontes do card Defesas. */
export function linhasDeDefesas() {
  const d = coletarDefesas();
  const { furia, petrificado, magia, item } = resistenciasPorOrigem(d);
  const deItem = (x) => `<span title="${escHtml(x.origem)}">${escHtml(x.tipo)} (Item)</span>`;
  return [
    ['Resistências', [
      ...d.resistencias.map(escHtml),
      ...d.resistenciasDaFera.map(r => `${escHtml(r)}${marcaFera(`Resistência de ${d.nomeDaFera} a ${r}.`)}`),
      ...furia.map(r => `${escHtml(r)} (Fúria)`),
      ...petrificado.map(r => `${escHtml(r)} (Petrificado)`),
      ...magia.map(r => `${escHtml(r)} (Magia)`),
      ...item.map(deItem),
    ]],
    ['Vulnerabilidades', d.vulnerabilidades.map(escHtml)],
    ['Imunidades', [...d.imunidades.map(escHtml), ...d.imunidadesMagicas.map(escHtml), ...d.imunidadesItem.map(deItem)]],
  ].filter(([, partes]) => partes.length);
}

/** Rótulo seguido dos itens (HTML já escapado); vazio sem itens. */
function comRotulo(rotulo, itens) {
  if (!itens.length) return '';
  return `<strong class="agora-rotulo">${rotulo}</strong> ${
    itens.map((item) => `<span class="agora-item">${item}</span>`).join(' ')}`;
}

/** PV atual/máximo; temporários só quando maiores que zero. */
function linhaPv() {
  const temporarios = Number(char.pv_temporario) > 0
    ? ` <span class="agora-item">+${escHtml(char.pv_temporario)} temp.</span>` : '';
  return `<span class="agora-item">PV <strong>${escHtml(`${char.pv_atual ?? 0}/${char.pv_max_override || char.pv_max || 0}`)}</strong></span>${temporarios}`;
}

/** Salvaguardas contra a morte, só com 0 PV. */
function linhaMorte() {
  if (char.pv_atual > 0) return '';
  return comRotulo('Morte', [
    `Sucessos ${escHtml(char.morte_sucessos || 0)}/3 · Falhas ${escHtml(char.morte_falhas || 0)}/3`,
  ]);
}

/** CA, iniciativa, deslocamento e Percepção passiva, na forma ou fora dela. */
function linhaNumeros() {
  const forma = formaEmJogo();
  const { ca, iniciativa, deslocamento } = numerosDeCombate(forma);
  const marca = forma ? marcaFera(`Número em forma (${forma.criatura.nome}).`) : '';
  const percepcao = listaDeSentidos().find((s) => s.rotulo === 'Percepção').valor;
  return [
    `CA <strong>${escHtml(ca)}</strong>${marca}`,
    `Inic. <strong>${escHtml(`${fmtMod(iniciativa.valor)}${textoDadosExtrasIniciativa(iniciativa)}`)}</strong>${marca}`,
    `Desl. <strong>${escHtml(deslocamentoComQuadrados(deslocamento))}</strong>${marca}`,
    `Percep. pass. <strong>${escHtml(percepcao)}</strong>`,
  ].map((item) => `<span class="agora-item">${item}</span>`).join(' ');
}

/** Forma ativa e situação do equipamento; Fera fora dos dados leva o aviso. */
function linhaForma() {
  const ausente = formaIndisponivel();
  if (ausente) return comRotulo('Forma Selvagem:', [`${escHtml(ausente)} · números da Fera indisponíveis`]);
  const forma = formaEmJogo();
  if (!forma) return '';
  const equipamento = equipamentoDaForma(char) === 'usado' ? 'Usando o equipamento' : 'Equipamento fundido';
  return comRotulo('Forma Selvagem:', [`${escHtml(forma.criatura.nome)} · ${equipamento}`]);
}

/** Um ataque: nome, Atq e Dano, ou a CD quando não há jogada de ataque. */
function htmlAtaque({ nome, ataque, dano, cd }) {
  const numeros = ataque === null ? `CD ${escHtml(cd)}`
    : `Atq ${escHtml(fmtMod(ataque))}${dano ? ` Dano ${escHtml(dano)}` : ''}`;
  return `<div class="agora-ataque"><span class="agora-item">${escHtml(nome)}</span> ${numeros}</div>`;
}

/** Ataques Múltiplos da Fera: nome e texto, que diz quantos ataques são. */
function htmlMultiplos({ nome, texto }) {
  return `<div class="agora-ataque"><span class="agora-item">${escHtml(nome)}</span> ${escHtml(texto)}</div>`;
}

/** Em forma, Ataques Múltiplos e as linhas da Fera com ataque ou CD; fora dela, as armas equipadas. */
function linhaAtaques() {
  const forma = formaEmJogo();
  const ataques = forma
    ? forma.bloco.linhas.filter((l) => l.nome === 'Ataques Múltiplos' || l.ataque !== null || l.cd !== null)
    : armasEquipadas().map((arma) => {
      const calc = calcularAtaqueItem(arma);
      return { nome: arma.nome, ataque: calc.bonusAtq, dano: calc.danoExibicao };
    });
  if (!ataques.length) return '';
  return `<strong class="agora-rotulo">Ataques</strong> ${ataques.map((a) => (forma && a.nome === 'Ataques Múltiplos' ? htmlMultiplos(a) : htmlAtaque(a))).join(' ')}`;
}

/** Resistências, vulnerabilidades e imunidades. */
function linhaDefesas() {
  return comRotulo('Defesas', linhasDeDefesas().map(([rotulo, partes]) => `${rotulo}: ${partes.join(', ')}`));
}

/** Condições marcadas, condições de magia e Exaustão com o nível, sem repetir. */
function linhaCondicoes() {
  const { condicoes, condicoesMagia } = coletarCondicoes();
  const marcadas = [...condicoes];
  if (char.exaustao > 0 && !marcadas.includes('Exaustão')) marcadas.push('Exaustão');
  const nivel = char.exaustao > 0 ? ` ${char.exaustao}` : '';
  return comRotulo('Condições', [
    ...marcadas.map((c) => escHtml(c === 'Exaustão' ? `${c}${nivel}` : c)),
    ...condicoesMagia.filter((c) => !marcadas.includes(c.condicao))
      .map((c) => escHtml(`${c.condicao} (${c.fonte})`)),
  ]);
}

/** Magia em Concentração. */
function linhaConcentracao() {
  const { concAtiva } = coletarCondicoes();
  return comRotulo('Concentração', concAtiva ? [escHtml(concAtiva)] : []);
}

/** Usos de classe e subclasse; o módulo é carregado aqui para o defeito nele não derrubar a folha. */
async function linhaUsos() {
  const { listaDeUsos } = await import('./usos-classe.js');
  return comRotulo('Usos', listaDeUsos().map((u) =>
    escHtml([u.nome, u.valor, u.ativo ? 'ativa' : ''].filter(Boolean).join(' '))));
}

/** Espaços disponíveis/total por círculo, com a Magia de Pacto identificada. */
function linhaEspacos() {
  return comRotulo('Espaços', reservasDeEspacos().map((r) =>
    escHtml(`${r.circulo}º ${r.disponiveis}/${r.total}${r.fonte === 'pacto' ? ' (Pacto)' : ''}`)));
}

const LINHAS = [
  ['pv', linhaPv], ['morte', linhaMorte], ['numeros', linhaNumeros], ['forma', linhaForma],
  ['ataques', linhaAtaques], ['defesas', linhaDefesas], ['condicoes', linhaCondicoes],
  ['concentracao', linhaConcentracao], ['usos', linhaUsos], ['espacos', linhaEspacos],
];

/** HTML do quadro; linha sem conteúdo ou com erro fica de fora. */
export async function renderQuadroAgora() {
  let linhas = '';
  for (const [nome, montar] of LINHAS) {
    try {
      const conteudo = await montar();
      if (conteudo) linhas += `<div class="agora-linha agora-${nome}">${conteudo}</div>`;
    } catch (err) {
      console.warn(`Quadro Agora: linha ${nome} não montada:`, err?.message);
    }
  }
  return `<div class="quadro-agora"><div class="agora-titulo">Agora</div>${linhas}</div>`;
}
