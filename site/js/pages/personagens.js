// ============================================================
// Tela Personagens: lista de fichas
// ============================================================
import { listarPersonagens, removerPersonagem, duplicarPersonagem, exportarTodos, exportarPersonagem, importarPersonagensDetalhado } from '../store.js';
import { toast, abrirModal, escHtml, baixarArquivo } from '../utils.js';
import { CLASSES_INFO } from '../dados-classes.js';
import { classesDe } from '../regras-multiclasse.js';
import { nomeGuardadoDaMesa, completarNomesDasMesas } from '../campanha.js';
import { renderBarraConta, ligarBarraConta, iniciarConta, sincronizarConta, sairDaConta } from '../conta.js';
import { abrirMenuAcoes } from '../menu-acoes.js';
import { mostrarResultadoImportacao } from '../importacao-ui.js';
import { ligarArrastar } from '../arrastar.js';
import { lerPastas, alterarPastas, esquecerFichaExcluida } from '../pastas.js';
import { iniciarAuth, getUsuario } from '../auth.js';
import { codigoDaFicha } from '../compartilhar.js';
import { abrirCompartilhar, abrirComCodigo } from '../compartilhar-ui.js';
import { TAMANHO_MAX_NOME, MINIMO_PARA_BUSCA, agrupar, ordenarFichas, filtrarFichas, criarPasta, renomearPasta, excluirPasta, moverFicha, moverPastaPara } from '../regras-pastas.js';

const CHAVE_ABERTAS = 'dnd_pastas_abertas';
// A ordem das chaves é a das opções no seletor.
const ROTULOS_ORDEM = { alteracao: 'Alterados por último', nome: 'Nome', criacao: 'Data de criação', nivel: 'Nível', classe: 'Classe', especie: 'Espécie' };
const TEXTO_BUSCA = 'Buscar por nome, classe ou mesa...';

/** Texto da busca; vale só enquanto a rota é a da lista. */
let _busca = '';

/** Conteúdo dos SVGs das ações dos menus. */
const ICONES = {
  pasta: '<path d="M3 7h6l2 2h10v10H3z"/>',
  partilha: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>',
  baixa: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  sobe: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  copia: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H4v12"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  codigo: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  sai: '<path d="M10 4H4v16h6M14 8l4 4-4 4M18 12H9"/>',
  lapis: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
};

/** Redesenha após mudança local: só na rota da lista e sem reler a nuvem. */
function _redesenhar(container) {
  if (location.hash === '#personagens') renderPersonagens(container, { sincronizar: false });
}

/** Texto da linha da mesa; sem o nome guardado, diz só que a ficha está em uma. */
function _textoMesa(cid) {
  const nome = nomeGuardadoDaMesa(cid);
  return nome ? `Mesa: ${nome}` : 'Em uma mesa';
}

/** Busca os nomes de mesa que faltam e os escreve nos selos; com busca, refaz o filtro. */
async function _completarSelos(container, personagens) {
  if (!await completarNomesDasMesas(personagens.map(p => p.campanha_id).filter(Boolean))) return;
  if (_busca.trim()) _desenharLista(container);
  else container.querySelectorAll('.char-mesa').forEach(selo => { selo.textContent = _textoMesa(selo.dataset.mesa); });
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
// Destino pelo evento: numa ida e volta rápida, location já é a lista. O aviso do próprio app vem sem newURL.
window.addEventListener('hashchange', (e) => {
  if ((e.newURL ? new URL(e.newURL).hash : location.hash) !== '#personagens') _busca = '';
});

/** Desenha a lista de fichas com a barra de conta. */
export function renderPersonagens(container, { sincronizar = true } = {}) {
  const personagens = listarPersonagens();
  const registro = lerPastas();
  const vazio = personagens.length === 0 && registro.pastas.length === 0;
  const comBusca = personagens.length >= MINIMO_PARA_BUSCA;
  if (!comBusca) _busca = '';
  // O redesenho troca o campo: o cursor é guardado para voltar ao novo.
  const anterior = container.querySelector('#busca-personagens');
  const cursor = anterior && anterior === document.activeElement ? [anterior.selectionStart, anterior.selectionEnd] : null;
  const contaHtml = renderBarraConta(getUsuario(), { compacta: !vazio });
  iniciarConta();

  if (vazio) {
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
    document.getElementById('btn-importar').addEventListener('click', () => _importar(container));
    document.getElementById('btn-abrir-codigo').addEventListener('click', abrirComCodigo);

    // Sincronizar automaticamente ao renderizar a lista se logado
    if (sincronizar) sincronizarConta();
    return;
  }

  container.innerHTML = `
    <div class="personagens">
      ${contaHtml}
      <div class="personagens-titulo">
        <h2>Meus personagens <span class="total-fichas">${personagens.length}</span></h2>
        <button type="button" class="btn btn-sm btn-primary" id="btn-novo-personagem" onclick="navegar('criar')">+ Novo</button>
        <button type="button" class="btn-mais com-borda" id="btn-mais-lista" aria-label="Mais ações">&#8943;</button>
      </div>
      ${comBusca ? `<div class="search-box"><input type="search" class="form-input" id="busca-personagens" placeholder="${TEXTO_BUSCA}" aria-label="${TEXTO_BUSCA}" autocomplete="off" value="${escHtml(_busca)}"></div>` : ''}
      <div class="ordem-linha">
        <select class="form-select" id="sel-ordem" aria-label="Ordenar por">
          ${Object.entries(ROTULOS_ORDEM).map(([c, rotulo]) => `<option value="${c}"${c === registro.ordem.criterio ? ' selected' : ''}>${rotulo}</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-secondary" id="btn-inverter-ordem" title="Inverter a ordem" aria-label="Inverter a ordem" aria-pressed="${registro.ordem.invertida}">&#x21C5;</button>
      </div>
      <div id="lista-personagens" class="lista-personagens">${_htmlResultado(personagens, registro)}</div>
    </div>
  `;

  const campo = document.getElementById('busca-personagens');
  campo?.addEventListener('input', () => {
    _busca = campo.value;
    _desenharLista(container);
  });
  if (campo && cursor) {
    campo.focus({ preventScroll: true });
    campo.setSelectionRange(...cursor);
  }
  document.getElementById('btn-mais-lista').addEventListener('click', () => _menuDaLista(container));

  _ligarOrdem(container);
  _ligarLista(container);
  ligarBarraConta();
  _completarSelos(container, personagens);
  // A sessão salva só é conhecida depois que o Firebase responde.
  iniciarAuth().then(_atualizarEtiquetas);

  // Sincronizar automaticamente ao renderizar a lista se logado
  if (sincronizar) sincronizarConta();
}

/** HTML abaixo dos controles: sem texto na busca, as pastas; com texto, uma lista só. */
function _htmlResultado(personagens, registro) {
  if (!_busca.trim()) return _htmlLista(personagens, registro);
  const achadas = filtrarFichas(ordenarFichas(personagens, registro.ordem), _busca, nomeGuardadoDaMesa);
  if (!achadas.length) return '<p class="pasta-vazia">Nenhuma ficha encontrada.</p>';
  const pastas = new Map(registro.pastas.map(p => [p.id, p.nome]));
  return `<div class="char-list">${achadas.map(p => renderCharCard(p, false, pastas.get(registro.fichas[p.id]))).join('')}</div>`;
}

/** Redesenha só a lista, sem tocar no campo de busca. */
function _desenharLista(container) {
  const alvo = container.querySelector('#lista-personagens');
  if (!alvo) return;
  alvo.innerHTML = _htmlResultado(listarPersonagens(), lerPastas());
  _ligarLista(container);
}

/** Liga os cards e as pastas desenhados. */
function _ligarLista(container) {
  // O clique no card abre a ficha, menos na alça e no ⋯.
  container.querySelectorAll('.char-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-ficha-menu], [data-ficha-alca]')) return;
      navegar(`ficha/${card.dataset.id}`);
    });
  });
  container.querySelectorAll('[data-ficha-menu]').forEach(btn => {
    btn.addEventListener('click', () => _menuDaFicha(container, btn.closest('.char-card').dataset.id));
  });
  _ligarPastas(container);
  _atualizarEtiquetas();
}

/** Ficha relida pelo id; se não existe mais, avisa, redesenha e devolve null. */
function _fichaAtual(container, id) {
  const ficha = listarPersonagens().find(p => p.id === id);
  if (ficha) return ficha;
  toast('Essa ficha não existe mais.', 'error');
  _redesenhar(container);
  return null;
}

/** Pasta relida pelo id; se não existe mais, avisa, redesenha e devolve null. */
function _pastaAtual(container, id) {
  const pasta = lerPastas().pastas.find(p => p.id === id);
  if (pasta) return pasta;
  toast('Essa pasta não existe mais.', 'error');
  _redesenhar(container);
  return null;
}

/** Menu ⋯ da lista; "Sair da conta" só com conta. */
function _menuDaLista(container) {
  const acoes = [
    { atributo: 'id="btn-nova-pasta"', rotulo: 'Nova pasta', icone: ICONES.pasta, aoEscolher: () => _popupNovaPasta(container) },
    { atributo: 'id="btn-importar"', rotulo: 'Importar', detalhe: 'Arquivo com uma ou várias fichas', icone: ICONES.sobe, aoEscolher: () => _importar(container) },
    { atributo: 'id="btn-exportar"', rotulo: 'Exportar todos', detalhe: 'A lista inteira em um arquivo', icone: ICONES.baixa, aoEscolher: _exportarTodas },
    { atributo: 'id="btn-abrir-codigo"', rotulo: 'Abrir com código', detalhe: 'Ver a ficha que alguém compartilhou', icone: ICONES.codigo, aoEscolher: abrirComCodigo },
  ];
  if (getUsuario()) acoes.push({ atributo: 'id="btn-logout"', rotulo: 'Sair da conta', icone: ICONES.sai, aoEscolher: sairDaConta });
  abrirMenuAcoes('Mais ações', acoes);
}

/** Menu ⋯ de uma ficha; cada ação relê a ficha na hora de agir. */
function _menuDaFicha(container, id) {
  const ficha = _fichaAtual(container, id);
  if (!ficha) return;
  /** Chama `agir` com a ficha relida, se ela ainda existir. */
  const comFicha = (agir) => () => {
    const atual = _fichaAtual(container, id);
    if (atual) agir(atual);
  };
  abrirMenuAcoes(ficha.nome || 'Sem nome', [
    { atributo: 'data-ficha-acao="mover"', rotulo: 'Mover para pasta', icone: ICONES.pasta, aoEscolher: comFicha(() => _popupMover(container, id)) },
    { atributo: 'data-ficha-acao="compartilhar"', rotulo: 'Compartilhar', detalhe: 'Link ou código para outra pessoa ver', icone: ICONES.partilha, aoEscolher: comFicha(abrirCompartilhar) },
    { atributo: 'data-action="exportar-individual"', rotulo: 'Exportar', detalhe: 'Arquivo só com esta ficha', icone: ICONES.baixa, aoEscolher: comFicha(_exportarFicha) },
    { atributo: 'data-action="duplicar"', rotulo: 'Duplicar', icone: ICONES.copia, aoEscolher: comFicha(() => _duplicar(container, id)) },
    { atributo: 'data-action="excluir"', rotulo: 'Excluir', icone: ICONES.lixo, perigo: true, aoEscolher: comFicha((p) => _confirmarExclusao(container, p)) },
  ]);
}

/** Duplica a ficha, mantendo a cópia na mesma pasta. */
function _duplicar(container, id) {
  const copia = duplicarPersonagem(id);
  const pasta = lerPastas().fichas[id];
  if (copia && pasta) alterarPastas(r => moverFicha(r, copia.id, pasta));
  toast('Personagem duplicado!', 'success');
  _redesenhar(container);
}

/** Baixa um arquivo só com a ficha. */
function _exportarFicha(p) {
  const json = exportarPersonagem(p.id);
  if (!json) {
    toast('Erro ao exportar personagem', 'error');
    return;
  }
  const blob = new Blob([json], { type: 'application/json' });
  baixarArquivo(blob, `dnd_personagem_${(p.nome || 'sem_nome').replace(/[^\w\-]+/g, '_')}_${Date.now()}.json`);
  toast(`${p.nome || 'Personagem'} exportado!`, 'success');
}

/** Baixa a lista inteira em um arquivo. */
function _exportarTodas() {
  const blob = new Blob([exportarTodos()], { type: 'application/json' });
  baixarArquivo(blob, `dnd_personagens_${Date.now()}.json`);
  toast('Exportados com sucesso!', 'success');
}

/** Popup de confirmação e exclusão da ficha. */
function _confirmarExclusao(container, p) {
  abrirModal(
    'Excluir Personagem',
    `<p>Tem certeza que deseja excluir <strong>${escHtml(p.nome) || 'este personagem'}</strong>?</p><p style="color:var(--danger);font-size:0.85rem;margin-top:8px;">Esta ação não pode ser desfeita.</p>`,
    `<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
     <button class="btn btn-danger" id="btn-confirmar-excluir">Excluir</button>`
  );
  document.getElementById('btn-confirmar-excluir').addEventListener('click', () => {
    window.fecharModal();
    if (!_fichaAtual(container, p.id)) return;
    removerPersonagem(p.id);
    esquecerFichaExcluida(p.id);
    toast('Personagem excluído', 'error');
    _redesenhar(container);
  });
}

/** Abre o seletor de arquivo e importa as fichas escolhidas. */
function _importar(container) {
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

/** Contagem de fichas exibida na pasta. */
function _textoTotal(n) {
  if (!n) return 'vazia';
  return n === 1 ? '1 ficha' : `${n} fichas`;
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
        <span class="pasta-total">${_textoTotal(g.fichas.length)}</span>
        <button type="button" class="btn-mais" data-pasta-menu aria-label="Ações da pasta ${escHtml(g.nome)}">&#8943;</button>
      </summary>
      ${g.fichas.length ? lista(g.fichas) : '<p class="pasta-vazia">Pasta vazia.</p>'}
    </details>`).join('');

  return `${pastas}
    <section class="pasta pasta-solta" data-pasta-id="">
      <h3>Sem pasta</h3>
      ${lista(grupos.semPasta)}
    </section>`;
}

/** Popup de nome de pasta. `gravar(nome)` devolve a mensagem de erro, ou null se gravou. */
function _popupNome(titulo, valor, gravar) {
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
    const erro = gravar(campo.value);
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
    // Ficha excluída com o popup aberto: a pasta é criada sem ela.
    const ficha = pid ? _fichaAtual(container, pid) : null;
    alterarPastas(r => {
      const comPasta = criarPasta(r, nome, id).registro;
      return ficha ? moverFicha(comPasta, pid, id) : comPasta;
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
    if (!_fichaAtual(container, pid)) return;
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

/** Liga os controles de ordenação. */
function _ligarOrdem(container) {
  document.getElementById('sel-ordem').addEventListener('change', (e) => {
    alterarPastas(r => ({ ...r, ordem: { ...r.ordem, criterio: e.target.value } }));
    _redesenhar(container);
  });
  document.getElementById('btn-inverter-ordem').addEventListener('click', () => {
    alterarPastas(r => ({ ...r, ordem: { ...r.ordem, invertida: !r.ordem.invertida } }));
    _redesenhar(container);
  });
}

/** Liga o abrir, o menu e o arrastar das pastas e fichas. */
function _ligarPastas(container) {
  container.querySelectorAll('details.pasta').forEach(el => el.addEventListener('toggle', () => {
    const abertas = _lerAbertas();
    if (el.open) abertas.add(el.dataset.pastaId);
    else abertas.delete(el.dataset.pastaId);
    localStorage.setItem(CHAVE_ABERTAS, JSON.stringify([...abertas]));
  }));

  // A alça fica no summary: o clique nela não abre nem fecha a pasta.
  container.querySelectorAll('[data-pasta-alca]').forEach(el => el.addEventListener('click', (e) => e.preventDefault()));

  // O ⋯ fica no summary: o clique nele não abre nem fecha a pasta.
  container.querySelectorAll('[data-pasta-menu]').forEach(btn => btn.addEventListener('click', (e) => {
    e.preventDefault();
    _menuDaPasta(container, btn.closest('.pasta').dataset.pastaId);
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
}

/** Menu ⋯ de uma pasta; cada ação relê a pasta na hora de agir. */
function _menuDaPasta(container, id) {
  const pasta = _pastaAtual(container, id);
  if (!pasta) return;
  abrirMenuAcoes(`Pasta ${pasta.nome}`, [
    { atributo: 'data-pasta-acao="renomear"', rotulo: 'Renomear', icone: ICONES.lapis, aoEscolher: () => _popupRenomear(container, id) },
    { atributo: 'data-pasta-acao="excluir"', rotulo: 'Excluir pasta', detalhe: 'As fichas voltam para "Sem pasta"', icone: ICONES.lixo, perigo: true, aoEscolher: () => _confirmarExclusaoPasta(container, id) },
  ]);
}

/** Popup de novo nome da pasta. */
function _popupRenomear(container, id) {
  const pasta = _pastaAtual(container, id);
  if (!pasta) return;
  _popupNome('Renomear pasta', pasta.nome, (nome) => {
    if (!_pastaAtual(container, id)) return null;
    const { erro } = renomearPasta(lerPastas(), id, nome);
    if (erro) return erro;
    alterarPastas(r => renomearPasta(r, id, nome).registro);
    _redesenhar(container);
    return null;
  });
}

/** Popup de confirmação e exclusão da pasta. */
function _confirmarExclusaoPasta(container, id) {
  const pasta = _pastaAtual(container, id);
  if (!pasta) return;
  abrirModal(
    'Excluir pasta',
    `<p>Excluir a pasta <strong>${escHtml(pasta.nome)}</strong>? As fichas dela voltam para "Sem pasta".</p>`,
    `<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
     <button class="btn btn-danger" id="btn-confirmar-excluir-pasta">Excluir</button>`
  );
  document.getElementById('btn-confirmar-excluir-pasta').addEventListener('click', () => {
    window.fecharModal();
    if (!_pastaAtual(container, id)) return;
    alterarPastas(r => excluirPasta(r, id));
    _redesenhar(container);
  });
}

/** HTML do cartão de uma ficha; `comAlca` liga o arrastar e `pasta` é o nome escrito na busca. */
function renderCharCard(p, comAlca, pasta = '') {
  const inicial = (p.nome || p.classe || '?')[0].toUpperCase();
  const textoClasses = montarTextoClassesCartao(p);
  const dadoVida = montarDadosVidaCartao(p);

  return `
    <div class="card char-card" data-id="${escHtml(p.id)}">
      ${comAlca ? '<span class="alca" data-ficha-alca aria-hidden="true">&#x2630;</span>' : ''}
      <div class="char-avatar">${p.imagem ? `<img src="${escHtml(p.imagem)}" alt="">` : escHtml(inicial)}</div>
      <div class="char-info">
        <div class="char-linha">
          <div class="char-nome">${escHtml(p.nome) || 'Sem nome'}</div>
          <span class="char-nivel">Nv. ${escHtml(p.nivel ?? 1)}</span>
        </div>
        <div class="char-detalhe">
          ${escHtml(p.especie || '')} ${textoClasses}
          ${dadoVida ? `&middot; ${dadoVida}` : ''}
        </div>
        ${pasta ? `<div class="char-detalhe char-pasta">Pasta: ${escHtml(pasta)}</div>` : ''}
        ${p.campanha_id ? `<div class="char-mesa" data-mesa="${escHtml(p.campanha_id)}">${escHtml(_textoMesa(p.campanha_id))}</div>` : ''}
      </div>
      <button type="button" class="btn-mais" data-ficha-menu aria-label="Ações de ${escHtml(p.nome) || 'Sem nome'}">&#8943;</button>
    </div>
  `;
}
