const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const db = require("./db");

// So sánh mật khẩu nhập vào với mật khẩu đã băm bằng scrypt.
function verifyPassword(password, saltHex, hashHex) {
    if (!saltHex || !hashHex) return false;

    try {
        const salt = Buffer.from(saltHex, "hex");
        const savedHash = Buffer.from(hashHex, "hex");
        if (salt.length === 0 || savedHash.length !== 64) return false;

        const inputHash = crypto.scryptSync(password, salt, 64);
        return crypto.timingSafeEqual(inputHash, savedHash);
    } catch (error) {
        return false;
    }
}

// POST /login
// Body JSON: { "email": "minhanh@example.com", "password": "Demo@123" }
router.post("/", (req, res) => {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string" ||
        !email.trim() || !password) {
        return res.status(400).json({
            success: false,
            message: "Vui lòng nhập email và mật khẩu"
        });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail.length > 150 || password.length > 128) {
        return res.status(400).json({
            success: false,
            message: "Email hoặc mật khẩu không hợp lệ"
        });
    }

    const sql = `
        SELECT id, full_name, email, phone, password_salt, password_hash
        FROM patients
        WHERE LOWER(email) = ?
        LIMIT 1
    `;

    db.query(sql, [normalizedEmail], (err, rows) => {
        if (err) {
            console.error("Lỗi truy vấn đăng nhập:", err.message);
            return res.status(500).json({
                success: false,
                message: "Lỗi máy chủ khi đăng nhập"
            });
        }

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Email hoặc mật khẩu không đúng"
            });
        }

        const patient = rows[0];
        const passwordIsCorrect = verifyPassword(
            password,
            patient.password_salt,
            patient.password_hash
        );

        if (!passwordIsCorrect) {
            return res.status(401).json({
                success: false,
                message: "Email hoặc mật khẩu không đúng"
            });
        }

        // Không trả password_hash hoặc password_salt về client.
        return res.status(200).json({
            success: true,
            message: "Đăng nhập thành công",
            user: {
                id: patient.id,
                full_name: patient.full_name,
                email: patient.email,
                phone: patient.phone
            }
        });
    });
});

module.exports = router;
