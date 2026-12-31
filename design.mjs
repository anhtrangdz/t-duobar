// The illustration of stock cellular bars is for this design sheet only.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const dial = runInNewContext(readFileSync(new URL('dial.js',import.meta.url),'utf8')+';dial');
function arc({x,y,r,line,a,b},pct,ink,opacity=1) {
  if (!pct) return '';
  const end = a + (b-a)*pct/100, mid=(a+end)/2;
  const xy=t=>[x+r*Math.cos(t),y+r*Math.sin(t)].join(' ');
  return `<path d="M${xy(a)} A${r} ${r} 0 0 1 ${xy(mid)} A${r} ${r} 0 0 1 ${xy(end)}" fill="none" stroke="${ink}" stroke-width="${line}" stroke-linecap="round" opacity="${opacity}"/>`;
}
function icon(pct, wifi, color='white', ink='white') {
  const {ring,arcs,dot,label,font} = dial(100,true,wifi>=0,pct===100);
  const radio = wifi < 0 ? '' : arcs.map((a,i)=>arc(a,100,ink,wifi>i?1:0.28)).join('')+
    `<circle cx="50" cy="${dot[1]+dot[2]/2}" r="${dot[2]/2}" fill="${ink}"/>`;
  return arc(ring,100,ink,.24)+arc(ring,pct,color)+radio+
    `<text x="50" y="${label[1]+label[3]/2 + font*.357}" font-size="${font}" text-anchor="middle" fill="${ink}" font-weight="700">${pct}</text>`;
}
function sim(x,y,factor) {
  return `<g transform="translate(${x} ${y}) scale(${factor})" fill="white">${[4,6.5,9,11.5].map((h,i)=>`<rect x="${4.35*i}" y="${11.5-h}" width="3.1" height="${h}" rx=".95"/>`).join('')}</g>`;
}
const icons = [[100,2,'#47db93','Đang sạc'],[18,1,'#ff6961','Pin yếu'],[62,-1,'white','Tắt Wi-Fi']];
const doc=`<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#0c1423;color:#f3f7ff;font:20px 'Segoe UI',sans-serif;padding:38px 46px 30px;width:1060px}
header,footer,.row{display:flex;align-items:center;justify-content:space-between}h1{letter-spacing:-1.6px;font-size:38px;margin:0}
header span{font-size:18px;color:#bdcadb}svg{font-family:Arial,sans-serif;display:block}
.row{margin:28px 0;gap:12px}.sample{background:#172438;border-radius:20px;text-align:center;flex:1;padding:32px 0 23px;font-weight:500}
.sample svg{margin:auto auto 23px}.main{background:radial-gradient(ellipse at 70% 30%,#235889,#152b4b);flex:2.18}
.bar{border-radius:18px;background:linear-gradient(115deg,#273a61,#12605e);padding:11px 14px}
footer{font-size:16px;color:#b1c2d7;margin-top:20px}.main span{color:#b9dcff}
</style><header><h1>DuoBar Tròn</h1><span>iPhone SE 3 &nbsp; / &nbsp; 2.1.0</span></header>
<div class="row"><div class="sample main"><svg width="287" height="134" viewBox="0 0 215 100">${sim(6,29,3.65)}<g transform="translate(105 0)">${icon(85,2)}</g></svg><span>Sóng SIM gốc</span> &nbsp; + &nbsp; Wi-Fi và pin</div>
${icons.map(([p,w,c,label])=>`<div class="sample"><svg width="134" height="134" viewBox="0 0 100 100">${icon(p,w,c)}</svg>${label}</div>`).join('')}</div>
<div class="bar"><svg width="940" height="80" viewBox="0 0 375 32"><text x="8" y="21" font-weight="700" font-size="14" fill="white">9:41</text>${sim(316,10.25,1)}<g transform="translate(343 3) scale(.26)">${icon(85,2)}</g></svg></div>
<footer><span>Mô phỏng thanh trạng thái rộng 375 pt</span><span>Vị trí sóng SIM do iOS sắp xếp</span></footer></html>`;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
  const page=await browser.newPage({viewport:{width:1060,height:420}});
  await page.route('**/*',route=>route.abort());
  await page.setContent(doc);
  await page.screenshot({path:fileURLToPath(new URL('design.png', import.meta.url)),fullPage:true});
} finally { await browser.close(); }
