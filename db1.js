
const mysql = require("mysql2");

const db = mysql.createConnection({
    host: "localhost",
    port: 3306,
    user: "root",
    password: "",
    database: "lich_suc_khoe"
});

db.connect((err) => {
    if (err) {
        console.error("Lỗi kết nối MySQL:", err.message);
        return;
    }

    console.log("Đã kết nối MySQL thành công!");
});

module.exports = db;
