import { Baby, GraduationCap, Heart, HeartHandshake, Plane, Smile, Sparkles, Users, Wallet } from 'lucide-react';
import { DAY_MS } from '../../../config/balance';
import { FAMILY } from '../../../config/expansionData';
import { childAge, familyMembers, monthlyLivingCost } from '../../../engine/expansionEngine';
import type { Lifestyle } from '../../../types/expansion';
import type { GameState } from '../../../types/game';
import { formatUsd, formatVnd } from '../../../utils/format';
import { UsdBillSvg } from '../../icons/GameSvgs';
import { KpiCard } from '../../ui/KpiCard';
import { ProgressBar } from '../../ui/Stat';

interface FamilyPanelProps {
  state: GameState;
  onAdvance: () => void;
  onHaveChild: () => void;
  onLifestyle: (lifestyle: Lifestyle) => void;
  onSendAbroad: (childId: string) => void;
}

const STAGES = ['Độc thân', 'Hẹn hò', 'Kết hôn', 'Sinh con'];

export function FamilyPanel({ state, onAdvance, onHaveChild, onLifestyle, onSendAbroad }: FamilyPanelProps) {
  const family = state.expansion.family;
  const now = state.clock.gameTime;
  const cpi = state.macro.cpi;
  const stage = family.children.length > 0 ? 3 : family.relationship === 'married' ? 2 : family.relationship === 'dating' ? 1 : 0;
  const datingDays = Math.floor((now - family.relationshipSince) / DAY_MS);

  const nextStep =
    family.relationship === 'single'
      ? { label: `Bắt đầu hẹn hò • ${formatVnd(FAMILY.datingCost * cpi, true)}`, action: onAdvance, disabled: false }
      : family.relationship === 'dating'
        ? {
            label: datingDays < FAMILY.minDatingDays ? `Cưới sau ${FAMILY.minDatingDays - datingDays} ngày nữa` : `Tổ chức đám cưới • ${formatVnd(FAMILY.weddingCost * cpi, true)}`,
            action: onAdvance,
            disabled: datingDays < FAMILY.minDatingDays,
          }
        : {
            label: `Sinh con • ${formatVnd(FAMILY.childCost * cpi, true)}`,
            action: onHaveChild,
            disabled: family.children.length >= FAMILY.maxChildren,
          };

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 pb-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="rose" icon={Smile} label="Hạnh phúc" value={`${Math.round(family.happiness)}/100`}>
          <ProgressBar value={family.happiness} max={100} className="mt-2 h-1.5" barClassName="bg-accent" />
        </KpiCard>
        <KpiCard tone="violet" icon={Users} label="Thành viên" value={familyMembers(state)} hint={`${family.children.length} con`} />
        <KpiCard tone="amber" icon={Wallet} label="Sinh hoạt/tháng" value={formatVnd(monthlyLivingCost(state), true)} hint={FAMILY.lifestyle[family.lifestyle].label} />
        <KpiCard tone="purple" icon={Heart} label="Bạn đời" value={family.partnerName || '—'} hint={family.relationship === 'single' ? 'Độc thân' : family.relationship === 'dating' ? `Hẹn hò ${datingDays} ngày` : 'Đã kết hôn'} />
      </div>

      <section className="card space-y-4 p-4">
        <h2 className="flex items-center gap-2 font-bold">
          <HeartHandshake size={18} className="text-loss" /> Hành trình gia đình
        </h2>
        <div className="grid grid-cols-4 gap-2">
          {STAGES.map((label, index) => (
            <div key={label} className="text-center">
              <div className={`mx-auto h-2 rounded-md ${index <= stage ? 'bg-accent' : 'bg-line'}`} />
              <div className={`mt-1 text-[11px] font-semibold ${index <= stage ? 'text-loss' : 'text-muted'}`}>{label}</div>
            </div>
          ))}
        </div>
        <button className="btn-primary w-full" disabled={nextStep.disabled} onClick={nextStep.action}>
          {family.relationship === 'married' ? <Baby size={16} /> : <Heart size={16} />} {nextStep.label}
        </button>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 font-bold">
          <Sparkles size={18} className="text-usd" /> Mức sống hàng tháng
        </h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(FAMILY.lifestyle) as Lifestyle[]).map((item) => {
            const config = FAMILY.lifestyle[item];
            const activeItem = family.lifestyle === item;
            return (
              <button
                key={item}
                onClick={() => onLifestyle(item)}
                className={`rounded-lg border p-3 text-left transition ${activeItem ? 'border-line bg-usd/10' : 'border-line bg-inset hover:border-line'}`}
              >
                <div className="font-semibold">{config.label}</div>
                <div className="num text-sm text-usd">{formatVnd(config.perMember * cpi, true)}/người/tháng</div>
                <div className="text-[11px] text-muted">
                  +{config.happiness} hạnh phúc{config.influence ? ` · +${config.influence} sức ảnh hưởng` : ''} mỗi tháng
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 font-bold">
          <Baby size={18} className="text-fg" /> Con cái
        </h2>
        {family.children.length === 0 && <p className="text-center text-xs text-muted">Chưa có con. Kết hôn để bắt đầu xây dựng gia đình.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {family.children.map((child) => {
            const age = childAge(child, now);
            return (
              <li key={child.id} className="flex items-center gap-3 rounded-lg border border-line bg-inset p-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-inset text-muted">
                  <Baby size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{child.name}</div>
                  <div className="text-[11px] text-muted">
                    <span className="num">{age}</span> tuổi {child.studiedAbroad && '· đang du học'}
                  </div>
                </div>
                {child.studiedAbroad ? (
                  <span className="chip bg-profit/10 text-profit">
                    <GraduationCap size={12} /> Du học
                  </span>
                ) : (
                  <button
                    className="btn-ghost px-2.5 py-1 text-[11px]"
                    disabled={age < FAMILY.abroadAge || state.player.usd < FAMILY.abroadCostUsd}
                    onClick={() => onSendAbroad(child.id)}
                    title={age < FAMILY.abroadAge ? `Cần đủ ${FAMILY.abroadAge} tuổi` : ''}
                  >
                    <Plane size={12} /> Du học <UsdBillSvg size={14} /> {formatUsd(FAMILY.abroadCostUsd)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-[11px] text-muted">
          Con cái lớn lên theo lịch game. Đủ {FAMILY.abroadAge} tuổi có thể du học để nhận buff vĩnh viễn +3% tiền thuê cho Tập đoàn.
        </p>
      </section>
    </div>
  );
}
