# T – DuoBar Tròn 2.1.1

DuoBar Tròn đưa bố cục pin và Wi-Fi của bản 1.9.1 trở lại trên iPhone SE 3. Vòng pin khép qua đáy, không còn bốn chấm sóng SIM. iOS vẫn hiển thị vạch sóng di động tại vị trí gốc.

![Thiết kế vòng pin và Wi-Fi](design.png)

## Cập nhật qua jinsb

Nếu đang dùng **DuoBar Tròn 2.1.0**, vào **Sources**, làm mới nguồn **T - DuoBar SE 3** và chọn **Update** lên **2.1.1**. Đóng hẳn rồi mở lại jinsb một lần và áp dụng **T - DuoBar Tròn** bằng **Insert**. Gói dùng lại mã định danh cũ, không cần thêm nguồn lần nữa.

Nếu vẫn dùng **DuoBar Mini 2.0.0**, hãy tắt Mini trước khi cập nhật để trả lại vạch sóng SIM.

Nếu cài mới, vào **Sources → +** và dán đường dẫn sau.

```text
https://raw.githubusercontent.com/anhtrangdz/t-duobar/main/repo.json
```

## Sửa lỗi khi chuyển màn hình

Bản 2.1.0 có thể lưu bố cục khi thanh trạng thái mới chưa có biểu tượng pin. Khi đó iOS hiện lại pin và Wi-Fi gốc. Nếu không có sự kiện bố cục khác, vòng có thể mất tới 20 giây trong mô phỏng. Chạm Dynamic Island có thể khiến thanh trạng thái cập nhật sớm hơn.

Bản 2.1.1 cập nhật ngay ở lần bố trí đầu tiên và kiểm tra lại khi về Home hoặc mở, đóng Trung tâm thông báo. Nếu các biểu tượng đến muộn, gói thử lại tối đa ba lần trong chưa đầy một giây. Một lượt kiểm tra mỗi 5 giây giúp khôi phục vòng nếu bỏ lỡ sự kiện. Thiết kế và ảnh minh họa giữ nguyên từ 2.1.0.

Để kiểm tra, về Home từ jinsb rồi kéo Trung tâm thông báo xuống và đẩy lên vài lần mà không chạm Dynamic Island. Kiểm tra vòng pin, Wi-Fi và vạch sóng SIM sau mỗi lần chuyển. Nếu vẫn thấy pin gốc, bật **Ghi log chuyển màn hình**, lặp lại thao tác và xem các dòng `[DuoBar Tròn]` trong log jinsb. Tùy chọn này mặc định tắt.

| Dòng log | Ý nghĩa |
| --- | --- |
| `screen change` | Đã nhận sự kiện chuyển màn hình |
| `waiting-data` | Chưa có dữ liệu pin hợp lệ |
| `waiting-icons` | Chưa tìm thấy biểu tượng cần thay |
| `waiting-space` | Chưa có đủ chỗ cho vòng |
| `visible` / `visible-centered` | Đã đặt vòng theo biểu tượng hoặc giữa chiều cao thanh trạng thái |

## Hiển thị

- **Có Wi-Fi** hiển thị số pin ở trên và Wi-Fi bên trong vòng. Mất Wi-Fi thì số pin tự chuyển vào giữa, vòng pin giữ nguyên vị trí và đường kính. Tắt **Hiện số phần trăm pin** để chỉ dùng cung pin.
- Màu vòng pin mặc định theo thanh trạng thái. Vòng chuyển xanh khi sạc, vàng khi tiết kiệm pin và đỏ ở mức 20% trở xuống.
- **Lề phải** mặc định 6 pt. **Dịch dọc** dùng giá trị dương để nâng vòng lên. **Kích thước** mặc định 100%, đường kính tối đa 26 pt ở mức này. Với thanh cao 20 pt, vòng được giới hạn ở 19 pt để không tràn mép.
- Gói chừa chỗ cho vạch sóng SIM và các chỉ báo hệ thống nhận diện được. Khi thanh mới chưa có dữ liệu pin, gói có thể dùng số đo gần nhất nếu số đo đó chưa quá 3 giây. Khi không có đủ chỗ hoặc thiếu số đo hợp lệ, gói trả lại pin và Wi-Fi của iOS. Biểu tượng mạng do iOS quản lý, bao gồm khi dùng hai SIM, 4G/5G hoặc chế độ máy bay.

![Mô phỏng từ gói ở nhiều kích thước](preview.png)

## Hiệu năng và kiểm tra

Gói dùng lại các lớp đã tạo và đổi độ dài cung pin theo dung lượng. Nhiều lần cập nhật bố cục liên tiếp được gom lại. Khi kéo thanh chỉnh, gói dùng lại dữ liệu đã có. Nếu không nhận được sự kiện bố cục, gói kiểm tra định kỳ để phục hồi hiển thị.

Bản này đã được kiểm tra ngoại tuyến bằng mô hình JavaScript. Các ảnh là mô phỏng. Chưa đo độ mượt hoặc kiểm thử trực tiếp trên SE 3 với iOS 27.0.1. Nếu mất vạch sóng sau khi nâng cấp từ Mini, tắt các gói DuoBar cũ và khởi động lại jinsb. Gói mới không ép hiện biểu tượng mà iOS đang ẩn.

Dùng Node.js 22 để dựng gói và kiểm tra.

```sh
node build.mjs
node --test test.mjs
```

Có thể dựng lại ảnh bằng `node design.mjs` và `node preview.mjs` với Playwright và Chrome. Đặt `CHROME_PATH` nếu trình duyệt nằm ở vị trí khác. `dial.js` mô tả hình học dùng chung. `preview.mjs` dùng mô hình giao diện chạy mã từ gói đã đóng gói. Vạch sóng SIM vẽ trong ảnh chỉ dùng để minh họa vị trí.

## Ghi công

[DuoBar](https://github.com/34306/DuoBar) và [jinsb](https://github.com/34306/jinsb) do Huy Nguyễn (34306) phát triển. [Bản chuyển DuoBar sang jinsb](https://github.com/Mr-P0tat00/jinsb-duobar) do Mr. Potato (Mr-P0tat00) công bố. Bản 2.1.1 do anhtrangdz tùy biến cho iPhone SE 3, tham khảo thiết kế hình tròn của các tác giả và viết lại phần hiển thị trên nền mã của bản Mini. Đây là bản tùy biến độc lập.
