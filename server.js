const session = require("express-session");
const express = require("express");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");
const multer = require("multer");
const fs = require("fs");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

require("dotenv").config();

console.log("MY SERVER.JS IS RUNNING");

const app = express();
// Gmail Email Configuration
const emailTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_APP_PASSWORD
    }
});

emailTransporter.verify((error) => {
    if (error) {
        console.error("Gmail Connection Failed:", error.message);
    } else {
        console.log("Gmail Connection Successful!");
    }
});
const PORT = process.env.PORT || 3000;

// Gmail Email Configuration




// Request Logger
app.use((req, res, next) => {
    console.log("REQUEST RECEIVED:", req.method, req.url);
    next();
});

console.log("SERVER FILE UPDATED");

// Render HTTPS proxy support
if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

// MySQL Connection Pool
console.log("CONNECTED DATABASE:", process.env.DB_NAME);

const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ssl: process.env.DB_SSL_CA
        ? {
            ca: process.env.DB_SSL_CA.replace(/\\n/g, "\n").trim(),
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

app.use((req, res, next) => {
    console.log("REQUEST:", req.method, req.url);
    next();
});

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

// Upload Folder
const uploadDir = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },

    filename: function (req, file, cb) {
        const uniqueName =
            Date.now() + "-" + file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");

        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: function (req, file, cb) {
        if (file.mimetype.startsWith("image/")) {
            cb(null, true);
        } else {
            cb(new Error("Only image files are allowed."));
        }
    }
});

// Frontend Files
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(uploadDir));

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


// Student & Admin Login API
app.post("/api/login", async (req, res) => {
    console.log("LOGIN ROUTE HIT");
    console.log("DB NAME:", process.env.DB_NAME);

    try {
        const { identifier, password } = req.body;

        console.log("Login request received:", identifier);

        if (!identifier || !password) {
            return res.status(400).json({
                message: "Student ID/Email and password are required."
            });
        }

        const [students] = await db.execute(
            `SELECT id, name, student_id, email, department, password, role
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
        req.session.role = student.role;

        res.json({
            message: "Login successful!",
            student: {
                id: student.id,
                name: student.name,
                student_id: student.student_id,
                email: student.email,
                department: student.department,
                role: student.role
            }
        });

    } catch (error) {
        console.error("LOGIN ERROR:", error);

        res.status(500).json({
            message: error.message
        });
    }
});

// Send Registration OTP
app.post("/api/send-otp", async (req, res) => {
    console.log("SEND OTP ROUTE HIT");
    try {
        const { name, student_id, email, department, password } = req.body;

        if (!name || !student_id || !email || !department || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (!/^\d{3}-\d{3}-\d{3}$/.test(student_id)) {
            return res.status(400).json({
                message: "Invalid Student ID format."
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

const [pending] = await db.execute(
    `SELECT id,
    TIMESTAMPDIFF(SECOND, created_at, NOW()) AS seconds_ago
    FROM registration_otps
    WHERE student_id = ? OR email = ?
    ORDER BY id DESC
    LIMIT 1`,
    [student_id, email]
);

if (pending.length > 0) {

    if (pending[0].seconds_ago < 60) {
        return res.status(429).json({
            message: "Please wait 60 seconds before requesting a new OTP."
        });
    }

    await db.execute(
        "DELETE FROM registration_otps WHERE student_id = ? OR email = ?",
        [student_id, email]
    );
}

        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = await bcrypt.hash(otp, 10);
        const hashedPassword = await bcrypt.hash(password, 10);

        await db.execute(
            `INSERT INTO registration_otps
            (name, student_id, email, department, password, otp_hash, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 5 MINUTE))`,
            [name, student_id, email, department, hashedPassword, otpHash]
        );

        try {
            await emailTransporter.sendMail({
                from: process.env.EMAIL_USER,
                to: email,
                subject: "UniSupport - Email Verification OTP",
                text: `Your UniSupport registration OTP is ${otp}. It is valid for 5 minutes.`
            });
        } catch (emailError) {
            await db.execute(
                "DELETE FROM registration_otps WHERE email = ?",
                [email]
            );
            throw emailError;
        }

        res.json({
            message: "OTP sent successfully to your email."
        });

    } catch (error) {
        console.error("Send OTP error:", error);

        res.status(500).json({
            message: "Failed to send OTP. Please try again."
        });
    }
});


// Verify Registration OTP

app.post("/api/verify-otp", async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                message: "Email and OTP are required."
            });
        }

        if (!/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                message: "Enter a valid 6-digit OTP."
            });
        }

        const [rows] = await db.execute(
            `SELECT * FROM registration_otps
             WHERE email = ? AND expires_at > NOW()
             ORDER BY id DESC LIMIT 1`,
            [email]
        );

        if (rows.length === 0) {
            return res.status(400).json({
                message: "OTP expired or not found. Please request a new OTP."
            });
        }

        const registration = rows[0];

        // Maximum 5 incorrect attempts
        if (registration.attempts >= 5) {
            await db.execute(
                "DELETE FROM registration_otps WHERE id = ?",
                [registration.id]
            );

            return res.status(429).json({
                message: "Too many incorrect attempts. Please request a new OTP."
            });
        }

        const isValid = await bcrypt.compare(
            otp,
            registration.otp_hash
        );

        if (!isValid) {
            await db.execute(
                `UPDATE registration_otps
                 SET attempts = attempts + 1
                 WHERE id = ?`,
                [registration.id]
            );

            const remaining = 4 - registration.attempts;

            return res.status(400).json({
                message: remaining > 0
                    ? `Incorrect OTP. ${remaining} attempts remaining.`
                    : "Too many incorrect attempts. Please request a new OTP."
            });
        }

        const [existing] = await db.execute(
            "SELECT id FROM students WHERE student_id = ? OR email = ?",
            [registration.student_id, registration.email]
        );

        if (existing.length > 0) {
            await db.execute(
                "DELETE FROM registration_otps WHERE id = ?",
                [registration.id]
            );

            return res.status(409).json({
                message: "Student ID or email already registered."
            });
        }

        await db.execute(
            `INSERT INTO students
            (name, student_id, email, department, password)
            VALUES (?, ?, ?, ?, ?)`,
            [
                registration.name,
                registration.student_id,
                registration.email,
                registration.department,
                registration.password
            ]
        );

        await db.execute(
            "DELETE FROM registration_otps WHERE id = ?",
            [registration.id]
        );

        return res.status(201).json({
            message: "Email verified! Registration successful."
        });

    } catch (error) {
        console.error("Verify OTP error:", error);

        return res.status(500).json({
            message: "OTP verification failed. Please try again."
        });
    }
});

// Check Student/Admin Login Session
app.get("/api/me", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({
                message: "Please login first."
            });
        }

        const [students] = await db.execute(
            `SELECT id, name, student_id, email, department, role
             FROM students
             WHERE id = ?`,
            [req.session.studentId]
        );

        if (students.length === 0) {
            return res.status(401).json({
                message: "Account not found."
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

// Admin Access Middleware
function isAdmin(req, res, next) {
    if (!req.session.studentId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    if (req.session.role !== "admin") {
        return res.status(403).json({
            message: "Admin access denied."
        });
    }

    next();
}

// Student: View All Notices
app.get("/api/notices", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({
                message: "Please login first."
            });
        }

        const [notices] = await db.execute(`
            SELECT
                n.id,
                n.title,
                n.description,
                n.created_at,
                s.name AS admin_name
            FROM notices n
            JOIN students s ON n.created_by = s.id
            ORDER BY n.created_at DESC
        `);

        res.json({ notices });

    } catch (error) {
        console.error("Notice loading error:", error.message);

        res.status(500).json({
            message: "Failed to load notices."
        });
    }
});

// Admin: Publish Notice
app.post("/api/admin/notices", isAdmin, async (req, res) => {
    try {
        const { title, description } = req.body;

        if (!title || !description || !title.trim() || !description.trim()) {
            return res.status(400).json({
                message: "Title and description are required."
            });
        }

        await db.execute(
            `INSERT INTO notices (title, description, created_by)
             VALUES (?, ?, ?)`,
            [title.trim(), description.trim(), req.session.studentId]
        );

        res.status(201).json({
            message: "Notice published successfully!"
        });

    } catch (error) {
        console.error("Notice publishing error:", error.message);

        res.status(500).json({
            message: "Failed to publish notice."
        });
    }
});
// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
