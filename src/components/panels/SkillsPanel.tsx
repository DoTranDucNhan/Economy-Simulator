import { ArrowLeftRight, ArrowRight, Calculator, Compass, Crown, Home, Lightbulb, type LucideIcon } from 'lucide-react';
import { SKILLS, SKILL_EFFECTS } from '../../config/balance';
import { skillCost } from '../../engine/economy';
import type { PlayerState, SkillId } from '../../types/game';
import { formatDistance, formatUsd, formatVnd } from '../../utils/format';
import { UsdBillSvg } from '../icons/GameSvgs';
import { SegmentBar } from '../ui/KpiCard';

interface SkillsPanelProps {
  player: PlayerState;
  usdRate: number;
  onUpgrade: (skillId: SkillId) => void;
  onOpenExchange: () => void;
}

const SKILL_UI: Record<SkillId, { Icon: LucideIcon; effect: (level: number) => string }> = {
  landlord: { Icon: Home, effect: (l) => `${SKILL_EFFECTS.maxProperties(l)} BĐS` },
  innovator: { Icon: Lightbulb, effect: (l) => `+${Math.round(SKILL_EFFECTS.rentBonus(l) * 100)}% tiền thuê` },
  accountant: { Icon: Calculator, effect: (l) => `-${Math.round(SKILL_EFFECTS.maintenanceReduction(l) * 100)}% bảo trì` },
  explorer: { Icon: Compass, effect: (l) => `Radar ${formatDistance(SKILL_EFFECTS.radarRadius(l))}` },
  tycoon: { Icon: Crown, effect: (l) => `Két ${SKILL_EFFECTS.vaultDays(l)} ngày · +${Math.round(SKILL_EFFECTS.xpBonus(l) * 100)}% XP` },
};

export function SkillsPanel({ player, usdRate, onUpgrade, onOpenExchange }: SkillsPanelProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-4">
          <UsdBillSvg size={44} />
          <div className="min-w-0 flex-1">
            <div className="label">Quỹ ngoại tệ USD</div>
            <div className="num text-3xl text-usd">{formatUsd(player.usd, true)}</div>
            <p className="text-xs text-muted">
              ≈ {formatVnd(player.usd * usdRate, true)} · Dùng nâng kỹ năng, đẩy nhanh giấy tờ, mua landmark. Kiếm thêm khi lên cấp & sinh nhật.
            </p>
          </div>
          <button className="btn-ghost" onClick={onOpenExchange}>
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
              className={`card flex flex-col gap-3 p-4 ${vip ? 'sm:col-span-2' : ''}`}
            >
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-md border border-line bg-inset text-muted">
                  <ui.Icon size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-bold">
                      {skill.name}
                      {vip && <span className="text-xs font-semibold text-usd">VIP</span>}
                    </h3>
                    <span className="num text-xs text-muted">
                      Lv.{level}/{skill.maxLevel}
                    </span>
                  </div>
                  <p className="text-xs text-muted">{skill.description}</p>
                </div>
              </div>
              <SegmentBar value={level} max={skill.maxLevel} tone="blue" />
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted">{ui.effect(level)}</span>
                {!maxed && (
                  <>
                    <ArrowRight size={12} className="text-muted" />
                    <span className="font-semibold text-profit">{ui.effect(level + 1)}</span>
                  </>
                )}
              </div>
              <button
                className={`btn-primary w-full ${vip ? 'sm:mx-auto sm:max-w-sm' : ''}`}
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
