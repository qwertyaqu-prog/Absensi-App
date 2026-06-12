# Absensi App - Employee Attendance Management System
A comprehensive employee attendance management system built with Node.js, Express, and SQLite. Features include check-in/check-out, leave requests, admin dashboard, and reporting capabilities.

## Features
### Employee Features
✅ Check-in / Check-out - Record attendance with timestamps

✅ Attendance History - View personal attendance records

✅ Leave Requests - Submit and track leave applications

✅ Dashboard - View today's status and monthly statistics

✅ Profile Management - Update personal information

### Admin Features
👥 Employee Management - CRUD operations for employees

📊 Attendance Monitoring - View all employee attendance records

✏️ Manual Attendance - Add/edit attendance records

📝 Leave Management - Approve/reject leave requests

📈 Reports - Generate monthly attendance reports

🔐 Admin Dashboard - Complete system oversight

## Tech Stack
Backend: Node.js, Express.js

Database: SQLite3

Authentication: JWT (JSON Web Tokens)

Password Hashing: bcryptjs

File Upload: Multer

Date Handling: Moment.js

Unique IDs: UUID

Prerequisites
Node.js (v14 or higher)

npm (Node Package Manager)

## Installation
1. Clone the Repository
```bash
git clone https://github.com/yourusername/absensi-app.git
cd absensi-app
```
## 2. Install Dependencies
```bash
npm install
```
## 3. Create Database Directory
```bash
mkdir database
```
## 4. Start the Server
```bash
node server.js
```
Or with nodemon for development:

```bash
npm install -g nodemon
nodemon server.js
```
## Default Login Credentials
### Role	Email	Password
Admin	admin@company.com	admin123

Employee	budi@company.com	user123
## API Endpoints
### Authentication
Method	Endpoint	Description

POST	/api/auth/login	User login

GET	/api/auth/me	Get current user info

### Attendance
Method	Endpoint	Description

POST	/api/attendance/checkin	Check-in for the day

POST	/api/attendance/checkout	Check-out

GET	/api/attendance/history	View attendance history

GET	/api/dashboard	Dashboard statistics

### Admin
Method	Endpoint	Description

GET	/api/admin/employees	List all employees

POST	/api/admin/employees	Add new employee

PUT	/api/admin/employees/:id	Update employee

DELETE	/api/admin/employees/:id	Soft delete employee

GET	/api/admin/attendances	View all attendances

POST	/api/admin/attendances	Add manual attendance

PUT	/api/admin/attendances/:id	Edit attendance

GET	/api/admin/leaves	View leave requests

PUT	/api/admin/leaves/:id	Approve/reject leave

### Leave Management
Method	Endpoint	Description

GET	/api/leaves	Get employee leaves

POST	/api/leaves	Submit leave request

### Reports
Method	Endpoint	Description

GET	/api/reports/monthly	Monthly attendance report

## Database Schema
### Main Tables
companies - Company information

departments - Department master data

employees - Employee profiles and credentials

attendances - Check-in/check-out records

shifts - Work shift definitions

leave_requests - Leave applications

leave_types - Types of leave available

holidays - Company holiday calendar

activity_logs - User activity tracking

## Project Structure
```
absensi-app/
├── server.js              # Main application file
├── database/              # SQLite database directory
│   └── absensi.db        # Database file (auto-created)
├── public/               # Static files
│   └── uploads/          # Uploaded photos
│       └── photos/       # Check-in/out photos
├── package.json          # Dependencies
└── README.md            # Documentation
```
## Key Features Explained
### Check-in System
Automatic late detection based on shift schedules

Records timestamps with timezone support

Optional photo capture for verification

Grace period configuration

### Leave Management
Multiple leave types with allocated days

Pending/Approved/Rejected status workflow

Automatic day calculation

Leave balance tracking

### Attendance Reports
Monthly summary by employee

Late minutes tracking

Overtime calculation

Department-wise filtering

### Security Features
JWT-based authentication

Password hashing with bcrypt

Role-based access control (Admin/Employee)

SQL injection prevention via parameterized queries

Input validation

Activity logging

## Customization
### Timezone Configuration
Change default timezone in server.js:

```
// In initDatabase() - companies table
timezone TEXT DEFAULT 'Asia/Jakarta'
```
### Attendance Radius
Modify location validation radius:
```
// In locations table
radius_meters INTEGER DEFAULT 100
```
### Shift Grace Period
Adjust grace period for lateness:
```
// In shifts table
grace_period_minutes INTEGER DEFAULT 15
```

## Error Handling
The application includes comprehensive error handling for:

- Invalid authentication
- Duplicate attendance records
- Missing check-in before check-out
- Database constraints
- File upload errors

## Logging
All user activities are logged in activity_logs table:

- Login attempts
- Attendance modifications
- Employee data changes
- Leave approvals

## Future Enhancements
- Email notifications for leave approvals
- Mobile app with GPS location tracking
- QR code check-in system
- Export reports to Excel/PDF
- Biometric integration
- Real-time dashboard with Socket.io
- Multi-company support
- Shift scheduling calendar

## Troubleshooting
### Database Issues
If you encounter database errors, delete the database/absensi.db file and restart the server to recreate it with seed data.

### Port Already in Use
Change the PORT variable in server.js or set environment variable:

```bash
set PORT=3001
node server.js
```
### File Upload Problems
Ensure the public/uploads/photos directory exists and has write permissions.

## License
MIT License - Free for personal and commercial use.


## Support
For issues or feature requests, please open an issue on the GitHub repository.

Made with ❤️ for attendance management
