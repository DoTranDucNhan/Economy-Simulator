# 🏙️ Landlord Empire – Đế chế Bất động sản trên bản đồ thật

Web game mô phỏng đầu tư bất động sản phong cách *location-based tycoon*: quét các địa điểm **thật** quanh bạn, mua cổ phần, thu tiền thuê theo thời gian thực, nâng cấp, đấu giá với nhà đầu tư AI và nâng kỹ năng tài phiệt.

**Tech:** React 18 · TypeScript · Vite · Tailwind CSS · Lucide React · Leaflet/OpenStreetMap · Google Maps (tuỳ chọn)

## 🚀 Chạy ngay

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Không cần API key: game tự dùng **Leaflet + OpenStreetMap (CartoDB Voyager) + Overpass API**. Nếu mạng lỗi, game tự sinh bộ địa điểm mẫu quanh vị trí để không bao giờ trống.

### Dùng Google Maps (tuỳ chọn)

```bash
cp .env.example .env
```

Điền `VITE_GOOGLE_MAPS_API_KEY` (bật *Maps JavaScript API* + *Places API (New)*), rồi chạy lại `npm run dev`. Nếu key lỗi, game tự quay về OpenStreetMap.

## 🎮 Cách chơi

| Tab | Chức năng |
| --- | --- |
| **Bản đồ** | Radar quét POI thật quanh trạm quản lý. Bấm ghim/danh sách để mua cổ phần. Bấm lên bản đồ hoặc tìm kiếm để di chuyển trạm (miễn phí trong 2 km), nút GPS để về vị trí thật. |
| **Danh mục** | Xem lợi nhuận từng BĐS, mua thêm cổ phần, lắp nâng cấp (+10% → +25% tiền thuê), bán cho Ngân hàng (80%) hoặc đưa lên sàn đấu giá. |
| **Sàn GD** | Đấu giá với AI (trả giá +5%, tiền được ký quỹ và hoàn lại nếu bị trả đè), theo dõi phiên của bạn, chấp nhận/từ chối đề nghị mua 110–150%. |
| **Kỹ năng** | 5 kỹ năng Lv.1 → Lv.10 nâng bằng 🪙: Chủ đất, Nhà cải tiến, Kế toán, Thám hiểm, Tài phiệt. |
| **Tài chính** | Báo cáo thu/chi, thống kê trọn đời, lịch sử giao dịch, bật/tắt âm thanh, xuất/nhập Save JSON, chơi lại. |

- **1 giờ thực tế = 1 ngày kinh doanh** (1 chu kỳ thu tiền đầy đủ).
- Tiền thuê chảy vào **két** (sức chứa = 2h thu nhập, tăng theo kỹ năng Tài phiệt) – nhớ bấm *Thu tiền thuê*.
- Mua xong, BĐS mất 10–60 giây **làm giấy tờ** trước khi sinh lời (hoàn tất ngay bằng 🪙).
- Đóng tab rồi quay lại: nhận **thu nhập khi vắng mặt** (tối đa 12 giờ).
- Lên cấp nhận tiền mặt + Xu vàng; XP đến từ mua bán, thu tiền, đấu giá.

## 📐 Công thức cân bằng (`src/config/balance.ts`)

```
BaseRentPerDay   = Value × 0.08 × (1 + FootTrafficBonus[0..0.5])
Maintenance      = BaseRent × 0.25 × (1 − AccountantBonus)
NetProfit        = BaseRent × Own% × (1 + Upgrade + Innovator) − Maintenance × Own%
```

## 🗂️ Cấu trúc

```
src/
├── types/game.ts              # Toàn bộ interface
├── config/balance.ts          # Bảng giá, kỹ năng, nâng cấp, hằng số
├── services/mapService.ts     # Google Places / Overpass / POI mẫu / geocode / GPS
├── engine/
│   ├── economy.ts             # Pure functions: định giá, dòng tiền, ROI, AI offer/listing
│   ├── actions.ts             # Chuyển trạng thái thuần: mua, bán, đấu giá, tick
│   ├── storage.ts             # Lưu/tải/xuất/nhập save
│   └── audio.ts               # Âm thanh Web Audio API
├── hooks/useGameEngine.ts     # State, vòng lặp 1s, offline, auto-save
├── components/
│   ├── map/                   # WorldMap, LeafletMap, GoogleMap, pins
│   ├── hud/                   # TopHud, BottomNav
│   ├── panels/                # Buy drawer, Nearby list, Portfolio, Marketplace, Skills, Finance
│   └── ui/                    # Sheet, Dialog, Toasts, Stat, CategoryIcon
└── App.tsx
```

Tất cả tên địa điểm mẫu và nhà đầu tư AI là hư cấu. Dữ liệu bản đồ © OpenStreetMap contributors / © CARTO / © Google.
