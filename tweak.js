// T - DuoBar Tròn 2.2.0 for jinsb. Circular SE 3 layout by anhtrangdz.
// DuoBar by Huy Nguyễn (34306). Original jinsb port by Mr. Potato (Mr-P0tat00).
const Paint = cls("UIColor"), View = cls("UIView");
const none = Paint.clearColor(), white = Paint.whiteColor(), black = Paint.blackColor();
const mark = 0x54444d32, nameMark = mark + 1, legacy = 0x44554f;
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
  const side = key => {
    const value = pref(key);
    return ["Trái","Phải","Ẩn"].includes(value) ? value : "Gốc";
  };
  const text = key => String(pref(key) || "").replace(/[\r\n\t]+/g, " ").trim();
  return { scale: number("scale", 100, 80, 140) / 100, margin: number("inset", 6, 2, 60),
    y: number("offsetY", 0, -20, 20), digits: pref("showPercent") !== false,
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
  ui.size = size;
  ui.pct = data.pct;
  ui.wifi = data.wifi;
  ui.colorKey = colorKey;
  ui.tint = tint;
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
function inspect(rec) {
  const { host, owned } = rec;
  const bounds = host.bounds(), hits = [], blocks = [];
  const signals = [], carriers = [], net = carrierInfo(rec.bar);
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
      if (net && /Airplane|SOS|Emergency|NoService/i.test(name)) net.blocked = true;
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
        } else if (isCarrier(net,v,name)) {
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
  blocks.sort((a,b) => a[0]-b[0]);
  return { bounds, hits, blocks, front, signals, carriers, net, anchor:anchor || alternate, tint:color || labelColor || white };
}

function restore(rec, detach) {
  clearNetwork(rec);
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
    rec.info = inspect(rec);
    rec.registered = rec.registered.filter(v => contains(rec.owned,v) || contains(rec.info.hits, v) ||
      rec.info.carriers.some(c=>equal(v,c.v)) || rec.info.signals.some(s=>equal(v,s.v)));
  }
  rec.data = data;
  const info = rec.info;
  const center = info.anchor ? info.anchor[1] + info.anchor[3]/2 : info.bounds[1] + info.bounds[3]/2;
  const targets = info.hits.slice();
  let box;
  if (scan && (info.net || prefs.signal !== "Gốc" || rec.label || rec.moved.length)) {
    box = layout(info.bounds, center, info.blocks, prefs);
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
  box = layout(info.bounds,center,blocks,prefs);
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
  if (scan && attached) {
    const frame = read(ui.root, "frame");
    if (Array.isArray(frame) && frame.some((n,i) => Math.abs(n - box[i]) > 0.24))
      ui.location = null;
  }
  paint(ui, box, data, info.tint);
  if (!attached) rec.host.addSubview_(ui.root);
  else if (scan && !info.front && rec.host.respondsToSelector_("bringSubviewToFront:"))
    rec.host.bringSubviewToFront_(ui.root);
  if (scan || !rec.owned.length) replace(rec, info.targets);
  if (ui.root.isHidden()) ui.root.setHidden_(false);
  rec.reason = !info.hits.length ? "waiting-icons" : data.pct === null ? "waiting-data" :
    info.anchor ? "visible" : "visible-centered";
  return !!info.hits.length && data.pct !== null;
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
    rec.ready = false;
    if (rec.info) {
      try { replace(rec,rec.info.targets || rec.info.hits); } catch (_) {}
    }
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
    rec = { bar, host, owned: [], registered: [], moved: [] };
    bars.push(rec);
  } else if (!equal(host, rec.host)) {
    // UIKit can keep the outgoing foreground attached for a crossfade.
    // Reuse the same dial. Restore old icons only after detachment.
    clearNetwork(rec);
    rec.info = null;
    rec.host = host;
    rec.reported = null;
  }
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

function changed(bar) {
  if (busy || !running) return;
  syncNow(bar);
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
watch("STUIStatusBar", "layoutSubviews", changed);
watch("STUIStatusBar", "didMoveToWindow", bar => {
  if (read(bar,"window")) changed(bar);
});
watch("STUIStatusBar", "setHidden:", (bar, hidden) => {
  if (!hidden) changed(bar);
});
function glyphAttached(view) {
  if (!read(view, "window")) return;
  let parent = read(view, "superview");
  for (let i = 0; parent && i < 12; ++i) {
    if (className(parent) === "STUIStatusBar") {
      changed(parent);
      return;
    }
    parent = read(parent, "superview");
  }
}
for (const name of ["STUIStatusBarBatteryView", "STUIStatusBarWifiSignalView","STUIStatusBarCellularSignalView"])
  watch(name, "didMoveToWindow", glyphAttached);
// UIKit can unhide a battery between layouts. Reassert only glyphs this
// instance already owns, leaving all unrelated views entirely alone.
for (const name of ["STUIStatusBarBatteryView","STUIStatusBarWifiSignalView"]) {
  watch(name, "setHidden:", (v, hide) => {
    if (hide || v.isHidden()) return;
    if (!bars.some(r=>contains(r.owned,v))) { glyphAttached(v); return; }
    busy = true;
    try { v.setHidden_(true); } finally { busy = false; }
  });
}
watch("SBHomeScreenViewController", "viewDidAppear:", transition);
for (const selector of ["viewDidAppear:", "viewDidDisappear:"])
  watch("CSCoverSheetViewController", selector, transition);

onPrefs(() => {
  const old = prefs;
  prefs = settings();
  if (prefs.signal !== old.signal) {
    for (const rec of bars) {
      for (const move of rec.moved) resetSignal(move);
      rec.moved = [];
    }
  }
  if ((prefs.debug && !old.debug) || ["name","match","carrier","signal"]
      .some(key=>old[key] !== prefs[key])) {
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
