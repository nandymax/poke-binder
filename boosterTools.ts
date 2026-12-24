import type { Currency, PokemonCardItem } from './types';

export type VideoFormat = 'horizontal' | 'vertical';

export interface BoosterPreferences {
  format: VideoFormat;
  watermark: string;
  celebrateRare: boolean;
  recordAudio: boolean;
}

export interface BoosterCardValue {
  card: Pick<PokemonCardItem, 'id' | 'setId' | 'cardNumber' | 'namePt' | 'nameEn'>;
  price: number;
}

export interface BoosterHistoryEntry extends BoosterCardValue {
  uid: string;
}

export interface BoosterSummary {
  id: string;
  finishedAt: string;
  durationSeconds: number;
  currency: Currency;
  format: VideoFormat;
  cardCount: number;
  uniqueCount: number;
  rareCount: number;
  totalCents: number;
  costCents: number | null;
  bestCard: { namePt: string; nameEn: string; number: string; valueCents: number } | null;
  // Registros anteriores a esta versão não contêm a lista de cartas.
  entries?: BoosterHistoryEntry[];
}

export const DEFAULT_BOOSTER_PREFERENCES: BoosterPreferences = {
  format: 'horizontal',
  watermark: '',
  celebrateRare: true,
  recordAudio: true,
};

export const RARE_CELEBRATION_MS = 2600;

export function videoDimensions(format: VideoFormat) {
  return format === 'vertical'
    ? { width: 720, height: 1280 }
    : { width: 1280, height: 720 };
}

// Recorte central idêntico ao object-fit: cover da prévia.
export function coverCrop(sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number) {
  const scale = Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = targetWidth / scale;
  const height = targetHeight / scale;
  return { x: (sourceWidth - width) / 2, y: (sourceHeight - height) / 2, width, height };
}

export function isSpecialCard(card: Pick<PokemonCardItem, 'setId' | 'cardNumber'>): boolean {
  if (card.setId !== '30th-celebration-ptbr') return false;
  const number = card.cardNumber.trim();
  if (/^C\s+\d+[A-Z]?$/i.test(number)) return true;
  const match = /^(\d{1,3})\/128$/.exec(number);
  return Boolean(match && Number(match[1]) >= 129 && Number(match[1]) <= 158);
}

// Moeda informada na interface (BRL ou USD); vazio significa custo não informado.
export function parseCostCents(input: string, currency: Currency): number | null {
  const value = input.trim();
  if (!value) return null;
  const valid = currency === 'BRL'
    ? /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/
    : /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/;
  // Aceita ponto decimal simples em PT-BR e vírgula decimal simples em EN,
  // sem reinterpretar separadores de milhares válidos.
  const alternate = currency === 'BRL' ? /^\d+\.\d{1,2}$/ : /^\d+,\d{1,2}$/;
  let normalized: string;
  if (valid.test(value)) {
    normalized = currency === 'BRL' ? value.replace(/\./g, '').replace(',', '.') : value.replace(/,/g, '');
  } else if (alternate.test(value)) {
    normalized = value.replace(',', '.');
  } else {
    return null;
  }
  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= 100_000_000 ? cents : null;
}

export function createBoosterSummary(
  entries: readonly BoosterHistoryEntry[],
  options: Omit<BoosterSummary, 'cardCount' | 'uniqueCount' | 'rareCount' | 'totalCents' | 'bestCard' | 'entries'>,
): BoosterSummary {
  const best = entries.reduce<BoosterCardValue | null>((winner, entry) => !winner || entry.price > winner.price ? entry : winner, null);
  return {
    ...options,
    // Guarda apenas metadados e valores, não as fotos/base64 nem o vídeo.
    entries: entries.map(({ uid, card, price }) => ({
      uid, price: Math.round(price * 100) / 100,
      card: { id: card.id, setId: card.setId, cardNumber: card.cardNumber, namePt: card.namePt, nameEn: card.nameEn },
    })),
    cardCount: entries.length,
    uniqueCount: new Set(entries.map(entry => entry.card.id)).size,
    rareCount: entries.filter(entry => isSpecialCard(entry.card)).length,
    totalCents: entries.reduce((total, entry) => total + Math.round(entry.price * 100), 0),
    bestCard: best ? {
      namePt: best.card.namePt, nameEn: best.card.nameEn, number: best.card.cardNumber,
      valueCents: Math.round(best.price * 100),
    } : null,
  };
}

export function aggregateBoosters(history: readonly BoosterSummary[], currency: Currency) {
  const matching = history.filter(booster => booster.currency === currency);
  const priced = matching.filter(booster => booster.costCents !== null);
  const totalCents = matching.reduce((sum, booster) => sum + booster.totalCents, 0);
  const costCents = priced.reduce((sum, booster) => sum + (booster.costCents ?? 0), 0);
  const pricedValueCents = priced.reduce((sum, booster) => sum + booster.totalCents, 0);
  return {
    boosterCount: history.length,
    cardCount: history.reduce((sum, booster) => sum + booster.cardCount, 0),
    rareCount: history.reduce((sum, booster) => sum + booster.rareCount, 0),
    currencyCount: matching.length,
    totalCents,
    averageCents: matching.length ? Math.round(totalCents / matching.length) : 0,
    pricedCount: priced.length,
    costCents,
    balanceCents: pricedValueCents - costCents,
    bestCard: matching.reduce<BoosterSummary['bestCard']>((best, booster) =>
      booster.bestCard && (!best || booster.bestCard.valueCents > best.valueCents) ? booster.bestCard : best, null),
  };
}

const key = (userId: string, suffix: string) => `poke_binder_creator_v1_${userId}_${suffix}`;
function readJson(userId: string, suffix: string): unknown {
  try { return JSON.parse(window.localStorage.getItem(key(userId, suffix)) ?? 'null'); }
  catch { return null; }
}
function writeJson(userId: string, suffix: string, value: unknown): boolean {
  try { window.localStorage.setItem(key(userId, suffix), JSON.stringify(value)); return true; }
  catch { return false; }
}
export function loadBoosterPreferences(userId: string): BoosterPreferences {
  const value = readJson(userId, 'prefs') as Partial<BoosterPreferences> | null;
  return {
    format: value?.format === 'vertical' ? 'vertical' : 'horizontal',
    watermark: typeof value?.watermark === 'string' ? value.watermark.slice(0, 40) : '',
    celebrateRare: value?.celebrateRare !== false,
    recordAudio: value?.recordAudio !== false,
  };
}
export function saveBoosterPreferences(userId: string, prefs: BoosterPreferences): boolean {
  return writeJson(userId, 'prefs', prefs);
}
export function loadBoosterHistory(userId: string): BoosterSummary[] {
  const value = readJson(userId, 'history');
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is BoosterSummary => {
    if (!item || typeof item !== 'object') return false;
    const integer = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
    return typeof item.id === 'string' && typeof item.finishedAt === 'string' &&
      ['BRL', 'USD'].includes(item.currency) && ['horizontal', 'vertical'].includes(item.format) &&
      [item.durationSeconds, item.cardCount, item.uniqueCount, item.rareCount, item.totalCents].every(integer) &&
      (item.costCents === null || integer(item.costCents)) &&
      (item.bestCard === null || (item.bestCard && typeof item.bestCard.namePt === 'string' &&
        typeof item.bestCard.nameEn === 'string' && typeof item.bestCard.number === 'string' && integer(item.bestCard.valueCents)));
  }).map(item => {
    const entries = item.entries;
    // Migração conservadora: preserva o resumo legado e não inventa cartas.
    if (!Array.isArray(entries) || entries.length !== item.cardCount ||
        new Set(entries.map(e => e?.uid)).size !== entries.length ||
        !entries.every(e => e && typeof e.uid === 'string' && e.card &&
          ['id', 'setId', 'cardNumber', 'namePt', 'nameEn'].every(k => typeof (e.card as unknown as Record<string, unknown>)[k] === 'string') &&
          Number.isFinite(e.price) && e.price >= 0)) {
      const { entries: _entries, ...legacy } = item;
      return legacy;
    }
    return item;
  });
}
export function saveBoosterHistory(userId: string, history: BoosterSummary[]): boolean {
  return writeJson(userId, 'history', history);
}

export interface OverlayFrame {
  totalText: string;
  currentText: string;
  watermark: string;
  rareText: string;
  rareElapsedMs: number | null;
}

// Renderiza o próprio vídeo baixado, não apenas a prévia.
export function drawBoosterOverlay(
  ctx: CanvasRenderingContext2D, width: number, height: number,
  format: VideoFormat, frame: OverlayFrame,
): void {
  const portrait = format === 'vertical';
  const totalSize = portrait ? 32 : 24;
  const cardSize = portrait ? 26 : 19;
  const padding = portrait ? 16 : 12;
  const rowHeight = totalSize + 5;
  const bannerHeight = padding * 2 + rowHeight + (frame.currentText ? cardSize + 5 : 0);
  const maxWidth = width - 2 * padding;
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fillRect(0, 0, width, bannerHeight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#4ADE80';
  ctx.font = `bold ${totalSize}px sans-serif`;
  ctx.fillText(frame.totalText, width / 2, padding, maxWidth);
  if (frame.currentText) {
    ctx.fillStyle = '#FACC15';
    ctx.font = `bold ${cardSize}px sans-serif`;
    ctx.fillText(frame.currentText, width / 2, padding + rowHeight, maxWidth);
  }

  // Pulso dourado suave e temporário, sem cobrir a carta.
  if (frame.rareElapsedMs !== null && frame.rareElapsedMs >= 0 && frame.rareElapsedMs < RARE_CELEBRATION_MS) {
    const progress = frame.rareElapsedMs / RARE_CELEBRATION_MS;
    const alpha = Math.min(1, (1 - progress) * 4) * (0.65 + 0.25 * Math.sin(progress * Math.PI * 2));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = portrait ? 10 : 7;
    ctx.strokeRect(5, 5, width - 10, height - 10);
    ctx.font = `bold ${portrait ? 25 : 19}px sans-serif`;
    const badgeWidth = Math.min(maxWidth, ctx.measureText(frame.rareText).width + 36);
    ctx.fillStyle = '#422006';
    ctx.fillRect((width - badgeWidth) / 2, bannerHeight + 8, badgeWidth, portrait ? 42 : 34);
    ctx.fillStyle = '#FDE047';
    ctx.fillText(frame.rareText, width / 2, bannerHeight + 15, badgeWidth - 12);
    ctx.globalAlpha = 1;
  }

  if (frame.watermark) {
    const fontSize = portrait ? 24 : 20;
    ctx.font = `600 ${fontSize}px sans-serif`;
    ctx.textAlign = 'left';
    const labelWidth = Math.min(width * 0.65, ctx.measureText(frame.watermark).width + 24);
    const y = height - (portrait ? Math.round(height * 0.12) : 42) - fontSize;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(14, y - 6, labelWidth, fontSize + 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(frame.watermark, 26, y, labelWidth - 24);
  }
  ctx.restore();
}