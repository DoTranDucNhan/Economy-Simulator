# Landlord Empire – Đế chế Bất động sản TP. Hồ Chí Minh

Web game mô phỏng đầu tư bất động sản phong cách *location-based tycoon* tại **TP. Hồ Chí Minh**: tạo hồ sơ doanh nhân, quét các địa điểm **thật** quanh trạm quản lý, mua cổ phần bằng **VNĐ**, thu tiền thuê theo **lịch game có tốc độ 1x–8x**, chống **lạm phát** bằng **USD**, đấu giá với nhà đầu tư AI và nâng kỹ năng tài phiệt.

**Tech:** React 18 · TypeScript · Vite · Tailwind CSS · Lucide React · Leaflet + ảnh tile Google Maps · OpenStreetMap/Google Places

## Chạy ngay

```bash
npm install
npm run dev
```

Mở http://localhost:5173 → màn hình chờ → tạo nhân vật (hoặc **TIẾP TỤC** nếu đã có save).

- **Bản đồ:** ảnh tile Google Maps trong Leaflet, 2 lớp *Bản đồ* / *Vệ tinh*.
  Lưu ý: tải ảnh tile trực tiếp không phải API chính thức của Google – vi phạm điều khoản sử dụng và có thể bị chặn. Chỉ nên dùng cho demo/dự án cá nhân.
- **Địa điểm:** OpenStreetMap (Overpass API); mất mạng thì tự sinh địa điểm mẫu.
- **Google Places (tuỳ chọn):** `cp .env.example .env`, điền `VITE_GOOGLE_MAPS_API_KEY`.

### Vùng chơi: TP.HCM mới

TP.HCM sau sáp nhập (1/7/2025) = TP.HCM cũ + Bình Dương + Bà Rịa – Vũng Tàu (kể cả Côn Đảo). Ranh giới là đa giác **gần đúng** trong `src/config/region.ts`.

## Hệ thống chính

| Hệ thống | Chi tiết |
| --- | --- |
| **Thời gian** | Lịch bắt đầu `01/01/2026 08:00`. Ở 1x: **1 ngày game = 6 phút thực** (15 giây thực = 1 giờ game). Tốc độ `⏸ / 1x / 2x / 4x / 6x / 8x` trên HUD; pause dừng mọi thứ (tiền thuê, giấy tờ, đấu giá). |
| **Tiền tệ** | Tiền chính **VNĐ** (khởi đầu 1,2 Tỷ ₫); **USD** (khởi đầu $500) dùng nâng kỹ năng, đẩy nhanh giấy tờ, mua landmark. |
| **Tỉ giá** | Bắt đầu 25.400 ₫/USD, biến động −0,3%…+0,4%/ngày, xu hướng tăng theo lạm phát. Đổi tiền phí 1,5%. |
| **Lạm phát** | 3,0%–5,5%/năm theo chu kỳ 4 năm, tích luỹ vào **CPI**. Giá BĐS, tiền thuê, bảo trì đều nhân CPI. |
| **Hồ sơ** | Họ tên, ngày sinh (tuổi tự tăng vào sinh nhật + quà $100), giới tính, quê quán, học vấn, hôn nhân, điểm tín dụng 300–850, danh hiệu tự động, nhật ký cột mốc. Avatar: 4 mẫu có sẵn hoặc tải ảnh (tự nén 128×128). |
| **Vắng mặt** | Đóng tab > 2 phút: lịch chạy ở 1x, tối đa 12 giờ game, thu nhập cộng thẳng tiền mặt. |

### Định giá theo hạng (giá gốc, CPI = 1)

| Hạng | Loại hình | Giá trị 100% |
| --- | --- | --- |
| 1 – Quán nhỏ | Cà phê, quán ăn, tạp hoá, dịch vụ | 250 Tr – 800 Tr ₫ |
| 2 – Kinh doanh vừa | Nhà hàng, siêu thị mini, gym | 1 – 3,5 Tỷ ₫ |
| 3 – Tổ chức lớn | Khách sạn, trường học, bệnh viện | 5 – 15 Tỷ ₫ |
| 4 – Landmark | TTTM, công viên lớn, địa danh | 20 – 100 Tỷ ₫ |

```
BaseRentPerDay = Value × CPI × 0.08 × (1 + FootTrafficBonus)
Maintenance    = BaseRent × 0.25 × (1 − AccountantBonus)
NetProfit      = BaseRent × Own% × (1 + Upgrade + Innovator) − Maintenance × Own%
```

## Cấu trúc

```
src/
├── types/game.ts               # Toàn bộ interface (GameState, PlayerProfile, MacroState...)
├── config/
│   ├── balance.ts              # Giá VNĐ, thời gian, kỹ năng, nâng cấp, sàn, tỉ giá, lạm phát
│   ├── profile.ts              # Học vấn, tỉnh thành, tín dụng, cột mốc
│   └── region.ts               # Ranh giới TP.HCM mới
├── engine/
│   ├── economy.ts              # Pure functions: định giá (CPI), dòng tiền, ROI, AI listing/offer
│   ├── macroEconomy.ts         # Lạm phát, CPI, tỉ giá, báo giá đổi tiền
│   ├── profile.ts              # Tuổi, sinh nhật, danh hiệu, cột mốc
│   ├── actions.ts              # Chuyển trạng thái thuần + tick theo đồng hồ game
│   ├── storage.ts              # Lưu/tải/xuất/nhập save (v2)
│   └── audio.ts                # Âm thanh Web Audio API
├── hooks/useGameEngine.ts      # State, vòng lặp 0,5s, offline, auto-save
├── services/mapService.ts      # Overpass / Google Places / POI mẫu / geocode / GPS
├── components/
│   ├── SplashScreen.tsx        # Màn hình chờ + tạo nhân vật
│   ├── icons/GameSvgs.tsx      # Logo, tờ tiền VNĐ/USD, két, ghim 4 cấp, avatar preset
│   ├── hud/                    # TopHud (module card), BottomNav (floating dock)
│   ├── map/                    # WorldMap, LeafletMap, GooglePlacesBridge, pins
│   ├── panels/                 # Buy drawer, Radar list, Portfolio, Marketplace, Skills, Finance, Profile, Exchange
│   └── ui/                     # Sheet, Modal, Dialog, Toasts, KpiCard, Sparkline, Avatar...
└── App.tsx
```

Save cũ (phiên bản dùng $) không tương thích với hệ VNĐ mới – game sẽ yêu cầu tạo nhân vật mới.
Tên địa điểm mẫu và nhà đầu tư AI là hư cấu. Ảnh bản đồ © Google · Dữ liệu địa điểm © OpenStreetMap contributors / © Google.
