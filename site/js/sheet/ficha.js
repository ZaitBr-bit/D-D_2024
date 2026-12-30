// ============================================================
// Render principal da ficha
//
// renderFichaCompleta monta a pagina inteira chamando os renderSecao*
// dos demais modulos, e restaura o estado aberto/fechado dos <details>.
// Extraido de site/js/pages/sheet.js sem alteracao de comportamento.
// ============================================================
import { ligarSelosFonte } from '../fontes.js';
import { _renderSyncIndicadorHtml } from '../pages/sheet.js';
import { magiasDeItens } from '../regras-magias-itens.js';
import { conjuraPorAlgumaClasse } from '../regras-multiclasse-conjuracao.js';
import { ordemDosBlocos, perfilDaFicha } from '../regras-ordem-ficha.js';
import { possuiAlgumaMagia } from '../regras-origens-magia.js';
import { atributoEfetivo } from '../regras-atributos.js';
import { caNaForma, SUBCLASSE_LUA } from '../regras-forma-selvagem.js';
import { subclasseDe } from '../regras-multiclasse.js';
import { resolverPassivosTalentos } from '../talentos-effects.js';
import { caEmForma } from '../regras-numeros-forma.js';
import { bonusProficiencia, calcCA, calcMod, calcPVMulticlasse, coletarCAsAlternativas, equipamentoDeCA, escHtml, escolherCAAlternativa, fmtMod, getDeslocamento, getTamanho } from '../utils.js';
import { atualizarBarraFicha } from './barra-ficha.js';
import { renderCardAtributos } from './card-atributos.js';
import { renderCardCombate, setupEventosCardCombate } from './card-combate.js';
import { renderCardPericias } from './card-pericias.js';
import { renderCardTracos } from './card-tracos.js';
import { acompanharLateral } from './colunas-ficha.js';
import { setupEventosSubclasseBarbaro } from './classes/barbaro.js';
import { setupEventosArtifice } from './classes/artifice.js';
import { setupEventosCompanheirosArtifice } from './companheiros-artifice.js';
import { renderSecaoEmCampo } from './em-campo.js';
import { setupEventosFamiliar } from './familiar.js';
import { setupEventosMortosVivos } from './necromante.js';
import { renderSecaoLaminaCantante, setupEventosLaminaCantante } from './lamina-cantante.js';
import { renderSecaoLaminaMaldita, setupEventosLaminaMaldita } from './lamina-maldita.js';
import { tamanhoDaForma } from '../regras-familiar.js';
import { deslocamentoEmForma, formaEmJogo, seloFera, semParenteseExterno } from './forma-numeros.js';
import { conferirFimDaForma, renderSecaoFormaSelvagem, setupEventosFormaSelvagem } from './forma-selvagem.js';
import { getEstadoRecursosGuardiao } from './classes/guardiao.js';
import { setupEventosDetalhesColapso, setupEventosTruquesColapso } from './colapso.js';
import { getAtaquesPorAcao, getDeslocamentoFinal, getModIniciativa, getTruquesExtraEstiloLuta, setupEventosVantagemDesvantagem } from './combate.js';
import { renderBotoesEstados, renderSecaoCondicoes, renderSecaoDefesas, setupEventosCondicoes, setupEventosDefesas } from './condicoes.js';
import { renderSecaoDetalhes } from './detalhes.js';
import { renderCartaoHistorico, setupEventosMesa } from './mesa.js';
import { setupEventosEdicao } from './edicao.js';
import { char, containerRef, definirPassivosTalentos, especiesCache, passivosTalentosCache, salvar } from './estado.js';
import { setupEventosHabilidades } from './habilidades.js';
import { setupEventosDescanso, setupEventosHP, sincronizarBonusPvNiveis } from './hp-descanso.js';
import { getEstadoCarga, renderSecaoInventario, setupEventosInventarioSheet } from './inventario.js';
import { renderSecaoMagias, setupEventosEspacosMagia } from './magias.js';
import { renderSecaoAtaques, setupEventosAtaques } from './ataques.js';
import { renderAtaquesFera, setupEventosAtaquesFera } from './ataques-fera.js';
import { migrarMulticlasse } from './migracoes.js';
import { montarRecursosClasse, renderCardRecursosClasse, renderFaixaRecursosMagias, setupEventosRecursosClasse } from './recursos-classe.js';
import { abrirModalRecuperarDadivaEpica, precisaRecuperarDadivaEpica } from './talentos.js';

/** Salva o estado open/closed de todos os <details> no container */
function salvarEstadoDetails() {
  const estado = {};
  containerRef?.querySelectorAll('details').forEach((det, i) => {
    const id = det.dataset.detailsId || det.querySelector('summary')?.textContent?.trim() || `det_${i}`;
    estado[id] = det.open;
  });
  return estado;
}

/** Restaura o estado open/closed dos <details> salvos */
function restaurarEstadoDetails(estado) {
  if (!estado || Object.keys(estado).length === 0) return;
  containerRef?.querySelectorAll('details').forEach((det, i) => {
    const id = det.dataset.detailsId || det.querySelector('summary')?.textContent?.trim() || `det_${i}`;
    if (id in estado) det.open = estado[id];
  });
}

/**
 * Selos dos efeitos mágicos ativos que passam em `filtro`. O clique no selo
 * remove o efeito (`data-remover-efeito`, ligado em hp-descanso.js).
 * Deduplica pelo nome base: efeitos compostos geram filhos com " (Reativo)" etc.;
 * `concentracao_generica` só aparece no indicador de condições.
 * @param {(ef: object) => boolean} filtro Quais efeitos entram neste campo.
 * @returns {string} HTML dos selos, ou '' sem efeitos.
 */
function chipsEfeitosMagicos(filtro) {
  const vistos = new Set();
  const unicos = (char.efeitos_magicos || []).filter((ef) => {
    if (ef.tipo === 'concentracao_generica' || ef.tipo === 'magia_ativa' || !filtro(ef)) return false;
    const base = ef.nome.replace(/ \(.*\)$/, '');
    if (vistos.has(base)) return false;
    vistos.add(base);
    return true;
  });
  if (unicos.length === 0) return '';
  return `<div style="font-size:0.6rem;margin-top:2px">${unicos.map((ef) => {
    const base = ef.nome.replace(/ \(.*\)$/, '');
    const tooltip = ef.rotulo || ef.nome;
    return `<span class="no-print" style="display:inline-flex;align-items:center;gap:2px;background:var(--accent);color:#fff;padding:1px 5px;border-radius:8px;margin:1px;cursor:pointer;font-size:0.6rem" data-remover-efeito="${escHtml(base)}" title="${escHtml(tooltip)}">${escHtml(base)}${ef.concentracao ? ' (C)' : ''} &times;</span>`;
  }).join('')}</div>`;
}

/** Selos "Fera" de CA, Iniciativa e Deslocamento, cada um com a conta. */
function selosDeCombate(forma, { ca, iniciativa, deslocamento }) {
  const nome = forma.criatura.nome;
  const lua = subclasseDe(char, 'Druida') === SUBCLASSE_LUA;
  const doCirculo = lua
    ? `, 13 + Sabedoria do Círculo da Lua (${caNaForma(forma.criatura, SUBCLASSE_LUA, calcMod(atributoEfetivo(forma.p, 'sabedoria')))})`
    : '';
  return {
    ca: seloFera(`CA em forma (${nome}): maior entre a da Fera (${forma.bloco.ca})${doCirculo} e as suas com os atributos da forma, mais os bônus. Total ${ca}.`),
    iniciativa: seloFera(`Iniciativa de ${nome} (${fmtMod(forma.bloco.iniciativa)}), mais os seus bônus. Total ${fmtMod(iniciativa.valor)}.`),
    deslocamento: seloFera(`Deslocamento de ${nome} (${forma.criatura.deslocamento}), com os seus bônus e condições: ${semParenteseExterno(deslocamento)}.`),
  };
}

export function renderFichaCompleta() {
  // Reconcilia classes[] a partir dos espelhos ANTES de qualquer leitura de
  // classesData/contextosDeClasse.
  //
  // `subirDeNivel` (levelup.js:1411 e :1429) escreve SÓ nos espelhos
  // (char.nivel, char.subclasse) -- classes[] nunca é tocado ali. Enquanto
  // isso, a seção de Características (Tarefa 2 deste sub-projeto) passou a
  // ler classes[] em vez do espelho. Sem reconciliar aqui, toda subida de
  // nível deixava a ficha mostrando o estado ANTERIOR até o jogador fechar
  // e reabrir -- um Clérigo que sobe de 4 para 5 não via Fulminar
  // Mortos-Vivos até um F5. É a mesma família de defeito do
  // passivosTalentosCache logo abaixo: um escritor mexe num campo, outro lê
  // noutro momento, e o sintoma aparece longe da causa.
  // migrarMulticlasse() é a mesma casca que renderSheet já chama na
  // abertura (pages/sheet.js); reconciliar de novo aqui é seguro porque
  // migrarParaMulticlasse() só grava quando há divergência real (idempotente),
  // então um render sem subida de nível não grava nada em disco.
  migrarMulticlasse();

  // Recalcula os passivos de talentos ANTES de qualquer leitura do cache.
  //
  // `passivosTalentosCache` (sheet/estado.js) era escrito num unico lugar:
  // `renderSheet` (pages/sheet.js), que so roda ao carregar/navegar para a
  // ficha. Toda via que muta `char.talentos` (ou `char.nivel`, que entra no
  // bonus de proficiencia de Alerta/Envenenador/Telecinetico) e depois so
  // chama `renderFichaCompleta()` deixava o cache velho -- o talento
  // aparecia na lista, mas nenhum efeito passivo dele entrava ate um F5.
  // Era o caso do botao "+ Talento" da ficha (sheet/talentos.js,
  // `persistirTalento`), do Iniciado em Magia e das invocacoes do Bruxo.
  // Recalcular aqui cobre todas essas vias de uma vez, porque nenhuma
  // delas altera a ficha sem passar por este render. O custo e uma
  // varredura de Set sobre a lista de talentos por render.
  definirPassivosTalentos(resolverPassivosTalentos(char));

  // Antes de qualquer cálculo: a forma encerrada já não conta nos números.
  const avisarFimDaForma = conferirFimDaForma();

  const estadoDetails = salvarEstadoDetails();
  const prof = bonusProficiencia(char.nivel);
  // Em Forma Selvagem os números saem da cópia em jogo; PV e recursos continuam em `char`.
  const forma = formaEmJogo();
  const ca = forma ? caEmForma(char, forma.criatura, passivosTalentosCache) : calcCA(char, passivosTalentosCache);
  // CA alternativa: as candidatas e a ativa, para o seletor da caixa de CA.
  //
  // O contexto de equipamento e OBRIGATORIO e sai de equipamentoDeCA(), a
  // MESMA leitura de inventario que calcCA faz. Sem ele, o coletor
  // ofereceria a Defesa sem Armadura do Monge a um Monge de escudo -- que o
  // livro exclui (Classes.md:5174-5176) e que calcCA ja nao conta. Tela e
  // numero divergiriam, e o seletor mostraria uma fonte inativa.
  const _caEquip = equipamentoDeCA(char);
  const caCandidatas = forma ? [] : coletarCAsAlternativas(char, {
    temArmadura: !!_caEquip.armadura, temEscudo: !!_caEquip.escudo,
  });
  const caAtiva = escolherCAAlternativa(char, caCandidatas);
  // Empate em VALOR nao e empate em EFEITO: o Barbaro permite Escudo e o
  // Monge nao. Quando as candidatas empatam, o seletor avisa que o numero
  // nao muda agora -- o que muda e o que acontece ao equipar um Escudo.
  const caEmpatadas = caCandidatas.length >= 2
    && caCandidatas.every(c => c.valor === caCandidatas[0].valor);
  // atributo-base: este modCon só alimenta o recálculo de PV de ficha corrompida (pv_max <= 0) com o valor-base; nesse ramo o marcador do bônus de item é zerado e sincronizarBonusPvNiveis reaplica o bônus no render seguinte
  const modCon = calcMod(char.atributos.constituicao);
  const iniciativa = forma ? getModIniciativa(forma.p, { base: forma.bloco.iniciativa }) : getModIniciativa();
  const ataquesPorAcao = getAtaquesPorAcao();
  const estadoGuardiao = getEstadoRecursosGuardiao();
  // O card Magias aparece por qualquer um destes caminhos; os recursos das
  // classes conjuradoras vão para a faixa dele, ou para o card Recursos de
  // Classe quando ele não existe.
  // O último termo, possuiAlgumaMagia (regras-origens-magia.js), é o que
  // cobre quem não conjura por classe nem subclasse mas tem magia por outro
  // caminho: talento (Tocado Por Fadas/Pelas Sombras, Conjurador Ritualista,
  // Telecinético), legado de espécie, magia personalizada. Antes da issue #20
  // isto era uma lista de casos e faltavam quase todos -- um Monge com Tocado
  // Por Fadas tinha as duas magias gravadas e a ficha pulava de Traços de
  // Espécie direto para Inventário, sem erro nenhum no console.
  // As condições de Iniciado em Magia continuam aqui de propósito: elas leem
  // a INSTÂNCIA do talento, que existe mesmo antes de as magias entrarem nas
  // listas do personagem.
  // O primeiro termo era "info.conjurador || ehSubclasseConjuradora()", e os
  // dois liam o espelho da classe INICIAL: um Bárbaro 5/Mago 1 SEM nenhuma
  // magia registrada dava falso em todos os termos e não via a seção -- que é
  // a única superfície com o botão "Preparar Magias", então ele ficava sem caminho
  // para registrar a primeira. possuiAlgumaMagia não o salvava justamente por
  // ele ainda não ter magia nenhuma. conjuraPorAlgumaClasse pergunta pelas
  // classes de verdade (regras-multiclasse-conjuracao.js), Magia de Pacto
  // inclusive.
  const temSecaoMagias = !!(conjuraPorAlgumaClasse(char) || getTruquesExtraEstiloLuta() > 0 || char.iniciado_em_magia?.lista || (char.iniciado_em_magia_instancias?.length > 0) || possuiAlgumaMagia(char) || magiasDeItens(char).length > 0);
  const recursosClasse = montarRecursosClasse({ temSecaoMagias });

  sincronizarBonusPvNiveis();

  // Recalcular PV max se necessário.
  //
  // calcPVMulticlasse em vez de calcPVTotal: a forma antiga recebia UM
  // dado de vida (o da classe INICIAL) e o nivel TOTAL, entao esta rede
  // -- que so dispara em ficha corrompida, mas quando dispara decide o PV
  // inteiro -- dava 62 a um Mago 5/Barbaro 5 que o livro diz ter 77
  // (livro:2039-2041).
  if (char.pv_max <= 0) {
    char.pv_max = calcPVMulticlasse(char, modCon);
    char.pv_atual = char.pv_max;
    // O PV recalculado não inclui o bônus de item; zera o marcador para a
    // próxima sincronização aplicá-lo de novo.
    char.bonus_pv_itens_con_aplicado = 0;
    salvar();
  }

  // Calcular deslocamento e tamanho a partir dos dados da espécie
  const _espData = especiesCache?.especies?.find(e => e.nome === char.especie);
  const _deslocamentoBase = _espData ? getDeslocamento(_espData.texto_completo) : '9 metros';
  const _deslocamento = forma ? deslocamentoEmForma(forma) : getDeslocamentoFinal(_deslocamentoBase);
  const _deslMatch = (forma ? semParenteseExterno(_deslocamento) : _deslocamento).match(/^([\d,\.]+)\s*metros(.*)$/);
  const _deslNumero = _deslMatch ? _deslMatch[1] : _deslocamento;
  const _deslExtra = _deslMatch ? (_deslMatch[2] || '').replace(/^,/, '').trim() : '';
  const _tamanho = (forma && tamanhoDaForma(forma.criatura)) || char.tamanho || (_espData ? getTamanho(_espData.texto_completo) : 'Médio');
  const _deslSobrecarga = !forma && !!(char?.config?.sobrecarga_afeta_deslocamento && getEstadoCarga().sobrecarregado);

  const selos = forma ? selosDeCombate(forma, { ca, iniciativa, deslocamento: _deslocamento }) : {};

  // HTML dos blocos do turno; a ordem vem de ordemDosBlocos.
  const blocosDoTurno = {
    // Em forma, armas e lâminas saem da tela.
    ataques: forma ? renderAtaquesFera()
      : renderSecaoLaminaCantante() + renderSecaoLaminaMaldita() + renderSecaoAtaques(),
    emCampo: renderSecaoEmCampo(),
    magias: temSecaoMagias ? renderSecaoMagias(renderFaixaRecursosMagias(recursosClasse.magias)) : '',
    recursos: renderCardRecursosClasse(recursosClasse.recursos),
  };

  const container = containerRef;
  container.innerHTML = `
    <div class="ficha-colunas">
    <div class="ficha-turno">
    ${renderSecaoFormaSelvagem()}

    ${precisaRecuperarDadivaEpica() ? `
      <div class="info-box warning no-print" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div style="font-size:0.85rem">
          <strong>Escolha de nível 19 pendente:</strong> registre a Dádiva Épica ou outro talento recebido nesse nível.
        </div>
        <button class="btn btn-sm btn-accent" id="btn-recuperar-dadiva-epica">Registrar talento de nível 19</button>
      </div>
    ` : ''}

    <!-- Card de combate, com a identidade -->
    ${renderCardCombate({
      ca, caCandidatas, caAtiva, caEmpatadas, iniciativa,
      deslocamento: { numero: _deslNumero, extra: _deslExtra, sobrecarga: _deslSobrecarga },
      ataquesPorAcao, prof, especie: _espData, tamanho: _tamanho, estadoGuardiao,
      syncHtml: _renderSyncIndicadorHtml(),
      selos,
      estadosHtml: renderBotoesEstados(),
      chipsCa: chipsEfeitosMagicos((ef) => ef.tipo !== 'deslocamento'),
      chipsDeslocamento: chipsEfeitosMagicos((ef) => ef.tipo === 'deslocamento'),
    })}

    <!-- Condições e Defesas com conteúdo ficam logo abaixo do combate -->
    ${renderSecaoCondicoes()}${renderSecaoDefesas()}

    <!-- Blocos do turno, na ordem do perfil -->
    ${ordemDosBlocos(perfilDaFicha(char)).map((chave) => blocosDoTurno[chave]).join('')}
    </div>

    <div class="ficha-lateral">
    <!-- Atributos e salvaguardas -->
    ${renderCardAtributos()}

    <!-- Perícias, com a linha de Passivas -->
    ${renderCardPericias()}
    </div>

    <div class="ficha-resto">
    <!-- Traços e talentos -->
    ${renderCardTracos()}

    <!-- Inventário -->
    ${renderSecaoInventario()}

    <!-- Detalhes pessoais -->
    ${renderSecaoDetalhes()}

    ${renderCartaoHistorico()}

    <!-- Ações da ficha -->
    <div class="card no-print mt-3">
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button class="btn btn-danger btn-sm" id="btn-excluir-char">Excluir Personagem</button>
      </div>
    </div>
    </div>
    </div>
  `;

  // --- Eventos ---
  setupEventosCardCombate();
  setupEventosHP();
  setupEventosDescanso();
  setupEventosEdicao();
  setupEventosInventarioSheet();
  setupEventosAtaques();
  setupEventosAtaquesFera();
  setupEventosEspacosMagia();
  setupEventosHabilidades();
  setupEventosArtifice();
  setupEventosCompanheirosArtifice();
  setupEventosFamiliar();
  setupEventosLaminaCantante();
  setupEventosLaminaMaldita();
  setupEventosMortosVivos();
  setupEventosFormaSelvagem();
  ligarSelosFonte(containerRef);
  setupEventosSubclasseBarbaro();
  setupEventosCondicoes();
  setupEventosDefesas();
  setupEventosVantagemDesvantagem();
  setupEventosDetalhesColapso();
  setupEventosTruquesColapso();
  setupEventosRecursosClasse();
  setupEventosOrdemPericias();
  setupEventosMesa();
  document.getElementById('btn-recuperar-dadiva-epica')
    ?.addEventListener('click', abrirModalRecuperarDadivaEpica);

  // Restaurar estado dos details
  restaurarEstadoDetails(estadoDetails);

  // Por último: a marcação dos atalhos lê as posições já com os blocos restaurados.
  atualizarBarraFicha({
    id: char.id, nome: char.nome, ca, pvAtual: char.pv_atual,
    pvMax: char.pv_max_override || char.pv_max, pvTemp: char.pv_temporario,
  });
  // Depois da barra: a medida usa a faixa de atalhos.
  acompanharLateral();
  avisarFimDaForma?.();
}

// Grava a ordem escolhida no select de Perícias e redesenha a ficha.
function setupEventosOrdemPericias() {
  document.querySelectorAll('[data-ordem-pericias]').forEach(sel => {
    sel.addEventListener('change', () => {
      char.ordem_pericias = sel.value;
      salvar();
      renderFichaCompleta();
    });
  });
}