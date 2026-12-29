# Kho Game Mini — Battleship (Bắn Tàu)

Trang web tổng hợp mini-game chạy trực tiếp trên trình duyệt do **Đinh Tuấn Phát** xây dựng. Trò chơi đầu tiên đã hoàn thiện là **Battleship (Bắn Tàu)** với cả hai chế độ đấu với **Bot** và **Online multiplayer** qua mã phòng.

## Tính năng chính

### Kho Game Mini (Hub)

- Giao diện chọn game dạng lưới thẻ (`app/page.tsx`) quản lý tập trung qua `data/games.ts`.
- Hỗ trợ hiển thị game đã mở và các vị trí chờ game **Sắp ra mắt**.
- Menu trượt (`SideMenu`) góc trái chứa thông tin giới thiệu (About) và nút quay về trang chủ.

### Battleship (Bắn Tàu)

- **Đấu với Bot** (`/games/battleship`): Xếp hạm đội 5 tàu (Tàu sân bay 5 ô, Thiết giáp hạm 4 ô, Tàu tuần dương 3 ô, Tàu ngầm 3 ô, Tàu khu trục 2 ô) trên lưới 10×10, hỗ trợ xoay tàu, xếp ngẫu nhiên và Reset.
- **Đấu Online** (`/games/battleship/online`): Tạo phòng hoặc nhập mã phòng để chơi thời gian thực cùng bạn bè qua **Supabase Realtime**.
- **Hình ảnh & Giao diện**: Sprite tàu góc nhìn từ trên xuống (`public/ship/`), đánh dấu trúng/trượt/chìm rõ ràng, hiện tàu địch khi bị đánh chìm (ở chế độ Bot) và bảng **WIN / LOSE** khi kết thúc ván.
- **Âm thanh**: Hiệu ứng đặt tàu, xoay tàu và bắn bằng **Web Audio API**.

## Công nghệ sử dụng

- **Framework**: Next.js (App Router) & TypeScript
- **Giao diện**: Tailwind CSS
- **Realtime**: Supabase Realtime (chế độ Online)
- **Âm thanh**: Web Audio API
