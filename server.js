const express = require("express");
const app = express();

app.use(express.json());

const doctors = require("./doctors");
const postAppointments = require("./post-appointments");
const putAppointments = require("./put-appointments");
const login = require("./login");
const register = require("./register");
const doctorSchedule = require("./doctorSchedule");

app.use("/doctor-schedule", doctorSchedule);
app.use("/doctors", doctors);
app.use("/login", login);
app.use("/register", register);

// POST đặt lịch. GET và PUT xem, đổi hoặc hủy lịch.
app.use("/appointments", postAppointments);
app.use("/appointments", putAppointments);

app.listen(3000, () => {
    console.log("Server đang chạy tại cổng 3000");
});
