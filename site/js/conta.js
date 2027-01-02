// ============================================================
// Conta Google e sincronização, usadas pela tela inicial e pela tela Personagens
// ============================================================
import { listarPersonagens, atualizarListaLocal, backupPersonagensLocais, restaurarPersonagensLocais } from './store.js';
import { enfileirarSync, obterIdsPendentesRemocao, resolverSeConflito } from './sync.js';
import { toast, escHtml } from './utils.js';
import { iniciarAuth, getUsuario, loginComGoogle, logout, onAuthChange, buscarEstadoCloud } from './auth.js';
import { reconciliar } from './sync-merge.js';
import { sincronizarPastas, restaurarPastasLocais } from './pastas.js';
import { apagarRascunho } from './creator/rascunho.js';

let _sincronizando = false;
let _authRegistrado = false;

/** Indica se a rota atual é uma das telas que mostram a conta. */
function _naTelaDaConta() {
  const rota = location.hash.replace(/^#/, '');
  return ['', 'home', 'personagens', 'campanhas'].includes(rota) || /^(campanha|entrar)\//.test(rota);
}

/** Redesenha a tela atual pelo roteador; nas demais rotas não faz nada. */
export function redesenharTelaAtual() {
  if (_naTelaDaConta()) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Inicia o Firebase em segundo plano e redesenha quando o estado do login muda. */
export function iniciarConta() {
  iniciarAuth().then(() => {
    if (_authRegistrado) return;
    _authRegistrado = true;
    onAuthChange(() => redesenharTelaAtual());
  });
}

/** Linha de conta da lista de personagens: sem Sair, que fica no menu da lista. */
function _linhaConta(usuario) {
  const nome = usuario.displayName || usuario.email || '';
  // Conta sem foto: círculo com a inicial.
  const avatar = usuario.photoURL
    ? `<img src="${escHtml(usuario.photoURL)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="conta-inicial" aria-hidden="true">${escHtml((Array.from(nome)[0] || '?').toUpperCase())}</span>`;
  return `<div class="conta-linha">
    ${avatar}
    <div class="conta-texto">
      <b>${escHtml(nome)}</b>
      <small>Sincronizado com a nuvem</small>
    </div>
    <button type="button" class="btn-mais" id="btn-sync-cloud" title="Sincronizar agora" aria-label="Sincronizar agora">&#x21bb;</button>
  </div>`;
}

/** HTML da barra de conta: usuário logado ou botão de entrar; `compacta` ocupa menos altura. */
export function renderBarraConta(usuario, { compacta = false } = {}) {
  if (usuario && compacta) return _linhaConta(usuario);
  const espaco = compacta ? 'padding:4px 10px;margin-bottom:6px' : 'padding:10px 14px;margin-bottom:12px';
  const alvo = compacta ? 'min-height:44px;' : '';
  return usuario
    ? `<div class="card" style="display:flex;align-items:center;gap:10px;padding:10px 14px;margin-bottom:12px;background:var(--bg-input)">
        <img src="${escHtml(usuario.photoURL || '')}" alt="" style="width:32px;height:32px;border-radius:50%;${usuario.photoURL ? '' : 'display:none'}" referrerpolicy="no-referrer">
        <div style="flex:1;min-width:0">
          <div style="font-size:0.85rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(usuario.displayName || usuario.email || '')}</div>
          <div style="font-size:0.7rem;color:var(--text-muted)">Personagens sincronizados com a nuvem</div>
        </div>
        <button class="btn btn-sm btn-secondary" id="btn-sync-cloud" title="Sincronizar agora">&#x21bb;</button>
        <button class="btn btn-sm btn-secondary" id="btn-logout" title="Sair da conta">Sair</button>
      </div>`
    : `<div class="card" style="display:flex;align-items:center;justify-content:center;gap:10px;${espaco};background:var(--bg-input)">
        <button class="btn btn-sm" id="btn-login-google" style="${alvo}display:flex;align-items:center;gap:8px;background:#fff;color:#444;border:1px solid var(--border);padding:6px 14px;font-weight:600;font-size:0.85rem;border-radius:var(--radius)">
          <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#34A853" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#FBBC05" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
          Entrar com Google
        </button>
        <span style="font-size:0.75rem;color:var(--text-muted)">Opcional - salva na nuvem</span>
      </div>`;
}

/** Sai da conta, devolve as fichas e pastas locais e apaga o rascunho da criação. */
export async function sairDaConta() {
  try {
    // Restaurar personagens locais ANTES do logout,
    // pois onAuthChange re-renderiza durante o signOut
    restaurarPersonagensLocais();
    restaurarPastasLocais();
    await logout();
    // Só na saída pedida e concluída: sessão expirada não passa por aqui, e falha no logout mantém o rascunho.
    apagarRascunho();
    toast('Desconectado da conta Google', 'info');
  } catch (err) {
    toast('Erro ao desconectar', 'error');
  }
}

/** Liga os botões de entrar, sair e sincronizar da barra de conta. */
export function ligarBarraConta() {
  // Login com Google
  document.getElementById('btn-login-google')?.addEventListener('click', async () => {
    try {
      toast('Abrindo login com Google...', 'info');
      await loginComGoogle();
      toast('Login realizado com sucesso!', 'success');
      // A re-renderizacao sera feita pelo onAuthChange callback
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user') {
        toast('Login cancelado', 'info');
      } else {
        console.error('Erro no login:', err);
        toast('Erro ao fazer login: ' + (err.message || 'desconhecido'), 'error');
      }
    }
  });

  document.getElementById('btn-logout')?.addEventListener('click', sairDaConta);

  // Sincronizar manualmente
  document.getElementById('btn-sync-cloud')?.addEventListener('click', () => {
    sincronizarConta(true);
  });
}

/**
 * Sincroniza personagens com a nuvem (se logado).
 * Usa merge por atualizado_em: para cada personagem, vence a versão mais recente.
 * Personagens locais mais recentes são reenviados à nuvem via enfileirarSync.
 */
export async function sincronizarConta(manual = false) {
  const usuario = getUsuario();
  if (!usuario) return;
  // Em separado das fichas: a falha de uma não interrompe a outra.
  sincronizarPastas().then((mudou) => { if (mudou) redesenharTelaAtual(); });
  if (_sincronizando) return;

  _sincronizando = true;
  try {
    if (manual) toast('Sincronizando...', 'info');
    backupPersonagensLocais();
    // Documentos da nuvem incluem lápides de exclusão (sync-merge.js).
    const nuvem = await buscarEstadoCloud();
    // Antes do merge, que trocaria a cópia sem descartar o histórico da edição não enviada.
    for (const d of nuvem) resolverSeConflito(d.id, d);
    const listaLocal = listarPersonagens();
    const mapaLocal = new Map(listaLocal.map(p => [p.id, p]));
    const { lista: listaMergida, paraEnviarCloud } = reconciliar({
      locais: listaLocal,
      nuvem,
      idsPendentesRemocao: obterIdsPendentesRemocao(),
    });

    atualizarListaLocal(listaMergida);

    // Reenviar à nuvem os personagens em que o local estava mais atualizado
    for (const p of paraEnviarCloud) {
      enfileirarSync(p);
    }

    if (manual) {
      toast('Sincronizado com sucesso!', 'success');
      redesenharTelaAtual();
    } else {
      // Re-renderizar se houve mudança de IDs ou de conteúdo (atualizado_em)
      const mudou = listaMergida.length !== listaLocal.length ||
        listaMergida.some(m => {
          const l = mapaLocal.get(m.id);
          return !l || m.atualizado_em !== l.atualizado_em;
        });
      if (mudou) redesenharTelaAtual();
    }
  } catch (err) {
    console.warn('Erro na sincronizacao:', err);
    if (manual) toast('Erro ao sincronizar: ' + (err.message || ''), 'error');
  } finally {
    _sincronizando = false;
  }
}

/** Sincroniza quando o app volta ao primeiro plano numa tela com a conta. */
export function sincronizarAoVoltar() {
  if (_naTelaDaConta()) sincronizarConta();
}
