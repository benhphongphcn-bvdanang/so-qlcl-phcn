// Bộ thử tự động cho ổ khóa Firestore (chạy trên máy giả lập, không đụng dữ liệu thật).
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where } from "firebase/firestore";

const env = await initializeTestEnvironment({
  projectId: "so-qlcl-phcn",
  firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 },
});
await env.clearFirestore();
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const u = (e, d) => setDoc(doc(db, "users", e), { hoatDong: true, ...d });
  await u("truongkhoa@test.vn", { hoTen: "TK", vaiTro: "quan_tri" });
  await u("dd1@test.vn", { hoTen: "DD1", vaiTro: "thanh_vien", nhom: "DD" });
  await u("dd2@test.vn", { hoTen: "DD2", vaiTro: "thanh_vien", nhom: "DD" });
  await u("ksnk@test.vn", { hoTen: "KS", vaiTro: "thanh_vien", nhom: "KSNK" });
  await u("nghi@test.vn", { hoTen: "Nghỉ", vaiTro: "quan_tri", hoatDong: false });
  await setDoc(doc(db, "groups/DD"), { ten: "Điều dưỡng" });
  await setDoc(doc(db, "groups/KSNK"), { ten: "Kiểm soát nhiễm khuẩn" });
  await setDoc(doc(db, "other/x"), { a: 1 });
});

const as = (email, verified = true) =>
  env.authenticatedContext("uid-" + email, { email, email_verified: verified }).firestore();
const anon = env.unauthenticatedContext().firestore();
const usersOfGroup = (db, g) => getDocs(query(collection(db, "users"), where("nhom", "==", g)));

const cases = [
  // Đăng nhập & hồ sơ của mình
  ["Chưa đăng nhập không đọc được gì", () => assertFails(getDoc(doc(anon, "users/dd1@test.vn")))],
  ["Thành viên đọc được hồ sơ của mình", () => assertSucceeds(getDoc(doc(as("dd1@test.vn"), "users/dd1@test.vn")))],
  ["Email viết hoa vẫn đọc đúng hồ sơ mình", () => assertSucceeds(getDoc(doc(as("DD1@test.vn"), "users/dd1@test.vn")))],
  ["Gmail lạ đọc chỗ trống của mình: được nhưng không có dữ liệu", async () => {
    const s = await assertSucceeds(getDoc(doc(as("la@test.vn"), "users/la@test.vn")));
    if (s.exists()) throw new Error("không được có dữ liệu");
  }],
  ["Gmail lạ không đọc được hồ sơ ai khác", () => assertFails(getDoc(doc(as("la@test.vn"), "users/dd1@test.vn")))],
  ["Email chưa xác minh bị chặn", () => assertFails(getDoc(doc(as("dd1@test.vn", false), "users/dd1@test.vn")))],
  // Theo nhóm
  ["ĐD xem được bạn cùng nhóm ĐD", () => assertSucceeds(getDoc(doc(as("dd1@test.vn"), "users/dd2@test.vn")))],
  ["ĐD liệt kê được thành viên nhóm ĐD", () => assertSucceeds(usersOfGroup(as("dd1@test.vn"), "DD"))],
  ["ĐD KHÔNG xem được người nhóm KSNK", () => assertFails(getDoc(doc(as("dd1@test.vn"), "users/ksnk@test.vn")))],
  ["KSNK KHÔNG liệt kê được thành viên nhóm ĐD", () => assertFails(usersOfGroup(as("ksnk@test.vn"), "DD"))],
  ["ĐD KHÔNG liệt kê được toàn bộ người dùng", () => assertFails(getDocs(collection(as("dd1@test.vn"), "users")))],
  ["ĐD KHÔNG xem được hồ sơ trưởng khoa", () => assertFails(getDoc(doc(as("dd1@test.vn"), "users/truongkhoa@test.vn")))],
  ["ĐD đọc được thông tin nhóm ĐD", () => assertSucceeds(getDoc(doc(as("dd1@test.vn"), "groups/DD")))],
  ["ĐD KHÔNG đọc được thông tin nhóm KSNK", () => assertFails(getDoc(doc(as("dd1@test.vn"), "groups/KSNK")))],
  ["ĐD KHÔNG liệt kê được tất cả nhóm", () => assertFails(getDocs(collection(as("dd1@test.vn"), "groups")))],
  // Quản trị khoa
  ["Trưởng khoa liệt kê được tất cả người dùng", () => assertSucceeds(getDocs(collection(as("truongkhoa@test.vn"), "users")))],
  ["Trưởng khoa liệt kê được tất cả nhóm", () => assertSucceeds(getDocs(collection(as("truongkhoa@test.vn"), "groups")))],
  ["Trưởng khoa tạo được nhóm mới", () => assertSucceeds(setDoc(doc(as("truongkhoa@test.vn"), "groups/HCQT"), { ten: "Hành chính quản trị", tieuChi: ["A1.1"], thuTu: 3 }))],
  ["Nhóm phải có tên", () => assertFails(setDoc(doc(as("truongkhoa@test.vn"), "groups/X"), { ten: "" }))],
  ["Không thêm ô lạ vào nhóm", () => assertFails(setDoc(doc(as("truongkhoa@test.vn"), "groups/Y"), { ten: "Y", hack: 1 }))],
  ["Không ai xóa hẳn nhóm", () => assertFails(deleteDoc(doc(as("truongkhoa@test.vn"), "groups/DD")))],
  ["Thành viên KHÔNG sửa được nhóm", () => assertFails(updateDoc(doc(as("dd1@test.vn"), "groups/DD"), { ten: "Sửa" }))],
  // Không tự nâng quyền
  ["Thành viên KHÔNG tự nâng mình thành quản trị", () => assertFails(updateDoc(doc(as("dd1@test.vn"), "users/dd1@test.vn"), { vaiTro: "quan_tri" }))],
  ["Thành viên KHÔNG tự đổi nhóm", () => assertFails(updateDoc(doc(as("dd1@test.vn"), "users/dd1@test.vn"), { nhom: "KSNK" }))],
  ["Gmail lạ KHÔNG tự tạo hồ sơ", () => assertFails(setDoc(doc(as("la@test.vn"), "users/la@test.vn"), { vaiTro: "quan_tri", hoatDong: true }))],
  // Tài khoản đã tắt
  ["Quản trị đã tắt (nghỉ) KHÔNG xem được ai", () => assertFails(getDocs(collection(as("nghi@test.vn"), "users")))],
  // Ngăn khác
  ["Ngăn khác khóa hoàn toàn, kể cả trưởng khoa", () => assertFails(getDoc(doc(as("truongkhoa@test.vn"), "other/x")))],
];

let fail = 0;
for (const [name, fn] of cases) {
  try { await fn(); console.log("ĐẠT      ", name); }
  catch (e) { fail++; console.log("KHÔNG ĐẠT", name, "-", e.message.split("\n")[0]); }
}
await env.cleanup();
console.log(`\n${cases.length - fail}/${cases.length} trường hợp đạt`);
process.exit(fail ? 1 : 0);
