const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const db = require("./db");

// POST /register
// Body JSON:
// {
//   "full_name": "Nguyen Van A",
//   "email": "a@example.com",
//   "password": "Password123",
//   "phone": "0901234567",
//   "gender": "Nam",
//   "date_of_birth": "2000-01-31",
//   "address": "Ha Noi"
// }

function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day;
}

router.post("/", (req, res) => {
    const body = req.body || {};
    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    // Thông tin cá nhân bổ sung không bắt buộc.
    const phone = body.phone == null || body.phone === "" ? null : String(body.phone).trim();
    const gender = body.gender == null || body.gender === "" ? null : body.gender;
    const dateOfBirth = body.date_of_birth == null || body.date_of_birth === ""
        ? null
        : body.date_of_birth;
    const address = body.address == null || body.address === ""
        ? null
        : String(body.address).trim();

    if (!fullName || !email || !password) {
        return res.status(400).json({
            success: false,
            message: "Vui lòng nhập họ tên, email và mật khẩu"
        });
    }

    if (fullName.length > 100 || email.length > 100 || password.length > 128) {
        return res.status(400).json({
            success: false,
            message: "Họ tên, email hoặc mật khẩu vượt quá độ dài cho phép"
        });
    }

    // Kiểm tra định dạng email cơ bản.
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
        return res.status(400).json({
            success: false,
            message: "Email không đúng định dạng"
        });
    }

    if (password.length < 8) {
        return res.status(400).json({
            success: false,
            message: "Mật khẩu phải có ít nhất 8 ký tự"
        });
    }

    if (phone !== null && (phone.length > 20 || !/^\+?[0-9\s().-]{8,20}$/.test(phone))) {
        return res.status(400).json({
            success: false,
            message: "Số điện thoại không hợp lệ"
        });
    }

    if (gender !== null && !["Nam", "Nữ", "Khác"].includes(gender)) {
        return res.status(400).json({
            success: false,
            message: "Giới tính phải là Nam, Nữ hoặc Khác"
        });
    }

    if (dateOfBirth !== null && !isValidDate(dateOfBirth)) {
        return res.status(400).json({
            success: false,
            message: "Ngày sinh phải có định dạng YYYY-MM-DD và là ngày hợp lệ"
        });
    }

    if (address !== null && address.length > 255) {
        return res.status(400).json({
            success: false,
            message: "Địa chỉ không được vượt quá 255 ký tự"
        });
    }

    // Kiểm tra email đã được sử dụng chưa trước khi tạo tài khoản.
    db.query(
        "SELECT id FROM patients WHERE LOWER(email) = ? LIMIT 1",
        [email],
        (findError, rows) => {
            if (findError) {
                console.error("Lỗi kiểm tra email đăng ký:", findError.message);
                return res.status(500).json({
                    success: false,
                    message: "Lỗi máy chủ khi đăng ký tài khoản"
                });
            }

            if (rows.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "Email này đã được đăng ký"
                });
            }

            // Không lưu mật khẩu dạng văn bản thường. Mỗi tài khoản có salt riêng.
            const salt = crypto.randomBytes(16);
            const passwordHash = crypto.scryptSync(password, salt, 64);

            const sql = `
                INSERT INTO patients
                    (full_name, email, phone, gender, date_of_birth, address,
                     password_salt, password_hash)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `;

            db.query(
                sql,
                [
                    fullName,
                    email,
                    phone,
                    gender,
                    dateOfBirth,
                    address,
                    salt.toString("hex"),
                    passwordHash.toString("hex")
                ],
                (insertError, result) => {
                    if (insertError) {
                        // Trường hợp hai yêu cầu đăng ký cùng email đến gần như đồng thời.
                        if (insertError.code === "ER_DUP_ENTRY") {
                            return res.status(409).json({
                                success: false,
                                message: "Email này đã được đăng ký"
                            });
                        }

                        console.error("Lỗi lưu tài khoản:", insertError.message);
                        return res.status(500).json({
                            success: false,
                            message: "Không thể lưu tài khoản. Vui lòng thử lại"
                        });
                    }

                    return res.status(201).json({
                        success: true,
                        message: "Đăng ký tài khoản thành công",
                        user: {
                            id: result.insertId,
                            full_name: fullName,
                            email,
                            phone,
                            gender,
                            date_of_birth: dateOfBirth,
                            address
                        }
                    });
                }
            );
        }
    );
});

module.exports = router;
