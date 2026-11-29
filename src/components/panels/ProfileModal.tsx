import {
  Award,
  Briefcase,
  CalendarDays,
  Camera,
  Check,
  Flag,
  Gavel,
  GraduationCap,
  Heart,
  IdCard,
  MapPin,
  Pencil,
  Stamp,
  ShieldCheck,
  TrendingUp,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ChangeEvent, type ReactNode } from 'react';
import { DAY_MS, TIME } from '../../config/balance';
import { EDUCATION_LABELS, EDUCATION_OPTIONS, GENDER_LABELS, MARITAL_LABELS, PROFILE, PROVINCES } from '../../config/profile';
import { creditTone } from '../../engine/profile';
import type { Education, GameStats, MaritalStatus, PlayerProfile, PlayerState, ProfilePatch } from '../../types/game';
import { formatGameDate, formatVnd } from '../../utils/format';
import { resizeImageToDataUrl } from '../../utils/image';
import { Avatar, AvatarPresetGrid } from '../ui/Avatar';
import { COUNTRY_MAP, VISA_TYPES } from '../../config/expansionData';
import type { PassportState } from '../../types/expansion';
import { RentVaultSvg } from '../icons/GameSvgs';
import { IconBadge, KpiCard } from '../ui/KpiCard';
import { Modal } from '../ui/Modal';

interface ProfileModalProps {
  passport: PassportState;
  profile: PlayerProfile;
  player: PlayerState;
  stats: GameStats;
  netWorth: number;
  title: string;
  ownedCount: number;
  gameTime: number;
  onUpdate: (patch: ProfilePatch) => void;
  onClose: () => void;
}

export function ProfileModal(props: ProfileModalProps) {
  const { profile, player, stats, netWorth, title, ownedCount, gameTime } = props;
  const daysInBusiness = Math.floor((gameTime - TIME.startDate) / DAY_MS);

  return (
    <Modal title="Hồ sơ doanh nhân" icon={<IconBadge icon={IdCard} tone="violet" />} size="lg" onClose={props.onClose}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <IdentityCard profile={profile} level={player.level} title={title} onUpdate={props.onUpdate} />

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <KpiCard tone="blue" icon={TrendingUp} label="Tài sản ròng" value={formatVnd(netWorth, true)} />
            <KpiCard tone="violet" icon={Award} label="Cấp độ" value={`Lv.${player.level}`} />
            <KpiCard tone="sky" icon={Briefcase} label="BĐS đang giữ" value={ownedCount} />
            <KpiCard tone="emerald" icon={Wallet} iconNode={<RentVaultSvg size={22} />} label="Tổng tiền thuê" value={formatVnd(stats.totalRent, true)} />
            <KpiCard tone="amber" icon={Gavel} label="Thắng đấu giá" value={stats.auctionsWon} />
            <KpiCard tone="cyan" icon={CalendarDays} label="Ngày kinh doanh" value={daysInBusiness} />
          </div>

          <PassportCard passport={props.passport} name={profile.fullName} />

          <section className="card p-4">
            <h3 className="mb-3 flex items-center gap-2 font-bold">
              <Flag size={16} className="text-usd" /> Nhật ký cột mốc cuộc đời
            </h3>
            <ol className="max-h-80 overflow-y-auto pl-2">
              {profile.milestones.map((milestone) => (
                <li key={milestone.id} className="relative border-l border-line pb-3 pl-4 last:pb-0">
                  <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-usd" />
                  <div className="text-sm">
                    <span className="font-semibold text-usd">Năm {milestone.age} tuổi:</span> {milestone.text}
                  </div>
                  <div className="text-[11px] text-muted">{formatGameDate(milestone.time)}</div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </Modal>
  );
}

interface IdentityCardProps {
  profile: PlayerProfile;
  level: number;
  title: string;
  onUpdate: (patch: ProfilePatch) => void;
}

function IdentityCard({ profile, level, title, onUpdate }: IdentityCardProps) {
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [draft, setDraft] = useState({
    fullName: profile.fullName,
    hometown: profile.hometown,
    education: profile.education,
    maritalStatus: profile.maritalStatus,
  });

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      setUploadError('');
      onUpdate({ avatar: await resizeImageToDataUrl(file) });
      setPicking(false);
    } catch (error) {
      setUploadError((error as Error).message);
    }
  };

  const saveEdits = () => {
    onUpdate(draft);
    setEditing(false);
  };

  const creditRatio = (profile.creditScore - PROFILE.creditMin) / (PROFILE.creditMax - PROFILE.creditMin);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line bg-inset px-4 py-2">
        <span className="label text-fg">Căn cước doanh nhân · TP.HCM</span>
        <button className="chip bg-inset text-fg hover:bg-line" onClick={() => (editing ? saveEdits() : setEditing(true))}>
          {editing ? <Check size={12} /> : <Pencil size={12} />} {editing ? 'Lưu' : 'Sửa'}
        </button>
      </div>

      <div className="space-y-4 p-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Avatar src={profile.avatar} size={96} className="" />
            <button
              className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full border border-line bg-surface text-fg"
              onClick={() => setPicking((value) => !value)}
              aria-label="Đổi ảnh đại diện"
            >
              <Camera size={15} />
            </button>
          </div>
          <div className="min-w-0">
            {editing ? (
              <input className="input" value={draft.fullName} maxLength={40} onChange={(event) => setDraft({ ...draft, fullName: event.target.value })} />
            ) : (
              <h3 className="truncate text-xl font-bold">{profile.fullName}</h3>
            )}
            <div className="mt-1 text-sm text-usd">{title}</div>
            <span className="chip mt-1.5 bg-inset text-fg">Cấp {level}</span>
          </div>
        </div>

        {picking && (
          <div className="space-y-2 rounded-lg border border-line bg-inset p-3">
            <AvatarPresetGrid value={profile.avatar} onChange={(avatar) => onUpdate({ avatar })} />
            <label className="btn-ghost w-full cursor-pointer py-1.5 text-xs">
              <Camera size={14} /> Tải ảnh từ máy (tự nén 128×128)
              <input type="file" accept="image/*" className="hidden" onChange={onUpload} />
            </label>
            {uploadError && <p className="text-xs text-loss">{uploadError}</p>}
          </div>
        )}

        <dl className="space-y-2 text-sm">
          <InfoRow icon={CalendarDays} label="Ngày sinh" value={`${profile.birthDate.split('-').reverse().join('/')} · ${profile.age} tuổi`} />
          <InfoRow icon={User} label="Giới tính" value={GENDER_LABELS[profile.gender]} />
          <InfoRow
            icon={MapPin}
            label="Quê quán"
            value={
              editing ? (
                <>
                  <input className="input py-1" list="profile-provinces" value={draft.hometown} onChange={(event) => setDraft({ ...draft, hometown: event.target.value })} />
                  <datalist id="profile-provinces">
                    {PROVINCES.map((province) => (
                      <option key={province} value={province} />
                    ))}
                  </datalist>
                </>
              ) : (
                profile.hometown
              )
            }
          />
          <InfoRow
            icon={GraduationCap}
            label="Học vấn"
            value={
              editing ? (
                <select className="input py-1" value={draft.education} onChange={(event) => setDraft({ ...draft, education: event.target.value as Education })}>
                  {EDUCATION_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>{option.label}</option>
                  ))}
                </select>
              ) : (
                EDUCATION_LABELS[profile.education]
              )
            }
          />
          <InfoRow
            icon={Heart}
            label="Hôn nhân"
            value={
              editing ? (
                <select className="input py-1" value={draft.maritalStatus} onChange={(event) => setDraft({ ...draft, maritalStatus: event.target.value as MaritalStatus })}>
                  {(Object.keys(MARITAL_LABELS) as MaritalStatus[]).map((status) => (
                    <option key={status} value={status}>{MARITAL_LABELS[status]}</option>
                  ))}
                </select>
              ) : (
                MARITAL_LABELS[profile.maritalStatus]
              )
            }
          />
        </dl>

        <div className="rounded-lg border border-line bg-inset p-3">
          <div className="flex items-center justify-between">
            <span className="label flex items-center gap-1.5">
              <ShieldCheck size={12} /> Điểm tín dụng
            </span>
            <span className="chip bg-profit/10 text-profit">{creditTone(profile.creditScore)}</span>
          </div>
          <div className="num mt-1 text-3xl text-fg">{profile.creditScore}</div>
          <div className="relative mt-2 h-1.5 rounded bg-line">
            <span
              className="absolute -top-1 h-4 w-1.5 -translate-x-1/2 rounded-md bg-white"
              style={{ left: `${Math.min(100, Math.max(0, creditRatio * 100))}%` }}
            />
          </div>
          <div className="num mt-1 flex justify-between text-[10px] text-muted">
            <span>{PROFILE.creditMin}</span>
            <span>{PROFILE.creditMax}</span>
          </div>
          <p className="mt-1 text-[11px] text-muted">Tăng khi danh mục có lãi mỗi ngày, thắng đấu giá; giảm khi bán tháo cho ngân hàng.</p>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Icon size={15} className="shrink-0 text-muted" />
      <dt className="w-24 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 truncate font-semibold text-fg">{value}</dd>
    </div>
  );
}

/** Hộ chiếu Việt Nam với các dấu visa đã được cấp. */
function PassportCard({ passport, name }: { passport: PassportState; name: string }) {
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="label text-profit">Hộ chiếu · Cộng hoà XHCN Việt Nam</div>
          <div className="font-bold">{name}</div>
        </div>
        <span className="chip bg-profit/10 text-profit">
          Visa Score <span className="num">{passport.visaScore}</span>
        </span>
      </div>
      {passport.stamps.length === 0 ? (
        <p className="mt-3 text-xs text-muted">Chưa có dấu visa. Mở Bản đồ → Visa & Hộ chiếu để nộp hồ sơ.</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {passport.stamps.map((stamp, index) => (
            <div
              key={stamp.id}
              className="rounded-lg border-2 border-dashed border-line px-2 py-1.5 text-center text-loss"
              style={{ transform: `rotate(${(index % 3) * 3 - 3}deg)` }}
            >
              <Stamp size={14} className="mx-auto" />
              <div className="text-[11px] font-bold uppercase">{COUNTRY_MAP[stamp.country].name}</div>
              <div className="text-[10px]">
                {VISA_TYPES[stamp.type].label} · {formatGameDate(stamp.issuedAt)}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
