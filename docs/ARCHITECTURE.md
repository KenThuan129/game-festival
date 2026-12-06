# Stack khuyến nghị cho PixelCon bản production

Mục tiêu: một thế giới 2D nhiều người online cùng lúc, kèm store, diễn đàn, sự kiện trực tiếp và nhiều hệ thống live service. Khuyến nghị tách làm 3 lớp, mỗi lớp dùng công cụ mạnh nhất cho việc của nó.

## 1. Client game: Phaser 4 + TypeScript (Vite)

- Phaser 4 đã ra bản ổn định (4.0 "Caladan", hiện đã có 4.1/4.2), renderer WebGL mới, nhanh hơn Phaser 3 khi vẽ nhiều sprite, vẫn giữ API quen thuộc của Phaser 3.
- Có sẵn tilemap (đọc file Tiled), camera, animation, input, âm thanh: đúng những gì một thế giới top-down pixel cần.
- Phương án thay thế: PixiJS 8 nếu muốn tự viết engine nhẹ hơn; Godot 4 export web nếu đội quen Godot, nhưng bản web nặng và khó gắn UI web (store, diễn đàn) hơn.

## 2. Realtime: Colyseus (Node.js + TypeScript)

- Framework multiplayer authoritative cho web, bản mới nhất là 0.18.
- Có sẵn room, matchmaking, đồng bộ state dạng delta (`@colyseus/schema`), reconnect, scale ngang bằng Redis presence + driver, có Colyseus Cloud nếu không muốn tự vận hành.
- Mỗi khu (hội trường, expo, từng phòng chơi demo multiplayer) là một room; một hội chợ đông người thì chia "instance" (shard) 100-200 người mỗi room, có thể nhảy giữa các instance.
- Phương án thay thế: Nakama (Go, có sẵn social, leaderboard, party, chat, mạnh cho live ops nhưng nặng hơn), hoặc SpacetimeDB nếu muốn DB và server logic gộp một.

## 3. Nền web, store, diễn đàn, tài khoản: Next.js + PostgreSQL + Redis

- Next.js (App Router) cho các trang cần SEO: trang game, trang dev, bài diễn đàn, kết quả trao giải.
- PostgreSQL (qua Prisma hoặc Drizzle) cho tài khoản, thư viện, đơn hàng, review, diễn đàn.
- Redis cho cache, leaderboard (sorted set), pub/sub thông báo toàn server, rate limit.
- Auth: Auth.js hoặc Clerk; thanh toán: Stripe, và cổng nội địa (MoMo, VNPay) cho Việt Nam.
- Video hội trường: LiveKit hoặc Cloudflare Stream cho talk trực tiếp thật; demo game nhúng iframe WebGL/WASM từ CDN.

## Ánh xạ từ MVP sang production

| MVP (file này) | Production |
| --- | --- |
| `server/ws.js` + `server/realtime.js` | Colyseus Room + Schema state, Redis presence |
| `shared/map.js` | Map vẽ bằng Tiled, Phaser và Colyseus cùng đọc một file JSON |
| `client/js/world.js` | Phaser Scene (tilemap, sprite, camera) |
| `client/js/ui.js` | Các trang Next.js (store, diễn đàn) + overlay React trong game |
| `server/db.js` (JSON) | PostgreSQL + Prisma/Drizzle |
| `stage.js` (lịch sân khấu vòng lặp) | Bảng sự kiện trong DB + công cụ admin điều khiển sân khấu trực tiếp |
| `/api/admin/announce` | Live-ops dashboard, feature flag, lịch event theo mùa |

## Thứ tự nâng cấp đề xuất

1. Chuyển client sang Phaser 4 + Vite, giữ nguyên giao thức tin nhắn.
2. Thay realtime bằng Colyseus, dùng lại `shared/map.js` để kiểm tra va chạm phía server.
3. Đưa store, diễn đàn, tài khoản lên Next.js + Postgres; game client gọi chung API.
4. Thêm Redis, chia instance, đo tải (mục tiêu ban đầu: 200 người/room, 15-20 tick/giây).
5. Live ops: lịch sự kiện, công cụ cho dev đăng booth và demo, kiểm duyệt diễn đàn, analytics.
