
const express = require("express");
const router = express.Router();
const db = require("./db");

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
