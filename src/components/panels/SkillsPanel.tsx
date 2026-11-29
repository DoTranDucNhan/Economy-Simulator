import { ArrowRight, Calculator, Compass, Crown, Home, Lightbulb, type LucideIcon } from 'lucide-react';
import { SKILLS, SKILL_EFFECTS } from '../../config/balance';
import { skillCost } from '../../engine/economy';
import type { PlayerState, SkillId } from '../../types/game';
import { formatDistance } from '../../utils/format';
import { ProgressBar } from '../ui/Stat';

interface SkillsPanelProps {
  player: PlayerState;
  onUpgrade: (skillId: SkillId) => void;
}

const SKILL_UI: Record<SkillId, { Icon: LucideIcon; gradient: string; effect: (level: number) => string }> = {
  landlord: { Icon: Home, gradient: 'from-emerald-500 to-teal-600', effect: (l) => `${SKILL_EFFECTS.maxProperties(l)} BĐS` },
  innovator: { Icon: Lightbulb, gradient: 'from-sky-500 to-blue-600', effect: (l) => `+${Math.round(SKILL_EFFECTS.rentBonus(l) * 100)}% tiền thuê` },
  accountant: { Icon: Calculator, gradient: 'from-rose-500 to-pink-600', effect: (l) => `-${Math.round(SKILL_EFFECTS.maintenanceReduction(l) * 100)}% bảo trì` },
  explorer: { Icon: Compass, gradient: 'from-violet-500 to-indigo-600', effect: (l) => `Radar ${formatDistance(SKILL_EFFECTS.radarRadius(l))}` },
  tycoon: {
    Icon: Crown,
    gradient: 'from-amber-400 to-orange-500',
    effect: (l) => `Két ${SKILL_EFFECTS.vaultHours(l)}h · +${Math.round(SKILL_EFFECTS.xpBonus(l) * 100)}% XP`,
  },
};

export function SkillsPanel({ player, onUpgrade }: SkillsPanelProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="card flex items-center gap-3 bg-gradient-to-r from-amber-500/15 to-transparent p-4">
        <div className="text-3xl">🪙</div>
        <div className="flex-1">
          <div className="num text-2xl font-extrabold text-amber-300">{Math.floor(player.gold)} Xu vàng</div>
          <p className="text-xs text-slate-400">Kiếm Xu bằng cách lên cấp (thu tiền thuê, mua bán, đấu giá đều cho XP).</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {SKILLS.map((skill) => {
          const level = player.skills[skill.id];
          const { Icon, gradient, effect } = SKILL_UI[skill.id];
          const maxed = level >= skill.maxLevel;
          const cost = skillCost(skill, level);
          return (
            <div key={skill.id} className="card flex flex-col gap-3 p-4">
              <div className="flex items-center gap-3">
                <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow`}>
                  <Icon size={24} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold">{skill.name}</h3>
                    <span className="num text-xs font-semibold text-slate-400">
                      Lv.{level}/{skill.maxLevel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{skill.description}</p>
                </div>
              </div>
              <ProgressBar value={level} max={skill.maxLevel} barClassName={`bg-gradient-to-r ${gradient}`} />
              <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-xs">
                <span className="text-slate-300">{effect(level)}</span>
                {!maxed && (
                  <>
                    <ArrowRight size={12} className="text-slate-500" />
                    <span className="font-semibold text-emerald-300">{effect(level + 1)}</span>
                  </>
                )}
              </div>
              <button className="btn-gold w-full" disabled={maxed || cost > player.gold} onClick={() => onUpgrade(skill.id)}>
                {maxed ? 'Đã đạt cấp tối đa' : `Nâng lên Lv.${level + 1} · ${cost} 🪙`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
