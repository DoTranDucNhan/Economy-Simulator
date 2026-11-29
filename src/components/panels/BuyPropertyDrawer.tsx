import { Clock, Coins, FileText, MapPin, Users, Wrench, Zap } from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES, ECONOMY, TIER_LABELS } from '../../config/balance';
import {
  availablePercent,
  baseRentPerCycle,
  goldFee,
  paperworkSeconds,
  projectedCashFlow,
  roiCycles,
  sharePrice,
  speedupGoldCost,
} from '../../engine/economy';
import type { OwnedProperty, PlayerState, PropertyPOI } from '../../types/game';
import { clamp, formatDistance, formatDuration, formatMoney, formatNumber, formatPercent } from '../../utils/format';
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
  onBuy: (percent: number) => void;
  onSpeedUp: (propertyId: string) => void;
  onClose: () => void;
}

const SOURCE_LABELS = { google: 'Google Maps', osm: 'OpenStreetMap', sample: 'Địa điểm mẫu' };
const QUICK_PERCENTS = [1, 10, 25, 50];

const floorTenth = (value: number) => Math.floor(value * 10 + 1e-6) / 10;

export function BuyPropertyDrawer({ poi, owned, player, distance, slotsFull, now, onBuy, onSpeedUp, onClose }: BuyPropertyDrawerProps) {
  const config = CATEGORIES[poi.category];
  const ownership = owned?.ownership ?? 0;
  const available = availablePercent(poi, ownership);
  const pricePerPercent = sharePrice(poi, 1);
  const goldPerPercent = config.goldPerPercent;
  const cashLimit = floorTenth(player.cash / pricePerPercent);
  const goldLimit = goldPerPercent > 0 ? floorTenth(player.gold / goldPerPercent) : Number.POSITIVE_INFINITY;
  const maxBuy = Math.min(available, cashLimit, goldLimit);

  const [percent, setPercent] = useState(() => clamp(Math.min(10, maxBuy), ECONOMY.minPurchasePercent, Math.max(maxBuy, 0.1)));
  const safePercent = clamp(percent, ECONOMY.minPurchasePercent, Math.max(maxBuy, ECONOMY.minPurchasePercent));

  const cost = Math.round(sharePrice(poi, safePercent));
  const gold = goldFee(poi, safePercent);
  const flow = projectedCashFlow(poi, safePercent, owned?.upgrades ?? [], player.skills);
  const fullRent = baseRentPerCycle(poi);
  const roi = roiCycles(cost, flow.net);
  const pending = owned && now < owned.paperworkEndsAt;
  const remainingSec = owned ? (owned.paperworkEndsAt - now) / 1000 : 0;

  const blockReason =
    available <= 0
      ? 'Đã hết cổ phần để mua.'
      : !owned && slotsFull
        ? 'Danh mục đã đầy – nâng kỹ năng Chủ đất.'
        : maxBuy < ECONOMY.minPurchasePercent
          ? goldLimit < cashLimit
            ? 'Không đủ Xu vàng.'
            : 'Không đủ tiền mặt.'
          : null;

  return (
    <Sheet
      open
      onClose={onClose}
      icon={<CategoryIcon category={poi.category} size="lg" />}
      title={poi.name}
      subtitle={
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="chip bg-white/10 text-slate-200">{config.label}</span>
          <span className="chip bg-white/5 text-slate-400">Hạng {config.tier} · {TIER_LABELS[config.tier]}</span>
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
          {blockReason ?? `Mua ${formatPercent(safePercent)} cổ phần · ${formatMoney(cost)}${gold ? ` + ${gold} 🪙` : ''}`}
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Giá trị 100%" value={formatMoney(poi.baseValue)} hint={`${formatMoney(pricePerPercent)} / 1%`} />
        <Stat label="Khách / ngày" icon={<Users size={11} />} value={formatNumber(poi.footTraffic)} hint="Lượt khách dự kiến" />
        <Stat label="Tiền thuê / ngày" value={formatMoney(fullRent)} tone="profit" hint="Với 100% cổ phần" />
        <Stat
          label="Bảo trì / ngày"
          icon={<Wrench size={11} />}
          value={formatMoney(fullRent * ECONOMY.maintenanceRate)}
          tone="loss"
          hint="Trước giảm trừ Kế toán"
        />
      </div>
      <p className="text-center text-[11px] text-slate-500">⏱ 1 ngày kinh doanh = 1 giờ thực tế</p>

      <OwnershipBar player={ownership} ai={poi.aiOwnedPercent} />

      {pending && owned && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
          <FileText className="text-amber-300" size={22} />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-amber-200">Đang làm giấy tờ</div>
            <div className="num text-xs text-amber-200/70">Còn {formatDuration(remainingSec)}</div>
          </div>
          <button className="btn-gold py-1.5 text-xs" onClick={() => onSpeedUp(owned.poi.id)}>
            <Zap size={14} /> Hoàn tất · {speedupGoldCost(remainingSec)} 🪙
          </button>
        </div>
      )}

      {available > 0 && maxBuy >= ECONOMY.minPurchasePercent && (
        <div className="card space-y-3 p-4">
          <div className="flex items-end justify-between">
            <span className="label">Cổ phần muốn mua</span>
            <span className="num text-2xl font-extrabold text-emerald-400">{formatPercent(safePercent)}</span>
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
        <Stat label="Tổng tiền" value={formatMoney(cost)} hint={gold ? `+ ${gold} 🪙 phí địa danh` : 'Thanh toán tiền mặt'} icon={<Coins size={11} />} />
        <Stat label="Lãi ròng / ngày" value={formatMoney(flow.net)} tone="profit" hint={`Thuê ${formatMoney(flow.rent)} − phí ${formatMoney(flow.maintenance)}`} />
        <Stat
          label="Hoàn vốn (ROI)"
          icon={<Clock size={11} />}
          value={Number.isFinite(roi) ? `~${roi.toFixed(1)} giờ` : '—'}
          hint={Number.isFinite(roi) ? `≈ ${formatDuration(roi * 3600)} thực tế` : ''}
        />
        <Stat label="Thủ tục giấy tờ" icon={<FileText size={11} />} value={`${paperworkSeconds(cost)} giây`} hint="Trước khi sinh tiền thuê" />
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
        <span className="text-emerald-300">● Bạn {formatPercent(player)}</span>
        <span className="text-violet-300">● Nhà đầu tư AI {formatPercent(ai)}</span>
        <span className="text-slate-400">● Còn lại {formatPercent(free)}</span>
      </div>
    </div>
  );
}
