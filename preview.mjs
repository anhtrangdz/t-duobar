// Render a static design sheet from the same UIKit calls the package made.
// Run with Node.js and Playwright. CHROME_PATH can point to a local Chromium.
import { scene } from './mock.mjs';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
function draw(v) {
  if (v.hidden) return '';
  if (v.path) {
    const {x,y,r,a,b} = v.path;
    const point = angle => [x + r*Math.cos(angle), y + r*Math.sin(angle)].join(' ');
    return `<path d="M${point(a)} A${r},${r} 0 0 1 ${point(b)}" stroke="${v.stroke}" stroke-linecap="${v.cap}" stroke-width="${v.strokeWidth}" fill="none"/>`;
  }
  const [x,y,w,h] = v.rect;
  const s = v.border || 0;
  const round = Math.max(0, (v.round || 0) - s / 2);
  const rect = `<rect x="${s/2}" y="${s/2}" width="${w-s}" height="${h-s}" rx="${round}" fill="${v.fill}" stroke="${v.outline || 'none'}" stroke-width="${s}"/>`;
  const label = v.label ? `<text x="${w/2}" y="${h/2 + 0.358*v.font.size}" font-size="${v.font.size}" font-weight="700" text-anchor="middle" fill="${v.ink}">${v.label}</text>` : '';
  return `<g transform="translate(${x} ${y})">${rect}${label}${v.items.map(draw).join('')}${v.layers.map(draw).join('')}</g>`;
}
function badge(options, zoom, inBar = false) {
  const v = scene(options).badge();
  const [, , width, height] = v.rect;
  const w = inBar ? 375 : width, h = inBar ? options.height : height;
  if (!inBar) v.rect = [0,0,width,height];
  const time = inBar ? `<text x="10" y="15" font-size="13" font-weight="700" fill="white">9:41</text>` : '';
  return `<svg viewBox="0 0 ${w} ${h}" width="${w*zoom}" height="${h*zoom}">${time}${draw(v)}</svg>`;
}
const shots = [
  ['Wi-Fi · 85%', {percent:85}],
  ['Đang sạc', {percent:100,state:1}],
  ['Pin yếu', {percent:9,wifi:1}],
  ['Tắt Wi-Fi', {wifi:-1,percent:62}]
];
const tiles = shots.map(([name,data],i) => `<section class="${i === 1 ? 'light' : ''}"><div>${badge({data, prefs:{ colorMode:i === 1 ? 'Black' : 'White' }},4.5)}</div>${name}</section>`).join('');
const strips = [80,100,115].map(scale => `<article><b>${scale}%</b><div>${badge({height:24,prefs:{scale,offsetY:-2}},2,true)}</div></article>`).join('');
const doc = `<!doctype html><html lang="vi"><meta charset="UTF-8"><style>
*{box-sizing:border-box} body{color:#112343;background:#f4f6fa;font-family:'Segoe UI',Arial,sans-serif;margin:0;width:1000px;padding:36px 42px 38px}
header{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:26px}h1{font-size:36px;letter-spacing:-1.3px;margin:0}
header span{font-size:16px;color:#465675}main{display:flex;gap:12px}section{flex:1;background:#101d34;color:#fff;border-radius:18px;padding:20px 0;font-size:17px;text-align:center;font-weight:500}
section div{height:108px;display:grid;place-items:center;margin-bottom:6px}section.light{background:#deeee8;color:#154032}
svg{font-family:Arial,sans-serif;display:block}article{display:flex;align-items:center;justify-content:space-between;margin-top:10px}
article div{padding:7px 16px;border-radius:14px;background:linear-gradient(112deg,#182539,#254967 54%,#24516a)}article b{font-size:18px;font-weight:600;color:#405575}
h2{font-size:18px;font-weight:600;margin:29px 0 15px}footer{font-size:14px;margin-top:21px;color:#53637f}</style>
<header><h1>DuoBar Mini</h1><span>iPhone SE 3 &nbsp; / &nbsp; 2.0.0</span></header><main>${tiles}</main>
<h2>Tỷ lệ trên thanh trạng thái rộng 375 pt</h2>${strips}
<footer>Mô phỏng bố cục từ gói jinsb. Phông chữ và màu thực tế có thể khác trên iPhone.</footer></html>`;
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({headless:true, executablePath: existsSync(chrome) ? chrome : undefined});
try {
  const page = await browser.newPage({ viewport:{width:1000,height:500} });
  await page.route('**/*', route => route.abort());
  await page.setContent(doc);
  await page.screenshot({path:fileURLToPath(new URL('preview.png', import.meta.url)), fullPage:true});
} finally { await browser.close(); }
