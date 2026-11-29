import {
  ArrowLeftRight,
  Building,
  Cake,
  ChartCandlestick,
  GraduationCap,
  Heart,
  Landmark,
  Megaphone,
  Receipt,
  Stamp,
  Coins,
  Download,
  FileText,
  Gavel,
  Handshake,
  Map as MapIcon,
  MoveRight,
  Percent,
  RotateCcw,
  Settings,
  ShoppingCart,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { CATEGORIES } from '../../config/balance';
import { propertyCashFlow } from '../../engine/economy';
import { rateChange } from '../../engine/macroEconomy';
import type { CashFlow, GameState, PoiCategory, PoiProvider, TransactionKind } from '../../types/game';
import type { MarketContext } from '../../types/expansion';
import { formatGameDateTime, formatPercent, formatUsdSigned, formatVnd, formatVndSigned } from '../../utils/format';
import { RentVaultSvg, UsdBillSvg, VndBillSvg } from '../icons/GameSvgs';
import { Dialog } from '../ui/Dialog';
import { IconBadge, KpiCard, type KpiTone } from '../ui/KpiCard';
import { Sparkline } from '../ui/Sparkline';
import { ProgressBar } from '../ui/Stat';

interface FinancePanelProps {
  state: GameState;
  cashFlow: CashFlow;
  netWorth: number;
  ctx: MarketContext;
  poiProvider: PoiProvider;
  poiNote: string;
  onOpenExchange: () => void;
  onToggleSound: (value: boolean) => void;
  onExport: () => void;
  onImport: (text: string) => void;
  onReset: () => void;
}

type HistoryFilter = 'all' | 'income' | 'expense';

const KIND_UI: Record<TransactionKind, { label: string; icon: LucideIcon; tone: KpiTone; media?: ReactNode }> = {
  buy: { label: 'Mua', icon: ShoppingCart, tone: 'sky' },
  sell: { label: 'Bán', icon: Building, tone: 'emerald' },
  rent: { label: 'Tiền thuê', icon: Coins, tone: 'cyan', media: <RentVaultSvg size={24} /> },
  upgrade: { label: 'Nâng cấp', icon: Wrench, tone: 'blue' },
  skill: { label: 'Kỹ năng', icon: Sparkles, tone: 'violet' },
  move: { label: 'Di chuyển', icon: MoveRight, tone: 'slate' },
  auction: { label: 'Đấu giá', icon: Gavel, tone: 'purple' },
  offer: { label: 'Đề nghị', icon: Handshake, tone: 'emerald' },
  paperwork: { label: 'Giấy tờ', icon: FileText, tone: 'amber' },
  levelup: { label: 'Lên cấp', icon: Star, tone: 'violet' },
  exchange: { label: 'Ngoại tệ', icon: ArrowLeftRight, tone: 'amber', media: <UsdBillSvg size={26} /> },
  birthday: { label: 'Sinh nhật', icon: Cake, tone: 'rose' },
  bank: { label: 'Ngân hàng', icon: Landmark, tone: 'blue' },
  stock: { label: 'Chứng khoán', icon: ChartCandlestick, tone: 'emerald' },
  tax: { label: 'Thuế', icon: Receipt, tone: 'orange' },
  visa: { label: 'Visa', icon: Stamp, tone: 'violet' },
  corporation: { label: 'Tập đoàn', icon: Building, tone: 'amber' },
  education: { label: 'Giáo dục', icon: GraduationCap, tone: 'sky' },
  family: { label: 'Gia đình', icon: Heart, tone: 'rose' },
  social: { label: 'Xã hội', icon: Megaphone, tone: 'purple' },
  system: { label: 'Hệ thống', icon: Settings, tone: 'slate' },
};

export function FinancePanel(props: FinancePanelProps) {
  const { state, cashFlow, netWorth } = props;
  const { macro, stats } = state;
  const now = state.clock.gameTime;
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const change = rateChange(macro);

  const byCategory = useMemo(() => {
    const totals = new Map<PoiCategory, number>();
    for (const owned of Object.values(state.properties)) {
      const net = propertyCashFlow(owned, state.player.skills, now, props.ctx).net;
      totals.set(owned.poi.category, (totals.get(owned.poi.category) ?? 0) + net);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [state.properties, state.player.skills, now, props.ctx]);
  const maxCategory = Math.max(1, ...byCategory.map(([, value]) => value));

  const history = state.transactions.filter((tx) =>
    filter === 'all' ? true : filter === 'income' ? tx.cash > 0 || tx.usd > 0 : tx.cash < 0 || tx.usd < 0,
  );
  const keptRatio = cashFlow.rent > 0 ? cashFlow.net / cashFlow.rent : 0;

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) props.onImport(await file.text());
    event.target.value = '';
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      {/* Khối 1: Kinh tế vĩ mô */}
      <section className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-slate-900/90 p-4 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <UsdBillSvg size={34} />
              <span className="label">Tỉ giá USD/VNĐ</span>
            </div>
            <button className="btn-gold px-3 py-1.5 text-xs" onClick={props.onOpenExchange}>
              <ArrowLeftRight size={13} /> Giao dịch
            </button>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="num text-2xl text-amber-200">{formatVnd(macro.usdRate)}</div>
              <div className={`mt-1 flex items-center gap-1 text-xs font-semibold ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {change >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {change >= 0 ? '+' : ''}
                {formatPercent(change * 100, 2)} hôm nay
              </div>
            </div>
            <Sparkline values={macro.rateHistory} width={140} height={46} />
          </div>
        </div>

        <div className="rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-500/15 to-slate-900/90 p-4 shadow-xl">
          <div className="flex items-center gap-2">
            <IconBadge icon={Percent} tone="rose" />
            <span className="label">Lạm phát & CPI</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <div className="num text-2xl text-rose-300">{formatPercent(macro.inflationRate * 100, 2)}</div>
              <div className="text-xs text-slate-400">mỗi năm (3,0% - 5,5%)</div>
            </div>
            <div>
              <div className="num text-2xl text-slate-100">{macro.cpi.toFixed(4)}</div>
              <div className="text-xs text-slate-400">Chỉ số CPI (gốc 1,00)</div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            Sức mua của 1 Tỷ ₫ hôm nay chỉ còn bằng {formatVnd(1e9 / macro.cpi, true)} lúc khởi nghiệp. BĐS & tiền thuê tăng theo CPI.
          </p>
        </div>
      </section>

      {/* Khối 2: Dòng tiền */}
      <section className="card space-y-3 p-4">
        <h2 className="font-bold">Báo cáo dòng tiền mỗi ngày game</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard tone="emerald" icon={TrendingUp} iconNode={<RentVaultSvg size={22} />} label="Tiền thuê" value={`+${formatVnd(cashFlow.rent, true)}`} hint="/ngày" />
          <KpiCard tone="rose" icon={Wrench} label="Bảo trì & thuế" value={`-${formatVnd(cashFlow.maintenance, true)}`} hint="/ngày" />
          <KpiCard tone="cyan" icon={Coins} iconNode={<VndBillSvg size={26} />} label="Lợi nhuận ròng" value={formatVndSigned(cashFlow.net)} hint="/ngày" />
          <KpiCard tone="blue" icon={Wallet} label="Tài sản ròng" value={formatVnd(netWorth, true)} hint={`Tiền mặt ${formatVnd(state.player.cash, true)}`} />
        </div>
        <div>
          <div className="flex h-3 overflow-hidden rounded-full bg-slate-800">
            <div className="bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width: `${keptRatio * 100}%` }} />
            <div className="bg-gradient-to-r from-rose-500 to-pink-500" style={{ width: `${cashFlow.rent > 0 ? (1 - keptRatio) * 100 : 0}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px]">
            <span className="num text-emerald-300">Giữ lại {Math.round(keptRatio * 100)}%</span>
            <span className="num text-rose-300">Chi phí {cashFlow.rent > 0 ? Math.round((1 - keptRatio) * 100) : 0}%</span>
          </div>
        </div>
      </section>

      {/* Khối 3: Thống kê trọn đời & lợi nhuận theo loại hình */}
      <section className="grid gap-3 lg:grid-cols-2">
        <div className="card space-y-3 p-4">
          <h2 className="font-bold">Thống kê trọn đời</h2>
          <div className="grid grid-cols-2 gap-2">
            <StatLine label="Tổng tiền thuê" value={formatVnd(stats.totalRent, true)} className="text-emerald-300" />
            <StatLine label="Tổng bảo trì" value={formatVnd(stats.totalMaintenance, true)} className="text-rose-300" />
            <StatLine label="Tổng đầu tư" value={formatVnd(stats.totalInvested, true)} />
            <StatLine label="Chi nâng cấp" value={formatVnd(stats.totalUpgrades, true)} />
            <StatLine label="Doanh thu bán" value={formatVnd(stats.totalSales, true)} className="text-emerald-300" />
            <StatLine label="Đấu giá / Deal" value={`${stats.auctionsWon} / ${stats.offersAccepted}`} className="text-amber-300" icon={Trophy} />
          </div>
        </div>
        <div className="card space-y-3 p-4">
          <h2 className="font-bold">Lợi nhuận theo loại hình</h2>
          {byCategory.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Chưa có bất động sản sinh lời.</p>}
          {byCategory.map(([category, value]) => (
            <div key={category}>
              <div className="mb-1 flex justify-between text-xs">
                <span>{CATEGORIES[category].label}</span>
                <span className="num text-emerald-300">{formatVndSigned(value)}/ngày</span>
              </div>
              <ProgressBar value={value} max={maxCategory} className="h-2" barClassName="bg-gradient-to-r from-emerald-500 to-cyan-400" />
            </div>
          ))}
        </div>
      </section>

      {/* Khối 4: Lịch sử giao dịch */}
      <section className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">Lịch sử giao dịch</h2>
          <div className="flex gap-1 rounded-xl bg-slate-950/60 p-1">
            {(['all', 'income', 'expense'] as HistoryFilter[]).map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${filter === item ? 'bg-slate-100 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {item === 'all' ? 'Tất cả' : item === 'income' ? 'Thu' : 'Chi'}
              </button>
            ))}
          </div>
        </div>
        <ul className="max-h-[28rem] divide-y divide-slate-800/80 overflow-y-auto">
          {history.length === 0 && <li className="py-6 text-center text-sm text-slate-500">Chưa có giao dịch.</li>}
          {history.map((tx) => {
            const ui = KIND_UI[tx.kind];
            return (
              <li key={tx.id} className="flex items-center gap-3 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-800/70">
                  {ui.media ?? <IconBadge icon={ui.icon} tone={ui.tone} size="sm" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{tx.label}</div>
                  <div className="text-[10px] text-slate-500">
                    {ui.label} · <span className="num font-medium">{formatGameDateTime(tx.time)}</span>
                  </div>
                </div>
                <div className="num w-36 shrink-0 space-y-0.5 text-right text-sm">
                  {tx.cash !== 0 && (
                    <div className={`flex items-center justify-end gap-1 ${tx.cash > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatVndSigned(tx.cash)} <VndBillSvg size={16} />
                    </div>
                  )}
                  {tx.usd !== 0 && (
                    <div className="flex items-center justify-end gap-1 text-amber-300">
                      {formatUsdSigned(tx.usd)} <UsdBillSvg size={16} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Khối 5: Cài đặt & dữ liệu */}
      <section className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 font-bold">
          <Settings size={16} className="text-slate-400" /> Cài đặt & Dữ liệu
        </h2>
        <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/40 p-3 text-xs text-slate-400">
          <MapIcon size={16} className="shrink-0 text-emerald-400" />
          <span>
            Bản đồ: <b className="text-slate-200">Ảnh Google Maps · TP.HCM</b> · Dữ liệu địa điểm:{' '}
            <b className="text-slate-200">{props.poiProvider === 'google' ? 'Google Places' : 'OpenStreetMap'}</b>
            {props.poiNote && ` · ${props.poiNote}`}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button className="btn-ghost" onClick={() => props.onToggleSound(!state.settings.sound)}>
            {state.settings.sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {state.settings.sound ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
          </button>
          <button className="btn-ghost" onClick={props.onExport}>
            <Download size={16} /> Xuất Save
          </button>
          <button className="btn-ghost" onClick={() => fileInput.current?.click()}>
            <Upload size={16} /> Nhập Save
          </button>
          <button className="btn-danger" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={16} /> Chơi lại
          </button>
        </div>
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        <p className="text-[11px] text-slate-500">Game tự động lưu vào trình duyệt mỗi 5 giây.</p>
      </section>

      <Dialog
        open={confirmReset}
        icon={<RotateCcw className="text-rose-400" />}
        title="Xoá toàn bộ tiến trình?"
        confirmLabel="Xoá & chơi lại"
        tone="danger"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          props.onReset();
          setConfirmReset(false);
        }}
      >
        Toàn bộ hồ sơ, tiền, bất động sản, kỹ năng sẽ bị xoá và bạn quay về màn hình tạo nhân vật. Hãy xuất Save trước nếu muốn giữ lại.
      </Dialog>
    </div>
  );
}

function StatLine({ label, value, className = 'text-slate-100', icon: Icon }: { label: string; value: string; className?: string; icon?: LucideIcon }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3">
      <div className="label flex items-center gap-1">
        {Icon && <Icon size={11} />}
        {label}
      </div>
      <div className={`num mt-1 truncate text-sm ${className}`}>{value}</div>
    </div>
  );
}
