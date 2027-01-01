// ============================================================
// Passo 1: escolha de classe
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { CLASSES_INFO } from '../dados-classes.js';
import { getClasse } from '../db.js';
import { abrirModal, escHtml, mdParaHtml, toast } from '../utils.js';
import { CLASSES_ESCOLHAS, NIVEL_SUBCLASSE } from './comum.js';
import { rotuloPericia } from '../opcoes-dominio.js';
import { abrirEdicao, confirmarEdicao, desfazerEdicao } from './troca-ui.js';
import { cardsInfoHtml, desenharComEscolha, escolhaTopoHtml, ligarCardsInfo, valorDaEscolha } from './escolha-topo.js';
import { dadosCache, personagem } from './wizard.js';
import { seloFonte, ligarSelosFonte } from '../fontes.js';

/** Características de nível 1 que não são escolha, no formato dos cards de informação. */
function caracteristicasNivel1(classeData) {
  const excluir = ['Ordem Divina', 'Estilo de Luta', 'Especialista', 'Explorador Hábil', 'Acadêmico'];
  return (classeData?.caracteristicas || [])
    .filter((c) => c.nivel === 1 && !excluir.includes(c.nome))
    .map((c) => ({ nome: c.nome, detalhe: `<div class="md-content">${mdParaHtml(c.descricao)}</div>` }));
}

/** Linhas dos dados da classe escolhida: as escolhas do nível e as proficiências. */
function dadosDaClasse(nome) {
  const info = CLASSES_INFO[nome];
  const escolhas = Object.entries(CLASSES_ESCOLHAS[nome] || {})
    .filter(([, config]) => (personagem.nivel || 1) >= (config.nivelMinimo || 1))
    .map(([chave, config]) => {
      const marcadas = [personagem.escolhas_classe?.[chave] || []].flat();
      return [config.titulo, ...valorDaEscolha(config.tipo ? marcadas.map(rotuloPericia) : marcadas, config.maxEscolhas)];
    });
  return [
    ...escolhas,
    ['Salvaguardas', info.salvaguardas.join(', ')],
    ['Armas', info.armas.join(', ')],
    ['Armaduras', info.armaduras.join(', ') || 'Nenhuma'],
    ['Perícias', `${info.num_pericias}, escolhidas no passo Atributos`],
  ];
}

// ============================================================
// PASSO 1: CLASSE
// ============================================================
/** Desenha o passo. A classe escolhida já tem os dados em dadosCache (confirmação ou rascunho). */
export function renderStepClasse(el) {
  const classes = Object.keys(CLASSES_INFO);
  const nome = personagem.classe;
  const info = CLASSES_INFO[nome];
  const caracteristicas = caracteristicasNivel1(nome ? dadosCache.classeData : null);

  const gradeHtml = `
    <div class="opcao-grid ampla" id="grid-classes">
      ${classes.map(c => {
        const opcao = CLASSES_INFO[c];
        return `
          <div class="opcao-card ${nome === c ? 'selecionada' : ''}" data-classe="${c}">
            <span class="opcao-check"></span>
            <div class="opcao-nome">${c}${seloFonte(opcao.fonte)}</div>
            <div class="opcao-resumo">d${opcao.dado_vida} &middot; ${opcao.atributo_primario}</div>
            <div class="opcao-resumo">${opcao.conjurador ? 'Conjurador' : 'Marcial'}</div>
          </div>`;
      }).join('')}
    </div>`;

  desenharComEscolha(el, escolhaTopoHtml({
    tipo: 'classe',
    titulo: info ? 'Sua classe' : 'Escolha sua Classe',
    nome: info ? nome : '',
    seloHtml: seloFonte(info?.fonte),
    resumo: info && `d${info.dado_vida} · ${info.atributo_primario} · ${info.conjurador ? 'Conjurador' : 'Marcial'}`,
    dados: info ? dadosDaClasse(nome) : [],
    cards: [{ titulo: 'No nível 1 você ganha', itens: caracteristicas }],
    rotuloTrocar: 'Trocar de classe',
    totalOpcoes: classes.length,
    gradeHtml,
  }));

  // Clicar num card abre popup com detalhes da classe
  el.querySelectorAll('[data-classe]').forEach(card => {
    card.addEventListener('click', () => abrirPopupClasse(card.dataset.classe));
  });
  ligarSelosFonte(el);
  ligarCardsInfo(el, caracteristicas);

  el.querySelector('#btn-alterar-classe')?.addEventListener('click', () => abrirPopupClasse(nome));
}

/** Abre o popup da classe. Os dados dela só vão para dadosCache ao confirmar. */
async function abrirPopupClasse(nome) {
  const info = CLASSES_INFO[nome];
  const vivo = personagem;
  const classeData = await getClasse(nome);
  // Durante a carga o jogador pode ter aberto outro modal, saído do passo ou recomeçado a criação.
  const modalAberto = document.getElementById('modal-overlay').style.display === 'flex';
  if (modalAberto || personagem !== vivo || !document.getElementById('grid-classes')) return;
  if (!classeData) {
    toast('Não foi possível carregar essa classe.', 'error');
    return;
  }

  const armaduras = info.armaduras.length > 0 ? info.armaduras.join(', ') : 'Nenhuma';
  const armas = info.armas.join(', ');
  const salvaguardas = info.salvaguardas.join(', ');
  const pericias = info.pericias_opcoes ? info.pericias_opcoes.join(', ') : 'Qualquer';
  const nivelSub = NIVEL_SUBCLASSE[nome] || 3;

  // Subclasse
  let subclassesHtml = '';
  if (classeData?.subclasses?.length && personagem.nivel >= nivelSub) {
    subclassesHtml = `
      <div class="form-group mt-2">
        <label class="form-label">Subclasse (obrigatória no nível ${nivelSub})</label>
        <select class="form-select" id="sel-subclasse">
          <option value="">Selecione uma subclasse</option>
          ${classeData.subclasses.map(s => `<option value="${s.nome}" ${personagem.subclasse === s.nome ? 'selected' : ''}>${s.nome}</option>`).join('')}
        </select>
        <span id="sel-subclasse-fonte">${seloFonte(classeData.subclasses.find((s) => s.nome === personagem.subclasse)?.fonte)}</span>
      </div>`;
  } else if (classeData?.subclasses?.length) {
    subclassesHtml = `
      <div class="info-box" style="font-size:0.85rem;margin-top:8px">
        Subclasse disponível a partir do nível ${nivelSub}. Subclasses: ${classeData.subclasses.map(s => s.nome).join(', ')}
      </div>`;
  }

  // Escolhas obrigatórias da classe (Ordem Divina, Estilo de Luta, etc.)
  const classeEscolhas = CLASSES_ESCOLHAS[nome];
  let escolhasHtml = '';
  if (classeEscolhas) {
    for (const [chave, config] of Object.entries(classeEscolhas)) {
      // Filtrar por nivel minimo: nao exibir escolhas de nivel superior ao do personagem
      const nivelMinConfig = parseInt(config.nivelMinimo || 1);
      if ((personagem.nivel || 1) < nivelMinConfig) continue;
      const selecionados = personagem.escolhas_classe?.[chave] || [];

      // Tipo especial: pericias - gerar opcoes a partir das pericias da classe
      if (config.tipo === 'pericias') {
        const periciasDaClasse = info?.pericias_opcoes || [];
        escolhasHtml += `
          <div class="section-divider mt-2"><span>${config.titulo}</span></div>
          <div class="info-box info" style="font-size:0.85rem">${config.descricao}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0" id="escolha-${chave}">
            ${periciasDaClasse.map(p => `
              <div class="opcao-card ${selecionados.includes(p) ? 'selecionada' : ''}"
                   data-escolha-classe="${chave}" data-opcao="${p}"
                   style="flex:1;min-width:120px;max-width:180px;cursor:pointer">
                <div class="opcao-nome" style="font-size:0.85rem">${rotuloPericia(p)}</div>
              </div>
            `).join('')}
          </div>
        `;
      } else if (config.tipo === 'pericias_fixas') {
        // Tipo pericias_fixas: exibe lista fixa de pericias independente da classe
        const opcoes = config.opcoes_fixas || [];
        escolhasHtml += `
          <div class="section-divider mt-2"><span>${config.titulo}</span></div>
          <div class="info-box info" style="font-size:0.85rem">${config.descricao}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0" id="escolha-${chave}">
            ${opcoes.map(p => `
              <div class="opcao-card ${selecionados.includes(p) ? 'selecionada' : ''}"
                   data-escolha-classe="${chave}" data-opcao="${p}"
                   style="flex:1;min-width:120px;max-width:180px;cursor:pointer">
                <div class="opcao-nome" style="font-size:0.85rem">${rotuloPericia(p)}</div>
              </div>
            `).join('')}
          </div>
        `;
      } else {
        escolhasHtml += `
          <div class="section-divider mt-2"><span>${config.titulo}</span></div>
          <div class="info-box info" style="font-size:0.85rem">${config.descricao}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0" id="escolha-${chave}">
            ${(config.opcoes || []).map(opt => `
              <div class="opcao-card ${selecionados.includes(opt.nome) ? 'selecionada' : ''}"
                   data-escolha-classe="${chave}" data-opcao="${opt.nome}"
                   style="flex:1;min-width:140px;max-width:200px;cursor:pointer">
                <div class="opcao-nome" style="font-size:0.85rem">${opt.nome}</div>
                ${opt.descricao ? `<div class="opcao-resumo" style="font-size:0.75rem">${opt.descricao}</div>` : ''}
              </div>
            `).join('')}
          </div>
        `;
      }
    }
  }

  // Características de nível 1
  const caracteristicas = caracteristicasNivel1(classeData);
  const caracteristicas1 = caracteristicas.length
    ? `<div class="section-divider"><span>Características Nível 1</span></div>${cardsInfoHtml(caracteristicas)}`
    : '';

  // As escolhas abrem o popup; a subclasse ainda indisponível é só informação e fica com os dados.
  const subclasseEscolhivel = personagem.nivel >= nivelSub ? subclassesHtml : '';
  const escolhas = subclasseEscolhivel + escolhasHtml;

  const corpoHtml = `
    ${escolhas}
    ${escolhas ? '<div class="section-divider"><span>Dados</span></div>' : ''}
    <div class="popup-dados">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">
      ${seloFonte(info.fonte)}
      <span class="badge badge-primary" style="font-size:0.9rem">d${info.dado_vida}</span>
      <span style="font-size:0.85rem;color:var(--text-muted)">${info.conjurador ? 'Conjurador' : 'Marcial'}</span>
    </div>
    <div class="row" style="font-size:0.85rem">
      <div class="col-2"><strong>Atributo Primário:</strong> ${info.atributo_primario}</div>
      <div class="col-2"><strong>Salvaguardas:</strong> ${salvaguardas}</div>
      <div class="col-2"><strong>Armaduras:</strong> ${armaduras}</div>
      <div class="col-2"><strong>Armas:</strong> ${armas}</div>
    </div>
    <div style="font-size:0.85rem;margin-top:8px">
      <strong>Perícias (escolha ${info.num_pericias}):</strong> ${pericias}
    </div>
    </div>
    ${subclasseEscolhivel ? '' : subclassesHtml}
    ${caracteristicas1}
  `;

  abrirEdicao();
  abrirModal(nome, corpoHtml, `
    <button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
    <button class="btn btn-primary" id="popup-confirmar-classe">Selecionar ${nome}</button>
  `, desfazerEdicao);

  // Evento subclasse
  document.getElementById('sel-subclasse')?.addEventListener('change', (e) => {
    personagem.subclasse = e.target.value;
    const alvo = document.getElementById('sel-subclasse-fonte');
    if (alvo) {
      alvo.innerHTML = seloFonte(classeData.subclasses.find((s) => s.nome === e.target.value)?.fonte);
      ligarSelosFonte(alvo);
    }
  });
  ligarSelosFonte(document.getElementById('modal-corpo'));
  ligarCardsInfo(document.getElementById('modal-corpo'), caracteristicas);

  // Eventos das escolhas de classe (generico)
  if (classeEscolhas) {
    document.querySelectorAll('[data-escolha-classe]').forEach(card => {
      card.addEventListener('click', () => {
        const chave = card.dataset.escolhaClasse;
        const opcao = card.dataset.opcao;
        const config = classeEscolhas[chave];
        if (!config) return;

        if (!personagem.escolhas_classe) personagem.escolhas_classe = {};
        let selecionados = personagem.escolhas_classe[chave] || [];

        if (selecionados.includes(opcao)) {
          selecionados = selecionados.filter(s => s !== opcao);
        } else {
          if (selecionados.length >= config.maxEscolhas) {
            if (config.maxEscolhas === 1) selecionados = [opcao];
          } else {
            selecionados.push(opcao);
          }
        }
        personagem.escolhas_classe[chave] = selecionados;

        // Atualizar visual
        document.querySelectorAll(`[data-escolha-classe="${chave}"]`).forEach(c => {
          c.classList.toggle('selecionada', selecionados.includes(c.dataset.opcao));
        });
      });
    });
  }

  // Botao de confirmacao (com validação de escolhas obrigatórias)
  document.getElementById('popup-confirmar-classe')?.addEventListener('click', () => {
    // Validar escolhas obrigatórias antes de confirmar
    if (classeEscolhas) {
      for (const [chave, config] of Object.entries(classeEscolhas)) {
        const nivelMinimo = parseInt(config.nivelMinimo || 1);
        if ((personagem.nivel || 1) < nivelMinimo) continue;
        const selecionados = personagem.escolhas_classe?.[chave] || [];
        if (selecionados.length < config.maxEscolhas) {
          toast(`Selecione ${config.maxEscolhas} opção(ões) de ${config.titulo}`, 'error');
          return;
        }
      }
    }
    confirmarEdicao({
      tipo: 'classe',
      nome,
      classeData,
      // Re-renderizar o passo com o resumo atualizado
      aoConcluir: () => {
        const wizContent = document.getElementById('wizard-content');
        if (wizContent) renderStepClasse(wizContent);
      },
    });
  });
}