export type LanguageCode = 'en' | 'hi' | 'te';

export type AppScreen =
  | 'welcome'
  | 'journey'
  | 'conversation'
  | 'supermarket'
  | 'staff';

export type DeviceMode = 'kiosk' | 'mobile';

export type VoiceState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'needs_clarification';

export type PreferencePriority = 'cost' | 'wait' | 'walk';

export type TransportMode = 'bus' | 'auto' | 'cab';

export type DataFreshness = 'live' | 'scheduled' | 'stale' | 'unverified';

export interface LocalizedText {
  en: string;
  hi: string;
  te: string;
}

export interface PlaceOption {
  id: string;
  name: LocalizedText;
  localScript: string;
  hubType: string;
  isKioskPreset?: boolean;
}

export interface DestinationRecord {
  id: string;
  name: LocalizedText;
  localScript: string;
  landmark: LocalizedText;
  aliases: string[];
  ambiguousGroup?: string;
  distanceKm: number;
}

export interface TransportOption {
  id: string;
  mode: TransportMode;
  serviceIdentifier: string;
  label: LocalizedText;
  fareInr: number;
  fareStatus: 'estimated' | 'confirmed';
  waitMinutes: number;
  walkMeters: number;
  departureType: 'live' | 'scheduled';
  luggageMaxBags: number;
  luggageNote: LocalizedText;
  boardingPoint: LocalizedText;
  boardingZoneId: string;
  directions: LocalizedText[];
  providerName: string;
  source: string;
  updatedAt: string;
  isDemo: true;
}

export interface TrainRecord {
  id: string;
  trainNumber: string;
  name: LocalizedText;
  destination: LocalizedText;
  destinationLocal: string;
  aliases: string[];
  departureTime: string;
  platform: string;
  statusType: 'live' | 'scheduled';
  statusText: LocalizedText;
  boardingDirections: LocalizedText;
  source: string;
  updatedAt: string;
  isDemo: true;
}

export interface LocalProviderRecord {
  id: string;
  service: LocalizedText;
  providerName: string;
  location: LocalizedText;
  indicativePrice: string;
  criteriaNote: LocalizedText;
  availabilityNote: LocalizedText;
  handoffLabel: LocalizedText;
  source: string;
  updatedAt: string;
  isDemo: true;
}

export interface TerminalFacility {
  id: string;
  type: 'water' | 'toilet' | 'stall' | 'boarding';
  label: LocalizedText;
  zone: string;
  x: number;
  y: number;
  status: 'open' | 'busy' | 'closed' | 'unverified';
  note?: LocalizedText;
}

export interface SupermarketStore {
  id: string;
  name: LocalizedText;
  localScript: string;
  area: LocalizedText;
  entrances: {
    id: string;
    code: string;
    label: LocalizedText;
    x: number;
    y: number;
  }[];
  facilities: TerminalFacility[];
  source: string;
  updatedAt: string;
  isDemo: true;
}

export interface SupermarketProduct {
  id: string;
  storeId: string;
  name: LocalizedText;
  localScript: string;
  category: string;
  keywords: string[];
  priceInr: number;
  sizeLabel: string;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  stockCount: number;
  availabilityVerified: boolean;
  verificationNote: LocalizedText;
  aisle: string;
  shelf: string;
  mapX: number;
  mapY: number;
  imageUrl?: string;
  source: string;
  updatedAt: string;
  isDemo: true;
}

export interface OperationalCatalog {
  version: number;
  lastUpdatedAt: string;
  places: PlaceOption[];
  destinations: DestinationRecord[];
  transportOptions: TransportOption[];
  trains: TrainRecord[];
  localProviders: LocalProviderRecord[];
  terminalFacilities: TerminalFacility[];
  stores: SupermarketStore[];
  products: SupermarketProduct[];
}

export interface TransportSlotState {
  originId: string;
  destination: DestinationRecord | null;
  ambiguousCandidates: DestinationRecord[];
  bags: number | null;
  priority: PreferencePriority | null;
  selectedOptionId: string | null;
  agreedFareInr: number | null;
  lastUnclearPart: string | null;
}

export interface HandoffPayload {
  token?: string;
  language: LanguageCode;
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
  destinationLocal: string;
  bags: number;
  priority: PreferencePriority;
  selectedOptionId: string;
  serviceIdentifier: string;
  mode: TransportMode;
  fareAmount: number;
  fareStatus: 'estimated' | 'agreed';
  boardingPoint: string;
  directions: string[];
  createdAt?: string;
  expiresAt?: string;
}

export interface PrintSlipData {
  primaryDestination: string;
  secondaryLocalDestination: string | null;
  serviceIdentifier: string;
  modeLabel: string;
  boardingPoint: string;
  directions: string[];
  timestamp: string;
  fareText: string;
  fareQualifier: string;
  demoDisclaimer: string;
}

export type ConversationContextId = 'auto_driver' | 'shop_staff' | 'local_helper';

export interface ConversationTurn {
  id: string;
  speaker: 'traveller' | 'local';
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  originalText: string;
  translatedText: string;
  detectedAmountInr?: number | null;
  timestamp: string;
}

export interface FareAgreement {
  destination: string;
  amountInr: number;
  travellerConfirmed: boolean;
  otherSpeakerConfirmed: boolean;
  recordedAt: string | null;
}

export interface StaffOverrideInput {
  category: 'transport' | 'train' | 'product' | 'facility';
  targetId: string;
  changes: Record<string, string | number | boolean>;
  summary: string;
}

export interface PilotMetricInput {
  taskType: 'transport' | 'train' | 'conversation' | 'supermarket' | 'handoff';
  language: LanguageCode;
  completed: boolean;
  durationMs: number;
  corrections: number;
  voiceFailures: number;
  staffHelpRequested: boolean;
}

export interface SavedOfflineSummary {
  savedAt: string;
  language: LanguageCode;
  title: string;
  destinationPrimary: string;
  destinationLocal: string | null;
  serviceIdentifier: string;
  boardingPoint: string;
  fareSummary: string;
  directions: string[];
}
