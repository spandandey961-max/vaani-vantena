import React, { useMemo, useState } from 'react';
import {
  Bus,
  Car,
  CarTaxiFront,
  ClipboardPaste,
  MapPin,
  QrCode,
  Printer,
  CheckCircle2,
  AlertTriangle,
  TrainFront,
  Users,
  Bookmark,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  DestinationRecord,
  DeviceMode,
  LanguageCode,
  OperationalCatalog,
  PreferencePriority,
  TransportOption,
  TransportSlotState,
} from '../core/types';
import { UI_STRINGS } from '../core/i18n';
import { recommendTransport, searchTrainsByDestination } from '../core/vaaniLogic';
import { WayfindingMap } from '../components/WayfindingMap';

interface JourneyAssistantScreenProps {
  language: LanguageCode;
  deviceMode: DeviceMode;
  isOffline: boolean;
  catalog: OperationalCatalog;
  slotState: TransportSlotState;
  activeSubTab: 'transport' | 'trains' | 'providers';
  onChangeSubTab: (tab: 'transport' | 'trains' | 'providers') => void;
  onUpdateSlotState: (updater: (prev: TransportSlotState) => TransportSlotState) => void;
  onSubmitUtterance: (text: string) => void;
  onGenerateQr: (option: TransportOption, destination: DestinationRecord) => Promise<void>;
  onOpenPrintSlip: (option: TransportOption, destination: DestinationRecord) => void;
  onSaveCloudJourney?: (option: TransportOption, destination: DestinationRecord) => Promise<void>;
  isSignedIn: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onRecordCompletedTask: (taskType: 'transport' | 'train') => void;
}

export const JourneyAssistantScreen: React.FC<JourneyAssistantScreenProps> = ({
  language,
  deviceMode,
  isOffline,
  catalog,
  slotState,
  activeSubTab,
  onChangeSubTab,
  onUpdateSlotState,
  onSubmitUtterance,
  onGenerateQr,
  onOpenPrintSlip,
  onSaveCloudJourney,
  isSignedIn,
  inputRef,
  onRecordCompletedTask,
}) => {
  const t = UI_STRINGS[language];
  const [textInput, setTextInput] = useState('');
  const [manualPasteVisible, setManualPasteVisible] = useState(false);
  const [manualPasteText, setManualPasteText] = useState('');
  const [showMorePlaces, setShowMorePlaces] = useState(false);
  const [consequentialConfirmed, setConsequentialConfirmed] = useState(false);
  const [handoffConfirmModal, setHandoffConfirmModal] = useState<{
    title: string;
    providerName: string;
    destinationText: string;
    fareText: string;
  } | null>(null);
  const [demoHandoffCompletedMsg, setDemoHandoffCompletedMsg] = useState<string | null>(null);
  const [cloudSavedMsg, setCloudSavedMsg] = useState<string | null>(null);
  const [trainQuery, setTrainQuery] = useState('');

  const selectedOrigin = useMemo(
    () =>
      catalog.places.find((p) => p.id === slotState.originId) ?? catalog.places[0],
    [catalog.places, slotState.originId]
  );

  const recommendation = useMemo(() => {
    if (!slotState.destination || slotState.bags === null || !slotState.priority) {
      return null;
    }
    return recommendTransport(catalog.transportOptions, slotState.bags, slotState.priority);
  }, [catalog.transportOptions, slotState.bags, slotState.destination, slotState.priority]);

  const selectedOption = useMemo(() => {
    if (!slotState.selectedOptionId) return recommendation?.recommendedOption ?? null;
    return (
      catalog.transportOptions.find((o) => o.id === slotState.selectedOptionId) ??
      recommendation?.recommendedOption ??
      null
    );
  }, [catalog.transportOptions, recommendation, slotState.selectedOptionId]);

  const filteredTrains = useMemo(
    () => searchTrainsByDestination(catalog.trains, trainQuery),
    [catalog.trains, trainQuery]
  );

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isOffline) return;
    setConsequentialConfirmed(false);
    setDemoHandoffCompletedMsg(null);
    onSubmitUtterance(textInput.trim());
    setTextInput('');
  };

  const handlePasteAddress = async () => {
    if (isOffline) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        throw new Error('Clipboard API unavailable');
      }
      const pasted = await navigator.clipboard.readText();
      if (!pasted.trim()) {
        setManualPasteVisible(true);
        return;
      }
      setTextInput(pasted.trim());
      setManualPasteVisible(false);
    } catch {
      setManualPasteVisible(true);
    }
  };

  const handleUseManualPaste = () => {
    if (!manualPasteText.trim()) return;
    setTextInput(manualPasteText.trim());
    onSubmitUtterance(manualPasteText.trim());
    setManualPasteText('');
    setManualPasteVisible(false);
  };

  const renderModeIcon = (mode: TransportOption['mode']) => {
    if (mode === 'bus') return <Bus className="w-6 h-6" />;
    if (mode === 'auto') return <CarTaxiFront className="w-6 h-6" />;
    return <Car className="w-6 h-6" />;
  };

  const kioskOriginPoint = useMemo(() => {
    const f = catalog.terminalFacilities.find((x) => x.id === 'fac-kiosk');
    return {
      x: f?.x ?? 240,
      y: f?.y ?? 200,
      label: f ? f.label[language] : 'Gate 2 Kiosk',
    };
  }, [catalog.terminalFacilities, language]);

  const targetFacilityPoint = useMemo(() => {
    if (!selectedOption) return null;
    const f = catalog.terminalFacilities.find((x) => x.id === selectedOption.boardingZoneId);
    if (!f) return null;
    return { x: f.x, y: f.y, label: f.label[language] };
  }, [catalog.terminalFacilities, language, selectedOption]);

  const primaryQuickDestinations = catalog.destinations.slice(0, 3);
  const extraQuickDestinations = catalog.destinations.slice(3);

  return (
    <div className="space-y-6">
      {/* Sub-navigation: 3 focused transport tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F223A]">{t.journey.title}</h1>
          <p className="text-xs text-[#475E75] mt-0.5">
            Demo Data · Catalog v{catalog.version} · Updated{' '}
            {new Date(catalog.lastUpdatedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Journey helper sections"
          className="inline-flex flex-wrap gap-1 p-1 bg-[#F2ECE0] border border-[#D7CFC0] rounded-xl"
        >
          {(
            [
              { id: 'transport', label: t.journey.transportTab, icon: Bus },
              { id: 'trains', label: t.journey.trainSearchTab, icon: TrainFront },
              { id: 'providers', label: t.journey.providersTab, icon: Users },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeSubTab(tab.id)}
                className={`min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0F223A] text-white'
                    : 'text-[#0F223A] hover:bg-white/80'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Origin / Current Hub Selector */}
      <section className="bg-white border border-[#D7CFC0] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <MapPin className="w-5 h-5 text-[#0D6E6E] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-[#475E75]">
              {deviceMode === 'kiosk'
                ? 'Preset Kiosk Location'
                : 'Your Starting Location (Mobile Mode)'}
            </div>
            <div className="font-bold text-[#0F223A]">{selectedOrigin.name[language]}</div>
            <div className="text-xs text-[#475E75]">
              {selectedOrigin.localScript} · {selectedOrigin.hubType}
            </div>
          </div>
        </div>

        {deviceMode === 'mobile' && (
          <div className="sm:w-72">
            <label htmlFor="mobile-origin-select" className="sr-only">
              Select supported place
            </label>
            <select
              id="mobile-origin-select"
              value={slotState.originId}
              onChange={(e) =>
                onUpdateSlotState((prev) => ({ ...prev, originId: e.target.value }))
              }
              className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold text-[#0F223A]"
            >
              {catalog.places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name[language]}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* TAB 1: TRANSPORT JOURNEY */}
      {activeSubTab === 'transport' && (
        <div className="space-y-6">
          {/* Destination Input + Paste Address + Quick Destinations */}
          <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-4">
            <form onSubmit={handleSubmitForm} className="space-y-3">
              <label
                htmlFor="destination-input"
                className="block text-base font-bold text-[#0F223A]"
              >
                {t.journey.whereToLabel}
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  ref={inputRef}
                  id="destination-input"
                  type="text"
                  disabled={isOffline}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={t.journey.whereToPlaceholder}
                  className="flex-1 min-h-[52px] px-4 py-3 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-base text-[#0F223A] placeholder:text-[#64748B] disabled:opacity-50"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isOffline}
                    onClick={handlePasteAddress}
                    className="min-h-[52px] min-w-[48px] px-4 py-3 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-[#0F223A] text-sm font-semibold flex items-center gap-2 hover:bg-[#F2ECE0] disabled:opacity-45 whitespace-nowrap"
                  >
                    <ClipboardPaste className="w-4 h-4 text-[#0D6E6E]" />
                    <span>{t.journey.pasteAddress}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isOffline || !textInput.trim()}
                    className="min-h-[52px] min-w-[48px] px-5 py-3 rounded-xl bg-[#0D6E6E] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#0A5858] disabled:opacity-45 whitespace-nowrap"
                  >
                    <Search className="w-4 h-4" />
                    <span>Find Routes</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Manual Paste Fallback when Clipboard permission fails */}
            {manualPasteVisible && (
              <div className="bg-[#FEF3C7] border border-[#B45309] rounded-xl p-4 space-y-2.5">
                <p className="text-sm font-medium text-[#92400E]">
                  {t.journey.manualPasteHint}
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="manual-paste-input" className="sr-only">
                    Manual paste address box
                  </label>
                  <input
                    id="manual-paste-input"
                    type="text"
                    value={manualPasteText}
                    onChange={(e) => setManualPasteText(e.target.value)}
                    placeholder="Long-press or Ctrl+V to paste address here..."
                    className="flex-1 min-h-[48px] px-3.5 py-2 rounded-xl border border-[#B45309] bg-white text-sm text-[#0F223A]"
                  />
                  <button
                    type="button"
                    onClick={handleUseManualPaste}
                    className="min-h-[48px] px-4 py-2 rounded-xl bg-[#0F223A] text-white text-sm font-semibold whitespace-nowrap"
                  >
                    Use Address
                  </button>
                </div>
              </div>
            )}

            {/* Quick Tap Destinations (3 initially + More Options) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#475E75]">
                <span>Common destinations</span>
                <button
                  type="button"
                  onClick={() => setShowMorePlaces((s) => !s)}
                  className="text-[#0D6E6E] hover:underline flex items-center gap-1 min-h-[36px]"
                >
                  <span>{showMorePlaces ? t.controls.fewerOptions : t.controls.moreOptions}</span>
                  {showMorePlaces ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {primaryQuickDestinations.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    disabled={isOffline}
                    onClick={() => {
                      setConsequentialConfirmed(false);
                      onUpdateSlotState((prev) => ({
                        ...prev,
                        destination: dest,
                        ambiguousCandidates: [],
                        lastUnclearPart: null,
                      }));
                    }}
                    className={`min-h-[48px] min-w-[48px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-45 ${
                      slotState.destination?.id === dest.id
                        ? 'bg-[#0F223A] border-[#0F223A] text-white'
                        : 'bg-[#FBF8F1] border-[#D7CFC0] text-[#0F223A] hover:border-[#0D6E6E]'
                    }`}
                  >
                    {dest.name[language]}
                  </button>
                ))}
                {showMorePlaces &&
                  extraQuickDestinations.map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      disabled={isOffline}
                      onClick={() => {
                        setConsequentialConfirmed(false);
                        onUpdateSlotState((prev) => ({
                          ...prev,
                          destination: dest,
                          ambiguousCandidates: [],
                          lastUnclearPart: null,
                        }));
                      }}
                      className={`min-h-[48px] min-w-[48px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-45 ${
                        slotState.destination?.id === dest.id
                          ? 'bg-[#0F223A] border-[#0F223A] text-white'
                          : 'bg-[#FBF8F1] border-[#D7CFC0] text-[#0F223A] hover:border-[#0D6E6E]'
                      }`}
                    >
                      {dest.name[language]}
                    </button>
                  ))}
              </div>
            </div>
          </section>

          {/* Noise / Partial Understanding Retention Card */}
          {slotState.lastUnclearPart === 'destination' && (
            <div
              role="status"
              className="bg-[#FEF3C7] border border-[#B45309] rounded-2xl p-5 space-y-2"
            >
              <div className="flex items-center gap-2 font-bold text-[#92400E]">
                <AlertTriangle className="w-5 h-5" />
                <span>Partial speech understood — kept your details</span>
              </div>
              <p className="text-sm text-[#0F223A]">
                {slotState.bags !== null
                  ? `Kept luggage: ${slotState.bags} bag${slotState.bags === 1 ? '' : 's'}. Only the destination name was unclear—please say or tap your destination above.`
                  : 'Part of the speech had background noise. Please repeat or tap only your destination.'}
              </p>
            </div>
          )}

          {/* Ambiguity Disambiguation Card (Candidate Names + Landmarks) */}
          {slotState.ambiguousCandidates.length > 0 && (
            <section
              aria-label="Choose matching destination"
              className="bg-white border-2 border-[#B45309] rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center gap-2 font-bold text-[#92400E]">
                <AlertTriangle className="w-5 h-5" />
                <span>{t.journey.ambiguityPrompt}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {slotState.ambiguousCandidates.slice(0, 3).map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => {
                      setConsequentialConfirmed(false);
                      onUpdateSlotState((prev) => ({
                        ...prev,
                        destination: cand,
                        ambiguousCandidates: [],
                        lastUnclearPart: null,
                      }));
                    }}
                    className="min-h-[84px] p-4 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] hover:border-[#0D6E6E] hover:bg-[#EEF7F6] text-left space-y-1 transition-colors"
                  >
                    <div className="font-bold text-[#0F223A]">{cand.name[language]}</div>
                    <div className="text-xs font-semibold text-[#0D6E6E]">{cand.localScript}</div>
                    <div className="text-xs text-[#475E75]">{cand.landmark[language]}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Retained Context + Ask ONLY Missing Questions */}
          {(slotState.destination || slotState.bags !== null || slotState.priority) && (
            <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-5">
              {/* Summary of Understood Details */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DCCF] pb-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#475E75]">
                    Current Trip Details (Preserved Across Corrections)
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base font-bold text-[#0F223A]">
                    <span>
                      {slotState.destination
                        ? slotState.destination.name[language]
                        : 'Destination pending'}
                    </span>
                    {slotState.destination &&
                      slotState.destination.name[language].toLowerCase() !==
                        slotState.destination.localScript.toLowerCase() && (
                        <span className="text-sm font-semibold text-[#0D6E6E]">
                          ({slotState.destination.localScript})
                        </span>
                      )}
                    {slotState.bags !== null && (
                      <span className="text-sm font-semibold text-[#354B63]">
                        · {slotState.bags} bag{slotState.bags === 1 ? '' : 's'}
                      </span>
                    )}
                    {slotState.priority && (
                      <span className="text-sm font-semibold text-[#354B63]">
                        · Priority:{' '}
                        {slotState.priority === 'cost'
                          ? t.journey.priorityCost
                          : slotState.priority === 'wait'
                          ? t.journey.priorityWait
                          : t.journey.priorityWalk}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Ask Luggage Question ONLY if missing or being adjusted */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="space-y-2.5">
                  <div className="text-sm font-bold text-[#0F223A]">
                    {t.journey.luggageQuestion}
                    {slotState.bags === null && (
                      <span className="text-xs font-semibold text-[#B45309] ml-2">
                        (Needed)
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[0, 1, 2, 3].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() =>
                          onUpdateSlotState((prev) => ({ ...prev, bags: count }))
                        }
                        aria-pressed={slotState.bags === count}
                        className={`min-w-[64px] min-h-[48px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                          slotState.bags === count
                            ? 'bg-[#0F223A] border-[#0F223A] text-white'
                            : 'bg-[#FBF8F1] border-[#D7CFC0] text-[#0F223A] hover:border-[#0D6E6E]'
                        }`}
                      >
                        {count === 3 ? '3+ bags' : `${count} bag${count === 1 ? '' : 's'}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ask Priority Question (3 choices: Cost, Wait, Walking) */}
                <div className="space-y-2.5">
                  <div className="text-sm font-bold text-[#0F223A]">
                    {t.journey.priorityQuestion}
                    {!slotState.priority && (
                      <span className="text-xs font-semibold text-[#B45309] ml-2">
                        (Choose one)
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'cost', label: t.journey.priorityCost },
                        { id: 'wait', label: t.journey.priorityWait },
                        { id: 'walk', label: t.journey.priorityWalk },
                      ] as { id: PreferencePriority; label: string }[]
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onUpdateSlotState((prev) => ({ ...prev, priority: p.id }));
                          onRecordCompletedTask('transport');
                        }}
                        aria-pressed={slotState.priority === p.id}
                        className={`min-h-[48px] min-w-[48px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                          slotState.priority === p.id
                            ? 'bg-[#0D6E6E] border-[#0D6E6E] text-white'
                            : 'bg-[#FBF8F1] border-[#D7CFC0] text-[#0F223A] hover:border-[#0D6E6E]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Explicit Consequential Confirmation */}
              {slotState.destination && slotState.bags !== null && (
                <div className="bg-[#FBF8F1] border border-[#D7CFC0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-sm text-[#0F223A]">
                    <strong>Confirm details:</strong> {slotState.destination.name[language]} (
                    {slotState.bags} bag{slotState.bags === 1 ? '' : 's'})
                  </div>
                  <button
                    type="button"
                    onClick={() => setConsequentialConfirmed((c) => !c)}
                    aria-pressed={consequentialConfirmed}
                    className={`min-h-[48px] min-w-[48px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                      consequentialConfirmed
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#0F223A] text-white hover:bg-[#1B3554]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{consequentialConfirmed ? 'Details Confirmed' : 'Confirm Details'}</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Transport Comparison & Recommendation (Bus ₹30, Auto ₹150, Cab ₹220) */}
          {recommendation && slotState.destination && (
            <section aria-label={t.journey.compareHeading} className="space-y-4">
              {/* Transparent Recommendation Explanation */}
              <div className="bg-[#EEF7F6] border border-[#0D6E6E] rounded-2xl p-5 space-y-1.5">
                <div className="text-xs font-bold text-[#0D6E6E]">
                  {t.journey.recommendedLabel}
                </div>
                <p className="text-base font-bold text-[#0F223A]">
                  {recommendation.reason[language]}
                </p>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0F223A]">{t.journey.compareHeading}</h2>
                <span className="text-xs text-[#475E75]">
                  Compare luggage fit, estimated fare, wait &amp; walk distance
                </span>
              </div>

              <div
                className={`grid grid-cols-1 ${
                  deviceMode === 'kiosk' ? 'md:grid-cols-3' : ''
                } gap-4`}
              >
                {catalog.transportOptions.map((opt) => {
                  const isRecommended = recommendation.recommendedOption.id === opt.id;
                  const isChosen = selectedOption?.id === opt.id;
                  const luggageTight = (slotState.bags ?? 0) > opt.luggageMaxBags;

                  return (
                    <div
                      key={opt.id}
                      className={`bg-white rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 transition-colors ${
                        isChosen
                          ? 'border-[#0D6E6E]'
                          : 'border-[#D7CFC0]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                                isChosen
                                  ? 'bg-[#0D6E6E] text-white'
                                  : 'bg-[#F2ECE0] text-[#0F223A]'
                              }`}
                            >
                              {renderModeIcon(opt.mode)}
                            </div>
                            <div>
                              <h3 className="font-bold text-[#0F223A] text-base leading-snug">
                                {opt.label[language]}
                              </h3>
                              <div className="text-xs text-[#475E75]">
                                {opt.serviceIdentifier}
                              </div>
                            </div>
                          </div>
                        </div>

                        {isRecommended && (
                          <div className="text-xs font-bold text-[#0D6E6E]">
                            Recommended for your priority
                          </div>
                        )}

                        {/* Tabular Metrics: Fare, Wait, Walk */}
                        <div className="grid grid-cols-3 gap-2 border-y border-[#E3DCCF] py-3 text-center">
                          <div>
                            <div className="text-xs text-[#475E75]">Fare</div>
                            <div className="text-lg font-bold font-mono-tabular text-[#0F223A]">
                              ₹{opt.fareInr}
                            </div>
                            <div className="text-[11px] text-[#475E75]">{opt.fareStatus}</div>
                          </div>
                          <div>
                            <div className="text-xs text-[#475E75]">Wait</div>
                            <div className="text-lg font-bold font-mono-tabular text-[#0F223A]">
                              {opt.waitMinutes}m
                            </div>
                            <div className="text-[11px] text-[#475E75]">{opt.departureType}</div>
                          </div>
                          <div>
                            <div className="text-xs text-[#475E75]">Walk</div>
                            <div className="text-lg font-bold font-mono-tabular text-[#0F223A]">
                              {opt.walkMeters}m
                            </div>
                            <div className="text-[11px] text-[#475E75]">level path</div>
                          </div>
                        </div>

                        {/* Luggage Suitability */}
                        <p
                          className={`text-xs font-medium leading-relaxed ${
                            luggageTight ? 'text-[#92400E]' : 'text-[#15803D]'
                          }`}
                        >
                          {luggageTight ? 'Tight for luggage: ' : 'Luggage fit: '}
                          {opt.luggageNote[language]}
                        </p>

                        <div className="text-[11px] text-[#475E75]">
                          {opt.source} · Updated{' '}
                          {new Date(opt.updatedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setDemoHandoffCompletedMsg(null);
                          onUpdateSlotState((prev) => ({
                            ...prev,
                            selectedOptionId: opt.id,
                          }));
                        }}
                        className={`w-full min-h-[48px] px-4 py-3 rounded-xl font-semibold text-sm transition-colors ${
                          isChosen
                            ? 'bg-[#0F223A] text-white'
                            : 'bg-[#0D6E6E] text-white hover:bg-[#0A5858]'
                        }`}
                      >
                        {isChosen ? t.journey.selectedLabel : t.journey.chooseOption}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Selected Option Boarding Guide + Terminal Map + QR / Print / Handoff */}
          {selectedOption && slotState.destination && (
            <section className="space-y-5">
              <div className="bg-white border border-[#D7CFC0] rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E3DCCF] pb-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#475E75]">
                      {selectedOption.serviceIdentifier} · {selectedOption.departureType.toUpperCase()} ·{' '}
                      {selectedOption.source}
                    </div>
                    <h2 className="text-2xl font-bold text-[#0F223A]">
                      {slotState.destination.name[language]}
                    </h2>
                    {slotState.destination.name[language].toLowerCase() !==
                      slotState.destination.localScript.toLowerCase() && (
                      <div className="text-lg font-bold text-[#0D6E6E]">
                        Local script: {slotState.destination.localScript}
                      </div>
                    )}
                    <p className="text-sm text-[#354B63]">
                      <strong>Boarding Point:</strong> {selectedOption.boardingPoint[language]}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-xs text-[#475E75]">
                      {slotState.agreedFareInr !== null
                        ? 'Explicitly Agreed Fare'
                        : `${selectedOption.fareStatus === 'confirmed' ? 'Confirmed' : 'Estimated'} Fare`}
                    </div>
                    <div className="text-3xl font-bold font-mono-tabular text-[#0F223A]">
                      ₹{slotState.agreedFareInr ?? selectedOption.fareInr}
                    </div>
                  </div>
                </div>

                {/* Step-by-step Mapped Directions */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#0F223A]">Walking &amp; Boarding Directions</h3>
                  <ol className="list-decimal list-inside space-y-2 text-sm text-[#0F223A]">
                    {selectedOption.directions.map((step, i) => (
                      <li key={i} className="leading-relaxed">
                        {step[language]}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Primary Handoff, QR, Print & Save Actions */}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isOffline}
                    onClick={() => onGenerateQr(selectedOption, slotState.destination!)}
                    className="min-h-[48px] min-w-[48px] px-4 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold text-sm flex items-center gap-2 hover:bg-[#0A5858] disabled:opacity-45 whitespace-nowrap"
                  >
                    <QrCode className="w-5 h-5" />
                    <span>{t.journey.continueMobileQr}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenPrintSlip(selectedOption, slotState.destination!)}
                    className="min-h-[48px] min-w-[48px] px-4 py-3 rounded-xl border border-[#0F223A] bg-white text-[#0F223A] font-semibold text-sm flex items-center gap-2 hover:bg-[#F2ECE0] whitespace-nowrap"
                  >
                    <Printer className="w-5 h-5" />
                    <span>{t.journey.printSlip}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isOffline}
                    onClick={() =>
                      setHandoffConfirmModal({
                        title: selectedOption.serviceIdentifier,
                        providerName: selectedOption.providerName,
                        destinationText: `${slotState.destination!.name[language]} (${slotState.destination!.localScript})`,
                        fareText: `₹${slotState.agreedFareInr ?? selectedOption.fareInr} (${
                          slotState.agreedFareInr !== null ? 'agreed' : selectedOption.fareStatus
                        })`,
                      })
                    }
                    className="min-h-[48px] min-w-[48px] px-4 py-3 rounded-xl bg-[#0F223A] text-white font-semibold text-sm flex items-center gap-2 hover:bg-[#1B3554] disabled:opacity-45 whitespace-nowrap"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{t.journey.providerHandoff}</span>
                  </button>

                  {isSignedIn && onSaveCloudJourney && (
                    <button
                      type="button"
                      disabled={isOffline}
                      onClick={async () => {
                        await onSaveCloudJourney(selectedOption, slotState.destination!);
                        setCloudSavedMsg('Saved to your personal Firebase account.');
                      }}
                      className="min-h-[48px] min-w-[48px] px-4 py-3 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-[#0F223A] font-semibold text-sm flex items-center gap-2 hover:bg-[#F2ECE0] disabled:opacity-45 whitespace-nowrap"
                    >
                      <Bookmark className="w-4 h-4 text-[#0D6E6E]" />
                      <span>Save to Cloud</span>
                    </button>
                  )}
                </div>

                {demoHandoffCompletedMsg && (
                  <div
                    role="status"
                    className="bg-[#FEF3C7] border border-[#B45309] rounded-xl p-4 text-sm font-bold text-[#92400E]"
                  >
                    {demoHandoffCompletedMsg}
                  </div>
                )}

                {cloudSavedMsg && (
                  <div
                    role="status"
                    className="bg-[#EEF7F6] border border-[#0D6E6E] rounded-xl p-3 text-sm font-semibold text-[#0D6E6E]"
                  >
                    {cloudSavedMsg}
                  </div>
                )}
              </div>

              {/* Terminal Map with Boarding Points, Water Points, Toilets, Stalls */}
              <WayfindingMap
                mode="terminal"
                language={language}
                originPoint={kioskOriginPoint}
                targetPoint={targetFacilityPoint}
                facilities={catalog.terminalFacilities}
                title="Secunderabad Hub Walking Map (Boarding, Water, Toilets & Stalls)"
              />
            </section>
          )}
        </div>
      )}

      {/* TAB 2: DESTINATION-BASED TRAIN SEARCH */}
      {activeSubTab === 'trains' && (
        <section className="space-y-4">
          <div className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-3">
            <label htmlFor="train-dest-input" className="block text-base font-bold text-[#0F223A]">
              Search trains by destination city or train number
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="train-dest-input"
                type="text"
                disabled={isOffline}
                value={trainQuery}
                onChange={(e) => {
                  setTrainQuery(e.target.value);
                  if (e.target.value.trim().length >= 3) {
                    onRecordCompletedTask('train');
                  }
                }}
                placeholder="e.g. Warangal, Vijayawada, Tirupati, Bengaluru..."
                className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm text-[#0F223A] disabled:opacity-50"
              />
              <div className="flex flex-wrap gap-2">
                {['Warangal', 'Vijayawada', 'Tirupati'].map((city) => (
                  <button
                    key={city}
                    type="button"
                    disabled={isOffline}
                    onClick={() => {
                      setTrainQuery(city);
                      onRecordCompletedTask('train');
                    }}
                    className="min-h-[48px] min-w-[48px] px-4 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold text-[#0F223A] hover:border-[#0D6E6E]"
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {filteredTrains.length === 0 ? (
              <div className="bg-white border border-[#D7CFC0] rounded-2xl p-6 text-center text-sm text-[#475E75]">
                No seeded trains matched “{trainQuery}”. Try Warangal, Vijayawada, Tirupati, or Bengaluru.
              </div>
            ) : (
              filteredTrains.map((train) => (
                <div
                  key={train.id}
                  className="bg-white border border-[#D7CFC0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#475E75]">
                      Train {train.trainNumber} · {train.statusType.toUpperCase()} · {train.source} · Updated{' '}
                      {new Date(train.updatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <h3 className="text-lg font-bold text-[#0F223A]">
                      {train.name[language]} → {train.destination[language]}
                    </h3>
                    <p className="text-sm font-semibold text-[#0D6E6E]">
                      {train.statusText[language]}
                    </p>
                    <p className="text-sm text-[#354B63]">{train.boardingDirections[language]}</p>
                  </div>
                  <div className="sm:text-right shrink-0 space-y-1">
                    <div className="text-2xl font-bold font-mono-tabular text-[#0F223A]">
                      {train.platform}
                    </div>
                    <div className="text-sm font-mono-tabular font-semibold text-[#0D6E6E]">
                      Departs {train.departureTime}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 3: LOCAL ASSISTANCE & SUPPORTED PROVIDER DIRECTORY */}
      {activeSubTab === 'providers' && (
        <section className="space-y-4">
          <div className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-1">
            <h2 className="text-lg font-bold text-[#0F223A]">
              Supported Local Assistance Directory (Demo Data)
            </h2>
            <p className="text-sm text-[#354B63]">
              Every provider lists service location, indicative price, how options are compared, and a clear availability qualification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {catalog.localProviders.map((prov) => (
              <div
                key={prov.id}
                className="bg-white border border-[#D7CFC0] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="text-xs text-[#475E75]">
                    {prov.source} · Updated{' '}
                    {new Date(prov.updatedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                  <h3 className="text-lg font-bold text-[#0F223A]">{prov.service[language]}</h3>
                  <div className="text-sm font-semibold text-[#0D6E6E]">{prov.providerName}</div>
                  <p className="text-sm text-[#354B63]">
                    <strong>Location:</strong> {prov.location[language]}
                  </p>
                  <p className="text-sm font-mono-tabular font-semibold text-[#0F223A]">
                    Indicative price: {prov.indicativePrice}
                  </p>
                  <p className="text-xs text-[#475E75]">
                    <strong>Comparison criteria:</strong> {prov.criteriaNote[language]}
                  </p>
                  <p className="text-xs font-semibold text-[#92400E] bg-[#FEF3C7] border border-[#F59E0B] rounded-lg p-2.5">
                    {prov.availabilityNote[language]}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isOffline}
                  onClick={() =>
                    setHandoffConfirmModal({
                      title: prov.service[language],
                      providerName: prov.providerName,
                      destinationText: slotState.destination
                        ? slotState.destination.name[language]
                        : prov.location[language],
                      fareText: prov.indicativePrice,
                    })
                  }
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0F223A] text-white text-sm font-semibold hover:bg-[#1B3554] disabled:opacity-45"
                >
                  {prov.handoffLabel[language]}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Provider Handoff Confirmation Dialog (Preserves Destination + Demo-Only Notice) */}
      {handoffConfirmModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F223A]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm provider handoff"
        >
          <div className="bg-[#FBF8F1] border border-[#D7CFC0] rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-xl font-bold text-[#0F223A]">Confirm Provider Handoff</h2>
            <p className="text-sm text-[#354B63]">
              We will preserve your destination and pass it to the configured demo provider view.
            </p>
            <div className="bg-white border border-[#D7CFC0] rounded-xl p-4 space-y-1.5 text-sm">
              <div>
                <span className="text-[#475E75]">Service: </span>
                <strong className="text-[#0F223A]">{handoffConfirmModal.title}</strong>
              </div>
              <div>
                <span className="text-[#475E75]">Provider: </span>
                <strong className="text-[#0F223A]">{handoffConfirmModal.providerName}</strong>
              </div>
              <div>
                <span className="text-[#475E75]">Preserved Destination: </span>
                <strong className="text-[#0F223A]">{handoffConfirmModal.destinationText}</strong>
              </div>
              <div>
                <span className="text-[#475E75]">Indicative / Estimated Fare: </span>
                <strong className="font-mono-tabular text-[#0F223A]">
                  {handoffConfirmModal.fareText}
                </strong>
              </div>
            </div>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDemoHandoffCompletedMsg(
                    `${t.journey.demoNoBooking} Preserved destination: ${handoffConfirmModal.destinationText} via ${handoffConfirmModal.providerName}.`
                  );
                  setHandoffConfirmModal(null);
                  onRecordCompletedTask('transport');
                }}
                className="flex-1 min-h-[48px] px-4 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold text-sm hover:bg-[#0A5858]"
              >
                Confirm Handoff
              </button>
              <button
                type="button"
                onClick={() => setHandoffConfirmModal(null)}
                className="min-h-[48px] px-4 py-3 rounded-xl border border-[#D7CFC0] bg-white text-[#0F223A] font-semibold text-sm hover:bg-[#F2ECE0]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
