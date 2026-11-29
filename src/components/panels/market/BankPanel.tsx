import { ArrowLeftRight, CalendarClock, HandCoins, Landmark, PiggyBank, TrendingDown, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { DAY_MS } from '../../../config/balance';
import { BANK } from '../../../config/expansionData';
import { countryBuffs, loanLimit, loanRate, monthlyPayment } from '../../../engine/expansionEngine';
import { rateChange } from '../../../engine/macroEconomy';
import type { Currency, MarketContext } from '../../../types/expansion';
import type { GameState } from '../../../types/game';
import { formatGameDate, formatNumber, formatPercent, formatUsd, formatVnd } from '../../../utils/format';
import { UsdBillSvg, VndBillSvg } from '../../icons/GameSvgs';
import { KpiCard } from '../../ui/KpiCard';
import { Sparkline } from '../../ui/Sparkline';
import { ProgressBar } from '../../ui/Stat';

interface BankPanelProps {
  state: GameState;
  ctx: MarketContext;
  onOpenExchange: () => void;
  onDeposit: (currency: Currency, amount: number, termDays: number) => void;
  onWithdraw: (id: string) => void;
  onBorrow: (amount: number, months: number) => void;
  onRepay: (id: string) => void;
}

const digits = (raw: string) => raw.replace(/\D/g, '');

export function BankPanel(props: BankPanelProps) {
  const { state, ctx } = props;
  const { macro, player, profile } = state;
  const { deposits, loans, onTimePayments } = state.expansion.bank;
  const change = rateChange(macro);
  const savingsBonus = countryBuffs(state).savingsBonus;
  const rate = loanRate(profile.creditScore);
  const limit = loanLimit(state, ctx);
  const now = state.clock.gameTime;

  const [currency, setCurrency] = useState<Currency>('vnd');
  const [depositAmount, setDepositAmount] = useState('');
  const [term, setTerm] = useState(BANK.terms[1]);
  const [loanAmount, setLoanAmount] = useState('');
  const [loanTerm, setLoanTerm] = useState(BANK.loanTerms[1]);
  const loanValue = Number(loanAmount) || 0;
  const depositValue = Number(depositAmount) || 0;
  const depositRate = (currency === 'usd' ? BANK.usdRate : BANK.vndRate) + savingsBonus;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 pb-4">
      {/* Ngoại hối */}
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-slate-900/90 p-4 shadow-xl">
        <UsdBillSvg size={44} />
        <div className="min-w-0 flex-1">
          <div className="label">Ngoại hối USD/VNĐ</div>
          <div className="num text-2xl text-amber-200">{formatVnd(macro.usdRate)}</div>
          <div className={`flex items-center gap-1 text-xs font-semibold ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {change >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {formatPercent(change * 100, 2)} hôm nay
          </div>
        </div>
        <Sparkline values={macro.rateHistory} width={140} height={44} />
        <button className="btn-gold" onClick={props.onOpenExchange}>
          <ArrowLeftRight size={15} /> Mua / Bán USD
        </button>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Tiết kiệm */}
        <section className="card space-y-3 p-4">
          <h2 className="flex items-center gap-2 font-bold">
            <PiggyBank size={18} className="text-cyan-300" /> Gửi tiết kiệm
          </h2>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/60 p-1">
            {(['vnd', 'usd'] as Currency[]).map((item) => (
              <button
                key={item}
                onClick={() => {
                  setCurrency(item);
                  setDepositAmount('');
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold ${currency === item ? 'bg-slate-100 text-slate-950' : 'text-slate-400'}`}
              >
                {item === 'vnd' ? <VndBillSvg size={18} /> : <UsdBillSvg size={18} />}
                {item === 'vnd' ? `VNĐ ${formatPercent(BANK.vndRate * 100 + savingsBonus * 100, 1)}` : `USD ${formatPercent(BANK.usdRate * 100 + savingsBonus * 100, 1)}`}
              </button>
            ))}
          </div>
          <input
            className="input num"
            inputMode="numeric"
            placeholder={currency === 'vnd' ? `Tối thiểu ${formatVnd(BANK.minDepositVnd, true)}` : `Tối thiểu ${formatUsd(BANK.minDepositUsd)}`}
            value={depositAmount ? formatNumber(depositValue) : ''}
            onChange={(event) => setDepositAmount(digits(event.target.value))}
          />
          <div className="grid grid-cols-3 gap-2">
            {BANK.terms.map((days) => (
              <button key={days} className={`btn py-1.5 text-xs ${term === days ? 'bg-cyan-400 text-slate-950' : 'btn-ghost'}`} onClick={() => setTerm(days)}>
                {days} ngày
              </button>
            ))}
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>Lãi dự kiến khi đáo hạn</span>
            <span className="num text-emerald-300">
              {currency === 'vnd' ? formatVnd(depositValue * depositRate * (term / 365)) : formatUsd(depositValue * depositRate * (term / 365), true)}
            </span>
          </div>
          <button className="btn-primary w-full" disabled={depositValue <= 0} onClick={() => { props.onDeposit(currency, depositValue, term); setDepositAmount(''); }}>
            Mở sổ tiết kiệm
          </button>
          <ul className="space-y-2">
            {deposits.length === 0 && <li className="text-center text-xs text-slate-500">Chưa có sổ tiết kiệm.</li>}
            {deposits.map((deposit) => {
              const progress = (now - deposit.startedAt) / (deposit.maturesAt - deposit.startedAt);
              return (
                <li key={deposit.id} className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2">
                      {deposit.currency === 'vnd' ? <VndBillSvg size={18} /> : <UsdBillSvg size={18} />}
                      <span className="num">{deposit.currency === 'vnd' ? formatVnd(deposit.principal, true) : formatUsd(deposit.principal, true)}</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatPercent(deposit.rate * 100, 1)} · đáo hạn {formatGameDate(deposit.maturesAt)}
                    </span>
                  </div>
                  <ProgressBar value={progress} max={1} className="mt-2 h-1.5" barClassName="bg-gradient-to-r from-cyan-400 to-emerald-400" />
                  <button className="mt-2 text-[11px] text-rose-300 hover:text-rose-200" onClick={() => props.onWithdraw(deposit.id)}>
                    Rút trước hạn (mất lãi)
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Vay thế chấp */}
        <section className="card space-y-3 p-4">
          <h2 className="flex items-center gap-2 font-bold">
            <Landmark size={18} className="text-blue-300" /> Vay thế chấp BĐS
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <KpiCard tone="blue" icon={HandCoins} label="Hạn mức còn lại" value={formatVnd(limit, true)} hint="50% giá trị BĐS" />
            <KpiCard tone="violet" icon={CalendarClock} label="Lãi suất" value={`${formatPercent(rate * 100, 2)}/năm`} hint={`Tín dụng ${profile.creditScore} · ${onTimePayments} kỳ đúng hạn`} />
          </div>
          <input
            className="input num"
            inputMode="numeric"
            placeholder="Số tiền muốn vay (VNĐ)"
            value={loanAmount ? formatNumber(loanValue) : ''}
            onChange={(event) => setLoanAmount(digits(event.target.value))}
          />
          <div className="grid grid-cols-3 gap-2">
            {BANK.loanTerms.map((months) => (
              <button key={months} className={`btn py-1.5 text-xs ${loanTerm === months ? 'bg-blue-400 text-slate-950' : 'btn-ghost'}`} onClick={() => setLoanTerm(months)}>
                {months} tháng
              </button>
            ))}
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>Trả góp mỗi {BANK.loanCycleDays} ngày</span>
            <span className="num text-amber-200">{formatVnd(loanValue > 0 ? monthlyPayment(loanValue, rate, loanTerm) : 0, true)}</span>
          </div>
          <button className="btn w-full bg-gradient-to-r from-blue-500 to-indigo-500 text-white" disabled={loanValue <= 0 || loanValue > limit} onClick={() => { props.onBorrow(loanValue, loanTerm); setLoanAmount(''); }}>
            Giải ngân khoản vay
          </button>
          <p className="text-[11px] text-slate-500">Tự động trừ tiền mặt mỗi kỳ. Trả đúng hạn +2 tín dụng; quá hạn phạt {formatPercent(BANK.latePenalty * 100, 0)} & -20 tín dụng.</p>
          <ul className="space-y-2">
            {loans.length === 0 && <li className="text-center text-xs text-slate-500">Không có khoản vay.</li>}
            {loans.map((loan) => (
              <li key={loan.id} className={`rounded-xl border p-3 ${loan.missedPayments > 0 ? 'border-rose-500/40 bg-rose-500/10' : 'border-slate-800/80 bg-slate-950/40'}`}>
                <div className="flex items-center justify-between text-sm">
                  <span className="num">{formatVnd(loan.balance, true)}</span>
                  <span className="text-[11px] text-slate-400">
                    còn {loan.paymentsLeft} kỳ · kỳ tới {formatGameDate(loan.nextDueAt)} ({Math.max(0, Math.ceil((loan.nextDueAt - now) / DAY_MS))} ngày)
                  </span>
                </div>
                <ProgressBar value={loan.principal - loan.balance} max={loan.principal} className="mt-2 h-1.5" barClassName="bg-blue-400" />
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className={loan.missedPayments > 0 ? 'text-rose-300' : 'text-slate-400'}>
                    {loan.missedPayments > 0 ? `Quá hạn ${loan.missedPayments} kỳ` : `Góp ${formatVnd(loan.monthlyPayment, true)}/kỳ`}
                  </span>
                  <button className="btn-ghost px-2.5 py-1 text-[11px]" disabled={loan.balance > player.cash} onClick={() => props.onRepay(loan.id)}>
                    Tất toán
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
