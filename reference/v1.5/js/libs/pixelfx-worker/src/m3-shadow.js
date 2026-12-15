// 「不可名状的M³」潜伏在玩家影子里(85 号护甲,捏他「潜水员坠落 Diver Down」):代替玩家脚下的影子,一滩长着 M³ 眼睛的影子。
// 影子池同 m3-tendrils(地面上的椭圆、深度压扁到 SY、边缘慢慢游走),画法同 M³ 的贴图:五档近黑紫 + 外描边、只沿外沿左上受光、
// 粗的地方边上长毛尖(每秒换 10 次);一对 M³ 的竖瞳主眼长在玩家脚前(不会被脚挡住),会眨眼、往两边瞟;
// 池子边上几只小菱形眼错开时间睁开又闭上;池面偶尔荡开一圈涟漪。
// 无缝循环:所有动作的周期都对齐 duration(毛尖每秒换 10 次,接缝处本来就在换)。
import { clamp, smooth, TAU, hex } from "../vendor/src/core/index.js";

export const SY = 0.5;
const D = 6;               // 循环长度(秒)
const RX = 22;             // 池子半宽(原影子约 36×14,这滩大一圈)
const CY = 4;              // 池子中心:比原影子(锚点 = 脚底往上 6)低 4 格,前半边伸到脚底往下 9 格,眼睛才不会被脚挡住
const M3 = { O: hex("#08070a"), S: hex("#0f0d12"), B: hex("#16131a"), M: hex("#201c26"), H: hex("#2e2936") };
const EYE_Y = hex("#f0e828"), EYE_y = hex("#a89616");
const LIGHT = [-0.55 / Math.hypot(0.55, 0.83), -0.83 / Math.hypot(0.55, 0.83)];
const FUZZ = 2, FUR_R = 1.5, FUR_HZ = 10;

export const meta = {
  name: "M3 shadow", duration: D, loop: true, fps: 30,
  size: [64, 40], origin: [32, 16],
  options: { seed: 3 },
};

const [W, H] = meta.size, [OX, OY] = meta.origin;
const w = (k, t) => Math.sin((k * TAU * t) / D);          // 对齐循环的正弦
const wc = (k, t) => Math.cos((k * TAU * t) / D);

function ellipse(m, x, y, rx, ry) {
  const x0 = Math.max(0, Math.floor(x - rx + OX)), x1 = Math.min(W - 1, Math.floor(x + rx + OX)), y0 = Math.max(0, Math.floor(y - ry + OY)), y1 = Math.min(H - 1, Math.floor(y + ry + OY));
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const dx = (gx - OX + 0.5 - x) / rx, dy = (gy - OY + 0.5 - y) / ry;
    if (dx * dx + dy * dy <= 1) m[gy * W + gx] = 1;
  }
}
// 池子:椭圆 + 慢慢绕圈的几个鼓包(频率都是循环的整数倍)
function poolMask(m, t) {
  const rx = RX * (1 + 0.025 * w(1, t)), ry = rx * SY, cy = CY;
  const edge = (g) => 1 + 0.06 * Math.sin(3 * g + (TAU * t) / D) + 0.035 * Math.sin(5 * g - (2 * TAU * t) / D + 1.3) + 0.022 * Math.sin(9 * g + (3 * TAU * t) / D + 2.1);
  const x0 = Math.max(0, Math.floor(-rx * 1.12 + OX)), x1 = Math.min(W - 1, Math.ceil(rx * 1.12 + OX)), y0 = Math.max(0, Math.floor(cy - ry * 1.12 + OY)), y1 = Math.min(H - 1, Math.ceil(cy + ry * 1.12 + OY));
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const dx = (gx - OX + 0.5) / rx, dy = (gy - OY + 0.5 - cy) / ry, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= edge(Math.atan2(dy, dx))) m[gy * W + gx] = 1;
  }
}
const hashOf = (x, y, s) => { let v = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) % FUZZ; };
// 同 m3-tendrils 的 shade:描边、左上受光、毛尖;返回写下的颜色(按格子)
function shade(p, solid, fur) {
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : solid[y * W + x];
  const thick = new Uint8Array(W * H), er = new Uint8Array(W * H), R2 = FUR_R * FUR_R + 0.5, RI = Math.ceil(FUR_R);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    let ok = 1;
    for (let dy = -RI; dy <= RI && ok; dy++) for (let dx = -RI; dx <= RI; dx++) if (dx * dx + dy * dy <= R2 && !at(x + dx, y + dy)) { ok = 0; break; }
    er[y * W + x] = ok;
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!er[y * W + x]) continue;
    for (let dy = -RI; dy <= RI; dy++) for (let dx = -RI; dx <= RI; dx++) if (dx * dx + dy * dy <= R2) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) thick[yy * W + xx] = 1; }
  }
  const m = Uint8Array.from(solid);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (solid[i]) continue;
    const k = at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1), d = at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1);
    if (k !== 1 || d > 2 || hashOf(x, y, fur) !== 0) continue;
    const j = at(x - 1, y) ? i - 1 : at(x + 1, y) ? i + 1 : at(x, y - 1) ? i - W : i + W;
    if (thick[j]) m[i] = 1;
  }
  const am = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : m[y * W + x];
  const K = [0.0276, 0.0663, 0.1238, 0.1802, 0.2042, 0.1802, 0.1238, 0.0663, 0.0276], tmp = new Float32Array(W * H), bl = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -4; i <= 4; i++) v += am(x + i, y) * K[i + 4]; tmp[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -4; i <= 4; i++) { const yy = y + i; if (yy >= 0 && yy < H) v += tmp[yy * W + x] * K[i + 4]; } bl[y * W + x] = v; }
  const B = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : bl[y * W + x];
  const out = new Int32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!m[i]) continue;
    let c;
    if (!am(x - 1, y) || !am(x + 1, y) || !am(x, y - 1) || !am(x, y + 1)) c = M3.O;
    else {
      let dd = 99;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!am(x + dx, y + dy)) dd = Math.min(dd, dx * dx + dy * dy);
      const dp = Math.sqrt(dd), gx = B(x + 1, y) - B(x - 1, y), gy = B(x, y + 1) - B(x, y - 1), g = Math.hypot(gx, gy);
      const f = g < 1e-4 ? 0 : (-gx * LIGHT[0] - gy * LIGHT[1]) / g;
      let tone = 1;
      if (dp <= 2.3) tone = f > 0.4 ? 3 : f < -0.35 ? 0 : 1;
      else if (dp <= 3.3) tone = f > 0.55 ? 2 : f < -0.7 ? 0 : 1;
      c = [M3.S, M3.B, M3.M, M3.H][tone];
    }
    out[i] = c;
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, c = out[i];
    if (!c || c === M3.O) continue;
    const n = [out[i - 1], out[i + 1], out[i - W], out[i + W]];
    if (n.every((v) => v === M3.O)) out[i] = M3.O;
    else if (n.every((v) => v === n[0]) && n[0] && n[0] !== M3.O && n[0] !== c) out[i] = n[0];
  }
  for (let i = 0; i < W * H; i++) if (out[i]) p.px((i % W) - OX, ((i / W) | 0) - OY, out[i]);
  return out;
}

// M³ 的主眼:5 = 睁开 … 1 = 合成一条缝。Y 亮黄 y 暗黄 0 竖瞳(描边色)
// 眨眼时上下眼皮一起往中间合、中线不动(只压上眼皮的 4/3/2 行档在 M³ 身上会读成 U U 笑眼,死亡动画时改过)
const EYE = {
  5: [".yyy.", "YY0YY", "YY0YY", "YY0YY", ".YYY."],
  3: [".yyy.", "YY0YY", ".yyy."],
  1: [".yyy."],
};
// 小眼(draw.cjs SMALL):1 闭缝、2 半睁、3 睁开
const SMALL = {
  H: [null, ["...", "yyy"], ["...", "yYy"], [".y.", "Y0Y", ".y."]],
  D: [null, ["y..", ".y.", "..y"], ["y..", ".Y.", "..y"], ["Yy.", "y0y", ".yY"]],
  U: [null, ["..y", ".y.", "y.."], ["..y", ".Y.", "y.."], [".yY", "y0y", "Yy."]],
};
function stamp(p, rows, x0, y0, out, mask, shift = 0) {
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      let ch = row[rx];
      if (ch === ".") continue;
      // 瞟:竖瞳往一边挪一格(那一格变亮黄,挪到的地方变瞳孔)
      if (shift && ch === "0") ch = "Y";
      if (shift && row[rx - shift] === "0") ch = "0";
      const gx = x0 + rx + OX, gy = y0 + ry + OY;
      if (gx < 0 || gy < 0 || gx >= W || gy >= H || !mask[gy * W + gx]) continue;     // 只长在影子里面
      p.px(x0 + rx, y0 + ry, ch === "Y" ? EYE_Y : ch === "y" ? EYE_y : M3.O);
    }
  });
}
// 主眼开合:在 at 秒眨一下(0.27 秒:合上又睁开)
function blinkLevel(t, ats) {
  for (const a of ats) {
    const k = t - a;
    if (k >= 0 && k < 0.24) return [3, 1, 1, 3, 3, 5][Math.floor(k / 0.04)] || 5;
  }
  return 5;
}
// 小眼:open~close 秒之间睁着,前后 0.1 秒半睁,其余时间是一条闭缝;show=false 时不画(不在这段里就看不出眼睛)
function smallLevel(t, e) {
  const k = ((t - e.open) % D + D) % D, len = ((e.close - e.open) % D + D) % D;
  if (k > len + 0.12) return e.slit ? 1 : 0;
  if (k < 0.1 || k > len) return 2;
  return 3;
}
const SMALLS = [
  { x: -16, y: 6, type: "D", open: 0.6, close: 2.4, slit: true },
  { x: 15, y: 7, type: "U", open: 3.1, close: 5.0, slit: true },
  { x: -12, y: -1, type: "H", open: 4.4, close: 5.6, slit: false },
  { x: 12, y: 0, type: "H", open: 1.7, close: 2.9, slit: false },
];

export function draw(p, t, o) {
  t = ((t % D) + D) % D;
  const mask = new Uint8Array(W * H);
  poolMask(mask, t);
  const fur = Math.floor(t * FUR_HZ + 1e-6) * 7 + (o.seed | 0) * 131;
  const out = shade(p, mask, fur);
  // 涟漪:池面上细细的一圈亮边,从眼睛附近荡开(只画在影子开阔的内部)
  for (const rp of [{ t0: 0.9, x: -3, z: 6 }, { t0: 3.7, x: 4, z: 5 }]) {
    const age = ((t - rp.t0) % D + D) % D;
    if (age > 0.7) continue;
    const rr = age * 34 + 1;
    for (let a = 0; a < TAU; a += 0.5 / Math.max(2, rr)) {
      const gx = Math.floor(rp.x + Math.cos(a) * rr + OX), gy = Math.floor((rp.z + Math.sin(a) * rr) * SY + CY + OY);
      if (gx < 1 || gy < 1 || gx >= W - 1 || gy >= H - 1) continue;
      const i = gy * W + gx;
      if (out[i] === M3.B && mask[i - 1] && mask[i + 1] && mask[i - W] && mask[i + W]) p.px(gx - OX, gy - OY, age < 0.35 ? M3.H : M3.M);
    }
  }
  // 小眼
  for (const e of SMALLS) {
    const lv = smallLevel(t, e), rows = lv ? SMALL[e.type][lv] : null;
    if (rows) stamp(p, rows, e.x - 1, e.y - 1, out, mask);
  }
  // 主眼:一对,长在玩家脚前(脚底往下 2~6 格,即锚点往下 8~12);偶尔往左/右瞟
  const lv = blinkLevel(t, [1.35, 4.55]), rows = EYE[lv];
  const look = t > 2.2 && t < 2.95 ? -1 : t > 5.05 && t < 5.7 ? 1 : 0;
  const y0 = 8 + Math.floor((5 - rows.length) / 2);   // 眼睛中线(锚点往下 10)固定,上下眼皮一起合
  stamp(p, rows, -7, y0, out, mask, look);
  stamp(p, rows, 2, y0, out, mask, look);
}
export function create() { return { update() {}, draw }; }
