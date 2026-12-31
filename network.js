// Network layout for DuoBar Tròn. The signal view stays in its UIKit
// parent. Only its position changes, never its bars, color or signal data.
const signalType = /^_?(?:STUI|UI)StatusBar(?:Dual)?(?:Cellular|Radio|Mobile)?SignalView$/i;
const carrierType = /^_?(?:STUI|UI)StatusBar(?:Cellular)?(?:Carrier|Service)(?:Name|String|Label)?(?:Item)?View$/i;
const reservedText = /^(?:[\d\s:.,%+\-\/]+(?:\s*[AP]M)?|[2345]G.*|LTE.*|EDGE|GPRS|E|VPN|SOS.*|Emergency.*|No (?:SIM|Service).*|Searching.*|Không (?:có )?(?:SIM|dịch vụ|có sóng).*|Đang tìm.*|Chỉ.*khẩn cấp.*|.*(?:KB|MB|GB|B)\/s.*)$/i;
const offline = /^(?:SOS|Emergency|No SIM|No Service|Searching|Không|Đang tìm|Chỉ)/i;
const sameFrame = (a,b) => Array.isArray(a) && Array.isArray(b) &&
  a.length === 4 && a.every((n,i) => Math.abs(n-b[i]) < 0.25);

// A receiving iPhone can present the Wi-Fi item's network icon instead
// of its signal view. Resolve that exact image, not the tethering activity
// of the phone providing Internet, nor arbitrary status images on the left.
const wifiKeys=[];
function wifiIcon(bar) {
  if (!wifiKeys.length) {
    for(const name of ["STUIStatusBarWifiItem","_UIStatusBarWifiItem"]){
      try{
        const type=cls(name);
        if(type)wifiKeys.push({icon:read(type,"iconDisplayIdentifier"),item:read(type,"identifier")});
      }catch(_){}
    }
  }
  for(const key of wifiKeys){
    if(key.icon)try{
      const display=bar.displayItemWithIdentifier_(key.icon);
      const image=read(display,"view") || read(display,"displayable");
      if(image && image.respondsToSelector_("superview"))return image;
    }catch(_){}
    if(key.item)try{
      const image=read(bar.itemWithIdentifier_(key.item),"networkIconView");
      if(image)return image;
    }catch(_){}
  }
  return null;
}
function clientLink(view,name,icon){
  if(icon && name==="UIImageView")return equal(icon,view);
  if(!/^_?(?:STUI|UI)StatusBar(?:Image|(?:Personal)?Hotspot(?:Client|Connection))View$/.test(name)) return false;
  if(icon)return equal(icon,view);
  if(/Hotspot(?:Client|Connection)View$/.test(name))return true;
  // A generic "Personal Hotspot" label is ambiguous. Accept only an explicit
  // connection label if this OS does not expose the Wi-Fi item's identifier.
  const label=String(read(view,"accessibilityLabel")||"").trim();
  return /^(?:personal hotspot connection|connected to (?:a )?personal hotspot|kết nối (?:với )?điểm truy cập cá nhân)$/i.test(label);
}
// The same icon can become visible without a fresh didAddSubview event.
// Check only the named Wi-Fi view, never enumerate all windows for this.
function lateWifiIcon(rec) {
  const v=wifiIcon(rec.bar);
  if(!v || v.isHidden() || v.alpha()<=.02 || !clientLink(v,className(v),v) || read(v.layer(),"mask"))return false;
  let parent=v.superview();
  for(let n=0;parent && n<12;n++){
    if(equal(parent,rec.host))return true;
    if(parent.isHidden() || parent.alpha()<=.02)return false;
    parent=parent.superview();
  }
  return false;
}

// Read the system's actual badge, never infer the radio type from Wi-Fi
// being off. A cellular type glyph can be text or an image, depending on iOS.
const typeGlyph = /^_?(?:STUI|UI)StatusBar(?:Cellular(?:Data)?Type|DataNetwork(?:Type)?|MobileDataType)(?:Item)?View$/;
function radioText(value) {
  const s = String(value || "").toUpperCase().replace(/[\s\u200b\u200e\u200f]/g,"");
  return /^(?:[234]G\+?|5G(?:\+|UW|UC|UWB|E)?|LTE\+?|EDGE|GPRS)$/.test(s) ? s : "";
}
function radioContent(v, dedicated, depth=0) {
  const text = radioText(read(v,"text")) || radioText(read(read(v,"attributedText"),"string")) ||
    (dedicated && radioText(read(v,"accessibilityLabel")));
  if (text) return {text};
  if (!dedicated) return null;
  const image = read(v,"image");
  if (image) return {image};
  if (depth < 2) for (const child of (read(v,"subviews") || []).slice(0,6)) {
    if (child.isHidden() || child.alpha()<=0.02 || /Signal|Carrier|Service|Battery|Privacy|SOS/.test(className(child))) continue;
    const result = radioContent(child,true,depth+1);
    if (result) return result;
  }
  return null;
}
function cellularBadge(v,name) {
  if (!status.test(name) || protectedIcon.test(name)) return null;
  const dedicated = typeGlyph.test(name);
  if (!dedicated && !/StatusBar(?:StringView|Label|ImageView)$/.test(name)) return null;
  const content = radioContent(v,dedicated);
  if (content) return {v,...content};
  const text = /ImageView$/.test(name) && radioText(read(v,"accessibilityLabel"));
  return text ? {v,text} : null;
}

// Preserve UIKit's hidden state. It can hide or recycle the label while
// returning to Wi-Fi. Only remove a mask that this instance installed.
function releaseBadge(rec) {
  const old = rec.cover;
  if (!old) return;
  if (equal(read(old.layer,"mask"),old.mask)) old.layer.setMask_(null);
  rec.cover = null;
}
function coverBadge(rec, item) {
  if (rec.cover && (!item || !equal(rec.cover.v,item.v))) releaseBadge(rec);
  if (!item) return;
  const layer = item.v.layer(), current = read(layer,"mask");
  if (current) {
    if (rec.cover && equal(current,rec.cover.mask)) return;
    throw Error("Existing network mask");
  }
  if (!rec.cover) {
    const mask = cls("CALayer").layer();
    mask.setFrame_(item.v.bounds());
    mask.setBackgroundColor_(none.CGColor());
    const registered = rec.masked || (rec.masked = []);
    if (!contains(registered,layer)) {
      whenGone(layer,"setMask:",0);
      registered.push(layer);
      if (registered.length>8) registered.shift();
    }
    rec.cover = {v:item.v,layer,mask};
  }
  layer.setMask_(rec.cover.mask);
}
function paintMobile(ui, item, d) {
  const kind = !item ? null : item.text ? "text" : "image";
  if (!kind) {
    if (ui.mobile && !ui.mobile.isHidden()) ui.mobile.setHidden_(true);
    return;
  }
  if (ui.mobile && kind!==ui.mobileKind) {
    ui.mobile.removeFromSuperview();
    ui.mobile = null;
  }
  if (!ui.mobile) {
    const label = part(ui.root,cls(kind==="text" ? "UILabel" : "UIImageView"));
    ui.mobile = label;
    ui.mobileKind = kind;
    if (kind==="text") {
      label.setTextAlignment_(1);
      label.setAdjustsFontSizeToFitWidth_(true);
      label.setMinimumScaleFactor_(0.55);
    } else label.setContentMode_(1);
    ui.mobileSize = ui.mobileInk = ui.mobileValue = null;
  }
  const label = ui.mobile;
  if (!equal(label.superview(),ui.root)) ui.root.addSubview_(label);
  if (label.isHidden()) label.setHidden_(false);
  const size = [d,prefs.digits,item.text?.length].join("/");
  if (size!==ui.mobileSize) {
    const center = prefs.digits ? .555 : .51;
    label.setFrame_([d*.17,d*(center-.19),d*.66,d*.38]);
    if (item.text) {
      const ratio = item.text.length<=2 ? .308 : item.text.length===3 ? .255 : .225;
      label.setFont_(cls("UIFont").systemFontOfSize_weight_(d*ratio,0.5));
    }
    ui.mobileSize = size;
  }
  if (item.text && ui.mobileValue!==item.text) label.setText_(item.text);
  if (item.image && !equal(item.image,ui.mobileValue)) label.setImage_(item.image);
  ui.mobileValue = item.text || item.image;
  if (!equal(ui.mobileInk,ui.colors.ink)) {
    if (item.text) label.setTextColor_(ui.colors.ink);
    else label.setTintColor_(ui.colors.ink);
    ui.mobileInk=ui.colors.ink;
  }
}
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
  move.hostBox = box;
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
        rec.labelFrame=box;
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
