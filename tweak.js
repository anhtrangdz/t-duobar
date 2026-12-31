// T - DuoBar Tròn 2.1.1 for jinsb. Circular SE 3 layout by anhtrangdz.
// DuoBar by Huy Nguyễn (34306). Original jinsb port by Mr. Potato (Mr-P0tat00).
const Paint = cls("UIColor"), View = cls("UIView");
const none = Paint.clearColor(), white = Paint.whiteColor(), black = Paint.blackColor();
const mark = 0x54444d32, legacy = 0x44554f;
const bars = [];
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
  return { scale: number("scale", 100, 80, 140) / 100, margin: number("inset", 6, 2, 60),
    y: number("offsetY", 0, -20, 20), digits: pref("showPercent") !== false,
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
    if (!battery && latest && now >= latest.at && now-latest.at < 3000) return latest.data;
    return null;
  }
  const state = read(battery, "state");
  const signal = read(wifi, "isEnabled") ? read(wifi, "displayValue") : null;
  const power = read(cls("NSProcessInfo"), "processInfo");
  const result = { pct: Math.round(value), plugged: state === 1 || state === 2,
    saving: !!read(power, "isLowPowerModeEnabled"),
    wifi: Number.isFinite(signal) && signal >= 0 ? bound(Math.round(signal), 0, 2) : -1 };
  latest = { at: now, data: result };
  return result;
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
  let color, labelColor, anchor, alternate, remaining = 150, front = false;
  function visit(parent, depth) {
    if (depth > 12) throw Error("Status subtree is too deep");
    const children = parent.subviews() || [];
    if (!depth && rec.ui) front = equal(children[children.length-1], rec.ui.root);
    for (const v of children) {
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
        const screen = v.convertRect_toView_(v.bounds(), host);
        if (screen.every(Number.isFinite) && screen[2] > 4 && screen[3] > 3) {
          if (kind === "battery" && (!anchor || screen[2] > anchor[2])) anchor = screen;
          else if (!alternate) alternate = screen;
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
  return { bounds, hits, blocks, front, anchor:anchor || alternate, tint:color || labelColor || white };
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
  rec.ready = false;
  rec.info = null;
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
function render(rec, edit) {
  // A slider drag does not need another round trip for battery/network data.
  const data = edit ? rec.data : sample(rec.bar);
  const scan = !edit || !rec.info;
  if (scan) {
    rec.info = inspect(rec);
    rec.registered = rec.registered.filter(v => contains(rec.info.hits, v));
  }
  rec.data = data;
  const info = rec.info;
  const center = info.anchor ? info.anchor[1] + info.anchor[3]/2 : info.bounds[1] + info.bounds[3]/2;
  const box = data && info.hits.length && layout(info.bounds, center, info.blocks, prefs);
  if (!box) {
    rec.reason = !data ? "waiting-data" : !info.hits.length ? "waiting-icons" : "waiting-space";
    if (rec.ui && !rec.ui.root.isHidden()) rec.ui.root.setHidden_(true);
    if (rec.owned.length) replace(rec, []);
    return false;
  }
  const ui = rec.ui || (rec.ui = createBadge());
  const attached = equal(ui.root.superview(), rec.host);
  // UIKit can reset a child frame or put a new foreground group above it.
  // Recheck on layout even when our own cached frame hasn't changed.
  if (scan && attached) {
    const frame = read(ui.root, "frame");
    if (Array.isArray(frame) && frame.some((n,i) => Math.abs(n - box[i]) > 0.24))
      ui.location = null;
  }
  paint(ui, box, data, info.tint);
  if (!attached) rec.host.addSubview_(ui.root);
  else if (scan && !info.front && rec.host.respondsToSelector_("bringSubviewToFront:"))
    rec.host.bringSubviewToFront_(ui.root);
  if (scan || !rec.owned.length) replace(rec, info.hits);
  if (ui.root.isHidden()) ui.root.setHidden_(false);
  rec.reason = info.anchor ? "visible" : "visible-centered";
  return true;
}
function update(rec, edit = false) {
  try {
    rec.ready = render(rec, edit);
    if (prefs.debug && rec.reported !== rec.reason) {
      log("[DuoBar Tròn] " + rec.reason + " " + rec.info.bounds.slice(2).join("x"));
      rec.reported = rec.reason;
    }
  }
  catch (error) {
    restore(rec, false);
    const msg = String(error).slice(0, 120);
    if (msg !== lastError) log("[DuoBar Tròn] " + msg);
    lastError = msg;
  }
}
function foreground(bar) {
  const host = read(bar, "foregroundView");
  if (!host) return bar;
  const rect = host.bounds();
  // During a status-bar swap the foreground can be a zero-sized wrapper.
  if (rect[2] < 40 || rect[3] < 16) {
    const outer = bar.bounds();
    if (outer[2] >= 40 && outer[3] >= 16) return bar;
  }
  return host;
}
function syncBar(bar, host = foreground(bar)) {
  let rec = bars.find(item => equal(item.bar, bar));
  if (!rec) {
    rec = { bar, host, owned: [], registered: [] };
    bars.push(rec);
  } else if (!equal(host, rec.host)) {
    restore(rec, true);
    rec.registered = [];
    rec.host = host;
    rec.reported = null;
  }
  rec.scanAt = Date.now();
  update(rec);
}
function refresh() {
  if (busy) return;
  busy = true;
  try {
    const live = running ? (views("STUIStatusBar") || []) : [];
    for (let i = bars.length - 1; i >= 0; --i) {
      if (!contains(live, bars[i].bar)) {
        // Discovery can lag behind the layout callback for a visible window.
        // Keep repairing that exact bar until UIKit actually detaches it.
        const bar = bars[i].bar;
        const win = running && read(bar,"window");
        if (win && !read(win,"isHidden") && !read(bar,"isHidden")) {
          try { syncBar(bar); } catch (_) {}
          continue;
        }
        restore(bars[i], true);
        bars.splice(i, 1);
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
  try { for (const rec of bars) update(rec, true); }
  finally { busy = false; }
}
// Apply on the first layout, like DuoBar 1.9.1. A delayed job only confirms
// the result, so delaying a timer cannot prevent the incoming bar from drawing.
function syncNow(bar, host) {
  if (busy || !running) return;
  busy = true;
  try { syncBar(bar, host); }
  finally { busy = false; }
}

function checkLater(bar, discover) {
  if (pending) {
    if (bar && !contains(pending.changed, bar)) pending.changed.push(bar);
    if (discover) pending.discover = true;
    return;
  }
  const batch = { changed: bar ? [bar] : [], discover };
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
    if (delays.length && (missing || (batch.discover && delays.length === 2))) {
      after(delays.shift(), settle);
    } else pending = null;
  }
  after(delays.shift(), settle);
}

function changed(bar, force) {
  if (busy || !running) return;
  const rec = bars.find(r => equal(r.bar, bar));
  const host = foreground(bar);
  const first = !pending || !contains(pending.changed, bar);
  const changedHost = !rec || !equal(host, rec.host);
  const removed = rec && rec.ready && (rec.ui.root.isHidden() ||
    !equal(rec.ui.root.superview(), host));
  if (force || first || changedHost || removed || Date.now()-rec.scanAt >= (rec.ready ? 100 : 40))
    syncNow(bar, host);
  checkLater(bar, false);
}

function transition() {
  if (!running || busy) return;
  if (prefs.debug) log("[DuoBar Tròn] screen change");
  refresh();
  checkLater(null, true);
}

// Only observe status-bar views and screen lifecycle events. No dependency
// on the Island, gestures, the media player or a particular foreground app.
function watch(type, selector, notify) {
  try {
    if (!cls(type)) return;
    hook(type, selector, (view, original, arg) => {
      const result = original();
      if (running && !busy) {
        try { notify(view, arg); }
        catch (_) { checkLater(null, true); }
      }
      return result;
    });
  } catch (_) { /* optional class or selector on this OS */ }
}
watch("STUIStatusBar", "layoutSubviews", bar => changed(bar, false));
watch("STUIStatusBar", "didMoveToWindow", bar => {
  if (read(bar,"window")) changed(bar, true);
});
watch("STUIStatusBar", "setHidden:", (bar, hidden) => {
  if (!hidden) changed(bar, true);
});
function glyphAttached(view) {
  if (!read(view, "window")) return;
  let parent = read(view, "superview");
  for (let i = 0; parent && i < 12; ++i) {
    if (className(parent) === "STUIStatusBar") {
      changed(parent, true);
      return;
    }
    parent = read(parent, "superview");
  }
}
for (const name of ["STUIStatusBarBatteryView", "STUIStatusBarWifiSignalView"])
  watch(name, "didMoveToWindow", glyphAttached);
watch("SBHomeScreenViewController", "viewDidAppear:", transition);
for (const selector of ["viewDidAppear:", "viewDidDisappear:"])
  watch("CSCoverSheetViewController", selector, transition);

onPrefs(() => {
  const old = prefs;
  prefs = settings();
  if (prefs.debug && !old.debug) {
    for (const rec of bars) rec.reported = null;
    refresh();
  } else repaintSettings();
});
onSwitch(on => {
  running = !!on;
  pending = latest = null;
  refresh();
});
// Refresh even if a previously scheduled callback did not run. A missing
// anchor must never get stuck in cached geometry for the next 20 seconds.
every(5, () => {
  if (!running || busy) return;
  pending = null;
  refresh();
});
refresh();
