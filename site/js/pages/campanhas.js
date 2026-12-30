// ============================================================
// Telas da mesa: lista (#campanhas), mesa (#campanha/{cid}) e convite (#entrar/{codigo}).
// Dados de outras contas são não confiáveis: toda interpolação passa por escHtml().
// ============================================================
import {
  criarCampanha, entrarNaCampanha, listarMinhasCampanhas, carregarCampanha, excluirCampanha,
  vincularPersonagem, retirarPersonagem, escutarPerfis, escutarFichas, listarHistorico, listarFichasQueSairam,
  trocarCodigo, retirarJogador, escutarJogadores, escutarMinhaInscricao,
} from '../campanha.js';
import { renderSheet, encerrarLeitura } from './sheet.js';
import { resumoDoPersonagem, ordenarParaMestre, linkDeConvite } from '../regras-campanha.js';
import { classesDe, temClasse } from '../regras-multiclasse.js';
import { estadoFormaSelvagem } from '../regras-forma-selvagem.js';
import { lerBlocoFera } from '../regras-bloco-fera.js';
import { caEmForma, passivaEmForma } from '../regras-numeros-forma.js';
import { forcaPrimordialAtiva } from '../sheet/combate.js';
import { carregarCriaturasFamiliar, criaturasApendice } from '../sheet/familiar.js';
import { migrarEspacosDeMagia } from '../regras-multiclasse-conjuracao.js';
import { montarReservasDeEspacos } from '../sheet/reservas-espacos.js';
import { resolverPassivosTalentos } from '../talentos-effects.js';
import { CLASSES_INFO } from '../dados-classes.js';
import { getClasse } from '../db.js';
import { listarPersonagens } from '../store.js';
import { htmlEntradas } from '../sheet/mesa.js';
import { iniciarAuth, getUsuario, onAuthChange } from '../auth.js';
import { renderBarraConta, ligarBarraConta, iniciarConta, sincronizarConta } from '../conta.js';
import { abrirModal, fecharModal, calcCA, calcPercepcaoPassiva, escHtml, toast } from '../utils.js';

const AVISO_FICHA_INTEIRA = '<div class="info-box warning">O mestre verá a ficha inteira, inclusive as anotações.</div>';
const CODIGO_PENDENTE = 'Troca em andamento. Reabra a mesa para ver o código.';
const FICHAS_NAO_LIDAS = '<p>As fichas dele na mesa também saem.</p>';
const NOTA_EXCLUINDO = '<p class="mesa-nota">Excluindo a mesa…</p>';
const BOTAO_CANCELAR = '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>';

const PENDENTE_CRIAR = 'Sem resposta da nuvem. Não crie de novo: confira em Minhas mesas quando a rede voltar.';
const PENDENTE_ENTRAR = 'Sem resposta da nuvem. Se a mesa não aparecer quando a rede voltar, digite o código de novo.';

/** Ações em execução; fechar e reabrir o popup não repete a gravação. */
const _emAndamento = new Set();
/** Muda quando a rota ou a conta mudam; um redesenho da mesma tela não conta. */
let _visita = 0;
let _rota = '';
let _conta = null;
/** Funções que encerram as escutas e os ouvintes da tela atual. */
let _parar = [];
/** Muda a cada troca de tela; resposta atrasada de tela anterior é descartada. */
let _geracao = 0;

/** Ids das fichas com perfil na mesa exibida; null enquanto a escuta não respondeu. */
let _naMesa = null;

/** Encerra as escutas da tela de mesa; o roteador chama a cada troca de rota. */
export function encerrarEscutas() {
  if (window.location.hash !== _rota) {
    _rota = window.location.hash;
    _novaVisita();
  }
  _geracao++;
  _naMesa = null;
  _parar.forEach((parar) => parar());
  _parar = [];
}

/** Invalida as ações em curso e fecha os popups abertos por estas telas. */
function _novaVisita() {
  _visita++;
  _fecharPopups();
}

/** Abre um popup marcado como desta tela. */
function _abrirPopup(titulo, corpo, acoes = '') {
  abrirModal(titulo, `<div data-mesa-popup>${corpo}</div>`, acoes);
}

/** Fecha só os popups destas telas; modal de outra origem continua aberto. */
function _fecharPopups() {
  [...document.querySelectorAll('.sub-modal-overlay')].reverse()
    .filter((sub) => sub.querySelector('[data-mesa-popup]'))
    .forEach((sub) => sub.querySelector('[data-fechar-sub]').click());
  const principal = document.getElementById('modal-overlay');
  if (principal?.style.display === 'flex' && principal.querySelector('#modal-corpo [data-mesa-popup]')) fecharModal();
}

/** Redesenha a tela atual pelo roteador. */
function _redesenhar() {
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Quantidade de escutas e ouvintes abertos pela tela. */
export function escutasAtivas() {
  return _parar.length;
}

/** HTML de um aviso de erro. */
const _erro = (mensagem) => `<div class="info-box warning" role="alert">${escHtml(mensagem)}</div>`;

/**
 * Desenha a barra de conta e, com sessão, chama `desenhar(corpo, uid, atual)`.
 * `atual()` diz se a tela ainda é a mesma depois de um `await`.
 */
async function _comConta(container, convite, desenhar) {
  const geracao = _geracao;
  const atual = () => geracao === _geracao;
  container.innerHTML = '<p class="mesa-nota">Verificando sua conta…</p>';
  await iniciarAuth().catch(() => {});
  if (!atual()) return;
  iniciarConta();
  const usuario = getUsuario();
  // Troca ou saída da conta: nada da conta anterior fica aberto.
  if (_conta !== null && _conta !== (usuario?.uid ?? '')) _novaVisita();
  _conta = usuario?.uid ?? '';
  container.innerHTML = `${renderBarraConta(usuario)}<div id="mesa-corpo"></div>`;
  ligarBarraConta();
  const corpo = container.querySelector('#mesa-corpo');
  if (!usuario) {
    corpo.innerHTML = `<div class="empty-state"><p>${convite}</p></div>`;
    return;
  }
  // Traz as fichas da nuvem, para a escolha funcionar em aparelho novo.
  sincronizarConta();
  await desenhar(corpo, usuario.uid, atual);
}

/** Informa o resultado; devolve false só na falha que não fez nada ('pendente' conclui depois). */
function _concluiu(resposta, sucesso) {
  if (resposta.ok) {
    if (sucesso) toast(sucesso, 'success');
    return true;
  }
  toast(resposta.erro, resposta.codigo === 'pendente' ? 'info' : 'error');
  return resposta.codigo === 'pendente';
}

/**
 * Popup com botão de confirmação; `trava` impede a mesma ação em paralelo. `acao` recebe
 * `mesmaTela()` e `aberto()`, para não agir sobre o que veio depois.
 */
function _confirmar({ titulo, corpo, botao, rotulo, trava = botao, perigo = false }, acao) {
  _abrirPopup(titulo, corpo,
    `${BOTAO_CANCELAR}<button class="btn ${perigo ? 'btn-danger' : 'btn-primary'}" id="${botao}">${rotulo}</button>`);
  const el = document.getElementById(botao);
  const visita = _visita;
  const mesmaTela = () => visita === _visita;
  const aberto = () => mesmaTela() && el.getClientRects().length > 0;
  el.addEventListener('click', async () => {
    if (_emAndamento.has(trava)) {
      toast('Essa ação ainda está em andamento.', 'info');
      return;
    }
    _emAndamento.add(trava);
    el.disabled = true;
    try {
      await acao({ mesmaTela, aberto });
    } finally {
      _emAndamento.delete(trava);
      el.disabled = false;
    }
  });
}

/** Popup com um campo de texto; `enviar(valor, tela)` faz a ação. */
function _pedirTexto({ titulo, rotulo, campo, botao, acao, maximo }, enviar) {
  _confirmar({
    titulo,
    corpo: `<label for="${campo}">${rotulo}</label>
      <input type="text" class="form-input" id="${campo}" maxlength="${maximo}" autocomplete="off">`,
    botao,
    rotulo: acao,
  }, (tela) => enviar(document.getElementById(campo).value, tela));
  document.getElementById(campo).focus();
}

/** Fim de criar ou entrar: abre a mesa só se o popup continua aberto; senão atualiza a lista. */
function _irParaMesa(cid, { mesmaTela, aberto }) {
  if (!mesmaTela()) return;
  const abrir = aberto();
  if (abrir) _fecharPopups();
  if (abrir && cid) window.navegar(`campanha/${cid}`);
  else _redesenhar();
}

// --- Lista de mesas ---

/** Tela `#campanhas`: as mesas da conta, com criar e entrar por código. */
export function renderListaCampanhas(container) {
  return _comConta(container, 'Entre com sua conta para usar as mesas.', async (corpo, uid, atual) => {
    corpo.innerHTML = `
      <div class="mesa-acoes">
        <button class="btn btn-sm btn-primary" id="btn-criar-mesa">+ Criar mesa</button>
        <button class="btn btn-sm btn-secondary" id="btn-entrar-codigo">Entrar com código</button>
      </div>
      <div id="mesa-lista"><p class="mesa-nota">Carregando suas mesas…</p></div>`;
    corpo.querySelector('#btn-criar-mesa').addEventListener('click', _popupCriarMesa);
    corpo.querySelector('#btn-entrar-codigo').addEventListener('click', _popupEntrar);

    const resposta = await listarMinhasCampanhas();
    if (!atual()) return;
    const lista = corpo.querySelector('#mesa-lista');
    if (!resposta.ok) {
      lista.innerHTML = _erro(resposta.erro);
      return;
    }
    lista.innerHTML = resposta.campanhas.length
      ? resposta.campanhas.map(_cartaoMesa).join('')
      : '<div class="empty-state"><p>Nenhuma mesa ainda. Crie uma ou entre com o código do mestre.</p></div>';
    lista.querySelectorAll('[data-mesa-acao="abrir"]').forEach((el) => {
      el.addEventListener('click', () => window.navegar(`campanha/${el.dataset.cid}`));
    });
  });
}

/** Card de uma mesa na lista. */
function _cartaoMesa(mesa) {
  const papel = mesa.papel === 'mestre' ? 'Você é o mestre' : `Mestre: ${mesa.mestre_nome || '—'}`;
  return `
    <button type="button" class="card mesa-card" data-mesa-acao="abrir" data-cid="${escHtml(mesa.id)}">
      <span class="char-nome">${escHtml(mesa.nome || 'Mesa')}</span>
      <span class="char-detalhe">${escHtml(papel)}${mesa.excluindo ? ' · exclusão interrompida' : ''}</span>
    </button>`;
}

/** Popup de criar mesa; abre a mesa criada. */
function _popupCriarMesa() {
  _pedirTexto({
    titulo: 'Nova mesa', rotulo: 'Nome da mesa', campo: 'campo-nome-mesa',
    botao: 'btn-confirmar-criar-mesa', acao: 'Criar', maximo: 60,
  }, async (nome, tela) => {
    const resposta = await criarCampanha(nome);
    if (resposta.codigo === 'pendente') toast(PENDENTE_CRIAR, 'info');
    else if (!_concluiu(resposta, 'Mesa criada.')) return;
    _irParaMesa(resposta.cid, tela);
  });
}

/** Popup de entrar por código; abre a mesa. */
function _popupEntrar() {
  _pedirTexto({
    titulo: 'Entrar em uma mesa', rotulo: 'Código do convite', campo: 'campo-codigo-mesa',
    botao: 'btn-confirmar-codigo', acao: 'Entrar', maximo: 12,
  }, async (codigo, tela) => {
    const resposta = await entrarNaCampanha(codigo);
    if (resposta.codigo === 'pendente') toast(PENDENTE_ENTRAR, 'info');
    else if (!_concluiu(resposta)) return;
    _irParaMesa(resposta.cid, tela);
  });
}

// --- Convite ---

/** Tela `#entrar/{codigo}`: pede login se faltar, entra e troca para a mesa. */
export function renderEntrarCampanha(container, codigo) {
  return _comConta(container, 'Entre com sua conta para entrar na mesa.', async (corpo, uid, atual) => {
    corpo.innerHTML = '<p class="mesa-nota">Entrando na mesa…</p>';
    const resposta = await entrarNaCampanha(codigo);
    if (!atual()) return;
    if (resposta.ok) {
      // Substitui a entrada do histórico: voltar não repete o convite.
      window.location.replace(`#campanha/${resposta.cid}`);
      return;
    }
    corpo.innerHTML = `${_erro(resposta.codigo === 'pendente' ? PENDENTE_ENTRAR : resposta.erro)}
      <button class="btn btn-secondary" id="btn-ver-mesas">Ver minhas mesas</button>`;
    corpo.querySelector('#btn-ver-mesas').addEventListener('click', () => window.navegar('campanhas'));
  });
}

// --- Mesa ---

/** Tela `#campanha/{cid}`: fichas ao vivo para o mestre, perfis para o jogador. */
export function renderCampanha(container, cid) {
  return _comConta(container, 'Entre com sua conta para abrir a mesa.', async (corpo, uid, atual) => {
    if (_emAndamento.has(`excluir:${cid}`)) {
      corpo.innerHTML = NOTA_EXCLUINDO;
      return;
    }
    corpo.innerHTML = '<p class="mesa-nota">Carregando a mesa…</p>';
    const dados = await carregarCampanha(cid);
    if (!atual()) return;
    if (!dados.ok) {
      corpo.innerHTML = _erro(dados.erro);
      return;
    }
    const { campanha, papel } = dados;
    const mestre = papel === 'mestre';

    if (campanha.excluindo) {
      corpo.innerHTML = mestre
        ? `${_erro('A exclusão desta mesa foi interrompida.')}
           <button class="btn btn-danger" data-mesa-acao="excluir">Concluir exclusão</button>`
        : _erro('A mesa está sendo excluída.');
      corpo.querySelector('[data-mesa-acao="excluir"]')?.addEventListener('click', () => _popupExcluir(cid, campanha.nome));
      return;
    }

    corpo.innerHTML = `
      <h2 class="mesa-titulo">${escHtml(campanha.nome || 'Mesa')}</h2>
      <p class="mesa-nota">${mestre ? 'Você é o mestre' : `Mestre: ${escHtml(campanha.mestre_nome || '—')}`}</p>
      ${mestre ? `
        <div class="card mesa-convite">
          <div class="mesa-convite-codigo">
            <span class="mesa-nota">Código de convite</span>
            <strong class="mesa-codigo">${escHtml(campanha.codigo)}</strong>
            <div class="mesa-acoes">
              <button class="btn btn-sm btn-secondary" data-mesa-acao="copiar-codigo">Copiar código</button>
              <button class="btn btn-sm btn-secondary" data-mesa-acao="copiar-link">Copiar link</button>
              <button class="btn btn-sm btn-secondary" data-mesa-acao="trocar-codigo">Trocar código</button>
            </div>
          </div>
          <section id="mesa-jogadores" class="mesa-jogadores">
            <h3>Jogadores</h3>
            <div class="mesa-jogadores-lista"><p class="mesa-nota">Carregando os jogadores…</p></div>
          </section>
        </div>` : ''}
      <div class="mesa-secao">
        <h3 id="mesa-fichas-titulo">Fichas na mesa</h3>
        <button class="btn btn-sm btn-primary" data-mesa-acao="colocar">Colocar ficha</button>
        <button class="btn btn-sm btn-secondary" data-mesa-acao="criar">Criar ficha</button>
      </div>
      <div id="mesa-aviso"></div>
      <div id="mesa-fichas"${mestre ? ' class="mesa-grade"' : ''}><p class="mesa-nota">Carregando as fichas…</p></div>
      ${mestre ? `
        <div class="card">
          <details class="card-recolhivel" data-details-id="mesa-sairam">
            <summary class="card-header card-recolhivel-titulo"><h2>Fichas que saíram</h2><span class="card-recolhivel-chevron">&#9660;</span></summary>
            <div id="mesa-sairam"></div>
          </details>
        </div>
        <button type="button" class="mesa-perigo" data-mesa-acao="excluir">Excluir mesa</button>` : ''}`;

    corpo.querySelector('[data-mesa-acao="colocar"]').addEventListener('click', () => _popupColocar(cid));
    corpo.querySelector('[data-mesa-acao="criar"]').addEventListener('click', () => _popupCriarFicha(cid));
    corpo.querySelector('[data-mesa-acao="excluir"]')?.addEventListener('click', () => _popupExcluir(cid, campanha.nome));

    if (mestre) {
      const convite = _ligarConvite(corpo, cid, campanha.codigo, atual);
      if (dados.convitePendente) convite({ ok: false, codigo: 'pendente' });
      _acompanharMestre(corpo, cid, atual, convite);
      _ligarSaidas(corpo, cid, atual);
    } else _acompanharJogador(corpo, cid, uid);
  });
}

/** Copia o texto; sem acesso à área de transferência, mostra-o para copiar à mão. */
async function _copiar(texto, sucesso) {
  try {
    await navigator.clipboard.writeText(texto);
    toast(sucesso, 'success');
  } catch {
    _abrirPopup('Copie o convite', `<p class="mesa-convite-texto">${escHtml(texto)}</p>`);
  }
}

/** Copia o link de convite do código. */
function _copiarLink(codigo) {
  _copiar(linkDeConvite(window.location.origin + window.location.pathname, codigo), 'Link copiado.');
}

/**
 * Liga os botões do card do convite. Devolve `aplicar(resposta)`, que leva à tela o código
 * de `trocarCodigo` ou `retirarJogador`; 'pendente' esconde o código e trava os botões.
 */
function _ligarConvite(corpo, cid, inicial, atual) {
  const card = corpo.querySelector('.mesa-convite');
  let codigo = inicial;
  /** Leva a resposta ao card: código novo com botões ativos, ou estado pendente. */
  const aplicar = (resposta) => {
    if (!resposta.ok && resposta.codigo !== 'pendente') return;
    // Tela redesenhada ou reaberta durante a ação: lê a mesa de novo.
    if (!atual()) {
      if (window.location.hash === `#campanha/${cid}`) _redesenhar();
      return;
    }
    const exibido = card.querySelector('.mesa-codigo');
    if (resposta.ok) codigo = resposta.codigo;
    exibido.textContent = resposta.ok ? codigo : CODIGO_PENDENTE;
    exibido.classList.toggle('pendente', !resposta.ok);
    card.querySelectorAll('.mesa-acoes button').forEach((el) => { el.disabled = !resposta.ok; });
  };
  card.querySelector('[data-mesa-acao="copiar-codigo"]').addEventListener('click',
    () => _copiar(codigo, 'Código copiado.'));
  card.querySelector('[data-mesa-acao="copiar-link"]').addEventListener('click', () => _copiarLink(codigo));
  card.querySelector('[data-mesa-acao="trocar-codigo"]').addEventListener('click',
    () => _popupTrocarCodigo(cid, aplicar));
  return aplicar;
}

/** Confirma a troca do código de convite. */
function _popupTrocarCodigo(cid, aplicar) {
  _confirmar({
    titulo: 'Trocar código',
    corpo: '<p>Os convites já enviados param de valer. Quem já está na mesa continua.</p>',
    botao: 'btn-confirmar-trocar-codigo', rotulo: 'Trocar código', trava: `convite:${cid}`,
  }, async ({ aberto }) => {
    const resposta = await trocarCodigo(cid);
    const concluiu = _concluiu(resposta, 'Código trocado.');
    aplicar(resposta);
    if (concluiu && aberto()) _fecharPopups();
  });
}

/** Popup de um jogador, com as fichas dele e a retirada; `lerFichas()` devolve null se não lidas. */
function _popupJogador(cid, jogador, lerFichas, aplicar) {
  const nome = jogador.nome || 'Jogador';
  const fichas = lerFichas();
  let resumo = FICHAS_NAO_LIDAS;
  if (fichas) {
    resumo = fichas.length
      ? `<p class="mesa-nota">Fichas na mesa</p>
        <ul class="mesa-popup-fichas">${fichas.map((f) => `<li>${escHtml(f.nome)}${f.classe ? ` · ${escHtml(f.classe)}` : ''}</li>`).join('')}</ul>`
      : '<p>Ainda sem ficha na mesa.</p>';
  }
  _abrirPopup(nome, resumo,
    `${BOTAO_CANCELAR}<button class="btn btn-danger" id="btn-retirar-jogador">Retirar da mesa</button>`);
  document.getElementById('btn-retirar-jogador').addEventListener('click',
    () => _popupRetirarJogador(cid, jogador.uid, nome, lerFichas(), aplicar));
}

/** Confirma a retirada do jogador e mostra o código novo. */
function _popupRetirarJogador(cid, uid, nome, fichas, aplicar) {
  let saem = FICHAS_NAO_LIDAS;
  if (fichas) {
    saem = fichas.length
      ? `<p>Fichas que saem: ${fichas.map((f) => escHtml(f.nome)).join(', ')}. Elas não são apagadas.</p>`
      : '<p>Nenhuma ficha deste jogador está na mesa.</p>';
  }
  _confirmar({
    titulo: 'Retirar da mesa',
    corpo: `<div class="mesa-popup-texto"><p>Retirar <strong>${escHtml(nome)}</strong> da mesa?</p>
      ${saem}<p>O código de convite será trocado.</p></div>`,
    botao: 'btn-confirmar-retirar-jogador', rotulo: 'Retirar', trava: `convite:${cid}`, perigo: true,
  }, async ({ aberto }) => {
    const resposta = await retirarJogador(cid, uid);
    const concluiu = _concluiu(resposta, 'Jogador retirado da mesa.');
    aplicar(resposta);
    if (!concluiu || !aberto()) return;
    _fecharPopups();
    if (resposta.ok) _popupCodigoNovo(nome, resposta.codigo);
  });
}

/** Mostra o código vigente depois da retirada, com as duas cópias. */
function _popupCodigoNovo(nome, codigo) {
  _abrirPopup('Jogador retirado',
    `<div class="mesa-popup-texto"><p><strong>${escHtml(nome)}</strong> saiu da mesa. Novo código de convite:</p></div>
     <strong class="mesa-codigo-novo">${escHtml(codigo)}</strong>
     <div class="mesa-acoes">
       <button class="btn btn-sm btn-secondary" data-mesa-acao="copiar-codigo-novo">Copiar código</button>
       <button class="btn btn-sm btn-secondary" data-mesa-acao="copiar-link-novo">Copiar link</button>
     </div>`,
    '<button class="btn btn-secondary" onclick="fecharModal()">Fechar</button>');
  document.querySelector('#modal-corpo [data-mesa-acao="copiar-codigo-novo"]')
    .addEventListener('click', () => _copiar(codigo, 'Código copiado.'));
  document.querySelector('#modal-corpo [data-mesa-acao="copiar-link-novo"]')
    .addEventListener('click', () => _copiarLink(codigo));
}

/** Popup de escolha da ficha, um card por ficha do aparelho. */
function _popupColocar(cid) {
  const fichas = listarPersonagens();
  const cards = fichas.map((p) => {
    const r = resumoDoPersonagem(p);
    // Removida pelo mestre, a ficha ainda aponta para a mesa: sem perfil, pode voltar.
    const aqui = p.campanha_id === cid && (!_naMesa || _naMesa.has(p.id));
    return `
      <button type="button" class="opcao-card${aqui ? ' bloqueada' : ''}" data-mesa-acao="escolher" data-pid="${escHtml(p.id)}"${aqui ? ' disabled' : ''}>
        <span class="opcao-nome">${escHtml(r.nome)}</span>
        <span class="opcao-resumo">${escHtml(r.classe)}${aqui ? ' · já está nesta mesa' : ''}</span>
      </button>`;
  }).join('');
  _abrirPopup('Colocar ficha na mesa',
    `${AVISO_FICHA_INTEIRA}${fichas.length
      ? `<div class="opcao-grid ampla">${cards}</div>`
      : '<p>Nenhuma ficha neste aparelho. Use "Criar ficha".</p>'}`,
    BOTAO_CANCELAR);
  document.querySelectorAll('#modal-corpo [data-mesa-acao="escolher"]').forEach((el) => {
    el.addEventListener('click', () => _popupFicha(cid, fichas.find((p) => p.id === el.dataset.pid)));
  });
}

/** Popup com os dados da ficha escolhida e a confirmação. */
function _popupFicha(cid, p) {
  if (!p) return;
  const r = resumoDoPersonagem(p);
  _confirmar({
    titulo: r.nome,
    corpo: `<p>${escHtml(r.classe)} · PV ${r.pvAtual}/${r.pvMax}</p>
      ${p.campanha_id && p.campanha_id !== cid ? '<p>Ela sai da mesa em que está.</p>' : ''}${AVISO_FICHA_INTEIRA}`,
    botao: 'btn-confirmar-colocar',
    rotulo: 'Colocar na mesa',
    trava: `colocar:${p.id}`,
  }, async ({ aberto }) => {
    if (_concluiu(await vincularPersonagem(cid, p), `${r.nome} entrou na mesa.`) && aberto()) _fecharPopups();
  });
}

/** Avisa o que o mestre verá antes de abrir o criador pela mesa. */
function _popupCriarFicha(cid) {
  _confirmar({
    titulo: 'Criar ficha na mesa', corpo: AVISO_FICHA_INTEIRA,
    botao: 'btn-confirmar-criar-ficha', rotulo: 'Criar ficha',
  }, async () => {
    _fecharPopups();
    window.navegar(`criar/${cid}`);
  });
}

/** Confirma e exclui a mesa. */
function _popupExcluir(cid, nome) {
  _confirmar({
    titulo: 'Excluir mesa',
    corpo: `<p>Excluir a mesa <strong>${escHtml(nome || 'Mesa')}</strong>?</p>
      <p>As fichas dos jogadores não são apagadas. O histórico de alterações desta mesa será perdido.</p>`,
    botao: 'btn-confirmar-excluir-mesa', rotulo: 'Excluir mesa', trava: `excluir:${cid}`, perigo: true,
  }, async ({ mesmaTela, aberto }) => {
    // As escutas param antes (a exclusão apaga o que elas leem) e a tela deixa de parecer ao vivo.
    encerrarEscutas();
    document.getElementById('mesa-corpo').innerHTML = NOTA_EXCLUINDO;
    const resposta = await excluirCampanha(cid);
    const concluiu = _concluiu(resposta, 'Mesa excluída.') && resposta.ok;
    if (!mesmaTela()) {
      // Voltou à mesa durante a exclusão: redesenha depois que `_confirmar` solta a trava.
      setTimeout(() => { if (window.location.hash === `#campanha/${cid}`) _redesenhar(); });
      return;
    }
    if (aberto()) _fecharPopups();
    if (concluiu) window.navegar('campanhas');
    else _redesenhar();
  });
}

/** Confirma a saída de uma ficha: retirada pelo dono ou remoção pelo mestre. */
function _popupSaida(cid, pid, nome, propria) {
  _confirmar({
    titulo: propria ? 'Retirar minha ficha' : 'Remover ficha',
    corpo: `<p>Tirar <strong>${escHtml(nome)}</strong> da mesa? A ficha não é apagada.</p>`,
    botao: propria ? 'btn-confirmar-retirar' : 'btn-confirmar-remover',
    rotulo: propria ? 'Retirar' : 'Remover',
    trava: `saida:${pid}`,
    perigo: true,
  }, async ({ aberto }) => {
    if (_concluiu(await retirarPersonagem(cid, pid), 'Ficha fora da mesa.') && aberto()) _fecharPopups();
  });
}

/** HTML do avatar; imagem só quando é `data:image/`. */
function _avatar(nome, imagem) {
  const segura = typeof imagem === 'string' && imagem.startsWith('data:image/');
  return `<div class="char-avatar">${segura ? `<img src="${escHtml(imagem)}" alt="">` : escHtml(nome.charAt(0).toUpperCase())}</div>`;
}

/** Troca a tela pelo aviso de que o jogador saiu da mesa, sem escutas nem popups dela. */
function _avisarSaida(corpo) {
  encerrarEscutas();
  _novaVisita();
  corpo.innerHTML = `<div class="empty-state"><p>Você não está mais nesta mesa.</p>
    <button class="btn btn-secondary" id="btn-ver-mesas">Ver minhas mesas</button></div>`;
  corpo.querySelector('#btn-ver-mesas').addEventListener('click', () => window.navegar('campanhas'));
}

/** Escreve no título da seção quantas fichas há na mesa. */
function _contarFichas(corpo, total) {
  corpo.querySelector('#mesa-fichas-titulo').textContent = `Fichas na mesa (${total})`;
}

/** Visão do jogador: nome, classe e imagem de quem está na mesa. */
function _acompanharJogador(corpo, cid, uid) {
  const lista = corpo.querySelector('#mesa-fichas');
  _parar.push(escutarMinhaInscricao(cid, () => _avisarSaida(corpo)));
  _parar.push(escutarPerfis(cid, (perfis) => {
    _naMesa = new Set(perfis.map((p) => p.pid));
    _contarFichas(corpo, perfis.length);
    lista.innerHTML = perfis.length
      ? perfis.map((p) => `
        <div class="card mesa-perfil" data-pid="${escHtml(p.pid)}">
          ${_avatar(p.nome || 'Sem nome', p.imagem)}
          <div class="char-info">
            <div class="char-nome">${escHtml(p.nome || 'Sem nome')}</div>
            <div class="char-detalhe">${escHtml(p.classe)}</div>
          </div>
          ${p.dono_uid === uid ? '<button class="btn btn-sm btn-danger" data-ficha-mesa-acao="retirar">Retirar minha ficha</button>' : ''}
        </div>`).join('')
      : '<div class="empty-state"><p>Nenhuma ficha na mesa ainda.</p></div>';
    lista.querySelectorAll('[data-ficha-mesa-acao="retirar"]').forEach((el) => {
      const pid = el.closest('.mesa-perfil').dataset.pid;
      el.addEventListener('click', () => _popupSaida(cid, pid, perfis.find((p) => p.pid === pid)?.nome || 'Sem nome', true));
    });
  }, (mensagem) => { lista.innerHTML = _erro(mensagem); }));
}

/** Lista, ao abrir o bloco, as fichas que saíram da mesa; cada card abre o histórico. */
function _ligarSaidas(corpo, cid, atual) {
  const bloco = corpo.querySelector('details[data-details-id="mesa-sairam"]');
  const lista = corpo.querySelector('#mesa-sairam');
  bloco.addEventListener('toggle', async () => {
    if (!bloco.open) return;
    lista.innerHTML = '<p class="mesa-nota">Carregando…</p>';
    const resposta = await listarFichasQueSairam(cid);
    if (!atual()) return;
    if (!resposta.ok) {
      lista.innerHTML = _erro(resposta.erro);
      return;
    }
    lista.innerHTML = resposta.fichas.length
      ? resposta.fichas.map((f) => `
        <button type="button" class="card mesa-card" data-mesa-acao="historico-saida" data-pid="${escHtml(f.pid)}">
          <span class="char-nome">${escHtml(f.nome)}</span>
          <span class="char-detalhe">Ver histórico</span>
        </button>`).join('')
      : '<p class="mesa-nota">Nenhuma ficha saiu desta mesa.</p>';
    lista.querySelectorAll('[data-mesa-acao="historico-saida"]').forEach((el) => {
      el.addEventListener('click', () => _popupHistorico(cid, el.dataset.pid, el.querySelector('.char-nome').textContent));
    });
  });
}

/** Popup com o histórico de uma ficha, em páginas. */
function _popupHistorico(cid, pid, nome) {
  _abrirPopup(`Histórico: ${nome}`,
    `<div data-historico-lista><p class="mesa-nota">Carregando o histórico…</p></div>
     <div data-historico-erro></div>
     <button type="button" class="btn btn-sm btn-secondary" data-historico-acao="mais" hidden>Carregar mais</button>`,
    '<button class="btn btn-secondary" data-fechar-historico onclick="fecharModal()">Fechar</button>');
  const lista = document.querySelector('#modal-corpo [data-historico-lista]');
  const mais = document.querySelector('#modal-corpo [data-historico-acao="mais"]');
  const erro = document.querySelector('#modal-corpo [data-historico-erro]');
  const visita = _visita;
  let entradas = [];
  let cursor;

  /** Lê a página seguinte; resposta de popup já fechado ou de outra tela é descartada. */
  const carregar = async () => {
    mais.disabled = true;
    const pagina = await listarHistorico(cid, pid, { apos: cursor });
    if (visita !== _visita || !lista.isConnected) return;
    mais.disabled = false;
    mais.textContent = pagina.ok ? 'Carregar mais' : 'Tentar de novo';
    erro.innerHTML = pagina.ok ? '' : _erro(pagina.erro);
    if (!pagina.ok) {
      // As entradas já mostradas ficam; a primeira página tira o "Carregando".
      if (!entradas.length) lista.innerHTML = '';
      mais.hidden = false;
      return;
    }
    entradas = [...entradas, ...pagina.entradas];
    cursor = pagina.cursor;
    lista.innerHTML = htmlEntradas(entradas);
    mais.hidden = !pagina.temMais;
  };
  mais.addEventListener('click', carregar);
  carregar();
}

/** HTML com que cada nó de lista foi desenhado. */
const _desenhado = new WeakMap();

/**
 * Leva a `caixa` aos `itens` ({chave, html}), identificados por `data-{atributo}`: nó igual é mantido.
 * O foco perdido volta ao botão de mesmo `data-{acao}` do item.
 */
function _atualizarItens(caixa, atributo, acao, itens) {
  const focado = caixa.contains(document.activeElement) ? document.activeElement : null;
  const chaveFocada = focado?.closest(`[data-${atributo}]`)?.dataset[atributo];
  const acaoFocada = focado?.getAttribute(`data-${acao}`);
  const chaves = new Set(itens.map((i) => i.chave));
  const nos = new Map();
  // Sai o que não está mais na lista, inclusive a mensagem de vazio, carregando ou erro.
  [...caixa.children].forEach((no) => {
    if (chaves.has(no.dataset[atributo])) nos.set(no.dataset[atributo], no);
    else no.remove();
  });
  let posicao = caixa.firstElementChild;
  itens.forEach(({ chave, html }) => {
    let no = nos.get(chave);
    if (!no || _desenhado.get(no) !== html) {
      const molde = document.createElement('template');
      molde.innerHTML = html.trim();
      const novo = molde.content.firstElementChild;
      _desenhado.set(novo, html);
      if (no) {
        if (no === posicao) posicao = novo;
        no.replaceWith(novo);
      }
      no = novo;
    }
    // Só move quem está fora do lugar: mover um nó tira o foco dele.
    if (no === posicao) posicao = no.nextElementSibling;
    else caixa.insertBefore(no, posicao);
  });
  if (!focado || document.activeElement === focado || !chaves.has(chaveFocada)) return;
  const item = [...caixa.children].find((no) => no.dataset[atributo] === chaveFocada);
  const seletor = `[data-${acao}="${acaoFocada}"]`;
  (item.matches(seletor) ? item : item.querySelector(seletor))?.focus({ preventScroll: true });
}

/** Visão do mestre: um cartão por ficha, ao vivo, com aviso de dado não confirmado. */
function _acompanharMestre(corpo, cid, atual, aplicarConvite) {
  const lista = corpo.querySelector('#mesa-fichas');
  const aviso = corpo.querySelector('#mesa-aviso');
  const classes = new Map();
  const feras = { pedidas: false, concluidas: false };
  let fichas = null;
  let perfis = [];
  let caiu = false;
  let jogadores = null;
  let perfisLidos = false;
  let perfisFalharam = false;
  let itens = [];
  const caixaJogadores = corpo.querySelector('.mesa-jogadores-lista');

  /** Fichas do jogador pelos perfis recebidos agora; null enquanto não lidos ou com falha. */
  const fichasDe = (uid) => (perfisLidos
    ? perfis.filter((p) => p.dono_uid === uid).map((p) => ({ nome: p.nome || 'Sem nome', classe: p.classe }))
    : null);

  /** Redesenha a lista de jogadores e o número do título, com as fichas dos perfis. */
  const desenharJogadores = () => {
    if (!atual() || !jogadores) return;
    const area = corpo.querySelector('#mesa-jogadores');
    area.querySelector('h3').textContent = `Jogadores (${jogadores.length})`;
    if (!jogadores.length) {
      caixaJogadores.innerHTML = '<p class="mesa-nota">Ninguém entrou ainda.</p>';
      return;
    }
    _atualizarItens(caixaJogadores, 'uid', 'jogador-acao', jogadores.map((j) => {
      const nomes = fichasDe(j.uid)?.map((f) => f.nome).join(', ');
      const semLeitura = perfisFalharam ? 'fichas não carregadas' : 'Carregando fichas…';
      return {
        chave: j.uid,
        html: `
        <button type="button" class="mesa-jogador" data-uid="${escHtml(j.uid)}" data-jogador-acao="abrir">
          <span class="mesa-jogador-nome">${escHtml(j.nome || 'Jogador')}</span>
          <span class="mesa-jogador-fichas">${escHtml(perfisLidos ? nomes || 'Sem ficha' : semLeitura)}</span>
        </button>`,
      };
    }));
  };

  /** Redesenha os cartões com o último estado recebido. */
  const desenhar = () => {
    if (!atual() || !fichas) return;
    _contarFichas(corpo, fichas.length);
    if (!fichas.length) {
      lista.innerHTML = '<div class="empty-state"><p>Nenhuma ficha na mesa ainda.</p></div>';
      return;
    }
    const semRede = caiu || navigator.onLine === false;
    itens = fichas.map((f) => _itemDoMestre(f, perfis, classes, feras, semRede || f.doCache));
    _atualizarItens(lista, 'pid', 'ficha-mesa-acao',
      ordenarParaMestre(itens).map((i) => ({ chave: i.pid, html: i.html })));
  };

  // Delegação: os nós são trocados a cada atualização e a ação usa os dados do momento do clique.
  caixaJogadores.addEventListener('click', (evento) => {
    const uid = evento.target.closest('[data-jogador-acao="abrir"]')?.dataset.uid;
    const jogador = jogadores?.find((j) => j.uid === uid);
    if (jogador) _popupJogador(cid, jogador, () => fichasDe(uid), aplicarConvite);
  });
  lista.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-ficha-mesa-acao]');
    if (!botao) return;
    const pid = botao.closest('.mesa-ficha').dataset.pid;
    const nome = itens.find((i) => i.pid === pid)?.nome || 'Ficha';
    const acao = botao.dataset.fichaMesaAcao;
    if (acao === 'ver') window.navegar(`mesaficha/${cid}/${pid}`);
    else if (acao === 'historico') _popupHistorico(cid, pid, nome);
    else if (acao === 'remover') _popupSaida(cid, pid, nome, false);
  });

  _parar.push(escutarFichas(cid, (recebidas) => {
    fichas = recebidas;
    desenhar();
    // Os espaços de magia dependem do JSON da classe: redesenha quando ele chega.
    _carregarClasses(recebidas, classes).then((novas) => { if (novas) desenhar(); });
    _carregarFeras(recebidas, feras)?.then(desenhar);
  }, (mensagem) => {
    caiu = true;
    aviso.innerHTML = _erro(`A atualização ao vivo parou: ${mensagem}`);
    if (fichas) desenhar();
    else lista.innerHTML = '';
  }));
  // Os perfis dão o nome ao cartão da ficha que não pôde ser lida.
  _parar.push(escutarPerfis(cid, (recebidos) => {
    perfis = recebidos;
    perfisLidos = true;
    perfisFalharam = false;
    _naMesa = new Set(recebidos.map((p) => p.pid));
    desenhar();
    desenharJogadores();
  }, () => {
    perfisLidos = false;
    perfisFalharam = true;
    desenharJogadores();
  }));
  _parar.push(escutarJogadores(cid, (recebidos) => {
    jogadores = recebidos;
    desenharJogadores();
  }, (mensagem) => {
    jogadores = null;
    if (!atual()) return;
    corpo.querySelector('#mesa-jogadores h3').textContent = 'Jogadores';
    corpo.querySelector('.mesa-jogadores-lista').innerHTML = _erro(mensagem);
  }));

  window.addEventListener('online', desenhar);
  window.addEventListener('offline', desenhar);
  _parar.push(() => {
    window.removeEventListener('online', desenhar);
    window.removeEventListener('offline', desenhar);
  });
}

/** Carrega as classes ainda não vistas; devolve true se o mapa mudou. */
async function _carregarClasses(fichas, classes) {
  let nomes = [];
  try {
    // Só nomes conhecidos: o nome vem da ficha alheia e compõe o caminho do arquivo.
    nomes = fichas.flatMap((f) => (f.ficha ? classesDe(f.ficha).map((c) => c.classe) : []))
      .filter((nome) => Object.hasOwn(CLASSES_INFO, nome) && !classes.has(nome));
  } catch {
    return false;
  }
  await Promise.all([...new Set(nomes)].map(async (nome) => {
    const dados = await getClasse(nome).catch(() => null);
    if (dados) classes.set(nome, dados);
  }));
  return nomes.some((nome) => classes.has(nome));
}

/** Nome da forma ativa da ficha alheia; '' fora da forma ou com dado inesperado. */
function _nomeDaForma(ficha) {
  const nome = ficha && estadoFormaSelvagem(ficha)?.forma;
  return typeof nome === 'string' ? nome : '';
}

/**
 * Pede as Feras uma vez por tela, só quando há ficha em forma. Devolve a promessa do pedido,
 * resolvida com sucesso ou erro; undefined se não houve pedido agora.
 */
function _carregarFeras(fichas, feras) {
  if (feras.pedidas || !fichas.some((f) => _nomeDaForma(f.ficha))) return undefined;
  feras.pedidas = true;
  return carregarCriaturasFamiliar()
    .catch((err) => console.warn('Mesa: Feras não carregadas:', err?.message))
    .then(() => { feras.concluidas = true; });
}

/** Situação da forma no cartão: null fora dela; `estado` é 'carregando', 'pronta' ou 'indisponivel'. */
function _forma(ficha, feras) {
  const nome = _nomeDaForma(ficha);
  if (!nome) return null;
  const criatura = criaturasApendice().find((c) => c.nome === nome);
  if (criatura) return { nome, estado: 'pronta', criatura };
  return { nome, estado: feras.concluidas ? 'indisponivel' : 'carregando' };
}

/** Monta o cartão de uma ficha; o erro de uma não afeta as outras. */
function _itemDoMestre(entrada, perfis, classes, feras, semConfirmacao) {
  const perfil = perfis.find((p) => p.pid === entrada.pid);
  const nome = perfil?.nome || 'Ficha';
  const nota = semConfirmacao
    ? '<p class="mesa-alerta">Sem confirmação do servidor: os dados podem estar desatualizados.</p>' : '';
  /** Envolve o conteúdo no cartão, com o aviso e os botões de histórico e remover. */
  const cartao = (conteudo, legivel = false) => `
    <div class="card mesa-ficha" data-pid="${escHtml(entrada.pid)}">
      ${conteudo}${nota}
      <div class="mesa-ficha-pe">
        ${legivel ? '<button class="btn btn-sm btn-primary" data-ficha-mesa-acao="ver">Ver ficha</button>' : ''}
        <button class="btn btn-sm btn-secondary" data-ficha-mesa-acao="historico">Histórico</button>
        <button type="button" class="mesa-perigo" data-ficha-mesa-acao="remover">Remover</button>
      </div>
    </div>`;
  /** Cartão só com o nome e o motivo da falha. */
  const falha = (mensagem) => ({
    pid: entrada.pid, nome,
    html: cartao(`<div class="char-nome">${escHtml(nome)}</div><p class="mesa-alerta">${escHtml(mensagem)}</p>`),
  });

  if (entrada.erro) return falha(entrada.erro);
  if (!entrada.ficha) return falha('Carregando a ficha…');
  try {
    const resumo = resumoDoPersonagem(entrada.ficha);
    return { ...resumo, pid: entrada.pid, html: cartao(_resumoHtml(entrada.ficha, resumo, classes, _forma(entrada.ficha, feras)), true) };
  } catch (err) {
    console.warn('Mesa: cartão não montado:', err?.message);
    return falha('A ficha tem dados inesperados.');
  }
}

/** CA pelo cálculo da ficha ou da forma; '—' carregando a Fera ou quando os dados não permitem. */
function _ca(ficha, forma) {
  if (forma?.estado === 'carregando') return '—';
  try {
    const passivos = resolverPassivosTalentos(ficha);
    const ca = Number(forma?.estado === 'pronta'
      ? caEmForma(ficha, forma.criatura, passivos) : calcCA(ficha, passivos));
    return Number.isFinite(ca) ? ca : '—';
  } catch {
    return '—';
  }
}

/** Percepção passiva pelo cálculo da ficha ou da forma; '—' como em `_ca`. */
function _percepcao(ficha, forma) {
  if (forma?.estado === 'carregando') return '—';
  try {
    // Mesmas opções de `listaDeSentidos()`: Fúria e Conhecimento Primordial.
    const valor = Number(forma?.estado === 'pronta'
      ? passivaEmForma(ficha, lerBlocoFera(forma.criatura), 'Percepção', {
        emFuria: temClasse(ficha, 'Bárbaro') && ficha.recursos?.furia_ativa === true,
        forcaPrimordialAtiva: forcaPrimordialAtiva(ficha),
      })
      : calcPercepcaoPassiva(ficha));
    return Number.isFinite(valor) ? valor : '—';
  } catch {
    return '—';
  }
}

/** PV atual e máximo como a ficha os grava; null no que falta ou não é número. */
function _pv(ficha) {
  // Lê o valor como número; null se vazio ou não numérico (`Number('')` vale 0).
  const ler = (v) => ((typeof v === 'number' || (typeof v === 'string' && v.trim())) && Number.isFinite(Number(v))
    ? Number(v) : null);
  return { atual: ler(ficha.pv_atual), maximo: ler(ficha.pv_max_override || ficha.pv_max) };
}

/** Número de PV com a barra; até 25% é `baixo`, até 50% é `meio`. */
function _pvHtml(ficha) {
  const { atual, maximo } = _pv(ficha);
  const temporario = Number(ficha.pv_temporario) || 0;
  const fracao = atual !== null && maximo > 0 ? Math.min(1, Math.max(0, atual / maximo)) : null;
  let estado = '';
  if (fracao !== null && fracao <= 0.5) estado = fracao <= 0.25 ? ' baixo' : ' meio';
  const largura = Math.round((fracao ?? 0) * 10000) / 100;
  return `
    <div>
      <div class="mesa-pv">
        <span>PV</span>
        <span><b>${atual ?? '—'}</b> / ${maximo ?? '—'}${temporario > 0 ? ` (+${temporario} temp.)` : ''}</span>
      </div>
      <div class="mesa-barra${estado}" role="img" aria-label="PV ${atual ?? '—'} de ${maximo ?? '—'}"><i style="width: ${largura}%"></i></div>
    </div>`;
}

/** Espaços de magia disponíveis por círculo, ex.: {rotulo: '1º', valor: '2/4'}; [] sem espaços. */
function _espacos(ficha, classes) {
  try {
    // Cópia: a migração do formato antigo escreve no objeto.
    const copia = JSON.parse(JSON.stringify(ficha));
    migrarEspacosDeMagia(copia);
    return montarReservasDeEspacos(copia, classes)
      .map((r) => ({ rotulo: `${r.fonte === 'pacto' ? 'Pacto ' : ''}${r.circulo}º`, valor: `${r.disponiveis}/${r.total}` }));
  } catch {
    return [];
  }
}

/** Nome da magia em concentração, ou ''. */
function _concentracao(ficha) {
  const efeitos = Array.isArray(ficha.efeitos_magicos) ? ficha.efeitos_magicos : [];
  const nome = efeitos.find((e) => e?.concentracao)?.nome;
  return typeof nome === 'string' ? nome.replace(/ \(.*\)$/, '') : '';
}

/** Data e hora curtas; '—' quando o carimbo não é uma data. */
function _quando(iso) {
  const data = new Date(iso);
  return iso && !Number.isNaN(data.getTime())
    ? data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : '—';
}

/** Conteúdo do cartão do mestre; destaques e espaços só aparecem quando existem. */
function _resumoHtml(ficha, resumo, classes, forma) {
  const exaustao = Number(ficha.exaustao) || 0;
  const condicoes = exaustao > 0
    ? [...resumo.condicoes.filter((c) => c !== 'Exaustão'), `Exaustão ${exaustao}`]
    : resumo.condicoes;
  const concentracao = _concentracao(ficha);
  const aviso = forma?.estado === 'indisponivel' ? ' · números da Fera indisponíveis' : '';
  const destaques = [
    ...(forma ? [`<span>Forma Selvagem: ${escHtml(forma.nome)}${aviso}</span>`] : []),
    ...(concentracao ? [`<span class="concentracao">Concentração: ${escHtml(concentracao)}</span>`] : []),
    ...condicoes.map((c) => `<span>${escHtml(c)}</span>`),
  ].join('');
  const espacos = _espacos(ficha, classes)
    .map((e) => `<span>${escHtml(e.rotulo)} <b>${escHtml(e.valor)}</b></span>`).join(' ');
  return `
    <div class="mesa-ficha-topo">
      ${_avatar(resumo.nome, ficha.imagem)}
      <div class="char-info">
        <div class="char-nome">${escHtml(resumo.nome)}</div>
        <div class="char-detalhe">${escHtml(resumo.classe)}</div>
      </div>
      <div class="mesa-numeros">
        <div class="mesa-ca"><span>CA</span> <b>${_ca(ficha, forma)}</b></div>
        <div class="mesa-percepcao" title="Percepção passiva"><span>Percep. pass.</span> <b>${_percepcao(ficha, forma)}</b></div>
      </div>
    </div>
    ${_pvHtml(ficha)}
    ${destaques ? `<div class="mesa-destaques">${destaques}</div>` : ''}
    ${espacos ? `<div class="mesa-espacos"><span>Espaços</span> ${espacos}</div>` : ''}
    <p class="mesa-nota">Última alteração: ${escHtml(_quando(resumo.atualizado_em))}</p>`;
}

// --- Ficha inteira (mestre) ---

const INDISPONIVEL = 'Esta ficha não está disponível: ela saiu da mesa ou o seu acesso terminou.';
const SEM_REDE = 'Sem conexão com a nuvem. A ficha aparece quando a rede voltar.';
const SEM_CONFIRMACAO = '<p class="mesa-alerta">Sem confirmação do servidor: os dados podem estar desatualizados.</p>';
let _vigiaConta = false;

/** Redesenha a ficha alheia se a conta mudar; esta tela não entra na sincronização de `conta.js`. */
function _vigiarConta() {
  if (_vigiaConta) return;
  _vigiaConta = true;
  onAuthChange((usuario) => {
    if (window.location.hash.startsWith('#mesaficha/') && (usuario?.uid ?? '') !== _conta) _redesenhar();
  });
}

/** Tela `#mesaficha/{cid}/{pid}`: a ficha inteira, ao vivo e somente leitura. */
export async function renderFichaDaMesa(container, rota) {
  const [cid, pid] = String(rota).split('/');
  const geracao = _geracao;
  const atual = () => geracao === _geracao;
  container.innerHTML = `<div id="mesa-ficha-aviso"></div>
    <div id="mesa-ficha-conteudo"><p class="mesa-nota">Carregando a ficha…</p></div>`;
  const aviso = container.querySelector('#mesa-ficha-aviso');
  const conteudo = container.querySelector('#mesa-ficha-conteudo');
  await iniciarAuth().catch(() => {});
  if (!atual()) return;
  const usuario = getUsuario();
  if (_conta !== null && _conta !== (usuario?.uid ?? '')) _novaVisita();
  _conta = usuario?.uid ?? '';
  _vigiarConta();
  if (!usuario) {
    conteudo.innerHTML = '<div class="empty-state"><p>Entre com sua conta, em Mesas, para ver a ficha.</p></div>';
    return;
  }

  let exibida = '';
  let doCache = false;

  /** Mostra o aviso de dado não confirmado, ou o limpa. */
  const avisar = () => {
    if (!exibida) return;
    aviso.innerHTML = doCache || navigator.onLine === false ? SEM_CONFIRMACAO : '';
  };
  /** Tira a ficha da tela, com o motivo. */
  const descartar = (mensagem) => {
    exibida = '';
    encerrarLeitura();
    window.definirTituloHeader?.('Ficha');
    conteudo.innerHTML = '';
    aviso.innerHTML = _erro(mensagem);
  };

  _parar.push(encerrarLeitura);
  _parar.push(escutarFichas(cid, (fichas, listaDoCache) => {
    if (!atual()) return;
    const entrada = fichas.find((f) => f.pid === pid);
    if (!entrada) {
      // Lista só do cache não diz que a ficha saiu da mesa.
      if (!listaDoCache) return descartar(INDISPONIVEL);
      doCache = true;
      if (!exibida) aviso.innerHTML = _erro(SEM_REDE);
      return avisar();
    }
    if (entrada.erro) return descartar(entrada.erro);
    if (!entrada.ficha) return;
    doCache = entrada.doCache;
    const recebida = JSON.stringify(entrada.ficha);
    if (recebida !== exibida) {
      if (!exibida) aviso.innerHTML = '';
      exibida = recebida;
      renderSheet(conteudo, pid, { personagem: entrada.ficha, somenteLeitura: true });
    }
    avisar();
  }, (mensagem) => { if (atual()) descartar(mensagem); }));

  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  _parar.push(() => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  });
}
