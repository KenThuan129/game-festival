// Danh tính khách (lưu trên trình duyệt) + gọi REST API.
export const me = {
  uid: localStorage.getItem('pc_uid') || (crypto.randomUUID?.() || String(Math.random()).slice(2)),
  name: localStorage.getItem('pc_name') || '',
  skin: +(localStorage.getItem('pc_skin') || 0),
};
localStorage.setItem('pc_uid', me.uid);

export function saveMe() {
  localStorage.setItem('pc_name', me.name);
  localStorage.setItem('pc_skin', String(me.skin));
}

export async function api(path, method = 'GET', data) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-uid': me.uid },
    body: data ? JSON.stringify({ ...data, name: me.name }) : method === 'POST' ? JSON.stringify({ name: me.name }) : undefined,
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || 'Lỗi');
  return out;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const vnd = (n) => (n === 0 ? 'Miễn phí' : n.toLocaleString('vi-VN') + '₫');
export const ago = (t) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'vừa xong';
  if (s < 3600) return Math.floor(s / 60) + ' phút trước';
  if (s < 86400) return Math.floor(s / 3600) + ' giờ trước';
  return Math.floor(s / 86400) + ' ngày trước';
};
