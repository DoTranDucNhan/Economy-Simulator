import { ArrowLeftRight, ArrowRight, Calculator, Compass, Crown, Home, Lightbulb, type LucideIcon } from 'lucide-react';
import { SKILLS, SKILL_EFFECTS } from '../../config/balance';
import { skillCost } from '../../engine/economy';
import type { PlayerState, SkillId } from '../../types/game';
import { formatDistance, formatUsd, formatVnd } from '../../utils/format';
import { UsdBillSvg } from '../icons/GameSvgs';
import { SegmentBar, type KpiTone } from '../ui/KpiCard';

interface SkillsPanelProps {
  player: PlayerState;
  usdRate: number;
  onUpgrade: (skillId: SkillId) => void;
  onOpenExchange: () => void;
}

interface SkillStyle {
  Icon: LucideIcon;
  tone: KpiTone;
  card: string;
  badge: string;
  button: string;
  effect: (level: number) => string;
}

const SKILL_UI: Record<SkillId, SkillStyle> = {
  landlord: {
    Icon: Home,
    tone: 'emerald',
    card: 'border-emerald-500/30 from-emerald-500/10',
    badge: 'from-emerald-400 to-emerald-600',
    button: 'from-emerald-400 to-emerald-600',
    effect: (l) => `${SKILL_EFFECTS.maxProperties(l)} BĐS`,
  },
  innovator: {
    Icon: Lightbulb,
    tone: 'blue',
    card: 'border-blue-500/30 from-blue-500/10',
    badge: 'from-blue-400 to-blue-600',
    button: 'from-blue-400 to-blue-600',
    effect: (l) => `+${Math.round(SKILL_EFFECTS.rentBonus(l) * 100)}% tiền thuê`,
  },
  accountant: {
    Icon: Calculator,
    tone: 'rose',
    card: 'border-rose-500/30 from-rose-500/10',
    badge: 'from-rose-400 to-rose-600',
    button: 'from-rose-400 to-rose-600',
    effect: (l) => `-${Math.round(SKILL_EFFECTS.maintenanceReduction(l) * 100)}% bảo trì`,
  },
  explorer: {
    Icon: Compass,
    tone: 'violet',
    card: 'border-violet-500/30 from-violet-500/10',
    badge: 'from-violet-400 to-violet-600',
    button: 'from-violet-400 to-violet-600',
    effect: (l) => `Radar ${formatDistance(SKILL_EFFECTS.radarRadius(l))}`,
  },
  tycoon: {
    Icon: Crown,
    tone: 'amber',
    card: 'border-amber-400/50 from-amber-500/20 via-amber-500/5',
    badge: 'from-amber-300 to-orange-500',
    button: 'from-amber-300 to-yellow-500',
    effect: (l) => `Két ${SKILL_EFFECTS.vaultDays(l)} ngày · +${Math.round(SKILL_EFFECTS.xpBonus(l) * 100)}% XP`,
  },
};

export function SkillsPanel({ player, usdRate, onUpgrade, onOpenExchange }: SkillsPanelProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="relative overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-r from-amber-500/25 via-yellow-500/10 to-slate-900 p-5 shadow-xl">
        <div className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 rounded-full bg-amber-400/20 blur-2xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="grid h-16 w-16 place-items-center rounded-2xl border border-emerald-300/30 bg-slate-950/60 shadow-lg">
            <UsdBillSvg size={52} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="label text-amber-200/80">Quỹ ngoại tệ USD</div>
            <div className="num text-3xl text-amber-200">{formatUsd(player.usd, true)}</div>
            <p className="text-xs text-slate-300/80">
              ≈ {formatVnd(player.usd * usdRate, true)} · Dùng nâng kỹ năng, đẩy nhanh giấy tờ, mua landmark. Kiếm thêm khi lên cấp & sinh nhật.
            </p>
          </div>
          <button className="btn-gold" onClick={onOpenExchange}>
            <ArrowLeftRight size={16} /> Đổi VNĐ ⇄ USD
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {SKILLS.map((skill) => {
          const level = player.skills[skill.id];
          const ui = SKILL_UI[skill.id];
          const maxed = level >= skill.maxLevel;
          const cost = skillCost(skill, level);
          const vip = skill.id === 'tycoon';
          return (
            <div
              key={skill.id}
              className={`flex flex-col gap-3 rounded-2xl border bg-gradient-to-br to-slate-900/90 p-4 shadow-xl ${ui.card} ${vip ? 'sm:col-span-2' : ''}`}
            >
              <div className="flex items-center gap-3">
                <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${ui.badge}`}>
                  <ui.Icon size={24} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-bold">
                      {skill.name}
                      {vip && <span className="chip bg-amber-400/20 text-amber-200">VIP</span>}
                    </h3>
                    <span className="num text-xs text-slate-300">
                      Lv.{level}/{skill.maxLevel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{skill.description}</p>
                </div>
              </div>
              <SegmentBar value={level} max={skill.maxLevel} tone={ui.tone} />
              <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/40 px-3 py-2 text-xs">
                <span className="text-slate-300">{ui.effect(level)}</span>
                {!maxed && (
                  <>
                    <ArrowRight size={12} className="text-slate-500" />
                    <span className="font-semibold text-emerald-300">{ui.effect(level + 1)}</span>
                  </>
                )}
              </div>
              <button
                className={`btn w-full bg-gradient-to-r text-slate-950 shadow-lg ${ui.button} ${vip ? 'sm:mx-auto sm:max-w-sm' : ''}`}
                disabled={maxed || cost > player.usd}
                onClick={() => onUpgrade(skill.id)}
              >
                {maxed ? 'Đã đạt cấp tối đa' : `Nâng lên Lv.${level + 1} • ${formatUsd(cost, true)}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
