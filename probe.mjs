const html = await (await fetch("https://baomoi.com/tien-ich-ty-gia-ngoai-te-bidv.epi", { headers: { "user-agent": "Mozilla/5.0 (compatible; KHUT2-rates/1.0)", "accept-language": "vi-VN" } })).text();
console.log("LEN", html.length, "NEXT_DATA", html.includes("__NEXT_DATA__"), "tr", (html.match(/<tr/g)||[]).length);
for (const key of ["25739", "25.739", "25,739", "Mua chuyển khoản", "muaCk", "buyTransfer", "Đô la Mỹ"]) {
  let k = html.indexOf(key); console.log("KEY", key, k);
  if (k >= 0) console.log("   ", html.slice(Math.max(0, k - 250), k + 250).replace(/\s+/g, " "));
}
