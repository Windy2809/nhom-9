
const express = require("express");
const app = express();

const doctors = require("./doctors");
const appointments = require("./appointments");

app.use("/doctors", doctors);
app.use("/appointments", appointments);

app.listen(3000, () => {
    console.log("Server đang chạy tại cổng 3000");
});
