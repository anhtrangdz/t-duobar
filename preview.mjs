// Render a static design sheet from the same UIKit calls the package made.
// Run with Node.js and Playwright. CHROME_PATH can point to a local Chromium.
import { entry, scene, Node } from './mock.mjs';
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
  const label = v.label ? `<text x="${w/2}" y="${h/2 + 0.358*v.font.size}" font-size="${v.font.size}" font-weight="${v.font.tabular?600:700}" text-anchor="middle" fill="${v.ink}">${v.label}</text>` : '';
  return `<g transform="translate(${x} ${y})">${rect}${v.layers.map(draw).join('')}${label}${v.items.map(draw).join('')}</g>`;
}
function badge(options, zoom, inBar = false) {
  const f = scene({...options, data:{now:new Date(2026,6,1,21,36).getTime(),...options.data},
    prepare(s) {
      options.prepare?.(s);
      if (options.data?.mobile) {
        const view=s.host.addSubview_(new Node('STUIStatusBarCellularTypeView',[60,6,21,13]));
        view.label=options.data.mobile;
      }
    }});
  const v = f.badge();
  const [, , width, height] = v.rect;
  const clock = v.items[2];
  const w = inBar ? 375 : Math.max(width,clock?.rect[2] || 0)+2;
  const h = inBar ? options.height : height+(clock?.rect[3] || 0)+2;
  if (!inBar) v.rect = [(w-width)/2,1,width,height];
  const [sx,sy] = f.signal.rect;
  const cells = f.signal.hidden ? '' : [4,6.5,9,11.5].map((n,i) =>
    `<rect x="${sx+4.3*i}" y="${sy+12-n}" width="3.2" height="${n}" rx="1" fill="white"/>`).join('');
  const name = f.host.items.find(i=>i.id===0x54444d33);
  const middle = options.island ? '<rect x="114" y="7" width="147" height="30" rx="15" fill="#06090e"/>' :
    `<text x="187.5" text-anchor="middle" y="${h/2+5}" font-size="13" font-weight="700" fill="white">21:36</text>`;
  const time = inBar ? `${middle}${cells}${name ? draw(name) : ''}` : '';
  return `<svg viewBox="0 0 ${w} ${h}" width="${w*zoom}" height="${h*zoom}">${time}${draw(v)}</svg>`;
}
const shots = [
  ['Wi-Fi',80,{percent:85}],
  ['5G · Đang sạc',100,{percent:100,state:1,wifi:-1,mobile:'5G'}],
  ['4G · Pin yếu',115,{percent:16,wifi:-1,mobile:'4G'}],
  ['LTE',140,{wifi:-1,percent:62,mobile:'LTE'}]
];
const tiles = shots.map(([name,scale,data],i) => `<section>
  <div>${badge({data,height:54,prefs:{showClock:true,scale,colorMode:i===2?'Black':'White'}},4)}</div>
  <b>${name}</b><small>${scale}%</small></section>`).join('');
const strips = [false,true].map(cell=>{
  const height=44;
  return `<article><b>${cell?'5G':'Wi-Fi'}</b><div>${badge({height,island:true,data:cell?{wifi:-1,mobile:'5G'}:{},
    prefs:{showClock:true,scale:115,carrierText:'Tráng',carrierSide:'Trái',signalSide:'Trái'},
    prepare(f){f.battery.rect=[342,height/2-6,26,12];f.signal.rect=[313,height/2-6,17,12];}},2,true)}</div></article>`;
}).join('');
const doc = `<!doctype html><html lang="vi"><meta charset="UTF-8"><style>
*{box-sizing:border-box}
body{color:#122237;background:#f5f7fa;font-family:'Segoe UI',Arial,sans-serif;margin:0;width:1000px;padding:34px 40px 28px}
header,article{display:flex;align-items:center;justify-content:space-between}
header{margin-bottom:24px}h1{font-size:35px;letter-spacing:-1.25px;margin:0}header span{font-size:16px;color:#50657d}
main{display:flex;gap:12px}
section{flex:1;border-radius:24px;background:radial-gradient(ellipse at 10% 0%,#265371,transparent 78%),#101b32;color:white;padding:18px 0 20px;text-align:center}
section:nth-child(2){background:radial-gradient(ellipse at top right,#235d57,transparent 80%),#0a2428}
section:nth-child(3){color:#182542;background:linear-gradient(155deg,#e1eafd,#c3d4f2)}
section:nth-child(4){background:radial-gradient(ellipse at top left,#564c89,transparent 80%),#191d36}
section div{height:210px;display:grid;place-items:center;margin-bottom:8px}section b{font-size:18px;font-weight:600}
small{display:block;font-size:15px;opacity:0.78;margin-top:3px;font-variant-numeric:tabular-nums}
svg{font-family:Arial,sans-serif;display:block;font-variant-numeric:tabular-nums}
article{margin-top:10px}article div{padding:9px 28px;border-radius:20px;background:linear-gradient(115deg,#163253,#28647b 60%,#182742)}
article:last-of-type div{background:linear-gradient(115deg,#2c2854,#504d7e,#292846)}
article b{font-size:20px;font-weight:600;color:#3a4d65}
h2{font-size:20px;font-weight:600;margin:26px 0 14px}
footer{font-size:15px;margin-top:22px;color:#53637f}</style>
<header><h1>DuoBar Tròn</h1><span>iPhone SE 3 &nbsp; / &nbsp; ${entry.version}</span></header>
<main>${tiles}</main><h2>Chuyển từ Wi-Fi sang 5G · Kích thước 115%</h2>${strips}
<footer>Ảnh mô phỏng trên màn hình rộng 375 pt. Vị trí phần trăm pin, giờ và vạch sóng SIM giữ nguyên.</footer></html>`;
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({headless:true, executablePath: existsSync(chrome) ? chrome : undefined});
try {
  const page = await browser.newPage({ viewport:{width:1000,height:500} });
  await page.route('**/*', route => route.abort());
  await page.setContent(doc);
  await page.screenshot({path:fileURLToPath(new URL('preview.png', import.meta.url)), fullPage:true});
} finally { await browser.close(); }
