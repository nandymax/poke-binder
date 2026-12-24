import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { GoogleGenAI, Type } from '@google/genai';
import { Currency, Language, PokemonCardItem, CardSaveResult } from './types';
import {
  aggregateBoosters, coverCrop, createBoosterSummary, drawBoosterOverlay,
  isSpecialCard, loadBoosterHistory, loadBoosterPreferences, parseCostCents,
  RARE_CELEBRATION_MS, saveBoosterHistory, saveBoosterPreferences, videoDimensions,
  type BoosterPreferences, type BoosterSummary, type BoosterHistoryEntry,
} from './boosterTools';
import { cardDisplayName, isRegularPikachu, normalizeCardText, pikachuAttacks, printedPikachuNumber, resolvePikachuReading, suggestPikachuReading, type PikachuReading, type PikachuSuggestionReason } from './pikachuCards';

export interface CameraMatchResult {
  matched: boolean;
  card?: PokemonCardItem;
  confidence?: number;
  reason?: string;
}

interface InlineImagePart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

interface PendingPikachu {
  dataUrl: string;
  reading: PikachuReading;
  suggestion?: { cardId: string; reason: PikachuSuggestionReason };
}

interface BoosterEntry {
  uid: string;
  card: PokemonCardItem;
  price: number;
}

function formatMoney(amount: number, language: Language): string {
  const currency: Currency = language === 'pt' ? 'BRL' : 'USD';
  return new Intl.NumberFormat(language === 'pt' ? 'pt-BR' : 'en-US', {
    style: 'currency', currency,
  }).format(amount);
}

function formatCents(cents: number, currency: Currency, language: Language): string {
  return new Intl.NumberFormat(language === 'pt' ? 'pt-BR' : 'en-US', { style: 'currency', currency }).format(cents / 100);
}

interface CardCameraScannerProps {
  visible: boolean;
  userId: string;
  cards: PokemonCardItem[];
  activeSetId: string;
  language: Language;
  usdToBrlRate: number;
  initialBoosterMode?: boolean;
  onClose: () => void;
  onCardMatched: (card: PokemonCardItem, capturedDataUrl: string, keepScannerOpen?: boolean) => Promise<CardSaveResult>;
  onCardCorrected: (oldId: string, replacementId: string | null) => Promise<CardSaveResult>;
}

const MAX_REFERENCE_IMAGES_PER_SCAN = 12;
const MAX_CAPTURE_WIDTH = 1280;
// Called only from media callbacks, event handlers and scan tasks, never JSX.
const eventTime = () => Date.now();
const eventId = () => Math.random().toString(36).slice(2);

const getGeminiApiKey = (): string | undefined => {
  if (typeof process !== 'undefined' && process.env) {
    const key =
      process.env.EXPO_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (typeof key === 'string' && key.trim().length > 0) {
      return key.trim();
    }
  }
  return undefined;
};

function parseJsonSafe<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

async function urlToInlinePart(url: string): Promise<InlineImagePart | null> {
  try {
    if (!url) return null;

    if (url.startsWith('data:image/')) {
      const match = url.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) return null;
      return {
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      };
    }

    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) return null;

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Falha ao ler imagem de referência'));
      reader.readAsDataURL(blob);
    });

    if (!base64) return null;
    return {
      inlineData: {
        mimeType: blob.type || 'image/jpeg',
        data: base64,
      },
    };
  } catch {
    return null;
  }
}

function CardChoiceList({ choices, onChoose, disabled = false, language }: {
  choices: PokemonCardItem[]; onChoose: (card: PokemonCardItem) => void; disabled?: boolean; language: Language;
}) {
  const tr = (pt: string, en: string) => language === 'pt' ? pt : en;
  return (
    <ScrollView style={styles.choiceList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
      {choices.slice(0, 40).map(card => (
        <TouchableOpacity key={card.id} disabled={disabled} accessibilityRole="button" accessibilityLabel={cardDisplayName(card, language)} style={styles.choiceRow} onPress={() => onChoose(card)}>
          <Image source={{ uri: card.referenceImageUrl || card.imageUrl }} style={styles.choiceImage} resizeMode="contain" />
          <Text style={[styles.historyLine, { flex: 1 }]}>{cardDisplayName(card, language)}</Text>
        </TouchableOpacity>
      ))}
      {choices.length === 0 && <Text style={styles.fieldHint}>{tr('Nenhuma carta encontrada.', 'No cards found.')}</Text>}
      {choices.length > 40 && <Text style={styles.fieldHint}>{tr('Digite o número ou o nome para reduzir os resultados.', 'Enter the number or name to narrow results.')}</Text>}
    </ScrollView>
  );
}

export const CardCameraScanner: React.FC<CardCameraScannerProps> = ({
  visible,
  userId,
  cards,
  activeSetId,
  language,
  usdToBrlRate,
  initialBoosterMode = false,
  onClose,
  onCardMatched,
  onCardCorrected,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const pendingStartRef = useRef<symbol | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingOptsRef = useRef<{ prefs: BoosterPreferences; startedAt: number; costCents: number | null; currency: Currency; id: string } | null>(null);
  const boosterItemsRef = useRef<BoosterEntry[]>([]);
  const rareStartedAtRef = useRef<number | null>(null);
  const rareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [rareActive, setRareActive] = useState(false);
  const [preferences, setPreferences] = useState(() => loadBoosterPreferences(userId));
  const [history, setHistory] = useState(() => loadBoosterHistory(userId));
  const [finishedSummary, setFinishedSummary] = useState<BoosterSummary | null>(null);
  const [costInput, setCostInput] = useState('');
  const [showSettings, setShowSettings] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [confirmHistoryDelete, setConfirmHistoryDelete] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCost, setEditingCost] = useState('');
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editingQuery, setEditingQuery] = useState('');
  const [confirmEntryDelete, setConfirmEntryDelete] = useState(false);
  const [adjustAlbum, setAdjustAlbum] = useState(true);
  const [editBusy, setEditBusy] = useState(false);
  const editBusyRef = useRef(false);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const pendingPikachuRef = useRef<PendingPikachu | null>(null);
  const [pendingPikachu, setPendingPikachu] = useState<PendingPikachu | null>(null);
  const [pikachuQuery, setPikachuQuery] = useState('');
  const [showManualPikachu, setShowManualPikachu] = useState(false);
  const [showAllPendingCards, setShowAllPendingCards] = useState(false);
  const suggestedPikachu = pendingPikachu?.suggestion ? cards.find(card => card.id === pendingPikachu.suggestion?.cardId) : undefined;
  const openManualPikachu = () => {
    setShowManualPikachu(true);
    setPikachuQuery('');
    if (Platform.OS === 'web') requestAnimationFrame(() => document.getElementById('pending-pikachu-picker')?.scrollIntoView({ block: 'start' }));
  };
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [microphoneActive, setMicrophoneActive] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const currency: Currency = language === 'pt' ? 'BRL' : 'USD';
  const inputCostCents = parseCostCents(costInput, currency);
  const invalidCost = Boolean(costInput.trim()) && inputCostCents === null;
  const portrait = preferences.format === 'vertical';
  const { width: windowWidth } = useWindowDimensions();
  const previewWidth = Math.max(80, Math.min(portrait ? 225 : 400, windowWidth - 72));
  const previewHeight = previewWidth * (portrait ? 16 / 9 : 9 / 16);
  const stats = aggregateBoosters(history, currency);
  const tr = (pt: string, en: string) => language === 'pt' ? pt : en;
  const updatePreferences = (patch: Partial<BoosterPreferences>) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    if (!saveBoosterPreferences(userId, next)) setStorageNotice(tr('Não foi possível guardar as preferências no navegador.', 'Could not save preferences in this browser.'));
  };
  const clearRareCelebration = () => {
    if (rareTimerRef.current !== null) clearTimeout(rareTimerRef.current);
    rareTimerRef.current = null;
    rareStartedAtRef.current = null;
    setRareActive(false);
  };
  const celebrateCard = () => {
    if (!recordingOptsRef.current?.prefs.celebrateRare) return;
    if (rareTimerRef.current !== null) clearTimeout(rareTimerRef.current);
    rareStartedAtRef.current = eventTime();
    setRareActive(true);
    rareTimerRef.current = setTimeout(clearRareCelebration, RARE_CELEBRATION_MS);
  };

  const [boosterMode, setBoosterMode] = useState(initialBoosterMode);
  const [isRecording, setIsRecording] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [boosterItems, setBoosterItems] = useState<BoosterEntry[]>([]);
  const [lastMatchedEntry, setLastMatchedEntry] = useState<BoosterEntry | null>(
    null
  );

  const boosterTotal = boosterItems.reduce((sum, item) => sum + item.price, 0);
  const lastBoosterCardIdRef = useRef<string | null>(null);
  const scanningRef = useRef(false);
  const scanSessionRef = useRef(0);
  const onCardMatchedRef = useRef(onCardMatched);
  useEffect(() => { onCardMatchedRef.current = onCardMatched; }, [onCardMatched]);

  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordRafRef = useRef<number | null>(null);
  const boosterOverlayRef = useRef({
    totalText: '',
    currentText: '',
  });

  useEffect(() => {
    const langPt = language === 'pt';
    boosterOverlayRef.current = {
      totalText: langPt
        ? `TOTAL BOOSTER (${boosterItems.length}): ${formatMoney(boosterTotal, language)}`
        : `BOOSTER TOTAL (${boosterItems.length}): ${formatMoney(boosterTotal, language)}`,
      currentText: lastMatchedEntry
        ? `${langPt ? 'Atual' : 'Current'}: ${cardDisplayName(lastMatchedEntry.card, language)} - ${formatMoney(lastMatchedEntry.price, language)}`
        : '',
    };
  }, [boosterItems, boosterTotal, lastMatchedEntry, language]);

  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [searchAllSets, setSearchAllSets] = useState(false);

  const updateHistory = (next: BoosterSummary[]) => {
    setHistory(next);
    const saved = saveBoosterHistory(userId, next);
    if (!saved) setStorageNotice(tr('O histórico foi atualizado nesta tela, mas não pôde ser salvo no navegador.', 'History was updated on screen but could not be saved in this browser.'));
    else setStorageNotice(null);
    return saved;
  };

  useEffect(() => {
    if (!editingId || Platform.OS !== 'web') return;
    const frame = requestAnimationFrame(() => document.getElementById('booster-history-editor')?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(frame);
  }, [editingId]);

  const editingSummary = history.find(item => item.id === editingId);
  const editingEntry = editingSummary?.entries?.find(entry => entry.uid === editingUid);
  const matchesSearch = (card: PokemonCardItem, query: string) => {
    const normalized = normalizeCardText(query);
    return !normalized || normalizeCardText(cardDisplayName(card, language)).includes(normalized) ||
      normalizeCardText(card.cardNumber).includes(normalized) || normalizeCardText(card.namePt).includes(normalized);
  };


  const selectHistory = (item: BoosterSummary) => {
    setEditingId(item.id);
    setEditingUid(null);
    setEditingCost(item.costCents === null ? '' : (item.costCents / 100).toFixed(2).replace(item.currency === 'BRL' ? '.' : ',', item.currency === 'BRL' ? ',' : '.'));
    setAdjustAlbum(true);
    setConfirmHistoryDelete(null);
    setConfirmEntryDelete(false);
    setEditNotice(null);
    setShowHistory(true);
  };

  const updateFinished = (updated: BoosterSummary | null) => {
    setFinishedSummary(updated);
    setStatusMsg(updated ? tr(
      `Abertura atualizada: ${updated.cardCount} cartas • Total: ${formatCents(updated.totalCents, updated.currency, language)}`,
      `Opening updated: ${updated.cardCount} cards • Total: ${formatCents(updated.totalCents, updated.currency, language)}`
    ) : null);
    if (updated?.entries) {
      const next = updated.entries.flatMap(entry => {
        const card = cards.find(c => c.id === entry.card.id);
        return card ? [{ ...entry, card }] : [];
      });
      boosterItemsRef.current = next;
      setBoosterItems(next);
      setLastMatchedEntry(next.at(-1) ?? null);
    } else {
      boosterItemsRef.current = [];
      setBoosterItems([]);
      setLastMatchedEntry(null);
    }
  };

  const replaceHistoryItem = (updated: BoosterSummary) => {
    const saved = updateHistory(history.map(item => item.id === updated.id ? updated : item));
    if (finishedSummary?.id === updated.id) updateFinished(updated);
    return saved;
  };

  const saveEditedCost = () => {
    if (!editingSummary || editBusyRef.current) return;
    const costCents = parseCostCents(editingCost, editingSummary.currency);
    if (editingCost.trim() && costCents === null) {
      setEditNotice(tr('Informe um preço válido ou deixe em branco.', 'Enter a valid price or leave it blank.'));
      return;
    }
    const saved = replaceHistoryItem({ ...editingSummary, costCents });
    setEditNotice(saved ? tr('Preço pago atualizado.', 'Purchase price updated.') : tr('Preço atualizado na tela, mas não salvo no navegador.', 'Cost updated on screen but not saved in browser.'));
  };

  const applyEntryCorrection = async (replacement: PokemonCardItem | null) => {
    if (!editingSummary?.entries || !editingEntry || editBusyRef.current) return;
    if (replacement?.id === editingEntry.card.id) { setEditingUid(null); return; }
    editBusyRef.current = true;
    setEditBusy(true);
    setEditNotice(null);
    try {
      if (adjustAlbum) {
        const result = await onCardCorrected(editingEntry.card.id, replacement?.id ?? null);
        if (!result.cloud) {
          setEditNotice(result.error || tr('Não foi possível atualizar o álbum. Nenhuma alteração no histórico foi aplicada.', 'Could not update binder. History was not changed.'));
          return;
        }
      }
      const entries: BoosterHistoryEntry[] = editingSummary.entries.flatMap(entry => entry.uid !== editingEntry.uid ? [entry] :
        replacement ? [{ uid: entry.uid, card: replacement, price: Math.round(replacement.priceUsd * (editingSummary.currency === 'BRL' ? usdToBrlRate : 1) * 100) / 100 }] : []);
      const updated = createBoosterSummary(entries, {
        id: editingSummary.id, finishedAt: editingSummary.finishedAt, durationSeconds: editingSummary.durationSeconds,
        format: editingSummary.format, currency: editingSummary.currency, costCents: editingSummary.costCents,
      });
      const saved = replaceHistoryItem(updated);
      setEditingUid(null);
      setConfirmEntryDelete(false);
      setEditNotice(!saved ? tr('Correção aplicada, mas o navegador não conseguiu guardar o histórico.', 'Correction applied, but browser could not store history.') :
        adjustAlbum ? tr('Histórico e álbum corrigidos.', 'History and binder corrected.') : tr('Histórico corrigido. O álbum não foi alterado.', 'History corrected. Binder unchanged.'));
    } catch (err: any) {
      setEditNotice(err?.message || tr('Não foi possível aplicar a correção.', 'Could not apply correction.'));
    } finally {
      editBusyRef.current = false;
      setEditBusy(false);
    }
  };

  const deleteHistory = (id: string) => {
    if (editBusyRef.current) return;
    const next = id === '*' ? [] : history.filter(item => item.id !== id);
    updateHistory(next);
    if (id === '*' || finishedSummary?.id === id) updateFinished(null);
    if (id === '*' || editingId === id) { setEditingId(null); setEditingUid(null); }
    setConfirmHistoryDelete(null);
    setEditNotice(null);
  };

  const downloadRecordedVideo = (recorder: MediaRecorder, chunks: BlobPart[]) => {
    if (chunks.length === 0) return;
    const mimeType = recorder?.mimeType || 'video/webm';
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `booster-${activeSetId || 'set'}-${eventTime()}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const stopCanvasLoop = () => {
    if (recordRafRef.current !== null) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }
  };

  const stopRecording = (shouldDownload = true): boolean => {
    const recorder = mediaRecorderRef.current;
    const chunks = recordedChunksRef.current;
    const output = recordingStreamRef.current;
    mediaRecorderRef.current = null;
    recordingStreamRef.current = null;
    recordedChunksRef.current = [];
    setIsRecording(false);
    setMicrophoneActive(false);
    stopCanvasLoop();
    clearRareCelebration();
    const release = () => output?.getTracks().forEach(track => track.stop());
    if (!recorder) {
      release();
      return false;
    }
    if (shouldDownload) setIsFinalizing(true);
    recorder.onstop = () => {
      try {
        if (shouldDownload && chunks.length > 0) downloadRecordedVideo(recorder, chunks);
        else if (shouldDownload) setErrorMsg(tr('O navegador não gerou o vídeo. As cartas reconhecidas continuam no álbum.', 'The browser did not generate a video. Recognized cards remain in the binder.'));
      } catch {
        if (shouldDownload) setErrorMsg(tr('Não foi possível baixar o vídeo. As cartas reconhecidas continuam no álbum.', 'Could not download the video. Recognized cards remain in the binder.'));
      } finally {
        release();
        if (shouldDownload) setIsFinalizing(false);
      }
    };
    try {
      if (recorder.state === 'inactive') {
        release();
        setIsFinalizing(false);
        return false;
      }
      recorder.stop();
      return true;
    } catch {
      release();
      setIsFinalizing(false);
      setErrorMsg(tr('Não foi possível finalizar o vídeo.', 'Could not finalize the video.'));
      return false;
    }
  };

  const startRecording = async () => {
    if (Platform.OS !== 'web' || pendingPikachuRef.current || editBusyRef.current || pendingStartRef.current || isRecording || isFinalizing || mediaRecorderRef.current) return;
    if (invalidCost) {
      setErrorMsg(tr('Informe um preço válido ou deixe o campo vazio.', 'Enter a valid price or leave it empty.'));
      return;
    }
    const stream = streamRef.current;
    const video = videoRef.current;
    const recCanvas = recordCanvasRef.current;

    if (!stream || !video || !video.videoWidth || !video.videoHeight || !recCanvas || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        language === 'pt'
          ? 'Gravação de vídeo não suportada neste navegador.'
          : 'Video recording is not supported in this browser.'
      );
      return;
    }

    // Solicita o microfone somente após o usuário tocar em Gravar.
    // A prévia da câmera permanece sem áudio para evitar retorno acústico.
    const startToken = Symbol('booster-recording');
    pendingStartRef.current = startToken;
    setIsStarting(true);
    setErrorMsg(null);
    setAudioNotice(null);
    setMicrophoneActive(false);
    let microphone: MediaStream | null = null;
    const releaseMicrophone = () => microphone?.getTracks().forEach(track => track.stop());
    try {
      if (preferences.recordAudio) {
        try {
          microphone = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          });
        } catch {
          if (pendingStartRef.current === startToken) {
            setShowSettings(true);
            setAudioNotice(tr('Não foi possível acessar o microfone. Autorize nas permissões do navegador ou desative o áudio nas configurações para gravar sem som.', 'Could not access the microphone. Allow microphone access in your browser or turn off audio in settings to record silently.'));
          }
          return;
        }
      }
      // O modal pode ter sido fechado enquanto a permissão estava pendente.
      if (pendingStartRef.current !== startToken || streamRef.current !== stream) {
        releaseMicrophone();
        return;
      }
      const audioTracks = microphone?.getAudioTracks().filter(track => track.readyState === 'live') ?? [];
      if (preferences.recordAudio && audioTracks.length === 0) {
        releaseMicrophone();
        setShowSettings(true);
        setAudioNotice(tr('Nenhum microfone disponível. Conecte um microfone ou desative o áudio e tente novamente.', 'No microphone is available. Connect one or turn off audio and try again.'));
        return;
      }
      const opts = { prefs: { ...preferences, watermark: preferences.watermark.trim() }, startedAt: eventTime(), costCents: inputCostCents, currency, id: `${eventTime()}-${eventId()}` };
      const dimensions = videoDimensions(opts.prefs.format);
      recCanvas.width = dimensions.width;
      recCanvas.height = dimensions.height;
      const ctx = recCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D indisponível');
      }

      stopCanvasLoop();

      // Reinicia a sessão antes de desenhar o primeiro quadro.
      clearRareCelebration();
      boosterOverlayRef.current = {
        totalText: tr(`TOTAL BOOSTER (0): ${formatMoney(0, language)}`, `BOOSTER TOTAL (0): ${formatMoney(0, language)}`),
        currentText: '',
      };
      boosterItemsRef.current = [];
      setBoosterItems([]);
      setLastMatchedEntry(null);
      setFinishedSummary(null);
      setEditingId(null);
      setEditingUid(null);
      setConfirmHistoryDelete(null);
      lastBoosterCardIdRef.current = null;
      recordingOptsRef.current = opts;

      const renderOverlayFrame = () => {
        if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
          const crop = coverCrop(video.videoWidth, video.videoHeight, recCanvas.width, recCanvas.height);
          ctx.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, recCanvas.width, recCanvas.height);
        }
        drawBoosterOverlay(ctx, recCanvas.width, recCanvas.height, opts.prefs.format, {
          ...boosterOverlayRef.current,
          watermark: opts.prefs.watermark,
          rareText: tr('CARTA RARA!', 'RARE CARD!'),
          rareElapsedMs: rareStartedAtRef.current === null ? null : eventTime() - rareStartedAtRef.current,
        });
        recordRafRef.current = requestAnimationFrame(renderOverlayFrame);
      };

      renderOverlayFrame();
      const mixedStream = recCanvas.captureStream(30);
      recordingStreamRef.current = mixedStream;
      // Apenas as faixas do microfone entram no vídeo com o canvas de preços.
      audioTracks.forEach(track => {
        mixedStream.addTrack(track);
        track.addEventListener('ended', () => {
          if (recordingStreamRef.current !== mixedStream) return;
          if (!mixedStream.getAudioTracks().some(item => item.readyState === 'live')) {
            setMicrophoneActive(false);
            setAudioNotice(tr('O microfone foi desconectado. A gravação continua, mas o restante pode ficar sem áudio.', 'The microphone disconnected. Recording continues, but the remaining video may be silent.'));
          }
        });
      });
      const chunks: BlobPart[] = [];
      recordedChunksRef.current = chunks;
      const recorder = new MediaRecorder(mixedStream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      // Libera também o microfone se o navegador interromper o gravador.
      recorder.addEventListener('stop', () => {
        if (mediaRecorderRef.current !== recorder) return;
        mediaRecorderRef.current = null;
        recordingStreamRef.current = null;
        recordedChunksRef.current = [];
        recordingOptsRef.current = null;
        mixedStream.getTracks().forEach(track => track.stop());
        releaseMicrophone();
        stopCanvasLoop();
        clearRareCelebration();
        setIsRecording(false);
        setMicrophoneActive(false);
        setErrorMsg(tr('A gravação foi interrompida pelo navegador. As cartas reconhecidas continuam no álbum.', 'The browser interrupted recording. Recognized cards remain in the binder.'));
        try { downloadRecordedVideo(recorder, chunks); } catch { /* O vídeo parcial pode não estar disponível. */ }
      });
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setMicrophoneActive(audioTracks.length > 0);
      setErrorMsg(null);
    } catch {
      releaseMicrophone();
      stopCanvasLoop();
      recordingStreamRef.current?.getTracks().forEach(track => track.stop());
      recordingStreamRef.current = null;
      recordingOptsRef.current = null;
      setMicrophoneActive(false);
      setErrorMsg(
        language === 'pt'
          ? 'Não foi possível iniciar a gravação do booster.'
          : 'Could not start booster recording.'
      );
    } finally {
      if (pendingStartRef.current === startToken) {
        pendingStartRef.current = null;
        setIsStarting(false);
      }
    }
  };

  const handleFinishBooster = () => {
    const opts = recordingOptsRef.current;
    if (!opts || !mediaRecorderRef.current || scanningRef.current || pendingPikachuRef.current || editBusyRef.current) return;
    const summary = createBoosterSummary(boosterItemsRef.current, {
      id: opts.id, finishedAt: new Date().toISOString(),
      durationSeconds: Math.max(0, Math.round((eventTime() - opts.startedAt) / 1000)),
      currency: opts.currency, format: opts.prefs.format, costCents: opts.costCents,
    });
    recordingOptsRef.current = null;
    const stopped = stopRecording(true);
    setFinishedSummary(summary);
    const nextHistory = [summary, ...history.filter(item => item.id !== summary.id)];
    updateHistory(nextHistory);
    setStatusMsg(stopped
      ? tr(`Booster finalizado! ${summary.cardCount} cartas • Total: ${formatMoney(summary.totalCents / 100, language)}`, `Booster finished! ${summary.cardCount} cards • Total: ${formatMoney(summary.totalCents / 100, language)}`)
      : tr('Booster registrado; não foi possível concluir o vídeo.', 'Booster recorded; the video could not be finalized.'));
  };

  const stopCamera = () => {
    pendingStartRef.current = null;
    setIsStarting(false);
    setAudioNotice(null);
    pendingPikachuRef.current = null;
    setPendingPikachu(null);
    setShowManualPikachu(false);
    stopRecording(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const handleToggleCamera = async () => {
    if (Platform.OS !== 'web' || isScanning || pendingStartRef.current || mediaRecorderRef.current) return;
    const nextFacing: 'environment' | 'user' =
      facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setErrorMsg(
        language === 'pt'
          ? 'Não foi possível alternar para a outra câmera.'
          : 'Could not switch to the other camera.'
      );
    }
  };
  useEffect(() => {
    if (!visible) {
      scanSessionRef.current += 1;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- encerra câmera e sessão quando o modal fecha
      stopCamera();
      setErrorMsg(null);
      setStatusMsg(null);
      setIsScanning(false);
      setBoosterItems([]);
      boosterItemsRef.current = [];
      setLastMatchedEntry(null);
      setFinishedSummary(null);
      setShowHistory(false);
      setShowAllHistory(false);
      setEditingId(null);
      setEditingUid(null);
      setConfirmHistoryDelete(null);
      setEditNotice(null);
      setCostInput('');
      recordingOptsRef.current = null;
      setBoosterMode(false);
      lastBoosterCardIdRef.current = null;
      return;
    }

    setBoosterMode(initialBoosterMode);
    if (initialBoosterMode) {
      setBoosterItems([]);
      setLastMatchedEntry(null);
    }

    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMsg(
        language === 'pt'
          ? 'O scanner por câmera aqui foi configurado para navegador Web (HTTPS ou localhost).'
          : 'The camera scanner here is configured for Web browsers (HTTPS or localhost).'
      );
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      setErrorMsg(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        // A gravação (e o microfone) só começam com o botão Gravar.
      } catch {
        if (!cancelled) {
          setErrorMsg(
            language === 'pt'
              ? 'Não foi possível abrir a câmera. Verifique a permissão do navegador.'
              : 'Could not open camera. Please check browser permissions.'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      scanSessionRef.current += 1;
      stopCamera();
    };
  }, [visible, language, initialBoosterMode]);

  const registerMatchedCard = async (matchedCard: PokemonCardItem, dataUrl: string, session: number) => {
    if (session !== scanSessionRef.current) return;
    const unitPrice = Math.round(matchedCard.priceUsd * (language === 'pt' ? usdToBrlRate : 1) * 100) / 100;

    setStatusMsg(
      language === 'pt'
        ? `Identificada: ${cardDisplayName(matchedCard, language)} • ${formatMoney(unitPrice, language)}`
        : `Matched: ${cardDisplayName(matchedCard, language)} • ${formatMoney(unitPrice, language)}`
    );

    if (boosterMode) {
      if (lastBoosterCardIdRef.current === matchedCard.id) {
        setStatusMsg(language === 'pt' ? 'Já registrada. Mostre a próxima carta ou confirme outra cópia.' : 'Already recorded. Show the next card or confirm another copy.');
        return;
      }

      const newEntry: BoosterEntry = {
        uid: `${matchedCard.id}-${eventTime()}-${eventId().slice(0, 4)}`,
        card: matchedCard,
        price: unitPrice,
      };
      setLastMatchedEntry(newEntry);

      boosterItemsRef.current = [...boosterItemsRef.current, newEntry];
      setBoosterItems(boosterItemsRef.current);
      if (isSpecialCard(matchedCard)) celebrateCard();
      lastBoosterCardIdRef.current = matchedCard.id;
      // Mesmo salvamento do scanner avulso, sem fechar a câmera.
      const result = await onCardMatchedRef.current(matchedCard, dataUrl, true);
      if (session !== scanSessionRef.current) return;
      setStatusMsg(language === 'pt'
        ? (result.cloud ? 'Carta salva no álbum e no Supabase.' : result.local ? 'Carta salva neste dispositivo; falha de sincronização.' : 'Carta registrada no álbum aberto, mas não persistida.')
        : (result.cloud ? 'Card saved to binder and cloud.' : result.local ? 'Card saved locally; cloud sync failed.' : 'Card added to open binder, but not persisted.'));
      if (!result.cloud) setErrorMsg(result.error ?? (language === 'pt' ? 'Não foi possível confirmar o salvamento no Supabase.' : 'Cloud save could not be confirmed.'));
    } else {
      await onCardMatchedRef.current(matchedCard, dataUrl);
    }
  };

  const dismissPikachu = () => {
    pendingPikachuRef.current = null;
    setPendingPikachu(null);
    setPikachuQuery('');
    setShowManualPikachu(false);
    setShowAllPendingCards(false);
  };

  const choosePendingPikachu = async (card: PokemonCardItem) => {
    const pending = pendingPikachuRef.current;
    if (!pending || scanningRef.current) return;
    scanningRef.current = true;
    setIsScanning(true);
    dismissPikachu();
    try {
      await registerMatchedCard(card, pending.dataUrl, scanSessionRef.current);
    } catch (err: any) {
      setErrorMsg(err?.message ?? tr('Não foi possível salvar a carta.', 'Could not save the card.'));
    } finally { scanningRef.current = false; setIsScanning(false); }
  };

  const handleScanCard = async () => {
    if (Platform.OS !== 'web' || scanningRef.current || pendingPikachuRef.current || editBusyRef.current) return;

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      setErrorMsg(
        language === 'pt'
          ? 'Chave da API Gemini não configurada (defina EXPO_PUBLIC_GEMINI_API_KEY ou VITE_GEMINI_API_KEY).'
          : 'Gemini API key not configured (set EXPO_PUBLIC_GEMINI_API_KEY or VITE_GEMINI_API_KEY).'
      );
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      setErrorMsg(
        language === 'pt'
          ? 'A câmera ainda está carregando o vídeo. Tente novamente em 1 segundo.'
          : 'Camera feed is still loading. Try again in a moment.'
      );
      return;
    }

    scanningRef.current = true;
    const session = scanSessionRef.current;
    setIsScanning(true);
    setErrorMsg(null);
    setStatusMsg(
      language === 'pt'
        ? 'Comparando foto da câmera com as imagens de referência...'
        : 'Comparing camera capture against reference card images...'
    );

    try {
      const outputFormat = recordingOptsRef.current?.prefs.format;
      const dimensions = outputFormat ? videoDimensions(outputFormat) : { width: video.videoWidth, height: video.videoHeight };
      const crop = coverCrop(video.videoWidth, video.videoHeight, dimensions.width, dimensions.height);
      const scale = Math.min(1, MAX_CAPTURE_WIDTH / Math.max(crop.width, crop.height));
      canvas.width = Math.max(1, Math.round(crop.width * scale));
      canvas.height = Math.max(1, Math.round(crop.height * scale));

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas context unavailable');
      }

      ctx.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.93);
      const cleanBase64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');

      const candidates = searchAllSets
        ? cards
        : cards.filter((c) => c.setId === activeSetId);

      // Toda a coleção entra na primeira identificação. As referências visuais
      // são selecionadas pela provável carta/variações, e não pelas primeiras posições do álbum.
      const ai = new GoogleGenAI({ apiKey });
      type Match = { matched?: boolean; cardId?: string; confidence?: number; candidateIds?: string[]; observedName?: string; observedNumber?: string; reason?: string };
      const capture: InlineImagePart = { inlineData: { mimeType: 'image/jpeg', data: cleanBase64 } };
      const describe = (card: PokemonCardItem) =>
        `id="${card.id}" | coleção="${card.setId}" | número="${card.cardNumber}" | nome="${card.namePt}" | inglês="${card.nameEn}"${pikachuAttacks(card).length ? ` | ataques="${pikachuAttacks(card).join(' / ')}"` : ''}`;
      const recognize = async (list: PokemonCardItem[], refs: { card: PokemonCardItem; part: InlineImagePart }[] = []): Promise<Match> => {
        const legend = refs.map((entry, i) => `Imagem ${i + 2}: ${describe(entry.card)}`).join('\n');
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: [capture, ...refs.map((entry) => entry.part), `
Identifique a carta Pokémon TCG na primeira imagem (captura). Leia nome, número completo,
tipo e arte. Confirme a versão exata, incluindo coleção Clássica, energias e cartas repetidas.
Primeiro transcreva observedName e observedNumber (somente o que está legível NA CAPTURA; vazio se incerto).
Pikachu tem 30 ilustrações de 023/128 a 052/128; não escolha só pelo nome ou pela cor. Leia número e ataque.
${refs.length ? 'Compare visualmente com estas referências:\n' + legend : ''}
Escolha exclusivamente entre os IDs deste cadastro:
${list.map(describe).join('\n')}
Retorne matched=true, cardId e confiança de 0 a 1 apenas se identificar a versão com segurança.
Se houver dúvida, retorne matched=false e candidateIds com até 12 IDs plausíveis para comparação.
Não invente IDs e não estime preços.
          `.trim()],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matched: { type: Type.BOOLEAN },
                cardId: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                candidateIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                reason: { type: Type.STRING },
                observedName: { type: Type.STRING },
                observedNumber: { type: Type.STRING },
              },
              required: ['matched', 'confidence'],
            },
          },
        });
        return parseJsonSafe<Match>(response.text, { matched: false });
      };

      // Segunda leitura independente: nenhuma lista de IDs ou imagens de
      // referência é fornecida ao modelo, para não induzir a transcrição.
      const verifyPikachu = async (visualGuess?: PokemonCardItem): Promise<PokemonCardItem | undefined> => {
        const detailCanvas = document.createElement('canvas');
        // A região inferior central inclui o ataque e a numeração quando a carta está no guia.
        const x = Math.round(canvas.width * 0.13), y = Math.round(canvas.height * 0.40);
        detailCanvas.width = Math.max(1, canvas.width - x * 2);
        detailCanvas.height = Math.max(1, canvas.height - y);
        detailCanvas.getContext('2d')?.drawImage(canvas, x, y, detailCanvas.width, detailCanvas.height, 0, 0, detailCanvas.width, detailCanvas.height);
        const detail: InlineImagePart = { inlineData: { mimeType: 'image/jpeg', data: detailCanvas.toDataURL('image/jpeg', 0.95).split(',')[1] } };
        const reply = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: [capture, detail, 'TRANSCRIÇÃO INDEPENDENTE, não classificação: as duas imagens mostram a mesma carta (segunda é recorte). Transcreva literalmente o nome impresso, o número completo incluindo /128 e apenas os nomes dos ataques impressos em português. Não use memória do catálogo, não deduza dígitos nem traduza. Se número ou ataque estiver borrado, devolva vazio. numberReadable=true somente se TODOS os dígitos do número e denominador estiverem legíveis. Não invente.'],
          config: { responseMimeType: 'application/json', responseSchema: {
            type: Type.OBJECT, properties: {
              name: { type: Type.STRING }, number: { type: Type.STRING },
              attacks: { type: Type.ARRAY, items: { type: Type.STRING } }, numberReadable: { type: Type.BOOLEAN },
            }, required: ['name', 'number', 'attacks', 'numberReadable'],
          } },
        });
        const reading = parseJsonSafe<PikachuReading | null>(reply.text, {}) ?? {};
        if (session !== scanSessionRef.current) return;
        const confirmed = resolvePikachuReading(candidates, reading);
        if (!confirmed) {
          const suggestion = suggestPikachuReading(candidates, reading, visualGuess);
          // Após confirmar manualmente uma carta, o mesmo ataque/número no
          // quadro seguinte não deve abrir a confirmação de novo. Uma cópia
          // adicional continua disponível no botão explícito de outra cópia.
          if (boosterMode && suggestion && suggestion.reason !== 'visual' && lastBoosterCardIdRef.current === suggestion.card.id) {
            setStatusMsg(tr('Já registrada. Mostre a próxima carta ou confirme outra cópia.', 'Already recorded. Show the next card or confirm another copy.'));
            return;
          }
          const pending: PendingPikachu = { dataUrl, reading, suggestion: suggestion ? { cardId: suggestion.card.id, reason: suggestion.reason } : undefined };
          pendingPikachuRef.current = pending;
          setPendingPikachu(pending);
          setPikachuQuery('');
          setShowManualPikachu(!suggestion);
          setShowAllPendingCards(false);
          setStatusMsg(suggestion
            ? tr('Confira a sugestão. Toque em OK para salvar ou corrija o número.', 'Review the suggestion. Tap OK to save or correct the number.')
            : tr('Pikachu não confirmado. Escolha a versão correta ou aproxime a carta e tente de novo.', 'Pikachu not confirmed. Choose the correct version or move it closer and retry.'));
        }
        return confirmed;
      };

      let parsed = await recognize(candidates);
      const firstCard = candidates.find((card) => card.id === parsed.cardId);
      const proposedPikachu = candidates.some(c => isRegularPikachu(c) && (c.id === parsed.cardId || (Array.isArray(parsed.candidateIds) && parsed.candidateIds.includes(c.id))));
      if (proposedPikachu || printedPikachuNumber(parsed.observedNumber) !== null ||
          (typeof parsed.observedName === 'string' && normalizeCardText(parsed.observedName) === 'pikachu' && (!firstCard || !firstCard.cardNumber.startsWith('C ')))) {
        const confirmed = await verifyPikachu(parsed.matched && (parsed.confidence ?? 0) >= 0.65 ? firstCard : undefined);
        if (confirmed && session === scanSessionRef.current) await registerMatchedCard(confirmed, dataUrl, session);
        return;
      }
      const proposedIds = new Set([parsed.cardId, ...(Array.isArray(parsed.candidateIds) ? parsed.candidateIds : [])]);
      const focused = candidates.filter((card) => proposedIds.has(card.id));
      if (firstCard) {
        // Mesmo nome pode corresponder a várias ilustrações/numerações.
        focused.unshift(firstCard);
        focused.push(...candidates.filter((card) => card.namePt === firstCard.namePt));
      }
      const shortlist = [...new Map(focused.map((card) => [card.id, card])).values()].slice(0, MAX_REFERENCE_IMAGES_PER_SCAN);
      const refs = (await Promise.all(shortlist.map(async (card) => {
        const part = card.referenceImageUrl ? await urlToInlinePart(card.referenceImageUrl) : null;
        return part ? { card, part } : null;
      }))).filter((entry): entry is { card: PokemonCardItem; part: InlineImagePart } => entry !== null);
      if (session !== scanSessionRef.current) return;
      if (refs.length > 0 && (!parsed.matched || (parsed.confidence ?? 0) < 0.85 || shortlist.length > 1)) {
        parsed = await recognize(shortlist, refs);
        if (!shortlist.some((card) => card.id === parsed.cardId)) parsed = { matched: false };
      }
      const matchedCard = candidates.find((card) => card.id === parsed.cardId);
      if (matchedCard && isRegularPikachu(matchedCard)) {
        const confirmed = await verifyPikachu(parsed.matched && (parsed.confidence ?? 0) >= 0.65 ? matchedCard : undefined);
        if (confirmed && session === scanSessionRef.current) await registerMatchedCard(confirmed, dataUrl, session);
        return;
      }
      const isConfidentEnough = typeof parsed.confidence === 'number' && parsed.confidence >= 0.65;

      if (session !== scanSessionRef.current) return;
      if (parsed.matched && matchedCard && isConfidentEnough) {
        await registerMatchedCard(matchedCard, dataUrl, session);
      } else {
        setStatusMsg(language === 'pt' ? 'Carta não identificada com segurança. Mostre o número e a imagem.' : 'Card not confidently identified. Show its number and artwork.');
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === 'pt'
            ? 'Erro ao processar o reconhecimento visual.'
            : 'Error processing visual recognition.')
      );
    } finally {
      scanningRef.current = false;
      setIsScanning(false);
    }
  };

  useEffect(() => {
    if (!visible || !boosterMode || !isRecording || pendingPikachu) return;

    const timer = setInterval(() => {
      if (!isScanning) {
        void handleScanCard();
      }
    }, 3500);

    return () => clearInterval(timer);
  }, [visible, boosterMode, isRecording, isScanning, pendingPikachu]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => { if (!isScanning && !isRecording && !isFinalizing && !editBusy) onClose(); }}
    >
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {boosterMode
                ? language === 'pt'
                  ? 'Gravar & Escanear Booster'
                  : 'Record & Scan Booster'
                : language === 'pt'
                ? 'Reconhecer Carta pela Câmera'
                : 'Scan Card by Image'}
            </Text>
            <TouchableOpacity style={styles.closeBtn} disabled={isScanning || isRecording || isFinalizing || editBusy} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalScrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.topControlsRow}>
            <TouchableOpacity
              style={styles.scopeToggle}
              disabled={isScanning || isRecording || isFinalizing || isStarting || editBusy || Boolean(pendingPikachu)}
              onPress={() => setSearchAllSets((prev) => !prev)}
            >
              <Text style={styles.scopeText}>
                {language === 'pt'
                  ? searchAllSets
                    ? 'Escopo: Todas as coleções'
                    : 'Escopo: Coleção atual'
                  : searchAllSets
                  ? 'Scope: All sets'
                  : 'Scope: Current set'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.boosterToggle,
                boosterMode && styles.boosterToggleActive,
              ]}
              disabled={isRecording || isScanning || isFinalizing || isStarting || editBusy || Boolean(pendingPikachu)}
              onPress={() => {
                if (isRecording || isScanning || isFinalizing || pendingStartRef.current) return;
                const next = !boosterMode;
                setBoosterMode(next);
              }}
            >
              <Text style={styles.scopeText}>
                {boosterMode
                  ? language === 'pt'
                    ? 'Modo Booster: ON'
                    : 'Booster Mode: ON'
                  : language === 'pt'
                  ? 'Modo Booster: OFF'
                  : 'Booster Mode: OFF'}
              </Text>
            </TouchableOpacity>
          </View>

          {boosterMode && !isRecording && !isFinalizing && !isStarting && (
            <View style={styles.creatorPanel}>
              <TouchableOpacity accessibilityRole="button" onPress={() => setShowSettings(value => !value)} style={styles.sectionToggle}>
                <Text style={styles.sectionTitle}>{tr('Configurações da gravação', 'Recording settings')}</Text>
                <Text style={styles.sectionArrow}>{showSettings ? '−' : '+'}</Text>
              </TouchableOpacity>
              {showSettings && (
                <View style={styles.settingsContent}>
                  <Text style={styles.fieldLabel}>{tr('Formato do vídeo', 'Video format')}</Text>
                  <View style={styles.formatRow}>
                    <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: !portrait }} onPress={() => updatePreferences({ format: 'horizontal' })} style={[styles.formatOption, !portrait && styles.formatSelected]}>
                      <Text style={styles.formatTitle}>{tr('Horizontal', 'Landscape')} · 16:9</Text>
                      <Text style={styles.fieldHint}>1280 × 720</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: portrait }} onPress={() => updatePreferences({ format: 'vertical' })} style={[styles.formatOption, portrait && styles.formatSelected]}>
                      <Text style={styles.formatTitle}>{tr('Vertical', 'Portrait')} · 9:16</Text>
                      <Text style={styles.fieldHint}>720 × 1280</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.fieldLabel}>{tr('Preço pago pelo booster', 'Booster purchase price')} ({currency})</Text>
                  <TextInput
                    accessibilityLabel={tr('Preço pago pelo booster', 'Booster purchase price')}
                    value={costInput}
                    onChangeText={setCostInput}
                    placeholder={tr('Opcional · 0,00', 'Optional · 0.00')}
                    placeholderTextColor="#8894A7"
                    keyboardType="decimal-pad"
                    maxLength={16}
                    style={[styles.creatorInput, invalidCost && styles.invalidInput]}
                  />
                  {invalidCost && <Text style={styles.invalidHint}>{tr('Use um valor positivo válido, ou deixe em branco.', 'Use a valid nonnegative amount, or leave it blank.')}</Text>}

                  <Text style={styles.fieldLabel}>{tr('Marca-d’água do canal', 'Channel watermark')}</Text>
                  <TextInput
                    accessibilityLabel={tr('Marca-d’água do canal', 'Channel watermark')}
                    value={preferences.watermark}
                    onChangeText={watermark => updatePreferences({ watermark })}
                    placeholder="@seucanal"
                    placeholderTextColor="#8894A7"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={40}
                    style={styles.creatorInput}
                  />
                  <TouchableOpacity accessibilityRole="switch" accessibilityLabel={tr('Gravar áudio do microfone', 'Record microphone audio')} accessibilityState={{ checked: preferences.recordAudio }} aria-checked={preferences.recordAudio} style={styles.switchRow} onPress={() => { updatePreferences({ recordAudio: !preferences.recordAudio }); setAudioNotice(null); }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.formatTitle}>{tr('🎙️ Gravar áudio do microfone', '🎙️ Record microphone audio')}</Text>
                      <Text style={styles.fieldHint}>{tr('Inclui sua voz e reações no vídeo', 'Includes your voice and reactions in the video')}</Text>
                    </View>
                    <View style={[styles.switchTrack, preferences.recordAudio && styles.switchOn]}><View style={[styles.switchThumb, preferences.recordAudio && styles.switchThumbOn]} /></View>
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityRole="switch" accessibilityLabel={tr('Animação de carta rara', 'Rare-card animation')} accessibilityState={{ checked: preferences.celebrateRare }} aria-checked={preferences.celebrateRare} style={styles.switchRow} onPress={() => updatePreferences({ celebrateRare: !preferences.celebrateRare })}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.formatTitle}>{tr('Animação de carta rara', 'Rare-card animation')}</Text>
                      <Text style={styles.fieldHint}>{tr('Brilho dourado por 2,6 segundos', 'Golden glow for 2.6 seconds')}</Text>
                    </View>
                    <View style={[styles.switchTrack, preferences.celebrateRare && styles.switchOn]}><View style={[styles.switchThumb, preferences.celebrateRare && styles.switchThumbOn]} /></View>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {Platform.OS === 'web' ? (
            <View style={[styles.cameraBox, boosterMode && { width: previewWidth, height: previewHeight, alignSelf: 'center' }]}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
              <View style={styles.guideOverlay} pointerEvents="none">
                <View style={styles.guideFrame} />
              </View>
{boosterMode && (
              <View style={styles.boosterTopBanner} pointerEvents="none">
                <Text style={styles.boosterTopTotal}>
                  {language === 'pt'
                    ? `TOTAL BOOSTER (${boosterItems.length}): ${formatMoney(boosterTotal, language)}`
                    : `BOOSTER TOTAL (${boosterItems.length}): ${formatMoney(boosterTotal, language)}`}
                </Text>
                {lastMatchedEntry && (
                  <Text style={styles.boosterTopCurrent}>
                    {`${language === 'pt' ? 'Atual' : 'Current'}: ${cardDisplayName(lastMatchedEntry.card, language)} - ${formatMoney(lastMatchedEntry.price, language)}`}
                  </Text>
                )}
              </View>
            )}
              {boosterMode && rareActive && (
                <View pointerEvents="none" style={styles.rarePreview}>
                  <Text style={styles.rarePreviewBadge}>{tr('CARTA RARA!', 'RARE CARD!')}</Text>
                </View>
              )}
              {boosterMode && Boolean(preferences.watermark.trim()) && (
                <View pointerEvents="none" style={[styles.watermarkPreview, portrait && styles.watermarkPortrait]}>
                  <Text numberOfLines={1} style={styles.watermarkText}>{preferences.watermark.trim()}</Text>
                </View>
              )}
              {isRecording && (
                <View style={styles.recBadge} pointerEvents="none">
                  <View style={styles.recDot} />
                  <Text style={styles.recText}>{microphoneActive ? 'REC • MIC' : tr('REC • SEM ÁUDIO', 'REC • NO AUDIO')}</Text>
                </View>
              )}

              <canvas ref={canvasRef} style={{ display: 'none' }} />
              <canvas ref={recordCanvasRef} style={{ display: 'none' }} />
            </View>
          ) : (
            <View style={styles.cameraBox}>
              <Text style={styles.fallbackText}>
                {language === 'pt'
                  ? 'Câmera web disponível no navegador.'
                  : 'Web camera available in browser.'}
              </Text>
            </View>
          )}
            
          {Platform.OS === 'web' && !isRecording && (
            <View style={styles.topControlsRow}>
              <TouchableOpacity
                style={styles.scopeToggle}
                onPress={handleToggleCamera}
                disabled={isScanning || isRecording || isFinalizing || isStarting || editBusy || Boolean(pendingPikachu)}
              >
                <Text style={styles.scopeText}>
                  {language === 'pt'
                    ? facingMode === 'environment'
                      ? '🔄 Câmera Frontal'
                      : '🔄 Câmera Traseira'
                    : facingMode === 'environment'
                      ? '🔄 Front Camera'
                      : '🔄 Rear Camera'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {pendingPikachu && showManualPikachu && (
            <View style={styles.creatorPanel} nativeID="pending-pikachu-picker">
              <Text style={styles.sectionTitle}>{tr('Escolha a carta correta', 'Choose the correct card')}</Text>
              <Text style={styles.fieldHint}>{tr('Nada foi salvo para esta captura. Busque pelo número ou pelo ataque.', 'Nothing was saved for this capture. Search by number or attack.')}</Text>
              <Text style={styles.historyLine}>{tr('Leitura:', 'Reading:')} {pendingPikachu.reading.number || '—'} · {(Array.isArray(pendingPikachu.reading.attacks) ? pendingPikachu.reading.attacks.filter(a => typeof a === 'string').join(' / ') : '') || '—'}</Text>
              <TextInput style={styles.creatorInput} accessibilityLabel={tr('Buscar Pikachu', 'Search Pikachu')} placeholder={tr('Número ou ataque (ex.: 051)', 'Number or attack (e.g. 051)')} placeholderTextColor="#8894A7" value={pikachuQuery} onChangeText={setPikachuQuery} />
              <TouchableOpacity style={styles.scopeToggle} onPress={() => { setShowAllPendingCards(!showAllPendingCards); setPikachuQuery(''); }}>
                <Text style={styles.scopeText}>{showAllPendingCards ? tr('Mostrar só Pikachu', 'Show only Pikachu') : tr('Não é Pikachu? Buscar outra carta', 'Not Pikachu? Search another card')}</Text>
              </TouchableOpacity>
              <CardChoiceList choices={cards.filter(card => (showAllPendingCards || normalizeCardText(card.namePt).includes('pikachu')) && matchesSearch(card, pikachuQuery))} onChoose={card => void choosePendingPikachu(card)} disabled={isScanning} language={language} />
              {suggestedPikachu && <TouchableOpacity style={styles.scopeToggle} onPress={() => setShowManualPikachu(false)}>
                <Text style={styles.scopeText}>{tr('Voltar à sugestão', 'Back to suggestion')}</Text>
              </TouchableOpacity>}
            </View>
          )}

          {boosterMode && !isRecording && boosterItems.length > 0 && (
            <View style={styles.boosterPanel}>
              <View style={styles.boosterStatsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>
                    {language === 'pt' ? 'CARTA ATUAL' : 'CURRENT CARD'}
                  </Text>
                  <Text style={styles.statValue} numberOfLines={1}>
                    {lastMatchedEntry
                      ? `${cardDisplayName(lastMatchedEntry.card, language)} (${formatMoney(lastMatchedEntry.price, language)})`
                      : '—'}
                  </Text>
                </View>

                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>
                    {language === 'pt'
                      ? `TOTAL BOOSTER (${boosterItems.length})`
                      : `BOOSTER TOTAL (${boosterItems.length})`}
                  </Text>
                  <Text style={styles.statTotal}>
                    {formatMoney(boosterTotal, language)}
                  </Text>
                </View>
              </View>

              {!isRecording && boosterItems.length > 0 && (
                <ScrollView style={styles.boosterList} nestedScrollEnabled>
                  {boosterItems.map((entry, idx) => (
                    <View key={entry.uid} style={styles.boosterItemRow}>
                      <Text style={styles.boosterItemText} numberOfLines={1}>
                        {idx + 1}.{' '}
                        {cardDisplayName(entry.card, language)}
                      </Text>
                      <Text style={styles.boosterItemPrice}>
                        {formatMoney(entry.price, language)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          )}

          {boosterMode && finishedSummary && !isRecording && (
            <View style={styles.creatorPanel}>
              <Text style={styles.sectionTitle}>{tr('Resultado da abertura', 'Opening result')}</Text>
              <View style={styles.summaryGrid}>
                <View style={styles.summaryTile}>
                  <Text style={styles.fieldHint}>{tr('Valor estimado das cartas', 'Estimated card value')}</Text>
                  <Text style={[styles.summaryNumber, styles.positive]}>{formatCents(finishedSummary.totalCents, finishedSummary.currency, language)}</Text>
                </View>
                <View style={styles.summaryTile}>
                  <Text style={styles.fieldHint}>{tr('Preço pago', 'Purchase price')}</Text>
                  <Text style={styles.summaryNumber}>{finishedSummary.costCents === null ? tr('Não informado', 'Not provided') : formatCents(finishedSummary.costCents, finishedSummary.currency, language)}</Text>
                </View>
              </View>
              {finishedSummary.costCents !== null && (
                <View style={styles.balanceLine}>
                  <Text style={styles.fieldLabel}>{tr('Diferença estimada', 'Estimated difference')}</Text>
                  <Text style={[styles.summaryNumber, finishedSummary.totalCents >= finishedSummary.costCents ? styles.positive : styles.negative]}>
                    {finishedSummary.totalCents >= finishedSummary.costCents ? '+' : ''}{formatCents(finishedSummary.totalCents - finishedSummary.costCents, finishedSummary.currency, language)}
                  </Text>
                </View>
              )}
              <Text style={styles.fieldHint}>{tr('Valores do catálogo, não são valores de venda garantidos.', 'Catalog values, not guaranteed sale prices.')}</Text>
              <Text style={styles.historyLine}>{finishedSummary.cardCount} {tr('cartas', 'cards')} · {finishedSummary.uniqueCount} {tr('distintas', 'unique')} · {finishedSummary.rareCount} {tr('especiais', 'special')}</Text>
              <TouchableOpacity style={styles.scopeToggle} disabled={editBusy} onPress={() => selectHistory(finishedSummary)}>
                <Text style={styles.scopeText}>{tr('Editar esta abertura', 'Edit this opening')}</Text>
              </TouchableOpacity>
              {finishedSummary.bestCard && <Text style={styles.bestCard}>{tr('Carta de maior valor:', 'Highest-value card:')} {cardDisplayName({ ...finishedSummary.bestCard, cardNumber: finishedSummary.bestCard.number, setId: '30th-celebration-ptbr' }, language)} · {formatCents(finishedSummary.bestCard.valueCents, finishedSummary.currency, language)}</Text>}
            </View>
          )}

          {boosterMode && !isRecording && !isFinalizing && !isStarting && (
            <View style={styles.creatorPanel}>
              <TouchableOpacity accessibilityRole="button" style={styles.sectionToggle} onPress={() => setShowHistory(value => !value)}>
                <Text style={styles.sectionTitle}>{tr('Estatísticas e histórico', 'Statistics & history')} ({stats.boosterCount})</Text>
                <Text style={styles.sectionArrow}>{showHistory ? '−' : '+'}</Text>
              </TouchableOpacity>
              {showHistory && (
                <View style={styles.settingsContent}>
                  <Text style={styles.fieldHint}>{tr('Histórico deste usuário no navegador atual.', 'History for this user in the current browser.')}</Text>
                  <View style={styles.summaryGrid}>
                    <View style={styles.summaryTile}><Text style={styles.fieldHint}>Boosters</Text><Text style={styles.summaryNumber}>{stats.boosterCount}</Text></View>
                    <View style={styles.summaryTile}><Text style={styles.fieldHint}>{tr('Cartas abertas', 'Cards opened')}</Text><Text style={styles.summaryNumber}>{stats.cardCount}</Text></View>
                    <View style={styles.summaryTile}><Text style={styles.fieldHint}>{tr('Especiais', 'Special')}</Text><Text style={styles.summaryNumber}>{stats.rareCount}</Text></View>
                  </View>
                  <Text style={styles.fieldLabel}>{tr('Valores em', 'Values in')} {currency} · {stats.currencyCount} {tr('boosters', 'boosters')}</Text>
                  <View style={styles.summaryGrid}>
                    <View style={styles.summaryTile}><Text style={styles.fieldHint}>{tr('Valor total estimado', 'Estimated total')}</Text><Text style={[styles.summaryNumber, styles.positive]}>{formatCents(stats.totalCents, currency, language)}</Text></View>
                    <View style={styles.summaryTile}><Text style={styles.fieldHint}>{tr('Média por booster', 'Average per booster')}</Text><Text style={styles.summaryNumber}>{formatCents(stats.averageCents, currency, language)}</Text></View>
                  </View>
                  {stats.pricedCount > 0 && (
                    <View style={styles.summaryGrid}>
                      <View style={styles.summaryTile}><Text style={styles.fieldHint}>{tr('Gasto informado', 'Recorded cost')}</Text><Text style={styles.summaryNumber}>{formatCents(stats.costCents, currency, language)}</Text></View>
                      <View style={styles.summaryTile}><Text style={styles.fieldHint}>{tr('Diferença estimada', 'Estimated difference')} ({stats.pricedCount})</Text><Text style={[styles.summaryNumber, stats.balanceCents >= 0 ? styles.positive : styles.negative]}>{stats.balanceCents >= 0 ? '+' : ''}{formatCents(stats.balanceCents, currency, language)}</Text></View>
                    </View>
                  )}
                  {stats.bestCard && <Text style={styles.bestCard}>{tr('Melhor carta:', 'Best card:')} {cardDisplayName({ ...stats.bestCard, cardNumber: stats.bestCard.number, setId: '30th-celebration-ptbr' }, language)} · {formatCents(stats.bestCard.valueCents, currency, language)}</Text>}
                  {history.length > 0 ? (
                    <View style={styles.historyEntries}>
                      <Text style={styles.fieldLabel}>{tr('Aberturas registradas', 'Recorded openings')}</Text>
                      {(showAllHistory ? history : history.slice(0, 10)).map(item => (
                        <View key={item.id} style={styles.historyEntry}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.historyLine}>{new Date(item.finishedAt).toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'short', timeStyle: 'short' })}</Text>
                            <Text style={styles.fieldHint}>{item.cardCount} {tr('cartas', 'cards')} · {item.rareCount} {tr('especiais', 'special')} · {item.format === 'vertical' ? '9:16' : '16:9'}</Text>
                            <Text style={[styles.summaryNumber, styles.positive]}>{formatCents(item.totalCents, item.currency, language)}</Text>
                          </View>
                          <View style={{ gap: 5 }}>
                            <TouchableOpacity style={styles.scopeToggle} disabled={editBusy} onPress={() => selectHistory(item)}><Text style={styles.scopeText}>{tr('Editar', 'Edit')}</Text></TouchableOpacity>
                            <TouchableOpacity style={styles.scopeToggle} disabled={editBusy} onPress={() => setConfirmHistoryDelete(item.id)}><Text style={styles.scopeText}>{tr('Excluir', 'Delete')}</Text></TouchableOpacity>
                          </View>
                        </View>
                      ))}
                      {history.length > 10 && <TouchableOpacity style={styles.scopeToggle} onPress={() => setShowAllHistory(!showAllHistory)}><Text style={styles.scopeText}>{showAllHistory ? tr('Mostrar últimas 10', 'Show latest 10') : tr('Ver todas as aberturas', 'View all openings')}</Text></TouchableOpacity>}
                      <TouchableOpacity style={styles.deleteButton} disabled={editBusy} onPress={() => setConfirmHistoryDelete('*')}><Text style={styles.scopeText}>{tr('Resetar histórico', 'Reset history')}</Text></TouchableOpacity>
                      {confirmHistoryDelete !== null && (
                        <View style={styles.choicePanel}>
                          <Text style={styles.historyLine}>{confirmHistoryDelete === '*' ? tr('Apagar todo o histórico deste navegador?', 'Delete all history in this browser?') : tr('Excluir esta abertura do histórico?', 'Delete this opening from history?')}</Text>
                          <Text style={styles.fieldHint}>{tr('O álbum e os vídeos baixados não serão alterados.', 'The binder and downloaded videos will not be changed.')}</Text>
                          <TouchableOpacity style={styles.deleteButton} disabled={editBusy} onPress={() => deleteHistory(confirmHistoryDelete)}><Text style={styles.scopeText}>{tr('Confirmar exclusão', 'Confirm deletion')}</Text></TouchableOpacity>
                          <TouchableOpacity style={styles.scopeToggle} onPress={() => setConfirmHistoryDelete(null)}><Text style={styles.scopeText}>{tr('Cancelar exclusão', 'Cancel deletion')}</Text></TouchableOpacity>
                        </View>
                      )}
                    </View>
                  ) : <Text style={styles.fieldHint}>{tr('Finalize seu primeiro booster para começar o histórico.', 'Finish your first booster to begin the history.')}</Text>}
                </View>
              )}
            </View>
          )}

          {boosterMode && !isRecording && !isFinalizing && editingSummary && (
            <View style={styles.creatorPanel} nativeID="booster-history-editor">
              <Text style={styles.sectionTitle}>{tr('Editar abertura', 'Edit opening')}</Text>
              <Text style={styles.fieldHint}>{new Date(editingSummary.finishedAt).toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US')} · {formatCents(editingSummary.totalCents, editingSummary.currency, language)}</Text>
              <Text style={styles.fieldLabel}>{tr('Preço pago', 'Purchase price')} ({editingSummary.currency})</Text>
              <TextInput style={styles.creatorInput} accessibilityLabel={tr('Editar preço pago', 'Edit purchase price')} editable={!editBusy} keyboardType="decimal-pad" value={editingCost} onChangeText={setEditingCost} placeholder="0,00" placeholderTextColor="#8894A7" />
              <TouchableOpacity style={styles.scopeToggle} disabled={editBusy} onPress={saveEditedCost}><Text style={styles.scopeText}>{tr('Salvar preço pago', 'Save purchase price')}</Text></TouchableOpacity>
              {editingSummary.entries ? (
                <>
                  <Text style={styles.fieldLabel}>{tr('Cartas desta abertura', 'Cards in this opening')}</Text>
                  {editingSummary.entries.map((entry, idx) => (
                    <View key={entry.uid} style={styles.historyEntry}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyLine}>{idx + 1}. {cardDisplayName(entry.card, language)}</Text>
                        <Text style={styles.fieldHint}>{formatCents(Math.round(entry.price * 100), editingSummary.currency, language)}</Text>
                      </View>
                      <TouchableOpacity style={styles.scopeToggle} disabled={editBusy} accessibilityLabel={tr(`Corrigir carta ${idx + 1}`, `Correct card ${idx + 1}`)} onPress={() => { setEditingUid(entry.uid); setEditingQuery(isRegularPikachu(entry.card) ? 'Pikachu' : ''); setAdjustAlbum(true); setConfirmEntryDelete(false); setEditNotice(null); }}><Text style={styles.scopeText}>{tr('Corrigir', 'Correct')}</Text></TouchableOpacity>
                    </View>
                  ))}
                  {!editingSummary.entries.length && <Text style={styles.fieldHint}>{tr('Nenhuma carta nesta abertura.', 'No cards in this opening.')}</Text>}
                  {editingEntry && (
                    <View style={styles.choicePanel}>
                      <Text style={styles.fieldLabel}>{tr('Substituir:', 'Replace:')} {cardDisplayName(editingEntry.card, language)}</Text>
                      <TouchableOpacity accessibilityRole="switch" accessibilityLabel={tr('Atualizar álbum também', 'Update binder too')} aria-checked={adjustAlbum} accessibilityState={{ checked: adjustAlbum }} style={styles.switchRow} disabled={editBusy} onPress={() => setAdjustAlbum(!adjustAlbum)}>
                        <View style={{ flex: 1 }}><Text style={styles.formatTitle}>{tr('Atualizar álbum também', 'Update binder too')}</Text><Text style={styles.fieldHint}>{tr('Retira uma cópia da carta errada e adiciona uma da correta. Desative se já corrigiu o álbum manualmente.', 'Removes one wrong copy and adds the correct one. Disable if previously fixed manually.')}</Text></View>
                        <View style={[styles.switchTrack, adjustAlbum && styles.switchOn]}><View style={[styles.switchThumb, adjustAlbum && styles.switchThumbOn]} /></View>
                      </TouchableOpacity>
                      <TextInput style={styles.creatorInput} accessibilityLabel={tr('Buscar carta correta', 'Search correct card')} placeholder={tr('Nome, número ou ataque', 'Name, number or attack')} placeholderTextColor="#8894A7" value={editingQuery} onChangeText={setEditingQuery} editable={!editBusy} />
                      <CardChoiceList choices={cards.filter(c => c.id !== editingEntry.card.id && matchesSearch(c, editingQuery))} onChoose={card => void applyEntryCorrection(card)} disabled={editBusy} language={language} />
                      <TouchableOpacity style={styles.deleteButton} disabled={editBusy} onPress={() => setConfirmEntryDelete(true)}><Text style={styles.scopeText}>{tr('Remover esta carta da abertura', 'Remove this card from opening')}</Text></TouchableOpacity>
                      {confirmEntryDelete && <View style={styles.choicePanel}>
                        <Text style={styles.fieldHint}>{adjustAlbum ? tr('Também será retirada uma cópia do álbum.', 'One copy will also be removed from the binder.') : tr('Somente o histórico será alterado.', 'Only history will change.')}</Text>
                        <TouchableOpacity disabled={editBusy} style={styles.deleteButton} onPress={() => void applyEntryCorrection(null)}><Text style={styles.scopeText}>{tr('Confirmar remoção da carta', 'Confirm card removal')}</Text></TouchableOpacity>
                      </View>}
                      <TouchableOpacity disabled={editBusy} style={styles.scopeToggle} onPress={() => { setEditingUid(null); setConfirmEntryDelete(false); }}><Text style={styles.scopeText}>{tr('Cancelar correção', 'Cancel correction')}</Text></TouchableOpacity>
                    </View>
                  )}
                </>
              ) : <Text style={styles.fieldHint}>{tr('Abertura antiga: a versão anterior guardava só o resumo. Você pode editar o preço ou excluir o registro, mas não recuperar as cartas individuais.', 'Legacy opening: the previous version stored summaries only. You can edit cost or delete this entry, but individual cards cannot be recovered.')}</Text>}
              {editBusy && <Text style={styles.statusText}>{tr('Atualizando…', 'Updating…')}</Text>}
              {editNotice && <Text style={styles.statusText}>{editNotice}</Text>}
              <TouchableOpacity style={styles.scopeToggle} disabled={editBusy} onPress={() => { setEditingId(null); setEditingUid(null); setEditNotice(null); }}><Text style={styles.scopeText}>{tr('Concluir edição do histórico', 'Finish history editing')}</Text></TouchableOpacity>
              <Text style={styles.fieldHint}>{tr('A edição atualiza o histórico, não o vídeo já baixado.', 'Edits update history, not the already downloaded video.')}</Text>
            </View>
          )}

          {boosterMode && isRecording && lastMatchedEntry && (
            <TouchableOpacity
              style={styles.scopeToggle}
              disabled={isScanning || Boolean(pendingPikachu)}
              onPress={() => {
                lastBoosterCardIdRef.current = null;
                void handleScanCard();
              }}
            >
              <Text style={styles.scopeText}>{language === 'pt' ? 'Registrar outra cópia da mesma carta' : 'Register another copy of this card'}</Text>
            </TouchableOpacity>
          )}

          {statusMsg && <Text style={styles.statusText}>{statusMsg}</Text>}
          {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
          {storageNotice && !isRecording && <Text style={styles.errorText}>{storageNotice}</Text>}
          </ScrollView>

          {pendingPikachu && (
            <View style={styles.pendingConfirmation}>
              <Text style={styles.sectionTitle}>{tr('Confirme a versão do Pikachu', 'Confirm the Pikachu version')}</Text>
              {suggestedPikachu ? (
                <>
                  <View style={styles.suggestionRow}>
                    <Image source={{ uri: suggestedPikachu.referenceImageUrl || suggestedPikachu.imageUrl }} style={styles.choiceImage} resizeMode="contain" />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.suggestionName}>{cardDisplayName(suggestedPikachu, language)}</Text>
                      <Text style={styles.fieldHint}>{pendingPikachu.suggestion?.reason === 'attack' ? tr('Sugestão pelo ataque lido', 'Suggested from the attack read') : pendingPikachu.suggestion?.reason === 'number' ? tr('Sugestão pelo número lido', 'Suggested from the number read') : tr('Sugestão visual · confira antes de salvar', 'Visual suggestion · check before saving')}</Text>
                      <Text style={styles.suggestionPrice}>{formatMoney(suggestedPikachu.priceUsd * (language === 'pt' ? usdToBrlRate : 1), language)}</Text>
                    </View>
                  </View>
                  <View style={styles.suggestionRow}>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={tr('OK, confirmar carta', 'OK, confirm card')} disabled={isScanning} style={styles.confirmSuggestionBtn} onPress={() => void choosePendingPikachu(suggestedPikachu)}>
                      <Text style={styles.confirmSuggestionText}>OK</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" style={styles.correctSuggestionBtn} onPress={openManualPikachu}>
                      <Text style={styles.scopeText}>{tr('Corrigir número', 'Correct number')}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.fieldHint}>{tr('Leitura inconclusiva. Nenhuma carta foi salva.', 'Inconclusive reading. No card was saved.')}</Text>
                  <TouchableOpacity style={styles.scopeToggle} onPress={openManualPikachu}><Text style={styles.scopeText}>{tr('Pikachu pendente · ver opções', 'Pikachu pending · view options')}</Text></TouchableOpacity>
                </>
              )}
              <TouchableOpacity onPress={() => { dismissPikachu(); setStatusMsg(tr('Mostre a próxima carta ou tente aproximar a carta atual.', 'Show the next card or move the current card closer.')); }}>
                <Text style={[styles.fieldHint, { textAlign: 'center' }]}>{tr('Tentar novamente / ignorar captura', 'Retry / skip capture')}</Text>
              </TouchableOpacity>
            </View>
          )}
          {isStarting && <Text style={styles.statusText}>{tr('Iniciando a gravação… Autorize o microfone se o navegador solicitar.', 'Starting recording… Allow microphone access if prompted.')}</Text>}
          {audioNotice && <Text style={styles.errorText}>{audioNotice}</Text>}
          <View style={styles.actions}>
            {!boosterMode && (
              <TouchableOpacity
                style={[styles.scanBtn, isScanning && styles.disabledBtn]}
                disabled={isScanning || Boolean(pendingPikachu)}
                onPress={() => void handleScanCard()}
              >
                <Text style={styles.btnText}>
                  {isScanning
                    ? language === 'pt'
                      ? 'Identificando...'
                      : 'Scanning...'
                    : language === 'pt'
                    ? 'Capturar e Identificar'
                    : 'Capture & Identify'}
                </Text>
              </TouchableOpacity>
            )}

            {boosterMode && (
              <TouchableOpacity
                style={isRecording ? styles.stopBtn : styles.recBtn}
                disabled={isScanning || isFinalizing || isStarting || editBusy || Boolean(pendingPikachu) || (!isRecording && invalidCost)}
                onPress={() =>
                  isRecording ? handleFinishBooster() : void startRecording()
                }
              >
                <Text style={styles.btnText}>
                  {isStarting ? tr('Iniciando…', 'Starting…') : isFinalizing ? tr('Finalizando…', 'Finalizing…') : isRecording
                    ? language === 'pt'
                      ? 'Finalizar & Baixar'
                      : 'Finish & Save'
                    : language === 'pt'
                    ? 'Gravar'
                    : 'Record'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.cancelBtn} disabled={isScanning || isRecording || isFinalizing || editBusy} onPress={onClose}>
              <Text style={styles.btnText}>
                {language === 'pt' ? 'Fechar' : 'Close'}
              </Text>
            </TouchableOpacity>
          </View>
        
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '95%',
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  modalScroll: { flexShrink: 1 },
  modalScrollContent: { paddingBottom: 4 },
  creatorPanel: {
    marginBottom: 10, marginTop: 6, padding: 12, borderRadius: 10,
    backgroundColor: '#1B2638', borderColor: '#334155', borderWidth: 1,
  },
  sectionToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sectionTitle: { color: '#F1F5F9', fontWeight: '700', fontSize: 14 },
  sectionArrow: { color: '#93C5FD', fontWeight: '800', fontSize: 18 },
  settingsContent: { gap: 8, marginTop: 10 },
  fieldLabel: { color: '#DCE5F0', fontWeight: '600', fontSize: 12 },
  fieldHint: { color: '#A7B4C6', fontSize: 11, lineHeight: 15 },
  formatRow: { flexDirection: 'row', gap: 8 },
  formatOption: { flex: 1, borderRadius: 8, borderWidth: 1, borderColor: '#475569', padding: 9, gap: 3 },
  formatSelected: { backgroundColor: '#183C55', borderColor: '#38BDF8' },
  formatTitle: { color: '#F1F5F9', fontSize: 12, fontWeight: '700' },
  creatorInput: { backgroundColor: '#0F172A', borderColor: '#475569', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: '#F1F5F9', fontSize: 13 },
  invalidInput: { borderColor: '#F87171' },
  invalidHint: { color: '#FCA5A5', fontSize: 11 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  switchTrack: { width: 37, height: 21, borderRadius: 13, backgroundColor: '#64748B', padding: 3, justifyContent: 'center' },
  switchOn: { backgroundColor: '#059669' },
  switchThumb: { width: 15, height: 15, borderRadius: 8, backgroundColor: '#fff' },
  switchThumbOn: { alignSelf: 'flex-end' },
  rarePreview: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderWidth: 3, borderColor: '#FACC15', zIndex: 17, alignItems: 'center' },
  rarePreviewBadge: { marginTop: 61, borderRadius: 5, backgroundColor: '#422006', color: '#FDE047', paddingHorizontal: 8, paddingVertical: 4, fontWeight: '800', fontSize: 11 },
  watermarkPreview: { position: 'absolute', bottom: 12, left: 7, maxWidth: '65%', backgroundColor: 'rgba(15,23,42,0.65)', padding: 4, borderRadius: 3, zIndex: 16 },
  watermarkPortrait: { bottom: 48 },
  watermarkText: { color: '#fff', fontSize: 10, fontWeight: '600' },
  summaryGrid: { flexDirection: 'row', gap: 6, marginTop: 8 },
  summaryTile: { flex: 1, minWidth: 0, backgroundColor: '#0F172A', padding: 8, borderRadius: 6, gap: 4 },
  summaryNumber: { color: '#F1F5F9', fontSize: 14, fontWeight: '800' },
  positive: { color: '#4ADE80' },
  negative: { color: '#FCA5A5' },
  balanceLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginVertical: 10 },
  pendingConfirmation: { backgroundColor: '#1B2638', borderColor: '#475569', borderWidth: 1, borderRadius: 10, padding: 10, gap: 7, marginTop: 8 },
  suggestionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  suggestionName: { color: '#FACC15', fontWeight: '700', fontSize: 13, lineHeight: 17 },
  suggestionPrice: { color: '#4ADE80', fontWeight: '700', fontSize: 13 },
  confirmSuggestionBtn: { flex: 1, minHeight: 42, backgroundColor: '#15803D', padding: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  confirmSuggestionText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  correctSuggestionBtn: { flex: 1, minHeight: 42, backgroundColor: '#1E3A5F', borderWidth: 1, borderColor: '#64748B', padding: 10, borderRadius: 8, justifyContent: 'center' },
  choicePanel: { gap: 8, borderWidth: 1, borderColor: '#475569', backgroundColor: '#0F172A', borderRadius: 8, padding: 10, marginVertical: 6 },
  choiceList: { maxHeight: 245, marginVertical: 6 },
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6, borderBottomWidth: 1, borderColor: '#334155' },
  choiceImage: { width: 42, height: 58, borderRadius: 3 },
  deleteButton: { backgroundColor: '#7F1D1D', borderColor: '#EF4444', borderWidth: 1, borderRadius: 8, padding: 9 },
  historyLine: { color: '#E2E8F0', fontSize: 12, fontWeight: '600', marginTop: 4 },
  bestCard: { color: '#FDE047', fontSize: 12, fontWeight: '600', marginTop: 6 },
  historyEntries: { gap: 6, marginTop: 8 },
  historyEntry: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderTopColor: '#334155', borderTopWidth: 1, paddingVertical: 5 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  closeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  closeText: {
    color: '#E5E7EB',
    fontSize: 18,
    fontWeight: '700',
  },
  scopeToggle: {
    backgroundColor: 'rgba(30, 58, 138, 0.55)',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.35)',
  },
  scopeText: {
    color: '#DBEAFE',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  topControlsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  boosterTopBanner: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  backgroundColor: 'rgba(15, 23, 42, 0.84)',
  paddingVertical: 10,
  paddingHorizontal: 14,
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 15,
},
boosterTopTotal: {
  color: '#4ADE80',
  fontSize: 16,
  fontWeight: '800',
  textAlign: 'center',
},
boosterTopCurrent: {
  color: '#FACC15',
  fontSize: 13,
  fontWeight: '700',
  textAlign: 'center',
  marginTop: 2,
},
  boosterToggle: {
    backgroundColor: 'rgba(55, 65, 81, 0.7)',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  boosterToggleActive: {
    backgroundColor: 'rgba(185, 28, 28, 0.65)',
    borderColor: '#FCA5A5',
  },
  recBadge: {
  position: 'absolute',
  bottom: 10,
  right: 10,
  zIndex: 20,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  backgroundColor: 'rgba(153, 27, 27, 0.88)',
  paddingHorizontal: 8,
  paddingVertical: 4,
  borderRadius: 999,
},
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FCA5A5',
  },
  recText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  boosterPanel: {
    marginTop: 10,
    backgroundColor: 'rgba(31, 41, 55, 0.85)',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
  },
  boosterStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  statBox: {
    flex: 1,
  },
  statLabel: {
    color: '#9CA3AF',
    fontSize: 10,
    fontWeight: '700',
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  statTotal: {
    color: '#34D399',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  boosterList: {
    maxHeight: 84,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 6,
  },
  boosterItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
    gap: 8,
  },
  boosterItemText: {
    flex: 1,
    color: '#E5E7EB',
    fontSize: 11,
  },
  boosterItemPrice: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '700',
  },
  cameraBox: {
    width: '100%',
    height: 260,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  guideOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  guideFrame: {
    width: '66%',
    height: '84%',
    borderWidth: 2,
    borderColor: '#FACC15',
    borderRadius: 10,
  },
  fallbackText: {
    color: '#E5E7EB',
    fontSize: 13,
    textAlign: 'center',
    padding: 12,
  },
  statusText: {
    marginTop: 10,
    color: '#FDE047',
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    marginTop: 8,
    color: '#FCA5A5',
    backgroundColor: 'rgba(127, 29, 29, 0.5)',
    padding: 8,
    borderRadius: 6,
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  scanBtn: {
    flex: 1,
    backgroundColor: '#059669',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#374151',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  recBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  stopBtn: {
    backgroundColor: '#D97706',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  
});