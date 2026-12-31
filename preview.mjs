// Render a static design sheet from the same UIKit calls the package made.
// Run with Node.js and Playwright. CHROME_PATH can point to a local Chromium.
import { entry, scene } from './mock.mjs';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
function draw(v) {
  if (v.hidden) return '';
  if (v.path) {
    const {x,y,r,a,b} = v.path;
    const point = angle => [x + r*Math.cos(angle), y + r*Math.sin(angle)].join(' ');
    const end = a+(b-a)*(v.end ?? 1);
    return `<path d="M${point(a)} A${r},${r} 0 0 1 ${point((a+end)/2)} A${r},${r} 0 0 1 ${point(end)}" stroke="${v.stroke}" stroke-linecap="${v.cap}" stroke-width="${v.strokeWidth}" fill="none"/>`;
  }
  const [x,y,w,h] = v.rect;
  const s = v.border || 0;
  const round = Math.max(0, (v.round || 0) - s / 2);
  const rect = `<rect x="${s/2}" y="${s/2}" width="${w-s}" height="${h-s}" rx="${round}" fill="${v.fill}" stroke="${v.outline || 'none'}" stroke-width="${s}"/>`;
  const label = v.label ? `<text x="${w/2}" y="${h/2 + 0.358*v.font.size}" font-size="${v.font.size}" font-weight="700" text-anchor="middle" fill="${v.ink}">${v.label}</text>` : '';
  return `<g transform="translate(${x} ${y})">${rect}${v.layers.map(draw).join('')}${label}${v.items.map(draw).join('')}</g>`;
}
function badge(options, zoom, inBar = false) {
  const f = scene(options);
  const v = f.badge();
  const [, , width, height] = v.rect;
  const w = inBar ? 375 : width, h = inBar ? options.height : height;
  if (!inBar) v.rect = [0,0,width,height];
  const [sx,sy] = f.signal.rect;
  const cells = f.signal.hidden ? '' : [4,6.5,9,11.5].map((n,i) =>
    `<rect x="${sx+4.3*i}" y="${sy+12-n}" width="3.2" height="${n}" rx="1" fill="white"/>`).join('');
  const name = f.host.items.find(i=>i.id===0x54444d33);
  const time = inBar ? `<text x="187.5" text-anchor="middle" y="${h/2+5}" font-size="13" font-weight="700" fill="white">9:41</text>${cells}${name ? draw(name) : ''}` : '';
  return `<svg viewBox="0 0 ${w} ${h}" width="${w*zoom}" height="${h*zoom}">${time}${draw(v)}</svg>`;
}
const shots = [
  ['Wi-Fi · 85%', {percent:85}],
  ['Đang sạc', {percent:100,state:1}],
  ['Pin yếu', {percent:9,wifi:1}],
  ['Tắt Wi-Fi', {wifi:-1,percent:62}]
];
const tiles = shots.map(([name,data],i) => `<section class="${i === 1 ? 'light' : ''}"><div>${badge({data,height:32,prefs:{ colorMode:i === 1 ? 'Black' : 'White' }},4)}</div>${name}</section>`).join('');
const strips = [['Trái','Trái',100],['Trái','Phải',115],['Phải','Phải',80]].map(([carrierSide,signalSide,scale]) =>
  `<article><b>${scale}%</b><div>${badge({height:32,prefs:{scale,carrierText:'Tráng',carrierSide,signalSide},
  prepare(f){f.battery.rect = [342,10,26,12];f.signal.rect=[313,10,17,12];}},2,true)}</div></article>`).join('');
const classic = badge({height:20,prefs:{carrierText:'Viettel',carrierSide:'Trái',signalSide:'Trái'}},2,true);
const doc = `<!doctype html><html lang="vi"><meta charset="UTF-8"><style>
*{box-sizing:border-box} body{color:#112343;background:#f4f6fa;font-family:'Segoe UI',Arial,sans-serif;margin:0;width:1000px;padding:36px 42px 38px}
header{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:26px}h1{font-size:36px;letter-spacing:-1.3px;margin:0}
header span{font-size:16px;color:#465675}main{display:flex;gap:12px}section{flex:1;background:#101d34;color:#fff;border-radius:18px;padding:20px 0;font-size:17px;text-align:center;font-weight:500}
section div{height:108px;display:grid;place-items:center;margin-bottom:6px}section.light{background:#deeee8;color:#154032}
svg{font-family:Arial,sans-serif;display:block}article{display:flex;align-items:center;justify-content:space-between;margin-top:10px}
article div{padding:7px 16px;border-radius:14px;background:linear-gradient(112deg,#182539,#254967 54%,#24516a)}article b{font-size:18px;font-weight:600;color:#405575}
h2{font-size:18px;font-weight:600;margin:29px 0 15px}footer{font-size:14px;margin-top:21px;color:#53637f}</style>
<header><h1>DuoBar Tròn</h1><span>iPhone SE 3 &nbsp; / &nbsp; ${entry.version}</span></header><main>${tiles}</main>
<h2>Vị trí nhà mạng và vạch sóng · 375 × 32 pt</h2>${strips}
<h2>Bố cục cổ điển 375 × 20 pt</h2><article><b>100%</b><div>${classic}</div></article>
<footer>Mô phỏng từ gói jinsb. Vạch sóng SIM do iOS hiển thị, vị trí thực tế có thể khác.</footer></html>`;
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({headless:true, executablePath: existsSync(chrome) ? chrome : undefined});
try {
  const page = await browser.newPage({ viewport:{width:1000,height:500} });
  await page.route('**/*', route => route.abort());
  await page.setContent(doc);
  await page.screenshot({path:fileURLToPath(new URL('preview.png', import.meta.url)), fullPage:true});
} finally { await browser.close(); }
