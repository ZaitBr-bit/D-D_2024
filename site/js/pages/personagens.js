// ============================================================
// Tela Personagens: lista de fichas
// ============================================================
import { listarPersonagens, removerPersonagem, duplicarPersonagem, exportarTodos, exportarPersonagem, importarPersonagensDetalhado } from '../store.js';
import { toast, abrirModal, escHtml, baixarArquivo } from '../utils.js';
import { CLASSES_INFO } from '../dados-classes.js';
import { classesDe } from '../regras-multiclasse.js';
import { nomeGuardadoDaMesa, completarNomesDasMesas } from '../campanha.js';
import { renderBarraConta, ligarBarraConta, iniciarConta, sincronizarConta } from '../conta.js';
import { mostrarResultadoImportacao } from '../importacao-ui.js';
import { ligarArrastar } from '../arrastar.js';
import { lerPastas, alterarPastas, esquecerFichaExcluida } from '../pastas.js';
import { iniciarAuth, getUsuario } from '../auth.js';
import { codigoDaFicha } from '../compartilhar.js';
import { abrirCompartilhar, abrirComCodigo } from '../compartilhar-ui.js';
import { CRITERIOS, TAMANHO_MAX_NOME, agrupar, criarPasta, renomearPasta, excluirPasta, moverFicha, moverPastaPara } from '../regras-pastas.js';

const CHAVE_ABERTAS = 'dnd_pastas_abertas';
const ROTULOS_ORDEM = { nome: 'Nome', criacao: 'Data de criação', nivel: 'Nível', classe: 'Classe', especie: 'Espécie' };

/** Redesenha após mudança local: só na rota da lista e sem reler a nuvem. */
function _redesenhar(container) {
  if (location.hash === '#personagens') renderPersonagens(container, { sincronizar: false });
}

/** Texto do selo da mesa; sem o nome guardado, diz só que a ficha está em uma. */
function _textoMesa(cid) {
  const nome = nomeGuardadoDaMesa(cid);
  return nome ? `Mesa: ${nome}` : 'Em uma mesa';
}

/** Busca os nomes de mesa que faltam e os escreve nos selos já desenhados. */
async function _completarSelos(container, personagens) {
  if (!await completarNomesDasMesas(personagens.map(p => p.campanha_id).filter(Boolean))) return;
  container.querySelectorAll('.char-mesa').forEach(selo => { selo.textContent = _textoMesa(selo.dataset.mesa); });
}

/** Põe ou tira a etiqueta "Compartilhada" dos cartões já desenhados. */
function _atualizarEtiquetas() {
  document.querySelectorAll('.char-card[data-id]').forEach(card => {
    const etiqueta = card.querySelector('.char-compartilhada');
    if (!codigoDaFicha(card.dataset.id)) etiqueta?.remove();
    else if (!etiqueta) {
      card.querySelector('.char-info').insertAdjacentHTML('beforeend', '<span class="badge badge-secondary char-compartilhada">Compartilhada</span>');
    }
  });
}

window.addEventListener('compartilhamentos-mudaram', _atualizarEtiquetas);

/** Desenha a lista de fichas com a barra de conta. */
export function renderPersonagens(container, { sincronizar = true } = {}) {
  const personagens = listarPersonagens();
  const registro = lerPastas();
  const contaHtml = renderBarraConta(getUsuario());
  iniciarConta();

  if (personagens.length === 0 && registro.pastas.length === 0) {
    container.innerHTML = `
      ${contaHtml}
      <div class="empty-state">
        <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#7b2d26" stroke-width="1.5">
          <path d="M12 2L2 7l10 5 10-5-10-5z"/>
          <path d="M2 17l10 5 10-5"/>
          <path d="M2 12l10 5 10-5"/>
        </svg>
        <h2>Nenhum personagem criado</h2>
        <p>Crie seu primeiro personagem e comece sua aventura!</p>
        <button class="btn btn-primary btn-lg" onclick="navegar('criar')">
          + Novo Personagem
        </button>
      </div>
      <div class="text-center mt-3">
        <button class="btn btn-secondary btn-sm" id="btn-importar">Importar Personagens</button>
        <button class="btn btn-secondary btn-sm" id="btn-abrir-codigo">Abrir com código</button>
      </div>
    `;
    ligarBarraConta();
    setupImportar(container);
    document.getElementById('btn-abrir-codigo').addEventListener('click', abrirComCodigo);

    // Sincronizar automaticamente ao renderizar a lista se logado
    if (sincronizar) sincronizarConta();
    return;
  }

  container.innerHTML = `
    ${contaHtml}
    <div class="flex justify-between items-center mb-1" style="flex-wrap:wrap;gap:8px">
      <div class="flex items-center" style="gap:10px;flex-wrap:wrap">
        <h2 style="font-size:1.1rem;color:var(--text);white-space:nowrap">Meus Personagens</h2>
        <button class="btn btn-sm btn-primary" id="btn-novo-personagem" onclick="navegar('criar')">+ Novo Personagem</button>
        <button class="btn btn-sm btn-secondary" id="btn-nova-pasta">+ Pasta</button>
      </div>
      <div class="flex gap-1" style="flex-wrap:wrap">
        <button class="btn btn-sm btn-secondary" id="btn-exportar" title="Exportar todos os personagens num único arquivo">Exportar Todos</button>
        <button class="btn btn-sm btn-secondary" id="btn-importar" title="Importar arquivo com 1 ou vários personagens">Importar</button>
        <button class="btn btn-sm btn-secondary" id="btn-abrir-codigo">Abrir com código</button>
      </div>
    </div>
    <p style="font-size:0.72rem;color:var(--text-muted);margin:0 0 10px 0">
      "Exportar Todos" salva a lista inteira num arquivo. Pra exportar um personagem só, use o botão &#x21E9; no card dele. "Importar" aceita arquivos com 1 ou vários personagens.
    </p>
    <div class="ordem-linha">
      <label for="sel-ordem">Ordenar por:</label>
      <select id="sel-ordem">
        ${CRITERIOS.map(c => `<option value="${c}"${c === registro.ordem.criterio ? ' selected' : ''}>${ROTULOS_ORDEM[c]}</option>`).join('')}
      </select>
      <button class="btn btn-sm btn-secondary" id="btn-inverter-ordem" title="Inverter a ordem" aria-label="Inverter a ordem" aria-pressed="${registro.ordem.invertida}">&#x21C5;</button>
    </div>
    ${_htmlLista(personagens, registro)}
  `;

  // Eventos de clique nos cards
  container.querySelectorAll('.char-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.char-actions, [data-ficha-alca]')) return;
      navegar(`ficha/${card.dataset.id}`);
    });
  });

  // Botões de ação nos cards
  container.querySelectorAll('[data-action="duplicar"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.closest('.char-card').dataset.id;
      const copia = duplicarPersonagem(id);
      const pasta = lerPastas().fichas[id];
      if (copia && pasta) alterarPastas(r => moverFicha(r, copia.id, pasta));
      toast('Personagem duplicado!', 'success');
      _redesenhar(container);
    });
  });

  container.querySelectorAll('[data-action="exportar-individual"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.closest('.char-card').dataset.id;
      const p = personagens.find(x => x.id === id);
      const json = exportarPersonagem(id);
      if (!json) {
        toast('Erro ao exportar personagem', 'error');
        return;
      }
      const blob = new Blob([json], { type: 'application/json' });
      baixarArquivo(blob, `dnd_personagem_${(p?.nome || 'sem_nome').replace(/[^\w\-]+/g, '_')}_${Date.now()}.json`);
      toast(`${p?.nome || 'Personagem'} exportado!`, 'success');
    });
  });

  container.querySelectorAll('[data-action="excluir"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.closest('.char-card').dataset.id;
      const p = personagens.find(x => x.id === id);
      abrirModal(
        'Excluir Personagem',
        `<p>Tem certeza que deseja excluir <strong>${escHtml(p?.nome) || 'este personagem'}</strong>?</p><p style="color:var(--danger);font-size:0.85rem;margin-top:8px;">Esta ação não pode ser desfeita.</p>`,
        `<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
         <button class="btn btn-danger" id="btn-confirmar-excluir">Excluir</button>`
      );
      document.getElementById('btn-confirmar-excluir').addEventListener('click', () => {
        removerPersonagem(id);
        esquecerFichaExcluida(id);
        window.fecharModal();
        toast('Personagem excluído', 'error');
        _redesenhar(container);
      });
    });
  });

  container.querySelectorAll('[data-ficha-acao="compartilhar"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.closest('.char-card').dataset.id;
      abrirCompartilhar(personagens.find(x => x.id === id));
    });
  });
  document.getElementById('btn-abrir-codigo').addEventListener('click', abrirComCodigo);

  // Exportar
  const btnExportar = document.getElementById('btn-exportar');
  if (btnExportar) {
    btnExportar.addEventListener('click', () => {
      const json = exportarTodos();
      const blob = new Blob([json], { type: 'application/json' });
      baixarArquivo(blob, `dnd_personagens_${Date.now()}.json`);
      toast('Exportados com sucesso!', 'success');
    });
  }

  _ligarPastas(container);
  setupImportar(container);
  ligarBarraConta();
  _completarSelos(container, personagens);
  _atualizarEtiquetas();
  // A sessão salva só é conhecida depois que o Firebase responde.
  iniciarAuth().then(_atualizarEtiquetas);

  // Sincronizar automaticamente ao renderizar a lista se logado
  if (sincronizar) sincronizarConta();
}

/** Liga o botão Importar ao seletor de arquivo. */
function setupImportar(container) {
  const btnImportar = document.getElementById('btn-importar');
  if (btnImportar) {
    btnImportar.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const resultado = importarPersonagensDetalhado(ev.target.result);
          if (resultado.importados.length) _redesenhar(container);
          mostrarResultadoImportacao(resultado, file);
        };
        reader.onerror = () => {
          mostrarResultadoImportacao({ importados: [], jaExistentes: [], ignorados: [], erro: `falha ao ler o arquivo: ${reader.error?.message || 'desconhecida'}` }, file);
        };
        reader.readAsText(file);
      });
      input.click();
    });
  }
}

/**
 * Monta o texto de classes do cartão da home: "Mago (Evocação) 5 / Bruxo 3".
 *
 * Lê `classesDe`, NUNCA o espelho `p.classe`. `sincronizarEspelhos`
 * (regras-multiclasse.js) define esse espelho como a classe INICIAL e
 * `p.nivel` como o nível TOTAL -- então o cartão não ficava incompleto,
 * ficava FALSO: um Mago 5/Bruxo 3 aparecia como "Mago" ao lado de "Nv. 8",
 * que se lê como um Mago de nível 8.
 *
 * Terceira instância da mesma forma; as duas primeiras já estão corrigidas
 * e têm o mesmo formato: sheet/impressao.js (cabeçalho da impressão) e
 * sheet/pdf.js (`montarSubtituloCartaoPdf`). Com UMA classe só o nível por
 * classe fica escondido -- ele já aparece no selo "Nv. N" ao lado, e
 * repeti-lo mudaria a tela de quem não é multiclasse.
 *
 * @param {object} p Personagem.
 * @returns {string} HTML já escapado, ou '' quando não há classe nenhuma.
 */
function montarTextoClassesCartao(p) {
  const cs = classesDe(p);
  if (!cs.length) return '';
  return cs.map((c) =>
    `${escHtml(c.classe)}${c.subclasse ? ` (${escHtml(c.subclasse)})` : ''}${cs.length > 1 ? ` ${escHtml(c.nivel)}` : ''}`
  ).join(' / ');
}

/**
 * Dados de vida DISTINTOS de todas as classes do personagem ("d6/d8").
 *
 * O livro mantém as reservas separadas quando as classes têm dados
 * diferentes (livro:2043, mesma regra que `sincronizarEspelhos` aplica em
 * `p.dados_vida`). Mostrar só o da classe inicial escondia metade da
 * reserva. Classe fora de CLASSES_INFO é ignorada, sem inventar dado.
 *
 * @param {object} p Personagem.
 * @returns {string} Ex.: "d6/d8", ou '' se nenhuma classe tem dado conhecido.
 */
function montarDadosVidaCartao(p) {
  const faces = classesDe(p)
    .map((c) => CLASSES_INFO[c.classe]?.dado_vida)
    .filter((d) => Number.isFinite(d));
  return [...new Set(faces)].sort((a, b) => a - b).map((d) => `d${d}`).join('/');
}

/** Ids das pastas que a pessoa deixou abertas neste aparelho. */
function _lerAbertas() {
  try {
    const ids = JSON.parse(localStorage.getItem(CHAVE_ABERTAS));
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

/** HTML da lista: pastas recolhíveis e, por último, as fichas sem pasta. */
function _htmlLista(personagens, registro) {
  const temPastas = registro.pastas.length > 0;
  const grupos = agrupar(personagens, registro);
  const lista = (fichas) => `<div class="char-list">${fichas.map(p => renderCharCard(p, temPastas)).join('')}</div>`;
  if (!temPastas) return lista(grupos.semPasta);

  const abertas = _lerAbertas();
  const pastas = grupos.pastas.map(g => `
    <details class="pasta" data-details-id="pasta-${escHtml(g.id)}" data-pasta-id="${escHtml(g.id)}"${abertas.has(g.id) ? ' open' : ''}>
      <summary>
        <span class="alca" data-pasta-alca aria-hidden="true">&#x2630;</span>
        <span class="pasta-nome">${escHtml(g.nome)}</span>
        <span class="pasta-total">(${g.fichas.length})</span>
        <button class="btn btn-sm btn-secondary" data-pasta-acao="renomear" title="Renomear pasta" aria-label="Renomear pasta">&#x270E;</button>
        <button class="btn btn-sm btn-danger" data-pasta-acao="excluir" title="Excluir pasta" aria-label="Excluir pasta">&times;</button>
      </summary>
      ${g.fichas.length ? lista(g.fichas) : '<p class="pasta-vazia">Pasta vazia.</p>'}
    </details>`).join('');

  return `${pastas}
    <section class="pasta pasta-solta" data-pasta-id="">
      <h3>Sem pasta</h3>
      ${lista(grupos.semPasta)}
    </section>`;
}

/** Popup de nome de pasta. `salvar(nome)` devolve a mensagem de erro, ou null se gravou. */
function _popupNome(titulo, valor, salvar) {
  abrirModal(
    titulo,
    `<label for="pasta-nome">Nome da pasta</label>
     <input type="text" id="pasta-nome" maxlength="${TAMANHO_MAX_NOME}" value="${escHtml(valor)}" autocomplete="off">
     <p id="pasta-erro" role="alert"></p>`,
    `<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
     <button class="btn btn-primary" id="btn-salvar-pasta">Salvar</button>`
  );
  const campo = document.getElementById('pasta-nome');
  const confirmar = () => {
    const erro = salvar(campo.value);
    if (erro) document.getElementById('pasta-erro').textContent = erro;
    else window.fecharModal();
  };
  document.getElementById('btn-salvar-pasta').addEventListener('click', confirmar);
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmar(); });
  campo.focus();
}

/** Cria a pasta e, se `pid` vier, já move a ficha para ela. */
function _popupNovaPasta(container, pid = null) {
  _popupNome('Nova pasta', '', (nome) => {
    const id = `pasta-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const { erro } = criarPasta(lerPastas(), nome, id);
    if (erro) return erro;
    alterarPastas(r => {
      const comPasta = criarPasta(r, nome, id).registro;
      return pid ? moverFicha(comPasta, pid, id) : comPasta;
    });
    _redesenhar(container);
    return null;
  });
}

/** Popup "Mover para pasta": um card por destino e um para criar pasta. */
function _popupMover(container, pid) {
  const registro = lerPastas();
  const atual = registro.fichas[pid] || '';
  const card = (id, nome) => `
    <button type="button" class="opcao-card${id === atual ? ' selecionada' : ''}" data-mover-acao="pasta" data-destino="${escHtml(id)}">
      <span class="opcao-nome">${escHtml(nome)}</span>
    </button>`;
  abrirModal(
    'Mover para pasta',
    `<div class="opcao-grid ampla">
       ${registro.pastas.map(p => card(p.id, p.nome)).join('')}
       ${card('', 'Sem pasta')}
       <button type="button" class="opcao-card" data-mover-acao="nova"><span class="opcao-nome">+ Nova pasta</span></button>
     </div>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>'
  );
  const corpo = document.getElementById('modal-corpo');
  corpo.querySelectorAll('[data-mover-acao="pasta"]').forEach(btn => btn.addEventListener('click', () => {
    const destino = btn.dataset.destino;
    window.fecharModal();
    // A pasta pode ter sido excluída por sincronização com o popup aberto.
    if (destino && !lerPastas().pastas.some(p => p.id === destino)) toast('Essa pasta não existe mais.', 'error');
    else alterarPastas(r => moverFicha(r, pid, destino));
    _redesenhar(container);
  }));
  corpo.querySelector('[data-mover-acao="nova"]').addEventListener('click', () => {
    window.fecharModal();
    _popupNovaPasta(container, pid);
  });
}

/** Liga os controles de pastas e de ordenação. */
function _ligarPastas(container) {
  document.getElementById('btn-nova-pasta').addEventListener('click', () => _popupNovaPasta(container));

  document.getElementById('sel-ordem').addEventListener('change', (e) => {
    alterarPastas(r => ({ ...r, ordem: { ...r.ordem, criterio: e.target.value } }));
    _redesenhar(container);
  });
  document.getElementById('btn-inverter-ordem').addEventListener('click', () => {
    alterarPastas(r => ({ ...r, ordem: { ...r.ordem, invertida: !r.ordem.invertida } }));
    _redesenhar(container);
  });

  container.querySelectorAll('details.pasta').forEach(el => el.addEventListener('toggle', () => {
    const abertas = _lerAbertas();
    if (el.open) abertas.add(el.dataset.pastaId);
    else abertas.delete(el.dataset.pastaId);
    localStorage.setItem(CHAVE_ABERTAS, JSON.stringify([...abertas]));
  }));

  // A alça fica no summary: o clique nela não abre nem fecha a pasta.
  container.querySelectorAll('[data-pasta-alca]').forEach(el => el.addEventListener('click', (e) => e.preventDefault()));

  container.querySelectorAll('[data-pasta-acao]').forEach(btn => btn.addEventListener('click', (e) => {
    e.preventDefault();
    const id = btn.closest('.pasta').dataset.pastaId;
    const pasta = lerPastas().pastas.find(p => p.id === id);
    if (!pasta) return;
    if (btn.dataset.pastaAcao === 'renomear') {
      _popupNome('Renomear pasta', pasta.nome, (nome) => {
        const { erro } = renomearPasta(lerPastas(), id, nome);
        if (erro) return erro;
        alterarPastas(r => renomearPasta(r, id, nome).registro);
        _redesenhar(container);
        return null;
      });
      return;
    }
    abrirModal(
      'Excluir pasta',
      `<p>Excluir a pasta <strong>${escHtml(pasta.nome)}</strong>? As fichas dela voltam para "Sem pasta".</p>`,
      `<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
       <button class="btn btn-danger" id="btn-confirmar-excluir-pasta">Excluir</button>`
    );
    document.getElementById('btn-confirmar-excluir-pasta').addEventListener('click', () => {
      alterarPastas(r => excluirPasta(r, id));
      window.fecharModal();
      _redesenhar(container);
    });
  }));

  ligarArrastar({
    container,
    seletorItem: '.char-card',
    seletorAlca: '[data-ficha-alca]',
    seletorAlvo: '.pasta',
    aoSoltar: (card, destino) => {
      const pid = card.dataset.id;
      const pasta = destino.dataset.pastaId;
      if ((lerPastas().fichas[pid] || '') === pasta) return;
      alterarPastas(r => moverFicha(r, pid, pasta));
      _redesenhar(container);
    },
  });
  // "Sem pasta" não é um <details>: não se move nem recebe pasta.
  ligarArrastar({
    container,
    seletorItem: 'details.pasta',
    seletorAlca: '[data-pasta-alca]',
    seletorAlvo: 'details.pasta',
    aoSoltar: (origem, destino) => {
      alterarPastas(r => moverPastaPara(r, origem.dataset.pastaId, destino.dataset.pastaId));
      _redesenhar(container);
    },
  });

  container.querySelectorAll('[data-ficha-acao="mover"]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    _popupMover(container, btn.closest('.char-card').dataset.id);
  }));
}

/** HTML do cartão de uma ficha na lista; a alça só existe quando há pastas. */
function renderCharCard(p, comAlca) {
  const inicial = (p.nome || p.classe || '?')[0].toUpperCase();
  const textoClasses = montarTextoClassesCartao(p);
  const dadoVida = montarDadosVidaCartao(p);

  return `
    <div class="card char-card" data-id="${escHtml(p.id)}">
      ${comAlca ? '<span class="alca" data-ficha-alca aria-hidden="true">&#x2630;</span>' : ''}
      <div class="char-avatar">${p.imagem ? `<img src="${escHtml(p.imagem)}" alt="">` : escHtml(inicial)}</div>
      <div class="char-info">
        <div class="char-nome">${escHtml(p.nome) || 'Sem nome'}</div>
        <div class="char-detalhe">
          ${escHtml(p.especie || '')} ${textoClasses}
          ${dadoVida ? `&middot; ${dadoVida}` : ''}
        </div>
        ${p.campanha_id ? `<span class="badge badge-secondary char-mesa" data-mesa="${escHtml(p.campanha_id)}">${escHtml(_textoMesa(p.campanha_id))}</span>` : ''}
      </div>
      <div class="char-nivel">Nv. ${escHtml(p.nivel ?? 1)}</div>
      <div class="char-actions">
        <button class="btn btn-sm btn-secondary" data-ficha-acao="mover" title="Mover para pasta" aria-label="Mover para pasta">&#x1F4C1;</button>
        <button class="btn btn-sm btn-secondary" data-ficha-acao="compartilhar" title="Compartilhar" aria-label="Compartilhar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true" style="vertical-align:-2px"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg></button>
        <button class="btn btn-sm btn-secondary" data-action="exportar-individual" title="Exportar este personagem (arquivo só com ele)">&#x21E9;</button>
        <button class="btn btn-sm btn-secondary" data-action="duplicar" title="Duplicar">&#x2398;</button>
        <button class="btn btn-sm btn-danger" data-action="excluir" title="Excluir">&times;</button>
      </div>
    </div>
  `;
}
