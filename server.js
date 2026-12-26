
const express = require("express");
const app = express();

app.use(express.json());

const doctors = require("./doctors");
const appointments = require("./get_appointments");
const doctorSchedule = require("./doctorSchedule");

app.use("/doctor-schedule", doctorSchedule);
app.use("/doctors", doctors);
app.use("/appointments", appointments);

app.listen(3000, () => {
    console.log("Server đang chạy tại cổng 3000");
});
