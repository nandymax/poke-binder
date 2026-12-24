import type { Language, PokemonCardItem } from './types';

type CardIdentity = Pick<PokemonCardItem, 'setId' | 'cardNumber' | 'namePt' | 'nameEn'>;

// Nomes dos ataques impressos na edição PT-BR (023 a 052/128).
// Dados conferidos em Pokédex0 (fichas individuais 30th-celebration)
// e Zukan/TCGdex (041, 046, 048). Não altera IDs nem preços do catálogo.
const ATTACKS: Record<number, readonly string[]> = {
  23: ['Trovoada de Choques'],
  24: ['Investida Trovão'],
  25: ['Faísca'],
  26: ['Espiadela'],
  27: ['Soneca'],
  28: ['Bola Pikachu'],
  29: ['Encontre um Amigo'],
  30: ['Raio Supersônico'],
  31: ['Roída'],
  32: ['Chispar'],
  33: ['Carga Pequenina'],
  34: ['Corrente Pikachu'],
  35: ['Rolagem'],
  36: ['Leve Invasão'],
  37: ['Cauda Energizada', 'Soco Pikachu'],
  38: ['Faísca na Mira'],
  39: ['Cauda de Ferro'],
  40: ['Raio Sobrescritor'],
  41: ['Dependurar', 'Chute Zap'],
  42: ['Disparada Carregada', 'Relâmpagochu'],
  43: ['Vibes Tropicais'],
  44: ['Agilidade'],
  45: ['Caminhada Noturna', 'Choque de Estática'],
  46: ['Espairecer', 'Chute Poderoso'],
  47: ['Jogo Duro'],
  48: ['Armazenar'],
  49: ['Luta Relâmpago'],
  50: ['Faísca Farta'],
  51: ['Relâmpago Acidental'],
  52: ['Raio Brabo'],
};

export function normalizeCardText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

export function printedPikachuNumber(text: unknown): number | null {
  if (typeof text !== 'string') return null;
  const match = /^\s*(\d{1,3})\s*\/\s*128\s*$/.exec(text);
  const number = match ? Number(match[1]) : 0;
  return number >= 23 && number <= 52 ? number : null;
}

export function pikachuAttacks(card: CardIdentity): readonly string[] {
  const num = card.setId === '30th-celebration-ptbr' ? printedPikachuNumber(card.cardNumber) : null;
  return num !== null ? ATTACKS[num] ?? [] : [];
}

export function isRegularPikachu(card: CardIdentity): boolean {
  return pikachuAttacks(card).length > 0;
}

export function cardDisplayName(card: CardIdentity, language: Language): string {
  const name = language === 'pt' ? card.namePt : card.nameEn;
  const attack = pikachuAttacks(card)[0];
  return attack ? `${card.cardNumber} - Pikachu: ${attack}` : `${name} (${card.cardNumber})`;
}

export interface PikachuReading {
  name?: string;
  number?: string;
  attacks?: string[];
  numberReadable?: boolean;
}

export function resolvePikachuReading<T extends CardIdentity>(cards: readonly T[], reading: PikachuReading): T | undefined {
  // Número e ataque são evidências independentes. Não aceita um palpite de ID.
  if (reading.numberReadable !== true || normalizeCardText(typeof reading.name === 'string' ? reading.name : '') !== 'pikachu') return;
  const number = printedPikachuNumber(reading.number);
  if (number === null || !Array.isArray(reading.attacks)) return;
  const observed = reading.attacks.filter((a): a is string => typeof a === 'string')
    .map(a => normalizeCardText(a.replace(/\s+\d+\s*[×x+]?\s*$/i, '')));
  if (!observed.length) return;
  const possible = cards.find(card => isRegularPikachu(card) && printedPikachuNumber(card.cardNumber) === number);
  if (!possible) return;
  const expected = pikachuAttacks(possible).map(normalizeCardText);
  // Qualquer ataque lido que aponte para OUTRA versão invalida a leitura.
  const allKnown = new Set(Object.values(ATTACKS).flat().map(normalizeCardText));
  if (observed.some(a => allKnown.has(a) && !expected.includes(a))) return;
  return observed.some(a => expected.includes(a)) ? possible : undefined;
}

export type PikachuSuggestionReason = 'attack' | 'number' | 'visual';

export interface PikachuSuggestion<T> {
  card: T;
  reason: PikachuSuggestionReason;
}

// Uma sugestão nunca autoriza o salvamento automático. A leitura com número
// E ataque confirmados permanece separada em resolvePikachuReading.
export function suggestPikachuReading<T extends CardIdentity>(
  cards: readonly T[], reading: PikachuReading, visualGuess?: T,
): PikachuSuggestion<T> | undefined {
  const name = normalizeCardText(typeof reading.name === 'string' ? reading.name : '');
  if (name && name !== 'pikachu') return;
  const regular = cards.filter(isRegularPikachu);
  const number = reading.numberReadable === true ? printedPikachuNumber(reading.number) : null;
  const numbered = number === null ? undefined : regular.find(card => printedPikachuNumber(card.cardNumber) === number);
  // Se leu um número completo de outro conjunto/versão, não sugira um Pikachu regular.
  if (reading.numberReadable === true && typeof reading.number === 'string' && reading.number.includes('/') && !numbered) return;
  const observed = (Array.isArray(reading.attacks) ? reading.attacks : [])
    .filter((attack): attack is string => typeof attack === 'string')
    .map(attack => normalizeCardText(attack.replace(/\s+\d+\s*[×x+]?\s*$/i, '')))
    .filter(Boolean);
  const matchedAttacks = regular.filter(card => pikachuAttacks(card).some(attack => observed.includes(normalizeCardText(attack))));
  // Número e ataque discordam, ou dois ataques apontam para versões diferentes.
  // Não há um botão OK sugerindo uma escolha arbitrária nesses casos.
  if (matchedAttacks.length > 1 || (numbered && matchedAttacks.length === 1 && matchedAttacks[0] !== numbered)) return;
  if (matchedAttacks.length === 1) return { card: matchedAttacks[0], reason: 'attack' };
  if (numbered) return { card: numbered, reason: 'number' };
  if (visualGuess && isRegularPikachu(visualGuess) && regular.includes(visualGuess)) return { card: visualGuess, reason: 'visual' };
}