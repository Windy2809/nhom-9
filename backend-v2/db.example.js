// Mẫu cấu hình XAMPP. Khi khởi động lần đầu, server.js sao chép file này thành db.js.
// Nếu MySQL của bạn có mật khẩu, sửa bản db.js cục bộ hoặc đặt biến DB_PASSWORD.
const mysql = require("mysql2/promise");
const fs = require("node:fs");
const path = require("node:path");

const config = {
    host: "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    charset: "utf8mb4",
    dateStrings: true
};

const pool = mysql.createPool({
    ...config, database: "lichsuckhoe_n9_demo", connectionLimit: 8
});
pool.on("connection", connection => connection.query("SET time_zone = '+07:00'"));

async function khoiTao() {
    // Chỉ bật nhiều câu lệnh cho file SQL đóng gói, không bật cho API.
    const conn = await mysql.createConnection({ ...config, multipleStatements: true });
    try {
        const sql = fs.readFileSync(path.join(__dirname, "database.sql"), "utf8");
        await conn.query(sql);
    } finally {
        await conn.end();
    }
}

// Mỗi lần đặt, đổi hoặc hủy dùng đúng một kết nối từ đầu đến cuối.
async function giaoDich(thucHien) {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const result = await thucHien(conn);
        await conn.commit();
        return result;
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
}

module.exports = { pool, khoiTao, giaoDich };
