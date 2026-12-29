// Sổ QLCL điện tử – Khoa PHCN. B1: đăng nhập Google. B2: phân quyền theo nhóm + màn hình Nhóm.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  connectAuthEmulator, browserLocalPersistence, setPersistence
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, setDoc, collection, query, where, connectFirestoreEmulator
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { DEFAULT_GROUPS } from "./groups-default.js";

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);
auth.languageCode = "vi";

// Chỉ dùng khi tôi thử trên máy giả lập (localhost + ?emu=1). Trên mạng thật không bao giờ bật.
const useEmulator = ["localhost", "127.0.0.1"].includes(location.hostname)
  && new URLSearchParams(location.search).has("emu");
if (useEmulator) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

const ROLE_LABEL = { quan_tri: "Quản trị khoa (xem toàn bộ)", thanh_vien: "Thành viên nhóm" };
const GROUP_LABEL = Object.fromEntries(DEFAULT_GROUPS.map((g) => [g.id, g.ten]));

const $ = (id) => document.getElementById(id);
const screens = ["screen-loading", "screen-login", "screen-denied", "screen-home"];
function show(id) {
  screens.forEach((s) => { $(s).hidden = s !== id; });
  $("groups").hidden = id !== "screen-home";
  if (id !== "screen-home") $("groups").innerHTML = "";
}

function loginErrorText(err) {
  switch (err && err.code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Bạn đã đóng cửa sổ đăng nhập. Hãy bấm lại nút Đăng nhập.";
    case "auth/popup-blocked":
      return "Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên (pop-up) rồi thử lại.";
    case "auth/network-request-failed":
      return "Không có kết nối mạng. Hãy kiểm tra Wi-Fi/4G rồi thử lại.";
    case "auth/unauthorized-domain":
      return "Trang web này chưa được Firebase cho phép đăng nhập. Báo trưởng khoa kiểm tra mục \"Tên miền được phép\".";
    case "auth/operation-not-allowed":
      return "Đăng nhập Google chưa được bật trong Firebase. Báo trưởng khoa kiểm tra.";
    default:
      return "Đăng nhập không thành công. Hãy thử lại sau ít phút.";
  }
}

const isInAppBrowser = /Zalo|FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent);
$("inapp-warning").hidden = !isInAppBrowser;

$("btn-login").addEventListener("click", async () => {
  $("login-error").hidden = true;
  $("btn-login").disabled = true;
  try {
    await setPersistence(auth, browserLocalPersistence); // nhớ đăng nhập trên điện thoại
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, provider);
  } catch (err) {
    $("login-error").textContent = loginErrorText(err);
    $("login-error").hidden = false;
  } finally {
    $("btn-login").disabled = false;
  }
});

const doLogout = () => signOut(auth);
$("btn-logout").addEventListener("click", doLogout);
$("btn-logout-denied").addEventListener("click", doLogout);

onAuthStateChanged(auth, async (user) => {
  if (!user) { show("screen-login"); return; }
  show("screen-loading");
  const email = (user.email || "").toLowerCase();
  let profile = null;
  try {
    const snap = await getDoc(doc(db, "users", email));
    if (snap.exists() && snap.data().hoatDong !== false) profile = snap.data();
  } catch (err) {
    // Bị ổ khóa chặn (không có trong danh sách) hoặc mất mạng: đều coi là chưa được cấp quyền.
    profile = null;
  }
  if (!profile) {
    $("denied-email").textContent = email;
    show("screen-denied");
    return;
  }
  const title = profile.chucDanh ? profile.chucDanh + " " : "";
  $("hello").textContent = `Xin chào ${title}${profile.hoTen || email}`;
  $("p-title").textContent = profile.chucDanh || "—";
  $("p-role").textContent = ROLE_LABEL[profile.vaiTro] || "—";
  $("p-group").textContent = profile.vaiTro === "quan_tri"
    ? "Tất cả các nhóm"
    : (GROUP_LABEL[profile.nhom] || profile.nhom || "—");
  show("screen-home");
  loadGroups(profile, email).catch(() => {
    $("groups").innerHTML = '<p class="notice error">Không tải được danh sách nhóm. Kiểm tra mạng rồi tải lại trang.</p>';
  });
});

// ---------- Màn hình Nhóm (B2) ----------
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function groupCard(g, members) {
  const list = members.length
    ? members.map((m) => `<li>${esc(m.chucDanh)} ${esc(m.hoTen)}${m.hoatDong === false ? ' <span class="tag">đã tắt</span>' : ""}</li>`).join("")
    : '<li class="muted">Chưa có thành viên</li>';
  const tc = (g.tieuChi || []).length ? `<p class="muted small">Tiêu chí: ${esc(g.tieuChi.join(", "))}</p>` : "";
  return `<div class="group"><h3>${esc(g.ten)} <span class="count">${members.length}</span></h3>${tc}<ul>${list}</ul></div>`;
}

async function loadGroups(profile) {
  const box = $("groups");
  box.innerHTML = '<p class="muted">Đang tải nhóm…</p>';
  if (profile.vaiTro === "quan_tri") {
    const [gs, us] = await Promise.all([getDocs(collection(db, "groups")), getDocs(collection(db, "users"))]);
    const users = us.docs.map((d) => d.data());
    const groups = gs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.thuTu ?? 99) - (b.thuTu ?? 99));
    let html = '<h2>Tất cả các nhóm</h2>';
    if (!groups.length) {
      html += '<p>Chưa có danh sách nhóm. Bấm nút dưới để tạo ' + DEFAULT_GROUPS.length + ' nhóm mặc định theo file tự đánh giá 2026 (sửa được sau).</p>'
        + '<button id="btn-seed" class="btn primary" type="button">Tạo danh sách nhóm mặc định</button>';
    }
    html += groups.map((g) => groupCard(g, users.filter((u) => u.nhom === g.id))).join("");
    const admins = users.filter((u) => u.vaiTro === "quan_tri");
    html += groupCard({ ten: "Quản trị khoa (xem toàn bộ)" }, admins);
    const noGroup = users.filter((u) => u.vaiTro !== "quan_tri" && !groups.some((g) => g.id === u.nhom));
    if (groups.length && noGroup.length) html += groupCard({ ten: "Chưa xếp nhóm hợp lệ" }, noGroup);
    box.innerHTML = html;
    const seed = $("btn-seed");
    if (seed) seed.addEventListener("click", async () => {
      seed.disabled = true; seed.textContent = "Đang tạo…";
      try {
        for (const g of DEFAULT_GROUPS) {
          await setDoc(doc(db, "groups", g.id), { ten: g.ten, tieuChi: g.tieuChi, thuTu: g.thuTu });
        }
        await loadGroups(profile);
      } catch (e) {
        seed.disabled = false; seed.textContent = "Tạo danh sách nhóm mặc định";
        box.insertAdjacentHTML("beforeend", '<p class="notice error">Tạo nhóm không thành công. Thử lại sau ít phút.</p>');
      }
    });
  } else {
    const gid = profile.nhom;
    const [g, us] = await Promise.all([
      getDoc(doc(db, "groups", gid)),
      getDocs(query(collection(db, "users"), where("nhom", "==", gid))),
    ]);
    const grp = g.exists() ? { id: g.id, ...g.data() } : { id: gid, ten: GROUP_LABEL[gid] || gid };
    box.innerHTML = '<h2>Nhóm của tôi</h2>' + groupCard(grp, us.docs.map((d) => d.data()))
      + '<p class="muted small">Bạn chỉ thấy được nhóm của mình. Trưởng khoa và KTV trưởng thấy tất cả các nhóm.</p>';
  }
}
