// T - DuoBar Mini 2.0.0 for jinsb. Independent rectangle design by anhtrangdz.
// DuoBar by Huy Nguyễn (34306). Original jinsb port by Mr. Potato (Mr-P0tat00).
const Paint = cls("UIColor"), View = cls("UIView");
const none = Paint.clearColor(), white = Paint.whiteColor(), black = Paint.blackColor();
const mark = 0x54444d32, legacy = 0x44554f;
const bars = [];
let running = true, busy = false, lastError = "", pending = null, ticks = 0;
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
  return { scale: number("scale", 100, 80, 140) / 100, margin: number("inset", 6, 2, 60),
    y: number("offsetY", 0, -20, 20), digits: pref("showPercent") !== false,
    color: pref("colorMode") || "Adaptive" };
}
let prefs = settings();

// Data is local to each status bar. Missing connectivity never becomes a
// placeholder signal. Neither radio strength nor a carrier name is read.
function sample(bar) {
  const data = read(bar, "currentData");
  let battery = read(data, "mainBatteryEntry"), wifi = read(data, "wifiEntry");
  if (!battery) {
    const aggregate = read(bar, "currentAggregatedData");
    battery = battery || read(aggregate, "mainBatteryEntry");
    if (!data) wifi = read(aggregate, "wifiEntry");
  }
  const value = read(battery, "capacity");
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  const state = read(battery, "state");
  const signal = read(wifi, "isEnabled") ? read(wifi, "displayValue") : null;
  const power = read(cls("NSProcessInfo"), "processInfo");
  return { pct: Math.round(value), plugged: state === 1 || state === 2,
    saving: !!read(power, "isLowPowerModeEnabled"),
    wifi: Number.isFinite(signal) && signal >= 0 ? bound(Math.round(signal), 0, 2) : -1 };
}

// All measurements are in status-bar points. Reserve room for unrelated
// indicators first. Keep the right edge fixed when the Wi-Fi symbol vanishes.
function layout(bounds, centerY, blocks, data, opt) {
  const [left, top, width, height] = bounds;
  if (!bounds.every(Number.isFinite) || height < 14 || width < 40) return null;
  const connected = data.wifi >= 0;
  const base = connected && opt.digits ? 39 : opt.digits ? 27 : 25;
  const scale = Math.min(opt.scale, (height - 1) / 18);
  const w = snap(base * scale), h = snap(18 * scale);
  const y = bound(snap(centerY - h / 2 - opt.y), top + 0.5, top + height - h - 0.5);
  let right = left + width - opt.margin;
  const limit = left + (width > 160 ? width * 0.55 : 1);
  for (const [x, by, bw, bh] of blocks.slice().sort((a, b) => b[0] - a[0])) {
    if (by >= y + h || by + bh <= y || x >= right + 2 || x + bw <= right - w - 2) continue;
    right = x - 2;
  }
  const x = Math.floor((right - w) * 2) / 2;
  if (x < limit) return null;
  const body = w - snap(2.5 * scale);
  const meterOnly = !connected && !opt.digits;
  const thickness = meterOnly ? h - snap(7 * scale) : snap(1.6 * scale);
  const pad = snap(3.5 * scale);
  const track = [pad, meterOnly ? snap((h - thickness) / 2) : h - snap(4 * scale),
    body - 2 * pad, thickness];
  const labelX = connected ? snap(15 * scale) : 0;
  return { frame: [x, y, w, h], scale, body, h, track, connected, digits: opt.digits,
    label: [labelX, 0, body - labelX - (connected ? snap(1.5 * scale) : 0), h - snap(3 * scale)],
    radioX: connected && opt.digits ? snap(9 * scale) : snap(body / 2),
    radioY: snap(10.5 * scale) };
}

function palette(tint, data, mode) {
  const ink = mode === "White" ? white : mode === "Black" ? black : (tint || white);
  const rgb = (r,g,b) => Paint.colorWithRed_green_blue_alpha_(r/255,g/255,b/255,1);
  const charge = data.plugged ? rgb(45,201,100) : data.saving ? rgb(245,184,20) :
    data.pct <= 20 ? rgb(248,67,63) : ink;
  return { ink, charge, dim: ink.colorWithAlphaComponent_(0.27), edge: ink.colorWithAlphaComponent_(0.78) };
}

// Reuse one body, two arcs, one dot and the numeric label for the life of
// this bar. Changing battery capacity does not allocate new drawing paths.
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
  whenGone(root, "setHidden:", 1);
  const body = part(root), tip = part(root), track = part(body), level = part(body);
  const text = part(body, cls("UILabel"));
  text.setTextAlignment_(1);
  text.setAdjustsFontSizeToFitWidth_(true);
  text.setMinimumScaleFactor_(0.8);
  const arcs = [0, 1].map(() => {
    const arc = cls("CAShapeLayer").layer();
    arc.setFillColor_(none.CGColor());
    arc.setLineCap_("round");
    body.layer().addSublayer_(arc);
    return arc;
  });
  return { root, body, tip, track, level, text, arcs, dot: part(body) };
}
function roundBox(v, frame, radius) {
  v.setFrame_(frame);
  v.layer().setCornerRadius_(radius);
}
function shape(ui, box) {
  const { scale: s, body: w, h, track, radioX: x, radioY: y } = box;
  roundBox(ui.body, [0, 0, w, h], snap(5 * s));
  ui.body.layer().setBorderWidth_(Math.max(0.75, s));
  roundBox(ui.tip, [w + snap(0.75 * s), snap(h / 3), snap(1.5 * s), snap(h / 3)], 0.75 * s);
  roundBox(ui.track, track, track[3] / 2);
  ui.text.setFrame_(box.label);
  ui.text.setHidden_(!box.digits);
  ui.text.setFont_(cls("UIFont").systemFontOfSize_weight_(10.5 * s, 0.45));
  const dot = 2.3 * s;
  roundBox(ui.dot, [x - dot / 2, y - dot / 2, dot, dot], dot / 2);
  ui.dot.setHidden_(!box.connected);
  for (let i = 0; i < 2; i++) {
    const arc = ui.arcs[i];
    arc.setHidden_(!box.connected);
    if (!box.connected) continue;
    const path = cls("UIBezierPath").bezierPathWithArcCenter_radius_startAngle_endAngle_clockwise_(
      [x, y], (i ? 7.1 : 4.0) * s, 1.26 * Math.PI, 1.74 * Math.PI, true);
    arc.setPath_(path.CGPath());
    arc.setLineWidth_(1.65 * s);
  }
}
function paint(ui, box, data, tint) {
  const location = box.frame.join(",");
  if (ui.location !== location) ui.root.setFrame_(box.frame);
  const size = [box.scale, box.connected, box.digits].join("/");
  const value = [size, data.pct, data.wifi, data.saving, data.plugged, prefs.color].join("/");
  if (ui.size !== size) shape(ui, box);
  if (ui.value !== value || !equal(ui.tint, tint)) {
    const c = palette(tint, data, prefs.color);
    ui.body.layer().setBorderColor_(c.edge.CGColor());
    ui.tip.setBackgroundColor_(c.edge);
    ui.track.setBackgroundColor_(c.dim);
    ui.level.setBackgroundColor_(c.charge);
    const [x,y,w,h] = box.track;
    const fill = data.pct ? Math.max(0.5, snap(w * data.pct / 100)) : 0;
    roundBox(ui.level, [x,y,fill,h], Math.min(h, fill) / 2);
    ui.level.setHidden_(fill === 0);
    ui.text.setText_(String(data.pct));
    ui.text.setTextColor_(c.ink);
    ui.dot.setBackgroundColor_(c.ink);
    ui.arcs.forEach((arc, i) => arc.setStrokeColor_((data.wifi > i ? c.ink : c.dim).CGColor()));
    ui.value = value;
    ui.tint = tint;
  }
  ui.location = location;
  ui.size = size;
}

const status = /^_?(?:STUI|UI)StatusBar/;
const protectedIcon = /Privacy|Recording|Microphone|Camera|Airplane|Location|VPN|Hotspot|Bluetooth|Satellite|SOS|Time|Focus|Alarm/i;
const serviceText = /^(?:2G|3G|4G|5G(?:\s?(?:UC|UW|\+))?|LTE\+?|EDGE|GPRS)$/i;
function identify(name, v) {
  if (!status.test(name) || protectedIcon.test(name)) return "";
  if (/Battery/i.test(name) && !/Accessory|Bluetooth|Headphone/i.test(name)) return "battery";
  if (/WiFi/i.test(name)) return "wifi";
  if (/Cellular|MobileSignal|RadioSignal|StatusBarSignalView|DataNetworkItemView/i.test(name)) return "sim";
  if (/String|Label/.test(name)) {
    const label = String(read(v, "text") || "").trim();
    if (/^\d{1,3}\s?%$/.test(label)) return "percent";
    if (serviceText.test(label)) return "sim";
  }
  return "";
}
function inspect(rec) {
  const { host, owned } = rec;
  const bounds = host.bounds(), hits = [], blocks = [];
  let color, labelColor, anchor, remaining = 150;
  function visit(parent, depth) {
    if (depth > 12) throw Error("Status subtree is too deep");
    for (const v of parent.subviews() || []) {
      if (--remaining < 0) throw Error("Status subtree is too large");
      const tag = v.tag();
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
      const kind = identify(name, v);
      if (kind) {
        hits.push({view:v, kind});
        if (kind === "battery") {
          const screen = v.convertRect_toView_(v.bounds(), host);
          if (screen[2] > 4 && screen[3] > 3 && (!anchor || screen[2] > anchor[2])) anchor = screen;
        }
        if (!color && kind !== "sim") {
          const ink = read(v, "activeColor");
          if (ink && ink.respondsToSelector_("colorWithAlphaComponent:")) color = ink;
        }
        continue;
      }
      if (!labelColor && /String|Label/.test(name)) labelColor = read(v, "textColor");
      if (protectedIcon.test(name) || /String|Label|ImageView|Glyph/.test(name)) {
        const screen = v.convertRect_toView_(v.bounds(), host);
        const [x,,w,h] = screen;
        if (w > 0 && h > 0 && w < bounds[2] * 0.42 && x + w > bounds[0] + bounds[2] / 2)
          blocks.push(screen);
        continue;
      }
      visit(v, depth + 1);
    }
  }
  visit(host, 0);
  return { bounds, hits, blocks, anchor, tint: color || labelColor || white };
}

function restore(rec, detach) {
  if (rec.ui) {
    try {
      rec.ui.root.setHidden_(true);
      if (detach) rec.ui.root.removeFromSuperview();
    } catch (_) {}
  }
  for (const v of rec.owned) { try { v.setHidden_(false); } catch (_) {} }
  rec.owned = [];
}
function replace(rec, hits, full) {
  const targets = hits.filter(h => full || h.kind === "sim").map(h => h.view);
  for (const v of rec.owned) if (!contains(targets, v)) v.setHidden_(false);
  rec.owned = rec.owned.filter(v => contains(targets, v));
  for (const v of targets) {
    if (!contains(rec.owned, v)) {
      whenGone(v, "setHidden:", 0);
      rec.owned.push(v);
    }
    if (!v.isHidden()) v.setHidden_(true);
  }
}
function render(rec, scan) {
  if (scan || !rec.info) rec.info = inspect(rec);
  const info = rec.info, data = sample(rec.bar);
  const box = data && info.anchor && layout(info.bounds, info.anchor[1] + info.anchor[3]/2, info.blocks, data, prefs);
  if (!box) {
    if (rec.ui && !rec.ui.root.isHidden()) rec.ui.root.setHidden_(true);
    replace(rec, info.hits, false);
    return;
  }
  const ui = rec.ui || (rec.ui = createBadge());
  paint(ui, box, data, info.tint);
  if (!equal(ui.root.superview(), rec.host)) rec.host.addSubview_(ui.root);
  replace(rec, info.hits, true);
  if (ui.root.isHidden()) ui.root.setHidden_(false);
}
function update(rec, scan) {
  try { render(rec, scan); }
  catch (error) {
    restore(rec, false);
    rec.info = null;
    const msg = String(error).slice(0, 120);
    if (msg !== lastError) log("[DuoBar Mini] " + msg);
    lastError = msg;
  }
}
function syncBar(bar) {
  const host = read(bar, "foregroundView") || bar;
  let rec = bars.find(item => equal(item.bar, bar));
  if (!rec) {
    rec = { bar, host, owned: [] };
    bars.push(rec);
  } else if (!equal(host, rec.host)) {
    restore(rec, true);
    rec.host = host;
  }
  update(rec, true);
}
function refresh() {
  if (busy) return;
  busy = true;
  try {
    const live = running ? views("STUIStatusBar") : [];
    for (let i = bars.length - 1; i >= 0; --i) {
      if (!contains(live, bars[i].bar)) {
        restore(bars[i], true);
        bars.splice(i, 1);
      }
    }
    for (const bar of live) syncBar(bar);
  } finally { busy = false; }
}
function repaint() {
  if (!running || busy) return;
  busy = true;
  try { for (const rec of bars) update(rec, false); }
  finally { busy = false; }
}
function schedule(bar) {
  if (busy || !running) return;
  if (pending) {
    if (!contains(pending, bar)) pending.push(bar);
    return;
  }
  const batch = [bar];
  pending = batch;
  after(0.025, () => {
    if (pending !== batch || !running) return;
    pending = null;
    busy = true;
    try { for (const item of batch) syncBar(item); }
    finally { busy = false; }
  });
}
let observes = false;
try {
  observes = hook("STUIStatusBar", "layoutSubviews", (bar, original) => {
    const result = original();
    schedule(bar);
    return result;
  }) !== false;
} catch (_) {}
onPrefs(() => { prefs = settings(); repaint(); });
onSwitch(on => { running = !!on; pending = null; refresh(); });
every(4, () => {
  if (!running || pending || busy) return;
  if (!observes || !bars.length || ++ticks % 5 === 0) refresh();
  else repaint();
});
refresh();
