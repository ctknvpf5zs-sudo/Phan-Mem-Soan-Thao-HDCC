// Lấy tỷ giá BIDV (nguồn chính: Báo Mới, dự phòng: BIDV) và ghi thêm vào rates.json
// khi có bảng giá mới. Chạy: node scripts/update-rates.mjs   (Node 18+)
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const FILE = new URL("../rates.json", import.meta.url);
const BAOMOI = "https://baomoi.com/tien-ich-ty-gia-ngoai-te-bidv.epi";
const BIDV = "https://bidv.com.vn/ServicesBIDV/ExchangeDetailServlet";
const KEEP_DAYS = 31;
const UA = { "user-agent": "Mozilla/5.0 (compatible; KHUT2-rates/1.0)", "accept-language": "vi-VN,vi;q=0.9" };

export const toNum = (s) => {
  s = String(s ?? "").replace(/&nbsp;|\s/g, "").trim();
  if (!s || s === "-" || s === "–") return null;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");        // 25,739 / 6,790.52
  else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); // 25.739 / 6.790,52
  else s = s.replace(",", ".");
  const n = Number(s); return Number.isFinite(n) ? n : null;
};
export const normCode = (raw) => {
  const t = String(raw).replace(/\s+/g, " ").trim();
  const m = t.match(/^([A-Z]{3})\s*(\(([\d,\s-]+)\))?/); if (!m) return null;
  return m[3] ? m[1] + "(" + m[3].replace(/[\s]/g, "").replace(/,/g, "-") + ")" : m[1];
};
const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
export const order = (r) => {
  const k = Object.keys(r), out = {};
  [...k.filter((c) => c === "USD"), ...k.filter((c) => c !== "USD" && c.startsWith("USD")), ...k.filter((c) => !c.startsWith("USD")).sort()]
    .forEach((c) => (out[c] = r[c]));
  return out;
};

// Dự phòng khi bảng không dùng <tr>/<td>: tách trang thành các mẩu chữ rồi đọc theo thứ tự
const NUMTOK = /^(-|–|\d[\d.,]*)$/;
export function parseChunks(html) {
  const ch = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").split(/<[^>]+>/)
    .map((t) => t.replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
  const r = {};
  for (let i = 0; i < ch.length; i++) {
    const c = normCode(ch[i]); if (!c || !/^[A-Z]{3}(\s*\(.*\))?$/.test(ch[i])) continue;
    let j = i + 1; if (ch[j] && ch[j].startsWith("(") && !NUMTOK.test(ch[j])) j++;
    const v = []; while (j < ch.length && v.length < 4 && NUMTOK.test(ch[j])) v.push(ch[j++]);
    if (v.length < 3 || r[c]) continue;
    const tm = toNum(v[0]), ck = toNum(v[1]), ban = toNum(v[2]) ?? toNum(v[3]);
    if (tm == null && ck == null && ban == null) continue;
    r[c] = [tm, ck, ban];
  }
  return r;
}

// Cách chính: đọc dữ liệu JSON (__NEXT_DATA__) mà Báo Mới nhúng trong trang
function findBoard(o, depth = 0) {
  if (!o || typeof o !== "object" || depth > 40) return null;
  if (Array.isArray(o.entries) && typeof o.lastUpdateTime === "string" && o.entries.some((e) => e && e.code)) return o;
  for (const v of Object.values(o)) { const f = findBoard(v, depth + 1); if (f) return f; }
  return null;
}
export function parseBaomoiJson(html) {
  const m = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  const b = findBoard(JSON.parse(m[1])); if (!b) return null;
  const dm = b.lastUpdateTime.match(/(\d{1,2})-(\d{1,2})-(\d{4})\s+(\d{1,2}:\d{2})/); if (!dm) return null;
  const z = (v) => (typeof v === "number" && v > 0 ? v : toNum(v === 0 ? null : v));
  const r = {};
  for (const e of b.entries) { const c = normCode(e.code); if (c) r[c] = [z(e.buyCash), z(e.buyTransfer), z(e.sellCash) ?? z(e.sellTransfer)]; }
  if (!r.USD) return null;
  return { d: `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`, t: dm[4].padStart(5, "0"), src: "baomoi", r: order(r) };
}

export function parseBaomoi(html) {
  try { const j = parseBaomoiJson(html); if (j) return j; } catch (e) { console.warn("JSON Báo Mới lỗi:", e.message); }
  const plain = text(html);
  const dm = plain.match(/Ngày\s*(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})\s*(?:lúc\s*)?(\d{1,2}:\d{2})/i);
  if (!dm) throw new Error("Báo Mới: không thấy ngày cập nhật");
  const r = {};
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    const cells = (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(text);
    if (cells.length < 4) continue;
    const k = cells.findIndex((x) => normCode(x)); if (k < 0 || cells.length < k + 4) continue;
    const c = normCode(cells[k]);
    const tm = toNum(cells[k + 1]), ck = toNum(cells[k + 2]), ban = toNum(cells[k + 3]) ?? toNum(cells[k + 4]);
    if (tm == null && ck == null && ban == null) continue;
    r[c] = [tm, ck, ban];
  }
  if (!r.USD) Object.assign(r, parseChunks(html));
  if (!r.USD) throw new Error("Báo Mới: không đọc được dòng USD");
  return { d: `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`, t: dm[4].padStart(5, "0"), src: "baomoi", r: order(r) };
}
export function parseBidv(j) {
  const [dd, mm, yy] = String(j.day_vi || "").split("/");
  if (!yy || !j.hour || !Array.isArray(j.data)) throw new Error("BIDV: dữ liệu không hợp lệ");
  const r = {};
  for (const x of j.data) { const c = normCode(x.currency); if (c) r[c] = [toNum(x.muaTm), toNum(x.muaCk), toNum(x.ban)]; }
  if (!r.USD) throw new Error("BIDV: không có USD");
  return { d: `${yy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`, t: String(j.hour).padStart(5, "0"), src: "bidv", r: order(r) };
}

async function fetchSnap() {
  try {
    const res = await fetch(BAOMOI, { headers: UA }); if (!res.ok) throw new Error("Báo Mới HTTP " + res.status);
    const html = await res.text();
    try { return parseBaomoi(html); }
    catch (e) { const k = html.indexOf("USD"); console.warn("Mẫu HTML quanh 'USD':", k < 0 ? "(không thấy)" : html.slice(Math.max(0, k - 300), k + 500).replace(/\s+/g, " ")); throw e; }
  } catch (e) {
    console.warn("⚠", e.message, "→ dùng nguồn dự phòng BIDV");
    const res = await fetch(BIDV, { headers: UA }); if (!res.ok) throw new Error("BIDV HTTP " + res.status);
    return parseBidv(await res.json());
  }
}

async function main() {
  const list = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];
  const snap = await fetchSnap();
  const last = list[list.length - 1];
  const same = last && last.d === snap.d && last.t === snap.t && JSON.stringify(last.r) === JSON.stringify(snap.r);
  console.log(`Nguồn ${snap.src}: ${snap.d} ${snap.t} · USD Mua CK ${snap.r.USD[1]}`);
  if (same) { console.log("Không có thay đổi."); return; }
  if (list.some((s) => s.d === snap.d && JSON.stringify(s.r) === JSON.stringify(snap.r))) { console.log("Bảng giá này đã có trong ngày."); return; }
  list.push({ d: snap.d, t: snap.t, at: new Date().toISOString().slice(0, 19) + "Z", src: snap.src, r: snap.r });
  const cut = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  const kept = list.filter((s) => s.d >= cut).sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
  writeFileSync(FILE, "[\n" + kept.map((s) => JSON.stringify(s)).join(",\n") + "\n]\n");
  console.log("Đã ghi lần thay đổi mới. Tổng số bản ghi:", kept.length);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error("Lỗi:", e.message); process.exit(1); });
