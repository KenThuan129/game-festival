# Kiến trúc PixelCon

## Tổng quan

```
shared/   Logic dùng chung client + server (một nguồn sự thật)
  config.js        hằng số: kích thước thế giới, tốc độ, mạng, giới hạn
  protocol.js      mã tin nhắn WebSocket + PROTOCOL_VERSION
  districts.js     10 khu phố, điểm mốc, 4 sân khấu
  schedule.js      lịch sự kiện tất định theo đồng hồ server
  world/layout.js  sinh bản đồ tất định từ seed + số booth mỗi khu; va chạm, vùng, điểm dịch chuyển
  world/spatial.js lưới không gian để truy vấn nhanh
server/
  index.js         ghép mọi thứ: HTTP, static, API, WebSocket
  config.js        đọc biến môi trường
  lib/             log JSON, rate limit, tiện ích HTTP + header bảo mật
  http/            router, static (nén br/gzip sẵn, ETag)
  api/routes.js    toàn bộ REST API
  services/        catalog (tìm kiếm, phân trang), users, forum, world
  data/            JsonStore + dữ liệu mẫu
  realtime/        ws.js (RFC 6455), room.js (phòng, AOI, chống gian lận)
client/
  index.html, css/ (tokens → base → hud → panels), manifest
  js/core/         store (trạng thái + bus), api, net, input, util
  js/render/       renderer, chunk cache, painter, overview, sprites
  js/game/         session (dự đoán, nội suy), effects, ambient (xe, người qua đường)
  js/ui/           modal, toast, hud, chat, join, palette, bigmap, store, events, forum, help, minigames, nav
test/              node --test
tools/loadtest.mjs giả lập N người chơi
```

Quy tắc: client và server dùng chung `shared/` qua đường dẫn `/shared/...`, nên bản đồ, va chạm, lịch sự kiện luôn khớp nhau mà không phải gửi qua mạng. Server chỉ gửi `layout` (seed + số booth mỗi khu, vài trăm byte) và client tự dựng thế giới.

## Mở rộng tới 1000 người

- **Vùng nhìn thấy (AOI):** server chia thế giới thành ô 256 px; mỗi người chỉ nhận người chơi trong khung nhìn của mình (+ lề), tìm từ gần ra xa, tối đa 40–120 người tuỳ tải.
- **Snapshot dạng delta:** mỗi tick chỉ gửi người mới xuất hiện (`a`), người đã di chuyển (`u`), người rời đi (`r`). Chuỗi JSON của từng người được cache và dùng lại cho mọi người nhận trong cùng tick.
- **Chống nghẽn:** khi bộ đệm socket đầy, snapshot bị bỏ qua (gửi lại ở tick sau), quá 4 MB thì ngắt kết nối. Khi đông, snapshot được chia lượt (stagger) để mỗi tick không quá tải.
- **Server có thẩm quyền:** kiểm tra tốc độ, va chạm, thời gian hồi dịch chuyển, giới hạn chat/cảm xúc bằng token bucket; chat toàn server 1 tin / 6 giây.
- **REST phân trang:** store, thư viện, diễn đàn trả từng trang (tối đa 60). Danh sách booth gọn cho bản đồ có ETag (304 khi không đổi).
- **Static:** nén sẵn brotli/gzip khi khởi động, ETag, header bảo mật (CSP chặn script ngoài).

Đo được (1000 bot dồn cùng một chỗ, trường hợp xấu nhất): tick 20–40 ms trên ngân sách 66 ms, RAM ~175 MB, 0 lỗi. Client ở giữa 950 người: 60 FPS, ~73 người hiển thị.

## Hiệu năng client

- Bản đồ vẽ sẵn theo chunk 512 px (lớp nền + lớp tán cây phủ trên người), cache LRU 48 chunk, mỗi khung hình chỉ vẽ thêm trong 6 ms, chunk xung quanh được vẽ trước.
- Chữ (biển hiệu, tên) vẽ ở độ phân giải màn hình và cache thành ảnh; khi đông chỉ hiện tên người ở gần.
- Zoom theo số nguyên, DPR tối đa 2 để ảnh pixel sắc nét mà không tốn GPU trên màn hình 3x.
- Dự đoán di chuyển phía client, nội suy người khác, gửi vị trí 15 lần/giây.

## UI/UX

- Định vị: tìm kiếm nhanh (Ctrl+K) cho booth, game, sự kiện, khu phố; bản đồ lớn kéo/zoom/chạm để chỉ đường; mũi tên vàng dẫn đường; "Tới ngay" để dịch chuyển; minimap; chip vị trí hiện tại.
- Sự kiện: thẻ LIVE luôn hiện, lịch 4 sân khấu, nhắc lịch 1 phút trước (lưu trên máy), xem trực tiếp có công bố người thắng giải.
- Responsive: máy tính (thanh nav trên), máy tính bảng (nav rút gọn icon), điện thoại (sheet toàn màn hình + thanh tab dưới, cần điều khiển ảo, nút E lớn), màn hình ngang thấp, safe area của iPhone, `prefers-reduced-motion`.
- Bàn phím: mọi bảng có phím tắt, Esc lùi một bước, focus được giữ trong modal.

## Thêm tính năng mới

- Bảng mới: tạo `client/js/ui/<tên>.js` xuất hàm `open...()` dùng `modal.open(title, render, { key })`, thêm vào `ACTIONS` trong `main.js` và (nếu cần) phím tắt trong `core/input.js`.
- Tin nhắn realtime mới: thêm mã vào `shared/protocol.js`, tăng `PROTOCOL_VERSION` nếu thay đổi không tương thích (client cũ sẽ được nhắc tải lại), xử lý trong `server/realtime/room.js` và `client/js/game/session.js`.
- API mới: khai báo trong `server/api/routes.js`, logic trong `server/services/`.

## Khi cần vượt 1000 người

1. Chạy nhiều tiến trình, mỗi tiến trình một "instance" của hội chợ (1000 người/instance), cân bằng tải theo phiên dính (sticky) ở `/ws`.
2. Chuyển `JsonStore` sang PostgreSQL (người dùng, đánh giá, diễn đàn) và Redis (bảng xếp hạng, pub/sub thông báo toàn cục giữa các instance).
3. Thêm đăng nhập (hiện định danh bằng UUID lưu trên trình duyệt) và thanh toán thật.
4. Khi cần engine lớn hơn: client Phaser 4 + realtime Colyseus vẫn dùng lại được `shared/` (bản đồ, lịch, giao thức).
