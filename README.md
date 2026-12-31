# T – DuoBar Tròn 2.2.0

DuoBar Tròn dành cho iPhone SE 3. Vòng bên phải hiển thị pin và Wi-Fi. Bạn có thể đổi tên hiển thị của nhà mạng, di chuyển tên và vạch sóng SIM độc lập. Mặc định hai mục này giữ vị trí của iOS.

![Mô phỏng DuoBar 2.2.0 với tên Tráng và nhiều vị trí vạch sóng](preview.png)

## Cập nhật qua jinsb

Nếu đang dùng **DuoBar Tròn 2.1.x**, vào **Sources**, làm mới nguồn **T - DuoBar SE 3** và chọn **Update** lên **2.2.0**. Đóng hẳn rồi mở lại jinsb một lần và áp dụng **T - DuoBar Tròn** bằng **Insert**. Gói dùng lại mã định danh cũ, không cần thêm nguồn lần nữa.

Nếu vẫn dùng **DuoBar Mini 2.0.0**, hãy tắt Mini trước khi cập nhật để trả lại vạch sóng SIM.

Nếu cài mới, vào **Sources → +** và dán đường dẫn sau.

```text
https://raw.githubusercontent.com/anhtrangdz/t-duobar/main/repo.json
```

## Đổi lá cờ 🇻🇳 thành tên khác

1. Mở cài đặt **T - DuoBar Tròn**. Nhập tên hoặc emoji vào **Tên mới** rồi bấm **Xong**. Để **Tên cũ cần thay** là 🇻🇳 nếu đó là nhãn đang hiện. Nếu là chữ khác, nhập đúng nhãn đó.
2. Đặt **Vị trí tên** và **Vạch sóng SIM** về **Trái** để hiện sóng trước tên. Đặt riêng **Vạch sóng SIM** về **Phải** để đưa sóng về sát vòng pin. Mỗi mục cũng có **Gốc** và **Ẩn**.
3. Chỉnh **Cỡ tên**, **Lề cụm mạng**, **Khoảng cách** và **Dịch dọc mạng**. Giá trị dương nâng cụm lên. Tên dài có thể được thu nhỏ hoặc rút gọn.

Để hoàn tác, xóa **Tên mới**, bấm **Xong** và đặt cả hai vị trí về **Gốc**. Nếu công cụ khác đã đặt 🇻🇳 làm tên hệ thống, iOS có thể lại hiện cờ. Tùy chỉnh này chỉ thay đổi phần hiển thị trong lúc gói hoạt động.

Gói dùng chính biểu tượng sóng của iOS. Nếu vùng chứa giới hạn vị trí, gói giữ sóng ở chỗ cũ. Nếu iOS không cung cấp tên, có thể nhập **Tên mới** để hiện cạnh sóng. Khi nhận ra SOS, chế độ máy bay hoặc mất dịch vụ, gói nhường chỗ cho thông báo hệ thống. Nếu khung quá hẹp, tên tùy chỉnh có thể không hiện. Tắt gói trong jinsb để hoàn trả vị trí trước khi đóng ứng dụng.

## Khi chuyển màn hình

Bản 2.2.0 cập nhật ngay sau mỗi lần iOS bố trí thanh trạng thái. Vòng có thể chuyển sang khung mới trước khi iOS tạo xong biểu tượng pin. Nếu các biểu tượng đến muộn, gói thử lại tối đa ba lần trong chưa đầy một giây. Một lượt kiểm tra mỗi 5 giây giúp khôi phục vòng nếu bỏ lỡ sự kiện.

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
- Nếu thiếu dữ liệu pin, gói giữ số đo gần nhất tối đa 15 giây rồi hiện dấu **–** nếu bật số phần trăm. Khi bên phải kín, gói thử một chỗ trống bên trái. Nếu cả hai bên đều kín, vòng tạm ẩn để tránh che chỉ báo khác. Các trường hợp này đều giữ pin và Wi-Fi gốc đã nhận diện ở trạng thái ẩn.

## Hiệu năng và kiểm tra

Gói dùng lại các lớp đã tạo và đổi độ dài cung pin theo dung lượng. Chỉ các lần kiểm tra bổ sung mới được gom lại. Khi kéo thanh chỉnh, gói dùng lại dữ liệu pin đã có.

Bản này đã được kiểm tra ngoại tuyến bằng mô hình JavaScript. Các ảnh là mô phỏng. Chưa đo độ mượt hoặc kiểm thử trực tiếp trên SE 3 với iOS 27.0.1. Nếu mất vạch sóng sau khi nâng cấp từ Mini, tắt các gói DuoBar cũ và khởi động lại jinsb. Gói mới không ép hiện biểu tượng mà iOS đang ẩn.

Dùng Node.js 22 để dựng gói và kiểm tra.

```sh
node build.mjs
node --test test.mjs
```

Có thể dựng lại ảnh bằng `node design.mjs` và `node preview.mjs` với Playwright và Chrome. Đặt `CHROME_PATH` nếu trình duyệt nằm ở vị trí khác. `dial.js` mô tả hình học dùng chung. `preview.mjs` dùng mô hình giao diện chạy mã từ gói đã đóng gói. Vạch sóng SIM vẽ trong ảnh chỉ dùng để minh họa vị trí.

## Ghi công

[DuoBar](https://github.com/34306/DuoBar) và [jinsb](https://github.com/34306/jinsb) do Huy Nguyễn (34306) phát triển. [Bản chuyển DuoBar sang jinsb](https://github.com/Mr-P0tat00/jinsb-duobar) do Mr. Potato (Mr-P0tat00) công bố. Bản 2.2.0 do anhtrangdz tùy biến cho iPhone SE 3.

Phần bố trí mạng được viết riêng cho gói này. Tài liệu tham khảo gồm [cài đặt của jinsb](https://github.com/34306/jinsb/tree/main/source_template), cách nhận diện nhãn nhà mạng trong [NoClutter](https://github.com/QuixThe2nd/NoClutter/blob/master/Tweak.xm) và [mô tả thuộc tính tên mạng](https://github.com/nst/iOS-Runtime-Headers/blob/master/PrivateFrameworks/UIKitCore.framework/_UIStatusBarDataCellularEntry.h).
