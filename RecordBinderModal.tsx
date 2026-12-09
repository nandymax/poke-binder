import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Platform,
} from 'react-native';
import { createWorker } from 'tesseract.js';
import { Currency, Language, PokemonCardItem } from './types';

interface RecordBinderModalProps {
  visible: boolean;
  cards: PokemonCardItem[];
  language: Language;
  currency: Currency;
  usdToBrlRate: number;
  autoSaveOnStop?: boolean;
  onClose: () => void;
  onSaveCardToAlbum: (cardId: string, capturedImageUri?: string) => void;
}

const normalizeText = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9/\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const matchCardFromOcrText = (
  ocrRawText: string,
  cards: PokemonCardItem[]
): PokemonCardItem | null => {
  const cleanText = normalizeText(ocrRawText);
  if (!cleanText || cleanText.length < 2) return null;

  let bestCard: PokemonCardItem | null = null;
  let bestScore = 0;

  for (const card of cards) {
    let score = 0;
    const namePt = normalizeText(card.namePt);
    const nameEn = normalizeText(card.nameEn);
    const cardNumber = normalizeText(card.cardNumber);
    const numberPrefix = cardNumber.split('/')[0]?.trim();

    if (cardNumber && cleanText.includes(cardNumber)) {
      score += 100;
    } else if (numberPrefix && numberPrefix.length >= 2) {
      const numRegex = new RegExp(`\\b0*${numberPrefix.replace(/^0+/, '')}\\b`, 'i');
      if (numRegex.test(cleanText)) {
        score += 45;
      }
    }

    if (namePt.length >= 3 && cleanText.includes(namePt)) {
      score += 75;
    }
    if (nameEn.length >= 3 && cleanText.includes(nameEn)) {
      score += 75;
    }

    const wordsPt = namePt.split(' ').filter((w) => w.length >= 4);
    for (const w of wordsPt) {
      if (cleanText.includes(w)) score += 20;
    }

    const wordsEn = nameEn.split(' ').filter((w) => w.length >= 4);
    for (const w of wordsEn) {
      if (cleanText.includes(w)) score += 20;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  return bestScore >= 40 ? bestCard : null;
};

export const RecordBinderModal: React.FC<RecordBinderModalProps> = ({
  visible,
  cards,
  language,
  currency,
  usdToBrlRate,
  autoSaveOnStop = true,
  onClose,
  onSaveCardToAlbum,
}) => {
  const [query, setQuery] = useState('');
  const [detectedCardId, setDetectedCardId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const autoSaveRef = useRef<boolean>(autoSaveOnStop);
  const ocrWorkerRef = useRef<Awaited<ReturnType<typeof createWorker>> | null>(null);

  useEffect(() => {
    autoSaveRef.current = autoSaveOnStop;
  }, [autoSaveOnStop]);

  const activeCard = useMemo(
    () => (detectedCardId ? cards.find((c) => c.id === detectedCardId) ?? null : null),
    [cards, detectedCardId]
  );

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cards.slice(0, 12);
    return cards
      .filter(
        (c) =>
          c.namePt.toLowerCase().includes(q) ||
          c.nameEn.toLowerCase().includes(q) ||
          c.cardNumber.toLowerCase().includes(q) ||
          String(c.albumSlot) === q
      )
      .slice(0, 12);
  }, [cards, query]);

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

  const startCameraWeb = async () => {
    setCameraError(null);
    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        language === 'pt'
          ? 'Câmera ao vivo não disponível neste ambiente; use a busca/lista abaixo se precisar.'
          : 'Live camera unavailable in this environment; use search/list below if needed.'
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
          ? 'Não foi possível acessar a câmera. Verifique a permissão no navegador.'
          : 'Could not access camera. Check browser camera permissions.'
      );
    }
  };

  useEffect(() => {
    if (visible) {
      setDetectedCardId(null);
      setQuery('');
      setStatusNotice(null);
      setRecordedVideoUrl(null);
      startCameraWeb();
    } else {
      if (isRecording) {
        stopRecording(false);
      }
      stopCameraStream();
      setSecondsElapsed(0);
      setIsRecording(false);
    }
    return () => {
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

  const captureFrameDataUrl = (): string | undefined => {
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
    const maxWidth = 720;
    const scale = Math.min(1, maxWidth / videoEl.videoWidth);
    canvas.width = Math.round(videoEl.videoWidth * scale);
    canvas.height = Math.round(videoEl.videoHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  };

  const identifyAndSaveFromCamera = async () => {
    if (isScanning) return;
    const frameUri = captureFrameDataUrl();

    if (!frameUri || Platform.OS !== 'web') {
      setStatusNotice(
        language === 'pt'
          ? 'Sem frame da câmera disponível para leitura automática.'
          : 'No camera frame available for automatic recognition.'
      );
      return;
    }

    setIsScanning(true);
    setStatusNotice(
      language === 'pt'
        ? 'Lendo carta na câmera...'
        : 'Scanning card from camera...'
    );

    try {
      const worker = await getOcrWorker();
      const result = await worker.recognize(frameUri);
      const recognizedText = result?.data?.text ?? '';
      const matched = matchCardFromOcrText(recognizedText, cards);

      if (!matched) {
        setStatusNotice(
          language === 'pt'
            ? 'Carta não identificada com clareza. Aproxime a carta/número ou toque na lista abaixo.'
            : 'Card not clearly recognized. Move card/number closer or tap the list below.'
        );
        return;
      }

      setDetectedCardId(matched.id);
      onSaveCardToAlbum(matched.id, frameUri);

      const cardName = language === 'pt' ? matched.namePt : matched.nameEn;
      setStatusNotice(
        language === 'pt'
          ? `Identificada e salva: ${cardName} (${formatMoney(matched.priceUsd)})`
          : `Identified & saved: ${cardName} (${formatMoney(matched.priceUsd)})`
      );
    } catch {
      setStatusNotice(
        language === 'pt'
          ? 'Falha na leitura automática da imagem.'
          : 'Automatic image recognition failed.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const startRecording = () => {
    setRecordedVideoUrl(null);
    setStatusNotice(
      language === 'pt'
        ? 'Gravando... ao parar, a câmera tentará identificar e salvar.'
        : 'Recording... on stop, camera will identify and save.'
    );
    setSecondsElapsed(0);
    setIsRecording(true);

    if (
      Platform.OS === 'web' &&
      streamRef.current &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        chunksRef.current = [];
        const recorder = new MediaRecorder(streamRef.current);
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: 'video/webm' });
          setRecordedVideoUrl(URL.createObjectURL(blob));
        };
        recorder.start();
        recorderRef.current = recorder;
      } catch {
        // Mantém cronômetro ativo mesmo sem MediaRecorder
      }
    }
  };

  const stopRecording = (shouldAutoSave = autoSaveRef.current) => {
    setIsRecording(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignora erro ao parar
      }
    }

    if (shouldAutoSave) {
      void identifyAndSaveFromCamera();
    }
  };

  const handleManualPickFallback = (card: PokemonCardItem) => {
    const frameUri = captureFrameDataUrl();
    setDetectedCardId(card.id);
    onSaveCardToAlbum(card.id, frameUri);
    const cardName = language === 'pt' ? card.namePt : card.nameEn;
    setStatusNotice(
      language === 'pt'
        ? `Salva no álbum: ${cardName} (${formatMoney(card.priceUsd)})`
        : `Saved to binder: ${cardName} (${formatMoney(card.priceUsd)})`
    );
  };

  const formatTimer = (totalSec: number) => {
    const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${mins}:${secs}`;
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
                ? 'Gravar & Identificar Carta'
                : 'Record & Auto-Identify'}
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
                    ? 'LENDO...'
                    : 'AUTO CAM'}
                </Text>
              </View>

              <View style={styles.priceHud}>
                <Text style={styles.priceHudLabel}>
                  {language === 'pt' ? 'Valor aprox.' : 'Est. value'}
                </Text>
                <Text style={styles.priceHudValue}>
                  {activeCard
                    ? formatMoney(activeCard.priceUsd)
                    : language === 'pt'
                    ? 'Aponte a carta'
                    : 'Point card'}
                </Text>
              </View>
            </View>

            <View style={styles.hudBottom}>
              <Text style={styles.hudCardName} numberOfLines={1}>
                {activeCard
                  ? language === 'pt'
                    ? activeCard.namePt
                    : activeCard.nameEn
                  : language === 'pt'
                  ? 'Mostre a carta na câmera e grave ou capture'
                  : 'Show card to camera and record or capture'}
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

          <View style={styles.recordControls}>
            {!isRecording ? (
              <TouchableOpacity
                style={styles.recordBtn}
                disabled={isScanning}
                onPress={startRecording}
              >
                <Text style={styles.btnText}>
                  ● {language === 'pt' ? 'Iniciar Gravação' : 'Start Recording'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.stopBtn}
                onPress={() => stopRecording(true)}
              >
                <Text style={styles.btnText}>
                  ■ {language === 'pt' ? 'Parar & Identificar' : 'Stop & Scan'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.saveNowBtn}
              disabled={isScanning}
              onPress={() => void identifyAndSaveFromCamera()}
            >
              <Text style={styles.btnText}>
                {isScanning
                  ? language === 'pt'
                    ? 'Lendo...'
                    : 'Scanning...'
                  : language === 'pt'
                  ? 'Identificar & Salvar'
                  : 'Scan & Save'}
              </Text>
            </TouchableOpacity>
          </View>

          {recordedVideoUrl && Platform.OS === 'web' && (
            <View style={styles.videoReadyBox}>
              <Text style={styles.videoReadyText}>
                {language === 'pt' ? 'Vídeo gravado:' : 'Recorded video:'}
              </Text>
              <a
                href={recordedVideoUrl}
                download="poke-binder-gravacao.webm"
                style={{ color: '#1D4ED8', fontWeight: 700, fontSize: 12 }}
              >
                {language === 'pt' ? 'Baixar vídeo (.webm)' : 'Download video (.webm)'}
              </a>
            </View>
          )}

          <Text style={styles.fallbackHint}>
            {language === 'pt'
              ? 'Atalho manual (caso a câmera não leia o texto):'
              : 'Manual fallback (if camera text is unreadable):'}
          </Text>

          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={
              language === 'pt'
                ? 'Buscar carta (nome ou nº)...'
                : 'Search card (name or #)...'
            }
            placeholderTextColor="#6B7280"
          />

          <ScrollView style={styles.cardList} nestedScrollEnabled>
            {filteredCards.map((item) => {
              const selected = item.id === activeCard?.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.cardOption, selected && styles.cardOptionActive]}
                  onPress={() => handleManualPickFallback(item)}
                >
                  <Text style={styles.cardOptionName} numberOfLines={1}>
                    #{item.albumSlot} {language === 'pt' ? item.namePt : item.nameEn}
                  </Text>
                  <Text style={styles.cardOptionPrice}>
                    {formatMoney(item.priceUsd)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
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
    maxHeight: '90%',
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
    height: 235,
    borderRadius: 10,
    backgroundColor: '#090D16',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    padding: 10,
    marginBottom: 8,
  },
  fallbackImage: {
    ...StyleSheet.absoluteFill,
    opacity: 0.45,
  },
  hudTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: '#FBBF24',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignItems: 'flex-end',
  },
  priceHudLabel: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '600',
  },
  priceHudValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  hudBottom: {
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    zIndex: 2,
  },
  hudCardName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  hudCardMeta: {
    color: '#D1D5DB',
    fontSize: 11,
  },
  errorText: {
    fontSize: 11,
    color: '#B45309',
    marginBottom: 6,
  },
  savedBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  savedBannerText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '700',
  },
  recordControls: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  recordBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  stopBtn: {
    flex: 1,
    backgroundColor: '#374151',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveNowBtn: {
    flex: 1,
    backgroundColor: '#059669',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  videoReadyBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  videoReadyText: {
    fontSize: 12,
    color: '#1E3A8A',
    fontWeight: '600',
  },
  fallbackHint: {
    fontSize: 11,
    color: '#4B5563',
    marginBottom: 4,
    fontWeight: '600',
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    color: '#111827',
    marginBottom: 8,
  },
  cardList: {
    maxHeight: 130,
  },
  cardOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F9FAFB',
    marginBottom: 5,
  },
  cardOptionActive: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  cardOptionName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
    marginRight: 8,
  },
  cardOptionPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
});