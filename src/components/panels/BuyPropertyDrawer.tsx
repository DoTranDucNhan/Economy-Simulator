import { Clock, FileText, MapPin, TrendingUp, Users, Wrench, Zap } from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES, ECONOMY, TIER_STYLES } from '../../config/balance';
import {
  availablePercent,
  baseRentPerDay,
  marketValue,
  paperworkMs,
  projectedCashFlow,
  realSecondsFor,
  roiDays,
  sharePrice,
  speedupUsdCost,
  usdFee,
} from '../../engine/economy';
import type { OwnedProperty, PlayerState, PropertyPOI } from '../../types/game';
import type { MarketContext } from '../../types/expansion';
import {
  clamp,
  formatDistance,
  formatDuration,
  formatGameDuration,
  formatNumber,
  formatPercent,
  formatUsd,
  formatVnd,
} from '../../utils/format';
import { UsdBillSvg, VndBillSvg } from '../icons/GameSvgs';
import { CategoryIcon } from '../ui/CategoryIcon';
import { Sheet } from '../ui/Sheet';
import { Stat } from '../ui/Stat';

interface BuyPropertyDrawerProps {
  poi: PropertyPOI;
  owned?: OwnedProperty;
  player: PlayerState;
  distance: number | null;
  slotsFull: boolean;
  now: number;
  speed: number;
  ctx: MarketContext;
  onBuy: (percent: number) => void;
  onSpeedUp: (propertyId: string) => void;
  onClose: () => void;
}

const SOURCE_LABELS = { google: 'Google Places', osm: 'OpenStreetMap', sample: 'Địa điểm mẫu' };
const QUICK_PERCENTS = [1, 10, 25, 50];

const floorTenth = (value: number) => Math.floor(value * 10 + 1e-6) / 10;

export function BuyPropertyDrawer(props: BuyPropertyDrawerProps) {
  const { poi, owned, player, distance, slotsFull, now, speed, ctx, onBuy, onSpeedUp, onClose } = props;
  const config = CATEGORIES[poi.category];
  const tierStyle = TIER_STYLES[config.tier];
  const ownership = owned?.ownership ?? 0;
  const available = availablePercent(poi, ownership);
  const pricePerPercent = sharePrice(poi, 1, ctx);
  const cashLimit = floorTenth(player.cash / pricePerPercent);
  const usdLimit = config.usdPerPercent > 0 ? floorTenth(player.usd / config.usdPerPercent) : Number.POSITIVE_INFINITY;
  const maxBuy = Math.min(available, cashLimit, usdLimit);

  const [percent, setPercent] = useState(() => clamp(Math.min(10, maxBuy), ECONOMY.minPurchasePercent, Math.max(maxBuy, 0.1)));
  const safePercent = clamp(percent, ECONOMY.minPurchasePercent, Math.max(maxBuy, ECONOMY.minPurchasePercent));

  const cost = Math.round(sharePrice(poi, safePercent, ctx));
  const usd = usdFee(poi, safePercent);
  const flow = projectedCashFlow(poi, safePercent, owned?.upgrades ?? [], player.skills, ctx);
  const fullRent = baseRentPerDay(poi, ctx);
  const roi = roiDays(cost, flow.net);
  const paperwork = paperworkMs(cost, ctx.cpi);
  const pending = owned && now < owned.paperworkEndsAt;
  const remainingMs = owned ? owned.paperworkEndsAt - now : 0;

  const blockReason =
    available <= 0
      ? 'Đã hết cổ phần để mua.'
      : !owned && slotsFull
        ? 'Danh mục đã đầy – nâng kỹ năng Chủ đất.'
        : maxBuy < ECONOMY.minPurchasePercent
          ? usdLimit < cashLimit
            ? 'Không đủ USD.'
            : 'Không đủ tiền mặt VNĐ.'
          : null;

  return (
    <Sheet
      open
      onClose={onClose}
      icon={<CategoryIcon category={poi.category} size="lg" />}
      title={poi.name}
      subtitle={
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`chip ${tierStyle.bg} ${tierStyle.text}`}>
            Hạng {config.tier} · {tierStyle.label}
          </span>
          <span className="chip bg-white/10 text-slate-200">{config.label}</span>
          {distance !== null && (
            <span className="chip bg-white/5 text-slate-400">
              <MapPin size={10} /> {formatDistance(distance)}
            </span>
          )}
          <span className="chip bg-white/5 text-slate-500">{SOURCE_LABELS[poi.source]}</span>
          {poi.address && <span className="w-full truncate pt-0.5 text-slate-500">{poi.address}</span>}
        </div>
      }
      footer={
        <button className="btn-primary w-full py-3 text-base" disabled={Boolean(blockReason)} onClick={() => onBuy(safePercent)}>
          {blockReason ?? `Mua ${formatPercent(safePercent)} cổ phần • ${formatVnd(cost, true)}${usd ? ` + ${formatUsd(usd, true)}` : ''}`}
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Giá trị 100%" icon={<VndBillSvg size={14} />} value={formatVnd(marketValue(poi, ctx), true)} hint={`${formatVnd(pricePerPercent, true)} / 1%`} />
        <Stat label="Khách / ngày" icon={<Users size={11} />} value={formatNumber(poi.footTraffic)} hint="Lượt khách dự kiến" />
        <Stat label="Tiền thuê / ngày" icon={<TrendingUp size={11} />} value={formatVnd(fullRent, true)} tone="profit" hint="Với 100% cổ phần" />
        <Stat
          label="Bảo trì / ngày"
          icon={<Wrench size={11} />}
          value={formatVnd(fullRent * ECONOMY.maintenanceRate, true)}
          tone="loss"
          hint="Trước giảm trừ Kế toán"
        />
      </div>
      <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
        <Clock size={11} /> Giá đã gồm lạm phát (CPI {ctx.cpi.toFixed(3)}) · 1 ngày game = 6 phút thực ở 1x
      </p>

      <OwnershipBar player={ownership} ai={poi.aiOwnedPercent} />

      {pending && owned && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
          <FileText className="text-amber-300" size={22} />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-amber-200">Đang làm giấy tờ</div>
            <div className="num text-xs text-amber-200/70">
              Còn {formatGameDuration(remainingMs)} (~{formatDuration(realSecondsFor(remainingMs, speed))})
            </div>
          </div>
          <button className="btn-gold py-1.5 text-xs" onClick={() => onSpeedUp(owned.poi.id)}>
            <Zap size={14} /> Hoàn tất • {formatUsd(speedupUsdCost(remainingMs), true)}
          </button>
        </div>
      )}

      {available > 0 && maxBuy >= ECONOMY.minPurchasePercent && (
        <div className="card space-y-3 p-4">
          <div className="flex items-end justify-between">
            <span className="label">Cổ phần muốn mua</span>
            <span className="num text-2xl text-emerald-400">{formatPercent(safePercent)}</span>
          </div>
          <input
            type="range"
            className="range"
            min={ECONOMY.minPurchasePercent}
            max={Math.max(maxBuy, ECONOMY.minPurchasePercent)}
            step={0.1}
            value={safePercent}
            onChange={(event) => setPercent(Number(event.target.value))}
          />
          <div className="flex gap-1.5">
            {QUICK_PERCENTS.filter((value) => value < maxBuy).map((value) => (
              <button key={value} className="btn-ghost flex-1 px-0 py-1 text-xs" onClick={() => setPercent(value)}>
                {value}%
              </button>
            ))}
            <button className="btn-ghost flex-1 px-0 py-1 text-xs text-emerald-300" onClick={() => setPercent(maxBuy)}>
              MAX {formatPercent(maxBuy)}
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            Còn lại {formatPercent(available)} · Tối đa theo ngân sách {formatPercent(Math.min(cashLimit, available))}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Tổng tiền"
          icon={<VndBillSvg size={14} />}
          value={formatVnd(cost, true)}
          hint={usd ? `+ ${formatUsd(usd, true)} phí địa danh` : 'Thanh toán VNĐ'}
        />
        <Stat
          label="Lãi ròng / ngày"
          icon={<TrendingUp size={11} />}
          value={formatVnd(flow.net, true)}
          tone="profit"
          hint={`Thuê ${formatVnd(flow.rent, true)} − phí ${formatVnd(flow.maintenance, true)}`}
        />
        <Stat
          label="Hoàn vốn (ROI)"
          icon={<Clock size={11} />}
          value={Number.isFinite(roi) ? `~${roi.toFixed(1)} ngày` : '—'}
          hint={Number.isFinite(roi) ? `≈ ${formatDuration(realSecondsFor(roi * 86_400_000, 1))} thực ở 1x` : ''}
        />
        <Stat
          label="Thủ tục giấy tờ"
          icon={usd ? <UsdBillSvg size={14} /> : <FileText size={11} />}
          value={formatGameDuration(paperwork)}
          hint={`≈ ${formatDuration(realSecondsFor(paperwork, 1))} thực ở 1x`}
        />
      </div>
    </Sheet>
  );
}

function OwnershipBar({ player, ai }: { player: number; ai: number }) {
  const free = Math.max(0, 100 - player - ai);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
        <div className="bg-emerald-400" style={{ width: `${player}%` }} />
        <div className="bg-violet-500/80" style={{ width: `${ai}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px]">
        <span className="flex items-center gap-1 text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" /> Bạn {formatPercent(player)}
        </span>
        <span className="flex items-center gap-1 text-violet-300">
          <span className="h-2 w-2 rounded-full bg-violet-500" /> Nhà đầu tư AI {formatPercent(ai)}
        </span>
        <span className="flex items-center gap-1 text-slate-400">
          <span className="h-2 w-2 rounded-full bg-slate-500" /> Còn lại {formatPercent(free)}
        </span>
      </div>
    </div>
  );
}
