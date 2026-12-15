import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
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

interface CardCameraScannerProps {
  visible: boolean;
  cards: PokemonCardItem[];
  activeSetId: string;
  language: Language;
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
  onClose,
  onCardMatched,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [searchAllSets, setSearchAllSets] = useState(false);

  const stopCamera = () => {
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
      return;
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
  }, [visible, language]);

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
        reason?: string;
      }>(response.text, { matched: false });

      const matchedCard = parsed.cardId
        ? candidates.find((c) => c.id === parsed.cardId) ??
          cards.find((c) => c.id === parsed.cardId)
        : undefined;

      if (parsed.matched && matchedCard) {
        setStatusMsg(
          language === 'pt'
            ? `Identificada: ${matchedCard.namePt} (${matchedCard.cardNumber})`
            : `Matched: ${matchedCard.nameEn} (${matchedCard.cardNumber})`
        );
        onCardMatched(matchedCard, dataUrl);
      } else {
        setStatusMsg(
          language === 'pt'
            ? 'Nenhuma referência bateu com segurança. Cadastre a imagem de referência da carta ou reduza o reflexo na tela.'
            : 'No confident visual match found. Save a reference image for this card or reduce glare and retry.'
        );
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
              {language === 'pt'
                ? 'Reconhecer Carta pela Câmera'
                : 'Scan Card by Image'}
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.scopeToggle}
            onPress={() => setSearchAllSets((prev) => !prev)}
          >
            <Text style={styles.scopeText}>
              {language === 'pt'
                ? searchAllSets
                  ? 'Escopo: Todas as coleções (toque p/ coleção atual)'
                  : 'Escopo: Coleção atual (toque p/ todas as coleções)'
                : searchAllSets
                ? 'Scope: All sets (tap for current set)'
                : 'Scope: Current set (tap for all sets)'}
            </Text>
          </TouchableOpacity>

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
  cameraBox: {
    width: '100%',
    height: 300,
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
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#374151',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});