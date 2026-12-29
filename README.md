# Battleship Web

Trò chơi **Bắn Tàu (Battleship)** chạy trực tiếp trên trình duyệt, hỗ trợ cả chế độ **chơi với Bot** và **đấu Online thời gian thực 2 người** thông qua Supabase Realtime.

## Công nghệ sử dụng

- **Framework:** Next.js (App Router)
- **Ngôn ngữ:** TypeScript
- **Giao diện:** Tailwind CSS (tông sáng slate/sky tối giản)
- **Realtime:** Supabase Realtime (Broadcast & Presence)
- **Lưu trữ phía client:** `localStorage` (`closed_battleship_rooms`)

## Tính năng chính

### Chế độ chơi

- **Chơi với Bot (`/games/battleship`):** Xếp tàu và đấu trực tiếp với máy.
- **Đấu Online (`/games/battleship/online`):** Tạo phòng riêng bằng mã 6 ký tự (loại bỏ các ký tự dễ nhầm như `0`, `O`, `1`, `I`) và mời bạn bè vào chơi trực tiếp.

### Xếp tàu & Điều khiển

- Chọn tàu, xếp thủ công lên lưới 10×10 hoặc **xếp ngẫu nhiên**.
- Hỗ trợ xoay tàu nhanh bằng **phím `R`**, nút xoay hoặc **chuột phải**.
- Xem trước vị trí tàu trực quan (ẩn sprite khi đặt ngoài phạm vi hoặc trùng tàu).
- Nhấn **`Enter`** để vào phòng nhanh tại màn hình Lobby.

### Đồng bộ Online & Xử lý trận đấu (Supabase Realtime)

- **Phòng chờ & Presence:** Nhận diện chủ phòng (host) qua Presence; tự động thông báo _"Không tìm thấy phòng hoặc chủ phòng đã rời"_ nếu không thấy host sau khoảng 2,5 giây.
- **Trạng thái Sẵn sàng an toàn:** Chỉ cho phép bấm _Sẵn sàng_ khi cả 2 người chơi đã vào phòng và tự động gửi lại trạng thái `ready` nếu đối thủ kết nối lại.
- **Bắn & Đồng bộ tàu chìm:** Kiểm tra hợp lệ tọa độ và payload broadcast trước khi xử lý; khóa các ô không được bấm; đồng bộ đầy đủ thông tin `sunkShip` để đánh dấu `✕` toàn bộ ô và hiển thị hình tàu địch đã chìm.
- **Chơi lại (Rematch) 2 chiều:** Bắt buộc cả 2 bên xác nhận qua `rematch_request`, `rematch_accept` và `rematch_decline`. Nếu 2 người gửi yêu cầu gần như đồng thời sẽ tự động bắt đầu ván mới; từ chối hoặc rời phòng sẽ khóa rematch và thông báo rõ.
- **Rời phòng & Mất kết nối đột ngột:**
  - Rời phòng khi đang ở màn xếp tàu (`setup`) không đánh dấu đóng phòng để người chơi có thể quay lại bằng mã cũ nếu chủ phòng vẫn đang chờ.
  - Thoát chủ động (`forfeit`) giữa trận sẽ xử thua ngay, báo thắng cho đối thủ và đóng phòng cũ.
  - Tắt tab ngang (`Presence leave`) khi đang chơi sẽ tạm khóa thao tác bắn và mở lựa chọn **Nhận thắng & rời phòng** hoặc **Tiếp tục đợi**; nếu đối thủ quay lại kịp sẽ khôi phục đúng lượt bắn cũ.

## Cấu trúc file chính

- `app/games/battleship/page.tsx` — Chế độ chơi với Bot.
- `app/games/battleship/online/page.tsx` — Giao diện và luồng trận Online (lobby, setup, playing, gameover, rematch).
- `utils/useBattleshipRoom.ts` — Quản lý Supabase Broadcast, Presence, kiểm tra phòng và xác thực payload.
- `utils/gameLogic.ts` — Logic bàn cờ, kiểm tra đặt tàu, tọa độ và xử lý phát bắn (`fireShot`).
- `components/ShipSprite.tsx` — Hiển thị hình ảnh tàu trên bàn cờ.
- `types/game.ts` — Khai báo kiểu dữ liệu cho game.

## Cài đặt & Chạy local

```bash
npm install
npm run dev
```
