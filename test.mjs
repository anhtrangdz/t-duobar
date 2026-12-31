import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { entry, Ink, Node, pkg, read, scene } from './mock.mjs';

test('release, identity, attribution and packaged contents', () => {
  assert.equal(entry.id, 'com.34306.duobar');
  assert.equal(entry.version, '2.4.0');
  assert.equal(createHash('sha256').update(read(entry.file)).digest('hex'), entry.sha256);
  const {script, ...manifest} = pkg;
  assert.equal(script, ['dial.js','network.js','tweak.js'].map(n => read(n).toString().replaceAll('\r\n','\n')).join('\n'));
  assert.deepEqual(manifest, JSON.parse(read('manifest.json')));
  assert.doesNotMatch(script, /cellularBars|airplaneMode|imageForUpdate|fetch\(/);
  assert.match(entry.author, /34306/);
  assert.match(entry.author, /Mr-P0tat00/);
});
function parts(f) {
  const root = f.badge();
  const [dot,label] = root.items;
  const [track,level,...radio] = root.layers;
  return { root,dot,label,track,level,radio };
}
function stockSIM(f) {
  assert.equal(f.signal.hidden, false);
  assert.equal(f.signal.hiddenWrites, undefined);
  assert.equal(f.signal.writes, 0);
  assert.equal(f.simReads, undefined);
}
test('one dial and one Wi-Fi dot, with no SIM clones or visibility changes', () => {
  const f = scene({height:32});
  const {root, label, level, track, dot, radio} = parts(f);
  assert.deepEqual(root.rect, [343,0.5,26,26]);
  assert.equal(root.interactive, false);
  assert.equal(root.hidden, false);
  assert.equal(root.items.length, 2);
  assert.equal(radio.length, 2);
  assert.equal(dot.hidden, false);
  assert.equal(label.label, '85');
  assert.equal(level.end,0.85);
  assert.deepEqual(level.path,track.path);
  assert.equal(f.battery.hidden,true);
  assert.equal(f.radio.hidden,true);
  assert.equal(f.time.hidden,false);
  assert.equal(f.saved.length,3);
  stockSIM(f);
  assert.deepEqual(f.log, []);
});
function hotspotScene(variant='item'){
  const f=scene({prefs:{showClock:true},prepare:g=>{
    g.bar.windowRef=new Node('UIWindow');
    g.chain=g.host.addSubview_(new Node('STUIStatusBarImageView',[48,4,18,12]));
    g.chain.imageValue='personalhotspot';
    g.currentIcon=g.chain;
    const entry=g.bar.currentData().wifiEntry();
    g.wifiType=2;
    entry.type=()=>g.wifiType;
    entry.isConnected=()=>g.wifi>=0;
    const wifiItem=new Node('STUIStatusBarWifiItem');
    wifiItem.networkIconView=()=>g.currentIcon;
    const icon=new Node('STUIStatusBarDisplayItem');
    icon.view=()=>g.currentIcon;
    if(variant==='item')g.bar.itemWithIdentifier_=id=>id==='wifi-id'?wifiItem:null;
    if(variant==='display')g.bar.displayItemWithIdentifier_=id=>id==='wifi-icon-id'?icon:null;
    if(variant==='label')g.chain.accessibilityLabel=()=>g.clientLabel||'Kết nối Điểm truy cập cá nhân';
  }});
  return f;
}
for(const variant of ['item','display','label'])test('only mask receiving hotspot chain via '+variant+' and retain the Wi-Fi dial',()=>{
  const f=hotspotScene(variant);
  const {dot,label,radio,root}=parts(f);
  assert.ok(f.chain.mask());assert.equal(f.chain.hiddenWrites,undefined);
  assert.ok(!dot.hidden && radio.every(arc=>!arc.hidden));
  assert.equal(label.label,'85');assert.equal(root.items.length,3);
  assert.equal(f.radio.hidden,true);stockSIM(f);
  const old=f.chain.mask();f.layout();f.flush();
  assert.equal(f.chain.mask(),old);
  f.toggle(false);assert.equal(f.chain.mask(),null);assert.equal(f.radio.hidden,false);
});
test('hotspot to cellular to Wi-Fi swaps masks and never paints a chain inside the dial',()=>{
  const f=hotspotScene(),root=f.badge(),cell=f.host.addSubview_(new Node('STUIStatusBarStringView',[44,4,18,12]));
  cell.label='5G';cell.hidden=true;
  const saved=f.saved.length;
  for(let j=0;j<20;j++){
    f.wifi=-1;cell.hidden=false;f.layout();f.flush();
    assert.equal(f.chain.mask(),null);assert.ok(cell.mask());assert.equal(root.items[3].label,'5G');
    f.chain.hidden=true;f.wifi=1;cell.hidden=true;f.layout();f.flush();
    assert.ok(root.items[3].hidden);assert.equal(cell.mask(),null);assert.equal(parts(f).dot.hidden,false);
    f.chain.hidden=false;f.layout();f.flush();assert.ok(f.chain.mask());
    assert.equal(f.badge(),root);assert.equal(root.items.length,4);
  }
  assert.equal(f.saved.length,saved+1);
});
test('hotspot image reused, detached or remasked by iOS is released without disturbing other indicators',()=>{
  const f=hotspotScene();
  for(const name of ['STUIStatusBarHotspotView','STUIStatusBarTetheringView','STUIStatusBarVPNView','STUIStatusBarImageView']){
    const other=f.host.addSubview_(new Node(name,[70,3,14,12]));
    other.accessibilityLabel=()=>'Personal Hotspot';
    f.layout();f.flush();assert.equal(other.mask(),null);assert.equal(other.hiddenWrites,undefined);
  }
  f.currentIcon=null;f.tick(1);assert.equal(f.chain.mask(),null);
  const v=f.currentIcon=f.host.addSubview_(new Node(f.chain.name,[46,4,16,12]));
  f.fire(f.host,'didAddSubview:',v);assert.ok(v.mask());
  v.setMask_(null);f.tick(1);assert.ok(v.mask());
  const sys=new Node('CALayer');v.setMask_(sys);f.tick(1);
  assert.equal(v.mask(),sys);f.toggle(false);assert.equal(v.mask(),sys);
});
test('late Wi-Fi icon replaces stock arcs even without a layout, no global scan or duplicated dial',()=>{
  const f=hotspotScene(),dial=f.badge(),count=f.count;
  f.radio.removeFromSuperview();f.chain.hidden=true;f.layout();f.flush();
  assert.equal(f.chain.mask(),null);
  f.chain.hidden=false;f.tick(5);
  assert.ok(f.chain.mask());assert.equal(f.badge(),dial);assert.equal(f.count,count);
  assert.equal(parts(f).dot.hidden,false);
  f.chain.removeFromSuperview();f.tick(1);
  assert.equal(f.chain.mask(),null);
});
test('recycling the receiving label for the provider releases only our own mask',()=>{
  const f=hotspotScene('label');
  assert.ok(f.chain.mask());f.clientLabel='Điểm truy cập cá nhân';f.tick(1);
  assert.equal(f.chain.mask(),null);assert.equal(f.chain.hiddenWrites,undefined);
  assert.equal(parts(f).dot.hidden,false);stockSIM(f);
});
test('a missing strength still shows the Wi-Fi slot while receiving, with no invented bars',()=>{
  const f=hotspotScene();
  f.bar.currentData().wifiEntry().displayValue=()=>null;
  f.layout();f.flush();assert.ok(f.chain.mask());
  const {dot,radio}=parts(f);
  assert.equal(dot.hidden,false);
  for(const arc of radio){assert.equal(arc.hidden,false);assert.equal(arc.stroke.rgba[3],.28)}
  f.wifi=-1;f.layout();f.flush();assert.equal(f.chain.mask(),null);assert.equal(dot.hidden,true);
});
test('Wi-Fi loss centers the percentage and closes the ring without changing the frame', () => {
  const f = scene(), {root, label, radio, dot, track} = parts(f);
  const frame = root.rect.slice(), d = frame[2];
  for (const wifi of [-1,0,1,2,3,-1,2]) {
    f.wifi = wifi;
    f.layout(); f.flush();
    f.tick();
    assert.equal(root, f.badge());
    assert.deepEqual(root.rect, frame);
    stockSIM(f);
    assert.equal(dot.hidden,wifi < 0);
    const sweep = track.path.b-track.path.a;
    assert.equal(sweep === 2*Math.PI, wifi < 0);
    const cy = (label.rect[1]+label.rect[3]/2)/d;
    assert.ok(Math.abs(cy - (wifi < 0 ? 0.51 : 0.16)) < 0.0001);
    for (let i=0; i<2; ++i) {
      assert.equal(radio[i].hidden, wifi < 0);
      assert.equal(radio[i].stroke.rgba[3], wifi > i ? 1 : 0.28);
    }
    assert.equal(label.label,'85');
  }
  f.missing = true; f.tick();
  assert.equal(dot.hidden,true);
  assert.equal(root.writes,1);
});
test('SIM, dual SIM, LTE/5G and safety indicators stay under iOS control', () => {
  const f = scene();
  const add = (type,text) => {
    const v = f.host.addSubview_(new Node(type,[50,4,16,12]));
    v.label = text;
    return v;
  };
  const pct = add('_UIStatusBarStringView','85%');
  const stock = [add('_UIStatusBarDualCellularSignalView'),add('UIStatusBarSignalView'),
    add('STUIStatusBarStringView','5G UC'),add('_STUIStatusBarStringView','LTE'),
    add('_UIStatusBarDataNetworkItemView'),add('STUIStatusBarCellularSOSView'),
    add('STUIStatusBarAirplaneModeView'),add('STUIStatusBarStringView','SOS'),
    add('STUIStatusBarPrivacyIndicatorView'),add('STUIStatusBarLocationView'),
    add('STUIStatusBarUnknownView'),add('UILabel','4G'),f.time,f.signal];
  f.layout(); f.flush();
  assert.equal(pct.hidden,true);
  f.wifi=-1; f.tick();
  f.toggle(false);
  for (const v of stock) {
    assert.equal(v.hidden,false,v.name);
    assert.equal(v.hiddenWrites,undefined,v.name);
    assert.equal(v.writes,0,v.name);
  }
  assert.equal(pct.hidden,false);
});
test('a SIM managed by iOS can appear, vanish and change width without being forced visible', () => {
  const f=scene({prepare:s=>{ s.signal.hidden=true; }});
  assert.equal(f.signal.hidden,true);
  f.signal.rect = [326,4,24,11]; f.signal.hidden=false;
  f.layout(); f.flush();
  assert.ok(f.badge().rect[0] >= 352);
  stockSIM(f);
  f.signal.hidden=true;
  f.layout(); f.flush(); f.toggle(false);
  assert.equal(f.signal.hidden,true);
  assert.equal(f.signal.hiddenWrites,undefined);
});
test('reserve measured VPN, privacy and SIM positions even with nested offsets', () => {
  const f = scene();
  const group = f.host.addSubview_(new Node('UIView',[320,0,55,20]));
  const vpn = group.addSubview_(new Node('STUIStatusBarVPNView',[22,5,21,10]));
  const mic = group.addSubview_(new Node('STUIStatusBarMicrophoneIndicatorView',[8,5,8,8]));
  f.layout(); f.flush();
  const [x,,w] = f.badge().rect;
  assert.ok(x+w <= 326);
  assert.ok(x>=308);
  for (const v of [vpn,mic]) assert.equal(v.hidden,false);
  stockSIM(f);
});
test('a crowded right side moves the dial to a safe gap without flashing stock icons', () => {
  const f = scene();
  f.host.addSubview_(new Node('STUIStatusBarVPNView',[223,0,145,20]));
  f.layout(); f.flush();
  assert.equal(f.badge().hidden,false);
  assert.ok(f.badge().rect[0]<100);
  assert.equal(f.battery.hidden,true);
  assert.equal(f.radio.hidden,true);
  f.host.addSubview_(new Node('STUIStatusBarLocationView',[0,0,120,20]));
  f.layout();
  assert.equal(f.badge().hidden,true);
  assert.equal(f.battery.hidden,true);
  assert.equal(f.radio.hidden,true);
  stockSIM(f);
});
test('battery, charging, low power and Wi-Fi strength changes do not allocate new paths', () => {
  const f = scene(), {level,label,track,root,radio} = parts(f);
  for (const percent of [0,1,9,19,20,21,99]) {
    f.percent = percent; f.wifi = percent%3;
    f.tick();
    assert.equal(label.label,String(percent));
    assert.equal(level.hidden,percent===0);
    assert.equal(level.end,percent/100);
    if (percent <= 20) assert.deepEqual(level.stroke.rgba,[255,105,97,1]);
  }
  f.power = true; f.tick();
  assert.deepEqual(level.stroke.rgba,[245,184,20,1]);
  f.state = 1; f.tick();
  assert.deepEqual(level.stroke.rgba,[71,219,147,1]);
  f.tint = new Ink(0,0,0); f.wifi=2;
  f.layout(); f.flush();
  assert.equal(label.ink,f.tint);
  assert.equal(radio[0].stroke,f.tint);
  assert.equal(f.paths,3);
  assert.equal(root.writes,1);
  const normalGap=track.path.a;
  f.percent=100; f.tick();
  assert.equal(level.end,1);
  assert.ok(track.path.a > normalGap);
  assert.equal(label.label,'100');
  stockSIM(f);
});
test('percentage can be disabled, including with Wi-Fi off', () => {
  const f = scene({prefs:{showPercent:false}});
  const {root, label, dot, level, track} = parts(f);
  assert.equal(track.path.b-track.path.a,2*Math.PI);
  assert.equal(label.hidden,true);
  assert.equal(dot.hidden,false);
  f.wifi = -1; f.tick();
  assert.equal(dot.hidden,true);
  assert.equal(level.end,0.85);
  assert.equal(root.hidden,false);
  f.prefs.showPercent = true; f.change();
  assert.equal(label.hidden,false);
  stockSIM(f);
});
test('missing data never fabricates charge and never hides SIM, including on recovery', () => {
  const f = scene({data:{empty:true}});
  assert.equal(parts(f).label.label,'–');
  assert.equal(parts(f).level.hidden,true);
  assert.equal(f.battery.hidden,true);
  stockSIM(f);
  f.aggregate = true; f.tick();
  assert.equal(f.badge().hidden,false);
  for (const value of [NaN,-1,150,null]) {
    f.percent = value; f.tick();
    assert.equal(f.battery.hidden,true);
    assert.equal(f.badge().hidden,false);
    assert.equal(parts(f).label.label, f.now < 20000 ? '85' : '–');
    stockSIM(f);
  }
  f.percent = 54; f.tick();
  assert.equal(f.badge().hidden,false);
  assert.equal(parts(f).label.label,'54');
});
test('2,304 layout combinations stay square, in bounds and clear of stock SIM', () => {
  const f = scene();
  for (const width of [320,375,390,667]) for (const height of [16,20,24,44]) {
    for (const scale of [50,80,100,115,140,180]) for (const inset of [2,6,60]) {
      for (const offsetY of [-20,-2,0,20]) for (const wifi of [-1,2]) {
        Object.assign(f.prefs,{scale,inset,offsetY,offsetX:150});
        f.wifi = wifi;
        f.host.rect = [0,0,width,height]; f.time.rect = [10,1,35,14];
        f.signal.rect = [width-64,4,17,12];
        f.layout(); f.flush(); f.change();
        const [x,y,w,h] = f.badge().rect;
        assert.equal(f.badge().hidden,false);
        assert.equal(w,h);
        assert.ok(x >= width-45 && x+w <= width-2 && y >= 0.49 && y+h <= height-0.49);
        const {track, label} = parts(f);
        assert.ok(track.path.r + track.strokeWidth/2 + track.path.y <= h);
        assert.ok(label.rect[1]+label.rect[3] <= h);
        stockSIM(f);
      }
    }
  }
});
test('100 layout callbacks coalesce and changes in position do not rebuild the view', () => {
  const f = scene(), root = f.badge();
  for (let i=0; i<100; ++i) assert.equal(f.layout(),17);
  assert.equal(f.queue.length,1);
  assert.equal(f.host.reads,2,'one initial scan and one synchronous layout');
  f.flush();
  const scans = f.host.reads;
  for (let i=0; i<100; ++i) {
    f.prefs.inset = i%35+2;
    f.change();
  }
  assert.equal(f.host.reads,scans);
  assert.equal(f.count,1);
  assert.equal(f.paths,3);
  assert.equal(f.badge(),root);
  assert.equal(f.saved.length,3);
});
test('preserve previously hidden indicators, and restore only owned views when disabled', () => {
  const f = scene({prepare:s=>{ s.radio.hidden = true; s.signal.id = 123; }});
  f.layout();
  f.toggle(false); f.flush();
  assert.equal(f.badge(),undefined);
  assert.equal(f.signal.hidden,false);
  assert.equal(f.signal.id,123);
  assert.equal(f.radio.hidden,true);
  assert.equal(f.battery.hidden,false);
  f.toggle(true);
  assert.equal(f.badge().hidden,false);
  f.saved.forEach(cb=>cb());
  assert.equal(f.badge().hidden,true);
  assert.equal(f.signal.hidden,false);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.radio.hidden,true);
});
test('legacy overlay is retired and its indicators are not permanently hidden', () => {
  const f = scene({prepare:s=>{
    const old = s.host.addSubview_(new Node('UIView'));
    old.id = 0x44554f;
    for (const v of [s.battery,s.signal,s.radio,s.time]) { v.id = old.id+1; v.hidden = true; }
  }});
  assert.equal(f.host.items.some(v => v.id===0x44554f),false);
  assert.equal(f.time.hidden,false);
  assert.equal(f.signal.hidden,false);
  assert.equal(f.badge().hidden,false);
  f.toggle(false);
  assert.ok(f.host.items.every(v => !v.hidden && !v.tag()));
});
test('disappearing host, missing layout API and drawing errors recover', () => {
  const f = scene({noHook:true,data:{broken:true}});
  assert.equal(f.battery.hidden,true);
  assert.equal(f.signal.hidden,false);
  assert.match(f.log[0],/drawing unavailable/);
  f.broken = false;
  f.tick();
  assert.equal(f.badge().hidden,false);
  stockSIM(f);
  f.bars = []; f.tick();
  assert.equal(f.badge().hidden,false);
  assert.equal(f.battery.hidden,true);
  f.toggle(false);
  assert.equal(f.badge(),undefined);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.signal.hidden,false);
});

test('an old queued callback cannot redraw after the switch is toggled twice', () => {
  const f = scene();
  f.layout();
  f.toggle(false); f.toggle(true);
  const reads = f.host.reads;
  f.flush();
  assert.equal(f.host.reads,reads);
  assert.equal(f.host.items.filter(v => v.id===0x54444d32).length,1);
});

test('switching status bar hosts restores the old stock glyphs immediately', () => {
  const f = scene(), old = f.host, badge = f.badge();
  f.host = f.bar.addSubview_(new Node('STUIStatusBarForegroundView'));
  const signal = f.host.addSubview_(new Node('_UIStatusBarCellularSignalView',[300,4,14,12]));
  f.host.addSubview_(new Node('_UIStatusBarBatteryView',[340,4,24,12]));
  f.layout(); f.flush();
  assert.equal(old.items.includes(badge),false);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.signal.hidden,false);
  assert.equal(signal.hidden,false);
  assert.equal(signal.hiddenWrites,undefined);
  assert.equal(f.badge(),badge);
  assert.equal(badge.hidden,false);
});

test('a 20 pt classic bar allows a smaller dial and limits oversize settings', () => {
  const f = scene({height:20});
  for (const [scale,diameter] of [[80,15],[90,17],[100,19],[115,19]]) {
    f.prefs.scale=scale;
    f.change();
    const [x,y,w,h] = f.badge().rect;
    assert.equal(w,diameter);
    assert.equal(h,diameter);
    assert.equal(x+w,369);
    assert.equal(y+h/2,10);
  }
  stockSIM(f);
});

test('the badge survives 300 changes in data and SIM width without duplicate layers or registrations', () => {
  const f=scene(), badge=f.badge(), strokes=badge.layers.slice();
  for (let i=0;i<300;i++) {
    f.wifi = i%4-1; f.percent = i%17===0 ? null : i%101;
    f.signal.rect = [317,4,15+i%8,12];
    f.layout(); f.flush();
    assert.equal(f.badge(),badge);
    assert.equal(badge.layers.length,4);
    assert.equal(badge.items.length,2);
    assert.equal(badge.hidden,false);
    assert.equal(f.battery.hidden,true);
    assert.equal(f.saved.length,3);
    assert.equal(f.queue.length,0);
    assert.ok(strokes.every((s,j) => s === badge.layers[j]));
    stockSIM(f);
  }
  assert.equal(f.count,1);
  assert.deepEqual(f.log,[]);
});

test('replacement Wi-Fi glyph and 5G service label do not require a layout event', () => {
  const f=scene();
  f.radio.removeFromSuperview();
  const cell=f.host.addSubview_(new Node('STUIStatusBarStringView',[318,4,24,12]));
  cell.label='5G';
  f.wifi=-1; f.tick();
  assert.equal(cell.hidden,false);
  assert.ok(cell.mask());
  assert.equal(f.badge().items[2].label,'5G');
  assert.equal(parts(f).dot.hidden,true);
  assert.equal(f.badge().rect[0],350);
  const wifi=f.host.addSubview_(new Node('_UIStatusBarWifiSignalView',[325,4,16,12]));
  cell.hidden=true; f.wifi=2; f.tick();
  assert.equal(wifi.hidden,true);
  assert.equal(parts(f).dot.hidden,false);
  assert.equal(cell.hiddenWrites,undefined);
  assert.equal(cell.mask(),null);
  stockSIM(f);
});

test('a preference drag never samples device data or replaces drawing paths', () => {
  const f=scene();
  let samples=0;
  const original=f.bar.currentData;
  f.bar.currentData=()=>{ samples++; return original(); };
  for (let i=0;i<100;i++) {
    f.prefs.inset=i%55+2;
    f.change();
  }
  assert.equal(samples,0);
  assert.equal(f.paths,3);
  f.tick();
  assert.equal(samples,1);
  stockSIM(f);
});

// A Home / notification-center bar can exist alongside an application bar.
// Model independent foreground trees and optional lag in battery delivery.
function screen(f, {data = true, icons = true} = {}) {
  const bar = new Node('STUIStatusBar');
  bar.windowRef = new Node('UIWindow');
  const host = bar.addSubview_(new Node('STUIStatusBarForegroundView'));
  bar.foregroundView = () => host;
  bar.currentData = data ? f.bar.currentData : () => null;
  bar.currentAggregatedData = () => null;
  const sim = host.addSubview_(new Node('STUIStatusBarCellularSignalView',[319,4,18,12]));
  const battery = new Node('STUIStatusBarBatteryView',[342,4,26,12]);
  if (icons) host.addSubview_(battery);
  const badge = () => host.items.find(v => v.tag() === 0x54444d32);
  return {bar,host,sim,battery,badge};
}

test('new Home bar is painted synchronously even if the timer never fires', () => {
  const f = scene(), home = screen(f);
  const original = f.badge();
  let calls = 0;
  const value = f.fire(home.bar, 'layoutSubviews', null, () => { calls++; return 42; });
  assert.equal(calls,1);
  assert.equal(value,42);
  assert.equal(home.badge().hidden,false);
  assert.equal(home.battery.hidden,true);
  assert.equal(home.sim.hiddenWrites,undefined);
  assert.equal(original.hidden,false);
  assert.notEqual(original,home.badge());
  assert.equal(f.queue.length,1);
  f.toggle(false);
  f.flush();
  assert.equal(home.badge(),undefined);
  assert.equal(home.battery.hidden,false);
});

test('an empty foreground followed by a late battery repairs itself without an Island tap', () => {
  const f = scene(), old = f.badge();
  f.host = f.bar.addSubview_(new Node('STUIStatusBarForegroundView'));
  f.layout();
  f.queue.shift()();
  assert.equal(f.now,80);
  assert.equal(f.badge(),old);
  assert.equal(old.hidden,false);
  const late = f.host.addSubview_(new Node('STUIStatusBarBatteryView',[343,4,25,12]));
  f.flush();
  assert.equal(f.now,320);
  assert.equal(f.badge(),old);
  assert.equal(old.hidden,false);
  assert.equal(late.hidden,true);
  assert.equal(f.count,1);
});

test('a battery attached after the retry window immediately triggers only its own bar', () => {
  const f = scene(), home = screen(f,{icons:false});
  f.fire(home.bar,'didMoveToWindow');
  f.flush();
  assert.equal(f.now,920);
  assert.equal(home.badge(),undefined);
  home.host.addSubview_(home.battery);
  f.fire(home.battery,'didMoveToWindow');
  assert.equal(home.badge().hidden,false);
  assert.equal(home.battery.hidden,true);
  assert.equal(f.count,1);
  assert.equal(f.badge().hidden,false);
  f.flush();
});

test('Home appearance discovers both an existing bar and a replacement arriving after the callback', () => {
  const f = scene(), home = screen(f);
  f.fire(new Node('SBHomeScreenViewController'),'viewDidAppear:',true);
  f.queue.shift()();
  f.bars.push(home.bar);
  f.flush();
  assert.equal(f.now,920);
  assert.equal(home.badge().hidden,false);
  assert.equal(home.sim.hiddenWrites,undefined);
  assert.equal(f.badge().hidden,false);
});

test('notification center down and up repeatedly never requires a second user action', () => {
  const f = scene(), home = f.badge(), shade = screen(f);
  const cover = new Node('CSCoverSheetViewController');
  f.bar.windowRef = new Node('UIWindow');
  f.bars.push(shade.bar);
  for (let i = 0; i < 30; ++i) {
    f.fire(cover,'viewDidAppear:',true);
    assert.equal(shade.badge().hidden,false);
    assert.equal(shade.battery.hidden,true);
    assert.equal(shade.sim.hiddenWrites,undefined);
    f.flush();
    home.removeFromSuperview();
    f.battery.hidden=false;
    f.fire(cover,'viewDidDisappear:',true);
    assert.equal(f.badge(),home);
    assert.equal(f.badge().hidden,false);
    assert.equal(f.battery.hidden,true);
    assert.equal(shade.host.items.filter(v => v.tag()===home.tag()).length,1);
    f.flush();
    stockSIM(f);
  }
  assert.equal(f.saved.length,5);
  f.toggle(false);
  assert.equal(shade.badge(),undefined);
  assert.equal(shade.battery.hidden,false);
  assert.equal(f.battery.hidden,false);
});

test('an attached visible bar survives repeated omissions during window discovery', () => {
  const f = scene(), home = screen(f);
  f.fire(home.bar,'didMoveToWindow');
  const badge = home.badge();
  for (let i=0; i<3; ++i) {
    f.tick();
    assert.equal(home.badge(),badge);
    assert.equal(home.battery.hidden,true);
  }
  f.bars.push(home.bar);
  f.tick();
  assert.equal(home.badge(),badge);
  home.bar.windowRef = null;
  f.bars.pop();
  f.tick();
  assert.equal(home.badge(),badge);
  assert.equal(home.battery.hidden,true);
  f.tick();
  const n=home.host.reads;
  f.tick(30);
  assert.equal(home.host.reads,n);
  f.toggle(false);
  assert.equal(home.badge(),undefined);
  assert.equal(home.battery.hidden,false);
});

test('short and long data gaps retain the dial without inventing a percentage', () => {
  const f = scene({data:{percent:64}}), home = screen(f,{data:false});
  f.fire(home.bar,'didMoveToWindow');
  assert.equal(home.badge().items[1].label,'64');
  f.now=3100;
  f.fire(home.bar,'setHidden:',false);
  assert.equal(home.badge().items[1].label,'64');
  f.now=16000;
  f.fire(home.bar,'setHidden:',false);
  assert.equal(home.badge().items[1].label,'–');
  assert.equal(home.badge().hidden,false);
  assert.equal(home.battery.hidden,true);
  home.bar.currentData=f.bar.currentData;
  f.percent=63;
  f.flush();
  assert.equal(home.badge().hidden,false);
  assert.equal(home.badge().items[1].label,'63');
  assert.equal(home.sim.hiddenWrites,undefined);
});

test('no primary battery value uses valid aggregate data, and a zero battery frame is not fatal', () => {
  const f=scene(), home=screen(f,{data:false});
  home.bar.currentAggregatedData = f.bar.currentData;
  home.battery.rect=[0,0,0,0];
  f.now=10000;
  f.fire(home.bar,'didMoveToWindow');
  assert.equal(home.badge().hidden,false);
  assert.equal(home.badge().items[1].label,'85');
  assert.equal(home.badge().rect[1],0.5);
  assert.equal(home.sim.hiddenWrites,undefined);
});

test('a newly visible bar repairs z-order, reset frame and visibility in the layout callback', () => {
  const f=scene(), badge=f.badge();
  badge.rect=[0,0,0,0];
  badge.hidden=true;
  f.host.addSubview_(new Node('UIView'));
  f.battery.hidden=false;
  f.fire(f.bar,'setHidden:',false);
  assert.equal(f.host.items.at(-1),badge);
  assert.equal(badge.hidden,false);
  assert.deepEqual(badge.rect,[350,0.5,19,19]);
  assert.equal(f.battery.hidden,true);
  stockSIM(f);
});

test('lost layout timer does not block discovery or modify a detached bar', () => {
  const f = scene(), home = screen(f);
  f.layout();
  f.bars.splice(0,1,home.bar);
  assert.equal(f.interval,1);
  f.tick();
  assert.equal(home.badge().hidden,false);
  const reads=f.host.reads;
  assert.equal(f.badge().hidden,false);
  f.flush();
  assert.equal(f.host.reads,reads);
  assert.equal(f.battery.hidden,true);
  assert.equal(home.sim.hiddenWrites,undefined);
  f.toggle(false);
  assert.equal(f.battery.hidden,false);
});

test('zero-sized foreground uses the measured status bar and moves back without duplicating the badge', () => {
  const f=scene(), badge=f.badge();
  f.host.rect=[0,0,0,0];
  f.layout();
  assert.equal(badge.superview(),f.bar);
  assert.equal(badge.hidden,false);
  assert.equal(f.battery.hidden,true);
  f.host.rect=[0,0,375,20];
  f.layout();
  assert.equal(f.badge(),badge);
  assert.equal(f.bar.items.length,1);
  assert.equal(f.host.items.filter(v => v.tag()===badge.tag()).length,1);
  f.flush();
  stockSIM(f);
});

test('busy transition without icons is bounded and the normal refresh discovers late content', () => {
  const f=scene(), home=screen(f,{icons:false});
  f.bars.push(home.bar);
  for (let n=0;n<100;n++) f.fire(home.bar,'layoutSubviews');
  assert.equal(f.queue.length,1);
  assert.equal(home.host.reads,1);
  f.flush();
  assert.equal(home.host.reads,4);
  home.host.addSubview_(home.battery);
  f.tick();
  assert.equal(home.battery.hidden,true);
  assert.equal(home.badge().hidden,false);
  assert.equal(home.sim.hiddenWrites,undefined);
  assert.equal(f.queue.length,0);
});

test('transition logging is opt-in, names the reason and leaves out status text', () => {
  const f=scene();
  const home=screen(f,{icons:false});
  f.fire(home.bar,'layoutSubviews');
  f.flush();
  assert.deepEqual(f.log,[]);
  f.prefs.diagnostics=true;
  f.change();
  assert.match(f.log.join(' '),/waiting-icons/);
  home.host.addSubview_(home.battery);
  f.fire(home.battery,'didMoveToWindow');
  assert.match(f.log.at(-1),/visible/);
  assert.doesNotMatch(f.log.join(' '),/9:41|85%/);
});

function nameLabel(f) { return f.host.items.find(n=>n.id===0x54444d33 && !n.hidden); }
function withCarrier(prefs={}, name='🇻🇳') {
  return scene({prefs,prepare(f) {
    f.carrier=f.host.addSubview_(new Node('STUIStatusBarStringView',[25,3,23,14]));
    f.carrier.label=name;
  }});
}
function disjoint(a,b) { return a[0]+a[2] <= b[0] || b[0]+b[2] <= a[0]; }
test('replaces the existing Vietnam flag, supports emoji and gives the original label back',()=>{
  const f=withCarrier();
  assert.equal(f.carrier.hidden,false);
  f.prefs.carrierText='Tráng 🇻🇳'; f.change();
  const v=nameLabel(f);
  assert.equal(v.label,'Tráng 🇻🇳');
  assert.equal(v.interactive,false);
  assert.equal(f.carrier.hidden,true);
  assert.equal(f.carrier.label,'🇻🇳');
  f.prefs.carrierText='Viettel'; f.change();
  assert.equal(nameLabel(f),v);
  assert.equal(v.label,'Viettel');
  f.prefs.carrierText=''; f.change();
  assert.equal(nameLabel(f),undefined);
  assert.equal(f.carrier.hidden,false);
  f.prefs.carrierSide='Ẩn'; f.change();
  assert.equal(f.carrier.hidden,true);
  f.toggle(false);
  assert.equal(f.carrier.hidden,false);
  assert.equal(f.signal.hiddenWrites,undefined);
  assert.equal(f.signal.writes,0);
  assert.equal(f.simReads,true); // attempted to read the carrier name, no signal strength used
});
test('both ends can hold either item independently, including a long name and all hidden states',()=>{
  const choices=['Gốc','Trái','Phải','Ẩn'];
  const f=withCarrier({carrierText:'Nguyễn Quang Tráng 🇻🇳'});
  for(const signalSide of choices) for(const carrierSide of choices) {
    Object.assign(f.prefs,{signalSide,carrierSide});
    f.change();
    for(let i=0;i<5;i++) f.layout();
    const label=nameLabel(f);
    assert.equal(f.signal.hidden,signalSide==='Ẩn');
    assert.equal(!!label,carrierSide!=='Ẩn');
    if(signalSide==='Trái') assert.equal(f.signal.rect[0],6);
    if(signalSide==='Phải') assert.ok(f.signal.rect[0]>270);
    if(signalSide==='Gốc') assert.equal(f.signal.rect[0],289);
    assert.equal(f.carrier.hidden,true);
    const frames=[f.badge(),f.time,f.signal,label].filter(v=>v&&!v.hidden).map(v=>v.rect);
    for(const [i,a] of frames.entries()) {
      assert.ok(a[0]>=0 && a[0]+a[2]<=375 && a[1]>=0 && a[1]+a[3]<=20);
      for(const b of frames.slice(i+1)) assert.ok(disjoint(a,b),JSON.stringify([a,b]));
    }
    if(label && carrierSide==='Phải') assert.ok(label.rect[0]>=270);
    if(label && carrierSide==='Trái') assert.ok(label.rect[0]<105);
    assert.equal(f.host.items.filter(v=>v.id===0x54444d33).length,1);
    assert.equal(f.battery.hidden,true);
  }
  f.toggle(false);
  assert.deepEqual(f.signal.rect,[289,4,17,12]);
  assert.equal(f.signal.hidden,false);
  assert.equal(f.carrier.hidden,false);
});
test('uses a real service name when available and releases a recycled SOS label',()=>{
  const f=withCarrier({},'Viettel');
  const raw=f.bar.currentData();
  raw.cellularEntry=()=>Object.assign(new Node('Cell'),{string:()=> 'Viettel'});
  f.prefs.carrierSide='Phải'; f.change();
  assert.equal(f.carrier.hidden,true);
  assert.equal(nameLabel(f).label,'Viettel');
  f.carrier.label='SOS only'; f.layout();
  assert.equal(f.carrier.hidden,false);
  assert.equal(nameLabel(f),undefined);
  for (const text of ['LTE','5G UC','SOS','No Service','9:41','VPN','4G','Không có dịch vụ','↑ 1 KB/s']) {
    f.prefs.carrierMatch=text; f.prefs.carrierSide='Ẩn'; f.carrier.label=text; f.change();
    assert.equal(f.carrier.hidden,false,text);
  }
  assert.equal(f.time.hiddenWrites,undefined);
});
test('iOS remains in charge of the same signal view, restoring the latest actual frame when disabled',()=>{
  const f=scene({prefs:{signalSide:'Trái'}});
  assert.equal(f.signal.rect[0],6);
  assert.equal(f.signal.parent,f.host);
  const n=f.signal.writes;
  for(let i=0;i<100;i++) f.layout();
  assert.equal(f.signal.writes,n);
  f.signal.rect=[301,3,22,14];
  f.layout();
  assert.deepEqual(f.signal.rect,[6,3,22,14]);
  f.prefs.signalSide='Phải'; f.change();
  assert.ok(disjoint(f.signal.rect,f.badge().rect));
  f.toggle(false);
  assert.deepEqual(f.signal.rect,[301,3,22,14]);
  assert.equal(f.signal.hiddenWrites,undefined);
  assert.equal(f.simReads,undefined);
});
test('nested signal offsets use host coordinates and a clipped group keeps its original frame',()=>{
  const f=scene();
  const group=f.host.addSubview_(new Node('UIView',[280,1,60,18]));
  group.addSubview_(f.signal); f.signal.rect=[10,3,17,12];
  f.prefs.signalSide='Trái'; f.change();
  assert.deepEqual(f.signal.convertRect_toView_(f.signal.bounds(),f.host),[6,4,17,12]);
  group.clip=true; f.layout();
  assert.deepEqual(f.signal.rect,[10,3,17,12]);
  assert.equal(f.signal.hidden,false);
  assert.equal(f.signal.parent,group);
});
test('network spacing and type size are live without scanning all windows or rebuilding paths',()=>{
  const f=withCarrier({carrierText:'T',signalSide:'Trái',carrierSide:'Trái'});
  const label=nameLabel(f);
  for(let i=0;i<100;i++) {
    Object.assign(f.prefs,{carrierSize:8+i%9,networkGap:2+i%11,networkInset:2+i%30,networkY:i%25-12});
    f.change();
    assert.equal(nameLabel(f),label);
    assert.equal(label.font.size,f.prefs.carrierSize);
    assert.equal(label.rect[0],f.signal.rect[0]+f.signal.rect[2]+f.prefs.networkGap);
    assert.ok(label.rect[1]>=0 && label.rect[1]+label.rect[3]<=20);
  }
  assert.equal(f.count,1);
  assert.equal(f.paths,3);
  assert.equal(f.log.length,0);
});
test('stock icons cannot reappear between layouts, unrelated views and disabled tweaks stay untouched',()=>{
  const f=scene();
  const foreign=new Node(f.battery.name);
  for(const v of [f.radio,f.battery,foreign]) {
    f.fire(v,'setHidden:',false,()=>{v.hidden=false;});
    assert.equal(v.hidden,v!==foreign);
  }
  f.toggle(false);
  f.fire(f.battery,'setHidden:',false,()=>{f.battery.hidden=false;});
  assert.equal(f.battery.hidden,false);
});
test('an outgoing foreground keeps stock hidden during a crossfade, even on consecutive synchronous layouts',()=>{
  const f=scene();
  f.bar.windowRef=new Node('UIWindow');
  const old=f.host, badge=f.badge();
  f.host=f.bar.addSubview_(new Node(old.name));
  f.layout();
  assert.equal(f.badge(),badge);
  assert.equal(f.battery.hidden,true);
  const incoming=f.host.addSubview_(new Node(f.battery.name,[341,4,25,12]));
  f.layout();
  assert.equal(incoming.hidden,true);
  assert.equal(f.badge().hidden,false);
  assert.equal(f.battery.hidden,true);
  old.removeFromSuperview();
  f.layout();
  assert.equal(f.battery.hidden,false);
  assert.equal(incoming.hidden,true);
  f.toggle(false);
  assert.equal(incoming.hidden,false);
});

test('a battery shown after being attached hidden is picked up before the next layout',()=>{
  const f=scene();
  f.bar.windowRef=new Node('UIWindow');
  const battery=f.host.addSubview_(new Node(f.battery.name,[341,4,25,12]));
  battery.hidden=true;
  f.fire(battery,'setHidden:',false,()=>{battery.hidden=false;});
  assert.equal(battery.hidden,true);
  assert.equal(f.badge().hidden,false);
  f.toggle(false);
  assert.equal(battery.hidden,false);
});

test('two SIM views in a cellular group move without hiding service and privacy indicators',()=>{
  const f=scene();
  const group=f.host.addSubview_(new Node('STUIStatusBarCellularItemView',[272,0,60,20]));
  group.addSubview_(f.signal);
  f.signal.rect=[2,4,17,12];
  const secondary=group.addSubview_(new Node('_UIStatusBarCellularSignalView',[21,4,17,12]));
  const privacy=f.host.addSubview_(new Node('STUIStatusBarPrivacyIndicatorView',[6,5,9,9]));
  Object.assign(f.prefs,{signalSide:'Trái',carrierText:'Tráng'});
  f.change();
  const frames=[f.signal,secondary,privacy,nameLabel(f)].map(v=>v.convertRect_toView_(v.bounds(),f.host));
  for (const [i,frame] of frames.entries()) {
    assert.ok(frame[0]>=0 && frame[0]+frame[2]<=105);
    for(const other of frames.slice(i+1)) assert.ok(disjoint(frame,other));
  }
  assert.equal(privacy.hiddenWrites,undefined);
  const plane=f.host.addSubview_(new Node('STUIStatusBarAirplaneModeView',[310,3,17,13]));
  f.layout();
  assert.equal(nameLabel(f),undefined);
  assert.equal(plane.hiddenWrites,undefined);
  f.toggle(false);
  assert.deepEqual(f.signal.rect,[2,4,17,12]);
  assert.deepEqual(secondary.rect,[21,4,17,12]);
});

function activeDial() {
  const f=withCarrier({carrierText:'Tráng',signalSide:'Trái',carrierSide:'Trái'});
  f.win=f.bar.windowRef=new Node('UIWindow');
  f.root=f.badge(); f.alias=nameLabel(f);
  return f;
}
function intact(f) {
  assert.ok(f.badge()===f.root,'the same dial stays mounted');
  assert.equal(f.root.hidden,false);
  assert.equal(f.root.alpha(),1);
  assert.ok(f.root.rect[2]>0);
  assert.equal(f.battery.hidden,true);
  assert.equal(f.radio.hidden,true);
  assert.equal(f.carrier.hidden,true);
  assert.ok(f.alias===nameLabel(f),'carrier label stays mounted');
  assert.equal(f.alias.alpha(),1);
  assert.equal(f.signal.rect[0],6);
}
function staleSwap(f, oldState) {
  const old=f.host;
  f.bar.foregroundView=()=>old;
  if(oldState==='detached')old.removeFromSuperview();
  if(oldState==='hidden')old.hidden=true;
  if(oldState==='transparent')old.opacity=0;
  f.host=f.bar.addSubview_(new Node('STUIStatusBarForegroundView'));
  for(const key of ['battery','radio','carrier','signal']){
    const v=f[key],next=f.host.addSubview_(new Node(v.name,v.rect.slice()));
    next.label=v.label;
    f[key]=next;
  }
  f.signal.rect=[289,4,17,12];
  return old;
}
test('interactive Control Center foreground layout restores dial, alias and nested signal before returning',()=>{
  const f=activeDial(),group=f.host.addSubview_(new Node('UIView',[20,0,340,20]));
  group.addSubview_(f.signal);f.signal.rect=[269,4,17,12];f.layout();f.flush();
  const left=f.root.frame(),alias=f.alias.frame(),before=f.count;
  const sig=Array.from(f.signal.convertRect_toView_(f.signal.bounds(),f.host));
  let calls=0;
  for(let i=0;i<40;i++){
    f.fire(f.host,'layoutSubviews',null,()=>{
      calls++;group.rect[0]=i%2?12:24;
      f.signal.rect=[270,4,17,12];f.root.rect=[300,1,15,15];f.alias.rect=[70,1,20,12];
    });
    assert.deepEqual(f.root.frame(),left);
    assert.deepEqual(f.alias.frame(),alias);
    assert.deepEqual(f.signal.convertRect_toView_(f.signal.bounds(),f.host),sig);
  }
  const reads=f.host.reads;
  for(let i=0;i<60;i++)f.fire(f.host,'layoutSubviews');
  assert.equal(f.host.reads,reads);assert.equal(calls,40);assert.equal(f.count,before);
});
for(const state of ['detached','hidden','transparent']){
  test('recover the visible foreground after Control Center with a '+state+' foreground getter',()=>{
    const f=activeDial(),old=staleSwap(f,state);
    f.fire(new Node('CCUIModularControlCenterOverlayViewController'),'viewDidDisappear:',true);
    intact(f);f.flush();f.tick(8);intact(f);
    assert.equal(old.items.includes(f.root),false);
    assert.equal(f.paths,3);
  });
}
test('Control Center cancellation ends the position interpolation only on the custom views',()=>{
  const f=activeDial(),cc=new Node('CCUIModularControlCenterOverlayViewController');
  for(const selector of ['viewWillAppear:','viewWillDisappear:']){
    f.fire(cc,selector,true);
    for(const view of [f.root,f.alias,f.signal]){
      view.anims={position:true,opacity:true};
      view.animationForKey_=k=>view.anims[k];
      view.removeAnimationForKey_=k=>delete view.anims[k];
    }
    f.fire(f.host,'layoutSubviews');intact(f);
    assert.deepEqual(f.root.anims,{opacity:true});assert.deepEqual(f.alias.anims,{opacity:true});
    assert.deepEqual(f.signal.anims,{position:true,opacity:true});
  }
});
test('a fresh foreground wins while the old getter is still visible through the fade',()=>{
  const f=activeDial(),old=staleSwap(f,'visible');
  f.fire(f.host,'didMoveToWindow');intact(f);
  f.flush();f.tick(5);intact(f);
  old.removeFromSuperview();f.tick(1);intact(f);
  f.toggle(false);assert.equal(f.battery.hidden,false);assert.equal(f.carrier.hidden,false);
});
test('no gestures or geometry callbacks needed if a foreground is replaced silently',()=>{
  const f=activeDial();
  f.layout();f.queue.length=0;
  staleSwap(f,'detached');f.tick(1);intact(f);
  f.root.removeFromSuperview();f.prefs.showClock=true;f.tick(2);intact(f);
  assert.ok(f.root.items.some(v=>/^\d\d:\d\d$/.test(v.label)));
});
test('a missed window attachment finds the replacement on the next heartbeat',()=>{
  const f=activeDial(),home=screen(f);
  f.bars=[home.bar];f.win.hidden=true;
  f.tick(1);
  assert.equal(home.battery.hidden,true);assert.equal(home.badge().hidden,false);
  assert.equal(home.sim.rect[0],6);
});
test('a detached child group is replaced even though its old battery still has a parent',()=>{
  const f=activeDial(),group=f.host.addSubview_(new Node('UIView'));
  group.addSubview_(f.battery);group.addSubview_(f.radio);
  f.layout();f.flush();group.removeFromSuperview();
  const fresh=f.host.addSubview_(new Node('UIView'));
  for(const key of ['battery','radio'])f[key]=fresh.addSubview_(new Node(f[key].name,f[key].rect));
  f.tick(1);intact(f);
});
test('idle dial samples on its own bar for a minute and handles a new child immediately',()=>{
  const f=activeDial();f.fire(f.bar,'didMoveToWindow');f.flush();
  const before=f.count,scans=f.host.reads;
  f.tick(60);intact(f);
  assert.equal(f.count,before);assert.equal(f.host.reads,scans);
  f.percent=41;f.tick(5);assert.equal(parts(f).label.label,'41');
  f.battery.removeFromSuperview();
  f.battery=f.host.addSubview_(new Node('STUIStatusBarBatteryView',[340,4,25,12]));
  f.fire(f.host,'didAddSubview:',f.battery);intact(f);
  f.root.removeFromSuperview();f.battery.hidden=false;
  f.fire(f.battery,'setHidden:',false);intact(f);
  assert.equal(f.count,before);
});
test('a timer lost during the Control Center handoff never blocks the next check',()=>{
  const f=activeDial(),home=screen(f);
  f.fire(new Node('SBControlCenterWindow'),'setHidden:',true);
  const delayed=f.queue.shift();
  f.bars=[home.bar];f.tick(1);
  assert.ok(home.badge());assert.equal(home.battery.hidden,true);
  const count=f.count;delayed();assert.equal(f.count,count);
});
test('Control Center overlapping discovery must not restore stock UI even for one tick',()=>{
  for (const target of ['win','bar']) {
    const f=activeDial();
    const start=f.saved.length;
    for (let i=0; i<16; ++i) {
      f.bars=[]; f[target].hidden=true;
      f.tick();
      intact(f);
      f[target].hidden=false; f.bars=[f.bar];
      intact(f);
      f.tick();
      intact(f);
    }
    assert.equal(f.saved.length,start);
  }
});
test('a short windowless interval at the refresh boundary preserves all customization',()=>{
  const f=activeDial();
  f.bars=[]; f.bar.windowRef=null;
  f.tick();
  intact(f);
  f.bar.windowRef=f.win;
  f.bars=[f.bar];
  f.tick();
  intact(f);
  f.toggle(false);
  assert.equal(f.badge(),undefined);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.carrier.hidden,false);
  assert.equal(f.signal.rect[0],289);
});
test('a detached dial with a zeroed frame and alpha is repaired at its first layout',()=>{
  const f=activeDial();
  f.root.removeFromSuperview();
  f.root.rect=[0,0,0,0]; f.root.opacity=0; f.alias.opacity=0;
  f.layout();
  intact(f);
});

test('Control Center dismissal repairs even with no layout and delayed window discovery',()=>{
  const f=activeDial();
  const control=new Node('CCUIModularControlCenterOverlayViewController');
  for(let i=0; i<30; ++i) {
    f.win.hidden=true; f.bars=[];
    f.fire(control,'viewDidAppear:',true);
    f.flush();
    intact(f);
    f.battery.hidden=f.radio.hidden=f.carrier.hidden=false;
    f.signal.rect=[289,4,17,12];
    f.root.removeFromSuperview(); f.alias.removeFromSuperview();
    f.fire(control,'viewDidDisappear:',true,()=>{f.win.hidden=false;});
    intact(f);
    f.bars=[f.bar];
    f.flush();
    intact(f);
    assert.equal(f.host.items.filter(v=>v.id===0x54444d32).length,1);
  }
  assert.equal(f.paths,3);
});
test('the last Control Center pass finds a completely new bar after 320 ms even when the old one is ready',()=>{
  const f=activeDial(), home=screen(f);
  const cc=new Node('SBControlCenterWindow');
  f.fire(cc,'setHidden:',true);
  f.queue.shift()(); f.queue.shift()();
  assert.equal(f.now,320);
  f.bars=[home.bar];
  f.queue.shift()();
  assert.equal(home.badge().hidden,false);
  assert.equal(home.battery.hidden,true);
  assert.equal(home.sim.rect[0],6);
  assert.equal(home.host.items.find(v=>v.id===0x54444d33).label,'Tráng');
  assert.equal(f.queue.length,0);
});
test('sleep suppresses discovery, then wake repairs the entire cluster and invalidates suspended work',()=>{
  const f=activeDial();
  f.layout();
  const stale=f.queue.shift();
  const searches=f.count;
  f.lit=false; f.bars=[]; f.bar.windowRef=null;
  f.tick(600);
  assert.equal(f.count,searches);
  intact(f);
  f.signal.rect=[289,4,17,12]; f.root.hidden=true; f.alias.hidden=true;
  f.battery.hidden=f.radio.hidden=f.carrier.hidden=false;
  f.bars=[f.bar]; f.lit=true; f.bar.windowRef=f.win;
  f.tick(1);
  intact(f);
  const reads=f.host.reads;
  stale();
  assert.equal(f.host.reads,reads);
  f.flush();
  intact(f);
});
test('foreground attachment handles a rebuilt status bar before it is in the window list',()=>{
  const f=activeDial(), newBar=screen(f);
  f.fire(newBar.host,'didMoveToWindow');
  assert.equal(newBar.badge().hidden,false);
  assert.equal(newBar.battery.hidden,true);
  assert.equal(newBar.sim.rect[0],6);
  f.flush();
  assert.equal(f.queue.length,0);
});
test('when the host misses wake events an elapsed timer gap triggers immediate rediscovery',()=>{
  const f=scene({noHook:true}), home=screen(f);
  f.now+=60000;
  f.bars=[home.bar];
  f.tick(1);
  assert.equal(home.badge().hidden,false);
  assert.equal(home.battery.hidden,true);
  f.flush();
  assert.equal(f.queue.length,0);
});
test('idle checks skip tree traversal and repair a silent iOS reset on a known bar',()=>{
  const f=activeDial();
  const n=f.host.reads;
  f.tick(3);
  assert.equal(f.count,1);
  assert.equal(f.host.reads,n);
  f.signal.rect=[289,4,17,12]; f.root.opacity=0; f.alias.hidden=true;
  f.radio.hidden=f.battery.hidden=f.carrier.hidden=false;
  f.tick(1);
  intact(f);
  assert.equal(f.count,1);
  assert.equal(f.host.reads,n+1);
});
test('fallback Control Center state detects the return when the view callbacks are unavailable',()=>{
  const f=scene({noHook:true}), home=screen(f);
  f.panel=true;
  f.tick(1); f.flush();
  f.bars=[home.bar]; f.panel=false; f.tick(1);
  assert.equal(home.badge().hidden,false);
  assert.equal(home.battery.hidden,true);
  f.flush();
});
test('a parked bar returns with the same views and never rolls back, even when a delayed job runs after disable',()=>{
  const f=activeDial();
  f.bars=[]; f.bar.windowRef=null; f.tick(30);
  intact(f);
  f.bar.windowRef=f.win; f.fire(f.bar,'didMoveToWindow');
  intact(f);
  f.toggle(false);
  f.flush(); f.tick(15);
  assert.equal(f.badge(),undefined);
  assert.equal(nameLabel(f),undefined);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.carrier.hidden,false);
  assert.equal(f.signal.rect[0],289);
});

test('a reused foreground transfers to a replacement bar without stealing hidden stock icons',()=>{
  const f=activeDial(), old=f.bar, next=new Node(old.name);
  next.windowRef=f.win;
  next.foregroundView=()=>f.host;
  next.currentData=old.currentData;
  const registered=f.saved.length;
  f.bars=[next];
  old.windowRef=null;
  next.addSubview_(f.host);
  f.fire(f.host,'didMoveToWindow');
  intact(f);
  f.fire(old,'layoutSubviews'); // stale getter on the old bar
  f.flush();
  f.tick(10);
  intact(f);
  assert.equal(f.saved.length,registered);
  f.toggle(false);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.signal.rect[0],289);
});
test('a pending layout during a hidden window cannot adopt its temporary empty foreground',()=>{
  const f=activeDial(), original=f.host;
  f.layout();
  f.win.hidden=true;
  f.host=f.bar.addSubview_(new Node('STUIStatusBarForegroundView'));
  f.flush();
  f.host=original;
  f.win.hidden=false;
  intact(f);
});

const clockScene = (height=44) => scene({height,prefs:{showClock:true},
  data:{now:new Date(2026,6,1,23,59,57).getTime()}});
test('clock is optional and updates text once at midnight without reconstructing the ring',()=>{
  const f=clockScene(), root=f.badge(), label=root.items[2];
  assert.equal(label.label,'23:59');
  assert.equal(label.interactive,false);
  assert.equal(label.font.tabular,true);
  assert.equal(f.time.hidden,false);
  const paths=f.paths, reads=f.host.reads;
  f.tick(3);
  assert.equal(label.label,'00:00');
  assert.equal(f.host.reads,reads);
  f.tick(59);
  assert.equal(label.textWrites,2);
  assert.equal(f.paths,paths);
  f.tick(1);
  assert.equal(label.label,'00:01');
  f.prefs.showClock=false; f.change();
  assert.equal(label.hidden,true);
  f.tick(60);
  assert.equal(label.textWrites,3);
  f.prefs.showClock=true; f.change();
  assert.equal(label.label,'00:02');
  assert.equal(label.hidden,false);
  assert.equal(root.items.length,3);
  assert.equal(f.badge(),root);
  assert.deepEqual(f.log,[]);
});
test('the clock stays centered below the dial and clear of SIM, privacy and carrier labels',()=>{
  const f=withCarrier({showClock:true,carrierText:'Tráng',carrierSide:'Phải',signalSide:'Phải'});
  const privacy=f.host.addSubview_(new Node('STUIStatusBarPrivacyIndicatorView',[359,3,10,10]));
  for (const h of [20,26,32,38,44,54]) for(const scale of [80,100,115,140])
    for(const offsetY of [-20,-2,0,20]) for(const wifi of [-1,2]) {
      f.host.rect=[0,0,375,h]; f.wifi=wifi;
      Object.assign(f.prefs,{scale,offsetY});
      f.change();
      const root=f.badge(), label=root.items[2], [x,y,d]=root.rect;
      const rect=label.convertRect_toView_(label.bounds(),f.host);
      assert.equal(label.hidden,false);
      assert.equal(rect[1],y+d);
      assert.ok(Math.abs(rect[0]+rect[2]/2-x-d/2)<=0.25);
      assert.ok(rect[0]>=270 && rect[0]+rect[2]<=373);
      assert.ok(rect[1]+rect[3]<=h+(h===20?10:0));
      assert.ok(rect[2]>=2.8*label.font.size);
      for(const other of [privacy,f.signal,nameLabel(f)].filter(Boolean)) {
        assert.ok(disjoint(rect,other.rect));
        assert.ok(disjoint(root.rect,other.rect));
      }
    }
  assert.deepEqual(f.log,[]);
});
test('a short clipped status bar keeps a legible dial and restores the clock once space returns',()=>{
  const f=clockScene(20), root=f.badge(), clock=root.items[2];
  assert.equal(clock.hidden,false);
  f.bar.clip=true; f.layout(); f.flush();
  assert.equal(clock.hidden,true);
  assert.equal(root.rect[2],19);
  assert.equal(f.bar.clip,true);
  f.bar.clip=false; f.host.clip=true;
  f.layout(); f.flush();
  assert.equal(clock.hidden,true);
  f.host.rect=[0,0,375,44];
  f.tick(1);
  assert.equal(clock.hidden,false);
  assert.equal(root.rect[2],26);
  assert.equal(f.host.clip,true);
});
test('a narrow gap keeps the dial when it cannot fit a line of text',()=>{
  const f=clockScene();
  f.signal.rect=[270,4,85,12]; f.layout();
  assert.equal(f.badge().hidden,false);
  assert.equal(f.badge().items[2].hidden,true);
  assert.equal(f.battery.hidden,true);
  f.signal.rect=[289,4,17,12]; f.layout();
  assert.equal(f.badge().items[2].hidden,false);
});
test('a replacement stock glyph with no callback is covered on the next idle check',()=>{
  const f=clockScene(), root=f.badge(), scans=f.count;
  f.battery.removeFromSuperview();
  const next=f.host.addSubview_(new Node(f.battery.name,[340,4,24,12]));
  f.tick(1);
  assert.equal(next.hidden,true);
  assert.equal(f.badge(),root);
  assert.equal(f.count,scans);
});
test('clock survives control center, standby, a time change and detached views',()=>{
  const f=clockScene(), root=f.badge(), clock=root.items[2];
  f.panel=true; f.tick(1); f.flush();
  f.lit=false; f.tick(3601);
  assert.equal(clock.textWrites,1);
  clock.removeFromSuperview();
  f.panel=false; f.lit=true; f.tick(1);
  assert.equal(clock.parent,root);
  assert.equal(clock.label,'01:00');
  f.flush();
  clock.removeFromSuperview(); clock.hidden=true; clock.opacity=0;
  clock.rect=[0,0,0,0];
  f.tick(1);
  assert.equal(clock.parent,root);
  assert.equal(clock.hidden,false);
  assert.equal(clock.opacity,1);
  assert.ok(clock.rect[2]>0);
  f.now-=7200000; f.tick(1);
  assert.equal(clock.label,'23:00');
  f.prefs.colorMode='Black'; f.change();
  assert.equal(clock.ink,root.items[1].ink);
  assert.equal(clock.ink.rgba[0],0);
  f.toggle(false); f.flush();
  assert.equal(f.badge(),undefined);
  assert.equal(f.time.hidden,false);
});
test('a clock setting changed while the bar was hidden applies when it becomes visible again',()=>{
  const f=clockScene(), clock=f.badge().items[2];
  f.bar.hidden=true;
  f.prefs.showClock=false; f.change();
  f.bar.hidden=false; f.tick(1);
  assert.equal(clock.hidden,true);
  f.bar.hidden=true;
  f.prefs.showClock=true; f.change();
  f.bar.hidden=false; f.tick(1);
  assert.equal(clock.hidden,false);
});

function mobileScene() {
  const f = scene({height:44,prefs:{showClock:true,scale:115,carrierText:'Tráng',
    carrierSide:'Trái',signalSide:'Trái'}});
  f.bar.windowRef=new Node('UIWindow');
  f.cell=f.host.addSubview_(new Node('STUIStatusBarStringView',[51,15,19,13]));
  f.cell.label='5G';
  f.wifi=-1;
  f.layout(); f.flush();
  return f;
}
test('SE 3: 5G replaces Wi-Fi without moving percentage, time, SIM or carrier',()=>{
  const f=mobileScene(), {root,label,dot,radio}=parts(f);
  const [,,clock,mobile]=root.items;
  const geometry=()=>[root,label,clock,f.signal,nameLabel(f)].map(v=>v.rect.slice());
  const before=geometry();
  assert.equal(mobile.label,'5G');
  assert.ok(f.cell.mask());
  assert.equal(f.cell.hiddenWrites,undefined);
  assert.ok(dot.hidden && radio.every(v=>v.hidden));
  assert.ok(label.rect[1]+label.rect[3]<mobile.rect[1]);
  assert.ok(mobile.rect[1]+mobile.rect[3]<clock.rect[1]);
  const saved=f.saved.length;
  for(let i=0;i<30;++i) {
    f.wifi=2; f.cell.hidden=true;
    f.layout(); f.flush();
    assert.ok(mobile.hidden);
    assert.equal(f.cell.mask(),null);
    assert.ok(!dot.hidden && radio.every(v=>!v.hidden));
    assert.deepEqual(geometry(),before);
    f.wifi=-1;
    f.layout();
    assert.deepEqual(geometry(),before);
    f.cell.hidden=false; f.cell.label=i%2?'5G':'4G';
    f.flush();
    assert.equal(mobile.label,f.cell.label);
    assert.equal(mobile.hidden,false);
    assert.ok(f.cell.mask());
    assert.deepEqual(geometry(),before);
  }
  assert.equal(root.items.length,4);
  assert.equal(f.saved.length,saved);
  f.toggle(false);
  assert.equal(f.cell.mask(),null);
  assert.equal(f.cell.hiddenWrites,undefined);
});
test('late 5G after a long idle period preserves the top slot without reusing stale data',()=>{
  const f=clockScene(), {root,label}=parts(f);
  const top=label.rect.slice();
  f.tick(3); f.wifi=-1; f.layout(); f.flush();
  assert.deepEqual(label.rect,top);
  assert.equal(root.items.length,3);
  const v=f.host.addSubview_(new Node('_UIStatusBarCellularTypeView',[45,4,22,12]));
  v.addSubview_(new Node('UILabel')).label='LTE';
  f.tick(1);
  assert.equal(root.items[3].label,'LTE');
  assert.ok(v.mask());
  assert.deepEqual(label.rect,top);
  v.removeFromSuperview(); f.tick(1);
  assert.equal(v.mask(),null);
  assert.equal(root.items[3].hidden,true);
  f.tick(3);
  assert.ok(label.rect[1]>top[1]);
});
test('cellular symbols follow recycled status labels and never obscure an SOS message',()=>{
  const f=mobileScene(), mobile=f.badge().items[3];
  for (const value of ['LTE','5G+','4G','5G UC','5G']) {
    f.cell.label=value; f.tick(1);
    assert.equal(mobile.label,value.replace(' ',''));
    assert.ok(f.cell.mask());
  }
  f.fire(f.cell,'setText:','SOS',()=>{f.cell.label='SOS';});
  assert.equal(f.cell.mask(),null);
  assert.equal(f.cell.hidden,false);
  assert.equal(mobile.hidden,true);
  f.flush();
  assert.equal(f.cell.hiddenWrites,undefined);
});
test('a cellular image uses the original artwork and respects an existing system mask',()=>{
  const f=clockScene(), v=f.host.addSubview_(new Node('STUIStatusBarCellularTypeView',[50,4,16,12]));
  const systemMask=new Node('CALayer'), image=new Node('UIImage');
  v.image=()=>image;
  v.setMask_(systemMask);
  f.wifi=-1; f.layout();
  assert.equal(v.mask(),systemMask);
  assert.equal(f.badge().items.length,3);
  v.setMask_(null); f.layout();
  assert.equal(f.badge().items[3].imageValue,image);
  assert.equal(f.badge().items[3].mode,1);
  assert.ok(v.mask());
  for (const cleanup of f.saved) cleanup();
  assert.equal(v.mask(),null);
});
test('a mobile glyph is released when system space disappears or the host changes',()=>{
  const f=mobileScene();
  const old=f.cell;
  f.host.rect=[0,0,0,0];
  f.host.removeFromSuperview();
  f.host=f.bar.addSubview_(new Node('STUIStatusBarForegroundView',[0,0,375,44]));
  f.host.addSubview_(f.battery);
  f.layout();
  assert.equal(old.mask(),null);
  assert.equal(f.badge().items[3].hidden,true);
});
test('no cellular label is invented for Wi-Fi loss or an ambiguous dual SIM display',()=>{
  const f=clockScene();
  f.wifi=-1; f.layout(); f.flush(); f.tick(3);
  assert.equal(f.badge().items.length,3);
  const labels=['4G','5G'].map((text,i)=>{
    const v=f.host.addSubview_(new Node('STUIStatusBarStringView',[30+i*25,5,18,13]));
    v.label=text;return v;
  });
  f.layout();
  assert.ok(labels.every(v=>!v.mask()));
  assert.equal(f.badge().items.length,3);
});
test('Wi-Fi enabled but disconnected does not override the visible cellular label',()=>{
  const f=mobileScene(), wifi=f.bar.currentData().wifiEntry();
  f.wifi=0;
  wifi.isConnected=()=>0;
  f.layout();
  assert.equal(parts(f).dot.hidden,true);
  assert.equal(f.badge().items[3].label,'5G');
  assert.ok(f.cell.mask());
  wifi.isConnected=()=>1;
  f.cell.hidden=true;
  f.layout();
  assert.equal(parts(f).dot.hidden,false);
  assert.equal(f.cell.mask(),null);
  assert.equal(f.badge().items[3].hidden,true);
});
