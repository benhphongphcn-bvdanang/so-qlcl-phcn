// Sổ QLCL điện tử – Khoa PHCN. Bước B1: đăng nhập Google + kiểm tra danh sách người dùng.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  connectAuthEmulator, browserLocalPersistence, setPersistence
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, connectFirestoreEmulator
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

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
const GROUP_LABEL = {
  DD: "Điều dưỡng", KHTH: "Kế hoạch tổng hợp", KSNK: "Kiểm soát nhiễm khuẩn",
  HCQT: "Hành chính quản trị", DINHDUONG: "Dinh dưỡng", QLCL: "Quản lý chất lượng"
};

const $ = (id) => document.getElementById(id);
const screens = ["screen-loading", "screen-login", "screen-denied", "screen-home"];
function show(id) { screens.forEach((s) => { $(s).hidden = s !== id; }); }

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
});
