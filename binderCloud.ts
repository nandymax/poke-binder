import { supabase } from './supabaseClient';
import { PokemonCardItem, SurpriseCardDraft } from './types';

const REFERENCE_BUCKET = 'card-references';

export interface CloudBinderCardRow {
  card_id: string;
  is_surprise: boolean;
  surprise_data:
    | (SurpriseCardDraft & {
        id?: string;
        setId?: string;
        albumSlot?: number;
        cardCode?: string;
        quantity?: number;
        owned?: boolean;
        referenceImageUrl?: string;
      })
    | null;
  captured_image_uri: string | null;
}

function dataUrlToUint8Array(dataUrl: string): {
  bytes: Uint8Array;
  mimeType: string;
  ext: string;
} {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Formato de imagem inválido para upload.');
  }

  const mimeType = match[1];
  const base64Data = match[2];
  const binaryString = atob(base64Data);
  const bytes = new Uint8Array(binaryString.length);

  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const ext = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('webp')
    ? 'webp'
    : 'jpg';

  return { bytes, mimeType, ext };
}

export async function uploadCardReferenceImage(params: {
  userId: string;
  cardId: string;
  imageDataUrl: string;
}): Promise<string> {
  const { userId, cardId, imageDataUrl } = params;
  const { bytes, mimeType, ext } = dataUrlToUint8Array(imageDataUrl);
  const filePath = `${userId}/${cardId}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(REFERENCE_BUCKET)
    .upload(filePath, bytes, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Falha no upload da referência: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(REFERENCE_BUCKET)
    .getPublicUrl(filePath);

  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function fetchUserBinderCards(
  userId: string
): Promise<CloudBinderCardRow[]> {
  const { data, error } = await supabase
    .from('user_binder_cards')
    .select('card_id, is_surprise, surprise_data, captured_image_uri')
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  return (data ?? []) as CloudBinderCardRow[];
}

export async function upsertCardInCloud(params: {
  userId: string;
  card: PokemonCardItem;
}): Promise<void> {
  const { userId, card } = params;
  const isSurprise = card.id.startsWith('surprise-');
  const referenceImageUrl = card.referenceImageUrl ?? null;

  const { error } = await supabase.from('user_binder_cards').upsert(
    {
      user_id: userId,
      card_id: card.id,
      is_surprise: isSurprise,
      surprise_data: isSurprise
        ? {
            id: card.id,
            setId: card.setId,
            albumSlot: card.albumSlot,
            cardCode: card.cardCode,
            cardNumber: card.cardNumber,
            namePt: card.namePt,
            nameEn: card.nameEn,
            priceUsd: card.priceUsd,
            owned: card.owned,
            quantity: card.quantity,
            imageUrl: card.imageUrl,
            ...(referenceImageUrl ? { referenceImageUrl } : {}),
          }
        : {
            owned: card.owned,
            quantity: card.quantity,
            ...(referenceImageUrl ? { referenceImageUrl } : {}),
          },
      captured_image_uri: card.imageUrl || null,
    },
    { onConflict: 'user_id,card_id' }
  );

  if (error) {
    throw error;
  }
}

export async function saveCardReferenceInCloud(params: {
  userId: string;
  card: PokemonCardItem;
  referenceImageDataUrl: string;
}): Promise<PokemonCardItem> {
  const { userId, card, referenceImageDataUrl } = params;

  const uploadedUrl = await uploadCardReferenceImage({
    userId,
    cardId: card.id,
    imageDataUrl: referenceImageDataUrl,
  });

  const updatedCard: PokemonCardItem = {
    ...card,
    referenceImageUrl: uploadedUrl,
  };

  await upsertCardInCloud({
    userId,
    card: updatedCard,
  });

  return updatedCard;
}

export async function deleteCardFromCloud(params: {
  userId: string;
  cardId: string;
}): Promise<void> {
  const { error } = await supabase
    .from('user_binder_cards')
    .delete()
    .eq('user_id', params.userId)
    .eq('card_id', params.cardId);

  if (error) {
    throw error;
  }
}