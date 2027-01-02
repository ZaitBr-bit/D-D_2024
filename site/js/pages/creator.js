// ============================================================
// Wizard de Criação de Personagem (até 7 passos)
// ============================================================
import { CLASSES_INFO } from '../dados-classes.js';
import { getAntecedentes, getClasse, getEspecies } from '../db.js';
import { passosDaCriacao } from '../regras-criacao-pendencias.js';
import { aplicarTroca } from '../regras-criacao-troca.js';
import { normalizarCarteira } from '../moedas.js';
import { sanearFicha } from '../regras-sanear-ficha.js';
import { criarPersonagemVazio } from '../store.js';
import {
  definirPersonagem, definirStep, definirDadosCache, definirContainer, definirEstado, definirTextoAberto,
  guardarAoSair,
} from '../creator/wizard.js';
import { dadosCache, renderWizard } from '../creator/wizard.js';
import { esquecerBlocos } from '../creator/blocos.js';
import { montarCatalogo } from '../creator/catalogo.js';
import { guardarEspecies } from '../creator/comum.js';
import { apagarRascunho, lerRascunho, soNumeros, textoDoRascunho } from '../creator/rascunho.js';
import { edicaoAberta } from '../creator/troca-ui.js';
import { abrirModal, escHtml, fecharModal, fecharModalTodos, toast } from '../utils.js';

const ESPERA_MODAL = 200;

// Encerra a criação aberta; null fora dela.
let encerrar = null;
// Registrado ao carregar o módulo: no Chromium, os ouvintes de window seguem a ordem de registro,
// mesmo com `capture`, e este precisa rodar antes de o roteador desenhar a tela seguinte.
window.addEventListener('hashchange', () => {
  encerrar?.();
  encerrar = null;
}, { capture: true });

/** Abre o criador; com rascunho no aparelho, pergunta antes se o jogador quer continuar. */
export async function renderCreator(container) {
  // Popup de uma criação anterior gravaria no personagem novo.
  if (edicaoAberta()) fecharModalTodos();
  let saiu = false;
  encerrar = () => {
    saiu = true;
    fecharModalTodos();
    guardarAoSair();
  };
  comecarVazio(container);
  // Tira da tela a criação anterior: os campos dela não valem para o personagem novo.
  container.innerHTML = '';

  // Pré-carregar dados essenciais
  const rascunho = lerRascunho();
  const texto = textoDoRascunho();
  const [antecedentes, especies, classeData] = await Promise.all([
    getAntecedentes(),
    getEspecies(),
    rascunho && carregarClasse(rascunho),
  ]);
  if (saiu) return;
  dadosCache.antecedentes = antecedentes?.antecedentes || [];
  guardarEspecies(especies);

  if (!rascunho) {
    renderWizard();
    return;
  }
  let escolha;
  try {
    completarPersonagem(rascunho.estado.personagem);
    escolha = await perguntarRascunho(rascunho, classeData, () => saiu);
  } catch (err) {
    ignorarRascunho(container, err);
    return;
  }
  if (saiu) return;
  if (escolha === 'continuar') {
    await continuarRascunho(container, { ...rascunho, texto }, () => saiu);
    return;
  }
  apagarRascunho();
  renderWizard();
}

/** Zera o estado do criador: personagem vazio, no primeiro passo. */
function comecarVazio(container) {
  definirContainer(container);
  definirPersonagem(criarPersonagemVazio());
  definirDadosCache({});
  definirStep(0);
  esquecerBlocos();
}

/** Abre a criação vazia quando a estrutura do rascunho não serve às regras. Ele só é substituído ao escolher a classe. */
function ignorarRascunho(container, erro) {
  console.warn('Rascunho da criação ignorado:', erro);
  const { antecedentes, especies, especiesIncompletas } = dadosCache;
  comecarVazio(container);
  Object.assign(dadosCache, { antecedentes, especies, especiesIncompletas });
  renderWizard();
}

/** Dados da classe do rascunho; undefined se a classe não existe mais e null se não carregaram. */
function carregarClasse({ estado }) {
  const { classe } = estado.personagem;
  return Object.hasOwn(CLASSES_INFO, classe) ? getClasse(classe) : undefined;
}

/** Troca por valores vazios os campos do personagem que faltam ou têm tipo errado. */
function completarPersonagem(p) {
  const tipo = (v) => (Array.isArray(v) ? 'lista' : typeof v);
  const vazio = criarPersonagemVazio();
  for (const [campo, padrao] of Object.entries(vazio)) {
    // Campo que nasce null aceita qualquer valor.
    if (padrao === null) continue;
    if (p[campo] === null || tipo(p[campo]) !== tipo(padrao)) p[campo] = padrao;
  }
  for (const campo of ['atributos', 'atributos_base', 'bonus_antecedente']) {
    p[campo] = { ...vazio[campo], ...soNumeros(p[campo]) };
  }
  p.moedas = normalizarCarteira(p.moedas);
  p.grimorio = p.grimorio.filter((m) => typeof m?.nome === 'string');
  if (Array.isArray(p.iniciado_em_magia_instancias)) {
    p.iniciado_em_magia_instancias = p.iniciado_em_magia_instancias.filter((im) => Array.isArray(im?.truques));
  } else {
    delete p.iniciado_em_magia_instancias;
  }
  sanearFicha(p);
}

/** Catálogo das regras com os dados do livro já carregados e a classe do rascunho. */
function catalogoCom(classeData) {
  return montarCatalogo({ ...dadosCache, classeData: classeData || null });
}

/** Passo em que o rascunho abre: o gravado ou, se o personagem não o tem, o anterior a ele. */
function passoDoRascunho(estado, passo, catalogo) {
  const passos = passosDaCriacao(estado, catalogo);
  const aberto = passos.findLast((p) => p <= passo);
  return { aberto, numero: passos.indexOf(aberto) + 1, total: passos.length };
}

/** Espera fechar outro modal (notas de versão): aberta sobre ele, a pergunta não avisa quando fecha. */
async function esperarModalLivre(saiu) {
  const overlay = document.getElementById('modal-overlay');
  while (overlay.style.display === 'flex' && !saiu()) {
    await new Promise((resolve) => { setTimeout(resolve, ESPERA_MODAL); });
  }
}

/** Abre "Continuar de onde parou?". Devolve 'continuar' (também ao fechar pelo ×) ou 'novo'. */
async function perguntarRascunho({ estado, passo }, classeData, saiu) {
  const { personagem: p } = estado;
  const { numero, total } = passoDoRascunho(estado, passo, catalogoCom(classeData));
  await esperarModalLivre(saiu);
  if (saiu()) return 'continuar';

  const linha = (rotulo, valor) => `<dt>${rotulo}</dt><dd>${escHtml(valor)}</dd>`;
  const corpo = `
    <dl id="rascunho-resumo">
      ${p.nome ? linha('Nome', p.nome) : ''}
      ${linha('Espécie', p.especie || 'ainda não escolhida')}
      ${linha('Classe', p.classe)}
      ${linha('Antecedente', p.antecedente || 'ainda não escolhido')}
      ${linha('Parou no', `passo ${numero} de ${total}`)}
    </dl>
    <p class="rascunho-apoio">Começar outro personagem apaga esta criação guardada no aparelho.</p>`;
  return new Promise((resolve) => {
    abrirModal('Continuar de onde parou?', corpo, `
      <button class="btn btn-secondary" id="btn-rascunho-novo">Começar outro personagem</button>
      <button class="btn btn-primary" id="btn-rascunho-continuar">Continuar</button>
    `, () => resolve('continuar'));
    document.getElementById('btn-rascunho-continuar').addEventListener('click', fecharModal);
    document.getElementById('btn-rascunho-novo').addEventListener('click', () => {
      resolve('novo');
      fecharModal();
    });
  });
}

/** Abre a criação no ponto do rascunho. Sem os dados da classe, mantém o rascunho e oferece tentar de novo. */
async function continuarRascunho(container, rascunho, saiu) {
  const { estado, passo, visitados, texto } = rascunho;
  const classeData = await carregarClasse(rascunho);
  if (saiu()) return;
  if (classeData === null) {
    container.innerHTML = `
      <div class="info-box warning">
        Não foi possível carregar os dados de ${escHtml(estado.personagem.classe)} agora.
        A sua criação continua guardada neste aparelho.
      </div>
      <button class="btn btn-primary" id="btn-recarregar-rascunho">Tentar de novo</button>`;
    document.getElementById('btn-recarregar-rascunho').addEventListener('click', (e) => {
      e.target.disabled = true;
      continuarRascunho(container, rascunho, saiu);
    });
    return;
  }

  try {
    // Sem mudança proposta, a regra só retira o que o livro não tem mais.
    const catalogo = catalogoCom(classeData);
    const troca = aplicarTroca(estado, estado, catalogo);
    definirEstado(troca.estado);
    definirTextoAberto(texto);
    dadosCache.classeData = classeData;
    // Classe que não existe mais: os outros passos dependem dela, e a criação volta ao primeiro.
    if (troca.estado.personagem.classe) definirStep(passoDoRascunho(troca.estado, passo, catalogo).aberto, visitados);
    renderWizard();
    troca.avisos.forEach((aviso) => toast(aviso, 'info'));
  } catch (err) {
    ignorarRascunho(container, err);
  }
}
