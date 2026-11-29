import { ArrowLeftRight, CalendarDays, Clock, Pause, TrendingUp } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { TIME } from '../../config/balance';
import { xpForLevel } from '../../engine/economy';
import type { CashFlow, GameClock, GameSpeed, PlayerProfile, PlayerState } from '../../types/game';
import { formatDistance, formatGameClock, formatGameDate, formatUsd, formatVnd, formatVndSigned } from '../../utils/format';
import { RentVaultSvg, UsdBillSvg, VndBillSvg } from '../icons/GameSvgs';
import { Avatar } from '../ui/Avatar';
import { ProgressBar } from '../ui/Stat';

interface TopHudProps {
  profile: PlayerProfile;
  title: string;
  player: PlayerState;
  clock: GameClock;
  cashFlow: CashFlow;
  netWorth: number;
  vaultCapacity: number;
  ownedCount: number;
  maxProperties: number;
  radius: number;
  onCollect: () => void;
  onSpeed: (speed: GameSpeed) => void;
  onOpenProfile: () => void;
  onOpenExchange: () => void;
}

/** Khung module HUD: viền màu riêng + nền gradient kính tối. */
function Module({ className, children, onClick }: { className: string; children: ReactNode; onClick?: () => void }) {
  const base = `relative min-w-[11rem] shrink-0 snap-start rounded-2xl border bg-gradient-to-br to-slate-900/90 px-3 py-2 shadow-xl shadow-black/30 xl:min-w-0 ${className}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={`${base} text-left transition hover:brightness-125`}>
      {children}
    </button>
  ) : (
    <div className={base}>{children}</div>
  );
}

const ModuleLabel = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
    {icon}
    {children}
  </div>
);

export function TopHud(props: TopHudProps) {
  const { profile, title, player, clock, cashFlow, netWorth, vaultCapacity } = props;
  const xpNeeded = xpForLevel(player.level);
  const vaultRatio = vaultCapacity > 0 ? player.vault / vaultCapacity : 0;
  const [floats, setFloats] = useState<{ id: number; amount: number }[]>([]);
  const floatId = useRef(0);

  const collect = () => {
    if (player.vault < 1) return;
    floatId.current += 1;
    const id = floatId.current;
    setFloats((current) => [...current, { id, amount: Math.floor(player.vault) }]);
    window.setTimeout(() => setFloats((current) => current.filter((item) => item.id !== id)), 1200);
    props.onCollect();
  };

  return (
    <header className="z-[900] border-b border-slate-800/80 bg-[#070B14]/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur">
      <div className="no-scrollbar mx-auto flex max-w-[1600px] snap-x gap-2 overflow-x-auto xl:grid xl:grid-cols-[1.35fr_1.5fr_1fr_1.25fr_1fr_1.1fr] xl:overflow-visible">
        <Module className="border-violet-500/40 from-violet-500/15" onClick={props.onOpenProfile}>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Avatar src={profile.avatar} size={42} />
              <span className="num absolute -bottom-1 -right-1 rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 px-1 text-[10px] text-white ring-2 ring-[#070B14]">
                {player.level}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{profile.fullName}</div>
              <div className="truncate text-[11px] text-slate-400">
                <span className="num text-violet-200">{profile.age} tuổi</span> · {title}
              </div>
              <ProgressBar value={player.xp} max={xpNeeded} className="mt-1 h-1" barClassName="bg-gradient-to-r from-violet-400 to-fuchsia-400" />
            </div>
          </div>
        </Module>

        <Module className="min-w-[17rem] border-blue-700/50 from-blue-800/25">
          <div className="flex items-center gap-2 text-sm">
            <CalendarDays size={14} className="text-blue-300" />
            <span className="num">{formatGameDate(clock.gameTime)}</span>
            <span className="text-slate-600">|</span>
            <Clock size={14} className="text-blue-300" />
            <span className="num">{formatGameClock(clock.gameTime)}</span>
            {clock.speed === 0 && <span className="chip ml-auto bg-amber-400/20 text-amber-300">TẠM DỪNG</span>}
          </div>
          <div className="mt-1.5 grid grid-cols-6 gap-1">
            {TIME.speeds.map((speed) => {
              const active = clock.speed === speed;
              return (
                <button
                  key={speed}
                  onClick={() => props.onSpeed(speed)}
                  aria-label={speed === 0 ? 'Tạm dừng' : `Tốc độ ${speed}x`}
                  className={`num grid h-7 place-items-center rounded-lg text-[11px] transition ${
                    active
                      ? 'bg-gradient-to-b from-blue-400 to-blue-600 text-white shadow-[0_0_10px_rgba(59,130,246,0.6)]'
                      : 'bg-slate-800/80 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {speed === 0 ? <Pause size={12} /> : `${speed}x`}
                </button>
              );
            })}
          </div>
        </Module>

        <Module className="border-emerald-500/40 from-emerald-500/15">
          <ModuleLabel icon={<VndBillSvg size={18} />}>Tiền mặt VNĐ</ModuleLabel>
          <div className="num mt-0.5 truncate text-lg text-emerald-100">{formatVnd(player.cash, true)}</div>
          <span className={`chip num mt-0.5 ${cashFlow.net >= 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
            {formatVndSigned(cashFlow.net)}/ngày
          </span>
        </Module>

        <Module className="border-cyan-500/40 from-cyan-500/15">
          <div className="flex items-center justify-between gap-2">
            <ModuleLabel icon={<RentVaultSvg size={16} />}>Két tiền thuê</ModuleLabel>
            <span className="num text-[10px] text-cyan-300/80">{Math.round(vaultRatio * 100)}%</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <div className="num min-w-0 flex-1 truncate text-base text-cyan-100">{formatVnd(player.vault, true)}</div>
            <div className="relative">
              <button
                onClick={collect}
                disabled={player.vault < 1}
                className={`btn px-2.5 py-1 text-[11px] font-extrabold tracking-wide ${
                  vaultRatio > 0.2
                    ? 'animate-pulse bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.6)]'
                    : 'bg-cyan-500/15 text-cyan-300'
                }`}
              >
                THU NGAY
              </button>
              {floats.map((item) => (
                <span key={item.id} className="num pointer-events-none absolute -top-2 right-0 animate-float-up whitespace-nowrap text-sm text-emerald-300 drop-shadow">
                  +{formatVnd(item.amount, true)}
                </span>
              ))}
            </div>
          </div>
          <ProgressBar value={player.vault} max={vaultCapacity} className="mt-1.5 h-1.5" barClassName="bg-gradient-to-r from-cyan-400 to-teal-300" />
        </Module>

        <Module className="border-amber-500/40 from-amber-500/15" onClick={props.onOpenExchange}>
          <ModuleLabel icon={<UsdBillSvg size={18} />}>Đô la Mỹ</ModuleLabel>
          <div className="num mt-0.5 truncate text-lg text-amber-200">{formatUsd(player.usd)}</div>
          <span className="chip mt-0.5 bg-amber-400/20 text-amber-200">
            <ArrowLeftRight size={10} /> Đổi nhanh
          </span>
        </Module>

        <Module className="border-sky-500/40 from-sky-500/15">
          <ModuleLabel icon={<TrendingUp size={11} />}>Tài sản ròng</ModuleLabel>
          <div className="num mt-0.5 truncate text-lg text-sky-200">{formatVnd(netWorth, true)}</div>
          <div className="num text-[11px] text-slate-400">
            BĐS {props.ownedCount}/{props.maxProperties} · Radar {formatDistance(props.radius)}
          </div>
        </Module>
      </div>
    </header>
  );
}
