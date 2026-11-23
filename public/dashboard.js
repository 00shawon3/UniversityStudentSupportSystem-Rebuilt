
// ==========================================
// PROFESSIONAL DELETE CONFIRMATION MODAL
// ==========================================

function showDeleteConfirmation(title, message) {
    return new Promise((resolve) => {
        const overlay = document.createElement("div");

        Object.assign(overlay.style, {
            position: "fixed",
            inset: "0",
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: "999999",
            padding: "20px"
        });

        const modal = document.createElement("div");

        Object.assign(modal.style, {
            background: "#ffffff",
            width: "100%",
            maxWidth: "400px",
            padding: "28px",
            borderRadius: "16px",
            boxShadow: "0 20px 50px rgba(0,0,0,0.2)",
            textAlign: "center",
            fontFamily: "Arial, sans-serif"
        });

        const icon = document.createElement("div");
        icon.textContent = "!";
        Object.assign(icon.style, {
            width: "52px",
            height: "52px",
            margin: "0 auto 16px",
            borderRadius: "50%",
            background: "#fee2e2",
            color: "#dc2626",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "25px"
        });

        const heading = document.createElement("h3");
        heading.textContent = title;
        heading.style.margin = "0 0 10px";
        heading.style.color = "#111827";

        const paragraph = document.createElement("p");
        paragraph.textContent = message;

        Object.assign(paragraph.style, {
            margin: "0 0 24px",
            color: "#6b7280",
            fontSize: "14px",
            lineHeight: "1.6"
        });

        const buttonContainer = document.createElement("div");

        Object.assign(buttonContainer.style, {
            display: "flex",
            justifyContent: "center",
            gap: "12px"
        });

        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.textContent = "Cancel";

        Object.assign(cancelButton.style, {
            padding: "10px 20px",
            border: "1px solid #d1d5db",
            background: "white",
            color: "#374151",
            borderRadius: "8px",
            cursor: "pointer"
        });

        const confirmButton = document.createElement("button");
        confirmButton.type = "button";
        confirmButton.textContent = "Delete";

        Object.assign(confirmButton.style, {
            padding: "10px 20px",
            border: "none",
            background: "#dc2626",
            color: "white",
            borderRadius: "8px",
            cursor: "pointer"
        });

        buttonContainer.append(cancelButton, confirmButton);
        modal.append(icon, heading, paragraph, buttonContainer);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        let resolved = false;

        const closeModal = (value) => {
            if (resolved) return;
            resolved = true;
            overlay.remove();
            resolve(value);
        };

        cancelButton.onclick = () => closeModal(false);
        confirmButton.onclick = () => closeModal(true);

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) {
                closeModal(false);
            }
        });
    });
}


// ==========================================
// GLOBAL TOAST NOTIFICATION SYSTEM
// ==========================================

function showToast(message, type = "info") {
    let container = document.getElementById("toast-container");

    if (!container) {
        container = document.createElement("div");
        container.id = "toast-container";

        Object.assign(container.style, {
            position: "fixed",
            top: "20px",
            right: "20px",
            zIndex: "999999",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            width: "min(380px, calc(100vw - 30px))"
        });

        document.body.appendChild(container);
    }

    const toast = document.createElement("div");

    const colors = {
        success: "#16a34a",
        error: "#dc2626",
        info: "#2563eb"
    };

    Object.assign(toast.style, {
        background: "#ffffff",
        color: "#1f2937",
        borderLeft: `5px solid ${colors[type] || colors.info}`,
        borderRadius: "10px",
        padding: "15px 18px",
        boxShadow: "0 8px 25px rgba(0,0,0,0.15)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        fontSize: "14px",
        fontWeight: "500",
        opacity: "0",
        transform: "translateX(30px)",
        transition: "all 0.3s ease"
    });

    const messageText = document.createElement("span");
    messageText.textContent = message;

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "×";

    Object.assign(closeButton.style, {
        border: "none",
        background: "transparent",
        color: "#6b7280",
        fontSize: "22px",
        cursor: "pointer",
        padding: "0 3px"
    });

    toast.append(messageText, closeButton);
    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateX(0)";
    });

    const removeToast = () => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(30px)";
        setTimeout(() => toast.remove(), 300);
    };

    const timeout = setTimeout(removeToast, 4500);

    closeButton.addEventListener("click", () => {
        clearTimeout(timeout);
        toast.remove();
    });
}


// ==========================================
// AUTOMATIC NOTIFICATION TYPE
// ==========================================

function notify(message) {
    const text = String(message).toLowerCase();

    const errorWords = [
        "failed", "error", "invalid", "unable",
        "required", "denied", "cannot", "not found",
        "incorrect", "already exists"
    ];

    const successWords = [
        "successfully", "successful", "published",
        "created", "deleted", "updated",
        "submitted", "approved", "rejected"
    ];

    if (errorWords.some(word => text.includes(word))) {
        showToast(message, "error");
    } else if (successWords.some(word => text.includes(word))) {
        showToast(message, "success");
    } else {
        showToast(message, "info");
    }
}


// ==========================================
// LOAD DASHBOARD BASED ON USER ROLE
// ==========================================

async function loadDashboard() {
    window.history.replaceState(null, "", "/dashboard.html");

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

        if (!student) {
            window.location.href = "/";
            return;
        }

        if (student.role === "admin") {
            showAdminDashboard(student);
        } else {
            showStudentDashboard(student);
        }

    } catch (error) {
        console.error("Dashboard loading error:", error);
        notify("Unable to load dashboard. Please login again.");
        window.location.href = "/";
    }
}


// ==========================================
// SHOW STUDENT DASHBOARD
// ==========================================

function showStudentDashboard(student) {
    document.getElementById("student-sidebar-nav").style.display = "flex";
    document.getElementById("admin-sidebar-nav").style.display = "none";
    document.querySelector(".dashboard-sidebar").style.display = "flex";

    document.querySelector(".dashboard-breadcrumb").textContent =
        "STUDENT PORTAL / DASHBOARD";

    document.querySelector(".dashboard-topbar h2").textContent =
        "Student Dashboard";

    document.getElementById("admin-dashboard").style.display = "none";

    document.getElementById("welcome-name").textContent = student.name;
    document.getElementById("student-name").textContent = student.name;
    document.getElementById("user-avatar").textContent =
        student.name.charAt(0).toUpperCase();

    document.getElementById("profile-name").textContent = student.name;
    document.getElementById("profile-id").textContent = student.student_id;
    document.getElementById("profile-email").textContent = student.email;
    document.getElementById("profile-department").textContent =
        student.department;

    document.getElementById("admin-welcome-name").textContent = "Admin";

    document.getElementById("dashboard-home").style.display = "";
    document.getElementById("profile-section").style.display = "";
    document.getElementById("student-services").style.display = "";
    document.getElementById("complaint-section").style.display = "none";
    document.getElementById("notice-section").style.display = "none";

    loadComplaints();
}


// ==========================================
// ADMIN DASHBOARD SECTION NAVIGATION
// ==========================================

function showAdminSection(sectionName) {
    const sections = {
        "overview": "admin-overview",
        "complaints": "admin-complaints-section",
        "notices": "admin-notices-section",
        "lost-found": "admin-lost-found-section",
        "manage-admins": "admin-manage-admins-section"
    };

    const selectedId = sections[sectionName];
    const selectedSection = selectedId
        ? document.getElementById(selectedId)
        : null;

    if (!selectedSection) {
        console.error("Admin section not found:", sectionName);
        return;
    }

    Object.values(sections).forEach(id => {
        const section = document.getElementById(id);
        if (section) section.style.display = "none";
    });

    selectedSection.style.display = "block";

    document.querySelectorAll("#admin-sidebar-nav .sidebar-link")
        .forEach(link => link.classList.remove("active"));

    const sectionIndex = {
        "overview": 0,
        "complaints": 1,
        "notices": 2,
        "lost-found": 3,
        "manage-admins": 4
    };

    const links = document.querySelectorAll(
        "#admin-sidebar-nav .sidebar-link"
    );

    if (links[sectionIndex[sectionName]]) {
        links[sectionIndex[sectionName]].classList.add("active");
    }

    const headings = {
        "overview": "Admin Dashboard",
        "complaints": "Complaint Management",
        "notices": "Notice Board",
        "lost-found": "Lost & Found Management",
        "manage-admins": "Manage Admins"
    };

    document.querySelector(".dashboard-topbar h2").textContent =
        headings[sectionName];

    if (sectionName === "complaints") {
        loadAdminComplaints();
    }

    if (sectionName === "notices") {
        loadNotices("admin");
    }

    if (sectionName === "lost-found") {
        loadAdminLostFoundItems();
        loadAdminItemClaims();
    }

    if (sectionName === "manage-admins") {
        loadAdminList();
    }
}

window.showAdminSection = showAdminSection;


// ==========================================
// SHOW ADMIN DASHBOARD
// ==========================================

function showAdminDashboard(admin) {
    document.getElementById("student-sidebar-nav").style.display = "none";
    document.getElementById("admin-sidebar-nav").style.display = "flex";
    document.querySelector(".dashboard-sidebar").style.display = "flex";

    document.getElementById("dashboard-home").style.display = "none";
    document.getElementById("profile-section").style.display = "none";
    document.getElementById("student-services").style.display = "none";
    document.getElementById("complaint-section").style.display = "none";
    document.getElementById("notice-section").style.display = "none";

    document.getElementById("admin-dashboard").style.display = "block";

    document.querySelector(".dashboard-breadcrumb").textContent =
        "ADMIN PORTAL / DASHBOARD";

    document.querySelector(".dashboard-topbar h2").textContent =
        "Admin Dashboard";

    document.getElementById("student-name").textContent = admin.name;
    document.getElementById("user-avatar").textContent = "A";
    document.getElementById("admin-welcome-name").textContent = admin.name;

    showAdminSection("overview");
}


// ==========================================
// LOGOUT
// ==========================================

async function logout() {
    try {
        const response = await fetch("/api/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (response.ok) {
            notify(result.message);
            window.location.replace("/");
        } else {
            notify(result.message || "Logout failed.");
        }

    } catch (error) {
        console.error("Logout error:", error);
        notify("Server connection failed.");
    }
}

window.logout = logout;


// ==========================================
// OPEN STUDENT COMPLAINT SECTION
// ==========================================

function openComplaints() {
    const section = document.getElementById("complaint-section");
    section.style.display = "block";

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    loadComplaints();
}


// ==========================================
// SUBMIT STUDENT COMPLAINT
// ==========================================

document.getElementById("complaint-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = document.getElementById("complaint-title").value.trim();
    const description = document.getElementById("complaint-description").value.trim();
    const image = document.getElementById("complaint-image").files[0];

    if (!title || !description) {
        notify("Please fill in all required fields.");
        return;
    }

    const formData = new FormData();
    formData.append("title", title);
    formData.append("description", description);

    if (image) {
        formData.append("image", image);
    }

    try {
        const response = await fetch("/api/complaints", {
            method: "POST",
            credentials: "same-origin",
            body: formData
        });

        const result = await response.json();

        if (response.ok) {
            notify(result.message);
            document.getElementById("complaint-form").reset();
            loadComplaints();
        } else {
            notify(result.message || "Complaint submission failed.");
        }

    } catch (error) {
        console.error("Complaint submission error:", error);
        notify("Server connection failed.");
    }
});


// ==========================================
// LOAD STUDENT COMPLAINTS
// ==========================================

async function loadComplaints() {
    try {
        const response = await fetch("/api/complaints", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) return;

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

            card.append(title, description, status);
            complaintList.appendChild(card);
        });

    } catch (error) {
        console.error("Complaint loading error:", error);
    }
}


// ==========================================
// LOAD ALL COMPLAINTS FOR ADMIN
// ==========================================

async function loadAdminComplaints() {
    const complaintList = document.getElementById("admin-complaint-list");

    try {
        const response = await fetch("/api/admin/complaints", {
            method: "GET",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok) {
            complaintList.textContent =
                result.message || "Failed to load complaints.";
            return;
        }

        complaintList.innerHTML = "";

        if (result.complaints.length === 0) {
            complaintList.textContent = "No student complaints found.";
            return;
        }

        result.complaints.forEach(complaint => {
            const card = document.createElement("div");
            card.className = "dashboard-card";

            const title = document.createElement("h3");
            title.textContent = complaint.title;

            const student = document.createElement("p");
            student.textContent =
                "Student: " + complaint.student_name +
                " (" + complaint.student_id + ")";

            const department = document.createElement("p");
            department.textContent = "Department: " + complaint.department;

            if (complaint.image_path) {
                const image = document.createElement("img");
                image.src = complaint.image_path;
                image.alt = "Complaint Image";
                image.style.maxWidth = "300px";
                image.style.maxHeight = "250px";
                image.style.objectFit = "contain";
                image.style.display = "block";
                image.style.margin = "15px 0";
                image.style.borderRadius = "8px";
                card.appendChild(image);
            }

            const email = document.createElement("p");
            email.textContent = "Email: " + complaint.email;

            const description = document.createElement("p");
            description.textContent = complaint.description;

            const statusLabel = document.createElement("label");
            statusLabel.textContent = "Complaint Status: ";

            const statusSelect = document.createElement("select");

            ["Pending", "In Progress", "Resolved"].forEach(status => {
                const option = document.createElement("option");
                option.value = status;
                option.textContent = status;
                statusSelect.appendChild(option);
            });

            statusSelect.value = complaint.status;

            const updateButton = document.createElement("button");
            updateButton.type = "button";
            updateButton.textContent = "Update Status";

            Object.assign(updateButton.style, {
                background: "#2563eb",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                padding: "10px 20px",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                margin: "10px 10px 10px 0",
                transition: "all 0.2s ease",
                boxShadow: "0 2px 5px rgba(37, 99, 235, 0.18)"
            });

            updateButton.addEventListener("mouseenter", () => {
                updateButton.style.background = "#1d4ed8";
                updateButton.style.transform = "translateY(-1px)";
            });

            updateButton.addEventListener("mouseleave", () => {
                updateButton.style.background = "#2563eb";
                updateButton.style.transform = "translateY(0)";
            });

            updateButton.addEventListener("click", () => {
                updateComplaintStatus(
                    complaint.id,
                    statusSelect.value,
                    updateButton
                );
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";

            Object.assign(deleteButton.style, {
                background: "#ffffff",
                color: "#dc2626",
                border: "1px solid #fecaca",
                borderRadius: "8px",
                width: "40px",
                height: "40px",
                padding: "0",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.2s ease"
            });

            deleteButton.innerHTML = `
                <svg width="19" height="19" viewBox="0 0 24 24"
                     fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round"
                     stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6l-1 14H6L5 6"></path>
                    <path d="M10 11v6"></path>
                    <path d="M14 11v6"></path>
                    <path d="M9 6V4h6v2"></path>
                </svg>
            `;

            deleteButton.title = "Delete Complaint";
            deleteButton.setAttribute("aria-label", "Delete Complaint");

            deleteButton.addEventListener("mouseenter", () => {
                deleteButton.style.background = "#dc2626";
                deleteButton.style.color = "#ffffff";
                deleteButton.style.borderColor = "#dc2626";
            });

            deleteButton.addEventListener("mouseleave", () => {
                deleteButton.style.background = "#ffffff";
                deleteButton.style.color = "#dc2626";
                deleteButton.style.borderColor = "#fecaca";
            });

            deleteButton.addEventListener("click", async () => {
                const confirmed = await showDeleteConfirmation(
                    "Delete Complaint?",
                    "Are you sure you want to permanently delete this complaint? This action cannot be undone."
                );

                if (!confirmed) return;

                try {
                    const response = await fetch(
                        `/api/admin/complaints/${complaint.id}`,
                        {
                            method: "DELETE",
                            credentials: "same-origin"
                        }
                    );

                    const result = await response.json();
                    notify(result.message);

                    if (response.ok) {
                        loadAdminComplaints();
                    }

                } catch (error) {
                    console.error("Delete complaint error:", error);
                    notify("Unable to connect to server.");
                }
            });

            card.append(
                title,
                student,
                department,
                email,
                description,
                statusLabel,
                statusSelect,
                updateButton,
                deleteButton
            );

            complaintList.appendChild(card);
        });

    } catch (error) {
        console.error("Admin complaint loading error:", error);
        complaintList.textContent = "Unable to connect to server.";
    }
}


// ==========================================
// UPDATE COMPLAINT STATUS
// ==========================================

async function updateComplaintStatus(complaintId, status, button) {
    try {
        button.disabled = true;
        button.textContent = "Updating...";

        const response = await fetch(
            `/api/admin/complaints/${complaintId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({ status })
            }
        );

        const result = await response.json();

        if (response.ok) {
            notify(result.message);
            loadAdminComplaints();
        } else {
            notify(result.message || "Status update failed.");
            button.disabled = false;
            button.textContent = "Update Status";
        }

    } catch (error) {
        console.error("Status update error:", error);
        notify("Server connection failed.");
        button.disabled = false;
        button.textContent = "Update Status";
    }
}


// ==========================================
// OPEN STUDENT NOTICE BOARD
// ==========================================

function openNotices() {
    const section = document.getElementById("notice-section");
    section.style.display = "block";

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    loadNotices();
}


// ==========================================
// OPEN LOST & FOUND SECTION
// ==========================================

function showLostFoundSection() {
    const section = document.getElementById("lost-found-section");
    section.style.display = "block";

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    loadLostFoundItems();
}


// ==========================================
// LOAD NOTICES (STUDENT + ADMIN)
// ==========================================

async function loadNotices(view = "student") {
    const listId = view === "admin"
        ? "admin-notice-list"
        : "notice-list";

    const list = document.getElementById(listId);

    if (!list) {
        console.error("Notice list not found:", listId);
        return;
    }

    list.innerHTML = "<p>Loading notices...</p>";

    try {
        const response = await fetch("/api/notices", {
            method: "GET",
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Failed to load notices.");
        }

        const notices = data.notices || [];

        if (notices.length === 0) {
            list.innerHTML = "<p>No notices available.</p>";
            return;
        }

        list.innerHTML = "";

        notices.forEach(notice => {
            const card = document.createElement("div");
            card.className = "dashboard-card";

            const title = document.createElement("h3");
            title.textContent = notice.title;

            const description = document.createElement("p");
            description.textContent = notice.description;

            const admin = document.createElement("p");
            admin.textContent =
                "Published by: " + (notice.admin_name || "Admin");

            const date = document.createElement("p");
            date.textContent =
                "Published on: " +
                new Date(notice.created_at).toLocaleString();

            card.append(title, description, admin, date);

            if (view === "admin") {
                const buttonWrapper = document.createElement("div");

                Object.assign(buttonWrapper.style, {
                    display: "flex",
                    justifyContent: "flex-end",
                    marginTop: "18px",
                    paddingTop: "14px",
                    borderTop: "1px solid #e5e7eb"
                });

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";

                deleteButton.innerHTML = `
                    <svg width="19" height="19" viewBox="0 0 24 24"
                         fill="none" stroke="currentColor"
                         stroke-width="2" stroke-linecap="round"
                         stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6l-1 14H6L5 6"></path>
                        <path d="M10 11v6"></path>
                        <path d="M14 11v6"></path>
                        <path d="M9 6V4h6v2"></path>
                    </svg>
                `;

                deleteButton.title = "Delete Notice";
                deleteButton.setAttribute("aria-label", "Delete Notice");

                Object.assign(deleteButton.style, {
                    background: "#fff",
                    color: "#dc2626",
                    border: "1px solid #fecaca",
                    borderRadius: "8px",
                    width: "40px",
                    height: "40px",
                    padding: "0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "all 0.2s ease"
                });

                deleteButton.addEventListener("mouseenter", () => {
                    deleteButton.style.background = "#dc2626";
                    deleteButton.style.color = "#fff";
                    deleteButton.style.borderColor = "#dc2626";
                });

                deleteButton.addEventListener("mouseleave", () => {
                    deleteButton.style.background = "#fff";
                    deleteButton.style.color = "#dc2626";
                    deleteButton.style.borderColor = "#fecaca";
                });

                deleteButton.addEventListener("click", async () => {
                    const confirmed = await showDeleteConfirmation(
                        "Delete Notice?",
                        "Are you sure you want to permanently delete this notice? This action cannot be undone."
                    );

                    if (!confirmed) return;

                    try {
                        deleteButton.disabled = true;
                        deleteButton.style.opacity = "0.6";

                        const deleteResponse = await fetch(
                            `/api/admin/notices/${notice.id}`,
                            {
                                method: "DELETE",
                                credentials: "same-origin"
                            }
                        );

                        const deleteResult = await deleteResponse.json();

                        if (!deleteResponse.ok) {
                            throw new Error(
                                deleteResult.message || "Failed to delete notice."
                            );
                        }

                        notify(
                            deleteResult.message ||
                            "Notice deleted successfully!"
                        );

                        loadNotices("admin");

                    } catch (error) {
                        console.error("Notice deletion error:", error);
                        notify(error.message || "Unable to delete notice.");

                        deleteButton.disabled = false;
                        deleteButton.style.opacity = "1";
                    }
                });

                buttonWrapper.appendChild(deleteButton);
                card.appendChild(buttonWrapper);
            }

            list.appendChild(card);
        });

    } catch (error) {
        console.error("Notice loading error:", error);
        list.innerHTML = "<p>Unable to load notices.</p>";
    }
}


// ==========================================
// ADMIN: PUBLISH NEW NOTICE
// ==========================================

document.getElementById("notice-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = document.getElementById("notice-title").value.trim();
    const description = document.getElementById("notice-description").value.trim();

    if (!title || !description) {
        notify("Please fill in all required fields.");
        return;
    }

    const publishButton = this.querySelector("button[type='submit']");

    try {
        publishButton.disabled = true;
        publishButton.textContent = "Publishing...";

        const response = await fetch("/api/admin/notices", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({ title, description })
        });

        const result = await response.json();

        if (response.ok) {
            notify(result.message);
            document.getElementById("notice-form").reset();
        } else {
            notify(result.message || "Notice publishing failed.");
        }

    } catch (error) {
        console.error("Notice publishing error:", error);
        notify("Server connection failed.");
    } finally {
        publishButton.disabled = false;
        publishButton.textContent = "Publish Notice →";
    }
});


// ==========================================
// LOAD LOST & FOUND ITEMS
// ==========================================

async function loadLostFoundItems() {
    const list = document.getElementById("lost-found-list");

    const searchText = document.getElementById("lost-found-search")
        .value.trim().toLowerCase();

    const filterType = document.getElementById("lost-found-filter").value;

    try {
        const response = await fetch("/api/lost-found", {
            method: "GET",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok) {
            list.textContent = result.message || "Failed to load items.";
            return;
        }

        list.innerHTML = "";

        const filteredItems = result.items.filter(item => {
            const itemName = String(item.item_name || "").toLowerCase();
            const itemLocation = String(item.location || "").toLowerCase();

            const matchesSearch =
                itemName.includes(searchText) ||
                itemLocation.includes(searchText);

            const matchesType =
                filterType === "All" || item.item_type === filterType;

            return matchesSearch && matchesType;
        });

        if (filteredItems.length === 0) {
            list.innerHTML = "<p>No matching items found.</p>";
            return;
        }

        filteredItems.forEach(item => {
            const card = document.createElement("div");
            card.className = "lost-found-item-card";

            const title = document.createElement("h3");
            title.textContent = item.item_name;

            const type = document.createElement("p");
            type.textContent = "Type: " + item.item_type;

            const description = document.createElement("p");
            description.textContent = item.description;

            const location = document.createElement("p");
            location.textContent = "Location: " + item.location;

            const date = document.createElement("p");
            const dateParts = String(item.reported_date)
                .slice(0, 10).split("-");

            date.textContent =
                "Date: " +
                `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

            const student = document.createElement("p");
            student.textContent = "Reported by: " + item.student_name;

            const status = document.createElement("p");
            status.textContent = "Status: " + item.status;

            if (item.item_type === "Found" && item.status === "Active") {
                const claimButton = document.createElement("button");
                claimButton.className = "primary-btn";
                claimButton.textContent = "Claim This Item";

                claimButton.addEventListener("click", async () => {
                    const claimMessage = prompt(
                        "Why does this item belong to you?"
                    );

                    if (!claimMessage || !claimMessage.trim()) {
                        return;
                    }

                    try {
                        const response = await fetch(
                            `/api/lost-found/${item.id}/claim`,
                            {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/json"
                                },
                                credentials: "same-origin",
                                body: JSON.stringify({
                                    claim_message: claimMessage.trim()
                                })
                            }
                        );

                        const result = await response.json();
                        notify(result.message);

                    } catch (error) {
                        console.error("Claim Error:", error);
                        notify("Unable to connect to server.");
                    }
                });

                card.appendChild(claimButton);
            }

            card.append(
                title,
                type,
                description,
                location,
                date,
                student,
                status
            );

            if (item.image_path) {
                const image = document.createElement("img");
                image.src = item.image_path;
                image.alt = item.item_name;
                image.style.maxWidth = "200px";
                image.style.display = "block";
                image.style.marginTop = "10px";

                card.appendChild(image);
            }

            list.appendChild(card);
        });

    } catch (error) {
        console.error("Load Lost & Found Error:", error);
        list.innerHTML = "<p>Server connection failed.</p>";
    }
}


// ==========================================
// SUBMIT LOST & FOUND REPORT
// ==========================================

document.getElementById("lost-found-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const itemType = document.getElementById("item-type").value;
    const itemName = document.getElementById("item-name").value.trim();
    const description = document.getElementById("item-description").value.trim();
    const location = document.getElementById("item-location").value.trim();
    const reportedDate = document.getElementById("reported-date").value;
    const image = document.getElementById("item-image").files[0];

    if (!itemType || !itemName || !description || !location || !reportedDate) {
        notify("Please fill in all required fields.");
        return;
    }

    const formData = new FormData();

    formData.append("item_type", itemType);
    formData.append("item_name", itemName);
    formData.append("description", description);
    formData.append("location", location);
    formData.append("reported_date", reportedDate);

    if (image) {
        formData.append("image", image);
    }

    try {
        const response = await fetch("/api/lost-found", {
            method: "POST",
            credentials: "same-origin",
            body: formData
        });

        const result = await response.json();

        if (response.ok) {
            notify(result.message);
            document.getElementById("lost-found-form").reset();
            loadLostFoundItems();
        } else {
            notify(result.message || "Failed to submit report.");
        }

    } catch (error) {
        console.error("Lost & Found Submission Error:", error);
        notify("Server connection failed.");
    }
});


// ==========================================
// ADMIN: LOAD ALL LOST & FOUND ITEMS
// ==========================================

async function loadAdminLostFoundItems() {
    const itemList = document.getElementById("admin-lost-found-list");

    try {
        const response = await fetch("/api/admin/lost-found", {
            method: "GET",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok) {
            itemList.textContent =
                result.message || "Failed to load Lost & Found items.";
            return;
        }

        itemList.innerHTML = "";

        if (result.items.length === 0) {
            itemList.textContent = "No Lost & Found reports found.";
            return;
        }

        result.items.forEach(item => {
            const card = document.createElement("div");
            card.className = "dashboard-card";

            const title = document.createElement("h3");
            title.textContent = item.item_name;

            const type = document.createElement("p");
            type.textContent = "Type: " + item.item_type;

            const student = document.createElement("p");
            student.textContent =
                "Student: " + item.student_name +
                " (" + item.student_id + ")";

            const department = document.createElement("p");
            department.textContent = "Department: " + item.department;

            const location = document.createElement("p");
            location.textContent = "Location: " + item.location;

            const description = document.createElement("p");
            description.textContent =
                "Description: " + item.description;

            const date = document.createElement("p");
            date.textContent =
                "Reported Date: " +
                String(item.reported_date).split("T")[0];

            if (item.image_path) {
                const image = document.createElement("img");
                image.src = item.image_path;
                image.alt = "Lost & Found Item";
                image.style.maxWidth = "250px";
                image.style.maxHeight = "200px";
                image.style.objectFit = "contain";
                image.style.display = "block";
                image.style.margin = "15px 0";
                image.style.borderRadius = "8px";
                card.appendChild(image);
            }

            const statusLabel = document.createElement("label");
            statusLabel.textContent = "Item Status: ";

            const statusSelect = document.createElement("select");

            ["Active", "Resolved"].forEach(status => {
                const option = document.createElement("option");
                option.value = status;
                option.textContent = status;
                statusSelect.appendChild(option);
            });

            statusSelect.value = item.status;

            const updateButton = document.createElement("button");
            updateButton.type = "button";
            updateButton.textContent = "Update Status";

            Object.assign(updateButton.style, {
                background: "#2563eb",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                padding: "10px 20px",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                margin: "10px 10px 10px 0",
                transition: "all 0.2s ease",
                boxShadow: "0 2px 5px rgba(37, 99, 235, 0.18)"
            });

            updateButton.addEventListener("mouseenter", () => {
                if (!updateButton.disabled) {
                    updateButton.style.background = "#1d4ed8";
                    updateButton.style.transform = "translateY(-1px)";
                }
            });

            updateButton.addEventListener("mouseleave", () => {
                updateButton.style.background = "#2563eb";
                updateButton.style.transform = "translateY(0)";
            });

            updateButton.addEventListener("click", async () => {
                try {
                    updateButton.disabled = true;
                    updateButton.textContent = "Updating...";

                    const response = await fetch(
                        `/api/admin/lost-found/${item.id}/status`,
                        {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            credentials: "same-origin",
                            body: JSON.stringify({
                                status: statusSelect.value
                            })
                        }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(
                            result.message || "Status update failed."
                        );
                    }

                    notify(result.message);
                    loadAdminLostFoundItems();

                } catch (error) {
                    console.error("Lost & Found status update error:", error);
                    notify(error.message || "Unable to update status.");

                    updateButton.disabled = false;
                    updateButton.textContent = "Update Status";
                }
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";

            Object.assign(deleteButton.style, {
                background: "#fff1f2",
                color: "#e11d48",
                border: "1px solid #fecdd3",
                borderRadius: "10px",
                width: "42px",
                height: "42px",
                padding: "0",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.2s ease",
                marginLeft: "6px"
            });

            deleteButton.innerHTML = `
                <svg width="19" height="19" viewBox="0 0 24 24"
                     fill="none" stroke="currentColor"
                     stroke-width="1.8" stroke-linecap="round"
                     stroke-linejoin="round">
                    <path d="M3 6h18"></path>
                    <path d="M8 6V4h8v2"></path>
                    <path d="M19 6l-1 14H6L5 6"></path>
                    <path d="M10 11v6"></path>
                    <path d="M14 11v6"></path>
                </svg>
            `;

            deleteButton.title = "Delete Item";
            deleteButton.setAttribute("aria-label", "Delete Item");

            deleteButton.addEventListener("mouseenter", () => {
                deleteButton.style.background = "#e11d48";
                deleteButton.style.color = "#ffffff";
                deleteButton.style.borderColor = "#e11d48";
                deleteButton.style.transform = "translateY(-1px)";
            });

            deleteButton.addEventListener("mouseleave", () => {
                deleteButton.style.background = "#fff1f2";
                deleteButton.style.color = "#e11d48";
                deleteButton.style.borderColor = "#fecdd3";
                deleteButton.style.transform = "translateY(0)";
            });

            deleteButton.addEventListener("click", async () => {
                const confirmed = await showDeleteConfirmation(
                    "Delete Lost & Found Item?",
                    "Are you sure you want to permanently delete this item? This action cannot be undone."
                );

                if (!confirmed) return;

                try {
                    const response = await fetch(
                        `/api/admin/lost-found/${item.id}`,
                        {
                            method: "DELETE",
                            credentials: "same-origin"
                        }
                    );

                    const result = await response.json();
                    notify(result.message);

                    if (response.ok) {
                        loadAdminLostFoundItems();
                    }

                } catch (error) {
                    console.error("Delete item error:", error);
                    notify("Unable to connect to server.");
                }
            });

            card.append(
                title,
                type,
                student,
                department,
                location,
                description,
                date,
                statusLabel,
                statusSelect,
                updateButton,
                deleteButton
            );

            itemList.appendChild(card);
        });

    } catch (error) {
        console.error("Admin Lost & Found loading error:", error);
        itemList.textContent = "Unable to connect to server.";
    }
}


// ==========================================
// ADMIN: LOAD ITEM CLAIM REQUESTS
// ==========================================

async function loadAdminItemClaims() {
    const claimList = document.getElementById("admin-claim-list");

    try {
        const response = await fetch("/api/admin/item-claims", {
            method: "GET",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok) {
            claimList.textContent =
                result.message || "Failed to load claim requests.";
            return;
        }

        claimList.innerHTML = "";

        if (result.claims.length === 0) {
            claimList.textContent = "No item claim requests found.";
            return;
        }

        result.claims.forEach(claim => {
            const card = document.createElement("div");
            card.className = "dashboard-card";

            const itemTitle = document.createElement("h3");
            itemTitle.textContent = "Item: " + claim.item_name;

            const student = document.createElement("p");
            student.textContent =
                "Claimed By: " + claim.student_name +
                " (" + claim.student_code + ")";

            const department = document.createElement("p");
            department.textContent = "Department: " + claim.department;

            const email = document.createElement("p");
            email.textContent = "Email: " + claim.email;

            const message = document.createElement("p");
            message.textContent =
                "Claim Message: " + claim.claim_message;

            const status = document.createElement("p");
            status.textContent = "Status: " + claim.status;

            card.append(
                itemTitle,
                student,
                department,
                email,
                message,
                status
            );

            if (claim.status === "Pending") {
                const approveButton = document.createElement("button");
                approveButton.textContent = "Approve";
                approveButton.className = "primary-btn";

                approveButton.addEventListener("click", () => {
                    updateClaimStatus(claim.id, "Approved");
                });

                const rejectButton = document.createElement("button");
                rejectButton.textContent = "Reject";

                Object.assign(rejectButton.style, {
                    backgroundColor: "#dc3545",
                    color: "white",
                    border: "none",
                    padding: "10px 16px",
                    borderRadius: "6px",
                    cursor: "pointer"
                });

                rejectButton.addEventListener("click", () => {
                    updateClaimStatus(claim.id, "Rejected");
                });

                card.append(approveButton, rejectButton);
            }

            claimList.appendChild(card);
        });

    } catch (error) {
        console.error("Admin Item Claims Error:", error);
        claimList.textContent = "Unable to connect to server.";
    }
}


// ==========================================
// ADMIN: UPDATE CLAIM STATUS
// ==========================================

async function updateClaimStatus(claimId, status) {
    const confirmed = await showDeleteConfirmation(
        status + " Claim?",
        "Are you sure you want to " + status.toLowerCase() + " this claim?"
    );

    if (!confirmed) return;

    try {
        const response = await fetch(
            `/api/admin/item-claims/${claimId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({ status })
            }
        );

        const result = await response.json();
        notify(result.message);

        if (response.ok) {
            loadAdminItemClaims();
        }

    } catch (error) {
        console.error("Update Claim Error:", error);
        notify("Unable to connect to server.");
    }
}


// ==========================================
// SHOW MY CLAIM REQUESTS
// ==========================================

async function showMyClaimsSection() {
    document.getElementById("my-claims-section").style.display = "block";

    document.getElementById("my-claims-section").scrollIntoView({
        behavior: "smooth"
    });

    await loadMyClaims();
}


// ==========================================
// LOAD STUDENT'S CLAIM REQUESTS
// ==========================================

async function loadMyClaims() {
    const list = document.getElementById("my-claims-list");

    list.innerHTML = "<p>Loading your claim requests...</p>";

    try {
        const response = await fetch("/api/my-claims", {
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Failed to load claims.");
        }

        if (data.claims.length === 0) {
            list.innerHTML =
                "<p>You have not submitted any claim requests yet.</p>";
            return;
        }

        list.innerHTML = "";

        data.claims.forEach(claim => {
            const card = document.createElement("div");
            card.className = "dashboard-card";

            const title = document.createElement("h3");
            title.textContent = claim.item_name;

            const type = document.createElement("p");
            type.textContent = "Item Type: " + claim.item_type;

            const message = document.createElement("p");
            message.textContent = "Claim Message: " + claim.claim_message;

            const status = document.createElement("p");
            status.textContent = "Status: " + claim.status;

            const submitted = document.createElement("p");
            submitted.textContent =
                "Submitted: " +
                new Date(claim.created_at).toLocaleDateString();

            const strong = document.createElement("strong");
            strong.textContent = claim.status;

            status.textContent = "Status: ";
            status.appendChild(strong);

            card.append(title, type, message, status, submitted);
            list.appendChild(card);
        });

    } catch (error) {
        console.error("My Claims Error:", error);
        list.innerHTML = "<p>Unable to load your claim requests.</p>";
    }
}


// ==========================================
// LOAD DASHBOARD WHEN PAGE OPENS
// ==========================================

loadDashboard();


// ==========================================
// MANAGE ADMIN ACCOUNTS
// ==========================================

// CREATE NEW ADMIN

const createAdminForm = document.getElementById("create-admin-form");

if (createAdminForm) {
    createAdminForm.addEventListener("submit", async function(e) {
        e.preventDefault();

        const adminData = {
            name: document.getElementById("new-admin-name").value.trim(),
            student_id: document.getElementById("new-admin-student-id").value.trim(),
            email: document.getElementById("new-admin-email").value.trim(),
            department: document.getElementById("new-admin-department").value,
            password: document.getElementById("new-admin-password").value
        };

        try {
            const response = await fetch("/api/admin/admins", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify(adminData)
            });

            const result = await response.json();

            if (!response.ok) {
                notify(result.message || "Failed to create admin account.");
                return;
            }

            notify(result.message);
            createAdminForm.reset();

            loadAdminList();

        } catch (error) {
            console.error("Admin creation error:", error);
            notify("Unable to connect to server.");
        }
    });
}


// ==========================================
// LOAD EXISTING ADMIN ACCOUNTS
// ==========================================

async function loadAdminList() {
    const adminList = document.getElementById("admin-list");

    if (!adminList) return;

    adminList.innerHTML = "<p>Loading admin accounts...</p>";

    try {
        const response = await fetch("/api/admin/admins", {
            method: "GET",
            credentials: "same-origin"
        });

        const admins = await response.json();

        if (!response.ok) {
            throw new Error(admins.message || "Failed to load admins.");
        }

        adminList.innerHTML = "";

        if (admins.length === 0) {
            adminList.textContent = "No admin accounts found.";
            return;
        }

        const meResponse = await fetch("/api/me", {
            credentials: "same-origin"
        });

        const meResult = await meResponse.json();

        if (!meResponse.ok) {
            throw new Error("Unable to identify current admin.");
        }

        const currentAdminId = Number(
            meResult.student?.id || meResult.id
        );

        admins.forEach(admin => {
            const card = document.createElement("div");
            card.className = "complaint-form-card";

            const name = document.createElement("h3");
            name.textContent = admin.name;

            const studentId = document.createElement("p");
            studentId.textContent = "Admin ID: " + admin.student_id;

            const email = document.createElement("p");
            email.textContent = "Email: " + admin.email;

            const department = document.createElement("p");
            department.textContent = "Department: " + admin.department;

            card.append(name, studentId, email, department);

            if (Number(admin.id) !== currentAdminId) {
                const roleButton = document.createElement("button");
                roleButton.type = "button";
                roleButton.textContent = "Change Role to Student";
                roleButton.className = "primary-btn";

                roleButton.addEventListener("click", async () => {
                    const confirmed = await showDeleteConfirmation(
                        "Change Admin Role?",
                        `Are you sure you want to change ${admin.name}'s role from Admin to Student?`
                    );

                    if (!confirmed) return;

                    try {
                        roleButton.disabled = true;
                        roleButton.textContent = "Updating...";

                        const response = await fetch(
                            `/api/admin/admins/${admin.id}/role`,
                            {
                                method: "PATCH",
                                headers: {
                                    "Content-Type": "application/json"
                                },
                                credentials: "same-origin",
                                body: JSON.stringify({ role: "student" })
                            }
                        );

                        const result = await response.json();

                        if (!response.ok) {
                            throw new Error(
                                result.message || "Role update failed."
                            );
                        }

                        notify(result.message);
                        loadAdminList();

                    } catch (error) {
                        console.error("Admin role update error:", error);
                        notify(error.message || "Unable to update role.");

                        roleButton.disabled = false;
                        roleButton.textContent = "Change Role to Student";
                    }
                });

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";

                Object.assign(deleteButton.style, {
                    background: "#ffffff",
                    color: "#dc2626",
                    border: "1px solid #fecaca",
                    borderRadius: "8px",
                    width: "40px",
                    height: "40px",
                    padding: "0",
                    marginLeft: "10px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "all 0.2s ease"
                });

                deleteButton.innerHTML = `
                    <svg width="19" height="19" viewBox="0 0 24 24"
                         fill="none" stroke="currentColor"
                         stroke-width="2" stroke-linecap="round"
                         stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6l-1 14H6L5 6"></path>
                        <path d="M10 11v6"></path>
                        <path d="M14 11v6"></path>
                        <path d="M9 6V4h6v2"></path>
                    </svg>
                `;

                deleteButton.title = "Delete Admin";
                deleteButton.setAttribute("aria-label", "Delete Admin");

                deleteButton.addEventListener("mouseenter", () => {
                    deleteButton.style.background = "#dc2626";
                    deleteButton.style.color = "#ffffff";
                    deleteButton.style.borderColor = "#dc2626";
                });

                deleteButton.addEventListener("mouseleave", () => {
                    deleteButton.style.background = "#ffffff";
                    deleteButton.style.color = "#dc2626";
                    deleteButton.style.borderColor = "#fecaca";
                });

                deleteButton.addEventListener("click", async () => {
                    const confirmed = await showDeleteConfirmation(
                        "Delete Admin Account?",
                        `Are you sure you want to permanently delete ${admin.name}'s account? This action cannot be undone.`
                    );

                    if (!confirmed) return;

                    try {
                        deleteButton.disabled = true;

                        const deleteResponse = await fetch(
                            `/api/admin/admins/${admin.id}`,
                            {
                                method: "DELETE",
                                credentials: "same-origin"
                            }
                        );

                        const result = await deleteResponse.json();

                        if (!deleteResponse.ok) {
                            throw new Error(
                                result.message || "Admin deletion failed."
                            );
                        }

                        notify(result.message);
                        loadAdminList();

                    } catch (error) {
                        console.error("Admin deletion error:", error);
                        notify(error.message || "Unable to connect to server.");

                        deleteButton.disabled = false;
                    }
                });

                card.append(roleButton, deleteButton);
            }

            adminList.appendChild(card);
        });

    } catch (error) {
        console.error("Loading admin list error:", error);
        adminList.textContent = "Failed to load admin accounts.";
    }
}
