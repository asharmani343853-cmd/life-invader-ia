const SUPABASE_URL = "https://eduigfggnendeecwiqre.supabase.co";
const SUPABASE_KEY = "sb_publishable_DXT4cSr_hKRGZ4Jg44idZg_RsqbS0Jn";
let supabaseClient = null;

if (window.supabase) {
    supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
    );
} else {
    console.warn("Supabase JS not loaded. DB disabled.");
}

/*********************************************************
  UPDATE DATABASE (LOCAL → SUPABASE)
 *********************************************************/
async function updateDatabase() {
    if (!supabaseClient) {
        alert("Database not available.");
        return;
    }

    const warnings = getStoredWarnings();
    if (!warnings.length) {
        alert("No local data to upload.");
        return;
    }

    if (!confirm("This will overwrite database warnings. Continue?")) return;

    try {
        /* 1️⃣ CLEAR TABLE */
        const { error: deleteError } = await supabaseClient
            .from("warnings")
            .delete()
            .gte("created_at", "1970-01-01");

        if (deleteError) throw deleteError;

        /* 2️⃣ PREPARE PAYLOAD */
        const payload = warnings.map(w => ({
            name: w.name,
            employee_id: String(w.id),
            issue_date: w.issueDate,
            reason: w.reason,
            warnings_left: w.warningsLeft
        }));

        /* 3️⃣ INSERT DATA */
        const { error: insertError } = await supabaseClient
            .from("warnings")
            .insert(payload);

        if (insertError) throw insertError;

        alert("Database successfully updated.");

    } catch (err) {
        console.error("DB UPDATE FAILED:", err);
        alert("Database update failed. Check console.");
    }
}

const STORAGE_KEY = "warningsData";
const MAX_WARNINGS = 3;
const MAX_NAME_WIDTH = 24;
let editingIndex = null;

/* ---------- STORAGE ---------- */
function getStoredWarnings() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveWarnings(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/* ---------- DATE HELPERS ---------- */
function calculateDaysLeft(issueDateStr) {
    const issueDate = new Date(issueDateStr);
    const expiry = new Date(issueDate);
    expiry.setDate(expiry.getDate() + 6);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Math.max(
        0,
        Math.ceil((expiry - today) / (1000 * 60 * 60 * 24))
    );
}

/* ---------- WARNING LOGIC ---------- */
function recalculateWarnings() {
    const warnings = getStoredWarnings();
    const activeCountById = {};

    // Count ACTIVE warnings per ID
    warnings.forEach(w => {
        const daysLeft = calculateDaysLeft(w.issueDate);
        if (daysLeft > 0) {
            activeCountById[w.id] = (activeCountById[w.id] || 0) + 1;
        }
    });

    // Assign remaining warnings
    warnings.forEach(w => {
        const active = activeCountById[w.id] || 0;
        w.warningsLeft = Math.max(0, MAX_WARNINGS - active);
    });

    saveWarnings(warnings);
}

/* ---------- MODAL ---------- */
function openModal(isEdit = false, index = null) {
    document.getElementById("modalOverlay").style.display = "flex";
    document.querySelector(".modal h2").textContent =
        isEdit ? "Edit Warning" : "Add Warning";

    if (isEdit && index !== null) {
        editingIndex = index;
        const warning = getStoredWarnings()[index];

        nameInput.value = warning.name;
        idInput.value = warning.id;
        issueDateInput.value = warning.issueDate;
        reasonInput.value = warning.reason;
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
    nameInput.value = "";
    idInput.value = "";
    issueDateInput.value = "";
    reasonInput.value = "";
}

/* ---------- ADD / EDIT ---------- */
function addWarning() {
    const name = nameInput.value.trim();
    const id = Number(idInput.value);
    const issueDate = issueDateInput.value;
    const reason = reasonInput.value.trim();

    if (!Number.isInteger(id) || id < 1 || id > 999999) {
        alert("ID must be a number between 1 and 999999.");
        return;
    }

    if (!name || !id || !issueDate || !reason) {
        alert("Please fill all fields");
        return;
    }

    const warnings = getStoredWarnings();

    /* 🔒 MAX ACTIVE WARNING CHECK */
    const activeWarningsForEmployee = warnings.filter(w =>
        w.id === id && calculateDaysLeft(w.issueDate) > 0
    );

    if (editingIndex === null && activeWarningsForEmployee.length >= MAX_WARNINGS) {
        alert("Employee already has 3 warnings. Please fire him.");
        return;
    }

    const record = {
        name,
        id,
        issueDate,
        reason,
        warningsLeft: MAX_WARNINGS
    };

    if (editingIndex !== null) {
        warnings[editingIndex] = record;
    } else {
        warnings.push(record);
    }

    saveWarnings(warnings);
    recalculateWarnings();
    closeModal();
    loadWarnings();
}


/* ---------- RENDER TABLE ---------- */
function loadWarnings() {
    const table = document.getElementById("warningsTable");
    const warnings = getStoredWarnings();
    table.innerHTML = "";

    if (!warnings.length) {
        table.innerHTML = `
            <tr class="empty-row">
                <td colspan="7">Click "Call Data" to get available data</td>
            </tr>`;
        return;
    }

    const uk = { day: "2-digit", month: "2-digit", year: "numeric" };

    warnings.forEach((w, index) => {
        const issueDate = new Date(w.issueDate);
        const expiry = new Date(issueDate);
        expiry.setDate(expiry.getDate() + 6);
        const daysLeft = calculateDaysLeft(w.issueDate);

        const tr = document.createElement("tr");
        tr.dataset.index = index;

        tr.innerHTML = `
            <td>${w.name} | ${w.id}</td>
            <td>${issueDate.toLocaleDateString("en-GB", uk)}</td>
            <td>${expiry.toLocaleDateString("en-GB", uk)}</td>
            <td>${w.reason}</td>
            <td class="daysLeft center">${daysLeft}</td>
            <td class="warningsLeft center">${w.warningsLeft}</td>
            <td class="center">
                <span class="icon edit-icon" onclick="openModal(true, ${index})">✏️</span>
                <span class="icon delete-icon" onclick="deleteRow(${index})">🗑️</span>
            </td>
        `;

        table.appendChild(tr);

        const daysCell = tr.querySelector(".daysLeft");
        const warningsCell = tr.querySelector(".warningsLeft");
        const nameCell = tr.children[0];

        /* 🔥 SAME FLASH LOGIC EVERYWHERE */
        if (daysLeft === 0) {
            flashAndExpire(daysCell);
        }

        if (w.warningsLeft === 0) {
            flashAndExpire(warningsCell);

            nameCell.classList.add("name-fired");
            flashAndExpire(nameCell);
        }
    });
}



/* ---------- DELETE ---------- */
function deleteRow(index) {
    if (!confirm("Delete this warning?")) return;

    const warnings = getStoredWarnings();
    warnings.splice(index, 1);
    saveWarnings(warnings);
    recalculateWarnings();
    loadWarnings();
}

/* ---------- RESET ---------- */
function resetTable() {
    if (!confirm("Delete all warnings?")) return;
    localStorage.removeItem(STORAGE_KEY);
    loadWarnings();
}

function flashAndExpire(cell) {
    cell.classList.remove("flash-5", "expired");
    void cell.offsetWidth; // force reflow
    cell.classList.add("flash-5");

    setTimeout(() => {
        cell.classList.add("expired");
    }, 3000); // 0.6s × 5 flashes
}


async function updateDatabase() {
    if (!supabaseClient) return alert("Database not available.");

    const warnings = getStoredWarnings();
    if (!warnings.length) return alert("No local data.");

    if (!confirm("This will replace ALL database warnings. Continue?")) return;

    try {
        // 1️⃣ DELETE EVERYTHING
        const { error: delErr } = await supabaseClient
            .from("warnings")
            .delete()
            .gt("created_at", "1970-01-01");

        if (delErr) throw delErr;

        // 2️⃣ INSERT NEW DATA
        const payload = warnings.map(w => ({
            name: w.name,
            employee_id: String(w.id),
            issue_date: w.issueDate,
            reason: w.reason,
            warnings_left: w.warningsLeft
        }));

        const { error: insErr } = await supabaseClient
            .from("warnings")
            .insert(payload);

        if (insErr) throw insErr;

        alert("Database successfully replaced.");

    } catch (err) {
        console.error(err);
        alert("Update failed. Check console.");
    }
}



async function callData() {
    if (!supabaseClient) {
        alert("Database not available.");
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from("warnings")
            .select("*")
            .order("created_at", { ascending: true });

        if (error) throw error;

        if (!data.length) {
            alert("Database is empty.");
            return;
        }

        // Convert DB → Local format
        const localWarnings = data.map(row => ({
            name: row.name,
            id: Number(row.employee_id),
            issueDate: row.issue_date,
            reason: row.reason,
            warningsLeft: row.warnings_left // temp, recalculated next
        }));

        // Save to local storage
        saveWarnings(localWarnings);

        // Recalculate expiry + days left + warnings left
        recalculateWarnings();

        // Render UI
        loadWarnings();

        alert("Data loaded from database.");

    } catch (err) {
        console.error("CALL DATA FAILED:", err);
        alert("Failed to load data from database.");
    }
}


/*********************************************************
  DISCORD SUMMARY COPY
 *********************************************************/
function copySummary() {
    const rows = document.querySelectorAll("#warningsTable tr:not(.empty-row)");
    if (!rows.length) return alert("No warnings to copy.");

    const pad = (text, len) =>
        text.length > len ? text.slice(0, len - 1) + "…" : text.padEnd(len, " ");

    let output = "```\nWarnings Summary\n";
    output += "────────────────────────────────────────────────────────────────────────────\n";
    output +=
        pad("Name | ID", MAX_NAME_WIDTH) +
        pad("Issue Date", 13) +
        pad("Expiry Date", 14) +
        pad("Warnings Left", 16) +
        "Reason\n";
    output += "────────────────────────────────────────────────────────────────────────────\n";

    rows.forEach(row => {
        const c = row.children;
        output +=
            pad(c[0].textContent.trim(), MAX_NAME_WIDTH) +
            pad(c[1].textContent.trim(), 13) +
            pad(c[2].textContent.trim(), 14) +
            pad(c[5].textContent.trim(), 16) +
            c[3].textContent.trim() +
            "\n";
    });

    output += "────────────────────────────────────────────────────────────────────────────\n```";

    navigator.clipboard.writeText(output);
    alert("Warnings copied to clipboard. Paste into Discord.");
}


/* ---------- INIT ---------- */
window.addEventListener("DOMContentLoaded", () => {
    recalculateWarnings();
    loadWarnings();
});
