// ================= CẤU HÌNH =================
const API_KEY = "AIzaSyAUTtX0GIUdBENYK7eEgoM7J51f-pPu9pg";
const SHEET_ID = "1HDDsOMS7IFrvPfobogapFfN_4hsRhnZGat7jINvoJHI";
const SHEET_NAME = "DANHSACH";
const WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbzdRRz7YBo0bLubrRmiI48_OQVcwVx8Ps1e7sYS2ykqcIIyErFxmCZ4C7cvMf0cC4lC/exec";
// ============================================

let usersData = [];
let userModal = null;

document.addEventListener("DOMContentLoaded", () => {
  const modalEl = document.getElementById("userModal");
  if (modalEl && window.bootstrap) {
    userModal = new bootstrap.Modal(modalEl);
  }
  const loginModalEl = document.getElementById("loginModal");
  if (loginModalEl && window.bootstrap && !sessionStorage.getItem("isLoggedIn")) {
    new bootstrap.Modal(loginModalEl).show();
  } else {
    fetchData();
  }
});

function setLoading(isLoading) {
  const el = document.getElementById("loading");
  if (!el) return;
  el.classList.toggle("show", Boolean(isLoading));
}

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\u00A0/g, " ")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function formatCccdText(value) {
  const cleaned = String(value ?? "")
    .replace(/\s+/g, "")
    .trim();
  if (!cleaned) return "";
  return cleaned.startsWith("0") ? cleaned : "0" + cleaned;
}

function handleCccdBlur(inputEl) {
  if (inputEl && inputEl.value.trim() !== "") {
    inputEl.value = formatCccdText(inputEl.value);
  }
}

function isUnknownAddress(address) {
  const normalized = normalizeText(address);
  if (!normalized) return true;

  const exactUnknown = [
    "không rõ địa chỉ",
    "không có địa chỉ",
    "không rõ",
    "chưa rõ",
    "chưa có",
    "n/a",
    "null",
    "undefined",
    "-",
  ];

  if (exactUnknown.includes(normalized)) return true;

  return (
    normalized.includes("không rõ") ||
    normalized.includes("không có địa chỉ") ||
    normalized.includes("chưa rõ địa chỉ")
  );
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// 1. ĐỌC DỮ LIỆU TỪ GOOGLE SHEETS API
async function fetchData() {
  setLoading(true);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    SHEET_ID,
  )}/values/${encodeURIComponent(SHEET_NAME)}?key=${encodeURIComponent(API_KEY)}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok || data.error) {
      const msg = data?.error?.message || `HTTP ${response.status}`;
      alert("Lỗi tải dữ liệu từ Google Sheets: " + msg);
      usersData = [];
      applyFilters();
      setLoading(false);
      return;
    }

    const rows = Array.isArray(data.values) ? data.values : [];
    usersData = rows.slice(1).map((row) => ({
      id: String(row[0] ?? "").trim(),
      hoTen: String(row[1] ?? "")
        .replace(/\u00A0/g, " ")
        .normalize("NFC")
        .trim(),
      tuoi: String(row[2] ?? "").trim(),
      diaChi: String(row[3] ?? "")
        .replace(/\u00A0/g, " ")
        .normalize("NFC")
        .trim(),
      cccd: formatCccdText(row[4] ?? ""),
      located: String(row[5] ?? "").trim(),
    }));

    applyFilters();
  } catch (err) {
    console.error("fetchData error:", err);
    alert(
      "Không thể kết nối tới Google Sheets. Hãy kiểm tra quyền chia sẻ file hoặc mạng.",
    );
  } finally {
    setLoading(false);
  }
}

// 2. LỌC & SẮP XẾP
function applyFilters() {
  const keyword = normalizeText(document.getElementById("searchInput")?.value);
  const addressMode = document.getElementById("addressFilter")?.value || "all";
  const sortMode = document.getElementById("sortName")?.value || "default";

  let filtered = usersData.filter((u) => {
    const matchesKeyword =
      !keyword ||
      normalizeText(u.id).includes(keyword) ||
      normalizeText(u.hoTen).includes(keyword) ||
      normalizeText(u.cccd).includes(keyword) ||
      normalizeText(u.diaChi).includes(keyword) ||
      normalizeText(u.located).includes(keyword);

    const unknownAddr = isUnknownAddress(u.diaChi);
    const matchesAddress =
      addressMode === "all" ||
      (addressMode === "has_address" && !unknownAddr) ||
      (addressMode === "no_address" && unknownAddr);

    return matchesKeyword && matchesAddress;
  });

  if (sortMode === "asc" || sortMode === "desc") {
    filtered = [...filtered].sort((a, b) => {
      const cmp = a.hoTen.localeCompare(b.hoTen, "vi", {
        sensitivity: "base",
      });
      return sortMode === "asc" ? cmp : -cmp;
    });
  }

  renderTable(filtered);
}

// 3. HIỂN THỊ BẢNG
function renderTable(data) {
  const tbody = document.getElementById("tableBody");
  const totalCountEl = document.getElementById("totalCount");
  if (totalCountEl) {
    totalCountEl.textContent = String(data.length);
  }

  if (!tbody) return;

  if (!data || data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" class="text-center py-4 text-muted">Không có dữ liệu phù hợp</td></tr>';
    return;
  }

  tbody.innerHTML = data
    .map((u) => {
      const addressHtml = !isUnknownAddress(u.diaChi)
        ? escapeHtml(u.diaChi)
        : '<span class="text-muted fst-italic">Không rõ địa chỉ</span>';

      const cccdHtml = u.cccd
        ? `<span class="badge bg-light text-dark border cccd-badge">${escapeHtml(
            u.cccd,
          )}</span>`
        : '<span class="text-muted">—</span>';

      return `
        <tr>
          <td class="fw-bold">${escapeHtml(u.id)}</td>
          <td>${escapeHtml(u.hoTen)}</td>
          <td>${escapeHtml(u.tuoi)}</td>
          <td>${addressHtml}</td>
          <td>${cccdHtml}</td>
          <td>${escapeHtml(u.located)}</td>
          <td class="text-center">
            <button
              type="button"
              class="btn btn-sm btn-warning me-1"
              onclick="openEditModal('${encodeURIComponent(u.id)}')"
              title="Sửa"
            >
              <i class="bi bi-pencil-square"></i>
            </button>
            <button
              type="button"
              class="btn btn-sm btn-danger"
              onclick="deleteUser('${encodeURIComponent(u.id)}', '${encodeURIComponent(
                u.hoTen,
              )}')"
              title="Xóa"
            >
              <i class="bi bi-trash"></i>
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

// 4. MỞ MODAL THÊM / SỬA
function openAddModal() {
  document.getElementById("modalTitle").textContent = "Thêm người dùng mới";
  document.getElementById("formAction").value = "add";
  document.getElementById("userForm").reset();

  const maxId = usersData.reduce(
    (max, u) => Math.max(max, parseInt(u.id, 10) || 0),
    0,
  );
  const idInput = document.getElementById("id");
  idInput.value = String(maxId + 1);
  idInput.readOnly = false;

  userModal?.show();
}

function openEditModal(encodedId) {
  const id = decodeURIComponent(encodedId);
  const user = usersData.find((u) => String(u.id) === String(id));
  if (!user) return;

  document.getElementById("modalTitle").textContent = "Cập nhật thông tin";
  document.getElementById("formAction").value = "update";

  const idInput = document.getElementById("id");
  idInput.value = user.id;
  idInput.readOnly = true;

  document.getElementById("hoTen").value = user.hoTen;
  document.getElementById("tuoi").value = user.tuoi;
  document.getElementById("diaChi").value = isUnknownAddress(user.diaChi)
    ? ""
    : user.diaChi;
  document.getElementById("cccd").value = formatCccdText(user.cccd);
  document.getElementById("located").value = user.located;

  userModal?.show();
}

// 5. LƯU (THÊM / SỬA) QUA APPS SCRIPT
async function saveUser(event) {
  event.preventDefault();

  const diaChiRaw = document.getElementById("diaChi").value.trim();
  const payload = {
    action: document.getElementById("formAction").value,
    id: document.getElementById("id").value.trim(),
    hoTen: document.getElementById("hoTen").value.trim(),
    tuoi: document.getElementById("tuoi").value.trim(),
    diaChi: diaChiRaw || "Không rõ địa chỉ",
    cccd: formatCccdText(document.getElementById("cccd").value),
    located: document.getElementById("located").value.trim(),
  };

  userModal?.hide();
  setLoading(true);

  try {
    await fetch(WEB_APP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setTimeout(fetchData, 1500);
  } catch (err) {
    console.error("saveUser error:", err);
    alert("Có lỗi xảy ra khi lưu dữ liệu!");
    setLoading(false);
  }
}

// 6. XÓA QUA APPS SCRIPT
async function deleteUser(encodedId, encodedName) {
  const id = decodeURIComponent(encodedId);
  const hoTen = decodeURIComponent(encodedName);

  if (!confirm(`Bạn có chắc chắn muốn xóa "${hoTen}" (ID: ${id})?`)) return;

  setLoading(true);
  try {
    await fetch(WEB_APP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id: String(id) }),
    });

    setTimeout(fetchData, 1500);
  } catch (err) {
    console.error("deleteUser error:", err);
    alert("Có lỗi xảy ra khi xóa!");
    setLoading(false);
  }
}

// MỚI: XỬ LÝ ĐĂNG NHẬP
async function handleLogin() {
  const username = document.getElementById("loginUser").value;
  const passwordRaw = document.getElementById("loginPass").value;
  const passwordHash = await sha256(passwordRaw);

  setLoading(true);
  try {
    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login", username, passwordHash })
    });
    sessionStorage.setItem("isLoggedIn", "true");
    location.reload();
  } catch (err) {
    alert("Sai tài khoản hoặc mật khẩu!");
    setLoading(false);
  }
}

async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0')).join('');
}
