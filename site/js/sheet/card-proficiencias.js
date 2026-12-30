// ============================================================
// Card recolhido das proficiências de armas e armaduras da ficha.
// ============================================================
import { armadurasDoPersonagem, armasDoPersonagem } from '../regras-multiclasse-proficiencias.js';
import { escHtml } from '../utils.js';
import { char } from './estado.js';

/** HTML do card de Proficiências, que nasce fechado. */
export function renderCardProficiencias() {
  // Mesclar proficiencias base da classe com extras (subclasse, talentos, etc.)
  const extras = (char.proficiencias_extra || []).map(p => p.toLowerCase());
  // União das classes (livro:2051); o espelho da classe inicial perderia as das demais.
  const armadurasProf = armadurasDoPersonagem(char);
  const armasProf = armasDoPersonagem(char);
  const armadurasExtras = [];
  const armasExtras = [];
  // Mapear proficiencias extras para categorias
  for (const extra of extras) {
    if (extra === 'armadura pesada' && !armadurasProf.includes('Pesada')) { armadurasProf.push('Pesada'); armadurasExtras.push('Pesada'); }
    else if ((extra === 'armadura média' || extra === 'armadura media') && !armadurasProf.includes('Média')) { armadurasProf.push('Média'); armadurasExtras.push('Média'); }
    else if (extra === 'armadura leve' && !armadurasProf.includes('Leve')) { armadurasProf.push('Leve'); armadurasExtras.push('Leve'); }
    else if (extra === 'escudo' && !armadurasProf.includes('Escudo')) { armadurasProf.push('Escudo'); armadurasExtras.push('Escudo'); }
    else if (extra === 'armas marciais' && !armasProf.includes('Marcial')) { armasProf.push('Marcial'); armasExtras.push('Marcial'); }
    else if (extra === 'armas simples' && !armasProf.includes('Simples')) { armasProf.push('Simples'); armasExtras.push('Simples'); }
  }
  return `
    <div class="card">
      <details class="card-recolhivel" data-details-id="proficiencias-equipamento">
      <summary class="card-header card-recolhivel-titulo"><h2>Proficiências de armas e armaduras</h2><span class="card-recolhivel-chevron no-print">&#9660;</span></summary>
      <div class="prof-equip-row">
        <div class="prof-equip-group">
          <span class="prof-equip-label">Armaduras:</span>
          ${armadurasProf.length > 0
            ? armadurasProf.map(a => `<span class="prof-equip-badge prof-equip-armadura${armadurasExtras.includes(a) ? ' prof-equip-extra' : ''}">${escHtml(a)}${armadurasExtras.includes(a) ? '*' : ''}</span>`).join('')
            : '<span class="prof-equip-badge prof-equip-nenhuma">Nenhuma</span>'
          }
        </div>
        <div class="prof-equip-group">
          <span class="prof-equip-label">Armas:</span>
          ${armasProf.map(a => `<span class="prof-equip-badge prof-equip-arma${armasExtras.includes(a) ? ' prof-equip-extra' : ''}">${escHtml(a)}${armasExtras.includes(a) ? '*' : ''}</span>`).join('')}
        </div>
        ${armadurasExtras.length > 0 || armasExtras.length > 0 ? '<div style="width:100%;font-size:0.6rem;color:var(--text-muted);text-align:center;margin-top:2px">* Concedida por subclasse/talento</div>' : ''}
      </div>
      </details>
    </div>`;
}
