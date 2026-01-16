/*********************************************************
  CONFIG
 *********************************************************/
const STRIKE_STORAGE_KEY = "strikesData";
const WARNING_STORAGE_KEY = "warningsData";

const STRIKE_EXPIRY_DAYS = 14;
const STRIKES_FOR_WARNING = 3;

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
function daysLeft(issueDateStr) {
    const issue = new Date(issueDateStr);
    const expiry = new Date(issue);
    expiry.setDate(expiry.getDate() + STRIKE_EXPIRY_DAYS);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Math.max(
        0,
        Math.ceil((expiry - today) / (1000 * 60 * 60 * 24))
    );
}

/*********************************************************
  CORE LOGIC
 *********************************************************/
function cleanupExpiredStrikes() {
    let strikes = getStrikes();
    strikes = strikes.filter(s => daysLeft(s.issueDate) > 0);
    saveStrikes(strikes);
}

function convertStrikesToWarning() {
    const strikes = getStrikes();
    const warnings = getWarnings();

    const countByEmployee = {};

    strikes.forEach(s => {
        if (daysLeft(s.issueDate) > 0) {
            countByEmployee[s.id] = (countByEmployee[s.id] || 0) + 1;
        }
    });

    Object.entries(countByEmployee).forEach(([id, count]) => {
        if (count >= STRIKES_FOR_WARNING) {
            const employeeStrikes = strikes.filter(s => s.id == id);

            // Remove 3 strikes
            const remainingStrikes = strikes.filter(s => s.id != id);
            saveStrikes(remainingStrikes);

            // Create warning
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
  ADD STRIKE
 *********************************************************/
function addStrike() {
    const name = document.getElementById("nameInput").value.trim();
    const id = Number(document.getElementById("idInput").value);
    const issueDate = document.getElementById("issueDateInput").value;
    const reason = document.getElementById("reasonInput").value.trim();

    if (!name || !id || !issueDate || !reason) {
        alert("Please fill all fields");
        return;
    }

    const strikes = getStrikes();

    strikes.push({ name, id, issueDate, reason });

    saveStrikes(strikes);
    cleanupExpiredStrikes();
    convertStrikesToWarning();
    closeModal();
    loadStrikes();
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
                <td colspan="6">Click "Add" to create a strike</td>
            </tr>`;
        return;
    }

    const uk = { day: "2-digit", month: "2-digit", year: "numeric" };

    strikes.forEach((s, index) => {
        const issue = new Date(s.issueDate);
        const expiry = new Date(issue);
        expiry.setDate(expiry.getDate() + STRIKE_EXPIRY_DAYS);
        const remaining = daysLeft(s.issueDate);

        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>${s.name} | ${s.id}</td>
            <td>${issue.toLocaleDateString("en-GB", uk)}</td>
            <td>${expiry.toLocaleDateString("en-GB", uk)}</td>
            <td>${s.reason}</td>
            <td class="center daysLeft">${remaining}</td>
            <td class="center">
                <span class="icon delete-icon" onclick="deleteStrike(${index})">🗑️</span>
            </td>
        `;

        table.appendChild(tr);

        if (remaining === 0) {
            flashAndExpire(tr.querySelector(".daysLeft"));
        }
    });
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
  MODAL CONTROLS
 *********************************************************/
function openModal() {
    document.getElementById("modalOverlay").style.display = "flex";
}

function closeModal() {
    document.getElementById("modalOverlay").style.display = "none";
    clearModal();
}

function clearModal() {
    nameInput.value = "";
    idInput.value = "";
    issueDateInput.value = "";
    reasonInput.value = "";
}

/*********************************************************
  FLASH EFFECT (SAME AS WARNINGS)
 *********************************************************/
function flashAndExpire(cell) {
    cell.classList.remove("flash-5");
    void cell.offsetWidth;
    cell.classList.add("flash-5");
}

/*********************************************************
  INIT
 *********************************************************/
window.addEventListener("DOMContentLoaded", loadStrikes);
