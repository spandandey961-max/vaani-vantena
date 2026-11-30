import React, { useMemo, useState } from 'react';
import {
  Search,
  ScanLine,
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShoppingBasket,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  DeviceMode,
  LanguageCode,
  OperationalCatalog,
  SupermarketProduct,
} from '../core/types';
import { UI_STRINGS } from '../core/i18n';
import { searchSupermarketProducts } from '../core/vaaniLogic';
import { WayfindingMap } from '../components/WayfindingMap';

interface SupermarketGuideScreenProps {
  language: LanguageCode;
  deviceMode: DeviceMode;
  isOffline: boolean;
  catalog: OperationalCatalog;
  storeQuery: string;
  onChangeStoreQuery: (q: string) => void;
  onAskShopStaff: (product: SupermarketProduct) => void;
  onRecordCompletedTask: () => void;
}

export const SupermarketGuideScreen: React.FC<SupermarketGuideScreenProps> = ({
  language,
  deviceMode,
  isOffline,
  catalog,
  storeQuery,
  onChangeStoreQuery,
  onAskShopStaff,
  onRecordCompletedTask,
}) => {
  const t = UI_STRINGS[language];
  const [selectedStoreId, setSelectedStoreId] = useState(catalog.stores[0].id);
  const [selectedEntranceId, setSelectedEntranceId] = useState<string>(''); // empty asks user when unknown!
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [showMoreQueries, setShowMoreQueries] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [markerNotice, setMarkerNotice] = useState<string | null>(null);

  const store = useMemo(
    () => catalog.stores.find((s) => s.id === selectedStoreId) ?? catalog.stores[0],
    [catalog.stores, selectedStoreId]
  );

  const searchResult = useMemo(
    () => searchSupermarketProducts(catalog.products, storeQuery, store.id),
    [catalog.products, store.id, storeQuery]
  );

  const selectedEntrance = useMemo(
    () => store.entrances.find((e) => e.id === selectedEntranceId) ?? null,
    [selectedEntranceId, store.entrances]
  );

  const selectedProduct = useMemo(() => {
    const all = [...searchResult.stockedMatches, ...searchResult.unavailableMatches];
    return all.find((p) => p.id === selectedProductId) ?? searchResult.stockedMatches[0] ?? null;
  }, [searchResult.stockedMatches, searchResult.unavailableMatches, selectedProductId]);

  const handleScanMarker = () => {
    const first = store.entrances[0];
    setSelectedEntranceId(first.id);
    setMarkerNotice(`Scanned ${first.code} (${first.label[language]})`);
  };

  const quickQueries = [
    'Washing liquid below ₹200',
    'Soap for washing clothes under 200',
    'Water and ORS',
    'Baby wipes',
    'kapde dhone ka liquid 200 se kam',
  ];

  const renderProductCard = (prod: SupermarketProduct, isUnavailable: boolean) => {
    const isSelected = selectedProduct?.id === prod.id;
    const imgFailed = failedImages[prod.id];

    return (
      <div
        key={prod.id}
        className={`bg-white rounded-2xl border-2 p-4 flex flex-col justify-between gap-4 transition-colors ${
          isUnavailable
            ? 'border-[#D7CFC0] opacity-90'
            : isSelected
            ? 'border-[#0D6E6E]'
            : 'border-[#D7CFC0]'
        }`}
      >
        <div className="space-y-3">
          {/* Product Image with Zero-Broken-Image Policy Fallback */}
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#FBF8F1] border border-[#E3DCCF]">
            {prod.imageUrl && !imgFailed ? (
              <img
                src={prod.imageUrl}
                alt={prod.name[language]}
                referrerPolicy="no-referrer"
                onError={() => setFailedImages((prev) => ({ ...prev, [prod.id]: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#FBF8F1] to-[#E6F4F4]">
                <ShoppingBasket className="w-10 h-10 text-[#0D6E6E] mb-2" />
                <span className="text-xs font-bold text-[#0F223A]">{prod.name[language]}</span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-bold text-[#0F223A] leading-snug">
                {prod.name[language]}
              </h3>
              <span className="text-xl font-bold font-mono-tabular text-[#0F223A] shrink-0">
                ₹{prod.priceInr}
              </span>
            </div>
            <div className="text-xs font-semibold text-[#0D6E6E]">{prod.localScript}</div>
            <div className="text-xs text-[#475E75]">
              {prod.sizeLabel} · <strong>{prod.aisle}</strong> ({prod.shelf})
            </div>
          </div>

          {/* Explicit Stock & Availability Verification State (Never Hue-Only) */}
          <div className="space-y-1.5 text-xs">
            {prod.stockStatus === 'out_of_stock' ? (
              <div className="flex items-center gap-1.5 font-bold text-[#B91C1C]">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Out of stock</span>
              </div>
            ) : !prod.availabilityVerified ? (
              <div className="bg-[#FEF3C7] border border-[#B45309] rounded-lg p-2.5 flex items-start gap-1.5 font-semibold text-[#92400E]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t.supermarket.unverifiedWarning}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-bold text-[#15803D]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {prod.stockStatus === 'low_stock'
                    ? `Low stock (${prod.stockCount} left) · Verified`
                    : `In stock (${prod.stockCount} available) · Verified`}
                </span>
              </div>
            )}
            <p className="text-[#475E75]">{prod.verificationNote[language]}</p>
            <p className="text-[11px] text-[#64748B]">
              {prod.source} · Updated{' '}
              {new Date(prod.updatedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {!isUnavailable && (
            <button
              type="button"
              onClick={() => {
                setSelectedProductId(prod.id);
                onRecordCompletedTask();
              }}
              className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                isSelected
                  ? 'bg-[#0F223A] text-white'
                  : 'bg-[#0D6E6E] text-white hover:bg-[#0A5858]'
              }`}
            >
              {isSelected ? `Showing Route to ${prod.aisle}` : `Route to ${prod.aisle}`}
            </button>
          )}
          <button
            type="button"
            onClick={() => onAskShopStaff(prod)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#0F223A] bg-white text-[#0F223A] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#F2ECE0] transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-[#0D6E6E]" />
            <span>{t.supermarket.askShopStaff}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F223A]">{t.supermarket.title}</h1>
        <p className="text-xs text-[#475E75] mt-0.5">
          {store.source} · {store.area[language]}
        </p>
      </div>

      {/* Store Selection & Entrance Marker */}
      <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor="store-select" className="block text-sm font-bold text-[#0F223A]">
            {t.supermarket.selectStore}
          </label>
          <select
            id="store-select"
            value={selectedStoreId}
            onChange={(e) => {
              setSelectedStoreId(e.target.value);
              setSelectedEntranceId('');
              setSelectedProductId(null);
              setMarkerNotice(null);
            }}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold text-[#0F223A]"
          >
            {catalog.stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name[language]} ({s.localScript})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 min-w-0">
          <label htmlFor="entrance-select" className="block text-sm font-bold text-[#0F223A]">
            {t.supermarket.scanEntrance}
          </label>
          <div className="flex flex-col sm:flex-row gap-2 min-w-0">
            <select
              id="entrance-select"
              value={selectedEntranceId}
              onChange={(e) => {
                setSelectedEntranceId(e.target.value);
                setMarkerNotice(null);
              }}
              className="flex-1 min-w-0 w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold text-[#0F223A] truncate"
            >
              <option value="">-- Unknown (Ask me before routing) --</option>
              {store.entrances.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {ent.label[language]} ({ent.code})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleScanMarker}
              className="min-h-[48px] min-w-[48px] px-4 py-2.5 rounded-xl bg-[#0F223A] text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#1B3554] whitespace-nowrap shrink-0"
            >
              <ScanLine className="w-4 h-4 shrink-0" />
              <span>Scan Marker</span>
            </button>
          </div>
          {markerNotice && (
            <p className="text-xs font-semibold text-[#0D6E6E]">{markerNotice}</p>
          )}
        </div>
      </section>

      {/* Product Search (Accepts exact name OR description + price cap) */}
      <section className="bg-white border border-[#D7CFC0] rounded-2xl p-5 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRecordCompletedTask();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <label htmlFor="supermarket-search-input" className="sr-only">
            Search products by name, description, or budget
          </label>
          <input
            id="supermarket-search-input"
            type="text"
            disabled={isOffline}
            value={storeQuery}
            onChange={(e) => onChangeStoreQuery(e.target.value)}
            placeholder={t.supermarket.searchPlaceholder}
            className="flex-1 min-h-[52px] px-4 py-3 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-base text-[#0F223A] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isOffline}
            className="min-h-[52px] min-w-[48px] px-5 py-3 rounded-xl bg-[#0D6E6E] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#0A5858] disabled:opacity-45 whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            <span>Search Store</span>
          </button>
        </form>

        {/* Quick Queries (3 initially + More Options) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475E75]">
            <span>Try an example search or description</span>
            <button
              type="button"
              onClick={() => setShowMoreQueries((s) => !s)}
              className="text-[#0D6E6E] hover:underline flex items-center gap-1 min-h-[36px]"
            >
              <span>{showMoreQueries ? t.controls.fewerOptions : t.controls.moreOptions}</span>
              {showMoreQueries ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(showMoreQueries ? quickQueries : quickQueries.slice(0, 3)).map((q) => (
              <button
                key={q}
                type="button"
                disabled={isOffline}
                onClick={() => {
                  onChangeStoreQuery(q);
                  onRecordCompletedTask();
                }}
                className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D7CFC0] bg-[#FBF8F1] text-sm font-semibold text-[#0F223A] hover:border-[#0D6E6E] disabled:opacity-45"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Ask Entrance When Unknown */}
      {!selectedEntrance && (
        <div
          role="status"
          className="bg-[#FEF3C7] border border-[#B45309] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm font-semibold text-[#92400E]">{t.supermarket.entranceUnknown}</p>
          <div className="flex flex-wrap gap-2">
            {store.entrances.slice(0, 3).map((ent) => (
              <button
                key={ent.id}
                type="button"
                onClick={() => setSelectedEntranceId(ent.id)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F223A] text-white text-xs font-semibold hover:bg-[#1B3554]"
              >
                {ent.label[language]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stocked Product Matches */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-[#0F223A]">
            {t.supermarket.stockedHeading} ({searchResult.stockedMatches.length})
          </h2>
          {searchResult.maxPriceInr !== null && (
            <span className="text-xs font-mono-tabular font-semibold text-[#0D6E6E]">
              Filtered under ₹{searchResult.maxPriceInr}
            </span>
          )}
        </div>

        {searchResult.stockedMatches.length === 0 ? (
          <div className="bg-white border border-[#D7CFC0] rounded-2xl p-6 text-center text-sm text-[#475E75]">
            No stocked items matched “{storeQuery}” in {store.name[language]}. Try “Washing liquid below ₹200” or “Water and ORS”.
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 ${
              deviceMode === 'kiosk' ? 'md:grid-cols-3' : ''
            } gap-4`}
          >
            {searchResult.stockedMatches.map((prod) => renderProductCard(prod, false))}
          </div>
        )}
      </section>

      {/* Unavailable Product Matches */}
      {searchResult.unavailableMatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#B91C1C]">
            {t.supermarket.unavailableHeading} ({searchResult.unavailableMatches.length})
          </h2>
          <div
            className={`grid grid-cols-1 ${
              deviceMode === 'kiosk' ? 'md:grid-cols-3' : ''
            } gap-4`}
          >
            {searchResult.unavailableMatches.map((prod) => renderProductCard(prod, true))}
          </div>
        </section>
      )}

      {/* Store Indoor Map (Routing from Selected Entrance + Water Points, Toilets & Stalls) */}
      {selectedEntrance && (
        <WayfindingMap
          mode="store"
          language={language}
          originPoint={{
            x: selectedEntrance.x,
            y: selectedEntrance.y,
            label: selectedEntrance.label[language],
          }}
          targetPoint={
            selectedProduct
              ? {
                  x: selectedProduct.mapX,
                  y: selectedProduct.mapY,
                  label: `${selectedProduct.aisle} · ${selectedProduct.name[language].slice(0, 18)}`,
                }
              : null
          }
          facilities={store.facilities}
          title={`${store.name[language]} Floor Map (Aisles, Water, Toilets & Stalls)`}
        />
      )}
    </div>
  );
};
