import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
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
  type BoosterPreferences, type BoosterSummary,
} from './boosterTools';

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
}

const MAX_REFERENCE_IMAGES_PER_SCAN = 12;
const MAX_CAPTURE_WIDTH = 900;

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
    rareStartedAtRef.current = Date.now();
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
        ? `${langPt ? 'Atual' : 'Current'}: ${langPt ? lastMatchedEntry.card.namePt : lastMatchedEntry.card.nameEn} - ${formatMoney(lastMatchedEntry.price, language)}`
        : '',
    };
  }, [boosterItems, boosterTotal, lastMatchedEntry, language]);

  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [searchAllSets, setSearchAllSets] = useState(false);

  const downloadRecordedVideo = (recorder: MediaRecorder, chunks: BlobPart[]) => {
    if (chunks.length === 0) return;
    const mimeType = recorder?.mimeType || 'video/webm';
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `booster-${activeSetId || 'set'}-${Date.now()}.${ext}`;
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
    if (Platform.OS !== 'web' || pendingStartRef.current || isRecording || isFinalizing || mediaRecorderRef.current) return;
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
      const opts = { prefs: { ...preferences, watermark: preferences.watermark.trim() }, startedAt: Date.now(), costCents: inputCostCents, currency, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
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
          rareElapsedMs: rareStartedAtRef.current === null ? null : Date.now() - rareStartedAtRef.current,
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
    if (!opts || !mediaRecorderRef.current || scanningRef.current) return;
    const summary = createBoosterSummary(boosterItemsRef.current, {
      id: opts.id, finishedAt: new Date().toISOString(),
      durationSeconds: Math.max(0, Math.round((Date.now() - opts.startedAt) / 1000)),
      currency: opts.currency, format: opts.prefs.format, costCents: opts.costCents,
    });
    recordingOptsRef.current = null;
    const stopped = stopRecording(true);
    setFinishedSummary(summary);
    const nextHistory = [summary, ...history.filter(item => item.id !== summary.id)];
    setHistory(nextHistory);
    if (!saveBoosterHistory(userId, nextHistory)) {
      setStorageNotice(tr('As estatísticas estão visíveis, mas não puderam ser guardadas no navegador.', 'Statistics are visible but could not be saved in this browser.'));
    }
    setStatusMsg(stopped
      ? tr(`Booster finalizado! ${summary.cardCount} cartas • Total: ${formatMoney(summary.totalCents / 100, language)}`, `Booster finished! ${summary.cardCount} cards • Total: ${formatMoney(summary.totalCents / 100, language)}`)
      : tr('Booster registrado; não foi possível concluir o vídeo.', 'Booster recorded; the video could not be finalized.'));
  };

  const stopCamera = () => {
    pendingStartRef.current = null;
    setIsStarting(false);
    setAudioNotice(null);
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

  const handleScanCard = async () => {
    if (Platform.OS !== 'web' || scanningRef.current) return;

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
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const cleanBase64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');

      const candidates = searchAllSets
        ? cards
        : cards.filter((c) => c.setId === activeSetId);

      // Toda a coleção entra na primeira identificação. As referências visuais
      // são selecionadas pela provável carta/variações, e não pelas primeiras posições do álbum.
      const ai = new GoogleGenAI({ apiKey });
      type Match = { matched?: boolean; cardId?: string; confidence?: number; candidateIds?: string[]; reason?: string };
      const capture: InlineImagePart = { inlineData: { mimeType: 'image/jpeg', data: cleanBase64 } };
      const describe = (card: PokemonCardItem) =>
        `id="${card.id}" | coleção="${card.setId}" | número="${card.cardNumber}" | nome="${card.namePt}" | inglês="${card.nameEn}"`;
      const recognize = async (list: PokemonCardItem[], refs: { card: PokemonCardItem; part: InlineImagePart }[] = []): Promise<Match> => {
        const legend = refs.map((entry, i) => `Imagem ${i + 2}: ${describe(entry.card)}`).join('\n');
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: [capture, ...refs.map((entry) => entry.part), `
Identifique a carta Pokémon TCG na primeira imagem (captura). Leia nome, número completo,
tipo e arte. Confirme a versão exata, incluindo coleção Clássica, energias e cartas repetidas.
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
              },
              required: ['matched', 'confidence'],
            },
          },
        });
        return parseJsonSafe<Match>(response.text, { matched: false });
      };

      let parsed = await recognize(candidates);
      const firstCard = candidates.find((card) => card.id === parsed.cardId);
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
      const isConfidentEnough = typeof parsed.confidence === 'number' && parsed.confidence >= 0.65;

      if (session !== scanSessionRef.current) return;
      if (parsed.matched && matchedCard && isConfidentEnough) {
        const unitPrice = matchedCard.priceUsd * (language === 'pt' ? usdToBrlRate : 1);

        setStatusMsg(
          language === 'pt'
            ? `Identificada: ${matchedCard.namePt} (${matchedCard.cardNumber}) • ${formatMoney(unitPrice, language)}`
            : `Matched: ${matchedCard.nameEn} (${matchedCard.cardNumber}) • ${formatMoney(unitPrice, language)}`
        );

        if (boosterMode) {
          if (lastBoosterCardIdRef.current === matchedCard.id) {
            setStatusMsg(language === 'pt' ? 'Já registrada. Mostre a próxima carta ou confirme outra cópia.' : 'Already recorded. Show the next card or confirm another copy.');
            return;
          }

          const newEntry: BoosterEntry = {
            uid: `${matchedCard.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
    if (!visible || !boosterMode || !isRecording) return;

    const timer = setInterval(() => {
      if (!isScanning) {
        void handleScanCard();
      }
    }, 3500);

    return () => clearInterval(timer);
  }, [visible, boosterMode, isRecording, isScanning]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => { if (!isScanning && !isRecording && !isFinalizing) onClose(); }}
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
            <TouchableOpacity style={styles.closeBtn} disabled={isScanning || isRecording || isFinalizing} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalScrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.topControlsRow}>
            <TouchableOpacity
              style={styles.scopeToggle}
              disabled={isScanning || isRecording || isFinalizing || isStarting}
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
              disabled={isRecording || isScanning || isFinalizing || isStarting}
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
                    {`${language === 'pt' ? 'Atual' : 'Current'}: ${
                      language === 'pt'
                        ? lastMatchedEntry.card.namePt
                        : lastMatchedEntry.card.nameEn
                    } - ${formatMoney(
                      lastMatchedEntry.price,
                      language
                    )}`}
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
                disabled={isScanning || isRecording || isFinalizing || isStarting}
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

          {boosterMode && !isRecording && boosterItems.length > 0 && (
            <View style={styles.boosterPanel}>
              <View style={styles.boosterStatsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>
                    {language === 'pt' ? 'CARTA ATUAL' : 'CURRENT CARD'}
                  </Text>
                  <Text style={styles.statValue} numberOfLines={1}>
                    {lastMatchedEntry
                      ? `${
                          language === 'pt'
                            ? lastMatchedEntry.card.namePt
                            : lastMatchedEntry.card.nameEn
                        } (${formatMoney(lastMatchedEntry.price, language)})`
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
                        {language === 'pt' ? entry.card.namePt : entry.card.nameEn}{' '}
                        ({entry.card.cardNumber})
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
              {finishedSummary.bestCard && <Text style={styles.bestCard}>{tr('Carta de maior valor:', 'Highest-value card:')} {language === 'pt' ? finishedSummary.bestCard.namePt : finishedSummary.bestCard.nameEn} · {formatCents(finishedSummary.bestCard.valueCents, finishedSummary.currency, language)}</Text>}
            </View>
          )}

          {boosterMode && !isRecording && !isFinalizing && (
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
                  {stats.bestCard && <Text style={styles.bestCard}>{tr('Melhor carta:', 'Best card:')} {language === 'pt' ? stats.bestCard.namePt : stats.bestCard.nameEn} · {formatCents(stats.bestCard.valueCents, currency, language)}</Text>}
                  {history.length > 0 ? (
                    <View style={styles.historyEntries}>
                      <Text style={styles.fieldLabel}>{tr('Últimas aberturas', 'Recent openings')}</Text>
                      {history.slice(0, 10).map(item => (
                        <View key={item.id} style={styles.historyEntry}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.historyLine}>{new Date(item.finishedAt).toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'short', timeStyle: 'short' })}</Text>
                            <Text style={styles.fieldHint}>{item.cardCount} {tr('cartas', 'cards')} · {item.rareCount} {tr('especiais', 'special')} · {item.format === 'vertical' ? '9:16' : '16:9'}</Text>
                          </View>
                          <Text style={[styles.summaryNumber, styles.positive]}>{formatCents(item.totalCents, item.currency, language)}</Text>
                        </View>
                      ))}
                    </View>
                  ) : <Text style={styles.fieldHint}>{tr('Finalize seu primeiro booster para começar o histórico.', 'Finish your first booster to begin the history.')}</Text>}
                </View>
              )}
            </View>
          )}

          {boosterMode && isRecording && lastMatchedEntry && (
            <TouchableOpacity
              style={styles.scopeToggle}
              disabled={isScanning}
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

          {isStarting && <Text style={styles.statusText}>{tr('Iniciando a gravação… Autorize o microfone se o navegador solicitar.', 'Starting recording… Allow microphone access if prompted.')}</Text>}
          {audioNotice && <Text style={styles.errorText}>{audioNotice}</Text>}
          <View style={styles.actions}>
            {!boosterMode && (
              <TouchableOpacity
                style={[styles.scanBtn, isScanning && styles.disabledBtn]}
                disabled={isScanning}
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
                disabled={isScanning || isFinalizing || isStarting || (!isRecording && invalidCost)}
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

            <TouchableOpacity style={styles.cancelBtn} disabled={isScanning || isRecording || isFinalizing} onPress={onClose}>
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