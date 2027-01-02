// ============================================================
// Passo 7: detalhes pessoais e idiomas
// Nome e foto, idiomas, tamanho, alinhamento e textos em blocos recolhidos,
// e o resumo "Confira seu personagem".
// ============================================================
import { CLASSES_INFO } from '../dados-classes.js';
import { getAlinhamentos } from '../db.js';
import {
  abrirModal, descreverCapacidadeCarga, escHtml, getTamanho, mdParaHtml, processarImagemArquivo, toast,
} from '../utils.js';
import { tamanhoParaCarga } from '../regras-carga.js';
import { enumerar, resumoDoPersonagem } from '../regras-criacao-apresentacao.js';
import { origensIniciadoEmMagia } from '../regras-criacao-troca.js';
import { desenharMantendoBlocos } from './blocos.js';
import { montarCatalogo } from './catalogo.js';
import { regraIdiomasPorNome } from './comum.js';
import { aoMudarCriacao, dadosCache, irParaPasso, personagem } from './wizard.js';

// ============================================================
// PASSO 7: DETALHES
// ============================================================

const ALINHAMENTOS = [
  ['OB', 'Ordeiro e Bom'], ['NB', 'Neutro e Bom'], ['CB', 'Caótico e Bom'],
  ['ON', 'Ordeiro e Neutro'], ['N', 'Neutro'], ['CN', 'Caótico e Neutro'],
  ['OM', 'Ordeiro e Mau'], ['NM', 'Neutro e Mau'], ['CM', 'Caótico e Mau'],
];
const CAMPOS_APARENCIA = ['aparencia', 'personalidade', 'ideais', 'lacos', 'defeitos'];
const CAMPOS_HISTORIA = ['historia_personagem', 'notas'];

/** Regra de idiomas do personagem em criação. */
function obterRegraIdiomasAtual() {
  return regraIdiomasPorNome(dadosCache.antecedentes, dadosCache.especies, personagem.antecedente, personagem.especie);
}

/** Idiomas obrigatórios mais os escolhidos que a regra aceita, até o limite dela. */
function sanitizarIdiomasSelecionados(listaIdiomas, regraIdiomas) {
  const obrigatoriosSet = new Set(regraIdiomas.obrigatorios);
  const opcoesSet = new Set(regraIdiomas.opcoes);
  const entrada = Array.isArray(listaIdiomas) ? listaIdiomas : [];

  const adicionais = [...new Set(
    entrada.filter(i => !obrigatoriosSet.has(i) && opcoesSet.has(i))
  )].slice(0, regraIdiomas.maxAdicionais);

  return [...regraIdiomas.obrigatorios, ...adicionais];
}

/** Abre o popup se não há outro: a segunda ativação (Enter ou toque duplo) não empilha. */
function abrirPopupUnico(titulo, corpo) {
  if (document.getElementById('modal-overlay').style.display === 'flex') return;
  abrirModal(titulo, corpo);
}

/** Inicial mostrada sem foto. */
function inicialDaImagem() {
  return (personagem.nome || personagem.classe || '?').charAt(0).toUpperCase() || '?';
}

/** Cartão do nome e da foto, com o aviso sobre magias de quem não tem o passo Magias. */
function identidadeHtml() {
  const semPassoMagias = !CLASSES_INFO[personagem.classe]?.conjurador && !origensIniciadoEmMagia(personagem).length;
  return `
    <div class="card">
      <div class="det-identidade">
        <div class="form-group">
          <label class="form-label" for="det-nome">Nome do Personagem</label>
          <input type="text" class="form-input" id="det-nome" value="${escHtml(personagem.nome)}" placeholder="Nome do seu personagem">
        </div>
        <div class="det-foto">
          <div class="char-avatar" id="det-imagem-preview">
            ${personagem.imagem ? `<img src="${escHtml(personagem.imagem)}" alt="">` : escHtml(inicialDaImagem())}
          </div>
          <div class="det-foto-botoes">
            <button type="button" class="btn btn-sm btn-secondary" id="det-imagem-btn">Foto</button>
            <button type="button" class="btn btn-sm btn-danger" id="det-imagem-remover" title="Remover imagem" ${personagem.imagem ? '' : 'hidden'}>&times;</button>
          </div>
          <input type="file" accept="image/*" id="det-imagem-input" hidden>
        </div>
      </div>
      ${semPassoMagias ? '<p class="det-nota">Se possuir magias de outras fontes (talento, espécie, etc.) você poderá adicioná-las na ficha depois.</p>' : ''}
    </div>`;
}

/** Idiomas adicionais em botões; os obrigatórios vão no título. */
function idiomasHtml(regra) {
  return `
    <div class="card">
      <div class="det-titulo">
        <h3>Idiomas, além de ${escHtml(enumerar(regra.obrigatorios))}</h3>
        <span class="det-contador" id="det-idiomas-contador"></span>
      </div>
      <p class="det-nota">Livro do Jogador 2024: a origem dá ${escHtml(enumerar(regra.obrigatorios))} e até ${regra.maxAdicionais} idiomas à sua escolha.</p>
      <div class="det-idiomas" id="det-idiomas-grid">
        ${regra.opcoes.map((idioma) => `
          <label class="det-idioma">
            <input type="checkbox" data-idioma="${escHtml(idioma)}" ${personagem.idiomas.includes(idioma) ? 'checked' : ''}>
            <span>${escHtml(idioma)}</span>
          </label>`).join('')}
      </div>
    </div>`;
}

/** Atualiza o contador e bloqueia os idiomas não marcados quando o limite é atingido. */
function atualizarIdiomas(el, maximo) {
  const caixas = [...el.querySelectorAll('[data-idioma]')];
  const marcados = caixas.filter((c) => c.checked).length;
  caixas.forEach((c) => { c.disabled = !c.checked && marcados >= maximo; });
  el.querySelector('#det-idiomas-contador').textContent = `${marcados} de ${maximo}`;
}

/** Texto da espécie no livro; vazio sem os dados dela. */
function textoDaEspecie() {
  return dadosCache.especies?.find((e) => e.nome === personagem.especie)?.texto_completo || '';
}

/** True se a espécie deixa escolher entre Médio e Pequeno. */
function permiteEscolherTamanho() {
  return /Médio.*ou Pequeno|Pequeno.*ou Médio/i.test(textoDaEspecie());
}

/** Tamanho em dois botões quando há escolha, ou em texto; o botão Detalhes abre o popup. */
function tamanhoHtml() {
  const controle = permiteEscolherTamanho()
    ? `<div class="segmentado">
        ${['Médio', 'Pequeno'].map((t) => `
          <label><input type="radio" name="det-tamanho" value="${t}" ${personagem.tamanho === t ? 'checked' : ''}><span>${t}</span></label>`).join('')}
      </div>`
    : `<p class="det-tamanho-fixo" id="det-tamanho-fixo">${escHtml(personagem.tamanho || 'Médio')}</p>`;
  return `
    <div class="card det-tamanho">
      <div class="det-titulo">
        <h3>Tamanho</h3>
        <button type="button" class="btn btn-outline btn-sm" id="btn-tamanho-detalhes">Detalhes</button>
      </div>
      ${controle}
    </div>`;
}

/** Altura, espaço em combate e carga de um tamanho; `altura` vazia é omitida. */
function medidasHtml(altura, tamanho) {
  const forca = personagem.atributos?.forca || 0;
  const carga = tamanhoParaCarga(tamanho, personagem.especie);
  const traco = carga.traco ? ` — ${escHtml(carga.traco)}: conta como ${escHtml(carga.tamanho)}` : '';
  return `
    <ul>
      ${altura ? `<li>Altura: ${escHtml(altura)}</li>` : ''}
      <li>Espaço em combate: ${tamanho === 'Grande' ? '3 x 3 m' : '1,5 x 1,5 m'}</li>
      <li>Capacidade de carga: <strong>${descreverCapacidadeCarga(forca, carga.tamanho)}</strong>${traco}</li>
    </ul>`;
}

/** Corpo do popup de tamanho: os dois quando há escolha, ou o da espécie. */
function popupTamanhoHtml() {
  const texto = textoDaEspecie();
  if (!permiteEscolherTamanho()) {
    const altura = texto.match(/(?:Médio|Pequeno|Grande)\s*\(([^)]+)\)/)?.[1] || '';
    const tamanho = personagem.tamanho || 'Médio';
    return `<div class="md-content"><h4>${escHtml(tamanho)}</h4>${medidasHtml(altura, tamanho)}</div>`;
  }
  const alturas = {
    'Médio': texto.match(/Médio\s*\(([^)]+)\)/)?.[1] || 'cerca de 1,20-2,10 metros',
    'Pequeno': texto.match(/Pequeno\s*\(([^)]+)\)/)?.[1] || 'cerca de 0,60-1,20 metro',
  };
  return `
    <div class="md-content">
      <p>A espécie <strong>${escHtml(personagem.especie)}</strong> permite escolher entre Médio ou Pequeno.</p>
      ${Object.entries(alturas).map(([tamanho, altura]) => `<h4>${tamanho}</h4>${medidasHtml(altura, tamanho)}`).join('')}
      <p><strong>Diferenças de tamanho:</strong> Ambos ocupam o mesmo espaço em combate e possuem a mesma capacidade de carga.
        Algumas habilidades e magias referenciam o tamanho relativo da criatura (ex: mover-se pelo espaço de criaturas maiores, Imobilizar, Empurrar).</p>
    </div>`;
}

/** Bloco recolhível opcional, com a situação à direita do título. */
function blocoHtml(id, titulo, situacao, corpo) {
  return `
    <details class="card card-recolhivel det-bloco" data-details-id="criador-${id}">
      <summary class="card-recolhivel-titulo">
        <span>${titulo}</span>
        <span class="det-situacao"><span id="det-situacao-${id}">${escHtml(situacao)}</span> <span class="card-recolhivel-chevron">&#9660;</span></span>
      </summary>
      ${corpo}
    </details>`;
}

/** "preenchido" se algum dos campos do personagem tem texto; senão "opcional". */
function situacaoDe(campos) {
  return campos.some((campo) => String(personagem[campo] || '').trim()) ? 'preenchido' : 'opcional';
}

/** Nome do alinhamento escolhido, ou "opcional". */
function situacaoAlinhamento() {
  return ALINHAMENTOS.find(([valor]) => valor === personagem.alinhamento)?.[1] || 'opcional';
}

/** Nove cards: o círculo escolhe e o nome abre o texto do livro. */
function alinhamentoHtml() {
  return `
    <p class="det-nota">O alinhamento descreve as atitudes éticas e morais do personagem.</p>
    <div class="det-alinhamentos" id="det-alinhamento-grid">
      ${ALINHAMENTOS.map(([valor, nome]) => {
        const marcado = personagem.alinhamento === valor;
        return `
        <div class="opcao-card ${marcado ? 'selecionada' : ''}" data-alinhamento="${valor}">
          <button type="button" class="opcao-check" aria-pressed="${marcado}" aria-label="Escolher ${nome}"></button>
          <button type="button" class="opcao-nome">${nome}</button>
          <div class="opcao-resumo">${valor}</div>
        </div>`;
      }).join('')}
    </div>`;
}

/** Campo de texto livre com o rótulo. */
function areaHtml(id, rotulo, valor, linhas = 2, dica = '') {
  return `
    <div class="form-group">
      <label class="form-label" for="det-${id}">${rotulo}</label>
      <textarea class="form-textarea" id="det-${id}" rows="${linhas}" placeholder="${dica}">${escHtml(valor)}</textarea>
    </div>`;
}

/** Aparência, personalidade, ideais, laços e defeitos. */
function aparenciaHtml() {
  return areaHtml('aparencia', 'Aparência', personagem.aparencia, 2, 'Descreva a aparência...')
    + areaHtml('personalidade', 'Traços de Personalidade', personagem.personalidade)
    + areaHtml('ideais', 'Ideais', personagem.ideais)
    + areaHtml('lacos', 'Laços', personagem.lacos)
    + areaHtml('defeitos', 'Defeitos', personagem.defeitos);
}

/** História e notas. */
function historiaHtml() {
  return areaHtml('historia', 'História do Personagem', personagem.historia_personagem, 4, 'Conte a história do seu personagem...')
    + areaHtml('notas', 'Notas', personagem.notas, 3, 'Notas livres...');
}

/** "Confira seu personagem": uma linha por passo, que leva a ele. */
function conferirHtml() {
  const linhas = resumoDoPersonagem({ personagem, escolhas: dadosCache }, montarCatalogo(dadosCache));
  return `
    <details class="card card-recolhivel det-bloco" data-details-id="criador-conferir">
      <summary class="card-recolhivel-titulo">
        <span>Confira seu personagem</span>
        <span class="card-recolhivel-chevron">&#9660;</span>
      </summary>
      ${linhas.map(({ passo, rotulo, valor }) => `
        <button type="button" class="det-conferir-linha" data-conferir-passo="${passo}">
          <span class="det-conferir-rotulo">${rotulo}</span>
          <span>${escHtml(valor)}</span>
        </button>`).join('')}
    </details>`;
}

/** Marca o alinhamento nos cards e no título do bloco. */
function escolherAlinhamento(el, valor) {
  personagem.alinhamento = valor;
  el.querySelectorAll('[data-alinhamento]').forEach((card) => {
    const marcado = card.dataset.alinhamento === valor;
    card.classList.toggle('selecionada', marcado);
    card.querySelector('.opcao-check').setAttribute('aria-pressed', String(marcado));
  });
  el.querySelector('#det-situacao-alinhamento').textContent = situacaoAlinhamento();
  aoMudarCriacao();
}

/** Círculo: escolhe. Resto do card: abre o texto do livro; sem ele, também escolhe. */
function ligarAlinhamentos(el) {
  // Carga antecipada: o popup abre sem esperar a rede.
  getAlinhamentos();
  el.querySelector('#det-alinhamento-grid').addEventListener('click', async (e) => {
    const card = e.target.closest('[data-alinhamento]');
    if (!card) return;
    const valor = card.dataset.alinhamento;
    if (!e.target.closest('.opcao-check')) {
      const livro = (await getAlinhamentos())[valor];
      if (!card.isConnected) return;
      if (livro) {
        abrirPopupUnico(livro.nome, `<div class="md-content">${mdParaHtml(livro.texto)}</div>`);
        return;
      }
    }
    escolherAlinhamento(el, valor);
  });
}

/** Botão Foto, escolha do arquivo e remoção da imagem. */
function ligarImagem(el) {
  const entrada = el.querySelector('#det-imagem-input');
  const preview = el.querySelector('#det-imagem-preview');
  const remover = el.querySelector('#det-imagem-remover');
  el.querySelector('#det-imagem-btn').addEventListener('click', () => entrada.click());

  entrada.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const { id } = personagem;
    const dataUrl = await processarImagemArquivo(file, 300);
    // O jogador começou outro personagem durante a carga.
    if (personagem.id !== id) return;
    if (!dataUrl) {
      toast('Não foi possível processar essa imagem', 'error');
      return;
    }
    personagem.imagem = dataUrl;
    // O jogador pode ter saído do passo e voltado: os elementos são os da tela atual.
    const atual = document.getElementById('det-imagem-preview');
    if (atual) atual.innerHTML = `<img src="${escHtml(dataUrl)}" alt="">`;
    const botao = document.getElementById('det-imagem-remover');
    if (botao) botao.hidden = false;
    aoMudarCriacao();
  });

  remover.addEventListener('click', () => {
    personagem.imagem = '';
    preview.textContent = inicialDaImagem();
    remover.hidden = true;
  });
}

/** Desenha o passo Detalhes e liga os controles dele. */
export function renderStepDetalhes(el) {
  const regra = obterRegraIdiomasAtual();
  // Saneamento: aplica a regra atual de idiomas ao estado do personagem
  personagem.idiomas = sanitizarIdiomasSelecionados(personagem.idiomas, regra);

  // Tamanho: usar o salvo, ou detectar do texto da espécie; com escolha, o padrão é Médio.
  if (!personagem.tamanho && textoDaEspecie()) {
    personagem.tamanho = permiteEscolherTamanho() ? 'Médio' : getTamanho(textoDaEspecie()) || 'Médio';
  }

  desenharMantendoBlocos(el, `
    <div class="criador-detalhes">
      <h3 class="escolha-titulo">Últimos detalhes</h3>
      <div class="criador-colunas">
        <div class="criador-principal">
          ${identidadeHtml()}
          ${idiomasHtml(regra)}
          ${tamanhoHtml()}
        </div>
        <div class="criador-lateral">
          ${blocoHtml('alinhamento', 'Alinhamento', situacaoAlinhamento(), alinhamentoHtml())}
          ${blocoHtml('aparencia', 'Aparência e personalidade', situacaoDe(CAMPOS_APARENCIA), aparenciaHtml())}
          ${blocoHtml('historia', 'História e notas', situacaoDe(CAMPOS_HISTORIA), historiaHtml())}
          ${conferirHtml()}
        </div>
      </div>
    </div>`);

  atualizarIdiomas(el, regra.maxAdicionais);
  el.querySelector('#det-idiomas-grid').addEventListener('change', () => atualizarIdiomas(el, regra.maxAdicionais));
  el.querySelectorAll('[name="det-tamanho"]').forEach((radio) => {
    radio.addEventListener('change', () => { personagem.tamanho = radio.value; });
  });
  el.querySelector('#btn-tamanho-detalhes').addEventListener('click', () => {
    abrirPopupUnico('Tamanho', popupTamanhoHtml());
  });
  el.querySelector('.criador-detalhes').addEventListener('input', () => {
    coletarDetalhes();
    el.querySelector('#det-situacao-aparencia').textContent = situacaoDe(CAMPOS_APARENCIA);
    el.querySelector('#det-situacao-historia').textContent = situacaoDe(CAMPOS_HISTORIA);
  });
  el.querySelectorAll('[data-conferir-passo]').forEach((linha) => {
    linha.addEventListener('click', () => irParaPasso(Number(linha.dataset.conferirPasso)));
  });
  ligarAlinhamentos(el);
  ligarImagem(el);
}

const CAMPOS_TEXTO = {
  nome: 'det-nome', aparencia: 'det-aparencia', personalidade: 'det-personalidade', ideais: 'det-ideais',
  lacos: 'det-lacos', defeitos: 'det-defeitos', historia_personagem: 'det-historia', notas: 'det-notas',
};

/** Passa para o personagem os textos, idiomas e tamanho de Detalhes. Campo fora da tela não é alterado. */
export function coletarDetalhes() {
  for (const [campo, id] of Object.entries(CAMPOS_TEXTO)) {
    const el = document.getElementById(id);
    if (el) personagem[campo] = campo === 'nome' ? el.value.trim() : el.value;
  }

  // Alinhamento ja eh salvo interativamente via evento de clique

  if (document.getElementById('det-idiomas-grid')) {
    const marcados = [...document.querySelectorAll('[data-idioma]:checked')].map(cb => cb.dataset.idioma);
    personagem.idiomas = sanitizarIdiomasSelecionados(marcados, obterRegraIdiomasAtual());
  }

  // Coletar tamanho escolhido
  const tamanhoSel = document.querySelector('[name="det-tamanho"]:checked');
  if (tamanhoSel) personagem.tamanho = tamanhoSel.value;
}
