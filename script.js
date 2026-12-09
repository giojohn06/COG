// ========================================
// SUPABASE CONNECTION
// ========================================

const SUPABASE_URL = "https://tbtarrrqrdmlmcehhmth.supabase.co";

const SUPABASE_KEY = "sb_publishable_4X4swIY-tkbKqSwhQiWTuQ_PEPE8jZE";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("Supabase connected successfully!");
// ========================================
// PASSWORD SETTINGS
// ========================================

const RECORDS_PASSWORD = "COG2026";

const ADMIN_ACCOUNTS = [
    {username:"admin",password:"COG2026"},
    {username:"admin2",password:"COG2027"},
    {username:"admin3",password:"COG2028"}
];

const MEMBER_ACCOUNTS_KEY = "cogMemberAccounts";
const ACTIVE_SESSION_KEY = "cogActiveSession";
const CURRENT_PAGE_KEY = "cogCurrentPage";
const STORAGE_KEY = "cogChurchMembers";
const PASTOR_KEY = "cogChurchPastors";

let currentRole = null;
let recordsUnlocked = false;
let currentMemberAccountId = null;
let editingId = null;
let selectedRecordCategory = "";

// ========================================
// CHURCH DATA
// ========================================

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
        "District 1": ["Lawaan","Ricoro","Samay","Camiguin"],
        "District 2": ["Minalwang","San Juan","Impadiding","Malunsagay","Mandalawat","Kalhaan","Pinagawa","Paganahan"],
        "District 3": ["Barangay 18-A","Kamanikan","Cagtinae Surigao","Claveria"],
        "District 4": ["Kalipay","Sangalan","Natingub","Eureka","Kalagonoy","Civoleg"],
        "District 5": ["Santa Ana, Nasipit","Tibon-tibon"]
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
        "District 1": ["Bobongon, Santo Tomas"],
        "District 2": [],
        "District 3": [],
        "District 4": [],
        "District 5": []
    }
};

// ========================================
// STORAGE FUNCTIONS
// ========================================

function getMembers() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch(e) {
        return [];
    }
}

function saveMembers(members) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(members));
}

function getPastors() {
    try {
        return JSON.parse(localStorage.getItem(PASTOR_KEY) || "{}");
    } catch(e) {
        return {};
    }
}

function savePastors(pastors) {
    localStorage.setItem(PASTOR_KEY, JSON.stringify(pastors));
}

function getAccounts() {
    try {
        return JSON.parse(localStorage.getItem(MEMBER_ACCOUNTS_KEY) || "[]");
    } catch(e) {
        return [];
    }
}

function saveAccounts(accounts) {
    localStorage.setItem(MEMBER_ACCOUNTS_KEY, JSON.stringify(accounts));
}

// ========================================
// SESSION
// ========================================

function saveActiveSession() {
    if(currentRole === "admin") {
        sessionStorage.setItem(
            ACTIVE_SESSION_KEY,
            JSON.stringify({role:"admin"})
        );
    } else if(currentRole === "member" && currentMemberAccountId !== null) {
        sessionStorage.setItem(
            ACTIVE_SESSION_KEY,
            JSON.stringify({
                role:"member",
                accountId:currentMemberAccountId
            })
        );
    }
}

function applyRolePermissions() {
    const admin = currentRole === "admin";

    document.getElementById("registrationRecordsButton").style.display =
        admin ? "inline-block" : "none";

    document.getElementById("homeRecordsButton").style.display =
        admin ? "block" : "none";

    document.getElementById("regPastor").readOnly = !admin;

    document.getElementById("manageAccountsButton").style.display =
        admin ? "block" : "none";

    document.getElementById("excelCsvButton").style.display =
        admin ? "inline-block" : "none";

    document.getElementById("registerBackMenuButton").style.display =
        admin ? "inline-block" : "none";
}

// ========================================
// PAGE NAVIGATION
// ========================================

function showPage(pageId, options = {}) {

    const valid = [
        "loginPage",
        "createAccountPage",
        "resetPasswordPage",
        "homePage",
        "registerPage",
        "recordsPage",
        "manageAccountsPage",
        "excelCsvPage"
    ];

    if(!valid.includes(pageId)) {
        pageId = "loginPage";
    }

    if(!currentRole &&
       !["loginPage","createAccountPage"].includes(pageId)) {
        pageId = "loginPage";
    }

    if(currentRole === "member" && currentMemberAccountId !== null) {
        const account = getAccounts().find(
            a => a.id === currentMemberAccountId
        );

        if(account && account.mustChangePassword &&
           pageId !== "resetPasswordPage") {
            pageId = "resetPasswordPage";
        }
    }

    if(pageId === "homePage" && currentRole === "member") {
        pageId = "registerPage";
    }

    if(
        ["recordsPage","manageAccountsPage","excelCsvPage"].includes(pageId) &&
        currentRole !== "admin"
    ) {
        if(!options.fromHistory) {
            alert("Access denied. Only the administrator can access this page.");
        }

        pageId = currentRole ? "registerPage" : "loginPage";
    }

    const current = document.querySelector(".page.active");
    const currentId = current ? current.id : "";

    document.querySelectorAll(".page").forEach(p => {
        p.classList.remove("active");
    });

    document.getElementById(pageId).classList.add("active");

    if(currentRole) {
        sessionStorage.setItem(CURRENT_PAGE_KEY,pageId);
        saveActiveSession();
    } else {
        sessionStorage.removeItem(CURRENT_PAGE_KEY);
    }

    if(options.replaceHistory) {
        history.replaceState({pageId},"",location.href);
    } else if(!options.fromHistory && currentId !== pageId) {
        history.pushState({pageId},"",location.href);
    }

    if(pageId === "recordsPage") {
        displaySelectedChurch();
    }

    if(pageId === "manageAccountsPage") {
        displayMemberAccounts();
    }

    if(pageId === "excelCsvPage") {
        previewLatestRecords();
    }

    window.scrollTo({top:0,behavior:"smooth"});
}

window.addEventListener("popstate",function(event) {

    const pageId = event.state?.pageId || "loginPage";
    const active = document.querySelector(".page.active");
    const activeId = active ? active.id : "homePage";

    if(currentRole && ["loginPage","createAccountPage"].includes(pageId)) {
        history.pushState({pageId:activeId},"",location.href);
        return;
    }

    if(currentRole === "member" && currentMemberAccountId !== null) {

        const account = getAccounts().find(
            a => a.id === currentMemberAccountId
        );

        if(account && account.mustChangePassword &&
           pageId !== "resetPasswordPage") {

            history.pushState({pageId:"resetPasswordPage"});
            showPage("resetPasswordPage",{fromHistory:true});
            return;
        }
    }

    showPage(pageId,{fromHistory:true});
});

// ========================================
// PASSWORD VISIBILITY
// ========================================

function toggleFieldPassword(inputId,buttonId) {

    const input = document.getElementById(inputId);
    const button = document.getElementById(buttonId);

    const show = input.type === "password";

    input.type = show ? "text" : "password";

    button.setAttribute(
        "aria-label",
        show ? "Hide password" : "Show password"
    );
}

// ========================================
// LOGIN
// ========================================

document.getElementById("loginForm").addEventListener("submit",function(e) {

    e.preventDefault();

    const username = document.getElementById("loginUsername").value.trim();
    const password = document.getElementById("loginPassword").value;

    const admin = ADMIN_ACCOUNTS.find(a =>
        a.username.toLowerCase() === username.toLowerCase() &&
        a.password === password
    );

    if(admin) {

        currentRole = "admin";
        currentMemberAccountId = null;
        recordsUnlocked = true;

        this.reset();

        document.getElementById("loginError").style.display = "none";

        applyRolePermissions();
        saveActiveSession();
        showPage("homePage");

        return;
    }

    const member = getAccounts().find(a =>
        a.username.toLowerCase() === username.toLowerCase() &&
        a.password === password
    );

    if(member) {

        currentRole = "member";
        currentMemberAccountId = member.id;
        recordsUnlocked = false;

        this.reset();

        document.getElementById("loginError").style.display = "none";

        applyRolePermissions();
        saveActiveSession();

        showPage(
            member.mustChangePassword
                ? "resetPasswordPage"
                : "registerPage"
        );

        return;
    }

    document.getElementById("loginError").style.display = "block";
});

// ========================================
// CREATE ACCOUNT
// ========================================

document.getElementById("createAccountForm").addEventListener("submit",function(e) {

    e.preventDefault();

    const fullName = document.getElementById("newFullName").value.trim();
    const username = document.getElementById("newUsername").value.trim();
    const password = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    const message = document.getElementById("createAccountMessage");

    message.style.display = "block";
    message.style.color = "#c62828";

    if(username.length < 4 || username.length > 30) {
        message.textContent = "Username must be 4 to 30 characters long.";
        return;
    }

    if(password.length < 6) {
        message.textContent = "Password must be at least 6 characters long.";
        return;
    }

    if(password !== confirmPassword) {
        message.textContent = "Passwords do not match.";
        return;
    }

    const accounts = getAccounts();

    if(accounts.some(a =>
        a.username.toLowerCase() === username.toLowerCase()
    )) {
        message.textContent =
            "That username is already taken. Please choose another.";
        return;
    }

    accounts.push({
        id:Date.now(),
        fullName,
        username,
        password,
        mustChangePassword:false
    });

    saveAccounts(accounts);

    this.reset();

    message.style.color = "#087443";
    message.textContent =
        "Account created successfully! You can now log in.";
});

// ========================================
// RESET MEMBER PASSWORD
// ========================================

document.getElementById("resetPasswordForm").addEventListener("submit",function(e) {

    e.preventDefault();

    if(currentRole !== "member" || currentMemberAccountId === null) {
        alert("Please log in again.");
        logout();
        return;
    }

    const password = document.getElementById("resetNewPassword").value;
    const confirm = document.getElementById("resetConfirmPassword").value;
    const message = document.getElementById("resetPasswordMessage");

    message.style.display = "block";

    if(password.length < 6) {
        message.textContent =
            "Your new password must contain at least 6 characters.";
        return;
    }

    if(password !== confirm) {
        message.textContent =
            "The passwords do not match. Please try again.";
        return;
    }

    const accounts = getAccounts();

    const account = accounts.find(
        a => a.id === currentMemberAccountId
    );

    if(!account || !account.mustChangePassword) {
        alert("Account verification failed. Please log in again.");
        logout();
        return;
    }

    account.password = password;
    account.mustChangePassword = false;

    saveAccounts(accounts);

    this.reset();

    message.style.display = "none";

    alert("Your password has been changed successfully!");

    showPage("registerPage",{replaceHistory:true});
});

// ========================================
// LOGOUT
// ========================================

function logout() {

    sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    sessionStorage.removeItem(CURRENT_PAGE_KEY);

    currentRole = null;
    currentMemberAccountId = null;
    recordsUnlocked = false;
    editingId = null;

    document.getElementById("memberForm").reset();
    document.getElementById("loginForm").reset();
    document.getElementById("resetPasswordForm").reset();

    ["loginError","resetPasswordMessage","importMessage"].forEach(id => {
        document.getElementById(id).style.display = "none";
    });

    document.getElementById("submitButton").textContent = "Register Member";
    document.getElementById("regPastor").readOnly = false;
    document.getElementById("membershipImportFile").value = "";
    document.getElementById("accountSearch").value = "";

    applyRolePermissions();

    resetRegistrationDropdowns();
    resetRecordsDropdowns();

    showPage("loginPage",{replaceHistory:true});
}

// ========================================
// RECORD PASSWORD MODAL
// ========================================

function openPasswordModal() {

    if(currentRole !== "admin") {
        alert("Access denied. Please log in as an administrator.");
        return;
    }

    const overlay = document.getElementById("passwordOverlay");
    const input = document.getElementById("recordsPassword");

    overlay.classList.add("show");

    input.value = "";
    input.type = "password";

    document.getElementById("passwordError").style.display = "none";

    setTimeout(() => input.focus(),100);
}

function closePasswordModal() {

    document.getElementById("passwordOverlay").classList.remove("show");
    document.getElementById("recordsPassword").value = "";
}

function togglePasswordVisibility() {

    const input = document.getElementById("recordsPassword");

    input.type = input.type === "password" ? "text" : "password";
}

document.getElementById("passwordForm").addEventListener("submit",function(e) {

    e.preventDefault();

    if(document.getElementById("recordsPassword").value === RECORDS_PASSWORD) {

        recordsUnlocked = true;

        closePasswordModal();
        showPage("recordsPage");

    } else {

        document.getElementById("passwordError").style.display = "block";

        document.getElementById("recordsPassword").select();
    }
});

document.getElementById("passwordOverlay").addEventListener("click",function(e) {

    if(e.target === this) {
        closePasswordModal();
    }
});

// ========================================
// DROPDOWNS
// ========================================

function populateDropdown(id,items,placeholder) {

    const select = document.getElementById(id);

    select.innerHTML = "";

    const option = document.createElement("option");

    option.value = "";
    option.textContent = placeholder;
    option.disabled = true;
    option.selected = true;
    option.hidden = true;

    select.appendChild(option);

    [...new Set(
        items.map(x => String(x).trim()).filter(Boolean)
    )].forEach(item => {

        const o = document.createElement("option");

        o.value = item;
        o.textContent = item;

        select.appendChild(o);
    });

    select.disabled = false;
}

function resetRegistrationDropdowns() {

    document.getElementById("regRegion").value = "";

    populateDropdown("regDistrict",[],"Select District");
    populateDropdown("regChurch",[],"Select Church");

    document.getElementById("regPastor").value = "";
}

function resetRecordsDropdowns() {

    document.getElementById("recRegion").value = "";

    populateDropdown("recDistrict",[],"Select District");
    populateDropdown("recChurch",[],"Select Church");

    selectedRecordCategory = "";

    document.querySelectorAll(".category-button").forEach(b => {
        b.classList.remove("active");
    });

    document.getElementById("memberSearchInput").value = "";

    document.getElementById("memberSearch").classList.remove("visible");

    displaySelectedChurch();
}

function loadDistricts(region,districtId,churchId) {

    populateDropdown(
        districtId,
        Object.keys(churchData[region] || {}),
        "Select District"
    );

    populateDropdown(churchId,[],"Select Church");
}

function loadChurches(region,district,churchId) {

    const churches = churchData[region]?.[district] || [];

    populateDropdown(
        churchId,
        churches,
        churches.length ? "Select Church" : "No churches available"
    );
}

// ========================================
// REGISTRATION DROPDOWNS
// ========================================

document.getElementById("regRegion").addEventListener("change",function() {

    loadDistricts(this.value,"regDistrict","regChurch");

    updateRegistrationPastor();
});

document.getElementById("regDistrict").addEventListener("change",function() {

    loadChurches(
        document.getElementById("regRegion").value,
        this.value,
        "regChurch"
    );

    updateRegistrationPastor();
});

document.getElementById("regChurch").addEventListener("change",updateRegistrationPastor);

// ========================================
// RECORDS DROPDOWNS
// ========================================

document.getElementById("recRegion").addEventListener("change",function() {

    loadDistricts(this.value,"recDistrict","recChurch");

    displaySelectedChurch();
});

document.getElementById("recDistrict").addEventListener("change",function() {

    loadChurches(
        document.getElementById("recRegion").value,
        this.value,
        "recChurch"
    );

    displaySelectedChurch();
});

document.getElementById("recChurch").addEventListener("change",displaySelectedChurch);

// ========================================
// CATEGORY BUTTONS
// ========================================

document.querySelectorAll(".category-button").forEach(button => {

    button.addEventListener("click",function() {

        document.querySelectorAll(".category-button").forEach(b => {
            b.classList.remove("active");
        });

        this.classList.add("active");

        selectedRecordCategory = this.dataset.category;

        document.getElementById("memberSearch").classList.add("visible");

        displaySelectedChurch();
    });
});

document.getElementById("memberSearchInput").addEventListener("input",displaySelectedChurch);

// ========================================
// PASTOR
// ========================================

function updateRegistrationPastor() {

    const region = document.getElementById("regRegion").value;
    const district = document.getElementById("regDistrict").value;
    const church = document.getElementById("regChurch").value;

    const input = document.getElementById("regPastor");

    if(region && district && church) {

        input.value = getPastors()[region+"|"+district+"|"+church] || "";

    } else {

        input.value = "";
    }
}

// ========================================
// REGISTER MEMBER
// ========================================

document.getElementById("memberForm").addEventListener("submit",function(e) {

    e.preventDefault();

    if(!["admin","member"].includes(currentRole)) {
        alert("Please log in first.");
        showPage("loginPage");
        return;
    }

    if(currentRole === "member" && editingId !== null) {
        alert("Members are only allowed to register new members.");
        return;
    }

    const region = document.getElementById("regRegion").value;
    const district = document.getElementById("regDistrict").value;
    const church = document.getElementById("regChurch").value;

    const pastor = document.getElementById("regPastor").value.trim();

    if(
        !region ||
        !district ||
        !church ||
        !(churchData[region]?.[district] || []).includes(church)
    ) {
        alert("Please select a valid Region, District, and Church.");
        return;
    }

    const key = region+"|"+district+"|"+church;

    if(currentRole === "admin") {

        const pastors = getPastors();

        pastors[key] = pastor;

        savePastors(pastors);
    }

    const member = {
        id:editingId || Date.now(),

        region,
        district,
        church,

        category:document.getElementById("category").value,

        lastName:document.getElementById("lastName").value.trim(),
        firstName:document.getElementById("firstName").value.trim(),
        middleName:document.getElementById("middleName").value.trim(),

        age:document.getElementById("age").value,
        birthday:document.getElementById("birthday").value,

        contact:document.getElementById("contact").value.trim(),
        address:document.getElementById("address").value.trim()
    };

    let members = getMembers();

    if(editingId) {

        members = members.map(m =>
            m.id === editingId ? member : m
        );

    } else {

        members.push(member);
    }

    saveMembers(members);

    const message = document.getElementById("message");

    message.textContent = editingId
        ? "Member information updated successfully!"
        : "Member registered successfully!";

    message.style.display = "block";

    editingId = null;

    document.getElementById("submitButton").textContent = "Register Member";

    this.reset();

    resetRegistrationDropdowns();

    setTimeout(() => {
        message.style.display = "none";
    },4000);
});

// ========================================
// TABLE CELL
// ========================================

function createCell(value) {

    const td = document.createElement("td");

    td.textContent = value || "-";

    return td;
}

// ========================================
// DISPLAY RECORDS
// ========================================

function displaySelectedChurch() {

    const display = document.getElementById("recordsDisplay");

    if(currentRole !== "admin") {

        display.replaceChildren();

        const p = document.createElement("p");

        p.className = "empty-message";
        p.textContent =
            "Access denied. Only the administrator can view membership records.";

        display.appendChild(p);

        return;
    }

    const region = document.getElementById("recRegion").value;
    const district = document.getElementById("recDistrict").value;
    const church = document.getElementById("recChurch").value;

    const category = selectedRecordCategory;

    const term = document.getElementById("memberSearchInput")
        .value.trim().toLowerCase();

    display.replaceChildren();

    if(
        !region ||
        !district ||
        !church ||
        !(churchData[region]?.[district] || []).includes(church) ||
        !category
    ) {

        const p = document.createElement("p");

        p.className = "empty-message";

        p.textContent =
            "Please select Region, District, Church, and a membership category to view records.";

        display.appendChild(p);

        return;
    }

    const all = getMembers().filter(m =>
        m.region === region &&
        m.district === district &&
        m.church === church
    );

    const filtered = all
        .filter(m => m.category === category)
        .filter(m => {

            const name = [
                m.firstName,
                m.middleName,
                m.lastName
            ].filter(Boolean).join(" ").toLowerCase();

            return name.includes(term);
        });

    const info = document.createElement("p");

    info.className = "subtitle";
    info.textContent = region+" / "+district+" / "+church;

    display.appendChild(info);

    const pastor = document.createElement("p");

    pastor.className = "subtitle";

    pastor.textContent =
        "Pastor: "+
        (getPastors()[region+"|"+district+"|"+church] || "Not yet assigned");

    display.appendChild(pastor);

    const card = document.createElement("div");

    card.className = "category-card";

    const header = document.createElement("div");

    header.className = "category-header";

    const title = document.createElement("h3");

    title.textContent = category;

    const badge = document.createElement("span");

    badge.className = "count-badge";
    badge.textContent = filtered.length+" Members";

    header.append(title,badge);

    card.appendChild(header);

    if(!filtered.length) {

        const p = document.createElement("p");

        p.className = "empty-message";

        p.textContent = term
            ? 'No members found matching "'+term+'".'
            : "No "+category.toLowerCase()+" members added yet.";

        card.appendChild(p);

    } else {

        const wrapper = document.createElement("div");

        wrapper.className = "member-table-wrapper";

        const table = document.createElement("table");

        table.className = "member-table";

        const thead = document.createElement("thead");

        const tr = document.createElement("tr");

        [
            "No.",
            "Full Name",
            "Age",
            "Birthday",
            "Contact Number",
            "Home Address",
            "Action"
        ].forEach(text => {

            const th = document.createElement("th");

            th.textContent = text;

            tr.appendChild(th);
        });

        thead.appendChild(tr);

        table.appendChild(thead);

        const tbody = document.createElement("tbody");

        filtered.forEach((member,index) => {

            const row = document.createElement("tr");

            const name = [
                member.firstName,
                member.middleName,
                member.lastName
            ].filter(Boolean).join(" ");

            row.appendChild(createCell(index+1));
            row.appendChild(createCell(name));
            row.appendChild(createCell(member.age));
            row.appendChild(createCell(member.birthday));
            row.appendChild(createCell(member.contact));
            row.appendChild(createCell(member.address));

            const action = document.createElement("td");

            const edit = document.createElement("button");

            edit.className = "edit-button";
            edit.textContent = "Edit";
            edit.onclick = () => editMember(member.id);

            const remove = document.createElement("button");

            remove.className = "delete-button";
            remove.textContent = "Delete";
            remove.onclick = () => deleteMember(member.id);

            action.append(edit,remove);

            row.appendChild(action);

            tbody.appendChild(row);
        });

        table.appendChild(tbody);

        wrapper.appendChild(table);

        card.appendChild(wrapper);
    }

    display.appendChild(card);

    const footer = document.createElement("div");

    footer.className = "church-total-footer";

    const label = document.createElement("span");

    label.textContent = term
        ? "Matching "+category+" Members:"
        : "Total "+category+":";

    const count = document.createElement("strong");

    count.textContent = filtered.length+" Members";

    footer.append(label,count);

    display.appendChild(footer);
}

// ========================================
// EDIT MEMBER
// ========================================

function editMember(id) {

    if(currentRole !== "admin") {
        alert("Only the administrator can edit member records.");
        return;
    }

    const member = getMembers().find(m => m.id === id);

    if(!member) return;

    editingId = id;

    showPage("registerPage");

    document.getElementById("regRegion").value = member.region;

    loadDistricts(member.region,"regDistrict","regChurch");

    document.getElementById("regDistrict").value = member.district;

    loadChurches(member.region,member.district,"regChurch");

    document.getElementById("regChurch").value = member.church;

    [
        "category",
        "lastName",
        "firstName",
        "middleName",
        "age",
        "birthday",
        "contact",
        "address"
    ].forEach(id => {

        const property = id === "category" ? "category" : id;

        document.getElementById(id).value = member[property] || "";
    });

    updateRegistrationPastor();

    document.getElementById("submitButton").textContent = "Save Member";

    const message = document.getElementById("message");

    message.textContent =
        "Editing member information. Save your changes when finished.";

    message.style.display = "block";
}

// ========================================
// DELETE MEMBER
// ========================================

function deleteMember(id) {

    if(currentRole !== "admin") {
        alert("Only the administrator can delete member records.");
        return;
    }

    if(!confirm("Are you sure you want to delete this member?")) return;

    saveMembers(
        getMembers().filter(m => m.id !== id)
    );

    displaySelectedChurch();
}


// ========================================
// RESET MEMBER ACCOUNT PASSWORD
// ========================================

function resetMemberPassword(id) {

    if(currentRole !== "admin") {
        alert("Only administrators can reset member passwords.");
        return;
    }

    const accounts = getAccounts();

    const account = accounts.find(a => a.id === id);

    if(!account) {
        alert("Member account not found.");
        return;
    }

    if(!confirm(
        "Are you sure you want to reset the password for "+
        account.fullName+"?"
    )) return;

    const temporary = prompt(
        "ADMINISTRATOR PASSWORD RESET\n\n"+
        "Member: "+account.fullName+"\n"+
        "Username: "+account.username+"\n\n"+
        "Enter the temporary password you want to assign:"
    );

    if(temporary === null) return;

    if(temporary.trim().length < 6) {
        alert("The temporary password must contain at least 6 characters.");
        return;
    }

    const confirmTemporary = prompt("Confirm the temporary password:");

    if(confirmTemporary === null) return;

    if(temporary !== confirmTemporary) {
        alert("The temporary passwords do not match. Please try again.");
        return;
    }

    account.password = temporary;
    account.mustChangePassword = true;

    saveAccounts(accounts);

    displayMemberAccounts();

    alert(
        "PASSWORD RESET SUCCESSFUL!\n\n"+
        "Member: "+account.fullName+"\n"+
        "Username: "+account.username+"\n"+
        "Temporary Password: "+temporary+"\n\n"+
        "Give this password privately to the member.\n\n"+
        "The member must create a new password after logging in."
    );
}

// ========================================
// MANAGE MEMBER ACCOUNTS
// ========================================

function displayMemberAccounts() {

    if(currentRole !== "admin") return;

    const display = document.getElementById("accountManagementDisplay");

    const term = document.getElementById("accountSearch")
        .value.trim().toLowerCase();

    const accounts = getAccounts().filter(a =>
        (a.fullName || "").toLowerCase().includes(term) ||
        (a.username || "").toLowerCase().includes(term)
    );

    display.replaceChildren();

    if(!accounts.length) {

        const p = document.createElement("p");

        p.className = "empty-message";
        p.textContent = "No member accounts found.";

        display.appendChild(p);

        return;
    }

    const table = document.createElement("table");

    table.className = "account-management-table";

    const thead = document.createElement("thead");

    const tr = document.createElement("tr");

    ["No.","Full Name","Username","Password","Actions"].forEach(label => {

        const th = document.createElement("th");

        th.textContent = label;

        tr.appendChild(th);
    });

    thead.appendChild(tr);

    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    accounts.forEach((account,index) => {

        const row = document.createElement("tr");

        [index+1,account.fullName,account.username,"••••••••"].forEach(value => {

            const td = document.createElement("td");

            td.textContent = value;

            row.appendChild(td);
        });

        const actions = document.createElement("td");

        actions.className = "account-actions";

        const edit = document.createElement("button");

        edit.className = "edit-button";
        edit.textContent = "Edit";
        edit.onclick = () => editMemberAccount(account.id);

        const reset = document.createElement("button");

        reset.className = "reset-button";
        reset.textContent = "Reset Password";
        reset.onclick = () => resetMemberPassword(account.id);

        const remove = document.createElement("button");

        remove.className = "delete-button";
        remove.textContent = "Delete";
        remove.onclick = () => deleteMemberAccount(account.id);

        actions.append(edit,reset,remove);

        row.appendChild(actions);

        tbody.appendChild(row);
    });

    table.appendChild(tbody);

    display.appendChild(table);
}

function editMemberAccount(id) {

    if(currentRole !== "admin") return;

    const accounts = getAccounts();

    const account = accounts.find(a => a.id === id);

    if(!account) return;

    const name = prompt("Edit full name:",account.fullName);

    if(name === null) return;

    const username = prompt("Edit username:",account.username);

    if(username === null) return;

    const password = prompt(
        "Enter a new password, or leave blank to keep the current password:"
    );

    if(password === null) return;

    const cleanName = name.trim();
    const cleanUsername = username.trim();

    if(
        !cleanName ||
        cleanUsername.length < 4 ||
        cleanUsername.length > 30
    ) {
        alert("Please enter a name and a username between 4 and 30 characters.");
        return;
    }

    if(accounts.some(a =>
        a.id !== id &&
        a.username.toLowerCase() === cleanUsername.toLowerCase()
    )) {
        alert("That username is already used by another account.");
        return;
    }

    if(password && password.length < 6) {
        alert("New password must be at least 6 characters long.");
        return;
    }

    account.fullName = cleanName;
    account.username = cleanUsername;

    if(password) {
        account.password = password;
        account.mustChangePassword = false;
    }

    saveAccounts(accounts);

    displayMemberAccounts();
}

function deleteMemberAccount(id) {

    if(currentRole !== "admin") return;

    if(!confirm("Are you sure you want to delete this member account?")) {
        return;
    }

    saveAccounts(
        getAccounts().filter(a => a.id !== id)
    );

    displayMemberAccounts();
}

document.getElementById("accountSearch").addEventListener(
    "input",
    displayMemberAccounts
);

// ========================================
// EXCEL / CSV DATABASE
// ========================================

const membershipHeaders = [
    "id",
    "region",
    "district",
    "church",
    "pastor",
    "category",
    "lastName",
    "firstName",
    "middleName",
    "age",
    "birthday",
    "contact",
    "address"
];

function checkExcelAdminAccess() {

    if(currentRole !== "admin") {

        alert("Access denied. Only administrators can use Excel/CSV tools.");

        return false;
    }

    return true;
}

function getLatestMembershipData() {

    const pastors = getPastors();

    return getMembers().map(member => {

        const key = member.region+"|"+member.district+"|"+member.church;

        return {
            id:member.id,
            region:member.region || "",
            district:member.district || "",
            church:member.church || "",
            pastor:pastors[key] || "",
            category:member.category || "",
            lastName:member.lastName || "",
            firstName:member.firstName || "",
            middleName:member.middleName || "",
            age:member.age || "",
            birthday:member.birthday || "",
            contact:member.contact || "",
            address:member.address || ""
        };
    });
}

// ========================================
// CREATE EXCEL WORKBOOK
// ========================================

function createMembershipWorkbook(data) {

    if(typeof XLSX === "undefined") {
        throw new Error(
            "Excel library is unavailable. Please check your internet connection."
        );
    }

    const workbook = XLSX.utils.book_new();

    const rows = [
        membershipHeaders,
        ...data.map(m => membershipHeaders.map(h => m[h] ?? ""))
    ];

    const sheet = XLSX.utils.aoa_to_sheet(rows);

    sheet["!cols"] = [
        {wch:15},
        {wch:15},
        {wch:15},
        {wch:24},
        {wch:24},
        {wch:15},
        {wch:20},
        {wch:20},
        {wch:20},
        {wch:10},
        {wch:15},
        {wch:18},
        {wch:35}
    ];

    XLSX.utils.book_append_sheet(workbook,sheet,"Members");

    const pastors = getPastors();

    const pastorRows = [
        ["region","district","church","pastor"],
        ...Object.entries(pastors).map(([key,pastor]) => [
            ...key.split("|"),
            pastor || ""
        ])
    ];

    const pastorSheet = XLSX.utils.aoa_to_sheet(pastorRows);

    XLSX.utils.book_append_sheet(
        workbook,
        pastorSheet,
        "Pastor Assignments"
    );

    return workbook;
}

// ========================================
// DOWNLOAD BLANK EXCEL
// ========================================

function downloadBlankExcel() {

    if(!checkExcelAdminAccess()) return;

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet([membershipHeaders]),
        "Members"
    );

    XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet([
            ["region","district","church","pastor"]
        ]),
        "Pastor Assignments"
    );

    XLSX.writeFile(
        workbook,
        "COG_Membership_Blank_Template.xlsx"
    );
}

// ========================================
// CSV FUNCTIONS
// ========================================

function escapeCSV(value) {

    return '"'+String(value ?? "").replace(/"/g,'""')+'"';
}

function downloadCSVContent(content,filename) {

    const blob = new Blob(
        ["\uFEFF"+content],
        {type:"text/csv;charset=utf-8;"}
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url),1000);
}

function downloadBlankCSV() {

    if(!checkExcelAdminAccess()) return;

    downloadCSVContent(
        membershipHeaders.join(",")+"\r\n",
        "COG_Membership_Blank_Template.csv"
    );
}

// ========================================
// EXPORT LATEST EXCEL
// ========================================

function exportLatestExcel() {

    if(!checkExcelAdminAccess()) return;

    try {

        XLSX.writeFile(
            createMembershipWorkbook(getLatestMembershipData()),
            "COG_Latest_Membership_Records.xlsx"
        );

    } catch(error) {

        alert("Excel export failed: "+error.message);
    }
}

// ========================================
// EXPORT LATEST CSV
// ========================================

function exportLatestCSV() {

    if(!checkExcelAdminAccess()) return;

    const data = getLatestMembershipData();

    const rows = [
        membershipHeaders.map(escapeCSV).join(","),

        ...data.map(m =>
            membershipHeaders.map(h => escapeCSV(m[h])).join(",")
        )
    ];

    downloadCSVContent(
        rows.join("\r\n"),
        "COG_Latest_Membership_Records.csv"
    );
}

// ========================================
// PREVIEW LATEST RECORDS
// ========================================

function previewLatestRecords() {

    if(currentRole !== "admin") return;

    const data = getLatestMembershipData();

    const preview = document.getElementById("excelPreview");

    preview.replaceChildren();

    if(!data.length) {

        const p = document.createElement("p");

        p.className = "empty-message";
        p.textContent = "No membership records available.";

        preview.appendChild(p);

        return;
    }

    const table = document.createElement("table");

    table.className = "member-table";

    const thead = document.createElement("thead");

    const header = document.createElement("tr");

    membershipHeaders.forEach(h => {

        const th = document.createElement("th");

        th.textContent = h;

        header.appendChild(th);
    });

    thead.appendChild(header);

    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    data.forEach(member => {

        const row = document.createElement("tr");

        membershipHeaders.forEach(h => {

            const td = document.createElement("td");

            td.textContent = member[h] ?? "";

            row.appendChild(td);
        });

        tbody.appendChild(row);
    });

    table.appendChild(tbody);

    preview.appendChild(table);

    const count = document.createElement("p");

    count.className = "subtitle";

    count.textContent =
        "Total latest membership records: "+data.length;

    preview.appendChild(count);
}

// ========================================
// ORGANIZED REGION / DISTRICT / CHURCH
// ========================================

// GET GROUPED RECORDS

function getOrganizedGroups(level) {

    const data = getLatestMembershipData();

    const groups = [];

    if(level === "region") {

        Object.keys(churchData).forEach(region => {

            groups.push({
                title:region,
                region,
                members:data.filter(m => m.region === region)
            });
        });
    }

    else if(level === "district") {

        Object.entries(churchData).forEach(([region,districts]) => {

            Object.keys(districts).forEach(district => {

                groups.push({
                    title:region+" - "+district,
                    region,
                    district,
                    members:data.filter(m =>
                        m.region === region &&
                        m.district === district
                    )
                });
            });
        });
    }

    else if(level === "church") {

        Object.entries(churchData).forEach(([region,districts]) => {

            Object.entries(districts).forEach(([district,churches]) => {

                churches.forEach(church => {

                    groups.push({
                        title:church,
                        region,
                        district,
                        church,
                        members:data.filter(m =>
                            m.region === region &&
                            m.district === district &&
                            m.church === church
                        )
                    });
                });
            });
        });
    }

    return groups;
}

// CLEAN EXCEL SHEET NAME

function cleanSheetName(name,usedNames) {

    let clean = String(name)
        .replace(/[\\/?*[\]:]/g,"-")
        .substring(0,31);

    if(!clean) clean = "Report";

    let result = clean;

    let counter = 1;

    while(usedNames.has(result)) {

        const suffix = "-"+counter++;

        result = clean.substring(0,31-suffix.length)+suffix;
    }

    usedNames.add(result);

    return result;
}

// ========================================
// GROUPED EXCEL EXPORT
// ========================================

function exportGroupedExcel(level) {

    if(!checkExcelAdminAccess()) return;

    try {

        if(typeof XLSX === "undefined") {
            throw new Error("Excel library is unavailable.");
        }

        const groups = getOrganizedGroups(level);

        const workbook = XLSX.utils.book_new();

        const usedNames = new Set();

        groups.forEach(group => {

            const rows = [
                ["COG GLOBAL COMMUNITY MISSION INC."],
                ["MEMBERSHIP RECORDS"],
                [group.title],
                ["Total Members: "+group.members.length],
                [],
                membershipHeaders,
                ...group.members.map(m =>
                    membershipHeaders.map(h => m[h] ?? "")
                )
            ];

            const sheet = XLSX.utils.aoa_to_sheet(rows);

            sheet["!cols"] = [
                {wch:15},
                {wch:15},
                {wch:15},
                {wch:24},
                {wch:24},
                {wch:15},
                {wch:20},
                {wch:20},
                {wch:20},
                {wch:10},
                {wch:15},
                {wch:18},
                {wch:35}
            ];

            XLSX.utils.book_append_sheet(
                workbook,
                sheet,
                cleanSheetName(group.title,usedNames)
            );
        });

        if(!groups.length) {

            const sheet = XLSX.utils.aoa_to_sheet([
                ["No groups available"]
            ]);

            XLSX.utils.book_append_sheet(
                workbook,
                sheet,
                "Report"
            );
        }

        const label = level.charAt(0).toUpperCase()+level.slice(1);

        XLSX.writeFile(
            workbook,
            "COG_Membership_By_"+label+".xlsx"
        );

    } catch(error) {

        alert("Excel report failed: "+error.message);
    }
}

// ========================================
// GROUPED CSV EXPORT
// ========================================

function exportGroupedCSV(level) {

    if(!checkExcelAdminAccess()) return;

    const groups = getOrganizedGroups(level);

    const rows = [];

    rows.push(escapeCSV("COG GLOBAL COMMUNITY MISSION INC."));

    rows.push(
        escapeCSV("MEMBERSHIP RECORDS BY "+level.toUpperCase())
    );

    groups.forEach(group => {

        rows.push("");

        rows.push(escapeCSV(group.title));

        rows.push(
            escapeCSV("Total Members: "+group.members.length)
        );

        rows.push(
            membershipHeaders.map(escapeCSV).join(",")
        );

        group.members.forEach(member => {

            rows.push(
                membershipHeaders.map(h =>
                    escapeCSV(member[h])
                ).join(",")
            );
        });
    });

    const label = level.charAt(0).toUpperCase()+level.slice(1);

    downloadCSVContent(
        rows.join("\r\n"),
        "COG_Membership_By_"+label+".csv"
    );
}

// ========================================
// HTML ESCAPING FOR PRINT
// ========================================

function escapeReportHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g,c => ({
        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#39;"
    })[c]);
}

// ========================================
// PRINT GROUPED RECORDS
// ========================================

function printGroupedRecords(level) {

    if(!checkExcelAdminAccess()) return;

    const groups = getOrganizedGroups(level);

    const printWindow = window.open(
        "",
        "_blank",
        "width=1200,height=800"
    );

    if(!printWindow) {

        alert("Please allow pop-ups to print the membership reports.");

        return;
    }

    let reportHTML = "";

    groups.forEach(group => {

        const pastorText = group.members.length
            ? (group.members[0].pastor || "Not yet assigned")
            : (
                getPastors()[
                    group.region+"|"+
                    (group.district || "")+"|"+
                    (group.church || "")
                ] || "Not yet assigned"
            );

        reportHTML += `
        <section class="report-section">

        <h2>${escapeReportHTML(group.title)}</h2>

        <p><strong>Region:</strong> ${escapeReportHTML(group.region || "-")}</p>

        <p><strong>District:</strong> ${escapeReportHTML(group.district || "All Districts")}</p>

        <p><strong>Church:</strong> ${escapeReportHTML(group.church || "All Churches")}</p>

        <p><strong>Pastor:</strong> ${escapeReportHTML(pastorText)}</p>

        <p><strong>Total Members:</strong> ${group.members.length}</p>

        <table>
        <thead>
        <tr>
            <th>No.</th>
            <th>Full Name</th>
            <th>Category</th>
            <th>Age</th>
            <th>Birthday</th>
            <th>Contact</th>
            <th>Home Address</th>
        </tr>
        </thead>

        <tbody>

        ${group.members.map((m,i) => {

            const name = [
                m.firstName,
                m.middleName,
                m.lastName
            ].filter(Boolean).join(" ");

            return `
            <tr>
                <td>${i+1}</td>
                <td>${escapeReportHTML(name)}</td>
                <td>${escapeReportHTML(m.category)}</td>
                <td>${escapeReportHTML(m.age)}</td>
                <td>${escapeReportHTML(m.birthday)}</td>
                <td>${escapeReportHTML(m.contact)}</td>
                <td>${escapeReportHTML(m.address)}</td>
            </tr>
            `;

        }).join("")}

        ${group.members.length === 0
            ? '<tr><td colspan="7">No membership records available.</td></tr>'
            : ""}

        </tbody>
        </table>

        </section>
        `;
    });

    const label = level.toUpperCase();

    printWindow.document.open();

    printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>

    <meta charset="UTF-8">

    <title>COG Membership Records - ${label}</title>

    <style>

    * {
        box-sizing: border-box;
    }

    body {
        font-family: Arial, sans-serif;
        color: #222;
        padding: 20px;
    }

    h1 {
        text-align: center;
        color: #173b63;
        font-size: 22px;
        margin-bottom: 5px;
    }

    .subtitle {
        text-align: center;
        margin-bottom: 30px;
    }

    h2 {
        color: #173b63;
        border-bottom: 2px solid #173b63;
        padding-bottom: 8px;
        font-size: 17px;
    }

    p {
        font-size: 12px;
        margin: 6px 0;
    }

    .report-section {
        margin-bottom: 35px;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10px;
        margin-top: 15px;
    }

    th,td {
        border: 1px solid #777;
        padding: 7px;
        text-align: left;
        overflow-wrap: anywhere;
    }

    th {
        background: #e8f0f8;
        color: #173b63;
    }

    tr {
        page-break-inside: avoid;
    }

    @page {
        size: landscape;
        margin: 12mm;
    }

    @media print {

        body {
            padding: 0;
        }

        .report-section {
            page-break-after: always;
        }

        .report-section:last-child {
            page-break-after: auto;
        }
    }

    </style>

    </head>

    <body>

    <h1>COG GLOBAL COMMUNITY MISSION INC.</h1>

    <p class="subtitle">MEMBERSHIP RECORDS BY ${label}</p>

    ${reportHTML}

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

// ========================================
// NORMALIZE IMPORTED MEMBER
// ========================================

function normalizeImportedMember(row,existingMember) {

    const id = row.id !== undefined && row.id !== ""
        ? String(row.id).trim()
        : "";

    const region = String(row.region || "").trim();

    const district = String(row.district || "").trim();

    const church = String(row.church || "").trim();

    const category = String(row.category || "").trim();

    if(!region || !district || !church || !category) {

        throw new Error(
            "A member record is missing its region, district, church, or category."
        );
    }

    if(!(churchData[region]?.[district] || []).includes(church)) {

        throw new Error(
            "Invalid church selection: "+church+
            " ("+region+" / "+district+")."
        );
    }

    if(!["Children","Youth","Women","Men"].includes(category)) {

        throw new Error("Invalid membership category: "+category);
    }

    return {

        id:existingMember
            ? existingMember.id
            : (id || Date.now()+Math.floor(Math.random()*100000)),

        region,
        district,
        church,
        category,

        lastName:String(row.lastName || "").trim(),
        firstName:String(row.firstName || "").trim(),
        middleName:String(row.middleName || "").trim(),

        age:String(row.age || "").trim(),
        birthday:String(row.birthday || "").trim(),

        contact:String(row.contact || "").trim(),
        address:String(row.address || "").trim()
    };
}

// ========================================
// IMPORT EXCEL / CSV
// ========================================

async function importMembershipFile() {

    if(!checkExcelAdminAccess()) return;

    const fileInput = document.getElementById("membershipImportFile");

    const message = document.getElementById("importMessage");

    const file = fileInput.files[0];

    message.style.display = "block";

    message.style.color = "#c62828";

    if(!file) {

        message.textContent =
            "Please select an Excel or CSV file first.";

        return;
    }

    try {

        if(typeof XLSX === "undefined") {

            throw new Error(
                "Excel library is unavailable. Check your internet connection."
            );
        }

        const extension = file.name.split(".").pop().toLowerCase();

        if(!["xlsx","xls","csv"].includes(extension)) {

            throw new Error(
                "Please select a valid Excel or CSV file."
            );
        }

        const buffer = await file.arrayBuffer();

        const workbook = XLSX.read(buffer,{
            type:"array",
            cellDates:false
        });

        const sheet =
            workbook.Sheets["Members"] ||
            workbook.Sheets[workbook.SheetNames[0]];

        if(!sheet) {

            throw new Error("No membership worksheet was found.");
        }

        const rows = XLSX.utils.sheet_to_json(sheet,{
            defval:"",
            raw:false
        });

        if(!rows.length) {

            throw new Error(
                "The selected file contains no member records."
            );
        }

        const existingMembers = getMembers();

        const updatedMembers = [...existingMembers];

        const importedIds = new Set();

        const pastors = getPastors();

        let added = 0;

        let updated = 0;

        const prepared = rows.map(row => {

            const id = row.id !== undefined && row.id !== ""
                ? String(row.id).trim()
                : "";

            if(id && importedIds.has(id)) {

                throw new Error("Duplicate member ID found: "+id);
            }

            if(id) importedIds.add(id);

            const existing = id
                ? existingMembers.find(m => String(m.id) === id)
                : null;

            return {

                member:normalizeImportedMember(row,existing),

                pastor:String(row.pastor || "").trim(),

                existing
            };
        });

        prepared.forEach(item => {

            const member = item.member;

            if(item.existing) {

                const index = updatedMembers.findIndex(
                    m => m.id === item.existing.id
                );

                updatedMembers[index] = member;

                updated++;

            } else {

                updatedMembers.push(member);

                added++;
            }

            const key =
                member.region+"|"+
                member.district+"|"+
                member.church;

            if(item.pastor) {
                pastors[key] = item.pastor;
            }
        });

        if(!confirm(
            "Import summary:\n\n"+
            "New members: "+added+"\n"+
            "Updated members: "+updated+
            "\n\nContinue and save these changes?"
        )) return;

        saveMembers(updatedMembers);

        savePastors(pastors);

        fileInput.value = "";

        message.style.color = "#087443";

        message.textContent =
            "Import successful! "+
            added+" new members added and "+
            updated+" existing members updated.";

        previewLatestRecords();

        displaySelectedChurch();

    } catch(error) {

        message.style.color = "#c62828";

        message.textContent =
            "Import failed: "+error.message;
    }
}

// ========================================
// INITIALIZE DROPDOWNS
// ========================================

populateDropdown("regDistrict",[],"Select District");

populateDropdown("regChurch",[],"Select Church");

populateDropdown("recDistrict",[],"Select District");

populateDropdown("recChurch",[],"Select Church");

updateRegistrationPastor();

// ========================================
// RESTORE SESSION
// ========================================

(function restoreSessionAndPage() {

    let saved = null;

    try {

        saved = JSON.parse(
            sessionStorage.getItem(ACTIVE_SESSION_KEY) || "null"
        );

    } catch(e) {

        saved = null;
    }

    if(saved && saved.role === "admin") {

        currentRole = "admin";

        currentMemberAccountId = null;

        recordsUnlocked = true;

    } else if(saved && saved.role === "member") {

        const account = getAccounts().find(
            a => a.id === saved.accountId
        );

        if(account) {

            currentRole = "member";

            currentMemberAccountId = account.id;

            recordsUnlocked = false;

        } else {

            sessionStorage.removeItem(ACTIVE_SESSION_KEY);

            sessionStorage.removeItem(CURRENT_PAGE_KEY);
        }

    } else {

        sessionStorage.removeItem(ACTIVE_SESSION_KEY);

        sessionStorage.removeItem(CURRENT_PAGE_KEY);
    }

    applyRolePermissions();

    let target = "loginPage";

    if(currentRole === "admin") {

        const savedPage = sessionStorage.getItem(CURRENT_PAGE_KEY);

        const allowed = [
            "homePage",
            "registerPage",
            "recordsPage",
            "manageAccountsPage",
            "excelCsvPage"
        ];

        target = allowed.includes(savedPage)
            ? savedPage
            : "homePage";

    } else if(currentRole === "member") {

        const account = getAccounts().find(
            a => a.id === currentMemberAccountId
        );

        target = account && account.mustChangePassword
            ? "resetPasswordPage"
            : "registerPage";
    }

    showPage(target,{replaceHistory:true});

})();
