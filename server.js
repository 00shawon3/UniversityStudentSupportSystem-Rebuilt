
const express = require("express");
const path = require("path");

const mysql = require("mysql2/promise");
require("dotenv").config();

const app = express();
const PORT = 3000;

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test database connection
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

// Frontend files
app.use(express.static(path.join(__dirname, "public")));

// Home route
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Test route
app.get("/api/test", (req, res) => {
    res.json({
        message: "University Student Support System server is running!"
    });
});

const bcrypt = require("bcrypt");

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
            `INSERT INTO students (name, student_id, email, department, password)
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

/* Student Login API */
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



// Start server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
