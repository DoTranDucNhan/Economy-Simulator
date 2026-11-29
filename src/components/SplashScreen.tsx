import { Crown, ImagePlus, Loader2, MapPinned, Play, Sparkles, UserPlus } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { TIME } from '../config/balance';
import { DEFAULT_PROFILE_INPUT, EDUCATION_OPTIONS, GENDER_LABELS, MARITAL_LABELS, PROFILE, PROVINCES } from '../config/profile';
import { netWorth } from '../engine/economy';
import { marketContext } from '../engine/expansionEngine';
import { ageAt } from '../engine/profile';
import type { Education, GameState, Gender, MaritalStatus, NewProfileInput } from '../types/game';
import { formatGameDate, formatVnd } from '../utils/format';
import { resizeImageToDataUrl } from '../utils/image';
import { LandlordLogo } from './icons/GameSvgs';
import { Avatar, AvatarPresetGrid } from './ui/Avatar';
import { Dialog } from './ui/Dialog';

interface SplashScreenProps {
  savedGame: GameState | null;
  onContinue: () => void;
  onCreate: (input: NewProfileInput) => void;
}

const LOAD_MS = 1800;
const STATUS_STEPS = [
  { at: 0, text: 'Khởi tạo đế chế...' },
  { at: 25, text: 'Tải bản đồ TP. Hồ Chí Minh...' },
  { at: 50, text: 'Đồng bộ thị trường bất động sản...' },
  { at: 75, text: 'Kết nối sàn giao dịch & tỉ giá USD...' },
  { at: 100, text: 'Sẵn sàng!' },
];

export function SplashScreen({ savedGame, onContinue, onCreate }: SplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [creating, setCreating] = useState(!savedGame);
  const [confirmNew, setConfirmNew] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    const step = (time: number) => {
      const ratio = Math.min(1, (time - start) / LOAD_MS);
      setProgress(Math.round((1 - Math.pow(1 - ratio, 2)) * 100));
      if (ratio < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  const loaded = progress >= 100;
  const status = [...STATUS_STEPS].reverse().find((item) => progress >= item.at)?.text ?? '';

  return (
    <div className="splash-bg relative min-h-full overflow-y-auto">
      <div className="splash-grid pointer-events-none absolute inset-0" />
      <div className="relative mx-auto flex min-h-full max-w-xl flex-col items-center justify-center gap-6 px-4 py-10">
        <div className="text-center">
          <LandlordLogo size={120} className="mx-auto mb-3 animate-glow drop-shadow-[0_0_28px_rgba(245,184,61,0.45)]" />
          <h1 className="gold-glow text-4xl font-extrabold tracking-[0.18em] sm:text-5xl">LANDLORD</h1>
          <h1 className="gold-glow text-4xl font-extrabold tracking-[0.18em] sm:text-5xl">EMPIRE</h1>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-slate-400">
            <MapPinned size={14} /> Đế chế bất động sản TP. Hồ Chí Minh
          </p>
        </div>

        <div className="w-full max-w-sm">
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 shadow-[0_0_12px_rgba(245,184,61,0.7)]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              {!loaded && <Loader2 size={12} className="animate-spin" />}
              {status}
            </span>
            <span className="num">{progress}%</span>
          </div>
        </div>

        {loaded && savedGame && !creating && (
          <ContinueCard savedGame={savedGame} onContinue={onContinue} onNew={() => setConfirmNew(true)} />
        )}
        {loaded && creating && (
          <CharacterForm onCreate={onCreate} onCancel={savedGame ? () => setCreating(false) : undefined} />
        )}
      </div>

      <Dialog
        open={confirmNew}
        icon={<UserPlus className="text-rose-400" />}
        title="Tạo nhân vật mới?"
        confirmLabel="Tạo mới"
        tone="danger"
        onCancel={() => setConfirmNew(false)}
        onConfirm={() => {
          setConfirmNew(false);
          setCreating(true);
        }}
      >
        Save hiện tại sẽ bị ghi đè khi bạn bắt đầu đế chế mới.
      </Dialog>
    </div>
  );
}

function ContinueCard({ savedGame, onContinue, onNew }: { savedGame: GameState; onContinue: () => void; onNew: () => void }) {
  const { profile, player, clock } = savedGame;
  return (
    <div className="card w-full max-w-sm animate-slide-up p-5">
      <div className="flex items-center gap-3">
        <Avatar src={profile.avatar} size={56} />
        <div className="min-w-0">
          <div className="truncate text-lg font-bold">{profile.fullName}</div>
          <div className="text-xs text-slate-400">
            {profile.age} tuổi · Cấp {player.level} · {formatGameDate(clock.gameTime)}
          </div>
          <div className="num mt-0.5 text-sm text-sky-300">{formatVnd(netWorth(savedGame, marketContext(savedGame)), true)}</div>
        </div>
      </div>
      <button className="btn-gold mt-4 w-full py-3 text-base tracking-wide" onClick={onContinue}>
        <Play size={18} /> TIẾP TỤC
      </button>
      <button className="mt-2 w-full text-center text-xs text-slate-400 hover:text-slate-200" onClick={onNew}>
        Tạo nhân vật mới
      </button>
    </div>
  );
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const START_YEAR = new Date(TIME.startDate).getUTCFullYear();

function CharacterForm({ onCreate, onCancel }: { onCreate: (input: NewProfileInput) => void; onCancel?: () => void }) {
  const [form, setForm] = useState<NewProfileInput>({ ...DEFAULT_PROFILE_INPUT, fullName: '', birthDate: '2000-06-15' });
  const [error, setError] = useState('');
  const [year, month, day] = form.birthDate.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const age = ageAt(form.birthDate, TIME.startDate);

  const update = <K extends keyof NewProfileInput>(key: K, value: NewProfileInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  const setBirth = (nextYear: number, nextMonth: number, nextDay: number) => {
    const maxDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
    const safeDay = Math.min(nextDay, maxDay);
    update('birthDate', `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`);
  };

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      update('avatar', await resizeImageToDataUrl(file));
    } catch (uploadError) {
      setError((uploadError as Error).message);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (form.fullName.trim().length < 2) return setError('Vui lòng nhập họ tên (ít nhất 2 ký tự).');
    if (!form.hometown.trim()) return setError('Vui lòng nhập quê quán.');
    if (age < PROFILE.minAge || age > PROFILE.maxAge) return setError(`Tuổi khởi nghiệp phải từ ${PROFILE.minAge} đến ${PROFILE.maxAge}.`);
    onCreate(form);
  };

  return (
    <form onSubmit={onSubmit} className="card w-full animate-slide-up space-y-4 p-5">
      <div className="flex items-center gap-2">
        <Sparkles size={18} className="text-amber-300" />
        <h2 className="font-bold">Tạo hồ sơ doanh nhân</h2>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar src={form.avatar} size={72} />
          <label className="absolute -bottom-1 -right-1 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-amber-400 text-slate-950 shadow" title="Tải ảnh lên">
            <ImagePlus size={14} />
            <input type="file" accept="image/*" className="hidden" onChange={onUpload} />
          </label>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <span className="label">Chọn nhanh avatar doanh nhân</span>
          <AvatarPresetGrid value={form.avatar} onChange={(avatar) => update('avatar', avatar)} />
        </div>
      </div>

      <Field label="Họ và tên">
        <input className="input" value={form.fullName} maxLength={40} placeholder="VD: Nguyễn Minh Khôi" onChange={(event) => update('fullName', event.target.value)} />
      </Field>

      <Field label={`Ngày sinh (${age} tuổi vào 01/01/${START_YEAR})`}>
        <div className="grid grid-cols-3 gap-2">
          <select className="input" value={day} onChange={(event) => setBirth(year, month, Number(event.target.value))}>
            {range(1, daysInMonth).map((value) => (
              <option key={value} value={value}>Ngày {value}</option>
            ))}
          </select>
          <select className="input" value={month} onChange={(event) => setBirth(year, Number(event.target.value), day)}>
            {range(1, 12).map((value) => (
              <option key={value} value={value}>Tháng {value}</option>
            ))}
          </select>
          <select className="input" value={year} onChange={(event) => setBirth(Number(event.target.value), month, day)}>
            {range(START_YEAR - PROFILE.maxAge, START_YEAR - PROFILE.minAge).reverse().map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
      </Field>

      <Field label="Giới tính">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-950/60 p-1">
          {(Object.keys(GENDER_LABELS) as Gender[]).map((gender) => (
            <button
              key={gender}
              type="button"
              onClick={() => update('gender', gender)}
              className={`rounded-lg py-1.5 text-sm font-semibold transition ${form.gender === gender ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {GENDER_LABELS[gender]}
            </button>
          ))}
        </div>
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Quê quán">
          <input className="input" list="province-list" value={form.hometown} onChange={(event) => update('hometown', event.target.value)} />
          <datalist id="province-list">
            {PROVINCES.map((province) => (
              <option key={province} value={province} />
            ))}
          </datalist>
        </Field>
        <Field label="Học vấn">
          <select className="input" value={form.education} onChange={(event) => update('education', event.target.value as Education)}>
            {EDUCATION_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Tình trạng hôn nhân">
          <select className="input" value={form.maritalStatus} onChange={(event) => update('maritalStatus', event.target.value as MaritalStatus)}>
            {(Object.keys(MARITAL_LABELS) as MaritalStatus[]).map((status) => (
              <option key={status} value={status}>{MARITAL_LABELS[status]}</option>
            ))}
          </select>
        </Field>
        <div className="flex items-end text-[11px] text-slate-500">Học vấn cao giúp điểm tín dụng khởi đầu tốt hơn.</div>
      </div>

      {error && <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">{error}</p>}

      <button type="submit" className="btn-gold w-full py-3 text-base tracking-wide">
        <Crown size={18} /> BẮT ĐẦU ĐẾ CHẾ
      </button>
      {onCancel && (
        <button type="button" className="w-full text-center text-xs text-slate-400 hover:text-slate-200" onClick={onCancel}>
          Quay lại save hiện tại
        </button>
      )}
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
