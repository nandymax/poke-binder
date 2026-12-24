import { pikachuAttacks } from './pikachuCards';
import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { PokemonCardItem, Language, Currency } from './types';

interface BinderGridProps {
  cards: PokemonCardItem[];
  page: number;
  language: Language;
  currency: Currency;
  usdToBrlRate: number;
  onToggleOwned: (id: string) => void;
  onUploadImage: (id: string, uri: string) => void;
  onSelectCard: (card: PokemonCardItem) => void;
}

export function BinderGrid({
  cards,
  page,
  language,
  currency,
  usdToBrlRate,
  onToggleOwned,
  onUploadImage,
  onSelectCard,
}: BinderGridProps) {
  const ordered = [...cards].sort((a, b) => a.albumSlot - b.albumSlot);
  const pageCards = ordered.slice(page * 9, page * 9 + 9);

  const formatPrice = (priceUsd: number) => {
    if (currency === 'BRL') {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }).format(priceUsd * usdToBrlRate);
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(priceUsd);
  };

  const handlePickImageWeb = (cardId: string) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onUploadImage(cardId, reader.result);
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  return (
    <View style={styles.grid}>
      {pageCards.map((card) => {
        const labelMark = card.owned
          ? language === 'pt'
            ? '✓ Tenho'
            : '✓ Owned'
          : language === 'pt'
          ? '+ Marcar'
          : '+ Mark';

        const labelPhoto = language === 'pt' ? 'Foto' : 'Photo';

        return (
          <View
            key={card.id}
            style={[styles.slot, card.owned ? styles.slotOwned : styles.slotMissing]}
          >
            {/* Área clicável para abrir o Modal de Detalhes */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onSelectCard(card)}
            >
              <View style={styles.topRow}>
                <Text style={styles.slotNumber}>#{card.albumSlot}</Text>
                {card.owned && card.quantity > 1 && (
                  <Text style={styles.qtyBadge}>x{card.quantity}</Text>
                )}
              </View>

              <Image
                source={{ uri: card.imageUrl }}
                style={[
                  styles.cardImage,
                  card.owned ? styles.cardImageOwned : styles.cardImageMissing,
                ]}
                resizeMode="contain"
              />

              <Text style={styles.cardName} numberOfLines={1}>
                {language === 'pt' ? card.namePt : card.nameEn}
              </Text>

              <Text style={styles.cardNumber}>{card.cardNumber}</Text>
              {pikachuAttacks(card).length > 0 && <Text style={styles.cardNumber} numberOfLines={2}>{pikachuAttacks(card)[0]}</Text>}
              <Text style={styles.price}>{formatPrice(card.priceUsd)}</Text>
            </TouchableOpacity>

            {/* Botões de ação rápida */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[
                  styles.markBtn,
                  card.owned ? styles.markBtnOwned : styles.markBtnMissing,
                ]}
                onPress={() => onToggleOwned(card.id)}
              >
                <Text
                  style={[
                    styles.markBtnText,
                    card.owned ? styles.markBtnTextOwned : styles.markBtnTextMissing,
                  ]}
                >
                  {labelMark}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.photoBtn}
                onPress={() => handlePickImageWeb(card.id)}
              >
                <Text style={styles.photoBtnText}>{labelPhoto}</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  slot: {
    width: '31%',
    borderRadius: 8,
    padding: 7,
    minHeight: 174,
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  slotOwned: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  slotMissing: {
    backgroundColor: '#F3F4F6',
    borderColor: '#D1D5DB',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotNumber: { fontWeight: 'bold', fontSize: 11, color: '#111827' },
  qtyBadge: {
    fontSize: 10,
    fontWeight: 'bold',
    backgroundColor: '#D1FAE5',
    color: '#065F46',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  cardImage: {
    width: '100%',
    height: 76,
    borderRadius: 6,
    marginVertical: 4,
  },
  cardImageOwned: {
    opacity: 1,
  },
  cardImageMissing: {
    opacity: 0.3,
  },
  cardName: { fontSize: 11, fontWeight: '600', color: '#1F2937' },
  cardNumber: { fontSize: 10, color: '#6B7280' },
  price: { fontSize: 11, fontWeight: 'bold', color: '#0F766E' },
  actionsRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
  },
  markBtn: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 6,
    alignItems: 'center',
  },
  photoBtn: {
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRadius: 6,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markBtnOwned: {
    backgroundColor: '#059669',
  },
  markBtnMissing: {
    backgroundColor: '#E5E7EB',
  },
  markBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  photoBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  markBtnTextOwned: {
    color: '#FFFFFF',
  },
  markBtnTextMissing: {
    color: '#1F2937',
  },
});