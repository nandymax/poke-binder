import { supabase } from './supabaseClient';
import { PokemonCardItem } from './types';

export const REFERENCE_BUCKET = 'card-references';

// Arquivos já enviados para a raiz do bucket card-references
export const ROOT_REFERENCE_FILES: string[] = [
  '024-128.png',
  '028-128.png',
  '035-128.png',
  '043-128.png',
  '049-128.png',
  '051-128.png',
  '052-128.png',
  '054-128.png',
  '131-128.png',
  '132-128.png',
  '139-128.png',
  '141-128.png',
  '144-128.png',
];

function extractLeadingCardCode(value: string): string | null {
  const match = value.trim().match(/^(\d{2,4})/);
  return match ? match[1].padStart(3, '0') : null;
}

export function getPublicReferenceUrl(fileName: string): string {
  const cleanName = fileName.replace(/^\/+/, '');
  const { data } = supabase.storage
    .from(REFERENCE_BUCKET)
    .getPublicUrl(cleanName);
  return data.publicUrl;
}

export function buildReferenceUrlByCodeMap(
  files: string[] = ROOT_REFERENCE_FILES
): Map<string, string> {
  const map = new Map<string, string>();

  for (const file of files) {
    const code = extractLeadingCardCode(file);
    if (code && !map.has(code)) {
      map.set(code, getPublicReferenceUrl(file));
    }
  }

  return map;
}

export function applyDefaultReferenceImages(
  cardList: PokemonCardItem[],
  refMap: Map<string, string> = buildReferenceUrlByCodeMap()
): PokemonCardItem[] {
  return cardList.map((card) => {
    if (card.referenceImageUrl) {
      return card;
    }

    const codeFromNumber = extractLeadingCardCode(card.cardNumber || '');
    const codeFromField = extractLeadingCardCode(card.cardCode || '');
    const matchedUrl =
      (codeFromNumber ? refMap.get(codeFromNumber) : undefined) ||
      (codeFromField ? refMap.get(codeFromField) : undefined);

    if (!matchedUrl) {
      return card;
    }

    return {
      ...card,
      referenceImageUrl: matchedUrl,
    };
  });
}