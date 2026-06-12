const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'absensi-secret-key-2024';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Buat folder uploads jika belum ada
const uploadDir = path.join(__dirname, 'public', 'uploads', 'photos');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Database Setup
const db = new sqlite3.Database('./database/absensi.db', (err) => {
    if (err) {
        console.error('Error opening database:', err);
    } else {
        console.log('Connected to SQLite database');
        initDatabase();
    }
});

// Inisialisasi Database
function initDatabase() {
    const schema = `
    -- Companies
    CREATE TABLE IF NOT EXISTS companies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        code TEXT UNIQUE,
        address TEXT,
        phone TEXT,
        email TEXT,
        timezone TEXT DEFAULT 'Asia/Jakarta',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Locations
    CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER,
        name TEXT NOT NULL,
        address TEXT,
        latitude REAL,
        longitude REAL,
        radius_meters INTEGER DEFAULT 100,
        is_active INTEGER DEFAULT 1
    );

    -- Departments
    CREATE TABLE IF NOT EXISTS departments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER,
        name TEXT NOT NULL,
        code TEXT
    );

    -- Shifts
    CREATE TABLE IF NOT EXISTS shifts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER,
        name TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        grace_period_minutes INTEGER DEFAULT 15,
        early_checkin_minutes INTEGER DEFAULT 30
    );

    -- Employees
    CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER DEFAULT 1,
        department_id INTEGER,
        employee_number TEXT UNIQUE NOT NULL,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE,
        phone TEXT,
        password_hash TEXT NOT NULL,
        pin_code TEXT,
        photo_url TEXT,
        join_date DATE,
        employment_status TEXT DEFAULT 'permanent',
        is_admin INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Employee Schedules
    CREATE TABLE IF NOT EXISTS employee_schedules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER,
        shift_id INTEGER,
        work_date DATE NOT NULL,
        is_holiday INTEGER DEFAULT 0
    );

    -- Attendances
    CREATE TABLE IF NOT EXISTS attendances (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER,
        check_in DATETIME,
        check_out DATETIME,
        check_in_latitude REAL,
        check_in_longitude REAL,
        check_out_latitude REAL,
        check_out_longitude REAL,
        check_in_photo TEXT,
        check_out_photo TEXT,
        status TEXT DEFAULT 'present',
        late_minutes INTEGER DEFAULT 0,
        early_leave_minutes INTEGER DEFAULT 0,
        work_hours REAL,
        overtime_hours REAL DEFAULT 0,
        notes TEXT,
        is_manual INTEGER DEFAULT 0,
        approved_by INTEGER,
        approved_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Leave Types
    CREATE TABLE IF NOT EXISTS leave_types (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER,
        name TEXT NOT NULL,
        days_allowed INTEGER DEFAULT 12
    );

    -- Leave Requests
    CREATE TABLE IF NOT EXISTS leave_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER,
        leave_type_id INTEGER,
        start_date DATE,
        end_date DATE,
        total_days INTEGER,
        reason TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Holidays
    CREATE TABLE IF NOT EXISTS holidays (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER DEFAULT 1,
        name TEXT NOT NULL,
        date DATE NOT NULL,
        type TEXT DEFAULT 'national'
    );

    -- Activity Logs
    CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER,
        action TEXT,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    `;

    db.exec(schema, (err) => {
        if (err) {
            console.error('Error creating tables:', err);
        } else {
            console.log('Database tables initialized');
            // Migrate: tambah kolom yang mungkin belum ada di database lama
            const migrations = [
                `ALTER TABLE attendances ADD COLUMN is_manual INTEGER DEFAULT 0`,
                `ALTER TABLE attendances ADD COLUMN approved_by INTEGER`,
                `ALTER TABLE attendances ADD COLUMN approved_at DATETIME`,
                `ALTER TABLE leave_requests ADD COLUMN approved_by INTEGER`,
                `ALTER TABLE leave_requests ADD COLUMN approved_at DATETIME`
            ];
            migrations.forEach(sql => {
                db.run(sql, (err) => {
                    // Abaikan error "duplicate column" - artinya kolom sudah ada
                });
            });
            seedInitialData();
        }
    });
}

// Seed Data Awal
function seedInitialData() {
    // Cek apakah sudah ada data
    db.get('SELECT COUNT(*) as count FROM companies', (err, row) => {
        if (err || row.count > 0) return;

        const now = moment().format('YYYY-MM-DD HH:mm:ss');
        
        // Insert Company
        db.run(`INSERT INTO companies (name, code, address) VALUES (?, ?, ?)`,
            ['PT. Contoh Perusahaan', 'CONT001', 'Jl. Sudirman No. 1, Jakarta']);

        // Insert Locations
        db.run(`INSERT INTO locations (company_id, name, latitude, longitude, radius_meters) VALUES (?, ?, ?, ?, ?)`,
            [1, 'Kantor Pusat', -6.2088, 106.8456, 100]);

        // Insert Departments
        const depts = ['HRD', 'IT', 'Finance', 'Marketing', 'Operations'];
        depts.forEach((dept, i) => {
            db.run(`INSERT INTO departments (company_id, name, code) VALUES (?, ?, ?)`,
                [1, dept, `D${String(i+1).padStart(3, '0')}`]);
        });

        // Insert Shifts
        db.run(`INSERT INTO shifts (company_id, name, start_time, end_time) VALUES (?, ?, ?, ?)`,
            [1, 'Shift Pagi', '08:00', '17:00']);
        db.run(`INSERT INTO shifts (company_id, name, start_time, end_time) VALUES (?, ?, ?, ?)`,
            [1, 'Shift Siang', '12:00', '21:00']);

        // Insert Leave Types
        const leaveTypes = [
            ['Cuti Tahunan', 12],
            ['Cuti Sakit', 30],
            ['Cuti Melahirkan', 90],
            ['Izin', 12]
        ];
        leaveTypes.forEach(([name, days]) => {
            db.run(`INSERT INTO leave_types (company_id, name, days_allowed) VALUES (?, ?, ?)`,
                [1, name, days]);
        });

        // Insert Admin User
        const adminPassword = bcrypt.hashSync('admin123', 10);
        db.run(`INSERT INTO employees (employee_number, full_name, email, password_hash, department_id, is_admin, join_date) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ['ADM001', 'Administrator', 'admin@company.com', adminPassword, 1, 1, '2024-01-01']);

        // Insert Sample Employee
        const empPassword = bcrypt.hashSync('user123', 10);
        db.run(`INSERT INTO employees (employee_number, full_name, email, password_hash, department_id, join_date) VALUES (?, ?, ?, ?, ?, ?)`,
            ['EMP001', 'Budi Santoso', 'budi@company.com', empPassword, 2, '2024-01-15']);

        console.log('Initial data seeded');
    });
}

// Middleware Auth
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access denied' });

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        res.status(400).json({ error: 'Invalid token' });
    }
};

const isAdmin = (req, res, next) => {
    if (!req.user.isAdmin) {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
};

// Multer Config untuk Upload Foto
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, `${uuidv4()}.${file.originalname.split('.').pop()}`);
    }
});
const upload = multer({ 
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only images allowed'));
        }
    }
});

// ==================== API ROUTES ====================

// AUTH ROUTES
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    
    db.get(`SELECT * FROM employees WHERE email = ? AND is_active = 1`, [email], (err, user) => {
        if (err || !user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const validPassword = bcrypt.compareSync(password, user.password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, isAdmin: user.is_admin === 1 },
            JWT_SECRET,
            { expiresIn: '8h' }
        );

        // Log activity
        db.run(`INSERT INTO activity_logs (employee_id, action, description) VALUES (?, ?, ?)`,
            [user.id, 'LOGIN', `User ${user.email} logged in`]);

        res.json({
            token,
            user: {
                id: user.id,
                employee_number: user.employee_number,
                full_name: user.full_name,
                email: user.email,
                is_admin: user.is_admin === 1,
                photo_url: user.photo_url
            }
        });
    });
});

app.get('/api/auth/me', authenticate, (req, res) => {
    db.get(`SELECT id, employee_number, full_name, email, photo_url, is_admin FROM employees WHERE id = ?`, 
        [req.user.id], (err, user) => {
        if (err || !user) return res.status(404).json({ error: 'User not found' });
        res.json(user);
    });
});

// DASHBOARD DATA
app.get('/api/dashboard', authenticate, (req, res) => {
    const today = moment().format('YYYY-MM-DD');
    const userId = req.user.id;

    db.get(`
        SELECT a.*, s.name as shift_name, s.start_time, s.end_time
        FROM attendances a
        LEFT JOIN employee_schedules es ON a.employee_id = es.employee_id AND es.work_date = ?
        LEFT JOIN shifts s ON es.shift_id = s.id
        WHERE a.employee_id = ? AND DATE(a.check_in) = ?
        ORDER BY a.check_in DESC LIMIT 1
    `, [today, userId, today], (err, todayAttendance) => {

        // Get stats
        db.all(`
            SELECT 
                COUNT(CASE WHEN status = 'present' THEN 1 END) as present_days,
                COUNT(CASE WHEN status = 'late' THEN 1 END) as late_days,
                COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent_days,
                SUM(work_hours) as total_hours,
                SUM(overtime_hours) as total_overtime
            FROM attendances 
            WHERE employee_id = ? AND strftime('%Y-%m', check_in) = strftime('%Y-%m', 'now')
        `, [userId], (err, stats) => {
            
            // Get recent attendances
            db.all(`
                SELECT * FROM attendances 
                WHERE employee_id = ? 
                ORDER BY created_at DESC LIMIT 5
            `, [userId], (err, recent) => {

                res.json({
                    today: todayAttendance || null,
                    stats: stats[0] || {},
                    recent: recent || []
                });
            });
        });
    });
});

// CHECK-IN (Tanpa Validasi Lokasi)
app.post('/api/attendance/checkin', authenticate, (req, res) => {
    const userId = req.user.id;
    const now = moment();
    const today = now.format('YYYY-MM-DD');

    // Cek sudah check-in belum (ada record yang belum checkout)
    db.get(`SELECT * FROM attendances WHERE employee_id = ? AND check_out IS NULL ORDER BY check_in DESC LIMIT 1`, 
        [userId], (err, existing) => {
        
        if (existing) {
            return res.status(400).json({ error: 'Masih ada sesi absensi yang belum check-out' });
        }

        // Cek juga sudah check-in di hari yang sama (sudah checkout tapi mau check-in lagi)
        db.get(`SELECT * FROM attendances WHERE employee_id = ? AND DATE(check_in) = ?`,
            [userId, today], (err, todayRecord) => {

        if (todayRecord) {
            return res.status(400).json({ error: 'Sudah check-in hari ini' });
        }

        // Get jadwal untuk cek keterlambatan
        db.get(`
            SELECT s.start_time, s.grace_period_minutes 
            FROM employee_schedules es
            JOIN shifts s ON es.shift_id = s.id
            WHERE es.employee_id = ? AND es.work_date = ?
        `, [userId, today], (err, schedule) => {

            let status = 'present';
            let lateMinutes = 0;

            if (schedule) {
                const shiftStart = moment(`${today} ${schedule.start_time}`);
                const graceEnd = shiftStart.clone().add(schedule.grace_period_minutes, 'minutes');
                
                if (now.isAfter(graceEnd)) {
                    status = 'late';
                    lateMinutes = now.diff(shiftStart, 'minutes');
                }
            }

            // Insert tanpa latitude/longitude
            db.run(`
                INSERT INTO attendances 
                (employee_id, check_in, status, late_minutes, notes)
                VALUES (?, ?, ?, ?, ?)
            `, [userId, now.format('YYYY-MM-DD HH:mm:ss'), status, lateMinutes, 'Manual/No GPS'], function(err) {
                
                if (err) return res.status(500).json({ error: err.message });

                res.json({
                    success: true,
                    message: status === 'late' ? 'Check-in tercatat (Terlambat)' : 'Check-in berhasil',
                    attendance_id: this.lastID,
                    status,
                    time: now.format('HH:mm:ss')
                });
            });
        });
        }); // tutup todayRecord
    }); // tutup existing/open session
});

// CHECK-OUT (Tanpa Validasi Lokasi)
app.post('/api/attendance/checkout', authenticate, (req, res) => {
    const userId = req.user.id;
    const now = moment();

    // Cari check-in terakhir yang belum checkout (tanpa filter tanggal,
    // untuk menangani shift malam yang check-in kemarin / lintas tengah malam)
    db.get(`SELECT * FROM attendances WHERE employee_id = ? AND check_out IS NULL ORDER BY check_in DESC LIMIT 1`, 
        [userId], (err, attendance) => {
        
        if (!attendance) {
            return res.status(400).json({ error: 'Belum check-in atau sudah check-out' });
        }

        const checkIn = moment(attendance.check_in);
        const workHours = now.diff(checkIn, 'hours', true);

        db.run(`
            UPDATE attendances 
            SET check_out = ?, work_hours = ?, notes = ?
            WHERE id = ?
        `, [now.format('YYYY-MM-DD HH:mm:ss'), workHours, 'Checkout manual', attendance.id], (err) => {
            
            if (err) return res.status(500).json({ error: err.message });

            res.json({
                success: true,
                message: 'Check-out berhasil',
                work_hours: workHours.toFixed(2),
                time: now.format('HH:mm:ss')
            });
        });
    });
});

// GET ATTENDANCE HISTORY
app.get('/api/attendance/history', authenticate, (req, res) => {
    const { start_date, end_date, limit = 30 } = req.query;
    const userId = req.user.id;

    let query = `
        SELECT a.*, 
               datetime(a.check_in, 'localtime') as check_in_local,
               datetime(a.check_out, 'localtime') as check_out_local
        FROM attendances a
        WHERE a.employee_id = ?
    `;
    const params = [userId];

    if (start_date && end_date) {
        query += ` AND DATE(a.check_in) BETWEEN ? AND ?`;
        params.push(start_date, end_date);
    }

    query += ` ORDER BY a.check_in DESC LIMIT ?`;
    params.push(parseInt(limit));

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// ADMIN ROUTES

// Get All Employees
app.get('/api/admin/employees', authenticate, isAdmin, (req, res) => {
    db.all(`
        SELECT e.*, d.name as department_name 
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE e.is_active = 1
        ORDER BY e.created_at DESC
    `, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Create Employee
app.post('/api/admin/employees', authenticate, isAdmin, (req, res) => {
    const { employee_number, full_name, email, department_id, password } = req.body;
    const hashedPassword = bcrypt.hashSync(password || 'password123', 10);

    db.run(`
        INSERT INTO employees (employee_number, full_name, email, department_id, password_hash, join_date)
        VALUES (?, ?, ?, ?, ?, date('now'))
    `, [employee_number, full_name, email, department_id, hashedPassword], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE')) {
                return res.status(400).json({ error: 'Employee number or email already exists' });
            }
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, id: this.lastID });
    });
});

// Get All Attendances (Admin)
app.get('/api/admin/attendances', authenticate, isAdmin, (req, res) => {
    const { date, department_id } = req.query;
    const targetDate = date || moment().format('YYYY-MM-DD');

    let query = `
        SELECT 
            a.*,
            e.employee_number,
            e.full_name,
            d.name as department_name,
            s.name as shift_name
        FROM attendances a
        JOIN employees e ON a.employee_id = e.id
        LEFT JOIN departments d ON e.department_id = d.id
        LEFT JOIN employee_schedules es ON e.id = es.employee_id AND es.work_date = DATE(a.check_in)
        LEFT JOIN shifts s ON es.shift_id = s.id
        WHERE DATE(a.check_in) = ?
    `;
    const params = [targetDate];

    if (department_id) {
        query += ` AND e.department_id = ?`;
        params.push(department_id);
    }

    query += ` ORDER BY a.check_in DESC`;

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get Departments
app.get('/api/departments', authenticate, (req, res) => {
    db.all(`SELECT * FROM departments WHERE company_id = 1`, (err, rows) => {
        res.json(rows || []);
    });
});

// REPORTS
app.get('/api/reports/monthly', authenticate, (req, res) => {
    const { month, year, department_id } = req.query;
    const targetMonth = month || moment().format('MM');
    const targetYear = year || moment().format('YYYY');

    let query = `
        SELECT 
            e.employee_number,
            e.full_name,
            d.name as department_name,
            COUNT(CASE WHEN a.status = 'present' THEN 1 END) as present_days,
            COUNT(CASE WHEN a.status = 'late' THEN 1 END) as late_days,
            COUNT(CASE WHEN a.status = 'absent' THEN 1 END) as absent_days,
            SUM(a.late_minutes) as total_late_minutes,
            SUM(a.work_hours) as total_work_hours,
            SUM(a.overtime_hours) as total_overtime
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        LEFT JOIN attendances a ON e.id = a.employee_id 
            AND strftime('%Y-%m', a.check_in) = ?
        WHERE e.is_active = 1
    `;
    
    const params = [`${targetYear}-${targetMonth}`];

    if (department_id) {
        query += ` AND e.department_id = ?`;
        params.push(department_id);
    }

    query += ` GROUP BY e.id ORDER BY e.full_name`;

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// LEAVE REQUESTS
app.post('/api/leaves', authenticate, (req, res) => {
    const { leave_type_id, start_date, end_date, reason } = req.body;
    const userId = req.user.id;

    const start = moment(start_date);
    const end = moment(end_date);
    const totalDays = end.diff(start, 'days') + 1;

    db.run(`
        INSERT INTO leave_requests (employee_id, leave_type_id, start_date, end_date, total_days, reason)
        VALUES (?, ?, ?, ?, ?, ?)
    `, [userId, leave_type_id, start_date, end_date, totalDays, reason], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id: this.lastID });
    });
});

app.get('/api/leaves', authenticate, (req, res) => {
    const userId = req.user.id;
    db.all(`
        SELECT lr.*, lt.name as leave_type_name 
        FROM leave_requests lr
        JOIN leave_types lt ON lr.leave_type_id = lt.id
        WHERE lr.employee_id = ?
        ORDER BY lr.created_at DESC
    `, [userId], (err, rows) => {
        res.json(rows || []);
    });
});

// Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: err.message });
});

// ==================== ADMIN API ====================

// Get All Employees (Admin)
app.get('/api/admin/employees', authenticate, isAdmin, (req, res) => {
    db.all(`
        SELECT e.*, d.name as department_name 
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE e.is_active = 1
        ORDER BY e.created_at DESC
    `, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Create Employee
app.post('/api/admin/employees', authenticate, isAdmin, (req, res) => {
    const { employee_number, full_name, email, department_id, password } = req.body;
    const hashedPassword = bcrypt.hashSync(password || 'password123', 10);

    db.run(`
        INSERT INTO employees (employee_number, full_name, email, department_id, password_hash, join_date)
        VALUES (?, ?, ?, ?, ?, date('now'))
    `, [employee_number, full_name, email, department_id, hashedPassword], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE')) {
                return res.status(400).json({ error: 'Email atau No. Karyawan sudah ada' });
            }
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, id: this.lastID });
    });
});

// Get All Attendances (Admin)
app.get('/api/admin/attendances', authenticate, isAdmin, (req, res) => {
    const { date, department_id } = req.query;
    const targetDate = date || moment().format('YYYY-MM-DD');

    let query = `
        SELECT 
            a.*,
            e.employee_number,
            e.full_name,
            d.name as department_name
        FROM attendances a
        JOIN employees e ON a.employee_id = e.id
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE DATE(a.check_in) = ?
    `;
    const params = [targetDate];

    if (department_id) {
        query += ` AND e.department_id = ?`;
        params.push(department_id);
    }

    query += ` ORDER BY a.check_in DESC`;

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get All Leave Requests (Admin)
app.get('/api/admin/leaves', authenticate, isAdmin, (req, res) => {
    db.all(`
        SELECT lr.*, e.full_name as employee_name, lt.name as leave_type_name
        FROM leave_requests lr
        JOIN employees e ON lr.employee_id = e.id
        JOIN leave_types lt ON lr.leave_type_id = lt.id
        ORDER BY lr.created_at DESC
    `, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Approve/Reject Leave
app.put('/api/admin/leaves/:id', authenticate, isAdmin, (req, res) => {
    const { status } = req.body;
    db.run(`UPDATE leave_requests SET status = ?, approved_by = ?, approved_at = datetime('now') WHERE id = ?`,
        [status, req.user.id, req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// Get Departments
app.get('/api/departments', authenticate, (req, res) => {
    db.all(`SELECT * FROM departments`, (err, rows) => {
        res.json(rows || []);
    });
});

// Get Single Employee
app.get('/api/admin/employees/:id', authenticate, isAdmin, (req, res) => {
    db.get(`
        SELECT e.*, d.name as department_name 
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE e.id = ?
    `, [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Employee not found' });
        res.json(row);
    });
});

// Update Employee
app.put('/api/admin/employees/:id', authenticate, isAdmin, (req, res) => {
    const { full_name, email, department_id, is_active, password } = req.body;
    
    let query = `UPDATE employees SET full_name = ?, email = ?, department_id = ?, is_active = ?`;
    let params = [full_name, email, department_id, is_active];
    
    // Update password jika diisi
    if (password) {
        const hashedPassword = bcrypt.hashSync(password, 10);
        query += `, password_hash = ?`;
        params.push(hashedPassword);
    }
    
    query += ` WHERE id = ?`;
    params.push(req.params.id);
    
    db.run(query, params, function(err) {
        if (err) {
            if (err.message.includes('UNIQUE')) {
                return res.status(400).json({ error: 'Email sudah digunakan' });
            }
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, updated: this.changes });
    });
});

// Delete Employee (Soft Delete)
app.delete('/api/admin/employees/:id', authenticate, isAdmin, (req, res) => {
    db.run(`UPDATE employees SET is_active = 0 WHERE id = ?`, [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, deleted: this.changes });
    });
});

// Get Single Attendance Detail
app.get('/api/admin/attendances/:id', authenticate, isAdmin, (req, res) => {
    db.get(`
        SELECT a.*, e.full_name, e.employee_number
        FROM attendances a
        JOIN employees e ON a.employee_id = e.id
        WHERE a.id = ?
    `, [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Attendance not found' });
        res.json(row);
    });
});

// Update Attendance (Admin Only)
app.put('/api/admin/attendances/:id', authenticate, isAdmin, (req, res) => {
    const { check_in, check_out, status, late_minutes, early_leave_minutes, work_hours, notes } = req.body;
    
    // Validasi
    if (!check_in) {
        return res.status(400).json({ error: 'Check in wajib diisi' });
    }
    
    // Calculate work hours jika checkout ada
    let calculatedHours = work_hours;
    if (check_in && check_out) {
        const start = moment(check_in);
        const end = moment(check_out);
        calculatedHours = end.diff(start, 'hours', true);
    }
    
    db.run(`
        UPDATE attendances 
        SET check_in = ?,
            check_out = ?,
            status = ?,
            late_minutes = ?,
            early_leave_minutes = ?,
            work_hours = ?,
            notes = ?,
            is_manual = 1,
            approved_by = ?,
            approved_at = datetime('now')
        WHERE id = ?
    `, [
        check_in,
        check_out || null,
        status,
        late_minutes || 0,
        early_leave_minutes || 0,
        calculatedHours > 0 ? calculatedHours : 0,
        notes || 'Edited by admin',
        req.user.id,
        req.params.id
    ], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        
        // Log activity
        db.run(`INSERT INTO activity_logs (employee_id, action, description) VALUES (?, ?, ?)`,
            [req.user.id, 'EDIT_ATTENDANCE', `Admin edited attendance ID ${req.params.id}`]);
        
        res.json({ success: true, updated: this.changes });
    });
});

// Add Manual Attendance (Admin Only)
app.post('/api/admin/attendances', authenticate, isAdmin, (req, res) => {
    const { employee_id, check_in, check_out, status, notes } = req.body;
    
    // Cek duplikat
    db.get(`SELECT id FROM attendances WHERE employee_id = ? AND DATE(check_in) = DATE(?)`,
        [employee_id, check_in], (err, existing) => {
        
        if (existing) {
            return res.status(400).json({ error: 'Karyawan sudah absen di tanggal ini' });
        }
        
        let workHours = 0;
        if (check_in && check_out) {
            workHours = moment(check_out).diff(moment(check_in), 'hours', true);
        }
        
        db.run(`
            INSERT INTO attendances 
            (employee_id, check_in, check_out, status, work_hours, notes, is_manual, approved_by)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?)
        `, [employee_id, check_in, check_out || null, status, workHours > 0 ? workHours : 0, notes, req.user.id], function(err) {
            
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        });
    });
});

// Force Checkout (Admin Only)
app.post('/api/admin/attendances/:id/checkout', authenticate, isAdmin, (req, res) => {
    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    
    db.get(`SELECT * FROM attendances WHERE id = ?`, [req.params.id], (err, att) => {
        if (!att || att.check_out) {
            return res.status(400).json({ error: 'Invalid attendance' });
        }
        
        const workHours = moment(now).diff(moment(att.check_in), 'hours', true);
        
        db.run(`
            UPDATE attendances 
            SET check_out = ?, work_hours = ?, notes = ?, is_manual = 1, approved_by = ?
            WHERE id = ?
        `, [now, workHours, 'Force checkout by admin', req.user.id, req.params.id], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    });
});

// Start Server
app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════╗
║     ABSENSI APP - Local Web Server            ║
╠════════════════════════════════════════════════╣
║  Server running at: http://localhost:${PORT}      ║
║                                                ║
║  Default Login:                                ║
║  Admin: admin@company.com / admin123          ║
║  User:  budi@company.com / user123            ║
╚════════════════════════════════════════════════╝
    `);
});