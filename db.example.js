
const mysql = require("mysql2");

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "MAT_KHAU_CUA_BAN",
    database: "lichsuckhoe"
});

module.exports = db;
