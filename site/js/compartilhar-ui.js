// Popups de compartilhar uma ficha e de abrir uma ficha por código.
import { iniciarAuth, getUsuario, loginComGoogle } from './auth.js';
import { codigoDaFicha, compartilharFicha, encerrarCompartilhamento } from './compartilhar.js';
import { codigoDaEntrada, formatarCodigo, linkDaFicha } from './regras-compartilhar.js';
import { abrirModal, escHtml, toast } from './utils.js';

/** Popup ainda na tela: fechado ou substituído, a resposta atrasada é descartada. */
const _aberto = (popup) => popup.isConnected && popup.getClientRects().length > 0;

/** Escreve a falha no popup. */
function _erro(popup, mensagem) {
  popup.querySelector('[role="alert"]').textContent = mensagem;
}

/** Troca o conteúdo do popup, mantendo o espaço da mensagem de erro. */
function _pintar(popup, html) {
  popup.innerHTML = `${html}<p class="compartilhar-erro" role="alert"></p>`;
}

/** Tela conforme a conta aberta e o registro local: entrar, criar ou código. */
function _desenhar(popup, pid) {
  if (!getUsuario()) {
    _pintar(popup, `<p>Entre com sua conta para compartilhar.</p>
      <div class="compartilhar-acoes">
        <button type="button" class="btn btn-primary" data-compartilhar-acao="entrar">Entrar com Google</button>
      </div>`);
    return;
  }
  const codigo = codigoDaFicha(pid);
  if (!codigo) {
    _pintar(popup, `<p>Quem tiver o link vê a ficha e pode salvar uma cópia. Suas anotações não vão junto.</p>
      <div class="compartilhar-acoes">
        <button type="button" class="btn btn-primary" data-compartilhar-acao="criar">Criar link</button>
      </div>`);
    return;
  }
  _pintar(popup, `<span class="mesa-nota">Código</span>
    <strong class="mesa-codigo">${escHtml(formatarCodigo(codigo))}</strong>
    <div class="compartilhar-acoes">
      <button type="button" class="btn btn-primary" data-compartilhar-acao="copiar-link">Copiar link</button>
      <button type="button" class="btn btn-secondary" data-compartilhar-acao="copiar-codigo">Copiar código</button>
    </div>
    <div data-compartilhar-manual></div>
    <p>A pessoa vê sempre a versão atual.</p>
    <div class="compartilhar-acoes">
      <button type="button" class="btn btn-danger" data-compartilhar-acao="encerrar">Encerrar compartilhamento</button>
    </div>`);
}

/** Pede a confirmação antes de encerrar. */
function _confirmarEncerramento(popup) {
  _pintar(popup, `<p>O link para de funcionar. As cópias já salvas continuam com quem salvou.</p>
    <div class="compartilhar-acoes">
      <button type="button" class="btn btn-danger" data-compartilhar-acao="confirmar-encerrar">Encerrar compartilhamento</button>
      <button type="button" class="btn btn-secondary" data-compartilhar-acao="cancelar-encerrar">Cancelar</button>
    </div>`);
}

/** Roda a operação com os botões travados; devolve null se o popup saiu da tela antes da resposta. */
async function _executar(popup, operacao) {
  const botoes = popup.querySelectorAll('button');
  botoes.forEach((b) => { b.disabled = true; });
  _erro(popup, '');
  const resposta = await operacao();
  if (!_aberto(popup)) return null;
  botoes.forEach((b) => { b.disabled = false; });
  return resposta;
}

/** Login pelo Google, com a falha devolvida no formato das demais ações. */
async function _entrar() {
  try {
    await loginComGoogle();
    return { ok: true };
  } catch (err) {
    if (err?.code === 'auth/popup-closed-by-user') return { ok: false, erro: 'Login cancelado.' };
    console.warn('Erro no login:', err);
    return { ok: false, erro: 'Não foi possível entrar. Tente de novo.' };
  }
}

/** Copia o texto; sem acesso à área de transferência, mostra-o para copiar à mão. */
async function _copiar(popup, texto, sucesso) {
  try {
    await navigator.clipboard.writeText(texto);
    toast(sucesso, 'success');
  } catch {
    const manual = popup.querySelector('[data-compartilhar-manual]');
    if (manual) manual.innerHTML = `<p class="mesa-nota">Copie à mão:</p><p class="mesa-convite-texto">${escHtml(texto)}</p>`;
  }
}

/** Executa a ação do botão clicado no popup. */
async function _acao(popup, pid, acao) {
  if (acao === 'copiar-link' || acao === 'copiar-codigo') {
    const codigo = codigoDaFicha(pid);
    // Compartilhamento encerrado em outra aba ou aparelho com o popup aberto.
    if (!codigo) _desenhar(popup, pid);
    else if (acao === 'copiar-codigo') await _copiar(popup, formatarCodigo(codigo), 'Código copiado.');
    else await _copiar(popup, linkDaFicha(`${location.origin}${location.pathname}`, codigo), 'Link copiado.');
  } else if (acao === 'encerrar') {
    _confirmarEncerramento(popup);
  } else if (acao === 'cancelar-encerrar') {
    _desenhar(popup, pid);
  } else {
    const operacoes = {
      entrar: _entrar,
      criar: () => compartilharFicha(pid),
      'confirmar-encerrar': () => encerrarCompartilhamento(pid),
    };
    const resposta = await _executar(popup, operacoes[acao]);
    if (!resposta) return;
    if (resposta.ok) _desenhar(popup, pid);
    else _erro(popup, resposta.erro);
  }
}

/** Abre o popup de compartilhamento da ficha. */
export async function abrirCompartilhar(ficha) {
  abrirModal(
    `Compartilhar ${ficha.nome || 'personagem'}`,
    '<div data-compartilhar-popup><p class="mesa-nota">Carregando…</p></div>'
  );
  const popup = document.querySelector('#modal-corpo [data-compartilhar-popup]');
  popup.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-compartilhar-acao]');
    if (botao) _acao(popup, ficha.id, botao.dataset.compartilharAcao);
  });
  // A sessão salva só é conhecida depois que o Firebase responde.
  await iniciarAuth();
  if (popup.isConnected) _desenhar(popup, ficha.id);
}

/** Abre o popup que leva à ficha de um código ou link colado. */
export function abrirComCodigo() {
  abrirModal(
    'Abrir com código',
    `<div data-compartilhar-popup>
       <label for="campo-codigo-ficha">Código ou link da ficha</label>
       <input type="text" id="campo-codigo-ficha" class="form-input" autocomplete="off" spellcheck="false">
       <p class="compartilhar-erro" role="alert"></p>
     </div>`,
    `<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
     <button class="btn btn-primary" id="btn-confirmar-codigo">Abrir</button>`
  );
  const popup = document.querySelector('#modal-corpo [data-compartilhar-popup]');
  const campo = document.getElementById('campo-codigo-ficha');
  /** Entrada sem código válido mantém o popup aberto. */
  const confirmar = () => {
    const codigo = codigoDaEntrada(campo.value);
    if (!codigo) {
      _erro(popup, 'Nenhuma ficha com esse código.');
      return;
    }
    window.fecharModal();
    window.navegar(`compartilhada/${codigo}`);
  };
  document.getElementById('btn-confirmar-codigo').addEventListener('click', confirmar);
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmar(); });
  campo.focus();
}
