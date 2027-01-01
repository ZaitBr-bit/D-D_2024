// ============================================================
// Limpeza de números e listas de uma ficha lida (aparelho, nuvem ou
// arquivo). Regra pura, sem DOM. Textos e `grimorio` não são alterados.
// ============================================================

const ATRIBUTOS = {
  forca: 'Força', destreza: 'Destreza', constituicao: 'Constituição',
  inteligencia: 'Inteligência', sabedoria: 'Sabedoria', carisma: 'Carisma',
};

/** Campos numéricos de 1º nível e o valor usado quando o gravado é inválido. */
const NUMEROS = {
  xp: 0, exaustao: 0, pv_max: 0, pv_atual: 0, pv_temporario: 0, dados_vida_usados: 0,
  morte_sucessos: 0, morte_falhas: 0, dados_vida_total: 1,
  _slots_magia_livre: 0, _slots_truque_livre: 0,
};

const LISTAS_DE_TEXTO = [
  'condicoes', 'resistencias', 'vulnerabilidades', 'imunidades', 'idiomas',
  'pericias_proficientes', 'pericias_expertise', 'salvaguardas_proficientes',
  'maestrias_arma', 'adepto_elemental_tipos', 'imunidades_condicao', 'pericias_especie',
];

const LISTAS_DE_TEXTO_OU_OBJETO = [
  'talentos', 'magias_conhecidas', 'magias_preparadas', 'proficiencias_extra',
  'proficiencias_ferramentas', 'proficiencias_instrumentos', 'tracos_escolhidos',
];

const LISTAS_DE_OBJETOS = [
  'inventario', 'inventario_locais', 'itens_customizados', 'magias_customizadas', 'efeitos_magicos',
];

const ROTULOS = {
  nivel: 'Nível', xp: 'XP', exaustao: 'Exaustão', pv_max: 'PV máximo', pv_atual: 'PV atual',
  pv_temporario: 'PV temporário', pv_max_override: 'PV máximo temporário',
  pv_override_excedente: 'PV máximo temporário', pv_con_nao_contado: 'PV de Constituição',
  morte_sucessos: 'Sucessos contra a morte', dados_vida_total: 'Dados de vida',
  morte_falhas: 'Falhas contra a morte', dados_vida_usados: 'Dados de vida gastos',
  condicoes: 'Condições', resistencias: 'Resistências', vulnerabilidades: 'Vulnerabilidades',
  imunidades: 'Imunidades', idiomas: 'Idiomas', pericias_proficientes: 'Perícias',
  pericias_expertise: 'Especializações', salvaguardas_proficientes: 'Salvaguardas',
  talentos: 'Talentos', magias_conhecidas: 'Magias conhecidas', magias_preparadas: 'Magias preparadas',
  proficiencias_extra: 'Proficiências', proficiencias_ferramentas: 'Ferramentas',
  proficiencias_instrumentos: 'Instrumentos', tracos_escolhidos: 'Traços escolhidos',
  inventario: 'Inventário', itens_customizados: 'Itens personalizados',
  magias_customizadas: 'Magias personalizadas', efeitos_magicos: 'Efeitos ativos',
  historico_niveis: 'Histórico de níveis',
  espacos_magia: 'Espaços de magia', classes: 'Classes', recursos: 'Recursos de classe',
  _slots_magia_livre: 'Vagas de magia', _slots_truque_livre: 'Vagas de truque',
  inventario_locais: 'Locais do inventário', maestrias_arma: 'Maestrias de arma',
  adepto_elemental_tipos: 'Tipos do Adepto Elemental', imunidades_condicao: 'Imunidades a condição',
  pericias_especie: 'Perícias da espécie', escolhas_talento: 'Escolhas de talento',
  talento_versatil: 'Talento versátil', campanha_id: 'Mesa', campanha_dono: 'Dono na mesa', mesas_anteriores: 'Mesas anteriores',
};

/** Diz se o valor é um objeto que não é lista. */
function ehObjeto(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Converte número ou texto numérico não vazio em número finito; senão, null. */
function numeroDe(v) {
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Corrige `alvo[chave]` para número; ausente e `null` ficam como estão. */
function corrigirNumero(alvo, chave, padrao, caminho, corrigidos) {
  const atual = alvo[chave];
  if (atual === undefined || atual === null) return;
  const novo = numeroDe(atual) ?? padrao;
  if (novo === atual) return;
  alvo[chave] = novo;
  corrigidos.push(caminho);
}

/** Garante que `p[campo]` seja lista só com entradas aceitas; ausente e `null` ficam. */
function corrigirLista(p, campo, aceita, corrigidos, caminho = campo) {
  const atual = p[campo];
  if (atual === undefined || atual === null) return;
  const nova = Array.isArray(atual) ? atual.filter(aceita) : [];
  if (Array.isArray(atual) && nova.length === atual.length) return;
  p[campo] = nova;
  corrigidos.push(caminho);
}

/** Corrige número opcional: o inválido é removido e o app usa o valor que já assume sem o campo. */
function corrigirOpcional(alvo, chave, caminho, corrigidos) {
  const atual = alvo[chave];
  if (atual === undefined || atual === null) return;
  const novo = numeroDe(atual);
  if (novo === atual) return;
  if (novo === null) delete alvo[chave];
  else alvo[chave] = novo;
  corrigidos.push(caminho);
}

/** Corrige cargas, usos e magias de um item do inventário. */
function corrigirItem(item, base, corrigidos) {
  const recursos = item.dados?.recursos;
  if (ehObjeto(recursos)) {
    if (ehObjeto(recursos.cargas)) corrigirNumero(recursos.cargas, 'max', 1, `${base}.dados.recursos.cargas.max`, corrigidos);
    corrigirLista(recursos, 'usos', ehObjeto, corrigidos, `${base}.dados.recursos.usos`);
    (recursos.usos || []).forEach((uso, i) => {
      corrigirNumero(uso, 'max', 1, `${base}.dados.recursos.usos.${i}.max`, corrigidos);
      corrigirNumero(uso, 'circulo_max', 1, `${base}.dados.recursos.usos.${i}.circulo_max`, corrigidos);
    });
  }

  const estado = item.estado_recursos;
  if (ehObjeto(estado)) {
    // Sem `cargas` o app trata o item como cheio.
    corrigirOpcional(estado, 'cargas', `${base}.estado_recursos.cargas`, corrigidos);
    if (ehObjeto(estado.usos)) {
      for (const nome of Object.keys(estado.usos)) {
        corrigirNumero(estado.usos, nome, 0, `${base}.estado_recursos.usos.${nome}`, corrigidos);
      }
    }
  }

  if (!ehObjeto(item.dados)) return;
  corrigirLista(item.dados, 'magias', ehObjeto, corrigidos, `${base}.dados.magias`);
  (item.dados.magias || []).forEach((magia, i) => {
    const caminho = `${base}.dados.magias.${i}`;
    corrigirNumero(magia, 'circulo_base', 0, `${caminho}.circulo_base`, corrigidos);
    if (ehObjeto(magia.custo)) {
      // Custo inválido vira 1 carga, para não liberar a magia de graça.
      corrigirNumero(magia.custo, 'cargas', 1, `${caminho}.custo.cargas`, corrigidos);
      corrigirOpcional(magia.custo, 'cargas_max', `${caminho}.custo.cargas_max`, corrigidos);
      corrigirOpcional(magia.custo, 'circulo', `${caminho}.custo.circulo`, corrigidos);
    }
    if (ehObjeto(magia.conjuracao)) {
      corrigirOpcional(magia.conjuracao, 'cd', `${caminho}.conjuracao.cd`, corrigidos);
      corrigirOpcional(magia.conjuracao, 'ataque', `${caminho}.conjuracao.ataque`, corrigidos);
    }
  });
}

/** Corrige os números de `recursos` que a ficha exibe: criaturas e contadores de classe. */
function corrigirRecursos(p, corrigidos) {
  if (p.recursos === undefined || p.recursos === null) return;
  if (!ehObjeto(p.recursos)) {
    p.recursos = {};
    corrigidos.push('recursos');
    return;
  }
  const r = p.recursos;
  /** Corrige um número de `recursos.<caminho>`, quando o objeto que o guarda existe. */
  const numero = (alvo, chave, padrao, caminho) => {
    if (ehObjeto(alvo)) corrigirNumero(alvo, chave, padrao, `recursos.${caminho}.${chave}`, corrigidos);
  };

  numero(r.familiar, 'pv_atual', 0, 'familiar');
  numero(r.familiar, 'pv_max', 0, 'familiar');

  const necromante = r.mago?.subclasses?.necromante;
  if (ehObjeto(necromante)) {
    const base = 'mago.subclasses.necromante.mortos_vivos';
    corrigirLista(necromante, 'mortos_vivos', ehObjeto, corrigidos, `recursos.${base}`);
    (necromante.mortos_vivos || []).forEach((m, i) => {
      for (const chave of ['pv_atual', 'pv_max', 'pv_temporarios', 'dados_de_vida']) numero(m, chave, 0, `${base}.${i}`);
      numero(m.espirito, 'circulo', 3, `${base}.${i}.espirito`);
    });
  }
  numero(r.mago?.subclasses?.abjurador, 'protecao_pv_atual', 0, 'mago.subclasses.abjurador');

  const companheiros = r.artifice?.companheiros;
  if (ehObjeto(companheiros)) {
    for (const id of Object.keys(companheiros)) {
      const base = `artifice.companheiros.${id}`;
      corrigirLista(companheiros, id, ehObjeto, corrigidos, `recursos.${base}`);
      (companheiros[id] || []).forEach((inst, i) => {
        numero(inst, 'pv_atual', 0, `${base}.${i}`);
        numero(inst, 'circulo', 2, `${base}.${i}`);
      });
    }
  }

  numero(r.druida?.forma_selvagem_atual, 'horas', 1, 'druida.forma_selvagem_atual');
  numero(r.druida?.forma_selvagem_atual, 'pv_temporarios', 0, 'druida.forma_selvagem_atual');
  const forma = r.druida?.forma_selvagem_atual;
  if (ehObjeto(forma) && forma.equipamento !== undefined && !['fundido', 'usado'].includes(forma.equipamento)) {
    forma.equipamento = 'fundido';
    corrigidos.push('recursos.druida.forma_selvagem_atual.equipamento');
  }
  if (ehObjeto(forma) && forma.mantida !== undefined && typeof forma.mantida !== 'boolean') {
    delete forma.mantida;
    corrigidos.push('recursos.druida.forma_selvagem_atual.mantida');
  }
  numero(r.feiticeiro?.subclasses?.mecanica, 'bastiao_dados', 0, 'feiticeiro.subclasses.mecanica');
  numero(r.feiticeiro?.subclasses?.aberrante, 'telepatia_duracao_min', 0, 'feiticeiro.subclasses.aberrante');
  numero(r.clerigo, 'intervencao_divina_descansos_restantes', 0, 'clerigo');
  if (r.furia_implacavel_cd !== undefined && r.furia_implacavel_cd !== null) {
    corrigirNumero(r, 'furia_implacavel_cd', 10, 'recursos.furia_implacavel_cd', corrigidos);
  }
}

/** Nível derivado de `classes[]`, ou 1 quando não há classe com nível. */
function nivelDasClasses(p) {
  const soma = Array.isArray(p.classes)
    ? p.classes.reduce((s, c) => s + (numeroDe(c?.nivel) ?? 0), 0)
    : 0;
  return soma > 0 ? soma : 1;
}

/** Corrige `nivel`; em multiclasse, valor que não é número vira a soma das classes. */
function corrigirNivel(p, corrigidos) {
  const multiclasse = Array.isArray(p.classes) && p.classes.length > 1;
  if (multiclasse && p.nivel !== undefined && p.nivel !== null && typeof p.nivel !== 'number') {
    p.nivel = nivelDasClasses(p);
    corrigidos.push('nivel');
    return;
  }
  corrigirNumero(p, 'nivel', nivelDasClasses(p), 'nivel', corrigidos);
}

/**
 * Corrige os gastos de espaços de magia nas duas formas gravadas:
 * `{ fonte: { circulo: usados } }` e a antiga `{ circulo: { total, usados } }`.
 */
function corrigirEspacos(p, corrigidos) {
  const espacos = p.espacos_magia;
  if (espacos === undefined || espacos === null) return;
  if (typeof espacos !== 'object') {
    p.espacos_magia = {};
    corrigidos.push('espacos_magia');
    return;
  }
  for (const [chave, valor] of Object.entries(espacos)) {
    const caminho = `espacos_magia.${chave}`;
    if (chave === 'conjuracao' || chave === 'pacto') {
      if (valor === null) continue;
      if (!ehObjeto(valor)) {
        espacos[chave] = {};
        corrigidos.push(caminho);
        continue;
      }
      for (const circulo of Object.keys(valor)) {
        corrigirNumero(valor, circulo, 0, `${caminho}.${circulo}`, corrigidos);
      }
    } else if (ehObjeto(valor)) {
      corrigirNumero(valor, 'total', 0, `${caminho}.total`, corrigidos);
      corrigirNumero(valor, 'usados', 0, `${caminho}.usados`, corrigidos);
    }
  }
}

/** Corrige `escolhas_talento` (`{ contexto: [escolhas] }`) e `talento_versatil` (texto). */
function corrigirEscolhas(p, corrigidos) {
  const versatil = p.talento_versatil;
  if (versatil !== undefined && versatil !== null && typeof versatil !== 'string') {
    delete p.talento_versatil;
    corrigidos.push('talento_versatil');
  }
  const escolhas = p.escolhas_talento;
  if (escolhas === undefined || escolhas === null) return;
  if (!ehObjeto(escolhas)) {
    p.escolhas_talento = {};
    corrigidos.push('escolhas_talento');
    return;
  }
  for (const contexto of Object.keys(escolhas)) {
    corrigirLista(escolhas, contexto, (v) => typeof v === 'string' || ehObjeto(v), corrigidos,
      `escolhas_talento.${contexto}`);
  }
}

/** Dá nome ao efeito ativo sem nome em texto: a ficha o usa para exibir, agrupar e remover. */
function corrigirEfeitos(p, corrigidos) {
  const semNome = (p.efeitos_magicos || []).filter((e) => typeof e.nome !== 'string' || !e.nome.trim());
  if (!semNome.length) return;
  for (const efeito of semNome) efeito.nome = 'Efeito sem nome';
  corrigidos.push('efeitos_magicos');
}

/** Remove `campanha_id` e `campanha_dono` que não são ids e filtra `mesas_anteriores`. */
function corrigirMesa(p, corrigidos) {
  /** Diz se o valor é um id de documento. */
  const ehId = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]+$/.test(v);
  for (const campo of ['campanha_id', 'campanha_dono']) {
    if (p[campo] === undefined || p[campo] === null || ehId(p[campo])) continue;
    delete p[campo];
    corrigidos.push(campo);
  }
  corrigirLista(p, 'mesas_anteriores', ehId, corrigidos);
}

/** Foto de nível utilizável: nível de 1 a 20 e `dados` em objeto. */
function ehFotoDeNivel(v) {
  return ehObjeto(v) && Number.isInteger(v.nivel) && v.nivel >= 1 && v.nivel <= 20 && ehObjeto(v.dados);
}

/**
 * Corrige, no próprio objeto, números e listas de tipo errado. Nunca lança.
 * @param {object} p Ficha lida.
 * @returns {{ficha: object, corrigidos: string[]}} a mesma ficha e os caminhos alterados.
 */
export function sanearFicha(p) {
  const corrigidos = [];
  if (!ehObjeto(p)) return { ficha: p, corrigidos };

  // Antes do nível: `classesDe` lança em entrada que não é objeto.
  if (Array.isArray(p.classes)) corrigirLista(p, 'classes', ehObjeto, corrigidos);
  corrigirNivel(p, corrigidos);
  for (const [campo, padrao] of Object.entries(NUMEROS)) corrigirNumero(p, campo, padrao, campo, corrigidos);

  // Override inválido é removido: sem ele o app usa `pv_max`.
  corrigirOpcional(p, 'pv_max_override', 'pv_max_override', corrigidos);
  corrigirOpcional(p, 'pv_override_excedente', 'pv_override_excedente', corrigidos);
  corrigirOpcional(p, 'pv_con_nao_contado', 'pv_con_nao_contado', corrigidos);
  // O excedente é parte do temporário: sem ele, não vale nada.
  if (!p.pv_max_override) delete p.pv_override_excedente;

  for (const grupo of ['atributos', 'atributos_base', 'bonus_antecedente']) {
    if (!ehObjeto(p[grupo])) continue;
    for (const nome of Object.keys(ATRIBUTOS)) {
      corrigirNumero(p[grupo], nome, grupo === 'bonus_antecedente' ? 0 : 10, `${grupo}.${nome}`, corrigidos);
    }
  }

  for (const campo of LISTAS_DE_TEXTO) corrigirLista(p, campo, (v) => typeof v === 'string', corrigidos);
  for (const campo of LISTAS_DE_TEXTO_OU_OBJETO) {
    corrigirLista(p, campo, (v) => typeof v === 'string' || ehObjeto(v), corrigidos);
  }
  for (const campo of LISTAS_DE_OBJETOS) corrigirLista(p, campo, ehObjeto, corrigidos);

  corrigirEfeitos(p, corrigidos);
  if (Array.isArray(p.inventario)) {
    p.inventario.forEach((item, i) => {
      corrigirNumero(item, 'quantidade', 1, `inventario.${i}.quantidade`, corrigidos);
      corrigirItem(item, `inventario.${i}`, corrigidos);
    });
  }
  corrigirEspacos(p, corrigidos);
  corrigirRecursos(p, corrigidos);
  corrigirEscolhas(p, corrigidos);
  corrigirMesa(p, corrigidos);
  corrigirLista(p, 'historico_niveis', ehFotoDeNivel, corrigidos);

  return { ficha: p, corrigidos };
}

/**
 * Nome exibido ao jogador para um caminho corrigido.
 * @param {string} caminho Caminho com ponto, como em `corrigidos`.
 * @returns {string} o rótulo, ou o próprio caminho quando não há um.
 */
export function rotuloCampo(caminho) {
  const [raiz, sub, folha] = String(caminho).split('.');
  if (sub === undefined) return Object.hasOwn(ROTULOS, raiz) ? ROTULOS[raiz] : caminho;
  if (Object.hasOwn(ATRIBUTOS, sub)) {
    if (raiz === 'atributos') return ATRIBUTOS[sub];
    if (raiz === 'atributos_base') return `${ATRIBUTOS[sub]} (base)`;
    if (raiz === 'bonus_antecedente') return `${ATRIBUTOS[sub]} (antecedente)`;
  }
  if (raiz === 'inventario' && folha === 'quantidade') return `Quantidade do item ${Number(sub) + 1}`;
  if (raiz === 'inventario' && folha) return `Cargas e usos do item ${Number(sub) + 1}`;
  if (['espacos_magia', 'recursos', 'escolhas_talento'].includes(raiz)) return ROTULOS[raiz];
  return caminho;
}
