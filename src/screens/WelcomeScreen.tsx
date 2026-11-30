import React, { useState } from 'react';
import {
  Bus,
  MessageSquare,
  ShoppingBasket,
  TrainFront,
  Users,
  QrCode,
  ChevronDown,
  ChevronUp,
  Volume2,
  Bookmark,
} from 'lucide-react';
import type {
  AppScreen,
  DeviceMode,
  LanguageCode,
  SavedOfflineSummary,
} from '../core/types';
import { LANGUAGE_LABELS, UI_STRINGS } from '../core/i18n';
import { HERO_TRANSIT_IMAGE } from '../core/seedData';
import type { SavedCloudJourney } from '../lib/firebase';

interface WelcomeScreenProps {
  language: LanguageCode;
  deviceMode: DeviceMode;
  isOffline: boolean;
  onSelectLanguage: (lang: LanguageCode) => void;
  onNavigate: (screen: AppScreen, subTab?: string) => void;
  onSpeakWelcome: () => void;
  onRestoreToken: (tokenOrUrl: string) => void;
  lastSavedSummary: SavedOfflineSummary | null;
  cloudJourneys: SavedCloudJourney[];
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  language,
  deviceMode,
  isOffline,
  onSelectLanguage,
  onNavigate,
  onSpeakWelcome,
  onRestoreToken,
  lastSavedSummary,
  cloudJourneys,
}) => {
  const t = UI_STRINGS[language];
  const [showMore, setShowMore] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleRestoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreInput.trim()) return;
    onRestoreToken(restoreInput.trim());
    setRestoreInput('');
  };

  return (
    <div className="space-y-6">
      {/* Hero Split — Warm Transit Hub Visual + Language Selection */}
      <section className="bg-white border border-[#D7CFC0] rounded-2xl overflow-hidden">
        <div
          className={`grid grid-cols-1 ${
            deviceMode === 'kiosk' ? 'lg:grid-cols-12 items-stretch' : ''
          }`}
        >
          <div
            className={`${
              deviceMode === 'kiosk' ? 'lg:col-span-7 p-6 sm:p-8' : 'p-5'
            } flex flex-col justify-between gap-6`}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#475E75]">
                <span>{t.noLoginNote}</span>
                <span aria-hidden="true">·</span>
                <span>Demo Data · Secunderabad Hub</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F223A] leading-tight">
                {t.welcome.heading}
              </h1>
              <p className="text-base text-[#354B63] leading-relaxed max-w-2xl">
                {t.welcome.subtext}
              </p>
            </div>

            {/* Spoken or Touch Language Selection (3 big touch targets >=48px) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#0F223A]">
                  {t.welcome.chooseLanguage}
                </span>
                <button
                  type="button"
                  onClick={onSpeakWelcome}
                  className="min-h-[44px] min-w-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-xs font-semibold text-[#0D6E6E] flex items-center gap-1.5 hover:bg-[#EEF7F6] whitespace-nowrap"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Hear Greeting</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(['en', 'hi', 'te'] as LanguageCode[]).map((code) => {
                  const active = language === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSelectLanguage(code)}
                      aria-pressed={active}
                      className={`min-h-[56px] min-w-[48px] px-3 py-3 rounded-xl border text-center transition-colors ${
                        active
                          ? 'bg-[#0F223A] border-[#0F223A] text-white'
                          : 'bg-[#FBF8F1] border-[#D7CFC0] text-[#0F223A] hover:border-[#0D6E6E] hover:bg-[#EEF7F6]'
                      }`}
                    >
                      <div className="text-base font-bold leading-tight">
                        {LANGUAGE_LABELS[code].native}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          active ? 'text-[#CBE4E4]' : 'text-[#475E75]'
                        }`}
                      >
                        {LANGUAGE_LABELS[code].english}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {deviceMode === 'kiosk' && (
            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#0F223A]">
              {!heroImgFailed ? (
                <img
                  src={HERO_TRANSIT_IMAGE}
                  alt="Secunderabad transit hub concourse with teal wayfinding signs and travellers walking comfortably"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#FBF8F1]">
                  <Bus className="w-12 h-12 text-[#7CCAC6] mb-3" />
                  <p className="font-bold text-lg">Secunderabad Central Transit Hub</p>
                  <p className="text-xs text-[#CBD5E1] mt-1">Gate 2 Public Guidance Kiosk</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F223A]/85 via-[#0F223A]/45 to-transparent p-5 text-white">
                <p className="text-xs font-semibold tracking-wide text-[#CBE4E4]">
                  Secunderabad Central Transit Hub · Gate 2
                </p>
                <p className="text-sm font-medium mt-0.5">
                  Multilingual transport, live translation &amp; nearby supermarket guidance
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* At Most 3 Primary Choices Initially + More Options */}
      <section aria-label={t.welcome.primaryChoicesTitle} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#0F223A]">{t.welcome.primaryChoicesTitle}</h2>
          <button
            type="button"
            onClick={() => setShowMore((s) => !s)}
            aria-expanded={showMore}
            className="min-h-[48px] min-w-[48px] px-4 py-2 rounded-xl border border-[#D7CFC0] bg-white text-sm font-semibold text-[#0F223A] flex items-center gap-2 hover:bg-[#F2ECE0] transition-colors whitespace-nowrap"
          >
            <span>{showMore ? t.controls.fewerOptions : t.controls.moreOptions}</span>
            {showMore ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        <div
          className={`grid grid-cols-1 ${
            deviceMode === 'kiosk' ? 'md:grid-cols-3' : ''
          } gap-4`}
        >
          <button
            type="button"
            onClick={() => onNavigate('journey', 'transport')}
            className="text-left bg-white border border-[#D7CFC0] hover:border-[#0D6E6E] rounded-2xl p-6 space-y-3 transition-colors group min-h-[140px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#0D6E6E] text-white flex items-center justify-center">
              <Bus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#0F223A] group-hover:text-[#0D6E6E] transition-colors">
                {t.welcome.journeyTitle}
              </h3>
              <p className="text-sm text-[#354B63] mt-1 leading-relaxed">
                {t.welcome.journeyDesc}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('conversation')}
            className="text-left bg-white border border-[#D7CFC0] hover:border-[#0D6E6E] rounded-2xl p-6 space-y-3 transition-colors group min-h-[140px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#0F223A] text-white flex items-center justify-center">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#0F223A] group-hover:text-[#0D6E6E] transition-colors">
                {t.welcome.conversationTitle}
              </h3>
              <p className="text-sm text-[#354B63] mt-1 leading-relaxed">
                {t.welcome.conversationDesc}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('supermarket')}
            className="text-left bg-white border border-[#D7CFC0] hover:border-[#0D6E6E] rounded-2xl p-6 space-y-3 transition-colors group min-h-[140px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#0D6E6E] text-white flex items-center justify-center">
              <ShoppingBasket className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#0F223A] group-hover:text-[#0D6E6E] transition-colors">
                {t.welcome.supermarketTitle}
              </h3>
              <p className="text-sm text-[#354B63] mt-1 leading-relaxed">
                {t.welcome.supermarketDesc}
              </p>
            </div>
          </button>
        </div>

        {/* More Options Drawer */}
        {showMore && (
          <div className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('journey', 'trains')}
                className="min-h-[60px] p-4 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] hover:border-[#0D6E6E] text-left flex items-center gap-3 transition-colors"
              >
                <TrainFront className="w-6 h-6 text-[#0D6E6E] shrink-0" />
                <div>
                  <div className="font-bold text-[#0F223A]">{t.journey.trainSearchTab}</div>
                  <div className="text-xs text-[#475E75]">
                    Destination-based train &amp; platform lookup
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('journey', 'providers')}
                className="min-h-[60px] p-4 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] hover:border-[#0D6E6E] text-left flex items-center gap-3 transition-colors"
              >
                <Users className="w-6 h-6 text-[#0D6E6E] shrink-0" />
                <div>
                  <div className="font-bold text-[#0F223A]">{t.journey.providersTab}</div>
                  <div className="text-xs text-[#475E75]">
                    Licensed porters, wheelchair escort &amp; cloakroom
                  </div>
                </div>
              </button>
            </div>

            {/* Restore Shared QR Link */}
            <form
              onSubmit={handleRestoreSubmit}
              className="border-t border-[#E3DCCF] pt-4 space-y-2"
            >
              <label
                htmlFor="restore-qr-token"
                className="text-sm font-bold text-[#0F223A] flex items-center gap-2"
              >
                <QrCode className="w-4 h-4 text-[#0D6E6E]" />
                <span>Restore a Kiosk QR Link or Session Token</span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="restore-qr-token"
                  type="text"
                  disabled={isOffline}
                  value={restoreInput}
                  onChange={(e) => setRestoreInput(e.target.value)}
                  placeholder="Paste https://.../?journey=<token> or session token"
                  className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm text-[#0F223A] disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isOffline || !restoreInput.trim()}
                  className="min-h-[48px] min-w-[48px] px-5 py-2.5 rounded-xl bg-[#0F223A] text-white text-sm font-semibold hover:bg-[#1B3554] disabled:opacity-45 whitespace-nowrap"
                >
                  Restore Journey
                </button>
              </div>
            </form>

            {/* Saved Cloud Journeys (Firebase Firestore) */}
            {cloudJourneys.length > 0 && (
              <div className="border-t border-[#E3DCCF] pt-4 space-y-2">
                <h3 className="text-sm font-bold text-[#0F223A] flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-[#0D6E6E]" />
                  <span>Your Saved Mobile Journeys (Synced in Cloud)</span>
                </h3>
                <div className="space-y-2">
                  {cloudJourneys.slice(0, 3).map((j) => (
                    <div
                      key={j.id}
                      className="p-3 rounded-xl bg-[#FBF8F1] border border-[#E3DCCF] flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-bold text-[#0F223A]">{j.destinationName}</span>
                        <span className="text-xs text-[#475E75] ml-2">
                          {j.selectedMode.toUpperCase()} · ₹{j.fareAmount} ({j.fareStatus})
                        </span>
                      </div>
                      <span className="text-xs text-[#475E75]">{j.boardingPoint}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Last Saved Local Summary */}
            {lastSavedSummary && (
              <div className="border-t border-[#E3DCCF] pt-4 text-sm space-y-1">
                <div className="text-xs font-bold text-[#475E75]">
                  {t.offline.lastSavedHeading} · {new Date(lastSavedSummary.savedAt).toLocaleString()}
                </div>
                <div className="font-semibold text-[#0F223A]">
                  {lastSavedSummary.destinationPrimary} — {lastSavedSummary.serviceIdentifier} ({lastSavedSummary.fareSummary})
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
