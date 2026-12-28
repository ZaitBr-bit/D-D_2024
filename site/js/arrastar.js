// ============================================================
// Arrastar e soltar pela alça, com mouse, toque ou caneta (pointer events).
// Só a alça arrasta: tocar no resto rola a página.
// ============================================================

const DISTANCIA_MINIMA = 4;
const MARGEM_ROLAGEM = 60;
const PASSO_ROLAGEM = 12;

/** Liga o arrastar: pega-se pela alça, move-se o item e `aoSoltar(origem, alvo)` recebe os elementos. */
export function ligarArrastar({ container, seletorItem, seletorAlca, seletorAlvo, aoSoltar }) {
  container.querySelectorAll(seletorAlca).forEach((alca) => {
    alca.addEventListener('pointerdown', (e) => {
      const origem = alca.closest(seletorItem);
      if (!origem || e.button !== 0) return;
      e.preventDefault();
      _arrastar(e, origem, seletorAlvo, aoSoltar);
    });
  });
}

/** Descarta o clique que o navegador dispara ao fim de um arraste com o mouse. */
function _engolirClique() {
  const engolir = (e) => { e.preventDefault(); e.stopPropagation(); };
  window.addEventListener('click', engolir, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', engolir, { capture: true }), 0);
}

/** Acompanha um arraste do `pointerdown` até soltar ou cancelar. */
function _arrastar(inicio, origem, seletorAlvo, aoSoltar) {
  const caixa = origem.getBoundingClientRect();
  const desvio = { x: inicio.clientX - caixa.left, y: inicio.clientY - caixa.top };
  let ponto = { x: inicio.clientX, y: inicio.clientY };
  let clone = null;
  let alvo = null;
  let quadro = 0;

  /** Alvo sob o ponteiro, fora do próprio item. */
  const alvoEm = ({ x, y }) => {
    const achado = document.elementFromPoint(x, y)?.closest(seletorAlvo);
    return achado && achado !== origem && !origem.contains(achado) ? achado : null;
  };

  /** Põe o clone sob o ponteiro e destaca o alvo. */
  const atualizar = () => {
    clone.style.left = `${ponto.x - desvio.x}px`;
    clone.style.top = `${ponto.y - desvio.y}px`;
    const novo = alvoEm(ponto);
    if (novo === alvo) return;
    alvo?.classList.remove('arrastar-alvo');
    novo?.classList.add('arrastar-alvo');
    alvo = novo;
  };

  /** Rola a página enquanto o ponteiro fica perto da borda, mesmo parado. */
  const rolar = () => {
    const passo = ponto.y < MARGEM_ROLAGEM ? -PASSO_ROLAGEM
      : ponto.y > window.innerHeight - MARGEM_ROLAGEM ? PASSO_ROLAGEM : 0;
    if (passo) {
      window.scrollBy(0, passo);
      atualizar();
    }
    quadro = requestAnimationFrame(rolar);
  };

  /** Cria o clone que segue o ponteiro. */
  const comecar = () => {
    clone = origem.cloneNode(true);
    clone.removeAttribute('open');
    clone.classList.add('arrastar-clone');
    clone.style.width = `${caixa.width}px`;
    document.body.appendChild(clone);
    origem.classList.add('arrastar-origem');
    quadro = requestAnimationFrame(rolar);
  };

  /** Remove o clone, os destaques e os ouvintes. */
  const encerrar = () => {
    cancelAnimationFrame(quadro);
    clone?.remove();
    alvo?.classList.remove('arrastar-alvo');
    origem.classList.remove('arrastar-origem');
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', cancelar);
  };

  const mover = (e) => {
    if (e.pointerId !== inicio.pointerId) return;
    ponto = { x: e.clientX, y: e.clientY };
    if (!clone) {
      if (Math.hypot(ponto.x - inicio.clientX, ponto.y - inicio.clientY) < DISTANCIA_MINIMA) return;
      comecar();
    }
    atualizar();
  };

  const soltar = (e) => {
    if (e.pointerId !== inicio.pointerId) return;
    const destino = clone && origem.isConnected ? alvoEm({ x: e.clientX, y: e.clientY }) : null;
    if (clone) _engolirClique();
    encerrar();
    if (destino) aoSoltar(origem, destino);
  };

  const cancelar = (e) => {
    if (e.pointerId === inicio.pointerId) encerrar();
  };

  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', cancelar);
}
