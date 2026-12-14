
/* ==================================================
   COG GLOBAL COMMUNITY MISSION INC.
   CHURCH MEMBERSHIP DATABASE
   SUPABASE CONNECTED SCRIPT.JS
================================================== */

/* SUPABASE CONNECTION */
const SUPABASE_URL = "https://tbtarrrqrdmlmcehhmth.supabase.co";
const SUPABASE_KEY = "sb_publishable_4X4swIY-tkbKqSwhQiWTuQ_PEPE8jZE";

const supabaseClient = window["supabase"].createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

/* SETTINGS */
const RECORDS_PASSWORD = "COG2026";
const ADMIN_USERNAME = "cogadmin";

const LAST_PAGE_KEY = "cogLastActivePage";
const STORAGE_KEY = "cogChurchMembers";
const PASTOR_KEY = "cogChurchPastors";

let currentRole = null;
let currentUser = null;
let currentProfile = null;
let recordsUnlocked = false;
let editingId = null;

let selectedRecordCategory = "";
let selectedExportCategory = "";

let membersCache = [];
let pastorsCache = {};
let accountsCache = [];

let dataLoading = false;

/* ==================================================
   CHURCH DATA
================================================== */

const churchData = {
    "Region 1": {
        "District 1": [],
        "District 2": [],
        "District 3": [],
        "District 4": [],
        "District 5": [],
        "District 6": []
    },

    "Region 2": {
        "District 1": ["Lawaan", "Ricoro", "Samay", "Camiguin"],
        "District 2": [
            "Minalwang", "San Juan", "Impadiding",
            "Malunsagay", "Mandalawat", "Kalhaan",
            "Pinagawa", "Paganahan"
        ],
        "District 3": [
            "Barangay 18-A", "Kamanikan",
            "Cagtinae Surigao", "Claveria"
        ],
        "District 4": [
            "Kalipay", "Sangalan", "Natingub",
            "Eureka", "Kalagonoy", "Civoleg"
        ],
        "District 5": ["Santa Ana, Nasipit", "Tibon-tibon"]
    },

    "Region 3": {
        "District 1": [],
        "District 2": [],
        "District 3": [],
        "District 4": [],
        "District 5": [],
        "District 6": []
    },

    "Region 4": {
        "District 1": [],
        "District 2": [],
        "District 3": [],
        "District 4": [],
        "District 5": []
    },

    "Region 5": {
        "District 1": [],
        "District 2": []
    },

    "Region 6": {
        "District 1": ["Bobongon, Santo Tomas","Tibal og , Santo Tomas"],
        "District 2": [],
        "District 3": [],
        "District 4": [],
        "District 5": []
    }
};

/* ==================================================
   HELPERS
================================================== */

function showMessage(elementId, message, color = "#c62828") {
    const element = document.getElementById(elementId);

    if (!element) return;

    element.style.display = "block";
    element.style.color = color;
    element.textContent = message;
}

function hideMessage(elementId) {
    const element = document.getElementById(elementId);

    if (element) {
        element.style.display = "none";
    }
}

function getMembers() {
    return membersCache;
}

function getPastors() {
    return pastorsCache;
}

function getAccounts() {
    return accountsCache;
}

function getChurchKey(region, district, church) {
    return `${region}|${district}|${church}`;
}

function toMember(row) {
    return {
        id: row.id,
        region: row.region || "",
        district: row.district || "",
        church: row.church || "",
        pastor: row.pastor || "",
        category: row.category || "",
        lastName: row.last_name || "",
        firstName: row.first_name || "",
        middleName: row.middle_name || "",
        age: row.age ?? "",
        birthday: row.birthday || "",
        contact: row.contact || "",
        address: row.address || ""
    };
}

function toDatabaseMember(member) {
    return {
        region: member.region,
        district: member.district,
        church: member.church,
        pastor: member.pastor || "",
        category: member.category,
        last_name: member.lastName,
        first_name: member.firstName,
        middle_name: member.middleName,
        age: member.age === "" ? null : Number(member.age),
        birthday: member.birthday || null,
        contact: member.contact,
        address: member.address
    };
}

/* BIRTHDAY FORMAT */
function birthdayToISO(value) {
    if (!value) return null;

    const text = String(value).trim();

    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        return text;
    }

    const parts = text.split("/");

    if (parts.length === 3) {
        const month = parts[0].padStart(2, "0");
        const day = parts[1].padStart(2, "0");
        const year = parts[2];

        if (
            month.length === 2 &&
            day.length === 2 &&
            year.length === 4
        ) {
            const date = new Date(
                Number(year),
                Number(month) - 1,
                Number(day)
            );

            if (
                date.getFullYear() === Number(year) &&
                date.getMonth() === Number(month) - 1 &&
                date.getDate() === Number(day)
            ) {
                return `${year}-${month}-${day}`;
            }
        }
    }

    return text;
}

function birthdayForDisplay(value) {
    if (!value) return "";

    const parts = String(value).split("-");

    if (parts.length === 3) {
        return `${parts[1]}/${parts[2]}/${parts[0]}`;
    }

    return value;
}

/* AUTOMATIC BIRTHDAY SLASH */
const birthdayInput = document.getElementById("birthday");

if (birthdayInput) {
    birthdayInput.addEventListener("input", function(event) {
        const input = event.target;

        const oldPosition = input.selectionStart;
        const oldValue = input.value;

        let digits = oldValue.replace(/\D/g, "").slice(0, 8);

        let formatted = "";

        if (digits.length > 4) {
            formatted =
                digits.slice(0, 2) + "/" +
                digits.slice(2, 4) + "/" +
                digits.slice(4);
        } else if (digits.length > 2) {
            formatted =
                digits.slice(0, 2) + "/" +
                digits.slice(2);
        } else {
            formatted = digits;
        }

        input.value = formatted;

        const newPosition = Math.min(
            formatted.length,
            oldPosition + (formatted.length - oldValue.length)
        );

        input.setSelectionRange(
            Math.max(0, newPosition),
            Math.max(0, newPosition)
        );
    });
}

/* ROLE BUTTONS */
function setRoleButtons() {
    const isAdmin = currentRole === "admin";

    const registrationButton = document.getElementById("registrationRecordsButton");
    const homeRecordsButton = document.getElementById("homeRecordsButton");
    const homePrintCSVButton = document.getElementById("homePrintCSVButton");
    const manageAccountsButton = document.getElementById("manageAccountsButton");
    const pastorInput = document.getElementById("regPastor");

    if (registrationButton) {
        registrationButton.style.display = isAdmin ? "inline-block" : "none";
    }

    if (homeRecordsButton) {
        homeRecordsButton.style.display = isAdmin ? "block" : "none";
    }

    if (homePrintCSVButton) {
        homePrintCSVButton.style.display = isAdmin ? "block" : "none";
    }

    if (manageAccountsButton) {
        manageAccountsButton.style.display = isAdmin ? "block" : "none";
    }

    /* ADMIN AND MEMBERS CAN TYPE PASTOR NAME */
    if (pastorInput) {
        pastorInput.readOnly = false;
        pastorInput.disabled = false;
    }
}

/* ==================================================
   LOAD SUPABASE DATA
================================================== */

async function loadMembers() {
    const { data, error } = await supabaseClient
        .from("members")
        .select("*")
        .order("id", { ascending: true });

    if (error) throw error;

    membersCache = (data || []).map(toMember);
}

async function loadPastors() {
    const { data, error } = await supabaseClient
        .from("pastors")
        .select("*");

    if (error) throw error;

    pastorsCache = {};

    (data || []).forEach(row => {
        const key = getChurchKey(
            row.region,
            row.district,
            row.church
        );

        pastorsCache[key] = row.pastor_name || "";
    });
}

async function refreshDatabase() {
    dataLoading = true;

    try {
        await Promise.all([
            loadMembers(),
            loadPastors()
        ]);

        dataLoading = false;
        return true;

    } catch (error) {
        dataLoading = false;

        console.error("Database loading error:", error);

        alert(
            "Unable to load database records.\n\n" +
            error.message
        );

        return false;
    }
}

/* ==================================================
   PROFILE / AUTHENTICATION
================================================== */

async function loadCurrentProfile(user) {
    const { data, error } = await supabaseClient
        .from("profiles")
        .select("user_id, username, full_name, role")
        .eq("user_id", user.id)
        .single();

    if (error) throw error;

    currentProfile = data;
    currentUser = user;
    currentRole = data.role;

    if (currentRole !== "admin" && currentRole !== "member") {
        throw new Error("Your account does not have a valid role.");
    }
}

async function loginUser(username, password) {
    const cleanUsername = username.trim().toLowerCase();

    let email;

    if (cleanUsername === ADMIN_USERNAME) {
        email = "admin@gmail.com";
    } else {
        email = `${cleanUsername}@members.cog.invalid`;
    }

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
    });

    if (error) throw error;

    await loadCurrentProfile(data.user);

    await refreshDatabase();

    setRoleButtons();

    recordsUnlocked = currentRole === "admin";

    document.getElementById("loginForm").reset();
    hideMessage("loginError");

    if (currentRole === "admin") {
        showPage("homePage");
    } else {
        showPage("registerPage");
    }
}

async function logout() {
    try {
        await supabaseClient.auth.signOut();
    } catch (error) {
        console.error(error);
    }

    currentRole = null;
    currentUser = null;
    currentProfile = null;
    recordsUnlocked = false;
    editingId = null;

    membersCache = [];
    pastorsCache = {};
    accountsCache = [];

    localStorage.removeItem(LAST_PAGE_KEY);

    document.getElementById("memberForm").reset();
    document.getElementById("loginForm").reset();

    hideMessage("loginError");

    document.getElementById("submitButton").textContent =
        "Register Member";

    setRoleButtons();

    resetRegistrationDropdowns();
    resetRecordsDropdowns();
    resetExportDropdowns();

    showPage("loginPage", { replaceHistory: true });
}

/* ==================================================
   PAGE NAVIGATION
================================================== */

function showPage(pageId, options = {}) {
    const validPages = [
        "loginPage",
        "createAccountPage",
        "homePage",
        "registerPage",
        "recordsPage",
        "printCsvPage",
        "manageAccountsPage"
    ];

    if (!validPages.includes(pageId)) {
        pageId = "loginPage";
    }

    if (
        !currentRole &&
        pageId !== "loginPage" &&
        pageId !== "createAccountPage"
    ) {
        pageId = "loginPage";
    }

    if (
        ["recordsPage", "printCsvPage", "manageAccountsPage"].includes(pageId) &&
        currentRole !== "admin"
    ) {
        if (!options.fromHistory) {
            alert("Access denied. Administrator access only.");
        }

        pageId = currentRole ? "homePage" : "loginPage";
    }

    if (currentRole && pageId !== "loginPage") {
        localStorage.setItem(LAST_PAGE_KEY, pageId);
    }

    const currentPage = document.querySelector(".page.active");
    const currentPageId = currentPage ? currentPage.id : "";

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    const targetPage = document.getElementById(pageId);

    if (!targetPage) {
        document.getElementById("loginPage").classList.add("active");
        return;
    }

    targetPage.classList.add("active");

    if (options.replaceHistory) {
        history.replaceState({ pageId }, "", location.href);
    } else if (!options.fromHistory && currentPageId !== pageId) {
        history.pushState({ pageId }, "", location.href);
    }

    if (pageId === "recordsPage") {
        displaySelectedChurch();
    }

    if (pageId === "printCsvPage") {
        displayPrintCsvRecords();
    }

    if (pageId === "manageAccountsPage") {
        displayMemberAccounts();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("popstate", event => {
    const pageId = event.state?.pageId || "loginPage";

    if (
        currentRole &&
        ["loginPage", "createAccountPage"].includes(pageId)
    ) {
        showPage("homePage", { replaceHistory: true });
        return;
    }

    showPage(pageId, { fromHistory: true });
});

/* ==================================================
   LOGIN FORM
================================================== */

document.getElementById("loginForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("loginUsername").value;
    const password = document.getElementById("loginPassword").value;

    const button = this.querySelector('button[type="submit"]');

    if (button) button.disabled = true;

    try {
        await loginUser(username, password);

    } catch (error) {
        console.error("Login error:", error);

        showMessage(
            "loginError",
            error.message || "Invalid username or password."
        );

    } finally {
        if (button) button.disabled = false;
    }
});

/* ==================================================
   PUBLIC MEMBER SIGN-UP
================================================== */

document.getElementById("createAccountForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const fullName = document.getElementById("newFullName").value.trim();
    const username = document.getElementById("newUsername").value.trim().toLowerCase();
    const password = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    const message = document.getElementById("createAccountMessage");

    message.style.display = "block";

    if (!/^[a-z0-9._-]{4,30}$/.test(username)) {
        showMessage(
            "createAccountMessage",
            "Username must be 4–30 characters. Use letters, numbers, dots, underscores, or hyphens."
        );
        return;
    }

    if (password.length < 6) {
        showMessage(
            "createAccountMessage",
            "Password must be at least 6 characters long."
        );
        return;
    }

    if (password !== confirmPassword) {
        showMessage(
            "createAccountMessage",
            "Passwords do not match."
        );
        return;
    }

    try {
        const email = `${username}@members.cog.invalid`;

        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName,
                    username,
                    role: "member"
                }
            }
        });

        if (error) throw error;

        if (data.user && data.session) {
            await supabaseClient.auth.signOut();
        }

        this.reset();

        showMessage(
            "createAccountMessage",
            "Account created successfully! You can now log in.",
            "#087443"
        );

    } catch (error) {
        console.error("Sign-up error:", error);

        showMessage(
            "createAccountMessage",
            error.message || "Unable to create account."
        );
    }
});


/* ==================================================
   ADMIN ACCOUNT MANAGEMENT FUNCTION
================================================== */

async function callAccountFunction(action, details = {}) {
    try {
        // Get the current authenticated session
        let { data: sessionData, error: sessionError } =
            await supabaseClient.auth.getSession();

        if (sessionError) throw sessionError;

        let session = sessionData.session;

        if (!session) {
            throw new Error(
                "No active login session. Please log in again."
            );
        }

        // Refresh the session if necessary
        const { data: refreshedData, error: refreshError } =
            await supabaseClient.auth.refreshSession();

        if (!refreshError && refreshedData.session) {
            session = refreshedData.session;
        }

        if (!session.access_token) {
            throw new Error(
                "Unable to get login access token. Please log in again."
            );
        }

        // Verify the current user
        const { data: userData, error: userError } =
            await supabaseClient.auth.getUser(session.access_token);

        if (userError) throw userError;

        if (!userData.user) {
            throw new Error("Unable to verify your admin account.");
        }

        if (userData.user.id !== currentUser?.id) {
            throw new Error(
                "Your login session changed. Please log in again."
            );
        }

        // Call the Edge Function with explicit Authorization
        const { data, error } =
            await supabaseClient.functions.invoke(
                "cog-user-management",
                {
                    body: {
                        action,
                        ...details
                    },
                    headers: {
                        Authorization: `Bearer ${session.access_token}`
                    }
                }
            );

        if (error) {
            let message = error.message;

            if (error.context) {
                try {
                    const response = await error.context.json();
                    message = response.error || message;
                } catch (_) {}
            }

            throw new Error(message);
        }

        if (data?.error) {
            throw new Error(data.error);
        }

        return data;

    } catch (error) {
        console.error("Account function error:", error);
        throw error;
    }
}


/* ==================================================
   SHOW / HIDE PASSWORD
================================================== */

function toggleFieldPassword(inputId, buttonId) {
    const input = document.getElementById(inputId);
    const button = document.getElementById(buttonId);

    const show = input.type === "password";

    input.type = show ? "text" : "password";

    button.setAttribute(
        "aria-label",
        show ? "Hide password" : "Show password"
    );

    button.setAttribute(
        "title",
        show ? "Hide password" : "Show password"
    );
}

/* ==================================================
   PASSWORD MODAL
================================================== */

function openPasswordModal() {
    if (currentRole !== "admin") {
        alert("Administrator access only.");
        return;
    }

    const overlay = document.getElementById("passwordOverlay");
    const passwordInput = document.getElementById("recordsPassword");

    overlay.classList.add("show");

    passwordInput.value = "";
    passwordInput.type = "password";

    setPasswordEye(false);
    hideMessage("passwordError");

    setTimeout(() => passwordInput.focus(), 100);
}

function closePasswordModal() {
    document.getElementById("passwordOverlay").classList.remove("show");
    document.getElementById("recordsPassword").value = "";
}

function togglePasswordVisibility() {
    const input = document.getElementById("recordsPassword");
    const isVisible = input.type === "text";

    input.type = isVisible ? "password" : "text";
    setPasswordEye(!isVisible);
}

function setPasswordEye(isVisible) {
    const icon = document.getElementById("passwordEyeIcon");
    const toggle = document.getElementById("togglePassword");

    if (!icon || !toggle) return;

    if (isVisible) {
        icon.innerHTML = `
            <path d="M3 3l18 18"/>
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/>
            <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7"/>
        `;

        toggle.setAttribute("aria-label", "Hide password");
    } else {
        icon.innerHTML = `
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>
            <circle cx="12" cy="12" r="3"/>
        `;

        toggle.setAttribute("aria-label", "Show password");
    }
}

document.getElementById("passwordForm").addEventListener("submit", function(event) {
    event.preventDefault();

    if (document.getElementById("recordsPassword").value === RECORDS_PASSWORD) {
        recordsUnlocked = true;
        closePasswordModal();
        showPage("recordsPage");
    } else {
        showMessage("passwordError", "Incorrect password.");
        document.getElementById("recordsPassword").select();
    }
});

document.getElementById("passwordOverlay").addEventListener("click", function(event) {
    if (event.target === this) closePasswordModal();
});

/* ==================================================
   DROPDOWN FUNCTIONS
================================================== */

function populateDropdown(selectId, items, placeholder) {
    const select = document.getElementById(selectId);

    select.innerHTML = "";

    const defaultOption = document.createElement("option");

    defaultOption.value = "";
    defaultOption.textContent = placeholder;
    defaultOption.disabled = true;
    defaultOption.selected = true;
    defaultOption.hidden = true;

    select.appendChild(defaultOption);

    [...new Set(items.map(item => String(item).trim()).filter(Boolean))]
        .forEach(item => {
            const option = document.createElement("option");

            option.value = item;
            option.textContent = item;

            select.appendChild(option);
        });

    select.disabled = false;
}

function resetRegistrationDropdowns() {
    document.getElementById("regRegion").value = "";

    populateDropdown("regDistrict", [], "Select District");
    populateDropdown("regChurch", [], "Select Church");

    document.getElementById("regPastor").value = "";
}

function resetRecordsDropdowns() {
    document.getElementById("recRegion").value = "";

    populateDropdown("recDistrict", [], "Select District");
    populateDropdown("recChurch", [], "Select Church");

    selectedRecordCategory = "";

    document.querySelectorAll(".category-button:not(.export-category-button)")
        .forEach(button => button.classList.remove("active"));

    document.getElementById("memberSearchInput").value = "";
    document.getElementById("memberSearch").classList.remove("visible");

    displaySelectedChurch();
}

function resetExportDropdowns() {
    document.getElementById("exportRegion").value = "";

    populateDropdown("exportDistrict", [], "Select District");
    populateDropdown("exportChurch", [], "Select Church");

    selectedExportCategory = "";

    document.querySelectorAll(".export-category-button")
        .forEach(button => button.classList.remove("active"));

    document.getElementById("exportSearchInput").value = "";
    document.getElementById("exportMemberSearch").classList.remove("visible");

    displayPrintCsvRecords();
}

function loadDistricts(region, districtSelectId, churchSelectId) {
    const districts = Object.keys(churchData[region] || {});

    populateDropdown(districtSelectId, districts, "Select District");
    populateDropdown(churchSelectId, [], "Select Church");
}

function loadChurches(region, district, churchSelectId) {
    const churches = churchData[region]?.[district] || [];

    populateDropdown(
        churchSelectId,
        churches,
        churches.length ? "Select Church" : "No churches available"
    );
}

/* ==================================================
   REGISTRATION DROPDOWNS
================================================== */

document.getElementById("regRegion").addEventListener("change", function() {
    loadDistricts(this.value, "regDistrict", "regChurch");
    updateRegistrationPastor();
});

document.getElementById("regDistrict").addEventListener("change", function() {
    loadChurches(
        document.getElementById("regRegion").value,
        this.value,
        "regChurch"
    );

    updateRegistrationPastor();
});

document.getElementById("regChurch").addEventListener("change", updateRegistrationPastor);

/* ==================================================
   RECORDS DROPDOWNS
================================================== */

document.getElementById("recRegion").addEventListener("change", function() {
    loadDistricts(this.value, "recDistrict", "recChurch");
    displaySelectedChurch();
});

document.getElementById("recDistrict").addEventListener("change", function() {
    loadChurches(
        document.getElementById("recRegion").value,
        this.value,
        "recChurch"
    );

    displaySelectedChurch();
});

document.getElementById("recChurch").addEventListener("change", displaySelectedChurch);

document.querySelectorAll(".category-button:not(.export-category-button)")
    .forEach(button => {
        button.addEventListener("click", function() {
            document.querySelectorAll(".category-button:not(.export-category-button)")
                .forEach(item => item.classList.remove("active"));

            this.classList.add("active");

            selectedRecordCategory = this.dataset.category;

            document.getElementById("memberSearch").classList.add("visible");

            displaySelectedChurch();
        });
    });

document.getElementById("memberSearchInput").addEventListener("input", displaySelectedChurch);

/* ==================================================
   EXPORT DROPDOWNS
================================================== */

document.getElementById("exportRegion").addEventListener("change", function() {
    loadDistricts(this.value, "exportDistrict", "exportChurch");
    displayPrintCsvRecords();
});

document.getElementById("exportDistrict").addEventListener("change", function() {
    loadChurches(
        document.getElementById("exportRegion").value,
        this.value,
        "exportChurch"
    );

    displayPrintCsvRecords();
});

document.getElementById("exportChurch").addEventListener("change", displayPrintCsvRecords);

document.querySelectorAll(".export-category-button").forEach(button => {
    button.addEventListener("click", function() {
        document.querySelectorAll(".export-category-button")
            .forEach(item => item.classList.remove("active"));

        this.classList.add("active");

        selectedExportCategory = this.dataset.category;

        document.getElementById("exportMemberSearch").classList.add("visible");

        displayPrintCsvRecords();
    });
});

document.getElementById("exportSearchInput").addEventListener("input", displayPrintCsvRecords);

/* ==================================================
   PASTOR INFORMATION
================================================== */

function updateRegistrationPastor() {
    const region = document.getElementById("regRegion").value;
    const district = document.getElementById("regDistrict").value;
    const church = document.getElementById("regChurch").value;

    const pastorInput = document.getElementById("regPastor");

    if (!pastorInput) return;

    if (region && district && church) {
        const key = getChurchKey(region, district, church);

        const existingMemberPastor = getMembers().find(member =>
            member.region === region &&
            member.district === district &&
            member.church === church &&
            member.pastor
        )?.pastor || "";

        pastorInput.value =
            getPastors()[key] ||
            existingMemberPastor ||
            "";

    } else {
        pastorInput.value = "";
    }

    pastorInput.readOnly = false;
    pastorInput.disabled = false;
}

async function savePastor(region, district, church, pastorName) {
    const existing = await supabaseClient
        .from("pastors")
        .select("*")
        .eq("region", region)
        .eq("district", district)
        .eq("church", church)
        .limit(1);

    if (existing.error) throw existing.error;

    if (existing.data && existing.data.length > 0) {
        let query = supabaseClient
            .from("pastors")
            .update({ pastor_name: pastorName });

        if (existing.data[0].id !== undefined) {
            query = query.eq("id", existing.data[0].id);
        } else {
            query = query
                .eq("region", region)
                .eq("district", district)
                .eq("church", church);
        }

        const { error } = await query;

        if (error) throw error;

    } else {
        const { error } = await supabaseClient
            .from("pastors")
            .insert({
                region,
                district,
                church,
                pastor_name: pastorName
            });

        if (error) throw error;
    }

    const key = getChurchKey(region, district, church);
    pastorsCache[key] = pastorName;
}

/* ==================================================
   REGISTER OR UPDATE MEMBER
================================================== */

document.getElementById("memberForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    if (!currentUser || !currentRole) {
        alert("Please log in first.");
        showPage("loginPage");
        return;
    }

    if (currentRole === "member" && editingId !== null) {
        alert("Members are only allowed to register new members.");
        return;
    }

    const region = document.getElementById("regRegion").value;
    const district = document.getElementById("regDistrict").value;
    const church = document.getElementById("regChurch").value;
    const pastor = document.getElementById("regPastor").value.trim();

    if (
        !region ||
        !district ||
        !church ||
        !(churchData[region]?.[district] || []).includes(church)
    ) {
        alert("Please select a valid Region, District, and Church.");
        return;
    }

    const birthdayValue = document.getElementById("birthday").value.trim();
    const birthdayISO = birthdayToISO(birthdayValue);

    if (birthdayValue && !/^\d{4}-\d{2}-\d{2}$/.test(birthdayISO || "")) {
        alert("Please enter a valid birthday in MM/DD/YYYY format.");
        document.getElementById("birthday").focus();
        return;
    }

    const member = {
        id: editingId,
        region,
        district,
        church,
        pastor,
        category: document.getElementById("category").value,
        lastName: document.getElementById("lastName").value.trim(),
        firstName: document.getElementById("firstName").value.trim(),
        middleName: document.getElementById("middleName").value.trim(),
        age: document.getElementById("age").value,
        birthday: birthdayISO,
        contact: document.getElementById("contact").value.trim(),
        address: document.getElementById("address").value.trim()
    };

    const button = document.getElementById("submitButton");
    button.disabled = true;

    try {
        /* ONLY ADMIN UPDATES SHARED PASTOR DIRECTORY */
        if (currentRole === "admin") {
            await savePastor(region, district, church, pastor);
        }

        const databaseMember = toDatabaseMember(member);

        if (editingId !== null) {
            const { error } = await supabaseClient
                .from("members")
                .update(databaseMember)
                .eq("id", editingId);

            if (error) throw error;

        } else {
            databaseMember.created_by = currentUser.id;

            const { error } = await supabaseClient
                .from("members")
                .insert(databaseMember);

            if (error) throw error;
        }

        await refreshDatabase();

        showMessage(
            "message",
            editingId !== null
                ? "Member information updated successfully!"
                : "Member registered successfully!",
            "#087443"
        );

        editingId = null;

        button.textContent = "Register Member";

        this.reset();
        resetRegistrationDropdowns();

        setTimeout(() => hideMessage("message"), 4000);

    } catch (error) {
        console.error("Member save error:", error);

        alert(
            "Unable to save member record.\n\n" +
            error.message
        );

    } finally {
        button.disabled = false;
    }
});

/* ==================================================
   TABLE CELL
================================================== */

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value || "-";
    return cell;
}

/* ==================================================
   DISPLAY MEMBERSHIP RECORDS
================================================== */

function displaySelectedChurch() {
    const region = document.getElementById("recRegion").value;
    const district = document.getElementById("recDistrict").value;
    const church = document.getElementById("recChurch").value;

    const category = selectedRecordCategory;
    const searchTerm = document.getElementById("memberSearchInput").value.trim().toLowerCase();

    const display = document.getElementById("recordsDisplay");

    display.replaceChildren();

    if (
        !region ||
        !district ||
        !church ||
        !(churchData[region]?.[district] || []).includes(church) ||
        !category
    ) {
        const message = document.createElement("p");
        message.className = "empty-message";
        message.textContent =
            "Please select Region, District, Church, and a membership category to view records.";

        display.appendChild(message);
        return;
    }

    const allChurchMembers = getMembers().filter(member =>
        member.region === region &&
        member.district === district &&
        member.church === church
    );

    const categoryMembers = allChurchMembers.filter(member =>
        member.category === category
    );

    const members = categoryMembers.filter(member => {
        const fullName = [
            member.firstName,
            member.middleName,
            member.lastName
        ].filter(Boolean).join(" ").toLowerCase();

        return fullName.includes(searchTerm);
    });

    const key = getChurchKey(region, district, church);

    const pastor =
        getPastors()[key] ||
        allChurchMembers.find(member => member.pastor)?.pastor ||
        "Not yet assigned";

    const locationInfo = document.createElement("p");
    locationInfo.className = "subtitle";
    locationInfo.textContent = `${region} / ${district} / ${church}`;
    display.appendChild(locationInfo);

    const pastorInfo = document.createElement("p");
    pastorInfo.className = "subtitle";
    pastorInfo.textContent = "Pastor: " + pastor;
    display.appendChild(pastorInfo);

    const card = document.createElement("div");
    card.className = "category-card";

    const categoryHeader = document.createElement("div");
    categoryHeader.className = "category-header";

    const title = document.createElement("h3");
    title.textContent = category;

    const badge = document.createElement("span");
    badge.className = "count-badge";
    badge.textContent = members.length + " Members";

    categoryHeader.append(title, badge);
    card.appendChild(categoryHeader);

    if (members.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";

        empty.textContent = searchTerm
            ? `No members found matching "${searchTerm}".`
            : `No ${category.toLowerCase()} members added yet.`;

        card.appendChild(empty);

    } else {
        const wrapper = document.createElement("div");
        wrapper.className = "member-table-wrapper";

        const table = document.createElement("table");
        table.className = "member-table";

        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");

        [
            "No.", "Full Name", "Age", "Birthday",
            "Contact Number", "Home Address", "Action"
        ].forEach(label => {
            const th = document.createElement("th");
            th.textContent = label;
            headerRow.appendChild(th);
        });

        thead.appendChild(headerRow);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");

        members.forEach((member, index) => {
            const row = document.createElement("tr");

            const fullName = [
                member.firstName,
                member.middleName,
                member.lastName
            ].filter(Boolean).join(" ");

            row.appendChild(createCell(index + 1));
            row.appendChild(createCell(fullName));
            row.appendChild(createCell(member.age));
            row.appendChild(createCell(birthdayForDisplay(member.birthday)));
            row.appendChild(createCell(member.contact));
            row.appendChild(createCell(member.address));

            const actionCell = document.createElement("td");

            if (currentRole === "admin") {
                const edit = document.createElement("button");
                edit.type = "button";
                edit.className = "edit-button";
                edit.textContent = "Edit";
                edit.addEventListener("click", () => editMember(member.id));

                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "delete-button";
                remove.textContent = "Delete";
                remove.addEventListener("click", () => deleteMember(member.id));

                actionCell.append(edit, remove);
            } else {
                actionCell.textContent = "—";
            }

            row.appendChild(actionCell);
            tbody.appendChild(row);
        });

        table.appendChild(tbody);
        wrapper.appendChild(table);
        card.appendChild(wrapper);
    }

    display.appendChild(card);

    const totalFooter = document.createElement("div");
    totalFooter.className = "church-total-footer";

    const totalLabel = document.createElement("span");
    totalLabel.textContent = searchTerm
        ? `Matching ${category} Members:`
        : `Total ${category}:`;

    const totalCount = document.createElement("strong");
    totalCount.textContent = members.length + " Members";

    totalFooter.append(totalLabel, totalCount);
    display.appendChild(totalFooter);
}

/* ==================================================
   DISPLAY PRINT RECORDS / CSV PREVIEW
================================================== */

function displayPrintCsvRecords() {
    const display = document.getElementById("exportRecordsDisplay");

    if (!display) return;

    display.replaceChildren();

    if (currentRole !== "admin") {
        const message = document.createElement("p");
        message.className = "empty-message";
        message.textContent = "Only the administrator can access this page.";
        display.appendChild(message);
        return;
    }

    const region = document.getElementById("exportRegion").value;
    const district = document.getElementById("exportDistrict").value;
    const church = document.getElementById("exportChurch").value;
    const category = selectedExportCategory;

    const searchTerm = document.getElementById("exportSearchInput").value.trim().toLowerCase();

    if (
        !region ||
        !district ||
        !church ||
        !(churchData[region]?.[district] || []).includes(church) ||
        !category
    ) {
        const message = document.createElement("p");
        message.className = "empty-message";
        message.textContent =
            "Please select Region, District, Church, and a membership category to view records.";

        display.appendChild(message);
        return;
    }

    const allChurchMembers = getMembers().filter(member =>
        member.region === region &&
        member.district === district &&
        member.church === church
    );

    const allMembers = allChurchMembers.filter(member =>
        member.category === category
    );

    const members = allMembers.filter(member => {
        const fullName = [
            member.firstName,
            member.middleName,
            member.lastName
        ].filter(Boolean).join(" ").toLowerCase();

        return fullName.includes(searchTerm);
    });

    const key = getChurchKey(region, district, church);

    const pastor =
        getPastors()[key] ||
        allChurchMembers.find(member => member.pastor)?.pastor ||
        "Not yet assigned";

    const locationInfo = document.createElement("p");
    locationInfo.className = "subtitle";
    locationInfo.textContent = `${region} / ${district} / ${church}`;
    display.appendChild(locationInfo);

    const pastorInfo = document.createElement("p");
    pastorInfo.className = "subtitle";
    pastorInfo.textContent = "Pastor: " + pastor;
    display.appendChild(pastorInfo);

    const card = document.createElement("div");
    card.className = "category-card";

    const categoryHeader = document.createElement("div");
    categoryHeader.className = "category-header";

    const title = document.createElement("h3");
    title.textContent = category;

    const badge = document.createElement("span");
    badge.className = "count-badge";
    badge.textContent = members.length + " Members";

    categoryHeader.append(title, badge);
    card.appendChild(categoryHeader);

    if (members.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-message";

        empty.textContent = searchTerm
            ? `No members found matching "${searchTerm}".`
            : `No ${category.toLowerCase()} members added yet.`;

        card.appendChild(empty);

    } else {
        const wrapper = document.createElement("div");
        wrapper.className = "member-table-wrapper";

        const table = document.createElement("table");
        table.className = "member-table";

        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");

        [
            "No.", "Full Name", "Age", "Birthday",
            "Contact Number", "Home Address"
        ].forEach(label => {
            const th = document.createElement("th");
            th.textContent = label;
            headerRow.appendChild(th);
        });

        thead.appendChild(headerRow);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");

        members.forEach((member, index) => {
            const row = document.createElement("tr");

            const fullName = [
                member.firstName,
                member.middleName,
                member.lastName
            ].filter(Boolean).join(" ");

            row.appendChild(createCell(index + 1));
            row.appendChild(createCell(fullName));
            row.appendChild(createCell(member.age));
            row.appendChild(createCell(birthdayForDisplay(member.birthday)));
            row.appendChild(createCell(member.contact));
            row.appendChild(createCell(member.address));

            tbody.appendChild(row);
        });

        table.appendChild(tbody);
        wrapper.appendChild(table);
        card.appendChild(wrapper);
    }

    display.appendChild(card);

    const totalFooter = document.createElement("div");
    totalFooter.className = "church-total-footer";

    const totalLabel = document.createElement("span");
    totalLabel.textContent = searchTerm
        ? `Matching ${category} Members:`
        : `Total ${category}:`;

    const totalCount = document.createElement("strong");
    totalCount.textContent = members.length + " Members";

    totalFooter.append(totalLabel, totalCount);
    display.appendChild(totalFooter);
}

/* ==================================================
   SELECTED EXPORT RECORDS
================================================== */

function getSelectedRecordsForExport() {
    const region = document.getElementById("exportRegion").value;
    const district = document.getElementById("exportDistrict").value;
    const church = document.getElementById("exportChurch").value;
    const category = selectedExportCategory;

    const searchTerm = document.getElementById("exportSearchInput").value.trim().toLowerCase();

    if (
        !region ||
        !district ||
        !church ||
        !(churchData[region]?.[district] || []).includes(church) ||
        !category
    ) {
        alert("Please select Region, District, Church, and Category first.");
        return null;
    }

    return getMembers().filter(member => {
        if (
            member.region !== region ||
            member.district !== district ||
            member.church !== church ||
            member.category !== category
        ) {
            return false;
        }

        const fullName = [
            member.firstName,
            member.middleName,
            member.lastName
        ].filter(Boolean).join(" ").toLowerCase();

        return fullName.includes(searchTerm);
    });
}

/* ==================================================
   CSV DOWNLOAD
================================================== */

function exportSelectedRecordsCSV() {
    if (currentRole !== "admin") {
        alert("Only the administrator can export membership records.");
        return;
    }

    const members = getSelectedRecordsForExport();

    if (members === null) return;

    if (members.length === 0) {
        alert("No membership records available to download.");
        return;
    }

    const headers = [
        "No.", "Region", "District", "Church", "Category",
        "Last Name", "First Name", "Middle Name", "Age",
        "Birthday", "Contact Number", "Home Address"
    ];

    const rows = members.map((member, index) => [
        index + 1,
        member.region,
        member.district,
        member.church,
        member.category,
        member.lastName,
        member.firstName,
        member.middleName,
        member.age,
        birthdayForDisplay(member.birthday),
        member.contact,
        member.address
    ]);

    const escapeCSV = value =>
        '"' + String(value ?? "").replace(/"/g, '""') + '"';

    const csvContent = [headers, ...rows]
        .map(row => row.map(escapeCSV).join(","))
        .join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "COG_Membership_Records.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

/* ==================================================
   EXCEL DOWNLOAD
================================================== */

function downloadSelectedRecordsExcel() {
    if (currentRole !== "admin") {
        alert("Only the administrator can download membership records.");
        return;
    }

    const members = getSelectedRecordsForExport();

    if (members === null) return;

    if (members.length === 0) {
        alert("No membership records available to download.");
        return;
    }

    if (typeof XLSX === "undefined") {
        alert("Excel library did not load. Refresh the page.");
        return;
    }

    const headers = [
        "No.", "Region", "District", "Church", "Category",
        "Last Name", "First Name", "Middle Name", "Age",
        "Birthday", "Contact Number", "Home Address"
    ];

    const rows = members.map((member, index) => [
        index + 1,
        member.region,
        member.district,
        member.church,
        member.category,
        member.lastName,
        member.firstName,
        member.middleName,
        member.age,
        birthdayForDisplay(member.birthday),
        member.contact,
        member.address
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);

    worksheet["!cols"] = [
        { wch: 8 }, { wch: 15 }, { wch: 15 },
        { wch: 22 }, { wch: 15 }, { wch: 20 },
        { wch: 20 }, { wch: 20 }, { wch: 8 },
        { wch: 15 }, { wch: 18 }, { wch: 30 }
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Membership Records"
    );

    XLSX.writeFile(workbook, "COG_Membership_Records.xlsx");
}

/* ==================================================
   PRINT RECORDS
================================================== */

function printSelectedRecords() {
    if (currentRole !== "admin") {
        alert("Only the administrator can print membership records.");
        return;
    }

    const members = getSelectedRecordsForExport();

    if (members === null) return;

    if (members.length === 0) {
        alert("No membership records available to print.");
        return;
    }

    const region = document.getElementById("exportRegion").value;
    const district = document.getElementById("exportDistrict").value;
    const church = document.getElementById("exportChurch").value;
    const category = selectedExportCategory;

    const churchMembers = getMembers().filter(member =>
        member.region === region &&
        member.district === district &&
        member.church === church
    );

    const pastor =
        getPastors()[getChurchKey(region, district, church)] ||
        churchMembers.find(member => member.pastor)?.pastor ||
        "Not yet assigned";

    const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    const rows = members.map((member, index) => {
        const fullName = [
            member.firstName,
            member.middleName,
            member.lastName
        ].filter(Boolean).join(" ");

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(fullName)}</td>
                <td>${escapeHTML(member.age)}</td>
                <td>${escapeHTML(birthdayForDisplay(member.birthday))}</td>
                <td>${escapeHTML(member.contact)}</td>
                <td>${escapeHTML(member.address)}</td>
            </tr>
        `;
    }).join("");

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        alert("Please allow pop-ups in your browser to print records.");
        return;
    }

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>COG Membership Records</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 25px;
                    color: #222;
                }

                h2, p {
                    text-align: center;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 20px;
                }

                th, td {
                    border: 1px solid #555;
                    padding: 8px;
                    text-align: left;
                    font-size: 12px;
                }

                th {
                    background: #173b63;
                    color: white;
                }

                @media print {
                    body { padding: 0; }
                    th {
                        background: #173b63 !important;
                        color: white !important;
                        print-color-adjust: exact;
                    }
                }
            </style>
        </head>
        <body>
            <h2>COG GLOBAL COMMUNITY MISSION INC.</h2>
            <h2>CHURCH MEMBERSHIP RECORDS</h2>
            <p>${escapeHTML(region)} / ${escapeHTML(district)} / ${escapeHTML(church)}</p>
            <p>Pastor: ${escapeHTML(pastor)}</p>
            <p>Category: ${escapeHTML(category)}</p>
            <p>Total Members: ${members.length}</p>

            <table>
                <thead>
                    <tr>
                        <th>No.</th>
                        <th>Full Name</th>
                        <th>Age</th>
                        <th>Birthday</th>
                        <th>Contact Number</th>
                        <th>Home Address</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>

            <script>
                window.onload = function() {
                    window.print();
                };
            <\/script>
        </body>
        </html>
    `);

    printWindow.document.close();
}

/* ==================================================
   EDIT MEMBER
================================================== */

function editMember(id) {
    if (currentRole !== "admin") {
        alert("Only the administrator can edit member records.");
        return;
    }

    const member = getMembers().find(item => String(item.id) === String(id));

    if (!member) return;

    editingId = member.id;

    showPage("registerPage");

    document.getElementById("regRegion").value = member.region;

    loadDistricts(member.region, "regDistrict", "regChurch");

    document.getElementById("regDistrict").value = member.district;

    loadChurches(member.region, member.district, "regChurch");

    document.getElementById("regChurch").value = member.church;

    document.getElementById("category").value = member.category;

    document.getElementById("lastName").value = member.lastName;
    document.getElementById("firstName").value = member.firstName;
    document.getElementById("middleName").value = member.middleName;

    document.getElementById("age").value = member.age;
    document.getElementById("birthday").value = birthdayForDisplay(member.birthday);

    document.getElementById("contact").value = member.contact;
    document.getElementById("address").value = member.address;

    updateRegistrationPastor();

    /* RESTORE THE PASTOR SAVED WITH THIS MEMBER */
    document.getElementById("regPastor").value =
        member.pastor ||
        getPastors()[getChurchKey(member.region, member.district, member.church)] ||
        "";

    document.getElementById("submitButton").textContent = "Save Member";

    showMessage(
        "message",
        "Editing member information. Save your changes when finished.",
        "#087443"
    );
}

/* ==================================================
   DELETE MEMBER
================================================== */

async function deleteMember(id) {
    if (currentRole !== "admin") {
        alert("Only the administrator can delete member records.");
        return;
    }

    if (!confirm("Are you sure you want to delete this member?")) {
        return;
    }

    try {
        const { error } = await supabaseClient
            .from("members")
            .delete()
            .eq("id", id);

        if (error) throw error;

        await loadMembers();

        displaySelectedChurch();
        displayPrintCsvRecords();

    } catch (error) {
        console.error(error);
        alert("Unable to delete member.\n\n" + error.message);
    }
}

/* ==================================================
   ADMIN: MANAGE MEMBER ACCOUNTS
================================================== */

async function displayMemberAccounts() {
    if (currentRole !== "admin") return;

    const display = document.getElementById("accountManagementDisplay");
    const term = document.getElementById("accountSearch").value.trim().toLowerCase();

    display.replaceChildren();

    const loading = document.createElement("p");
    loading.className = "empty-message";
    loading.textContent = "Loading member accounts...";
    display.appendChild(loading);

    try {
        const result = await callAccountFunction("list");

        accountsCache = result.users || [];

        const accounts = accountsCache.filter(account =>
            String(account.fullName || "").toLowerCase().includes(term) ||
            String(account.username || "").toLowerCase().includes(term)
        );

        display.replaceChildren();

        if (accounts.length === 0) {
            const empty = document.createElement("p");
            empty.className = "empty-message";
            empty.textContent = "No member accounts found.";
            display.appendChild(empty);
            return;
        }

        const table = document.createElement("table");
        table.className = "account-management-table";

        const thead = document.createElement("thead");
        const header = document.createElement("tr");

        ["No.", "Full Name", "Username", "Password", "Actions"]
            .forEach(label => {
                const th = document.createElement("th");
                th.textContent = label;
                header.appendChild(th);
            });

        thead.appendChild(header);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");

        accounts.forEach((account, index) => {
            const row = document.createElement("tr");

            [
                index + 1,
                account.fullName,
                account.username,
                "Not displayed"
            ].forEach(value => {
                const td = document.createElement("td");
                td.textContent = value ?? "-";
                row.appendChild(td);
            });

            const actions = document.createElement("td");
            actions.className = "account-actions";

            const reset = document.createElement("button");
            reset.type = "button";
            reset.className = "edit-button";
            reset.textContent = "Reset Password";
            reset.addEventListener("click", () =>
                resetMemberPassword(account.id, account.username)
            );

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "delete-button";
            remove.textContent = "Delete";
            remove.addEventListener("click", () =>
                deleteMemberAccount(account.id, account.username)
            );

            actions.append(reset, remove);
            row.appendChild(actions);
            tbody.appendChild(row);
        });

        table.appendChild(tbody);
        display.appendChild(table);

    } catch (error) {
        console.error("Account list error:", error);

        display.replaceChildren();

        const message = document.createElement("p");
        message.className = "empty-message";
        message.textContent = "Unable to load accounts: " + error.message;

        display.appendChild(message);
    }
}

/* RESET MEMBER PASSWORD */
async function resetMemberPassword(userId, username) {
    if (currentRole !== "admin") return;

    const password = prompt(
        `Enter the new password for ${username} (at least 6 characters):`
    );

    if (password === null) return;

    if (password.length < 6) {
        alert("Password must be at least 6 characters long.");
        return;
    }

    try {
        await callAccountFunction("reset-password", {
            userId,
            password
        });

        alert("Member password reset successfully.");

    } catch (error) {
        console.error(error);
        alert("Unable to reset password.\n\n" + error.message);
    }
}

/* DELETE MEMBER ACCOUNT */
async function deleteMemberAccount(userId, username) {
    if (currentRole !== "admin") return;

    if (!confirm(`Are you sure you want to delete the account "${username}"?`)) {
        return;
    }

    try {
        await callAccountFunction("delete", { userId });

        alert("Member account deleted successfully.");

        await displayMemberAccounts();

    } catch (error) {
        console.error(error);
        alert("Unable to delete account.\n\n" + error.message);
    }
}

/* ACCOUNT SEARCH */
document.getElementById("accountSearch")
    .addEventListener("input", displayMemberAccounts);

/* ==================================================
   INITIALIZE DROPDOWNS
================================================== */

populateDropdown("regDistrict", [], "Select District");
populateDropdown("regChurch", [], "Select Church");

populateDropdown("recDistrict", [], "Select District");
populateDropdown("recChurch", [], "Select Church");

populateDropdown("exportDistrict", [], "Select District");
populateDropdown("exportChurch", [], "Select Church");

/* ==================================================
   SESSION RESTORE
================================================== */

async function restoreSession() {
    history.replaceState(
        { pageId: "loginPage" },
        "",
        location.href
    );

    try {
        const { data, error } = await supabaseClient.auth.getSession();

        if (error) throw error;

        const session = data.session;

        if (!session) {
            currentRole = null;
            currentUser = null;
            currentProfile = null;

            setRoleButtons();
            showPage("loginPage", { replaceHistory: true });
            return;
        }

        await loadCurrentProfile(session.user);

        await refreshDatabase();

        setRoleButtons();

        recordsUnlocked = currentRole === "admin";

        const savedPage = localStorage.getItem(LAST_PAGE_KEY);

        if (currentRole === "admin") {
            const adminPages = [
                "homePage",
                "registerPage",
                "recordsPage",
                "printCsvPage",
                "manageAccountsPage"
            ];

            const pageToRestore = adminPages.includes(savedPage)
                ? savedPage
                : "homePage";

            showPage(pageToRestore, { replaceHistory: true });

        } else {
            showPage("registerPage", { replaceHistory: true });
        }

    } catch (error) {
        console.error("Session restore error:", error);

        currentRole = null;
        currentUser = null;
        currentProfile = null;

        setRoleButtons();

        alert(
            "Unable to restore your login session.\n\n" +
            error.message
        );

        showPage("loginPage", { replaceHistory: true });
    }
}

/* ==================================================
   AUTH STATE CHANGES
================================================== */

supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
        currentRole = null;
        currentUser = null;
        currentProfile = null;
        recordsUnlocked = false;

        setRoleButtons();
        showPage("loginPage", { replaceHistory: true });
    }
});

/* ==================================================
   START APPLICATION
================================================== */

restoreSession();
