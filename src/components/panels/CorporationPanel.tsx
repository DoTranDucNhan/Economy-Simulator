import {
  BadgeCheck,
  Building,
  CalendarClock,
  CircleX,
  Crown,
  Flame,
  Gem,
  GraduationCap,
  Landmark,
  Rocket,
  Shield,
  Sun,
  UserMinus,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { DAY_MS, TIER_STYLES } from '../../config/balance';
import { CORPORATION, EMBLEMS, EXECUTIVES, LAND_BOOM } from '../../config/expansionData';
import { childrenAbroad, hasCourse, monthlyPayroll, taxRate } from '../../engine/expansionEngine';
import type { CorpEmblem, ExecutiveRole } from '../../types/expansion';
import type { GameState } from '../../types/game';
import { formatGameDate, formatPercent, formatUsd, formatVnd } from '../../utils/format';
import { KpiCard } from '../ui/KpiCard';

export const EMBLEM_ICONS: Record<CorpEmblem, LucideIcon> = {
  crown: Crown,
  gem: Gem,
  landmark: Landmark,
  rocket: Rocket,
  shield: Shield,
  sun: Sun,
};

interface CorporationPanelProps {
  state: GameState;
  netWorth: number;
  onFound: (name: string, emblem: CorpEmblem) => void;
  onToggleExecutive: (role: ExecutiveRole) => void;
}

export function CorporationPanel({ state, netWorth, onFound, onToggleExecutive }: CorporationPanelProps) {
  const corp = state.expansion.corporation;
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 pb-4">
      {corp ? (
        <CorporationDashboard state={state} onToggleExecutive={onToggleExecutive} />
      ) : (
        <FoundingForm state={state} netWorth={netWorth} onFound={onFound} />
      )}
      <LandBoomCard state={state} />
    </div>
  );
}

function Requirement({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className={`flex items-center gap-2 text-sm ${ok ? 'text-emerald-300' : 'text-slate-400'}`}>
      {ok ? <BadgeCheck size={16} /> : <CircleX size={16} className="text-rose-400" />}
      {children}
    </li>
  );
}

function FoundingForm({ state, netWorth, onFound }: { state: GameState; netWorth: number; onFound: CorporationPanelProps['onFound'] }) {
  const [name, setName] = useState(`${state.profile.fullName.split(' ').slice(-1)[0]} Group`);
  const [emblem, setEmblem] = useState<CorpEmblem>('crown');
  const mba = hasCourse(state, 'mba');
  const fee = CORPORATION.foundingFee * state.macro.cpi;
  const worthOk = netWorth >= CORPORATION.minNetWorth;
  const canPay = state.player.cash >= fee && (mba || state.player.usd >= CORPORATION.fastTrackUsd);

  return (
    <section className="overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-950 p-5 shadow-xl">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950">
          <Building size={24} />
        </span>
        <div>
          <h2 className="text-lg font-extrabold">Thành lập Tập đoàn</h2>
          <p className="text-xs text-slate-400">Thuê CEO/CFO, giảm thuế & bảo trì, nhận buff từ con du học.</p>
        </div>
      </div>

      <ul className="mt-4 space-y-1.5">
        <Requirement ok={worthOk}>
          Tài sản ròng ≥ {formatVnd(CORPORATION.minNetWorth, true)} <span className="num text-xs text-slate-500">(hiện {formatVnd(netWorth, true)})</span>
        </Requirement>
        <Requirement ok={mba}>
          Hoàn thành khoá MBA {!mba && <span className="text-xs text-amber-300">– hoặc trả {formatUsd(CORPORATION.fastTrackUsd, true)} thành lập nhanh</span>}
        </Requirement>
        <Requirement ok={state.player.cash >= fee}>Phí đăng ký doanh nghiệp {formatVnd(fee, true)}</Requirement>
      </ul>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input className="input" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} placeholder="Tên Tập đoàn" />
        <div className="flex gap-1.5">
          {EMBLEMS.map((item) => {
            const Icon = EMBLEM_ICONS[item.id];
            return (
              <button
                key={item.id}
                title={item.label}
                onClick={() => setEmblem(item.id)}
                className={`grid h-10 w-10 place-items-center rounded-xl border transition ${emblem === item.id ? 'border-amber-300 bg-amber-400/20 text-amber-200' : 'border-slate-700/70 text-slate-400 hover:text-white'}`}
              >
                <Icon size={18} />
              </button>
            );
          })}
        </div>
      </div>
      <button className="btn-gold mt-4 w-full py-3" disabled={!worthOk || !canPay || name.trim().length < 3} onClick={() => onFound(name, emblem)}>
        <Crown size={18} /> Thành lập {name.trim() || 'Tập đoàn'}
      </button>
    </section>
  );
}

function CorporationDashboard({ state, onToggleExecutive }: { state: GameState; onToggleExecutive: CorporationPanelProps['onToggleExecutive'] }) {
  const corp = state.expansion.corporation;
  if (!corp) return null;
  const Icon = EMBLEM_ICONS[corp.emblem];
  const abroad = childrenAbroad(state);
  return (
    <>
      <section className="flex flex-wrap items-center gap-4 rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-950 p-5 shadow-xl">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.4)]">
          <Icon size={32} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="label text-amber-200/80">Tập đoàn</div>
          <h2 className="truncate text-2xl font-extrabold">{corp.name}</h2>
          <p className="text-xs text-slate-400">Thành lập {formatGameDate(corp.foundedAt)} · Chủ tịch {state.profile.fullName}</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="amber" icon={Users} label="Quỹ lương/tháng" value={formatVnd(monthlyPayroll(state), true)} hint={`Đã trả ${formatVnd(corp.salariesPaid, true)}`} />
        <KpiCard tone="orange" icon={Landmark} label="Thuế suất hiện tại" value={formatPercent(taxRate(state) * 100, 2)} hint="Gồm CFO, Kế toán, Visa PH" />
        <KpiCard tone="emerald" icon={GraduationCap} label="Con du học" value={abroad} hint={`+${formatPercent(abroad * CORPORATION.childAbroadRentBonus * 100, 0)} tiền thuê`} />
        <KpiCard tone="violet" icon={CalendarClock} label="Tuổi Tập đoàn" value={`${Math.floor((state.clock.gameTime - corp.foundedAt) / DAY_MS)} ngày`} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {(Object.keys(EXECUTIVES) as ExecutiveRole[]).map((role) => {
          const exec = EXECUTIVES[role];
          const hired = corp.executives[role];
          return (
            <div key={role} className={`card space-y-3 border-l-4 p-4 ${hired ? 'border-l-emerald-400' : 'border-l-slate-600'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="label">{exec.title}</div>
                  <div className="font-bold">{hired ? exec.name : 'Chưa bổ nhiệm'}</div>
                </div>
                <span className={`chip ${hired ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700/60 text-slate-400'}`}>{hired ? 'Đang làm việc' : 'Trống'}</span>
              </div>
              <p className="text-xs text-slate-300">{exec.perk}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="num text-sm text-amber-200">{formatVnd(exec.salary * state.macro.cpi, true)}/tháng</span>
                <button className={hired ? 'btn-ghost py-1.5 text-xs' : 'btn-primary py-1.5 text-xs'} onClick={() => onToggleExecutive(role)}>
                  {hired ? <UserMinus size={14} /> : <UserPlus size={14} />} {hired ? 'Miễn nhiệm' : 'Bổ nhiệm'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function LandBoomCard({ state }: { state: GameState }) {
  const { landBoom, nextBoomAt } = state.expansion;
  const now = state.clock.gameTime;
  const active = landBoom && now >= landBoom.startsAt && now < landBoom.endsAt;
  return (
    <section className={`card flex flex-wrap items-center gap-3 p-4 ${active ? 'border-orange-400/50' : ''}`}>
      <span className={`grid h-11 w-11 place-items-center rounded-xl ${active ? 'bg-orange-500/25 text-orange-300' : 'bg-slate-800 text-slate-400'}`}>
        <Flame size={22} />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-bold">Sốt đất khu vực</div>
        <div className="text-xs text-slate-400">
          {landBoom
            ? active
              ? `Đang sốt: nhóm "${TIER_STYLES[landBoom.tier].label}" +${Math.round((LAND_BOOM.multiplier - 1) * 100)}% giá trị & tiền thuê đến ${formatGameDate(landBoom.endsAt)}.`
              : `Dự báo: nhóm "${TIER_STYLES[landBoom.tier].label}" bắt đầu sốt ngày ${formatGameDate(landBoom.startsAt)}.`
            : `Mỗi ${LAND_BOOM.everyDays} ngày một nhóm BĐS sốt giá ${LAND_BOOM.durationDays} ngày. Đợt tới khoảng ${formatGameDate(nextBoomAt)} – theo dõi Mạng xã hội để được báo trước.`}
        </div>
      </div>
    </section>
  );
}
