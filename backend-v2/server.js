// Nhóm 9 - Máy chủ dùng chung. Chỉ chạy cục bộ với dữ liệu mẫu.
const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const config = path.join(__dirname, "db.js");
if (!fs.existsSync(config)) {
    fs.copyFileSync(path.join(__dirname, "db.example.js"), config, fs.constants.COPYFILE_EXCL);
}
const { khoiTao } = require("./db");
const datLich = require("./datLich");
const lichKham = require("./lichKham");
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
app.use(datLich.router);    // TV1 - Đăng nhập, bác sĩ, khung giờ và đặt lịch
app.use(lichKham);         // TV2 - Lịch hẹn và lịch làm việc
app.use((req, res) => res.status(404).json({ message: "Đường dẫn không tồn tại" }));

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === "entity.parse.failed")
        return res.status(400).json({ message: "Nội dung JSON không hợp lệ" });
    if (err.type === "entity.too.large")
        return res.status(413).json({ message: "Nội dung quá lớn" });
    if (err.http) return res.status(err.http).json({ message: err.message });
    if (err.code === "ER_LOCK_DEADLOCK" || err.code === "ER_LOCK_WAIT_TIMEOUT")
        return res.status(409).json({ message: "Lịch đang được cập nhật. Vui lòng thử lại." });
    console.error("Lỗi xử lý yêu cầu:", err.code || err.name);
    res.status(500).json({ message: "Không xử lý được yêu cầu" });
});

if (require.main === module) {
    const port = Number(process.env.PORT || 3001);
    khoiTao().then(() => {
        app.listen(port, "127.0.0.1", err => {
            if (err) {
                console.error("Không mở được cổng", port, err.code);
                process.exit(1);
            }
            console.log("Nhóm 9 | Sẵn sàng tại http://127.0.0.1:" + port);
            console.log("CSDL lichsuckhoe_n9_demo | Mở bộ Postman và chạy từ bước 01.");
        });
    }).catch(err => {
        console.error("Chưa khởi tạo được MySQL:", err.code || err.name);
        console.error("Kiểm tra MySQL trong XAMPP, cổng và tài khoản trong db.js.");
        process.exit(1);
    });
}
module.exports = app;
