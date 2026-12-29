// Tela `#compartilhada/{codigo}`: ficha de outra pessoa, só para leitura, com opção de salvar cópia.
import { lerCompartilhada } from '../compartilhar.js';
import { fichaPublica } from '../regras-compartilhar.js';
import { classesDe } from '../regras-multiclasse.js';
import { importarPersonagensDetalhado } from '../store.js';
import { escHtml, gerarId, toast } from '../utils.js';
import { renderSheet, encerrarLeitura } from './sheet.js';

/** Visita atual; resposta de visita anterior é descartada. */
let _visita = 0;
/** Há ficha alheia aberta na folha de leitura. */
let _lendo = false;

/** Sai da tela: descarta a consulta em curso e devolve a ficha ao modo editável. */
export function encerrarCompartilhada() {
  _visita++;
  if (!_lendo) return;
  _lendo = false;
  encerrarLeitura();
}

/** Desenha a falha; código inexistente não oferece nova tentativa. */
function _mostrarFalha(container, codigo, { erro, codigo: motivo }) {
  const repetir = motivo === 'nao-encontrada' ? ''
    : '<button class="btn btn-primary" id="btn-tentar-novamente">Tentar de novo</button>';
  container.innerHTML = `<div class="info-box warning" role="alert">${escHtml(erro)}</div>${repetir}`;
  container.querySelector('#btn-tentar-novamente')
    ?.addEventListener('click', () => renderCompartilhada(container, codigo));
}

/** Importa a ficha com id novo e abre a cópia. */
function _salvarCopia(botao, ficha) {
  botao.disabled = true;
  const copia = { ...ficha, id: gerarId(), criado_em: new Date().toISOString() };
  const { importados, erro } = importarPersonagensDetalhado(JSON.stringify([copia]));
  // Falha ao gravar no aparelho chega em `erro` depois de a ficha já constar em `importados`.
  if (importados.length === 1 && !erro) {
    toast('Cópia salva em Personagens.', 'success');
    window.navegar(`ficha/${copia.id}`);
    return;
  }
  botao.disabled = false;
  toast('Não foi possível salvar a cópia.', 'error');
}

/** Desenha o cabeçalho, a ação e a folha de leitura; devolve false se a folha falhar. */
async function _mostrarFicha(container, resposta) {
  // Anotações e vínculo de mesa saem também na leitura: o documento pode não ter vindo do app.
  const ficha = fichaPublica(resposta.ficha);
  const classes = classesDe(ficha).map((c) => `${c.classe} ${c.nivel}`).join(' / ');
  // A cópia só é liberada depois de a folha ser desenhada.
  const acao = resposta.ehMinha
    ? '<button class="btn btn-primary" id="btn-abrir-minha">Abrir minha ficha</button>'
    : '<button class="btn btn-primary" id="btn-salvar-copia" disabled>Salvar uma cópia</button>';
  container.innerHTML = `
    <div class="compartilhada-topo">
      <div class="compartilhada-nome">
        <h2>${escHtml(ficha.nome)}</h2>
        <div class="char-detalhe">${escHtml(classes)}</div>
      </div>
      ${acao}
    </div>
    <p class="mesa-nota">Ficha compartilhada, só para leitura.</p>
    <div id="compartilhada-folha"></div>`;
  const salvar = container.querySelector('#btn-salvar-copia');
  salvar?.addEventListener('click', () => _salvarCopia(salvar, ficha));
  container.querySelector('#btn-abrir-minha')
    ?.addEventListener('click', () => window.navegar(`ficha/${ficha.id}`));
  _lendo = true;
  const folha = renderSheet(container.querySelector('#compartilhada-folha'), ficha.id, { personagem: ficha, somenteLeitura: true });
  // A folha de leitura põe o nome no título; aqui vale o da rota.
  window.definirTituloHeader('Ficha compartilhada');
  if (await folha === false) return false;
  if (salvar) salvar.disabled = false;
  return true;
}

/** Busca a ficha do código e a mostra; qualquer falha na montagem vira mensagem. */
export async function renderCompartilhada(container, codigo) {
  encerrarCompartilhada();
  const visita = _visita;
  container.innerHTML = '<p class="mesa-nota">Carregando a ficha…</p>';
  const resposta = await lerCompartilhada(codigo);
  if (visita !== _visita) return;
  if (!resposta.ok) {
    _mostrarFalha(container, codigo, resposta);
    return;
  }
  let exibida = false;
  try {
    exibida = await _mostrarFicha(container, resposta);
  } catch (err) {
    console.warn('Ficha compartilhada não exibida:', err?.message);
  }
  if (exibida || visita !== _visita) return;
  encerrarCompartilhada();
  window.definirTituloHeader('Ficha compartilhada');
  _mostrarFalha(container, codigo, { erro: 'A ficha tem dados inesperados.', codigo: 'dados-invalidos' });
}
