import React from 'react';

interface SvgProps {
  className?: string;
  size?: number;
}

/** 1. LOGO CHÍNH CHO MÀN HÌNH CHỜ (SPLASH SCREEN) */
export const LandlordLogo: React.FC<SvgProps> = ({ className = '', size = 96 }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" fill="none" className={className}>
    <defs>
      <linearGradient id="le-logo-gold" x1="20" y1="10" x2="100" y2="110" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="le-logo-glass" x1="40" y1="35" x2="80" y2="105" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.95" />
      </linearGradient>
      <radialGradient id="le-logo-glow" cx="60" cy="60" r="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
      </radialGradient>
    </defs>

    <circle cx="60" cy="60" r="56" fill="url(#le-logo-glow)" />
    <path
      d="M60 8L105 34V86L60 112L15 86V34L60 8Z"
      fill="#0F172A"
      stroke="url(#le-logo-gold)"
      strokeWidth="2.5"
    />
    <path d="M44 33L48 22L55 28L60 18L65 28L72 22L76 33H44Z" fill="url(#le-logo-gold)" />
    <rect x="30" y="58" width="16" height="36" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
    <rect x="74" y="52" width="16" height="42" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
    <path d="M46 94V40L60 34L74 40V94H46Z" fill="url(#le-logo-glass)" stroke="url(#le-logo-gold)" strokeWidth="1.5" />
    <line x1="60" y1="34" x2="60" y2="94" stroke="#FDE68A" strokeOpacity="0.35" strokeWidth="1.2" />
    <g fill="#FDE68A" fillOpacity="0.85">
      <rect x="51" y="45" width="5" height="3.5" rx="0.8" />
      <rect x="64" y="45" width="5" height="3.5" rx="0.8" />
      <rect x="51" y="54" width="5" height="3.5" rx="0.8" />
      <rect x="64" y="54" width="5" height="3.5" rx="0.8" />
      <rect x="51" y="63" width="5" height="3.5" rx="0.8" />
      <rect x="64" y="63" width="5" height="3.5" rx="0.8" />
      <rect x="51" y="72" width="5" height="3.5" rx="0.8" />
      <rect x="64" y="72" width="5" height="3.5" rx="0.8" />
    </g>
    <rect x="25" y="92" width="70" height="4" rx="2" fill="url(#le-logo-gold)" />
  </svg>
);

/** 2. ICON TIỀN VIỆT NAM (XẤP TIỀN POLYMER 500K XANH LƠ ĐẶC TRƯNG) */
export const VndBillSvg: React.FC<SvgProps> = ({ className = '', size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className}>
    <defs>
      <linearGradient id="le-vnd-bill-bg" x1="3" y1="9" x2="33" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="55%" stopColor="#0EA5E9" />
        <stop offset="100%" stopColor="#0369A1" />
      </linearGradient>
      <linearGradient id="le-vnd-bill-back" x1="3" y1="6" x2="33" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0284C7" />
        <stop offset="100%" stopColor="#0C4A6E" />
      </linearGradient>
    </defs>
    <g transform="rotate(-9 18 18)">
      <rect x="3" y="9" width="30" height="18" rx="2.5" fill="url(#le-vnd-bill-back)" stroke="#7DD3FC" strokeOpacity="0.6" strokeWidth="1" />
    </g>
    <rect x="3" y="10" width="30" height="18" rx="2.5" fill="url(#le-vnd-bill-bg)" stroke="#E0F2FE" strokeWidth="1.2" />
    <rect x="5.2" y="12.2" width="25.6" height="13.6" rx="1.2" stroke="#ECFEFF" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="2 1" />
    <rect x="24.2" y="13.8" width="4.6" height="10.4" rx="1.2" fill="#082F49" fillOpacity="0.55" stroke="#BAE6FD" strokeWidth="0.8" />
    <path d="M8.5 13.8L9 15L10.3 15.1L9.3 15.9L9.6 17.2L8.5 16.5L7.4 17.2L7.7 15.9L6.7 15.1L8 15L8.5 13.8Z" fill="#FDE047" />
    <circle cx="16.2" cy="19" r="5.3" fill="#0369A1" fillOpacity="0.6" stroke="#E0F2FE" strokeWidth="0.9" />
    <text x="16.2" y="22.8" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900" fontFamily="sans-serif">₫</text>
  </svg>
);

/** 3. ICON ĐÔ LA MỸ (XẤP TỜ $100 GREENBACK CỔ ĐIỂN) */
export const UsdBillSvg: React.FC<SvgProps> = ({ className = '', size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className}>
    <defs>
      <linearGradient id="le-usd-bill-bg" x1="3" y1="10" x2="33" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#DCFCE7" />
        <stop offset="45%" stopColor="#4ADE80" />
        <stop offset="100%" stopColor="#15803D" />
      </linearGradient>
      <linearGradient id="le-usd-bill-back" x1="3" y1="7" x2="33" y2="25" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#16A34A" />
        <stop offset="100%" stopColor="#14532D" />
      </linearGradient>
    </defs>
    <g transform="rotate(-9 18 18)">
      <rect x="3" y="9" width="30" height="18" rx="2.5" fill="url(#le-usd-bill-back)" stroke="#86EFAC" strokeOpacity="0.6" strokeWidth="1" />
    </g>
    <rect x="3" y="10" width="30" height="18" rx="2.5" fill="url(#le-usd-bill-bg)" stroke="#DCFCE7" strokeWidth="1.2" />
    <rect x="23" y="10.6" width="2.4" height="16.8" fill="#0284C7" fillOpacity="0.45" />
    <rect x="5.2" y="12.2" width="25.6" height="13.6" rx="1.2" stroke="#052E16" strokeOpacity="0.55" strokeWidth="1" />
    <circle cx="7.4" cy="14.4" r="1.1" fill="#14532D" fillOpacity="0.7" />
    <circle cx="28.6" cy="14.4" r="1.1" fill="#14532D" fillOpacity="0.7" />
    <circle cx="7.4" cy="23.6" r="1.1" fill="#14532D" fillOpacity="0.7" />
    <circle cx="28.6" cy="23.6" r="1.1" fill="#14532D" fillOpacity="0.7" />
    <ellipse cx="17.2" cy="19" rx="5.4" ry="6.2" fill="#ECFDF5" stroke="#14532D" strokeWidth="1.2" />
    <text x="17.2" y="23" textAnchor="middle" fill="#14532D" fontSize="11.5" fontWeight="900" fontFamily="sans-serif">$</text>
  </svg>
);

export const VndCoinSvg = VndBillSvg;
export const UsdCoinSvg = UsdBillSvg;

/** 4. ICON KÉT THU TIỀN THUÊ (CYAN VAULT) */
export const RentVaultSvg: React.FC<SvgProps> = ({ className = '', size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
    <defs>
      <linearGradient id="le-vault-grad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#22D3EE" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>
    <rect x="4" y="5" width="24" height="22" rx="4" fill="#0F172A" stroke="url(#le-vault-grad)" strokeWidth="2" />
    <circle cx="16" cy="16" r="6" stroke="#38BDF8" strokeWidth="2" />
    <circle cx="16" cy="16" r="2" fill="#22D3EE" />
    <line x1="16" y1="10" x2="16" y2="13" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="22" y1="16" x2="19" y2="16" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="10" y1="16" x2="13" y2="16" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** 5. GHIM BẢN ĐỒ PHÂN HẠNG 4 CẤP (DÙNG CHO LEAFLET / GOOGLE MAPS) */
export type PinTier = 'small' | 'medium' | 'org' | 'landmark';

const PIN_THEMES: Record<PinTier, { from: string; to: string; stroke: string; label: string }> = {
  small: { from: '#38BDF8', to: '#0284C7', stroke: '#BAE6FD', label: '•' },
  medium: { from: '#C084FC', to: '#7E22CE', stroke: '#E9D5FF', label: '◆' },
  org: { from: '#FB923C', to: '#C2410C', stroke: '#FED7AA', label: '▲' },
  landmark: { from: '#FDE047', to: '#D97706', stroke: '#FEF9C3', label: '★' },
};

export const MapPinSvg: React.FC<{ tier: PinTier; owned?: boolean; size?: number }> = ({
  tier,
  owned = false,
  size = 34,
}) => {
  const theme = PIN_THEMES[tier];
  const gradId = `le-pin-${tier}-${owned ? 'owned' : 'free'}`;
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 36 44" fill="none">
      <defs>
        <linearGradient id={gradId} x1="6" y1="2" x2="30" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={owned ? '#34D399' : theme.from} />
          <stop offset="100%" stopColor={owned ? '#047857' : theme.to} />
        </linearGradient>
      </defs>
      <ellipse cx="18" cy="41" rx="7" ry="2.5" fill="#000000" fillOpacity="0.35" />
      <path
        d="M18 2C9.7 2 3 8.7 3 17C3 27.5 18 40 18 40C18 40 33 27.5 33 17C33 8.7 26.3 2 18 2Z"
        fill={`url(#${gradId})`}
        stroke={owned ? '#A7F3D0' : theme.stroke}
        strokeWidth="2"
      />
      <circle cx="18" cy="16.5" r="8.5" fill="#0F172A" fillOpacity="0.88" />
      <text x="18" y="20.5" textAnchor="middle" fill={owned ? '#34D399' : theme.from} fontSize="11" fontWeight="700">
        {owned ? '✓' : theme.label}
      </text>
    </svg>
  );
};

/** 6. BỘ 4 AVATAR DOANH NHÂN PRESET (DATA URI LƯU THẲNG VÀO PROFILE) */
const encodeSvg = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const PRESET_AVATARS = [
  {
    id: 'ceo-male',
    label: 'Doanh nhân Nam',
    src: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
        <rect width="128" height="128" rx="64" fill="url(#g1)"/>
        <path d="M24 128c4-28 20-40 40-40s36 12 40 40" fill="#1E293B"/>
        <path d="M52 88l12 22 12-22" fill="#F8FAFC"/>
        <path d="M61 92h6l2 22-5 6-5-6z" fill="#F59E0B"/>
        <circle cx="64" cy="54" r="24" fill="#FDBA74"/>
        <path d="M40 50c0-18 12-26 24-26s24 8 24 24c-6-8-14-10-24-10s-18 4-24 12z" fill="#0F172A"/>
        <rect x="48" y="49" width="13" height="7" rx="3" fill="#0F172A"/>
        <rect x="67" y="49" width="13" height="7" rx="3" fill="#0F172A"/>
        <line x1="61" y1="52" x2="67" y2="52" stroke="#0F172A" stroke-width="2"/>
      </svg>
    `),
  },
  {
    id: 'ceo-female',
    label: 'Nữ Tổng tài',
    src: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#581C87"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
        <rect width="128" height="128" rx="64" fill="url(#g2)"/>
        <path d="M36 52c0-20 12-30 28-30s28 10 28 30v42H36z" fill="#1E1B4B"/>
        <path d="M26 128c4-26 18-38 38-38s34 12 38 38" fill="#E11D48"/>
        <path d="M54 90l10 18 10-18" fill="#FFF1F2"/>
        <circle cx="64" cy="54" r="22" fill="#FED7AA"/>
        <path d="M42 48c8-12 20-16 44-4-4-14-14-20-22-20s-20 8-22 24z" fill="#1E1B4B"/>
        <circle cx="56" cy="54" r="2.5" fill="#0F172A"/>
        <circle cx="72" cy="54" r="2.5" fill="#0F172A"/>
        <path d="M58 65q6 4 12 0" stroke="#BE123C" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'tech-founder',
    label: 'Nhà đầu tư Công nghệ',
    src: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#065F46"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
        <rect width="128" height="128" rx="64" fill="url(#g3)"/>
        <path d="M26 128c4-26 18-38 38-38s34 12 38 38" fill="#334155"/>
        <path d="M50 90h28v38H50z" fill="#0F172A"/>
        <circle cx="64" cy="54" r="23" fill="#FDBA74"/>
        <path d="M41 48c2-16 14-24 25-24 14 0 22 10 21 24-8-6-18-8-26-6-8 2-14 2-20 6z" fill="#312E81"/>
        <circle cx="55" cy="54" r="6" fill="none" stroke="#38BDF8" stroke-width="2.5"/>
        <circle cx="73" cy="54" r="6" fill="none" stroke="#38BDF8" stroke-width="2.5"/>
        <line x1="61" y1="54" x2="67" y2="54" stroke="#38BDF8" stroke-width="2"/>
      </svg>
    `),
  },
  {
    id: 'mogul-gold',
    label: 'Tỷ phú Hoàng kim',
    src: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <defs><linearGradient id="g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#92400E"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
        <rect width="128" height="128" rx="64" fill="url(#g4)"/>
        <path d="M24 128c4-28 20-40 40-40s36 12 40 40" fill="#0F172A"/>
        <path d="M44 92l20 26 20-26" fill="none" stroke="#F59E0B" stroke-width="3"/>
        <circle cx="64" cy="56" r="23" fill="#FED7AA"/>
        <path d="M44 36l6-12 8 7 6-11 6 11 8-7 6 12z" fill="#FBBF24"/>
        <circle cx="56" cy="55" r="2.8" fill="#0F172A"/>
        <circle cx="72" cy="55" r="2.8" fill="#0F172A"/>
        <path d="M56 67q8 5 16 0" stroke="#92400E" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </svg>
    `),
  },
];
