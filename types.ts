export type Language = 'pt' | 'en';
export type Currency = 'BRL' | 'USD';

export interface CardSet {
  id: string;
  namePt: string;
  nameEn: string;
}

export interface PokemonCardItem {
  id: string;
  setId: string;
  albumSlot: number;          // Posição no fichário (1, 2, 3...)
  cardCode: string;           // Código na lista oficial (ex: "001", "158", "C 4")
  cardNumber: string;         // Numeração formatada (ex: "001/158" ou "C 4")
  namePt: string;
  nameEn: string;
  imageUrl: string;
  referenceImageUrl?: string; // Imagem de referência para comparação visual na câmera
  priceUsd: number;
  owned: boolean;
  quantity: number;
}

export interface SurpriseCardDraft {
  namePt: string;
  nameEn: string;
  cardNumber: string;
  priceUsd: number;
  imageUrl?: string;
  referenceImageUrl?: string;
}

// Resultado explícito do salvamento, compartilhado por scanner e booster.
export interface CardSaveResult {
  local: boolean;
  cloud: boolean;
  error?: string;
}