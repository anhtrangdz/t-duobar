// Geometry shared by the status bar and the offline design sheet.
// Insets and gaps are proportions of the actual diameter, not screen pixels.
function dial(d, digits, online, full) {
  const notch = digits && online;
  const halfGap = notch ? (full ? 43 : 37) * Math.PI / 180 : 0;
  const ring = { x:d/2, y:d*0.513, r:d*0.428, line:d*0.069,
    a: -Math.PI/2 + halfGap, b: 1.5*Math.PI - halfGap };
  const font = d * (notch ? 0.278 : (full ? 0.305 : 0.382));
  const label = [0, (notch ? 0.16 : 0.51)*d - font*0.625, d, font*1.25];
  const x = d/2, y = d*(digits ? 0.666 : 0.632);
  const arcs = [0.144, 0.254].map(k => ({
    x, y, r:k*d, line:0.064*d, a:Math.PI*1.24, b:Math.PI*1.76
  }));
  const dot = [x - d*0.047, y - d*0.047, d*0.094, d*0.094];
  return {ring, arcs, dot, label, font};
}
