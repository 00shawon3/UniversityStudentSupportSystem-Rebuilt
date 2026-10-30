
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

// Temporary form testing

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
            alert(result.message || "Login failed.");
            return;
        }

        alert("Welcome, " + result.student.name + "!");

        // Save the logged-in student's basic information for the next step.
        sessionStorage.setItem(
            "student",
            JSON.stringify(result.student)
        );

        // Dashboard will be connected in the next step.

    } catch (error) {
        console.error("Login error:", error);
        alert("Server connection failed. Please try again.");
    }
});




document.getElementById("register-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = document.getElementById("reg-name").value.trim();
    const student_id = document.getElementById("reg-student-id").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const department = document.getElementById("reg-department").value;
    const password = document.getElementById("reg-password").value;
    const confirmPassword = document.getElementById("reg-confirm-password").value;

    if (password !== confirmPassword) {
        alert("Password and Confirm Password do not match!");
        return;
    }

    try {
        const response = await fetch("/api/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                student_id,
                email,
                department,
                password
            })
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.message || "Registration failed.");
            return;
        }

        alert(result.message);
        document.getElementById("register-form").reset();
        closeRegister();
        showLogin();

    } catch (error) {
        console.error("Registration error:", error);
        alert("Server connection failed. Please try again.");
    }
});

