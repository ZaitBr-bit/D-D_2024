// ============================================================
// Render principal da ficha
//
// renderFichaCompleta monta a pagina inteira chamando os renderSecao*
// dos demais modulos, e restaura o estado aberto/fechado dos <details>.
// Extraido de site/js/pages/sheet.js sem alteracao de comportamento.
// ============================================================
import { ATRIBUTOS_KEYS, ATRIBUTOS_NOMES, ATRIBUTO_NOME_PARA_KEY, CLASSES_INFO, PERICIAS } from '../dados-classes.js';
import { ligarSelosFonte } from '../fontes.js';
import { _renderSyncIndicadorHtml } from '../pages/sheet.js';
import { atributoDefinidoPorItem, atributoEfetivo, textosAtributoPorItem } from '../regras-atributos.js';
import { magiasDeItens } from '../regras-magias-itens.js';
import { conjuraPorAlgumaClasse } from '../regras-multiclasse-conjuracao.js';
import { ordemDosBlocos, perfilDaFicha } from '../regras-ordem-ficha.js';
import { possuiAlgumaMagia } from '../regras-origens-magia.js';
import { ehProficienteEmSalvaguarda } from '../regras-salvaguardas.js';
import { MODOS_ORDEM_PERICIAS, ORDEM_PERICIAS_PADRAO, ordenarPericias } from '../regras-ordem-pericias.js';
import { bonusCancao, cancaoAtiva } from '../regras-lamina-cantante.js';
import { resolverPassivosTalentos } from '../talentos-effects.js';
import { bonusProficiencia, calcBonusPericia, calcCA, calcMod, calcPVMulticlasse, calcSalvaguarda, coletarCAsAlternativas, conjuracoesPorClasse, equipamentoDeCA, escHtml, escolherCAAlternativa, fmtMod, getDeslocamento, getTamanho } from '../utils.js';
import { atualizarBarraFicha } from './barra-ficha.js';
import { renderCardCombate, setupEventosCardCombate } from './card-combate.js';
import { renderCardProficiencias } from './card-proficiencias.js';
import { renderSecaoCaracteristicas, renderSecaoSubclasse, renderSecaoTracosEspecie } from './caracteristicas.js';
import { getEstadoFuria, setupEventosSubclasseBarbaro } from './classes/barbaro.js';
import { setupEventosArtifice } from './classes/artifice.js';
import { setupEventosCompanheirosArtifice } from './companheiros-artifice.js';
import { renderSecaoEmCampo } from './em-campo.js';
import { setupEventosFamiliar } from './familiar.js';
import { setupEventosMortosVivos } from './necromante.js';
import { renderSecaoLaminaCantante, setupEventosLaminaCantante } from './lamina-cantante.js';
import { renderSecaoLaminaMaldita, setupEventosLaminaMaldita } from './lamina-maldita.js';
import { renderSecaoFormaSelvagem, setupEventosFormaSelvagem } from './forma-selvagem.js';
import { getEstadoRecursosGuardiao } from './classes/guardiao.js';
import { getEstadoRecursosPaladino } from './classes/paladino.js';
import { setupEventosDetalhesColapso, setupEventosTruquesColapso } from './colapso.js';
import { calcVantagemDesvantagemPericia, calcVantagemDesvantagemSalvaguarda, forcaPrimordialAtiva, getAtaquesPorAcao, getDeslocamentoFinal, getModIniciativa, getTruquesExtraEstiloLuta, setupEventosVantagemDesvantagem } from './combate.js';
import { renderBotoesEstados, renderSecaoCondicoes, renderSecaoDefesas, renderSecaoSentidos, setupEventosCondicoes, setupEventosDefesas } from './condicoes.js';
import { renderSecaoDetalhes } from './detalhes.js';
import { renderCartaoHistorico, setupEventosMesa } from './mesa.js';
import { setupEventosEdicao } from './edicao.js';
import { ATRIBUTO_ESTILO, char, containerRef, definirPassivosTalentos, especiesCache, marcaAjusteManual, passivosTalentosCache, salvar, seloEdicao } from './estado.js';
import { setupEventosHabilidades } from './habilidades.js';
import { setupEventosDescanso, setupEventosHP, sincronizarBonusPvNiveis } from './hp-descanso.js';
import { defesasDeItens } from '../regras-passivos-itens.js';
import { getEstadoCarga, renderSecaoInventario, setupEventosInventarioSheet } from './inventario.js';
import { renderSecaoMagias, setupEventosEspacosMagia } from './magias.js';
import { renderSecaoAtaques, setupEventosAtaques } from './ataques.js';
import { migrarMulticlasse } from './migracoes.js';
import { montarRecursosClasse, renderCardRecursosClasse, renderFaixaRecursosMagias, setupEventosRecursosClasse } from './recursos-classe.js';
import { abrirModalRecuperarDadivaEpica, precisaRecuperarDadivaEpica, renderSecaoTalentos } from './talentos.js';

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

  const estadoDetails = salvarEstadoDetails();
  // `info` ainda alimenta o destaque do atributo primário/de conjuração
  // na grade de atributos e o gate
  // que decide se a seção de Magias aparece (`info.conjurador`). A caixa
  // "Dados de Vida" parou de lê-la na Tarefa 3 (sub-projeto 3e); o
  // recálculo de PV (fallback quando pv_max <= 0, logo abaixo) parou de
  // lê-la na Tarefa 4, que passou a usar calcPVMulticlasse (soma o dado
  // de vida de CADA classe) em vez do dado da classe INICIAL sozinho --
  // Ruling 2 da Tarefa 3: não remova esta declaração só porque um
  // consumidor saiu dela; só a Tarefa 11, que vê o arquivo inteiro já
  // convertido, decide entre remover e declarar exceção.
  const info = CLASSES_INFO[char.classe] || {};
  const prof = bonusProficiencia(char.nivel);
  const ca = calcCA(char, passivosTalentosCache);
  // CA alternativa: as candidatas e a ativa, para o seletor da caixa de CA.
  //
  // O contexto de equipamento e OBRIGATORIO e sai de equipamentoDeCA(), a
  // MESMA leitura de inventario que calcCA faz. Sem ele, o coletor
  // ofereceria a Defesa sem Armadura do Monge a um Monge de escudo -- que o
  // livro exclui (Classes.md:5174-5176) e que calcCA ja nao conta. Tela e
  // numero divergiriam, e o seletor mostraria uma fonte inativa.
  const _caEquip = equipamentoDeCA(char);
  const caCandidatas = coletarCAsAlternativas(char, {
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
  const iniciativa = getModIniciativa();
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
  const _deslocamento = getDeslocamentoFinal(_deslocamentoBase);
  const _deslMatch = _deslocamento.match(/^([\d,\.]+)\s*metros(.*)$/);
  const _deslNumero = _deslMatch ? _deslMatch[1] : _deslocamento;
  const _deslExtra = _deslMatch ? (_deslMatch[2] || '').trim() : '';
  const _tamanho = char.tamanho || (_espData ? getTamanho(_espData.texto_completo) : 'Médio');
  const _deslSobrecarga = !!(char?.config?.sobrecarga_afeta_deslocamento && getEstadoCarga().sobrecarregado);

  // HTML dos blocos do turno; a ordem vem de ordemDosBlocos.
  const blocosDoTurno = {
    ataques: renderSecaoLaminaCantante() + renderSecaoLaminaMaldita() + renderSecaoAtaques(),
    emCampo: renderSecaoEmCampo(),
    magias: temSecaoMagias ? renderSecaoMagias(renderFaixaRecursosMagias(recursosClasse.magias)) : '',
    recursos: renderCardRecursosClasse(recursosClasse.recursos),
  };

  const container = containerRef;
  container.innerHTML = `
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
      estadosHtml: renderBotoesEstados(),
      chipsCa: chipsEfeitosMagicos((ef) => ef.tipo !== 'deslocamento'),
      chipsDeslocamento: chipsEfeitosMagicos((ef) => ef.tipo === 'deslocamento'),
    })}

    <!-- Condições e Defesas com conteúdo ficam logo abaixo do combate -->
    ${renderSecaoCondicoes()}${renderSecaoDefesas()}

    <!-- Blocos do turno, na ordem do perfil -->
    ${ordemDosBlocos(perfilDaFicha(char)).map((chave) => blocosDoTurno[chave]).join('')}

    <!-- Atributos -->
    <div class="card">
      <div class="card-header"><h2>Atributos</h2></div>
      <div class="atributos-grid">
        ${ATRIBUTOS_KEYS.map(key => {
          const nome = ATRIBUTOS_NOMES[key];
          const val = atributoEfetivo(char, key);
          const mod = calcMod(val);
          // Marca o valor-base quando um item sintonizado define o atributo.
          const porItem = atributoDefinidoPorItem(char, key);
          const textosItem = porItem ? textosAtributoPorItem(porItem) : null;
          const marcaItem = porItem
            ? `<div class="atributo-por-item" data-atributo-item="${key}" title="${escHtml(textosItem.titulo)}" style="font-size:0.6rem;color:var(--text-muted)">${escHtml(textosItem.rotulo)}</div>`
            : '';
          const isPrimario = info.atributo_primario?.includes(nome);
          // O selo 🔮 vale para o atributo de conjuração de QUALQUER classe
          // do personagem (livro:2075), não só o da inicial: num Clérigo/Mago
          // Sabedoria e Inteligência recebem o selo. Antes lia `info`, o
          // espelho, e um Bárbaro/Mago não marcava atributo nenhum.
          // A chamada por atributo (6 por render, cada uma varrendo no
          // máximo 3 classes) sai mais barata que carregar a lista por fora
          // do map e é a mudança de menor superfície.
          const isConjuracao = conjuracoesPorClasse(char).some(c => c.atributo === nome);
          const attrStyle = ATRIBUTO_ESTILO[key] || {};
          return `
            <div class="atributo-box ${isPrimario ? 'destaque' : ''}" style="border-color:${attrStyle.cor || 'var(--border)'}">
              <div class="atributo-nome" style="color:${attrStyle.cor || 'var(--text-muted)'}">${attrStyle.emoji || ''} ${nome}${seloEdicao(`atributos.${key}`)}</div>
              <div class="atributo-mod" style="color:${attrStyle.cor || 'var(--primary)'}">${fmtMod(mod)}</div>
              <div class="atributo-valor">${val}</div>
              ${marcaItem}
              ${marcaAjusteManual(key)}
              ${isConjuracao ? '<div style="font-size:0.6rem;font-weight:700;color:var(--accent);margin-top:2px">🔮 Conjuração</div>' : ''}
            </div>`;
        }).join('')}
      </div>
    </div>

    <!-- Salvaguardas -->
    <div class="card">
      <div class="card-header"><h2>Salvaguardas</h2></div>
      ${char.especie === 'Pequenino' ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px"><span class="badge" style="font-size:0.7rem;padding:3px 8px;background:var(--success);color:#fff" title="Ao tirar 1 natural em qualquer d20, re-jogue e use o novo resultado.">Sorte: Re-roll nat 1</span></div>' : ''}
      ${(() => {
        // Calcular imunidades a condições para exibir na seção
        const _imunidades = [];
        const _ef = getEstadoFuria();
        if (_ef?.ativa && _ef?.furiaIrracional) {
          _imunidades.push({ condicao: 'Amedrontado', fonte: 'Furia Irracional' });
          _imunidades.push({ condicao: 'Enfeitiçado', fonte: 'Furia Irracional' });
        }
        const _ep = getEstadoRecursosPaladino();
        if (_ep?.auraCoragemAtiva) {
          if (!_imunidades.find(i => i.condicao === 'Amedrontado')) {
            _imunidades.push({ condicao: 'Amedrontado', fonte: 'Aura de Coragem' });
          }
        }
        if (_ep?.auraDevocaoAtiva) {
          if (!_imunidades.find(i => i.condicao === 'Enfeitiçado')) {
            _imunidades.push({ condicao: 'Enfeitiçado', fonte: 'Aura de Devoção' });
          }
        }
        // Imunidades a condição de itens mágicos ativos (4C).
        for (const i of defesasDeItens(char).imunidadesCondicao) {
          if (!_imunidades.find(x => x.condicao === i.condicao)) _imunidades.push({ condicao: i.condicao, fonte: i.origem });
        }
        return _imunidades.length > 0 ? `
          <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">
            ${_imunidades.map(i => `<span class="badge" style="font-size:0.65rem;padding:2px 6px;background:var(--success);color:#fff" title="${escHtml(i.fonte)}">Imune: ${escHtml(i.condicao)} (${escHtml(i.fonte)})</span>`).join('')}
          </div>` : '';
      })()}
      <div class="salvaguardas-grid">
        ${ATRIBUTOS_KEYS.map(key => {
          const nome = ATRIBUTOS_NOMES[key];
          // Quem é proficiente em salvaguarda mora em regras-salvaguardas.js.
          // Aqui se lia "char.salvaguardas_proficientes" direto, e por isso a
          // proficiência que Sobrevivente Disciplinado concede no nível 14 --
          // exibida como texto 250 linhas acima, em ficha.js:480 -- nunca
          // marcava salvaguarda nenhuma (issue #21).
          const proficiente = ehProficienteEmSalvaguarda(char, nome);
          const bonus = calcSalvaguarda(char, key);

          const vd = calcVantagemDesvantagemSalvaguarda(nome);
          const temVant = vd.vantagens.length > 0;
          const temDesv = vd.desvantagens.length > 0;
          let indicadorSalv = '';
          if (vd.falhaAutomatica) {
            indicadorSalv = `<span class="pericia-vd-badge falha-automatica" data-vd-info="Falha automática: ${vd.fontesFalha.map(escHtml).join(', ')}">F</span>`;
          } else if (temVant && temDesv) {
            indicadorSalv = `<span class="pericia-vd-badge neutro" data-vd-info="Vantagem (${vd.vantagens.map(escHtml).join(', ')}) e Desvantagem (${vd.desvantagens.map(escHtml).join(', ')}) se anulam">—</span>`;
          } else if (temVant) {
            indicadorSalv = `<span class="pericia-vd-badge vantagem" data-vd-info="Vantagem: ${vd.vantagens.map(escHtml).join(', ')}">V</span>`;
          } else if (temDesv) {
            indicadorSalv = `<span class="pericia-vd-badge desvantagem" data-vd-info="Desvantagem: ${vd.desvantagens.map(escHtml).join(', ')}">D</span>`;
          }
          // Vantagem condicional de item (4C): selo informativo, fora do cálculo de V/D.
          if (vd.notas?.length) {
            indicadorSalv += `<span class="pericia-vd-badge vantagem-nota" data-vd-info="${vd.notas.map(escHtml).join('; ')}">V*</span>`;
          }
          // Canção da Lâmina: + Int nas salvaguardas de Constituição para manter Concentração.
          // Magia Persistente numa magia de Concentração: Vantagem para manter a Concentração (#157).
          const persistente = key === 'constituicao'
            && (char.efeitos_magicos || []).find(e => e?.metamagia_persistente && e.concentracao);
          if (persistente) {
            indicadorSalv += `<span class="pericia-vd-badge vantagem-nota" data-vd-info="Magia Persistente (${escHtml(persistente.nome)}): Vantagem para manter a Concentração">V*</span>`;
          }
          if (key === 'constituicao' && cancaoAtiva(char)) {
            indicadorSalv += `<span class="pericia-vd-badge vantagem-nota" data-vd-info="Canção da Lâmina: +${bonusCancao(char)} para manter a Concentração">+${bonusCancao(char)}C</span>`;
          }
          return `
            <div class="salva-item ${proficiente ? 'proficiente' : ''}">
              <div class="pericia-prof ${proficiente ? 'ativo' : ''}"></div>
              <span class="pericia-bonus">${fmtMod(bonus)}</span>
              <span class="pericia-nome" style="flex:1">${nome}</span>
              ${indicadorSalv}
            </div>`;
        }).join('')}
      </div>
    </div>

    <!-- Sentidos Passivos -->
    ${renderSecaoSentidos()}

    <!-- Pericias em ordem customizada: quadro recolhível, nasce aberto (pedido do dono) -->
    <div class="card" id="card-pericias">
      <details class="card-recolhivel" data-details-id="pericias" open>
      <summary class="card-header card-recolhivel-titulo"><h2>Perícias</h2><span class="card-recolhivel-chevron no-print">&#9660;</span></summary>
      <div class="no-print" style="display:flex;justify-content:flex-end;margin-bottom:6px">
        <label>Ordem
          <select id="sel-ordem-pericias" class="form-input" data-ordem-pericias style="width:auto;padding:2px 4px;font-size:0.75rem">
            ${(() => {
              const efetivo = MODOS_ORDEM_PERICIAS.some(m => m.valor === char.ordem_pericias) ? char.ordem_pericias : 'padrao';
              return MODOS_ORDEM_PERICIAS.map(m => `<option value="${m.valor}"${m.valor === efetivo ? ' selected' : ''}>${m.rotulo}</option>`).join('');
            })()}
          </select>
        </label>
      </div>
      <div class="pericias-lista-custom">
        ${(() => {
          // Bônus calculado uma vez por perícia; o mesmo valor ordena e é exibido
          const lista = ORDEM_PERICIAS_PADRAO.map(nome => {
            const p = PERICIAS.find(x => x.nome === nome);
            if (!p) return null;
            const bonus = calcBonusPericia(char, p.nome, {
              emFuria: !!getEstadoFuria()?.ativa,
              forcaPrimordialAtiva: forcaPrimordialAtiva()
            });
            return { nome: p.nome, atributo: p.atributo, bonus };
          }).filter(Boolean);
          return ordenarPericias(lista, char.ordem_pericias).map(({ nome, bonus }) => {
            const p = PERICIAS.find(x => x.nome === nome);
            const key = ATRIBUTO_NOME_PARA_KEY[p.atributo];
            const estilo = ATRIBUTO_ESTILO[key] || {};
            const proficiente = (char.pericias_proficientes || []).includes(p.nome);
            const expertise = (char.pericias_expertise || []).includes(p.nome);
            const vd = calcVantagemDesvantagemPericia(p.nome);
            const temVant = vd.vantagens.length > 0;
            const temDesv = vd.desvantagens.length > 0;
            let indicador = '';
            if (temVant && temDesv) {
              indicador = `<span class="pericia-vd-badge neutro" data-vd-info="Vantagem (${vd.vantagens.map(escHtml).join(', ')}) e Desvantagem (${vd.desvantagens.map(escHtml).join(', ')}) se anulam">—</span>`;
            } else if (temVant) {
              indicador = `<span class="pericia-vd-badge vantagem" data-vd-info="Vantagem: ${vd.vantagens.map(escHtml).join(', ')}">V</span>`;
            } else if (temDesv) {
              indicador = `<span class="pericia-vd-badge desvantagem" data-vd-info="Desvantagem: ${vd.desvantagens.map(escHtml).join(', ')}">D</span>`;
            }
            // Vantagem condicional de item (4C): selo informativo, fora do cálculo de V/D.
            if (vd.notas?.length) {
              indicador += `<span class="pericia-vd-badge vantagem-nota" data-vd-info="${vd.notas.map(escHtml).join('; ')}">V*</span>`;
            }
            return `
            <div class="pericia-item" style="border-left:3px solid ${estilo.cor || 'var(--border)'}">
              <div class="pericia-prof ${proficiente ? (expertise ? 'expertise' : 'ativo') : ''}"></div>
              <span class="pericia-bonus">${fmtMod(bonus)}</span>
              <span class="pericia-nome">${p.nome}</span>
              <span class="pericia-atributo-tag" style="color:${estilo.cor || 'var(--text-muted)'}">${p.atributo.substring(0,3).toUpperCase()}</span>
              ${indicador}
            </div>`;
          }).join('');
        })()}
      </div>
      </details>
    </div>

    <!-- Talentos -->
    ${renderSecaoTalentos()}

    <!-- Sortudo: Pontos de Sorte -->
    ${passivosTalentosCache?.flags?.sortudo ? (() => {
      if (!char.recursos) char.recursos = {};
      if (!char.recursos.sortudo) char.recursos.sortudo = { pontos_gastos: 0 };
      const total = bonusProficiencia(char.nivel);
      const disponiveis = Math.max(0, total - (char.recursos.sortudo.pontos_gastos || 0));
      return `
    <div class="card" style="border-left:3px solid var(--accent)">
      <div class="card-header" style="padding-bottom:4px"><h2 style="font-size:0.95rem">Sortudo — Pontos de Sorte</h2></div>
      <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">${disponiveis}/${total} disponível(is) · Recarrega no Descanso Longo</div>
      <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm btn-primary" data-sortudo-acao="vantagem" ${disponiveis <= 0 ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''}>Gastar: Vantagem</button>
        <button class="btn btn-sm btn-secondary" data-sortudo-acao="desvantagem" ${disponiveis <= 0 ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''}>Gastar: Desvantagem (reação)</button>
      </div>
    </div>`;
    })() : ''}

    <!-- Características de Classe -->
    ${renderSecaoCaracteristicas()}

    <!-- Características de Subclasse -->
    ${renderSecaoSubclasse()}

    <!-- Traços da Espécie/Raça -->
    ${renderSecaoTracosEspecie()}

    <!-- Proficiências de armas e armaduras -->
    ${renderCardProficiencias()}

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
  `;

  // --- Eventos ---
  setupEventosCardCombate();
  setupEventosHP();
  setupEventosDescanso();
  setupEventosEdicao();
  setupEventosInventarioSheet();
  setupEventosAtaques();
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