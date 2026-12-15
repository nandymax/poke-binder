import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GoogleGenAI, Type } from '@google/genai';
import { Language, PokemonCardItem } from './types';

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

function extractCardPrice(card: PokemonCardItem, language: Language): number {
  const anyCard = card as unknown as Record<string, unknown>;
  const candidates =
    language === 'pt'
      ? [
          anyCard.pricePt,
          anyCard.priceBrl,
          anyCard.price_brl,
          anyCard.price,
          anyCard.value,
          anyCard.priceEn,
          anyCard.priceUsd,
        ]
      : [
          anyCard.priceEn,
          anyCard.priceUsd,
          anyCard.price_usd,
          anyCard.price,
          anyCard.value,
          anyCard.pricePt,
          anyCard.priceBrl,
        ];

  for (const val of candidates) {
    if (typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string') {
      const normalized = val.replace(/[^\d,.-]/g, '').replace(',', '.');
      const parsed = Number(normalized);
      if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return 0;
}

function formatMoney(amount: number, language: Language): string {
  if (language === 'pt') {
    return `R$ ${amount.toFixed(2).replace('.', ',')}`;
  }
  return `$ ${amount.toFixed(2)}`;
}

interface CardCameraScannerProps {
  visible: boolean;
  cards: PokemonCardItem[];
  activeSetId: string;
  language: Language;
  initialBoosterMode?: boolean;
  onClose: () => void;
  onCardMatched: (card: PokemonCardItem, capturedDataUrl: string) => void;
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
  cards,
  activeSetId,
  language,
  initialBoosterMode = false,
  onClose,
  onCardMatched,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);

  const [boosterMode, setBoosterMode] = useState(initialBoosterMode);
  const [isRecording, setIsRecording] = useState(false);
  const [boosterItems, setBoosterItems] = useState<BoosterEntry[]>([]);
  const [lastMatchedEntry, setLastMatchedEntry] = useState<BoosterEntry | null>(
    null
  );

  const boosterTotal = boosterItems.reduce((sum, item) => sum + item.price, 0);
const lastBoosterCardIdRef = useRef<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [searchAllSets, setSearchAllSets] = useState(false);

  const downloadRecordedVideo = (recorder: MediaRecorder | null) => {
    if (recordedChunksRef.current.length === 0) return;
    const mimeType = recorder?.mimeType || 'video/webm';
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(recordedChunksRef.current, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `booster-${activeSetId || 'set'}-${Date.now()}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    recordedChunksRef.current = [];
  };

  const stopRecording = (shouldDownload = true) => {
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    setIsRecording(false);

    if (!recorder) {
      if (!shouldDownload) recordedChunksRef.current = [];
      return;
    }

    if (shouldDownload) {
      recorder.onstop = () => {
        downloadRecordedVideo(recorder);
      };
    } else {
      recorder.onstop = () => {
        recordedChunksRef.current = [];
      };
    }

    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        recordedChunksRef.current = [];
      }
    }
  };

  const startRecording = () => {
    if (Platform.OS !== 'web' || isRecording) return;
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        language === 'pt'
          ? 'Gravação de vídeo não suportada neste navegador.'
          : 'Video recording is not supported in this browser.'
      );
      return;
    }

    try {
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setErrorMsg(null);
    } catch {
      setErrorMsg(
        language === 'pt'
          ? 'Não foi possível iniciar a gravação do booster.'
          : 'Could not start booster recording.'
      );
    }
  };

  const handleFinishBooster = () => {
    stopRecording(true);
    setStatusMsg(
      language === 'pt'
        ? `Booster finalizado! ${boosterItems.length} cartas • Total: ${formatMoney(boosterTotal, language)}`
        : `Booster finished! ${boosterItems.length} cards • Total: ${formatMoney(boosterTotal, language)}`
    );
  };
 const stopCamera = () => {
    stopRecording(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };
 useEffect(() => {
    if (!visible) {
      stopCamera();
      setErrorMsg(null);
      setStatusMsg(null);
      setIsScanning(false);
      setBoosterItems([]);
      setLastMatchedEntry(null);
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
            facingMode: { ideal: 'environment' },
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

        if (initialBoosterMode && typeof MediaRecorder !== 'undefined') {
          try {
            recordedChunksRef.current = [];
            const recorder = new MediaRecorder(stream);
            recorder.ondataavailable = (event) => {
              if (event.data && event.data.size > 0) {
                recordedChunksRef.current.push(event.data);
              }
            };
            recorder.start(1000);
            mediaRecorderRef.current = recorder;
            setIsRecording(true);
          } catch {
            // Se falhar ao iniciar automático, pode clicar em Gravar manualmente
          }
        }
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
      stopCamera();
    };
  }, [visible, language, initialBoosterMode]);

  const handleScanCard = async () => {
    if (Platform.OS !== 'web' || isScanning) return;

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

    setIsScanning(true);
    setErrorMsg(null);
    setStatusMsg(
      language === 'pt'
        ? 'Comparando foto da câmera com as imagens de referência...'
        : 'Comparing camera capture against reference card images...'
    );

    try {
      const scale =
        video.videoWidth > MAX_CAPTURE_WIDTH
          ? MAX_CAPTURE_WIDTH / video.videoWidth
          : 1;
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas context unavailable');
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const cleanBase64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');

      const candidates = searchAllSets
        ? cards
        : cards.filter((c) => c.setId === activeSetId);

      // Prioriza cartas que possuem imagem de referência cadastrada
      const withReference = candidates.filter((c) => Boolean(c.referenceImageUrl));
      const withoutReference = candidates.filter((c) => !c.referenceImageUrl);
      const orderedCandidates = [...withReference, ...withoutReference];

      const refEntries: Array<{ card: PokemonCardItem; part: InlineImagePart }> = [];
      for (const candidate of orderedCandidates) {
        if (refEntries.length >= MAX_REFERENCE_IMAGES_PER_SCAN) break;
        if (!candidate.referenceImageUrl) continue;

        const part = await urlToInlinePart(candidate.referenceImageUrl);
        if (part) {
          refEntries.push({ card: candidate, part });
        }
      }

      const candidateListText = orderedCandidates
        .slice(0, 60)
        .map(
          (c) =>
            `id="${c.id}" | set="${c.setId}" | num="${c.cardNumber}" | pt="${c.namePt}" | en="${c.nameEn}" | hasRef=${Boolean(
              c.referenceImageUrl
            )}`
        )
        .join('\n');

      const referenceLegendText =
        refEntries.length > 0
          ? refEntries
              .map(
                (entry, idx) =>
                  `Imagem #${idx + 2} (Referência) -> id="${entry.card.id}" | num="${entry.card.cardNumber}" | pt="${entry.card.namePt}" | en="${entry.card.nameEn}"`
              )
              .join('\n')
          : 'Nenhuma imagem de referência foi anexada neste escopo.';

      const ai = new GoogleGenAI({ apiKey });

      const prompt = `
Você é um especialista em identificação visual de cartas de Pokémon TCG (PT-BR e EN).
- A Imagem #1 (primeira imagem enviada) é a FOTO CAPTURADA PELA CÂMERA.
- As imagens seguintes são IMAGENS DE REFERÊNCIA cadastradas das cartas:
${referenceLegendText}

Para diferenciar cartas com o mesmo nome (ex.: versões repetidas, ex, IR, SIR, HR, clássicas ou futuristas):
1. Compare diretamente a ilustração, borda, estilo de raridade e número no canto inferior da Imagem #1 com as imagens de referência.
2. Se nenhuma imagem de referência bater, use a lista de candidatos abaixo apenas como apoio, mas só marque matched: true se houver correspondência visual segura.

CANDIDATOS DO ESCOPO:
${candidateListText}

3. Quando matched for true, preencha também uma estimativa aproximada de mercado para a carta identificada:
   - Se language for pt, priorize approxPriceBrl (em reais, ex.: 12.50), e se souber em dólar, preencha approxPriceUsd também.
   - Se não tiver segurança no valor, deixe omitido ou 0 para usarmos o valor base do cadastro.
      `.trim();

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: cleanBase64,
            },
          },
          ...refEntries.map((entry) => entry.part),
          prompt,
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matched: { type: Type.BOOLEAN },
              cardId: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              approxPriceBrl: { type: Type.NUMBER },
              approxPriceUsd: { type: Type.NUMBER },
              reason: { type: Type.STRING },
            },
            required: ['matched'],
          },
        },
      });
      
      const parsed = parseJsonSafe<{
        matched?: boolean;
        cardId?: string;
        confidence?: number;
        approxPriceBrl?: number;
        approxPriceUsd?: number;
        reason?: string;
      }>(response.text, { matched: false });

      const matchedCard = parsed.cardId
        ? candidates.find((c) => c.id === parsed.cardId) ??
          cards.find((c) => c.id === parsed.cardId)
        : undefined;

      if (parsed.matched && matchedCard) {
        const fallbackPrice = extractCardPrice(matchedCard, language);
        const aiBrl =
          typeof parsed.approxPriceBrl === 'number' &&
          Number.isFinite(parsed.approxPriceBrl) &&
          parsed.approxPriceBrl > 0
            ? parsed.approxPriceBrl
            : undefined;
        const aiUsd =
          typeof parsed.approxPriceUsd === 'number' &&
          Number.isFinite(parsed.approxPriceUsd) &&
          parsed.approxPriceUsd > 0
            ? parsed.approxPriceUsd
            : undefined;

        const unitPrice =
          language === 'pt'
            ? aiBrl ?? (aiUsd ? Number((aiUsd * 5.5).toFixed(2)) : fallbackPrice)
            : aiUsd ?? (aiBrl ? Number((aiBrl / 5.5).toFixed(2)) : fallbackPrice);

        setStatusMsg(
          language === 'pt'
            ? `Identificada: ${matchedCard.namePt} (${matchedCard.cardNumber}) • ${formatMoney(unitPrice, language)}`
            : `Matched: ${matchedCard.nameEn} (${matchedCard.cardNumber}) • ${formatMoney(unitPrice, language)}`
        );

        if (boosterMode) {
          const newEntry: BoosterEntry = {
            uid: `${matchedCard.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            card: matchedCard,
            price: unitPrice,
          };
          setLastMatchedEntry(newEntry);
          
          setBoosterItems((prev) => [...prev, newEntry]);
          lastBoosterCardIdRef.current = matchedCard.id;
        } else {
          onCardMatched(matchedCard, dataUrl);
        }
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === 'pt'
            ? 'Erro ao processar o reconhecimento visual.'
            : 'Error processing visual recognition.')
      );
    } finally {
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
      onRequestClose={onClose}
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
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.topControlsRow}>
            <TouchableOpacity
              style={styles.scopeToggle}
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
              onPress={() => {
                const next = !boosterMode;
                setBoosterMode(next);
                if (!next && isRecording) {
                  stopRecording(false);
                }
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

          {Platform.OS === 'web' ? (
            <View style={styles.cameraBox}>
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

              {isRecording && (
                <View style={styles.recBadge} pointerEvents="none">
                  <View style={styles.recDot} />
                  <Text style={styles.recText}>REC</Text>
                </View>
              )}

              <canvas ref={canvasRef} style={{ display: 'none' }} />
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

          {boosterMode && (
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

              {boosterItems.length > 0 && (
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

          {statusMsg && <Text style={styles.statusText}>{statusMsg}</Text>}
          {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

          <View style={styles.actions}>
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

            {boosterMode && (
              <TouchableOpacity
                style={isRecording ? styles.stopBtn : styles.recBtn}
                onPress={() =>
                  isRecording ? handleFinishBooster() : startRecording()
                }
              >
                <Text style={styles.btnText}>
                  {isRecording
                    ? language === 'pt'
                      ? 'Finalizar & Baixar'
                      : 'Finish & Save'
                    : language === 'pt'
                    ? 'Gravar'
                    : 'Record'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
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
    maxWidth: 420,
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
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
    top: 10,
    left: 10,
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