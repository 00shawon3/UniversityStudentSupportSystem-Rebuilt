
const session = require("express-session");
const express = require("express");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");
const multer = require("multer");
const fs = require("fs");
require("dotenv").config();
console.log("MY SERVER.JS IS RUNNING");
const app = express();
const PORT = process.env.PORT || 3000;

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
        console.error("Registration error:", error);

        res.status(500).json({
            message: "Registration failed. Please try again."
        });
    }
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

// Student: Submit Complaint with Image Upload
app.post("/api/complaints", (req, res) => {
    console.log("COMPLAINT ROUTE HIT");

    if (!req.session.studentId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    upload.single("image")(req, res, async function (err) {
        if (err) {
            console.error("MULTER ERROR:", err);

            return res.status(400).json({
                message: err.message
            });
        }

        try {
            const { title, description } = req.body;

            if (!title || !description || !title.trim() || !description.trim()) {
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

            console.log("Complaint submitted successfully!");

            res.status(201).json({
                message: "Complaint submitted successfully!"
            });

        } catch (error) {
            console.error("Complaint submission error:", error);

            res.status(500).json({
                message: "Failed to submit complaint.",
                error: error.message
            });
        }
    });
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
        console.error("Admin complaint loading error:", error.message);

        res.status(500).json({
            message: "Failed to load all complaints."
        });
    }
});

// Admin: Update Complaint Status
app.patch("/api/admin/complaints/:id/status", isAdmin, async (req, res) => {
    try {
        const { status } = req.body;
        const complaintId = req.params.id;

        const allowedStatuses = ["Pending", "In Progress", "Resolved"];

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
        console.error("Complaint status update error:", error.message);

        res.status(500).json({
            message: "Failed to update complaint status."
        });
    }
});

// Student: View Own Complaints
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
// Lost & Found Item Submission API
app.post("/api/lost-found", (req, res) => {

    if (!req.session.studentId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    upload.single("image")(req, res, async function (err) {

        if (err) {
            return res.status(400).json({
                message: err.message
            });
        }

        try {
            const {
                item_type,
                item_name,
                description,
                location,
                reported_date
            } = req.body;

            if (
                !["Lost", "Found"].includes(item_type) ||
                !item_name?.trim() ||
                !description?.trim() ||
                !location?.trim() ||
                !reported_date
            ) {
                return res.status(400).json({
                    message: "Please fill in all required fields."
                });
            }

            const imagePath = req.file
                ? "/uploads/" + req.file.filename
                : null;

            await db.execute(
                `INSERT INTO lost_found_items
                (student_id, item_type, item_name, description,
                 location, reported_date, image_path)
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
                message: "Item reported successfully!"
            });

        } catch (error) {
            console.error("Lost & Found Error:", error);

            res.status(500).json({
                message: "Failed to report item.",
                error: error.message
            });
        }
    });
});

// Get Lost & Found Items
app.get("/api/lost-found", async (req, res) => {

    if (!req.session.studentId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    try {
        const [items] = await db.execute(`
            SELECT
                l.id,
                l.student_id,
                l.item_type,
                l.item_name,
                l.description,
                l.location,
                l.reported_date,
                l.image_path,
                l.status,
                l.created_at,
                s.name AS student_name,
                s.department
            FROM lost_found_items l
            JOIN students s ON l.student_id = s.id
            ORDER BY l.created_at DESC
        `);

        res.json({ items });

    } catch (error) {
        console.error("Lost & Found Fetch Error:", error);

        res.status(500).json({
            message: "Failed to load items."
        });
    }
});
// Admin: View All Lost & Found Items
app.get("/api/admin/lost-found", isAdmin, async (req, res) => {
    try {
        const [items] = await db.execute(`
            SELECT
                l.id,
                l.student_id,
                l.item_type,
                l.item_name,
                l.description,
                l.location,
                l.reported_date,
                l.image_path,
                l.status,
                l.created_at,
                s.name AS student_name,
                s.department
            FROM lost_found_items l
            JOIN students s ON l.student_id = s.id
            ORDER BY l.created_at DESC
        `);

        res.json({ items });

    } catch (error) {
        console.error("Admin Lost & Found Error:", error);

        res.status(500).json({
            message: "Failed to load Lost & Found items."
        });
    }
});
// Admin: Update Lost & Found Item Status
app.patch("/api/admin/lost-found/:id/status", isAdmin, async (req, res) => {
    try {
        const { status } = req.body;
        const itemId = req.params.id;

        if (!["Active", "Resolved"].includes(status)) {
            return res.status(400).json({
                message: "Invalid item status."
            });
        }

        const [result] = await db.execute(
            "UPDATE lost_found_items SET status = ? WHERE id = ?",
            [status, itemId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Lost & Found item not found."
            });
        }

        res.json({
            message: "Item status updated successfully!"
        });

    } catch (error) {
        console.error("Lost & Found Status Error:", error);

        res.status(500).json({
            message: "Failed to update item status."
        });
    }
});
// Admin: Delete Lost & Found Item
app.delete("/api/admin/lost-found/:id", isAdmin, async (req, res) => {
    try {
        const itemId = req.params.id;

        const [result] = await db.execute(
            "DELETE FROM lost_found_items WHERE id = ?",
            [itemId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Lost & Found item not found."
            });
        }

        res.json({
            message: "Item deleted successfully!"
        });

    } catch (error) {
        console.error("Delete Lost & Found Error:", error);

        res.status(500).json({
            message: "Failed to delete item."
        });
    }
});
// Student: Submit Item Claim
app.post("/api/lost-found/:id/claim", async (req, res) => {
    if (!req.session.studentId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    try {
        const itemId = req.params.id;
        const studentId = req.session.studentId;
        const { claim_message } = req.body;

        if (!claim_message || !claim_message.trim()) {
            return res.status(400).json({
                message: "Please explain why this item belongs to you."
            });
        }

        // Check whether the item exists and is available
        const [items] = await db.execute(
            `SELECT id, student_id, item_type, status
             FROM lost_found_items
             WHERE id = ?`,
            [itemId]
        );

        if (items.length === 0) {
            return res.status(404).json({
                message: "Item not found."
            });
        }

        const item = items[0];

        if (item.item_type !== "Found" || item.status !== "Active") {
            return res.status(400).json({
                message: "This item is not available for claiming."
            });
        }

        if (Number(item.student_id) === Number(studentId)) {
            return res.status(400).json({
                message: "You cannot claim your own reported item."
            });
        }

        // Prevent duplicate claims
        const [existingClaims] = await db.execute(
            `SELECT id FROM item_claims
             WHERE item_id = ? AND student_id = ?`,
            [itemId, studentId]
        );

        if (existingClaims.length > 0) {
            return res.status(409).json({
                message: "You have already submitted a claim for this item."
            });
        }

        await db.execute(
            `INSERT INTO item_claims
             (item_id, student_id, claim_message)
             VALUES (?, ?, ?)`,
            [itemId, studentId, claim_message.trim()]
        );

        res.status(201).json({
            message: "Claim request submitted successfully!"
        });

    } catch (error) {
        console.error("Item Claim Error:", error);

        res.status(500).json({
            message: "Failed to submit claim request."
        });
    }
});
// Admin: View All Item Claim Requests
app.get("/api/admin/item-claims", isAdmin, async (req, res) => {
    try {
        const [claims] = await db.execute(`
            SELECT
                c.id,
                c.item_id,
                c.student_id,
                c.claim_message,
                c.status,
                c.created_at,
                l.item_name,
                l.item_type,
                s.name AS student_name,
                s.student_id AS student_code,
                s.department,
                s.email
            FROM item_claims c
            JOIN lost_found_items l ON c.item_id = l.id
            JOIN students s ON c.student_id = s.id
            ORDER BY c.created_at DESC
        `);

        res.json({ claims });

    } catch (error) {
        console.error("Admin Item Claims Error:", error);

        res.status(500).json({
            message: "Failed to load item claim requests."
        });
    }
});
// Admin: Update Item Claim Status
app.patch("/api/admin/item-claims/:id/status", isAdmin, async (req, res) => {
    try {
        const claimId = req.params.id;
        const { status } = req.body;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                message: "Invalid claim status."
            });
        }

        const [result] = await db.execute(
            "UPDATE item_claims SET status = ? WHERE id = ?",
            [status, claimId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Claim request not found."
            });
        }

        res.json({
            message: "Claim status updated successfully!"
        });

    } catch (error) {
        console.error("Claim Status Update Error:", error);

        res.status(500).json({
            message: "Failed to update claim status."
        });
    }
});
// Student: View My Claim Requests
app.get("/api/my-claims", async (req, res) => {
    if (!req.session.studentId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    try {
        const [claims] = await db.execute(`
            SELECT
                c.id,
                c.item_id,
                c.claim_message,
                c.status,
                c.created_at,
                l.item_name,
                l.item_type
            FROM item_claims c
            JOIN lost_found_items l ON c.item_id = l.id
            WHERE c.student_id = ?
            ORDER BY c.created_at DESC
        `, [req.session.studentId]);

        res.json({ claims });

    } catch (error) {
        console.error("My Claims Error:", error);

        res.status(500).json({
            message: "Failed to load your claim requests."
        });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
