# T – DuoBar Tròn 2.4.0

DuoBar Tròn dành cho iPhone SE 3. Vòng bên phải hiển thị pin và Wi-Fi. Bạn có thể thêm giờ bên dưới, đổi tên nhà mạng, di chuyển tên và vạch sóng SIM độc lập.

Bản 2.4.0 chỉnh lại vị trí vòng pin, tên nhà mạng và vạch sóng ngay sau khi iOS bố trí lại lớp chứa chúng trong lúc vuốt Trung tâm điều khiển. Khi các vị trí đã đúng, gói giữ nguyên bố cục.

## Nhận mạng từ iPhone khác ở bản 2.3.3

Khi iPhone kết nối Wi-Fi qua Điểm truy cập cá nhân, DuoBar ẩn mắt xích đã nhận diện trên thanh trạng thái và giữ biểu tượng Wi-Fi trong vòng pin. Không cần bật thêm tùy chọn. Nếu iOS không cung cấp mức sóng, dấu chấm vẫn sáng và hai cung Wi-Fi hiển thị mờ.

Gói tìm ảnh thuộc mục Wi-Fi hoặc nhãn kết nối rõ ràng. Gói giữ nguyên chỉ báo phát mạng, các biểu tượng chưa nhận diện và ảnh đã có mặt nạ riêng của hệ thống. Cách iOS báo tên ảnh có thể khác giữa các phiên bản. Khi bật **Ghi log chuyển màn hình**, dòng `visible-hotspot` cho biết gói đã nhận diện ảnh trong lúc kết nối. Chưa thử trực tiếp trên hai iPhone.

## Bản 2.3.2

Khi iOS chuyển cửa sổ, khung cũ có thể đã bị tháo, ẩn hoặc trong suốt dù thanh trạng thái vẫn trả về khung đó. DuoBar ưu tiên khung vừa gắn, chuyển vòng pin và tên nhà mạng sang đó rồi kiểm tra lại vị trí sóng SIM. Nếu một lần cập nhật bị bỏ lỡ, gói kiểm tra lại khi bộ hẹn giờ của jinsb hoạt động. Gói cũng kiểm tra thay đổi cài đặt bị bỏ lỡ.

Các bài kiểm tra dùng mô phỏng JavaScript. Chưa đo RAM, thời lượng pin hoặc độ trễ trên iPhone thật. Khi jinsb bị hệ thống tạm dừng, các sự kiện và bộ hẹn giờ có thể đến muộn.

![DuoBar 2.3.1 mô phỏng chuyển từ Wi-Fi sang 5G ở mức 115%](preview.png)

## Chuyển từ Wi-Fi sang 5G

Khi tắt Wi-Fi, DuoBar đưa nhãn mạng di động mà iOS đang hiển thị vào giữa vòng, ngay chỗ biểu tượng Wi-Fi. Số pin nằm trên và giờ ở dưới. Không cần bật thêm tùy chọn. Vị trí tên nhà mạng và vạch sóng SIM vẫn theo cài đặt của bạn.

Nếu iOS chưa hiện nhãn mạng mới, DuoBar giữ chỗ cho nhãn trong khoảng 1,5 giây. Khi không xác định được loại mạng, có nhiều nhãn cùng lúc hoặc có cảnh báo khẩn cấp, gói giữ các chỉ báo đó ở vị trí iOS và không tự đoán chữ 5G.

## Đồng hồ dưới vòng pin

Trong **T - DuoBar Tròn**, bật **Hiện giờ dưới vòng pin**. Công tắc mặc định tắt để giữ bố cục cũ. Đồng hồ dùng giờ địa phương dạng 24 giờ, căn giữa dưới vòng, tự đổi cỡ chữ theo kích thước và khoảng trống. Số giờ theo màu chữ phần trăm pin. Đồng hồ gốc của iOS giữ nguyên.

Đồng hồ dùng chung bộ hẹn giờ của DuoBar. Khi chạy bình thường, gói chỉ ghi lại chữ lúc đổi phút. Khi màn hình sáng trở lại, gói kiểm tra vị trí và cập nhật giờ ở lần vẽ đầu tiên. Nếu thanh quá thấp và iOS cắt phần bên dưới, hoặc khe trống quá hẹp, gói tạm ẩn dòng giờ để giữ vòng pin.

## Cập nhật qua jinsb

Nếu đang dùng **DuoBar Tròn**, vào **Sources**, làm mới nguồn **T - DuoBar SE 3** và chọn **Update** lên **2.4.0**. Bật **Hiện giờ dưới vòng pin** nếu muốn, rồi áp dụng **T - DuoBar Tròn** bằng **Insert**. Nếu vẫn thấy cài đặt cũ, đóng hẳn rồi mở lại jinsb. Gói dùng lại mã định danh và cài đặt cũ.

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

## Trung tâm điều khiển và mở khóa

Bản 2.3.0 kiểm tra thêm kích thước khung và phát hiện biểu tượng pin hoặc Wi-Fi bị tháo khỏi thanh trong lần kiểm tra tiếp theo. Cách này giảm thời gian chờ khi iOS thay biểu tượng mà không gửi sự kiện bố cục.

Bản 2.2.0 có thể gỡ toàn bộ cụm khi lượt kiểm tra trùng lúc thanh trạng thái tạm biến mất khỏi danh sách và cửa sổ bị ẩn hoặc bị tách ra. Đã tái hiện hiện tượng này trong mô phỏng. Bản 2.2.1 giữ cụm cũ trong lúc chuyển màn hình. Khi iOS chuyển khung chứa sang thanh mới, gói dùng lại vòng pin, tên và vị trí sóng đi theo khung đó. Chỉ công tắc tắt gói mới gọi hoàn tác toàn bộ trong phiên. Nếu phiên jinsb kết thúc, hệ thống vẫn có thể trả giao diện về mặc định.

Khi màn hình sáng, gói kiểm tra các thành phần đã biết mỗi giây và đọc lại dữ liệu pin, mạng mỗi 5 giây. Khi có sự kiện bố cục và khung còn hợp lệ, gói dùng lại thanh đang gắn. Gói tìm lại thanh khi chuyển cửa sổ, mất liên kết hoặc thiếu sự kiện cần thiết. Sau khi chuyển màn hình có tối đa 3 lượt kiểm tra bổ sung trong khoảng một giây. Khi nhận được trạng thái màn hình tắt, gói tạm dừng kiểm tra định kỳ.

Để kiểm tra, mở bảng Wi-Fi trong Trung tâm điều khiển, chờ hơn 5 giây rồi đóng. Lặp lại với thao tác nhanh và thử khóa rồi mở máy. Theo dõi cả vòng pin, tên và sóng SIM mà không chạm Dynamic Island. Tùy chọn **Ghi log chuyển màn hình** mặc định tắt.

| Dòng log | Ý nghĩa |
| --- | --- |
| `screen change` | Đã nhận sự kiện chuyển màn hình |
| `control-center`, `control-window`, `control-state` | Thay đổi ở Trung tâm điều khiển |
| `wake` / `resume` | Màn hình bật lại hoặc bộ hẹn giờ chạy lại sau gián đoạn |
| `waiting-window` | Đang giữ cụm trong lúc thanh trạng thái tạm tách khỏi cửa sổ |
| `waiting-data` | Chưa có dữ liệu pin hợp lệ |
| `waiting-icons` | Chưa tìm thấy biểu tượng cần thay |
| `waiting-space` | Chưa có đủ chỗ cho vòng |
| `visible` / `visible-centered` | Đã đặt vòng theo biểu tượng hoặc giữa chiều cao thanh trạng thái |

## Hiển thị

- **Có Wi-Fi hoặc nhãn mạng di động** thì số pin ở trên và chỉ báo mạng ở giữa. Khi không có chỉ báo mạng nào sau khoảng chờ chuyển mạng, số pin mới về giữa vòng. Tắt **Hiện số phần trăm pin** để chỉ dùng cung pin và chỉ báo mạng.
- Màu vòng pin mặc định theo thanh trạng thái. Vòng chuyển xanh khi sạc, vàng khi tiết kiệm pin và đỏ ở mức 20% trở xuống.
- **Lề phải** mặc định 6 pt. **Dịch dọc** dùng giá trị dương để nâng vòng lên. **Kích thước** mặc định 100%, đường kính tối đa 26 pt ở mức này. Với thanh cao 20 pt, vòng được giới hạn ở 19 pt để không tràn mép.
- Nếu thiếu dữ liệu pin, gói giữ số đo gần nhất tối đa 15 giây rồi hiện dấu **–** nếu bật số phần trăm. Khi bên phải kín, gói thử một chỗ trống bên trái. Nếu cả hai bên đều kín, vòng tạm ẩn để tránh che chỉ báo khác. Các trường hợp này đều giữ pin và Wi-Fi gốc đã nhận diện ở trạng thái ẩn.

## Hiệu năng và kiểm tra

Gói dùng lại các lớp đã tạo và đổi độ dài cung pin theo dung lượng. Các yêu cầu bố cục liên tiếp được gom khi vòng pin đã ổn định. Khi kéo thanh chỉnh, gói dùng lại dữ liệu pin đã có.

Bản này đã được kiểm tra ngoại tuyến bằng mô hình JavaScript. Các ảnh là mô phỏng. Chưa đo độ mượt hoặc kiểm thử trực tiếp trên SE 3 với iOS 27.0.1. Nếu mất vạch sóng sau khi nâng cấp từ Mini, tắt các gói DuoBar cũ và khởi động lại jinsb. Gói mới không ép hiện biểu tượng mà iOS đang ẩn.

Dùng Node.js 22 để dựng gói và kiểm tra.

```sh
node build.mjs
node --test test.mjs
```

Có thể dựng lại ảnh bằng `node design.mjs` và `node preview.mjs` với Playwright và Chrome. Đặt `CHROME_PATH` nếu trình duyệt nằm ở vị trí khác. `dial.js` mô tả hình học dùng chung. `preview.mjs` dùng mô hình giao diện chạy mã từ gói đã đóng gói. Vạch sóng SIM vẽ trong ảnh chỉ dùng để minh họa vị trí.

## Ghi công

[DuoBar](https://github.com/34306/DuoBar) và [jinsb](https://github.com/34306/jinsb) do Huy Nguyễn (34306) phát triển. [Bản chuyển DuoBar sang jinsb](https://github.com/Mr-P0tat00/jinsb-duobar) do Mr. Potato (Mr-P0tat00) công bố. Bản 2.3.0 do anhtrangdz tùy biến cho iPhone SE 3, có tham khảo cách [NetHUD](https://github.com/34306/jinsb/blob/main/tweak_sources/NetHUD/Tweak.x) nhận diện thanh được tạo lại sau mở khóa.

Phần bố trí mạng được viết riêng cho gói này. Tài liệu tham khảo gồm [cài đặt của jinsb](https://github.com/34306/jinsb/tree/main/source_template), cách nhận diện nhãn nhà mạng trong [NoClutter](https://github.com/QuixThe2nd/NoClutter/blob/master/Tweak.xm) và [mô tả thuộc tính tên mạng](https://github.com/nst/iOS-Runtime-Headers/blob/master/PrivateFrameworks/UIKitCore.framework/_UIStatusBarDataCellularEntry.h).
