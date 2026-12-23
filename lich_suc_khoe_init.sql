
CREATE DATABASE IF NOT EXISTS lich_suc_khoe
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lich_suc_khoe;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS patient_allergies;
DROP TABLE IF EXISTS medical_history;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS patients;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE patients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  gender ENUM('Nam','Nữ','Khác') NOT NULL,
  date_of_birth DATE,
  phone VARCHAR(25),
  email VARCHAR(150) UNIQUE,
  address VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE doctors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  specialty VARCHAR(100) NOT NULL,
  gender ENUM('Nam','Nữ','Khác'),
  experience_years INT DEFAULT 0,
  rating DECIMAL(2,1),
  review_count INT DEFAULT 0,
  consultation_fee DECIMAL(12,2) DEFAULT 0
);

CREATE TABLE medical_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  condition_name VARCHAR(200) NOT NULL,
  diagnosed_year YEAR,
  notes VARCHAR(255),
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE patient_allergies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  allergy_name VARCHAR(150) NOT NULL,
  notes VARCHAR(255),
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  specialty VARCHAR(100) NOT NULL,
  room VARCHAR(50),
  status ENUM('Chờ','Đã xác nhận','Đang khám','Đã khám','Đã hủy') NOT NULL DEFAULT 'Chờ',
  booking_source ENUM('doctor_assigned','patient_booking') DEFAULT 'patient_booking',
  appointment_type VARCHAR(30) DEFAULT 'doctor',
  patient_acknowledged BOOLEAN DEFAULT FALSE,
  note VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (doctor_id) REFERENCES doctors(id)
);

CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT,
  title VARCHAR(180) NOT NULL,
  content TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Benh nhan mau 
INSERT INTO patients (id, full_name, gender, date_of_birth, phone, email, address) VALUES
(1,'Nguyễn Thị Lan','Nữ','1998-03-15','0123 456 789','lan.nguyen@example.com','Hà Nội'),
(2,'Trần Văn Hùng','Nam','1995-06-08','0987 654 321','hung.tran@example.com','Hà Nội'),
(3,'Lê Thị Mai','Nữ','2002-09-21','0912 345 678','mai.le@example.com','Hà Nội'),
(4,'Phạm Văn Đức','Nam','1997-02-11','0905 123 456','duc.pham@example.com','Hà Nội'),
(5,'Hoàng Thị Hoa','Nữ','1994-12-03','0934 567 890','hoa.hoang@example.com','Hà Nội');

-- Bac si mau 
INSERT INTO doctors (id, full_name, specialty, gender, experience_years, rating, review_count, consultation_fee) VALUES
(1,'BS. Trần Thị B','Nội khoa','Nữ',12,4.8,120,250000),
(2,'BS. Lê Văn C','Tim mạch','Nam',15,4.7,95,350000),
(3,'BS. Phạm Thị D','Tổng quát','Nam',6,4.6,80,180000),
(4,'BS. Nguyễn Minh E','Da liễu','Nữ',9,4.9,108,300000),
(5,'BS. Vũ Thu Hương','Tiêu hóa','Nữ',11,4.8,64,280000),
(6,'BS. Đỗ Minh Khang','Hô hấp','Nam',8,4.7,56,220000),
(7,'BS. Nguyễn Văn A','Khám tổng quát','Nam',10,4.7,70,200000);

-- Tien su benh
INSERT INTO medical_history (patient_id, condition_name, diagnosed_year) VALUES
(1,'Viêm dạ dày',2020),
(1,'Tăng huyết áp',2022),
(2,'Viêm xoang',2021),
(4,'Viêm họng dị ứng',2023);

-- Di ung
INSERT INTO patient_allergies (patient_id, allergy_name) VALUES
(1,'Penicillin'),
(4,'Bụi nhà');

-- Lich hen 
INSERT INTO appointments
(id, patient_id, doctor_id, appointment_date, appointment_time, specialty, room, status, booking_source, appointment_type, patient_acknowledged)
VALUES
(1,1,1,DATE_ADD(CURDATE(), INTERVAL 7 DAY),'08:30:00','Nội khoa','Phòng 201','Đã xác nhận','doctor_assigned','doctor',FALSE),
(2,2,2,DATE_ADD(CURDATE(), INTERVAL 11 DAY),'14:00:00','Tim mạch','Phòng 105','Đã xác nhận','patient_booking','doctor',TRUE),
(3,1,3,DATE_SUB(CURDATE(), INTERVAL 21 DAY),'09:00:00','Tổng quát','Phòng 102','Đã khám','patient_booking','doctor',FALSE),
(4,1,7,CURDATE(),'08:00:00','Khám tổng quát','Phòng 201','Đã khám','doctor_assigned','doctor',FALSE),
(5,2,7,CURDATE(),'08:30:00','Nội khoa','Phòng 201','Đang khám','doctor_assigned','doctor',FALSE),
(6,3,7,CURDATE(),'09:00:00','Tim mạch','Phòng 201','Chờ','doctor_assigned','doctor',FALSE),
(7,4,7,CURDATE(),'09:30:00','Khám tổng quát','Phòng 201','Chờ','doctor_assigned','doctor',FALSE),
(8,5,7,CURDATE(),'10:00:00','Nội khoa','Phòng 201','Chờ','doctor_assigned','doctor',FALSE);

INSERT INTO notifications (patient_id, title, content, is_read) VALUES
(1,'Lịch khám đã được xác nhận','Lịch khám Nội khoa đã được xác nhận.',FALSE),
(2,'Nhắc lịch khám','Bạn có lịch khám Tim mạch sắp tới.',FALSE),
(3,'Chào mừng bạn','Bạn có thể đặt lịch khám với bác sĩ trên hệ thống.',TRUE);

-- Truy van kiem tra
SELECT * FROM patients;
SELECT * FROM doctors;
SELECT * FROM medical_history;
SELECT * FROM patient_allergies;
SELECT * FROM appointments;
SELECT * FROM notifications;
