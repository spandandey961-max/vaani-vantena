import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Printer, Trash2, X, Clock, ShieldCheck } from 'lucide-react';
import type { LanguageCode, PrintSlipData } from '../core/types';
import { UI_STRINGS } from '../core/i18n';

interface QrAndSlipModalProps {
  mode: 'qr' | 'slip';
  language: LanguageCode;
  onClose: () => void;
  // QR props
  handoffUrl?: string | null;
  handoffToken?: string | null;
  expiresAt?: string | null;
  onDeleteSharedJourney?: () => Promise<void>;
  onTestExpireLink?: () => Promise<void>;
  // Print Slip props
  slipData?: PrintSlipData | null;
}

export const QrAndSlipModal: React.FC<QrAndSlipModalProps> = ({
  mode,
  language,
  onClose,
  handoffUrl,
  handoffToken,
  expiresAt,
  onDeleteSharedJourney,
  onTestExpireLink,
  slipData,
}) => {
  const t = UI_STRINGS[language];
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [copyFallbackText, setCopyFallbackText] = useState(false);

  useEffect(() => {
    if (mode === 'qr' && handoffUrl && !deleted) {
      QRCode.toDataURL(handoffUrl, {
        width: 240,
        margin: 2,
        color: { dark: '#0F223A', light: '#FFFFFF' },
      })
        .then(setQrDataUrl)
        .catch(() => setQrDataUrl(''));
    }
  }, [mode, handoffUrl, deleted]);

  const handleCopy = async () => {
    if (!handoffUrl) return;
    try {
      await navigator.clipboard.writeText(handoffUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyFallbackText(true);
    }
  };

  const handleDelete = async () => {
    if (!onDeleteSharedJourney) return;
    await onDeleteSharedJourney();
    setDeleted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F223A]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'qr' ? t.handoff.title : t.journey.printSlip}
    >
      <div className="bg-[#FBF8F1] border border-[#D7CFC0] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-[#D7CFC0] pb-4">
          <h2 className="text-xl font-bold text-[#0F223A]">
            {mode === 'qr' ? t.handoff.title : t.journey.printSlip}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[48px] min-h-[48px] rounded-xl border border-[#D7CFC0] bg-white text-[#0F223A] flex items-center justify-center hover:bg-[#F2ECE0] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'qr' && (
          <div className="space-y-4">
            {deleted ? (
              <div className="bg-white border border-[#D7CFC0] rounded-xl p-5 text-center space-y-2">
                <p className="font-semibold text-[#0F223A]">{t.handoff.deletedMsg}</p>
                <p className="text-sm text-[#475E75]">
                  This QR link can no longer restore the journey on any device.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-white border border-[#D7CFC0] rounded-xl p-5 flex flex-col items-center gap-3">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Scannable QR code to continue this Vaani Vantena journey on mobile"
                      className="w-52 h-52 rounded-lg border border-[#E3DCCF]"
                    />
                  ) : (
                    <div className="w-52 h-52 rounded-lg bg-[#F2ECE0] flex items-center justify-center text-sm text-[#475E75]">
                      Generating QR...
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs font-medium text-[#0F223A]">
                    <Clock className="w-4 h-4 text-[#0D6E6E]" />
                    <span>
                      {t.handoff.expiryNotice}
                      {expiresAt ? ` (Expires ${new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-[#D7CFC0] rounded-xl p-4 space-y-2 text-xs text-[#354B63]">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0D6E6E] shrink-0 mt-0.5" />
                    <p>{t.handoff.privacyNotice}</p>
                  </div>
                  {handoffUrl && (
                    <div className="pt-2">
                      <label htmlFor="handoff-url-box" className="sr-only">
                        Session URL
                      </label>
                      <input
                        id="handoff-url-box"
                        type="text"
                        readOnly
                        value={handoffUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-full px-3 py-2.5 text-xs font-mono-tabular bg-[#FBF8F1] border border-[#D7CFC0] rounded-lg text-[#0F223A]"
                      />
                      {copyFallbackText && (
                        <p className="text-xs text-[#B45309] mt-1">
                          Select and copy the URL above manually.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex-1 min-h-[48px] min-w-[48px] px-4 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold flex items-center justify-center gap-2 hover:bg-[#0A5858] transition-colors whitespace-nowrap"
                  >
                    {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                    <span>{copied ? t.handoff.copied : t.handoff.copyLink}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="min-h-[48px] min-w-[48px] px-4 py-3 rounded-xl border border-[#B91C1C] bg-white text-[#B91C1C] font-semibold flex items-center justify-center gap-2 hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-5 h-5" />
                    <span>{t.handoff.deleteShared}</span>
                  </button>
                </div>

                {handoffToken && onTestExpireLink && (
                  <div className="pt-2 border-t border-[#D7CFC0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475E75]">
                    <span>Prototype Verification: Test expired QR handoff handling</span>
                    <button
                      type="button"
                      onClick={onTestExpireLink}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D7CFC0] bg-white text-[#0F223A] font-medium hover:bg-[#F2ECE0]"
                    >
                      Expire Link &amp; Open Test
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {mode === 'slip' && slipData && (
          <div className="space-y-4">
            <div
              id="vaani-print-slip"
              className="bg-white border-2 border-dashed border-[#0F223A] rounded-xl p-5 space-y-3 text-[#0F223A]"
            >
              <div className="border-b border-[#D7CFC0] pb-2 flex items-baseline justify-between gap-2">
                <strong className="text-base tracking-tight">VAANI VANTENA</strong>
                <span className="text-xs font-mono-tabular text-[#475E75]">
                  {new Date(slipData.timestamp).toLocaleString()}
                </span>
              </div>

              <div className="bg-[#FEF3C7] border border-[#B45309] rounded-lg px-3 py-2 text-center text-xs font-bold text-[#92400E]">
                {slipData.demoDisclaimer}
              </div>

              <div className="space-y-1">
                <div className="text-xs text-[#475E75]">Destination</div>
                <div className="text-lg font-bold leading-snug">{slipData.primaryDestination}</div>
                {slipData.secondaryLocalDestination && (
                  <div className="text-base font-semibold text-[#0D6E6E]">
                    {slipData.secondaryLocalDestination}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 border-y border-[#E3DCCF] py-3 text-sm">
                <div>
                  <div className="text-xs text-[#475E75]">Service</div>
                  <div className="font-bold">{slipData.serviceIdentifier}</div>
                </div>
                <div>
                  <div className="text-xs text-[#475E75]">Fare</div>
                  <div className="font-bold font-mono-tabular text-base">{slipData.fareText}</div>
                  <div className="text-xs text-[#475E75]">{slipData.fareQualifier}</div>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#475E75]">Boarding Point</div>
                <div className="text-sm font-semibold">{slipData.boardingPoint}</div>
              </div>

              <div>
                <div className="text-xs text-[#475E75] mb-1">Brief Directions</div>
                <ol className="list-decimal list-inside space-y-1 text-xs text-[#0F223A]">
                  {slipData.directions.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold flex items-center justify-center gap-2 hover:bg-[#0A5858] transition-colors"
              >
                <Printer className="w-5 h-5" />
                <span>Print Compact Slip</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-5 py-3 rounded-xl border border-[#D7CFC0] bg-white text-[#0F223A] font-semibold hover:bg-[#F2ECE0] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
