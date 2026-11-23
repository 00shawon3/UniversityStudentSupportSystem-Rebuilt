
// Toast Notification
function showToast(message, type = "success") {
    let container = document.getElementById("toast-container");

    if (!container) {
        container = document.createElement("div");
        container.id = "toast-container";

        Object.assign(container.style, {
            position: "fixed",
            top: "20px",
            right: "20px",
            zIndex: "99999",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            maxWidth: "calc(100% - 40px)"
        });

        document.body.appendChild(container);
    }

    const toast = document.createElement("div");

    const colors = {
        success: "#16a34a",
        error: "#dc2626",
        info: "#2563eb"
    };

    toast.textContent = message;

    Object.assign(toast.style, {
        background: colors[type] || colors.info,
        color: "#ffffff",
        padding: "14px 20px",
        borderRadius: "10px",
        fontSize: "14px",
        fontWeight: "500",
        boxShadow: "0 5px 20px rgba(0,0,0,0.18)",
        opacity: "0",
        transform: "translateY(-10px)",
        transition: "all 0.3s ease"
    });

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateY(0)";
    });

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(-10px)";

        setTimeout(() => toast.remove(), 300);
    }, 3000);
}


function showLogin() {
    document.getElementById("register-modal").style.display = "none";
    document.getElementById("login-modal").style.display = "flex";
}

function closeLogin() {
    document.getElementById("login-modal").style.display = "none";
}

function showRegister() {
    document.getElementById("login-modal").style.display = "none";
    document.getElementById("register-modal").style.display = "flex";
}

function closeRegister() {
    document.getElementById("register-modal").style.display = "none";
}


// Student Login API
document.getElementById("login-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const identifier = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                identifier,
                password
            })
        });

        const result = await response.json();

        if (!response.ok) {
            showToast(result.message || "Login failed.", "error");
            return;
        }

        closeLogin();
        window.location.href = "/dashboard.html";

    } catch (error) {
        console.error("Login error:", error);
        showToast("Server connection failed. Please try again.", "error");
    }
});


// Student Registration API

 // Send Registration OTP
async function sendRegistrationOTP() {
    const name = document.getElementById("reg-name").value.trim();
    const student_id = document.getElementById("reg-student-id").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const department = document.getElementById("reg-department").value;
    const password = document.getElementById("reg-password").value;
    const confirmPassword = document.getElementById("reg-confirm-password").value;

    if (password !== confirmPassword) {
        showToast("Password and Confirm Password do not match!", "error");
        return;
    }

    try {
        const response = await fetch("/api/send-otp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name, student_id, email, department, password
            })
        });

        const result = await response.json();

        if (!response.ok) {
            showToast(result.message || "Failed to send OTP.", "error");
            return;
        }

        showToast(result.message, "success");

        document.getElementById("otp-section").style.display = "block";
        document.getElementById("reg-otp").value = "";
        document.getElementById("resend-otp-btn").style.display = "none";
        document.getElementById("register-form").querySelector(
            'button[type="submit"]'
        ).disabled = true;

    } catch (error) {
        console.error("Send OTP error:", error);
        showToast("Server connection failed.", "error");
    }
}

// Initial Registration OTP
document.getElementById("register-form").addEventListener("submit", async function(event) {
    event.preventDefault();
    await sendRegistrationOTP();
});

// Resend OTP
document.getElementById("resend-otp-btn").addEventListener("click", async function() {
    await sendRegistrationOTP();
});

// Verify OTP and Create Account
document.getElementById("verify-otp-btn").addEventListener("click", async function() {
    const email = document.getElementById("reg-email").value.trim();
    const otp = document.getElementById("reg-otp").value.trim();

    if (!/^\d{6}$/.test(otp)) {
        showToast("Enter a valid 6-digit OTP.", "error");
        return;
    }

    try {
        const response = await fetch("/api/verify-otp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, otp })
        });

        const result = await response.json();

        if (!response.ok) {
            showToast(result.message || "OTP verification failed.", "error");

            if (
                response.status === 429 ||
                result.message.toLowerCase().includes("too many incorrect attempts") ||
                result.message.toLowerCase().includes("otp expired")
            ) {
                document.getElementById("resend-otp-btn").style.display = "block";
            }

            return;
        }

        showToast(result.message, "success");

        document.getElementById("register-form").reset();
        document.getElementById("reg-otp").value = "";
        document.getElementById("otp-section").style.display = "none";
        document.getElementById("resend-otp-btn").style.display = "none";

        document.getElementById("register-form").querySelector(
            'button[type="submit"]'
        ).disabled = false;

        closeRegister();
        showLogin();

    } catch (error) {
        console.error("OTP verification error:", error);
        showToast("Server connection failed.", "error");
    }
});

// ==========================================
// PASSWORD RECOVERY FUNCTIONS
// ==========================================

// Open Forgot Password Modal
function showForgotPassword() {
    document.getElementById("login-modal").style.display = "none";
    document.getElementById("register-modal").style.display = "none";

    document.getElementById("forgot-password-modal").style.display = "flex";

    // Reset all recovery steps
    document.getElementById("forgot-email-section").style.display = "block";
    document.getElementById("forgot-otp-section").style.display = "none";
    document.getElementById("forgot-new-password-section").style.display = "none";

    document.getElementById("forgot-email").value = "";
    document.getElementById("forgot-otp").value = "";
    document.getElementById("reset-new-password").value = "";
    document.getElementById("reset-confirm-password").value = "";
}

// Close Forgot Password Modal
function closeForgotPassword() {
    document.getElementById("forgot-password-modal").style.display = "none";
}


// STEP 1: SEND PASSWORD RESET OTP
document.getElementById("send-reset-otp-btn").addEventListener("click", async function() {

    const email = document.getElementById("forgot-email").value.trim();

    if (!email) {
        showToast("Please enter your email address.", "error");
        return;
    }

    try {
        const response = await fetch("/api/forgot-password/send-otp", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email })
        });

        const result = await response.json();

        if (!response.ok) {
            showToast(result.message || "Unable to send verification code.", "error");
            return;
        }

        showToast(result.message, "success");

        // Move to OTP verification step
        document.getElementById("forgot-email-section").style.display = "none";
        document.getElementById("forgot-otp-section").style.display = "block";

    } catch (error) {
        console.error("Password reset OTP error:", error);
        showToast("Server connection failed.", "error");
    }
});


// STEP 2: VERIFY PASSWORD RESET OTP
document.getElementById("verify-reset-otp-btn").addEventListener("click", async function() {

    const email = document.getElementById("forgot-email").value.trim();
    const otp = document.getElementById("forgot-otp").value.trim();

    if (!/^\d{6}$/.test(otp)) {
        showToast("Enter a valid 6-digit verification code.", "error");
        return;
    }

    try {
        const response = await fetch("/api/forgot-password/verify-otp", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, otp })
        });

        const result = await response.json();

        if (!response.ok) {
            showToast(result.message || "OTP verification failed.", "error");
            return;
        }

        showToast(result.message, "success");

        // Move to new password step only after successful verification
        document.getElementById("forgot-otp-section").style.display = "none";
        document.getElementById("forgot-new-password-section").style.display = "block";

    } catch (error) {
        console.error("OTP verification error:", error);
        showToast("Server connection failed.", "error");
    }
});


// STEP 3: RESET PASSWORD
document.getElementById("reset-password-btn").addEventListener("click", async function() {

    const email = document.getElementById("forgot-email").value.trim();
    const newPassword = document.getElementById("reset-new-password").value;
    const confirmPassword = document.getElementById("reset-confirm-password").value;

    if (newPassword.length < 8) {
        showToast("Password must be at least 8 characters.", "error");
        return;
    }

    if (newPassword !== confirmPassword) {
        showToast("Passwords do not match.", "error");
        return;
    }

    try {
        const response = await fetch("/api/forgot-password/reset", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, newPassword })
        });

        const result = await response.json();

        if (!response.ok) {
            showToast(result.message || "Password reset failed.", "error");
            return;
        }

        showToast(result.message, "success");

        // Close recovery modal and return to login
        closeForgotPassword();
        showLogin();

        // Clear login password field
        document.getElementById("password").value = "";

    } catch (error) {
        console.error("Password reset error:", error);
        showToast("Server connection failed.", "error");
    }
});
// Keep logged-in users on Dashboard when using browser Back button
window.addEventListener("pageshow", async function () {
    try {
        const response = await fetch("/api/me", {
            method: "GET",
            credentials: "same-origin"
        });

        if (response.ok) {
            window.location.replace("/dashboard.html");
        }

    } catch (error) {
        console.error("Session check error:", error);
    }
});
