import React, { useState } from 'react';
import {
  CarTaxiFront,
  Store,
  HelpCircle,
  Volume2,
  Send,
  CheckSquare,
  Square,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  ShoppingBasket,
} from 'lucide-react';
import type {
  ConversationContextId,
  ConversationTurn,
  FareAgreement,
  LanguageCode,
  SupermarketProduct,
} from '../core/types';
import { LANGUAGE_LABELS, UI_STRINGS } from '../core/i18n';

interface ConversationHelpScreenProps {
  language: LanguageCode;
  isOffline: boolean;
  activeContext: ConversationContextId;
  onChangeContext: (ctx: ConversationContextId) => void;
  preservedProduct: SupermarketProduct | null;
  preservedDestinationName: string | null;
  turns: ConversationTurn[];
  onAddTurn: (turn: ConversationTurn) => void;
  agreement: FareAgreement;
  onUpdateAgreement: (updater: (prev: FareAgreement) => FareAgreement) => void;
  onRecordAgreement: (amountInr: number, destination: string) => void;
  onSpeakText: (text: string, lang: LanguageCode) => void;
  onRecordCompletedTask: () => void;
}

const SUGGESTED_PHRASES: Record<
  ConversationContextId,
  { en: string; hi: string; te: string }[]
> = {
  auto_driver: [
    {
      en: 'Will you go to Musi River Youth Hostel for ₹150 with two bags?',
      hi: 'क्या आप दो बैग के साथ मूसी रिवर यूथ हॉस्टल 150 रुपये में चलेंगे?',
      te: 'రెండు బ్యాగులతో మూసీ రివర్ యూత్ హాస్టల్‌కు ₹150కి వెళ్తారా?',
    },
    {
      en: 'Please tell me the final fare before we start.',
      hi: 'कृपया चलने से पहले पूरा किराया बता दें।',
      te: 'దయచేసి బయలుదేరే ముందు పూర్తి ఛార్జీ చెప్పండి.',
    },
    {
      en: 'Can you drop us near the main bridge entrance?',
      hi: 'क्या आप हमें मुख्य पुल के प्रवेश के पास उतार सकते हैं?',
      te: 'మమ్మల్ని ప్రధాన బ్రిడ్జ్ ప్రవేశం దగ్గర దించగలరా?',
    },
    {
      en: 'Please wait two minutes while I bring my family.',
      hi: 'कृपया दो मिनट रुकें, मैं अपने परिवार को लेकर आता हूँ।',
      te: 'దయచేసి రెండు నిమిషాలు ఆగండి, నా కుటుంబాన్ని తీసుకువస్తాను.',
    },
  ],
  shop_staff: [
    {
      en: 'Is this washing liquid currently available on the shelf?',
      hi: 'क्या यह कपड़े धोने का लिक्विड अभी शेल्फ पर उपलब्ध है?',
      te: 'ఈ వాషింగ్ లిక్విడ్ ప్రస్తుతం షెల్ఫ్‌లో అందుబాటులో ఉందా?',
    },
    {
      en: 'Do you have a smaller pack below ₹200?',
      hi: 'क्या आपके पास 200 रुपये से कम का पैक है?',
      te: 'మీ దగ్గర ₹200 లోపు ప్యాక్ ఉందా?',
    },
    {
      en: 'Which aisle has drinking water and ORS packets?',
      hi: 'पीने का पानी और ओआरएस पैकेट किस गलियारे में मिलेंगे?',
      te: 'తాగునీరు మరియు ORS ప్యాకెట్లు ఏ ఐల్‌లో ఉంటాయి?',
    },
    {
      en: 'Where is the nearest billing counter and toilet?',
      hi: 'सबसे नज़दीकी बिलिंग काउंटर और शौचालय कहाँ है?',
      te: 'దగ్గరలో ఉన్న బిల్లింగ్ కౌంటర్ మరియు మరుగుదొడ్లు ఎక్కడ ఉన్నాయి?',
    },
  ],
  local_helper: [
    {
      en: 'Which platform does the Warangal train leave from?',
      hi: 'वारंगल की ट्रेन किस प्लेटफॉर्म से जाएगी?',
      te: 'వరంగల్ రైలు ఏ ప్లాట్‌ఫారమ్ నుండి వెళ్తుంది?',
    },
    {
      en: 'Where is the free drinking water and lift to Platform 2?',
      hi: 'पीने का पानी और प्लेटफॉर्म 2 की लिफ्ट कहाँ है?',
      te: 'తాగునీరు మరియు ప్లాట్‌ఫారమ్ 2 లిఫ్ట్ ఎక్కడ ఉంది?',
    },
    {
      en: 'Can you point me toward Auto Stand B outside Gate 2?',
      hi: 'क्या आप गेट 2 के बाहर ऑटो स्टैंड B का रास्ता बता सकते हैं?',
      te: 'గేట్ 2 బయట ఉన్న ఆటో స్టాండ్ B దారి చూపించగలరా?',
    },
  ],
};

export const ConversationHelpScreen: React.FC<ConversationHelpScreenProps> = ({
  language,
  isOffline,
  activeContext,
  onChangeContext,
  preservedProduct,
  preservedDestinationName,
  turns,
  onAddTurn,
  agreement,
  onUpdateAgreement,
  onRecordAgreement,
  onSpeakText,
  onRecordCompletedTask,
}) => {
  const t = UI_STRINGS[language];
  const [travellerLang, setTravellerLang] = useState<LanguageCode>(language);
  const [localLang, setLocalLang] = useState<LanguageCode>(language === 'te' ? 'en' : 'te');
  const [activeSpeaker, setActiveSpeaker] = useState<'traveller' | 'local'>('traveller');
  const [draftText, setDraftText] = useState('');
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [showMorePhrases, setShowMorePhrases] = useState(false);

  const phrases = SUGGESTED_PHRASES[activeContext];
  const visiblePhrases = showMorePhrases ? phrases : phrases.slice(0, 3);

  const sendTurn = async (textToSend: string, speaker: 'traveller' | 'local') => {
    const clean = textToSend.trim();
    if (!clean || isOffline) return;

    const sourceLanguage = speaker === 'traveller' ? travellerLang : localLang;
    const targetLanguage = speaker === 'traveller' ? localLang : travellerLang;

    setTranslating(true);
    setTranslateError(null);

    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          sourceLanguage,
          targetLanguage,
          context: activeContext,
          productContext: preservedProduct
            ? `${preservedProduct.name.en} (₹${preservedProduct.priceInr}, ${preservedProduct.aisle})`
            : undefined,
        }),
      });
      const data = (await res.json()) as {
        translatedText?: string;
        detectedAmountInr?: number | null;
        error?: string;
      };

      if (!res.ok || !data.translatedText) {
        setTranslateError(
          data.error ||
            'Translation service could not respond. Check connection or Gemini API key configuration.'
        );
        setTranslating(false);
        return;
      }

      const newTurn: ConversationTurn = {
        id: `turn-${Date.now()}`,
        speaker,
        sourceLanguage,
        targetLanguage,
        originalText: clean,
        translatedText: data.translatedText,
        detectedAmountInr: data.detectedAmountInr ?? null,
        timestamp: new Date().toISOString(),
      };
      onAddTurn(newTurn);
      onSpeakText(data.translatedText, targetLanguage);
      onRecordCompletedTask();

      // If a fare/price amount was mentioned, pre-fill mutual agreement (NEVER auto-accept!)
      if (data.detectedAmountInr && data.detectedAmountInr > 0) {
        onUpdateAgreement((prev) => ({
          ...prev,
          destination: prev.destination || preservedDestinationName || 'Musi River Youth Hostel',
          amountInr: data.detectedAmountInr!,
          travellerConfirmed: false,
          otherSpeakerConfirmed: false,
          recordedAt: null,
        }));
      }

      setDraftText('');
    } catch {
      setTranslateError('Network error while contacting translation service.');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F223A]">{t.conversation.title}</h1>
        <p className="text-sm text-[#354B63] mt-0.5">{t.conversation.subtitle}</p>
      </div>

      {/* 3 Contexts: Auto Driver, Shop Staff, Local Helper */}
      <div className="grid grid-cols-3 gap-2.5" role="tablist" aria-label="Conversation contexts">
        {(
          [
            { id: 'auto_driver', label: t.conversation.autoDriver, icon: CarTaxiFront },
            { id: 'shop_staff', label: t.conversation.shopStaff, icon: Store },
            { id: 'local_helper', label: t.conversation.localHelper, icon: HelpCircle },
          ] as const
        ).map((ctx) => {
          const Icon = ctx.icon;
          const active = activeContext === ctx.id;
          return (
            <button
              key={ctx.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeContext(ctx.id)}
              className={`min-h-[56px] min-w-[48px] px-3 py-3 rounded-xl border font-semibold text-sm flex flex-col sm:flex-row items-center justify-center gap-2 transition-colors ${
                active
                  ? 'bg-[#0F223A] border-[#0F223A] text-white'
                  : 'bg-white border-[#D7CFC0] text-[#0F223A] hover:border-[#0D6E6E]'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="whitespace-nowrap">{ctx.label}</span>
            </button>
          );
        })}
      </div>

      {/* Preserved Product Context when opened from Supermarket Guide */}
      {activeContext === 'shop_staff' && preservedProduct && (
        <div
          data-testid="preserved-product-banner"
          className="bg-[#EEF7F6] border border-[#0D6E6E] rounded-2xl p-4 flex flex-wrap items-center gap-4"
        >
          {preservedProduct.imageUrl ? (
            <img
              src={preservedProduct.imageUrl}
              alt={preservedProduct.name[language]}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-xl object-cover border border-[#D7CFC0] shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-white border border-[#D7CFC0] flex items-center justify-center shrink-0">
              <ShoppingBasket className="w-6 h-6 text-[#0D6E6E]" />
            </div>
          )}
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-[#0D6E6E]">
              Preserved Product from Supermarket Guide
            </div>
            <div className="font-bold text-[#0F223A]">
              {preservedProduct.name[language]} · {preservedProduct.localScript}
            </div>
            <div className="text-xs text-[#354B63] font-mono-tabular">
              ₹{preservedProduct.priceInr} · {preservedProduct.aisle}, {preservedProduct.shelf} ·{' '}
              {preservedProduct.stockStatus.replace('_', ' ')}
            </div>
          </div>
        </div>
      )}

      {/* Two Speaker-Language Selector Buttons */}
      <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Speaker A: Traveller */}
          <div
            className={`p-4 rounded-xl border-2 space-y-3 transition-colors ${
              activeSpeaker === 'traveller'
                ? 'border-[#0D6E6E] bg-[#EEF7F6]'
                : 'border-[#D7CFC0] bg-[#FBF8F1]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveSpeaker('traveller')}
                className="min-h-[44px] font-bold text-base text-[#0F223A] text-left"
              >
                {t.conversation.travellerSpeaks} ({LANGUAGE_LABELS[travellerLang].native})
              </button>
              <label htmlFor="traveller-lang-select" className="sr-only">
                Traveller language
              </label>
              <select
                id="traveller-lang-select"
                value={travellerLang}
                onChange={(e) => setTravellerLang(e.target.value as LanguageCode)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#D7CFC0] bg-white text-sm font-semibold text-[#0F223A]"
              >
                {(['en', 'hi', 'te'] as LanguageCode[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code].native}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setActiveSpeaker('traveller')}
              className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                activeSpeaker === 'traveller'
                  ? 'bg-[#0D6E6E] text-white'
                  : 'bg-white border border-[#D7CFC0] text-[#0F223A]'
              }`}
            >
              Speak as Traveller → Translate to {LANGUAGE_LABELS[localLang].native}
            </button>
          </div>

          {/* Speaker B: Local Speaker */}
          <div
            className={`p-4 rounded-xl border-2 space-y-3 transition-colors ${
              activeSpeaker === 'local'
                ? 'border-[#0F223A] bg-[#E8EEF5]'
                : 'border-[#D7CFC0] bg-[#FBF8F1]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveSpeaker('local')}
                className="min-h-[44px] font-bold text-base text-[#0F223A] text-left"
              >
                {t.conversation.otherSpeaks} ({LANGUAGE_LABELS[localLang].native})
              </button>
              <label htmlFor="local-lang-select" className="sr-only">
                Local speaker language
              </label>
              <select
                id="local-lang-select"
                value={localLang}
                onChange={(e) => setLocalLang(e.target.value as LanguageCode)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#D7CFC0] bg-white text-sm font-semibold text-[#0F223A]"
              >
                {(['te', 'hi', 'en'] as LanguageCode[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code].native}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setActiveSpeaker('local')}
              className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                activeSpeaker === 'local'
                  ? 'bg-[#0F223A] text-white'
                  : 'bg-white border border-[#D7CFC0] text-[#0F223A]'
              }`}
            >
              Speak as Local → Translate to {LANGUAGE_LABELS[travellerLang].native}
            </button>
          </div>
        </div>

        {/* Input Form for Active Speaker */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendTurn(draftText, activeSpeaker);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <label htmlFor="conv-turn-input" className="sr-only">
            Message to translate
          </label>
          <input
            id="conv-turn-input"
            type="text"
            disabled={isOffline || translating}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder={
              activeSpeaker === 'traveller'
                ? `Type or speak as Traveller (${LANGUAGE_LABELS[travellerLang].native})...`
                : `Type or speak as Local Speaker (${LANGUAGE_LABELS[localLang].native})...`
            }
            className="flex-1 min-h-[52px] px-4 py-3 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-base text-[#0F223A] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isOffline || translating || !draftText.trim()}
            className="min-h-[52px] min-w-[48px] px-5 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#0A5858] disabled:opacity-45 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>{translating ? 'Translating...' : 'Translate & Speak'}</span>
          </button>
        </form>

        {translateError && (
          <div role="alert" className="bg-[#FEF2F2] border border-[#B91C1C] rounded-xl p-3 text-sm text-[#7F1D1D]">
            {translateError}
          </div>
        )}

        {/* Suggested Phrases (3 initially + More Options) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#475E75]">
            <span>{t.conversation.suggestedPhrases}</span>
            {phrases.length > 3 && (
              <button
                type="button"
                onClick={() => setShowMorePhrases((s) => !s)}
                className="text-[#0D6E6E] hover:underline flex items-center gap-1 min-h-[36px]"
              >
                <span>{showMorePhrases ? t.controls.fewerOptions : t.controls.moreOptions}</span>
                {showMorePhrases ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {visiblePhrases.map((p, idx) => {
              const phraseText =
                activeSpeaker === 'traveller' ? p[travellerLang] : p[localLang];
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isOffline || translating}
                  onClick={() => void sendTurn(phraseText, activeSpeaker)}
                  className="min-h-[52px] p-3 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] hover:border-[#0D6E6E] text-left text-sm font-medium text-[#0F223A] disabled:opacity-45 transition-colors"
                >
                  {phraseText}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bilingual Conversation Transcript (Both Versions Displayed + Replay Speech) */}
      <section aria-label="Translated conversation turns" className="space-y-3">
        {turns.length === 0 ? (
          <div className="bg-white border border-[#D7CFC0] rounded-2xl p-6 text-center text-sm text-[#475E75]">
            Tap any suggested phrase or enter a message above to display both scripts and speak the reply aloud.
          </div>
        ) : (
          turns.map((turn) => (
            <div
              key={turn.id}
              className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-2.5 ${
                turn.speaker === 'traveller' ? 'border-[#0D6E6E]' : 'border-[#0F223A]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#475E75]">
                <span className="font-bold text-[#0F223A]">
                  {turn.speaker === 'traveller'
                    ? `${t.conversation.travellerSpeaks} (${LANGUAGE_LABELS[turn.sourceLanguage].native} → ${LANGUAGE_LABELS[turn.targetLanguage].native})`
                    : `${t.conversation.otherSpeaks} (${LANGUAGE_LABELS[turn.sourceLanguage].native} → ${LANGUAGE_LABELS[turn.targetLanguage].native})`}
                </span>
                <button
                  type="button"
                  onClick={() => onSpeakText(turn.translatedText, turn.targetLanguage)}
                  className="min-h-[40px] min-w-[48px] px-3 py-1.5 rounded-lg border border-[#D7CFC0] bg-[#FBF8F1] text-[#0D6E6E] font-semibold flex items-center gap-1.5 hover:bg-[#EEF7F6]"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Speak Reply</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-[#FBF8F1] rounded-xl p-3">
                  <div className="text-[11px] font-semibold text-[#475E75] mb-0.5">
                    Original ({LANGUAGE_LABELS[turn.sourceLanguage].native})
                  </div>
                  <p className="text-sm font-medium text-[#0F223A]">{turn.originalText}</p>
                </div>
                <div className="bg-[#EEF7F6] rounded-xl p-3">
                  <div className="text-[11px] font-semibold text-[#0D6E6E] mb-0.5">
                    Translation ({LANGUAGE_LABELS[turn.targetLanguage].native})
                  </div>
                  <p className="text-base font-bold text-[#0F223A]">{turn.translatedText}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Dual-Speaker Mutual Agreement Card (Never Autonomously Accepts Offers) */}
      <section className="bg-white border-2 border-[#0F223A] rounded-2xl p-5 space-y-4">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-[#0F223A]">
              {t.conversation.agreementTitle}
            </h2>
            <p className="text-xs text-[#475E75] mt-0.5">{t.conversation.neverAutoAccept}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="agree-dest-input" className="block text-xs font-semibold text-[#475E75] mb-1">
              Destination or Item
            </label>
            <input
              id="agree-dest-input"
              type="text"
              value={agreement.destination}
              onChange={(e) =>
                onUpdateAgreement((prev) => ({
                  ...prev,
                  destination: e.target.value,
                  travellerConfirmed: false,
                  otherSpeakerConfirmed: false,
                  recordedAt: null,
                }))
              }
              placeholder="e.g. Musi River Youth Hostel"
              className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold text-[#0F223A]"
            />
          </div>
          <div>
            <label htmlFor="agree-amount-input" className="block text-xs font-semibold text-[#475E75] mb-1">
              Proposed Amount (₹ INR)
            </label>
            <input
              id="agree-amount-input"
              type="number"
              min={0}
              max={100000}
              value={agreement.amountInr || ''}
              onChange={(e) =>
                onUpdateAgreement((prev) => ({
                  ...prev,
                  amountInr: Number(e.target.value) || 0,
                  travellerConfirmed: false,
                  otherSpeakerConfirmed: false,
                  recordedAt: null,
                }))
              }
              placeholder="150"
              className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-mono-tabular font-bold text-[#0F223A]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() =>
              onUpdateAgreement((prev) => ({
                ...prev,
                travellerConfirmed: !prev.travellerConfirmed,
              }))
            }
            aria-pressed={agreement.travellerConfirmed}
            className={`min-h-[52px] px-4 py-3 rounded-xl border text-sm font-semibold flex items-center gap-2.5 transition-colors ${
              agreement.travellerConfirmed
                ? 'bg-[#EEF7F6] border-[#0D6E6E] text-[#0D6E6E]'
                : 'bg-[#FBF8F1] border-[#D7CFC0] text-[#0F223A]'
            }`}
          >
            {agreement.travellerConfirmed ? (
              <CheckSquare className="w-5 h-5 shrink-0" />
            ) : (
              <Square className="w-5 h-5 shrink-0" />
            )}
            <span>Traveller confirms ₹{agreement.amountInr || 0} &amp; destination</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateAgreement((prev) => ({
                ...prev,
                otherSpeakerConfirmed: !prev.otherSpeakerConfirmed,
              }))
            }
            aria-pressed={agreement.otherSpeakerConfirmed}
            className={`min-h-[52px] px-4 py-3 rounded-xl border text-sm font-semibold flex items-center gap-2.5 transition-colors ${
              agreement.otherSpeakerConfirmed
                ? 'bg-[#E8EEF5] border-[#0F223A] text-[#0F223A]'
                : 'bg-[#FBF8F1] border-[#D7CFC0] text-[#0F223A]'
            }`}
          >
            {agreement.otherSpeakerConfirmed ? (
              <CheckSquare className="w-5 h-5 shrink-0" />
            ) : (
              <Square className="w-5 h-5 shrink-0" />
            )}
            <span>Driver / Staff confirms ₹{agreement.amountInr || 0} &amp; destination</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={
              !agreement.travellerConfirmed ||
              !agreement.otherSpeakerConfirmed ||
              agreement.amountInr <= 0 ||
              !agreement.destination.trim()
            }
            onClick={() =>
              onRecordAgreement(agreement.amountInr, agreement.destination.trim())
            }
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold text-sm hover:bg-[#0A5858] disabled:opacity-40 transition-colors"
          >
            {t.conversation.confirmBoth}
          </button>

          {agreement.recordedAt && (
            <span className="text-sm font-bold text-[#15803D]">
              {t.conversation.agreementRecorded} (₹{agreement.amountInr})
            </span>
          )}
        </div>
      </section>
    </div>
  );
};
