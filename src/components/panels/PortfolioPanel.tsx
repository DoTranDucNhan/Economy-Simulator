import { Briefcase, Building, Check, FileText, Gavel, Landmark, Megaphone, PlusCircle, Shield, Sofa, Wifi, Zap, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, ECONOMY, SKILL_EFFECTS, UPGRADES } from '../../config/balance';
import {
  bankBuybackPrice,
  holdingValue,
  isPaperworkPending,
  portfolioValue,
  propertyCashFlow,
  propertyValue,
  speedupGoldCost,
  upgradeCost,
} from '../../engine/economy';
import type { CashFlow, OwnedProperty, PlayerState, UpgradeId } from '../../types/game';
import { formatDuration, formatMoney, formatPercent, formatSigned } from '../../utils/format';
import { CategoryIcon } from '../ui/CategoryIcon';
import { Sheet } from '../ui/Sheet';
import { EmptyState, ProgressBar, Stat } from '../ui/Stat';

const UPGRADE_ICONS: Record<UpgradeId, LucideIcon> = { wifi: Wifi, security: Shield, furniture: Sofa, ads: Megaphone };

interface PortfolioPanelProps {
  properties: Record<string, OwnedProperty>;
  player: PlayerState;
  cashFlow: CashFlow;
  maxProperties: number;
  now: number;
  onBuyMore: (owned: OwnedProperty) => void;
  onSpeedUp: (id: string) => void;
  onUpgrade: (id: string, upgradeId: UpgradeId) => void;
  onSellToBank: (id: string, percent: number) => void;
  onListAuction: (id: string, percent: number, reserve: number) => void;
  onGoToMap: () => void;
}

export function PortfolioPanel(props: PortfolioPanelProps) {
  const { properties, player, cashFlow, maxProperties, now } = props;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useMemo(
    () => Object.values(properties).sort((a, b) => holdingValue(b) - holdingValue(a)),
    [properties],
  );
  const selected = selectedId ? properties[selectedId] : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="card grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
        <Stat label="Giá trị danh mục" value={formatMoney(portfolioValue(properties), true)} />
        <Stat label="Lợi nhuận ròng" value={`${formatSigned(cashFlow.net)}/giờ`} tone={cashFlow.net >= 0 ? 'profit' : 'loss'} />
        <Stat label="Tiền thuê" value={`${formatMoney(cashFlow.rent, true)}/giờ`} tone="profit" />
        <Stat
          label="Số BĐS"
          value={`${list.length} / ${maxProperties}`}
          hint={<ProgressBar value={list.length} max={maxProperties} className="mt-1 h-1" />}
        />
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
        <ul className="space-y-2">
          {list.map((owned) => (
            <PropertyRow key={owned.poi.id} owned={owned} player={player} now={now} onOpen={() => setSelectedId(owned.poi.id)} />
          ))}
        </ul>
      )}

      {selected && (
        <PropertyDetail
          owned={selected}
          player={player}
          now={now}
          onClose={() => setSelectedId(null)}
          onBuyMore={() => props.onBuyMore(selected)}
          onSpeedUp={() => props.onSpeedUp(selected.poi.id)}
          onUpgrade={(upgradeId) => props.onUpgrade(selected.poi.id, upgradeId)}
          onSellToBank={(percent) => props.onSellToBank(selected.poi.id, percent)}
          onListAuction={(percent, reserve) => {
            props.onListAuction(selected.poi.id, percent, reserve);
            setSelectedId(null);
          }}
        />
      )}
    </div>
  );
}

function PropertyRow({ owned, player, now, onOpen }: { owned: OwnedProperty; player: PlayerState; now: number; onOpen: () => void }) {
  const pending = isPaperworkPending(owned, now);
  const flow = propertyCashFlow(owned, player.skills, now);
  return (
    <li>
      <button onClick={onOpen} className="card flex w-full items-center gap-3 p-3 text-left transition hover:border-emerald-500/30">
        <CategoryIcon category={owned.poi.category} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{owned.poi.name}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            <span>{CATEGORIES[owned.poi.category].label}</span>
            <span className="chip bg-emerald-500/15 text-emerald-300">{formatPercent(owned.ownership)}</span>
            {owned.upgrades.map((id) => {
              const Icon = UPGRADE_ICONS[id];
              return <Icon key={id} size={12} className="text-sky-300" />;
            })}
            {pending && (
              <span className="chip bg-amber-400/15 text-amber-300">
                <FileText size={10} /> {formatDuration((owned.paperworkEndsAt - now) / 1000)}
              </span>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className={`num text-sm font-bold ${pending ? 'text-slate-500' : 'text-emerald-400'}`}>
            {pending ? 'Chờ giấy tờ' : `${formatSigned(flow.net)}/giờ`}
          </div>
          <div className="num text-[11px] text-slate-400">{formatMoney(holdingValue(owned), true)}</div>
        </div>
      </button>
    </li>
  );
}

interface PropertyDetailProps {
  owned: OwnedProperty;
  player: PlayerState;
  now: number;
  onClose: () => void;
  onBuyMore: () => void;
  onSpeedUp: () => void;
  onUpgrade: (upgradeId: UpgradeId) => void;
  onSellToBank: (percent: number) => void;
  onListAuction: (percent: number, reserve: number) => void;
}

function PropertyDetail({ owned, player, now, onClose, onBuyMore, onSpeedUp, onUpgrade, onSellToBank, onListAuction }: PropertyDetailProps) {
  const [sellPercent, setSellPercent] = useState(owned.ownership);
  const percent = Math.min(sellPercent, owned.ownership);
  const pending = isPaperworkPending(owned, now);
  const remaining = (owned.paperworkEndsAt - now) / 1000;
  const flow = propertyCashFlow(owned, player.skills, now);
  const shareValue = (propertyValue(owned.poi, owned.upgrades) * percent) / 100;
  const [reserveRatio, setReserveRatio] = useState(1.1);
  const profit = holdingValue(owned) - owned.invested;
  const innovator = SKILL_EFFECTS.rentBonus(player.skills.innovator);

  return (
    <Sheet
      open
      onClose={onClose}
      icon={<CategoryIcon category={owned.poi.category} size="lg" />}
      title={owned.poi.name}
      subtitle={`${CATEGORIES[owned.poi.category].label} · Sở hữu ${formatPercent(owned.ownership)}`}
    >
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Giá trị phần sở hữu" value={formatMoney(holdingValue(owned))} />
        <Stat label="Lãi/Lỗ vốn" value={formatSigned(profit, false)} tone={profit >= 0 ? 'profit' : 'loss'} hint={`Đã đầu tư ${formatMoney(owned.invested, true)}`} />
        <Stat label="Tiền thuê / ngày" value={formatMoney(pending ? 0 : flow.rent)} tone="profit" hint={innovator > 0 ? `Gồm +${Math.round(innovator * 100)}% Nhà cải tiến` : undefined} />
        <Stat label="Bảo trì & thuế / ngày" value={formatMoney(pending ? 0 : flow.maintenance)} tone="loss" />
      </div>

      {pending && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
          <FileText className="text-amber-300" size={22} />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-amber-200">Đang làm giấy tờ</div>
            <div className="num text-xs text-amber-200/70">Còn {formatDuration(remaining)}</div>
          </div>
          <button className="btn-gold py-1.5 text-xs" onClick={onSpeedUp}>
            <Zap size={14} /> {speedupGoldCost(remaining)} 🪙
          </button>
        </div>
      )}

      <section className="space-y-2">
        <h3 className="label">1 · Mua thêm cổ phần</h3>
        <button className="btn-ghost w-full" onClick={onBuyMore} disabled={owned.ownership >= 100}>
          <PlusCircle size={16} /> {owned.ownership >= 100 ? 'Đã sở hữu 100%' : 'Tăng % sở hữu'}
        </button>
      </section>

      <section className="space-y-2">
        <h3 className="label">2 · Nâng cấp bất động sản</h3>
        {UPGRADES.map((upgrade) => {
          const Icon = UPGRADE_ICONS[upgrade.id];
          const installed = owned.upgrades.includes(upgrade.id);
          const cost = upgradeCost(owned, upgrade.id);
          return (
            <div key={upgrade.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-sky-500/15 text-sky-300">
                <Icon size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">
                  {upgrade.name} <span className="text-emerald-400">+{Math.round(upgrade.rentBonus * 100)}%</span>
                </div>
                <div className="truncate text-[11px] text-slate-400">{upgrade.description}</div>
              </div>
              {installed ? (
                <span className="chip bg-emerald-500/15 text-emerald-300">
                  <Check size={12} /> Đã lắp
                </span>
              ) : (
                <button className="btn-primary px-3 py-1.5 text-xs" disabled={cost > player.cash} onClick={() => onUpgrade(upgrade.id)}>
                  {formatMoney(cost, true)}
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
            <span className="num text-xl font-extrabold">{formatPercent(percent)}</span>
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
          <div className="text-[11px] text-slate-400">Giá trị thị trường phần này: {formatMoney(shareValue)}</div>
          <button className="btn-ghost w-full" disabled={pending} onClick={() => onSellToBank(percent)}>
            <Landmark size={16} /> Bán cho Ngân hàng ({Math.round(ECONOMY.bankBuybackRate * 100)}%) · {formatMoney(bankBuybackPrice(owned, percent))}
          </button>
          <div className="space-y-2 rounded-xl bg-violet-500/10 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-violet-200">Giá sàn đấu giá</span>
              <span className="num font-bold text-violet-200">
                {formatMoney(shareValue * reserveRatio)} ({Math.round(reserveRatio * 100)}%)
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
            <p className="text-[11px] text-violet-200/60">Giá sàn càng cao, càng khó tìm người mua AI. Phiên kéo dài 2 phút.</p>
            <button className="btn w-full bg-violet-500 text-white hover:bg-violet-400" disabled={pending} onClick={() => onListAuction(percent, shareValue * reserveRatio)}>
              <Gavel size={16} /> Đưa lên Sàn đấu giá
            </button>
          </div>
        </div>
      </section>
      <p className="flex items-center gap-1 text-[11px] text-slate-500">
        <Building size={12} /> Mua ngày {new Date(owned.acquiredAt).toLocaleDateString('vi-VN')}
      </p>
    </Sheet>
  );
}
