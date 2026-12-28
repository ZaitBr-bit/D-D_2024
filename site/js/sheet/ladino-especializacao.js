// Issue #162: popup da ficha para quem já entrou em Ladino por multiclasse sem
// escolher a Especialização do nível 1.
import { rotuloPericia } from '../opcoes-dominio.js';
import { gravarEspecializacaoLadino, periciasParaEspecializacao, quantidadeEspecializacoes } from '../regras-especializacao-ladino.js';
import { abrirModal, escHtml, toast } from '../utils.js';
import { char, salvar } from './estado.js';
import { renderFichaCompleta } from './ficha.js';

/** Abre o popup de escolha; ao confirmar a quantidade exata, grava, salva e redesenha a ficha. */
export function abrirModalEspecializacaoLadino() {
  const elegiveis = periciasParaEspecializacao(char);
  const quantidade = quantidadeEspecializacoes(elegiveis);
  abrirModal('Especialização de Ladino', `
    <div style="font-size:0.85rem;font-weight:600;margin-bottom:6px">Escolha ${quantidade} perícia(s) proficiente(s)</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px">
      ${elegiveis.map((p) => `
        <label class="form-check levelup-check-label">
          <input type="checkbox" data-esp-ladino="${escHtml(p)}"> ${escHtml(rotuloPericia(p))}
        </label>
      `).join('')}
    </div>
    <div class="levelup-counter">
      Selecionadas: <span id="esp-ladino-count" style="font-weight:700">0</span>/${quantidade}
    </div>
  `, `
    <button class="btn btn-secondary" onclick="window.fecharModal()">Cancelar</button>
    <button class="btn btn-accent" id="btn-confirmar-esp-ladino">Confirmar</button>
  `);

  const caixas = [...document.querySelectorAll('[data-esp-ladino]')];
  // Lista as perícias das caixas marcadas no momento.
  const marcadas = () => caixas.filter((c) => c.checked).map((c) => c.dataset.espLadino);
  caixas.forEach((caixa) => caixa.addEventListener('change', () => {
    if (marcadas().length > quantidade) caixa.checked = false;
    document.getElementById('esp-ladino-count').textContent = marcadas().length;
  }));

  document.getElementById('btn-confirmar-esp-ladino').addEventListener('click', () => {
    const escolhidas = marcadas();
    if (escolhidas.length !== quantidade) {
      toast(`Escolha ${quantidade} perícia(s) para a Especialização de Ladino.`, 'error');
      return;
    }
    gravarEspecializacaoLadino(char, escolhidas);
    salvar();
    window.fecharModal();
    renderFichaCompleta();
  });
}
