(function () {
  "use strict";

  const CFG = window.WCE_FINDIT_CONFIG || {};
  const OWNER_NAME = CFG.OWNER_NAME || "[Website Owner Name]";
  const COLLEGE_DOMAIN = (CFG.COLLEGE_DOMAIN || "walchandsangli.ac.in").toLowerCase();
  const SUPABASE_URL = (CFG.SUPABASE_URL || "").trim();
  const SUPABASE_ANON_KEY = (CFG.SUPABASE_ANON_KEY || "").trim();
  const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
  const CATEGORIES = [
    "Electronics",
    "IDs & Cards",
    "Books & Notes",
    "Keys & Accessories",
    "Bottles & Bags",
    "Clothing",
    "Other"
  ];

  const isSupabaseConfigured =
    Boolean(window.supabase) &&
    SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("YOUR_SUPABASE_URL") &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY");

  const supabaseClient = isSupabaseConfigured
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  // State
  let isPreviewMode = false;
  let currentUser = null;
  let reports = [];
  let claims = [];
  let authMode = "signin"; // "signin" | "signup"
  let activeScope = "all"; // "all" | "mine"
  let activeType = "all"; // "all" | "found" | "lost"
  let activeCategory = "all";
  let activeStatus = "active"; // "active" | "all" | "resolved"
  let searchQuery = "";
  let pendingPhotoBlob = null;
  let pendingPhotoPreviewUrl = "";
  let isCompressing = false;
  let activeClaimTarget = null;
  let toastTimer = null;

  // Preview sample data (used only in UI Preview mode before Supabase is connected)
  const PREVIEW_USER = {
    id: "preview-user-1",
    email: "student.demo@" + COLLEGE_DOMAIN,
    user_metadata: { full_name: "WCE Preview Student" }
  };

  function getInitialPreviewReports() {
    return [
      {
        id: "prev-1",
        user_id: "preview-other-1",
        user_email: "ananya.k@" + COLLEGE_DOMAIN,
        poster_name: "Ananya K.",
        type: "found",
        item_name: "Black Lenovo Laptop Charger (65W)",
        category: "Electronics",
        campus_area: "Main Library Reading Hall",
        item_date: getTodayDate(),
        description: "Found near power socket row 3 on the first floor. Kept safely with me.",
        photo_url: "",
        photo_path: "",
        status: "active",
        created_at: new Date().toISOString()
      },
      {
        id: "prev-2",
        user_id: "preview-other-2",
        user_email: "rohan.p@" + COLLEGE_DOMAIN,
        poster_name: "Rohan P.",
        type: "lost",
        item_name: "Blue Steel Water Bottle",
        category: "Bottles & Bags",
        campus_area: "Tilak Hall / Auditorium",
        item_date: getTodayDate(),
        description: "Lost after afternoon seminar. Has a small white WCE coding club sticker.",
        photo_url: "",
        photo_path: "",
        status: "active",
        created_at: new Date(Date.now() - 3600000).toISOString()
      },
      {
        id: "prev-3",
        user_id: PREVIEW_USER.id,
        user_email: PREVIEW_USER.email,
        poster_name: PREVIEW_USER.user_metadata.full_name,
        type: "found",
        item_name: "Scientific Calculator fx-991EX",
        category: "Electronics",
        campus_area: "Academic Complex Room 12",
        item_date: getTodayDate(),
        description: "Left on desk after morning lab. Message me with the sticker color on the back.",
        photo_url: "",
        photo_path: "",
        status: "active",
        created_at: new Date(Date.now() - 7200000).toISOString()
      }
    ];
  }

  // DOM refs
  const ownerNameHero = document.getElementById("owner-name-hero");
  const ownerNameFooter = document.getElementById("owner-name-footer");
  const modeDot = document.getElementById("mode-dot");
  const modeChipText = document.getElementById("mode-chip-text");
  const userEmailPill = document.getElementById("user-email-pill");
  const signOutBtn = document.getElementById("sign-out-btn");
  const setupBanner = document.getElementById("setup-banner");
  const enterPreviewBtn = document.getElementById("enter-preview-btn");

  const authSection = document.getElementById("auth-section");
  const appDashboard = document.getElementById("app-dashboard");

  const googleLoginBtn = document.getElementById("google-login-btn");
  const tabSignin = document.getElementById("tab-signin");
  const tabSignup = document.getElementById("tab-signup");
  const emailAuthForm = document.getElementById("email-auth-form");
  const authNameWrap = document.getElementById("auth-name-wrap");
  const authNameInput = document.getElementById("auth-name");
  const authEmailInput = document.getElementById("auth-email");
  const authPasswordInput = document.getElementById("auth-password");
  const authErrorEl = document.getElementById("auth-error");
  const authSuccessEl = document.getElementById("auth-success");
  const emailAuthSubmit = document.getElementById("email-auth-submit");

  const statTotalEl = document.getElementById("stat-total");
  const statFoundEl = document.getElementById("stat-found");
  const statLostEl = document.getElementById("stat-lost");
  const statResolvedEl = document.getElementById("stat-resolved");

  const openFoundBtn = document.getElementById("open-found-btn");
  const openLostBtn = document.getElementById("open-lost-btn");
  const scopeButtons = Array.from(document.querySelectorAll("[data-scope]"));
  const typeButtons = Array.from(document.querySelectorAll("[data-type]"));
  const searchInput = document.getElementById("search-input");
  const categoryFilter = document.getElementById("category-filter");
  const statusFilter = document.getElementById("status-filter");
  const resultsSummary = document.getElementById("results-summary");
  const refreshBtn = document.getElementById("refresh-btn");
  const reportsGrid = document.getElementById("reports-grid");
  const emptyState = document.getElementById("empty-state");
  const clearFiltersBtn = document.getElementById("clear-filters-btn");
  const emptyPostBtn = document.getElementById("empty-post-btn");

  const reportDialog = document.getElementById("report-dialog");
  const reportDialogTitle = document.getElementById("report-dialog-title");
  const closeReportDialogBtn = document.getElementById("close-report-dialog");
  const cancelReportBtn = document.getElementById("cancel-report-btn");
  const reportForm = document.getElementById("report-form");
  const typeRadios = Array.from(reportForm.querySelectorAll('input[name="reportType"]'));
  const itemNameInput = document.getElementById("item-name");
  const itemCategorySelect = document.getElementById("item-category");
  const itemDateInput = document.getElementById("item-date");
  const itemAreaInput = document.getElementById("item-area");
  const itemDescriptionInput = document.getElementById("item-description");
  const itemPhotoInput = document.getElementById("item-photo");
  const photoErrorEl = document.getElementById("photo-error");
  const photoPreviewBox = document.getElementById("photo-preview-box");
  const photoPreviewImg = document.getElementById("photo-preview-img");
  const photoPreviewInfo = document.getElementById("photo-preview-info");
  const removePhotoBtn = document.getElementById("remove-photo-btn");
  const formErrorEl = document.getElementById("form-error");
  const submitReportBtn = document.getElementById("submit-report-btn");

  const claimDialog = document.getElementById("claim-dialog");
  const closeClaimDialogBtn = document.getElementById("close-claim-dialog");
  const cancelClaimBtn = document.getElementById("cancel-claim-btn");
  const claimForm = document.getElementById("claim-form");
  const claimTargetInfo = document.getElementById("claim-target-info");
  const claimMessageInput = document.getElementById("claim-message");
  const claimErrorEl = document.getElementById("claim-error");
  const submitClaimBtn = document.getElementById("submit-claim-btn");

  const viewClaimsDialog = document.getElementById("view-claims-dialog");
  const closeViewClaimsBtn = document.getElementById("close-view-claims");
  const okViewClaimsBtn = document.getElementById("ok-view-claims");
  const viewClaimsList = document.getElementById("view-claims-list");

  const toastEl = document.getElementById("toast");

  function getTodayDate() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "";
    const parts = String(isoDate).split("T")[0].split("-");
    if (parts.length !== 3) return isoDate;
    const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(dateObj.getTime())) return isoDate;
    return dateObj.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function isAllowedCollegeEmail(email) {
    if (typeof email !== "string") return false;
    const normalized = email.trim().toLowerCase();
    const regex = new RegExp("^[^@\\s]+@" + COLLEGE_DOMAIN.replace(/\./g, "\\.") + "$");
    return regex.test(normalized);
  }

  function isSafePhotoUrl(url) {
    if (typeof url !== "string" || !url) return false;
    return url.startsWith("https://") || url.startsWith("blob:") || url.startsWith("data:image/");
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 4200);
  }

  function populateCategories() {
    CATEGORIES.forEach(function (cat) {
      const filterOpt = document.createElement("option");
      filterOpt.value = cat;
      filterOpt.textContent = cat;
      categoryFilter.appendChild(filterOpt);

      const formOpt = document.createElement("option");
      formOpt.value = cat;
      formOpt.textContent = cat;
      itemCategorySelect.appendChild(formOpt);
    });
  }

  function setAuthMode(mode) {
    authMode = mode;
    const isSignup = mode === "signup";
    tabSignin.setAttribute("aria-selected", isSignup ? "false" : "true");
    tabSignup.setAttribute("aria-selected", isSignup ? "true" : "false");
    authNameWrap.hidden = !isSignup;
    authNameInput.required = isSignup;
    authPasswordInput.autocomplete = isSignup ? "new-password" : "current-password";
    emailAuthSubmit.textContent = isSignup ? "Create College Account" : "Sign in with College Email";
    authErrorEl.hidden = true;
    authSuccessEl.hidden = true;
  }

  function updateHeaderState() {
    if (isPreviewMode) {
      modeDot.className = "live-dot preview";
      modeChipText.textContent = "UI Preview Mode";
    } else if (isSupabaseConfigured) {
      modeDot.className = "live-dot";
      modeChipText.textContent = "Campus Live";
    } else {
      modeDot.className = "live-dot preview";
      modeChipText.textContent = "Backend Setup Needed";
    }

    if (currentUser) {
      userEmailPill.textContent = currentUser.email;
      userEmailPill.hidden = false;
      signOutBtn.hidden = false;
      authSection.hidden = true;
      appDashboard.hidden = false;
    } else {
      userEmailPill.hidden = true;
      signOutBtn.hidden = true;
      authSection.hidden = false;
      appDashboard.hidden = true;
    }
  }

  async function handleGoogleLogin() {
    authErrorEl.hidden = true;
    authSuccessEl.hidden = true;

    if (!isSupabaseConfigured) {
      authErrorEl.textContent =
        "Supabase backend is not connected yet. Add your Supabase URL & Key in config.js, or click 'Explore UI Preview' above.";
      authErrorEl.hidden = false;
      return;
    }

    googleLoginBtn.disabled = true;
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        queryParams: {
          hd: COLLEGE_DOMAIN,
          prompt: "select_account"
        }
      }
    });

    if (error) {
      googleLoginBtn.disabled = false;
      authErrorEl.textContent = error.message;
      authErrorEl.hidden = false;
    }
  }

  async function handleEmailAuth(event) {
    event.preventDefault();
    authErrorEl.hidden = true;
    authSuccessEl.hidden = true;

    const email = authEmailInput.value.trim().toLowerCase();
    const password = authPasswordInput.value;
    const fullName = authNameInput.value.trim();

    if (!isAllowedCollegeEmail(email)) {
      authErrorEl.textContent = "Please use your official @" + COLLEGE_DOMAIN + " college email address.";
      authErrorEl.hidden = false;
      return;
    }

    if (password.length < 6) {
      authErrorEl.textContent = "Password must be at least 6 characters.";
      authErrorEl.hidden = false;
      return;
    }

    if (!isSupabaseConfigured) {
      authErrorEl.textContent =
        "Supabase backend is not connected yet. Click 'Explore UI Preview' at the top to test the UI, or connect Supabase in config.js.";
      authErrorEl.hidden = false;
      return;
    }

    emailAuthSubmit.disabled = true;

    try {
      if (authMode === "signup") {
        if (!fullName) {
          authErrorEl.textContent = "Please enter your name.";
          authErrorEl.hidden = false;
          return;
        }
        const { data, error } = await supabaseClient.auth.signUp({
          email: email,
          password: password,
          options: {
            data: { full_name: fullName }
          }
        });
        if (error) {
          authErrorEl.textContent = error.message;
          authErrorEl.hidden = false;
          return;
        }
        if (data.session) {
          await onSignedIn(data.session.user);
        } else {
          authSuccessEl.textContent =
            "Verification email sent to " + email + ". Please check your inbox and then sign in.";
          authSuccessEl.hidden = false;
        }
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: email,
          password: password
        });
        if (error) {
          authErrorEl.textContent = error.message;
          authErrorEl.hidden = false;
          return;
        }
        if (data.user) {
          await onSignedIn(data.user);
        }
      }
    } finally {
      emailAuthSubmit.disabled = false;
    }
  }

  async function onSignedIn(user) {
    if (!user || !isAllowedCollegeEmail(user.email)) {
      if (supabaseClient) {
        await supabaseClient.auth.signOut();
      }
      currentUser = null;
      updateHeaderState();
      authErrorEl.textContent = "Access denied: Only @" + COLLEGE_DOMAIN + " emails are allowed.";
      authErrorEl.hidden = false;
      return;
    }

    isPreviewMode = false;
    currentUser = user;
    setupBanner.hidden = true;
    updateHeaderState();
    await loadCampusData();
  }

  async function handleSignOut() {
    if (isPreviewMode) {
      isPreviewMode = false;
      currentUser = null;
      reports = [];
      claims = [];
      if (!isSupabaseConfigured) setupBanner.hidden = false;
      updateHeaderState();
      return;
    }
    if (supabaseClient) {
      await supabaseClient.auth.signOut();
    }
    currentUser = null;
    reports = [];
    claims = [];
    updateHeaderState();
    showToast("Signed out.");
  }

  function enterPreviewMode() {
    isPreviewMode = true;
    currentUser = PREVIEW_USER;
    reports = getInitialPreviewReports();
    claims = [
      {
        id: "prev-claim-1",
        report_id: "prev-3",
        report_owner_id: PREVIEW_USER.id,
        claimer_id: "preview-other-9",
        claimer_email: "sneha.m@" + COLLEGE_DOMAIN,
        claimer_name: "Sneha M.",
        message: "Hi! It has a tiny blue dot sticker on the back cover. Can I collect it near the library?",
        created_at: new Date().toISOString()
      }
    ];
    setupBanner.hidden = true;
    updateHeaderState();
    renderDashboard();
    showToast("Preview Mode active — connect Supabase in config.js to go live for WCE!");
  }

  async function loadCampusData() {
    if (isPreviewMode) {
      renderDashboard();
      return;
    }
    if (!supabaseClient || !currentUser) return;

    refreshBtn.disabled = true;
    refreshBtn.textContent = "Loading...";

    try {
      const [reportsRes, claimsRes] = await Promise.all([
        supabaseClient.from("reports").select("*").order("created_at", { ascending: false }),
        supabaseClient.from("claims").select("*").order("created_at", { ascending: false })
      ]);

      if (reportsRes.error) {
        showToast("Could not load reports: " + reportsRes.error.message);
      } else {
        reports = reportsRes.data || [];
      }

      if (!claimsRes.error) {
        claims = claimsRes.data || [];
      }

      renderDashboard();
    } finally {
      refreshBtn.disabled = false;
      refreshBtn.textContent = "Refresh";
    }
  }

  function updateStats() {
    const total = reports.length;
    let foundActive = 0;
    let lostActive = 0;
    let resolved = 0;

    reports.forEach(function (r) {
      if (r.status === "resolved") {
        resolved += 1;
      } else if (r.type === "found") {
        foundActive += 1;
      } else {
        lostActive += 1;
      }
    });

    statTotalEl.textContent = String(total);
    statFoundEl.textContent = String(foundActive);
    statLostEl.textContent = String(lostActive);
    statResolvedEl.textContent = String(resolved);
  }

  function getFilteredReports() {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter(function (r) {
      if (activeScope === "mine" && currentUser && r.user_id !== currentUser.id) return false;
      if (activeType !== "all" && r.type !== activeType) return false;
      if (activeCategory !== "all" && r.category !== activeCategory) return false;
      if (activeStatus !== "all" && r.status !== activeStatus) return false;
      if (!q) return true;
      const hay = [r.item_name, r.category, r.campus_area, r.description, r.poster_name]
        .join(" ")
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function createMetaRow(label, value) {
    const li = document.createElement("li");
    const l = document.createElement("span");
    l.className = "meta-label";
    l.textContent = label + ":";
    const v = document.createElement("span");
    v.textContent = value;
    li.appendChild(l);
    li.appendChild(v);
    return li;
  }

  function buildCard(report, index) {
    const card = document.createElement("article");
    card.className = "report-card";
    card.style.animationDelay = Math.min(index * 45, 360) + "ms";

    if (isSafePhotoUrl(report.photo_url)) {
      const wrap = document.createElement("div");
      wrap.className = "report-photo-wrap";
      const img = document.createElement("img");
      img.className = "report-photo";
      img.src = report.photo_url;
      img.alt = "Photo of " + report.item_name;
      img.loading = "lazy";
      wrap.appendChild(img);
      card.appendChild(wrap);
    }

    const body = document.createElement("div");
    body.className = "report-body";

    const badges = document.createElement("div");
    badges.className = "report-badges";

    const typeBadge = document.createElement("span");
    typeBadge.className = "badge " + (report.type === "found" ? "badge-found" : "badge-lost");
    typeBadge.textContent = report.type === "found" ? "Found" : "Lost";
    badges.appendChild(typeBadge);

    const catBadge = document.createElement("span");
    catBadge.className = "badge badge-category";
    catBadge.textContent = report.category;
    badges.appendChild(catBadge);

    if (report.status === "resolved") {
      const resBadge = document.createElement("span");
      resBadge.className = "badge badge-resolved";
      resBadge.textContent = "Resolved";
      badges.appendChild(resBadge);
    }

    body.appendChild(badges);

    const title = document.createElement("h3");
    title.className = "report-title";
    title.textContent = report.item_name;
    body.appendChild(title);

    const meta = document.createElement("ul");
    meta.className = "report-meta";
    meta.appendChild(createMetaRow("Area", report.campus_area));
    meta.appendChild(createMetaRow("Date", formatDisplayDate(report.item_date)));
    meta.appendChild(createMetaRow("Posted by", report.poster_name + " (" + report.user_email + ")"));
    body.appendChild(meta);

    if (report.description) {
      const desc = document.createElement("p");
      desc.className = "report-desc";
      desc.textContent = report.description;
      body.appendChild(desc);
    }

    card.appendChild(body);

    const footer = document.createElement("div");
    footer.className = "report-footer";

    const isOwner = currentUser && report.user_id === currentUser.id;
    const reportClaims = claims.filter(function (c) {
      return c.report_id === report.id;
    });

    if (isOwner) {
      const claimsBtn = document.createElement("button");
      claimsBtn.type = "button";
      claimsBtn.className = "btn btn-secondary btn-sm";
      claimsBtn.textContent = "Claims (" + reportClaims.length + ")";
      claimsBtn.addEventListener("click", function () {
        openViewClaimsDialog(report, reportClaims);
      });

      const resolveBtn = document.createElement("button");
      resolveBtn.type = "button";
      resolveBtn.className = "btn btn-primary btn-sm";
      resolveBtn.textContent = report.status === "resolved" ? "Reopen" : "Mark Resolved";
      resolveBtn.addEventListener("click", function () {
        toggleResolveReport(report);
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-danger btn-sm";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", function () {
        deleteReport(report);
      });

      footer.appendChild(claimsBtn);
      footer.appendChild(resolveBtn);
      footer.appendChild(deleteBtn);
    } else if (report.status === "active") {
      const alreadyClaimed = reportClaims.some(function (c) {
        return currentUser && c.claimer_id === currentUser.id;
      });
      const claimBtn = document.createElement("button");
      claimBtn.type = "button";
      claimBtn.className = alreadyClaimed ? "btn btn-secondary" : "btn btn-primary";
      claimBtn.textContent = alreadyClaimed
        ? "Claim Sent"
        : report.type === "found"
          ? "I may own this"
          : "I spotted this";
      claimBtn.disabled = alreadyClaimed;
      claimBtn.addEventListener("click", function () {
        openClaimDialog(report);
      });
      footer.appendChild(claimBtn);
    }

    card.appendChild(footer);
    return card;
  }

  function renderDashboard() {
    updateStats();
    const list = getFilteredReports();
    reportsGrid.textContent = "";

    if (list.length === 0) {
      emptyState.hidden = false;
      resultsSummary.textContent = "Showing 0 of " + reports.length + " posts";
      return;
    }

    emptyState.hidden = true;
    resultsSummary.textContent = "Showing " + list.length + " of " + reports.length + " posts";

    const frag = document.createDocumentFragment();
    list.forEach(function (report, idx) {
      frag.appendChild(buildCard(report, idx));
    });
    reportsGrid.appendChild(frag);
  }

  function clearPhotoSelection() {
    if (pendingPhotoPreviewUrl && pendingPhotoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(pendingPhotoPreviewUrl);
    }
    pendingPhotoBlob = null;
    pendingPhotoPreviewUrl = "";
    isCompressing = false;
    itemPhotoInput.value = "";
    photoPreviewImg.removeAttribute("src");
    photoPreviewInfo.textContent = "";
    photoPreviewBox.hidden = true;
    photoErrorEl.hidden = true;
    photoErrorEl.textContent = "";
    submitReportBtn.disabled = false;
    submitReportBtn.textContent = "Publish Report";
  }

  function compressImageToBlob(file) {
    return new Promise(function (resolve, reject) {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = function () {
        URL.revokeObjectURL(objectUrl);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          reject(new Error("Invalid image."));
          return;
        }
        const scale = Math.min(1, 1000 / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          function (blob) {
            if (!blob) {
              reject(new Error("Compression failed."));
              return;
            }
            resolve(blob);
          },
          "image/jpeg",
          0.8
        );
      };

      img.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not decode image."));
      };

      img.src = objectUrl;
    });
  }

  async function handlePhotoChange() {
    photoErrorEl.hidden = true;
    const file = itemPhotoInput.files && itemPhotoInput.files[0];
    if (!file) {
      clearPhotoSelection();
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      clearPhotoSelection();
      photoErrorEl.textContent = "Image exceeds 8 MB (" + formatBytes(file.size) + "). Choose a smaller photo.";
      photoErrorEl.hidden = false;
      return;
    }
    if (file.type && !file.type.startsWith("image/")) {
      clearPhotoSelection();
      photoErrorEl.textContent = "Please choose a valid image file.";
      photoErrorEl.hidden = false;
      return;
    }

    isCompressing = true;
    submitReportBtn.disabled = true;
    submitReportBtn.textContent = "Compressing photo...";

    try {
      const blob = await compressImageToBlob(file);
      if (pendingPhotoPreviewUrl && pendingPhotoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(pendingPhotoPreviewUrl);
      }
      pendingPhotoBlob = blob;
      pendingPhotoPreviewUrl = URL.createObjectURL(blob);
      photoPreviewImg.src = pendingPhotoPreviewUrl;
      photoPreviewInfo.textContent =
        "Compressed: " + formatBytes(file.size) + " -> " + formatBytes(blob.size);
      photoPreviewBox.hidden = false;
    } catch (err) {
      clearPhotoSelection();
      photoErrorEl.textContent = "Could not read this image. Please try JPG, PNG, or WebP.";
      photoErrorEl.hidden = false;
    } finally {
      isCompressing = false;
      submitReportBtn.disabled = false;
      submitReportBtn.textContent = "Publish Report";
    }
  }

  function openReportDialog(initialType) {
    reportForm.reset();
    clearPhotoSelection();
    formErrorEl.hidden = true;
    itemDateInput.value = getTodayDate();
    typeRadios.forEach(function (r) {
      r.checked = r.value === initialType;
    });
    reportDialogTitle.textContent = initialType === "found" ? "Post Found Item" : "Report Lost Item";
    reportDialog.showModal();
    itemNameInput.focus();
  }

  async function handlePublishReport(event) {
    event.preventDefault();
    formErrorEl.hidden = true;

    if (isCompressing) {
      formErrorEl.textContent = "Please wait for image compression to finish.";
      formErrorEl.hidden = false;
      return;
    }

    const typeRadio = typeRadios.find(function (r) {
      return r.checked;
    });
    const reportType = typeRadio ? typeRadio.value : "found";
    const itemName = itemNameInput.value.trim();
    const category = itemCategorySelect.value;
    const area = itemAreaInput.value.trim();
    const itemDate = itemDateInput.value;
    const description = itemDescriptionInput.value.trim();

    if (!itemName || !category || !area || !itemDate) {
      formErrorEl.textContent = "Please fill in all required fields (*).";
      formErrorEl.hidden = false;
      return;
    }

    submitReportBtn.disabled = true;
    submitReportBtn.textContent = "Publishing...";

    try {
      let photoUrl = "";
      let photoPath = "";

      if (pendingPhotoBlob) {
        if (isPreviewMode) {
          photoUrl = URL.createObjectURL(pendingPhotoBlob);
        } else {
          const path =
            currentUser.id + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
          const uploadRes = await supabaseClient.storage
            .from("item-photos")
            .upload(path, pendingPhotoBlob, { contentType: "image/jpeg" });

          if (uploadRes.error) {
            formErrorEl.textContent = "Photo upload failed: " + uploadRes.error.message;
            formErrorEl.hidden = false;
            return;
          }
          photoPath = path;
          const pub = supabaseClient.storage.from("item-photos").getPublicUrl(path);
          photoUrl = pub.data.publicUrl;
        }
      }

      const posterName =
        (currentUser.user_metadata && currentUser.user_metadata.full_name) ||
        currentUser.email.split("@")[0];

      const row = {
        user_id: currentUser.id,
        user_email: currentUser.email,
        poster_name: posterName,
        type: reportType,
        item_name: itemName,
        category: category,
        campus_area: area,
        item_date: itemDate,
        description: description,
        photo_url: photoUrl,
        photo_path: photoPath,
        status: "active"
      };

      if (isPreviewMode) {
        row.id = "prev-" + Date.now();
        row.created_at = new Date().toISOString();
        reports = [row].concat(reports);
        reportDialog.close();
        renderDashboard();
        showToast("Preview post added!");
        return;
      }

      const insertRes = await supabaseClient.from("reports").insert(row).select().single();
      if (insertRes.error) {
        formErrorEl.textContent = "Could not save report: " + insertRes.error.message;
        formErrorEl.hidden = false;
        return;
      }

      reports = [insertRes.data].concat(reports);
      reportDialog.close();
      renderDashboard();
      showToast("Report published to campus feed!");
    } finally {
      submitReportBtn.disabled = false;
      submitReportBtn.textContent = "Publish Report";
    }
  }

  function openClaimDialog(report) {
    activeClaimTarget = report;
    claimForm.reset();
    claimErrorEl.hidden = true;
    claimTargetInfo.textContent =
      (report.type === "found" ? "Claiming: " : "Sighting for: ") +
      report.item_name +
      " — Posted by " +
      report.poster_name +
      " (" +
      report.user_email +
      ")";
    claimDialog.showModal();
    claimMessageInput.focus();
  }

  async function handleClaimSubmit(event) {
    event.preventDefault();
    claimErrorEl.hidden = true;

    const message = claimMessageInput.value.trim();
    if (message.length < 3) {
      claimErrorEl.textContent = "Please write a short verification or meetup message.";
      claimErrorEl.hidden = false;
      return;
    }

    if (!activeClaimTarget || !currentUser) return;

    const claimerName =
      (currentUser.user_metadata && currentUser.user_metadata.full_name) ||
      currentUser.email.split("@")[0];

    const payload = {
      report_id: activeClaimTarget.id,
      report_owner_id: activeClaimTarget.user_id,
      claimer_id: currentUser.id,
      claimer_email: currentUser.email,
      claimer_name: claimerName,
      message: message
    };

    submitClaimBtn.disabled = true;
    submitClaimBtn.textContent = "Sending...";

    try {
      if (isPreviewMode) {
        payload.id = "prev-claim-" + Date.now();
        payload.created_at = new Date().toISOString();
        claims = [payload].concat(claims);
        claimDialog.close();
        renderDashboard();
        showToast("Claim saved (Preview Mode).");
        return;
      }

      const res = await supabaseClient.from("claims").insert(payload).select().single();
      if (res.error) {
        claimErrorEl.textContent = "Could not send claim: " + res.error.message;
        claimErrorEl.hidden = false;
        return;
      }

      claims = [res.data].concat(claims);
      claimDialog.close();
      renderDashboard();
      showToast("Claim sent! You can also email " + activeClaimTarget.user_email + " directly.");
    } finally {
      submitClaimBtn.disabled = false;
      submitClaimBtn.textContent = "Send Claim";
    }
  }

  function openViewClaimsDialog(report, reportClaims) {
    viewClaimsList.textContent = "";

    if (reportClaims.length === 0) {
      const emptyMsg = document.createElement("p");
      emptyMsg.style.color = "var(--text-muted)";
      emptyMsg.style.margin = "0";
      emptyMsg.textContent = "No claims received for \"" + report.item_name + "\" yet.";
      viewClaimsList.appendChild(emptyMsg);
    } else {
      reportClaims.forEach(function (c) {
        const box = document.createElement("div");
        box.className = "claim-item";

        const head = document.createElement("div");
        head.className = "claim-item-head";

        const who = document.createElement("span");
        who.textContent = c.claimer_name + " (" + c.claimer_email + ")";

        const when = document.createElement("span");
        when.style.color = "var(--text-muted)";
        when.style.fontWeight = "500";
        when.textContent = formatDisplayDate(c.created_at);

        head.appendChild(who);
        head.appendChild(when);

        const msg = document.createElement("p");
        msg.style.margin = "0";
        msg.textContent = c.message;

        box.appendChild(head);
        box.appendChild(msg);
        viewClaimsList.appendChild(box);
      });
    }

    viewClaimsDialog.showModal();
  }

  async function toggleResolveReport(report) {
    const nextStatus = report.status === "resolved" ? "active" : "resolved";

    if (isPreviewMode) {
      report.status = nextStatus;
      renderDashboard();
      showToast("Marked as " + nextStatus + ".");
      return;
    }

    const res = await supabaseClient
      .from("reports")
      .update({ status: nextStatus })
      .eq("id", report.id);

    if (res.error) {
      showToast("Could not update status: " + res.error.message);
      return;
    }

    report.status = nextStatus;
    renderDashboard();
    showToast("Post marked as " + nextStatus + ".");
  }

  async function deleteReport(report) {
    if (isPreviewMode) {
      reports = reports.filter(function (r) {
        return r.id !== report.id;
      });
      renderDashboard();
      showToast("Post deleted (Preview Mode).");
      return;
    }

    const res = await supabaseClient.from("reports").delete().eq("id", report.id);
    if (res.error) {
      showToast("Could not delete post: " + res.error.message);
      return;
    }

    if (report.photo_path) {
      await supabaseClient.storage.from("item-photos").remove([report.photo_path]);
    }

    reports = reports.filter(function (r) {
      return r.id !== report.id;
    });
    renderDashboard();
    showToast("Post deleted.");
  }

  function clearAllFilters() {
    searchQuery = "";
    searchInput.value = "";
    activeScope = "all";
    activeType = "all";
    activeCategory = "all";
    activeStatus = "active";
    categoryFilter.value = "all";
    statusFilter.value = "active";
    scopeButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.scope === "all" ? "true" : "false");
    });
    typeButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.type === "all" ? "true" : "false");
    });
    renderDashboard();
  }

  // Wire up events
  ownerNameHero.textContent = OWNER_NAME;
  ownerNameFooter.textContent = OWNER_NAME;
  populateCategories();

  tabSignin.addEventListener("click", function () {
    setAuthMode("signin");
  });
  tabSignup.addEventListener("click", function () {
    setAuthMode("signup");
  });
  googleLoginBtn.addEventListener("click", handleGoogleLogin);
  emailAuthForm.addEventListener("submit", handleEmailAuth);
  signOutBtn.addEventListener("click", handleSignOut);
  enterPreviewBtn.addEventListener("click", enterPreviewMode);

  openFoundBtn.addEventListener("click", function () {
    openReportDialog("found");
  });
  openLostBtn.addEventListener("click", function () {
    openReportDialog("lost");
  });
  emptyPostBtn.addEventListener("click", function () {
    openReportDialog("found");
  });

  closeReportDialogBtn.addEventListener("click", function () {
    reportDialog.close();
  });
  cancelReportBtn.addEventListener("click", function () {
    reportDialog.close();
  });
  typeRadios.forEach(function (r) {
    r.addEventListener("change", function () {
      reportDialogTitle.textContent = r.value === "found" ? "Post Found Item" : "Report Lost Item";
    });
  });

  itemPhotoInput.addEventListener("change", handlePhotoChange);
  removePhotoBtn.addEventListener("click", clearPhotoSelection);
  reportForm.addEventListener("submit", handlePublishReport);

  closeClaimDialogBtn.addEventListener("click", function () {
    claimDialog.close();
  });
  cancelClaimBtn.addEventListener("click", function () {
    claimDialog.close();
  });
  claimForm.addEventListener("submit", handleClaimSubmit);

  closeViewClaimsBtn.addEventListener("click", function () {
    viewClaimsDialog.close();
  });
  okViewClaimsBtn.addEventListener("click", function () {
    viewClaimsDialog.close();
  });

  scopeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeScope = btn.dataset.scope;
      scopeButtons.forEach(function (other) {
        other.setAttribute("aria-pressed", other === btn ? "true" : "false");
      });
      renderDashboard();
    });
  });

  typeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeType = btn.dataset.type;
      typeButtons.forEach(function (other) {
        other.setAttribute("aria-pressed", other === btn ? "true" : "false");
      });
      renderDashboard();
    });
  });

  searchInput.addEventListener("input", function () {
    searchQuery = searchInput.value;
    renderDashboard();
  });
  categoryFilter.addEventListener("change", function () {
    activeCategory = categoryFilter.value;
    renderDashboard();
  });
  statusFilter.addEventListener("change", function () {
    activeStatus = statusFilter.value;
    renderDashboard();
  });
  refreshBtn.addEventListener("click", loadCampusData);
  clearFiltersBtn.addEventListener("click", clearAllFilters);

  // Initialize session
  async function init() {
    if (!isSupabaseConfigured) {
      setupBanner.hidden = false;
      updateHeaderState();
      return;
    }

    const { data } = await supabaseClient.auth.getSession();
    if (data && data.session && data.session.user) {
      await onSignedIn(data.session.user);
    } else {
      updateHeaderState();
    }

    supabaseClient.auth.onAuthStateChange(function (_event, session) {
      if (session && session.user) {
        onSignedIn(session.user);
      } else if (!isPreviewMode) {
        currentUser = null;
        updateHeaderState();
      }
    });
  }

  init();
})();
