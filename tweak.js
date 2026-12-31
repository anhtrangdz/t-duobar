// T - DuoBar Tròn 2.1.0 for jinsb. Circular SE 3 layout by anhtrangdz.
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
// placeholder signal. The cellular display stays under system control.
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
function layout(bounds, centerY, blocks, opt) {
  const [left, top, width, height] = bounds;
  if (!bounds.every(Number.isFinite) || !Number.isFinite(centerY) || height < 16 || width < 40) return null;
  const maxDiameter = Math.floor((height - 1) * 2) / 2;
  const wanted = bound(snap(Math.min(26,maxDiameter) * opt.scale), 15, maxDiameter);
  const right = left + width - 2, preferred = left + width - opt.margin;
  const limit = left + (width > 160 ? width * 0.55 : 1);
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
    const x = bound(snap(preferred - d), lo, hi - d);
    const y = bound(snap(centerY - d/2 - opt.y), top + 0.5, top + height - d - 0.5);
    return [x, y, d, d];
  }
  return null;
}

function palette(tint, data, mode) {
  const ink = mode === "White" ? white : mode === "Black" ? black : (tint || white);
  const rgb = (r,g,b) => Paint.colorWithRed_green_blue_alpha_(r/255,g/255,b/255,1);
  const charge = data.plugged ? rgb(71,219,147) : data.saving ? rgb(245,184,20) :
    data.pct <= 20 ? rgb(255,105,97) : ink;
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

function paint(ui, frame, data, tint) {
  const d = frame[2], online = data.wifi >= 0;
  const size = [d, prefs.digits, online, prefs.digits && data.pct === 100].join("/");
  const location = frame.join(",");
  if (ui.location !== location) ui.root.setFrame_(frame);
  if (size !== ui.size) {
    const g = dial(d, prefs.digits, online, data.pct === 100);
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
    ui.level.setStrokeEnd_(data.pct / 100);
    ui.level.setHidden_(data.pct === 0);
    ui.label.setText_(String(data.pct));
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
  ui.size = size;
  ui.pct = data.pct;
  ui.wifi = data.wifi;
  ui.colorKey = colorKey;
  ui.tint = tint;
}

const status = /^_?(?:STUI|UI)StatusBar/;
const protectedIcon = /Privacy|Recording|Microphone|Camera|Airplane|Location|VPN|Hotspot|Bluetooth|Satellite|SOS|Time|Focus|Alarm/i;
// SIM bars, service indicators and system labels are occupied space only.
// Never give these views to replace(), even on the no-data fallback path.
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
      if (!color && (kind || networkIcon.test(name))) {
        const ink = read(v, "activeColor");
        if (ink && ink.respondsToSelector_("colorWithAlphaComponent:")) color = ink;
      }
      if (kind) {
        hits.push(v);
        if (kind === "battery") {
          const screen = v.convertRect_toView_(v.bounds(), host);
          if (screen[2] > 4 && screen[3] > 3 && (!anchor || screen[2] > anchor[2])) anchor = screen;
        }
        continue;
      }
      if (!labelColor && /String|Label/.test(name)) labelColor = read(v, "textColor");
      if (protectedIcon.test(name) || networkIcon.test(name) || /String|Label|ImageView|Glyph/.test(name)) {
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
  blocks.sort((a,b) => a[0]-b[0]);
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
function replace(rec, targets) {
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
function render(rec, scan, edit) {
  // A slider drag does not need another round trip for battery/network data.
  const data = edit ? rec.data : sample(rec.bar);
  if (!rec.info || !!rec.data !== !!data ||
      (data && rec.data && (data.wifi >= 0) !== (rec.data.wifi >= 0))) scan = true;
  if (scan) {
    rec.info = inspect(rec);
    rec.registered = rec.registered.filter(v => contains(rec.info.hits, v));
  }
  rec.data = data;
  const info = rec.info;
  const box = data && info.anchor && layout(info.bounds, info.anchor[1] + info.anchor[3]/2, info.blocks, prefs);
  if (!box) {
    if (rec.ui && !rec.ui.root.isHidden()) rec.ui.root.setHidden_(true);
    if (rec.owned.length) replace(rec, []);
    return;
  }
  const ui = rec.ui || (rec.ui = createBadge());
  paint(ui, box, data, info.tint);
  if (!equal(ui.root.superview(), rec.host)) rec.host.addSubview_(ui.root);
  if (scan || !rec.owned.length) replace(rec, info.hits);
  else if (!edit) for (const v of rec.owned) {
    if (!v.isHidden()) v.setHidden_(true);
  }
  if (ui.root.isHidden()) ui.root.setHidden_(false);
}
function update(rec, scan, edit = false) {
  try { render(rec, scan, edit); }
  catch (error) {
    restore(rec, false);
    rec.info = null;
    const msg = String(error).slice(0, 120);
    if (msg !== lastError) log("[DuoBar Tròn] " + msg);
    lastError = msg;
  }
}
function syncBar(bar) {
  const host = read(bar, "foregroundView") || bar;
  let rec = bars.find(item => equal(item.bar, bar));
  if (!rec) {
    rec = { bar, host, owned: [], registered: [] };
    bars.push(rec);
  } else if (!equal(host, rec.host)) {
    restore(rec, true);
    rec.registered = [];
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
function repaint(edit = false) {
  if (!running || busy) return;
  busy = true;
  try { for (const rec of bars) update(rec, false, edit); }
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
onPrefs(() => { prefs = settings(); repaint(true); });
onSwitch(on => { running = !!on; pending = null; refresh(); });
every(4, () => {
  if (!running || pending || busy) return;
  if (!observes || !bars.length || ++ticks % 5 === 0) refresh();
  else repaint();
});
refresh();
