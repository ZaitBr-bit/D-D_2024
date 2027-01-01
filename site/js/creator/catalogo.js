// ============================================================
// Catálogo das regras da criação: junta as tabelas de escolha e os dados
// do livro que regras-criacao-*.js recebem por parâmetro.
// ============================================================
import { CLASSES_INFO, PERICIAS } from '../dados-classes.js';
import { validarEscolhasTalento } from '../regras-cobertura.js';
import { getMagiaPreparadas, getTamanho, getTruquesConhecidos } from '../utils.js';
import {
  ANTECEDENTES_ESCOLHAS, CLASSES_ESCOLHAS, ESPECIES_ESCOLHAS, ESPECIES_TRACOS_ESCOLHA,
  regraIdiomasPorNome, obterTruquesEspecie, talentoNumEscolhas, talentoOpcoes,
} from './comum.js';
import { parseEquipamentoOpcoes } from './passo-equipamento.js';

/** Magias de 1º círculo que a classe registra no grimório no nível 1. */
const GRIMORIO_INICIAL = { 'Mago': 6 };

/**
 * Monta o catálogo usado pelas regras de troca e de pendências.
 * @param {object} dados
 * @param {object[]|null} dados.antecedentes Antecedentes do livro; null ou lista vazia = não carregou.
 * @param {object[]|null} dados.especies Espécies do livro; null ou lista vazia = não carregou.
 * @param {boolean} dados.especiesIncompletas True se faltam espécies de um livro de expansão que não carregou.
 * @param {object|null} dados.classeData Dados da classe proposta.
 * @param {object|null} dados.classeDataAnterior Dados da classe antiga, para retirar o pacote dela.
 */
export function montarCatalogo({
  antecedentes = null, especies = null, especiesIncompletas = false, classeData = null, classeDataAnterior = null,
}) {
  return {
    classes: CLASSES_INFO,
    pericias: PERICIAS.map((p) => p.nome),
    escolhasClasse: CLASSES_ESCOLHAS,
    tracosEspecie: ESPECIES_TRACOS_ESCOLHA,
    escolhasEspecie: ESPECIES_ESCOLHAS,
    escolhasAntecedente: ANTECEDENTES_ESCOLHAS,
    antecedentes: antecedentes?.length ? antecedentes : null,
    especies: especies?.length ? especies : null,
    especiesIncompletas,
    classeData,
    classeDataAnterior,
    truquesDaEspecie: obterTruquesEspecie,
    numEscolhasTalento: talentoNumEscolhas,
    opcoesTalento: talentoOpcoes,
    validarTalento: validarEscolhasTalento,
    grimorioInicial: GRIMORIO_INICIAL,

    /** Regra de idiomas pelos nomes do antecedente e da espécie. */
    regraIdiomas(antecedente, especie) {
      return regraIdiomasPorNome(antecedentes, especies, antecedente, especie);
    },

    /** Tamanhos que a espécie permite; lista vazia sem espécie ou sem os dados dela. */
    tamanhosDaEspecie(especie) {
      const dados = especies?.find((e) => e.nome === especie);
      return dados ? getTamanho(dados.texto_completo).split(' ou ') : [];
    },

    /** Truques e magias preparadas da tabela de `classeData` no nível. */
    limitesMagia(nivel) {
      const tabela = this.classeData?.tabela_caracteristicas;
      return { truques: getTruquesConhecidos(tabela, nivel), preparadas: getMagiaPreparadas(tabela, nivel) };
    },

    /** Dinheiro da opção `letra` do pacote: { tipo, qtd }, com qtd 0 se só tem itens; null se não achou a opção. */
    dinheiroDoPacote(tipo, nome, letra) {
      const texto = tipo === 'classe'
        ? [this.classeData, this.classeDataAnterior].find((c) => c?.nome === nome)?.tracos_basicos?.['Equipamento Inicial']
        : antecedentes?.find((a) => a.nome === nome)?.equipamento?.replace(/\*/g, '');
      const opcao = (parseEquipamentoOpcoes(texto) || []).find((o) => o.letra === letra);
      return opcao ? { tipo: opcao.moedaTipo || 'po', qtd: opcao.moedaQtd || 0 } : null;
    },
  };
}
