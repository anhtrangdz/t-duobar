import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { entry, Ink, Node, pkg, read, scene } from './mock.mjs';

test('release, identity, attribution and packaged contents', () => {
  assert.equal(entry.id, 'com.34306.duobar');
  assert.equal(entry.version, '2.1.0');
  assert.equal(createHash('sha256').update(read(entry.file)).digest('hex'), entry.sha256);
  const {script, ...manifest} = pkg;
  assert.equal(script, ['dial.js','tweak.js'].map(n => read(n).toString().replaceAll('\r\n','\n')).join('\n'));
  assert.deepEqual(manifest, JSON.parse(read('manifest.json')));
  assert.doesNotMatch(script, /cellularEntry|cellularBars|airplaneMode|imageForUpdate|fetch\(/);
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
test('Wi-Fi loss centers the percentage and closes the ring without changing the frame', () => {
  const f = scene(), {root, label, radio, dot, track} = parts(f);
  const frame = root.rect.slice(), d = frame[2];
  for (const wifi of [-1,0,1,2,3,-1,2]) {
    f.wifi = wifi;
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
test('no safe room falls back to system pin, Wi-Fi and cellular icons', () => {
  const f = scene();
  f.host.addSubview_(new Node('STUIStatusBarVPNView',[223,0,145,20]));
  f.layout(); f.flush();
  assert.equal(f.badge().hidden,true);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.radio.hidden,false);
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
  assert.equal(f.badge(),undefined);
  assert.equal(f.battery.hidden,false);
  stockSIM(f);
  f.aggregate = true; f.tick();
  assert.equal(f.badge().hidden,false);
  for (const value of [NaN,-1,150,null]) {
    f.percent = value; f.tick();
    assert.equal(f.battery.hidden,false);
    assert.equal(f.badge().hidden,true);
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
  assert.equal(f.battery.hidden,false);
  assert.equal(f.signal.hidden,false);
  assert.match(f.log[0],/drawing unavailable/);
  f.broken = false;
  f.tick();
  assert.equal(f.badge().hidden,false);
  stockSIM(f);
  f.bars = []; f.tick();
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
    assert.equal(badge.hidden,f.percent===null);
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
  assert.equal(parts(f).dot.hidden,true);
  assert.ok(f.badge().rect[0] >= 344);
  const wifi=f.host.addSubview_(new Node('_UIStatusBarWifiSignalView',[325,4,16,12]));
  cell.hidden=true; f.wifi=2; f.tick();
  assert.equal(wifi.hidden,true);
  assert.equal(parts(f).dot.hidden,false);
  assert.equal(cell.hiddenWrites,undefined);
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
