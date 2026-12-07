// Chủ đề diễn đàn mẫu.
export const FORUM_CATEGORIES = [
  { id: 'general', name: 'Thảo luận chung' },
  { id: 'devlog', name: 'Devlog' },
  { id: 'lfg', name: 'Tìm đồng đội' },
  { id: 'events', name: 'Sự kiện & giải đấu' },
  { id: 'feedback', name: 'Góp ý cho PixelCon' },
];

export function seedThreads(now = Date.now()) {
  return [
    { id: 't1', cat: 'general', title: 'Booth nào ở PixelCon năm nay đáng thử nhất?', author: 'Ban tổ chức', body: 'Mọi người chơi thử demo nào rồi? Kể nhanh cảm nhận nhé!', votes: 12, voters: [], createdAt: now - 864e5, replies: [{ author: 'Mai', body: 'Lantern Drift chill cực, nhạc hay.', createdAt: now - 5e7 }] },
    { id: 't2', cat: 'devlog', title: '[Devlog] Rune & Rice: làm hệ thống mùa vụ một mình', author: 'Nhi', body: 'Chia sẻ cách mình thiết kế vòng lặp 4 mùa và cách mỗi mùa mở khoá cốt truyện.', votes: 30, voters: [], createdAt: now - 2 * 864e5, replies: [] },
    { id: 't3', cat: 'lfg', title: 'Tìm 3 bạn co-op Mecha Bánh Mì tối nay', author: 'Tú', body: 'Mình chơi topping pate, cần 1 tank chả lụa nữa.', votes: 5, voters: [], createdAt: now - 3e6, replies: [] },
    { id: 't4', cat: 'events', title: 'Dự đoán chung kết Esports Arena', author: 'Vy', body: 'Saigon Sprites hay Hanoi Hexes? Vote đi mọi người!', votes: 18, voters: [], createdAt: now - 7e6, replies: [] },
  ];
}
