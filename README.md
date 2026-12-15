# Sổ Tài Sản · Kế toán tài sản cố định

Quản lý tài sản từ ghi tăng đến ghi giảm hoặc thanh lý, phân bổ khấu hao theo bộ phận, chốt kỳ và xuất báo cáo Excel.

[Mở website online](https://manhduc18.github.io/kttscd/) · [Hồ sơ dự án và kịch bản phỏng vấn](docs/ho-so-du-an.md) · [Phân tích nghiệp vụ và sơ đồ](docs/phan-tich-nghiep-vu.md)

| Phiên bản | Cách xem |
| --- | --- |
| **Online** | Chọn **Người xem** rồi bấm **Đăng nhập**. Có dashboard và dữ liệu mẫu. Thao tác và quyền mẫu được xử lý trong trình duyệt. |
| **ASP.NET Core** | Chạy trên Windows theo hướng dẫn bên dưới. Dùng MVC trên .NET 8, Entity Framework Core, SQL Server và Bootstrap. Xác thực cookie và phân quyền được xử lý trên máy chủ. |

![Trang tổng quan phiên bản online](docs/bang-chung/tong-quan-online.jpg)

## Chạy trên Windows

Máy cần .NET 8 SDK hoặc SDK mới hơn có runtime ASP.NET Core 8, cùng SQL Server Express LocalDB hoặc một máy chủ SQL Server có thể kết nối. Từ thư mục dự án, chạy các lệnh PowerShell sau.

```powershell
SqlLocalDB start MSSQLLocalDB
dotnet restore
dotnet run --launch-profile http
```

Mở [Sổ Tài Sản trên máy này](http://localhost:5065). Chọn vai trò **Quản trị viên**, **Kế toán** hoặc **Người xem** trong khu vực tài khoản mẫu. Dữ liệu phát triển được khởi tạo vào cơ sở dữ liệu `SoTaiSanDemo`, gồm chứng từ mẫu và sáu kỳ khấu hao đã chốt. Sổ phát triển lưu các thao tác mới giữa các lần chạy. Các nút đăng nhập mẫu xuất hiện khi chạy môi trường Development, bật `Demo:Enabled` và truy cập từ chính máy đang chạy ứng dụng.

Nếu dùng SQL Server khác, đặt biến môi trường `ConnectionStrings__Assets` bằng chuỗi kết nối của máy chủ trước khi chạy. Dùng một cơ sở dữ liệu riêng cho dự án. Tài khoản kết nối cần quyền tạo bảng và quyền tạo cơ sở dữ liệu nếu cơ sở dữ liệu chưa tồn tại. Ứng dụng dùng EF Core để tạo lược đồ khi khởi chạy lần đầu. [Tài liệu nhà cung cấp SQL Server cho EF Core](https://learn.microsoft.com/en-us/ef/core/providers/sql-server/)

## Các thao tác mẫu

| Màn hình | Thao tác |
| --- | --- |
| Tài sản cố định | Lọc theo mã, tên, nhóm, bộ phận và trạng thái. Ghi tăng để tạo hồ sơ kèm chứng từ. |
| Hồ sơ tài sản | Xem nguyên giá, khấu hao lũy kế, giá trị còn lại và chứng từ. Thực hiện điều chuyển, ghi giảm hoặc thanh lý. |
| Biến động tài sản | Lọc sổ chứng từ theo nghiệp vụ và khoảng ngày. Thanh lý ghi nhận khoản thu riêng. |
| Khấu hao | Chọn kỳ để xem các dòng tính trước và phân bổ theo bộ phận. Kế toán hoặc quản trị có thể chốt kỳ tiếp theo sau khi tháng kết thúc. |
| Báo cáo | Chọn sổ TSCĐ, bảng phân bổ hoặc báo cáo biến động. Lọc khoảng kỳ và bộ phận rồi xuất tệp `.xlsx`. |
| Quản trị | Thêm bộ phận, nhóm tài sản, tài khoản. Đặt vai trò, đổi mật khẩu và khóa tài khoản. |

Có thể hủy hiệu lực chứng từ gần nhất của tài sản trong kỳ mở bằng cách nhập lý do tại hồ sơ tài sản. Sau đó lập chứng từ thay thế nếu cần. Với kỳ đã chốt, quản trị viên có thể mở lại kỳ đã chốt gần nhất, xem lý do, tải bản chốt cũ dưới dạng JSON và chốt lại sau khi điều chỉnh.

Công thức của đồ án áp dụng mức khấu hao đường thẳng theo tháng dương lịch, lấy nguyên giá trừ giá trị thu hồi ước tính làm cơ sở. Khi nâng cấp dữ liệu đang sử dụng, ứng dụng giữ các kỳ đã chốt và áp dụng công thức mới cho lần chốt tiếp theo. Cơ sở dữ liệu phiên bản cũ được nâng lược đồ khi khởi động.

Có thể thực hành ghi tăng, điều chuyển, ghi giảm và thanh lý với ngày trong kỳ đang mở. Để thực hành chốt kỳ từ đầu, chạy cấu hình Development với cơ sở dữ liệu mới, tắt `Demo__Enabled` và đặt tài khoản khởi tạo theo mục bên dưới. Sau đó ghi tăng tài sản có ngày đưa vào sử dụng thuộc tháng đã kết thúc.

## Khởi tạo với dữ liệu riêng

Đặt `Demo__Enabled=false` khi chạy Development với dữ liệu thật hoặc cấu hình mới. Cấu hình môi trường Production dùng cơ sở dữ liệu `SoTaiSan` theo mặc định và yêu cầu HTTPS. Trước lần chạy đầu, cung cấp `Setup__AdminUser` và `Setup__AdminPassword` qua biến môi trường hoặc cấu hình bí mật của máy chủ. Mật khẩu ban đầu dài từ 10 đến 128 ký tự. Sau khi tài khoản đầu tiên được tạo, quản trị viên có thể tạo và quản lý các tài khoản còn lại trên website.

## Tài liệu đồ án

[Phân tích nghiệp vụ và năm sơ đồ](docs/phan-tich-nghiep-vu.md) gồm Use Case, Activity, Sequence, Class Diagram và ERD.
