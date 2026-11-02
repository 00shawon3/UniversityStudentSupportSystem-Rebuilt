
const session = require("express-session");
const express = require("express");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// Render HTTPS proxy support
if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

// MySQL Connection Pool
const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    // Aiven SSL Certificate configuration
    ssl: process.env.DB_SSL_CA
        ? {
            ca: process.env.DB_SSL_CA
                .replace(/\\n/g, "\n")
                .trim(),
            rejectUnauthorized: true
        }
        : undefined
});

// Test Database Connection
db.getConnection()
    .then(connection => {
        console.log("MySQL Database Connected Successfully!");
        connection.release();
    })
    .catch(error => {
        console.error("Database connection failed:", error.message);
    });

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session Configuration
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 2
    }
}));

// Frontend Files
app.use(express.static(path.join(__dirname, "public")));

// Home Route
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Test Route
app.get("/api/test", (req, res) => {
    res.json({
        message: "University Student Support System server is running!"
    });
});

// Student Registration API
app.post("/api/register", async (req, res) => {
    try {
        const { name, student_id, email, department, password } = req.body;

        if (!name || !student_id || !email || !department || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (!/^\d{3}-\d{3}-\d{3}$/.test(student_id)) {
            return res.status(400).json({
                message: "Student ID must follow the format 251-115-003."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters."
            });
        }

        const [existing] = await db.execute(
            "SELECT id FROM students WHERE student_id = ? OR email = ?",
            [student_id, email]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                message: "Student ID or email already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.execute(
            `INSERT INTO students
            (name, student_id, email, department, password)
            VALUES (?, ?, ?, ?, ?)`,
            [name, student_id, email, department, hashedPassword]
        );

        res.status(201).json({
            message: "Registration successful!"
        });

    } catch (error) {
        console.error("Registration error:", error.message);
        res.status(500).json({
            message: "Registration failed. Please try again."
        });
    }
});

// Student Login API
app.post("/api/login", async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({
                message: "Student ID/Email and password are required."
            });
        }

        const [students] = await db.execute(
            `SELECT id, name, student_id, email, department, password
             FROM students
             WHERE student_id = ? OR email = ?
             LIMIT 1`,
            [identifier.trim(), identifier.trim()]
        );

        if (students.length === 0) {
            return res.status(401).json({
                message: "Invalid Student ID/Email or password."
            });
        }

        const student = students[0];

        if (!student.password) {
            return res.status(401).json({
                message: "This account needs password setup."
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            student.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Invalid Student ID/Email or password."
            });
        }

        req.session.studentId = student.id;

        res.json({
            message: "Login successful!",
            student: {
                id: student.id,
                name: student.name,
                student_id: student.student_id,
                email: student.email,
                department: student.department
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);
        res.status(500).json({
            message: "Login failed. Please try again."
        });
    }
});

// Check Student Login Session
app.get("/api/me", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({
                message: "Please login first."
            });
        }

        const [students] = await db.execute(
            `SELECT id, name, student_id, email, department
             FROM students WHERE id = ?`,
            [req.session.studentId]
        );

        if (students.length === 0) {
            return res.status(401).json({
                message: "Student account not found."
            });
        }

        res.json({
            loggedIn: true,
            student: students[0]
        });

    } catch (error) {
        console.error("Session error:", error.message);
        res.status(500).json({
            message: "Unable to check login session."
        });
    }
});

// Student Logout API
app.post("/api/logout", (req, res) => {
    req.session.destroy(error => {
        if (error) {
            return res.status(500).json({
                message: "Logout failed."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            message: "Logout successful!"
        });
    });
});

// Student Complaint Submission API
app.post("/api/complaints", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({
                message: "Please login first."
            });
        }

        const { title, description, image_path } = req.body;

        if (!title || !description) {
            return res.status(400).json({
                message: "Title and description are required."
            });
        }

        await db.execute(
            `INSERT INTO complaints
            (student_id, title, description, image_path)
            VALUES (?, ?, ?, ?)`,
            [
                req.session.studentId,
                title.trim(),
                description.trim(),
                image_path || null
            ]
        );

        res.status(201).json({
            message: "Complaint submitted successfully!"
        });

    } catch (error) {
        console.error("Complaint submission error:", error.message);
        res.status(500).json({
            message: "Failed to submit complaint."
        });
    }
});

// Student Complaint Tracking API
app.get("/api/complaints", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({
                message: "Please login first."
            });
        }

        const [complaints] = await db.execute(
            `SELECT id, title, description, image_path, status, created_at
             FROM complaints
             WHERE student_id = ?
             ORDER BY created_at DESC`,
            [req.session.studentId]
        );

        res.json({
            complaints: complaints
        });

    } catch (error) {
        console.error("Complaint tracking error:", error.message);
        res.status(500).json({
            message: "Failed to load complaints."
        });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
