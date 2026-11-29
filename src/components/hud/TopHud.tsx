import { Crown, PiggyBank, TrendingUp, Wallet } from 'lucide-react';
import { xpForLevel } from '../../engine/economy';
import type { CashFlow, PlayerState } from '../../types/game';
import { formatMoney, formatSigned } from '../../utils/format';
import { ProgressBar } from '../ui/Stat';

interface TopHudProps {
  player: PlayerState;
  cashFlow: CashFlow;
  netWorth: number;
  vaultCapacity: number;
  onCollect: () => void;
}

export function TopHud({ player, cashFlow, netWorth, vaultCapacity, onCollect }: TopHudProps) {
  const xpNeeded = xpForLevel(player.level);
  const vaultFull = player.vault >= vaultCapacity - 1;
  const netTone = cashFlow.net >= 0 ? 'text-emerald-400' : 'text-rose-400';

  return (
    <header className="z-[900] border-b border-white/5 bg-ink-900/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-2">
        <div className="flex w-24 shrink-0 items-center gap-2 sm:w-36" title={`XP ${Math.floor(player.xp)} / ${xpNeeded}`}>
          <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 font-extrabold shadow">
            {player.level}
            <Crown size={12} className="absolute -top-1.5 right-0 text-amber-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold uppercase text-slate-400">Cấp {player.level}</div>
            <ProgressBar value={player.xp} max={xpNeeded} barClassName="bg-violet-400" />
            <div className="num mt-0.5 hidden text-[10px] text-slate-500 sm:block">
              {Math.floor(player.xp)}/{xpNeeded} XP
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1 rounded-xl bg-white/[0.04] px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
            <Wallet size={11} /> Tiền mặt
          </div>
          <div className="num truncate text-sm font-extrabold sm:text-base">{formatMoney(player.cash, true)}</div>
          <div className={`num text-[10px] font-semibold ${netTone}`}>{formatSigned(cashFlow.net)}/giờ</div>
        </div>

        <div className="shrink-0 rounded-xl bg-amber-400/10 px-2.5 py-1.5 text-amber-300">
          <div className="text-[10px] font-semibold uppercase text-amber-200/70">Xu vàng</div>
          <div className="num text-sm font-extrabold sm:text-base">🪙 {Math.floor(player.gold)}</div>
        </div>

        <div className="hidden min-w-0 rounded-xl bg-white/[0.04] px-2.5 py-1.5 sm:block">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
            <TrendingUp size={11} /> Tài sản ròng
          </div>
          <div className="num truncate text-base font-extrabold text-sky-300">{formatMoney(netWorth, true)}</div>
        </div>
      </div>

      <div className="mx-auto mt-2 flex max-w-5xl items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl bg-white/[0.04] px-2.5 py-1.5 sm:hidden">
          <TrendingUp size={14} className="text-sky-300" />
          <span className="text-[11px] text-slate-400">Tài sản ròng</span>
          <span className="num ml-auto text-sm font-bold text-sky-300">{formatMoney(netWorth, true)}</span>
        </div>
        <button
          onClick={onCollect}
          disabled={player.vault < 1}
          className={`btn flex-1 justify-between py-1.5 sm:flex-none sm:min-w-72 ${
            vaultFull ? 'animate-pulse bg-amber-400 text-ink-950' : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <PiggyBank size={16} />
            {vaultFull ? 'Két đầy! Thu ngay' : 'Thu tiền thuê'}
          </span>
          <span className="num">
            {formatMoney(player.vault, true)}
            <span className="opacity-60"> / {formatMoney(vaultCapacity, true)}</span>
          </span>
        </button>
      </div>
    </header>
  );
}
