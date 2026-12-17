// ============================================================
// Busca de Invocações Místicas pelo nome em português ou em inglês.
// Regra pura: sem DOM e sem ler o personagem.
// ============================================================

/** Nome em inglês (Player's Handbook 2024) de cada invocação, pela chave em português do livro. */
export const INVOCACOES_EM_INGLES = {
  'Armadura de Sombras': 'Armor of Shadows',
  'Explosão Agonizante': 'Agonizing Blast',
  'Explosão Repulsiva': 'Repelling Blast',
  'Investimento do Mestre da Corrente': 'Investment of the Chain Master',
  'Lamento das Sepulturas': 'Whispers of the Grave',
  'Lâmina Devoradora': 'Devouring Blade',
  'Lâmina Sedenta': 'Thirsting Blade',
  'Lança Mística': 'Eldritch Spear',
  'Lições dos Grandes Antigos': 'Lessons of the First Ones',
  'Máscara das Muitas Faces': 'Mask of Many Faces',
  'Mente Mística': 'Eldritch Mind',
  'Mestre das Infindáveis Formas': 'Master of Myriad Forms',
  'Olhar de Duas Mentes': 'Gaze of Two Minds',
  'Pacto da Corrente': 'Pact of the Chain',
  'Pacto da Lâmina': 'Pact of the Blade',
  'Pacto do Tomo': 'Pact of the Tome',
  'Passo Ascendente': 'Ascendant Step',
  'Presente das Profundezas': 'Gift of the Depths',
  'Presente dos Protetores': 'Gift of the Protectors',
  'Punição Mística': 'Eldritch Smite',
  'Salto Sobrenatural': 'Otherworldly Leap',
  'Sorvedouro de Vida': 'Lifedrinker',
  'Uno com as Sombras': 'One with Shadows',
  'Vigor Ínfero': 'Fiendish Vigor',
  'Visão da Bruxa': 'Witch Sight',
  'Visão Diabólica': "Devil's Sight",
  'Visões de Reinos Distantes': 'Visions of Distant Realms',
  'Visões Nebulosas': 'Misty Visions',
};

/** Texto em minúsculas, sem acento, sem apóstrofo (reto ou curvo) e sem espaço nas pontas. */
export function normalizarBusca(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f'’‘`´]/g, '').toLowerCase().trim();
}

/**
 * Em que idioma o nome da invocação casa com a busca. O português tem prioridade.
 * @param {string} nome Nome da invocação em português.
 * @param {string} texto Texto digitado.
 * @returns {'pt'|'en'|null} null quando não casa em nenhum dos dois.
 */
export function idiomaDaBusca(nome, texto) {
  const termo = normalizarBusca(texto);
  if (normalizarBusca(nome).includes(termo)) return 'pt';
  return normalizarBusca(INVOCACOES_EM_INGLES[nome]).includes(termo) ? 'en' : null;
}
