# T – DuoBar Mini 2.0.0

Chỉ báo Wi-Fi và pin dạng chữ nhật bo góc cho thanh trạng thái iPhone SE 3. Wi-Fi ở bên trái, phần trăm pin ở bên phải, vạch mảnh phía dưới cho biết mức pin. Mini không vẽ các chấm sóng SIM của bản tròn.

![Bản mô phỏng DuoBar Mini ở các mức pin, Wi-Fi và kích thước khác nhau](preview.png)

## Cập nhật qua jinsb

Đã dùng nguồn T – DuoBar thì tắt gói cũ, làm mới **Sources**, chọn **Update** lên **2.0.0**, đóng hẳn và mở lại jinsb rồi bật **T – DuoBar Mini**. Gói dùng lại mã định danh của bản 1.9.1. Chỉ bật một gói chỉnh cụm Wi-Fi và pin cùng lúc.

Nếu cài mới, vào **Sources → +** và dán đường dẫn sau.

```text
https://raw.githubusercontent.com/anhtrangdz/t-duobar/main/repo.json
```

## Bố cục

- Ở tỷ lệ 100%, khung rộng 39 pt và cao 18 pt. Khi không có Wi-Fi, khung thu về 27 pt và giữ nguyên mép phải. Tắt số phần trăm thì còn vạch pin cùng biểu tượng Wi-Fi khi có kết nối.
- Vạch pin chuyển xanh lá khi sạc, vàng khi tiết kiệm pin, đỏ khi còn 20% trở xuống. Màu **Adaptive** theo màu thanh trạng thái. Có thể chọn **White** hoặc **Black**.
- **Lề phải** thay cho thanh dịch ngang cũ. Bắt đầu ở 6 pt, giảm xuống 2 pt để sát mép hơn. Bản này bỏ qua giá trị dịch ngang +140 hoặc +150 đã lưu. Có thể chỉnh **Dịch dọc** và **Kích thước**. Khung tự giới hạn theo chiều cao thực của thanh trạng thái.
- Mini chỉ thay đổi hiển thị. Dữ liệu di động và cuộc gọi vẫn hoạt động theo cài đặt máy. Gói chừa chỗ cho các biểu tượng hệ thống nhận diện được, bao gồm VPN và chỉ báo riêng tư. Khi thiếu dữ liệu pin hoặc không đủ chỗ, gói giữ lại pin và Wi-Fi của iOS.

## Kiểm tra và giới hạn

Bản này đã được thử bằng mô hình JavaScript trên gói đã đóng gói. Ảnh phía trên là mô phỏng. Chưa xác nhận trực tiếp trên iPhone SE 3 với iOS 27.0.1. Nếu thanh trạng thái còn biểu tượng trùng, kiểm tra xem DuoBar cũ đã tắt chưa. Tắt gói để trả lại các chỉ báo hệ thống.

Dùng Node.js 22 để dựng gói và chạy các bài kiểm tra ngoại tuyến.

```sh
node build.mjs
node --test test.mjs
```

Tùy chọn tạo lại ảnh với `node preview.mjs` khi có Playwright và Chromium. Biến `CHROME_PATH` cho phép chỉ định trình duyệt. Ảnh dùng tọa độ, màu và trạng thái mà gói gửi đến mô hình giao diện.

## Ghi công

[DuoBar](https://github.com/34306/DuoBar) và [jinsb](https://github.com/34306/jinsb) do Huy Nguyễn (34306) phát triển. [Bản chuyển DuoBar sang jinsb](https://github.com/Mr-P0tat00/jinsb-duobar) do Mr. Potato (Mr-P0tat00) công bố. Mini 2.0.0 là bản giao diện độc lập của anhtrangdz với mã hiển thị mới, tiếp nối nguồn T – DuoBar cho SE 3. Không phải bản phát hành chính thức của các tác giả gốc.
