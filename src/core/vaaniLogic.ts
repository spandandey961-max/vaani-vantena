import {
  DestinationRecord,
  HandoffPayload,
  LanguageCode,
  OperationalCatalog,
  PreferencePriority,
  PrintSlipData,
  StaffOverrideInput,
  SupermarketProduct,
  TrainRecord,
  TransportOption,
  TransportSlotState,
} from './types';
import { UI_STRINGS } from './i18n';

export type VoiceCommandResult =
  | { type: 'stop' }
  | { type: 'back' }
  | { type: 'change_language'; target?: LanguageCode }
  | null;

export function parseVoiceCommand(rawInput: string): VoiceCommandResult {
  const text = rawInput.trim().toLowerCase();
  if (!text) return null;

  if (
    /^(stop|ruko|band karo|chup|ఆపు|ఆపండి|रुको|बंद करो)$/i.test(text) ||
    text.includes('stop speaking') ||
    text.includes('stop voice')
  ) {
    return { type: 'stop' };
  }

  if (
    /^(back|go back|wapas|vaapas|peeche|వెనక్కి|వెనక్కి వెళ్ళు|वापस|पीछे जाओ)$/i.test(text)
  ) {
    return { type: 'back' };
  }

  if (
    text.includes('change language') ||
    text.includes('bhasha badlo') ||
    text.includes('भाषा बदल') ||
    text.includes('భాష మార్చు') ||
    text.includes('switch to')
  ) {
    if (text.includes('hindi') || text.includes('हिन्दी') || text.includes('हिंदी') || text.includes('హిందీ')) {
      return { type: 'change_language', target: 'hi' };
    }
    if (text.includes('telugu') || text.includes('తెలుగు') || text.includes('तेलुगु')) {
      return { type: 'change_language', target: 'te' };
    }
    if (text.includes('english') || text.includes('अंग्रेज़ी') || text.includes('ఇంగ్లీష్')) {
      return { type: 'change_language', target: 'en' };
    }
    return { type: 'change_language' };
  }

  if (/^(hindi|हिन्दी|हिंदी|హిందీ)$/i.test(text)) {
    return { type: 'change_language', target: 'hi' };
  }
  if (/^(telugu|తెలుగు|तेलुगु)$/i.test(text)) {
    return { type: 'change_language', target: 'te' };
  }
  if (/^(english|अंग्रेज़ी|ఇంగ్లీష్)$/i.test(text)) {
    return { type: 'change_language', target: 'en' };
  }

  return null;
}

export function extractBagCount(text: string): number | null {
  const lower = text.toLowerCase();
  const digitMatch = lower.match(/\b([0-9])\s*(bag|bags|suitcase|suitcases|luggage|बैग|बॅग|బ్యాగ్|బ్యాగులు|బ్యాగులతో)/i);
  if (digitMatch) {
    return Number(digitMatch[1]);
  }

  const wordPatterns: [RegExp, number][] = [
    [/(no bags|zero bags|0 bag|bina bag|बिना बैग|బ్యాగ్ లేదు)/i, 0],
    [/(\bone\b|\bek\b|एक|ఒక|ఒకటి).{0,15}(bag|bags|luggage|suitcase|बैग|बॅग|బ్యాగ్|బ్యాగు)/i, 1],
    [/(\btwo\b|\bdo\b|\brendu\b|दो|రెండు).{0,15}(bag|bags|luggage|suitcase|बैग|बॅग|బ్యాగ్|బ్యాగు)/i, 2],
    [/(\bthree\b|\bteen\b|\bmoodu\b|\bmudu\b|तीन|మూడు).{0,15}(bag|bags|luggage|suitcase|बैग|बॅग|బ్యాగ్|బ్యాగు)/i, 3],
    [/(\bfour\b|\bchar\b|\bnaalugu\b|चार|నాలుగు).{0,15}(bag|bags|luggage|suitcase|बैग|बॅग|బ్యాగ్|బ్యాగు)/i, 4],
  ];

  for (const [regex, count] of wordPatterns) {
    if (regex.test(lower)) {
      return count;
    }
  }
  return null;
}

export function extractPriority(text: string): PreferencePriority | null {
  const lower = text.toLowerCase();
  if (
    /(cheap|cheapest|lowest cost|low cost|less money|budget|sasta|kam kiraya|कम किराया|सस्ता|తక్కువ ఖర్చు|తక్కువ ధర|చౌక)/i.test(
      lower
    )
  ) {
    return 'cost';
  }
  if (
    /(fast|fastest|quick|shortest wait|less wait|jaldi|kam intezar|जल्दी|कम इंतज़ार|తొందరగా|తక్కువ వేచి)/i.test(
      lower
    )
  ) {
    return 'wait';
  }
  if (
    /(least walk|less walk|short walk|no walk|nearby|older|knee|paidal|kam chalna|कम पैदल|తక్కువ నడక|నడవలేను)/i.test(
      lower
    )
  ) {
    return 'walk';
  }
  return null;
}

export interface TransportParseResult {
  nextState: TransportSlotState;
  needsClarification: boolean;
  unclearNoiseDetected: boolean;
  understoodSummaryParts: string[];
  missingQuestions: ('destination' | 'bags' | 'priority')[];
  recognizedAnything: boolean;
}

export function parseTransportUtterance(
  rawText: string,
  priorState: TransportSlotState,
  catalog: OperationalCatalog
): TransportParseResult {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const hasNoiseMarker =
    /\[noise\]|\?\?\?|inaudible|garbled|unclear|muffled|zzz/i.test(text);

  const detectedBags = extractBagCount(text);
  const detectedPriority = extractPriority(text);

  // Match destination aliases or ambiguous group
  let matchedDestination: DestinationRecord | null = null;
  let ambiguousCandidates: DestinationRecord[] = [];

  for (const dest of catalog.destinations) {
    const names = [
      dest.name.en.toLowerCase(),
      dest.name.hi.toLowerCase(),
      dest.name.te.toLowerCase(),
      dest.localScript.toLowerCase(),
      ...dest.aliases.map((a) => a.toLowerCase()),
    ];
    if (names.some((alias) => alias.length >= 4 && lower.includes(alias))) {
      matchedDestination = dest;
      break;
    }
  }

  // Check ambiguous terms when no specific destination matched
  if (!matchedDestination) {
    const mentionsGandhi = /(gandhi|गांधी|గాంధీ)/i.test(lower);
    if (mentionsGandhi) {
      ambiguousCandidates = catalog.destinations.filter(
        (d) => d.ambiguousGroup === 'gandhi'
      );
    }
  }

  // Self-correction & context retention: preserve prior understood slots unless overwritten
  const nextDestination = matchedDestination ?? (ambiguousCandidates.length > 0 ? null : priorState.destination);
  const nextBags = detectedBags !== null ? detectedBags : priorState.bags;
  const nextPriority = detectedPriority ?? priorState.priority;

  const recognizedAnything =
    matchedDestination !== null ||
    ambiguousCandidates.length > 0 ||
    detectedBags !== null ||
    detectedPriority !== null;

  const understoodSummaryParts: string[] = [];
  if (nextDestination) understoodSummaryParts.push(nextDestination.name.en);
  if (nextBags !== null) understoodSummaryParts.push(`${nextBags} bag${nextBags === 1 ? '' : 's'}`);
  if (nextPriority) understoodSummaryParts.push(`priority: ${nextPriority}`);

  const missingQuestions: ('destination' | 'bags' | 'priority')[] = [];
  if (!nextDestination) missingQuestions.push('destination');
  if (nextBags === null) missingQuestions.push('bags');
  if (!nextPriority) missingQuestions.push('priority');

  const unclearNoiseDetected = hasNoiseMarker && (!matchedDestination || !recognizedAnything);
  const needsClarification =
    ambiguousCandidates.length > 0 || unclearNoiseDetected || !recognizedAnything;

  return {
    nextState: {
      ...priorState,
      destination: nextDestination,
      ambiguousCandidates,
      bags: nextBags,
      priority: nextPriority,
      lastUnclearPart: unclearNoiseDetected && !nextDestination ? 'destination' : null,
    },
    needsClarification,
    unclearNoiseDetected,
    understoodSummaryParts,
    missingQuestions,
    recognizedAnything,
  };
}

export interface TransportRecommendation {
  recommendedOption: TransportOption;
  rankedOptions: TransportOption[];
  reason: Record<LanguageCode, string>;
}

export function recommendTransport(
  options: TransportOption[],
  bags: number,
  priority: PreferencePriority
): TransportRecommendation {
  const scored = options.map((opt) => {
    let score = 0;
    if (priority === 'cost') {
      // Lower fare is strongly preferred, slight penalty if luggage exceeds comfort
      score = 1000 - opt.fareInr * 2 - (bags > opt.luggageMaxBags ? 45 : 0);
    } else if (priority === 'wait') {
      score = 1000 - opt.waitMinutes * 40 - (bags > opt.luggageMaxBags ? 120 : 0);
    } else {
      // priority === 'walk'
      score = 1000 - opt.walkMeters * 2 - (bags > opt.luggageMaxBags ? 150 : 0);
    }
    return { opt, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].opt;
  const luggageFits = bags <= best.luggageMaxBags;

  const reason: Record<LanguageCode, string> = {
    en:
      priority === 'cost'
        ? `${best.serviceIdentifier} has the lowest estimated fare (₹${best.fareInr}).${
            !luggageFits ? ` Note: with ${bags} bags, boarding may feel tight; Auto (₹${options.find((o) => o.mode === 'auto')?.fareInr ?? 150}) offers easier space.` : ''
          }`
        : priority === 'wait'
        ? `${best.serviceIdentifier} has the shortest wait (${best.waitMinutes} min) and fits ${bags} bag${bags === 1 ? '' : 's'} comfortably.`
        : `${best.serviceIdentifier} requires the least walking (${best.walkMeters} m) and easily carries ${bags} bag${bags === 1 ? '' : 's'}.`,
    hi:
      priority === 'cost'
        ? `${best.label.hi} का अनुमानित किराया सबसे कम (₹${best.fareInr}) है।${
            !luggageFits ? ` ध्यान दें: ${bags} बैग के साथ जगह कम पड़ सकती है; ऑटो अधिक आरामदायक रहेगा।` : ''
          }`
        : priority === 'wait'
        ? `${best.label.hi} में सबसे कम इंतज़ार (${best.waitMinutes} मिनट) है और ${bags} बैग आराम से आ जाएंगे।`
        : `${best.label.hi} के लिए सबसे कम पैदल चलना (${best.walkMeters} मी.) पड़ता है और ${bags} बैग आसानी से रखे जा सकते हैं।`,
    te:
      priority === 'cost'
        ? `${best.label.te} అంచనా ఛార్జీ అత్యంత తక్కువ (₹${best.fareInr}).${
            !luggageFits ? ` గమనిక: ${bags} బ్యాగులతో కొంచెం ఇరుకుగా ఉండవచ్చు; ఆటో మరింత సౌకర్యంగా ఉంటుంది.` : ''
          }`
        : priority === 'wait'
        ? `${best.label.te} లో వేచి ఉండే సమయం అత్యంత తక్కువ (${best.waitMinutes} నిమిషాలు) మరియు ${bags} బ్యాగులు సులభంగా పడతాయి.`
        : `${best.label.te} కోసం అత్యంత తక్కువ నడక (${best.walkMeters} మీ.) సరిపోతుంది మరియు ${bags} బ్యాగులు సులభంగా పడతాయి.`,
  };

  return {
    recommendedOption: best,
    rankedOptions: scored.map((s) => s.opt),
    reason,
  };
}

export function searchTrainsByDestination(trains: TrainRecord[], query: string): TrainRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return trains;

  return trains.filter((t) => {
    const haystack = [
      t.trainNumber,
      t.name.en,
      t.name.hi,
      t.name.te,
      t.destination.en,
      t.destination.hi,
      t.destination.te,
      t.destinationLocal,
      ...t.aliases,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q) || q.split(/\s+/).some((tok) => tok.length >= 3 && haystack.includes(tok));
  });
}

export interface ProductSearchResult {
  maxPriceInr: number | null;
  stockedMatches: SupermarketProduct[];
  unavailableMatches: SupermarketProduct[];
  hasUnverified: boolean;
}

export function extractMaxPrice(query: string): number | null {
  const lower = query.toLowerCase();
  const match =
    lower.match(/(?:below|under|less than|upto|up to|max|within|<=)\s*₹?\s*(\d{2,5})/i) ||
    lower.match(/₹?\s*(\d{2,5})\s*(?:se kam|ke andar|से कम|के अंदर|లోపు|కంటే తక్కువ|lopu)/i);
  if (match) {
    return Number(match[1]);
  }
  return null;
}

export function searchSupermarketProducts(
  products: SupermarketProduct[],
  query: string,
  storeId: string
): ProductSearchResult {
  const storeProducts = products.filter((p) => p.storeId === storeId);
  const q = query.trim().toLowerCase();
  const maxPriceInr = extractMaxPrice(q);

  // Strip price phrases so keywords match descriptions cleanly
  const cleanedTokens = q
    .replace(/(?:below|under|less than|upto|up to|max|within|se kam|ke andar|से कम|के अंदर|లోపు|కంటే తక్కువ|lopu|rupees|rs|₹|\d+)/gi, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !['for', 'the', 'and', 'with', 'need', 'want', 'show', 'give', 'me'].includes(tok));

  const matched = storeProducts.filter((p) => {
    if (maxPriceInr !== null && p.priceInr > maxPriceInr) {
      return false;
    }
    if (cleanedTokens.length === 0) return true;

    const searchable = [
      p.name.en,
      p.name.hi,
      p.name.te,
      p.localScript,
      p.category,
      ...p.keywords,
    ]
      .join(' ')
      .toLowerCase();

    // Direct phrase match or multi-token description match (e.g. "soap for washing clothes")
    if (p.keywords.some((kw) => q.includes(kw.toLowerCase()))) return true;
    return cleanedTokens.some((tok) => searchable.includes(tok));
  });

  const stockedMatches = matched.filter((p) => p.stockStatus !== 'out_of_stock');
  const unavailableMatches = matched.filter((p) => p.stockStatus === 'out_of_stock');
  const hasUnverified = matched.some((p) => !p.availabilityVerified);

  return {
    maxPriceInr,
    stockedMatches,
    unavailableMatches,
    hasUnverified,
  };
}

export function buildPrintSlip(params: {
  language: LanguageCode;
  destinationSelectedScript: string;
  destinationLocalScript: string;
  serviceIdentifier: string;
  modeLabel: string;
  boardingPoint: string;
  directions: string[];
  fareAmount: number;
  fareStatus: 'estimated' | 'agreed';
  timestampIso: string;
}): PrintSlipData {
  const normSelected = params.destinationSelectedScript.trim();
  const normLocal = params.destinationLocalScript.trim();
  const deduplicatedSecondary =
    normSelected.toLowerCase() === normLocal.toLowerCase() ? null : normLocal;

  const fareQualifier =
    params.fareStatus === 'agreed'
      ? params.language === 'hi'
        ? 'स्पष्ट रूप से तय किराया (दोनों पक्षों द्वारा पुष्ट)'
        : params.language === 'te'
        ? 'స్పష్టంగా అంగీకరించిన ఛార్జీ (ఇద్దరూ నిర్ధారించారు)'
        : 'Explicitly agreed fare (confirmed by both speakers)'
      : params.language === 'hi'
      ? 'अनुमानित किराया (डेमो डेटा)'
      : params.language === 'te'
      ? 'అంచనా ఛార్జీ (డెమో డేటా)'
      : 'Estimated fare (Demo Data)';

  return {
    primaryDestination: normSelected,
    secondaryLocalDestination: deduplicatedSecondary,
    serviceIdentifier: params.serviceIdentifier,
    modeLabel: params.modeLabel,
    boardingPoint: params.boardingPoint,
    directions: params.directions.slice(0, 3),
    timestamp: params.timestampIso,
    fareText: `₹${params.fareAmount}`,
    fareQualifier,
    demoDisclaimer: UI_STRINGS[params.language].demoSlipInvalid,
  };
}

export function sanitizeHandoffPayload(input: Record<string, unknown>): HandoffPayload {
  const lang = input.language === 'hi' || input.language === 'te' ? input.language : 'en';
  const priority =
    input.priority === 'cost' || input.priority === 'wait' || input.priority === 'walk'
      ? input.priority
      : 'walk';
  const mode =
    input.mode === 'bus' || input.mode === 'auto' || input.mode === 'cab' ? input.mode : 'auto';
  const fareStatus = input.fareStatus === 'agreed' ? 'agreed' : 'estimated';

  const directions = Array.isArray(input.directions)
    ? input.directions
        .filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        .slice(0, 5)
        .map((d) => d.slice(0, 220))
    : [];

  return {
    language: lang,
    originId: String(input.originId ?? 'secunderabad-hub').slice(0, 80),
    originName: String(input.originName ?? 'Secunderabad Central Transit Hub').slice(0, 140),
    destinationId: String(input.destinationId ?? 'river-hostel').slice(0, 80),
    destinationName: String(input.destinationName ?? '').slice(0, 160),
    destinationLocal: String(input.destinationLocal ?? '').slice(0, 160),
    bags: Math.max(0, Math.min(10, Number(input.bags ?? 0) || 0)),
    priority,
    selectedOptionId: String(input.selectedOptionId ?? 'opt-auto-stand-b').slice(0, 80),
    serviceIdentifier: String(input.serviceIdentifier ?? '').slice(0, 120),
    mode,
    fareAmount: Math.max(0, Math.min(100000, Number(input.fareAmount ?? 0) || 0)),
    fareStatus,
    boardingPoint: String(input.boardingPoint ?? '').slice(0, 180),
    directions,
  };
}

export function isHandoffExpired(expiresAtIso: string, nowMs: number = Date.now()): boolean {
  const exp = Date.parse(expiresAtIso);
  if (Number.isNaN(exp)) return true;
  return nowMs >= exp;
}

export function applyStaffOverrideToCatalog(
  catalog: OperationalCatalog,
  override: StaffOverrideInput,
  updatedAtIso: string = new Date().toISOString()
): OperationalCatalog {
  const next: OperationalCatalog = structuredClone(catalog);
  next.version += 1;
  next.lastUpdatedAt = updatedAtIso;

  if (override.category === 'transport') {
    const opt = next.transportOptions.find((o) => o.id === override.targetId);
    if (opt) {
      if (typeof override.changes.fareInr === 'number' && override.changes.fareInr >= 0) {
        opt.fareInr = override.changes.fareInr;
      }
      if (typeof override.changes.waitMinutes === 'number' && override.changes.waitMinutes >= 0) {
        opt.waitMinutes = override.changes.waitMinutes;
      }
      if (
        override.changes.departureType === 'live' ||
        override.changes.departureType === 'scheduled'
      ) {
        opt.departureType = override.changes.departureType;
      }
      if (
        override.changes.fareStatus === 'confirmed' ||
        override.changes.fareStatus === 'estimated'
      ) {
        opt.fareStatus = override.changes.fareStatus;
      }
      opt.source = 'Staff Override · Demo Data';
      opt.updatedAt = updatedAtIso;
    }
  } else if (override.category === 'train') {
    const train = next.trains.find((t) => t.id === override.targetId);
    if (train) {
      if (typeof override.changes.platform === 'string' && override.changes.platform.trim()) {
        train.platform = override.changes.platform.trim().slice(0, 40);
      }
      if (
        override.changes.statusType === 'live' ||
        override.changes.statusType === 'scheduled'
      ) {
        train.statusType = override.changes.statusType;
      }
      if (typeof override.changes.statusNote === 'string' && override.changes.statusNote.trim()) {
        const note = override.changes.statusNote.trim().slice(0, 140);
        train.statusText = { en: note, hi: note, te: note };
      }
      train.source = 'Staff Override · Platform Board';
      train.updatedAt = updatedAtIso;
    }
  } else if (override.category === 'product') {
    const prod = next.products.find((p) => p.id === override.targetId);
    if (prod) {
      if (typeof override.changes.priceInr === 'number' && override.changes.priceInr >= 0) {
        prod.priceInr = override.changes.priceInr;
      }
      if (
        override.changes.stockStatus === 'in_stock' ||
        override.changes.stockStatus === 'low_stock' ||
        override.changes.stockStatus === 'out_of_stock'
      ) {
        prod.stockStatus = override.changes.stockStatus;
        if (override.changes.stockStatus === 'out_of_stock') {
          prod.stockCount = 0;
        } else if (prod.stockCount === 0) {
          prod.stockCount = 10;
        }
      }
      if (typeof override.changes.availabilityVerified === 'boolean') {
        prod.availabilityVerified = override.changes.availabilityVerified;
        prod.verificationNote = override.changes.availabilityVerified
          ? {
              en: 'Verified by store staff just now',
              hi: 'स्टोर स्टाफ द्वारा अभी सत्यापित',
              te: 'స్టోర్ స్టాఫ్ ఇప్పుడే ధృవీకరించారు',
            }
          : {
              en: 'Availability unverified — confirm with shop staff.',
              hi: 'उपलब्धता सत्यापित नहीं — कृपया स्टाफ से पूछें।',
              te: 'అందుబాటు ధృవీకరించబడలేదు — స్టాఫ్‌ను అడగండి.',
            };
      }
      prod.source = 'Staff Override · Store Inventory';
      prod.updatedAt = updatedAtIso;
    }
  } else if (override.category === 'facility') {
    const fac = next.terminalFacilities.find((f) => f.id === override.targetId);
    if (
      fac &&
      (override.changes.status === 'open' ||
        override.changes.status === 'busy' ||
        override.changes.status === 'closed' ||
        override.changes.status === 'unverified')
    ) {
      fac.status = override.changes.status;
    }
  }

  return next;
}
