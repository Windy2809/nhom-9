// Chạy bằng npm test. Chỉ sử dụng database thực hành của nhóm.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const app = require("../server");
const { pool, khoiTao } = require("../db");

let server, base, benhNhan, bacSi;
async function call(method, path, token, data) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(base + path, {
        method, headers, body: data ? JSON.stringify(data) : undefined
    });
    return { status: res.status, body: await res.json() };
}
async function dangNhap(email) {
    const kq = await call("POST", "/login", null, { email, password: "LichKham9!" });
    assert.equal(kq.status, 200);
    return kq.body.token;
}
before(async () => {
    await khoiTao();
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port;
    benhNhan = await dangNhap("minhanh@example.com");
    bacSi = await dangNhap("bacsi@example.com");
});
after(async () => {
    if (server) server.close();
    await pool.end();
});

test("Từ chối mật khẩu sai và truy cập khi chưa đăng nhập", async () => {
    const bad = await call("POST", "/login", null, { email: "minhanh@example.com", password: "sai" });
    assert.equal(bad.status, 401);
    assert.equal((await call("GET", "/appointments")).status, 401);
});
test("Phân biệt bệnh nhân và bác sĩ, không cho xem lịch người khác", async () => {
    assert.equal((await call("GET", "/doctor-schedule", benhNhan)).status, 403);
    assert.equal((await call("GET", "/appointments", bacSi)).status, 403);
    assert.equal((await call("GET", "/appointments?patient_id=2", benhNhan)).status, 403);
    assert.equal((await call("GET", "/doctor-schedule?doctor_id=2", bacSi)).status, 403);
    assert.equal((await call("PUT", "/appointments/cancel/2", benhNhan)).status, 404);
});
test("Kiểm tra ngày, ID, trường bắt buộc và bác sĩ không tồn tại", async () => {
    assert.equal((await call("GET", "/doctors/1/schedules?date=2026-02-30")).status, 400);
    assert.equal((await call("GET", "/doctors/abc/schedules")).status, 400);
    assert.equal((await call("GET", "/doctors/999999/schedules")).status, 404);
    assert.equal((await call("POST", "/appointments", benhNhan, {})).status, 400);
    assert.equal((await call("POST", "/appointments", benhNhan, { schedule_id: 0 })).status, 400);
    assert.equal((await call("PUT", "/appointments/reschedule/1", benhNhan, {})).status, 400);
});
test("Tìm theo họ tên và chuyên khoa, ẩn thông tin đăng nhập", async () => {
    const ds = (await call("GET", "/doctors?q=L%C3%AA&specialty=Tim%20m%E1%BA%A1ch")).body;
    assert.equal(ds.length, 1);
    assert.equal(ds[0].id, 1);
    assert.equal(ds[0].password_hash, undefined);
});
test("Hai yêu cầu đặt cùng giờ chỉ có một yêu cầu thành công. Đổi, hủy và kiểm tra giờ trống", async () => {
    const gio = async id => (await call("GET", "/doctors/" + id + "/schedules")).body;
    const [a, b] = await gio(1);
    const [khac] = await gio(2);
    assert.ok(a && b && khac);
    const dat = () => call("POST", "/appointments", benhNhan, { schedule_id: a.id });
    const both = await Promise.all([dat(), dat()]);
    assert.deepEqual(both.map(kq => kq.status).sort(), [201,409]);
    const lich = both.find(kq => kq.status === 201).body;
    const doi = id => call("PUT", "/appointments/reschedule/" + lich.id, benhNhan, { schedule_id: id });
    const huy = () => call("PUT", "/appointments/cancel/" + lich.id, benhNhan);
    try {
        assert.equal((await doi(a.id)).status, 400);
        assert.equal((await doi(khac.id)).status, 400);
        assert.equal((await doi(9999999)).status, 404);
        assert.equal((await gio(1)).some(s => s.id === a.id), false);
        assert.equal((await doi(b.id)).status, 200);
        const sauDoi = await gio(1);
        assert.ok(sauDoi.some(s => s.id === a.id));
        assert.equal(sauDoi.some(s => s.id === b.id), false);
        assert.equal((await huy()).status, 200);
        assert.equal((await huy()).status, 409);
        assert.equal((await doi(a.id)).status, 409);
        assert.ok((await gio(1)).some(s => s.id === b.id));
    } finally {
        const my = (await call("GET", "/appointments", benhNhan)).body;
        if (my.some(x => x.id === lich.id && x.status === "Chờ xác nhận")) await huy();
    }
});
