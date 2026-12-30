const express = require("express");
const router = express.Router();
const db = require("./db");

// GET /doctors hoặc /doctors?specialty=Tim%20m%E1%BA%A1ch
router.get("/", (req, res) => {
    const specialty = req.query.specialty;
    if (specialty !== undefined && typeof specialty !== "string") {
        return res.status(400).json({ message: "Chuyên khoa không hợp lệ" });
    }

    let sql = "SELECT * FROM doctors";
    const params = [];
    if (specialty && specialty.trim()) {
        sql += " WHERE specialty = ?";
        params.push(specialty.trim());
    }

    db.query(sql, params, (err, data) => {
        if (err) {
            return res.status(500).send("Lỗi truy vấn");
        }

        res.json(data);
    });
});

// GET /doctors/:id/schedules trả về giờ trống còn có thể đặt.
router.get("/:id/schedules", (req, res) => {
    const doctorId = Number(req.params.id);
    if (!Number.isSafeInteger(doctorId) || doctorId <= 0) {
        return res.status(400).json({ message: "Mã bác sĩ không hợp lệ" });
    }

    const sql = `
        SELECT ds.id, ds.doctor_id, DATE_FORMAT(ds.work_date, '%Y-%m-%d') AS work_date,
               ds.start_time, ds.end_time, ds.status
        FROM doctor_schedules ds
        WHERE ds.doctor_id = ?
          AND ds.status = 'Trống'
          AND TIMESTAMP(ds.work_date, ds.start_time) > NOW()
          AND NOT EXISTS (
              SELECT 1 FROM appointments a
              WHERE a.schedule_id = ds.id AND a.status <> 'Đã hủy'
          )
        ORDER BY ds.work_date, ds.start_time, ds.id
    `;

    db.query(sql, [doctorId], (err, rows) => {
        if (err) {
            return res.status(500).json({ message: "Không thể lấy giờ trống" });
        }

        res.json(rows);
    });
});

module.exports = router;
