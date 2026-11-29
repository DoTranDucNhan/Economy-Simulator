import { Download, Map as MapIcon, RotateCcw, Upload, Volume2, VolumeX } from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { CATEGORIES } from '../../config/balance';
import { propertyCashFlow } from '../../engine/economy';
import type { CashFlow, GameState, PoiCategory, PoiProvider, TransactionKind } from '../../types/game';
import { formatMoney, formatSigned, formatTime } from '../../utils/format';
import { Dialog } from '../ui/Dialog';
import { ProgressBar, Stat } from '../ui/Stat';

interface FinancePanelProps {
  state: GameState;
  cashFlow: CashFlow;
  netWorth: number;
  now: number;
  poiProvider: PoiProvider;
  poiNote: string;
  onToggleSound: (value: boolean) => void;
  onExport: () => void;
  onImport: (text: string) => void;
  onReset: () => void;
}

type HistoryFilter = 'all' | 'income' | 'expense';

const KIND_LABELS: Record<TransactionKind, string> = {
  buy: 'Mua',
  sell: 'Bán',
  rent: 'Tiền thuê',
  upgrade: 'Nâng cấp',
  skill: 'Kỹ năng',
  move: 'Di chuyển',
  auction: 'Đấu giá',
  offer: 'Đề nghị',
  paperwork: 'Giấy tờ',
  levelup: 'Lên cấp',
  system: 'Hệ thống',
};

export function FinancePanel(props: FinancePanelProps) {
  const { state, cashFlow, netWorth, now } = props;
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const byCategory = useMemo(() => {
    const totals = new Map<PoiCategory, number>();
    for (const owned of Object.values(state.properties)) {
      const net = propertyCashFlow(owned, state.player.skills, now).net;
      totals.set(owned.poi.category, (totals.get(owned.poi.category) ?? 0) + net);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [state.properties, state.player.skills, now]);
  const maxCategory = Math.max(1, ...byCategory.map(([, value]) => value));

  const history = state.transactions.filter((tx) =>
    filter === 'all' ? true : filter === 'income' ? tx.cash > 0 || tx.gold > 0 : tx.cash < 0 || tx.gold < 0,
  );

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) props.onImport(await file.text());
    event.target.value = '';
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <section className="card space-y-3 p-4">
        <h2 className="font-bold">Báo cáo dòng tiền (mỗi giờ thực = 1 ngày kinh doanh)</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Tiền thuê" value={`+${formatMoney(cashFlow.rent, true)}`} tone="profit" hint="/giờ" />
          <Stat label="Bảo trì & thuế" value={`-${formatMoney(cashFlow.maintenance, true)}`} tone="loss" hint="/giờ" />
          <Stat label="Lợi nhuận ròng" value={formatSigned(cashFlow.net)} tone={cashFlow.net >= 0 ? 'profit' : 'loss'} hint="/giờ" />
          <Stat label="Tài sản ròng" value={formatMoney(netWorth, true)} hint={`Tiền mặt ${formatMoney(state.player.cash, true)}`} />
        </div>
        {cashFlow.rent > 0 && (
          <div>
            <div className="flex h-3 overflow-hidden rounded-full">
              <div className="bg-emerald-500" style={{ width: `${(cashFlow.net / cashFlow.rent) * 100}%` }} />
              <div className="bg-rose-500" style={{ width: `${(cashFlow.maintenance / cashFlow.rent) * 100}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span className="text-emerald-300">Giữ lại {Math.round((cashFlow.net / cashFlow.rent) * 100)}%</span>
              <span className="text-rose-300">Chi phí {Math.round((cashFlow.maintenance / cashFlow.rent) * 100)}%</span>
            </div>
          </div>
        )}
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-bold">Thống kê trọn đời</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat label="Tổng tiền thuê" value={formatMoney(state.stats.totalRent, true)} tone="profit" />
          <Stat label="Tổng bảo trì" value={formatMoney(state.stats.totalMaintenance, true)} tone="loss" />
          <Stat label="Tổng đầu tư" value={formatMoney(state.stats.totalInvested, true)} />
          <Stat label="Chi nâng cấp" value={formatMoney(state.stats.totalUpgrades, true)} />
          <Stat label="Doanh thu bán" value={formatMoney(state.stats.totalSales, true)} tone="profit" />
          <Stat label="Thắng đấu giá / Deal" value={`${state.stats.auctionsWon} / ${state.stats.offersAccepted}`} tone="gold" />
        </div>
      </section>

      {byCategory.length > 0 && (
        <section className="card space-y-3 p-4">
          <h2 className="font-bold">Lợi nhuận theo loại hình</h2>
          {byCategory.map(([category, value]) => (
            <div key={category}>
              <div className="mb-1 flex justify-between text-xs">
                <span>{CATEGORIES[category].label}</span>
                <span className="num font-semibold text-emerald-300">{formatSigned(value)}/giờ</span>
              </div>
              <ProgressBar value={value} max={maxCategory} className="h-2" />
            </div>
          ))}
        </section>
      )}

      <section className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">Lịch sử giao dịch</h2>
          <div className="flex gap-1">
            {(['all', 'income', 'expense'] as HistoryFilter[]).map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`chip px-2.5 py-1 ${filter === item ? 'bg-emerald-500 text-ink-950' : 'bg-white/5 text-slate-300'}`}
              >
                {item === 'all' ? 'Tất cả' : item === 'income' ? 'Thu' : 'Chi'}
              </button>
            ))}
          </div>
        </div>
        <ul className="max-h-96 divide-y divide-white/5 overflow-y-auto">
          {history.length === 0 && <li className="py-6 text-center text-sm text-slate-500">Chưa có giao dịch.</li>}
          {history.map((tx) => (
            <li key={tx.id} className="flex items-center gap-3 py-2">
              <span className="chip w-20 shrink-0 justify-center bg-white/5 text-slate-300">{KIND_LABELS[tx.kind]}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm">{tx.label}</div>
                <div className="text-[10px] text-slate-500">{formatTime(tx.time)}</div>
              </div>
              <div className="num text-right text-sm font-semibold">
                {tx.cash !== 0 && <div className={tx.cash > 0 ? 'text-emerald-400' : 'text-rose-400'}>{formatSigned(tx.cash, false)}</div>}
                {tx.gold !== 0 && (
                  <div className="text-amber-300">
                    {tx.gold > 0 ? '+' : ''}
                    {tx.gold} 🪙
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-bold">Cài đặt & Dữ liệu</h2>
        <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] p-3 text-xs text-slate-400">
          <MapIcon size={16} className="text-emerald-400" />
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
        Toàn bộ tiền, bất động sản, kỹ năng sẽ bị xoá. Hãy xuất Save trước nếu muốn giữ lại.
      </Dialog>
    </div>
  );
}
