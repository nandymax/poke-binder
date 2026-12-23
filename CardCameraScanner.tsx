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
import { Currency, Language, PokemonCardItem, CardSaveResult } from './types';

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

interface CardCameraScannerProps {
  visible: boolean;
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
  const recordedChunksRef = useRef<BlobPart[]>([]);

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
    recentLines: [] as string[],
  });

  useEffect(() => {
    const langPt = language === 'pt';
    boosterOverlayRef.current = {
      totalText: langPt
        ? `TOTAL BOOSTER (${boosterItems.length}): ${formatMoney(boosterTotal, language)}`
        : `BOOSTER TOTAL (${boosterItems.length}): ${formatMoney(boosterTotal, language)}`,
      currentText: lastMatchedEntry
        ? `${langPt ? lastMatchedEntry.card.namePt : lastMatchedEntry.card.nameEn} (${lastMatchedEntry.card.cardNumber}) - ${formatMoney(lastMatchedEntry.price, language)}`
        : '—',
      recentLines: boosterItems.slice(-4).map(
        (item, index) =>
          `${index + 1}. ${langPt ? item.card.namePt : item.card.nameEn} (${item.card.cardNumber}) • ${formatMoney(item.price, language)}`
      ),
    };
  }, [boosterItems, boosterTotal, lastMatchedEntry, language]);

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

  const stopCanvasLoop = () => {
    if (recordRafRef.current !== null) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }
  };

  const stopRecording = (shouldDownload = true) => {
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    setIsRecording(false);
    stopCanvasLoop();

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
    const video = videoRef.current;
    const recCanvas = recordCanvasRef.current;

    if (!stream || !video || !recCanvas || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        language === 'pt'
          ? 'Gravação de vídeo não suportada neste navegador.'
          : 'Video recording is not supported in this browser.'
      );
      return;
    }

    try {
      recCanvas.width = video.videoWidth || 1280;
      recCanvas.height = video.videoHeight || 720;
      const ctx = recCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D indisponível');
      }

      stopCanvasLoop();

      const renderOverlayFrame = () => {
        if (video.readyState >= 2) {
          ctx.drawImage(video, 0, 0, recCanvas.width, recCanvas.height);
        }

        const { totalText, currentText, recentLines } = boosterOverlayRef.current;
        const centerX = recCanvas.width / 2;
        const topPadding = 18;
        const lineHeight = 26;
        const hasCurrent = Boolean(currentText && currentText !== '—');
        const extraLines = (hasCurrent ? 1 : 0) + recentLines.length;
        const boxHeight = topPadding + (1 + extraLines) * lineHeight + 14;

        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.fillRect(0, 0, recCanvas.width, boxHeight);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        let y = topPadding;

        ctx.fillStyle = '#4ADE80';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(totalText, centerX, y);
        y += lineHeight;

        if (hasCurrent) {
          ctx.fillStyle = '#FACC15';
          ctx.font = 'bold 18px sans-serif';
          ctx.fillText(
            language === 'pt' ? `Atual: ${currentText}` : `Current: ${currentText}`,
            centerX,
            y
          );
          y += lineHeight;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '16px sans-serif';
        recentLines.forEach((line) => {
          ctx.fillText(line, centerX, y);
          y += lineHeight;
        });
        ctx.restore();

        recordRafRef.current = requestAnimationFrame(renderOverlayFrame);
      };
       

      renderOverlayFrame();

      const mixedStream = recCanvas.captureStream(30);
      stream.getAudioTracks().forEach((track) => mixedStream.addTrack(track));

      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(mixedStream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      setBoosterItems([]);
      setLastMatchedEntry(null);
      lastBoosterCardIdRef.current = null;
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setErrorMsg(null);
    } catch {
      stopCanvasLoop();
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

  const handleToggleCamera = async () => {
    if (Platform.OS !== 'web' || isScanning) return;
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
        if (!cancelled && initialBoosterMode) startRecording();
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

          setBoosterItems((prev) => [...prev, newEntry]);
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
      onRequestClose={() => { if (!isScanning && !isRecording) onClose(); }}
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
            <TouchableOpacity style={styles.closeBtn} disabled={isScanning || isRecording} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.topControlsRow}>
            <TouchableOpacity
              style={styles.scopeToggle}
              disabled={isScanning || isRecording}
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
              disabled={isRecording || isScanning}
              onPress={() => {
                if (isRecording || isScanning) return;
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
                    } (${lastMatchedEntry.card.cardNumber}) - ${formatMoney(
                      lastMatchedEntry.price,
                      language
                    )}`}
                  </Text>
                )}
                {boosterItems.slice(-4).map((item, idx) => (
                  <Text key={item.uid} style={styles.boosterTopItem}>
                    {`${idx + 1}. ${
                      language === 'pt' ? item.card.namePt : item.card.nameEn
                    } (${item.card.cardNumber}) • ${formatMoney(
                      item.price,
                      language
                    )}`}
                  </Text>
                ))}
              </View>
            )}
              {isRecording && (
                <View style={styles.recBadge} pointerEvents="none">
                  <View style={styles.recDot} />
                  <Text style={styles.recText}>REC</Text>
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
            
          {Platform.OS === 'web' && (
            <View style={styles.topControlsRow}>
              <TouchableOpacity
                style={styles.scopeToggle}
                onPress={handleToggleCamera}
                disabled={isScanning || isRecording}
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
                disabled={isScanning}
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

            <TouchableOpacity style={styles.cancelBtn} disabled={isScanning || isRecording} onPress={onClose}>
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
boosterTopItem: {
  color: '#FFFFFF',
  fontSize: 12,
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
  top: 10,
  left: 10,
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