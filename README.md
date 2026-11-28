# Tangled Thieves v1.0 (Đạo Chích Dính Chùm)

A 3D Diorama Toy-World physics puzzle-heist game built with **Three.js** & **Vite**, ready to deploy on **Vercel** or **Netlify**.

## Features
- **Elastic TangledThieves Physics**: Control two tiny thieves bound together by a glowing magical elastic rope. Anchor one thief (`SPACE` / `SHIFT`) to stretch the tether and slingshot your partner across giant tabletops!
- **Weight & Treasure Transfer**: Picking up golden gems, crowns, and enchanted relics makes that thief heavier and slower—forcing you to use momentum, seesaws, and slingshot launches to carry the loot to the exit portal.
- **3 Handcrafted Diorama Stages**:
  1. *Bàn Trà Chiều (Afternoon Tea Table)* — Learn slingshot momentum across books, teacups, and spoon bridges.
  2. *Xưởng Giả Kim (Alchemist's Desk)* — Master seesaw levers and bounce cushions over spilled potion hazards.
  3. *Bảo Tàng Tí Hon (Miniature Vault)* — High-altitude laser-free vault heist with heavy royal crowns and moving platforms.
- **Play Solo (Dual-Control) or 2-Player Local Co-op**:
  - **Thief Pip (Orange)**: `W A S D` to move, `SPACE` to Jump / Hold to Anchor & Slingshot.
  - **Thief Momo (Cyan)**: `Arrow Keys` to move, `Enter` or `Right Shift` to Jump / Hold to Anchor & Slingshot.
  - **Quick Switch (Solo Mode)**: Press `Q` or click either character to focus camera, or control both simultaneously!
- **Viral "Báo Thủ Của Năm" (Chaos Replay & Share Card)**: Tracks falls, max rope stretch, and chaos moments, generating an instant downloadable PNG summary card at the end of every heist.


# Tangled Thieves v2.0 (Đạo Chích Dính Chùm 3D)

Bản nâng cấp toàn diện cho game giải đố - hành động vật lý 3D phong cách mô hình thu nhỏ (Diorama Toy-World) xây dựng bằng **Three.js** & **Vite**.

- **Chọn số lượng người chơi (1–5 người) & Chọn nhân vật ngay từ đầu**: Hỗ trợ tối đa 5 người chơi/nhân vật trên cùng một máy (`Pip`, `Momo`, `Kiki`, `Bobo`, `Zuzu`), mỗi người có bộ phím riêng hoặc có thể bật chế độ tự động hỗ trợ (AI/Co-op) cho các nhân vật còn lại khi chơi 1–2 người, đồng thời hỗ trợ **2 người làm trụ bắn ná người thứ 3 bay vọt lên cao**!
- **Trọng lượng "nặng như tạ" & Kéo lê vật lý**: Kho báu tăng trọng lượng mạnh mẽ (`lootWeight`), làm nhân vật phình to, túi đồ to đùng, di chuyển ì ạch và nhảy cực thấp — buộc đồng đội phải phối hợp bắn ná hoặc kéo lê qua các bệ.
- **Đòn bẩy / Thước kẻ bập bênh vật lý**: Các thanh thước kẻ/đòn bẩy (`seesaws`) nghiêng và bập bênh theo mô-men trọng lượng thực tế của các nhân vật & kho báu ở hai đầu, tạo pha "tai nạn dây chuyền" ngay từ giây đầu Màn 1.
- **Hậu kỳ Tilt-Shift / Depth of Field (EffectComposer)**: Tích hợp `EffectComposer`, `RenderPass`, `BokehPass` (Tilt-Shift diorama) và `OutputPass` từ `three/examples/jsm/postprocessing/...` với nút bật/tắt nhanh trên HUD.
- **Bối cảnh phóng đại 50x chi tiết**: Sách bìa cứng có gáy/trang giấy/chữ, thước kẻ có vạch chia & số đo, thìa kim loại cong, tách trà, nến, lọ thuốc, ổ cắm & cửa khóa điện tử, cùng bàn làm việc & kệ sách bao quanh.
- **Biểu cảm mặt & Âm thanh "éo" khi kéo căng**: Khi dây căng quá mức ngưỡng cảnh báo, mắt nhân vật lồi to/biến dạng biểu cảm hoảng hốt, thân rung lắc và phát âm thanh `"éo"` tổng hợp qua Web Audio API.
- **3 loại dây biến hóa theo màn**:
  1. *Dây Đàn Hồi Linh Hồn* (Màn 1): Kéo giãn, đổi màu, bắn ná đồng đội.
  2. *Dây Cao Su Bật Nảy* (Màn 2): Lực nảy siêu đàn hồi, nhún nhảy & phóng xa cực mạnh.
  3. *Dây Dẫn Điện & Dây Tàng Hình* (Màn 3): Dây dẫn điện nối ổ cắm/công tắc mở cổng thoát + dây tàng hình chỉ hiện rõ khi bấm **Huýt Sáo (`H` / `V`)** hoặc khi dây căng mạnh!
- **Highlight Replay Quay Chậm 5 Giây (Video WebM/GIF-like clip + Ảnh thẻ PNG)**: Ghi lại liên tục khung hình 3D trong lúc chơi, tự động xuất clip quay chậm ~5 giây (hoặc thẻ ảnh PNG) ở cuối màn để tải về chia sẻ.
- **Chế độ / Vai trò "Kẻ Phản Bội Ngầm" & Nhiều Phòng Chơi**: Có thể bật/tắt vai trò *Kẻ Phản Bội Ngầm* (một đạo chích bí mật làm rơi đồ / tạo rung chấn đánh thức Chủ Nhà!) và chuyển đổi/tạo nhiều phòng chơi (`Phòng #101`, `Phòng #202`, `Phòng #303` hoặc tạo phòng mã riêng).

