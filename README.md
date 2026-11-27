# UniSupport — University Student Support System

UniSupport is a university support portal built with HTML, CSS, JavaScript, Node.js, Express and MySQL.

## Features

- Student and Admin login with role validation
- Student registration with email OTP verification
- Forgot-password email OTP and password reset
- Student support complaints with optional image attachment
- Admin complaint review and status updates
- Official notice board and admin publishing/deletion
- Lost & Found reporting with optional image
- Found-item claim requests and admin approval/rejection
- Student Smart ID / profile view
- Admin statistics, student directory and admin account management
- Reference-based Royal Navy & Champagne design with Dark Midnight and Light Ivory themes

## Run locally

1. Install Node.js LTS.
2. Copy `.env.example` to `.env`.
3. Enter your own MySQL/Aiven and Gmail App Password settings in `.env`. The current database name is `defaultdb`.
4. Open a terminal in this folder and run:

   ```bash
   npm.cmd install
   npm.cmd start
   ```

5. Open `http://localhost:3000`.

In Windows PowerShell, use the `npm.cmd` commands above to avoid the PowerShell script execution-policy error. In Command Prompt, `npm install` and `npm start` also work.

## Security

- Never commit or share `.env`.
- Use a unique, long random `SESSION_SECRET`.
- Use a Gmail App Password, not your normal Gmail password.
- Rotate any database/Gmail credentials that were previously shared.

## Database

The server uses the existing MySQL tables for students, complaints, notices, lost/found items, claims and OTPs. This project does not include database credentials or a database dump. The admin student directory endpoint reads only `id`, `name`, `student_id`, `email`, and `department` from student accounts.

`DB_SSL_CA` is optional in the current server configuration. If your MySQL provider requires a CA certificate, provide its PEM contents in the environment variable in the format supported by the server (`\n` for line breaks), not a public credential or password.
