// ============================================================
// Ficha de Personagem - Visualização e Edição
// ============================================================
import { getPersonagem, substituirPersonagemLocal } from '../store.js';
import { buscarPersonagemCloud, getUsuario, iniciarAuth } from '../auth.js';
import { decidirAoAbrir } from '../sync-merge.js';
import { redesenharTelaAtual } from '../conta.js';
import { getClasse, getIndiceMagias, getTalentos, getEspecies } from '../db.js';
import { getMagiaPreparadas, normalizarGrimorioMago, toast } from '../utils.js';
import { obterMagiasAutomaticasDoPersonagem } from '../levelup.js';
import { enfileirarSync, getSyncStatus, onSyncStatusChange, resolverSeConflito } from '../sync.js';
import { ligarDetalheErroSync } from '../sync-erro-ui.js';
import { resolverPassivosTalentos } from '../talentos-effects.js';
import { abrirGridManobras } from '../manobras-ui.js';
import { definirChar, definirContainer, definirClasseData, definirIndiceMagias, definirTalentos, definirEspecies, definirMagiasDominio, definirMagiasSempre, definirPassivosTalentos } from '../sheet/estado.js';
import { garantirDadosDeClasses, resetarSuperficieSelecionada } from '../sheet/contexto-classe.js';
import { getEstadoRecursosGuerreiro } from '../sheet/classes/guerreiro.js';
import { sincronizarMagiasFixasMago } from '../sheet/classes/mago.js';
import { _carregarEstadoColapso } from '../sheet/colapso.js';
import { char, classeData, salvar, iniciarAberturaFicha, concluirAberturaFicha, definirSomenteLeitura } from '../sheet/estado.js';
// nivelNa (Tarefa 3, sub-projeto "tela magias por classe"): ver o
// comentário de `limitePreparadasMago`, abaixo -- o nível NA classe Mago,
// nunca o espelho `char.nivel` (o TOTAL).
import { nivelNa } from '../regras-multiclasse.js';
import { limparBarraFicha } from '../sheet/barra-ficha.js';
import { soltarLateral } from '../sheet/colunas-ficha.js';
import { renderFichaCompleta } from '../sheet/ficha.js';
import { carregarCriaturasArtifice } from '../sheet/companheiros-artifice.js';
import { carregarCriaturasFamiliar } from '../sheet/familiar.js';
import { carregarCriaturasLaminaMaldita } from '../sheet/lamina-maldita.js';
import { carregarDescricoesMagias, gerarHtmlImpressao } from '../sheet/impressao.js';
import { migrarCopiasCustomizadasDoGrimorio, migrarEscolhasClasseLegadas, migrarEspacosMagia, migrarMagiaClasse, migrarMagiasCustomizadasSemprePreparadas, migrarMagiasDominio, migrarConcessoesSubclasseMago, migrarMagiasLegadoEspecie, migrarMagiasSemprePreparadas, migrarMulticlasse, migrarNomePericiaLidarAnimais, migrarPericiaEspecie, migrarPericiasEspecie, migrarPericiasTalentos, migrarProficienciasTalentos, migrarSlotsMagiaLivre, migrarTabelasItensMagicos, migrarTalentoVersatilHumano, migrarTruquesEspecie, migrarTruquesFixosSubclasse } from '../sheet/migracoes.js';
import { baixarPdfFicha } from '../sheet/pdf.js';
import { carregarDadosEquipSheet } from '../itens-seletor.js';
import { migrarAdeptoElementalTipos, migrarIniciadoEmMagiaInstancias } from '../sheet/talentos.js';
let _syncSubscribed = false;
let _botoesRecriadosLigados = false;

const LIMITE_PULL_NUVEM_MS = 2500;

/**
 * Se há login e rede, confere a versão da nuvem deste personagem antes de
 * abrir a ficha: usa a da nuvem se for mais nova, remove a local se foi
 * excluída em outro aparelho. Falha de rede ou demora acima do limite
 * mantém a cópia local (a ficha abre normalmente).
 */
async function _atualizarDaNuvemAntesDeAbrir(charId) {
  const local = getPersonagem(charId);
  if (!local || !getUsuario() || !navigator.onLine) return;
  try {
    const docNuvem = await Promise.race([
      buscarPersonagemCloud(charId),
      new Promise(resolver => setTimeout(() => resolver(undefined), LIMITE_PULL_NUVEM_MS)),
    ]);
    // A ficha pode ter mudado durante a consulta (ex.: saída da mesa): decide sobre a versão atual.
    const atual = getPersonagem(charId);
    // O conflito leva junto o histórico da edição não confirmada.
    if (docNuvem === undefined || !atual || resolverSeConflito(charId, docNuvem)) return;
    const decisao = decidirAoAbrir(atual, docNuvem);
    if (decisao === 'usar-nuvem') {
      substituirPersonagemLocal(docNuvem, charId);
    } else if (decisao === 'remover') {
      substituirPersonagemLocal(null, charId);
      toast('Este personagem foi excluído em outro aparelho.', 'info');
    }
  } catch (err) {
    console.warn('Não foi possível conferir a nuvem antes de abrir a ficha:', err?.message);
  }
}

/** Container da ficha aberta, para reabrir quando a nuvem trouxer versão mais nova. */
let _containerFicha = null;

// A fila de sync adotou a versão da nuvem (sync.js): avisa o descarte em qualquer tela e reabre a
// ficha aberta, para o jogador não editar (e regravar) a cópia velha que está na tela.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('personagem-atualizado-da-nuvem', (ev) => {
    const { id, conflito, nome, excluido } = ev.detail || {};
    if (conflito) toast(`As alterações feitas neste aparelho em "${nome}" foram descartadas: a nuvem tinha uma versão mais nova.`, 'error');
    if (excluido) toast('Este personagem foi excluído em outro aparelho.', 'info');
    // Com outra ficha abrindo, `char` ainda é a anterior: ela não pode ser redesenhada.
    if (!_containerFicha || !char || id !== char.id || location.hash !== `#ficha/${char.id}`) {
      if (conflito || excluido) redesenharTelaAtual();
      return;
    }
    if (!conflito && !excluido) toast('Esta ficha tinha uma versão mais nova na nuvem e foi atualizada.', 'info');
    // Troca o objeto antes de redesenhar: um toque na tela velha não regrava a cópia descartada.
    const adotada = getPersonagem(id);
    if (adotada) definirChar(adotada);
    renderSheet(_containerFicha, id);
  });
}

/** Número da última abertura de ficha pedida. */
let _abertura = 0;

/** Indica se esta abertura foi superada: a rota saiu desta ficha ou ela foi pedida de novo. */
function _aberturaSuperada(abertura, charId) {
  return abertura !== _abertura || location.hash !== `#ficha/${charId}`;
}

/**
 * Carrega os catálogos usados pela ficha em `char`; devolve false se outra abertura a superou.
 */
async function _carregarDadosDaFicha(superada) {
  const ficha = char;
  // Carregar dados complementares
  const dadosClasse = await getClasse(ficha.classe);
  if (superada()) return false;
  definirClasseData(dadosClasse);
  // Dados de TODAS as classes, para os renderizadores que precisam de
  // contexto por classe. getClasse tem cache em memoria (db.js), entao a
  // segunda classe custa uma requisicao na primeira abertura e zero depois.
  // classeData acima continua sendo a classe INICIAL, e nao muda.
  //
  // `doZero: true` -- o mapa e NOVO a cada abertura. A mesma funcao e
  // chamada por levelup-ui.js depois de uma subida, mas la ela COMPLETA o
  // mapa (a classe recem-aberta); aqui herdar o mapa deixaria as classes
  // do personagem anterior visiveis neste.
  await garantirDadosDeClasses(ficha, true);
  if (superada()) return false;
  const indiceData = await getIndiceMagias();
  if (superada()) return false;
  definirIndiceMagias(indiceData?.magias || []);
  const talentos = await getTalentos();
  const especies = await getEspecies();
  if (superada()) return false;
  definirTalentos(talentos);
  definirEspecies(especies);
  await carregarCriaturasArtifice();
  await carregarCriaturasFamiliar();
  await carregarCriaturasLaminaMaldita();

  // Pré-carregar magias de domínio/sempre preparadas de TODAS as classes,
  // cada uma no nível DELA. Montar esses dois caches pelos espelhos (que
  // apontam para a classe INICIAL e para o nível TOTAL) era
  // perda de dado, não só exibição incompleta: migrarMagiasSemprePreparadas,
  // logo abaixo, REMOVE de char.magias_preparadas toda entrada
  // `origem: 'sempre'` ausente do cache e chama salvar() -- então a magia
  // sempre preparada que a subclasse de uma SEGUNDA classe concedeu (o
  // juramento de um Paladino 3 num Mago 5/Paladino 3, por exemplo)
  // desaparecia da ficha na reabertura seguinte, em silêncio e persistida.
  // A face inversa era ler a classe inicial no nível TOTAL: um Paladino
  // 5/Mago 3 recebia o cache do Paladino nível 8 e marcava como "sempre"
  // magias a que ainda não tem direito.
  const magiasAutomaticas = await obterMagiasAutomaticasDoPersonagem(ficha);
  if (superada()) return false;
  definirMagiasDominio(magiasAutomaticas.dominio);
  definirMagiasSempre(magiasAutomaticas.sempre);
  return true;
}

/** Migra `char` em memória (quem chama decide se `salvar()` grava); false se a abertura foi superada. */
async function _migrarFichaAberta(superada) {
  migrarMulticlasse();
  migrarMagiasDominio();
  migrarMagiasSemprePreparadas();
  // Antes de migrarSlotsMagiaLivre: o truque concedido pela subclasse conta
  // no limite, e contá-lo depois ofereceria uma vaga livre a mais.
  migrarTruquesFixosSubclasse();
  // Issue #46, ANTES da chamada de `normalizarGrimorioMago` (mais abaixo,
  // nesta mesma função): aquela função varre `magias_preparadas` para
  // empurrar magia "normal" ao grimório do Mago. Deixar a entrada
  // personalizada viva até lá dependeria do `continue` explícito dela para
  // não registrar a magia de graça -- limpar aqui remove a dependência
  // inteira. Também antes de `migrarMagiaClasse` (abaixo), que carimbaria
  // classe numa entrada prestes a sair.
  // Referências por NOME e não por número de linha, de propósito: as duas
  // chamadas já se deslocaram uma vez por causa desta inserção.
  migrarMagiasCustomizadasSemprePreparadas();
  // Sincrona: a ressalva da homonima le o acervo de indiceMagiasCache, ja
  // populado por `definirIndiceMagias` (no carregamento do indice, acima),
  // sem I/O proprio.
  migrarCopiasCustomizadasDoGrimorio();
  // Mago nível 18/20: mantém as magias de Maestria de Magias e Assinatura
  // Mágica sempre preparadas (e tira as que deixaram de ser escolhidas).
  if (sincronizarMagiasFixasMago()) salvar();
  migrarSlotsMagiaLivre();
  migrarTruquesEspecie();
  migrarMagiasLegadoEspecie();
  migrarConcessoesSubclasseMago();
  // Depois de TODA migração que atribui `origem` a entradas de
  // magias_preparadas (Tarefa 3, sub-projeto "magia sabe a classe"): esta é
  // a última delas na ordem acima -- migrarMagiasDominio ('dominio'),
  // migrarMagiasSemprePreparadas ('sempre'), sincronizarMagiasFixasMago
  // ('maestria_magias'/'assinatura_magica', linha ~100) e
  // migrarMagiasLegadoEspecie ('especie_legado', logo acima) mutam entradas
  // JÁ EXISTENTES que ainda não tinham origem. Uma magia de domínio cuja
  // origem ainda não tivesse sido atribuída pareceria uma magia normal de
  // classe para classeDaMagiaPreparada, e seria carimbada -- exatamente o
  // que a regra "sem chute" proíbe, e de forma permanente, porque esta
  // migração nunca sobrescreve um carimbo já gravado. Também depois de
  // migrarMulticlasse() (linha ~92): sem classes[] reconciliado,
  // superficiesDeConjuracao não enxerga as classes do personagem.
  await migrarMagiaClasse();
  if (superada()) return false;
  migrarEscolhasClasseLegadas();
  migrarNomePericiaLidarAnimais();
  migrarTalentoVersatilHumano();
  migrarPericiaEspecie();
  migrarPericiasEspecie();
  migrarPericiasTalentos();
  // Depois de migrarPericiasTalentos: as duas leem char.talentos, mas
  // gravam em arrays diferentes (perícias x proficiencias_extra/ferramentas).
  migrarProficienciasTalentos();
  migrarIniciadoEmMagiaInstancias();
  migrarAdeptoElementalTipos();
  migrarTabelasItensMagicos();

  // Migrar fichas legadas: magias preparadas normais já existentes pertencem ao grimório.
  // `normalizarGrimorioMago` só age quando `char.classe === 'Mago'` (o
  // espelho aponta para Mago, ver o comentário dela em utils.js) -- então
  // `classeData` aqui É a tabela do Mago sempre que este cálculo importa.
  // O nível não podia seguir o mesmo raciocínio: `char.nivel` é o TOTAL do
  // personagem, não o nível NA classe Mago -- um Mago 5/Ladino 3 confrontava
  // a tabela do Mago no nível 8 e inflava `limitePreparadas` (hoje só
  // alimenta `pendentes`, que nenhum chamador lê, mas a conta ficava errada
  // mesmo assim). `nivelNa` corrige sem mudar nada para classe única (as
  // duas contagens coincidem por construção).
  const limitePreparadasMago = classeData?.tabela_caracteristicas
    ? getMagiaPreparadas(classeData.tabela_caracteristicas, nivelNa(char, 'Mago')) : undefined;
  if (normalizarGrimorioMago(char, limitePreparadasMago).alterado) salvar();

  // Os totais de espaco de magia deixaram de ser reconciliados aqui no
  // sub-projeto 4: eles sao DERIVADOS por montarReservasDeEspacos
  // (sheet/reservas-espacos.js), que le a tabela unificada quando ha duas
  // ou mais classes conjuradoras e a tabela da propria classe quando ha
  // uma so. O bloco antigo usava a tabela da classe INICIAL contra o
  // nivel TOTAL, e APAGAVA circulos fora dela -- o que teria apagado a
  // reserva de Magia de Pacto de um Bruxo multiclasse.
  migrarEspacosMagia();
  return true;
}

/** CSP da moldura: sem scripts, sem rede; só o CSS do app e imagens embutidas. */
const CSP_LEITURA = "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src data:";

/** Marcas que a folha impressa usa; qualquer outra é removida com o conteúdo. */
const MARCAS_DA_FOLHA = new Set(['div', 'span', 'p', 'strong', 'em', 'b', 'i', 'br', 'hr', 'img', 'ul', 'ol', 'li',
  'table', 'thead', 'tbody', 'tr', 'td', 'th', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'small', 'sup', 'sub']);

/** Base da folha na moldura: o reset do app.css e o fundo de papel. */
const ESTILO_LEITURA = `*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font: 10pt/1.35 -apple-system, 'Segoe UI', Roboto, sans-serif; background: #fff; color: #222;
    padding: 10px; overflow-wrap: anywhere; }
  ul, ol { padding-left: 5mm; }
  table { border-collapse: collapse; }
  td, th { border: 0.5px solid #ccc; padding: 1px 4px; text-align: left; }
  .table-wrapper { overflow-x: auto; }`;

/** Mantém só o que a folha usa: a ficha alheia não executa nada nem busca recurso externo. */
function _sanearFolha(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const el of doc.body.querySelectorAll('*')) {
    const imagemDeFora = el.localName === 'img' && !el.getAttribute('src')?.startsWith('data:image/');
    if (!MARCAS_DA_FOLHA.has(el.localName) || imagemDeFora) {
      el.remove();
      continue;
    }
    for (const { name, value } of [...el.attributes]) {
      const permitido = ['class', 'title', 'alt', 'colspan'].includes(name)
        || (name === 'style' && !/url\(|image-set|@import|\\/i.test(value))
        || (name === 'src' && el.localName === 'img');
      if (!permitido) el.removeAttribute(name);
    }
  }
  return doc.body.innerHTML;
}

/** Põe a folha na moldura sem scripts; atualizar só o conteúdo mantém a rolagem. */
function _mostrarNaMoldura(container, folha) {
  const aberta = container.querySelector('iframe.ficha-leitura')?.contentDocument?.getElementById('folha');
  if (aberta) {
    aberta.innerHTML = folha;
    return;
  }
  const moldura = document.createElement('iframe');
  moldura.className = 'ficha-leitura';
  moldura.title = 'Ficha do jogador (somente leitura)';
  moldura.setAttribute('sandbox', 'allow-same-origin');
  moldura.srcdoc = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="${CSP_LEITURA}">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>${ESTILO_LEITURA}</style>
    <link rel="stylesheet" href="css/ficha-impressa.css" media="all">
    </head><body><main id="folha">${folha}</main></body></html>`;
  container.replaceChildren(moldura);
}

/** Sai da leitura: descarta a carga em curso, esquece a ficha alheia e volta a permitir salvar. */
export function encerrarLeitura() {
  _abertura++;
  definirChar(null);
  definirSomenteLeitura(false);
}

/** Mostra a ficha de outra conta como folha impressa, sem gravar nada; devolve false se ela falhar. */
async function _renderSomenteLeitura(container, personagem) {
  const abertura = ++_abertura;
  const superada = () => abertura !== _abertura || !container.isConnected;
  _containerFicha = null;
  definirSomenteLeitura(true);
  try {
    const copia = structuredClone(personagem);
    if (!String(copia.imagem || '').startsWith('data:image/')) copia.imagem = '';
    definirChar(copia);
    resetarSuperficieSelecionada();
    definirPassivosTalentos(resolverPassivosTalentos(copia));
    window.definirTituloHeader?.(String(copia.nome || 'Ficha'));
    if (!await _carregarDadosDaFicha(superada) || !await _migrarFichaAberta(superada)) return;
    await carregarDadosEquipSheet().catch(() => {});
    if (superada()) return;
    const html = await gerarHtmlImpressao({ paraLeitura: true });
    if (superada()) return;
    _mostrarNaMoldura(container, _sanearFolha(html));
  } catch (err) {
    if (superada()) return;
    console.warn('Mesa: ficha não exibida:', err?.message);
    encerrarLeitura();
    container.innerHTML = '<div class="info-box warning" role="alert">A ficha tem dados inesperados.</div>';
    return false;
  }
}

/**
 * Abre a ficha `charId` do aparelho. Com `somenteLeitura`, mostra `personagem` (ficha de outra
 * conta) como folha impressa, sem gravar, enviar nem consultar a nuvem.
 */
export async function renderSheet(container, charId, { personagem, somenteLeitura = false } = {}) {
  if (somenteLeitura) return _renderSomenteLeitura(container, personagem);
  const abertura = ++_abertura;
  definirSomenteLeitura(false);
  const superada = () => _aberturaSuperada(abertura, charId);
  _containerFicha = container;
  definirContainer(container);
  await _atualizarDaNuvemAntesDeAbrir(charId);
  if (_aberturaSuperada(abertura, charId)) return;
  definirChar(getPersonagem(charId));
  // Seletor de superficie de conjuracao (Tarefa 4, sub-projeto "tela
  // magias por classe"): a escolha e uma variavel de MODULO
  // (contexto-classe.js), nao presa a este personagem -- sem resetar
  // aqui, abrir um SEGUNDO personagem que por coincidencia tem uma classe
  // do mesmo nome herdaria a classe escolhida no personagem anterior.
  resetarSuperficieSelecionada();
  if (!char) {
    // Redesenho na mesma rota (ficha excluída na nuvem) não passa por processarRota.
    limparBarraFicha();
    soltarLateral();
    window.definirTituloHeader?.('Ficha');
    container.innerHTML = '<div class="empty-state"><h2>Personagem não encontrado</h2><button class="btn btn-primary" onclick="navegar(\'personagens\')">Voltar</button></div>';
    return;
  }

  // Resolver efeitos passivos de talentos (consumo em tasks futuras)
  definirPassivosTalentos(resolverPassivosTalentos(char));

  // Atualizar header
  window.definirTituloHeader?.(char.nome || 'Ficha');

  // A rota pode ter mudado durante a carga: as migrações não rodam sobre outra ficha.
  if (!await _carregarDadosDaFicha(superada)) return;

  // Antes das OUTRAS migrações (não antes de tudo: as leituras de
  // char.classe/subclasse/nivel logo acima já rodaram -- hoje sobra a de
  // `getClasse(char.classe)` para `classeData`, porque `classeData` É a
  // classe inicial por definição; as duas linhas de cache acima deixaram
  // de ler espelho quando passaram a percorrer classesDe(char)). Isso é
  // inofensivo porque, enquanto a ficha tiver uma única classe, os
  // espelhos são invariantes sob migrarMulticlasse() -- ela só carimba
  // schema_versao e reconcilia classes[] a partir deles, nunca o
  // contrário -- e `classesDe` já faz o mesmo fallback de espelho que a
  // migração faria. Migrar antes das demais migrações garante que ELAS
  // leiam valores consistentes.
  // Migrações da abertura gravam sem carimbar nem enviar à nuvem: abrir a
  // ficha não pode virar "a versão mais nova" no merge entre aparelhos.
  iniciarAberturaFicha();
  try {
    if (!await _migrarFichaAberta(superada)) return;

    _carregarEstadoColapso();
    // Catálogo de armas em cache antes do 1º render: a proficiência por assinatura (arma renomeada) o lê de forma síncrona.
    await carregarDadosEquipSheet().catch(() => {});
    // Carga lenta não pode desenhar a ficha por cima da tela para onde o jogador já foi.
    if (_aberturaSuperada(abertura, charId)) return;
    renderFichaCompleta();
  } finally {
    concluirAberturaFicha();
  }

  // Registrar atualização do indicador de sync (somente uma vez por sessão)
  if (!_syncSubscribed) {
    _syncSubscribed = true;
    onSyncStatusChange(_atualizarIndicadorSync);
    ligarDetalheErroSync();
  }

  _ligarBotoesRecriadosNoRender();

  if (char.campanha_id) _enviarFichaDeMesa(charId);

  // Pre-aquecer cache de descricoes de magias em segundo plano, para que o
  // clique em Imprimir nao dependa de fetch de rede (mobile exige window.print()
  // sincrono no gesto do usuario; fetch no meio quebra a ativacao e o print e ignorado).
  carregarDescricoesMagias().catch(() => {});
}

/**
 * Ficha em mesa aberta direto pelo link: inicia o login e, com a sessão respondida, envia a versão
 * local. Não bloqueia a ficha, pois iniciarAuth() não tem limite de tempo.
 */
function _enviarFichaDeMesa(charId) {
  iniciarAuth()
    .then(() => {
      const local = getPersonagem(charId);
      if (local) enfileirarSync(local);
    })
    .catch(err => console.warn('Falha ao enviar a ficha de mesa:', err?.message));
}

/** Abre a grade para escolher as manobras pendentes do Mestre da Batalha. */
function _escolherManobrasPendentes() {
  const estado = getEstadoRecursosGuerreiro();
  if (!estado) return;
  const opcoesDisponiveis = classeData?.subclasses?.find(sc => sc.nome === 'Mestre da Batalha')?.opcoes_manobra || [];
  const jaTem = new Set(char.manobras_conhecidas || []);
  const candidatas = opcoesDisponiveis.filter(m => !jaTem.has(m.nome));
  const selSet = new Set();
  const qtdPendente = estado.manobrasPendentes;
  abrirGridManobras(`Escolher ${qtdPendente} manobra(s) pendente(s)`, qtdPendente, candidatas, selSet, (selecionadas) => {
    if (selecionadas.length !== qtdPendente) return;
    char.manobras_conhecidas = [...jaTem, ...selecionadas];
    salvar();
    window.fecharModal();
    renderFichaCompleta();
  });
}

/**
 * Liga, uma vez por sessão, "Gerar PDF" e "Escolher agora" (manobras) por delegação.
 * Os dois botões são recriados a cada renderFichaCompleta; listener direto morria no 1º re-render (issue #144).
 */
function _ligarBotoesRecriadosNoRender() {
  if (_botoesRecriadosLigados) return;
  _botoesRecriadosLigados = true;
  document.addEventListener('click', (ev) => {
    if (ev.target.closest?.('#btn-print')) baixarPdfFicha();
    else if (ev.target.closest?.('#btn-escolher-manobras-pendentes')) _escolherManobrasPendentes();
  });
}

/** Retorna texto e cor CSS do indicador de sync conforme o status atual */
function _textoStatusSync(status) {
  switch (status) {
    case 'sincronizando': return { texto: '\u27F3 Salvando...', cor: 'var(--text-muted)' };
    case 'ok':            return { texto: '\u2713 Salvo', cor: 'var(--success, #2e7d32)' };
    case 'erro':          return { texto: '! Erro ao salvar', cor: 'var(--danger, #c62828)' };
    case 'offline':       return { texto: '\u23F8 Offline', cor: 'var(--warning, #e65100)' };
    default:              return { texto: '', cor: '' };
  }
}

/** Span do texto do status; no erro vira um toque que abre o detalhe da falha (sync-erro-ui.js). */
function _spanStatusSync(status) {
  const { texto, cor } = _textoStatusSync(status);
  if (status !== 'erro') return `<span style="color:${cor}">${texto}</span>`;
  return `<span data-sync-erro="1" role="button" tabindex="0" title="Toque para ver o erro" style="color:${cor};text-decoration:underline;cursor:pointer">${texto} (ver erro)</span>`;
}

/** Retorna HTML do elemento do indicador com o status atual */
export function _renderSyncIndicadorHtml() {
  return `<div id="sync-status-indicator" style="font-size:0.7rem;text-align:right;min-height:1em">${_spanStatusSync(getSyncStatus())}</div>`;
}

/** Atualiza o indicador de sync no DOM sem re-render completo */
function _atualizarIndicadorSync(status) {
  const el = document.getElementById('sync-status-indicator');
  if (!el) return;
  el.innerHTML = _spanStatusSync(status);
}