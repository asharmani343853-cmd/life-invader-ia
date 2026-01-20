/*********************************************************
  CONFIG
 *********************************************************/
const STRIKE_STORAGE_KEY = "strikesData";
const WARNING_STORAGE_KEY = "warningsData";

const STRIKE_EXPIRY_DAYS = 14;
const STRIKES_FOR_WARNING = 3;

const MAX_NAME_WIDTH = 28;
let editingStrikeIndex = null;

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
  STORAGE HELPERS
 *********************************************************/
function getStrikes() {
    return JSON.parse(localStorage.getItem(STRIKE_STORAGE_KEY) || "[]");
}

function saveStrikes(data) {
    localStorage.setItem(STRIKE_STORAGE_KEY, JSON.stringify(data));
}

function getWarnings() {
    return JSON.parse(localStorage.getItem(WARNING_STORAGE_KEY) || "[]");
}

function saveWarnings(data) {
    localStorage.setItem(WARNING_STORAGE_KEY, JSON.stringify(data));
}

/*********************************************************
  DATE HELPERS
 *********************************************************/
function calculateDaysLeft(issueDateStr) {
    const issue = new Date(issueDateStr);
    issue.setHours(0, 0, 0, 0);

    const expiry = new Date(issue);
    expiry.setDate(expiry.getDate() + 13); // <-- IMPORTANT

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diff = Math.round(
        (expiry - today) / (1000 * 60 * 60 * 24)
    );

    return Math.max(0, diff);
}

/*********************************************************
  CORE LOGIC
 *********************************************************/
function cleanupExpiredStrikes() {
    let strikes = getStrikes();
    strikes = strikes.filter(s => calculateDaysLeft(s.issueDate) > 0);
    saveStrikes(strikes);
}

function convertStrikesToWarning() {
    const strikes = getStrikes();
    const warnings = getWarnings();

    const countByEmployee = {};

    strikes.forEach(s => {
        if (calculateDaysLeft(s.issueDate) > 0) {
            countByEmployee[s.id] = (countByEmployee[s.id] || 0) + 1;
        }
    });

    Object.entries(countByEmployee).forEach(([id, count]) => {
        if (count >= STRIKES_FOR_WARNING) {
            const employeeStrikes = strikes.filter(s => s.id == id);

            // Remove all strikes for this employee
            const remainingStrikes = strikes.filter(s => s.id != id);
            saveStrikes(remainingStrikes);

            // Add warning
            warnings.push({
                name: employeeStrikes[0].name,
                id: Number(id),
                issueDate: new Date().toISOString().split("T")[0],
                reason: "Converted from 3 strikes",
                warningsLeft: 3
            });

            saveWarnings(warnings);
        }
    });
}

/*********************************************************
  MODAL CONTROLS
 *********************************************************/
function openStrikeModal(isEdit = false, index = null) {
    document.getElementById("modalOverlay").style.display = "flex";
    const title = document.querySelector(".modal h2");

    if (isEdit && index !== null) {
        editingStrikeIndex = index;
        title.textContent = "Edit Strike";

        const strike = getStrikes()[index];
        nameInput.value = strike.name;
        idInput.value = strike.id;
        issueDateInput.value = strike.issueDate;
        reasonInput.value = strike.reason;
    } else {
        editingStrikeIndex = null;
        title.textContent = "Add Strike";
        clearStrikeModal();
    }
}

function closeStrikeModal() {
    document.getElementById("modalOverlay").style.display = "none";
    editingStrikeIndex = null;
    clearStrikeModal();
}


function clearStrikeModal() {
    nameInput.value = "";
    idInput.value = "";
    issueDateInput.value = "";
    reasonInput.value = "";
}


/*********************************************************
  ADD STRIKE
 *********************************************************/
function addStrike() {
    const name = nameInput.value.trim();
    const id = Number(idInput.value);
    const issueDate = issueDateInput.value;
    const reason = reasonInput.value.trim();

    if (!name || !id || !issueDate || !reason) {
        alert("Please fill all fields");
        return;
    }

    let strikes = getStrikes();

    const record = { name, id, issueDate, reason };

    if (editingStrikeIndex !== null) {
        // ✏️ EDIT EXISTING STRIKE
        strikes[editingStrikeIndex] = record;
    } else {
        // ➕ ADD NEW STRIKE
        strikes.push(record);
    }

    saveStrikes(strikes);
    cleanupExpiredStrikes();
    convertStrikesToWarning();
    closeStrikeModal();
    loadStrikes();
}


/*********************************************************
  DELETE STRIKE
 *********************************************************/
function deleteStrike(index) {
    if (!confirm("Delete this strike?")) return;

    const strikes = getStrikes();
    strikes.splice(index, 1);
    saveStrikes(strikes);
    loadStrikes();
}

/*********************************************************
  FLASH EFFECT (MATCH WARNINGS)
 *********************************************************/
function flashAndExpire(cell) {
    cell.classList.remove("flash-5");
    void cell.offsetWidth;
    cell.classList.add("flash-5");
}

/*********************************************************
  RENDER TABLE
 *********************************************************/
function loadStrikes() {
    cleanupExpiredStrikes();
    convertStrikesToWarning();

    const table = document.getElementById("strikesTable");
    const strikes = getStrikes();
    table.innerHTML = "";

    if (!strikes.length) {
        table.innerHTML = `
            <tr class="empty-row">
                <td colspan="7">Click "Add" to create a strike</td>
            </tr>`;
        return;
    }

    const uk = { day: "2-digit", month: "2-digit", year: "numeric" };

    strikes.forEach((s, index) => {
        const issue = new Date(s.issueDate);
        const expiry = new Date(issue);
        expiry.setDate(expiry.getDate() + STRIKE_EXPIRY_DAYS);
        const remaining = calculateDaysLeft(s.issueDate);
        const tr = document.createElement("tr");
        const strikesLeft = calculateStrikesLeft(s.id);

        tr.innerHTML = `
            <td>${s.name} | ${s.id}</td>
            <td>${issue.toLocaleDateString("en-GB", uk)}</td>
            <td>${expiry.toLocaleDateString("en-GB", uk)}</td>
            <td class="center daysLeft">${remaining}</td>
            <td class="center strikesLeft">${strikesLeft}</td>
            <td>${s.reason}</td>
            <td class="center action-cell">
                <span class="icon edit-icon" onclick="openStrikeModal(true, ${index})">✏️</span>
                <span class="icon delete-icon" onclick="deleteStrike(${index})">🗑️</span>
            </td>
        `;



        table.appendChild(tr);

        if (remaining <= 3) {
            flashAndExpire(tr.querySelector(".daysLeft"));
        }

        if (strikesLeft === 1) {
            tr.querySelector(".strikesLeft").classList.add("flash-5");
        }

    });
}

function calculateStrikesLeft(employeeId) {
    const strikes = getStrikes();

    const activeStrikes = strikes.filter(s =>
        s.id === employeeId && calculateDaysLeft(s.issueDate) > 0
    ).length;

    return Math.max(0, STRIKES_FOR_WARNING - activeStrikes);
}


/*********************************************************
  RESET
 *********************************************************/
function resetStrikes() {
    if (!confirm("Delete all strikes?")) return;
    localStorage.removeItem(STRIKE_STORAGE_KEY);
    loadStrikes();
}

async function callStrikeData() {
    const { data, error } = await supabaseClient
        .from("strikes")
        .select("*");

    if (error) {
        alert("Failed to fetch strikes");
        console.error(error);
        return;
    }

    const strikes = data.map(s => ({
        name: s.name,
        id: Number(s.employee_id),
        issueDate: s.issue_date,
        reason: s.reason
    }));

    saveStrikes(strikes);
    loadStrikes();
}

async function updateStrikeDatabase() {
    const strikes = getStrikes();

    // 1️⃣ Clear DB
    const { error: deleteError } = await supabaseClient 
        .from("strikes")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000");

    if (deleteError) {
        alert("Failed to clear strikes DB");
        console.error(deleteError);
        return;
    }

    // 2️⃣ Insert current local strikes
    if (!strikes.length) {
        alert("Database updated (empty).");
        return;
    }

    const payload = strikes.map(s => ({
        name: s.name,
        employee_id: String(s.id),
        issue_date: s.issueDate,
        reason: s.reason
    }));

    const { error: insertError } = await supabaseClient 
        .from("strikes")
        .insert(payload);

    if (insertError) {
        alert("Failed to update strikes DB");
        console.error(insertError);
        return;
    }

    alert("Strikes database updated successfully.");
}


/*********************************************************
  DISCORD SUMMARY COPY (STRIKES)
 *********************************************************/
function copyStrikeSummary() {
    const rows = document.querySelectorAll("#strikesTable tr:not(.empty-row)");
    if (!rows.length) return alert("No strikes to copy.");

    const pad = (text, len) =>
        text.length > len ? text.slice(0, len - 1) + "…" : text.padEnd(len, " ");

    let output = "```\nStrikes Summary\n";
    output += "────────────────────────────────────────────────────────────────────────────\n";
    output +=
        pad("Name | ID", MAX_NAME_WIDTH) +
        pad("Issue Date", 13) +
        pad("Expiry Date", 14) +
        pad("Strikes Left", 15) +
        "Reason\n";
    output += "────────────────────────────────────────────────────────────────────────────\n";

    rows.forEach(row => {
        const c = row.children;

        output +=
            pad(c[0].textContent.trim(), MAX_NAME_WIDTH) +
            pad(c[1].textContent.trim(), 13) +
            pad(c[2].textContent.trim(), 14) +
            pad(c[4].textContent.trim(), 15) +
            c[5].textContent.trim() +
            "\n";
    });

    output += "────────────────────────────────────────────────────────────────────────────\n```";

    navigator.clipboard.writeText(output);
    alert("Strikes copied to clipboard. Paste into Discord.");
}


/*********************************************************
  INIT
 *********************************************************/
window.addEventListener("DOMContentLoaded", loadStrikes);
