// Tao/cap nhat mat khau demo cho benh nhan mau de thu API bang Postman.
// Tai khoan demo: minhanh@example.com | Mat khau: Demo@123
const crypto = require("crypto");
const db = require("./db");

const demoEmail = process.env.DEMO_EMAIL || "minhanh@example.com";
const demoPassword = process.env.DEMO_PASSWORD || "Demo@123";
const salt = crypto.randomBytes(16);
const passwordHash = crypto.scryptSync(demoPassword, salt, 64);

db.query(
    `UPDATE patients
     SET password_salt = ?, password_hash = ?
     WHERE LOWER(email) = LOWER(?)`,
    [salt.toString("hex"), passwordHash.toString("hex"), demoEmail],
    (err, result) => {
        if (err) {
            console.error("Không thể tạo mật khẩu demo:", err.message);
            return db.end();
        }

        if (result.affectedRows === 0) {
            console.log(`Không tìm thấy bệnh nhân có email ${demoEmail}. Hãy chạy database.sql trước.`);
        } else {
            console.log("Đã tạo mật khẩu demo thành công.");
            console.log("Email:", demoEmail);
            console.log("Mật khẩu:", demoPassword);
        }
        db.end();
    }
);
