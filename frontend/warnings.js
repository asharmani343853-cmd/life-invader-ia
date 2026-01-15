const STORAGE_KEY = "warningsData";
let editingIndex = null;

/* ---------- STORAGE ---------- */
function getStoredWarnings() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveWarnings(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/* ---------- MODAL ---------- */
function openModal(isEdit = false, index = null) {
    const modal = document.getElementById("modalOverlay");
    modal.style.display = "flex";

    document.querySelector(".modal h2").textContent = isEdit ? "Edit Warning" : "Add Warning";

    if (isEdit && index !== null) {
        editingIndex = index;
        const warning = getStoredWarnings()[index];

        document.getElementById("nameInput").value = warning.name;
        document.getElementById("idInput").value = warning.id;
        document.getElementById("issueDateInput").value = warning.issueDate;
        document.getElementById("reasonInput").value = warning.reason;
    } else {
        editingIndex = null;
        clearModal();
    }
}

function closeModal() {
    document.getElementById("modalOverlay").style.display = "none";
    editingIndex = null;
    clearModal();
}

function clearModal() {
    document.getElementById("nameInput").value = "";
    document.getElementById("idInput").value = "";
    document.getElementById("issueDateInput").value = "";
    document.getElementById("reasonInput").value = "";
}

/* ---------- ADD / EDIT ---------- */
function addWarning() {
    const name = document.getElementById("nameInput").value.trim();
    const id = document.getElementById("idInput").value.trim();
    const issueDate = document.getElementById("issueDateInput").value;
    const reason = document.getElementById("reasonInput").value.trim();

    if (!name || !id || !issueDate || !reason) {
        alert("Please fill all fields");
        return;
    }

    const warnings = getStoredWarnings();
    const record = { name, id, issueDate, reason };

    if (editingIndex !== null) {
        warnings[editingIndex] = record; // edit
    } else {
        warnings.push(record); // add
    }

    saveWarnings(warnings);
    closeModal();
    loadWarnings();
}

/* ---------- RENDER TABLE ---------- */
function loadWarnings() {
    const table = document.getElementById("warningsTable");
    const warnings = getStoredWarnings();
    table.innerHTML = "";

    if (!warnings.length) {
        table.innerHTML = `<tr class="empty-row"><td colspan="7">Click "Add" to create a warning</td></tr>`;
        return;
    }

    const today = new Date();
    const ukOptions = { day: "2-digit", month: "2-digit", year: "numeric" };

    warnings.forEach((w, index) => {
        const issueDate = new Date(w.issueDate);
        const expiry = new Date(issueDate);
        expiry.setDate(expiry.getDate() + 6);
        const daysLeft = Math.max(0, Math.ceil((expiry - today) / (1000 * 60 * 60 * 24)));

        const tr = document.createElement("tr");
        tr.dataset.index = index;

        tr.innerHTML = `
            <td>${w.name} | ${w.id}</td>
            <td>${issueDate.toLocaleDateString("en-GB", ukOptions)}</td>
            <td>${expiry.toLocaleDateString("en-GB", ukOptions)}</td>
            <td>${w.reason}</td>
            <td class="daysLeft center">${daysLeft}</td>
            <td class="center">—</td>
            <td class="center">c
                <span class="icon edit-icon" onclick="openModal(true, ${index})">✏️</span>
                <span class="icon delete-icon" onclick="deleteRow(${index})">🗑️</span>
            </td>
        `;
        table.appendChild(tr);
    });
}

/* ---------- DELETE ---------- */
function deleteRow(index) {
    if (!confirm("Delete this warning?")) return;

    const warnings = getStoredWarnings();
    warnings.splice(index, 1);
    saveWarnings(warnings);
    loadWarnings();
}

/* ---------- RESET ---------- */
function resetTable() {
    if (!confirm("Delete all warnings?")) return;
    localStorage.removeItem(STORAGE_KEY);
    loadWarnings();
}

/* ---------- INIT ---------- */
window.addEventListener("DOMContentLoaded", loadWarnings);
