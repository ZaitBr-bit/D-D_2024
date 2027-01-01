// ============================================================
// Passo 3: escolha de antecedente
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { CLASSES_INFO } from '../dados-classes.js';
import { getAntecedentes, getTalentos } from '../db.js';
import { antecedenteBomPara } from '../regras-criacao-apresentacao.js';
import { nomeBaseTalento } from '../regras-criacao-troca.js';
import { abrirModal, toast } from '../utils.js';
import { ANTECEDENTES_ESCOLHAS, ESPECIES_ESCOLHAS, listaEscolhasTalento, renderDescricaoTalento, renderEscolhasTalentoHtml, talentoExigeEscolhas, talentoNumEscolhas } from './comum.js';
import { renderDistribuicaoInline } from './passo-atributos.js';
import { montarEscolhasProficiencia } from './seletor-proficiencias.js';
import { abrirEdicao, confirmarEdicao, desfazerEdicao } from './troca-ui.js';
import { cardsInfoHtml, desenharComEscolha, escolhaTopoHtml, ligarCardsInfo, valorDaEscolha } from './escolha-topo.js';
import { aoMudarCriacao, dadosCache, personagem } from './wizard.js';

// ============================================================
// PASSO 3: ANTECEDENTE
// ============================================================

/** Busca de novo os antecedentes do livro e os guarda em dadosCache. */
async function carregarAntecedentes() {
  dadosCache.antecedentes = (await getAntecedentes())?.antecedentes || [];
}

/** Nome do talento do antecedente, sem a referência ao capítulo. */
function nomeDoTalento(ant) {
  return ant.talento?.replace(/\s*\(veja.*\)/, '').trim() || '';
}

/** Talento de origem no formato dos cards de informação; o texto é carregado no toque. */
function cardTalento(nome) {
  return {
    nome,
    detalhe: async () => renderDescricaoTalento(
      (await getTalentos())?.por_categoria?.['de Origem']?.find((t) => t.nome === nomeBaseTalento(nome))),
  };
}

/** Linhas de dados do antecedente escolhido. */
function dadosDoAntecedente(ant) {
  const escolha = ANTECEDENTES_ESCOLHAS[ant.nome];
  const talento = nomeDoTalento(ant);
  const qtd = talentoNumEscolhas(talento);
  return [
    escolha
      ? [escolha.titulo, personagem.escolhas_antecedente?.[escolha.campo] || '']
      : ['Ferramenta', ant.ferramentas],
    ...(qtd ? [[`Escolhas de ${talento}`, ...valorDaEscolha(personagem.escolhas_talento?.antecedente, qtd)]] : []),
    ['Perícias', ant.pericias],
    ['Equipamento', ant.equipamento?.replace(/\*/g, '') || ''],
  ];
}

/** Desenha o passo. Sem a lista do livro, tenta carregá-la e, se falhar, mostra o botão de recarregar. */
export async function renderStepAntecedente(el) {
  if (!dadosCache.antecedentes?.length) await carregarAntecedentes();
  const antecedentes = dadosCache.antecedentes;
  if (!antecedentes.length) {
    el.innerHTML = `
      <h3 style="margin-bottom:12px">Escolha seu Antecedente</h3>
      <div class="info-box warning">Não foi possível carregar os antecedentes agora. Tente recarregar a lista.</div>
      <button class="btn btn-primary" id="btn-recarregar-antecedentes">Recarregar antecedentes</button>
    `;
    el.querySelector('#btn-recarregar-antecedentes').addEventListener('click', async () => {
      await renderStepAntecedente(el);
      aoMudarCriacao();
    });
    return;
  }

  const nome = personagem.antecedente;
  const ant = antecedentes.find(a => a.nome === nome);
  const talento = ant ? [cardTalento(nomeDoTalento(ant))] : [];
  const infoClasse = CLASSES_INFO[personagem.classe];

  const gradeHtml = `
    ${nome ? '' : '<div class="info-box info">O antecedente define suas perícias, ferramentas, talento de origem e distribuição de atributos.</div>'}
    <div class="opcao-grid ampla" id="grid-antecedentes">
      ${antecedentes.map(a => `
        <div class="opcao-card ${nome === a.nome ? 'selecionada' : ''}" data-antecedente="${a.nome}">
          <span class="opcao-check"></span>
          <div class="opcao-nome">${a.nome}</div>
          <div class="opcao-resumo">${a.talento?.split('(')[0]?.trim() || ''}</div>
          ${antecedenteBomPara(a, infoClasse) ? `<div class="opcao-resumo opcao-bom">Bom para ${personagem.classe}</div>` : ''}
        </div>
      `).join('')}
    </div>`;

  desenharComEscolha(el, escolhaTopoHtml({
    tipo: 'antecedente',
    titulo: nome ? 'Seu antecedente' : 'Escolha seu Antecedente',
    nome,
    resumo: talento[0]?.nome,
    antes: '<div id="antecedente-distribuicao" class="mt-2"></div>',
    dados: ant ? dadosDoAntecedente(ant) : [],
    cards: [{ titulo: 'Talento', itens: talento }],
    rotuloTrocar: 'Trocar de antecedente',
    totalOpcoes: antecedentes.length,
    gradeHtml,
  }));
  ligarCardsInfo(el, talento);

  // Clicar num card abre popup com detalhes do antecedente
  el.querySelectorAll('[data-antecedente]').forEach(card => {
    card.addEventListener('click', () => abrirPopupAntecedente(card.dataset.antecedente));
  });

  el.querySelector('#btn-alterar-antecedente')?.addEventListener('click', () => abrirPopupAntecedente(nome));

  // Se ja tem antecedente, mostrar distribuicao de atributos inline
  if (nome) {
    renderDistribuicaoInline();
  }
}

/** Abre o popup do antecedente, com as escolhas de ferramenta e de talento que ele pede. */
function abrirPopupAntecedente(nome) {
  const ant = dadosCache.antecedentes.find(a => a.nome === nome);
  if (!ant) return;

  // Parsear dados do antecedente
  const pericias = ant.pericias.split(',').map(p => p.trim()).filter(Boolean);
  const atributosDisponiveis = ant.valores_atributo.split(',').map(a => a.trim()).filter(Boolean);
  const talentoNome = nomeDoTalento(ant);
  const talento = [cardTalento(talentoNome)];

  // Escolha de ferramenta/instrumento
  const antEscolha = ANTECEDENTES_ESCOLHAS[nome];
  let escolhaHtml = '';
  if (antEscolha) {
    const valorAtual = personagem.escolhas_antecedente?.[antEscolha.campo] || '';
    // A ferramenta que a espécie já deu sai da lista; a já marcada fica, para não apagar a escolha.
    const daEspecie = ESPECIES_ESCOLHAS[personagem.especie]?.ferramenta ? personagem.ferramenta_especie : null;
    const opcoes = antEscolha.opcoes.filter(opt => opt === valorAtual || opt !== daEspecie);
    escolhaHtml = `
      <div class="section-divider mt-2"><span>${antEscolha.titulo}</span></div>
      <div class="info-box info" style="font-size:0.85rem">${antEscolha.descricao}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">
        ${opcoes.map(opt => `
          <div class="opcao-card ${valorAtual === opt ? 'selecionada' : ''}"
               data-escolha-ant="${antEscolha.campo}" data-opcao-ant="${opt}"
               style="flex:1;min-width:130px;max-width:180px;cursor:pointer">
            <div class="opcao-nome" style="font-size:0.85rem">${opt}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // Escolhas do talento (Habilidoso, Artifista, Músico). O que o antecedente concede fica fora:
  // ele ainda não foi confirmado, e proficiência repetida não concede nada.
  const concedidas = antEscolha ? pericias : [...pericias, ant.ferramentas?.trim()];
  let escolhaTalentoHtml = '';
  if (talentoExigeEscolhas(talentoNome)) {
    escolhaTalentoHtml = renderEscolhasTalentoHtml(talentoNome, 'antecedente', concedidas);
  }

  // As escolhas abrem o popup; os dados e o card do talento vêm depois.
  const blocosDeEscolha = escolhaHtml + escolhaTalentoHtml;
  const corpoHtml = `
    ${blocosDeEscolha}
    ${blocosDeEscolha ? '<div class="section-divider"><span>Dados</span></div>' : ''}
    <div class="popup-dados">
    <p style="font-size:0.85rem;margin-bottom:12px;font-style:italic">${ant.descricao || ''}</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.85rem">
      <div><strong>Perícias:</strong> ${pericias.join(', ')}</div>
      <div><strong>Ferramentas:</strong> ${ant.ferramentas}</div>
      <div><strong>Talento:</strong> ${talentoNome}</div>
      <div><strong>Atributos:</strong> ${atributosDisponiveis.join(', ')}</div>
    </div>
    <div style="font-size:0.85rem;margin-top:8px">
      <strong>Equipamento:</strong> ${ant.equipamento?.replace(/\*/g, '') || ''}
    </div>
    </div>
    <div class="section-divider mt-2"><span>Talento</span></div>
    ${cardsInfoHtml(talento)}
  `;

  abrirEdicao();
  abrirModal(ant.nome, corpoHtml, `
    <button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
    <button class="btn btn-primary" id="popup-confirmar-antecedente">Selecionar ${ant.nome}</button>
  `, desfazerEdicao);
  ligarCardsInfo(document.getElementById('modal-corpo'), talento);

  const listaTalento = listaEscolhasTalento(talentoNome, 'antecedente', concedidas);
  const escolhas = montarEscolhasProficiencia(listaTalento ? [listaTalento] : [], {
    popup: 'antecedente',
    novas: pericias,
    concedida: () => antEscolha && personagem.escolhas_antecedente?.[antEscolha.campo],
  });

  // Eventos de escolha de ferramenta/instrumento
  if (antEscolha) {
    document.querySelectorAll('[data-escolha-ant]').forEach(card => {
      card.addEventListener('click', () => {
        const campo = card.dataset.escolhaAnt;
        const opcao = card.dataset.opcaoAnt;
        if (!personagem.escolhas_antecedente) personagem.escolhas_antecedente = {};
        personagem.escolhas_antecedente[campo] = opcao;
        escolhas.atualizar();
        // Atualizar visual
        document.querySelectorAll(`[data-escolha-ant="${campo}"]`).forEach(c => {
          c.classList.toggle('selecionada', c.dataset.opcaoAnt === opcao);
        });
      });
    });
  }

  // Botao de confirmacao (com validação de escolhas obrigatórias)
  document.getElementById('popup-confirmar-antecedente')?.addEventListener('click', () => {
    // Validar escolhas de antecedente (ferramenta/instrumento)
    const antEscolha = ANTECEDENTES_ESCOLHAS[nome];
    if (antEscolha && !personagem.escolhas_antecedente?.[antEscolha.campo]) {
      toast(`Selecione ${antEscolha.titulo}`, 'error');
      return;
    }
    // Talento não repetível já escolhido como Versátil
    const _talentosOrigemRepetiveis = ['Habilidoso', 'Iniciado em Magia'];
    if (personagem.talento_versatil && personagem.talento_versatil === talentoNome && !_talentosOrigemRepetiveis.includes(talentoNome)) {
      toast(`O talento "${talentoNome}" já está selecionado como Versátil e não é repetível. Altere sua escolha na etapa de Espécie.`, 'error');
      return;
    }
    // Validar escolhas do talento do antecedente (Habilidoso, Artifista, Musico)
    const numEsc = talentoNumEscolhas(talentoNome);
    if (numEsc > 0) {
      const vals = escolhas.valores('escolha-talento-antecedente');
      if (vals.length < numEsc) {
        toast(`Selecione todas as ${numEsc} escolhas de ${talentoNome}`, 'error');
        return;
      }
      if (!personagem.escolhas_talento) personagem.escolhas_talento = {};
      personagem.escolhas_talento.antecedente = vals;
    }
    confirmarEdicao({
      tipo: 'antecedente',
      nome,
      // Re-renderizar o passo com o resumo e a distribuicao de atributos
      aoConcluir: () => {
        const wizContent = document.getElementById('wizard-content');
        if (wizContent) renderStepAntecedente(wizContent);
      },
    });
  });
}