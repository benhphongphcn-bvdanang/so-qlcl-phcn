// Bộ thử tự động cho ổ khóa Firestore (chạy trên máy giả lập, không đụng dữ liệu thật).
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, collection, getDocs } from "firebase/firestore";

const env = await initializeTestEnvironment({
  projectId: "so-qlcl-phcn",
  firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 },
});
await env.clearFirestore();
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "users/truongkhoa@test.vn"), { hoTen: "A", vaiTro: "quan_tri", hoatDong: true });
  await setDoc(doc(db, "users/dieuduong@test.vn"), { hoTen: "B", vaiTro: "thanh_vien", nhom: "DD", hoatDong: true });
  await setDoc(doc(db, "other/x"), { a: 1 });
});

const as = (email, verified = true) =>
  env.authenticatedContext("uid-" + email, { email, email_verified: verified }).firestore();
const anon = env.unauthenticatedContext().firestore();

const cases = [
  ["Chưa đăng nhập không đọc được hồ sơ", () => assertFails(getDoc(doc(anon, "users/dieuduong@test.vn")))],
  ["Điều dưỡng đọc được hồ sơ của chính mình", () => assertSucceeds(getDoc(doc(as("dieuduong@test.vn"), "users/dieuduong@test.vn")))],
  ["Email viết hoa vẫn đọc đúng hồ sơ mình", () => assertSucceeds(getDoc(doc(as("DieuDuong@test.vn"), "users/dieuduong@test.vn")))],
  ["Điều dưỡng KHÔNG đọc được hồ sơ người khác", () => assertFails(getDoc(doc(as("dieuduong@test.vn"), "users/truongkhoa@test.vn")))],
  ["Gmail lạ không đọc được hồ sơ ai", () => assertFails(getDoc(doc(as("la@test.vn"), "users/dieuduong@test.vn")))],
  ["Gmail lạ đọc chỗ trống của mình: được phép nhưng không có dữ liệu", async () => {
    const s = await assertSucceeds(getDoc(doc(as("la@test.vn"), "users/la@test.vn")));
    if (s.exists()) throw new Error("không được có dữ liệu");
  }],
  ["Email chưa xác minh bị chặn", () => assertFails(getDoc(doc(as("dieuduong@test.vn", false), "users/dieuduong@test.vn")))],
  ["Không ai liệt kê được cả danh sách người dùng", () => assertFails(getDocs(collection(as("truongkhoa@test.vn"), "users")))],
  ["Không ai tự tạo/sửa hồ sơ qua app", () => assertFails(setDoc(doc(as("la@test.vn"), "users/la@test.vn"), { vaiTro: "quan_tri" }))],
  ["Ngăn khác bị khóa hoàn toàn", () => assertFails(getDoc(doc(as("truongkhoa@test.vn"), "other/x")))],
];

let fail = 0;
for (const [name, fn] of cases) {
  try { await fn(); console.log("ĐẠT   ", name); }
  catch (e) { fail++; console.log("KHÔNG ĐẠT", name, "-", e.message); }
}
await env.cleanup();
console.log(`\n${cases.length - fail}/${cases.length} trường hợp đạt`);
process.exit(fail ? 1 : 0);
