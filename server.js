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
console.log("SERVER FOLDER:", process.cwd());
console.log("SERVER DB HOST:", process.env.DB_HOST);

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
console.log("ACTUAL MYSQL POOL HOST:", db.pool.config.connectionConfig.host);
console.log("ACTUAL MYSQL POOL DATABASE:", db.pool.config.connectionConfig.database);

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
        const { identifier, password, requestedRole, rememberMe } = req.body;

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

        // Optional role check for the redesigned login screen.
        // Requests from older clients without requestedRole remain compatible.
        if (requestedRole && !["student", "admin"].includes(requestedRole)) {
            return res.status(400).json({
                message: "Invalid account type selected."
            });
        }

        if (requestedRole && student.role !== requestedRole) {
            return res.status(403).json({
                message: `This account is not registered as a ${requestedRole}. Please select the correct account type.`
            });
        }

        req.session.studentId = student.id;
        req.session.role = student.role;
        req.session.cookie.maxAge = rememberMe
            ? 1000 * 60 * 60 * 24 * 14
            : 1000 * 60 * 60 * 2;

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

// ==========================================
// ADMIN DASHBOARD - STATISTICS API
// ==========================================

app.get("/api/admin/statistics", isAdmin, async (req, res) => {
    try {
        const [students] = await db.execute(
            "SELECT COUNT(*) AS total FROM students WHERE role = 'student'"
        );

        const [complaints] = await db.execute(
            "SELECT COUNT(*) AS total FROM complaints"
        );

        const [pendingComplaints] = await db.execute(
            "SELECT COUNT(*) AS total FROM complaints WHERE status = 'Pending'"
        );

        const [lostFound] = await db.execute(
            "SELECT COUNT(*) AS total FROM lost_found_items"
        );

        const [notices] = await db.execute(
            "SELECT COUNT(*) AS total FROM notices"
        );

        res.json({
            totalStudents: students[0].total,
            totalComplaints: complaints[0].total,
            pendingComplaints: pendingComplaints[0].total,
            totalLostFoundItems: lostFound[0].total,
            totalNotices: notices[0].total
        });

    } catch (error) {
        console.error("Dashboard statistics error:", error);

        res.status(500).json({
            message: "Failed to load dashboard statistics."
        });
    }
});

// ==========================================
// LOST & FOUND - STUDENT ROUTES
// ==========================================

// Get all Lost & Found items
app.get("/api/lost-found", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({ message: "Please login first." });
        }

        const [items] = await db.query(`
            SELECT
                l.id,
                l.item_type,
                l.item_name,
                l.description,
                l.location,
                l.reported_date,
                l.image_path,
                l.status,
                l.created_at,
                s.name AS student_name
            FROM lost_found_items l
            JOIN students s ON l.student_id = s.id
            ORDER BY l.created_at DESC
        `);

        res.json({ items });

    } catch (error) {
        console.error("Lost & Found loading error:", error);
        res.status(500).json({ message: "Failed to load Lost & Found items." });
    }
});


// Submit Lost & Found item
app.post(
    "/api/lost-found",
    (req, res, next) => {
        if (!req.session.studentId) {
            return res.status(401).json({ message: "Please login first." });
        }
        next();
    },
    upload.single("image"),
    async (req, res) => {
        try {
            const {
                item_type,
                item_name,
                description,
                location,
                reported_date
            } = req.body;

            if (!item_type || !item_name || !description || !location || !reported_date) {
                return res.status(400).json({ message: "Please fill in all required fields." });
            }

            if (!["Lost", "Found"].includes(item_type)) {
                return res.status(400).json({ message: "Invalid item type." });
            }

            const imagePath = req.file ? "/uploads/" + req.file.filename : null;

            await db.query(
                `INSERT INTO lost_found_items
                (student_id, item_type, item_name, description, location, reported_date, image_path)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    req.session.studentId,
                    item_type,
                    item_name.trim(),
                    description.trim(),
                    location.trim(),
                    reported_date,
                    imagePath
                ]
            );

            res.status(201).json({
                message: "Lost & Found item submitted successfully."
            });

        } catch (error) {
            console.error("Lost & Found submission error:", error);
            res.status(500).json({ message: "Failed to submit item." });
        }
    }
);


// Submit claim request
app.post("/api/lost-found/:id/claim", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({ message: "Please login first." });
        }

        const itemId = req.params.id;
        const claimMessage = req.body.claim_message?.trim();

        if (!claimMessage) {
            return res.status(400).json({ message: "Please write a claim message." });
        }

        const [items] = await db.query(
            "SELECT id, student_id, item_type, status FROM lost_found_items WHERE id = ?",
            [itemId]
        );

        if (items.length === 0) {
            return res.status(404).json({ message: "Item not found." });
        }

        const item = items[0];

        if (item.item_type !== "Found" || item.status !== "Active") {
            return res.status(400).json({ message: "This item cannot be claimed." });
        }

        if (Number(item.student_id) === Number(req.session.studentId)) {
            return res.status(400).json({ message: "You cannot claim your own reported item." });
        }

        const [existingClaims] = await db.query(
            `SELECT id FROM item_claims
             WHERE item_id = ? AND student_id = ?
             AND status IN ('Pending', 'Approved')`,
            [itemId, req.session.studentId]
        );

        if (existingClaims.length > 0) {
            return res.status(400).json({ message: "You have already submitted a claim for this item." });
        }

        await db.query(
            `INSERT INTO item_claims (item_id, student_id, claim_message)
             VALUES (?, ?, ?)`,
            [itemId, req.session.studentId, claimMessage]
        );

        res.status(201).json({ message: "Claim request submitted successfully." });

    } catch (error) {
        console.error("Claim submission error:", error);
        res.status(500).json({ message: "Failed to submit claim request." });
    }
});


// Get logged-in student's claim requests
app.get("/api/my-claims", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({ message: "Please login first." });
        }

        const [claims] = await db.query(`
            SELECT
                l.item_name,
                l.item_type,
                c.claim_message,
                c.status,
                c.created_at
            FROM item_claims c
            JOIN lost_found_items l ON c.item_id = l.id
            WHERE c.student_id = ?
            ORDER BY c.created_at DESC
        `, [req.session.studentId]);

        res.json({ claims });

    } catch (error) {
        console.error("My claims loading error:", error);
        res.status(500).json({ message: "Failed to load your claims." });
    }
});


// ==========================================
// LOST & FOUND - ADMIN ROUTES
// ==========================================

// Admin: Get all Lost & Found items
app.get("/api/admin/lost-found", isAdmin, async (req, res) => {
    try {
        const [items] = await db.query(`
            SELECT
                l.id,
                l.item_type,
                l.item_name,
                l.description,
                l.location,
                l.reported_date,
                l.image_path,
                l.status,
                l.created_at,
                s.name AS student_name,
                s.student_id,
                s.department
            FROM lost_found_items l
            JOIN students s ON l.student_id = s.id
            ORDER BY l.created_at DESC
        `);

        res.json({ items });

    } catch (error) {
        console.error("Admin Lost & Found error:", error);
        res.status(500).json({ message: "Failed to load Lost & Found items." });
    }
});


// Admin: Update Lost & Found item status
app.patch("/api/admin/lost-found/:id/status", isAdmin, async (req, res) => {
    try {
        const { status } = req.body;

        if (!["Active", "Resolved"].includes(status)) {
            return res.status(400).json({ message: "Invalid item status." });
        }

        const [result] = await db.query(
            "UPDATE lost_found_items SET status = ? WHERE id = ?",
            [status, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Item not found." });
        }

        res.json({ message: "Item status updated successfully." });

    } catch (error) {
        console.error("Lost & Found status update error:", error);
        res.status(500).json({ message: "Failed to update item status." });
    }
});


// Admin: Delete Lost & Found item
app.delete("/api/admin/lost-found/:id", isAdmin, async (req, res) => {
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        await connection.query(
            "DELETE FROM item_claims WHERE item_id = ?",
            [req.params.id]
        );

        const [result] = await connection.query(
            "DELETE FROM lost_found_items WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Item not found." });
        }

        await connection.commit();

        res.json({ message: "Item deleted successfully." });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Lost & Found delete error:", error);
        res.status(500).json({ message: "Failed to delete item." });

    } finally {
        if (connection) connection.release();
    }
});


// Admin: Get all item claim requests
app.get("/api/admin/item-claims", isAdmin, async (req, res) => {
    try {
        const [claims] = await db.query(`
            SELECT
                c.id,
                c.item_id,
                l.item_name,
                s.name AS student_name,
                s.student_id AS student_code,
                s.department,
                s.email,
                c.claim_message,
                c.status,
                c.created_at
            FROM item_claims c
            JOIN lost_found_items l ON c.item_id = l.id
            JOIN students s ON c.student_id = s.id
            ORDER BY c.created_at DESC
        `);

        res.json({ claims });

    } catch (error) {
        console.error("Admin item claims error:", error);
        res.status(500).json({ message: "Failed to load claim requests." });
    }
});


// Admin: Approve or reject claim request
app.patch("/api/admin/item-claims/:id/status", isAdmin, async (req, res) => {
    let connection;

    try {
        const { status } = req.body;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({ message: "Invalid claim status." });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [claims] = await connection.query(
            "SELECT id, item_id FROM item_claims WHERE id = ?",
            [req.params.id]
        );

        if (claims.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Claim request not found." });
        }

        await connection.query(
            "UPDATE item_claims SET status = ? WHERE id = ?",
            [status, req.params.id]
        );

        if (status === "Approved") {
            await connection.query(
                "UPDATE lost_found_items SET status = 'Resolved' WHERE id = ?",
                [claims[0].item_id]
            );
        }

        await connection.commit();

        res.json({ message: "Claim status updated successfully." });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Claim status update error:", error);
        res.status(500).json({ message: "Failed to update claim status." });

    } finally {
        if (connection) connection.release();
    }
});
// ==========================================
// STUDENT: SUBMIT COMPLAINT
// Image Upload is Optional
// ==========================================

app.post(
    "/api/complaints",
    (req, res, next) => {
        if (!req.session.studentId) {
            return res.status(401).json({
                message: "Please login first."
            });
        }
        next();
    },
    upload.single("image"),
    async (req, res) => {
        try {
            const { title, description } = req.body;

            if (!title?.trim() || !description?.trim()) {
                return res.status(400).json({
                    message: "Title and description are required."
                });
            }

            const imagePath = req.file
                ? "/uploads/" + req.file.filename
                : null;

            await db.execute(
                `INSERT INTO complaints
                (student_id, title, description, image_path)
                VALUES (?, ?, ?, ?)`,
                [
                    req.session.studentId,
                    title.trim(),
                    description.trim(),
                    imagePath
                ]
            );

            return res.status(201).json({
                message: "Complaint submitted successfully!"
            });

        } catch (error) {
            console.error("Complaint submission error:", error);

            return res.status(500).json({
                message: "Failed to submit complaint."
            });
        }
    }
);

// ==========================================
// STUDENT: VIEW OWN COMPLAINTS
// ==========================================

app.get("/api/complaints", async (req, res) => {
    try {
        if (!req.session.studentId) {
            return res.status(401).json({
                message: "Please login first."
            });
        }

        const [complaints] = await db.execute(
            `SELECT
                id,
                title,
                description,
                image_path,
                status,
                created_at
             FROM complaints
             WHERE student_id = ?
             ORDER BY created_at DESC`,
            [req.session.studentId]
        );

        res.json({ complaints });

    } catch (error) {
        console.error("Student complaint loading error:", error);

        res.status(500).json({
            message: "Failed to load your complaints."
        });
    }
});

// Admin: View All Complaints
app.get("/api/admin/complaints", isAdmin, async (req, res) => {
    try {
        const [complaints] = await db.execute(`
            SELECT
                c.id,
                c.title,
                c.description,
                c.image_path,
                c.status,
                c.created_at,
                s.name AS student_name,
                s.student_id,
                s.email,
                s.department
            FROM complaints c
            JOIN students s ON c.student_id = s.id
            ORDER BY c.created_at DESC
        `);

        res.json({ complaints });

    } catch (error) {
        console.error("Admin complaint loading error:", error);

        res.status(500).json({
            message: "Failed to load all complaints."
        });
    }
});

// ==========================================
// ADMIN: DELETE COMPLAINT
// ==========================================

app.delete("/api/admin/complaints/:id", isAdmin, async (req, res) => {
    try {
        const complaintId = req.params.id;

        const [result] = await db.execute(
            "DELETE FROM complaints WHERE id = ?",
            [complaintId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        res.json({
            message: "Complaint deleted successfully!"
        });

    } catch (error) {
        console.error("Complaint deletion error:", error);

        res.status(500).json({
            message: "Failed to delete complaint."
        });
    }
});

// ==========================================
// ADMIN: DELETE COMPLAINT
// ==========================================

app.delete("/api/admin/complaints/:id", isAdmin, async (req, res) => {
    try {
        const complaintId = req.params.id;

        const [result] = await db.execute(
            "DELETE FROM complaints WHERE id = ?",
            [complaintId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        res.json({
            message: "Complaint deleted successfully!"
        });

    } catch (error) {
        console.error("Complaint deletion error:", error);

        res.status(500).json({
            message: "Failed to delete complaint."
        });
    }
});
// ==========================================
// ADMIN: UPDATE COMPLAINT STATUS
// ==========================================

app.patch("/api/admin/complaints/:id/status", isAdmin, async (req, res) => {
    try {
        const complaintId = req.params.id;
        const { status } = req.body;

        const allowedStatuses = ["Pending", "In Progress", "Resolved", "Rejected"];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid complaint status."
            });
        }

        const [result] = await db.execute(
            "UPDATE complaints SET status = ? WHERE id = ?",
            [status, complaintId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        res.json({
            message: "Complaint status updated successfully!"
        });

    } catch (error) {
        console.error("Complaint status update error:", error);

        res.status(500).json({
            message: "Failed to update complaint status."
        });
    }
});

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

// Create New Admin Account
app.post("/api/admin/admins", isAdmin, async (req, res) => {
    try {
        const {
            name,
            student_id,
            email,
            department,
            password
        } = req.body;

        if (
            !name?.trim() ||
            !student_id?.trim() ||
            !email?.trim() ||
            !department?.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.execute(
            `INSERT INTO students
            (name, student_id, email, department, password, role)
            VALUES (?, ?, ?, ?, ?, 'admin')`,
            [
                name.trim(),
                student_id.trim(),
                email.trim().toLowerCase(),
                department.trim(),
                hashedPassword
            ]
        );

        res.status(201).json({
            message: "New admin account created successfully!"
        });

    } catch (error) {
        console.error("Admin creation error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Student ID or email already exists."
            });
        }

        res.status(500).json({
            message: "Failed to create admin account."
        });
    }
});

// Get All Admin Accounts
app.get("/api/admin/admins", isAdmin, async (req, res) => {
    try {
        const [admins] = await db.execute(
            `SELECT id, name, student_id, email, department, created_at
             FROM students
             WHERE role = 'admin'
             ORDER BY id ASC`
        );

        res.json(admins);

    } catch (error) {
        console.error("Loading admins error:", error);

        res.status(500).json({
            message: "Failed to load admin accounts."
        });
    }
});


// ==========================================
// DELETE ADMIN ACCOUNT
// ==========================================

app.delete("/api/admin/admins/:id", isAdmin, async (req, res) => {

    const targetId = Number(req.params.id);

    if (!Number.isInteger(targetId) || targetId <= 0) {
        return res.status(400).json({
            message: "Invalid admin ID."
        });
    }

    if (targetId === Number(req.session.studentId)) {
        return res.status(403).json({
            message: "You cannot delete your own admin account."
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [admins] = await connection.execute(
            "SELECT id FROM students WHERE role = 'admin' FOR UPDATE"
        );

        const targetExists = admins.some(
            admin => Number(admin.id) === targetId
        );

        if (!targetExists) {
            await connection.rollback();

            return res.status(404).json({
                message: "Admin account not found."
            });
        }

        if (admins.length <= 1) {
            await connection.rollback();

            return res.status(400).json({
                message: "The last admin account cannot be deleted."
            });
        }

        await connection.execute(
            "DELETE FROM students WHERE id = ? AND role = 'admin'",
            [targetId]
        );

        await connection.commit();

        res.json({
            message: "Admin account deleted successfully!"
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Admin deletion error:", error);

        res.status(500).json({
            message: "Failed to delete admin account."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});


// ==========================================
// CHANGE ADMIN ROLE TO STUDENT
// ==========================================

app.patch("/api/admin/admins/:id/role", isAdmin, async (req, res) => {

    const targetId = Number(req.params.id);

    if (!Number.isInteger(targetId) || targetId <= 0) {
        return res.status(400).json({
            message: "Invalid admin ID."
        });
    }

    if (targetId === Number(req.session.studentId)) {
        return res.status(403).json({
            message: "You cannot change your own admin role."
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [admins] = await connection.execute(
            "SELECT id FROM students WHERE role = 'admin' FOR UPDATE"
        );

        const targetExists = admins.some(
            admin => Number(admin.id) === targetId
        );

        if (!targetExists) {
            await connection.rollback();

            return res.status(404).json({
                message: "Admin account not found."
            });
        }

        if (admins.length <= 1) {
            await connection.rollback();

            return res.status(400).json({
                message: "The last admin cannot be demoted."
            });
        }

        await connection.execute(
            "UPDATE students SET role = 'student' WHERE id = ? AND role = 'admin'",
            [targetId]
        );

        await connection.commit();

        res.json({
            message: "Admin role changed to Student successfully!"
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Admin role change error:", error);

        res.status(500).json({
            message: "Failed to change admin role."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});


// ==========================================
// PASSWORD RECOVERY - SEND OTP
// ==========================================

app.post("/api/forgot-password/send-otp", async (req, res) => {
    try {
        const email = req.body.email?.trim().toLowerCase();

        if (!email) {
            return res.status(400).json({
                message: "Email address is required."
            });
        }

        const [students] = await db.execute(
            "SELECT id FROM students WHERE email = ? LIMIT 1",
            [email]
        );

        if (students.length === 0) {
            return res.status(404).json({
                message: "No account found with this email address."
            });
        }

        const [pending] = await db.execute(
            `SELECT id,
             TIMESTAMPDIFF(SECOND, created_at, NOW()) AS seconds_ago
             FROM password_reset_otps
             WHERE email = ?
             ORDER BY id DESC LIMIT 1`,
            [email]
        );

        if (pending.length > 0) {
            if (pending[0].seconds_ago < 60) {
                return res.status(429).json({
                    message: "Please wait 60 seconds before requesting a new code."
                });
            }

            await db.execute(
                "DELETE FROM password_reset_otps WHERE email = ?",
                [email]
            );
        }

        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = await bcrypt.hash(otp, 10);

        await db.execute(
            `INSERT INTO password_reset_otps
             (email, otp_hash, expires_at)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 5 MINUTE))`,
            [email, otpHash]
        );

        try {
            await emailTransporter.sendMail({
                from: process.env.EMAIL_USER,
                to: email,
                subject: "UniSupport - Password Reset Code",
                text: `Your password reset code is ${otp}. It is valid for 5 minutes.`
            });
        } catch (emailError) {
            await db.execute(
                "DELETE FROM password_reset_otps WHERE email = ?",
                [email]
            );
            throw emailError;
        }

        return res.json({
            message: "Password reset code sent successfully to your email."
        });

    } catch (error) {
        console.error("Password reset OTP error:", error);

        return res.status(500).json({
            message: "Unable to send password reset code."
        });
    }
});


// ==========================================
// PASSWORD RECOVERY - VERIFY OTP
// ==========================================

app.post("/api/forgot-password/verify-otp", async (req, res) => {
    try {
        const email = req.body.email?.trim().toLowerCase();
        const otp = req.body.otp?.trim();

        if (!email || !otp) {
            return res.status(400).json({
                message: "Email and verification code are required."
            });
        }

        if (!/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                message: "Enter a valid 6-digit verification code."
            });
        }

        const [rows] = await db.execute(
            `SELECT * FROM password_reset_otps
             WHERE email = ? AND expires_at > NOW()
             ORDER BY id DESC LIMIT 1`,
            [email]
        );

        if (rows.length === 0) {
            return res.status(400).json({
                message: "Code expired or not found. Please request a new code."
            });
        }

        const resetRequest = rows[0];

        if (resetRequest.verified_at) {
            return res.json({
                message: "Email already verified. You can set a new password."
            });
        }

        if (resetRequest.attempts >= 5) {
            await db.execute(
                "DELETE FROM password_reset_otps WHERE id = ?",
                [resetRequest.id]
            );

            return res.status(429).json({
                message: "Too many incorrect attempts. Request a new code."
            });
        }

        const isValid = await bcrypt.compare(
            otp,
            resetRequest.otp_hash
        );

        if (!isValid) {
            await db.execute(
                `UPDATE password_reset_otps
                 SET attempts = attempts + 1
                 WHERE id = ?`,
                [resetRequest.id]
            );

            return res.status(400).json({
                message: "Incorrect verification code."
            });
        }

        await db.execute(
            `UPDATE password_reset_otps
             SET verified_at = NOW()
             WHERE id = ?`,
            [resetRequest.id]
        );

        return res.json({
            message: "Email verified successfully. You can now set a new password."
        });

    } catch (error) {
        console.error("Password verification error:", error);

        return res.status(500).json({
            message: "Unable to verify code. Please try again."
        });
    }
});


// ==========================================
// PASSWORD RECOVERY - RESET PASSWORD
// ==========================================

app.post("/api/forgot-password/reset", async (req, res) => {
    try {
        const email = req.body.email?.trim().toLowerCase();
        const { newPassword } = req.body;

        if (!email || !newPassword) {
            return res.status(400).json({
                message: "Email and new password are required."
            });
        }

        if (typeof newPassword !== "string" || newPassword.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters."
            });
        }

        const [rows] = await db.execute(
            `SELECT id FROM password_reset_otps
             WHERE email = ?
             AND expires_at > NOW()
             AND verified_at IS NOT NULL
             ORDER BY id DESC LIMIT 1`,
            [email]
        );

        if (rows.length === 0) {
            return res.status(400).json({
                message: "Please verify your email first or request a new code."
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        const [result] = await db.execute(
            "UPDATE students SET password = ? WHERE email = ?",
            [hashedPassword, email]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Account not found."
            });
        }

        await db.execute(
            "DELETE FROM password_reset_otps WHERE email = ?",
            [email]
        );

        return res.json({
            message: "Password reset successful! Please login with your new password."
        });

    } catch (error) {
        console.error("Password reset error:", error);

        return res.status(500).json({
            message: "Unable to reset password. Please try again."
        });
    }
});
// ==========================================
// LOGOUT
// ==========================================

app.post("/api/logout", (req, res) => {
    if (!req.session) {
        return res.json({ message: "Already logged out." });
    }

    req.session.destroy((error) => {
        if (error) {
            console.error("Logout error:", error);
            return res.status(500).json({
                message: "Failed to logout."
            });
        }

        res.clearCookie("connect.sid");

        return res.json({
            message: "Logged out successfully."
        });
    });
});

// Admin: Student Directory (minimal profile fields only)
app.get("/api/admin/students", isAdmin, async (req, res) => {
    try {
        const [students] = await db.execute(
            `SELECT id, name, student_id, email, department
             FROM students
             WHERE role = 'student'
             ORDER BY name ASC`
        );
        res.json({ students });
    } catch (error) {
        console.error("Student directory loading error:", error);
        res.status(500).json({ message: "Failed to load student directory." });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

// Admin: Delete Notice
app.delete("/api/admin/notices/:id", isAdmin, async (req, res) => {
    try {
        const noticeId = req.params.id;

        const [result] = await db.execute(
            "DELETE FROM notices WHERE id = ?",
            [noticeId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Notice not found."
            });
        }

        res.json({
            message: "Notice deleted successfully!"
        });

    } catch (error) {
        console.error("Notice deletion error:", error.message);

        res.status(500).json({
            message: "Failed to delete notice."
        });
    }
});

// Temporary TiDB Network Connection Test
app.get("/api/db-network-check", (req, res) => {
    const net = require("net");

    const host = process.env.DB_HOST;
    const port = Number(process.env.DB_PORT || 4000);

    if (!host) {
        return res.status(500).json({
            reachable: false,
            error: "DB_HOST is missing"
        });
    }

    const socket = net.createConnection({ host, port });

    socket.setTimeout(7000);

    socket.once("connect", () => {
        socket.destroy();

        res.json({
            reachable: true,
            message: "TiDB TCP connection successful"
        });
    });

    socket.once("timeout", () => {
        socket.destroy();

        res.status(504).json({
            reachable: false,
            error: "Connection timed out"
        });
    });

    socket.once("error", (error) => {
        res.status(502).json({
            reachable: false,
            error: error.code || "Connection failed"
        });
    });
});
