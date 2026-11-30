import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode, VoiceState } from '../core/types';
import { LANGUAGE_LABELS } from '../core/i18n';

interface UseVoiceEngineOptions {
  language: LanguageCode;
  isOffline: boolean;
  onTranscript: (transcript: string, source: 'mic' | 'simulation') => void;
  onSpeechFailure?: (reason: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: {
    0: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useVoiceEngine({
  language,
  isOffline,
  onTranscript,
  onSpeechFailure,
}: UseVoiceEngineOptions) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [lastSpokenText, setLastSpokenText] = useState<string>('');
  const [micError, setMicError] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState<string>('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const releaseMicrophone = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
  }, []);

  const speakWithBrowserFallback = useCallback(
    (text: string, lang: LanguageCode) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceState('idle');
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = LANGUAGE_LABELS[lang].bcp47;
      utterance.rate = 0.96;
      utterance.onend = () => {
        setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
      };
      utterance.onerror = () => {
        setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
      };
      setVoiceState('speaking');
      window.speechSynthesis.speak(utterance);
    },
    []
  );

  const speak = useCallback(
    async (text: string, langOverride?: LanguageCode) => {
      const targetLang = langOverride ?? language;
      const cleanText = text.trim();
      if (!cleanText) return;

      stopSpeaking();
      setLastSpokenText(cleanText);

      if (isOffline) {
        speakWithBrowserFallback(cleanText, targetLang);
        return;
      }

      setVoiceState('speaking');
      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, language: targetLang }),
        });
        if (!res.ok) {
          speakWithBrowserFallback(cleanText, targetLang);
          return;
        }
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) {
          speakWithBrowserFallback(cleanText, targetLang);
          return;
        }
        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => {
          audioRef.current = null;
          setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
        };
        audio.onerror = () => {
          audioRef.current = null;
          speakWithBrowserFallback(cleanText, targetLang);
        };
        await audio.play().catch(() => {
          // Autoplay blocked by browser policy: fall back quietly without crashing
          audioRef.current = null;
          setVoiceState('idle');
        });
      } catch {
        speakWithBrowserFallback(cleanText, targetLang);
      }
    },
    [isOffline, language, speakWithBrowserFallback, stopSpeaking]
  );

  const replayLast = useCallback(() => {
    if (lastSpokenText) {
      void speak(lastSpokenText, language);
    }
  }, [language, lastSpokenText, speak]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore already stopped
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        releaseMicrophone();
      }
    } else {
      releaseMicrophone();
      setVoiceState((prev) => (prev === 'listening' ? 'idle' : prev));
    }
  }, [releaseMicrophone]);

  const startListening = useCallback(async () => {
    // Interrupt any active speech immediately when user taps mic
    stopSpeaking();
    setMicError(null);

    if (isOffline) {
      const msg =
        language === 'hi'
          ? 'ऑफ़लाइन मोड में ऑनलाइन वॉइस ट्रांसक्रिप्शन बंद है। कृपया नीचे टाइप करें या सहेजा सारांश देखें।'
          : language === 'te'
          ? 'ఆఫ్‌లైన్ మోడ్‌లో వాయిస్ శోధన అందుబాటులో లేదు. దయచేసి కింద టైప్ చేయండి లేదా సేవ్ చేసిన సారాంశం చూడండి.'
          : 'Voice search needs an active connection. Please type below or view your last saved summary.';
      setMicError(msg);
      setVoiceState('needs_clarification');
      onSpeechFailure?.(msg);
      return;
    }

    // Try MediaRecorder -> Gemini 3.5 Transcribe first (discarding raw audio immediately!)
    const canRecord =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    if (canRecord) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        chunksRef.current = [];
        const mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';
        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, { type: mimeType });
          // Discard chunks & stop tracks immediately so raw audio is never retained
          releaseMicrophone();
          if (blob.size < 250) {
            const msg =
              language === 'hi'
                ? 'आवाज़ बहुत छोटी या साफ़ नहीं थी। कृपया फिर बोलें या टाइप करें।'
                : language === 'te'
                ? 'మాట స్పష్టంగా వినిపించలేదు. దయచేసి మళ్ళీ మాట్లాడండి లేదా టైప్ చేయండి.'
                : 'Audio was too brief or quiet to hear clearly. Tap Retry Microphone or type below.';
            setMicError(msg);
            setVoiceState('needs_clarification');
            onSpeechFailure?.(msg);
            return;
          }

          setVoiceState('processing');
          try {
            const buffer = await blob.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            let binary = '';
            for (let i = 0; i < bytes.byteLength; i++) {
              binary += String.fromCharCode(bytes[i]);
            }
            const audioBase64 = btoa(binary);

            const res = await fetch('/api/ai/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64,
                mimeType,
                language,
              }),
            });
            const data = (await res.json()) as { transcript?: string; error?: string };
            if (!res.ok || !data.transcript) {
              const reason =
                data.error ||
                'Could not transcribe speech right now. Please type below or retry microphone.';
              setMicError(reason);
              setVoiceState('needs_clarification');
              onSpeechFailure?.(reason);
              return;
            }
            setLastTranscript(data.transcript);
            setVoiceState('idle');
            onTranscript(data.transcript, 'mic');
          } catch {
            const reason =
              language === 'hi'
                ? 'स्पीच सेवा से संपर्क नहीं हो सका। कृपया नीचे लिखकर बताएं या माइक फिर आज़माएं।'
                : language === 'te'
                ? 'స్పీచ్ సేవకు కనెక్ట్ కాలేదు. దయచేసి కింద టైప్ చేయండి లేదా మైక్ మళ్ళీ ప్రయత్నించండి.'
                : 'Speech recognition could not reach the server. Please type below or tap Retry Microphone.';
            setMicError(reason);
            setVoiceState('needs_clarification');
            onSpeechFailure?.(reason);
          }
        };

        setVoiceState('listening');
        recorder.start();
        return;
      } catch (err) {
        releaseMicrophone();
        const name = err instanceof Error ? err.name : '';
        const msg =
          name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? language === 'hi'
              ? 'माइक्रोफ़ोन की अनुमति बंद है। आप नीचे टाइप कर सकते हैं या अनुमति देकर माइक फिर आज़माएं।'
              : language === 'te'
              ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. కింద టైప్ చేయండి లేదా అనుమతి ఇచ్చి మైక్ మళ్ళీ ప్రయత్నించండి.'
              : 'Microphone permission was denied. You can type your request below, or allow microphone access and tap Retry Microphone.'
            : language === 'hi'
            ? 'इस डिवाइस पर माइक्रोफ़ोन उपलब्ध नहीं मिला। कृपया नीचे टाइप करें या माइक फिर आज़माएं।'
            : language === 'te'
            ? 'ఈ పరికరంలో మైక్రోఫోన్ కనుగొనబడలేదు. దయచేసి కింద టైప్ చేయండి లేదా మళ్ళీ ప్రయత్నించండి.'
            : 'No working microphone was detected. Please type your request below or tap Retry Microphone.';
        setMicError(msg);
        setVoiceState('needs_clarification');
        onSpeechFailure?.(msg);
        return;
      }
    }

    // Fallback to browser SpeechRecognition if MediaRecorder isn't available
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      const msg =
        'Microphone speech recognition is not supported in this browser. Please type your request below or use Voice Simulation.';
      setMicError(msg);
      setVoiceState('needs_clarification');
      onSpeechFailure?.(msg);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = LANGUAGE_LABELS[language].bcp47;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
      recognitionRef.current = null;
      if (!spoken) {
        setVoiceState('needs_clarification');
        return;
      }
      setLastTranscript(spoken);
      setVoiceState('idle');
      onTranscript(spoken, 'mic');
    };
    recognition.onerror = (ev) => {
      recognitionRef.current = null;
      const msg =
        ev.error === 'not-allowed'
          ? 'Microphone permission was denied. Type below or allow access and tap Retry Microphone.'
          : `Speech recognition error (${ev.error}). Please type below or tap Retry Microphone.`;
      setMicError(msg);
      setVoiceState('needs_clarification');
      onSpeechFailure?.(msg);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setVoiceState((prev) => (prev === 'listening' ? 'idle' : prev));
    };

    setVoiceState('listening');
    recognition.start();
  }, [isOffline, language, onSpeechFailure, onTranscript, releaseMicrophone, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (voiceState === 'listening') {
      stopListening();
    } else {
      void startListening();
    }
  }, [startListening, stopListening, voiceState]);

  const simulateTranscript = useCallback(
    (transcript: string) => {
      stopSpeaking();
      setMicError(null);
      setLastTranscript(transcript);
      setVoiceState('processing');
      window.setTimeout(() => {
        setVoiceState('idle');
        onTranscript(transcript, 'simulation');
      }, 150);
    },
    [onTranscript, stopSpeaking]
  );

  const simulateMicFailure = useCallback(() => {
    stopSpeaking();
    const msg =
      language === 'hi'
        ? 'माइक्रोफ़ोन की अनुमति अस्वीकार कर दी गई। नीचे लिखकर बताएं या माइक फिर से आज़माएं।'
        : language === 'te'
        ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. కింద టైప్ చేయండి లేదా మైక్ మళ్ళీ ప్రయత్నించండి.'
        : 'Microphone permission was denied. Please type your request below or tap Retry Microphone.';
    setMicError(msg);
    setVoiceState('needs_clarification');
    onSpeechFailure?.(msg);
  }, [language, onSpeechFailure, stopSpeaking]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      releaseMicrophone();
    };
  }, [releaseMicrophone, stopSpeaking]);

  return {
    voiceState,
    setVoiceState,
    lastSpokenText,
    lastTranscript,
    micError,
    clearMicError: () => setMicError(null),
    speak,
    replayLast,
    stopSpeaking,
    toggleListening,
    startListening,
    stopListening,
    simulateTranscript,
    simulateMicFailure,
  };
}
