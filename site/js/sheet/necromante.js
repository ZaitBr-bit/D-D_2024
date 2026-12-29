// ============================================================
// Ficha: Necromante (Mago, Arcana Unleashed). Grupo "Mortos-Vivos" do card "Em
// campo" (registro, PV, dispensar, colher, fortalecer, extinguir) e os modais. A regra vive em regras-necromante.js.
// ============================================================
import { char, indiceMagiasCache, salvar } from './estado.js';
import { abrirModal, escHtml, toast } from '../utils.js';
import { renderFichaCompleta } from './ficha.js';
import { abrirModalPVCriatura } from './pv-criatura.js';
import { abrirPopupSobreposto, cardForma, criaturasApendice, fichaTecnica } from './familiar.js';
import { abrirPopupCriatura, linhaCriatura } from './criatura-linha.js';
import { estadoFamiliar } from '../regras-familiar.js';
import { comQuadrados } from '../regras-distancia.js';
import { gastarEspaco, reservasDeEspacos } from './reservas-espacos.js';
import {
  MAGIAS_QUE_CRIAM_MORTOS_VIVOS, ajustarPVMortoVivo, colherMortoVivo, dadosDeExtinguir, dispensarMortoVivo, ehMagiaDeNecromancia,
  FORMAS_ESPIRITO, avisoLivroNaoEmpunhado, candidatosVitalidade, curarCandidatoVitalidade, dadosDoEspirito, ehNecromante, pvDoEspirito, registrarEspirito, estadoNecromante, fortalecerMortosVivos, fortitudeMortaViva, golpeDebilitante, livroEmpunhado, nivelDoMago, pvDaColheita, registrarMortoVivo,
  vitalidadeMortaViva,
} from '../regras-necromante.js';

/** Formas de Morto-Vivo oferecidas no registro (apêndice de criaturas). */
const FORMAS_MORTO_VIVO = ['Esqueleto', 'Zumbi'];

/** Se a seção existe para este personagem (Necromante, nível 3+ de Mago). */
function ativo() {
  return ehNecromante(char) && nivelDoMago(char) >= 3;
}

/** Linhas de morto-vivo à vista; as demais ficam recolhidas. */
const MORTOS_A_VISTA = 4;

/** Linha de um Morto-Vivo registrado. */
function linhaMortoVivo(m) {
  const c = criaturasApendice().find((x) => x.nome === m.nome);
  const ca = m.espirito ? dadosDoEspirito(char, m.espirito.forma, m.espirito.circulo).ca : c?.ca;
  return linhaCriatura({
    nome: m.nome,
    detalhes: [`PV ${m.pv_atual}/${m.pv_max}`, ...(m.pv_temporarios ? [`PV temp. ${m.pv_temporarios}`] : []), ...(ca ? [`CA ${ca}`] : [])],
    atributos: `data-morto-vivo="${escHtml(m.id)}" data-morto-vivo-ficha="${escHtml(m.id)}"`,
    acoesHtml: `<button class="btn btn-sm btn-danger" data-necromante-acao="dano" data-id="${escHtml(m.id)}">Dano</button>
      <button class="btn btn-sm btn-success" data-necromante-acao="cura" data-id="${escHtml(m.id)}">Cura</button>`,
  });
}

/**
 * Grupo "Mortos-Vivos" do card "Em campo". Vazio fora do Necromante.
 * @returns {string} HTML do grupo.
 */
export function renderSecaoMortosVivos() {
  if (!ativo()) return '';
  const e = estadoNecromante(char);
  const nivel = nivelDoMago(char);
  const linhas = e.mortos_vivos.map(linhaMortoVivo);
  const resto = linhas.slice(MORTOS_A_VISTA);
  return `
    <div id="card-mortos-vivos">
      ${linhas.slice(0, MORTOS_A_VISTA).join('') || '<div style="font-size:0.8rem;color:var(--text-muted)">Nenhum Morto-Vivo sob seu controle. Registre os que você criar ou invocar.</div>'}
      ${resto.length ? `<details class="campo-resto" data-details-id="em-campo-mortos-vivos">
        <summary>Mais ${resto.length} morto${resto.length > 1 ? 's-vivos' : '-vivo'}</summary>${resto.join('')}</details>` : ''}
      ${avisoLivroNaoEmpunhado(char) ? `<div class="aviso" style="font-size:0.78rem;color:#842029;margin-top:6px">${avisoLivroNaoEmpunhado(char)}</div>` : ''}
      <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
        <button class="btn btn-sm btn-accent" data-necromante-acao="registrar">Registrar morto-vivo</button>
        ${nivel >= 10 ? '<button class="btn btn-sm btn-secondary" data-necromante-acao="colher" title="Reação: reduz um Morto-Vivo seu a 0 PV e você recupera PV iguais ao nível">Colher</button>' : ''}
        ${nivel >= 14 ? `<button class="btn btn-sm btn-secondary" data-necromante-acao="fortalecer" ${e.fortalecer_usado || !e.mortos_vivos.length ? 'disabled' : ''} title="Ação Bônus, 1x por Descanso Longo">Fortalecer</button>
        <button class="btn btn-sm btn-secondary" data-necromante-acao="extinguir" title="Quando um Morto-Vivo vai a 0 PV">Extinguir</button>` : ''}
      </div>
    </div>`;
}

/**
 * Tela de registro: cards de forma (o nome abre a ficha técnica), quantidade e
 * confirmação. Aplica a Fortitude Morta-Viva (nível 6+) no PV de cada um.
 * @param {() => void} [aoFim] Chamado quando a tela fecha (registrando ou não).
 */
export function abrirRegistroMortosVivos(aoFim) {
  const formas = FORMAS_MORTO_VIVO.map((n) => criaturasApendice().find((c) => c.nome === n)).filter(Boolean);
  let forma = '';
  const desenhar = () => {
    const corpo = document.getElementById('registro-mortos-vivos');
    if (!corpo) return;
    corpo.innerHTML = `
      <div class="opcao-grid densa">${formas.map((c) => cardForma(c, c.nome === forma)).join('')}</div>
      <div class="form-group" style="margin-top:10px"><label class="form-label" for="registro-quantidade">Quantidade</label>
        <input type="number" class="form-input" id="registro-quantidade" min="1" max="20" value="1" style="width:90px"></div>`;
    const botao = document.getElementById('btn-confirmar-registro-mortos-vivos');
    if (botao) { botao.disabled = !forma; botao.style.opacity = forma ? '' : '0.5'; }
    corpo.querySelectorAll('[data-familiar-toggle]').forEach((el) => el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      forma = el.dataset.familiarToggle === forma ? '' : el.dataset.familiarToggle;
      desenhar();
    }));
    corpo.querySelectorAll('[data-familiar-info]').forEach((el) => el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const c = formas.find((x) => x.nome === el.dataset.familiarInfo);
      if (c) abrirPopupSobreposto(c.nome, fichaTecnica(c), { rotulo: 'Escolher esta forma', aoClicar: () => { forma = c.nome; desenhar(); } });
    }));
  };
  abrirModal('Registrar Mortos-Vivos', '<div id="registro-mortos-vivos"></div>',
    '<button class="btn btn-secondary" id="btn-cancelar-registro-mortos-vivos">Agora não</button>'
    + '<button class="btn btn-primary" id="btn-confirmar-registro-mortos-vivos" disabled>Registrar</button>',
    () => aoFim?.());
  desenhar();
  document.getElementById('btn-cancelar-registro-mortos-vivos')?.addEventListener('click', () => window.fecharModal());
  document.getElementById('btn-confirmar-registro-mortos-vivos')?.addEventListener('click', () => {
    const criatura = formas.find((c) => c.nome === forma);
    const quantidade = Math.max(1, parseInt(document.getElementById('registro-quantidade')?.value, 10) || 1);
    if (!criatura) return;
    registrarMortoVivo(char, criatura, { quantidade });
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    toast(`${quantidade} ${criatura.nome} registrado(s).`, 'success');
  });
}

/** Liga as linhas e os botões dos Mortos-Vivos, na ficha ou no popup. */
export function setupEventosMortosVivos(raiz = document) {
  // Toque na linha abre o popup com a ficha e as ações.
  raiz.querySelectorAll('[data-morto-vivo-ficha]').forEach((el) => el.addEventListener('click', (ev) => {
    if (ev.target.closest('button, input')) return;
    const m = estadoNecromante(char).mortos_vivos.find((x) => x.id === el.dataset.mortoVivoFicha);
    if (m) abrirFichaMortoVivo(m, { comAcoes: true });
  }));
  raiz.querySelectorAll('[data-necromante-acao]').forEach((btn) => btn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const acao = btn.dataset.necromanteAcao;
    const id = btn.dataset.id;
    const m = estadoNecromante(char).mortos_vivos.find((x) => x.id === id);
    if (acao === 'registrar') abrirRegistroMortosVivos();
    else if (acao === 'colher') abrirModalColher();
    else if (acao === 'fortalecer') {
      const pv = fortalecerMortosVivos(char);
      if (!pv) { toast('Nada a fortalecer: registre um Morto-Vivo ou o uso já foi gasto.', 'error'); return; }
      salvar();
      renderFichaCompleta();
      toast(`Mortos-Vivos fortalecidos: +${pv} PV temporários cada. ${avisoLivroNaoEmpunhado(char)}`.trim(), 'success');
    } else if (acao === 'extinguir') abrirModalExtinguir();
    else if ((acao === 'dano' || acao === 'cura') && m) {
      abrirModalPVCriatura({
        nome: m.nome, tipo: acao, pvMax: m.pv_max,
        aoAplicar: (valor) => { ajustarPVMortoVivo(char, id, acao === 'dano' ? -valor : valor); salvar(); renderFichaCompleta(); },
      });
    } else if (acao === 'dispensar' && m) {
      dispensarMortoVivo(char, id);
      salvar();
      renderFichaCompleta();
    }
  }));
}

/**
 * Popup de um Morto-Vivo registrado: ficha do apêndice ou do Espírito, Dados de
 * Vida e Servos Fortalecidos. `comAcoes` inclui Dispensar (fora dos modais).
 */
function abrirFichaMortoVivo(m, { comAcoes = false } = {}) {
  const c = m.espirito ? null : criaturasApendice().find((x) => x.nome === m.nome);
  let ficha = '';
  if (m.espirito) ficha = htmlEstatisticasEspirito(m.espirito.forma, m.espirito.circulo, `${m.pv_atual}/${m.pv_max}`);
  else if (c) {
    const resumo = [c.tipo_tamanho, comQuadrados(c.deslocamento), c.nd ? `ND ${String(c.nd).split(' ')[0]}` : '', comQuadrados(c.sentidos)];
    ficha = `<p style="font-size:0.8rem;color:var(--text-muted)">${resumo.filter(Boolean).map(escHtml).join(' · ')}</p>${fichaTecnica(c)}`;
  }
  const golpe = golpeDebilitante(char);
  const corpo = `${ficha}
    ${m.dados_de_vida ? `<p>${escHtml(m.dados_de_vida)} Dado(s) de Vida</p>` : ''}
    ${nivelDoMago(char) >= 6 ? `<p style="font-size:0.8rem;color:var(--text-muted)">
      Golpe Debilitante: um Morto-Vivo seu a até 18 m que atinja uma criatura causa <strong>+${golpe} de dano Necrótico</strong>.
      Necrose Esmagadora: suas magias e características de Mago ignoram Resistência a dano Necrótico.</p>` : ''}`;
  const titulo = m.espirito ? `Espírito Morto-Vivo (${m.espirito.forma})` : `Morto-Vivo: ${m.nome}`;
  if (!comAcoes) { abrirPopupSobreposto(titulo, corpo); return; }
  abrirPopupCriatura(titulo, corpo,
    `<button class="btn btn-sm btn-secondary" data-necromante-acao="dispensar" data-id="${escHtml(m.id)}">Dispensar</button>`,
    setupEventosMortosVivos);
}

/** HTML das estatísticas de uma forma do Espírito no círculo dado (popup do registro e da ficha). */
function htmlEstatisticasEspirito(forma, circulo, pvTexto) {
  const d = dadosDoEspirito(char, forma, circulo);
  const f = FORMAS_ESPIRITO[forma];
  return `
    <p style="font-size:0.8rem;color:var(--text-muted)">Morto-vivo Médio, Neutro · espaço de ${d.circulo}º círculo</p>
    <p><strong>CA</strong> ${d.ca} · <strong>PV</strong> ${pvTexto} · <strong>Deslocamento</strong> ${escHtml(comQuadrados(f.deslocamento))}</p>
    <p><strong>Atributos</strong> For 12 · Des 16 · Con 15 · Int 4 · Sab 10 · Car 9</p>
    <p><strong>Imunidades</strong> Necrótico, Venenoso; Amedrontado, Envenenado, Exaustão, Paralisado · Visão no Escuro ${escHtml(comQuadrados('18 m'))}</p>
    <p><strong>Ataques Múltiplos.</strong> ${d.ataques} ataque(s) por Ação (metade do círculo, para baixo).</p>
    <p><strong>${escHtml(d.acao)}.</strong> Ataque ${f.corpoACorpo ? 'corpo a corpo' : 'à distância'} ${d.bonusAtaque >= 0 ? '+' : ''}${d.bonusAtaque} (seu modificador de ataque mágico), alcance ${escHtml(comQuadrados(f.alcance))}.
      Dano: ${escHtml(d.dano)} ${escHtml(d.tipoDano)}${f.extra ? `; ${escHtml(f.extra)}` : ''}.</p>
    <p>${escHtml(f.traco)}</p>
    <p style="font-size:0.8rem;color:var(--text-muted)">Aliado seu: usa a sua Iniciativa e age logo depois de você; obedece a comandos verbais (sem ação) ou Esquiva. Desaparece a 0 PV ou quando a magia termina (Concentração, até 1 hora).</p>`;
}

/**
 * Escolha da forma do Espírito Morto-Vivo ao conjurar Invocar Morto-Vivo: cards com PV
 * no círculo usado, ataque e deslocamento. Substitui o espírito anterior.
 * @param {number} circulo Círculo do espaço gasto.
 */
export function abrirRegistroEspirito(circulo, aoFim) {
  let forma = '';
  const desenhar = () => {
    const corpo = document.getElementById('registro-espirito');
    if (!corpo) return;
    corpo.innerHTML = `<p style="font-size:0.85rem">Espaço de ${circulo}º círculo: o espírito terá CA ${11 + circulo} e ${Math.max(1, Math.floor(circulo / 2))} ataque(s) por Ação.</p>
      <div class="opcao-grid densa">${Object.keys(FORMAS_ESPIRITO).map((nome) => {
        const d = dadosDoEspirito(char, nome, circulo);
        const f = FORMAS_ESPIRITO[nome];
        return `<div class="opcao-card ${nome === forma ? 'selecionada' : ''}" data-espirito-info="${escHtml(nome)}" style="cursor:pointer" title="Toque no card para ver os detalhes; o círculo seleciona">
          <span class="opcao-check" data-espirito-forma="${escHtml(nome)}"></span>
          <div class="opcao-nome">${escHtml(nome)}</div>
          <div class="opcao-resumo">PV ${pvDoEspirito(nome, circulo) + fortitudeMortaViva(char)} · ${escHtml(comQuadrados(f.deslocamento))}</div>
          <div class="opcao-resumo">${escHtml(d.acao)}: ${escHtml(d.dano)} ${escHtml(d.tipoDano)}</div></div>`;
      }).join('')}</div>`;
    const botao = document.getElementById('btn-confirmar-espirito');
    if (botao) { botao.disabled = !forma; botao.style.opacity = forma ? '' : '0.5'; }
    corpo.querySelectorAll('[data-espirito-forma]').forEach((el) => el.addEventListener('click', (ev) => { ev.stopPropagation(); forma = el.dataset.espiritoForma; desenhar(); }));
    corpo.querySelectorAll('[data-espirito-info]').forEach((el) => el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const nome = el.dataset.espiritoInfo;
      abrirPopupSobreposto(`Espírito Morto-Vivo (${nome})`,
        htmlEstatisticasEspirito(nome, circulo, `${pvDoEspirito(nome, circulo) + fortitudeMortaViva(char)}`),
        { rotulo: 'Escolher esta forma', aoClicar: () => { forma = nome; desenhar(); } });
    }));
  };
  abrirModal('Espírito Morto-Vivo', '<div id="registro-espirito"></div>',
    '<button class="btn btn-secondary" id="btn-cancelar-espirito">Agora não</button>'
    + '<button class="btn btn-primary" id="btn-confirmar-espirito" disabled>Invocar</button>',
    () => aoFim?.());
  desenhar();
  document.getElementById('btn-cancelar-espirito')?.addEventListener('click', () => window.fecharModal());
  document.getElementById('btn-confirmar-espirito')?.addEventListener('click', () => {
    if (!forma) return;
    registrarEspirito(char, forma, circulo);
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    toast(`Espírito Morto-Vivo (${forma}) registrado.`, 'success');
  });
}

/**
 * Colher Mortos-Vivos (nível 10): escolha do Morto-Vivo (cards) e confirmação.
 * O escolhido vai a 0 PV e o mago recupera PV iguais ao nível de Mago.
 */
function abrirModalColher() {
  const lista = estadoNecromante(char).mortos_vivos;
  if (!lista.length) { toast('Nenhum Morto-Vivo registrado para colher.', 'error'); return; }
  let escolhido = lista[0].id;
  const desenhar = () => {
    const corpo = document.getElementById('colher-corpo');
    if (!corpo) return;
    corpo.innerHTML = `<p style="font-size:0.85rem">Reação, ao ficar Sangrando sem cair a 0 PV: o Morto-Vivo escolhido vai a 0 PV e você recupera <strong>${pvDaColheita(char)} PV</strong>.</p>
      <div class="opcao-grid densa">${lista.map((m) => `
        <div class="opcao-card ${m.id === escolhido ? 'selecionada' : ''}" data-colher-card="${escHtml(m.id)}" style="cursor:pointer">
          <div class="opcao-nome">${escHtml(m.nome)}</div><div class="opcao-resumo">PV ${m.pv_atual}/${m.pv_max}</div></div>`).join('')}</div>`;
    corpo.querySelectorAll('[data-colher-card]').forEach((el) => el.addEventListener('click', () => { escolhido = el.dataset.colherCard; desenhar(); }));
  };
  abrirModal('Colher Mortos-Vivos', '<div id="colher-corpo"></div>',
    '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-confirmar-colher">Colher</button>');
  desenhar();
  document.getElementById('btn-confirmar-colher')?.addEventListener('click', () => {
    const cura = colherMortoVivo(char, escolhido);
    if (!cura) return;
    const pvMax = char.pv_max_override || char.pv_max;
    char.pv_atual = Math.min(pvMax, (char.pv_atual || 0) + cura);
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    toast(`Morto-Vivo colhido: você recuperou ${cura} PV.`, 'success');
  });
}

/**
 * Extinguir Mortos-Vivos (nível 14): escolha de um Morto-Vivo registrado (que
 * preenche os Dados de Vida e marca "sob meu controle") ou de outro Morto-Vivo.
 * Rola metade dos Dados de Vida (para cima, mínimo 1) em d6. Num Morto-Vivo que
 * não é do mago, gasta Reação e o menor espaço de 5º círculo ou superior
 * disponível. O registrado explodido sai da lista.
 */
function abrirModalExtinguir() {
  const lista = estadoNecromante(char).mortos_vivos;
  let escolhido = lista[0]?.id || '';
  const aviso = avisoLivroNaoEmpunhado(char);
  abrirModal('Extinguir Mortos-Vivos', `
    ${aviso ? `<div class="aviso" style="font-size:0.78rem;color:#842029;margin-bottom:8px">${aviso}</div>` : ''}
    <div class="opcao-grid densa" id="extinguir-cards">${lista.map((m) => `
      <div class="opcao-card" data-extinguir-card="${escHtml(m.id)}" style="cursor:pointer">
        <div class="opcao-nome">${escHtml(m.nome)}</div><div class="opcao-resumo">PV ${m.pv_atual}/${m.pv_max} · ${m.dados_de_vida} DV</div></div>`).join('')}
      <div class="opcao-card" data-extinguir-card="" style="cursor:pointer">
        <div class="opcao-nome">Outro Morto-Vivo</div><div class="opcao-resumo">Não registrado</div></div></div>
    <div class="form-group" style="margin-top:10px"><label class="form-label" for="extinguir-dv">Dados de Vida não gastos</label>
      <input type="number" class="form-input" id="extinguir-dv" min="1" max="40" value="2" style="width:90px"></div>
    <label class="form-check"><input type="checkbox" id="extinguir-controlado" checked> É um Morto-Vivo sob meu controle</label>
    <p style="font-size:0.78rem;color:var(--text-muted);margin-top:6px">Se não for seu, gasta uma Reação e um espaço de magia de 5º círculo ou superior.</p>`,
  '<button class="btn btn-secondary" onclick="fecharModal()">Cancelar</button><button class="btn btn-primary" id="btn-confirmar-extinguir">Explodir</button>');
  // Marca o card escolhido e, para um registrado, preenche Dados de Vida e controle.
  const marcar = () => {
    document.querySelectorAll('[data-extinguir-card]').forEach((el) => el.classList.toggle('selecionada', el.dataset.extinguirCard === escolhido));
    const m = lista.find((x) => x.id === escolhido);
    if (m) document.getElementById('extinguir-dv').value = Math.max(1, m.dados_de_vida || 1);
    document.getElementById('extinguir-controlado').checked = !!m;
    document.getElementById('extinguir-controlado').disabled = !!m;
    document.getElementById('extinguir-dv').disabled = !!m;
  };
  document.querySelectorAll('[data-extinguir-card]').forEach((el) => el.addEventListener('click', () => { escolhido = el.dataset.extinguirCard; marcar(); }));
  marcar();
  document.getElementById('btn-confirmar-extinguir')?.addEventListener('click', () => {
    const dv = Math.max(1, parseInt(document.getElementById('extinguir-dv')?.value, 10) || 1);
    const controlado = !!document.getElementById('extinguir-controlado')?.checked;
    let custo = '';
    if (!controlado) {
      const reserva = reservasDeEspacos()
        .filter((r) => r.fonte === 'conjuracao' && r.circulo >= 5 && r.disponiveis > 0)
        .sort((a, b) => a.circulo - b.circulo)[0];
      if (!reserva || !gastarEspaco(char, 'conjuracao', reserva.circulo)) {
        toast('Sem espaço de magia de 5º círculo ou superior para extinguir um Morto-Vivo que não é seu.', 'error');
        return;
      }
      custo = ` Reação e espaço de ${reserva.circulo}º círculo gastos.`;
    }
    if (escolhido) dispensarMortoVivo(char, escolhido);
    const dados = dadosDeExtinguir(dv);
    const rolagens = Array.from({ length: dados }, () => 1 + Math.floor(Math.random() * 6));
    const total = rolagens.reduce((s, n) => s + n, 0);
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    abrirModal('Extinguir Mortos-Vivos', `<p><strong>${total} de dano Necrótico</strong> (${dados}d6: ${rolagens.join(' + ')}).</p>
      <p>Cada criatura em uma Emanação de 3 metros faz salvaguarda de Destreza: em uma falha sofre o dano e não pode executar Reações até o início do próximo turno dela; em um sucesso, metade do dano.${custo}</p>`,
    '<button class="btn btn-primary" id="btn-fechar-extinguir">Fechar</button>');
    document.getElementById('btn-fechar-extinguir')?.addEventListener('click', () => window.fecharModal());
  });
}

/**
 * Depois de uma conjuração concluída: para o Necromante, informa a Vitalidade
 * Morta-Viva (magia de Necromancia gasta com espaço) e oferece o registro dos
 * Mortos-Vivos criados (Animar Mortos, Criar Mortos-Vivos, Invocar Morto-Vivo).
 * Os modais abrem em sequência e depois da ficha redesenhada.
 * @param {string} nome Nome da magia conjurada.
 * @param {{circulo: number, comEspaco: boolean}} ctx Círculo e se gastou espaço.
 */
export function aposConjurarMagia(nome, { circulo, comEspaco }) {
  if (!ativo()) return;
  const escola = (indiceMagiasCache || []).find((m) => m.nome === nome)?.escola;
  const vitalidade = comEspaco && ehMagiaDeNecromancia(escola) ? vitalidadeMortaViva(char, circulo) : 0;
  const cria = MAGIAS_QUE_CRIAM_MORTOS_VIVOS.includes(nome);
  if (!vitalidade && !cria) return;
  setTimeout(() => {
    // Primeiro o registro da criatura criada; a Vitalidade vem depois, para o
    // recém-criado já poder ser alvo de outra cura.
    const aoFim = vitalidade ? () => oferecerVitalidade(vitalidade, circulo) : undefined;
    if (nome === 'Invocar Morto-Vivo') abrirRegistroEspirito(circulo, aoFim);
    else if (cria) abrirRegistroMortosVivos(aoFim);
    else aoFim?.();
  }, 0);
}

/**
 * Vitalidade Morta-Viva: lista os Mortos-Vivos feridos (registrados e familiar) com um
 * botão para curar cada um; sem nenhum candidato, só um aviso rápido.
 * @param {number} pv PV da cura (círculo do espaço + nível de Mago).
 * @param {number} circulo Círculo do espaço gasto.
 */
function oferecerVitalidade(pv, circulo) {
  const candidatos = candidatosVitalidade(char);
  if (!candidatos.length) {
    toast(`Vitalidade Morta-Viva: ${pv} PV para um Morto-Vivo (nenhum ferido registrado).`, 'info');
    return;
  }
  const mortoDe = (c) => estadoNecromante(char).mortos_vivos.find((m) => m.id === c.id);
  abrirModal('Vitalidade Morta-Viva', `
    <p>Uma criatura Morta-Viva que você veja a até 18 metros recupera <strong>${pv} PV</strong>
      (círculo ${circulo} + nível de Mago ${nivelDoMago(char)}). Escolha quem cura ou não use.</p>
    <div class="opcao-grid densa">${candidatos.map((c, i) => `
      <div class="opcao-card" data-vitalidade-ficha="${i}" style="cursor:pointer" title="Toque no card para ver a ficha">
        <div class="opcao-nome">${escHtml(c.nome)}</div>
        <div class="opcao-resumo">PV ${c.pv_atual}/${c.pv_max} → ${Math.min(c.pv_max, c.pv_atual + pv)}</div>
        <button class="btn btn-sm btn-success" data-vitalidade-acao="curar" data-i="${i}" style="margin-top:6px">Curar +${Math.min(pv, c.pv_max - c.pv_atual)}</button>
      </div>`).join('')}</div>`,
  '<button class="btn btn-secondary" id="btn-fechar-vitalidade">Não usar</button>');
  document.getElementById('btn-fechar-vitalidade')?.addEventListener('click', () => window.fecharModal());
  document.querySelectorAll('[data-vitalidade-ficha]').forEach((el) => el.addEventListener('click', (ev) => {
    if (ev.target.closest('button')) return;
    const c = candidatos[Number(el.dataset.vitalidadeFicha)];
    if (c.tipo === 'familiar') {
      const f = estadoFamiliar(char);
      const criatura = criaturasApendice().find((x) => x.nome === f?.forma);
      if (criatura) abrirPopupSobreposto(`Familiar: ${f.forma}`, fichaTecnica(criatura));
    } else if (mortoDe(c)) abrirFichaMortoVivo(mortoDe(c));
  }));
  document.querySelectorAll('[data-vitalidade-acao="curar"]').forEach((btn) => btn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const c = candidatos[Number(btn.dataset.i)];
    const curado = curarCandidatoVitalidade(char, c, pv);
    salvar();
    window.fecharModal();
    renderFichaCompleta();
    toast(`Vitalidade Morta-Viva: ${c.nome} recuperou ${curado} PV.`, 'success');
  }));
}

/**
 * Resiliência Sepulcral (Poder Sepulcral, nível 6): a Recuperação Arcana tira
 * 1 nível de Exaustão. Chamado depois de a Recuperação Arcana concluir.
 * @returns {string} Texto para o toast; vazio se nada mudou.
 */
export function aplicarResilienciaSepulcral() {
  if (!ehNecromante(char) || nivelDoMago(char) < 6 || !(char.exaustao > 0)) return '';
  char.exaustao -= 1;
  if (char.exaustao === 0) char.condicoes = (char.condicoes || []).filter((c) => c !== 'Exaustão');
  return ` Resiliência Sepulcral: Exaustão ${char.exaustao + 1} → ${char.exaustao}.${avisoLivroNaoEmpunhado(char) ? ' Livro de magias não empunhado.' : ''}`;
}

/**
 * Popup do livro de magias do Necromante: o que ele é, quanto custa em mãos e
 * quais características exigem que esteja empunhado, com o valor atual de cada
 * uma e a tela onde ela é usada.
 */
export function abrirDetalheLivro() {
  const nivel = nivelDoMago(char);
  const empunhado = livroEmpunhado(char);
  const linha = (minimo, nome, efeito, onde) => `
    <div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--border-light)">
      <div><strong>${nome}</strong>
        <span class="badge ${nivel >= minimo ? 'badge-success' : 'badge-secondary'}" style="font-size:0.65rem">${nivel >= minimo ? 'Ativa' : `Nível ${minimo}`}</span></div>
      <div>${efeito}</div>
      <div style="font-size:0.78rem;color:var(--text-muted)">Onde é usada: ${onde}</div>
    </div>`;
  abrirPopupSobreposto('Livro de magias', `
    <p>O livro de magias do Necromante. Empunhado, ocupa <strong>1 mão</strong> (entra na contagem do botão Mãos) e
    ativa as características abaixo. Hoje está <strong>${empunhado ? 'empunhado' : 'guardado'}</strong>.</p>
    <p style="font-size:0.8rem;color:var(--text-muted)">O app não bloqueia nada sem o livro: as características continuam valendo e
    aparece o aviso "Livro de magias não empunhado". Empunhar exige uma mão livre.</p>
    ${linha(6, 'Poder Sepulcral — Resiliência Sepulcral',
      'Ao usar Recuperação Arcana, seu nível de Exaustão diminui em 1.',
      'botão Recuperação Arcana, no painel de recursos do Mago (a mensagem confirma a redução).')}
    ${linha(6, 'Poder Sepulcral — Necrose Esmagadora',
      'O dano das suas magias e características de Mago ignora Resistência a dano Necrótico.',
      'regra de mesa, sem cálculo automático; lembrete no popup de cada Morto-Vivo.')}
    ${linha(6, 'Servos Fortalecidos — Fortitude Morta-Viva',
      `Todo Morto-Vivo que você cria com magia de Necromancia ganha +${fortitudeMortaViva(char)} no máximo e no atual de PV (Int + metade do nível).`,
      'card Em campo, botão Registrar morto-vivo (o registro já soma o bônus).')}
    ${linha(6, 'Servos Fortalecidos — Golpe Debilitante',
      `Morto-Vivo seu a até 18 m que atinge uma criatura causa +${golpeDebilitante(char)} de dano Necrótico.`,
      'popup de cada Morto-Vivo, no card Em campo.')}
    ${linha(14, 'Mestre da Morte — Fortalecer Mortos-Vivos',
      `Ação Bônus: cada Morto-Vivo seu ganha ${nivel} PV temporários, 1 vez por Descanso Longo.`,
      'card Em campo, botão Fortalecer (volta no Descanso Longo).')}
    ${linha(14, 'Mestre da Morte — Extinguir Mortos-Vivos',
      'Faz um Morto-Vivo reduzido a 0 PV explodir em dano Necrótico (d6 pela metade dos Dados de Vida, Emanação de 3 m).',
      'card Em campo, botão Extinguir.')}`);
}
