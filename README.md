# PixelCon · Hội chợ game pixel top-down 2D

Một "thiên đường game" trên web: đi bộ trong hội chợ pixel, ghé booth để tìm hiểu và chơi thử game, xem talk / công bố / lễ trao giải trực tiếp ở hội trường, mua game ở Store, và thảo luận trên Diễn đàn. Mọi người online cùng lúc nhìn thấy nhau, chat và thả reaction.

## Chạy thử

Cần Node.js 18 trở lên. Không cần `npm install`: bản MVP không dùng thư viện ngoài.

```bash
npm start          # hoặc: node server/index.js
# mở http://localhost:3000
```

Mở 2 tab (hoặc 2 máy cùng mạng LAN, vào `http://<ip-máy>:3000`) để thấy multiplayer.

Biến môi trường: `PORT` (mặc định 3000), `ADMIN_TOKEN` (mặc định `pixelcon-admin`), `DB_FILE` (mặc định `data/db.json`).

Gửi thông báo nổi lên màn hình mọi người đang online:

```bash
curl -X POST localhost:3000/api/admin/announce -H 'content-type: application/json' \
  -d '{"token":"pixelcon-admin","text":"Lễ trao giải bắt đầu sau 5 phút!"}'
```

## Điều khiển

| Phím | Tác dụng |
| --- | --- |
| WASD / mũi tên | Di chuyển |
| E | Tương tác với khu đang đứng (booth, store, diễn đàn, hội trường) |
| Enter | Chat (hiện bong bóng trên đầu nhân vật) |
| 1-6 | Reaction 👏🔥❤️😂🎉😮 |
| Esc | Đóng bảng |

## Có gì trong bản MVP

- **Bản đồ hội chợ**: 8 booth game, Hội trường chính có sân khấu và màn hình LIVE, Game Store, khu Diễn đàn, Dev Lounge, cổng vào.
- **Booth**: thông tin game, lời nhắn của dev, đánh giá, wishlist, nhận vào thư viện, **chơi thử demo 30 giây** (3 kiểu: hứng đồ, né vật cản, rắn săn đá quý) và **bảng xếp hạng** chung.
- **Hội trường**: lịch sân khấu chạy vòng lặp đồng bộ theo đồng hồ server (talk, công bố, lễ trao giải có màn công bố người thắng). Ai vào lúc nào cũng thấy cùng một khoảnh khắc.
- **Store**: game nổi bật, tìm kiếm, lọc theo thể loại, sắp xếp, giá và giảm giá, thư viện và wishlist.
- **Diễn đàn**: chuyên mục, tạo chủ đề, trả lời, upvote.
- **Live service**: multiplayer realtime qua WebSocket, chat, reaction, toast khi ai đó lập kỷ lục hoặc mở chủ đề mới, thông báo admin. Server kiểm tra tốc độ và va chạm, kéo người chơi về nếu di chuyển bất thường.

## Cấu trúc

```
server/   index.js (HTTP + REST API), realtime.js (phòng realtime), ws.js (WebSocket), db.js, seed.js
shared/   map.js: bản đồ dùng chung cho client và server
client/   index.html, style.css, js/ (world, ui, minigames, stage, sprites, api, main), assets/ (Kenney)
docs/     ARCHITECTURE.md: stack khuyến nghị cho bản production
```

Game, studio và diễn giả trong dữ liệu mẫu đều là hư cấu. Đồ hoạ từ Kenney Pixel Platformer và các bản mở rộng (CC0).
