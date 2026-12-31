// Network layout for DuoBar Tròn. The signal view stays in its UIKit
// parent. Only its position changes, never its bars, color or signal data.
const signalType = /^_?(?:STUI|UI)StatusBar(?:Dual)?(?:Cellular|Radio|Mobile)?SignalView$/i;
const carrierType = /^_?(?:STUI|UI)StatusBar(?:Cellular)?(?:Carrier|Service)(?:Name|String|Label)?(?:Item)?View$/i;
const reservedText = /^(?:[\d\s:.,%+\-\/]+(?:\s*[AP]M)?|[2345]G.*|LTE.*|EDGE|GPRS|E|VPN|SOS.*|Emergency.*|No (?:SIM|Service).*|Searching.*|Không (?:có )?(?:SIM|dịch vụ|có sóng).*|Đang tìm.*|Chỉ.*khẩn cấp.*|.*(?:KB|MB|GB|B)\/s.*)$/i;
const offline = /^(?:SOS|Emergency|No SIM|No Service|Searching|Không|Đang tìm|Chỉ)/i;
const sameFrame = (a,b) => Array.isArray(a) && Array.isArray(b) &&
  a.length === 4 && a.every((n,i) => Math.abs(n-b[i]) < 0.25);
function carrierInfo(bar) {
  if (!prefs.name && prefs.carrier === "Gốc") return null;
  const data = read(bar,"currentData") || read(bar,"currentAggregatedData");
  const entry = read(data,"cellularEntry");
  const title = String(read(entry,"string") || read(entry,"serviceName") || "").trim();
  return { title:reservedText.test(title) ? "" : title, blocked:offline.test(title) };
}

function isCarrier(net, v, type) {
  if (!net || !status.test(type) || protectedIcon.test(type)) return false;
  if (!carrierType.test(type) && !/StatusBar(?:StringView|Label)$/.test(type)) return false;
  const text = String(read(v,"text") || "").trim();
  if (reservedText.test(text)) {
    if (offline.test(text)) net.blocked = true;
    return false;
  }
  return carrierType.test(type) || !!text && (text === net.title || text === prefs.match);
}

// A region on either end, leaving the center clear for the clock or Island.
// Use only gaps between measured glyphs. Shorten the label before moving
// other items, and never send the real signal outside a clipping parent.
function networkSlot(bounds, blocks, side, width, height, minWidth, center, origin) {
  const [x,y,w,h] = bounds, left = side === "Trái";
  if (w < 100 || h < height || width < minWidth) return null;
  const start = left ? x + prefs.netMargin : x + w * 0.72;
  const end = left ? x + w * 0.28 : x + w - prefs.netMargin;
  const gaps = [];
  let cursor = start;
  for (const [a,b,c,d] of blocks.slice().sort((p,q)=>p[0]-q[0])) {
    if (b+d <= y || b >= y+h || a+c+prefs.gap <= cursor || a-prefs.gap >= end) continue;
    if (a-prefs.gap > cursor) gaps.push([cursor,a-prefs.gap]);
    cursor = Math.max(cursor,a+c+prefs.gap);
  }
  if (cursor < end) gaps.push([cursor,end]);
  if (!left) gaps.reverse();
  let best = null;
  for (const [lo,hi] of gaps) {
    const size = Math.min(width, Math.floor((hi-lo)*2)/2);
    if (size < minWidth || best && best[2] >= size) continue;
    best = [bound(origin ?? (left ? lo : hi-size),lo,hi-size),
      bound(snap(center-height/2-prefs.netY),y,y+h-height),size,height];
    if (size >= width) break;
  }
  return best;
}

function resetSignal(move) {
  try {
    if (sameFrame(read(move.v,"frame"),move.applied) && equal(move.v.superview(),move.parent))
      move.v.setFrame_(move.base);
  } catch (_) {}
}
function moveSignal(rec, item, box) {
  const {v,rect} = item;
  const frame = read(v,"frame"), parent = v.superview();
  if (!parent || !Array.isArray(frame) || !frame.every(Number.isFinite)) return false;
  for (let p=parent, depth=0; p && !equal(p,rec.host); p=p.superview()) {
    if (++depth > 12) return false;
    if (!read(p,"clipsToBounds")) continue;
    const [x,y,w,h] = p.convertRect_toView_(p.bounds(),rec.host);
    if (box[0]<x || box[1]<y || box[0]+box[2]>x+w || box[1]+box[3]>y+h) return false;
  }
  const next = [frame[0]+box[0]-rect[0],frame[1]+box[1]-rect[1],frame[2],frame[3]];
  let move = rec.moved.find(m=>equal(m.v,v));
  if (!move) { move = {v}; rec.moved.push(move); }
  if (!sameFrame(frame,move.applied) || !equal(move.parent,parent)) move.base = frame.slice();
  move.parent = parent;
  move.applied = next;
  move.live = true;
  if (!sameFrame(frame,next)) v.setFrame_(next);
  return true;
}
function clearNetwork(rec) {
  for (const move of rec.moved) resetSignal(move);
  rec.moved = [];
  if (rec.label) rec.label.removeFromSuperview();
}
function nameView(rec, text, color) {
  let label = rec.label;
  if (!label) {
    label = rec.label = part(null,cls("UILabel"));
    label.setTag_(nameMark);
    label.setTextAlignment_(1);
    label.setAdjustsFontSizeToFitWidth_(true);
    label.setMinimumScaleFactor_(0.72);
    label.setClipsToBounds_(true);
    whenGone(label,"setHidden:",1);
  }
  if (rec.nameText !== text || rec.font !== prefs.font) {
    label.setText_(text);
    label.setFont_(cls("UIFont").systemFontOfSize_weight_(prefs.font,0.45));
    rec.nameText=text;
    rec.font=prefs.font;
    let width;
    try { width = label.sizeThatFits_([240,32])[0]; } catch (_) {}
    rec.textWidth = bound(Math.ceil(width || Array.from(text).length*prefs.font*0.72)+2,12,120);
  }
  if (!equal(rec.nameColor,color)) { label.setTextColor_(color); rec.nameColor=color; }
  return label;
}
function placeNetwork(rec, info, center, occupied, targets) {
  const {signals, carriers, net, bounds} = info;
  for (const move of rec.moved) move.live = false;
  for (const {v,rect} of signals) {
    if (prefs.signal === "Ẩn") { targets.push(v); continue; }
    if (prefs.signal === "Gốc") continue;
    const box = networkSlot(bounds,occupied,prefs.signal,rect[2],rect[3],rect[2],center);
    if (box && moveSignal(rec,{v,rect},box)) occupied.push(box);
    else {
      const previous = rec.moved.find(m=>equal(m.v,v));
      if (previous) resetSignal(previous);
      occupied.push(previous ? v.convertRect_toView_(v.bounds(),rec.host) : rect);
    }
  }
  rec.moved = rec.moved.filter(m => { if (!m.live) resetSignal(m); return m.live; });
  let placed = false;
  if (net && !net.blocked && prefs.carrier === "Ẩn") {
    for (const c of carriers) targets.push(c.v);
  } else if (net && !net.blocked && (carriers.length || signals.length || net.title)) {
    const first = carriers[0];
    const text = prefs.name || first?.text || net.title;
    if (text) {
      const label = nameView(rec,text,info.tint);
      const origin = prefs.carrier === "Gốc" ? first?.rect[0] : undefined;
      const side = prefs.carrier === "Gốc" ?
        (origin > bounds[0]+bounds[2]/2 ? "Phải" : "Trái") : prefs.carrier;
      const height = Math.min(bounds[3],Math.ceil(prefs.font*1.3));
      const box = networkSlot(bounds,occupied,side,rec.textWidth,height,
        Math.min(rec.textWidth,Math.max(14,prefs.font+2)),center,origin);
      if (box) {
        if (!sameFrame(read(label,"frame"),box)) label.setFrame_(box);
        if (!equal(label.superview(),rec.host)) rec.host.addSubview_(label);
        if (label.isHidden()) label.setHidden_(false);
        if (label.alpha() < 0.99) label.setAlpha_(1);
        for (const c of carriers) targets.push(c.v);
        placed=true;
      }
    }
  }
  if (!placed && rec.label && !rec.label.isHidden()) rec.label.setHidden_(true);
  rec.labelExpected=placed;
  if (!placed && (net?.blocked || prefs.carrier !== "Ẩn")) for (const c of carriers) occupied.push(c.rect);
}
