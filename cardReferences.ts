import { supabase } from './supabaseClient';
import { PokemonCardItem } from './types';

export const REFERENCE_BUCKET = 'card-references';

// Fallback da série /128 para buckets públicos que não permitem LIST.
// Clássicas e promocionais são adicionadas pela listagem dinâmica, somente quando a imagem existir.
const FALLBACK_FILES = Array.from({ length: 158 }, (_, i) =>
  `${String(i + 1).padStart(3, '0')}-128.png`
);

function referenceKey(value: string): string | null {
  const normalized = value.trim();
  const main = normalized.match(/^(\d{1,3})[-/]128(?:\.(?:png|jpe?g|webp))?$/i);
  if (main) return `${main[1].padStart(3, '0')}/128`;

  // As Clássicas têm códigos internos "C 58", "C 106B" etc.
  // Arquivos na raiz: C-058.png, C-106B.png (o sufixo distingue as variantes).
  const classic = normalized.match(/^C[- ]+(\d{1,3})([A-Z]?)(?:\.(?:png|jpe?g|webp))?$/i);
  if (classic) return `C ${Number(classic[1])}${classic[2].toUpperCase()}`;

  // Promocionais comemorativas MEP: código "MEP 106", arquivo "MEP-106.png".
  // A chave não se confunde com 106/128 nem com C 106.
  const promo = normalized.match(/^MEP[- ]+(\d{1,3})(?:\.(?:png|jpe?g|webp))?$/i);
  if (promo) return `MEP ${promo[1].padStart(3, '0')}`;
  return null;
}

export function getPublicReferenceUrl(fileName: string): string {
  const { data } = supabase.storage.from(REFERENCE_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
}

export function buildReferenceUrlByCodeMap(
  files: string[] = FALLBACK_FILES
): Map<string, string> {
  const map = new Map<string, string>();
  for (const file of files) {
    const key = referenceKey(file);
    if (key && (!map.has(key) || /\.png$/i.test(file))) {
      map.set(key, getPublicReferenceUrl(file));
    }
  }
  return map;
}

// Lista paginada da raiz pública, onde ficam as imagens da coleção.
// As pastas particulares de usuários não são usadas como referências públicas.
export async function loadReferenceUrlMap(): Promise<Map<string, string>> {
  const files: string[] = [];
  const limit = 100;
  for (let offset = 0; ; offset += limit) {
    const { data, error } = await supabase.storage.from(REFERENCE_BUCKET).list('', {
      limit,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw error;
    const page = data ?? [];
    files.push(...page.filter((file) => /\.(png|jpe?g|webp)$/i.test(file.name)).map((file) => file.name));
    if (page.length < limit) break;
  }
  return buildReferenceUrlByCodeMap(files);
}

export function applyDefaultReferenceImages(
  cardList: PokemonCardItem[],
  refMap: Map<string, string> = buildReferenceUrlByCodeMap()
): PokemonCardItem[] {
  const publicRoot = getPublicReferenceUrl('');
  return cardList.map((card) => {
    // A série /128, as Clássicas e as Promocionais MEP têm chaves independentes.
    // Energias e outras expansões continuam fora do mapeamento.
    if (card.setId !== '30th-celebration-ptbr') return card;
    const existing = card.referenceImageUrl;
    let rootFile = '';
    if (existing?.startsWith(publicRoot)) {
      rootFile = existing.slice(publicRoot.length).replace(/^\//, '').split('?')[0];
      try { rootFile = decodeURIComponent(rootFile); } catch { /* Mantém o nome original. */ }
    }
    const usesRootReference = Boolean(rootFile && referenceKey(rootFile));
    if (existing && !usesRootReference) return card; // Referência personalizada.
    const key = referenceKey(card.cardNumber);
    const matchedUrl = key ? refMap.get(key) : undefined;
    if (matchedUrl === existing) return card;
    return { ...card, referenceImageUrl: matchedUrl };
  });
}