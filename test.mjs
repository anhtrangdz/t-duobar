import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { entry, Ink, Node, pkg, read, scene } from './mock.mjs';

test('published index, identity, code and digest match', () => {
  assert.equal(entry.id, 'com.34306.duobar');
  assert.equal(entry.version, '2.0.0');
  assert.equal(createHash('sha256').update(read(entry.file)).digest('hex'), entry.sha256);
  const {script, ...manifest} = pkg;
  assert.equal(script, read('tweak.js').toString().replaceAll('\r\n','\n'));
  assert.deepEqual(manifest, JSON.parse(read('manifest.json')));
  assert.doesNotMatch(script, /cellularEntry|cellularBars|airplaneMode|imageForUpdate|fetch\(/);
  assert.match(entry.author, /34306/);
  assert.match(entry.author, /Mr-P0tat00/);
});
function parts(f) {
  const root = f.badge();
  const [body,tip] = root.items;
  const [track,level,label,dot] = body.items;
  return { root, body, tip, track, level, label, dot, arcs:body.layers };
}
test('SE 3 starts with one right-aligned two-indicator badge and no cell dots', () => {
  const f = scene();
  const {root, body, label, level, dot, arcs} = parts(f);
  assert.deepEqual(root.rect, [330,1,39,18]);
  assert.equal(root.interactive, false);
  assert.equal(root.hidden, false);
  assert.equal(body.items.length, 4);
  assert.equal(arcs.length, 2);
  assert.equal(dot.hidden, false);
  assert.equal(label.label, '85');
  assert.equal(level.rect[2], 25);
  for (const v of [f.battery, f.radio, f.signal]) assert.equal(v.hidden, true);
  assert.equal(f.time.hidden, false);
  assert.equal(f.simReads, undefined);
  assert.deepEqual(f.log, []);
});
test('disconnect shrinks width only; reconnect reuses views, no cellular fallback', () => {
  const f = scene(), { root, label, arcs, dot } = parts(f);
  for (const wifi of [-1,0,1,2,3,-1,2]) {
    f.wifi = wifi;
    f.tick();
    assert.equal(root, f.badge());
    assert.equal(root.rect[0]+root.rect[2], 369);
    assert.equal(root.rect[2], wifi < 0 ? 27 : 39);
    assert.equal(f.signal.hidden, true);
    assert.equal(dot.hidden, wifi < 0);
    for (let i=0; i<2; ++i) {
      assert.equal(arcs[i].hidden, wifi < 0);
      assert.equal(arcs[i].stroke.rgba[3], wifi > i ? 1 : 0.27);
    }
    assert.equal(label.label, '85');
  }
  f.missing = true;
  f.tick();
  assert.equal(root.rect[2],27);
  assert.equal(f.simReads, undefined);
});
test('dual SIM and data labels disappear, privacy, airplane, time, emergencies and unknown icons remain', () => {
  const f = scene();
  const add = (type, text) => {
    const v = f.host.addSubview_(new Node(type, [50,4,16,12]));
    v.label = text;
    return v;
  };
  const hide = [add('_UIStatusBarDualCellularSignalView'),add('UIStatusBarSignalView'),
    add('STUIStatusBarStringView','5G UC'),add('_STUIStatusBarStringView','LTE'),
    add('_UIStatusBarStringView','85%')];
  const show = [add('STUIStatusBarCellularSOSView'),add('STUIStatusBarAirplaneModeView'),
    add('STUIStatusBarStringView','SOS'),add('STUIStatusBarPrivacyIndicatorView'),
    add('STUIStatusBarLocationView'),add('STUIStatusBarUnknownView'),add('UILabel','4G'), f.time];
  f.layout(); f.flush();
  for (const v of hide) assert.equal(v.hidden,true,v.name);
  for (const v of show) assert.equal(v.hidden,false,v.name);
  hide[2].label = 'SOS';
  f.layout(); f.flush();
  assert.equal(hide[2].hidden,false);
  f.toggle(false);
  for (const v of hide) assert.equal(v.hidden,false);
});
test('safe right margin avoids a VPN and a privacy marker without moving them', () => {
  const f = scene();
  const vpn = f.host.addSubview_(new Node('STUIStatusBarVPNView',[342,5,21,10]));
  const mic = f.host.addSubview_(new Node('STUIStatusBarMicrophoneIndicatorView',[328,5,8,8]));
  f.layout(); f.flush();
  const [x,,w] = f.badge().rect;
  assert.ok(x+w <= 326);
  assert.ok(x>=205);
  for (const v of [vpn,mic]) assert.equal(v.hidden,false);
});
test('protect original battery if there is no free area', () => {
  const f = scene();
  f.host.addSubview_(new Node('STUIStatusBarVPNView',[223,0,145,20]));
  f.layout(); f.flush();
  assert.equal(f.badge().hidden,true);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.signal.hidden,true);
});
test('charging, power saving, low battery, zero, full and brightness changes share paths', () => {
  const f = scene(), {level, label, track, root, arcs} = parts(f);
  for (const percent of [100,0,1,9,19,20,21,99]) {
    f.percent = percent;
    f.tick();
    assert.equal(label.label,String(percent));
    assert.equal(level.hidden,percent===0);
    assert.equal(level.rect[2] === track.rect[2], percent===100);
    if (percent <= 20) assert.deepEqual(level.fill.rgba,[248,67,63,1]);
  }
  f.power = true;
  f.tick();
  assert.deepEqual(level.fill.rgba,[245,184,20,1]);
  f.state = 1; f.tick();
  assert.deepEqual(level.fill.rgba,[45,201,100,1]);
  f.tint = new Ink(0,0,0);
  f.layout(); f.flush();
  assert.equal(label.ink,f.tint);
  assert.equal(arcs[0].stroke,f.tint);
  assert.equal(f.paths,2);
  assert.equal(f.badge(),root);
  assert.equal(root.writes,1);
});
test('battery number switch and Wi-Fi-off combination never displays an empty outline', () => {
  const f = scene({prefs:{showPercent:false}});
  const {root, label, dot, level} = parts(f);
  assert.equal(root.rect[2],25);
  assert.equal(label.hidden,true);
  assert.equal(dot.hidden,false);
  f.wifi = -1;
  f.tick();
  assert.equal(dot.hidden,true);
  assert.ok(level.rect[3] > 8);
  f.prefs.showPercent = true; f.change();
  assert.equal(label.hidden,false);
  assert.equal(root.rect[2],27);
});
test('no missing data is fabricated; aggregate data and recovery are supported', () => {
  const f = scene({data:{empty:true}});
  assert.equal(f.badge(),undefined);
  assert.equal(f.battery.hidden,false);
  assert.equal(f.signal.hidden,true);
  f.aggregate = true;
  f.tick();
  assert.equal(f.badge().hidden,false);
  for (const value of [NaN, -1, 150, null]) {
    f.percent = value; f.tick();
    assert.equal(f.battery.hidden,false);
    assert.equal(f.badge().hidden,true);
  }
  f.percent = 54;
  f.tick();
  assert.equal(f.badge().hidden,false);
  assert.equal(parts(f).label.label,'54');
});
test('position never clips, even with legacy 180% scale and offsets, on narrow and wide bars', () => {
  const f = scene();
  for (const width of [320,375,390,667]) for (const height of [16,20,24,44]) {
    for (const scale of [50,80,100,115,140,180]) for (const inset of [2,6,60]) {
      for (const offsetY of [-20,-2,0,20]) for (const wifi of [-1,2]) {
        Object.assign(f.prefs,{scale,inset,offsetY,offsetX:150});
        f.wifi = wifi;
        f.host.rect = [0,0,width,height]; f.time.rect = [10,1,35,14];
        f.layout(); f.flush(); f.change();
        const [x,y,w,h] = f.badge().rect;
        assert.equal(f.badge().hidden,false);
        assert.ok(x >= width * 0.55 && x+w <= width-inset && y >= 0.49 && y+h <= height-0.49);
        for (const v of [parts(f).body, parts(f).tip]) {
          const [vx,vy,vw,vh] = v.rect;
          assert.ok(vx >= 0 && vx+vw <= w+0.001 && vy >= 0 && vy+vh <= h+0.001);
        }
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
  assert.equal(f.paths,2);
  assert.equal(f.badge(),root);
  assert.equal(f.saved.length,4);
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
  assert.equal(f.signal.hidden,true);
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
  assert.equal(f.signal.hidden,true);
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
  assert.equal(signal.hidden,true);
  assert.equal(f.badge(),badge);
  assert.equal(badge.hidden,false);
});
