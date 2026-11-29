import { ArrowDownUp, TrendingDown, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { EXCHANGE } from '../../config/balance';
import { quoteBuyUsd, quoteSellUsd, rateChange } from '../../engine/macroEconomy';
import type { MacroState, PlayerState } from '../../types/game';
import { formatNumber, formatPercent, formatUsd, formatVnd } from '../../utils/format';
import { UsdBillSvg, VndBillSvg } from '../icons/GameSvgs';
import { Modal } from '../ui/Modal';
import { Sparkline } from '../ui/Sparkline';

interface ExchangeModalProps {
  macro: MacroState;
  player: PlayerState;
  onBuyUsd: (vnd: number) => void;
  onSellUsd: (usd: number) => void;
  onClose: () => void;
}

type Mode = 'buy' | 'sell';

/** VNĐ chỉ nhận số nguyên (hiển thị có dấu chấm), USD cho phép 2 chữ số thập phân. */
function sanitizeAmount(raw: string, mode: Mode): string {
  if (mode === 'buy') return raw.replace(/\D/g, '');
  const [whole, ...rest] = raw.replace(/,/g, '.').replace(/[^\d.]/g, '').split('.');
  return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
}
const QUICK = [0.25, 0.5, 1];

export function ExchangeModal({ macro, player, onBuyUsd, onSellUsd, onClose }: ExchangeModalProps) {
  const [mode, setMode] = useState<Mode>('buy');
  const [amount, setAmount] = useState('');
  const change = rateChange(macro);
  const balance = mode === 'buy' ? player.cash : player.usd;
  const value = Number(amount) || 0;
  const receive = mode === 'buy' ? quoteBuyUsd(value, macro.usdRate) : quoteSellUsd(value, macro.usdRate);
  const fee = mode === 'buy' ? (value / macro.usdRate) * EXCHANGE.feeRate : value * macro.usdRate * EXCHANGE.feeRate;
  const invalid = value <= 0 || value > balance + 1e-9;

  const setQuick = (ratio: number) => {
    const raw = balance * ratio;
    setAmount(mode === 'buy' ? String(Math.floor(raw)) : (Math.floor(raw * 100) / 100).toString());
  };

  const submit = () => {
    if (mode === 'buy') onBuyUsd(value);
    else onSellUsd(value);
    setAmount('');
  };

  return (
    <Modal title="Quy đổi ngoại tệ" icon={<UsdBillSvg size={34} />} onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-slate-900 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="label">Tỉ giá USD/VNĐ hôm nay</span>
              <div className="num mt-1 text-2xl text-amber-200">{formatVnd(macro.usdRate)}</div>
              <div className={`mt-1 flex items-center gap-1 text-xs font-semibold ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {change >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {change >= 0 ? '+' : ''}
                {formatPercent(change * 100, 2)} so với hôm qua
              </div>
            </div>
            <div className="text-right">
              <Sparkline values={macro.rateHistory} width={130} height={44} />
              <div className="text-[10px] text-slate-500">7 ngày gần nhất</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/60 p-1">
          {(['buy', 'sell'] as Mode[]).map((item) => (
            <button
              key={item}
              onClick={() => {
                setMode(item);
                setAmount('');
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${mode === item ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <span className="flex items-center justify-center gap-2">
                {item === 'buy' ? <VndBillSvg size={20} /> : <UsdBillSvg size={20} />}
                {item === 'buy' ? 'Mua USD' : 'Bán USD'}
              </span>
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs text-slate-400">
            <span>{mode === 'buy' ? 'Số VNĐ muốn đổi' : 'Số USD muốn bán'}</span>
            <span className="num">Số dư: {mode === 'buy' ? formatVnd(player.cash, true) : formatUsd(player.usd, true)}</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-950/60 px-3">
            {mode === 'buy' ? <VndBillSvg size={26} /> : <UsdBillSvg size={26} />}
            <input
              inputMode="decimal"
              value={mode === 'buy' && amount ? formatNumber(Number(amount)) : amount}
              onChange={(event) => setAmount(sanitizeAmount(event.target.value, mode))}
              placeholder="0"
              className="num min-w-0 flex-1 bg-transparent py-3 text-lg outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUICK.map((ratio) => (
              <button key={ratio} className="btn-ghost py-1.5 text-xs" onClick={() => setQuick(ratio)}>
                {ratio * 100}%
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center text-slate-500">
          <ArrowDownUp size={18} />
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3 text-sm">
          <div className="flex justify-between">
            <span className="flex items-center gap-2 text-slate-400">
              {mode === 'buy' ? <UsdBillSvg size={20} /> : <VndBillSvg size={20} />} Bạn nhận được
            </span>
            <span className="num text-emerald-300">{mode === 'buy' ? formatUsd(Math.floor(receive * 100) / 100, true) : formatVnd(receive)}</span>
          </div>
          <div className="mt-1 flex justify-between text-xs">
            <span className="text-slate-500">Phí ngân hàng {formatPercent(EXCHANGE.feeRate * 100)}</span>
            <span className="num text-rose-300">{mode === 'buy' ? formatUsd(fee, true) : formatVnd(fee)}</span>
          </div>
        </div>

        <button className="btn-gold w-full py-3" disabled={invalid} onClick={submit}>
          {value > balance ? 'Vượt quá số dư' : mode === 'buy' ? 'Xác nhận mua USD' : 'Xác nhận bán USD'}
        </button>
        <p className="text-center text-[11px] text-slate-500">
          USD giữ giá khi VNĐ mất sức mua vì lạm phát ({formatPercent(macro.inflationRate * 100)}/năm). Tỉ giá cập nhật mỗi ngày game.
        </p>
      </div>
    </Modal>
  );
}
