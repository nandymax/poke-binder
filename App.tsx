import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Platform,
} from 'react-native';
import { Currency, Language, PokemonCardItem } from './types';
import { CARD_SETS, INITIAL_CARDS } from './mockCards';
import { BinderGrid } from './BinderGrid';
import { RecordBinderModal, SurpriseCardDraft } from './RecordBinderModal';

const STORAGE_KEY_CARDS = '@poke_binder_cards_v1';
const STORAGE_KEY_SET = '@poke_binder_set_v1';
const STORAGE_KEY_LANG = '@poke_binder_lang_v1';
const STORAGE_KEY_CURR = '@poke_binder_curr_v1';
const DEFAULT_USD_TO_BRL = 5.6;

const readStorage = (key: string): string | null => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string): void => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignora erro de quota ou bloqueio de armazenamento
  }
};

export default function App() {
  const [cards, setCards] = useState<PokemonCardItem[]>(() => {
    const saved = readStorage(STORAGE_KEY_CARDS);
    if (!saved) return INITIAL_CARDS;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_CARDS;
    } catch {
      return INITIAL_CARDS;
    }
  });

  const [selectedSetId, setSelectedSetId] = useState<string>(() => {
    return readStorage(STORAGE_KEY_SET) || CARD_SETS[0]?.id || 'celebracoes-30';
  });

  const [language, setLanguage] = useState<Language>(() => {
    const saved = readStorage(STORAGE_KEY_LANG);
    return saved === 'en' ? 'en' : 'pt';
  });

  const [currency, setCurrency] = useState<Currency>(() => {
    const saved = readStorage(STORAGE_KEY_CURR);
    return saved === 'USD' ? 'USD' : 'BRL';
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);

  useEffect(() => {
    writeStorage(STORAGE_KEY_CARDS, JSON.stringify(cards));
  }, [cards]);

  useEffect(() => {
    writeStorage(STORAGE_KEY_SET, selectedSetId);
  }, [selectedSetId]);

  useEffect(() => {
    writeStorage(STORAGE_KEY_LANG, language);
  }, [language]);

  useEffect(() => {
    writeStorage(STORAGE_KEY_CURR, currency);
  }, [currency]);

  const currentSet = useMemo(
    () => CARD_SETS.find((s) => s.id === selectedSetId) ?? CARD_SETS[0],
    [selectedSetId]
  );

  const setCards = useMemo(() => {
    if (!currentSet) return cards;
    return cards.filter((c) => c.setId === currentSet.id);
  }, [cards, currentSet]);

  const filteredSetCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return setCards;
    return setCards.filter(
      (c) =>
        c.namePt.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.cardNumber.toLowerCase().includes(q) ||
        String(c.albumSlot) === q
    );
  }, [setCards, searchQuery]);

  const ownedCount = useMemo(
    () => setCards.filter((c) => c.owned).length,
    [setCards]
  );

  const handleToggleOwned = (cardId: string) => {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        const nextOwned = !card.owned;
        return {
          ...card,
          owned: nextOwned,
          quantity: nextOwned ? Math.max(1, card.quantity ?? 1) : 0,
        };
      })
    );
  };

  const handleSaveRecordedCard = (cardId: string, capturedImageUri?: string) => {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        return {
          ...card,
          owned: true,
          quantity: Math.max(1, (card.quantity ?? 0) + 1),
          imageUrl: capturedImageUri || card.imageUrl,
        };
      })
    );
  };

  const handleAddSurpriseCard = (draft: SurpriseCardDraft) => {
    const targetSetId = currentSet?.id ?? selectedSetId;
    setCards((prev) => {
      const cardsInSet = prev.filter((c) => c.setId === targetSetId);
      const maxSlot = cardsInSet.reduce(
        (max, item) => Math.max(max, item.albumSlot),
        0
      );

      const newSurpriseCard: PokemonCardItem = {
        id: `surprise-${targetSetId}-${Date.now()}`,
        setId: targetSetId,
        albumSlot: maxSlot + 1,
        cardCode: draft.cardNumber,
        cardNumber: draft.cardNumber,
        namePt: draft.namePt,
        nameEn: draft.nameEn,
        priceUsd: draft.priceUsd,
        owned: true,
        quantity: 1,
        imageUrl: draft.imageUrl ?? '',
      };

      return [...prev, newSurpriseCard];
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerBanner}>
          <Image
            source={require('./poke-binder-header.jpeg')}
            style={styles.headerImage}
            resizeMode="cover"
          />
        </View>

        <View style={styles.setSelector}>
          <Text style={styles.sectionLabel}>
            {language === 'pt' ? 'COLEÇÃO SELECIONADA' : 'SELECTED SET'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.setRow}>
              {CARD_SETS.map((setItem) => {
                const active = setItem.id === currentSet?.id;
                return (
                  <TouchableOpacity
                    key={setItem.id}
                    style={[styles.setChip, active && styles.setChipActive]}
                    onPress={() => setSelectedSetId(setItem.id)}
                  >
                    <Text
                      style={[
                        styles.setChipText,
                        active && styles.setChipTextActive,
                      ]}
                    >
                      {language === 'pt' ? setItem.namePt : setItem.nameEn}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={
            language === 'pt'
              ? 'Buscar por nome ou número (ex: Pikachu, 021, 080/084)...'
              : 'Search by name or number (e.g. Pikachu, 021, 080/084)...'
          }
          placeholderTextColor="#94A3B8"
        />

        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[styles.modeBtn, currency === 'BRL' && styles.modeBtnActive]}
            onPress={() => {
              setLanguage('pt');
              setCurrency('BRL');
            }}
          >
            <Text style={styles.modeBtnText}>PT-BR (R$)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeBtn, currency === 'USD' && styles.modeBtnActive]}
            onPress={() => {
              setLanguage('en');
              setCurrency('USD');
            }}
          >
            <Text style={styles.modeBtnText}>EN-US ($)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.recordTriggerBtn}
            onPress={() => setIsRecordModalOpen(true)}
          >
            <Text style={styles.modeBtnText}>
              ● {language === 'pt' ? 'Gravar Carta' : 'Record Card'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.progressText}>
          {language === 'pt'
            ? `Obtidas: ${ownedCount}/${setCards.length}`
            : `Collected: ${ownedCount}/${setCards.length}`}
        </Text>

        <BinderGrid
          cards={filteredSetCards}
          language={language}
          currency={currency}
          usdToBrlRate={DEFAULT_USD_TO_BRL}
          onToggleOwned={handleToggleOwned}
          onUpdateCardPhoto={handleSaveRecordedCard}
        />
      </ScrollView>

      <RecordBinderModal
        visible={isRecordModalOpen}
        cards={cards}
        currentSetId={currentSet?.id ?? selectedSetId}
        language={language}
        currency={currency}
        usdToBrlRate={DEFAULT_USD_TO_BRL}
        onClose={() => setIsRecordModalOpen(false)}
        onSaveCardToAlbum={handleSaveRecordedCard}
        onAddSurpriseCardToAlbum={handleAddSurpriseCard}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B14',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  headerBanner: {
    width: '100%',
    height: 110,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  setSelector: {
    marginBottom: 12,
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  setRow: {
    flexDirection: 'row',
    gap: 8,
  },
  setChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  setChipActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#3B82F6',
  },
  setChipText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  setChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  searchInput: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 13,
    marginBottom: 12,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  modeBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  modeBtnActive: {
    backgroundColor: '#2563EB',
  },
  recordTriggerBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  modeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  progressText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 12,
  },
});