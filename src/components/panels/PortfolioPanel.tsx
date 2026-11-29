import {
  Briefcase,
  Building,
  Check,
  FileText,
  Gavel,
  Landmark,
  Megaphone,
  PlusCircle,
  Shield,
  Sofa,
  TrendingUp,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, ECONOMY, SKILL_EFFECTS, TIER_STYLES, UPGRADES } from '../../config/balance';
import {
  bankBuybackPrice,
  holdingValue,
  isPaperworkPending,
  portfolioValue,
  propertyCashFlow,
  propertyValue,
  realSecondsFor,
  speedupUsdCost,
  upgradeCost,
} from '../../engine/economy';
import type { CashFlow, OwnedProperty, PlayerState, UpgradeId } from '../../types/game';
import type { MarketContext } from '../../types/expansion';
import { formatDuration, formatGameDate, formatGameDuration, formatPercent, formatUsd, formatVnd, formatVndSigned } from '../../utils/format';
import { CategoryIcon } from '../ui/CategoryIcon';
import { RentVaultSvg } from '../icons/GameSvgs';
import { KpiCard, SegmentBar } from '../ui/KpiCard';
import { Sheet } from '../ui/Sheet';
import { EmptyState, Stat } from '../ui/Stat';

const UPGRADE_ICONS: Record<UpgradeId, LucideIcon> = { wifi: Wifi, security: Shield, furniture: Sofa, ads: Megaphone };

type DetailSection = 'overview' | 'upgrades';

interface PortfolioPanelProps {
  properties: Record<string, OwnedProperty>;
  player: PlayerState;
  cashFlow: CashFlow;
  maxProperties: number;
  now: number;
  speed: number;
  ctx: MarketContext;
  onBuyMore: (owned: OwnedProperty) => void;
  onSpeedUp: (id: string) => void;
  onUpgrade: (id: string, upgradeId: UpgradeId) => void;
  onSellToBank: (id: string, percent: number) => void;
  onListAuction: (id: string, percent: number, reserve: number) => void;
  onGoToMap: () => void;
}

export function PortfolioPanel(props: PortfolioPanelProps) {
  const { properties, player, cashFlow, maxProperties, now, speed, ctx } = props;
  const [selected, setSelected] = useState<{ id: string; section: DetailSection } | null>(null);
  const list = useMemo(
    () => Object.values(properties).sort((a, b) => holdingValue(b, ctx) - holdingValue(a, ctx)),
    [properties, ctx],
  );
  const selectedOwned = selected ? properties[selected.id] : undefined;

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="sky" icon={Briefcase} label="Giá trị danh mục" value={formatVnd(portfolioValue(properties, ctx), true)} hint="Theo giá thị trường (CPI)" />
        <KpiCard tone="emerald" icon={TrendingUp} label="Lợi nhuận ròng" value={`${formatVndSigned(cashFlow.net)}`} hint="mỗi ngày game" />
        <KpiCard tone="cyan" icon={Wallet} iconNode={<RentVaultSvg size={22} />} label="Tổng tiền thuê" value={formatVnd(cashFlow.rent, true)} hint={`Bảo trì ${formatVnd(cashFlow.maintenance, true)}/ngày`} />
        <KpiCard tone="violet" icon={Building} label="Sức chứa BĐS" value={`${list.length} / ${maxProperties}`}>
          <div className="mt-2">
            <SegmentBar value={list.length} max={maxProperties} tone="violet" segments={Math.min(maxProperties, 20)} />
          </div>
        </KpiCard>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Briefcase size={28} />}
          title="Chưa có bất động sản"
          description="Mở bản đồ, chọn một địa điểm thật trong vòng Radar và mua cổ phần đầu tiên của bạn."
          action={
            <button className="btn-primary mt-2" onClick={props.onGoToMap}>
              Khám phá bản đồ
            </button>
          }
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {list.map((owned) => (
            <PropertyCard
              key={owned.poi.id}
              owned={owned}
              player={player}
              now={now}
              speed={speed}
              ctx={ctx}
              onUpgrade={() => setSelected({ id: owned.poi.id, section: 'upgrades' })}
              onDetail={() => setSelected({ id: owned.poi.id, section: 'overview' })}
            />
          ))}
        </ul>
      )}

      {selected && selectedOwned && (
        <PropertyDetail
          key={selected.id + selected.section}
          owned={selectedOwned}
          player={player}
          now={now}
          speed={speed}
          ctx={ctx}
          focus={selected.section}
          onClose={() => setSelected(null)}
          onBuyMore={() => props.onBuyMore(selectedOwned)}
          onSpeedUp={() => props.onSpeedUp(selected.id)}
          onUpgrade={(upgradeId) => props.onUpgrade(selected.id, upgradeId)}
          onSellToBank={(percent) => props.onSellToBank(selected.id, percent)}
          onListAuction={(percent, reserve) => {
            props.onListAuction(selected.id, percent, reserve);
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}

interface PropertyCardProps {
  owned: OwnedProperty;
  player: PlayerState;
  now: number;
  speed: number;
  ctx: MarketContext;
  onUpgrade: () => void;
  onDetail: () => void;
}

function PropertyCard({ owned, player, now, speed, ctx, onUpgrade, onDetail }: PropertyCardProps) {
  const pending = isPaperworkPending(owned, now);
  const flow = propertyCashFlow(owned, player.skills, now, ctx);
  const category = CATEGORIES[owned.poi.category];
  const tierStyle = TIER_STYLES[category.tier];
  const remaining = owned.paperworkEndsAt - now;

  return (
    <li className={`card overflow-hidden border-l-4 ${tierStyle.border}`}>
      <div className="flex items-start gap-3 p-3">
        <CategoryIcon category={owned.poi.category} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{owned.poi.name}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className={tierStyle.text}>{category.label}</span>
            <span className="chip num bg-emerald-500/15 text-emerald-300">{formatPercent(owned.ownership)}</span>
            {pending && (
              <span className="chip bg-amber-400/15 text-amber-300">
                <FileText size={10} /> {formatDuration(realSecondsFor(remaining, speed))}
              </span>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className={`num text-sm ${pending ? 'text-slate-500' : 'text-emerald-400'}`}>
            {pending ? 'Chờ giấy tờ' : `${formatVndSigned(flow.net)}/ngày`}
          </div>
          <div className="num text-[11px] text-slate-400">{formatVnd(holdingValue(owned, ctx), true)}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-slate-800/80 bg-slate-950/30 px-3 py-2">
        <div className="flex flex-1 gap-1.5">
          {UPGRADES.map((upgrade) => {
            const Icon = UPGRADE_ICONS[upgrade.id];
            const installed = owned.upgrades.includes(upgrade.id);
            return (
              <span
                key={upgrade.id}
                title={`${upgrade.name}${installed ? ' (đã lắp)' : ''}`}
                className={`grid h-7 w-7 place-items-center rounded-lg ${installed ? 'bg-sky-500/20 text-sky-300 shadow-[0_0_8px_rgba(56,189,248,0.35)]' : 'bg-slate-800/60 text-slate-600'}`}
              >
                <Icon size={14} />
              </span>
            );
          })}
        </div>
        <button className="btn-ghost px-2.5 py-1 text-xs" onClick={onUpgrade}>
          <Wrench size={13} /> Nâng cấp
        </button>
        <button className="btn-ghost px-2.5 py-1 text-xs" onClick={onDetail}>
          Chi tiết / Bán
        </button>
      </div>
    </li>
  );
}

interface PropertyDetailProps {
  owned: OwnedProperty;
  player: PlayerState;
  now: number;
  speed: number;
  ctx: MarketContext;
  focus: DetailSection;
  onClose: () => void;
  onBuyMore: () => void;
  onSpeedUp: () => void;
  onUpgrade: (upgradeId: UpgradeId) => void;
  onSellToBank: (percent: number) => void;
  onListAuction: (percent: number, reserve: number) => void;
}

function PropertyDetail(props: PropertyDetailProps) {
  const { owned, player, now, speed, ctx, focus } = props;
  const [sellPercent, setSellPercent] = useState(owned.ownership);
  const [reserveRatio, setReserveRatio] = useState(1.1);
  const upgradesRef = useRef<HTMLElement>(null);
  const percent = Math.min(sellPercent, owned.ownership);
  const pending = isPaperworkPending(owned, now);
  const remaining = owned.paperworkEndsAt - now;
  const flow = propertyCashFlow(owned, player.skills, now, ctx);
  const shareValue = (propertyValue(owned.poi, owned.upgrades, ctx) * percent) / 100;
  const profit = holdingValue(owned, ctx) - owned.invested;
  const innovator = SKILL_EFFECTS.rentBonus(player.skills.innovator);

  useEffect(() => {
    if (focus === 'upgrades') upgradesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [focus]);

  return (
    <Sheet
      open
      onClose={props.onClose}
      icon={<CategoryIcon category={owned.poi.category} size="lg" />}
      title={owned.poi.name}
      subtitle={`${CATEGORIES[owned.poi.category].label} · Sở hữu ${formatPercent(owned.ownership)}`}
    >
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Giá trị phần sở hữu" value={formatVnd(holdingValue(owned, ctx), true)} />
        <Stat label="Lãi/Lỗ vốn" value={formatVndSigned(profit)} tone={profit >= 0 ? 'profit' : 'loss'} hint={`Đã đầu tư ${formatVnd(owned.invested, true)}`} />
        <Stat label="Tiền thuê / ngày" value={formatVnd(flow.rent, true)} tone="profit" hint={innovator > 0 ? `Gồm +${Math.round(innovator * 100)}% Nhà cải tiến` : undefined} />
        <Stat label="Bảo trì & thuế / ngày" value={formatVnd(flow.maintenance, true)} tone="loss" />
      </div>

      {pending && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
          <FileText className="text-amber-300" size={22} />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-amber-200">Đang làm giấy tờ</div>
            <div className="num text-xs text-amber-200/70">
              Còn {formatGameDuration(remaining)} (~{formatDuration(realSecondsFor(remaining, speed))})
            </div>
          </div>
          <button className="btn-gold py-1.5 text-xs" onClick={props.onSpeedUp}>
            <Zap size={14} /> {formatUsd(speedupUsdCost(remaining), true)}
          </button>
        </div>
      )}

      <section className="space-y-2">
        <h3 className="label">1 · Mua thêm cổ phần</h3>
        <button className="btn-ghost w-full" onClick={props.onBuyMore} disabled={owned.ownership >= 100}>
          <PlusCircle size={16} /> {owned.ownership >= 100 ? 'Đã sở hữu 100%' : 'Tăng % sở hữu'}
        </button>
      </section>

      <section ref={upgradesRef} className="scroll-mt-4 space-y-2">
        <h3 className="label">2 · Nâng cấp bất động sản</h3>
        {UPGRADES.map((upgrade) => {
          const Icon = UPGRADE_ICONS[upgrade.id];
          const installed = owned.upgrades.includes(upgrade.id);
          const cost = upgradeCost(owned, upgrade.id, ctx);
          return (
            <div key={upgrade.id} className={`flex items-center gap-3 rounded-xl border p-3 ${installed ? 'border-sky-500/30 bg-sky-500/10' : 'border-slate-800/80 bg-slate-950/40'}`}>
              <div className={`grid h-9 w-9 place-items-center rounded-lg ${installed ? 'bg-sky-500/25 text-sky-200' : 'bg-slate-800 text-slate-400'}`}>
                <Icon size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">
                  {upgrade.name} <span className="num text-emerald-400">+{Math.round(upgrade.rentBonus * 100)}%</span>
                </div>
                <div className="truncate text-[11px] text-slate-400">{upgrade.description}</div>
              </div>
              {installed ? (
                <span className="chip bg-emerald-500/15 text-emerald-300">
                  <Check size={12} /> Đã lắp
                </span>
              ) : (
                <button className="btn-primary px-3 py-1.5 text-xs" disabled={cost > player.cash} onClick={() => props.onUpgrade(upgrade.id)}>
                  {formatVnd(cost, true)}
                </button>
              )}
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <h3 className="label">3 · Bán lại</h3>
        <div className="card space-y-3 p-4">
          <div className="flex items-end justify-between">
            <span className="text-sm text-slate-300">Số % muốn bán</span>
            <span className="num text-xl">{formatPercent(percent)}</span>
          </div>
          <input
            type="range"
            className="range"
            min={0.1}
            max={owned.ownership}
            step={0.1}
            value={percent}
            onChange={(event) => setSellPercent(Number(event.target.value))}
          />
          <div className="text-[11px] text-slate-400">Giá trị thị trường phần này: {formatVnd(shareValue, true)}</div>
          <button className="btn-ghost w-full" disabled={pending} onClick={() => props.onSellToBank(percent)}>
            <Landmark size={16} /> Bán cho Ngân hàng ({Math.round(ECONOMY.bankBuybackRate * 100)}%) • {formatVnd(bankBuybackPrice(owned, percent, ctx), true)}
          </button>
          <div className="space-y-2 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-violet-200">Giá sàn đấu giá</span>
              <span className="num text-violet-200">
                {formatVnd(shareValue * reserveRatio, true)} ({Math.round(reserveRatio * 100)}%)
              </span>
            </div>
            <input
              type="range"
              className="range"
              min={0.8}
              max={1.5}
              step={0.05}
              value={reserveRatio}
              onChange={(event) => setReserveRatio(Number(event.target.value))}
            />
            <p className="text-[11px] text-violet-200/60">Giá sàn càng cao, càng khó tìm người mua AI. Phiên kéo dài 8 giờ game (2 phút thực ở 1x).</p>
            <button
              className="btn w-full bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white"
              disabled={pending}
              onClick={() => props.onListAuction(percent, shareValue * reserveRatio)}
            >
              <Gavel size={16} /> Đưa lên Sàn đấu giá
            </button>
          </div>
        </div>
      </section>
      <p className="flex items-center gap-1 text-[11px] text-slate-500">
        <Building size={12} /> Mua ngày {formatGameDate(owned.acquiredAt)}
      </p>
    </Sheet>
  );
}
