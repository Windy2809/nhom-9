
const express = require("express");
const router = express.Router();
const db = require("./db");

router.get("/", (req, res) => {
    db.query(`
        SELECT
            doctor_schedules.id,
            doctors.full_name AS doctor_name,
            doctors.specialty,
            doctor_schedules.work_date,
            doctor_schedules.start_time,
            doctor_schedules.end_time,
            doctor_schedules.status AS schedule_status,
            appointments.booking_code,
            patients.full_name AS patient_name,
            appointments.status AS appointment_status
        FROM doctor_schedules
        JOIN doctors
            ON doctor_schedules.doctor_id = doctors.id
        LEFT JOIN appointments
            ON doctor_schedules.id = appointments.schedule_id
            AND appointments.status <> 'Đã hủy'
        LEFT JOIN patients
            ON appointments.patient_id = patients.id
        ORDER BY doctor_schedules.work_date,
                 doctor_schedules.start_time
    `, (err, data) => {
        if (err) {
            return res.status(500).send("Lỗi truy vấn");
        }

        res.json(data);
    });
});

module.exports = router;
