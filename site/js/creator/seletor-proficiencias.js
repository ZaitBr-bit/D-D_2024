// ============================================================
// Escolhas de perícia, ferramenta e instrumento dos popups de espécie e de
// antecedente, em cards. Uma lista por escolha; o que uma marca sai das outras.
// ============================================================
import { PERICIAS } from '../dados-classes.js';
import { getExemplosPericias } from '../db.js';
import { montarSeletor } from '../ui-opcoes.js';
import { escHtml } from '../utils.js';
import { regraDoPopupAtual } from './comum.js';

/** HTML do popup de uma perícia: atributo e, se o livro carregar, os exemplos de uso. */
async function detalhePericia({ nome, atributo }) {
  const exemplos = (await getExemplosPericias())[nome]?.exemplos;
  return `<p><strong>Atributo:</strong> ${escHtml(atributo)}</p>
    ${exemplos ? `<p style="margin-top:8px"><strong>Exemplos de uso:</strong> ${escHtml(exemplos)}</p>` : ''}`;
}

/** Card de uma opção. Só perícia tem resumo e detalhe; na lista mista, o grupo separa os dois tipos. */
export function cartao(nome, tipo) {
  const pericia = PERICIAS.find((p) => p.nome === nome);
  const opcao = { id: nome, nome };
  if (tipo === 'mista') opcao.grupo = pericia ? 'Perícias' : 'Ferramentas';
  if (pericia) Object.assign(opcao, { resumo: pericia.atributo, detalhe: () => detalhePericia(pericia) });
  return opcao;
}

/**
 * Monta as listas de escolha de um popup: cada uma só oferece o que não está nas outras, não vem de
 * outra fonte e `aplicarTroca` mantém (ver regraDoPopup). Marcada que deixou de caber sai.
 * @param {{id: string, max: number, opcoes: string[], selecionadas: string[], tipo: 'pericia'|'ferramenta'|'mista'}[]} listas
 *   `id` é o do contêiner, que já está na tela.
 * @param {{popup: 'antecedente'|'especie', novas?: string[], concedida?: () => string}} opcoes
 *   `novas`: perícias fixas do antecedente aberto. `concedida`: ferramenta marcada no mesmo popup.
 */
export function montarEscolhasProficiencia(listas, { popup, novas = [], concedida } = {}) {
  const entradas = new Map();

  /** Refaz opções e marcadas de todas as listas, na ordem em que aparecem na tela. */
  const atualizar = () => {
    const ferramenta = concedida?.();
    const { cabe } = regraDoPopupAtual(popup, novas);
    const serve = (opcao, lista, outras) => opcao !== ferramenta && cabe(opcao, outras, lista.opcoes);
    const ordem = [...entradas.values()].sort((a, b) =>
      (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

    const marcadas = [];
    for (const entrada of ordem) {
      entrada.marcadas = entrada.marcadas.filter((opcao) => {
        const fica = serve(opcao, entrada.lista, marcadas);
        if (fica) marcadas.push(opcao);
        return fica;
      });
    }

    for (const entrada of ordem) {
      const { lista } = entrada;
      // Na lista de uma escolha só, a marcada não conta: um toque em outra a troca.
      const outras = lista.max === 1 ? marcadas.filter((x) => !entrada.marcadas.includes(x)) : marcadas;
      const opcoes = lista.opcoes
        .filter((opcao) => entrada.marcadas.includes(opcao) || serve(opcao, lista, outras))
        .map((opcao) => cartao(opcao, lista.tipo));
      if (entrada.seletor) entrada.seletor.atualizar(opcoes, entrada.marcadas);
      else montar(entrada, opcoes);
    }
  };

  /** Atualiza as listas depois de um toque, sem tirar do lugar a lista tocada. */
  const aoTocar = (el) => {
    const rolagem = el.closest('.modal-container');
    const antes = el.getBoundingClientRect().top;
    atualizar();
    if (rolagem) rolagem.scrollTop += el.getBoundingClientRect().top - antes;
  };

  /** Desenha uma lista pela primeira vez. */
  const montar = (entrada, opcoes) => {
    const { lista, el } = entrada;
    entrada.seletor = montarSeletor(el, {
      opcoes,
      max: lista.max,
      selecionadas: entrada.marcadas,
      busca: lista.opcoes.length > 12,
      filtros: lista.tipo === 'mista' ? ['Perícias', 'Ferramentas'] : [],
      textoContagem: (feitas, max) => `${feitas} de ${max}`,
      aoMudar: (marcadas) => {
        // O disparo da montagem chega antes de `entrada.seletor` existir.
        if (!entrada.seletor) return;
        entrada.marcadas = marcadas;
        aoTocar(el);
      },
    });
  };

  /** Registra uma lista cujo contêiner está na tela. */
  const registrar = (lista) => {
    const el = document.getElementById(lista.id);
    if (!el) return;
    const marcadas = lista.selecionadas.filter((x) => lista.opcoes.includes(x)).slice(0, lista.max);
    entradas.set(lista.id, { lista, el, marcadas, seletor: null });
  };

  listas.forEach(registrar);
  atualizar();

  return {
    atualizar,
    /** Opções marcadas na lista, na ordem em que foram marcadas. */
    valores: (id) => [...(entradas.get(id)?.marcadas || [])],
    /** Monta uma lista que entrou na tela depois. */
    adicionar(lista) {
      registrar(lista);
      atualizar();
    },
    /** Esquece uma lista que saiu da tela. */
    remover(id) {
      entradas.delete(id);
      atualizar();
    },
  };
}
