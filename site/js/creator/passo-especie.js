// ============================================================
// Passo 2: escolha de especie
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { PERICIAS } from '../dados-classes.js';
import { getEspecies, getTalentos } from '../db.js';
import { abrirModal, getDeslocamento, getTamanho, mdParaHtml, toast } from '../utils.js';
import { montarSeletor } from '../ui-opcoes.js';
import { deTalentos } from '../opcoes-dominio.js';
import { ESPECIES_ESCOLHAS, ESPECIES_TRACOS_ESCOLHA, FERRAMENTAS_TODAS, INSTRUMENTOS_MUSICAIS, guardarEspecies, listaEscolhasTalento, proficienciasForaDaEspecie, renderDescricaoTalento, renderEscolhasTalentoHtml, talentoNumEscolhas } from './comum.js';
import { montarEscolhasProficiencia } from './seletor-proficiencias.js';
import { abrirEdicao, confirmarEdicao, desfazerEdicao } from './troca-ui.js';
import { cardsInfoHtml, desenharComEscolha, escolhaTopoHtml, ligarCardsInfo, valorDaEscolha } from './escolha-topo.js';
import { aoMudarCriacao, dadosCache, personagem } from './wizard.js';
import { seloFonte, ligarSelosFonte } from '../fontes.js';

/** Separa os traços da espécie nos fixos e nas opções de traço ou linhagem, sem o traço que as agrupa. */
function separarTracos(esp) {
  const config = ESPECIES_TRACOS_ESCOLHA[esp.nome];
  const tracos = esp.tracos || [];
  if (config?.opcoes) {
    const pais = ['Herança Dracônica', 'Linhagem Élfica', 'Legado Ínfero'];
    return { fixos: tracos.filter(t => !pais.includes(t.nome)), opcoes: config.opcoes };
  }
  if (config?.tracos) {
    const pais = ['Ancestralidade Gigante', 'Linhagem Gnômica'];
    return {
      fixos: tracos.filter(t => !config.tracos.includes(t.nome) && !pais.includes(t.nome)),
      opcoes: tracos.filter(t => config.tracos.includes(t.nome)),
    };
  }
  return { fixos: tracos, opcoes: [] };
}

/** Traço no formato dos cards de informação. */
function cardTraco(t) {
  return { nome: t.nome, detalhe: `<div class="md-content">${mdParaHtml(t.descricao)}</div>` };
}

/** Resumo, linhas de dados e traços da espécie escolhida. */
function escolhaDaEspecie(esp) {
  const config = ESPECIES_TRACOS_ESCOLHA[esp.nome];
  const { pericia, ferramenta, talento } = ESPECIES_ESCOLHAS[esp.nome] || {};
  const { fixos, opcoes } = separarTracos(esp);
  const marcados = opcoes.filter(t => personagem.tracos_escolhidos?.includes(t.nome));
  const nomes = marcados.map(t => t.nome);

  const dados = [];
  if (config) dados.push([config.titulo, ...valorDaEscolha(nomes, config.maxEscolhas)]);
  // Perícia e ferramenta do mesmo traço (Warforged) precisam de rótulos distintos.
  const mesmoTraco = pericia && pericia.traco === ferramenta?.traco;
  if (pericia) {
    const rotulo = mesmoTraco ? `${pericia.traco} (perícia)` : pericia.traco;
    dados.push([rotulo, ...valorDaEscolha(personagem[pericia.campo], pericia.qtd)]);
  }
  if (ferramenta) {
    const rotulo = mesmoTraco ? `${ferramenta.traco} (ferramenta)` : ferramenta.traco;
    dados.push([rotulo, personagem[ferramenta.campo] || '']);
  }
  if (talento) {
    const escolhido = personagem.talento_versatil || '';
    const qtd = talentoNumEscolhas(escolhido);
    dados.push([talento.traco, escolhido]);
    if (qtd) dados.push([`Escolhas de ${escolhido}`, ...valorDaEscolha(personagem.escolhas_talento?.versatil, qtd)]);
  }
  dados.push(['Deslocamento', getDeslocamento(esp.texto_completo)], ['Tamanho', getTamanho(esp.texto_completo)]);

  return {
    resumo: nomes.join(', ') || `${esp.tracos?.length || 0} traços`,
    dados,
    tracos: [...fixos, ...marcados].map(cardTraco),
  };
}

// ============================================================
// PASSO 2: ESPÉCIE
// ============================================================
export async function renderStepEspecie(el) {
  try {
    let especies = dadosCache.especies;

    // Fallback defensivo: se cache vier vazio, recarregar espécies
    if (!Array.isArray(especies) || especies.length === 0) {
      guardarEspecies(await getEspecies());
      especies = dadosCache.especies;
    }

    if (!Array.isArray(especies) || especies.length === 0) {
      el.innerHTML = `
        <h3 style="margin-bottom:12px">Escolha sua Espécie</h3>
        <div class="info-box warning">
          Nao foi possivel carregar as especies agora. Tente recarregar a lista.
        </div>
        <button class="btn btn-primary" id="btn-recarregar-especies">Recarregar espécies</button>
      `;

      document.getElementById('btn-recarregar-especies')?.addEventListener('click', async () => {
        guardarEspecies(await getEspecies());
        await renderStepEspecie(el);
        aoMudarCriacao();
      });
      return;
    }

  const nome = personagem.especie;
  const esp = especies.find(e => e.nome === nome);
  const escolha = esp ? escolhaDaEspecie(esp) : { resumo: '', dados: [], tracos: [] };

  const gradeHtml = `
    <div class="opcao-grid ampla" id="grid-especies">
      ${especies.map(e => `
        <div class="opcao-card ${nome === e.nome ? 'selecionada' : ''}" data-especie="${e.nome}">
          <span class="opcao-check"></span>
          <div class="opcao-nome">${e.nome}${seloFonte(e.fonte)}</div>
          <div class="opcao-resumo">${e.tracos?.length || 0} traços</div>
        </div>
      `).join('')}
    </div>`;

  desenharComEscolha(el, escolhaTopoHtml({
    tipo: 'especie',
    titulo: nome ? 'Sua espécie' : 'Escolha sua Espécie',
    nome,
    seloHtml: seloFonte(esp?.fonte),
    resumo: escolha.resumo,
    dados: escolha.dados,
    cards: [{ titulo: 'Traços', itens: escolha.tracos }],
    rotuloTrocar: 'Trocar de espécie',
    totalOpcoes: especies.length,
    gradeHtml,
  }));
  // Chip de origem: o clique abre o popover e não chega ao card.
  ligarSelosFonte(el);
  ligarCardsInfo(el, escolha.tracos);

  // Clicar num card abre popup com detalhes da especie
  el.querySelectorAll('[data-especie]').forEach(card => {
    card.addEventListener('click', () => abrirPopupEspecie(card.dataset.especie));
  });

  el.querySelector('#btn-alterar-especie')?.addEventListener('click', () => abrirPopupEspecie(nome));
  } catch (err) {
    console.error('Erro em renderStepEspecie:', err);
    el.innerHTML = `
      <h3 style="margin-bottom:12px">Escolha sua Espécie</h3>
      <div class="info-box warning">Erro ao carregar: ${err.message}</div>
    `;
  }
}

/** Abre o popup da espécie: traço, perícia, ferramenta e talento conforme as tabelas de comum.js. */
function abrirPopupEspecie(nome) {
  const esp = dadosCache.especies.find(e => e.nome === nome);
  if (!esp) return;

  const deslocamento = getDeslocamento(esp.texto_completo);
  const escolhaConfig = ESPECIES_TRACOS_ESCOLHA[nome];
  const { pericia: cfgPericia, ferramenta: cfgFerramenta, talento: cfgTalento } = ESPECIES_ESCOLHAS[nome] || {};

  // Separar tracos em: fixos e selecionaveis
  const { fixos: tracosFixos, opcoes: tracosEscolha } = separarTracos(esp);

  // Copia temporaria dos tracos selecionados (para nao salvar ate confirmar), sem os de outra especie
  let selecionadosTemp = (personagem.tracos_escolhidos || []).filter(t => tracosEscolha.some(x => (x.nome || x) === t));

  // HTML dos tracos de escolha
  let escolhaHtml = '';
  if (escolhaConfig && tracosEscolha.length) {
    escolhaHtml = `
      <div class="section-divider"><span>${escolhaConfig.titulo}</span></div>
      <div class="info-box info" style="font-size:0.85rem">${escolhaConfig.descricao}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 12px 0" id="popup-tracos-escolha">
        ${tracosEscolha.map(t => {
          const nomeTraco = t.nome || t;
          const descTraco = t.descricao || '';
          return `
            <div class="opcao-card ${selecionadosTemp.includes(nomeTraco) ? 'selecionada' : ''}"
                 data-traco-escolha="${nomeTraco}"
                 style="flex:1;min-width:140px;max-width:180px;cursor:pointer">
              <div class="opcao-nome" style="font-size:0.85rem">${nomeTraco}</div>
              ${descTraco ? `<div class="opcao-resumo" style="font-size:0.75rem;color:var(--text-muted)">${descTraco}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
      <div id="traco-escolha-detalhe"></div>
    `;
  }

  // Perícia e ferramenta da espécie: o HTML leva o contêiner; as listas são montadas com o popup aberto.
  const listas = [];
  let periciaEspecieHtml = '';
  if (cfgPericia) {
    listas.push({
      id: 'escolha-pericia-especie',
      max: cfgPericia.qtd,
      opcoes: cfgPericia.opcoes || PERICIAS.map(p => p.nome),
      selecionadas: [personagem[cfgPericia.campo] || []].flat(),
      tipo: 'pericia',
    });
    periciaEspecieHtml = `
      <div class="section-divider"><span>${cfgPericia.traco} — ${cfgPericia.titulo}</span></div>
      <div class="info-box info" style="font-size:0.85rem">${cfgPericia.descricao}</div>
      <div id="escolha-pericia-especie" class="escolha-proficiencia"></div>
    `;
  }

  if (cfgFerramenta) {
    const marcadas = [personagem[cfgFerramenta.campo] || []].flat();
    const jaTem = proficienciasForaDaEspecie();
    listas.push({
      id: 'escolha-ferramenta-especie',
      max: 1,
      // A já marcada fica, para não apagar a escolha ao reabrir o popup.
      opcoes: [...FERRAMENTAS_TODAS, ...INSTRUMENTOS_MUSICAIS].filter(f => marcadas.includes(f) || !jaTem.has(f)),
      selecionadas: marcadas,
      tipo: 'ferramenta',
    });
    periciaEspecieHtml += `
      <div class="section-divider"><span>${cfgFerramenta.traco} — Ferramenta</span></div>
      <div id="escolha-ferramenta-especie" class="escolha-proficiencia"></div>
    `;
  }

  // Talento de origem concedido pela espécie (Versátil, do Humano)
  let versatilHtml = '';
  if (cfgTalento) {
    versatilHtml = `
      <div class="section-divider"><span>${cfgTalento.traco} — Talento de Origem</span></div>
      <div class="info-box info" style="font-size:0.85rem">O traço ${cfgTalento.traco} concede um talento de Origem extra. Escolha abaixo:</div>
      <div id="versatil-talento-lista"></div>
      <div id="versatil-talento-detalhe"></div>
    `;
  }

  // As escolhas abrem o popup; os dados e os traços vêm depois.
  const blocosDeEscolha = escolhaHtml + periciaEspecieHtml + versatilHtml;
  const corpoHtml = `
    ${blocosDeEscolha}
    ${blocosDeEscolha ? '<div class="section-divider"><span>Dados</span></div>' : ''}
    <div class="popup-dados">
    ${esp.fonte ? `<div style="margin-bottom:8px">${seloFonte(esp.fonte)}</div>` : ''}
    <p style="font-size:0.85rem;margin-bottom:12px">${esp.descricao?.split('\n')[0] || ''}</p>
    <div style="font-size:0.85rem;margin-bottom:8px"><strong>Deslocamento:</strong> ${deslocamento}</div>
    </div>
    <div class="section-divider"><span>Traços da Espécie${escolhaConfig ? ' (Fixos)' : ''}</span></div>
    ${cardsInfoHtml(tracosFixos.map(cardTraco))}
  `;

  abrirEdicao();
  abrirModal(esp.nome, corpoHtml, `
    <button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
    <button class="btn btn-primary" id="popup-confirmar-especie">Selecionar ${esp.nome}</button>
  `, desfazerEdicao);
  ligarSelosFonte(document.getElementById('modal-corpo'));
  ligarCardsInfo(document.getElementById('modal-corpo'), tracosFixos.map(cardTraco));

  const escolhas = montarEscolhasProficiencia(listas, { popup: 'especie' });

  // Eventos de selecao de traco no popup
  if (escolhaConfig) {
    document.querySelectorAll('#popup-tracos-escolha [data-traco-escolha]').forEach(card => {
      card.addEventListener('click', () => {
        const nomeTr = card.dataset.tracoEscolha;
        const max = escolhaConfig.maxEscolhas;

        if (selecionadosTemp.includes(nomeTr)) {
          selecionadosTemp = selecionadosTemp.filter(n => n !== nomeTr);
        } else {
          if (selecionadosTemp.length >= max) selecionadosTemp = [nomeTr];
          else selecionadosTemp.push(nomeTr);
        }

        // Atualizar visual
        document.querySelectorAll('#popup-tracos-escolha [data-traco-escolha]').forEach(c => {
          c.classList.toggle('selecionada', selecionadosTemp.includes(c.dataset.tracoEscolha));
        });

        // Mostrar detalhe do traco selecionado
        const detalheEl = document.getElementById('traco-escolha-detalhe');
        if (detalheEl && selecionadosTemp.length > 0) {
          const tracoSel = tracosEscolha.find(t => (t.nome || t) === selecionadosTemp[0]);
          if (tracoSel) {
            detalheEl.innerHTML = `
              <div class="info-box success" style="font-size:0.85rem">
                <strong>${tracoSel.nome || tracoSel}:</strong> ${tracoSel.descricao || ''}
              </div>`;
          }
        } else if (detalheEl) {
          detalheEl.innerHTML = '';
        }
      });
    });

    // Mostrar detalhe do traco ja selecionado
    if (selecionadosTemp.length) {
      const tracoSel = tracosEscolha.find(t => (t.nome || t) === selecionadosTemp[0]);
      const detalheEl = document.getElementById('traco-escolha-detalhe');
      if (tracoSel && detalheEl) {
        detalheEl.innerHTML = `
          <div class="info-box success" style="font-size:0.85rem">
            <strong>${tracoSel.nome || tracoSel}:</strong> ${tracoSel.descricao || ''}
          </div>`;
      }
    }
  }

  // Talento escolhido no card do Versátil (montado abaixo) -- lido só no
  // confirmar (`popup-confirmar-especie`), do mesmo jeito que
  // `talentoEscolhido` em sheet/talentos.js (achado I1 da revisão da Task
  // 13): o código antigo baseado em `<select>` só gravava
  // `personagem.talento_versatil` no clique de "Selecionar <espécie>",
  // depois de toda validação passar. Nasce com o valor já confirmado antes
  // (se o jogador está reabrindo o popup para revisar a escolha).
  let talentoVersatilEscolhido = personagem.talento_versatil || '';

  // Carregar talentos de origem para o Versátil
  if (cfgTalento) {
    (async () => {
      try {
        const talentosData = await getTalentos();
        const talentosOrigem = (talentosData?.por_categoria?.['de Origem'] || []).sort((a, b) => a.nome.localeCompare(b.nome));
        const listaEl = document.getElementById('versatil-talento-lista');
        if (listaEl) {
          // Funcao auxiliar para atualizar detalhe + escolhas do talento
          const atualizarDetalheVersatil = (nomeT) => {
            const detalheEl = document.getElementById('versatil-talento-detalhe');
            if (!detalheEl) return;
            const td = talentosOrigem.find(t => t.nome === nomeT);
            escolhas.remover('escolha-talento-versatil');
            detalheEl.innerHTML = td
              ? `<div class="info-box success" style="font-size:0.85rem">${renderDescricaoTalento(td)}</div>${renderEscolhasTalentoHtml(nomeT, 'versatil')}`
              : '';
            const lista = td && listaEscolhasTalento(nomeT, 'versatil');
            if (lista) escolhas.adicionar(lista);
          };

          // Versátil (Humano): só talentos de Origem, então sem filtro de
          // categoria.
          //
          // CRITICAL da revisão da Task 13 (C1): `jaPossui` NÃO PODE incluir
          // o próprio `talento_versatil` já confirmado -- `personagem.talentos`
          // já contém essa escolha (refeito pela regra de troca ao confirmar a
          // espécie), então sem este filtro o talento se bloqueia
          // sozinho ao REABRIR o popup: `deTalentos` marca `bloqueado`, o card
          // nasce sem nada marcado, e (antes desta correção) o `aoMudar`
          // automático da montagem apagava a escolha em silêncio -- 8 dos 10
          // talentos de Origem quebravam assim (escapavam só Habilidoso e
          // Iniciado em Magia, os dois Repetíveis, que o achado 3 já livra de
          // bloqueio -- por isso nem o spec nem a conferência funcional
          // anteriores, que só usaram Habilidoso, pegaram isto). Bloquear o
          // talento do ANTECEDENTE continua correto -- é a validação
          // recíproca de conflito, já feita no confirmar, mais abaixo.
          montarSeletor(listaEl, {
            opcoes: deTalentos(talentosOrigem, {
              jaPossui: new Set((personagem.talentos || []).filter(n => n !== personagem.talento_versatil)),
            }),
            densidade: 'densa', max: 1, busca: true,
            selecionadas: talentoVersatilEscolhido ? [talentoVersatilEscolhido] : [],
            // I1: só atualiza a variável local (lida no confirmar) e o
            // painel de detalhe/escolhas -- NUNCA mais grava direto em
            // `personagem` aqui. Isso também elimina a necessidade do
            // antigo guard `restaurando`/`primeiraEscolha`: como nada em
            // `personagem` é mutado neste callback, o disparo automático da
            // montagem (com o valor já confirmado) é inofensivo por
            // natureza, não só por um `if` extra.
            aoMudar: (sel) => {
              talentoVersatilEscolhido = sel[0] || '';
              atualizarDetalheVersatil(talentoVersatilEscolhido);
            },
          });
        }
      } catch (e) { console.error('Erro ao carregar talentos de Origem:', e); }
    })();
  }

  // Botao de confirmacao (com validação de traços obrigatórios)
  document.getElementById('popup-confirmar-especie')?.addEventListener('click', () => {
    // Validar seleção de traços obrigatórios
    if (escolhaConfig) {
      if (selecionadosTemp.length < escolhaConfig.maxEscolhas) {
        toast(`Selecione ${escolhaConfig.maxEscolhas} opção(ões) de ${escolhaConfig.titulo}`, 'error');
        return;
      }
    }
    // Nada é gravado em `personagem` antes de todas as validações passarem.
    const escolhidas = {};
    if (cfgPericia) {
      const pericias = escolhas.valores('escolha-pericia-especie');
      if (pericias.length < cfgPericia.qtd) {
        toast(cfgPericia.qtd === 1 ? `Selecione a perícia de ${cfgPericia.traco}`
          : `Selecione as ${cfgPericia.qtd} perícias de ${cfgPericia.traco}`, 'error');
        return;
      }
      escolhidas[cfgPericia.campo] = cfgPericia.qtd === 1 ? pericias[0] : pericias;
    }
    if (cfgFerramenta) {
      const [ferramenta] = escolhas.valores('escolha-ferramenta-especie');
      if (!ferramenta) {
        toast(`Selecione a ferramenta de ${cfgFerramenta.traco}`, 'error');
        return;
      }
      escolhidas[cfgFerramenta.campo] = ferramenta;
    }
    // Validar o talento Versátil (lido da variável que o `aoMudar` do seletor preenche)
    if (cfgTalento) {
      const talentoVersatil = talentoVersatilEscolhido;
      if (!talentoVersatil) {
        toast(`Selecione um Talento de Origem (${cfgTalento.traco})`, 'error');
        return;
      }
      // Verificar conflito: mesmo talento não-repetível já escolhido no antecedente
      const _talentosOrigemRepetiveisEsp = ['Habilidoso', 'Iniciado em Magia'];
      if (personagem.talento_antecedente && personagem.talento_antecedente === talentoVersatil && !_talentosOrigemRepetiveisEsp.includes(talentoVersatil)) {
        toast(`O talento "${talentoVersatil}" já está selecionado no Antecedente e não é repetível. Escolha outro talento aqui.`, 'error');
        return;
      }

      // Escolhas do talento (Habilidoso, Artifista, Músico)
      const numEscolhas = talentoNumEscolhas(talentoVersatil);
      let escolhasVersatil = null;
      if (numEscolhas > 0) {
        const vals = escolhas.valores('escolha-talento-versatil');
        if (vals.length < numEscolhas) {
          toast(`Selecione todas as ${numEscolhas} escolhas de ${talentoVersatil}`, 'error');
          return;
        }
        escolhasVersatil = vals;
      }

      personagem.talento_versatil = talentoVersatil;
      if (!personagem.escolhas_talento) personagem.escolhas_talento = {};
      if (escolhasVersatil) personagem.escolhas_talento.versatil = escolhasVersatil;
      else delete personagem.escolhas_talento.versatil;
    }
    Object.assign(personagem, escolhidas);
    personagem.tracos_escolhidos = [...selecionadosTemp];
    confirmarEdicao({
      tipo: 'especie',
      nome,
      // Re-renderizar o passo com o resumo
      aoConcluir: () => {
        const wizContent = document.getElementById('wizard-content');
        if (wizContent) renderStepEspecie(wizContent);
      },
    });
  });
}