# PixelCon · Hội chợ game pixel trực tuyến

Thành phố pixel top-down nơi người chơi dạo phố, ghé hơn 500 booth game, chơi thử demo, xem 60 sự kiện trực tiếp trên 4 sân khấu, mua game ở Pixel Mall và thảo luận trên diễn đàn. Tối đa 1000 người online cùng lúc trên một tiến trình Node.

## Chạy

Cần Node.js 22+. Không có dependency ngoài, không cần `npm install`.

```bash
npm start            # http://localhost:3000
npm run dev          # tự khởi động lại khi sửa server
npm test             # 14 test: bản đồ, lịch, REST API, WebSocket
npm run loadtest     # 1000 bot giả lập (chạy khi server đang bật)
```

Cấu hình qua biến môi trường, xem `.env.example`.

## Bản tĩnh trên GitHub Pages (không cần backend)

Mỗi lần push lên `main`, workflow `.github/workflows/pages.yml` chạy test, dựng bản tĩnh (`npm run build:static` → `dist/`) và đăng lên GitHub Pages.

- Bật một lần: repo **Settings → Pages → Source: GitHub Actions**. Tài khoản GitHub miễn phí cần repo ở chế độ **Public** mới dùng được Pages.
- Bản tĩnh chạy toàn bộ dữ liệu ngay trong trình duyệt (`client/js/core/local.js`): đủ 520 booth, 60 sự kiện, store, demo, diễn đàn, nhắc lịch, tìm kiếm, bản đồ. Thư viện, đánh giá, bài diễn đàn, điểm demo lưu trên máy người dùng.
- Chưa có multiplayer (không thấy người chơi khác, chat chỉ hiện với chính mình). Khi có server, deploy theo mục dưới là bật lại đầy đủ.

## Deploy có server (multiplayer)

**Docker (khuyến nghị):**

```bash
docker build -t pixelcon .
docker run -d -p 3000:3000 -v pixelcon-data:/data -e ADMIN_TOKEN=<chuỗi-bí-mật> pixelcon
```

**Hosting Node (Render, Railway, Fly.io, VPS):** lệnh chạy `node server/index.js`, đặt `NODE_ENV=production`, `ADMIN_TOKEN`, `TRUST_PROXY=1`, và gắn ổ đĩa bền vững vào `DATA_DIR`.

Lưu ý khi deploy:

- Chạy **một** tiến trình (thế giới và người chơi nằm trong bộ nhớ). Máy 1 vCPU, 512 MB RAM đủ cho 1000 người (đo được: tick ~25 ms / 66 ms, RAM ~175 MB).
- Reverse proxy phải cho phép WebSocket ở đường dẫn `/ws` (Nginx: `proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`, `proxy_read_timeout 120s`).
- Băng thông: 1000 người đứng dồn một chỗ tiêu tốn khoảng 20 MB/s ra. Khi đi tản ra các khu phố, mức này giảm mạnh nhờ chỉ gửi người trong tầm nhìn.
- Health check: `GET /api/health`.
- Gửi thông báo tới mọi người đang online:

```bash
curl -X POST https://<domain>/api/admin/announce -H "authorization: Bearer $ADMIN_TOKEN" \
  -H 'content-type: application/json' -d '{"text":"Lễ trao giải bắt đầu sau 5 phút!"}'
```

## Dữ liệu

- Game: tự sinh (hư cấu) theo `BOOTH_COUNT`. Dùng dữ liệu thật bằng cách đặt `data/catalog.json` (mảng game cùng cấu trúc với `server/data/seed/catalog.js`).
- Sự kiện: `server/data/seed/events.js` (60 sự kiện, 4 sân khấu). `SCHEDULE_MODE=daily` để chạy theo giờ thật từ `DAY_START_MIN` mỗi ngày.
- Người dùng, đánh giá, diễn đàn, điểm demo: `DATA_DIR/db.json` (ghi gộp, ghi nguyên tử).

## Điều khiển

| Phím | Tác dụng |
| --- | --- |
| WASD / mũi tên, Shift | Đi, chạy nhanh |
| E | Vào booth / sân khấu / cửa hàng đang đứng trước |
| Ctrl+K hoặc / | Tìm booth, game, sự kiện, khu phố (Chỉ đường hoặc Tới ngay) |
| M · J · B · F · L | Bản đồ · Sự kiện · Store · Diễn đàn · Thư viện |
| Enter · 1-6 | Chat · thả cảm xúc |
| + / − · Esc · H | Zoom · đóng bảng · hướng dẫn |

Điện thoại: kéo nửa trái màn hình để đi, nút E để tương tác, thanh tab dưới để mở bản đồ, sự kiện, tìm kiếm, store.

Kiến trúc chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Đồ hoạ nhân vật và icon: Kenney (CC0). Mọi game, studio, diễn giả trong dữ liệu mẫu đều là hư cấu.
