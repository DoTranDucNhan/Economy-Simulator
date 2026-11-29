import { AlertTriangle, BadgeCheck, CalendarClock, Percent, Receipt, ShieldCheck } from 'lucide-react';
import { DAY_MS } from '../../config/balance';
import { TAX } from '../../config/expansionData';
import { taxRate } from '../../engine/expansionEngine';
import type { TaxStatus } from '../../types/expansion';
import type { GameState } from '../../types/game';
import { formatGameDate, formatPercent, formatVnd } from '../../utils/format';
import { VndBillSvg } from '../icons/GameSvgs';
import { EmptyState } from '../ui/Stat';
import { KpiCard } from '../ui/KpiCard';

interface TaxPanelProps {
  state: GameState;
  onPay: (recordId: string) => void;
}

const STATUS_UI: Record<TaxStatus, { label: string; className: string }> = {
  due: { label: 'Chờ nộp', className: 'bg-amber-400/15 text-amber-300' },
  overdue: { label: 'Quá hạn', className: 'bg-rose-500/20 text-rose-300' },
  paid: { label: 'Đã nộp', className: 'bg-emerald-500/15 text-emerald-300' },
};

export function TaxPanel({ state, onPay }: TaxPanelProps) {
  const tax = state.expansion.tax;
  const rate = taxRate(state);
  const now = state.clock.gameTime;
  const date = new Date(now);
  const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  const unpaid = tax.records.filter((record) => record.status !== 'paid');

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 pb-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="orange" icon={Receipt} iconNode={<VndBillSvg size={26} />} label="Thu nhập chịu thuế tháng này" value={formatVnd(tax.periodIncome, true)} />
        <KpiCard tone="rose" icon={Percent} label="Thuế suất hiệu lực" value={formatPercent(rate * 100, 2)} hint={`Gốc ${formatPercent(TAX.rate * 100, 0)} sau giảm trừ`} />
        <KpiCard tone="amber" icon={CalendarClock} label="Ước tính kỳ này" value={formatVnd(tax.periodIncome * rate, true)} hint={`Chốt sổ ${formatGameDate(nextMonth)}`} />
        <KpiCard tone="emerald" icon={ShieldCheck} label="Nộp đúng hạn" value={`${tax.onTimeCount} kỳ`} hint={`Đã nộp ${formatVnd(tax.totalPaid, true)}`} />
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3 text-[11px] text-slate-400">
        Cuối mỗi tháng game chốt hoá đơn {formatPercent(TAX.rate * 100, 0)} trên lợi nhuận ròng tiền thuê, lãi bán BĐS/cổ phiếu, cổ tức & lãi tiết kiệm. Hạn nộp {TAX.dueDays} ngày.
        Nộp đúng hạn: +{TAX.onTimeCredit} tín dụng & tăng tỷ lệ đậu Visa. Quá hạn: phạt {formatPercent(TAX.latePenalty * 100, 0)} và {TAX.lateCredit} tín dụng.
        Giảm thuế hợp pháp: CFO (-25%), kỹ năng Kế toán (-2%/cấp), visa Philippines (-5%).
      </div>

      {tax.records.length === 0 ? (
        <EmptyState icon={<Receipt size={28} />} title="Chưa có hoá đơn thuế" description="Hoá đơn đầu tiên được chốt vào ngày 01 tháng sau khi bạn có thu nhập." />
      ) : (
        <ul className="space-y-2">
          {unpaid.length > 0 && (
            <li className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              <AlertTriangle size={14} /> Có {unpaid.length} hoá đơn chưa nộp.
            </li>
          )}
          {tax.records.map((record) => {
            const ui = STATUS_UI[record.status];
            const daysLeft = Math.ceil((record.dueAt - now) / DAY_MS);
            return (
              <li key={record.id} className={`card flex flex-wrap items-center gap-3 border-l-4 p-4 ${record.status === 'overdue' ? 'border-l-rose-500' : record.status === 'paid' ? 'border-l-emerald-500' : 'border-l-amber-400'}`}>
                <Receipt size={20} className="text-orange-300" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">Hoá đơn thuế kỳ {record.period}</div>
                  <div className="text-[11px] text-slate-400">
                    Thu nhập {formatVnd(record.taxableIncome, true)} × {formatPercent(record.rate * 100, 2)} ·{' '}
                    {record.status === 'paid' ? `nộp ngày ${formatGameDate(record.paidAt ?? record.dueAt)}` : `hạn ${formatGameDate(record.dueAt)}${record.status === 'due' ? ` (còn ${daysLeft} ngày)` : ''}`}
                  </div>
                </div>
                <span className={`chip ${ui.className}`}>{ui.label}</span>
                <span className="num w-28 text-right text-sm">{formatVnd(record.amount, true)}</span>
                {record.status !== 'paid' ? (
                  <button className="btn-primary py-1.5 text-xs" disabled={record.amount > state.player.cash} onClick={() => onPay(record.id)}>
                    Nộp thuế
                  </button>
                ) : (
                  <BadgeCheck size={18} className="text-emerald-400" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
