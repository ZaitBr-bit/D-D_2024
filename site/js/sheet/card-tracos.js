// ============================================================
// Card Traços e talentos: o que tem uso para gastar à vista, no alto, e
// o resto em um grupo recolhido por origem.
// ============================================================
import { separarPorUso } from '../regras-tracos-ficha.js';
import { bonusProficiencia, escHtml } from '../utils.js';
import { gruposDeCaracteristicas, gruposDeSubclasse, gruposDeTracosEspecie } from './caracteristicas.js';
import { renderCardProficiencias } from './card-proficiencias.js';
import { char, passivosTalentosCache } from './estado.js';
import { formaEmJogo } from './forma-numeros.js';
import { gruposDeTalentos } from './talentos.js';

/** Pontos de Sorte do talento Sortudo, com os dois botões sempre visíveis. */
function linhaSortudo() {
  if (!passivosTalentosCache?.flags?.sortudo) return '';
  const total = bonusProficiencia(char.nivel);
  const disponiveis = Math.max(0, total - (char.recursos?.sortudo?.pontos_gastos || 0));
  const bloqueio = disponiveis <= 0 ? 'disabled style="opacity:0.5;cursor:not-allowed"' : '';
  return `
    <div class="tracos-sortudo">
      <strong>Sortudo — Pontos de Sorte</strong>
      <div class="tracos-sortudo-usos">${disponiveis}/${total} disponível(is) · Recarrega no Descanso Longo</div>
      <div class="tracos-sortudo-botoes no-print">
        <button class="btn btn-sm btn-primary" data-sortudo-acao="vantagem" ${bloqueio}>Gastar: Vantagem</button>
        <button class="btn btn-sm btn-secondary" data-sortudo-acao="desvantagem" ${bloqueio}>Gastar: Desvantagem (reação)</button>
      </div>
    </div>`;
}

/** Junta o Sortudo às linhas à vista dos talentos, criando a origem se não houver outra. */
function comSortudo(aVista) {
  const sortudo = linhaSortudo();
  if (!sortudo) return aVista;
  const talentos = aVista.find((grupo) => grupo.id === 'tracos-talentos');
  const outros = aVista.filter((grupo) => grupo !== talentos);
  return [...outros, { id: 'tracos-talentos', titulo: 'Talentos', linhas: [...(talentos?.linhas || []), sortudo] }];
}

/** Aviso no grupo da espécie enquanto o personagem está em forma. */
function avisoEmForma(id) {
  return id === 'tracos-especie' && formaEmJogo() ? '<span class="tracos-sem-efeito">Sem efeito em Forma Selvagem</span>' : '';
}

/** Linhas com uso de uma origem, sob um rótulo pequeno e sem recolher. */
function renderOrigem({ id, titulo, linhas }) {
  return `
    <div class="tracos-origem" data-origem="${escHtml(id)}">
      <h3 class="tracos-origem-titulo">${titulo}</h3>
      ${avisoEmForma(id)}
      ${linhas.join('')}
    </div>`;
}

/** Grupo recolhido de uma origem, com a contagem de linhas e as escolhas por fazer. */
function renderGrupo({ id, titulo, linhas, pendentes }) {
  return `
    <details class="card-recolhivel tracos-grupo" data-details-id="${escHtml(id)}">
      <summary class="card-recolhivel-titulo">
        <h3>${titulo} (${linhas.length})</h3>
        ${avisoEmForma(id)}
        ${pendentes ? `<span class="tracos-pendentes">${pendentes} a escolher</span>` : ''}
        <span class="card-recolhivel-chevron no-print">&#9660;</span>
      </summary>
      ${linhas.join('')}
    </details>`;
}

/** Card com classe, subclasse, espécie, talentos, Sortudo e Proficiências. */
export function renderCardTracos() {
  const { aVista, recolhidos } = separarPorUso([
    ...gruposDeCaracteristicas(), ...gruposDeSubclasse(), ...gruposDeTracosEspecie(), ...gruposDeTalentos(),
  ]);
  return `
    <div class="card" id="card-talentos">
      <div class="card-header">
        <h2>Traços e talentos</h2>
        <button class="btn btn-sm btn-accent no-print" id="btn-add-talento">+ Talento</button>
      </div>
      ${comSortudo(aVista).map(renderOrigem).join('')}
      ${recolhidos.map(renderGrupo).join('')}
      ${renderCardProficiencias()}
    </div>`;
}
