import { supabase } from './supabaseClient';
import { PokemonCardItem } from './types';

export const REFERENCE_BUCKET = 'card-references';

// Arquivos já enviados para a raiz do bucket card-references
export const ROOT_REFERENCE_FILES: string[] = [
    '001-128.png',
  '002-128.png',
  '003-128.png',
  '004-128.png',
  '005-128.png',
  '006-128.png',
  '007-128.png',
  '008-128.png',
  '009-128.png',
  '010-128.png',
  '011-128.png',
  '012-128.png',
  '013-128.png',
  '014-128.png',
  '015-128.png',
  '016-128.png',
  '017-128.png',
  '018-128.png',
  '019-128.png',
  '020-128.png',
  '021-128.png',
  '022-128.png',
  '023-128.png',
  '024-128.png',
  '025-128.png',
  '026-128.png',
  '027-128.png',
  '028-128.png',
  '029-128.png',
  '030-128.png',
  '031-128.png',
  '032-128.png',
  '033-128.png',
  '034-128.png',
  '035-128.png',
  '036-128.png',
  '037-128.png',
  '038-128.png',
  '039-128.png',
  '040-128.png',
  '041-128.png',
  '042-128.png',
  '043-128.png',
  '044-128.png',
  '045-128.png',
  '046-128.png',
  '047-128.png',
  '048-128.png',
  '049-128.png',
  '050-128.png',
  '051-128.png',
  '052-128.png',
  '053-128.png',
  '054-128.png',
  '055-128.png',
  '056-128.png',
  '057-128.png',
  '058-128.png',
  '059-128.png',
  '060-128.png',
  '061-128.png',
  '062-128.png',
  '063-128.png',
  '064-128.png',
  '065-128.png',
  '066-128.png',
  '067-128.png',
  '068-128.png',
  '069-128.png',
  '070-128.png',
  '071-128.png',
  '072-128.png',
  '073-128.png',
  '074-128.png',
  '075-128.png',
  '076-128.png',
  '077-128.png',
  '078-128.png',
  '079-128.png',
  '080-128.png',
  '081-128.png',
  '082-128.png',
  '083-128.png',
  '084-128.png',
  '085-128.png',
  '086-128.png',
  '087-128.png',
  '088-128.png',
  '089-128.png',
  '090-128.png',
  '091-128.png',
  '092-128.png',
  '093-128.png',
  '094-128.png',
  '095-128.png',
  '096-128.png',
  '097-128.png',
  '098-128.png',
  '099-128.png',
  '100-128.png',
  '101-128.png',
  '102-128.png',
  '103-128.png',
  '104-128.png',
  '105-128.png',
  '106-128.png',
  '107-128.png',
  '108-128.png',
  '109-128.png',
  '110-128.png',
  '111-128.png',
  '112-128.png',
  '113-128.png',
  '114-128.png',
  '115-128.png',
  '116-128.png',
  '117-128.png',
  '118-128.png',
  '119-128.png',
  '120-128.png',
  '121-128.png',
  '122-128.png',
  '123-128.png',
  '124-128.png',
  '125-128.png',
  '126-128.png',
  '127-128.png',
  '128-128.png',
  '129-128.png',
  '130-128.png',
  '131-128.png',
  '132-128.png',
  '133-128.png',
  '134-128.png',
  '135-128.png',
  '136-128.png',
  '137-128.png',
  '138-128.png',
  '139-128.png',
  '140-128.png',
  '141-128.png',
  '142-128.png',
  '143-128.png',
  '144-128.png',
  '145-128.png',
  '146-128.png',
  '147-128.png',
  '148-128.png',
  '149-128.png',
  '150-128.png',
  '151-128.png',
  '152-128.png',
  '153-128.png',
  '154-128.png',
  '155-128.png',
  '156-128.png',
  '157-128.png',
  '158-128.png',
  '159-128.png',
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