import { supabase } from './supabaseClient';
import { PokemonCardItem, SurpriseCardDraft } from './types';

export interface CloudBinderCardRow {
  card_id: string;
  is_surprise: boolean;
  surprise_data: (SurpriseCardDraft & {
    id?: string;
    setId?: string;
    albumSlot?: number;
    cardCode?: string;
    quantity?: number;
    owned?: boolean;
  }) | null;
  captured_image_uri: string | null;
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
          }
        : {
            owned: card.owned,
            quantity: card.quantity,
          },
      captured_image_uri: card.imageUrl || null,
    },
    { onConflict: 'user_id,card_id' }
  );

  if (error) {
    throw error;
  }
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