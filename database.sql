-- NHÓM 9 | LỊCH SỨC KHỎE
-- Website quản lý phòng khám và đặt lịch khám bệnh
-- Chạy cả file trong một lần bằng phpMyAdmin hoặc MySQL.
-- Dùng cho máy mới hoặc để bổ sung cột cho các bảng cũ của nhóm.
-- Các hồ sơ có sẵn chưa có mật khẩu vẫn được giữ nguyên. Dùng POST /register để thử tài khoản mới.
-- Sao lưu trước khi nâng cấp. File không đọc hay sửa CSDL lich_suc_khoe.

SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS lichsuckhoe
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lichsuckhoe;

-- 1. Cấu trúc 7 bảng
CREATE TABLE IF NOT EXISTS patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    gender ENUM('Nam','Nữ','Khác'),
    date_of_birth DATE,
    address VARCHAR(255),
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    password_salt CHAR(32) NULL,
    password_hash CHAR(128) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS doctors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100),
    specialty VARCHAR(100),
    room VARCHAR(20),
    consultation_fee INT,
    gender ENUM('Nam','Nữ','Khác'),
    experience_years INT DEFAULT 0,
    rating DECIMAL(2,1),
    review_count INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Một dòng là một khung giờ làm việc của bác sĩ.
CREATE TABLE IF NOT EXISTS doctor_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT,
    work_date DATE,
    start_time TIME,
    end_time TIME,
    status VARCHAR(30) DEFAULT 'Trống',
    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bác sĩ, ngày và giờ được lấy qua schedule_id. Khi đổi lịch, API chỉ đổi mã khung giờ.
-- Các trạng thái gồm Chờ xác nhận, Đã xác nhận, Đang khám, Đã khám, Đã hủy.
CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_code VARCHAR(20) UNIQUE,
    patient_id INT,
    schedule_id INT,
    status VARCHAR(30) DEFAULT 'Chờ xác nhận',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    booking_source ENUM('doctor_assigned','patient_booking') DEFAULT 'patient_booking',
    appointment_type VARCHAR(30) DEFAULT 'doctor',
    patient_acknowledged BOOLEAN DEFAULT FALSE,
    note VARCHAR(255),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (schedule_id) REFERENCES doctor_schedules(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS medical_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    condition_name VARCHAR(200) NOT NULL,
    diagnosed_year YEAR,
    notes VARCHAR(255),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS patient_allergies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    allergy_name VARCHAR(150) NOT NULL,
    notes VARCHAR(255),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT,
    title VARCHAR(180) NOT NULL,
    content TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Bổ sung các cột còn thiếu cho cơ sở dữ liệu cũ
-- CREATE TABLE IF NOT EXISTS giữ nguyên các bảng đã có. Vì vậy, tra danh sách cột
-- để chỉ thêm phần còn thiếu. Khi đủ cột, DO 0 bỏ qua bước sửa bảng.
SELECT CONCAT_WS(', ',
    IF(MAX(COLUMN_NAME = 'gender'), NULL, 'ADD gender ENUM(''Nam'',''Nữ'',''Khác'')'),
    IF(MAX(COLUMN_NAME = 'date_of_birth'), NULL, 'ADD date_of_birth DATE'),
    IF(MAX(COLUMN_NAME = 'address'), NULL, 'ADD address VARCHAR(255)'),
    IF(MAX(COLUMN_NAME = 'created_at'), NULL, 'ADD created_at DATETIME DEFAULT NULL'),
    IF(MAX(COLUMN_NAME = 'password_salt'), NULL, 'ADD password_salt CHAR(32) NULL'),
    IF(MAX(COLUMN_NAME = 'password_hash'), NULL, 'ADD password_hash CHAR(128) NULL')
) INTO @cot
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients';

SET @lenh = IF(@cot = '', 'DO 0', CONCAT('ALTER TABLE patients ', @cot));
PREPARE thay_doi FROM @lenh;
EXECUTE thay_doi;
DEALLOCATE PREPARE thay_doi;

-- Bệnh nhân cũ chưa rõ thời điểm tạo hồ sơ. Chỉ tự ghi thời gian cho hồ sơ mới.
SET @lenh = IF(@cot LIKE '%ADD created_at%', 'ALTER TABLE patients MODIFY COLUMN created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP', 'DO 0');
PREPARE thay_doi FROM @lenh;
EXECUTE thay_doi;
DEALLOCATE PREPARE thay_doi;

SELECT CONCAT_WS(', ',
    IF(MAX(COLUMN_NAME = 'gender'), NULL, 'ADD gender ENUM(''Nam'',''Nữ'',''Khác'')'),
    IF(MAX(COLUMN_NAME = 'experience_years'), NULL, 'ADD experience_years INT DEFAULT 0'),
    IF(MAX(COLUMN_NAME = 'rating'), NULL, 'ADD rating DECIMAL(2,1)'),
    IF(MAX(COLUMN_NAME = 'review_count'), NULL, 'ADD review_count INT DEFAULT 0')
) INTO @cot
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doctors';

SET @lenh = IF(@cot = '', 'DO 0', CONCAT('ALTER TABLE doctors ', @cot));
PREPARE thay_doi FROM @lenh;
EXECUTE thay_doi;
DEALLOCATE PREPARE thay_doi;

SELECT CONCAT_WS(', ',
    IF(MAX(COLUMN_NAME = 'booking_source'), NULL, 'ADD booking_source ENUM(''doctor_assigned'',''patient_booking'') DEFAULT ''patient_booking'''),
    IF(MAX(COLUMN_NAME = 'appointment_type'), NULL, 'ADD appointment_type VARCHAR(30) DEFAULT ''doctor'''),
    IF(MAX(COLUMN_NAME = 'patient_acknowledged'), NULL, 'ADD patient_acknowledged BOOLEAN DEFAULT FALSE'),
    IF(MAX(COLUMN_NAME = 'note'), NULL, 'ADD note VARCHAR(255)')
) INTO @cot
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments';

SET @lenh = IF(@cot = '', 'DO 0', CONCAT('ALTER TABLE appointments ', @cot));
PREPARE thay_doi FROM @lenh;
EXECUTE thay_doi;
DEALLOCATE PREPARE thay_doi;

-- 3. Dữ liệu minh họa. Chỉ thêm khi cả 7 bảng đều trống.
-- Nếu máy đã có dữ liệu, giữ nguyên bệnh nhân, bác sĩ và lịch đã đặt.
START TRANSACTION;
SET @them_mau = (
    NOT EXISTS (SELECT 1 FROM patients)
    AND NOT EXISTS (SELECT 1 FROM doctors)
    AND NOT EXISTS (SELECT 1 FROM doctor_schedules)
    AND NOT EXISTS (SELECT 1 FROM appointments)
    AND NOT EXISTS (SELECT 1 FROM medical_history)
    AND NOT EXISTS (SELECT 1 FROM patient_allergies)
    AND NOT EXISTS (SELECT 1 FROM notifications)
);

INSERT INTO patients (id, full_name, email, phone, gender, date_of_birth, address)
SELECT * FROM (
    SELECT 1 AS id, 'Nguyễn Minh Anh' AS ten, 'minhanh@example.com' AS email, '0901111111' AS sdt, NULL AS gioi_tinh, NULL AS ngay_sinh, NULL AS dia_chi
    UNION ALL SELECT 2, 'Trần Thu Hà', 'thuha@example.com', '0902222222', NULL, NULL, NULL
    UNION ALL SELECT 3, 'Phạm Đức Long', 'duclong@example.com', '0903333333', NULL, NULL, NULL
    UNION ALL SELECT 4, 'Nguyễn Thị Lan', 'lan.nguyen@example.com', '0123456789', 'Nữ', '1998-03-15', 'Hà Nội'
    UNION ALL SELECT 5, 'Trần Văn Hùng', 'hung.tran@example.com', '0987654321', 'Nam', '1995-06-08', 'Hà Nội'
    UNION ALL SELECT 6, 'Lê Thị Mai', 'mai.le@example.com', '0912345678', 'Nữ', '2002-09-21', 'Hà Nội'
    UNION ALL SELECT 7, 'Phạm Văn Đức', 'duc.pham@example.com', '0905123456', 'Nam', '1997-02-11', 'Hà Nội'
    UNION ALL SELECT 8, 'Hoàng Thị Hoa', 'hoa.hoang@example.com', '0934567890', 'Nữ', '1994-12-03', 'Hà Nội'
) AS mau WHERE @them_mau = 1;

INSERT INTO doctors (id, full_name, specialty, room, consultation_fee, gender, experience_years, rating, review_count)
SELECT * FROM (
    SELECT 1 AS id, 'Lê Văn C' AS ten, 'Tim mạch' AS khoa, '201' AS phong, 350000 AS phi, 'Nam' AS gioi_tinh, 15 AS so_nam, 4.7 AS diem, 95 AS luot
    UNION ALL SELECT 2, 'Trần Thị B', 'Nội khoa', '202', 250000, 'Nữ', 12, 4.8, 120
    UNION ALL SELECT 3, 'Phạm Thị D', 'Tổng quát', '102', 180000, 'Nam', 6, 4.6, 80
    UNION ALL SELECT 4, 'Nguyễn Minh E', 'Da liễu', '103', 300000, 'Nữ', 9, 4.9, 108
    UNION ALL SELECT 5, 'Vũ Thu Hương', 'Tiêu hóa', '104', 280000, 'Nữ', 11, 4.8, 64
    UNION ALL SELECT 6, 'Đỗ Minh Khang', 'Hô hấp', '105', 220000, 'Nam', 8, 4.7, 56
    UNION ALL SELECT 7, 'Nguyễn Văn A', 'Khám tổng quát', '203', 200000, 'Nam', 10, 4.7, 70
) AS mau WHERE @them_mau = 1;

INSERT INTO doctor_schedules (id, doctor_id, work_date, start_time, end_time, status)
SELECT * FROM (
    SELECT 1 AS id, 1 AS bac_si, CURDATE() + INTERVAL 1 DAY AS ngay, '08:00:00' AS bat_dau, '08:30:00' AS ket_thuc, 'Kín' AS trang_thai
    UNION ALL SELECT 2, 1, CURDATE(), '09:00:00', '09:30:00', 'Kín'
    UNION ALL SELECT 3, 1, CURDATE() - INTERVAL 1 DAY, '09:30:00', '10:00:00', 'Kín'
    UNION ALL SELECT 4, 1, CURDATE() + INTERVAL 1 DAY, '10:00:00', '10:30:00', 'Trống'
    UNION ALL SELECT 5, 2, CURDATE() + INTERVAL 7 DAY, '08:30:00', '09:00:00', 'Kín'
    UNION ALL SELECT 6, 1, CURDATE() + INTERVAL 11 DAY, '14:00:00', '14:30:00', 'Kín'
    UNION ALL SELECT 7, 3, CURDATE() - INTERVAL 21 DAY, '09:00:00', '09:30:00', 'Kín'
    UNION ALL SELECT 8, 7, CURDATE(), '08:00:00', '08:30:00', 'Kín'
    UNION ALL SELECT 9, 7, CURDATE(), '08:30:00', '09:00:00', 'Kín'
    UNION ALL SELECT 10, 7, CURDATE(), '09:00:00', '09:30:00', 'Kín'
    UNION ALL SELECT 11, 7, CURDATE(), '09:30:00', '10:00:00', 'Kín'
    UNION ALL SELECT 12, 7, CURDATE(), '10:00:00', '10:30:00', 'Kín'
    UNION ALL SELECT 13, 7, CURDATE() + INTERVAL 1 DAY, '08:00:00', '08:30:00', 'Trống'
) AS mau WHERE @them_mau = 1;

INSERT INTO appointments (id, booking_code, patient_id, schedule_id, status, booking_source, patient_acknowledged)
SELECT * FROM (
    SELECT 1 AS id, 'LH107' AS ma, 1 AS benh_nhan, 1 AS khung_gio, 'Chờ xác nhận' AS trang_thai, 'patient_booking' AS nguon, FALSE AS da_xem
    UNION ALL SELECT 2, 'LH108', 2, 2, 'Đang khám', 'patient_booking', FALSE
    UNION ALL SELECT 3, 'LH109', 3, 3, 'Đã khám', 'patient_booking', FALSE
    UNION ALL SELECT 4, 'LH110', 4, 5, 'Đã xác nhận', 'doctor_assigned', FALSE
    UNION ALL SELECT 5, 'LH111', 5, 6, 'Đã xác nhận', 'patient_booking', TRUE
    UNION ALL SELECT 6, 'LH112', 4, 7, 'Đã khám', 'patient_booking', FALSE
    UNION ALL SELECT 7, 'LH113', 4, 8, 'Đã khám', 'doctor_assigned', FALSE
    UNION ALL SELECT 8, 'LH114', 5, 9, 'Đang khám', 'doctor_assigned', FALSE
    UNION ALL SELECT 9, 'LH115', 6, 10, 'Chờ xác nhận', 'doctor_assigned', FALSE
    UNION ALL SELECT 10, 'LH116', 7, 11, 'Chờ xác nhận', 'doctor_assigned', FALSE
    UNION ALL SELECT 11, 'LH117', 8, 12, 'Chờ xác nhận', 'doctor_assigned', FALSE
) AS mau WHERE @them_mau = 1;

INSERT INTO medical_history (patient_id, condition_name, diagnosed_year)
SELECT * FROM (
    SELECT 4 AS benh_nhan, 'Viêm dạ dày' AS ten_benh, 2020 AS nam
    UNION ALL SELECT 4, 'Tăng huyết áp', 2022
    UNION ALL SELECT 5, 'Viêm xoang', 2021
    UNION ALL SELECT 7, 'Viêm họng dị ứng', 2023
) AS mau WHERE @them_mau = 1;

INSERT INTO patient_allergies (patient_id, allergy_name)
SELECT * FROM (
    SELECT 4 AS benh_nhan, 'Penicillin' AS di_ung
    UNION ALL SELECT 7, 'Bụi nhà'
) AS mau WHERE @them_mau = 1;

INSERT INTO notifications (patient_id, title, content, is_read)
SELECT * FROM (
    SELECT 4 AS benh_nhan, 'Lịch khám đã được xác nhận' AS tieu_de, 'Lịch khám Nội khoa đã được xác nhận.' AS noi_dung, FALSE AS da_doc
    UNION ALL SELECT 5, 'Nhắc lịch khám', 'Bạn có lịch khám Tim mạch sắp tới.', FALSE
    UNION ALL SELECT 6, 'Chào mừng bạn', 'Bạn có thể đặt lịch khám với bác sĩ trên hệ thống.', TRUE
) AS mau WHERE @them_mau = 1;
COMMIT;

-- 4. Kiểm tra sau khi nhập. Chỉ hiển thị số dòng, không in thông tin cá nhân.
SELECT 'patients' AS bang, COUNT(*) AS so_dong FROM patients
UNION ALL SELECT 'doctors', COUNT(*) FROM doctors
UNION ALL SELECT 'doctor_schedules', COUNT(*) FROM doctor_schedules
UNION ALL SELECT 'appointments', COUNT(*) FROM appointments
UNION ALL SELECT 'medical_history', COUNT(*) FROM medical_history
UNION ALL SELECT 'patient_allergies', COUNT(*) FROM patient_allergies
UNION ALL SELECT 'notifications', COUNT(*) FROM notifications;

-- Ví dụ lấy các trường lịch khám theo cách đặt tên của thành viên 1.
-- SELECT a.id, a.booking_code, a.patient_id, s.doctor_id, s.work_date AS appointment_date,
--        s.start_time AS appointment_time, d.specialty, d.room, a.status
-- FROM appointments a
-- JOIN doctor_schedules s ON s.id = a.schedule_id
-- JOIN doctors d ON d.id = s.doctor_id;
