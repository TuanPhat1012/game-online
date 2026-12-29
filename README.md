# Battleship Web

Trò chơi Bắn Tàu (Battleship) chạy trực tiếp trên trình duyệt, hỗ trợ chơi với Bot và đấu Online thời gian thực 2 người qua Supabase Realtime.

## Công nghệ sử dụng

- **Framework:** Next.js
- **Ngôn ngữ:** TypeScript
- **Giao diện:** Tailwind CSS
- **Realtime:** Supabase Realtime (Broadcast & Presence)
- **Lưu trữ phía client:** `localStorage`

## Tính năng chính

### Chế độ chơi
- **Chơi với Bot (`/games/battleship`):** Xếp tàu và đấu trực tiếp với máy.
- **Đấu Online (`/games/battleship/online`):** Tạo phòng bằng mã 6 ký tự và mời bạn bè vào chơi trực tiếp.

### Xếp tàu & Điều khiển
- Chọn tàu xếp thủ công lên lưới 10×10 hoặc xếp ngẫu nhiên.
- Xoay tàu nhanh bằng phím `R`, nút xoay hoặc chuột phải.
- Xem trước vị trí tàu trực quan khi rê chuột.

## Cấu trúc file chính

- `app/games/battleship/page.tsx` — Chế độ chơi với Bot.
- `app/games/battleship/online/page.tsx` — Giao diện và luồng trận Online.
- `utils/useBattleshipRoom.ts` — Quản lý kết nối Supabase Realtime và trạng thái phòng.
- `utils/gameLogic.ts` — Logic bàn cờ, xếp tàu và xử lý phát bắn.
- `components/ShipSprite.tsx` — Hiển thị hình ảnh tàu.
- `types/game.ts` — Khai báo kiểu dữ liệu.

## Cài đặt & Chạy local

```bash
npm install
npm run dev
