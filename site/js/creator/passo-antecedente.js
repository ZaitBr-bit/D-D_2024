// ============================================================
// Passo 3: escolha de antecedente
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { getAntecedentes } from '../db.js';
import { abrirModal, escHtml, toast } from '../utils.js';
import { ANTECEDENTES_ESCOLHAS, configurarSelectsExclusivos, renderEscolhasTalentoHtml, talentoExigeEscolhas, talentoNumEscolhas } from './comum.js';
import { renderDistribuicaoInline } from './passo-atributos.js';
import { abrirEdicao, confirmarEdicao, desfazerEdicao } from './troca-ui.js';
import { aoMudarCriacao, dadosCache, personagem } from './wizard.js';

// ============================================================
// PASSO 3: ANTECEDENTE
// ============================================================

/** Busca de novo os antecedentes do livro e os guarda em dadosCache. */
async function carregarAntecedentes() {
  dadosCache.antecedentes = (await getAntecedentes())?.antecedentes || [];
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

  // Resumo compacto se ja tem antecedente selecionado
  let resumoHtml = '';
  if (personagem.antecedente) {
    const ant = antecedentes.find(a => a.nome === personagem.antecedente);
    resumoHtml = `
      <div class="selecao-resumo">
        <div class="resumo-info">
          <div class="resumo-titulo">${escHtml(personagem.antecedente)}</div>
          <div class="resumo-detalhe">${ant?.talento?.split('(')[0]?.trim() || ''} | ${ant?.pericias || ''}</div>
        </div>
        <button class="btn btn-outline btn-sm" id="btn-alterar-antecedente">Alterar</button>
      </div>`;
  }

  el.innerHTML = `
    <h3 style="margin-bottom:12px">Escolha seu Antecedente</h3>
    <div class="info-box info">O antecedente define suas perícias, ferramentas, talento de origem e distribuição de atributos.</div>
    <div class="opcao-grid ampla" id="grid-antecedentes">
      ${antecedentes.map(a => `
        <div class="opcao-card ${personagem.antecedente === a.nome ? 'selecionada' : ''}" data-antecedente="${a.nome}">
          <span class="opcao-check"></span>
          <div class="opcao-nome">${a.nome}</div>
          <div class="opcao-resumo">${a.talento?.split('(')[0]?.trim() || ''}</div>
        </div>
      `).join('')}
    </div>
    ${resumoHtml}
    <div id="antecedente-distribuicao" class="mt-2"></div>
  `;

  // Clicar num card abre popup com detalhes do antecedente
  el.querySelectorAll('[data-antecedente]').forEach(card => {
    card.addEventListener('click', () => abrirPopupAntecedente(card.dataset.antecedente));
  });

  document.getElementById('btn-alterar-antecedente')?.addEventListener('click', () => {
    if (personagem.antecedente) abrirPopupAntecedente(personagem.antecedente);
  });

  // Se ja tem antecedente, mostrar distribuicao de atributos inline
  if (personagem.antecedente) {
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
  const talentoNome = ant.talento?.replace(/\s*\(veja.*\)/, '').trim() || '';

  // Escolha de ferramenta/instrumento
  const antEscolha = ANTECEDENTES_ESCOLHAS[nome];
  let escolhaHtml = '';
  if (antEscolha) {
    const valorAtual = personagem.escolhas_antecedente?.[antEscolha.campo] || '';
    escolhaHtml = `
      <div class="section-divider mt-2"><span>${antEscolha.titulo}</span></div>
      <div class="info-box info" style="font-size:0.85rem">${antEscolha.descricao}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">
        ${antEscolha.opcoes.map(opt => `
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

  const corpoHtml = `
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
    ${escolhaHtml}
    ${escolhaTalentoHtml}
  `;

  abrirEdicao();
  abrirModal(ant.nome, corpoHtml, `
    <button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
    <button class="btn btn-primary" id="popup-confirmar-antecedente">Selecionar ${ant.nome}</button>
  `, desfazerEdicao);

  const atualizarTalento = configurarSelectsExclusivos('.escolha-talento-antecedente', {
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
        atualizarTalento();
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
      const selects = document.querySelectorAll('.escolha-talento-antecedente');
      const vals = [...selects].map(s => s.value).filter(Boolean);
      if (vals.length < numEsc) {
        toast(`Selecione todas as ${numEsc} escolhas de ${talentoNome}`, 'error');
        return;
      }
      if (new Set(vals).size < vals.length) {
        toast('Não repita opções nas escolhas do talento', 'error');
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