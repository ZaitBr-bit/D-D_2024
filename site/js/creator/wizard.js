// ============================================================
// Estado e navegacao do criador
//
// `personagem`, `stepAtual`, `visitados`, `dadosCache` e `containerRef` moram
// aqui porque e aqui que sao reatribuidos. Os setters do fim do arquivo
// existem so para pages/creator.js e troca-ui.js.
//
// ATENCAO: renderWizard monta o shell do criador. As classes
// wizard-steps-sticky, wizard-content-area, wizard-nav-fixed e
// wizard-nav-inner precisam bater com site/css/app.css -- foi
// exatamente aqui que a refatoracao anterior quebrou o layout.
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { CLASSES_INFO } from '../dados-classes.js';
import { PASSOS, linhaDePendencias, passosDaCriacao, pendenciasDoPasso } from '../regras-criacao-pendencias.js';
import { CHAVES_ESCOLHAS, recortarEscolhas } from '../regras-criacao-troca.js';
import { linhaDoPersonagem, pvInicial } from '../regras-criacao-apresentacao.js';
import { getPersonagem, salvarPersonagem } from '../store.js';
import { enfileirarSync } from '../sync.js';
import { vincularPersonagem } from '../campanha.js';
import { debounce, gerarId, getEspacosMagia, toast } from '../utils.js';
import { montarCatalogo } from './catalogo.js';
import { FERRAMENTAS_TODAS, INSTRUMENTOS_MUSICAIS, consolidarPericiasProficientes, obterTruquesEspecie } from './comum.js';
import { aplicarFerramentasDaCriacao, concederTruquesDeEntrada } from '../regras-artifice.js';
import { resistenciasDaEspecie } from '../regras-resistencias-especie.js';
import { aplicarFerramentaDaEspecie } from '../regras-bonus-especie.js';
import { renderStepAntecedente } from './passo-antecedente.js';
import { renderStepAtributos } from './passo-atributos.js';
import { renderStepClasse } from './passo-classe.js';
import { coletarDetalhes, renderStepDetalhes } from './passo-detalhes.js';
import { renderStepEquipamento } from './passo-equipamento.js';
import { renderStepEspecie } from './passo-especie.js';
import { renderStepMagias } from './passo-magias.js';
import { apagarRascunho, gravarRascunho, textoDoRascunho } from './rascunho.js';
import { edicaoAberta } from './troca-ui.js';

const ESPERA_MUDANCA = 200;
const ESPERA_ALVO = 3000;

export let personagem = null;
let stepAtual = 0;
// Índices em PASSOS dos passos em que o jogador já entrou.
let visitados = new Set();
export let dadosCache = {};
export let containerRef = null;

// Desenho do passo atual, com as cargas dele, e se ele já terminou.
let passoPronto = Promise.resolve();
let passoDesenhado = false;
// Último HTML da trilha: redesenhar sem mudança perderia um toque em andamento.
let trilhaDesenhada = '';
// True depois de Criar Personagem: repetir a conclusão somaria proficiências e vínculo.
let jaCriado = false;
// Último conteúdo que esta aba abriu ou gravou: igual a ele, não há mudança do jogador a gravar.
let ultimoRascunho = null;
// Texto do rascunho ao abrir a criação; undefined depois do primeiro desenho ou sem rascunho.
let textoAberto;

/** Catálogo das regras com a classe e os dados do livro já carregados. */
function catalogoAtual() {
  return montarCatalogo(dadosCache);
}

/** Índices dos passos que existem para o personagem. */
function passosAtuais() {
  return passosDaCriacao({ personagem }, catalogoAtual());
}

/** O que falta no passo de índice `passo`. */
function pendenciasDe(passo) {
  return pendenciasDoPasso(PASSOS[passo].id, { personagem, escolhas: dadosCache }, catalogoAtual());
}

/** True se o jogador já chegou ao passo. O que surge antes de um visitado (Magias) também conta. */
function foiVisitado(passo) {
  return [...visitados].some(v => v >= passo);
}

/** Leva ao personagem o que está na tela, inclusive o campo em edição, que só grava ao perder o foco. */
function gravarCampos() {
  const campo = document.activeElement;
  if (campo?.closest('#wizard-content')) campo.blur();
  coletarDetalhes();
}

/** Muda de passo sem apagar nada. Com o personagem já criado, não faz nada. */
export function irParaPasso(passo) {
  if (jaCriado) return;
  gravarCampos();
  stepAtual = passo;
  renderWizard();
}

/** Resolve depois de `ms` milissegundos. */
function esperar(ms) {
  return new Promise(resolve => { setTimeout(resolve, ms); });
}

/** HTML da trilha: o passo atual com número e nome; os demais com número, visto ou "!". */
function trilhaHtml(passos) {
  const posicao = passos.indexOf(stepAtual);
  const completo = !pendenciasDe(stepAtual).length;
  return passos.map((passo, i) => {
    const { label } = PASSOS[passo];
    const atual = passo === stepAtual;
    const visitado = foiVisitado(passo);
    const falta = visitado && pendenciasDe(passo).length > 0;
    const liberado = visitado || (completo && i === posicao + 1);
    const marca = !visitado ? i + 1 : falta ? '!' : '&#10003;';
    return `
      <button type="button" data-step="${passo}" ${liberado ? '' : 'disabled'} ${atual ? 'aria-current="step"' : ''}
              class="wizard-step ${atual ? 'active' : falta ? 'pendente' : visitado ? 'done' : ''}"
              aria-label="${label}${falta ? ', falta preencher' : visitado ? ', completo' : ''}">
        ${atual ? '' : `<span class="wizard-step-num">${marca}</span>`}
        <span class="wizard-step-label">${atual ? `${i + 1}. ` : ''}${label}</span>
      </button>`;
  }).join('');
}

/** Redesenha a trilha e a contagem de passos, se mudaram, mantendo o foco do teclado. */
function desenharTrilha() {
  const passos = passosAtuais();
  const html = trilhaHtml(passos);
  if (html === trilhaDesenhada) return;
  trilhaDesenhada = html;
  const trilha = containerRef.querySelector('.wizard-steps');
  const focado = document.activeElement?.closest('.wizard-step')?.dataset.step;
  trilha.innerHTML = html;
  if (focado) trilha.querySelector(`[data-step="${focado}"]`)?.focus({ preventScroll: true });
  document.getElementById('criador-contagem').textContent = `${passos.indexOf(stepAtual) + 1} de ${passos.length}`;
}

/** Escreve a linha "Falta" e tira o destaque do que já foi resolvido. */
function desenharFalta() {
  const pendencias = pendenciasDe(stepAtual);
  const linha = document.getElementById('criador-falta');
  // Em Detalhes, sem pendência, a linha diz quem é o personagem.
  const completo = PASSOS[stepAtual].id === 'detalhes'
    ? linhaDoPersonagem({ personagem, escolhas: dadosCache }, catalogoAtual()) : undefined;
  linha.textContent = linhaDePendencias(pendencias, completo);
  linha.disabled = !pendencias.length;
  linha.classList.toggle('completo', !pendencias.length);
  containerRef.querySelectorAll('.criador-alvo').forEach(el => {
    if (!pendencias.some(p => el.matches(p.alvo))) el.classList.remove('criador-alvo');
  });
}

/**
 * Atualiza a trilha, a linha "Falta" e o rascunho depois de uma mudança. Não faz nada com um popup
 * de edição aberto, com o passo ainda carregando ou fora da tela de criação.
 */
export function aoMudarCriacao() {
  if (!document.getElementById('criador-falta') || !passoDesenhado || edicaoAberta()) return;
  coletarDetalhes();
  desenharTrilha();
  desenharFalta();
  guardarRascunho();
}

/**
 * Grava o estado confirmado no aparelho, se ele mudou nesta aba: outra pode ter gravado ou apagado o rascunho.
 * Sem classe, com o personagem já criado ou fora da criação, não faz nada.
 */
function guardarRascunho() {
  if (jaCriado || !personagem?.classe || !document.getElementById('criador-falta')) return;
  const rascunho = { estado: estadoAtual(), passo: stepAtual, visitados: [...visitados] };
  const conteudo = JSON.stringify(rascunho);
  if (conteudo === ultimoRascunho) return;
  // O desenho de abertura só normaliza o que foi lido; não substitui o que outra aba gravou ou apagou.
  const abertura = textoAberto !== undefined;
  const gravou = (!abertura || textoAberto === textoDoRascunho()) && gravarRascunho(rascunho);
  textoAberto = undefined;
  if (gravou || abertura) ultimoRascunho = conteudo;
}

/** Guarda o rascunho ao sair da tela ou da página, com o campo em edição. Escolha de popup aberto fica de fora. */
export function guardarAoSair() {
  if (!document.getElementById('criador-falta') || jaCriado || edicaoAberta()) return;
  gravarCampos();
  guardarRascunho();
}

/** Guarda o rascunho quando a página é ocultada e devolve o foco ao campo em edição. */
function guardarAoOcultar() {
  if (document.visibilityState !== 'hidden') return;
  const campo = document.activeElement;
  guardarAoSair();
  if (campo !== document.activeElement) campo.focus({ preventScroll: true });
}

const agendarMudanca = debounce(aoMudarCriacao, ESPERA_MUDANCA);

/** Monta a tela da criação no passo atual. */
export function renderWizard() {
  const container = containerRef;
  const passos = passosAtuais();
  const posicao = passos.indexOf(stepAtual);
  visitados.add(stepAtual);
  const foco = document.activeElement?.closest('.wizard-step') ? '.wizard-step.active'
    : document.activeElement?.closest('.wizard-nav-fixed') ? `#${document.activeElement.id}` : null;

  container.innerHTML = `
    <nav class="wizard-steps wizard-steps-sticky" aria-label="Passos da criação"></nav>
    <div id="wizard-content" class="wizard-content-area"></div>
    <div class="wizard-nav-fixed">
      <div role="status"><button type="button" class="criador-falta" id="criador-falta" disabled>Carregando…</button></div>
      <div class="wizard-nav-inner">
        <button class="btn btn-secondary" id="btn-prev" ${posicao === 0 ? 'disabled' : ''}>
          &#8592; Anterior
        </button>
        <span id="criador-contagem" style="font-size:0.8rem;color:var(--text-muted)"></span>
        ${posicao === passos.length - 1
          ? '<button class="btn btn-success" id="btn-finalizar">Criar Personagem &#10003;</button>'
          : '<button class="btn btn-primary" id="btn-next">Pr\u00f3ximo &#8594;</button>'
        }
      </div>
    </div>
  `;
  trilhaDesenhada = '';
  desenharTrilha();
  if (foco) {
    // O botão usado pode ter sumido (Próximo, no último passo) ou estar desabilitado (Anterior, no primeiro).
    const destino = [foco, '#btn-finalizar', '.wizard-step.active']
      .map(seletor => container.querySelector(seletor)).find(el => el && !el.disabled);
    destino.focus({ preventScroll: true });
  }

  document.getElementById('btn-prev').addEventListener('click', () => {
    irParaPasso(passosAtuais().findLast(p => p < stepAtual));
  });
  document.getElementById('btn-next')?.addEventListener('click', avancar);
  document.getElementById('btn-finalizar')?.addEventListener('click', finalizar);
  document.getElementById('criador-falta').addEventListener('click', () => {
    mostrarPendencia(Date.now() + ESPERA_ALVO);
  });

  // Passo ainda não visitado só abre por avancar(), que confere as pendências do atual.
  container.querySelector('.wizard-steps').addEventListener('click', (e) => {
    const passo = Number(e.target.closest('.wizard-step')?.dataset.step ?? stepAtual);
    if (passo === stepAtual) return;
    if (foiVisitado(passo)) irParaPasso(passo);
    else avancar();
  });

  // Captura no documento: cards que param o evento e os modais, fora da tela do passo, também contam.
  for (const evento of ['input', 'change', 'click']) document.addEventListener(evento, agendarMudanca, true);
  window.addEventListener('pagehide', guardarAoSair);
  document.addEventListener('visibilitychange', guardarAoOcultar);

  // O rodapé cresce com a linha "Falta"; o conteúdo reserva a altura dele.
  new ResizeObserver(([{ target }]) => {
    document.documentElement.style.setProperty('--criador-rodape', `${target.offsetHeight}px`);
  }).observe(container.querySelector('.wizard-nav-fixed'));

  // Rolar ao topo ao trocar de passo
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // As pendências só valem depois do desenho: o passo normaliza perícias, idiomas e talentos.
  const conteudo = document.getElementById('wizard-content');
  passoDesenhado = false;
  passoPronto = renderStep(conteudo)
    .catch(err => console.error('Falha ao desenhar o passo da criação:', err))
    .then(() => {
      if (!conteudo.isConnected) return;
      passoDesenhado = true;
      aoMudarCriacao();
    });
}

/** Desenha o conteúdo do passo atual; resolve quando as cargas dele terminam. */
async function renderStep(el) {
  switch (PASSOS[stepAtual].id) {
    case 'classe': return renderStepClasse(el);
    case 'especie': return renderStepEspecie(el);
    case 'antecedente': return renderStepAntecedente(el);
    case 'atributos': return renderStepAtributos(el);
    case 'equipamento': return renderStepEquipamento(el);
    case 'magias': return renderStepMagias(el);
    case 'detalhes': return renderStepDetalhes(el);
  }
}

/** Espera o passo carregar, até o instante `limite`. Devolve o conteúdo dele, ou null se o jogador saiu do passo. */
async function esperarPasso(limite) {
  const conteudo = document.getElementById('wizard-content');
  await Promise.race([passoPronto, esperar(limite - Date.now())]);
  return conteudo?.isConnected ? conteudo : null;
}

/** Vai ao passo seguinte; com pendência, leva ao que falta. */
async function avancar() {
  const limite = Date.now() + ESPERA_ALVO;
  if (!await esperarPasso(limite)) return;
  gravarCampos();
  if (pendenciasDe(stepAtual).length) mostrarPendencia(limite);
  else irParaPasso(passosAtuais().find(p => p > stepAtual));
}

/** Rola até o primeiro ponto que falta no passo e o destaca. Se ele não aparecer até `limite`, mostra a mensagem. */
async function mostrarPendencia(limite) {
  const conteudo = await esperarPasso(limite);
  if (!conteudo) return;
  gravarCampos();
  const [primeira] = pendenciasDe(stepAtual);
  if (!primeira) return;
  // O que falta pode estar em outra aba do passo: abre a aba antes de procurar o alvo.
  if (primeira.aba) conteudo.querySelector(`[data-aba="${primeira.aba}"][aria-selected="false"]`)?.click();

  // Parte do passo pode recarregar depois de pronta (abas do Iniciado em Magia).
  let alvos = conteudo.querySelectorAll(primeira.alvo);
  while (!alvos.length && Date.now() < limite) {
    await esperar(100);
    if (!conteudo.isConnected) return;
    alvos = conteudo.querySelectorAll(primeira.alvo);
  }
  if (!alvos.length) {
    toast(primeira.mensagem, 'error');
    return;
  }

  conteudo.querySelectorAll('.criador-alvo').forEach(el => el.classList.remove('criador-alvo'));
  alvos.forEach(el => el.classList.add('criador-alvo'));
  const [alvo] = alvos;
  if (alvo.tabIndex < 0) alvo.tabIndex = -1;
  alvo.focus({ preventScroll: true });
  const cabe = alvo.offsetHeight < window.innerHeight / 2;
  alvo.scrollIntoView({ behavior: 'smooth', block: cabe ? 'center' : 'start' });
}

/** Grava a ficha criada. Se não couber, libera o espaço do rascunho e tenta mais uma vez. */
function salvarCriado(criado) {
  try {
    salvarPersonagem(criado);
    return true;
  } catch {
    apagarRascunho();
    // Apagado por esta aba: se a ficha não couber, o mesmo estado precisa ser gravado de novo.
    ultimoRascunho = null;
  }
  if (getPersonagem(criado.id)) {
    // A ficha coube e só a fila da nuvem falhou: salvar de novo sem mudança não a enfileira.
    try {
      enfileirarSync(criado);
    } catch (err) {
      console.error('Falha ao enfileirar o personagem criado:', err);
    }
    return true;
  }
  try {
    salvarPersonagem(criado);
    return true;
  } catch (err) {
    console.error('Falha ao salvar o personagem criado:', err);
    return false;
  }
}

/** Conclui a criação: grava o personagem e abre a ficha. Com pendência, leva ao primeiro passo que a tem. */
async function finalizar() {
  if (jaCriado) return;
  gravarCampos();
  const pendente = passosAtuais().find(p => pendenciasDe(p).length);
  if (pendente !== undefined) {
    if (pendente !== stepAtual) irParaPasso(pendente);
    mostrarPendencia(Date.now() + ESPERA_ALVO);
    return;
  }
  // Daqui em diante o personagem já está criado: aoMudarCriacao não tem o que atualizar.
  passoDesenhado = false;
  jaCriado = true;
  // Ficha com o mesmo id (rascunho concluído em outra aba) não pode ser substituída.
  if (getPersonagem(personagem.id)) personagem.id = gerarId();
  const antes = estadoAtual();

  // Garantia da lista de pericias: a escolha da classe mora no passo 1 e as
  // demais fontes em passos diferentes, entao a montagem final e refeita aqui
  // (idempotente) antes de gravar, sem depender de qual passo renderizou por ultimo.
  consolidarPericiasProficientes();

  // Calcular PV
  const info = CLASSES_INFO[personagem.classe];
  if (info) {
    const pv = pvInicial(personagem, catalogoAtual());
    personagem.pv_max = pv.total;
    // Tenacidade Anã e Vigoroso: a subida de nível lê o que já foi somado.
    if (pv.anao) personagem.bonus_pv_anao_aplicado = pv.anao;
    if (pv.vigoroso) personagem.bonus_pv_vigoroso_aplicado = pv.vigoroso;
    personagem.pv_atual = personagem.pv_max;
    personagem.dados_vida_total = personagem.nivel;
    personagem.salvaguardas_proficientes = info.salvaguardas;
  }

  // Calcular espaços de magia
  if (info?.conjurador && dadosCache.classeData?.tabela_caracteristicas) {
    personagem.espacos_magia = getEspacosMagia(dadosCache.classeData.tabela_caracteristicas, personagem.nivel);
  }

  // Aplicar Ordem Divina do Clérigo
  if (personagem.classe === 'Clérigo' && personagem.ordem_divina === 'Protetor') {
    // Adicionar proficiência em armas Marciais e Armadura Pesada
    if (!personagem.proficiencias_extra) personagem.proficiencias_extra = [];
    personagem.proficiencias_extra.push('Armas Marciais', 'Armadura Pesada');
  }

  // Aplicar Ordem Primal do Druida
  if (personagem.classe === 'Druida' && (personagem.ordem_primal === 'Protetor' || personagem.escolhas_classe?.ordem_primal?.[0] === 'Protetor')) {
    if (!personagem.proficiencias_extra) personagem.proficiencias_extra = [];
    personagem.proficiencias_extra.push('Armas Marciais', 'Armadura Média');
  }

  // Aplicar expertise de classes que escolhem na criação
  if (!personagem.pericias_expertise) personagem.pericias_expertise = [];

  // Ladino: 2 perícias para Especialização (nível 1)
  if (personagem.classe === 'Ladino' && personagem.escolhas_classe?.especialista?.length) {
    personagem.escolhas_classe.especialista.forEach(p => {
      if (!personagem.pericias_expertise.includes(p)) {
        personagem.pericias_expertise.push(p);
      }
    });
  }

  // Guardião: Explorador Hábil - 1 perícia para Especialização (nível 2)
  if (personagem.classe === 'Guardião' && personagem.escolhas_classe?.especialista?.length) {
    personagem.escolhas_classe.especialista.forEach(p => {
      if (!personagem.pericias_expertise.includes(p)) {
        personagem.pericias_expertise.push(p);
      }
    });
  }

  // Mago: Acadêmico - 2 perícias de conhecimento para Especialização (nível 2)
  if (personagem.classe === 'Mago' && personagem.escolhas_classe?.academico?.length) {
    personagem.escolhas_classe.academico.forEach(p => {
      if (!personagem.pericias_expertise.includes(p)) {
        personagem.pericias_expertise.push(p);
      }
    });
  }

  if (!personagem.nome) personagem.nome = 'Sem Nome';

  // Aplicar resistencias da especie (regras-resistencias-especie.js)
  const especie = personagem.especie;
  const tracosEscolhidos = personagem.tracos_escolhidos || [];
  const resistenciasEspecie = resistenciasDaEspecie(especie, tracosEscolhidos);

  // Aplicar resistencias da especie (sem duplicar existentes)
  if (resistenciasEspecie.length > 0) {
    if (!personagem.resistencias) personagem.resistencias = [];
    for (const r of resistenciasEspecie) {
      if (!personagem.resistencias.includes(r)) {
        personagem.resistencias.push(r);
      }
    }
  }

  // Aplicar pericias de especie (Kenku: Memória Kenku — 2 pericias à escolha)
  if (personagem.pericias_especie?.length) {
    if (!personagem.pericias_proficientes) personagem.pericias_proficientes = [];
    personagem.pericias_especie.forEach(p => {
      if (p && !personagem.pericias_proficientes.includes(p)) {
        personagem.pericias_proficientes.push(p);
      }
    });
  }

  // Ferramenta de Projeto Especializado (Warforged)
  aplicarFerramentaDaEspecie(personagem);

  // Adicionar truques concedidos pela espécie/traço (sem duplicar)
  const truquesEspecie = obterTruquesEspecie(especie, tracosEscolhidos);
  if (truquesEspecie.length > 0) {
    if (!personagem.magias_conhecidas) personagem.magias_conhecidas = [];
    for (const nome of truquesEspecie) {
      if (!personagem.magias_conhecidas.find(m => m.nome === nome)) {
        personagem.magias_conhecidas.push({ nome, circulo: 0, origem: 'especie' });
      }
    }
  }

  // Adicionar magias do Iniciado em Magia (truques e magia de 1o circulo) — todas as instâncias
  for (const im of (personagem.iniciado_em_magia_instancias || [])) {
    if (!im?.lista) continue;
    if (!personagem.magias_conhecidas) personagem.magias_conhecidas = [];
    for (const nome of (im.truques || [])) {
      if (!personagem.magias_conhecidas.find(m => m.nome === nome)) {
        personagem.magias_conhecidas.push({ nome, circulo: 0, origem: 'iniciado_em_magia' });
      }
    }
    // A magia de 1o circulo fica sempre preparada (origem especial, 1 uso grátis por descanso longo)
    if (im.magia) {
      if (!personagem.magias_preparadas) personagem.magias_preparadas = [];
      const existenteIM = personagem.magias_preparadas.find(m => m.nome === im.magia);
      if (existenteIM) {
        existenteIM.origem = 'iniciado_em_magia';
        existenteIM.gratis_usado = false;
      } else {
        personagem.magias_preparadas.push({ nome: im.magia, circulo: 1, origem: 'iniciado_em_magia', gratis_usado: false });
      }
    }
  }

  // Artífice: ferramentas fixas + a de artesão escolhida, e o truque Reparar da Magia de Funileiro.
  aplicarFerramentasDaCriacao(personagem);
  concederTruquesDeEntrada(personagem, personagem.classe);

  // Distribuir escolhas de talentos nas arrays de proficiência corretas
  if (personagem.escolhas_talento) {
    if (!personagem.proficiencias_ferramentas) personagem.proficiencias_ferramentas = [];
    if (!personagem.proficiencias_instrumentos) personagem.proficiencias_instrumentos = [];
    for (const contexto of Object.keys(personagem.escolhas_talento)) {
      const escolhas = personagem.escolhas_talento[contexto];
      if (!Array.isArray(escolhas)) continue;
      for (const escolha of escolhas) {
        if (INSTRUMENTOS_MUSICAIS.includes(escolha) && !personagem.proficiencias_instrumentos.includes(escolha)) {
          personagem.proficiencias_instrumentos.push(escolha);
        } else if (FERRAMENTAS_TODAS.includes(escolha) && !personagem.proficiencias_ferramentas.includes(escolha)) {
          personagem.proficiencias_ferramentas.push(escolha);
        }
      }
    }
  }

  personagem.configuracao_criacao = {
    atributos: {
      metodo: dadosCache.attrMode || 'manual',
      valoresBase: { ...personagem.atributos_base },
      rolagens: dadosCache.attrMode === 'rolagem' ? { ...(dadosCache.rolagemValores || {}) } : null
    }
  };
  // `origem` só serve à criação: o personagem salvo mantém o formato de sempre.
  (personagem.iniciado_em_magia_instancias || []).forEach(im => { delete im.origem; });
  const criado = personagem;
  if (!salvarCriado(criado)) {
    // Volta ao estado de antes da conclusão: repetir não soma nada, e o rascunho é regravado.
    definirEstado(antes);
    jaCriado = false;
    passoDesenhado = true;
    aoMudarCriacao();
    toast('Não foi possível salvar o personagem. Libere espaço no aparelho e toque em Criar Personagem de novo.', 'error');
    return;
  }
  apagarRascunho();
  toast('Personagem criado com sucesso!', 'success');
  // Rota `#criar/{cid}`: a ficha nasce na mesa.
  const mesa = /^#criar\/([A-Za-z0-9_-]+)$/.exec(window.location.hash)?.[1];
  if (mesa) {
    containerRef.querySelectorAll('.wizard-step, .wizard-nav-fixed button').forEach(el => { el.disabled = true; });
    const rota = window.location.hash;
    const resposta = await vincularPersonagem(mesa, criado);
    if (!resposta.ok) toast(resposta.erro, 'error');
    // Quem saiu do criador durante a espera fica onde está.
    if (window.location.hash !== rota) return;
  }
  window.navegar(`ficha/${criado.id}`);
}

// --- Setters -------------------------------------------------------------
// Modulos ES nao permitem atribuir a um binding importado. As cinco primeiras
// funcoes sao chamadas so por pages/creator.js, ao abrir o wizard.

/** Define o personagem em construcao. Chamado so por renderCreator. */
export function definirPersonagem(valor) {
  personagem = valor;
  jaCriado = false;
  ultimoRascunho = null;
  textoAberto = undefined;
}

/** Informa o texto do rascunho que a criação vai abrir. Chamado so por pages/creator.js. */
export function definirTextoAberto(texto) { textoAberto = texto; }

/** Define o passo atual do wizard e os já visitados. Chamado so por pages/creator.js. */
export function definirStep(valor, vistos = []) {
  stepAtual = valor;
  visitados = new Set(vistos);
}

/** Define o cache de dados dos passos. Chamado so por renderCreator. */
export function definirDadosCache(valor) { dadosCache = valor; }

/** Define o conteiner raiz do criador. Chamado so por renderCreator. */
export function definirContainer(valor) { containerRef = valor; }

/** Cópia do estado da criação: o personagem e as escolhas guardadas em dadosCache. */
export function estadoAtual() {
  return { personagem: structuredClone(personagem), escolhas: recortarEscolhas(dadosCache) };
}

/** Aplica uma cópia de `estado`. Escolha ausente nele é apagada de dadosCache; os dados do livro ficam. */
export function definirEstado(estado) {
  personagem = structuredClone(estado.personagem);
  for (const chave of CHAVES_ESCOLHAS) delete dadosCache[chave];
  Object.assign(dadosCache, recortarEscolhas(estado.escolhas));
}
