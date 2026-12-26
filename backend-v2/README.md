# Nhóm 9 · Quản lý phòng khám và đặt lịch khám bệnh

Bản thực hành trong `backend-v2` dùng cổng **3001** và cơ sở dữ liệu mẫu **lichsuckhoe_n9_demo**. Bản ở thư mục gốc dùng cổng 3000. Các lệnh dưới đây chạy trong thư mục `backend-v2` sau khi ghép đủ `datLich.js` và `lichKham.js`.

## Chạy trên Windows

1. Bật MySQL trong XAMPP. Dùng Node.js 18 trở lên và npm.
2. Nếu có bản demo khác đang chạy ở cổng 3001, dừng bản đó bằng Ctrl+C trước khi chạy bản vừa ghép.
3. Mở `Chay-demo.cmd`. Lần đầu chương trình cài thư viện, tạo `db.js` từ `db.example.js` và khởi tạo 7 bảng dữ liệu mẫu. Giữ cửa sổ mở khi thấy địa chỉ `http://127.0.0.1:3001`.
4. Nếu MySQL cần mật khẩu, sửa bản `db.js` trên máy rồi chạy lại. Giữ thông tin kết nối thật trên máy. Không nhập dữ liệu bệnh nhân thật vào bản thực hành.

Có thể chạy trong PowerShell thay cho bước 3.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd start
```

## Chạy bộ kiểm thử

Bộ Postman v3 nằm trong `postman/collections/Nhom9_API`. Giữ cả thư mục `.resources` chứa địa chỉ máy chủ. Chọn bộ **Nhóm 9 | Lịch Sức Khỏe | 8 API** rồi chạy một lượt theo thứ tự **01 đến 11**, không cần Environment. Mỗi lượt tạo một lịch mới, đổi giờ, hủy lịch và kiểm tra lịch sử hủy. Kết quả mong đợi là **11 yêu cầu, 22 kiểm tra đạt và 0 lỗi**.

| Người phụ trách | API | Bước |
|---|---|---|
| Nguyễn Hoàng Đức | `POST /login` | 01, 07 |
| Nguyễn Hoàng Đức | `GET /doctors` | 02 |
| Nguyễn Hoàng Đức | `GET /doctors/:id/schedules` | 03 |
| Nguyễn Hoàng Đức | `POST /appointments` | 04 |
| Lê Hữu Phong | `GET /appointments` | 05, 11 |
| Lê Hữu Phong | `PUT /appointments/reschedule/:id` | 06 |
| Lê Hữu Phong | `GET /doctor-schedule` | 08, 10 |
| Lê Hữu Phong | `PUT /appointments/cancel/:id` | 09 |

Các bước 01 và 07 tự lấy token theo vai trò. Bước 03 lấy hai giờ trống của cùng bác sĩ. Bước 04 lưu ID lịch cho các yêu cầu đổi và hủy. Chạy lại từ đầu nếu phiên đăng nhập hết hạn.

Sau khi đã cài thư viện và bật MySQL, có thể chạy thêm `npm.cmd test` để kiểm tra phân quyền, dữ liệu đầu vào và trường hợp hai người đặt cùng một giờ. Chờ bộ Postman chạy xong rồi mới chạy lệnh này.
