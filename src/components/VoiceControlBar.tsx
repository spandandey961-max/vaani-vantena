import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RotateCcw,
  ArrowLeft,
  Globe,
  AlertTriangle,
  Wrench,
  Send,
  Keyboard,
} from 'lucide-react';
import type { AppScreen, DeviceMode, LanguageCode, VoiceState } from '../core/types';
import { LANGUAGE_LABELS, UI_STRINGS } from '../core/i18n';

interface VoiceControlBarProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  voiceState: VoiceState;
  lastSpokenText: string;
  lastTranscript: string;
  micError: string | null;
  deviceMode: DeviceMode;
  currentScreen: AppScreen;
  canGoBack: boolean;
  isOffline: boolean;
  onToggleListening: () => void;
  onStopSpeaking: () => void;
  onReplay: () => void;
  onCorrect: () => void;
  onBack: () => void;
  onRetryMic: () => void;
  onFocusTyping: () => void;
  onSimulateTranscript: (text: string) => void;
  onSimulateMicFailure: () => void;
}

const SIMULATION_PRESETS: { label: string; text: string }[] = [
  { label: 'EN: River Hostel + 2 bags', text: 'River Hostel with two bags' },
  { label: 'HI: दो बैग + रिवर हॉस्टल', text: 'दो बैग के साथ रिवर हॉस्टल जाना है' },
  { label: 'TE: రెండు బ్యాగులు + రివర్ హాస్టల్', text: 'రెండు బ్యాగులతో రివర్ హాస్టల్ వెళ్ళాలి' },
  { label: 'Mixed: Hinglish + Cost', text: 'River hostel do bag ke saath, sasta wala chahiye' },
  { label: 'Noise + Retained Bags', text: '[noise] ??? with two bags' },
  { label: 'Ambiguous: Gandhi', text: 'Take me to Gandhi' },
  { label: 'Self-correction: Walk', text: 'Actually least walking with three bags' },
  { label: 'Store: Washing liquid < ₹200', text: 'Washing liquid below ₹200' },
  { label: 'Voice Cmd: Back', text: 'Back' },
  { label: 'Voice Cmd: Telugu', text: 'Change language to Telugu' },
];

export const VoiceControlBar: React.FC<VoiceControlBarProps> = ({
  language,
  onChangeLanguage,
  voiceState,
  lastSpokenText,
  lastTranscript,
  micError,
  deviceMode,
  canGoBack,
  isOffline,
  onToggleListening,
  onStopSpeaking,
  onReplay,
  onCorrect,
  onBack,
  onRetryMic,
  onFocusTyping,
  onSimulateTranscript,
  onSimulateMicFailure,
}) => {
  const t = UI_STRINGS[language];
  const [simOpen, setSimOpen] = useState(false);
  const [simInput, setSimInput] = useState('');

  const stateColorClass =
    voiceState === 'listening'
      ? 'text-[#0D6E6E] border-[#0D6E6E] bg-[#E6F4F4]'
      : voiceState === 'processing'
      ? 'text-[#0F223A] border-[#0F223A] bg-[#E8EEF5]'
      : voiceState === 'speaking'
      ? 'text-[#0D6E6E] border-[#0D6E6E] bg-[#EEF7F6]'
      : voiceState === 'needs_clarification'
      ? 'text-[#92400E] border-[#B45309] bg-[#FEF3C7]'
      : 'text-[#354B63] border-[#D7CFC0] bg-white';

  const handleSimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simInput.trim()) return;
    onSimulateTranscript(simInput.trim());
    setSimInput('');
  };

  return (
    <section
      aria-label="Voice and language controls"
      className={`bg-white border border-[#D7CFC0] rounded-2xl ${
        deviceMode === 'kiosk' ? 'p-4 sm:p-5' : 'p-3.5'
      } space-y-3`}
    >
      {/* Primary Always-Visible Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Back */}
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            className="min-w-[48px] min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-[#0F223A] font-semibold text-sm flex items-center gap-2 hover:bg-[#F2ECE0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.controls.back}</span>
          </button>

          {/* Primary Tap-to-Start / Tap-to-Stop Microphone */}
          <button
            type="button"
            onClick={onToggleListening}
            className={`min-w-[48px] min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              voiceState === 'listening'
                ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                : 'bg-[#0D6E6E] text-white hover:bg-[#0A5858]'
            }`}
          >
            {voiceState === 'listening' ? (
              <>
                <MicOff className="w-5 h-5" />
                <span>{t.controls.stopListening}</span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5" />
                <span>{t.controls.speak}</span>
              </>
            )}
          </button>

          {/* Replay or Stop Speaking */}
          {voiceState === 'speaking' ? (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="min-w-[48px] min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#0F223A] bg-[#0F223A] text-white font-semibold text-sm flex items-center gap-2 hover:bg-[#1B3554] transition-colors whitespace-nowrap shrink-0"
            >
              <VolumeX className="w-4 h-4" />
              <span>{t.controls.stopSpeaking}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplay}
              disabled={!lastSpokenText}
              className="min-w-[48px] min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-[#0F223A] font-semibold text-sm flex items-center gap-2 hover:bg-[#F2ECE0] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4 text-[#0D6E6E]" />
              <span>{t.controls.replay}</span>
            </button>
          )}

          {/* Correction Control */}
          <button
            type="button"
            onClick={onCorrect}
            className="min-w-[48px] min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-[#0F223A] font-semibold text-sm flex items-center gap-2 hover:bg-[#F2ECE0] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4 text-[#0D6E6E]" />
            <span>{t.controls.correct}</span>
          </button>
        </div>

        {/* Language Segmented Selector + Explicit Voice State */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label={t.controls.changeLanguage}
            className="inline-flex items-center p-1 bg-[#F2ECE0] rounded-xl border border-[#D7CFC0]"
          >
            <Globe className="w-4 h-4 text-[#0D6E6E] mx-2 shrink-0" aria-hidden="true" />
            {(['en', 'hi', 'te'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLanguage(code)}
                aria-pressed={language === code}
                className={`min-w-[48px] min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  language === code
                    ? 'bg-[#0F223A] text-white'
                    : 'text-[#0F223A] hover:bg-white/70'
                }`}
              >
                {LANGUAGE_LABELS[code].native}
              </button>
            ))}
          </div>

          <div
            data-testid="voice-state-indicator"
            data-voice-state={voiceState}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 whitespace-nowrap ${stateColorClass}`}
          >
            <span>State: {t.voiceStates[voiceState]}</span>
          </div>
        </div>
      </div>

      {/* Matching Spoken Reply Text + Last Heard Transcript */}
      {(lastSpokenText || lastTranscript) && (
        <div className="bg-[#FBF8F1] border border-[#E3DCCF] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
          <div className="space-y-0.5">
            {lastSpokenText && (
              <p className="text-[#0F223A] font-medium leading-relaxed">{lastSpokenText}</p>
            )}
            {lastTranscript && (
              <p className="text-xs text-[#475E75]">
                Heard: “{lastTranscript}”
              </p>
            )}
          </div>
        </div>
      )}

      {/* Microphone / Speech Failure Recovery Banner */}
      {micError && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#B91C1C] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-[#7F1D1D]">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#B91C1C]" />
            <p className="font-medium">{micError}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onFocusTyping}
              className="min-h-[48px] min-w-[48px] px-4 py-2 rounded-xl border border-[#0F223A] bg-white text-[#0F223A] text-sm font-semibold flex items-center gap-1.5 hover:bg-[#F2ECE0] whitespace-nowrap"
            >
              <Keyboard className="w-4 h-4" />
              <span>{t.controls.typeInstead}</span>
            </button>
            <button
              type="button"
              onClick={onRetryMic}
              className="min-h-[48px] min-w-[48px] px-4 py-2 rounded-xl bg-[#0D6E6E] text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-[#0A5858] whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              <span>{t.controls.retryMic}</span>
            </button>
          </div>
        </div>
      )}

      {/* Separately Labelled Developer Transcript Testing: Voice Simulation */}
      <div className="border-t border-[#E3DCCF] pt-2.5">
        <button
          type="button"
          onClick={() => setSimOpen((o) => !o)}
          aria-expanded={simOpen}
          className="min-h-[40px] px-2 py-1 text-xs font-semibold text-[#475E75] hover:text-[#0F223A] flex items-center gap-1.5"
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>{t.controls.voiceSimulation} (Developer Transcript Testing)</span>
          <span aria-hidden="true">·</span>
          <span>{simOpen ? 'Hide' : 'Open'}</span>
        </button>

        {simOpen && (
          <div className="mt-2.5 bg-[#FBF8F1] border border-[#D7CFC0] rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475E75]">
              <span>
                Send a simulated transcript to test English, Hindi, Telugu, mixed speech, noise, ambiguity, or voice commands without a physical microphone.
              </span>
              <button
                type="button"
                onClick={onSimulateMicFailure}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#B91C1C] bg-white text-[#B91C1C] font-semibold hover:bg-[#FEF2F2] whitespace-nowrap"
              >
                Simulate Denied Mic
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {SIMULATION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isOffline && !preset.label.startsWith('Voice Cmd')}
                  onClick={() => onSimulateTranscript(preset.text)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D7CFC0] bg-white text-xs font-semibold text-[#0F223A] hover:border-[#0D6E6E] hover:bg-[#EEF7F6] disabled:opacity-45 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSimSubmit} className="flex gap-2">
              <label htmlFor="voice-sim-input" className="sr-only">
                Custom simulated voice transcript
              </label>
              <input
                id="voice-sim-input"
                type="text"
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Type any custom Hindi, Telugu, English, or noisy transcript..."
                className="flex-1 min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D7CFC0] bg-white text-sm text-[#0F223A]"
              />
              <button
                type="submit"
                className="min-w-[48px] min-h-[48px] px-4 py-2 rounded-xl bg-[#0F223A] text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-[#1B3554] whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
};
