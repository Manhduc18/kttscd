# Hồ sơ dự án Sổ Tài Sản

[Mở website](https://manhduc18.github.io/kttscd/) · [Mã nguồn và cách chạy](../README.md) · [Năm sơ đồ nghiệp vụ](phan-tich-nghiep-vu.md)

Sổ Tài Sản theo dõi hồ sơ và chứng từ của từng tài sản, phân bổ chi phí khấu hao theo bộ phận, khóa dữ liệu khi chốt kỳ và xuất báo cáo Excel.

## Kịch bản trình bày trong 5 phút

| Thời gian | Thao tác |
| --- | --- |
| 0:00–0:45 | Mở bản online bằng vai trò **Người xem**. Trên Tổng quan, chọn kỳ và bộ phận để xem nguyên giá, giá trị còn lại, khấu hao và biến động. |
| 0:45–2:00 | Trong **Tài sản cố định**, tìm **Máy in Canon imageRUNNER**. Mở hồ sơ, chỉ nguyên giá 48 triệu, thời gian khấu hao 60 tháng và chứng từ điều chuyển `DC-001`. |
| 2:00–3:30 | Mở **Bảng phân bổ khấu hao** cho tháng ghi trên chứng từ. Chỉ hai dòng của máy in và cộng lại thành 800.000 ₫. Mở tệp Excel tương ứng để đối chiếu. |
| 3:30–4:30 | Dùng bản ASP.NET Core để giải thích kiểm soát quyền ở máy chủ. Người xem bị trả HTTP 403 khi truy cập màn ghi tăng. Chứng từ thuộc kỳ đã chốt bị từ chối khi lưu. |
| 4:30–5:00 | Mở sơ đồ Sequence hoặc ERD. Giải thích cách chứng từ giữ lịch sử bộ phận và kỳ chốt lưu số đã phân bổ để đối chiếu về sau. |

## Ca đối chiếu điều chuyển

Cả hai bộ dữ liệu có máy in nguyên giá **48.000.000 ₫**, giá trị thu hồi ước tính bằng 0 và thời gian khấu hao **60 tháng**. Chi phí tháng sử dụng trọn vẹn là **800.000 ₫**. Từ ngày điều chuyển, chi phí được tính cho bộ phận nhận.

| Phiên bản | Tài sản | Kỳ đối chiếu | Ngày điều chuyển | Hành chính | Kế toán | Tổng |
| --- | --- | --- | --- | ---: | ---: | ---: |
| Online | `TS-002` | 11/2026 | 11/11/2026 | 266.667 ₫ | 533.333 ₫ | 800.000 ₫ |
| ASP.NET Core | `TS-003` | 11/2026 | 15/11/2026 | 373.333 ₫ | 426.667 ₫ | 800.000 ₫ |

- **Online.** Chọn **Khấu hao và báo cáo → Bảng phân bổ khấu hao** và lọc theo kỳ chứng từ. Ảnh minh họa và [tệp Excel bản online](bang-chung/phan-bo-khau-hao-online.xlsx) ghi lại bộ dữ liệu kiểm thử ngày 16/12/2026. Kỳ này đang mở và số liệu hiển thị là dự tính.
- **ASP.NET Core.** Chọn **Báo cáo → Bảng phân bổ khấu hao** và đặt tháng bắt đầu, kết thúc cùng kỳ. [Tệp Excel bản ASP.NET](bang-chung/phan-bo-khau-hao-aspnet.xlsx) được xuất từ kỳ đã chốt trong cơ sở dữ liệu SQL Server LocalDB riêng.

Dữ liệu mẫu được tạo theo tháng khi khởi tạo. Nếu mở một bộ dữ liệu mới ở tháng khác, hãy lấy kỳ thực tế từ chứng từ `DC-001`. Bảng trên ghi lại kết quả của bộ dữ liệu đã kiểm tra.

![Bảng phân bổ trên ASP.NET Core](bang-chung/bao-cao-aspnet.jpg)

## Quyết định nghiệp vụ và kỹ thuật

- **Điều chuyển giữ nguyên nguyên giá.** Chứng từ ghi ngày, bộ phận giao và bộ phận nhận. Phân bổ khấu hao tách thành các đoạn ngày, giúp chi phí xuất hiện đúng tại từng bộ phận.
- **Làm tròn theo mốc lũy kế.** Số khấu hao của một đoạn bằng hiệu giữa hai mốc lũy kế đã làm tròn đến đồng. Hai dòng trong tệp Excel cộng lại đúng tổng kỳ.
- **Chốt kỳ lưu kết quả phân bổ.** Ứng dụng dùng kết quả đã chốt cho báo cáo. Khi mở lại kỳ gần nhất, quản trị viên nhập lý do và bản chốt cũ được lưu để tra cứu.
- **Hai cách chạy phục vụ hai mục đích.** GitHub Pages giúp người xem trải nghiệm ngay với dữ liệu mẫu và bộ nhớ trình duyệt. Bản ASP.NET Core xử lý nghiệp vụ, tài khoản và dữ liệu SQL Server trên máy chủ.

## Bằng chứng kiểm thử ngày 16/12/2026

| Kiểm tra | Kết quả quan sát |
| --- | --- |
| Online, tài khoản và phân quyền | Kiểm thử tự động đăng nhập ba vai trò và kiểm tra giới hạn quyền khi truy cập trực tiếp. |
| Online, khóa kỳ và báo cáo | Kiểm thử tự động chốt và mở lại kỳ, chặn thao tác trong kỳ đã chốt, đối chiếu báo cáo và xác nhận tệp Excel. Hai dòng của `TS-002` cộng đúng 800.000 ₫. |
| ASP.NET Core, máy chủ và quyền | Biên dịch thành công. Chạy ứng dụng với SQL Server LocalDB, đăng nhập bằng tài khoản mẫu và nhận HTTP 403 khi Người xem truy cập màn ghi tăng. |
| ASP.NET Core, khóa kỳ và Excel | Thử lưu ghi tăng thuộc kỳ đã chốt và nhận thông báo từ chối. Hai dòng của `TS-003` trên báo cáo và trong tệp Excel lần lượt là 373.333 ₫ và 426.667 ₫. |

Phạm vi đồ án là quản lý TSCĐ và báo cáo phân bổ. Để dùng dữ liệu doanh nghiệp, cần máy chủ riêng, quy trình nhập số dư đầu kỳ, sao lưu và nghiệm thu nghiệp vụ. Tích hợp bút toán sổ cái là phần mở rộng.
