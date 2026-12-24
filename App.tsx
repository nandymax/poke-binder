import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AuthScreen, AuthUser } from './AuthScreen';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  FlatList,
  Image,
  StyleSheet,
  Platform,
} from 'react-native';
import { supabase } from './supabaseClient';
import {
  deleteCardFromCloud,
  fetchUserBinderCards,
  saveCardReferenceInCloud,
  upsertCardInCloud,
  upsertCardsInCloud,
} from './binderCloud';
import {
  applyDefaultReferenceImages,
  buildReferenceUrlByCodeMap,
  loadReferenceUrlMap,
} from './cardReferences';
import { BRL_RATE, CARD_SETS, INITIAL_CARDS } from './mockCards';
import { BinderGrid } from './BinderGrid';
import { cardDisplayName, pikachuAttacks, normalizeCardText } from './pikachuCards';
import { RecordBinderModal } from './RecordBinderModal';
import { CardCameraScanner } from './CardCameraScanner';
import { CardSaveResult, Currency, Language, PokemonCardItem, SurpriseCardDraft } from './types';

const SESSION_KEY = 'poke_binder_active_user_v1';
const STORAGE_KEY_PREFIX = 'pokemon_30y_tracker_cards_v1';
const DEFAULT_USD_TO_BRL = BRL_RATE;
const ACTIVE_CARD_IDS = new Set(INITIAL_CARDS.map((card) => card.id));
const isActiveCard = (card: PokemonCardItem) => ACTIVE_CARD_IDS.has(card.id);
const DEFAULT_REF_MAP = buildReferenceUrlByCodeMap();
const CATALOG_WITH_REFS = applyDefaultReferenceImages(
  INITIAL_CARDS,
  DEFAULT_REF_MAP
);

const getStorageKeyForUser = (userId: string) => `${STORAGE_KEY_PREFIX}_${userId}`;

const writeLocalCache = (userId: string, list: PokemonCardItem[]): boolean => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(getStorageKeyForUser(userId), JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};

const loadLocalCardsForUser = (userId: string): PokemonCardItem[] => {
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.localStorage
  ) {
    try {
      const userKey = getStorageKeyForUser(userId);
      const saved =
        window.localStorage.getItem(userKey) ??
        window.localStorage.getItem(STORAGE_KEY_PREFIX);

      if (saved) {
        const parsed: PokemonCardItem[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const savedMap = new Map(parsed.map((item) => [item.id, item]));
          const mergedCatalog = CATALOG_WITH_REFS.map((card) => {
            const localItem = savedMap.get(card.id);
            if (!localItem) return card;
            return {
              ...card,
              owned: localItem.owned,
              quantity: localItem.quantity,
              imageUrl: localItem.imageUrl || card.imageUrl,
              referenceImageUrl:
                localItem.referenceImageUrl || card.referenceImageUrl,
            };
          });
          const customSurpriseCards = applyDefaultReferenceImages(
            parsed.filter(
              (item) => !CATALOG_WITH_REFS.some((base) => base.id === item.id)
            ),
            DEFAULT_REF_MAP
          );
          return applyDefaultReferenceImages([...mergedCatalog, ...customSurpriseCards], DEFAULT_REF_MAP);
        }
      }
    } catch {
      // Fallback para catálogo inicial com referências
    }
  }
  return CATALOG_WITH_REFS;
};

const getSetBackgroundStyle = (setId: string) => {
  if (setId === 'scarlet-violet-151') {
    return {
      backgroundColor: '#1E1B4B',
      ...(Platform.OS === 'web'
        ? ({
            backgroundImage:
              'linear-gradient(160deg, #1E1B4B 0%, #312E81 55%, #4C1D95 100%)',
          } as any)
        : {}),
    };
  }

  return {
    backgroundColor: '#0F172A',
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(160deg, #0F172A 0%, #1E3A8A 58%, #3B280C 100%)',
        } as any)
      : {}),
  };
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const [cards, setCardsState] = useState<PokemonCardItem[]>(() => {
    if (typeof window === 'undefined') return CATALOG_WITH_REFS;
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      const parsedUser = raw ? (JSON.parse(raw) as AuthUser) : null;
      if (parsedUser?.id) {
        return loadLocalCardsForUser(parsedUser.id);
      }
    } catch {
      // Fallback para catálogo inicial
    }
    return CATALOG_WITH_REFS;
  });

  // O scanner chama callbacks assíncronos durante o vídeo. A referência
  // síncrona impede que duas detecções salvem a partir de uma lista antiga.
  const cardsRef = useRef(cards);
  const setCards = (next: PokemonCardItem[] | ((previous: PokemonCardItem[]) => PokemonCardItem[])) => {
    const list = typeof next === 'function' ? next(cardsRef.current) : next;
    cardsRef.current = list;
    setCardsState(list);
  };
  const changedSinceSyncRef = useRef(new Map<string, number>());
  const revisionRef = useRef(0);
  const syncIdRef = useRef(0);
  const currentUserIdRef = useRef(currentUser?.id);
  const referenceMapRef = useRef(DEFAULT_REF_MAP);
  const cloudQueueRef = useRef(new Map<string, Promise<void>>());

  const [selectedSetId, setSelectedSetId] = useState<string>(CARD_SETS[0].id);
  const [isSetPickerOpen, setIsSetPickerOpen] = useState<boolean>(false);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState<boolean>(false);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState<boolean>(false);
  const [isSavingReference, setIsSavingReference] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [language, setLanguage] = useState<Language>('pt');
  const [currency, setCurrency] = useState<Currency>('BRL');
  const [page, setPage] = useState<number>(0);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(true);

  const usdToBrlRate = DEFAULT_USD_TO_BRL;

  const syncCardsFromCloud = async (userId: string) => {
    const syncId = ++syncIdRef.current;
    setIsSyncing(true);
    const revisionAtStart = revisionRef.current;
    const localCards = applyDefaultReferenceImages(loadLocalCardsForUser(userId), referenceMapRef.current);
    setCards(localCards);

    try {
      const rows = await fetchUserBinderCards(userId);
      if (syncId !== syncIdRef.current || currentUserIdRef.current !== userId) return;
      if (!rows || rows.length === 0) {
        return;
      }

      const rowMap = new Map(rows.map((r) => [r.card_id, r]));
      const localMap = new Map(localCards.map((c) => [c.id, c]));

      const mergedCatalog = CATALOG_WITH_REFS.map((baseCard) => {
        const cloudRow = rowMap.get(baseCard.id);
        const localItem = localMap.get(baseCard.id);
        const fallbackReference =
          localItem?.referenceImageUrl || baseCard.referenceImageUrl;

        if (!cloudRow) {
          return {
            ...baseCard,
            owned: localItem?.owned ?? baseCard.owned,
            quantity: localItem?.quantity ?? baseCard.quantity,
            imageUrl: localItem?.imageUrl || baseCard.imageUrl,
            referenceImageUrl: fallbackReference,
          };
        }

        const meta = cloudRow.surprise_data;
        const owned = typeof meta?.owned === 'boolean' ? meta.owned : true;
        const quantity =
          typeof meta?.quantity === 'number'
            ? meta.quantity
            : owned
            ? Math.max(1, baseCard.quantity)
            : 0;

        return {
          ...baseCard,
          owned,
          quantity,
          imageUrl: cloudRow.captured_image_uri || baseCard.imageUrl,
          referenceImageUrl: meta?.referenceImageUrl || fallbackReference,
        };
      });

      const surpriseList: PokemonCardItem[] = rows
        .filter((r) => r.is_surprise && r.surprise_data)
        .map((r, idx) => {
          const d = r.surprise_data!;
          const cardId = d.id || r.card_id;
          const localSurprise = localMap.get(cardId);
          return {
            id: cardId,
            setId: d.setId || CARD_SETS[0].id,
            albumSlot: d.albumSlot || 900 + idx + 1,
            cardCode: d.cardCode || d.cardNumber || 'SURPRESA',
            cardNumber: d.cardNumber || 'SURPRESA',
            namePt: d.namePt || 'Carta Surpresa',
            nameEn: d.nameEn || d.namePt || 'Surprise Card',
            priceUsd: typeof d.priceUsd === 'number' ? d.priceUsd : 0,
            owned: typeof d.owned === 'boolean' ? d.owned : true,
            quantity: typeof d.quantity === 'number' ? d.quantity : 1,
            imageUrl: r.captured_image_uri || d.imageUrl || '',
            referenceImageUrl:
              d.referenceImageUrl || localSurprise?.referenceImageUrl || '',
          };
        });

      const merged = new Map([...mergedCatalog, ...surpriseList].map((card) => [card.id, card]));
      for (const card of cardsRef.current) {
        if (!merged.has(card.id) ||
            (changedSinceSyncRef.current.get(card.id) ?? 0) > revisionAtStart) {
          merged.set(card.id, card);
        }
      }
      const finalCards = applyDefaultReferenceImages([...merged.values()], referenceMapRef.current);
      setCards(finalCards);
      writeLocalCache(userId, finalCards);
      setCloudNotice(null);
    } catch (err: any) {
      if (syncId === syncIdRef.current) setCloudNotice(err?.message || 'Falha ao sincronizar com o Supabase.');
    } finally {
      if (syncId === syncIdRef.current) setIsSyncing(false);
    }
  };

  useEffect(() => {
    let active = true;

    const bootAuth = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data.session?.user;
        if (active && sessionUser) {
          const mapped: AuthUser = {
            id: sessionUser.id,
            name:
              (sessionUser.user_metadata?.name as string | undefined) ||
              sessionUser.email?.split('@')[0] ||
              'Colecionador',
            email: sessionUser.email || '',
            provider: 'local',
          };
          currentUserIdRef.current = mapped.id;
          setCurrentUser(mapped);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(SESSION_KEY, JSON.stringify(mapped));
          }
          await syncCardsFromCloud(mapped.id);
        } else if (active) {
          setIsSyncing(false);
        }
      } catch {
        if (active) setIsSyncing(false);
      }
    };

    void bootAuth();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        if (!session?.user) {
          currentUserIdRef.current = undefined;
          syncIdRef.current += 1;
          changedSinceSyncRef.current.clear();
          setCurrentUser(null);
          setCards(CATALOG_WITH_REFS);
          if (typeof window !== 'undefined') {
            window.localStorage.removeItem(SESSION_KEY);
          }
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!currentUser?.id) return;
    let cancelled = false;
    const userId = currentUser.id;
    void loadReferenceUrlMap().then((map) => {
      if (cancelled || currentUserIdRef.current !== userId) return;
      if (map.size === 0) return; // LIST may be hidden by bucket policy; preserve fallback.
      referenceMapRef.current = map;
      setCards((previous) => applyDefaultReferenceImages(previous, map));
    }).catch(() => {
      // A raiz pública pode permitir leitura de arquivos sem permitir LIST.
      // Mantém as URLs conhecidas para o reconhecimento continuar funcionando.
    });
    return () => { cancelled = true; };
  }, [currentUser?.id, isCameraScannerOpen]);

  const persistCardChange = async (
    updatedCard: PokemonCardItem,
    nextFullList: PokemonCardItem[]
  ): Promise<CardSaveResult> => {
    const userId = currentUserIdRef.current;
    if (!userId) {
      const error = 'Sessão não autenticada. Entre novamente para salvar a carta.';
      setCloudNotice(error);
      return { local: false, cloud: false, error };
    }
    changedSinceSyncRef.current.set(updatedCard.id, ++revisionRef.current);
    const local = writeLocalCache(userId, nextFullList);
    // Evita que duas cópias da mesma carta gravem a quantidade fora de ordem.
    const queueKey = `${userId}:${updatedCard.id}`;
    const previous = cloudQueueRef.current.get(queueKey) ?? Promise.resolve();
    const pending = previous.catch(() => {}).then(async () => {
      if (updatedCard.quantity <= 0 && !updatedCard.owned && !updatedCard.referenceImageUrl) {
        await deleteCardFromCloud({ userId, cardId: updatedCard.id });
      } else {
        await upsertCardInCloud({ userId, card: updatedCard });
      }
    });
    cloudQueueRef.current.set(queueKey, pending);
    try {
      await pending;
      return { local, cloud: true };
    } catch (err: any) {
      const details = err?.message || 'Erro ao salvar carta no Supabase.';
      const error = local ? `Salva no dispositivo, mas não no Supabase: ${details}` : `Não foi possível persistir a carta: ${details}`;
      if (currentUserIdRef.current === userId) setCloudNotice(error);
      return { local, cloud: false, error };
    } finally {
      if (cloudQueueRef.current.get(queueKey) === pending) cloudQueueRef.current.delete(queueKey);
    }
  };

  const currentSet = useMemo(
    () => CARD_SETS.find((s) => s.id === selectedSetId) ?? CARD_SETS[0],
    [selectedSetId]
  );

  const setBgStyle = useMemo(
    () => getSetBackgroundStyle(currentSet.id),
    [currentSet.id]
  );

  const activeCards = useMemo(() => cards.filter(isActiveCard), [cards]);

  const baseSetCards = useMemo(
    () => activeCards.filter((c) => c.setId === currentSet.id),
    [activeCards, currentSet.id]
  );

  const filteredSetCards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return baseSetCards;

    return baseSetCards.filter((card) => {
      const nameMatch =
        card.namePt.toLowerCase().includes(query) ||
        card.nameEn.toLowerCase().includes(query) ||
        pikachuAttacks(card).some(attack => normalizeCardText(attack).includes(normalizeCardText(query)));
      const codeMatch =
        card.cardCode.toLowerCase().includes(query) ||
        card.cardNumber.toLowerCase().includes(query) ||
        String(card.albumSlot) === query;

      return nameMatch || codeMatch;
    });
  }, [baseSetCards, searchQuery]);

  const activeModalCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) ?? null,
    [cards, selectedCardId]
  );

  const totalPages = Math.max(1, Math.ceil(filteredSetCards.length / 9));

  const ownedCount = useMemo(
    () => baseSetCards.filter((c) => c.owned).length,
    [baseSetCards]
  );

  const ownedValueUsd = useMemo(
    () =>
      baseSetCards
        .filter((c) => c.owned)
        .reduce(
          (sum, item) => sum + item.priceUsd * Math.max(1, item.quantity),
          0
        ),
    [baseSetCards]
  );

  const formatMoney = (amountUsd: number) => {
    if (currency === 'BRL') {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }).format(amountUsd * usdToBrlRate);
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amountUsd);
  };

  const handleSelectSet = (setId: string) => {
    setSelectedSetId(setId);
    setPage(0);
    setIsSetPickerOpen(false);
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    setPage(0);
  };

  const handleToggleOwned = (id: string) => {
    let changed: PokemonCardItem | null = null;
    const nextList = cardsRef.current.map((item) => {
      if (item.id !== id) return item;
      const nextOwned = !item.owned;
      changed = {
        ...item,
        owned: nextOwned,
        quantity: nextOwned ? Math.max(1, item.quantity) : 0,
      };
      return changed;
    });

    setCards(nextList);
    if (changed) {
      persistCardChange(changed, nextList);
    }
  };

  const handleChangeQuantity = (id: string, delta: number) => {
    let changed: PokemonCardItem | null = null;
    const nextList = cardsRef.current.map((item) => {
      if (item.id !== id) return item;
      const nextQty = Math.max(0, item.quantity + delta);
      changed = {
        ...item,
        owned: nextQty > 0,
        quantity: nextQty,
      };
      return changed;
    });

    setCards(nextList);
    if (changed) {
      persistCardChange(changed, nextList);
    }
  };

  const handleUploadCardImage = (id: string, newUri: string) => {
    let changed: PokemonCardItem | null = null;
    const nextList = cardsRef.current.map((item) => {
      if (item.id !== id) return item;
      changed = {
        ...item,
        imageUrl: newUri,
        referenceImageUrl: newUri.startsWith('data:image/')
          ? newUri
          : item.referenceImageUrl || newUri,
        owned: true,
        quantity: Math.max(1, item.quantity),
      };
      return changed;
    });

    setCards(nextList);
    if (changed) {
      persistCardChange(changed, nextList);
    }
  };

  const handleSaveReferenceForCard = (card: PokemonCardItem, dataUrl: string) => {
    if (!currentUser) {
      const nextList = cardsRef.current.map((item) =>
        item.id === card.id ? { ...item, referenceImageUrl: dataUrl } : item
      );
      setCards(nextList);
      return;
    }

    setIsSavingReference(true);
    setCloudNotice(null);

    void saveCardReferenceInCloud({
      userId: currentUser.id,
      card,
      referenceImageDataUrl: dataUrl,
    })
      .then((updatedCard) => {
        setCards((prev) => {
          const nextList = prev.map((item) =>
            item.id === updatedCard.id
              ? {
                  ...item,
                  referenceImageUrl: updatedCard.referenceImageUrl,
                }
              : item
          );
          writeLocalCache(currentUser.id, nextList);
          return nextList;
        });
      })
      .catch((err: any) => {
        setCloudNotice(
          err?.message || 'Erro ao salvar imagem de referência no Supabase.'
        );
      })
      .finally(() => {
        setIsSavingReference(false);
      });
  };

  const handlePickReferenceImageWeb = (card: PokemonCardItem) => {
    if (
      Platform.OS !== 'web' ||
      typeof document === 'undefined' ||
      isSavingReference
    ) {
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          handleSaveReferenceForCard(card, reader.result);
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleSaveRecordedCard = async (cardId: string, capturedImageUri?: string): Promise<CardSaveResult> => {
    const current = cardsRef.current;
    const card = current.find((item) => item.id === cardId && isActiveCard(item));
    if (!card) {
      const error = 'Carta não encontrada na coleção ativa.';
      setCloudNotice(error);
      return { local: false, cloud: false, error };
    }
    const changed: PokemonCardItem = {
      ...card,
      owned: true,
      quantity: Math.max(1, card.quantity + 1),
      imageUrl: capturedImageUri || card.imageUrl,
    };
    const nextList = current.map((item) => item.id === cardId ? changed : item);
    setCards(nextList);
    return persistCardChange(changed, nextList);
  };

  const handleCameraCardMatched = async (
    matchedCard: PokemonCardItem,
    capturedDataUrl: string,
    keepScannerOpen = false
  ): Promise<CardSaveResult> => {
    const saving = handleSaveRecordedCard(matchedCard.id, capturedDataUrl);
    setSelectedSetId(matchedCard.setId);
    setSearchQuery('');
    const inSet = cardsRef.current.filter((item) => item.setId === matchedCard.setId && isActiveCard(item))
      .sort((a, b) => a.albumSlot - b.albumSlot);
    const index = inSet.findIndex((item) => item.id === matchedCard.id);
    setPage(index >= 0 ? Math.floor(index / 9) : 0);
    if (!keepScannerOpen) {
      setSelectedCardId(matchedCard.id);
      setIsCameraScannerOpen(false);
    }
    return saving;
  };

  const handleCorrectBoosterCard = async (oldId: string, replacementId: string | null): Promise<CardSaveResult> => {
    const userId = currentUserIdRef.current;
    if (!userId || isSyncing) return { local: false, cloud: false, error: 'Aguarde a sincronização do álbum e tente novamente.' };
    if (oldId === replacementId) return { local: true, cloud: true };
    const keys = [oldId, ...(replacementId ? [replacementId] : [])].map(id => `${userId}:${id}`);
    // A correção aguarda salvamentos anteriores das duas cartas.
    const previous = Promise.all(keys.map(key => (cloudQueueRef.current.get(key) ?? Promise.resolve()).catch(() => {})));
    let result: CardSaveResult = { local: false, cloud: false };
    const pending = previous.then(async () => {
      if (currentUserIdRef.current !== userId) throw new Error('Sessão alterada.');
      const old = cardsRef.current.find(c => c.id === oldId && isActiveCard(c));
      const replacement = replacementId ? cardsRef.current.find(c => c.id === replacementId && isActiveCard(c)) : null;
      if (!old || old.quantity < 1) throw new Error('A carta original já não tem cópias no álbum. Use a opção de corrigir somente o histórico.');
      if (replacementId && !replacement) throw new Error('Carta de substituição não encontrada.');
      const quantity = old.quantity - 1;
      const originalArt = old.referenceImageUrl || CATALOG_WITH_REFS.find(c => c.id === old.id)?.imageUrl || old.imageUrl;
      const changes = [{ ...old, quantity, owned: quantity > 0, imageUrl: originalArt }];
      if (replacement) changes.push({ ...replacement, quantity: replacement.quantity + 1, owned: true, imageUrl: replacement.owned ? replacement.imageUrl : replacement.referenceImageUrl || replacement.imageUrl });
      // Primeiro a atualização indivisível no servidor. Em falha, nenhuma edição do histórico é aplicada.
      await upsertCardsInCloud({ userId, cards: changes });
      if (currentUserIdRef.current !== userId) return;
      const updates = new Map(changes.map(c => [c.id, c]));
      const nextList = cardsRef.current.map(c => updates.get(c.id) ?? c);
      changes.forEach(c => changedSinceSyncRef.current.set(c.id, ++revisionRef.current));
      setCards(nextList);
      const local = writeLocalCache(userId, nextList);
      result = { cloud: true, local };
      setCloudNotice(null);
    });
    keys.forEach(key => cloudQueueRef.current.set(key, pending));
    try { await pending; return result; }
    catch (err: any) {
      return { local: false, cloud: false, error: err?.message || 'Não foi possível corrigir o álbum no Supabase.' };
    } finally {
      keys.forEach(key => { if (cloudQueueRef.current.get(key) === pending) cloudQueueRef.current.delete(key); });
    }
  };

  const handleAddSurpriseCard = (draft: SurpriseCardDraft) => {
    const targetSetId = currentSet?.id ?? selectedSetId;
    const cardsInSet = cards.filter((c) => c.setId === targetSetId);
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
      referenceImageUrl: draft.imageUrl ?? '',
    };

    const nextList = [...cardsRef.current, newSurpriseCard];
    setCards(nextList);
    persistCardChange(newSurpriseCard, nextList);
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
          handleUploadCardImage(cardId, reader.result);
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const toggleLangAndCurrency = (lang: Language) => {
    setLanguage(lang);
    setCurrency(lang === 'pt' ? 'BRL' : 'USD');
  };

  const handleAuthenticated = (user: AuthUser) => {
    currentUserIdRef.current = user.id;
    changedSinceSyncRef.current.clear();
    setCurrentUser(user);
    setPage(0);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    }
    void syncCardsFromCloud(user.id);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut().catch(() => {});
    currentUserIdRef.current = undefined;
    syncIdRef.current += 1;
    changedSinceSyncRef.current.clear();
    setCurrentUser(null);
    setCards(CATALOG_WITH_REFS);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(SESSION_KEY);
    }
  };

  if (!currentUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const setTitle = language === 'pt' ? currentSet.namePt : currentSet.nameEn;

  return (
    <SafeAreaView style={[styles.container, setBgStyle]}>
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { flexGrow: 1 }]}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.sessionBar}>
          <Text style={styles.sessionText} numberOfLines={1}>
            {currentUser.name}
          </Text>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutBtnText}>
              {language === 'pt' ? 'Sair' : 'Logout'}
            </Text>
          </TouchableOpacity>
        </View>

        {cloudNotice && (
          <View style={styles.cloudNoticeBox}>
            <Text style={styles.cloudNoticeText}>{cloudNotice}</Text>
          </View>
        )}

        <View style={styles.headerLogoContainer}>
          <Image
            source={require('./assets/poke-binder-header.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
        </View>

        <TouchableOpacity
          style={styles.dropdownTrigger}
          activeOpacity={0.8}
          onPress={() => setIsSetPickerOpen(true)}
        >
          <View>
            <Text style={styles.dropdownLabel}>
              {language === 'pt' ? 'Coleção selecionada' : 'Selected set'}
            </Text>
            <Text style={styles.dropdownValue}>{setTitle}</Text>
          </View>
          <Text style={styles.dropdownArrow}>▾</Text>
        </TouchableOpacity>

        <View style={styles.searchBox}>
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={handleSearchChange}
            placeholder={
              language === 'pt'
                ? 'Buscar por nome ou número (ex: Pikachu, 021, C 4)...'
                : 'Search by name or number (e.g. Pikachu, 021, C 4)...'
            }
            placeholderTextColor="#6B7280"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => handleSearchChange('')}
            >
              <Text style={styles.clearBtnText}>×</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.btn}
            onPress={() => toggleLangAndCurrency('pt')}
          >
            <Text style={styles.btnText}>PT-BR (R$)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btn}
            onPress={() => toggleLangAndCurrency('en')}
          >
            <Text style={styles.btnText}>EN-US ($)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, { backgroundColor: '#059669' }]}
            disabled={isSyncing}
            onPress={() => setIsCameraScannerOpen(true)}
          >
            <Text style={styles.btnText}>
              {isSyncing ? (language === 'pt' ? 'Sincronizando álbum...' : 'Syncing binder...') : (language === 'pt' ? 'Gravar e Escanear' : 'Scan Card')}
            </Text>
          </TouchableOpacity>

         
        </View>

        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            {language === 'pt' ? 'Obtidas' : 'Owned'}: {ownedCount}/
            {baseSetCards.length}
          </Text>
          <Text style={styles.summaryText}>
            {language === 'pt' ? 'Valor na coleção' : 'Collection value'}:{' '}
            {formatMoney(ownedValueUsd)}
          </Text>
        </View>

        {filteredSetCards.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              {language === 'pt'
                ? 'Nenhuma carta encontrada para essa busca.'
                : 'No cards found for this search.'}
            </Text>
          </View>
        ) : (
          <BinderGrid
            cards={filteredSetCards}
            page={page}
            language={language}
            currency={currency}
            usdToBrlRate={usdToBrlRate}
            onToggleOwned={handleToggleOwned}
            onUploadImage={handleUploadCardImage}
            onSelectCard={(card) => setSelectedCardId(card.id)}
          />
        )}

        <View style={styles.pagination}>
          <TouchableOpacity
            style={styles.pageBtn}
            disabled={page === 0}
            onPress={() => setPage((p) => Math.max(0, p - 1))}
          >
            <Text style={styles.btnText}>
              {'<'} {language === 'pt' ? 'Anterior' : 'Prev'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.pageInfo}>
            {language === 'pt' ? 'Página' : 'Page'} {page + 1} / {totalPages}
          </Text>

          <TouchableOpacity
            style={styles.pageBtn}
            disabled={page >= totalPages - 1}
            onPress={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          >
            <Text style={styles.btnText}>
              {language === 'pt' ? 'Próxima' : 'Next'} {'>'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <CardCameraScanner
        key={currentUser.id}
        userId={currentUser.id}
        visible={isCameraScannerOpen}
        cards={activeCards}
        usdToBrlRate={usdToBrlRate}
        activeSetId={currentSet?.id ?? selectedSetId}
        language={language}
        onClose={() => setIsCameraScannerOpen(false)}
        onCardMatched={handleCameraCardMatched}
        onCardCorrected={handleCorrectBoosterCard}
      />

      <RecordBinderModal
        visible={isRecordModalOpen}
        cards={activeCards}
        currentSetId={currentSet?.id ?? selectedSetId}
        language={language}
        currency={currency}
        usdToBrlRate={usdToBrlRate}
        onClose={() => setIsRecordModalOpen(false)}
        onSaveCardToAlbum={handleSaveRecordedCard}
        onAddSurpriseCardToAlbum={handleAddSurpriseCard}
      />

      <Modal
        visible={isSetPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsSetPickerOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsSetPickerOpen(false)}
        >
          <View style={styles.pickerModalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.pickerModalTitle}>
                {language === 'pt' ? 'Escolha a Coleção' : 'Select Collection'}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsSetPickerOpen(false)}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              data={CARD_SETS}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const isSelected = item.id === currentSet.id;
                const setCardCount = cards.filter(
                  (c) => c.setId === item.id
                ).length;

                return (
                  <TouchableOpacity
                    style={[
                      styles.pickerOption,
                      isSelected && styles.pickerOptionSelected,
                    ]}
                    onPress={() => handleSelectSet(item.id)}
                  >
                    <View style={styles.pickerOptionInfo}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          isSelected && styles.pickerOptionTextSelected,
                        ]}
                      >
                        {language === 'pt' ? item.namePt : item.nameEn}
                      </Text>
                      <Text style={styles.pickerOptionSub}>
                        {setCardCount} {language === 'pt' ? 'cartas' : 'cards'}
                      </Text>
                    </View>
                    {isSelected && <Text style={styles.pickerCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={activeModalCard !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedCardId(null)}
      >
        <View style={styles.modalBackdrop}>
          {activeModalCard && (
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {pikachuAttacks(activeModalCard).length ? cardDisplayName(activeModalCard, language) : language === 'pt' ? activeModalCard.namePt : activeModalCard.nameEn}
                </Text>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedCardId(null)}
                >
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <Image
                source={{ uri: activeModalCard.imageUrl }}
                style={styles.modalImage}
                resizeMode="contain"
              />

              <View style={styles.detailsBox}>
                <Text style={styles.detailLine}>
                  <Text style={styles.detailLabel}>
                    {language === 'pt' ? 'Posição no álbum: ' : 'Binder slot: '}
                  </Text>
                  #{activeModalCard.albumSlot}
                </Text>

                <Text style={styles.detailLine}>
                  <Text style={styles.detailLabel}>
                    {language === 'pt' ? 'Numeração: ' : 'Card number: '}
                  </Text>
                  {activeModalCard.cardNumber}
                </Text>

                <Text style={styles.detailLine}>
                  <Text style={styles.detailLabel}>
                    {language === 'pt' ? 'Valor unitário: ' : 'Unit value: '}
                  </Text>
                  {formatMoney(activeModalCard.priceUsd)}
                </Text>

                <Text style={styles.detailLine}>
                  <Text style={styles.detailLabel}>Status: </Text>
                  {activeModalCard.owned
                    ? language === 'pt'
                      ? `Na coleção (${activeModalCard.quantity}x)`
                      : `Owned (${activeModalCard.quantity}x)`
                    : language === 'pt'
                    ? 'Faltando'
                    : 'Missing'}
                </Text>

                <Text style={styles.detailLine}>
                  <Text style={styles.detailLabel}>
                    {language === 'pt'
                      ? 'Imagem de referência: '
                      : 'Reference image: '}
                  </Text>
                  {activeModalCard.referenceImageUrl
                    ? language === 'pt'
                      ? 'Cadastrada'
                      : 'Saved'
                    : language === 'pt'
                    ? 'Não cadastrada'
                    : 'Not set'}
                </Text>
              </View>

              <View style={styles.qtyRow}>
                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => handleChangeQuantity(activeModalCard.id, -1)}
                >
                  <Text style={styles.qtyBtnText}>-</Text>
                </TouchableOpacity>

                <Text style={styles.qtyValue}>
                  {language === 'pt' ? 'Cópias' : 'Copies'}:{' '}
                  {activeModalCard.quantity}
                </Text>

                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => handleChangeQuantity(activeModalCard.id, 1)}
                >
                  <Text style={styles.qtyBtnText}>+</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[
                    styles.modalMainBtn,
                    activeModalCard.owned
                      ? styles.modalOwnedBtn
                      : styles.modalMissingBtn,
                  ]}
                  onPress={() => handleToggleOwned(activeModalCard.id)}
                >
                  <Text style={styles.btnText}>
                    {activeModalCard.owned
                      ? language === 'pt'
                        ? '✓ Tenho (Desmarcar)'
                        : '✓ Owned (Unmark)'
                      : language === 'pt'
                      ? '+ Marcar como Tenho'
                      : '+ Mark as Owned'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalPhotoBtn}
                  onPress={() => handlePickImageWeb(activeModalCard.id)}
                >
                  <Text style={styles.btnText}>
                    {language === 'pt' ? 'Trocar Foto' : 'Upload Photo'}
                  </Text>
                </TouchableOpacity>
              </View>

              {Platform.OS === 'web' && (
                <TouchableOpacity
                  style={[
                    styles.modalRefBtn,
                    isSavingReference && styles.disabledBtn,
                  ]}
                  disabled={isSavingReference}
                  onPress={() => handlePickReferenceImageWeb(activeModalCard)}
                >
                  <Text style={styles.btnText}>
                    {isSavingReference
                      ? language === 'pt'
                        ? 'Salvando referência...'
                        : 'Saving reference...'
                      : language === 'pt'
                      ? 'Salvar Referência Visual (Supabase)'
                      : 'Save Visual Reference (Supabase)'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 14,
    ...(Platform.OS === 'web'
      ? ({
          minHeight: '100vh',
          overflowY: 'auto',
        } as any)
      : {}),
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  sessionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sessionText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
    marginRight: 8,
  },
  logoutBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  logoutBtnText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  cloudNoticeBox: {
    backgroundColor: 'rgba(127, 29, 29, 0.92)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  cloudNoticeText: {
    color: '#FECACA',
    fontSize: 12,
    fontWeight: '600',
  },
  headerLogoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  headerLogo: {
    width: '100%',
    height: 200,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  dropdownLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6B7280',
    textTransform: 'uppercase',
  },
  dropdownValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginTop: 1,
  },
  dropdownArrow: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0F766E',
    paddingLeft: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 13,
    color: '#111827',
  },
  clearBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  clearBtnText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#6B7280',
  },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  btn: {
    backgroundColor: '#1D4ED8',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  btnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  summaryText: { fontSize: 12, fontWeight: '700', color: '#111827' },
  emptyBox: {
    padding: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#111827',
    fontWeight: '600',
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  pageBtn: {
    backgroundColor: '#1F2937',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  pageInfo: { fontWeight: '700', color: '#FFFFFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  pickerModalCard: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '70%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pickerModalTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#111827',
  },
  pickerOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pickerOptionSelected: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  pickerOptionInfo: {
    flex: 1,
  },
  pickerOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  pickerOptionTextSelected: {
    color: '#065F46',
    fontWeight: '700',
  },
  pickerOptionSub: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  pickerCheck: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#059669',
    marginLeft: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalCloseBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modalCloseText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#374151',
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
  },
  modalTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    marginRight: 8,
  },
  modalImage: {
    width: '100%',
    height: 240,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    marginBottom: 12,
  },
  detailsBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
    gap: 4,
  },
  detailLine: {
    fontSize: 13,
    color: '#1F2937',
  },
  detailLabel: {
    fontWeight: '700',
    color: '#111827',
  },
  qtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: '#F3F4F6',
    padding: 8,
    borderRadius: 8,
  },
  qtyBtn: {
    backgroundColor: '#1F2937',
    width: 34,
    height: 34,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  qtyValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
  },
  modalMainBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalOwnedBtn: {
    backgroundColor: '#059669',
  },
  modalMissingBtn: {
    backgroundColor: '#2563EB',
  },
  modalPhotoBtn: {
    backgroundColor: '#4B5563',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalRefBtn: {
    marginTop: 8,
    backgroundColor: '#0F766E',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
});