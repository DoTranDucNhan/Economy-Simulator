import { ArrowLeftRight, Pause } from 'lucide-react';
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

/** Một nhóm thông tin trên thanh HUD, ngăn cách bằng vạch dọc mảnh. */
function Group({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const base = `flex shrink-0 flex-col justify-center border-r border-line px-4 py-2 last:border-r-0 xl:flex-1 ${className}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={`${base} text-left transition-colors hover:bg-inset`}>
      {children}
    </button>
  ) : (
    <div className={base}>{children}</div>
  );
}

const Label = ({ icon, children }: { icon?: ReactNode; children: ReactNode }) => (
  <div className="label flex items-center gap-1.5">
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
    window.setTimeout(() => setFloats((current) => current.filter((item) => item.id !== id)), 1000);
    props.onCollect();
  };

  return (
    <header className="z-[900] border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="no-scrollbar mx-auto flex max-w-[1600px] overflow-x-auto">
        <Group onClick={props.onOpenProfile} className="min-w-[14rem]">
          <div className="flex items-center gap-3">
            <Avatar src={profile.avatar} size={38} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="truncate text-sm font-bold">{profile.fullName}</span>
                <span className="num shrink-0 text-xs text-muted">Lv.{player.level}</span>
              </div>
              <div className="truncate text-xs text-muted">
                <span className="num">{profile.age} tuổi</span> · {title}
              </div>
              <ProgressBar value={player.xp} max={xpNeeded} className="mt-1 h-1" barClassName="bg-accent" />
            </div>
          </div>
        </Group>

        <Group className="min-w-[16rem]">
          <div className="num text-sm">
            {formatGameDate(clock.gameTime)} <span className="text-subtle">|</span> {formatGameClock(clock.gameTime)}
            {clock.speed === 0 && <span className="ml-2 text-xs font-semibold text-usd">Tạm dừng</span>}
          </div>
          <div className="mt-1.5 flex gap-1">
            {TIME.speeds.map((speed) => (
              <button
                key={speed}
                onClick={() => props.onSpeed(speed)}
                aria-label={speed === 0 ? 'Tạm dừng' : `Tốc độ ${speed}x`}
                className={`num grid h-6 min-w-8 place-items-center rounded px-1.5 text-xs transition-colors ${
                  clock.speed === speed ? 'bg-accent text-fg' : 'text-muted hover:bg-inset hover:text-fg'
                }`}
              >
                {speed === 0 ? <Pause size={12} /> : `${speed}x`}
              </button>
            ))}
          </div>
        </Group>

        <Group className="min-w-[10rem]">
          <Label icon={<VndBillSvg size={16} />}>Tiền mặt</Label>
          <div className="num mt-0.5 text-base">{formatVnd(player.cash, true)}</div>
          <div className={`num text-xs ${cashFlow.net >= 0 ? 'text-profit' : 'text-loss'}`}>{formatVndSigned(cashFlow.net)}/ngày</div>
        </Group>

        <Group className="min-w-[13rem]">
          <Label icon={<RentVaultSvg size={15} />}>
            Két thuê <span className="num normal-case text-subtle">{Math.round(vaultRatio * 100)}%</span>
          </Label>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="num min-w-0 flex-1 truncate text-base">{formatVnd(player.vault, true)}</span>
            <div className="relative">
              <button
                onClick={collect}
                disabled={player.vault < 1}
                className={`btn px-2.5 py-1 text-xs ${vaultRatio > 0.2 ? 'border border-accent text-accent hover:bg-accent/10' : 'border border-line text-muted hover:text-fg'}`}
              >
                Thu ngay
              </button>
              {floats.map((item) => (
                <span key={item.id} className="num pointer-events-none absolute -top-1 right-0 animate-float-up whitespace-nowrap text-xs text-profit">
                  +{formatVnd(item.amount, true)}
                </span>
              ))}
            </div>
          </div>
          <ProgressBar value={player.vault} max={vaultCapacity} className="mt-1 h-1" barClassName="bg-accent" />
        </Group>

        <Group onClick={props.onOpenExchange} className="min-w-[9rem]">
          <Label icon={<UsdBillSvg size={16} />}>Đô la Mỹ</Label>
          <div className="num mt-0.5 text-base text-usd">{formatUsd(player.usd)}</div>
          <div className="flex items-center gap-1 text-xs text-muted">
            <ArrowLeftRight size={11} /> Đổi nhanh
          </div>
        </Group>

        <Group className="min-w-[11rem]">
          <Label>Tài sản ròng</Label>
          <div className="num mt-0.5 text-base">{formatVnd(netWorth, true)}</div>
          <div className="num text-xs text-muted">
            BĐS {props.ownedCount}/{props.maxProperties} · Radar {formatDistance(props.radius)}
          </div>
        </Group>
      </div>
    </header>
  );
}
