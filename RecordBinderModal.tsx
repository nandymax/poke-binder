import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  Platform,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { createWorker } from 'tesseract.js';
import { CARD_SETS } from './mockCards';
import {
  Currency,
  Language,
  PokemonCardItem,
  SurpriseCardDraft,
} from './types';

interface RecordBinderModalProps {
  visible: boolean;
  cards: PokemonCardItem[];
  currentSetId: string;
  language: Language;
  currency: Currency;
  usdToBrlRate: number;
  autoSaveOnStop?: boolean;
  onClose: () => void;
  onSaveCardToAlbum: (cardId: string, capturedImageUri?: string) => void;
  onAddSurpriseCardToAlbum: (draft: SurpriseCardDraft) => void;
}

interface ScoredCardMatch {
  card: PokemonCardItem;
  score: number;
  nameScore: number;
  numberScore: number;
}

interface HudSnapshot {
  setLabel: string;
  valueLabel: string;
  boosterTotalLabel: string;
  cardTitle: string;
  cardCode: string;
}

// Configure aqui o seu endpoint de OCR/visão para o APK Android (ex.: https://seu-servidor/ocr)
const NATIVE_OCR_ENDPOINT = 'https://didactic-space-sniffle-xrpjxp9w7prcpwv-5000.app.github.dev/ocr';
const NATIVE_DETECT_INTERVAL_MS = 3500;
const WEB_DETECT_INTERVAL_MS = 2200;

const normalizeText = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9/\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const extractCardNumberCandidate = (ocrRawText: string): string | null => {
  const match = ocrRawText.match(/\b(\d{1,3})\s*\/\s*(\d{2,3})\b/);
  if (!match) return null;
  const numPart = match[1].padStart(3, '0');
  const totalPart = match[2].padStart(3, '0');
  return `${numPart}/${totalPart}`;
};

const extractTitleHint = (ocrRawText: string): string | null => {
  const lines = ocrRawText
    .split(/\r?\n/)
    .map((line) => normalizeText(line))
    .filter((line) => line.length >= 3 && !/^\d+\s*\/\s*\d+$/.test(line));

  if (lines.length === 0) return null;
  const wordLine = lines.find((line) => /[a-z]{3,}/.test(line));
  if (!wordLine) return null;
  return wordLine.slice(0, 48);
};

const rankCardsFromOcrText = (
  ocrRawText: string,
  cards: PokemonCardItem[],
  currentSetId: string
): ScoredCardMatch[] => {
  const cleanText = normalizeText(ocrRawText);
  if (!cleanText || cleanText.length < 3) return [];

  const tokens = cleanText.split(' ').filter((t) => t.length >= 2);
  const codePairMatch = cleanText.match(/\b(\d{1,3})\s*\/\s*(\d{2,3})\b/);
  const detectedNum = codePairMatch ? codePairMatch[1].replace(/^0+/, '') || '0' : null;
  const detectedTotal = codePairMatch ? codePairMatch[2].replace(/^0+/, '') : null;

  const matches: ScoredCardMatch[] = [];

  for (const card of cards) {
    let nameScore = 0;
    let numberScore = 0;

    const namePt = normalizeText(card.namePt);
    const nameEn = normalizeText(card.nameEn);
    const cardNumber = normalizeText(card.cardNumber);
    const [rawNumPart, rawTotalPart] = cardNumber.split('/').map((s) => s.trim());
    const unpaddedNum = rawNumPart ? rawNumPart.replace(/^0+/, '') || '0' : '';
    const unpaddedTotal = rawTotalPart ? rawTotalPart.replace(/^0+/, '') : '';

    if (namePt.length >= 3 && cleanText.includes(namePt)) {
      nameScore += 120 + Math.min(30, namePt.length);
    }
    if (nameEn.length >= 3 && cleanText.includes(nameEn)) {
      nameScore += 120 + Math.min(30, nameEn.length);
    }

    const nameWords = `${namePt} ${nameEn}`
      .split(' ')
      .filter((w, idx, arr) => w.length >= 2 && arr.indexOf(w) === idx);

    for (const word of nameWords) {
      if (word.length < 3 && !['ex', 'ir', 'ur', 'hr'].includes(word)) continue;
      if (tokens.includes(word)) {
        const isQualifier = ['mega', 'ex', 'sir', 'hr', 'ur', 'ir'].includes(word);
        nameScore += isQualifier ? 26 : word.length >= 4 ? 22 : 12;
      }
    }

    if (cardNumber && cleanText.includes(cardNumber)) {
      numberScore += 65;
    } else if (detectedNum && unpaddedNum && detectedNum === unpaddedNum) {
      if (detectedTotal && unpaddedTotal && detectedTotal === unpaddedTotal) {
        numberScore += 55;
      } else {
        numberScore += 35;
      }
    }

    const setBonus = card.setId === currentSetId ? 8 : 0;
    const totalScore = nameScore + numberScore + setBonus;

    if (nameScore >= 22 || totalScore >= 65) {
      matches.push({
        card,
        score: totalScore,
        nameScore,
        numberScore,
      });
    }
  }

  return matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.nameScore - a.nameScore;
  });
};

export const RecordBinderModal: React.FC<RecordBinderModalProps> = ({
  visible,
  cards,
  currentSetId,
  language,
  currency,
  usdToBrlRate,
  autoSaveOnStop = true,
  onClose,
  onSaveCardToAlbum,
  onAddSurpriseCardToAlbum,
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [detectedCardId, setDetectedCardId] = useState<string | null>(null);
  const [boosterTotalUsd, setBoosterTotalUsd] = useState<number>(0);
  const [candidateMatches, setCandidateMatches] = useState<ScoredCardMatch[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);

  const [surpriseCandidate, setSurpriseCandidate] = useState<SurpriseCardDraft | null>(
    null
  );
  const [surpriseNameInput, setSurpriseNameInput] = useState('');
  const [surprisePriceInput, setSurprisePriceInput] = useState('0');

  const nativeCameraRef = useRef<CameraView | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const autoSaveRef = useRef<boolean>(autoSaveOnStop);
  const ocrWorkerRef = useRef<Awaited<ReturnType<typeof createWorker>> | null>(null);
  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordRafRef = useRef<number | null>(null);
  const autoDetectIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoDetectBusyRef = useRef<boolean>(false);
  const savedCardIdsDuringSessionRef = useRef<Set<string>>(new Set());
  const countedCardIdsInBoosterRef = useRef<Set<string>>(new Set());
  const resetValueTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    autoSaveRef.current = autoSaveOnStop;
  }, [autoSaveOnStop]);

  const activeCard = useMemo(
    () => (detectedCardId ? cards.find((c) => c.id === detectedCardId) ?? null : null),
    [cards, detectedCardId]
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

  const zeroValueLabel = useMemo(() => formatMoney(0), [currency, usdToBrlRate]);

  const formatTimer = (totalSec: number) => {
    const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const getSetName = (setId: string) => {
    const found = CARD_SETS.find((s) => s.id === setId);
    if (!found) return setId;
    return language === 'pt' ? found.namePt : found.nameEn;
  };

  const resetCardDisplayToZero = () => {
    if (resetValueTimeoutRef.current !== null) {
      clearTimeout(resetValueTimeoutRef.current);
      resetValueTimeoutRef.current = null;
    }
    setDetectedCardId(null);
  };

  const scheduleValueResetAfterShow = () => {
    if (resetValueTimeoutRef.current !== null) {
      clearTimeout(resetValueTimeoutRef.current);
    }
    resetValueTimeoutRef.current = setTimeout(() => {
      setDetectedCardId(null);
      resetValueTimeoutRef.current = null;
    }, 1800);
  };

  const addToBoosterTotal = (key: string, priceUsd: number) => {
    if (!countedCardIdsInBoosterRef.current.has(key)) {
      countedCardIdsInBoosterRef.current.add(key);
      setBoosterTotalUsd((prev) => prev + Math.max(0, priceUsd));
    }
  };

  const hudPriceText = activeCard
    ? formatMoney(activeCard.priceUsd)
    : surpriseCandidate
    ? `${formatMoney(surpriseCandidate.priceUsd)} (Surpresa)`
    : zeroValueLabel;

  const boosterTotalFormatted = formatMoney(boosterTotalUsd);
  const boosterTotalHudText =
    language === 'pt'
      ? `Total booster: ${boosterTotalFormatted}`
      : `Booster total: ${boosterTotalFormatted}`;

  const hudTitleText = activeCard
    ? language === 'pt'
      ? activeCard.namePt
      : activeCard.nameEn
    : surpriseCandidate
    ? `${surpriseCandidate.namePt} • ${surpriseCandidate.cardNumber}`
    : language === 'pt'
    ? 'A aguardar próxima carta...'
    : 'Waiting for next card...';

  const hudSnapshotRef = useRef<HudSnapshot>({
    setLabel: getSetName(currentSetId),
    valueLabel: zeroValueLabel,
    boosterTotalLabel: boosterTotalHudText,
    cardTitle: hudTitleText,
    cardCode: '',
  });

  useEffect(() => {
    hudSnapshotRef.current = {
      setLabel: getSetName(activeCard?.setId ?? currentSetId),
      valueLabel: hudPriceText,
      boosterTotalLabel: boosterTotalHudText,
      cardTitle: hudTitleText,
      cardCode: activeCard ? `#${activeCard.albumSlot} • ${activeCard.cardNumber}` : '',
    };
  }, [
    activeCard,
    currentSetId,
    language,
    currency,
    usdToBrlRate,
    surpriseCandidate,
    hudPriceText,
    boosterTotalHudText,
    hudTitleText,
  ]);

  const cleanupRecordingTimers = () => {
    if (recordRafRef.current !== null) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }
    if (autoDetectIntervalRef.current !== null) {
      clearInterval(autoDetectIntervalRef.current);
      autoDetectIntervalRef.current = null;
    }
    if (resetValueTimeoutRef.current !== null) {
      clearTimeout(resetValueTimeoutRef.current);
      resetValueTimeoutRef.current = null;
    }
    autoDetectBusyRef.current = false;
  };

  const drawCompositeFrame = () => {
    const videoEl = videoRef.current;
    const canvas = recordCanvasRef.current;
    if (!videoEl || !canvas || !videoEl.videoWidth || !videoEl.videoHeight) {
      return;
    }

    const width = Math.min(1280, videoEl.videoWidth);
    const height = Math.round((videoEl.videoHeight / videoEl.videoWidth) * width);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const snap = hudSnapshotRef.current;

    ctx.drawImage(videoEl, 0, 0, width, height);

    const topBarHeight = Math.max(74, Math.round(height * 0.15));
    const topBarY = 12;

    ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
    ctx.fillRect(12, topBarY, width - 24, topBarHeight);

    const valueFontSize = Math.max(26, Math.min(42, Math.round(width * 0.045)));
    ctx.fillStyle = '#FDE047';
    ctx.font = `900 ${valueFontSize}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      snap.valueLabel,
      width / 2,
      topBarY + Math.round(topBarHeight * 0.52)
    );

    const totalFontSize = Math.max(13, Math.min(20, Math.round(width * 0.022)));
    ctx.fillStyle = '#86EFAC';
    ctx.font = `800 ${totalFontSize}px Arial, sans-serif`;
    ctx.fillText(
      snap.boosterTotalLabel,
      width / 2,
      topBarY + Math.round(topBarHeight * 0.84)
    );

    const hasCardDetails = Boolean(activeCard || surpriseCandidate);
    const bottomBarHeight = hasCardDetails
      ? Math.max(64, Math.round(height * 0.13))
      : Math.max(52, Math.round(height * 0.11));
    const bottomY = height - bottomBarHeight - 12;

    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.fillRect(12, bottomY, width - 24, bottomBarHeight);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#93C5FD';
    const setFontSize = Math.max(15, Math.min(22, Math.round(width * 0.024)));
    ctx.font = `bold ${setFontSize}px Arial, sans-serif`;

    if (hasCardDetails) {
      ctx.fillText(snap.setLabel, 24, bottomY + Math.round(bottomBarHeight * 0.38));

      ctx.fillStyle = '#FFFFFF';
      const detailFontSize = Math.max(13, Math.min(18, Math.round(width * 0.02)));
      ctx.font = `bold ${detailFontSize}px Arial, sans-serif`;
      const cardLine = snap.cardCode
        ? `${snap.cardTitle} • ${snap.cardCode}`
        : snap.cardTitle;
      ctx.fillText(cardLine, 24, bottomY + Math.round(bottomBarHeight * 0.76));
    } else {
      ctx.fillText(
        snap.setLabel,
        24,
        bottomY + bottomBarHeight / 2 + Math.round(setFontSize * 0.34)
      );
    }
  };

  const getOcrWorker = async () => {
    if (ocrWorkerRef.current) return ocrWorkerRef.current;
    const worker = await createWorker('eng+por');
    ocrWorkerRef.current = worker;
    return worker;
  };

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCameraNative = async () => {
    setCameraError(null);
    try {
      const granted =
        permission?.granted || (await requestPermission())?.granted;
      if (!granted) {
        setCameraError(
          language === 'pt'
            ? 'Permissão de câmara negada. Ative nas definições do Android.'
            : 'Camera permission denied. Enable it in Android settings.'
        );
        setCameraActive(false);
        return;
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        language === 'pt'
          ? 'Não foi possível iniciar a câmara no Android.'
          : 'Could not start camera on Android.'
      );
      setCameraActive(false);
    }
  };

  const startCameraWeb = async () => {
    setCameraError(null);
    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        language === 'pt'
          ? 'Câmara ao vivo não disponível neste navegador.'
          : 'Live camera unavailable in this browser.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError(
        language === 'pt'
          ? 'Não foi possível aceder à câmara. Verifique a permissão no navegador.'
          : 'Could not access camera. Check browser camera permissions.'
      );
    }
  };

  useEffect(() => {
    if (visible) {
      resetCardDisplayToZero();
      setBoosterTotalUsd(0);
      setCandidateMatches([]);
      setSurpriseCandidate(null);
      setSurpriseNameInput('');
      setSurprisePriceInput('0');
      setStatusNotice(null);
      setRecordedVideoUrl(null);
      savedCardIdsDuringSessionRef.current.clear();
      countedCardIdsInBoosterRef.current.clear();

      if (Platform.OS === 'web') {
        void startCameraWeb();
      } else {
        void startCameraNative();
      }
    } else {
      if (isRecording) {
        stopRecording();
      }
      cleanupRecordingTimers();
      stopCameraStream();
      setSecondsElapsed(0);
      setIsRecording(false);
    }
    return () => {
      cleanupRecordingTimers();
      stopCameraStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    return () => {
      if (ocrWorkerRef.current) {
        ocrWorkerRef.current.terminate().catch(() => {});
        ocrWorkerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const captureVideoFrame = (enhanceForOcr = false): string | undefined => {
    if (
      Platform.OS !== 'web' ||
      typeof document === 'undefined' ||
      !videoRef.current ||
      !cameraActive
    ) {
      return undefined;
    }

    const videoEl = videoRef.current;
    if (!videoEl.videoWidth || !videoEl.videoHeight) return undefined;

    const canvas = document.createElement('canvas');
    const maxWidth = enhanceForOcr ? 960 : 720;
    const scale = Math.min(1, maxWidth / videoEl.videoWidth);
    canvas.width = Math.round(videoEl.videoWidth * scale);
    canvas.height = Math.round(videoEl.videoHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (enhanceForOcr && 'filter' in ctx) {
      ctx.filter = 'grayscale(100%) contrast(135%) brightness(105%)';
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    if ('filter' in ctx) {
      ctx.filter = 'none';
    }

    return canvas.toDataURL('image/jpeg', enhanceForOcr ? 0.86 : 0.8);
  };

  const recognizeNativePhotoText = async (base64Image?: string): Promise<string> => {
    if (!base64Image || !NATIVE_OCR_ENDPOINT) return '';
    try {
      const response = await fetch(NATIVE_OCR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64Image }),
      });
      if (!response.ok) return '';
      const data = await response.json();
      return typeof data?.text === 'string' ? data.text : '';
    } catch {
      return '';
    }
  };

  const commitMatchedCard = (card: PokemonCardItem, frameUri?: string) => {
    setDetectedCardId(card.id);
    setCandidateMatches([]);
    setSurpriseCandidate(null);
    addToBoosterTotal(card.id, card.priceUsd);
    scheduleValueResetAfterShow();

    if (autoSaveRef.current && !savedCardIdsDuringSessionRef.current.has(card.id)) {
      savedCardIdsDuringSessionRef.current.add(card.id);
      onSaveCardToAlbum(card.id, frameUri);
    }

    const cardName = language === 'pt' ? card.namePt : card.nameEn;
    const setName = getSetName(card.setId);
    setStatusNotice(
      language === 'pt'
        ? `Guardada no álbum: ${cardName} (${setName}) • ${formatMoney(card.priceUsd)}`
        : `Saved to binder: ${cardName} (${setName}) • ${formatMoney(card.priceUsd)}`
    );
  };

  const applyRecognizedText = (
    recognizedText: string,
    displayFrameUri?: string,
    ocrFrameUri?: string
  ) => {
    const ranked = rankCardsFromOcrText(recognizedText, cards, currentSetId);
    const topMatch = ranked[0];
    const runnerUp = ranked[1];

    if (topMatch && topMatch.nameScore >= 40) {
      const hasCloseSameNameRival =
        runnerUp &&
        runnerUp.nameScore >= 40 &&
        topMatch.score - runnerUp.score < 20;

      if (!hasCloseSameNameRival) {
        commitMatchedCard(topMatch.card, displayFrameUri ?? ocrFrameUri);
        return;
      }

      resetCardDisplayToZero();
      setCandidateMatches(ranked.slice(0, 4));
      setStatusNotice(
        language === 'pt'
          ? 'Mais de uma versão encontrada — toque na carta certa abaixo:'
          : 'Multiple versions found — tap the right card below:'
      );
      return;
    }

    resetCardDisplayToZero();

    const candidateCode = extractCardNumberCandidate(recognizedText);
    const titleHint = extractTitleHint(recognizedText);
    if ((titleHint || candidateCode) && !surpriseCandidate) {
      const defaultName = titleHint
        ? `Carta Surpresa (${titleHint})`
        : `Carta Surpresa (${candidateCode})`;

      setSurpriseCandidate({
        namePt: defaultName,
        nameEn: titleHint
          ? `Surprise Card (${titleHint})`
          : `Surprise Card (${candidateCode})`,
        cardNumber: candidateCode ?? 'SURPRESA',
        priceUsd: 0,
        imageUrl: displayFrameUri ?? ocrFrameUri ?? '',
      });
      setSurpriseNameInput(defaultName);
      setSurprisePriceInput('0');
    }
  };

  const runAutoDetectionTick = async () => {
    if (autoDetectBusyRef.current) return;

    autoDetectBusyRef.current = true;
    setIsScanning(true);

    try {
      if (Platform.OS === 'web') {
        const displayFrameUri = captureVideoFrame(false);
        const ocrFrameUri = captureVideoFrame(true);
        if (!ocrFrameUri) return;

        const worker = await getOcrWorker();
        const result = await worker.recognize(ocrFrameUri);
        const recognizedText = result?.data?.text ?? '';
        applyRecognizedText(recognizedText, displayFrameUri, ocrFrameUri);
        return;
      }

      if (!nativeCameraRef.current || !permission?.granted || !cameraActive) {
        return;
      }

      const photo = await nativeCameraRef.current.takePictureAsync({
        quality: 0.65,
        base64: true,
        skipProcessing: true,
      });
      if (!photo?.uri) return;

      const recognizedText = await recognizeNativePhotoText(photo.base64);
      if (!recognizedText) return;

      applyRecognizedText(recognizedText, photo.uri, photo.uri);
    } catch {
      resetCardDisplayToZero();
    } finally {
      setIsScanning(false);
      autoDetectBusyRef.current = false;
    }
  };

  const handleConfirmSurpriseSave = () => {
    if (!surpriseCandidate) return;
    const cleanName = surpriseNameInput.trim() || surpriseCandidate.namePt;
    const parsedPrice = Number(surprisePriceInput.replace(',', '.'));
    const validPrice =
      Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;

    onAddSurpriseCardToAlbum({
      ...surpriseCandidate,
      namePt: cleanName,
      nameEn: cleanName,
      priceUsd: validPrice,
    });

    addToBoosterTotal(`surprise-${cleanName}-${surpriseCandidate.cardNumber}`, validPrice);

    setStatusNotice(
      language === 'pt'
        ? `Carta surpresa guardada no álbum: ${cleanName} (${formatMoney(validPrice)})`
        : `Surprise card saved to binder: ${cleanName} (${formatMoney(validPrice)})`
    );
    setSurpriseCandidate(null);
    resetCardDisplayToZero();
  };

  const startRecording = () => {
    setRecordedVideoUrl(null);
    setCandidateMatches([]);
    setSurpriseCandidate(null);
    setBoosterTotalUsd(0);
    resetCardDisplayToZero();
    savedCardIdsDuringSessionRef.current.clear();
    countedCardIdsInBoosterRef.current.clear();
    cleanupRecordingTimers();

    setStatusNotice(
      language === 'pt'
        ? 'A gravar abertura do booster... toque em Parar Gravação quando terminar.'
        : 'Recording booster opening... tap Stop Recording when finished.'
    );
    setSecondsElapsed(0);
    setIsRecording(true);

    if (
      Platform.OS === 'web' &&
      streamRef.current &&
      typeof MediaRecorder !== 'undefined' &&
      typeof document !== 'undefined'
    ) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 480;
        recordCanvasRef.current = canvas;

        const renderTick = () => {
          drawCompositeFrame();
          recordRafRef.current = requestAnimationFrame(renderTick);
        };
        recordRafRef.current = requestAnimationFrame(renderTick);

        const compositeStream = canvas.captureStream(24);
        chunksRef.current = [];
        const recorder = new MediaRecorder(compositeStream);

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };
        recorder.onstop = () => {
          cleanupRecordingTimers();
          const blob = new Blob(chunksRef.current, { type: 'video/webm' });
          setRecordedVideoUrl(URL.createObjectURL(blob));
        };
        recorder.start(500);
        recorderRef.current = recorder;

        autoDetectIntervalRef.current = setInterval(() => {
          void runAutoDetectionTick();
        }, WEB_DETECT_INTERVAL_MS);
      } catch {
        cleanupRecordingTimers();
      }
      return;
    }

    autoDetectIntervalRef.current = setInterval(() => {
      void runAutoDetectionTick();
    }, NATIVE_DETECT_INTERVAL_MS);
  };

  const stopRecording = () => {
    setIsRecording(false);
    cleanupRecordingTimers();
    resetCardDisplayToZero();

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        if (typeof recorderRef.current.requestData === 'function') {
          recorderRef.current.requestData();
        }
        recorderRef.current.stop();
      } catch {
        // Ignora erro ao parar
      }
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {language === 'pt'
                ? 'Gravar Abertura de Booster'
                : 'Record Booster Opening'}
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.previewBox}>
            {Platform.OS === 'web' && cameraActive ? (
              <video
                ref={(el) => {
                  videoRef.current = el;
                }}
                muted
                playsInline
                style={
                  {
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    zIndex: 0,
                  } as any
                }
              />
            ) : Platform.OS !== 'web' && permission?.granted && cameraActive ? (
              <CameraView
                ref={nativeCameraRef}
                facing="back"
                style={StyleSheet.absoluteFill}
              />
            ) : activeCard ? (
              <Image
                source={{ uri: activeCard.imageUrl }}
                style={styles.fallbackImage}
                resizeMode="contain"
              />
            ) : null}

            <View style={styles.hudTop}>
              <View style={styles.recBadge}>
                <View
                  style={[
                    styles.recDot,
                    { backgroundColor: isRecording ? '#EF4444' : '#22C55E' },
                  ]}
                />
                <Text style={styles.recText}>
                  {isRecording
                    ? `REC ${formatTimer(secondsElapsed)}`
                    : isScanning
                    ? 'AUTO...'
                    : 'BOOSTER CAM'}
                </Text>
              </View>

              <View style={styles.priceHud}>
                <Text style={styles.priceHudLabel}>
                  {language === 'pt' ? 'Valor da carta' : 'Card value'}
                </Text>
                <Text style={styles.priceHudValue}>{hudPriceText}</Text>
                <Text style={styles.boosterTotalText}>{boosterTotalHudText}</Text>
              </View>
            </View>

            <View style={styles.hudBottom}>
              <Text style={styles.hudSetLabel} numberOfLines={1}>
                {getSetName(activeCard?.setId ?? currentSetId)}
              </Text>
              <Text style={styles.hudCardName} numberOfLines={1}>
                {hudTitleText}
              </Text>
              {activeCard && (
                <Text style={styles.hudCardMeta}>
                  #{activeCard.albumSlot} • {activeCard.cardNumber}
                </Text>
              )}
            </View>
          </View>

          {cameraError && <Text style={styles.errorText}>{cameraError}</Text>}

          {statusNotice && (
            <View style={styles.savedBanner}>
              <Text style={styles.savedBannerText}>{statusNotice}</Text>
            </View>
          )}

          {candidateMatches.length > 0 && (
            <View style={styles.candidatesBox}>
              {candidateMatches.map(({ card }) => (
                <TouchableOpacity
                  key={card.id}
                  style={styles.candidateRow}
                  onPress={() =>
                    commitMatchedCard(card, captureVideoFrame(false))
                  }
                >
                  <Text style={styles.candidateName} numberOfLines={1}>
                    {language === 'pt' ? card.namePt : card.nameEn} ({card.cardNumber})
                  </Text>
                  <Text style={styles.candidatePrice}>
                    {formatMoney(card.priceUsd)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {surpriseCandidate && (
            <View style={styles.surpriseBox}>
              <Text style={styles.surpriseTitle}>
                ★{' '}
                {language === 'pt'
                  ? 'Carta Surpresa'
                  : 'Surprise Card'}{' '}
                ({surpriseCandidate.cardNumber})
              </Text>
              <TextInput
                style={styles.surpriseInput}
                value={surpriseNameInput}
                onChangeText={setSurpriseNameInput}
                placeholder={
                  language === 'pt'
                    ? 'Nome da carta surpresa...'
                    : 'Surprise card name...'
                }
                placeholderTextColor="#6B7280"
              />
              <View style={styles.surpriseRow}>
                <TextInput
                  style={[styles.surpriseInput, { flex: 1, marginBottom: 0 }]}
                  value={surprisePriceInput}
                  onChangeText={setSurprisePriceInput}
                  placeholder={
                    language === 'pt' ? 'Valor aprox. USD' : 'Est. USD value'
                  }
                  placeholderTextColor="#6B7280"
                />
                <TouchableOpacity
                  style={styles.surpriseSaveBtn}
                  onPress={handleConfirmSurpriseSave}
                >
                  <Text style={styles.btnText}>
                    {language === 'pt' ? '+ Guardar Surpresa' : '+ Save Surprise'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={styles.recordControls}>
            {!isRecording ? (
              <TouchableOpacity
                style={styles.recordBtn}
                onPress={startRecording}
              >
                <Text style={styles.btnText}>
                  ● {language === 'pt' ? 'Iniciar Gravação' : 'Start Recording'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.stopBtn}
                onPress={stopRecording}
              >
                <Text style={styles.btnText}>
                  ■ {language === 'pt' ? 'Parar Gravação' : 'Stop Recording'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {recordedVideoUrl && Platform.OS === 'web' && (
            <View style={styles.videoReadyBox}>
              <Text style={styles.videoReadyText}>
                {language === 'pt' ? 'Vídeo pronto:' : 'Video ready:'}
              </Text>
              <a
                href={recordedVideoUrl}
                download="abertura-booster.webm"
                style={{ color: '#1D4ED8', fontWeight: 700, fontSize: 12 }}
              >
                {language === 'pt'
                  ? 'Transferir vídeo (.webm)'
                  : 'Download video (.webm)'}
              </a>
            </View>
          )}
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
    padding: 14,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '92%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontWeight: '700',
    color: '#374151',
  },
  previewBox: {
    width: '100%',
    height: 280,
    borderRadius: 10,
    backgroundColor: '#090D16',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    padding: 10,
    marginBottom: 10,
  },
  fallbackImage: {
    ...StyleSheet.absoluteFill,
    opacity: 0.45,
  },
  hudTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  recBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 6,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  recText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  priceHud: {
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1.5,
    borderColor: '#FBBF24',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'flex-end',
  },
  priceHudLabel: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  priceHudValue: {
    color: '#FDE047',
    fontSize: 19,
    fontWeight: '900',
  },
  boosterTotalText: {
    color: '#86EFAC',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  hudBottom: {
    backgroundColor: 'rgba(9, 13, 22, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    zIndex: 2,
  },
  hudSetLabel: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  hudCardName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  hudCardMeta: {
    color: '#E5E7EB',
    fontSize: 11,
    marginTop: 2,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  savedBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  savedBannerText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '600',
  },
  candidatesBox: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 6,
    marginBottom: 8,
    gap: 4,
    backgroundColor: '#F9FAFB',
  },
  candidateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  candidateName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
    marginRight: 8,
  },
  candidatePrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
  },
  surpriseBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  surpriseTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 6,
  },
  surpriseInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 12,
    color: '#111827',
    marginBottom: 6,
  },
  surpriseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  surpriseSaveBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
  },
  recordControls: {
    flexDirection: 'row',
    gap: 8,
  },
  recordBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  stopBtn: {
    flex: 1,
    backgroundColor: '#111827',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  videoReadyBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  videoReadyText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
});