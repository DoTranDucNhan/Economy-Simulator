import { ArrowDownRight, ArrowUpRight, ChartCandlestick, Minus, Newspaper, Plus, Wallet } from 'lucide-react';
import { useState } from 'react';
import { STOCK_RULES, STOCKS, type StockConfig } from '../../../config/expansionData';
import { hasCourse, investBonus, stockSignal } from '../../../engine/expansionEngine';
import type { StockId } from '../../../types/expansion';
import type { GameState } from '../../../types/game';
import { formatPercent, formatVnd, formatVndSigned } from '../../../utils/format';
import { KpiCard } from '../../ui/KpiCard';
import { Sparkline } from '../../ui/Sparkline';

interface StocksPanelProps {
  state: GameState;
  onBuy: (id: StockId, lots: number) => void;
  onSell: (id: StockId, shares: number) => void;
}

export function StocksPanel({ state, onBuy, onSell }: StocksPanelProps) {
  const { quotes, holdings, realizedGains, dividendsReceived } = state.expansion.stocks;
  const analyst = hasCourse(state, 'finance');
  const portfolio = Object.entries(holdings).reduce(
    (total, [id, holding]) => {
      const price = quotes[id as StockId].price;
      return { value: total.value + (holding?.shares ?? 0) * price, cost: total.cost + (holding?.shares ?? 0) * (holding?.avgCost ?? 0) };
    },
    { value: 0, cost: 0 },
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 pb-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="emerald" icon={ChartCandlestick} label="Giá trị cổ phiếu" value={formatVnd(portfolio.value, true)} />
        <KpiCard tone={portfolio.value >= portfolio.cost ? 'cyan' : 'rose'} icon={Wallet} label="Lãi/lỗ tạm tính" value={formatVndSigned(portfolio.value - portfolio.cost)} />
        <KpiCard tone="sky" icon={ArrowUpRight} label="Lãi đã chốt" value={formatVndSigned(realizedGains)} />
        <KpiCard tone="amber" icon={Plus} label="Cổ tức đã nhận" value={formatVnd(dividendsReceived, true)} hint={`Chia mỗi ${STOCK_RULES.dividendEveryDays} ngày`} />
      </div>
      <div className="flex items-start gap-2 rounded-xl border border-slate-800/80 bg-slate-950/40 p-3 text-[11px] text-slate-400">
        <Newspaper size={14} className="mt-0.5 shrink-0 text-purple-300" />
        <span>
          Giá cập nhật mỗi ngày game (biên độ ±7%), lô {STOCK_RULES.lotSize} CP, phí giao dịch {formatPercent(STOCK_RULES.feeRate * 100, 2)}. Tin tức trên Mạng xã hội tác
          động trực tiếp tới giá. {analyst ? 'Khoá Phân tích Tài chính: đã mở chỉ báo xu hướng.' : 'Học khoá Phân tích Tài chính để xem chỉ báo xu hướng.'}
          {investBonus(state) > 0 && ` Buff lợi nhuận đầu tư +${formatPercent(investBonus(state) * 100, 0)}.`}
        </span>
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">
        {STOCKS.map((config) => (
          <StockCard key={config.id} config={config} state={state} analyst={analyst} onBuy={onBuy} onSell={onSell} />
        ))}
      </ul>
    </div>
  );
}

interface StockCardProps {
  config: StockConfig;
  state: GameState;
  analyst: boolean;
  onBuy: (id: StockId, lots: number) => void;
  onSell: (id: StockId, shares: number) => void;
}

function StockCard({ config, state, analyst, onBuy, onSell }: StockCardProps) {
  const [lots, setLots] = useState(1);
  const quote = state.expansion.stocks.quotes[config.id];
  const holding = state.expansion.stocks.holdings[config.id];
  const history = quote.history;
  const previous = history.length > 1 ? history[history.length - 2] : quote.price;
  const change = quote.price / previous - 1;
  const signal = stockSignal(quote);
  const cost = lots * STOCK_RULES.lotSize * quote.price * (1 + STOCK_RULES.feeRate);
  const pnl = holding ? (quote.price - holding.avgCost) * holding.shares : 0;

  return (
    <li className="card space-y-3 p-4">
      <div className="flex items-start gap-3">
        <span className="num grid h-11 w-14 shrink-0 place-items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-sm text-emerald-200">
          {config.id}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{config.name}</div>
          <div className="text-[11px] text-slate-400">
            {config.sector} · cổ tức {formatPercent(config.dividendYield * 100, 1)}/năm
          </div>
        </div>
        <div className="text-right">
          <div className="num text-base">{formatVnd(quote.price)}</div>
          <div className={`num text-xs ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {change >= 0 ? '+' : ''}
            {formatPercent(change * 100, 2)}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <Sparkline values={history} width={180} height={40} />
        {analyst ? (
          <span
            className={`chip ${signal === 'up' ? 'bg-emerald-500/20 text-emerald-300' : signal === 'down' ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-700/60 text-slate-300'}`}
          >
            {signal === 'up' ? <ArrowUpRight size={12} /> : signal === 'down' ? <ArrowDownRight size={12} /> : <Minus size={12} />}
            {signal === 'up' ? 'Xu hướng TĂNG' : signal === 'down' ? 'Xu hướng GIẢM' : 'Đi ngang'}
          </span>
        ) : (
          <span className="text-[10px] text-slate-500">14 ngày gần nhất</span>
        )}
      </div>

      {holding && (
        <div className="flex justify-between rounded-xl border border-slate-800/80 bg-slate-950/40 px-3 py-2 text-xs">
          <span className="text-slate-400">
            Nắm giữ <span className="num text-slate-100">{holding.shares.toLocaleString('vi-VN')}</span> CP · vốn{' '}
            <span className="num">{formatVnd(holding.avgCost)}</span>
          </span>
          <span className={`num ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{formatVndSigned(pnl)}</span>
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-xl border border-slate-700/70 bg-slate-950/60">
          <button className="grid h-9 w-8 place-items-center text-slate-400 hover:text-white" onClick={() => setLots((value) => Math.max(1, value - 1))} aria-label="Giảm lô">
            <Minus size={14} />
          </button>
          <span className="num w-14 text-center text-sm">{lots} lô</span>
          <button className="grid h-9 w-8 place-items-center text-slate-400 hover:text-white" onClick={() => setLots((value) => value + 1)} aria-label="Tăng lô">
            <Plus size={14} />
          </button>
        </div>
        <button className="btn-primary flex-1 py-2 text-xs" disabled={cost > state.player.cash} onClick={() => onBuy(config.id, lots)}>
          Mua • {formatVnd(cost, true)}
        </button>
        <button className="btn-ghost py-2 text-xs" disabled={!holding} onClick={() => holding && onSell(config.id, Math.min(holding.shares, lots * STOCK_RULES.lotSize))}>
          Bán {lots} lô
        </button>
      </div>
    </li>
  );
}
