
CREATE DATABASE IF NOT EXISTS lichsuckhoe
CHARACTER SET utf8mb4;

USE lichsuckhoe;

CREATE TABLE patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20)
);

CREATE TABLE doctors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100),
    specialty VARCHAR(100),
    room VARCHAR(20),
    consultation_fee INT
);

CREATE TABLE doctor_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT,
    work_date DATE,
    start_time TIME,
    end_time TIME,
    status VARCHAR(30) DEFAULT 'Trống',
    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
);

CREATE TABLE appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_code VARCHAR(20) UNIQUE,
    patient_id INT,
    schedule_id INT,
    status VARCHAR(30) DEFAULT 'Chờ xác nhận',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (schedule_id) REFERENCES doctor_schedules(id)
);

INSERT INTO doctors (full_name, specialty, room, consultation_fee)
VALUES ('Lê Văn C', 'Tim mạch', '201', 350000);

INSERT INTO patients (full_name, email, phone) VALUES
('Nguyễn Minh Anh', 'minhanh@example.com', '0901111111'),
('Trần Thu Hà', 'thuha@example.com', '0902222222'),
('Phạm Đức Long', 'duclong@example.com', '0903333333');

INSERT INTO doctor_schedules
(doctor_id, work_date, start_time, end_time, status)
VALUES
(1, '2026-12-21', '08:00:00', '08:30:00', 'Kín'),
(1, '2026-12-21', '09:00:00', '09:30:00', 'Kín'),
(1, '2026-12-21', '09:30:00', '10:00:00', 'Kín'),
(1, '2026-12-21', '10:00:00', '10:30:00', 'Trống');

INSERT INTO appointments
(booking_code, patient_id, schedule_id, status)
VALUES
('LH107', 1, 1, 'Chờ xác nhận'),
('LH108', 2, 2, 'Đang khám'),
('LH109', 3, 3, 'Đã khám');
