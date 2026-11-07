
// Load dashboard based on logged-in user's role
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

        if (student.role === "admin") {
            showAdminDashboard(student);
        } else {
            showStudentDashboard(student);
        }

    } catch (error) {
        console.error("Dashboard loading error:", error);
        alert("Unable to load dashboard. Please login again.");
        window.location.href = "/";
    }
}


// Show Student Dashboard
function showStudentDashboard(student) {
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
    document.getElementById("profile-department").textContent = student.department;

    document.getElementById("admin-welcome-name").textContent = "Admin";

    document.getElementById("dashboard-home").style.display = "";
    document.getElementById("profile-section").style.display = "";
    document.getElementById("student-services").style.display = "";
    document.getElementById("complaint-section").style.display = "none";
    document.getElementById("notice-section").style.display = "none";

    loadComplaints();
}


// Show Admin Dashboard
function showAdminDashboard(admin) {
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

    loadAdminComplaints();
    loadAdminLostFoundItems();
    loadAdminItemClaims();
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


// Open Student Complaint Section
function openComplaints() {
    const section = document.getElementById("complaint-section");
    section.style.display = "block";

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    loadComplaints();
}


// Submit Student Complaint
// Submit Student Complaint with Image
document.getElementById("complaint-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = document.getElementById("complaint-title").value.trim();
    const description = document.getElementById("complaint-description").value.trim();
    const image = document.getElementById("complaint-image").files[0];
    alert(image ? "Image Selected: " + image.name : "No Image Selected!");

    if (!title || !description) {
        alert("Please fill in all required fields.");
        return;
    }

    const formData = new FormData();

    formData.append("title", title);
    formData.append("description", description);

    if (image) {
        formData.append("image", image);
    }
    console.log("Selected Image:", image);
    console.log("Form Data:", [...formData.entries()]);

    try {
        const response = await fetch("/api/complaints", {
            method: "POST",
            credentials: "same-origin",
            body: formData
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


// Load All Complaints for Admin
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
            // Display Complaint Image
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
            updateButton.className = "primary-btn";
            updateButton.textContent = "Update Status";
            const deleteButton = document.createElement("button");
deleteButton.textContent = "Delete Item";
deleteButton.style.backgroundColor = "#dc3545";
deleteButton.style.color = "white";
deleteButton.style.border = "none";
deleteButton.style.padding = "10px 16px";
deleteButton.style.borderRadius = "6px";
deleteButton.style.cursor = "pointer";

deleteButton.addEventListener("click", async () => {
    const confirmDelete = confirm(
        "Are you sure you want to delete this item?"
    );

    if (!confirmDelete) return;

    try {
        const response = await fetch(
            `/api/admin/lost-found/${item.id}`,
            {
                method: "DELETE",
                credentials: "same-origin"
            }
        );

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadAdminLostFoundItems();
        }

    } catch (error) {
        console.error("Delete item error:", error);
        alert("Unable to connect to server.");
    }
});

            updateButton.addEventListener("click", async () => {
                await updateComplaintStatus(
                    complaint.id,
                    statusSelect.value,
                    updateButton
                );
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


// Update Complaint Status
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
            alert(result.message);
            loadAdminComplaints();
        } else {
            alert(result.message || "Status update failed.");
            button.disabled = false;
            button.textContent = "Update Status";
        }

    } catch (error) {
        console.error("Status update error:", error);
        alert("Server connection failed.");
        button.disabled = false;
        button.textContent = "Update Status";
    }
}


// Open Student Notice Board
function openNotices() {
    const section = document.getElementById("notice-section");

    section.style.display = "block";

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    loadNotices();
}
// Open Lost & Found Section
function showLostFoundSection() {
    const section = document.getElementById("lost-found-section");

    section.style.display = "block";

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    loadLostFoundItems();
}

// Load All Notices
async function loadNotices() {
    const noticeList = document.getElementById("notice-list");

    noticeList.textContent = "Loading notices...";

    try {
        const response = await fetch("/api/notices", {
            method: "GET",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok) {
            noticeList.textContent =
                result.message || "Failed to load notices.";
            return;
        }

        noticeList.innerHTML = "";

        if (!result.notices || result.notices.length === 0) {
            noticeList.textContent = "No notices available.";
            return;
        }

        result.notices.forEach(notice => {
            const card = document.createElement("div");
            card.className = "dashboard-card";

            const title = document.createElement("h3");
            title.textContent = notice.title;

            const description = document.createElement("p");
            description.textContent = notice.description;

            const admin = document.createElement("p");
            admin.textContent = "Published by: " + notice.admin_name;

            const date = document.createElement("p");
            date.textContent =
                "Published on: " +
                new Date(notice.created_at).toLocaleString();

            card.append(title, description, admin, date);
            noticeList.appendChild(card);
        });

    } catch (error) {
        console.error("Notice loading error:", error);
        noticeList.textContent = "Unable to connect to server.";
    }
}

// Admin: Publish New Notice
document.getElementById("notice-form").addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = document.getElementById("notice-title").value.trim();
    const description = document.getElementById("notice-description").value.trim();

    if (!title || !description) {
        alert("Please fill in all required fields.");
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
            alert(result.message);
            document.getElementById("notice-form").reset();
        } else {
            alert(result.message || "Notice publishing failed.");
        }

    } catch (error) {
        console.error("Notice publishing error:", error);
        alert("Server connection failed.");
    } finally {
        publishButton.disabled = false;
        publishButton.textContent = "Publish Notice →";
    }
});


// Load dashboard when page opens
loadDashboard();
// Load Lost & Found Items
// Load, Search and Filter Lost & Found Items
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
            list.innerHTML = `<p>${result.message || "Failed to load items."}</p>`;
            return;
        }

        list.innerHTML = "";

        const filteredItems = result.items.filter(item => {

            const matchesSearch =
                item.item_name.toLowerCase().includes(searchText) ||
                item.location.toLowerCase().includes(searchText);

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
            card.className = "complaint-card";

            const title = document.createElement("h3");
            title.textContent = item.item_name;

            const type = document.createElement("p");
            type.textContent = "Type: " + item.item_type;

            const description = document.createElement("p");
            description.textContent = item.description;

            const location = document.createElement("p");
            location.textContent = "Location: " + item.location;

            const date = document.createElement("p");
            const dateParts = String(item.reported_date).slice(0, 10).split("-");
            date.textContent = "Date: " +
                `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

            const student = document.createElement("p");
            student.textContent = "Reported by: " + item.student_name;

            const status = document.createElement("p");
            status.textContent = "Status: " + item.status;
            // Claim Button for Found Items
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

            alert(result.message);

        } catch (error) {
            console.error("Claim Error:", error);
            alert("Unable to connect to server.");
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
// Submit Lost & Found Report
document.getElementById("lost-found-form").addEventListener("submit", async function(event) {

    event.preventDefault();

    const itemType = document.getElementById("item-type").value;
    const itemName = document.getElementById("item-name").value.trim();
    const description = document.getElementById("item-description").value.trim();
    const location = document.getElementById("item-location").value.trim();
    const reportedDate = document.getElementById("reported-date").value;
    const image = document.getElementById("item-image").files[0];

    if (!itemType || !itemName || !description || !location || !reportedDate) {
        alert("Please fill in all required fields.");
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
            alert(result.message);

            document.getElementById("lost-found-form").reset();

            loadLostFoundItems();

        } else {
            alert(result.message || "Failed to submit report.");
        }

    } catch (error) {
        console.error("Lost & Found Submission Error:", error);
        alert("Server connection failed.");
    }
});
// Admin: Load All Lost & Found Items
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
            department.textContent =
                "Department: " + item.department;

            const location = document.createElement("p");
            location.textContent = "Location: " + item.location;

            const description = document.createElement("p");
            description.textContent =
                "Description: " + item.description;

            const date = document.createElement("p");
            date.textContent =
                "Reported Date: " + String(item.reported_date).split("T")[0];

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
updateButton.className = "primary-btn";
updateButton.textContent = "Update Status";

updateButton.addEventListener("click", async () => {
    try {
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

        alert(result.message || "Status update failed.");

        if (response.ok) {
            loadAdminLostFoundItems();
        }

    } catch (error) {
        console.error("Status update error:", error);
        alert("Unable to connect to server.");
    }
});
// Delete Lost & Found Item
const deleteButton = document.createElement("button");

deleteButton.textContent = "Delete Item";
deleteButton.style.backgroundColor = "#dc3545";
deleteButton.style.color = "white";
deleteButton.style.border = "none";
deleteButton.style.padding = "10px 16px";
deleteButton.style.borderRadius = "6px";
deleteButton.style.cursor = "pointer";

deleteButton.addEventListener("click", async () => {
    const confirmDelete = confirm(
        "Are you sure you want to delete this item?"
    );

    if (!confirmDelete) return;

    try {
        const response = await fetch(
            `/api/admin/lost-found/${item.id}`,
            {
                method: "DELETE",
                credentials: "same-origin"
            }
        );

        const result = await response.json();

        alert(result.message);

        if (response.ok) {
            loadAdminLostFoundItems();
        }

    } catch (error) {
        console.error("Delete item error:", error);
        alert("Unable to connect to server.");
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
// Admin: Load All Item Claim Requests
// Admin: Load and Manage Item Claim Requests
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
            department.textContent =
                "Department: " + claim.department;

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

            // Approve / Reject Buttons
            if (claim.status === "Pending") {

                const approveButton = document.createElement("button");
                approveButton.textContent = "Approve";
                approveButton.className = "primary-btn";

                approveButton.addEventListener("click", () => {
                    updateClaimStatus(claim.id, "Approved");
                });

                const rejectButton = document.createElement("button");
                rejectButton.textContent = "Reject";
                rejectButton.style.backgroundColor = "#dc3545";
                rejectButton.style.color = "white";
                rejectButton.style.border = "none";
                rejectButton.style.padding = "10px 16px";
                rejectButton.style.borderRadius = "6px";
                rejectButton.style.cursor = "pointer";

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


// Admin: Update Claim Status
async function updateClaimStatus(claimId, status) {
    const confirmed = confirm(
        "Are you sure you want to " + status + " this claim?"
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

        alert(result.message);

        if (response.ok) {
            loadAdminItemClaims();
        }

    } catch (error) {
        console.error("Update Claim Error:", error);
        alert("Unable to connect to server.");
    }
}
// Show My Claim Requests
async function showMyClaimsSection() {

    document.getElementById("my-claims-section").style.display = "block";

    document.getElementById("my-claims-section").scrollIntoView({
        behavior: "smooth"
    });

    await loadMyClaims();
}


// Load Student's Claim Requests
async function loadMyClaims() {

    const list = document.getElementById("my-claims-list");

    list.innerHTML = "<p>Loading your claim requests...</p>";

    try {

        const response = await fetch("/api/my-claims");

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        if (data.claims.length === 0) {
            list.innerHTML = "<p>You have not submitted any claim requests yet.</p>";
            return;
        }

        list.innerHTML = "";

        data.claims.forEach(claim => {

            const card = document.createElement("div");
            card.className = "dashboard-card";

            card.innerHTML = `
                <h3>${claim.item_name}</h3>
                <p>Item Type: ${claim.item_type}</p>
                <p>Claim Message: ${claim.claim_message}</p>
                <p>Status: <strong>${claim.status}</strong></p>
                <p>Submitted: ${new Date(claim.created_at).toLocaleDateString()}</p>
            `;

            list.appendChild(card);

        });

    } catch (error) {

        console.error("My Claims Error:", error);
        list.innerHTML = "<p>Unable to load your claim requests.</p>";

    }
}