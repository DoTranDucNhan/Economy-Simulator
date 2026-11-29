# 🏙️ Landlord Empire – Đế chế Bất động sản trên bản đồ thật

Web game mô phỏng đầu tư bất động sản phong cách *location-based tycoon* tại **TP. Hồ Chí Minh**: quét các địa điểm **thật** quanh trạm quản lý, mua cổ phần, thu tiền thuê theo thời gian thực, nâng cấp, đấu giá với nhà đầu tư AI và nâng kỹ năng tài phiệt.

**Tech:** React 18 · TypeScript · Vite · Tailwind CSS · Lucide React · Leaflet + ảnh tile Google Maps · OpenStreetMap/Google Places

## 🚀 Chạy ngay

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Không cần API key:

- **Bản đồ:** ảnh tile Google Maps hiển thị trong Leaflet, có 2 lớp *Bản đồ* / *Vệ tinh* (nút trên bản đồ).
  ⚠️ Đây là cách tải ảnh tile trực tiếp, không phải API chính thức của Google – vi phạm điều khoản sử dụng của Google và có thể bị chặn. Chỉ nên dùng cho demo/dự án cá nhân.
- **Địa điểm:** lấy từ OpenStreetMap (Overpass API). Nếu mạng lỗi, game tự sinh bộ địa điểm mẫu để không bao giờ trống.

### Vùng chơi: TP.HCM mới

Game chỉ hoạt động trong **TP. Hồ Chí Minh sau sáp nhập (1/7/2025)** = TP.HCM cũ + Bình Dương + Bà Rịa – Vũng Tàu (kể cả Côn Đảo). Ranh giới là đa giác **gần đúng** trong `src/config/region.ts` (sai số vài km ở vùng giáp ranh). Bản đồ bị khoá trong khung TP.HCM, vùng ngoài được phủ tối; không thể đặt trạm, tìm kiếm hay nhận địa điểm ngoài ranh giới. GPS ở ngoài TP.HCM thì trạm giữ nguyên vị trí (mặc định Q.1).

### Lấy địa điểm từ Google Places (tuỳ chọn)

```bash
cp .env.example .env
```

Điền `VITE_GOOGLE_MAPS_API_KEY` (bật *Maps JavaScript API*, *Places API (New)*, *Geocoding API*), rồi chạy lại `npm run dev`. Key chỉ dùng cho dữ liệu địa điểm & tìm kiếm; nếu key lỗi, game tự quay về OpenStreetMap.

## 🎮 Cách chơi

| Tab | Chức năng |
| --- | --- |
| **Bản đồ** | Radar quét POI thật quanh trạm quản lý. Bấm ghim/danh sách để mua cổ phần. Bấm lên bản đồ hoặc tìm địa chỉ trong TP.HCM để di chuyển trạm (miễn phí trong 2 km), nút GPS để về vị trí thật, nút đổi lớp Bản đồ/Vệ tinh. |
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
├── utils/geo.ts               # Kiểm tra điểm nằm trong TP.HCM
├── types/game.ts              # Toàn bộ interface
├── config/balance.ts          # Bảng giá, kỹ năng, nâng cấp, hằng số
├── config/region.ts           # Ranh giới TP.HCM mới (đa giác gần đúng)
├── services/mapService.ts     # Google Places / Overpass / POI mẫu / geocode / GPS
├── engine/
│   ├── economy.ts             # Pure functions: định giá, dòng tiền, ROI, AI offer/listing
│   ├── actions.ts             # Chuyển trạng thái thuần: mua, bán, đấu giá, tick
│   ├── storage.ts             # Lưu/tải/xuất/nhập save
│   └── audio.ts               # Âm thanh Web Audio API
├── hooks/useGameEngine.ts     # State, vòng lặp 1s, offline, auto-save
├── components/
│   ├── map/                   # WorldMap, LeafletMap (tile Google), GooglePlacesBridge, pins
│   ├── hud/                   # TopHud, BottomNav
│   ├── panels/                # Buy drawer, Nearby list, Portfolio, Marketplace, Skills, Finance
│   └── ui/                    # Sheet, Dialog, Toasts, Stat, CategoryIcon
└── App.tsx
```

Tất cả tên địa điểm mẫu và nhà đầu tư AI là hư cấu. Ảnh bản đồ © Google · Dữ liệu địa điểm © OpenStreetMap contributors / © Google.
