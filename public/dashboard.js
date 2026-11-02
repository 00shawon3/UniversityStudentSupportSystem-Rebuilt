
// Load student information from server session
async function loadDashboard() {
    try {
        const response = await fetch("/api/me", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            window.location.href = "/";
            return;
        }

        const result = await response.json();
        const student = result.student;

        document.getElementById("welcome-name").textContent = student.name;
        document.getElementById("student-name").textContent = student.name;

        document.getElementById("profile-name").textContent = student.name;
        document.getElementById("profile-id").textContent = student.student_id;
        document.getElementById("profile-email").textContent = student.email;
        document.getElementById("profile-department").textContent = student.department;

    } catch (error) {
        console.error("Dashboard loading error:", error);
        alert("Unable to load dashboard. Please login again.");
        window.location.href = "/";
    }
}

// Student Logout
async function logout() {
    try {
        const response = await fetch("/api/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (response.ok) {
            alert(result.message);
            window.location.replace("/");
        } else {
            alert(result.message || "Logout failed.");
        }

    } catch (error) {
        console.error("Logout error:", error);
        alert("Server connection failed.");
    }
}

// Open Complaint Section
function openComplaints() {
    const section = document.getElementById("complaint-section");

    section.style.display = "block";

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    loadComplaints();
}

// Submit Complaint
document.getElementById("complaint-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = document.getElementById("complaint-title").value.trim();
    const description = document.getElementById("complaint-description").value.trim();

    if (!title || !description) {
        alert("Please fill in all required fields.");
        return;
    }

    try {
        const response = await fetch("/api/complaints", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                title: title,
                description: description
            })
        });

        const result = await response.json();

        if (response.ok) {
            alert(result.message);

            document.getElementById("complaint-form").reset();

            loadComplaints();
        } else {
            alert(result.message || "Complaint submission failed.");
        }

    } catch (error) {
        console.error("Complaint submission error:", error);
        alert("Server connection failed.");
    }
});

// Load Student Complaints
async function loadComplaints() {
    try {
        const response = await fetch("/api/complaints", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            return;
        }

        const result = await response.json();
        const complaintList = document.getElementById("complaint-list");

        complaintList.innerHTML = "";

        if (result.complaints.length === 0) {
            complaintList.textContent = "No complaints submitted yet.";
            return;
        }

        result.complaints.forEach(complaint => {
            const card = document.createElement("div");
            card.className = "dashboard-card";

            const title = document.createElement("h3");
            title.textContent = complaint.title;

            const description = document.createElement("p");
            description.textContent = complaint.description;

            const status = document.createElement("p");
            status.textContent = "Status: " + complaint.status;

            card.appendChild(title);
            card.appendChild(description);
            card.appendChild(status);

            complaintList.appendChild(card);
        });

    } catch (error) {
        console.error("Complaint loading error:", error);
    }
}

// Load dashboard when page opens
loadDashboard();
