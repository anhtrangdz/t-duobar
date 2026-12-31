// T - DuoBar Tròn 2.4.0 for jinsb. Circular SE 3 layout by anhtrangdz.
// DuoBar by Huy Nguyễn (34306). Original jinsb port by Mr. Potato (Mr-P0tat00).
const Paint = cls("UIColor"), View = cls("UIView");
const none = Paint.clearColor(), white = Paint.whiteColor(), black = Paint.blackColor();
const mark = 0x54444d32, nameMark = mark + 1, legacy = 0x44554f;
const bars = [], parked = [];
let running = true, busy = false, lastError = "", pending = null, latest = null;
const bound = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const snap = x => Math.round(x * 2) / 2;
const equal = (a, b) => a === b || !!(a && b && a.isEqual_(b));
const contains = (list, v) => list.some(item => equal(item, v));
function className(v) {
  const type = v.class();
  return typeof type === "string" ? type : String(type.description());
}
function read(v, key) {
  try { if (v && v.respondsToSelector_(key)) return v.call(key); } catch (_) {}
  return null;
}
function number(key, initial, min, max) {
  const raw = Number(pref(key) ?? initial);
  return Number.isFinite(raw) ? bound(raw, min, max) : initial;
}
function settings() {
  const side = key => {
    const value = pref(key);
    return ["Trái","Phải","Ẩn"].includes(value) ? value : "Gốc";
  };
  const text = key => String(pref(key) || "").replace(/[\r\n\t]+/g, " ").trim();
  return { scale: number("scale", 100, 80, 140) / 100, margin: number("inset", 6, 2, 60),
    y: number("offsetY", 0, -20, 20), digits: pref("showPercent") !== false,
    clock: !!pref("showClock"),
    name: text("carrierText"), match: text("carrierMatch"), carrier:side("carrierSide"),
    signal:side("signalSide"), font:number("carrierSize",12,8,16),
    netMargin:number("networkInset",6,2,40), gap:number("networkGap",4,2,12),
    netY:number("networkY",0,-12,12),
    color: pref("colorMode") || "Adaptive", debug: !!pref("diagnostics") };
}
let prefs = settings();

// Data is local to each status bar. Missing connectivity never becomes a
// placeholder signal. The cellular display stays under system control.
function sample(bar) {
  const data = read(bar, "currentData");
  let battery = read(data, "mainBatteryEntry"), wifi = read(data, "wifiEntry");
  let value = read(battery, "capacity");
  const valid = n => Number.isFinite(n) && n >= 0 && n <= 100;
  if (!valid(value)) {
    const aggregate = read(bar, "currentAggregatedData");
    const other = read(aggregate, "mainBatteryEntry");
    const second = read(other, "capacity");
    if (valid(second)) {
      battery = other;
      value = second;
      wifi = wifi || read(aggregate, "wifiEntry");
    }
  }
  // A replacement bar may attach before it has a data object. Only bridge
  // this short handoff with an actual recent reading. Never extend its age.
  const now = Date.now();
  if (!valid(value)) {
    if (latest && now >= latest.at && now-latest.at < 15000) return latest.data;
    return {pct:null, wifi:-1, plugged:false, saving:false};
  }
  const state = read(battery, "state");
  const connected = read(wifi,"isEnabled") && (read(wifi,"isConnected") ?? true);
  const signal = connected ? read(wifi, "displayValue") : null;
  const power = read(cls("NSProcessInfo"), "processInfo");
  const result = { pct: Math.round(value), plugged: state === 1 || state === 2,
    wifiConnected:!!connected, wifiType:connected?read(wifi,"type"):null,
    saving: !!read(power, "isLowPowerModeEnabled"),
    wifi: Number.isFinite(signal) && signal >= 0 ? bound(Math.round(signal), 0, 2) : -1 };
  latest = { at: now, data: result };
  return result;
}

// All measurements are in status-bar points. Reserve room for unrelated
// indicators first. Keep the right edge fixed when the Wi-Fi symbol vanishes.
function layout(bounds, centerY, blocks, opt, line = 0, minWidth = 0) {
  const [left, top, width, height] = bounds;
  if (!bounds.every(Number.isFinite) || !Number.isFinite(centerY) || height < 16 || width < 40) return null;
  const maxDiameter = Math.floor((height - line - 1) * 2) / 2;
  if (maxDiameter < 15) return null;
  const wanted = bound(snap(Math.min(26,maxDiameter) * opt.scale), 15, maxDiameter);
  const right = left + width - 2, preferred = left + width - opt.margin;
  const limit = left + (width > 160 ? width * 0.72 : 1);
  // Allocate a gap on the right without moving any stock view. The normal
  // place is to the right of the SIM; a narrower space can use a smaller dial.
  const gaps = [];
  let cursor = limit;
  for (const [x, by, bw, bh] of blocks) {
    if (by + bh <= top || by >= top + height || x + bw <= limit - 2 || x >= right + 2) continue;
    if (x - 2 > cursor) gaps.push([cursor, x - 2]);
    cursor = Math.max(cursor, x + bw + 2);
  }
  if (cursor < right) gaps.push([cursor, right]);
  for (let i = gaps.length - 1; i >= 0; --i) {
    const lo = Math.ceil(gaps[i][0] * 2) / 2, hi = Math.floor(gaps[i][1] * 2) / 2;
    const d = Math.min(wanted, hi - lo);
    if (d < Math.min(wanted, 17)) continue;
    const w = Math.max(minWidth,d);
    if (w > hi-lo) continue;
    const x = bound(snap(preferred - w), lo, hi - w);
    const y = bound(snap(centerY - (d+line)/2 - opt.y), top + 0.5, top + height - d - line - 0.5);
    return [x, y, w, d+line];
  }
  return null;
}

// A classic bar can be just 20 pt high. Allow one extra line beneath it
// only when the existing ancestors permit it. Never disable system clipping.
function roomBelow(host, bounds, line) {
  const [x,y,w,h] = bounds;
  if (h >= 16 + line) return bounds;
  let bottom = h + line;
  for (let v=host, depth=0; v; v=read(v,"superview")) {
    if (++depth > 12) return bounds;
    if (!read(v,"clipsToBounds")) continue;
    const rect = v.convertRect_toView_(v.bounds(),host);
    bottom = Math.min(bottom,rect[1]+rect[3]-y);
    if (bottom < 16 + line) return bounds;
  }
  return [x,y,w,bottom];
}
function arrange(info, center, blocks) {
  const {bounds} = info;
  if (prefs.clock && info.clockBounds) {
    const {font,line,space} = info.clockBounds;
    const area = layout(space,center,blocks,prefs,line,Math.ceil(font*2.9));
    if (area) {
      const [x,y,w,h] = area, d = h-line, dx = snap((w-d)/2);
      return {area, face:[x+dx,y,d,d], clock:{frame:[-dx,d,w,line],font}};
    }
  }
  const face = layout(bounds,center,blocks,prefs);
  return {area:face,face};
}

function palette(tint, data, mode) {
  const ink = mode === "White" ? white : mode === "Black" ? black : (tint || white);
  const rgb = (r,g,b) => Paint.colorWithRed_green_blue_alpha_(r/255,g/255,b/255,1);
  const charge = data.plugged ? rgb(71,219,147) : data.saving ? rgb(245,184,20) :
    data.pct !== null && data.pct <= 20 ? rgb(255,105,97) : ink;
  return { ink, charge, dim: ink.colorWithAlphaComponent_(0.28), track: ink.colorWithAlphaComponent_(0.24) };
}

// The two battery strokes share one path. Only the Wi-Fi symbol has a dot.
function part(parent, type = View) {
  const v = type.alloc().initWithFrame_([0, 0, 0, 0]);
  v.setUserInteractionEnabled_(false);
  v.setOpaque_(false);
  v.setBackgroundColor_(none);
  if (parent) parent.addSubview_(v);
  return v;
}
function createBadge() {
  const root = part(null);
  root.setTag_(mark);
  root.setHidden_(true);
  const layer = root.layer();
  function stroke() {
    const arc = cls("CAShapeLayer").layer();
    arc.setFillColor_(none.CGColor());
    arc.setLineCap_("round");
    layer.addSublayer_(arc);
    return arc;
  }
  const track = stroke(), level = stroke(), radio = [stroke(), stroke()];
  const dot = part(root), label = part(root, cls("UILabel"));
  label.setTextAlignment_(1);
  label.setAdjustsFontSizeToFitWidth_(true);
  label.setMinimumScaleFactor_(0.8);
  whenGone(root, "setHidden:", 1);
  return {root, track, level, radio, dot, label};
}

function setArc(layers, shape, d) {
  const path = cls("UIBezierPath").bezierPathWithArcCenter_radius_startAngle_endAngle_clockwise_(
    [shape.x, shape.y], shape.r, shape.a, shape.b, true);
  for (const layer of layers) {
    layer.setFrame_([0, 0, d, d]);
    layer.setLineWidth_(shape.line);
    layer.setPath_(path.CGPath());
  }
}

// Keep the label with its dial, even if the system recycled the foreground
// while asleep. Repair in the first render on wake as well as on idle ticks.
function syncClock(ui, now) {
  if (!ui.clockVisible) return;
  const label = ui.clock;
  if (!equal(label.superview(),ui.root)) ui.root.addSubview_(label);
  if (label.isHidden()) label.setHidden_(false);
  if (label.alpha()<0.99) label.setAlpha_(1);
  if (!sameFrame(read(label,"frame"),ui.clockFrame)) label.setFrame_(ui.clockFrame);
  const minute = Math.floor(now/60000);
  if (ui.minuteKey === minute) return;
  const date = new Date(now);
  const text = ("0"+date.getHours()).slice(-2) + ":" + ("0"+date.getMinutes()).slice(-2);
  if (ui.minute !== text) {
    ui.clock.setText_(text);
    ui.minute = text;
  }
  ui.minuteKey = minute;
}
function paintClock(ui, spec) {
  if (!spec) {
    if (ui.clockVisible) ui.clock.setHidden_(true);
    ui.clockVisible = false;
    return;
  }
  if (!ui.clock) {
    const label = part(ui.root,cls("UILabel"));
    label.setTextAlignment_(1);
    label.setAdjustsFontSizeToFitWidth_(true);
    label.setMinimumScaleFactor_(0.85);
    ui.clock = label;
  }
  const label = ui.clock;
  ui.clockFrame = spec.frame;
  if (ui.clockFont !== spec.font) {
    const fonts = cls("UIFont");
    let font;
    try { font = fonts.monospacedDigitSystemFontOfSize_weight_(spec.font,0.32); } catch (_) {}
    label.setFont_(font || fonts.systemFontOfSize_weight_(spec.font,0.32));
    ui.clockFont = spec.font;
  }
  if (!equal(ui.clockInk,ui.colors.ink)) {
    label.setTextColor_(ui.colors.ink);
    ui.clockInk = ui.colors.ink;
  }
  ui.clockVisible = true;
  syncClock(ui,Date.now());
}
function paint(ui, frame, data, tint, clock, mobile, hold) {
  const d = frame[2], online = data.wifi >= 0;
  const split = online || !!mobile || hold;
  const size = [d, prefs.digits, online, split, prefs.digits && data.pct === 100].join("/");
  const location = frame.join(",");
  if (ui.location !== location) ui.root.setFrame_(frame);
  if (size !== ui.size) {
    const g = dial(d, prefs.digits, split, data.pct === 100);
    setArc([ui.track,ui.level], g.ring, d);
    ui.label.setFrame_(g.label);
    ui.label.setHidden_(!prefs.digits);
    ui.label.setFont_(cls("UIFont").systemFontOfSize_weight_(g.font, 0.45));
    ui.dot.setFrame_(g.dot);
    ui.dot.layer().setCornerRadius_(g.dot[2]/2);
    ui.dot.setHidden_(!online);
    for (let i = 0; i < 2; i++) {
      ui.radio[i].setHidden_(!online);
      if (online) setArc([ui.radio[i]], g.arcs[i], d);
    }
  }
  if (ui.pct !== data.pct) {
    ui.level.setStrokeEnd_((data.pct ?? 0) / 100);
    ui.level.setHidden_(!data.pct);
    ui.label.setText_(data.pct === null ? "–" : String(data.pct));
  }
  const colorKey = [data.saving, data.plugged, data.pct <= 20, prefs.color].join("/");
  const recolor = ui.colorKey !== colorKey || !equal(ui.tint, tint);
  if (recolor) {
    const c = palette(tint, data, prefs.color);
    ui.track.setStrokeColor_(c.track.CGColor());
    ui.level.setStrokeColor_(c.charge.CGColor());
    ui.label.setTextColor_(c.ink);
    ui.dot.setBackgroundColor_(c.ink);
    ui.colors = c;
  }
  if (recolor || data.wifi !== ui.wifi) {
    const c = ui.colors;
    ui.radio.forEach((arc, i) => arc.setStrokeColor_((data.wifi > i ? c.ink : c.dim).CGColor()));
  }
  ui.location = location;
  ui.faceFrame = frame;
  ui.size = size;
  ui.pct = data.pct;
  ui.wifi = data.wifi;
  ui.colorKey = colorKey;
  ui.tint = tint;
  try { paintClock(ui,clock); }
  catch (_) {
    // A failed optional label must not interrupt the main battery render.
    if (ui.clock) { try { ui.clock.removeFromSuperview(); } catch (_) {} }
    ui.clock = ui.clockFrame = ui.clockInk = ui.clockFont = ui.minute = ui.minuteKey = null;
    ui.clockVisible = false;
  }
}

const status = /^_?(?:STUI|UI)StatusBar/;
const protectedIcon = /Privacy|Recording|Microphone|Camera|Airplane|Location|VPN|Hotspot|Bluetooth|Satellite|SOS|Time|Focus|Alarm/i;
// Battery matching is deliberately independent from network layout.
const networkIcon = /Cellular|MobileSignal|RadioSignal|StatusBarSignalView|DataNetwork|Carrier|ServiceName|DualSIM|MobileData/i;
function identify(name, v) {
  if (!status.test(name) || protectedIcon.test(name) || networkIcon.test(name)) return "";
  if (/Battery/i.test(name) && !/Accessory|Bluetooth|Headphone/i.test(name)) return "battery";
  if (/WiFi/i.test(name)) return "wifi";
  if (/String|Label/.test(name)) {
    const label = String(read(v, "text") || "").trim();
    if (/^\d{1,3}\s?%$/.test(label)) return "percent";
  }
  return "";
}
function inspect(rec, data) {
  const { host, owned } = rec;
  const cellular=data.wifi<0;
  let hotspot=null,icon;
  const bounds = host.bounds(), hits = [], blocks = [];
  const signals = [], carriers = [], badges = [], net = carrierInfo(rec.bar);
  let emergency = false;
  let color, labelColor, anchor, alternate, remaining = 150, front = false;
  function visit(parent, depth) {
    if (depth > 12) throw Error("Status subtree is too deep");
    const children = parent.subviews() || [];
    if (!depth && rec.ui) front = equal(children[children.length-1], rec.ui.root);
    for (const v of children) {
      if (--remaining < 0) throw Error("Status subtree is too large");
      const tag = v.tag();
      if (tag === nameMark) {
        if (!equal(rec.label,v)) v.removeFromSuperview();
        continue;
      }
      if (tag === mark || tag === legacy) {
        if (!rec.ui || !equal(v, rec.ui.root)) v.removeFromSuperview();
        continue;
      }
      const name = className(v);
      if (tag === legacy + 1 && status.test(name)) {
        v.setTag_(0);
        v.setHidden_(false);
      }
      if (v.isHidden() ? !contains(owned, v) : v.alpha() <= 0.02) continue;
      if (data.wifiConnected && !hotspot && /ImageView$|Hotspot(?:Client|Connection)View$/.test(name)) {
        if(icon===undefined)icon=wifiIcon(rec.bar);
        if(clientLink(v,name,icon)){
          const mask=read(v.layer(),"mask");
          if(!mask || equal(mask,rec.cover?.mask)){
            hotspot={v};
            continue;
          }
        }
      }
      const kind = identify(name, v);
      if (!color && (kind || networkIcon.test(name))) {
        const ink = read(v, "activeColor");
        if (ink && ink.respondsToSelector_("colorWithAlphaComponent:")) color = ink;
      }
      if (kind) {
        hits.push(v);
        const screen = v.convertRect_toView_(v.bounds(), host);
        if (screen.every(Number.isFinite) && screen[2] > 4 && screen[3] > 3) {
          if (kind === "battery" && (!anchor || screen[2] > anchor[2])) anchor = screen;
          else if (!alternate) alternate = screen;
        }
        continue;
      }
      if (!labelColor && /String|Label/.test(name)) labelColor = read(v, "textColor");
      if (/Airplane|SOS|Emergency|NoService/i.test(name) ||
          (cellular && /StringView|Label/.test(name) && offline.test(String(read(v,"text")||"").trim()))) {
        emergency = true;
        if (net) net.blocked = true;
      }
      if (status.test(name) && /(?:Cellular|Carrier|Service)(?:Group|Container|Item)View$/.test(name) &&
          !protectedIcon.test(name) && (v.subviews() || []).length) {
        visit(v,depth+1);
        continue;
      }
      if (protectedIcon.test(name) || networkIcon.test(name) || /String|Label|ImageView|Glyph/.test(name) || carrierType.test(name)) {
        const screen = v.convertRect_toView_(v.bounds(), host);
        const [x,,w,h] = screen;
        if (!screen.every(Number.isFinite) || w <= 0 || h <= 0) continue;
        if (signalType.test(name)) {
          signals.push({v,rect:screen});
          if (prefs.signal !== "Gốc") continue;
        } else if (cellular && !emergency && w<=64 && h<=32 && !contains(rec.owned,v)) {
          const badge = cellularBadge(v,name);
          const mask = badge && read(v.layer(),"mask");
          if (badge && (!mask || equal(mask,rec.cover?.mask))) {
            badges.push({...badge,rect:screen});
            blocks.push(screen);
            continue;
          }
        }
        if (isCarrier(net,v,name)) {
          carriers.push({v,rect:screen,text:String(read(v,"text") || "").trim()});
          continue;
        }
        if (w < bounds[2] * 0.55) blocks.push(screen);
        continue;
      }
      visit(v, depth + 1);
    }
  }
  visit(host, 0);
  const mobile = !hotspot && !emergency && !net?.blocked && badges.length===1 ? badges[0] : null;
  if (mobile) blocks.splice(blocks.indexOf(mobile.rect),1);
  blocks.sort((a,b) => a[0]-b[0]);
  return { bounds, hits, blocks, front, signals, carriers, net, mobile, hotspot, anchor:anchor || alternate, tint:color || labelColor || white };
}

// Called exclusively by the user's off switch. A visibility or discovery
// change is never an instruction to put the system cluster back.
function disableBar(rec) {
  try { releaseBadge(rec); } catch (_) {}
  clearNetwork(rec);
  if (rec.ui) {
    try {
      rec.ui.root.setHidden_(true);
      rec.ui.root.removeFromSuperview();
    } catch (_) {}
  }
  for (const v of rec.owned) { try { v.setHidden_(false); } catch (_) {} }
  rec.owned = [];
  rec.ready = false;
  rec.info = null;
}
function replace(rec, targets) {
  // Keep outgoing battery views hidden through a crossfade. Release a
  // recycled label immediately if it now contains something other than %.
  targets = targets.slice();
  for (const v of rec.owned) if (!contains(targets,v) && read(v,"window") &&
      identify(className(v),v)) targets.push(v);
  for (const v of rec.owned) if (!contains(targets, v)) v.setHidden_(false);
  rec.owned = rec.owned.filter(v => contains(targets, v));
  for (const v of targets) {
    if (!contains(rec.owned, v)) {
      if (!contains(rec.registered, v)) {
        whenGone(v, "setHidden:", 0);
        rec.registered.push(v);
      }
      rec.owned.push(v);
    }
    if (!v.isHidden()) v.setHidden_(true);
  }
}
function render(rec, edit) {
  // A slider drag does not need another round trip for battery/network data.
  const data = edit && rec.data ? rec.data : sample(rec.bar);
  const scan = !edit || !rec.info;
  if (scan) {
    rec.info = inspect(rec,data);
    rec.info.signalFrames = prefs.signal==="Gốc" ? rec.info.signals.map(s=>read(s.v,"frame")) : null;
    rec.registered = rec.registered.filter(v => contains(rec.owned,v) || contains(rec.info.hits, v) ||
      rec.info.carriers.some(c=>equal(v,c.v)) || rec.info.signals.some(s=>equal(v,s.v)));
  }
  rec.data = data;
  const info = rec.info;
  const center = info.anchor ? info.anchor[1] + info.anchor[3]/2 : info.bounds[1] + info.bounds[3]/2;
  const targets = info.hits.slice();
  if (prefs.clock && (scan || !info.clockBounds || info.clockBounds.scale !== prefs.scale)) {
    const h = info.bounds[3];
    const cap = h < 26 ? 8 : bound(Math.floor(h*0.46)/2,8,10.5);
    const font = bound(snap(9*prefs.scale),8,cap), line = Math.ceil(font*1.2);
    info.clockBounds = null;
    try { info.clockBounds = {font,line,scale:prefs.scale,space:roomBelow(rec.host,info.bounds,line)}; }
    catch (_) { /* keep the dial when an ancestor is transitioning */ }
  }
  if (scan && (info.net || prefs.signal !== "Gốc" || rec.label || rec.moved.length)) {
    const box = arrange(info,center,info.blocks).area;
    const occupied = info.blocks.slice();
    if (box) occupied.push(box);
    try { placeNetwork(rec,info,center,occupied,targets); }
    catch (_) {
      clearNetwork(rec);
      targets.length=info.hits.length;
      for (const item of info.carriers.concat(info.signals))
        occupied.push(item.v.convertRect_toView_(item.v.bounds(),rec.host));
      if (prefs.debug) log("[DuoBar Tròn] network layout unavailable");
    }
    info.occupied = occupied.filter(rect => rect !== box).sort((a,b)=>a[0]-b[0]);
  }
  if (scan) info.targets = targets;
  const blocks = info.occupied || info.blocks;
  const plan = arrange(info,center,blocks);
  let box = plan.face;
  if (!box && info.bounds[2] >= 160) {
    // A VPN or privacy glyph may occupy the right edge. Try the opposite
    // edge before suspending the dial, always preserving the center.
    const [x,y,w,h] = info.bounds;
    const d = Math.min(19,h-1);
    if (d >= 15) box = networkSlot([x,y,w,h],blocks,"Trái",d,d,d,center);
  }
  // Never re-expose stock battery glyphs during a layout/data gap.
  // An incoming foreground can reuse the dial before it has any icons.
  if (!box || (!info.hits.length && !rec.ui)) {
    if (!box || !rec.ui) releaseBadge(rec);
    rec.reason = box ? "waiting-icons" : "waiting-space";
    if (rec.ui && !box && info.bounds[2] >= 40 && info.bounds[3] >= 16)
      rec.ui.root.setHidden_(true);
    if (scan) replace(rec,info.targets);
    return false;
  }
  const ui = rec.ui || (rec.ui = createBadge());
  const attached = equal(ui.root.superview(), rec.host);
  // UIKit can reset a child frame or put a new foreground group above it.
  // Recheck on layout even when our own cached frame hasn't changed.
  if (!attached) ui.location = null;
  else if (scan) {
    const frame = read(ui.root, "frame");
    if (Array.isArray(frame) && frame.some((n,i) => Math.abs(n - box[i]) > 0.24))
      ui.location = null;
  }
  // Wi-Fi can disappear one layout before the new cellular badge arrives.
  // Keep the top slot for a short handoff without inventing any signal.
  const now = Date.now(), connected = data.wifi>=0 || !!info.mobile || !!info.hotspot;
  if (connected) rec.lostNetwork = null;
  else if (rec.connected) rec.lostNetwork = now;
  rec.connected = connected;
  const hold = rec.lostNetwork!=null && now>=rec.lostNetwork && now-rec.lostNetwork<1500;
  rec.waitingNetwork = hold;
  // Keep the normal Wi-Fi glyph even if a hotspot supplies no signal
  // measurement. The dot stays visible and both strength arcs remain dim.
  const inkData=info.hotspot && data.wifi<0 ? {...data,wifi:0} : data;
  paint(ui, box, inkData, info.tint, plan.clock, info.mobile, hold);
  try {
    paintMobile(ui,info.mobile,box[2]);
    coverBadge(rec,info.hotspot || info.mobile);
  } catch (_) {
    try { releaseBadge(rec); } catch (_) {}
    if (ui.mobile) ui.mobile.removeFromSuperview();
    ui.mobile = null;
    if (prefs.debug) log("[DuoBar Tròn] network glyph unavailable");
  }
  rec.clockRequested = prefs.clock;
  if (!attached) rec.host.addSubview_(ui.root);
  else if (scan && !info.front && rec.host.respondsToSelector_("bringSubviewToFront:"))
    rec.host.bringSubviewToFront_(ui.root);
  if (scan || !rec.owned.length) replace(rec, info.targets);
  if (ui.root.isHidden()) ui.root.setHidden_(false);
  if (ui.root.alpha() < 0.99) ui.root.setAlpha_(1);
  rec.reason = !info.hits.length ? "waiting-icons" : data.pct === null ? "waiting-data" :
    info.hotspot ? "visible-hotspot" : info.anchor ? "visible" : "visible-centered";
  return !!info.hits.length && data.pct !== null;
}
function update(rec, edit = false) {
  try {
    rec.ready = render(rec, edit);
    rec.config = prefs;
    if (prefs.debug && rec.reported !== rec.reason) {
      log("[DuoBar Tròn] " + rec.reason + " " + rec.info.bounds.slice(2).join("x"));
      rec.reported = rec.reason;
    }
  }
  catch (error) {
    rec.ready = false;
    if (rec.info) {
      try { replace(rec,rec.info.targets || rec.info.hits); } catch (_) {}
    }
    const msg = String(error).slice(0, 120);
    if (msg !== lastError) log("[DuoBar Tròn] " + msg);
    lastError = msg;
  }
}
const isForeground = v => /^(?:STUI|_UI)StatusBarForegroundView$/.test(className(v));
function usable(bar,v) {
  if (!v || v.isHidden() || v.alpha() <= .02) return false;
  const parent = v.superview();
  return !!parent && (equal(parent,bar) || equal(containingBar(v),bar));
}
function foreground(bar, rec, hint) {
  const reported = read(bar, "foregroundView");
  let host = reported;
  // During a crossfade foregroundView can point to the outgoing subtree
  // for several layouts. Remember the confirmed incoming sibling until the
  // property catches up, or the sibling itself leaves.
  if (hint && !equal(hint,reported) && usable(bar,hint)) {
    host = hint;
  } else if (rec?.override && equal(reported,rec.override.old) && usable(bar,rec.override.view)) {
    host = rec.override.view;
  } else if (!usable(bar,reported)) {
    const siblings = bar.subviews() || [];
    for (let i=siblings.length-1;i>=0;--i) {
      const view=siblings[i];
      if (isForeground(view) && usable(bar,view)) { host=view;break; }
    }
    if (equal(host,reported) && reported && !reported.superview()) host=null;
  }
  if (rec) rec.override=host && !equal(host,reported) ? {view:host,old:reported} : null;
  if (!host) return bar;
  const rect = host.bounds();
  // During a status-bar swap the foreground can be a zero-sized wrapper.
  if (rect[2] < 40 || rect[3] < 16) {
    const outer = bar.bounds();
    if (outer[2] >= 40 && outer[3] >= 16) return bar;
  }
  return host;
}
function containingBar(view) {
  let parent = read(view,"superview");
  for (let depth=0; parent && depth<12; depth++) {
    if (className(parent)==="STUIStatusBar") return parent;
    parent = read(parent,"superview");
  }
  return null;
}
function syncBar(bar,hint) {
  let rec = bars.find(item=>equal(item.bar,bar)) || parked.find(item=>equal(item.bar,bar));
  if (rec?.ui && (bar.isHidden() || read(read(bar,"window"),"isHidden"))) return;
  const host = foreground(bar,rec,hint);
  // During a handoff UIKit can move an entire foreground to a new bar.
  // Follow that view with its original hidden glyphs and signal baseline.
  // Ignore stale foreground getters on the outgoing status bar.
  if (!equal(host,bar)) {
    const parent = read(host,"superview");
    if (parent && !equal(parent,bar)) {
      const owner = containingBar(host);
      if (owner && !equal(owner,bar)) return;
    }
    if (!rec || !equal(rec.host,host)) {
      const prior = bars.find(r=>equal(r.host,host)) || parked.find(r=>equal(r.host,host));
      if (prior && (equal(parent,bar) || equal(containingBar(host),bar))) {
        if (rec) rec.bar=prior.bar;
        prior.bar=bar;
        rec=prior;
      }
    }
  }
  if (rec && parked.includes(rec)) {
    parked.splice(parked.indexOf(rec),1);
    bars.push(rec);
  }
  if (!rec) {
    rec = { bar, host, owned: [], registered: [], moved: [] };
    if (hint && equal(host,hint)) {
      const old=read(bar,"foregroundView");
      if (!equal(host,old)) rec.override={view:host,old};
    }
    bars.push(rec);
  } else if (!equal(host, rec.host)) {
    // UIKit can keep the outgoing foreground attached for a crossfade.
    // Reuse the same dial. Restore old icons only after detachment.
    releaseBadge(rec);
    clearNetwork(rec);
    rec.info = null;
    rec.host = host;
    rec.reported = null;
  }
  rec.absent = null;
  rec.wasAttached=!!read(bar,"window");
  rec.wasVisible=rec.wasAttached && !bar.isHidden() && !read(read(bar,"window"),"isHidden");
  update(rec);
}
// An absent bar may be covered, temporarily detached, or retired. Keep
// attached bars intact even if the window is hidden for the whole night.
// Detachment never changes the UI. Bound the cache for older bars that
// UIKit might reuse, and stop polling them once parked.
function reconcileAbsent(i, now) {
  const rec = bars[i], bar = rec.bar;
  const win = read(bar,"window");
  if (win) {
    rec.absent = null;
    if (!read(win,"isHidden") && !read(bar,"isHidden")) syncBar(bar);
    return;
  }
  if (rec.absent == null || now < rec.absent) {
    rec.absent = now;
    if (prefs.debug) log("[DuoBar Tròn] waiting-window");
    return;
  }
  if (now-rec.absent < 5000 || read(rec.host,"window")) return;
  bars.splice(i,1);
  rec.info=null;
  rec.override=null;
  rec.ready=false;
  parked.push(rec);
  if (parked.length > 3) parked.shift();
}
function refresh() {
  if (busy) return;
  busy = true;
  try {
    if (!running) {
      for (const rec of bars.concat(parked)) {
        try { disableBar(rec); } catch (_) {}
      }
      bars.length = parked.length = 0;
      return;
    }
    const live = views("STUIStatusBar") || [], now = Date.now();
    for (let i = bars.length - 1; i >= 0; --i) {
      if (!contains(live, bars[i].bar)) {
        try { reconcileAbsent(i, now); } catch (_) {}
      }
    }
    for (const bar of live) {
      try { syncBar(bar); }
      catch (error) { if (prefs.debug) log("[DuoBar Tròn] refresh " + String(error).slice(0,80)); }
    }
  } catch (error) {
    if (prefs.debug) log("[DuoBar Tròn] discovery " + String(error).slice(0,80));
  } finally { busy = false; }
}
function repaintSettings() {
  if (!running || busy) return;
  busy = true;
  try {
    const rescan = prefs.signal !== "Gốc" || prefs.carrier !== "Gốc" || !!prefs.name;
    for (const rec of bars) {
      if (rescan) rec.info=null;
      update(rec, true);
    }
  }
  finally { busy = false; }
}
// Apply on the first layout, like DuoBar 1.9.1. A delayed job only confirms
// the result, so delaying a timer cannot prevent the incoming bar from drawing.
function syncNow(bar,hint) {
  if (busy || !running) return;
  busy = true;
  try { syncBar(bar,hint); }
  finally { busy = false; }
}

function checkLater(bar, discover) {
  const now = Date.now();
  if (pending && (now < pending.start || now-pending.start > 1200)) pending = null;
  if (pending) {
    if (bar && !contains(pending.changed, bar)) pending.changed.push(bar);
    if (discover) {
      pending.discover = true;
      pending.until = now + 800;
    }
    return;
  }
  const batch = { changed: bar ? [bar] : [], discover, start:now, until:discover ? now + 800 : 0 };
  pending = batch;
  const delays = [0.08, 0.24, 0.60];
  function settle() {
    if (pending !== batch || !running) return;
    if (batch.discover) refresh();
    else for (const v of batch.changed) {
      try { syncNow(v); } catch (_) { batch.discover = true; }
    }
    const missing = !bars.length || bars.some(r => !r.ready &&
      (batch.discover || contains(batch.changed, r.bar)));
    if (delays.length && (missing || (batch.discover && Date.now()<batch.until))) {
      after(delays.shift(), settle);
    } else pending = null;
  }
  after(delays.shift(), settle);
}

function changed(bar,hint) {
  if (busy || !running) return;
  syncNow(bar,hint);
  checkLater(bar, false);
}

let controlTransitionUntil=-Infinity;
function transition(reason) {
  if (!running) return;
  if(reason==="control-center" || reason==="control-window" || reason==="control-state")
    controlTransitionUntil=Date.now()+1000;
  if (busy) { checkLater(null,true); return; }
  if (prefs.debug) log("[DuoBar Tròn] screen change " + reason);
  refresh();
  checkLater(null, true);
}

// Only observe status-bar views and screen lifecycle events. No dependency
// on the Island, gestures, the media player or a particular foreground app.
function watch(type, selector, notify) {
  try {
    if (!cls(type)) return false;
    return hook(type, selector, (view, original, arg) => {
      const result = original();
      if (running && !busy) {
        try { notify(view, arg); }
        catch (_) { checkLater(null, true); }
      }
      return result;
    })!==false;
  } catch (_) { return false; }
}
// Layout runs in bursts. Do the first pass synchronously, then let one
// settling pass sample data. A lost or moved dial always bypasses the limit.
function layoutChanged(bar) {
  const rec = bars.find(r=>equal(r.bar,bar)),now=Date.now();
  if (rec && pending && now>=rec.lastLayout && now-rec.lastLayout<48) {
    if (!rec.ui && rec.reason==="waiting-icons" && equal(rec.host,read(bar,"foregroundView"))) return;
    if (rec.ready && !rec.waitingNetwork && rec.data?.wifi>=0 &&
        rec.owned.length===rec.info.targets.length && !needsRepair(rec)) return;
  }
  changed(bar);
  const current=rec || bars.find(r=>equal(r.bar,bar));
  if (current) current.lastLayout=now;
}
const followsBar=watch("STUIStatusBar", "layoutSubviews", layoutChanged);
watch("STUIStatusBar", "didMoveToWindow", bar => {
  if (read(bar,"window")) changed(bar);
});
watch("STUIStatusBar", "setHidden:", (bar, hidden) => {
  if (!hidden) changed(bar);
});
function glyphAttached(view) {
  if (!read(view, "window")) return;
  let hint=null;
  for (let v=view,depth=0;v && depth<13;v=read(v,"superview"),depth++) {
    if (isForeground(v)) hint=v;
    if (className(v)==="STUIStatusBar") {changed(v,hint);return}
  }
}
for (const name of ["STUIStatusBarBatteryView", "STUIStatusBarWifiSignalView","STUIStatusBarCellularSignalView",
    "STUIStatusBarCellularTypeView","_UIStatusBarCellularTypeView","STUIStatusBarDataNetworkTypeView"])
  watch(name, "didMoveToWindow", glyphAttached);
// A reused cellular string can become an emergency notice before layout.
// Check only a radio label or a view we currently cover, never general text.
for (const name of ["STUIStatusBarStringView","_UIStatusBarStringView"]) {
  watch(name,"setText:",view=>{
    if (bars.some(r=>r.cover && equal(r.cover.v,view)) || radioText(read(view,"text")))
      glyphAttached(view);
  });
}
// UIKit can unhide a battery between layouts. Reassert only glyphs this
// instance already owns, leaving all unrelated views entirely alone.
for (const name of ["STUIStatusBarBatteryView","STUIStatusBarWifiSignalView"]) {
  watch(name, "setHidden:", (v, hide) => {
    if (hide || v.isHidden()) return;
    const rec=bars.find(r=>contains(r.owned,v));
    if (!rec || !rec.ui || !equal(rec.ui.root.superview(),rec.host) ||
        rec.ui.root.isHidden() || !equal(rec.host,foreground(rec.bar,rec))) {
      glyphAttached(v);return;
    }
    busy = true;
    try { v.setHidden_(true); } finally { busy = false; }
  });
}
// UIKit may lay out only the foreground during an interactive dismissal.
// The parent bar's layout hook then never fires. Reconcile known geometry
// immediately after UIKit finishes, while leaving the window transition alone.
function foregroundLayout(host) {
  const rec=bars.find(item=>equal(item.host,host));
  if (!rec?.ready || !rec.ui || !equal(rec.ui.root.superview(),host)) {
    glyphAttached(host);
    return;
  }
  if (host.isHidden() || !host.window()) return;
  busy = true;
  try { restoreForegroundLayout(host, rec); }
  finally { busy = false; }
}

function restoreForegroundLayout(host, rec) {
  if (!sameFrame(host.bounds(),rec.info.bounds) || rec.config!==prefs) {
    syncBar(rec.bar,host);
    return;
  }
  for (const move of rec.moved) {
    const rect=move.v.convertRect_toView_(move.v.bounds(),host);
    if (sameFrame(rect,move.hostBox) && equal(move.v.superview(),move.parent)) continue;
    // A new parent, clipping rectangle or symbol size requires a fresh slot.
    if (!equal(move.v.superview(),move.parent) || rect[2]!==move.hostBox[2] ||
        rect[3]!==move.hostBox[3] || !moveSignal(rec,{v:move.v,rect},move.hostBox)) {
      syncBar(rec.bar,host);
      return;
    }
    checkLater(rec.bar,false);
  }
  for (const [view,frame] of [[rec.ui.root,rec.ui.faceFrame],[rec.labelExpected && rec.label,rec.labelFrame]]) {
    if (!view || !frame) continue;
    if (!equal(view.superview(),host) || view.isHidden()) {syncBar(rec.bar,host);return}
    if (!sameFrame(view.frame(),frame)) view.setFrame_(frame);
    // A visible interpolation can outlive a corrected model frame. Only
    // settle our two owned views, while Control Center is changing state.
    if(Date.now()<controlTransitionUntil){
      const layer=view.layer();
      if(layer.respondsToSelector_("animationForKey:") && layer.animationForKey_("position"))
        layer.removeAnimationForKey_("position");
    }
  }
}
for(const type of ["STUIStatusBarForegroundView","_UIStatusBarForegroundView"]) {
  watch(type,"layoutSubviews",foregroundLayout);
  watch(type,"didMoveToWindow",glyphAttached);
  watch(type,"setHidden:",(view,hidden)=>{if(!hidden)glyphAttached(view)});
  watch(type,"didAddSubview:",(view,child)=>{
    if (child && status.test(className(child))) glyphAttached(view);
  });
}
watch("SBHomeScreenViewController", "viewDidAppear:", () => transition("home"));
for (const selector of ["viewDidAppear:", "viewDidDisappear:"])
  watch("CSCoverSheetViewController", selector, () => transition("cover"));
// Control Center is separate from the notification cover sheet. Observe
// its own presentation and dismissal, with a state check for other builds.
for (const selector of ["viewWillAppear:","viewWillDisappear:","viewDidAppear:","viewDidDisappear:"])
  watch("CCUIModularControlCenterOverlayViewController",selector,()=>transition("control-center"));
watch("SBControlCenterWindow","setHidden:",()=>transition("control-window"));

function preferencesChanged(poll=false) {
  const old = prefs;
  const next = settings();
  if (poll && Object.keys(next).every(key=>next[key]===old[key])) return;
  prefs = next;
  if (prefs.signal !== old.signal) {
    for (const rec of bars) {
      for (const move of rec.moved) resetSignal(move);
      rec.moved = [];
    }
  }
  if ((prefs.debug && !old.debug) || ["name","match","carrier","signal","clock"]
      .some(key=>old[key] !== prefs[key])) {
    for (const rec of bars) rec.reported = null;
    refresh();
  } else repaintSettings();
}
onPrefs(() => preferencesChanged());
onSwitch(on => {
  running = !!on;
  pending = latest = null;
  refresh();
});
// Healthy bars stay bound to their own foregrounds. Only recover globally
// when tracking is unavailable, a window is missing, or a transition occurs.
function singleton(type) {
  try { return read(cls(type),"sharedInstance"); } catch (_) { return null; }
}
const backlight = singleton("SBBacklightController");
const controlCenter = singleton("SBControlCenterController");
function screenLit() {
  const on = read(backlight,"screenIsOn") ?? read(backlight,"isScreenOn");
  return on == null ? null : !!on;
}
let lit = screenLit(), panel = read(controlCenter,"isVisible");
let lastTick = Date.now(), checks = 0;
function needsRepair(rec) {
  if (rec.absent != null || !rec.ui || !rec.ready || rec.config!==prefs) return true;
  if (!equal(foreground(rec.bar,rec),rec.host)) return true;
  if (rec.clockRequested !== prefs.clock || !rec.info || !sameFrame(rec.host.bounds(),rec.info.bounds)) return true;
  if (rec.info.hits.some(v=>!v.superview() || (rec.wasAttached && !read(v,"window")))) return true;
  if (rec.info.signalFrames && rec.info.signals.some((s,i)=>
      !sameFrame(read(s.v,"frame"),rec.info.signalFrames[i]))) return true;
  if (rec.waitingNetwork) return true;
  if (rec.info.hotspot) {
    const v=rec.info.hotspot.v;
    if(!rec.cover || v.isHidden() || v.alpha()<=.02 || !v.superview() ||
       !equal(read(rec.cover.layer,"mask"),rec.cover.mask) ||
       !clientLink(v,className(v),wifiIcon(rec.bar)))return true;
  }
  if (rec.info.mobile) {
    const m = rec.info.mobile;
    if (!rec.cover || m.v.isHidden() || m.v.alpha()<=0.02 || !read(m.v,"superview") ||
        !equal(read(rec.cover.layer,"mask"),rec.cover.mask) ||
        !equal(read(rec.ui.mobile,"superview"),rec.ui.root)) return true;
    const value = m.text && read(m.v,"text");
    if (value!=null && radioText(value)!==m.text) return true;
  }
  const root = rec.ui.root;
  if (!equal(root.superview(),rec.host) || root.isHidden() || root.alpha() < 0.99) return true;
  const frame = read(root,"frame");
  if (Array.isArray(frame) && frame.join(",") !== rec.ui.location) return true;
  if (rec.owned.some(v=>!v.isHidden())) return true;
  if (rec.label && rec.labelExpected &&
      (!equal(rec.label.superview(),rec.host) || rec.label.isHidden() || rec.label.alpha()<0.99 ||
       !sameFrame(rec.label.frame(),rec.labelFrame))) return true;
  return rec.moved.some(m=>!sameFrame(read(m.v,"frame"),m.applied));
}
every(1, () => {
  if (!running || busy) return;
  const now = Date.now(), gap = now-lastTick;
  lastTick = now;
  const on = screenLit(), wake = lit === false && on === true;
  lit = on;
  if (on === false) { pending=null; return; }
  const open = read(controlCenter,"isVisible"), switched = open != null && panel != null && !!open !== !!panel;
  panel = open;
  if (wake || switched || gap > 2000 || gap < 0) {
    pending = null;
    checks = 0;
    transition(wake ? "wake" : switched ? "control-state" : "resume");
    return;
  }
  if (pending && (now<pending.start || now-pending.start>=1000)) {
    const lost=pending;
    pending=null;
    if (lost.discover) {checks=0;refresh();return}
  }
  if (checks%2===1) preferencesChanged(true);
  const sampleDue=++checks>=5;
  if (sampleDue) checks=0;
  if (sampleDue && (!followsBar || bars.some(r=>!read(r.bar,"window")))) {refresh();return}
  let visible=false, lostWindow=false;
  for (const rec of bars) {
    try {
      const win=read(rec.bar,"window");
      if (rec.wasAttached && !win && rec.absent==null) lostWindow=true;
      if (rec.bar.isHidden() || read(win,"isHidden")) {
        if (rec.wasVisible) lostWindow=true;
        rec.wasVisible=false;continue;
      }
      if ((rec.absent != null || rec.wasAttached) && !win) continue;
      visible=true;
      let repair=(!rec.wasVisible && rec.wasAttached && !!win) || needsRepair(rec);
      rec.wasAttached=!!win;
      rec.wasVisible=!!win;
      if (!repair && sampleDue) {
        const data=sample(rec.bar);
        repair=Object.keys(data).some(key=>data[key]!==rec.data[key]) ||
          (data.wifiConnected && !rec.info.hotspot && lateWifiIcon(rec));
      }
      if (repair) syncNow(rec.bar);
      else if (prefs.clock) syncClock(rec.ui,now);
    } catch (_) { /* the next discovery reconciles retired bars */ }
  }
  if (lostWindow || (!visible && (checks<=1 || sampleDue))) refresh();
});
refresh();
