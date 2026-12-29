import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const FB = new URL("../node_modules/firebase/", import.meta.url).pathname;
const P = "so-qlcl-phcn", S = new URL("./", import.meta.url).pathname;
async function seed(path, data) {
  const fields = Object.fromEntries(Object.entries(data).map(([k,v]) => [k, typeof v==="boolean"?{booleanValue:v}:{stringValue:v}]));
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents/${path}`,
    { method:"PATCH", headers:{Authorization:"Bearer owner","Content-Type":"application/json"}, body: JSON.stringify({fields}) });
  if (!r.ok) throw new Error("seed " + r.status);
}
await seed("users/quynhchau.test@gmail.com", { hoTen:"Quỳnh Châu", chucDanh:"BS", vaiTro:"quan_tri", hoatDong:true });
await seed("users/benhphong.test@gmail.com", { hoTen:"Tài khoản khoa (thử)", chucDanh:"ĐD", vaiTro:"thanh_vien", nhom:"DD", hoatDong:true });
await seed("users/ksnk.test@gmail.com", { hoTen:"Thảo", chucDanh:"ĐD", vaiTro:"thanh_vien", nhom:"KSNK", hoatDong:true });
const b = await chromium.launch();
async function run(email, shot, clickSeed) {
  const ctx = await b.newContext({ viewport:{width:390,height:1100} });
  await ctx.route("https://www.gstatic.com/firebasejs/**", (r) => r.fulfill({ path: FB + r.request().url().split("/").pop(), contentType:"application/javascript" }));
  const page = await ctx.newPage(); const errs=[]; page.on("pageerror", e=>errs.push(e.message)); page.on("console", m=>{ if(m.type()==="error") errs.push(m.text()); });
  await page.goto("http://localhost:5500/?emu=1");
  await page.waitForSelector("#screen-login:not([hidden])");
  await page.evaluate(async (email) => {
    const a = await import("https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js");
    await a.signInWithCredential(a.getAuth(), a.GoogleAuthProvider.credential(JSON.stringify({ sub:"s-"+email, email, email_verified:true })));
  }, email);
  await page.waitForSelector("#groups h2", { timeout: 15000 });
  if (clickSeed) { await page.click("#btn-seed"); await page.waitForFunction(() => document.querySelectorAll("#groups .group").length > 5, null, { timeout: 15000 }); }
  await page.waitForTimeout(500);
  const txt = (await page.textContent("#groups")).replace(/\s+/g," ").trim();
  await page.screenshot({ path: S + shot, fullPage: true });
  await ctx.close(); return { txt: txt.slice(0, 600), errs };
}
console.log(JSON.stringify({
  adminSeed: await run("quynhchau.test@gmail.com", "b2-admin.png", true),
  member: await run("benhphong.test@gmail.com", "b2-member.png"),
  ksnk: await run("ksnk.test@gmail.com", "b2-ksnk.png"),
}, null, 1));
await b.close();
