
const express = require("express");
const router = express.Router();
const db = require("./db");

router.get("/", (req, res) => {
    db.query("SELECT * FROM appointments", (err, data) => {
        if (err) {
            return res.status(500).send("Lỗi truy vấn");
        }

        res.json(data);
    });
});

module.exports = router;
