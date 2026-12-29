import { createRequire } from "node:module"; import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const FB = new URL("../node_modules/firebase/", import.meta.url).pathname;
const P = "so-qlcl-phcn";
async function seed(email, data) {
  const fields = Object.fromEntries(Object.entries(data).map(([k,v]) => [k, typeof v==="boolean"?{booleanValue:v}:{stringValue:v}]));
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents/users/${encodeURIComponent(email)}`,
    { method:"PATCH", headers:{Authorization:"Bearer owner","Content-Type":"application/json"}, body: JSON.stringify({fields}) });
  if (!r.ok) throw new Error("seed " + r.status);
}
await seed("quynhchau.test@gmail.com", { hoTen:"Quỳnh Châu", chucDanh:"BS", vaiTro:"quan_tri", hoatDong:true });
await seed("benhphong.test@gmail.com", { hoTen:"Tài khoản khoa (thử)", chucDanh:"ĐD", vaiTro:"thanh_vien", nhom:"DD", hoatDong:true });

const b = await chromium.launch();
async function run(email, shot) {
  const ctx = await b.newContext({ viewport:{width:390,height:780} });
  await ctx.route("https://www.gstatic.com/firebasejs/**", (route) => {
    const f = route.request().url().split("/").pop();
    route.fulfill({ path: FB + f, contentType: "application/javascript" });
  });
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", e => errs.push(e.message));
  await page.goto("http://localhost:5500/?emu=1");
  await page.waitForSelector("#screen-login:not([hidden])");
  if (shot) await page.screenshot({ path: shot.replace(".png","-login.png") });
  // Máy giả lập: đăng nhập Google giả (nút thật sẽ được thử trên điện thoại).
  await page.evaluate(async (email) => {
    const a = await import("https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js");
    const cred = a.GoogleAuthProvider.credential(JSON.stringify({ sub: "sub-" + email, email, email_verified: true }));
    await a.signInWithCredential(a.getAuth(), cred);
  }, email);
  await page.waitForSelector("#screen-home:not([hidden]), #screen-denied:not([hidden])", { timeout: 15000 });
  const homeVisible = await page.isVisible("#screen-home");
  const text = homeVisible ? await page.textContent("#screen-home") : await page.textContent("#screen-denied");
  if (shot) await page.screenshot({ path: shot });
  // tải lại trang: phải còn nhớ đăng nhập
  await page.reload(); await page.waitForSelector("#screen-home:not([hidden]), #screen-denied:not([hidden])", { timeout: 15000 });
  const remembered = !(await page.isVisible("#screen-login"));
  await ctx.close();
  return { homeVisible, text: text.replace(/\s+/g," ").trim(), remembered, errs };
}
const out = {
  admin: await run("quynhchau.test@gmail.com", null),
  member: await run("benhphong.test@gmail.com", null),
  stranger: await run("nguoila@gmail.com", null),
};
console.log(JSON.stringify(out, null, 1));
await b.close();
