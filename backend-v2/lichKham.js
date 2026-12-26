// TV2 - Lê Hữu Phong | Xem, đổi, hủy lịch hẹn và xem lịch làm việc của bác sĩ.
const express = require("express");
const router = express.Router();
const { pool, giaoDich } = require("./db");
const { yeuCau, docId, docNgay, loi } = require("./datLich");

function locTrangThai(status) {
    if (status === undefined || status === "" || status === "Tất cả") return null;
    if (typeof status !== "string" || status.length > 30) loi(400, "Trạng thái không hợp lệ");
    return status;
}

// 5. GET /appointments. Chỉ truy vấn lịch của bệnh nhân đang đăng nhập.
router.get("/appointments", yeuCau("patient"), async (req, res) => {
    if (req.query.patient_id !== undefined && docId(req.query.patient_id) !== req.user.id)
        loi(403, "Không thể xem lịch của bệnh nhân khác");
    const status = locTrangThai(req.query.status);
    let sql = `
        SELECT a.id, a.booking_code, a.schedule_id, p.full_name AS patient_name,
               d.full_name AS doctor_name, d.specialty, d.room,
               s.work_date, s.start_time, s.end_time, a.status, a.note
        FROM appointments a
        JOIN patients p ON p.id = a.patient_id
        JOIN doctor_schedules s ON s.id = a.schedule_id
        JOIN doctors d ON d.id = s.doctor_id
        WHERE a.patient_id = ?`;
    const params = [req.user.id];
    if (status === "Sắp tới") {
        sql += ` AND a.status IN ('Chờ xác nhận', 'Đã xác nhận')
                 AND TIMESTAMP(s.work_date, s.start_time) > NOW()`;
    } else if (status) {
        sql += " AND a.status = ?";
        params.push(status);
    }
    sql += " ORDER BY s.work_date, s.start_time, a.id";
    const [rows] = await pool.execute(sql, params);
    res.json(rows);
});

// Đổi và hủy đều phải kiểm tra đúng người, đúng trạng thái và khóa lịch hẹn.
async function layLichCho(conn, id, patientId) {
    const [rows] = await conn.execute(`
        SELECT id, booking_code, schedule_id, status FROM appointments
        WHERE id = ? AND patient_id = ? FOR UPDATE`, [id, patientId]);
    if (!rows.length) loi(404, "Không tìm thấy lịch hẹn của bạn");
    if (rows[0].status !== "Chờ xác nhận") loi(409, "Chỉ được thay đổi lịch đang chờ xác nhận");
    return rows[0];
}

// 6. PUT /appointments/reschedule/:id. Body JSON chứa schedule_id của giờ MỚI.
router.put("/appointments/reschedule/:id", yeuCau("patient"), async (req, res) => {
    const id = docId(req.params.id);
    const newId = docId(req.body?.schedule_id);
    const result = await giaoDich(async conn => {
        const lich = await layLichCho(conn, id, req.user.id);
        if (lich.schedule_id === newId) loi(400, "Đây là khung giờ hiện tại");

        // Khóa hai khung giờ theo cùng thứ tự, rồi cập nhật cả hai trong một giao dịch.
        const [slots] = await conn.execute(`
            SELECT id, doctor_id, status, TIMESTAMP(work_date, start_time) > NOW() AS sap_toi
            FROM doctor_schedules WHERE id IN (?, ?) ORDER BY id FOR UPDATE`,
            [lich.schedule_id, newId]);
        const cu = slots.find(s => s.id === lich.schedule_id);
        const moi = slots.find(s => s.id === newId);
        if (!cu || !moi) loi(404, "Không tìm thấy khung giờ");
        if (cu.doctor_id !== moi.doctor_id) loi(400, "Cần chọn cùng bác sĩ");
        if (!moi.sap_toi || !cu.sap_toi) loi(409, "Đã quá giờ khám");
        if (cu.status !== "Kín" || moi.status !== "Trống") loi(409, "Khung giờ không khả dụng");

        await conn.execute("UPDATE appointments SET schedule_id = ? WHERE id = ?", [newId, id]);
        await conn.execute("UPDATE doctor_schedules SET status = 'Trống' WHERE id = ?", [cu.id]);
        await conn.execute("UPDATE doctor_schedules SET status = 'Kín' WHERE id = ?", [moi.id]);
        return { message: "Đổi lịch thành công", booking_code: lich.booking_code,
            old_schedule_id: cu.id, new_schedule_id: moi.id };
    });
    res.json(result);
});

// 7. PUT /appointments/cancel/:id. Giữ lịch sử hủy, trả lại khung giờ.
router.put("/appointments/cancel/:id", yeuCau("patient"), async (req, res) => {
    const id = docId(req.params.id);
    const result = await giaoDich(async conn => {
        const lich = await layLichCho(conn, id, req.user.id);
        const [rows] = await conn.execute(`
            SELECT status, TIMESTAMP(work_date, start_time) > NOW() AS sap_toi
            FROM doctor_schedules WHERE id = ? FOR UPDATE`, [lich.schedule_id]);
        if (!rows.length || rows[0].status !== "Kín" || !rows[0].sap_toi)
            loi(409, "Khung giờ không thể hủy");
        await conn.execute("UPDATE appointments SET status = 'Đã hủy' WHERE id = ?", [id]);
        await conn.execute("UPDATE doctor_schedules SET status = 'Trống' WHERE id = ?", [lich.schedule_id]);
        return { message: "Hủy lịch thành công", booking_code: lich.booking_code, status: "Đã hủy" };
    });
    res.json(result);
});

// 8. GET /doctor-schedule. Cả giờ trống và giờ đã đặt của bác sĩ đang đăng nhập.
router.get("/doctor-schedule", yeuCau("doctor"), async (req, res) => {
    if (req.query.doctor_id !== undefined && docId(req.query.doctor_id) !== req.user.id)
        loi(403, "Không thể xem lịch của bác sĩ khác");
    const date = docNgay(req.query.date);
    const status = locTrangThai(req.query.status);
    let sql = `
        SELECT s.id, d.full_name AS doctor_name, d.specialty,
               s.work_date, s.start_time, s.end_time, s.status AS schedule_status,
               a.booking_code, p.full_name AS patient_name, a.status AS appointment_status
        FROM doctor_schedules s
        JOIN doctors d ON d.id = s.doctor_id
        LEFT JOIN appointments a ON a.schedule_id = s.id AND a.status <> 'Đã hủy'
        LEFT JOIN patients p ON p.id = a.patient_id
        WHERE s.doctor_id = ?`;
    const params = [req.user.id];
    if (date) {
        sql += " AND s.work_date = ?";
        params.push(date);
    }
    if (status) {
        sql += ["Trống", "Kín"].includes(status) ? " AND s.status = ?" : " AND a.status = ?";
        params.push(status);
    }
    sql += " ORDER BY s.work_date, s.start_time, s.id";
    const [rows] = await pool.execute(sql, params);
    res.json(rows);
});

module.exports = router;
