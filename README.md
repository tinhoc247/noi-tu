# Nối từ (bản thiết kế lại)

Mở `index.html` bằng trình duyệt là chơi được. Chế độ 2 người cần mạng (Firebase, cấu hình ở `js/config.js`, giao thức dữ liệu giữ nguyên bản cũ).

## Chế độ chơi
- **Đấu với máy**: 3 đối thủ (Gà con, Cáo nhỏ, Cú thông thái), combo ×1 đến ×3, vật phẩm (Gợi ý, +5 giây, Đổi từ), điểm thưởng (từ hiếm, siêu tốc, từ dài, bẫy khéo).
- **Thử thách ngày**: cùng một từ mở đầu cho mọi người trong ngày, 3 mạng, thời gian mỗi lượt ngắn dần, chuỗi ngày liên tiếp, chia sẻ kết quả dạng emoji.
- **Ghép chữ**: 10 câu, xếp chữ cái thành từ có nghĩa (bấm ô hoặc gõ bàn phím), có gợi ý và bỏ qua.
- **Chơi 2 người**: mã phòng, danh sách online, lời mời, như bản cũ.

## Tiến trình (lưu trên máy, localStorage `noitu2`)
Cấp bậc và XP, 12 huy hiệu, Sổ từ (mọi từ đã gặp kèm nghĩa), từ của ngày, kỷ lục, chuỗi ngày.

## Cấu trúc
- `js/dict.js` từ điển và kiểm tra từ · `js/store.js` tiến trình · `js/audio.js` nhạc và hiệu ứng âm · `js/fx.js` pháo giấy, chữ điểm bay
- `js/ui.js` thành phần giao diện dùng chung · `js/modes.js` ba chế độ một mình · `js/online.js` chơi 2 người · `js/app.js` điều hướng
- `data/` từ điển (không đổi) · `css/style.css` giao diện, có chế độ tối

## Bố cục vừa khung hình
Toàn bộ game nằm gọn trong một màn hình, không cuộn trang (chỉ danh sách bên trong hộp thoại hoặc danh sách người online mới cuộn). Kích thước co theo chiều cao màn hình, màn thấp thì ẩn bớt phần phụ, màn ngang/máy tính chia hai cột. `js/app.js` theo dõi chiều cao thật (kể cả khi bàn phím ảo mở) để giữ giao diện vừa khung.

## Nhạc nền
Nhạc tự phát khi mở game. Trình duyệt chặn âm thanh tự phát cho tới lần chạm/bấm phím đầu tiên, nên nếu bị chặn sẽ hiện nhắc "Chạm vào màn hình để bật nhạc" và nhạc vang lên ngay ở lần chạm đầu tiên (bất kỳ chỗ nào).
