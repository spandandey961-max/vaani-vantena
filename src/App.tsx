import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Monitor,
  Smartphone,
  WifiOff,
  Wifi,
  LogIn,
  LogOut,
  RotateCcw,
  AlertTriangle,
  Lock,
  BellRing,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AppScreen,
  ConversationContextId,
  ConversationTurn,
  DestinationRecord,
  DeviceMode,
  FareAgreement,
  HandoffPayload,
  LanguageCode,
  OperationalCatalog,
  PilotMetricInput,
  PrintSlipData,
  SavedOfflineSummary,
  SupermarketProduct,
  TransportOption,
  TransportSlotState,
} from './core/types';
import { createInitialCatalog } from './core/seedData';
import { UI_STRINGS } from './core/i18n';
import {
  buildPrintSlip,
  parseTransportUtterance,
  parseVoiceCommand,
  recommendTransport,
} from './core/vaaniLogic';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  logPilotMetricToCloud,
  publishStaffOverrideToCloud,
  saveJourneyToCloud,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  subscribeSavedJourneys,
  type SavedCloudJourney,
} from './lib/firebase';
import { useVoiceEngine } from './hooks/useVoiceEngine';
import { VoiceControlBar } from './components/VoiceControlBar';
import { QrAndSlipModal } from './components/QrAndSlipModal';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { JourneyAssistantScreen } from './screens/JourneyAssistantScreen';
import { ConversationHelpScreen } from './screens/ConversationHelpScreen';
import { SupermarketGuideScreen } from './screens/SupermarketGuideScreen';
import { StaffUpdatesScreen } from './screens/StaffUpdatesScreen';

const SAVED_SUMMARY_KEY = 'vaani_vantena_last_saved_summary_v1';
const KIOSK_WARN_SECONDS = 100;
const KIOSK_CLEAR_SECONDS = 120;

const INITIAL_TRANSPORT_SLOTS: TransportSlotState = {
  originId: 'secunderabad-hub',
  destination: null,
  ambiguousCandidates: [],
  bags: null,
  priority: null,
  selectedOptionId: null,
  agreedFareInr: null,
  lastUnclearPart: null,
};

const INITIAL_AGREEMENT: FareAgreement = {
  destination: '',
  amountInr: 150,
  travellerConfirmed: false,
  otherSpeakerConfirmed: false,
  recordedAt: null,
};

function loadSavedSummary(): SavedOfflineSummary | null {
  try {
    const raw = localStorage.getItem(SAVED_SUMMARY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedOfflineSummary;
  } catch {
    return null;
  }
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('kiosk');
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [screenHistory, setScreenHistory] = useState<AppScreen[]>([]);
  const [journeySubTab, setJourneySubTab] = useState<'transport' | 'trains' | 'providers'>(
    'transport'
  );

  // Live operational catalog (Demo Data + Staff Updates)
  const [catalog, setCatalog] = useState<OperationalCatalog>(() => createInitialCatalog());
  const [staffToken, setStaffToken] = useState<string | null>(null);

  // Firebase Auth & Cloud Journeys
  const [user, setUser] = useState<User | null>(null);
  const [cloudJourneys, setCloudJourneys] = useState<SavedCloudJourney[]>([]);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Journey, Conversation & Supermarket state
  const [slotState, setSlotState] = useState<TransportSlotState>(INITIAL_TRANSPORT_SLOTS);
  const [convContext, setConvContext] = useState<ConversationContextId>('auto_driver');
  const [convTurns, setConvTurns] = useState<ConversationTurn[]>([]);
  const [preservedProduct, setPreservedProduct] = useState<SupermarketProduct | null>(null);
  const [agreement, setAgreement] = useState<FareAgreement>(INITIAL_AGREEMENT);
  const [storeQuery, setStoreQuery] = useState<string>('Washing liquid below ₹200');

  // QR Handoff, Print Slip & Restored banners
  const [modalMode, setModalMode] = useState<'qr' | 'slip' | null>(null);
  const [activeHandoffUrl, setActiveHandoffUrl] = useState<string | null>(null);
  const [activeHandoffToken, setActiveHandoffToken] = useState<string | null>(null);
  const [activeHandoffExpiresAt, setActiveHandoffExpiresAt] = useState<string | null>(null);
  const [activeSlipData, setActiveSlipData] = useState<PrintSlipData | null>(null);
  const [handoffBanner, setHandoffBanner] = useState<{
    type: 'restored' | 'expired' | 'error';
    text: string;
  } | null>(null);

  // Offline state & saved summary
  const [browserOffline, setBrowserOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const isOffline = browserOffline || simulatedOffline;
  const [lastSavedSummary, setLastSavedSummary] = useState<SavedOfflineSummary | null>(() =>
    loadSavedSummary()
  );

  // Recovery, Failures, Pilot Telemetry & Kiosk Inactivity Timer
  const [consecutiveFailures, setConsecutiveFailures] = useState<number>(0);
  const [correctionCount, setCorrectionCount] = useState<number>(0);
  const [staffHelpAck, setStaffHelpAck] = useState<boolean>(false);
  const [inactivitySeconds, setInactivitySeconds] = useState<number>(0);
  const sessionStartRef = useRef<number>(Date.now());
  const destinationInputRef = useRef<HTMLInputElement | null>(null);

  const t = UI_STRINGS[language];

  // Fetch live operational catalog from server on mount
  const fetchLiveCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog');
      if (!res.ok) return;
      const data = (await res.json()) as { catalog?: OperationalCatalog };
      if (data.catalog) {
        setCatalog(data.catalog);
      }
    } catch {
      // Keep local seeded catalog if offline
    }
  }, []);

  useEffect(() => {
    void fetchLiveCatalog();
  }, [fetchLiveCatalog]);

  // Listen to browser online/offline transitions
  useEffect(() => {
    const onOffline = () => setBrowserOffline(true);
    const onOnline = () => {
      setBrowserOffline(false);
      void fetchLiveCatalog();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [fetchLiveCatalog]);

  // Firebase Auth & real-time saved journeys listener
  useEffect(() => {
    const unsub = subscribeAuth((nextUser) => {
      setUser(nextUser);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setCloudJourneys([]);
      return;
    }
    const unsub = subscribeSavedJourneys(user, setCloudJourneys);
    return () => unsub();
  }, [user]);

  // Anonymous Pilot Telemetry helper (never logs PII, transcripts, or raw audio)
  const recordPilotMetric = useCallback(
    (
      taskType: PilotMetricInput['taskType'],
      completed: boolean,
      staffHelpRequested: boolean = false
    ) => {
      const payload: PilotMetricInput = {
        taskType,
        language,
        completed,
        durationMs: Math.max(0, Date.now() - sessionStartRef.current),
        corrections: correctionCount,
        voiceFailures: consecutiveFailures,
        staffHelpRequested,
      };
      if (!isOffline) {
        void fetch('/api/telemetry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {});
        if (user) {
          void logPilotMetricToCloud(user, payload).catch(() => {});
        }
      }
    },
    [consecutiveFailures, correctionCount, isOffline, language, user]
  );

  // Restore QR Handoff Token from URL or manual input
  const restoreHandoffToken = useCallback(
    async (rawTokenOrUrl: string) => {
      let token = rawTokenOrUrl.trim();
      try {
        if (token.includes('journey=')) {
          const parsedUrl = new URL(token);
          token = parsedUrl.searchParams.get('journey') || token;
        }
      } catch {
        const match = token.match(/journey=([a-zA-Z0-9_-]+)/);
        if (match) token = match[1];
      }

      if (!token) return;
      try {
        const res = await fetch(`/api/handoff/${encodeURIComponent(token)}`);
        const data = (await res.json()) as {
          payload?: HandoffPayload;
          expired?: boolean;
          notFound?: boolean;
          error?: string;
        };

        if (res.status === 410 || data.expired) {
          setHandoffBanner({
            type: 'expired',
            text: `${UI_STRINGS[language].handoff.expiredTitle}. ${UI_STRINGS[language].handoff.expiredBody}`,
          });
          return;
        }
        if (!res.ok || !data.payload) {
          setHandoffBanner({
            type: 'error',
            text: data.error || 'Could not find that shared journey link (it may have been deleted).',
          });
          return;
        }

        const p = data.payload;
        setLanguage(p.language);
        const dest =
          catalog.destinations.find((d) => d.id === p.destinationId) ??
          ({
            id: p.destinationId,
            name: { en: p.destinationName, hi: p.destinationName, te: p.destinationName },
            localScript: p.destinationLocal || p.destinationName,
            landmark: { en: p.boardingPoint, hi: p.boardingPoint, te: p.boardingPoint },
            aliases: [],
            distanceKm: 5,
          } satisfies DestinationRecord);

        setSlotState({
          originId: p.originId,
          destination: dest,
          ambiguousCandidates: [],
          bags: p.bags,
          priority: p.priority,
          selectedOptionId: p.selectedOptionId,
          agreedFareInr: p.fareStatus === 'agreed' ? p.fareAmount : null,
          lastUnclearPart: null,
        });
        setDeviceMode('mobile');
        setScreen('journey');
        setJourneySubTab('transport');
        setHandoffBanner({
          type: 'restored',
          text: `${UI_STRINGS[p.language].handoff.restoredBanner} (${p.destinationName} · ${p.serviceIdentifier})`,
        });
        recordPilotMetric('handoff', true);
      } catch {
        setHandoffBanner({
          type: 'error',
          text: 'Unable to reach shared journey storage right now.',
        });
      }
    },
    [catalog.destinations, language, recordPilotMetric]
  );

  // Check URL params on first load (?journey=<token> or ?autostart=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('journey');
    if (token) {
      void restoreHandoffToken(token);
      return;
    }
    if (params.get('autostart') === '1') {
      setScreen('journey');
    }
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist last saved offline summary whenever a journey option is active
  useEffect(() => {
    if (!slotState.destination || slotState.bags === null || !slotState.priority) return;
    const rec = recommendTransport(catalog.transportOptions, slotState.bags, slotState.priority);
    const chosen =
      catalog.transportOptions.find((o) => o.id === slotState.selectedOptionId) ??
      rec.recommendedOption;

    const primaryDest = slotState.destination.name[language];
    const localDest =
      primaryDest.toLowerCase() === slotState.destination.localScript.toLowerCase()
        ? null
        : slotState.destination.localScript;

    const summary: SavedOfflineSummary = {
      savedAt: new Date().toISOString(),
      language,
      title: `${chosen.label[language]} to ${primaryDest}`,
      destinationPrimary: primaryDest,
      destinationLocal: localDest,
      serviceIdentifier: chosen.serviceIdentifier,
      boardingPoint: chosen.boardingPoint[language],
      fareSummary: `₹${slotState.agreedFareInr ?? chosen.fareInr} (${
        slotState.agreedFareInr !== null ? 'agreed' : chosen.fareStatus
      })`,
      directions: chosen.directions.map((d) => d[language]),
    };
    setLastSavedSummary(summary);
    try {
      localStorage.setItem(SAVED_SUMMARY_KEY, JSON.stringify(summary));
    } catch {
      // ignore storage quota errors
    }
  }, [catalog.transportOptions, language, slotState]);

  // Navigation helpers
  const navigateTo = useCallback(
    (next: AppScreen, subTab?: string) => {
      setScreenHistory((prev) => (prev[prev.length - 1] === screen ? prev : [...prev, screen]));
      setScreen(next);
      if (next === 'journey' && (subTab === 'transport' || subTab === 'trains' || subTab === 'providers')) {
        setJourneySubTab(subTab);
      }
      sessionStartRef.current = Date.now();
    },
    [screen]
  );

  const goBack = useCallback(() => {
    setScreenHistory((prev) => {
      if (prev.length === 0) {
        setScreen('welcome');
        return [];
      }
      const target = prev[prev.length - 1];
      setScreen(target);
      return prev.slice(0, -1);
    });
  }, []);

  // Clear kiosk screen while PRESERVING any generated expiring QR handoff token!
  const endKioskSession = useCallback(() => {
    setSlotState(INITIAL_TRANSPORT_SLOTS);
    setConvTurns([]);
    setPreservedProduct(null);
    setAgreement(INITIAL_AGREEMENT);
    setConsecutiveFailures(0);
    setCorrectionCount(0);
    setStaffHelpAck(false);
    setHandoffBanner(null);
    setModalMode(null);
    setScreenHistory([]);
    setScreen('welcome');
    setInactivitySeconds(0);
    // Note: activeHandoffToken on server is intentionally NOT deleted so traveller's phone QR stays valid for 30 min!
  }, []);

  // Kiosk Inactivity Timer (Warn at 100s, Auto-clear at 120s unless extended)
  useEffect(() => {
    if (deviceMode !== 'kiosk' || screen === 'welcome' || screen === 'staff') {
      setInactivitySeconds(0);
      return;
    }

    const resetTimer = () => setInactivitySeconds(0);
    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    const interval = window.setInterval(() => {
      setInactivitySeconds((prev) => {
        const next = prev + 1;
        if (next >= KIOSK_CLEAR_SECONDS) {
          endKioskSession();
          return 0;
        }
        return next;
      });
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      window.clearInterval(interval);
    };
  }, [deviceMode, endKioskSession, screen]);

  // Ref to allow voiceEngine callback to call latest utterance processor
  const processUtteranceRef = useRef<(transcript: string) => void>(() => {});

  const voice = useVoiceEngine({
    language,
    isOffline,
    onTranscript: (transcript) => {
      processUtteranceRef.current(transcript);
    },
    onSpeechFailure: () => {
      setConsecutiveFailures((c) => c + 1);
    },
  });

  // Main multilingual spoken / typed utterance router
  const handleUtterance = useCallback(
    (rawText: string) => {
      const cmd = parseVoiceCommand(rawText);
      if (cmd) {
        if (cmd.type === 'stop') {
          voice.stopSpeaking();
          voice.stopListening();
          return;
        }
        if (cmd.type === 'back') {
          goBack();
          void voice.speak(
            language === 'hi'
              ? 'पिछली स्क्रीन पर वापस आ गए हैं।'
              : language === 'te'
              ? 'మునుపటి స్క్రీన్‌కు వెళ్ళాము.'
              : 'Went back to the previous screen.',
            language
          );
          return;
        }
        if (cmd.type === 'change_language') {
          const nextLang: LanguageCode =
            cmd.target ?? (language === 'en' ? 'hi' : language === 'hi' ? 'te' : 'en');
          setLanguage(nextLang);
          void voice.speak(UI_STRINGS[nextLang].welcome.spokenGreeting, nextLang);
          return;
        }
      }

      // Supermarket query detection
      const lower = rawText.toLowerCase();
      if (
        screen === 'supermarket' ||
        /(washing liquid|detergent|kapde dhone|कपड़े धोने|బట్టలు|వాషింగ్|baby wipes|ors|supermarket|store)/i.test(
          lower
        )
      ) {
        setScreen('supermarket');
        setStoreQuery(rawText);
        setConsecutiveFailures(0);
        void voice.speak(
          language === 'hi'
            ? `स्टोर में "${rawText}" खोज रहे हैं। उपलब्ध और अनुपलब्ध सामान नीचे दिखाए गए हैं।`
            : language === 'te'
            ? `స్టోర్‌లో "${rawText}" వెతుకుతున్నాము. అందుబాటులో ఉన్న మరియు లేని వస్తువులు కింద ఉన్నాయి.`
            : `Searching the store for "${rawText}". Stocked and unavailable matches are shown below.`,
          language
        );
        return;
      }

      // Otherwise route to Journey Assistant & extract destination / bags / priority
      if (screen !== 'journey') {
        navigateTo('journey', 'transport');
      }

      const parsed = parseTransportUtterance(rawText, slotState, catalog);
      setSlotState(parsed.nextState);

      if (!parsed.recognizedAnything && parsed.unclearNoiseDetected) {
        setConsecutiveFailures((c) => c + 1);
        voice.setVoiceState('needs_clarification');
        void voice.speak(
          language === 'hi'
            ? 'शोर के कारण ठीक से समझ नहीं आया। कृपया केवल गंतव्य का नाम दोबारा बोलें या नीचे चुनें।'
            : language === 'te'
            ? 'శబ్దం వల్ల స్పష్టంగా అర్థం కాలేదు. దయచేసి గమ్యస్థానం పేరు మాత్రమే మళ్ళీ చెప్పండి.'
            : 'Background noise made that hard to hear. Please say or tap your destination again.',
          language
        );
        return;
      }

      if (!parsed.recognizedAnything) {
        setConsecutiveFailures((c) => c + 1);
        voice.setVoiceState('needs_clarification');
        void voice.speak(
          language === 'hi'
            ? 'मैं उस स्थान को नहीं पहचान सका। कृपया रिवर हॉस्टल, गांधी हॉस्पिटल या नीचे दिए विकल्प चुनें।'
            : language === 'te'
            ? 'ఆ ప్రదేశాన్ని గుర్తించలేకపోయాను. దయచేసి రివర్ హాస్టల్ లేదా కింది ఎంపికలలో ఒకటి ఎంచుకోండి.'
            : 'I could not match that place in the local hub list. Try River Hostel, Gandhi Hospital, or tap a destination below.',
          language
        );
        return;
      }

      // Reset failure streak when understood
      setConsecutiveFailures(0);

      if (parsed.nextState.ambiguousCandidates.length > 0) {
        voice.setVoiceState('needs_clarification');
        void voice.speak(UI_STRINGS[language].journey.ambiguityPrompt, language);
        return;
      }

      if (parsed.unclearNoiseDetected && parsed.nextState.lastUnclearPart === 'destination') {
        voice.setVoiceState('needs_clarification');
        const bagsText =
          parsed.nextState.bags !== null ? `${parsed.nextState.bags} bags` : 'your details';
        void voice.speak(
          language === 'hi'
            ? `मैंने ${parsed.nextState.bags ?? 0} बैग नोट कर लिए हैं। केवल जगह का नाम साफ़ नहीं सुनाई दिया—कृपया गंतव्य बताएं।`
            : language === 'te'
            ? `నేను ${parsed.nextState.bags ?? 0} బ్యాగులను గుర్తుంచుకున్నాను. గమ్యస్థానం పేరు మాత్రమే మళ్ళీ చెప్పండి.`
            : `I kept ${bagsText}. Only the destination name was unclear—please tell me where you are going.`,
          language
        );
        return;
      }

      // Ask only missing questions
      if (parsed.missingQuestions.includes('priority') && parsed.nextState.destination) {
        const destLabel = parsed.nextState.destination.name[language];
        const bagsPart =
          parsed.nextState.bags !== null ? `${parsed.nextState.bags} bags` : '';
        void voice.speak(
          language === 'hi'
            ? `${destLabel} ${bagsPart ? `(${parsed.nextState.bags} बैग)` : ''}। आपके लिए सबसे ज़रूरी क्या है—सबसे कम किराया, सबसे कम इंतज़ार, या सबसे कम पैदल चलना?`
            : language === 'te'
            ? `${destLabel} ${bagsPart ? `(${parsed.nextState.bags} బ్యాగులు)` : ''}. మీకు ఏది ముఖ్యం—తక్కువ ఖర్చు, తక్కువ వేచి సమయం, లేదా తక్కువ నడక?`
            : `Got ${destLabel}${bagsPart ? ` with ${bagsPart}` : ''}. What matters most—lowest cost, shortest wait, or least walking?`,
          language
        );
        return;
      }

      if (
        parsed.nextState.destination &&
        parsed.nextState.bags !== null &&
        parsed.nextState.priority
      ) {
        const rec = recommendTransport(
          catalog.transportOptions,
          parsed.nextState.bags,
          parsed.nextState.priority
        );
        void voice.speak(rec.reason[language], language);
      }
    },
    [catalog, goBack, language, navigateTo, screen, slotState, voice]
  );

  useEffect(() => {
    processUtteranceRef.current = handleUtterance;
  }, [handleUtterance]);

  const handleCorrectLastDetail = () => {
    setCorrectionCount((c) => c + 1);
    voice.stopSpeaking();
    if (screen === 'journey') {
      setSlotState((prev) => ({
        ...prev,
        priority: null,
        selectedOptionId: null,
      }));
      void voice.speak(
        language === 'hi'
          ? 'ठीक है, कृपया बताएं क्या बदलना है—गंतव्य, बैग या पसंद।'
          : language === 'te'
          ? 'సరే, మీరు ఏమి మార్చాలనుకుంటున్నారో చెప్పండి—గమ్యస్థానం, బ్యాగులు లేదా ప్రాధాన్యత.'
          : 'Okay, tell me what to change—your destination, number of bags, or priority.',
        language
      );
      destinationInputRef.current?.focus();
    } else if (screen === 'supermarket') {
      setStoreQuery('');
    }
  };

  // Generate QR Handoff Link via shared backend storage
  const handleGenerateQr = async (option: TransportOption, destination: DestinationRecord) => {
    const origin =
      catalog.places.find((p) => p.id === slotState.originId) ?? catalog.places[0];
    const body = {
      language,
      originId: origin.id,
      originName: origin.name[language],
      destinationId: destination.id,
      destinationName: destination.name[language],
      destinationLocal: destination.localScript,
      bags: slotState.bags ?? 0,
      priority: slotState.priority ?? 'walk',
      selectedOptionId: option.id,
      serviceIdentifier: option.serviceIdentifier,
      mode: option.mode,
      fareAmount: slotState.agreedFareInr ?? option.fareInr,
      fareStatus: slotState.agreedFareInr !== null ? 'agreed' : 'estimated',
      boardingPoint: option.boardingPoint[language],
      directions: option.directions.map((d) => d[language]),
    };

    const res = await fetch('/api/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as {
      token?: string;
      expiresAt?: string;
      error?: string;
    };
    if (!res.ok || !data.token) {
      setHandoffBanner({
        type: 'error',
        text: data.error || 'Could not generate shared QR link.',
      });
      return;
    }

    const baseUrl =
      window.location.origin.startsWith('http://localhost')
        ? window.location.origin
        : window.location.origin.replace(/^http:\/\//, 'https://');
    const url = `${baseUrl}/?journey=${encodeURIComponent(data.token)}`;

    setActiveHandoffToken(data.token);
    setActiveHandoffUrl(url);
    setActiveHandoffExpiresAt(data.expiresAt ?? null);
    setModalMode('qr');
    recordPilotMetric('handoff', true);
  };

  const handleDeleteSharedJourney = async () => {
    if (!activeHandoffToken) return;
    await fetch(`/api/handoff/${encodeURIComponent(activeHandoffToken)}`, {
      method: 'DELETE',
    });
    setActiveHandoffToken(null);
    setActiveHandoffUrl(null);
    setActiveHandoffExpiresAt(null);
  };

  const handleTestExpireLink = async () => {
    if (!activeHandoffToken) return;
    const token = activeHandoffToken;
    await fetch(`/api/handoff/${encodeURIComponent(token)}/expire-now`, {
      method: 'POST',
    });
    setModalMode(null);
    await restoreHandoffToken(token);
  };

  const handleOpenPrintSlip = (option: TransportOption, destination: DestinationRecord) => {
    const slip = buildPrintSlip({
      language,
      destinationSelectedScript: destination.name[language],
      destinationLocalScript: destination.localScript,
      serviceIdentifier: option.serviceIdentifier,
      modeLabel: option.label[language],
      boardingPoint: option.boardingPoint[language],
      directions: option.directions.map((d) => d[language]),
      fareAmount: slotState.agreedFareInr ?? option.fareInr,
      fareStatus: slotState.agreedFareInr !== null ? 'agreed' : 'estimated',
      timestampIso: new Date().toISOString(),
    });
    setActiveSlipData(slip);
    setModalMode('slip');
  };

  const handleSignIn = async () => {
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Google Sign-In popup was closed or blocked. Basic help requires no login.'
      );
    }
  };

  const isAdminCloudUser =
    Boolean(user?.emailVerified) && user?.email === BOOTSTRAP_ADMIN_EMAIL;

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#0F223A] flex flex-col">
      {/* TOP BAR CONTRACT: Strict 3 zones (Wordmark — 4 single-line traveller nav links — 1 primary action) */}
      <header className="sticky top-0 z-30 bg-[#0F223A] text-white border-b border-[#1E3A5F]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setScreen('welcome')}
            className="text-lg sm:text-xl font-bold tracking-tight text-white hover:text-[#CBE4E4] transition-colors whitespace-nowrap shrink-0 min-h-[48px] flex items-center"
          >
            {t.brand}
          </button>

          {/* Zone 2: 4 concise single-line traveller navigation links (Staff Updates strictly excluded!) */}
          <nav
            aria-label="Primary traveller navigation"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#D6E4EE]"
          >
            {(
              [
                { id: 'welcome', label: t.nav.welcome },
                { id: 'journey', label: t.nav.journey },
                { id: 'conversation', label: t.nav.conversation },
                { id: 'supermarket', label: t.nav.supermarket },
              ] as { id: AppScreen; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                aria-current={screen === item.id ? 'page' : undefined}
                className={`min-h-[44px] py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  screen === item.id
                    ? 'border-[#5EEAD4] text-white'
                    : 'border-transparent hover:text-white hover:border-white/40'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action (Optional Firebase Google Sign-In / Sign-Out) */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="min-h-[44px] min-w-[48px] px-4 py-2 rounded-xl bg-[#0D6E6E] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-[#0A5858] transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.controls.signOut}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="min-h-[44px] min-w-[48px] px-4 py-2 rounded-xl bg-[#0D6E6E] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-[#0A5858] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.controls.signIn}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Workspace Mode Bar (Below header: Kiosk/Mobile Preview Toggle, Offline Preview, End Kiosk Session) */}
      <div className="bg-[#F2ECE0] border-b border-[#D7CFC0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* Labelled Kiosk / Mobile Preview Toggle */}
            <div
              role="group"
              aria-label="Preview mode toggle"
              className="inline-flex items-center p-0.5 bg-white border border-[#D7CFC0] rounded-xl"
            >
              <button
                type="button"
                onClick={() => setDeviceMode('kiosk')}
                aria-pressed={deviceMode === 'kiosk'}
                className={`min-h-[40px] min-w-[48px] px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  deviceMode === 'kiosk'
                    ? 'bg-[#0F223A] text-white'
                    : 'text-[#0F223A] hover:bg-[#FBF8F1]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{t.controls.kioskPreview}</span>
              </button>
              <button
                type="button"
                onClick={() => setDeviceMode('mobile')}
                aria-pressed={deviceMode === 'mobile'}
                className={`min-h-[40px] min-w-[48px] px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  deviceMode === 'mobile'
                    ? 'bg-[#0F223A] text-white'
                    : 'text-[#0F223A] hover:bg-[#FBF8F1]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{t.controls.mobilePreview}</span>
              </button>
            </div>

            {/* Offline Simulation Toggle for testing offline recovery */}
            <button
              type="button"
              onClick={() => setSimulatedOffline((o) => !o)}
              aria-pressed={isOffline}
              className={`min-h-[40px] min-w-[48px] px-3 py-1.5 rounded-xl border font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                isOffline
                  ? 'bg-[#B91C1C] border-[#B91C1C] text-white hover:bg-[#991B1B]'
                  : 'bg-white border-[#D7CFC0] text-[#0F223A] hover:bg-[#FBF8F1]'
              }`}
            >
              {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5 text-[#0D6E6E]" />}
              <span>{isOffline ? t.controls.goOnline : t.controls.simulateOffline}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <span className="text-[#354B63] font-medium">
                Signed in: <strong className="text-[#0F223A]">{user.displayName || user.email}</strong>
              </span>
            )}
            {deviceMode === 'kiosk' && screen !== 'welcome' && screen !== 'staff' && (
              <button
                type="button"
                onClick={endKioskSession}
                className="min-h-[40px] min-w-[48px] px-3 py-1.5 rounded-xl border border-[#0F223A] bg-white text-[#0F223A] font-semibold flex items-center gap-1.5 hover:bg-[#0F223A] hover:text-white transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.controls.endKioskSession}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container (Expands cleanly on Kiosk desktop; focused mobile width in Mobile Preview) */}
      <main
        className={`flex-1 w-full mx-auto px-4 sm:px-6 py-5 space-y-5 ${
          deviceMode === 'mobile'
            ? 'max-w-[430px] border-x border-[#D7CFC0] bg-[#FBF8F1] my-0 sm:my-4 sm:rounded-3xl sm:border'
            : 'max-w-6xl'
        }`}
      >
        {/* Mobile Quick Screen Tabs (visible in Mobile Preview or narrow screens) */}
        <nav
          aria-label="Mobile screen switcher"
          className={`${
            deviceMode === 'mobile' ? 'grid' : 'grid md:hidden'
          } grid-cols-4 gap-1.5 bg-white border border-[#D7CFC0] rounded-xl p-1`}
        >
          {(
            [
              { id: 'welcome', label: t.nav.welcome },
              { id: 'journey', label: 'Journey' },
              { id: 'conversation', label: 'Talk' },
              { id: 'supermarket', label: 'Store' },
            ] as { id: AppScreen; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateTo(tab.id)}
              className={`min-h-[48px] px-2 py-1.5 rounded-lg text-xs font-bold transition-colors truncate ${
                screen === tab.id
                  ? 'bg-[#0D6E6E] text-white'
                  : 'text-[#0F223A] hover:bg-[#F2ECE0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Auth notice (if Google popup closed) */}
        {authNotice && (
          <div className="bg-white border border-[#D7CFC0] rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-[#354B63]">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              aria-label="Dismiss notice"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* QR Handoff Restored or Expired Notice */}
        {handoffBanner && (
          <div
            role="status"
            className={`rounded-2xl p-4 border flex items-start justify-between gap-3 text-sm ${
              handoffBanner.type === 'restored'
                ? 'bg-[#EEF7F6] border-[#0D6E6E] text-[#0F223A]'
                : 'bg-[#FEF2F2] border-[#B91C1C] text-[#7F1D1D]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {handoffBanner.type === 'restored' ? (
                <CheckCircle2 className="w-5 h-5 text-[#0D6E6E] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
              )}
              <p className="font-semibold">{handoffBanner.text}</p>
            </div>
            <button
              type="button"
              onClick={() => setHandoffBanner(null)}
              aria-label="Dismiss banner"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-black/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Offline Recovery Banner + Last Saved Summary with Timestamp */}
        {isOffline && (
          <section
            role="alert"
            className="bg-[#FEF2F2] border-2 border-[#B91C1C] rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-start gap-3">
              <WifiOff className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-[#7F1D1D]">{t.offline.bannerTitle}</h2>
                <p className="text-sm text-[#7F1D1D] mt-0.5">{t.offline.bannerBody}</p>
              </div>
            </div>

            <div className="bg-white border border-[#FECACA] rounded-xl p-4 space-y-1.5">
              <div className="text-xs font-bold text-[#475E75]">
                {t.offline.lastSavedHeading}
                {lastSavedSummary
                  ? ` · Saved ${new Date(lastSavedSummary.savedAt).toLocaleString()}`
                  : ''}
              </div>
              {lastSavedSummary ? (
                <div className="space-y-1 text-sm text-[#0F223A]">
                  <div className="font-bold text-base">
                    {lastSavedSummary.destinationPrimary}
                    {lastSavedSummary.destinationLocal ? ` (${lastSavedSummary.destinationLocal})` : ''}
                  </div>
                  <div className="font-semibold text-[#0D6E6E]">
                    {lastSavedSummary.serviceIdentifier} · {lastSavedSummary.fareSummary}
                  </div>
                  <div className="text-xs text-[#354B63]">
                    Boarding: {lastSavedSummary.boardingPoint}
                  </div>
                  <ol className="list-decimal list-inside text-xs text-[#354B63] pt-1 space-y-0.5">
                    {lastSavedSummary.directions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ol>
                </div>
              ) : (
                <p className="text-sm text-[#475E75]">{t.offline.noSavedYet}</p>
              )}
            </div>
          </section>
        )}

        {/* Two-Failure Escalation Recovery Card (Touch choices, Typing, or Staff Help) */}
        {consecutiveFailures >= 2 && screen !== 'staff' && (
          <section
            role="alert"
            className="bg-[#FEF3C7] border-2 border-[#B45309] rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <BellRing className="w-5 h-5 text-[#92400E] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-[#92400E]">{t.escalation.title}</h2>
                <p className="text-sm text-[#0F223A] mt-0.5">{t.escalation.body}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setScreen('journey');
                  setConsecutiveFailures(0);
                  window.setTimeout(() => destinationInputRef.current?.focus(), 60);
                }}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-white border border-[#0F223A] text-[#0F223A] text-sm font-semibold"
              >
                Use Touch Choices / Type
              </button>
              <button
                type="button"
                onClick={() => {
                  setStaffHelpAck(true);
                  recordPilotMetric('transport', false, true);
                }}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#0F223A] text-white text-sm font-semibold"
              >
                {t.escalation.requestStaffBtn}
              </button>
            </div>
            {staffHelpAck && (
              <p className="text-sm font-bold text-[#15803D]">{t.escalation.staffRequestedAck}</p>
            )}
          </section>
        )}

        {/* Always-Visible Voice, Language, Replay, Correction & Back Controls on Traveller Screens */}
        {screen !== 'staff' && (
          <VoiceControlBar
            language={language}
            onChangeLanguage={(lang) => {
              setLanguage(lang);
              voice.stopSpeaking();
            }}
            voiceState={voice.voiceState}
            lastSpokenText={voice.lastSpokenText}
            lastTranscript={voice.lastTranscript}
            micError={voice.micError}
            deviceMode={deviceMode}
            currentScreen={screen}
            canGoBack={screenHistory.length > 0 || screen !== 'welcome'}
            isOffline={isOffline}
            onToggleListening={voice.toggleListening}
            onStopSpeaking={voice.stopSpeaking}
            onReplay={voice.replayLast}
            onCorrect={handleCorrectLastDetail}
            onBack={goBack}
            onRetryMic={() => {
              voice.clearMicError();
              void voice.startListening();
            }}
            onFocusTyping={() => {
              voice.clearMicError();
              if (screen === 'welcome') setScreen('journey');
              window.setTimeout(() => destinationInputRef.current?.focus(), 80);
            }}
            onSimulateTranscript={voice.simulateTranscript}
            onSimulateMicFailure={voice.simulateMicFailure}
          />
        )}

        {/* Active Screen Router */}
        {screen === 'welcome' && (
          <WelcomeScreen
            language={language}
            deviceMode={deviceMode}
            isOffline={isOffline}
            onSelectLanguage={(lang) => {
              setLanguage(lang);
              void voice.speak(UI_STRINGS[lang].welcome.spokenGreeting, lang);
            }}
            onNavigate={navigateTo}
            onSpeakWelcome={() => void voice.speak(t.welcome.spokenGreeting, language)}
            onRestoreToken={restoreHandoffToken}
            lastSavedSummary={lastSavedSummary}
            cloudJourneys={cloudJourneys}
          />
        )}

        {screen === 'journey' && (
          <JourneyAssistantScreen
            language={language}
            deviceMode={deviceMode}
            isOffline={isOffline}
            catalog={catalog}
            slotState={slotState}
            activeSubTab={journeySubTab}
            onChangeSubTab={setJourneySubTab}
            onUpdateSlotState={setSlotState}
            onSubmitUtterance={handleUtterance}
            onGenerateQr={handleGenerateQr}
            onOpenPrintSlip={handleOpenPrintSlip}
            onSaveCloudJourney={
              user
                ? async (option, dest) => {
                    await saveJourneyToCloud(user, {
                      language,
                      originId: slotState.originId,
                      destinationName: dest.name[language],
                      destinationLocal: dest.localScript,
                      selectedMode: option.mode,
                      fareAmount: slotState.agreedFareInr ?? option.fareInr,
                      fareStatus: slotState.agreedFareInr !== null ? 'agreed' : 'estimated',
                      boardingPoint: option.boardingPoint[language],
                    });
                  }
                : undefined
            }
            isSignedIn={Boolean(user)}
            inputRef={destinationInputRef}
            onRecordCompletedTask={(type) => recordPilotMetric(type, true)}
          />
        )}

        {screen === 'conversation' && (
          <ConversationHelpScreen
            language={language}
            isOffline={isOffline}
            activeContext={convContext}
            onChangeContext={setConvContext}
            preservedProduct={preservedProduct}
            preservedDestinationName={
              slotState.destination ? slotState.destination.name[language] : null
            }
            turns={convTurns}
            onAddTurn={(turn) => setConvTurns((prev) => [turn, ...prev])}
            agreement={agreement}
            onUpdateAgreement={setAgreement}
            onRecordAgreement={(amountInr, destination) => {
              const nowIso = new Date().toISOString();
              setAgreement((prev) => ({
                ...prev,
                destination,
                amountInr,
                recordedAt: nowIso,
              }));
              setSlotState((prev) => ({
                ...prev,
                agreedFareInr: amountInr,
              }));
              recordPilotMetric('conversation', true);
            }}
            onSpeakText={(txt, lang) => void voice.speak(txt, lang)}
            onRecordCompletedTask={() => recordPilotMetric('conversation', true)}
          />
        )}

        {screen === 'supermarket' && (
          <SupermarketGuideScreen
            language={language}
            deviceMode={deviceMode}
            isOffline={isOffline}
            catalog={catalog}
            storeQuery={storeQuery}
            onChangeStoreQuery={setStoreQuery}
            onAskShopStaff={(product) => {
              setPreservedProduct(product);
              setConvContext('shop_staff');
              navigateTo('conversation');
            }}
            onRecordCompletedTask={() => recordPilotMetric('supermarket', true)}
          />
        )}

        {screen === 'staff' && (
          <StaffUpdatesScreen
            language={language}
            catalog={catalog}
            staffToken={staffToken}
            onSetStaffToken={setStaffToken}
            onCatalogUpdated={(nextCatalog) => setCatalog(nextCatalog)}
            onSyncOverrideToCloud={
              user && isAdminCloudUser
                ? (params) => publishStaffOverrideToCloud(user, params)
                : undefined
            }
            isAdminCloudUser={isAdminCloudUser}
          />
        )}
      </main>

      {/* Quiet Footer: Demo Data attribution + Staff Updates strictly outside traveller navigation */}
      <footer className="border-t border-[#D7CFC0] bg-white mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#475E75]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#0F223A]">Vaani Vantena</span>
            <span aria-hidden="true">·</span>
            <span>Seeded Demo Data · Raw audio is never stored</span>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('staff')}
            className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#475E75] hover:text-[#0F223A] hover:bg-[#F2ECE0] flex items-center gap-1.5 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t.nav.staffPortal}</span>
          </button>
        </div>
      </footer>

      {/* QR Handoff / Print Compact Slip Modal */}
      {modalMode && (
        <QrAndSlipModal
          mode={modalMode}
          language={language}
          onClose={() => setModalMode(null)}
          handoffUrl={activeHandoffUrl}
          handoffToken={activeHandoffToken}
          expiresAt={activeHandoffExpiresAt}
          onDeleteSharedJourney={handleDeleteSharedJourney}
          onTestExpireLink={handleTestExpireLink}
          slipData={activeSlipData}
        />
      )}

      {/* Kiosk 100s Inactivity Warning Modal (Auto-clears at 120s unless extended) */}
      {deviceMode === 'kiosk' &&
        inactivitySeconds >= KIOSK_WARN_SECONDS &&
        inactivitySeconds < KIOSK_CLEAR_SECONDS && (
          <div
            className="fixed inset-0 z-50 bg-[#0F223A]/70 backdrop-blur-xs flex items-center justify-center p-4"
            role="alertdialog"
            aria-modal="true"
            aria-label={t.inactivity.title}
          >
            <div className="bg-[#FBF8F1] border-2 border-[#B45309] rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-xl font-bold text-[#0F223A]">{t.inactivity.title}</h2>
              <p className="text-sm text-[#354B63]">{t.inactivity.body}</p>
              <div className="text-2xl font-bold font-mono-tabular text-[#B45309]">
                Clearing in {KIOSK_CLEAR_SECONDS - inactivitySeconds}s
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setInactivitySeconds(0)}
                  className="flex-1 min-h-[48px] px-4 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold"
                >
                  {t.inactivity.extendBtn}
                </button>
                <button
                  type="button"
                  onClick={endKioskSession}
                  className="min-h-[48px] px-4 py-3 rounded-xl border border-[#0F223A] bg-white text-[#0F223A] font-semibold"
                >
                  {t.inactivity.endNowBtn}
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
