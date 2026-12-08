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
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const activeCardRef = useRef<PokemonCardItem | null>(null);
  const autoSaveRef = useRef<boolean>(autoSaveOnStop);

  useEffect(() => {
    autoSaveRef.current = autoSaveOnStop;
  }, [autoSaveOnStop]);

  const activeCard = useMemo(
    () => (selectedCardId ? cards.find((c) => c.id === selectedCardId) ?? null : null),
    [cards, selectedCardId]
  );

  useEffect(() => {
    activeCardRef.current = activeCard;
  }, [activeCard]);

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
          ? 'Câmara ao vivo disponível em navegadores compatíveis; podes usar a seleção rápida abaixo.'
          : 'Live camera requires a supported browser; use quick card selection below.'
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
          ? 'Não foi possível aceder à câmara. Podes gravar/capturar no modo rápido mesmo assim.'
          : 'Could not access camera. You can still use quick capture mode.'
      );
    }
  };

  useEffect(() => {
    if (visible) {
      setSelectedCardId(null);
      setQuery('');
      setLastSavedNotice(null);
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
    const maxWidth = 480;
    const scale = Math.min(1, maxWidth / videoEl.videoWidth);
    canvas.width = Math.round(videoEl.videoWidth * scale);
    canvas.height = Math.round(videoEl.videoHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  };

  const saveCardNow = (targetCard: PokemonCardItem | null) => {
    if (!targetCard) {
      setLastSavedNotice(
        language === 'pt'
          ? 'Seleciona primeiro a carta correta na lista antes de salvar.'
          : 'Select the matching card from the list first before saving.'
      );
      return;
    }

    const frameUri = captureFrameDataUrl();
    onSaveCardToAlbum(targetCard.id, frameUri);

    const cardName = language === 'pt' ? targetCard.namePt : targetCard.nameEn;
    setLastSavedNotice(
      language === 'pt'
        ? `Salvo automaticamente no álbum: ${cardName} (${formatMoney(targetCard.priceUsd)})`
        : `Auto-saved to binder: ${cardName} (${formatMoney(targetCard.priceUsd)})`
    );
  };

  const startRecording = () => {
    if (!activeCard) {
      setLastSavedNotice(
        language === 'pt'
          ? 'Seleciona primeiro a carta na lista para exibir o valor e gravar.'
          : 'Select a card from the list first to show its value and record.'
      );
      return;
    }

    setRecordedVideoUrl(null);
    setLastSavedNotice(null);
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
        // Mantém o cronómetro ativo mesmo se o codec não iniciar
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
      saveCardNow(activeCardRef.current);
    }
  };

  const handleCaptureAndSave = () => {
    saveCardNow(activeCard);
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
                ? 'Gravar & Salvar no Álbum'
                : 'Record & Auto-Save'}
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Área de Câmera + HUD com valor aproximado */}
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
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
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

            {/* HUD superior: REC + Valor aproximado da carta */}
            <View style={styles.hudTop}>
              <View style={styles.recBadge}>
                <View
                  style={[
                    styles.recDot,
                    { backgroundColor: isRecording ? '#EF4444' : '#9CA3AF' },
                  ]}
                />
                <Text style={styles.recText}>
                  {isRecording ? `REC ${formatTimer(secondsElapsed)}` : 'PRONTO'}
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
                    ? 'Escolha a carta'
                    : 'Pick a card'}
                </Text>
              </View>
            </View>

            {/* HUD inferior: Nome e número da carta em foco */}
            <View style={styles.hudBottom}>
              <Text style={styles.hudCardName} numberOfLines={1}>
                {activeCard
                  ? language === 'pt'
                    ? activeCard.namePt
                    : activeCard.nameEn
                  : language === 'pt'
                  ? 'Nenhuma carta selecionada — toque abaixo para escolher'
                  : 'No card selected — tap below to choose'}
              </Text>
              {activeCard && (
                <Text style={styles.hudCardMeta}>
                  #{activeCard.albumSlot} • {activeCard.cardNumber}
                </Text>
              )}
            </View>
          </View>

          {cameraError && <Text style={styles.errorText}>{cameraError}</Text>}

          {lastSavedNotice && (
            <View style={styles.savedBanner}>
              <Text style={styles.savedBannerText}>{lastSavedNotice}</Text>
            </View>
          )}

          {/* Controles de gravação e salvamento automático */}
          <View style={styles.recordControls}>
            {!isRecording ? (
              <TouchableOpacity
                style={[
                  styles.recordBtn,
                  !activeCard && styles.disabledBtn,
                ]}
                disabled={!activeCard}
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
                  ■ {language === 'pt' ? 'Parar & Salvar' : 'Stop & Save'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.saveNowBtn,
                !activeCard && styles.disabledBtn,
              ]}
              disabled={!activeCard}
              onPress={handleCaptureAndSave}
            >
              <Text style={styles.btnText}>
                {language === 'pt'
                  ? 'Capturar & Salvar'
                  : 'Capture & Save'}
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

          {/* Seleção explícita da carta para atualizar o valor no HUD */}
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={
              language === 'pt'
                ? 'Buscar carta correta (nome ou nº)...'
                : 'Search matching card (name or #)...'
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
                  onPress={() => setSelectedCardId(item.id)}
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
  disabledBtn: {
    opacity: 0.45,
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
    maxHeight: 140,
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