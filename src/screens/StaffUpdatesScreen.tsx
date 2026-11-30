import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, RefreshCw, Save, BarChart3, CheckCircle2 } from 'lucide-react';
import type { LanguageCode, OperationalCatalog } from '../core/types';

interface StaffUpdatesScreenProps {
  language: LanguageCode;
  catalog: OperationalCatalog;
  staffToken: string | null;
  onSetStaffToken: (token: string | null) => void;
  onCatalogUpdated: (nextCatalog: OperationalCatalog) => void;
  onSyncOverrideToCloud?: (params: {
    overrideId: string;
    category: 'transport' | 'train' | 'product' | 'facility';
    targetId: string;
    summary: string;
  }) => Promise<void>;
  isAdminCloudUser: boolean;
}

interface TelemetrySummary {
  totalTasks: number;
  completedTasks: number;
  avgDurationMs: number;
  totalCorrections: number;
  totalVoiceFailures: number;
  staffHelpRequests: number;
}

export const StaffUpdatesScreen: React.FC<StaffUpdatesScreenProps> = ({
  language,
  catalog,
  staffToken,
  onSetStaffToken,
  onCatalogUpdated,
  onSyncOverrideToCloud,
  isAdminCloudUser,
}) => {
  const [pinMode, setPinMode] = useState<'loading' | 'env' | 'claimed' | 'needs_setup'>('loading');
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Editable operational forms
  const [selectedTransportId, setSelectedTransportId] = useState(catalog.transportOptions[0].id);
  const [fareValue, setFareValue] = useState(String(catalog.transportOptions[0].fareInr));
  const [waitValue, setWaitValue] = useState(String(catalog.transportOptions[0].waitMinutes));
  const [depType, setDepType] = useState<'live' | 'scheduled'>(catalog.transportOptions[0].departureType);

  const [selectedTrainId, setSelectedTrainId] = useState(catalog.trains[1]?.id ?? catalog.trains[0].id);
  const [platformValue, setPlatformValue] = useState(catalog.trains[1]?.platform ?? 'Platform 4');
  const [trainStatusNote, setTrainStatusNote] = useState('Platform verified live by station desk');

  const [selectedProductId, setSelectedProductId] = useState('prod-roots-harvest');
  const [productStock, setProductStock] = useState<'in_stock' | 'low_stock' | 'out_of_stock'>('in_stock');
  const [productVerified, setProductVerified] = useState(true);

  const [telemetry, setTelemetry] = useState<TelemetrySummary | null>(null);

  useEffect(() => {
    fetch('/api/staff/status')
      .then((r) => r.json())
      .then((data: { mode?: 'env' | 'claimed' | 'needs_setup' }) => {
        setPinMode(data.mode ?? 'needs_setup');
      })
      .catch(() => setPinMode('needs_setup'));
  }, []);

  useEffect(() => {
    if (!staffToken) return;
    fetch('/api/telemetry', {
      headers: { Authorization: `Bearer ${staffToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { summary?: TelemetrySummary } | null) => {
        if (data?.summary) setTelemetry(data.summary);
      })
      .catch(() => {
        // ignore telemetry load error
      });
  }, [staffToken, catalog.version]);

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch('/api/staff/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pinInput.trim() }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok || !data.token) {
      setAuthError(data.error || 'Could not configure prototype PIN.');
      return;
    }
    onSetStaffToken(data.token);
    setPinMode('claimed');
    setPinInput('');
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch('/api/staff/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pinInput.trim() }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok || !data.token) {
      setAuthError(data.error || 'Incorrect staff PIN.');
      return;
    }
    onSetStaffToken(data.token);
    setPinInput('');
  };

  const applyUpdate = async (payload: {
    category: 'transport' | 'train' | 'product' | 'facility';
    targetId: string;
    changes: Record<string, string | number | boolean>;
    summary: string;
  }) => {
    if (!staffToken) return;
    setStatusMsg(null);
    setAuthError(null);

    const res = await fetch('/api/staff/updates', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${staffToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      catalog?: OperationalCatalog;
      record?: { id: string };
      error?: string;
    };
    if (!res.ok || !data.catalog) {
      setAuthError(data.error || 'Staff update rejected.');
      return;
    }
    onCatalogUpdated(data.catalog);
    setStatusMsg(`Published immediately: ${payload.summary}`);

    if (isAdminCloudUser && onSyncOverrideToCloud && data.record?.id) {
      try {
        await onSyncOverrideToCloud({
          overrideId: data.record.id,
          category: payload.category,
          targetId: payload.targetId,
          summary: payload.summary,
        });
      } catch {
        // Cloud mirror error handled by Firebase helper
      }
    }
  };

  const handleResetDemo = async () => {
    if (!staffToken) return;
    const res = await fetch('/api/staff/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    const data = (await res.json()) as { catalog?: OperationalCatalog };
    if (res.ok && data.catalog) {
      onCatalogUpdated(data.catalog);
      setStatusMsg('Restored initial seeded Demo Data.');
    }
  };

  if (!staffToken) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#D7CFC0] rounded-2xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#0F223A] text-white flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0F223A]">Staff Updates</h1>
            <p className="text-xs font-semibold text-[#B45309] mt-0.5">
              Prototype Protection · Server-Checked Demo PIN (Outside Traveller Navigation)
            </p>
          </div>
        </div>

        {pinMode === 'loading' ? (
          <p className="text-sm text-[#475E75]">Checking server PIN protection status...</p>
        ) : pinMode === 'needs_setup' ? (
          <form onSubmit={handleSetupPin} className="space-y-4">
            <p className="text-sm text-[#354B63]">
              No <code className="font-mono">STAFF_DEMO_PIN</code> secret is configured in the environment yet. Set a one-time prototype numeric PIN (4–8 digits) hashed on the server to unlock Staff Updates for this preview session.
            </p>
            <div>
              <label htmlFor="staff-pin-setup" className="block text-sm font-bold text-[#0F223A] mb-1">
                Set One-Time Prototype Staff PIN
              </label>
              <input
                id="staff-pin-setup"
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="4 to 8 digits (e.g. 2468)"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-base font-mono-tabular text-[#0F223A]"
              />
            </div>
            {authError && (
              <p role="alert" className="text-sm font-semibold text-[#B91C1C]">
                {authError}
              </p>
            )}
            <button
              type="submit"
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold hover:bg-[#0A5858]"
            >
              Claim Prototype Staff PIN &amp; Unlock
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyPin} className="space-y-4">
            <p className="text-sm text-[#354B63]">
              Enter the server-checked prototype PIN to publish live transport, train platform, and store stock updates.
            </p>
            <div>
              <label htmlFor="staff-pin-verify" className="block text-sm font-bold text-[#0F223A] mb-1">
                Staff Demo PIN
              </label>
              <input
                id="staff-pin-verify"
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter numeric PIN"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-base font-mono-tabular text-[#0F223A]"
              />
            </div>
            {authError && (
              <p role="alert" className="text-sm font-semibold text-[#B91C1C]">
                {authError}
              </p>
            )}
            <button
              type="submit"
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F223A] text-white font-semibold hover:bg-[#1B3554]"
            >
              Verify PIN on Server
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D6E6E]">
            <ShieldCheck className="w-4 h-4" />
            <span>Prototype Protection Active · Server-Verified Session</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F223A] mt-0.5">
            Staff Updates &amp; Anonymous Pilot Metrics
          </h1>
          <p className="text-xs text-[#475E75]">
            Changes published here immediately update subsequent traveller transport, train platform, and supermarket answers.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleResetDemo}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D7CFC0] bg-white text-sm font-semibold text-[#0F223A] flex items-center gap-2 hover:bg-[#F2ECE0]"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reset Demo Data</span>
          </button>
          <button
            type="button"
            onClick={() => onSetStaffToken(null)}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0F223A] text-white text-sm font-semibold hover:bg-[#1B3554]"
          >
            Lock Staff Portal
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="bg-[#EEF7F6] border border-[#0D6E6E] rounded-xl p-4 flex items-center gap-2 text-sm font-bold text-[#0D6E6E]"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {authError && (
        <div role="alert" className="bg-[#FEF2F2] border border-[#B91C1C] rounded-xl p-4 text-sm font-semibold text-[#B91C1C]">
          {authError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Transport Fare / Wait Update */}
        <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0F223A]">1. Transport Fare &amp; Wait</h2>
          <div>
            <label htmlFor="staff-transport-select" className="block text-xs font-semibold text-[#475E75] mb-1">
              Transport Service
            </label>
            <select
              id="staff-transport-select"
              value={selectedTransportId}
              onChange={(e) => {
                const opt = catalog.transportOptions.find((o) => o.id === e.target.value);
                setSelectedTransportId(e.target.value);
                if (opt) {
                  setFareValue(String(opt.fareInr));
                  setWaitValue(String(opt.waitMinutes));
                  setDepType(opt.departureType);
                }
              }}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold"
            >
              {catalog.transportOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label[language]} (₹{o.fareInr})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="staff-fare-input" className="block text-xs font-semibold text-[#475E75] mb-1">
                Fare (₹)
              </label>
              <input
                id="staff-fare-input"
                type="number"
                value={fareValue}
                onChange={(e) => setFareValue(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] font-mono-tabular text-sm"
              />
            </div>
            <div>
              <label htmlFor="staff-wait-input" className="block text-xs font-semibold text-[#475E75] mb-1">
                Wait (min)
              </label>
              <input
                id="staff-wait-input"
                type="number"
                value={waitValue}
                onChange={(e) => setWaitValue(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] font-mono-tabular text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="staff-dep-type" className="block text-xs font-semibold text-[#475E75] mb-1">
              Departure Feed Type
            </label>
            <select
              id="staff-dep-type"
              value={depType}
              onChange={(e) => setDepType(e.target.value as 'live' | 'scheduled')}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm"
            >
              <option value="live">Live Queue / Dispatch</option>
              <option value="scheduled">Scheduled Timetable</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() =>
              applyUpdate({
                category: 'transport',
                targetId: selectedTransportId,
                changes: {
                  fareInr: Number(fareValue) || 0,
                  waitMinutes: Number(waitValue) || 0,
                  departureType: depType,
                },
                summary: `Updated ${selectedTransportId} to ₹${fareValue}, ${waitValue} min wait (${depType})`,
              })
            }
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0D6E6E] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#0A5858]"
          >
            <Save className="w-4 h-4" />
            <span>Publish Transport Update</span>
          </button>
        </section>

        {/* 2. Train Platform Update */}
        <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0F223A]">2. Train Platform Update</h2>
          <div>
            <label htmlFor="staff-train-select" className="block text-xs font-semibold text-[#475E75] mb-1">
              Train Service
            </label>
            <select
              id="staff-train-select"
              value={selectedTrainId}
              onChange={(e) => {
                const trn = catalog.trains.find((x) => x.id === e.target.value);
                setSelectedTrainId(e.target.value);
                if (trn) setPlatformValue(trn.platform);
              }}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold"
            >
              {catalog.trains.map((trn) => (
                <option key={trn.id} value={trn.id}>
                  {trn.trainNumber} · {trn.destination.en} ({trn.platform})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="staff-platform-input" className="block text-xs font-semibold text-[#475E75] mb-1">
              Assigned Platform
            </label>
            <input
              id="staff-platform-input"
              type="text"
              value={platformValue}
              onChange={(e) => setPlatformValue(e.target.value)}
              placeholder="e.g. Platform 6"
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="staff-train-note" className="block text-xs font-semibold text-[#475E75] mb-1">
              Live Status Note
            </label>
            <input
              id="staff-train-note"
              type="text"
              value={trainStatusNote}
              onChange={(e) => setTrainStatusNote(e.target.value)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              applyUpdate({
                category: 'train',
                targetId: selectedTrainId,
                changes: {
                  platform: platformValue,
                  statusType: 'live',
                  statusNote: trainStatusNote,
                },
                summary: `Moved ${selectedTrainId} to ${platformValue} (${trainStatusNote})`,
              })
            }
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0D6E6E] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#0A5858]"
          >
            <Save className="w-4 h-4" />
            <span>Publish Platform Update</span>
          </button>
        </section>

        {/* 3. Supermarket Stock & Verification Update */}
        <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0F223A]">3. Supermarket Stock &amp; Verification</h2>
          <div>
            <label htmlFor="staff-product-select" className="block text-xs font-semibold text-[#475E75] mb-1">
              Product
            </label>
            <select
              id="staff-product-select"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold"
            >
              {catalog.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.en} (₹{p.priceInr} · {p.stockStatus})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="staff-stock-select" className="block text-xs font-semibold text-[#475E75] mb-1">
              Stock Status
            </label>
            <select
              id="staff-stock-select"
              value={productStock}
              onChange={(e) =>
                setProductStock(e.target.value as 'in_stock' | 'low_stock' | 'out_of_stock')
              }
              className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm"
            >
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>
          <label className="flex items-center gap-2.5 min-h-[44px] text-sm font-medium text-[#0F223A] cursor-pointer">
            <input
              type="checkbox"
              checked={productVerified}
              onChange={(e) => setProductVerified(e.target.checked)}
              className="w-5 h-5 accent-[#0D6E6E]"
            />
            <span>Availability verified on shelf</span>
          </label>
          <button
            type="button"
            onClick={() =>
              applyUpdate({
                category: 'product',
                targetId: selectedProductId,
                changes: {
                  stockStatus: productStock,
                  availabilityVerified: productVerified,
                },
                summary: `Set ${selectedProductId} to ${productStock} (verified: ${productVerified})`,
              })
            }
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0D6E6E] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#0A5858]"
          >
            <Save className="w-4 h-4" />
            <span>Publish Store Update</span>
          </button>
        </section>
      </div>

      {/* Anonymous Pilot Telemetry Dashboard (Zero PII, Zero Audio) */}
      <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#0D6E6E]" />
          <h2 className="text-lg font-bold text-[#0F223A]">
            Anonymous Pilot Telemetry (No PII · No Raw Audio · No Transcripts)
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Tasks', value: telemetry?.totalTasks ?? 0 },
            { label: 'Completed', value: telemetry?.completedTasks ?? 0 },
            {
              label: 'Avg Duration',
              value: `${Math.round((telemetry?.avgDurationMs ?? 0) / 1000)}s`,
            },
            { label: 'Corrections', value: telemetry?.totalCorrections ?? 0 },
            { label: 'Voice Failures', value: telemetry?.totalVoiceFailures ?? 0 },
            { label: 'Staff Help Req.', value: telemetry?.staffHelpRequests ?? 0 },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-[#FBF8F1] border border-[#E3DCCF] rounded-xl p-3.5 text-center"
            >
              <div className="text-xs text-[#475E75]">{stat.label}</div>
              <div className="text-2xl font-bold font-mono-tabular text-[#0F223A] mt-1">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
