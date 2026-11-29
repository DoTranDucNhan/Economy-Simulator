import { BadgeCheck, Earth, Hourglass, Lock, Stamp } from 'lucide-react';
import { useState } from 'react';
import { DAY_MS } from '../../config/balance';
import { COUNTRIES, COUNTRY_MAP, SEA_SHAPES, VISA_TYPES, type CountryConfig } from '../../config/expansionData';
import { visaChance } from '../../engine/expansionEngine';
import type { CountryId, VisaType } from '../../types/expansion';
import type { GameState } from '../../types/game';
import { formatPercent, formatUsd, formatVnd } from '../../utils/format';
import { UsdBillSvg } from '../icons/GameSvgs';
import { IconBadge } from '../ui/KpiCard';
import { Modal } from '../ui/Modal';

export type SeaTab = 'map' | 'embassy';

interface SeaRegionModalProps {
  state: GameState;
  netWorth: number;
  initialTab: SeaTab;
  onApply: (country: CountryId, type: VisaType) => void;
  onClose: () => void;
}

/* Phép chiếu đơn giản (kinh/vĩ độ -> toạ độ SVG) cho bản đồ cách điệu. */
const SCALE = 14.3;
const project = ([lon, lat]: [number, number]) => [(lon - 94) * SCALE, (24 - lat) * SCALE] as const;
const toPath = (ring: [number, number][]) =>
  ring.map((point, index) => `${index === 0 ? 'M' : 'L'}${project(point).map((value) => value.toFixed(1)).join(',')}`).join(' ') + 'Z';

const VISA_ORDER: VisaType[] = ['tourist', 'business', 'investor'];

export function SeaRegionModal({ state, netWorth, initialTab, onApply, onClose }: SeaRegionModalProps) {
  const [tab, setTab] = useState<SeaTab>(initialTab);
  const [selected, setSelected] = useState<CountryId>('th');
  const { passport } = state.expansion;

  return (
    <Modal title="Đông Nam Á & Hộ chiếu" icon={<IconBadge icon={Earth} tone="cyan" />} size="lg" onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          <MiniStat label="Visa Score" value={passport.visaScore} />
          <MiniStat label="Dấu visa" value={passport.stamps.length} />
          <MiniStat label="Hồ sơ đang xét" value={passport.applications.length} />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/60 p-1">
          {(['map', 'embassy'] as SeaTab[]).map((item) => (
            <button
              key={item}
              onClick={() => setTab(item)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${tab === item ? 'bg-slate-100 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {item === 'map' ? <Earth size={15} /> : <Stamp size={15} />}
              {item === 'map' ? 'Bản đồ khu vực' : 'Đại sứ quán'}
            </button>
          ))}
        </div>

        {tab === 'map' ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <SeaMap state={state} selected={selected} onSelect={setSelected} />
            <CountryVisaCard country={COUNTRY_MAP[selected]} state={state} netWorth={netWorth} onApply={onApply} />
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {COUNTRIES.map((country) => (
              <CountryVisaCard key={country.id} country={country} state={state} netWorth={netWorth} onApply={onApply} />
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-2.5 text-center">
      <div className="label">{label}</div>
      <div className="num mt-0.5 text-lg text-cyan-200">{value}</div>
    </div>
  );
}

function SeaMap({ state, selected, onSelect }: { state: GameState; selected: CountryId; onSelect: (id: CountryId) => void }) {
  const stamped = new Set(state.expansion.passport.stamps.map((stamp) => stamp.country));
  const [vnX, vnY] = project([109.6, 15.6]);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-b from-sky-950/60 to-slate-950">
      <svg viewBox="0 0 600 500" className="h-auto w-full">
        <defs>
          <pattern id="sea-grid" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M30 0H0V30" fill="none" stroke="#1e3a5f" strokeOpacity="0.35" strokeWidth="1" />
          </pattern>
          <linearGradient id="sea-vn" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#0d9488" />
          </linearGradient>
        </defs>
        <rect width="600" height="500" fill="url(#sea-grid)" />

        <g filter="drop-shadow(0 0 10px rgba(52,211,153,0.55))">
          {SEA_SHAPES.vn.map((ring, index) => (
            <path key={index} d={toPath(ring)} fill="url(#sea-vn)" stroke="#a7f3d0" strokeWidth="1.5" />
          ))}
        </g>
        <g>
          <rect x={vnX - 4} y={vnY - 11} width="118" height="22" rx="11" fill="#022c22" stroke="#34d399" />
          <text x={vnX + 55} y={vnY + 4} textAnchor="middle" fill="#6ee7b7" fontSize="10.5" fontWeight="800">
            VIỆT NAM · ĐANG HOẠT ĐỘNG
          </text>
        </g>

        {COUNTRIES.map((country) => {
          const [x, y] = project(country.label);
          const active = selected === country.id;
          return (
            <g key={country.id} onClick={() => onSelect(country.id)} className="cursor-pointer">
              {SEA_SHAPES[country.id].map((ring, index) => (
                <path
                  key={index}
                  d={toPath(ring)}
                  fill={active ? '#334155' : '#1e293b'}
                  stroke={active ? '#fbbf24' : '#475569'}
                  strokeWidth={active ? 2 : 1}
                  className="transition-colors hover:fill-slate-600"
                />
              ))}
              {country.id === 'sg' && <circle cx={x} cy={y} r={7} fill="#1e293b" stroke={active ? '#fbbf24' : '#64748b'} strokeWidth="1.5" />}
              <g transform={`translate(${x - 44} ${y - 24})`} pointerEvents="none">
                <rect width="88" height="40" rx="9" fill="#020617" fillOpacity="0.82" stroke={active ? '#fbbf24' : '#334155'} />
                <Lock x={6} y={6} width={13} height={13} color="#fbbf24" />
                <text x={23} y={16} fill="#e2e8f0" fontSize="10" fontWeight="700">{country.name}</text>
                <text x={44} y={32} textAnchor="middle" fill="#fbbf24" fontSize="8.5" fontWeight="800" letterSpacing="1">
                  {stamped.has(country.id) ? 'ĐÃ CÓ VISA' : 'COMING SOON'}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      <p className="px-3 pb-2 text-[10px] text-slate-500">Bản đồ cách điệu. Bấm vào quốc gia để xem visa & quyền lợi.</p>
    </div>
  );
}

interface CountryVisaCardProps {
  country: CountryConfig;
  state: GameState;
  netWorth: number;
  onApply: (country: CountryId, type: VisaType) => void;
}

function CountryVisaCard({ country, state, netWorth, onApply }: CountryVisaCardProps) {
  const { passport } = state.expansion;
  const pending = passport.applications.find((app) => app.country === country.id);
  const stamps = passport.stamps.filter((stamp) => stamp.country === country.id);
  const now = state.clock.gameTime;

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold">{country.name}</h3>
          <div className="text-[11px] text-slate-400">Thủ đô {country.capital}</div>
        </div>
        <span className="chip bg-amber-400/15 text-amber-300">
          <Lock size={11} /> COMING SOON
        </span>
      </div>
      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-xs text-cyan-100">
        Quyền lợi visa: <b>{country.buffLabel}</b>
        {stamps.length > 0 && (
          <span className="mt-1 flex items-center gap-1 font-semibold text-emerald-300">
            <BadgeCheck size={13} /> Đang hưởng · Sẵn sàng mở rộng
          </span>
        )}
      </div>

      {pending && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-xs text-amber-200">
          <Hourglass size={14} />
          Đang xét visa {VISA_TYPES[pending.type].label} · còn {Math.max(1, Math.ceil((pending.decidesAt - now) / DAY_MS))} ngày · tỷ lệ{' '}
          {formatPercent(pending.chance * 100, 0)}
        </div>
      )}

      <div className="space-y-1.5">
        {VISA_ORDER.map((type) => {
          const visa = VISA_TYPES[type];
          const owned = stamps.some((stamp) => stamp.type === type);
          const chance = visaChance(state, country.id, type, netWorth);
          const eligible = chance > 0;
          return (
            <div key={type} className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/40 px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">Visa {visa.label}</div>
                <div className="text-[11px] text-slate-400">
                  {eligible ? (
                    <>
                      Tỷ lệ đậu <span className="num text-emerald-300">{formatPercent(chance * 100, 0)}</span>
                    </>
                  ) : (
                    `Cần tài sản ≥ ${formatVnd(country.investorMinWorth, true)}`
                  )}
                </div>
              </div>
              {owned ? (
                <span className="chip bg-emerald-500/15 text-emerald-300">
                  <BadgeCheck size={12} /> Đã cấp
                </span>
              ) : (
                <button
                  className="btn-primary px-2.5 py-1.5 text-xs"
                  disabled={Boolean(pending) || !eligible || visa.feeUsd > state.player.usd}
                  onClick={() => onApply(country.id, type)}
                >
                  <UsdBillSvg size={16} /> {formatUsd(visa.feeUsd)}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
