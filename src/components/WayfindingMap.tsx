import React from 'react';
import type { LanguageCode, TerminalFacility } from '../core/types';

interface WayfindingMapProps {
  mode: 'terminal' | 'store';
  language: LanguageCode;
  originPoint: { x: number; y: number; label: string };
  targetPoint?: { x: number; y: number; label: string } | null;
  facilities: TerminalFacility[];
  title: string;
}

export const WayfindingMap: React.FC<WayfindingMapProps> = ({
  mode,
  language,
  originPoint,
  targetPoint,
  facilities,
  title,
}) => {
  const waterPoints = facilities.filter((f) => f.type === 'water');
  const toilets = facilities.filter((f) => f.type === 'toilet');
  const stalls = facilities.filter((f) => f.type === 'stall');
  const boardings = facilities.filter((f) => f.type === 'boarding');

  // Compute clean L-shaped indoor walking path
  const midX = originPoint.x;
  const midY = targetPoint ? targetPoint.y : originPoint.y;

  return (
    <div className="bg-white border border-[#D7CFC0] rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold text-[#0F223A]">{title}</h3>
        <span className="text-xs text-[#475E75]">
          Demo Data · Interactive Indoor Layout
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox="0 0 600 340"
          role="img"
          aria-label={title}
          className="w-full h-auto min-w-[320px] rounded-xl bg-[#FBF8F1] border border-[#E3DCCF]"
        >
          {/* Architectural background zones */}
          {mode === 'terminal' ? (
            <>
              <rect x="24" y="20" width="552" height="72" rx="10" fill="#E6EEF2" stroke="#B6C6D4" />
              <text x="40" y="50" fill="#0F223A" fontSize="13" fontWeight="700">
                RAIL PLATFORMS 1 – 4 (LIFTS &amp; FOOT OVERBRIDGE)
              </text>
              <text x="40" y="72" fill="#354B63" fontSize="11">
                P1 (Tirupati) · P2 (Vijayawada) · P3 (Bengaluru) · P4 (Warangal)
              </text>

              <rect x="24" y="106" width="552" height="142" rx="10" fill="#FFFFFF" stroke="#D7CFC0" />
              <text x="38" y="126" fill="#475E75" fontSize="11" fontWeight="600">
                MAIN CONCOURSE · GATE 2
              </text>

              <rect x="24" y="260" width="248" height="60" rx="10" fill="#F2ECE0" stroke="#D7CFC0" />
              <text x="38" y="280" fill="#0F223A" fontSize="11" fontWeight="600">
                GATE 2 EXIT · AUTO STAND B
              </text>

              <rect x="288" y="260" width="288" height="60" rx="10" fill="#F2ECE0" stroke="#D7CFC0" />
              <text x="304" y="280" fill="#0F223A" fontSize="11" fontWeight="600">
                SOUTH FORECOURT · CITY BUS BAY 4
              </text>
            </>
          ) : (
            <>
              {/* Supermarket Aisles 1–6 */}
              {[
                { label: 'Aisle 1 · Drinks & ORS', x: 140 },
                { label: 'Aisle 2 · Biscuits', x: 210 },
                { label: 'Aisle 3 · Grains', x: 280 },
                { label: 'Aisle 4 · Washing & Home', x: 350 },
                { label: 'Aisle 5 · Personal Care', x: 420 },
                { label: 'Aisle 6 · Baby & Travel', x: 490 },
              ].map((aisle) => (
                <g key={aisle.label}>
                  <rect
                    x={aisle.x - 24}
                    y="62"
                    width="48"
                    height="150"
                    rx="6"
                    fill="#FFFFFF"
                    stroke="#C6BEAE"
                  />
                  <text
                    x={aisle.x}
                    y="48"
                    textAnchor="middle"
                    fill="#0F223A"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {aisle.label.split(' · ')[0]}
                  </text>
                </g>
              ))}
              <rect x="44" y="246" width="512" height="72" rx="10" fill="#F2ECE0" stroke="#D7CFC0" />
              <text x="295" y="264" textAnchor="middle" fill="#475E75" fontSize="11" fontWeight="600">
                FRONT BILLING · ENTRANCES · WATER &amp; HELP STALL
              </text>
            </>
          )}

          {/* Route Line */}
          {targetPoint && (
            <path
              d={`M ${originPoint.x} ${originPoint.y} L ${midX} ${midY} L ${targetPoint.x} ${targetPoint.y}`}
              fill="none"
              stroke="#0D6E6E"
              strokeWidth="5"
              strokeDasharray="10 6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Terminal boarding nodes */}
          {boardings.map((b) => (
            <g key={b.id}>
              <circle cx={b.x} cy={b.y} r="8" fill="#0F223A" />
              <text x={b.x} y={b.y + 22} textAnchor="middle" fill="#0F223A" fontSize="10" fontWeight="700">
                {b.label[language].slice(0, 26)}
              </text>
            </g>
          ))}

          {/* Water Points */}
          {waterPoints.map((w) => (
            <g key={w.id}>
              <rect x={w.x - 12} y={w.y - 12} width="24" height="24" rx="6" fill="#0369A1" />
              <text x={w.x} y={w.y + 4} textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
                W
              </text>
              <text x={w.x} y={w.y + 24} textAnchor="middle" fill="#0369A1" fontSize="10" fontWeight="600">
                Water
              </text>
            </g>
          ))}

          {/* Toilets */}
          {toilets.map((t) => (
            <g key={t.id}>
              <rect x={t.x - 12} y={t.y - 12} width="24" height="24" rx="6" fill="#4338CA" />
              <text x={t.x} y={t.y + 4} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
                WC
              </text>
              <text x={t.x} y={t.y + 24} textAnchor="middle" fill="#4338CA" fontSize="10" fontWeight="600">
                Toilets
              </text>
            </g>
          ))}

          {/* Food & Help Stalls */}
          {stalls.map((s) => (
            <g key={s.id}>
              <rect x={s.x - 12} y={s.y - 12} width="24" height="24" rx="6" fill="#B45309" />
              <text x={s.x} y={s.y + 4} textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
                S
              </text>
              <text x={s.x} y={s.y + 24} textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="600">
                Stall
              </text>
            </g>
          ))}

          {/* Origin marker */}
          <g>
            <circle cx={originPoint.x} cy={originPoint.y} r="11" fill="#0D6E6E" stroke="#FFFFFF" strokeWidth="3" />
            <text
              x={originPoint.x}
              y={originPoint.y - 16}
              textAnchor="middle"
              fill="#0D6E6E"
              fontSize="11"
              fontWeight="700"
            >
              {originPoint.label.slice(0, 26)}
            </text>
          </g>

          {/* Target highlight marker */}
          {targetPoint && (
            <g>
              <circle cx={targetPoint.x} cy={targetPoint.y} r="13" fill="#B45309" stroke="#FFFFFF" strokeWidth="3" />
              <text
                x={targetPoint.x}
                y={targetPoint.y - 18}
                textAnchor="middle"
                fill="#92400E"
                fontSize="11"
                fontWeight="700"
              >
                {targetPoint.label.slice(0, 28)}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Accessible Map Legend + Facility Status */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs text-[#354B63]">
        {waterPoints[0] && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-[#0369A1] text-white font-bold shrink-0">
              W
            </span>
            <span>
              {waterPoints[0].label[language]} ·{' '}
              <strong className="text-[#0F223A]">{waterPoints[0].status}</strong>
            </span>
          </div>
        )}
        {toilets[0] && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-[#4338CA] text-white font-bold shrink-0">
              WC
            </span>
            <span>
              {toilets[0].label[language]} ·{' '}
              <strong className="text-[#0F223A]">{toilets[0].status}</strong>
            </span>
          </div>
        )}
        {stalls[0] && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-[#B45309] text-white font-bold shrink-0">
              S
            </span>
            <span>
              {stalls[0].label[language]} ·{' '}
              <strong className="text-[#0F223A]">{stalls[0].status}</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
