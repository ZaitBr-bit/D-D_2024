// ============================================================
// Barra da ficha: PV e CA no cabeçalho e faixa de atalhos abaixo dele.
// ============================================================
import { atalhoVisivel, estadoPv } from '../regras-resumo-ficha.js';
import { escHtml } from '../utils.js';

const ROTULOS = { combate: 'Combate', magias: 'Magias', pericias: 'Perícias', tracos: 'Traços', itens: 'Itens' };
// Na ordem em que os blocos aparecem na ficha; "combate" é o topo da página.
const DESTINOS = { magias: '#card-magias', pericias: '#card-pericias', tracos: '#card-talentos', itens: '#secao-inventario' };
// Distância abaixo da faixa em que o bloco já conta como o trecho visível.
const FOLGA_MARCACAO = 24;

let _aoRolar = null;
let _quadro = 0;

/** Marca o atalho do trecho visível, lendo as posições na hora. */
function marcar() {
  const faixa = document.getElementById('ficha-atalhos');
  if (!faixa) return;
  const blocos = Object.entries(DESTINOS).flatMap(([chave, seletor]) => {
    // Atalho escondido (Perícias em duas colunas) não entra na marcação.
    if (faixa.querySelector(`[data-atalho-ficha="${chave}"]`)?.getClientRects().length === 0) return [];
    const el = document.querySelector(seletor);
    return el ? [{ chave, topo: el.getBoundingClientRect().top }] : [];
  });
  const noFim = window.scrollY > 0
    && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  const atual = atalhoVisivel(blocos, faixa.getBoundingClientRect().bottom + FOLGA_MARCACAO, noFim);
  faixa.querySelectorAll('[data-atalho-ficha]').forEach((botao) => {
    if (botao.dataset.atalhoFicha === atual) botao.setAttribute('aria-current', 'true');
    else botao.removeAttribute('aria-current');
  });
}

/** Modo de rolagem da ficha: sem animação com "reduzir movimento" ligado. */
export function comportamentoRolagem() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

/** Rola até o bloco do atalho, sem abrir nada. */
function irPara(chave) {
  const behavior = comportamentoRolagem();
  if (chave === 'combate') window.scrollTo({ top: 0, behavior });
  else document.querySelector(DESTINOS[chave])?.scrollIntoView({ behavior, block: 'start' });
}

/** Cria o botão de um atalho. */
function criarBotao(chave) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.dataset.atalhoFicha = chave;
  botao.textContent = ROTULOS[chave];
  return botao;
}

/** Cria a faixa abaixo do cabeçalho e passa a acompanhar a rolagem. */
function criarFaixa() {
  const faixa = document.createElement('nav');
  faixa.id = 'ficha-atalhos';
  faixa.className = 'no-print';
  faixa.setAttribute('aria-label', 'Atalhos da ficha');
  const botoes = document.createElement('div');
  botoes.className = 'ficha-atalhos-botoes';
  botoes.append(...Object.keys(ROTULOS).map(criarBotao));
  faixa.append(botoes);
  faixa.addEventListener('click', (ev) => {
    const botao = ev.target.closest('[data-atalho-ficha]');
    if (botao) irPara(botao.dataset.atalhoFicha);
  });
  document.getElementById('app-header').after(faixa);
  _aoRolar = () => {
    if (!_quadro) _quadro = requestAnimationFrame(() => { _quadro = 0; marcar(); });
  };
  window.addEventListener('scroll', _aoRolar, { passive: true });
  window.addEventListener('resize', _aoRolar);
  return faixa;
}

/** Mostra ou tira o atalho Magias conforme o card exista. */
function ajustarMagias(faixa) {
  const botao = faixa.querySelector('[data-atalho-ficha="magias"]');
  if (!document.querySelector(DESTINOS.magias)) botao?.remove();
  else if (!botao) faixa.querySelector('[data-atalho-ficha="pericias"]').before(criarBotao('magias'));
}

/** Atualiza nome, PV, CA e atalhos; um redesenho que termina fora da ficha `id` não faz nada. */
export function atualizarBarraFicha({ id, nome, pvAtual, pvMax, pvTemp, ca }) {
  if (globalThis.window?.location?.hash !== `#ficha/${id}`) return;
  const acoes = document.getElementById('header-acoes');
  if (!acoes) return;
  const titulo = document.getElementById('header-titulo');
  const texto = nome || 'Ficha';
  if (titulo && titulo.firstChild?.textContent !== texto) window.definirTituloHeader?.(texto);
  const temporarios = pvTemp > 0 ? ` +${escHtml(pvTemp)}` : '';
  acoes.innerHTML = `
    <span class="topo-pv topo-pv-${estadoPv(pvAtual, pvMax)}">PV ${escHtml(pvAtual)}/${escHtml(pvMax)}${temporarios}</span>
    <span class="topo-ca">CA ${escHtml(ca)}</span>`;
  document.documentElement.classList.add('ficha-aberta');
  ajustarMagias(document.getElementById('ficha-atalhos') || criarFaixa());
  marcar();
}

/** Tira PV, CA, faixa, classe e ouvinte; chamada a cada troca de rota. */
export function limparBarraFicha() {
  document.documentElement.classList.remove('ficha-aberta');
  document.getElementById('ficha-atalhos')?.remove();
  window.removeEventListener('scroll', _aoRolar);
  window.removeEventListener('resize', _aoRolar);
  cancelAnimationFrame(_quadro);
  _aoRolar = null;
  _quadro = 0;
  const acoes = document.getElementById('header-acoes');
  if (acoes) acoes.innerHTML = '';
}
