
const express = require("express");
const router = express.Router();
const db = require("./db");
const crypto = require("crypto");


// POST /appointments
// Tao lich hen moi cho benh nhan da dang ky.
// Body JSON: { "patient_id": 1, "schedule_id": 13 }
router.post("/", (req, res) => {
    const patientId = Number(req.body && req.body.patient_id);
    const scheduleId = Number(req.body && req.body.schedule_id);

    if (!Number.isInteger(patientId) || patientId <= 0 ||
        !Number.isInteger(scheduleId) || scheduleId <= 0) {
        return res.status(400).json({
            success: false,
            message: "patient_id va schedule_id phai la so nguyen duong"
        });
    }

    db.beginTransaction((beginError) => {
        if (beginError) {
            console.error("Loi bat dau dat lich:", beginError.message);
            return res.status(500).json({
                success: false,
                message: "Khong the bat dau tao lich hen"
            });
        }

        const rollback = (statusCode, message) => {
            db.rollback(() => {
                return res.status(statusCode).json({
                    success: false,
                    message
                });
            });
        };

        // Kiem tra benh nhan ton tai.
        db.query(
            "SELECT id, full_name FROM patients WHERE id = ? LIMIT 1 FOR UPDATE",
            [patientId],
            (patientError, patients) => {
                if (patientError) {
                    console.error("Loi tim benh nhan:", patientError.message);
                    return rollback(500, "Loi khi kiem tra benh nhan");
                }

                if (patients.length === 0) {
                    return rollback(404, "Khong tim thay benh nhan. Hay dang ky tai khoan truoc.");
                }

                // Khoa khung gio trong transaction de tranh hai nguoi dat cung mot gio.
                db.query(
                    `SELECT
                        ds.id,
                        ds.doctor_id,
                        ds.work_date,
                        ds.start_time,
                        ds.end_time,
                        ds.status,
                        d.full_name AS doctor_name,
                        d.specialty,
                        d.room,
                        CASE
                            WHEN ds.work_date < CURDATE()
                              OR (ds.work_date = CURDATE() AND ds.end_time <= CURTIME())
                            THEN 1 ELSE 0
                        END AS is_past
                     FROM doctor_schedules ds
                     JOIN doctors d ON d.id = ds.doctor_id
                     WHERE ds.id = ?
                     LIMIT 1
                     FOR UPDATE`,
                    [scheduleId],
                    (scheduleError, schedules) => {
                        if (scheduleError) {
                            console.error("Loi tim khung gio:", scheduleError.message);
                            return rollback(500, "Loi khi kiem tra khung gio");
                        }

                        if (schedules.length === 0) {
                            return rollback(404, "Khong tim thay khung gio kham");
                        }

                        const schedule = schedules[0];

                        if (schedule.is_past) {
                            return rollback(400, "Khong the dat khung gio trong qua khu");
                        }

                        if (schedule.status !== "Trống") {
                            return rollback(409, "Khung gio nay da duoc dat hoac khong con trong");
                        }

                        // Kiem tra them de tranh dat trung neu trang thai khung gio bi lech du lieu.
                        db.query(
                            `SELECT id
                             FROM appointments
                             WHERE schedule_id = ? AND status <> 'Đã hủy'
                             LIMIT 1
                             FOR UPDATE`,
                            [scheduleId],
                            (existingError, existingAppointments) => {
                                if (existingError) {
                                    console.error("Loi kiem tra lich trung:", existingError.message);
                                    return rollback(500, "Loi khi kiem tra lich hen trung");
                                }

                                if (existingAppointments.length > 0) {
                                    return rollback(409, "Khung gio nay da co lich hen");
                                }

                                // Ma dat lich duy nhat, vi du: LH<timestamp><random>.
                                const bookingCode = "LH" +
                                    Date.now().toString(36).toUpperCase() +
                                    crypto.randomBytes(3).toString("hex").toUpperCase();

                                db.query(
                                    `INSERT INTO appointments
                                        (booking_code, patient_id, schedule_id, status)
                                     VALUES (?, ?, ?, 'Chờ xác nhận')`,
                                    [bookingCode, patientId, scheduleId],
                                    (insertError, result) => {
                                        if (insertError) {
                                            console.error("Loi tao lich hen:", insertError.message);
                                            return rollback(500, "Khong the tao lich hen");
                                        }

                                        db.query(
                                            "UPDATE doctor_schedules SET status = 'Kín' WHERE id = ? AND status = 'Trống'",
                                            [scheduleId],
                                            (updateError, updateResult) => {
                                                if (updateError) {
                                                    console.error("Loi cap nhat khung gio:", updateError.message);
                                                    return rollback(500, "Khong the cap nhat trang thai khung gio");
                                                }

                                                if (updateResult.affectedRows !== 1) {
                                                    return rollback(409, "Khung gio vua duoc dat boi nguoi khac");
                                                }

                                                db.commit((commitError) => {
                                                    if (commitError) {
                                                        console.error("Loi luu lich hen:", commitError.message);
                                                        return rollback(500, "Khong the luu lich hen");
                                                    }

                                                    return res.status(201).json({
                                                        success: true,
                                                        message: "Dat lich kham thanh cong. Lich hen dang cho xac nhan.",
                                                        appointment: {
                                                            id: result.insertId,
                                                            booking_code: bookingCode,
                                                            patient_id: patientId,
                                                            patient_name: patients[0].full_name,
                                                            schedule_id: scheduleId,
                                                            doctor_name: schedule.doctor_name,
                                                            specialty: schedule.specialty,
                                                            room: schedule.room,
                                                            work_date: schedule.work_date,
                                                            start_time: schedule.start_time,
                                                            end_time: schedule.end_time,
                                                            status: "Chờ xác nhận"
                                                        }
                                                    });
                                                });
                                            }
                                        );
                                    }
                                );
                            }
                        );
                    }
                );
            }
        );
    });
});

router.get("/", (req, res) => {
    db.query(`
        SELECT
            appointments.id,
            appointments.booking_code,
            patients.full_name AS patient_name,
            doctors.full_name AS doctor_name,
            doctors.specialty,
            doctors.room,
            doctor_schedules.work_date,
            doctor_schedules.start_time,
            doctor_schedules.end_time,
            appointments.status
        FROM appointments
        JOIN patients
            ON appointments.patient_id = patients.id
        JOIN doctor_schedules
            ON appointments.schedule_id = doctor_schedules.id
        JOIN doctors
            ON doctor_schedules.doctor_id = doctors.id
        ORDER BY doctor_schedules.work_date,
                 doctor_schedules.start_time
    `, (err, data) => {
        if (err) {
            return res.status(500).send("Lỗi truy vấn");
        }

        res.json(data);
    });
});


router.put("/reschedule/:id", (req, res) => {
    const appointmentId = Number(req.params.id);
    const newScheduleId = Number(req.body.schedule_id);

    if (!Number.isInteger(appointmentId) ||
        !Number.isInteger(newScheduleId)) {
        return res.status(400).json({
            message: "Thông tin lịch hẹn không hợp lệ"
        });
    }

    db.beginTransaction((err) => {
        if (err) {
            return res.status(500).json({
                message: err.message
            });
        }

        const rollback = (status, message) => {
            db.rollback(() => {
                res.status(status).json({ message });
            });
        };

        db.query(
            "SELECT * FROM appointments WHERE id = ? FOR UPDATE",
            [appointmentId],
            (err, appointments) => {
                if (err) {
                    return rollback(500, err.message);
                }

                if (appointments.length === 0) {
                    return rollback(404, "Không tìm thấy lịch hẹn");
                }

                const appointment = appointments[0];
                const oldScheduleId = appointment.schedule_id;

                if (appointment.status !== "Chờ xác nhận") {
                    return rollback(
                        400,
                        "Chỉ có thể đổi lịch đang chờ xác nhận"
                    );
                }

                if (oldScheduleId === newScheduleId) {
                    return rollback(
                        400,
                        "Đây là khung giờ hiện tại"
                    );
                }

                db.query(
                    `SELECT * FROM doctor_schedules
                     WHERE id IN (?, ?)
                     ORDER BY id FOR UPDATE`,
                    [oldScheduleId, newScheduleId],
                    (err, schedules) => {
                        if (err) {
                            return rollback(500, err.message);
                        }

                        const oldSchedule = schedules.find(
                            s => s.id === oldScheduleId
                        );

                        const newSchedule = schedules.find(
                            s => s.id === newScheduleId
                        );

                        if (!oldSchedule || !newSchedule) {
                            return rollback(
                                404,
                                "Không tìm thấy khung giờ"
                            );
                        }

                        if (oldSchedule.doctor_id !== newSchedule.doctor_id) {
                            return rollback(
                                400,
                                "Không thể đổi sang lịch của bác sĩ khác"
                            );
                        }

                        if (newSchedule.status !== "Trống") {
                            return rollback(
                                400,
                                "Khung giờ mới đã được đặt"
                            );
                        }

                        db.query(
                            "UPDATE appointments SET schedule_id = ? WHERE id = ?",
                            [newScheduleId, appointmentId],
                            (err) => {
                                if (err) {
                                    return rollback(500, err.message);
                                }

                                db.query(
                                    `UPDATE doctor_schedules
                                     SET status = CASE
                                         WHEN id = ? THEN 'Trống'
                                         WHEN id = ? THEN 'Kín'
                                     END
                                     WHERE id IN (?, ?)`,
                                    [
                                        oldScheduleId,
                                        newScheduleId,
                                        oldScheduleId,
                                        newScheduleId
                                    ],
                                    (err) => {
                                        if (err) {
                                            return rollback(500, err.message);
                                        }

                                        db.commit((err) => {
                                            if (err) {
                                                return rollback(500, err.message);
                                            }

                                            res.json({
                                                message: "Đổi lịch thành công",
                                                booking_code: appointment.booking_code,
                                                old_schedule_id: oldScheduleId,
                                                new_schedule_id: newScheduleId
                                            });
                                        });
                                    }
                                );
                            }
                        );
                    }
                );
            }
        );
    });
});


router.put("/cancel/:id", (req, res) => {
    const appointmentId = Number(req.params.id);

    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
        return res.status(400).json({
            message: "ID lịch hẹn không hợp lệ"
        });
    }

    db.beginTransaction((err) => {
        if (err) {
            return res.status(500).json({
                message: err.message
            });
        }

        db.query(
            "SELECT * FROM appointments WHERE id = ? FOR UPDATE",
            [appointmentId],
            (err, data) => {
                if (err) {
                    return db.rollback(() => {
                        res.status(500).json({
                            message: "Lỗi truy vấn"
                        });
                    });
                }

                if (data.length === 0) {
                    return db.rollback(() => {
                        res.status(404).json({
                            message: "Không tìm thấy lịch hẹn"
                        });
                    });
                }

                const appointment = data[0];

                if (appointment.status !== "Chờ xác nhận") {
                    return db.rollback(() => {
                        res.status(400).json({
                            message: "Chỉ có thể hủy lịch đang chờ xác nhận"
                        });
                    });
                }

                db.query(
                    "UPDATE appointments SET status = 'Đã hủy' WHERE id = ?",
                    [appointmentId],
                    (err) => {
                        if (err) {
                            return db.rollback(() => {
                                res.status(500).json({
                                    message: "Không thể hủy lịch"
                                });
                            });
                        }

                        db.query(
                            "UPDATE doctor_schedules SET status = 'Trống' WHERE id = ?",
                            [appointment.schedule_id],
                            (err) => {
                                if (err) {
                                    return db.rollback(() => {
                                        res.status(500).json({
                                            message: "Không thể cập nhật giờ khám"
                                        });
                                    });
                                }

                                db.commit((err) => {
                                    if (err) {
                                        return db.rollback(() => {
                                            res.status(500).json({
                                                message: "Không thể lưu thay đổi"
                                            });
                                        });
                                    }

                                    res.json({
                                        message: "Hủy lịch thành công",
                                        booking_code: appointment.booking_code,
                                        status: "Đã hủy"
                                    });
                                });
                            }
                        );
                    }
                );
            }
        );
    });
});


module.exports = router;
