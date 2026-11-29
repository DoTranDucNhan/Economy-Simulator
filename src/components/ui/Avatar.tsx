import { PRESET_AVATARS } from '../icons/GameSvgs';

/** `preset:<n>` (mặc định trong config) được quy về data URI tương ứng của PRESET_AVATARS. */
export function resolveAvatarSrc(src: string): string {
  if (!src.startsWith('preset:')) return src;
  const index = Number(src.slice(7)) || 0;
  return PRESET_AVATARS[index % PRESET_AVATARS.length].src;
}

interface AvatarProps {
  src: string;
  size?: number;
  className?: string;
}

export function Avatar({ src, size = 40, className = '' }: AvatarProps) {
  return (
    <div className={`shrink-0 overflow-hidden rounded-full bg-slate-800 ring-2 ring-white/15 ${className}`} style={{ width: size, height: size }}>
      <img src={resolveAvatarSrc(src)} alt="Avatar" className="h-full w-full object-cover" draggable={false} />
    </div>
  );
}

interface AvatarPickerProps {
  value: string;
  onChange: (avatar: string) => void;
}

/** Bộ chọn nhanh 4 avatar doanh nhân; giá trị lưu thẳng data URI vào hồ sơ. */
export function AvatarPresetGrid({ value, onChange }: AvatarPickerProps) {
  const selected = resolveAvatarSrc(value);
  return (
    <div className="grid grid-cols-4 gap-2">
      {PRESET_AVATARS.map((preset) => {
        const active = selected === preset.src;
        return (
          <button
            key={preset.id}
            type="button"
            title={preset.label}
            onClick={() => onChange(preset.src)}
            className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${
              active ? 'border-amber-400/70 bg-amber-400/10' : 'border-transparent hover:bg-white/5'
            }`}
            aria-label={`Chọn avatar ${preset.label}`}
          >
            <Avatar src={preset.src} size={40} className={active ? 'ring-amber-400' : ''} />
            <span className="w-full truncate text-center text-[10px] text-slate-400">{preset.label}</span>
          </button>
        );
      })}
    </div>
  );
}
