// Small offline UIKit model shared by the tests and the preview renderer.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
export const read = file => readFileSync(new URL(file, import.meta.url));
export const [entry] = JSON.parse(read('repo.json')).packages;
export const pkg = JSON.parse(read(entry.file));
export const defaults = Object.fromEntries(pkg.prefs.filter(p => p.key).map(p => [p.key, p.default]));
class ObjectRef {
  isEqual_(v) { return v === this; }
  respondsToSelector_(key) { return typeof this[key.replaceAll(':','_')] === 'function'; }
  call(key) { return this[key](); }
}
export class Ink extends ObjectRef {
  constructor(r,g,b,a = 1) { super(); this.rgba = [Math.round(255*r),Math.round(255*g),Math.round(255*b),a]; }
  CGColor() { return this; }
  colorWithAlphaComponent_(a) { return new Ink(...this.rgba.slice(0,3).map(n => n/255),a); }
  toString() { return 'rgba(' + this.rgba.join(',') + ')'; }
}
export class Node extends ObjectRef {
  constructor(name, frame = [0,0,375,20]) {
    super();
    this.name = name; this.rect = frame; this.items = []; this.layers = [];
    this.hidden = false; this.reads = 0; this.writes = 0;
  }
  class() { return { description: () => this.name }; }
  superview() { return this.parent || null; }
  window() { return this.windowRef || this.parent?.window() || null; }
  frame() { return this.rect.slice(); }
  bringSubviewToFront_(v) {
    if (!this.items.includes(v)) throw Error('not attached');
    this.items = this.items.filter(item => item !== v);
    this.items.push(v);
  }
  subviews() { this.reads++; return this.items.slice(); }
  alpha() { return this.opacity ?? 1; }
  setAlpha_(n) { this.opacity=n; }
  bounds() { return [0,0,this.rect[2],this.rect[3]]; }
  tag() { return this.id || 0; }
  setTag_(x) { this.id = x; }
  convertRect_toView_([x,y,w,h], target) {
    for (let v = this; v && v !== target; v = v.parent) { x += v.rect[0]; y += v.rect[1]; }
    return [x,y,w,h];
  }
  addSubview_(n) { n.removeFromSuperview(); n.parent = this; this.items.push(n); return n; }
  removeFromSuperview() {
    if (this.parent) this.parent.items = this.parent.items.filter(v => v !== this);
    this.parent = null;
  }
  setFrame_(rect) { this.writes++; this.rect = Array.from(rect); }
  setHidden_(yes) { this.hiddenWrites = (this.hiddenWrites || 0) + 1; this.hidden = !!yes; }
  isHidden() { return this.hidden; }
  layer() { return this; }
  mask() { return this.cover || null; }
  setMask_(v) { this.cover=v || null; }
  setImage_(v) { this.imageValue=v; }
  setContentMode_(mode) { this.mode=mode; }
  setTintColor_(color) { this.tint=color; }
  addSublayer_(layer) { this.layers.push(layer); }
  setBorderWidth_(width) { this.border = width; }
  setBorderColor_(ink) { this.outline = ink; }
  setCornerRadius_(r) { this.round = r; }
  setBackgroundColor_(ink) { this.fill = ink; }
  setUserInteractionEnabled_(on) { this.interactive = on; }
  setOpaque_(on) { this.opaque = on; }
  setClipsToBounds_(on) { this.clip = on; }
  clipsToBounds() { return !!this.clip; }
  sizeThatFits_() { return [Array.from(this.label).length*this.font.size*0.6, this.font.size]; }
  setPath_(data) { this.path = data; }
  setLineWidth_(w) { this.strokeWidth = w; }
  setFillColor_(color) { this.fill = color; }
  setLineCap_(type) { this.cap = type; }
  setStrokeColor_(color) { this.stroke = color; }
  setStrokeEnd_(value) { this.end = value; this.endWrites = (this.endWrites || 0) + 1; }
  setFont_(font) { this.font = font; }
  setText_(str) { this.label = str; this.textWrites = (this.textWrites || 0) + 1; }
  text() { return this.label; }
  setTextColor_(ink) { this.ink = ink; }
  textColor() { return this.ink; }
  setTextAlignment_(align) { this.align = align; }
  setAdjustsFontSizeToFitWidth_(value) { this.auto = value; }
  setMinimumScaleFactor_(value) { this.minScale = value; }
}
export function scene(conf = {}) {
  const f = { bars: [], queue: [], saved: [], log: [], count: 0, paths: 0, now:0, hooks:new Map(), prefs: {...defaults,...conf.prefs},
    percent: 85, state: 0, wifi: 2, power: false, ...conf.data };
  const white = new Ink(1,1,1), black = new Ink(0,0,0);
  const process = new ObjectRef();
  process.isLowPowerModeEnabled = () => f.power;
  const backlight = Object.assign(new ObjectRef(), {screenIsOn:()=>f.lit ?? true});
  const control = Object.assign(new ObjectRef(), {isVisible:()=>!!f.panel});
  const alloc = name => ({ alloc: () => ({ initWithFrame_: frame => new Node(name, Array.from(frame)) }) });
  const api = {
    STUIStatusBarWifiItem:Object.assign(new ObjectRef(),{
      identifier:()=>'wifi-id',iconDisplayIdentifier:()=>'wifi-icon-id'
    }),
    STUIStatusBar: {}, STUIStatusBarBatteryView: {}, STUIStatusBarWifiSignalView: {},
    STUIStatusBarStringView:{}, _UIStatusBarStringView:{}, STUIStatusBarCellularTypeView:{},
    _UIStatusBarCellularTypeView:{}, STUIStatusBarDataNetworkTypeView:{},
    SBHomeScreenViewController: {}, CSCoverSheetViewController: {},
    STUIStatusBarForegroundView:{}, SBControlCenterWindow:{},
    CCUIModularControlCenterOverlayViewController:{},
    SBBacklightController: Object.assign(new ObjectRef(), {sharedInstance:()=>backlight}),
    SBControlCenterController: Object.assign(new ObjectRef(), {sharedInstance:()=>control}),
    UIView: alloc('UIView'), UILabel: alloc('UILabel'), UIImageView: alloc('UIImageView'),
    CALayer: {layer: () => new Node('CALayer',[0,0,0,0])},
    UIFont: {systemFontOfSize_weight_: (size, weight) => ({size, weight}),
      monospacedDigitSystemFontOfSize_weight_: (size,weight) => ({size,weight,tabular:true})},
    UIColor: { clearColor: () => new Ink(0,0,0,0), whiteColor: () => white, blackColor: () => black,
      colorWithRed_green_blue_alpha_: (...args) => new Ink(...args) },
    NSProcessInfo: Object.assign(new ObjectRef(), {processInfo: () => process}),
    CAShapeLayer: {layer: () => new Node('CAShapeLayer')},
    UIBezierPath: {bezierPathWithArcCenter_radius_startAngle_endAngle_clockwise_: ([x,y],r,a,b) => {
      f.paths++;
      if (f.broken) throw Error('drawing unavailable');
      return { CGPath: () => ({x,y,r,a,b}) };
    }}
  };
  f.bar = new Node('STUIStatusBar', [0,0,conf.width || 375,conf.height || 20]);
  f.host = f.bar.addSubview_(new Node('STUIStatusBarForegroundView', f.bar.rect));
  f.bar.foregroundView = () => f.host;
  f.bars.push(f.bar);
  f.battery = f.host.addSubview_(new Node('STUIStatusBarBatteryView',[342,4,26,12]));
  f.signal = f.host.addSubview_(new Node('STUIStatusBarCellularSignalView',[289,4,17,12]));
  f.radio = f.host.addSubview_(new Node('STUIStatusBarWifiSignalView',[315,4,14,12]));
  f.radio.activeColor = () => f.tint;
  f.tint = white;
  f.time = f.host.addSubview_(new Node('STUIStatusBarStringView',[168,2,39,16]));
  f.time.label = '9:41';
  const battery = Object.assign(new ObjectRef(), {capacity: () => f.percent, state: () => f.state});
  const wifi = Object.assign(new ObjectRef(), {isEnabled: () => f.wifi >= 0, displayValue: () => f.wifi});
  const data = Object.assign(new ObjectRef(), {mainBatteryEntry: () => battery, wifiEntry: () => f.missing ? null : wifi,
    cellularEntry: () => { f.simReads = true; throw Error('No SIM data needed'); }});
  f.bar.currentData = () => f.empty ? null : data;
  f.bar.currentAggregatedData = () => f.aggregate ? data : null;
  f.badge = () => f.host.items.find(item => item.id === 0x54444d32);
  f.flush = () => {
    let steps = 0;
    while (f.queue.length) {
      if (++steps > 10) throw Error('unbounded timer loop');
      f.queue.shift()();
    }
  };
  f.fire = (view,selector,arg,original = () => 17) =>
    f.hooks.get(view.name+':'+selector)(view, original, arg);
  conf.prepare?.(f);
  f.context = {
    Date: class extends Date { static now() { return f.now; } },
    cls: name => api[name], pref: key => f.prefs[key], log: line => f.log.push(line),
    views: name => { f.count++; return f.bars.filter(b => b.name === name); },
    hook: (type, selector, callback) => {
      if (conf.noHook) return false;
      f.hooks.set(type+':'+selector, callback);
      if (type === 'STUIStatusBar' && selector === 'layoutSubviews')
        f.layout = () => callback(f.bar, () => 17);
      return true;
    },
    onPrefs: cb => { f.change = cb; }, onSwitch: cb => { f.toggle = cb; },
    whenGone: (node, method, value) => f.saved.push(() => node[method.replaceAll(':','_')](value)),
    after: (dt, cb) => f.queue.push(() => { f.now += dt*1000; cb(); }),
    every: (dt, cb) => {
      f.interval = dt;
      f.tick = (seconds = 5) => {
        for(let i = 0; i < seconds; i += dt) { f.now += dt*1000; cb(); }
      };
    }
  };
  runInNewContext(pkg.script, f.context, {timeout: 1000});
  return f;
}
