//=============================================================================
// Shiroin_PortraitToast.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc [v1.0] 头像提示窗：头像 + 四角星 + 名字 + 数值，从左侧滑入，可堆叠
 * @author Shiroin
 *
 * @param x
 * @text 位置 X
 * @type number
 * @min -9999
 * @desc 第一条提示窗左上角的屏幕 X。
 * @default 24
 *
 * @param y
 * @text 位置 Y
 * @type number
 * @min -9999
 * @desc 第一条提示窗左上角的屏幕 Y。
 * @default 300
 *
 * @param scale
 * @text 缩放
 * @type number
 * @decimals 2
 * @min 0.3
 * @max 2
 * @desc 1 = 和参考截图同尺寸（面板 930×174，头像框 155）。按目标尺寸直接重绘，不会糊。
 * @default 0.8
 *
 * @param gap
 * @text 堆叠间距
 * @type number
 * @desc 多条同时显示时，相邻两条之间的像素间距（缩放后）。
 * @default 10
 *
 * @param stackDir
 * @text 堆叠方向
 * @type select
 * @option 向下（新的排在下面）
 * @value down
 * @option 向上（新的排在上面）
 * @value up
 * @default down
 *
 * @param maxVisible
 * @text 同时显示上限
 * @type number
 * @min 1
 * @desc 超过时最早的一条提前淡出。
 * @default 4
 *
 * @param duration
 * @text 停留帧数
 * @type number
 * @min 1
 * @desc 滑入完成后停留多久再淡出（60 帧 = 1 秒）。
 * @default 150
 *
 * @param accent
 * @text 主色（名字/星）
 * @type string
 * @default #f38ab8
 *
 * @param valueColor
 * @text 数值颜色
 * @type string
 * @default #c8a5b8
 *
 * @param glowColor
 * @text 底部辉光色
 * @type string
 * @default #774f64
 *
 * @param fontFace
 * @text 字体
 * @type string
 * @desc 留空 = 游戏主字体（$gameSystem.mainFontFace()）。
 * @default
 *
 * @param fontWeight
 * @text 名字字重
 * @type select
 * @option normal
 * @option bold
 * @default bold
 *
 * @param se
 * @text 弹出音效
 * @type file
 * @dir audio/se
 * @desc 留空不播放。
 * @default
 *
 * @param seVolume
 * @text 音效音量
 * @type number
 * @max 100
 * @default 90
 *
 * @command show
 * @text 显示提示窗
 * @desc 头像可用角色，也可直接指定脸图文件。
 *
 * @arg actorId
 * @text 角色（头像/名字）
 * @type actor
 * @desc 指定后用该角色的脸图和名字；下面两项留空即可。
 * @default 0
 *
 * @arg faceName
 * @text 脸图文件
 * @type file
 * @dir img/faces
 * @desc 不用角色时指定。
 * @default
 *
 * @arg faceIndex
 * @text 脸图编号
 * @type number
 * @min 0
 * @max 7
 * @default 0
 *
 * @arg name
 * @text 名字
 * @type string
 * @desc 留空用角色名。可写 \V[n] \N[n]。
 * @default
 *
 * @arg value
 * @text 数值文字
 * @type string
 * @desc 例如 +5。可写 \V[n]。
 * @default +1
 *
 * @arg duration
 * @text 停留帧数
 * @type number
 * @desc 0 = 用插件参数。
 * @default 0
 *
 * @arg accent
 * @text 主色
 * @type string
 * @desc 留空用插件参数。
 * @default
 *
 * @command clear
 * @text 清空提示窗
 * @desc 所有提示窗立刻淡出。
 *
 * @help
 * ============================================================================
 * 头像提示窗
 * ============================================================================
 * 左边圆角头像框，右边粉色四角星 + 名字，下面一行数值；面板底部粉色辉光、
 * 右侧斜格圆点渐隐、底部一行装饰符文。从左侧滑入，停留后淡出，多条会堆叠。
 *
 * ---- 脚本 ----
 *   PortraitToast.show({ face: 'protagonist', faceIndex: 1, name: '澪', value: '+5' });
 *   PortraitToast.show({ actorId: 2, value: '+5' });          // 名字缺省 = 角色名
 *   PortraitToast.show({ picture: 'xxx', rect: [x, y, w, h], name: '…', value: '…' });
 *   PortraitToast.show({ bitmap: 已加载的Bitmap, name: '…', value: '…' });
 *   PortraitToast.clear();
 *
 *   可选项：duration（停留帧数）、accent（名字/星颜色）、valueColor、glow（辉光色）、
 *          se（音效名，'' 关闭）。
 *   头像按“裁中心铺满”画进方框；rect 不写时用整张图。
 *
 * ---- 挂法 ----
 *   不改任何引擎方法。提示窗是挂在当前场景上的一个容器，场景的 updateChildren
 *   每帧驱动它；没有提示窗时容器自己摘掉，零开销。换场景（传送、开菜单）时
 *   容器不随旧场景销毁，会搬到新场景上继续播完。
 */

(() => {
    'use strict';

    const PLUGIN_NAME = 'Shiroin_PortraitToast';
    const P = PluginManager.parameters(PLUGIN_NAME);
    const num = (v, d) => {
        if (v === undefined || v === null || v === '') return d;
        const n = Number(v);
        return Number.isFinite(n) ? n : d;
    };
    const str = (v, d) => (v === undefined || v === null || v === '' ? d : String(v));

    const CFG = {
        x: num(P.x, 24),
        y: num(P.y, 300),
        scale: Math.max(0.3, num(P.scale, 0.8)),
        gap: num(P.gap, 10),
        stackUp: P.stackDir === 'up',
        maxVisible: Math.max(1, Math.floor(num(P.maxVisible, 4))),
        duration: Math.max(1, num(P.duration, 150)),
        accent: str(P.accent, '#f38ab8'),
        valueColor: str(P.valueColor, '#c8a5b8'),
        glow: str(P.glowColor, '#774f64'),
        fontFace: str(P.fontFace, ''),
        fontWeight: str(P.fontWeight, 'bold'),
        se: str(P.se, ''),
        seVolume: num(P.seVolume, 90)
    };

    //--------------------------------------------------------------------------
    // 基准几何（scale = 1 时与参考截图同像素）
    //--------------------------------------------------------------------------
    const W = 930;
    const H = 174;
    const AV = { x: 4, y: 11, size: 155, r: 7 };
    const STAR = { x: 217, y: 58, r: 21.5 };
    const NAME = { x: 250, y: 59, size: 39, spacing: 1.5, maxWidth: 440 };
    const VALUE = { x: 192, y: 123, size: 36, spacing: 1 };
    const GLYPH_ROW = { x: 471, y: 149, h: 9 };
    const GLINT = { x: 262, y: 9, r: 3.6 };

    const ENTER = 18;      // 滑入帧数
    const EXIT = 22;       // 淡出帧数
    const ENTER_DX = 60;   // 滑入起点偏左多少（基准像素）
    const EXIT_DX = 24;

    //--------------------------------------------------------------------------
    // 颜色工具
    //--------------------------------------------------------------------------
    function parseColor(c) {
        let h = String(c || '').trim().replace(/^#/, '');
        if (h.length === 3) h = h.split('').map(ch => ch + ch).join('');
        const n = parseInt(h.slice(0, 6), 16);
        if (!Number.isFinite(n) || h.length < 6) return [243, 138, 184];
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function rgba(c, a) {
        const [r, g, b] = parseColor(c);
        return `rgba(${r},${g},${b},${a})`;
    }
    function mix(c1, c2, t) {
        const a = parseColor(c1);
        const b = parseColor(c2);
        const m = a.map((v, i) => Math.round(v + (b[i] - v) * t));
        return '#' + m.map(v => v.toString(16).padStart(2, '0')).join('');
    }

    //--------------------------------------------------------------------------
    // 绘制工具
    //--------------------------------------------------------------------------
    function makeCanvas(w, h) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.lineTo(x + w - rr, y);
        ctx.arcTo(x + w, y, x + w, y + rr, rr);
        ctx.lineTo(x + w, y + h - rr);
        ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
        ctx.lineTo(x + rr, y + h);
        ctx.arcTo(x, y + h, x, y + h - rr, rr);
        ctx.lineTo(x, y + rr);
        ctx.arcTo(x, y, x + rr, y, rr);
        ctx.closePath();
    }

    // 四角星：四个尖，边向内凹。waist 越大越胖。
    function starPath(ctx, cx, cy, R, waist) {
        const k = R * waist;
        ctx.beginPath();
        ctx.moveTo(cx, cy - R);
        ctx.quadraticCurveTo(cx + k, cy - k, cx + R, cy);
        ctx.quadraticCurveTo(cx + k, cy + k, cx, cy + R);
        ctx.quadraticCurveTo(cx - k, cy + k, cx - R, cy);
        ctx.quadraticCurveTo(cx - k, cy - k, cx, cy - R);
        ctx.closePath();
    }

    // 横向渐变遮罩：stops = [[x, alpha], ...]（基准像素）
    function hMask(ctx, stops) {
        const g = ctx.createLinearGradient(0, 0, W, 0);
        for (const [x, a] of stops) g.addColorStop(Math.min(1, Math.max(0, x / W)), `rgba(0,0,0,${a})`);
        return g;
    }

    function drawSpacedText(ctx, text, x, y, spacing, maxWidth) {
        const chars = Array.from(text);
        if (!chars.length) return;
        const widths = chars.map(ch => ctx.measureText(ch).width);
        const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
        const k = maxWidth && total > maxWidth ? maxWidth / total : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(k, 1);
        let cx = 0;
        chars.forEach((ch, i) => {
            ctx.fillText(ch, cx, 0);
            cx += widths[i] + spacing;
        });
        ctx.restore();
    }

    //--------------------------------------------------------------------------
    // 面板（各函数都在“已按 scale 缩放”的画布上画，坐标用基准像素）
    //--------------------------------------------------------------------------
    // 底色：形状 × 横向总渐隐（透明度直接烘在像素里）
    function drawPanelBase(ctx) {
        roundRectPath(ctx, 0, 0, W, H, 3);
        const vg = ctx.createLinearGradient(0, 0, 0, H);
        vg.addColorStop(0, '#2b2f35');
        vg.addColorStop(1, '#2c2a32');
        ctx.fillStyle = vg;
        ctx.fill();
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = hMask(ctx, [[0, 0.9], [440, 0.89], [520, 0.76], [610, 0.6], [700, 0.5], [850, 0.46], [930, 0]]);
        ctx.fillRect(0, 0, W, H);
    }

    // 粉色辉光（剪贴到底色）：上 18% 没有，60% 处到满，底部略微发灰；横向 430 之后淡掉
    function drawPanelGlow(ctx, opts) {
        const gv = ctx.createLinearGradient(0, 0, 0, H);
        gv.addColorStop(0.18, rgba(opts.glow, 0));
        gv.addColorStop(0.6, rgba(opts.glow, 1));
        gv.addColorStop(0.88, rgba(mix(opts.glow, '#8a6676', 0.35), 1));
        gv.addColorStop(1, rgba(mix(opts.glow, '#6e5862', 0.4), 1));
        ctx.fillStyle = gv;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = hMask(ctx, [[0, 1], [430, 1], [720, 0]]);
        ctx.fillRect(0, 0, W, H);
    }

    // 底边一道很淡的亮线（剪贴到底色）
    function drawPanelEdge(ctx) {
        ctx.fillStyle = 'rgba(255,214,232,0.22)';
        ctx.fillRect(0, H - 1.5, W, 1.5);
    }

    // 右侧斜格圆点（深色），比面板延伸得更远
    function drawDots(ctx) {
        ctx.fillStyle = 'rgba(12,8,14,0.34)';
        const DX = 8.75;
        const DY = DX / 2;
        const R = 1.25;
        for (let row = 0; row * DY <= H + DY; row++) {
            const y = row * DY + 2;
            const off = (row % 2) * (DX / 2);
            for (let x = 590 + off; x <= W; x += DX) {
                ctx.beginPath();
                ctx.arc(x, y, R, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = hMask(ctx, [[600, 0], [690, 1], [870, 1], [928, 0]]);
        ctx.fillRect(0, 0, W, H);
    }

    //--------------------------------------------------------------------------
    // 装饰符文（左半边，右半边镜像）
    //--------------------------------------------------------------------------
    const GLYPHS = {
        I(c, h) { // 工
            const w = 6;
            c.beginPath();
            c.moveTo(0, 0); c.lineTo(w, 0);
            c.moveTo(w / 2, 0); c.lineTo(w / 2, h);
            c.moveTo(0, h); c.lineTo(w, h);
            c.stroke();
            return w;
        },
        H(c, h) { // ㅂ
            const w = 6;
            c.beginPath();
            c.moveTo(0, 0); c.lineTo(0, h);
            c.moveTo(w, 0); c.lineTo(w, h);
            c.moveTo(0, h * 0.5); c.lineTo(w, h * 0.5);
            c.moveTo(0, h); c.lineTo(w, h);
            c.stroke();
            return w;
        },
        dot(c, h) {
            c.beginPath();
            c.arc(1.3, h / 2, 1.3, 0, Math.PI * 2);
            c.fill();
            return 2.6;
        },
        D(c, h) { // ◆
            const w = 7;
            c.beginPath();
            c.moveTo(w / 2, h / 2 - 3.6); c.lineTo(w, h / 2);
            c.lineTo(w / 2, h / 2 + 3.6); c.lineTo(0, h / 2);
            c.closePath();
            c.fill();
            return w;
        },
        gt(c, h) { // >
            const w = 4;
            c.beginPath();
            c.moveTo(0, h / 2 - 3); c.lineTo(w, h / 2); c.lineTo(0, h / 2 + 3);
            c.stroke();
            return w;
        },
        bar(c, h) { // ‡
            const w = 3;
            c.beginPath();
            c.moveTo(w / 2, 1.2); c.lineTo(w / 2, h - 1.2);
            c.moveTo(0, h * 0.3); c.lineTo(w, h * 0.3);
            c.moveTo(0, h * 0.7); c.lineTo(w, h * 0.7);
            c.stroke();
            return w;
        },
        O(c, h) {
            const w = 7;
            c.beginPath();
            c.arc(w / 2, h / 2, 3.3, 0, Math.PI * 2);
            c.stroke();
            return w;
        },
        Q(c, h) { // ⊘
            const w = 7;
            c.beginPath();
            c.arc(w / 2, h / 2, 3.3, 0, Math.PI * 2);
            c.moveTo(w / 2 + 2.3, h / 2 - 2.3); c.lineTo(w / 2 - 2.3, h / 2 + 2.3);
            c.stroke();
            return w;
        }
    };
    const GLYPH_HALF = ['I', 'H', 'dot', 'D', 'gt', 'bar', 'O', 'O', 'Q'];

    function drawGlyphRow(ctx, x, y, h, color) {
        const GAP = 5.2;
        const MID = 7;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 1.35;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // 先量左半宽
        const probe = makeCanvas(1, 1).getContext('2d');
        let half = 0;
        GLYPH_HALF.forEach((k, i) => { half += GLYPHS[k](probe, h) + (i ? GAP : 0); });
        const center = x + half + MID / 2;
        for (const mirror of [false, true]) {
            ctx.save();
            if (mirror) {
                ctx.translate(center * 2, 0);
                ctx.scale(-1, 1);
            }
            let cx = x;
            for (const k of GLYPH_HALF) {
                ctx.save();
                ctx.translate(cx, y);
                cx += GLYPHS[k](ctx, h) + GAP;
                ctx.restore();
            }
            ctx.restore();
        }
        ctx.restore();
    }

    //--------------------------------------------------------------------------
    // 头像框
    //--------------------------------------------------------------------------
    function faceSourceOf(opts) {
        const bmp = opts._faceBitmap;
        if (!bmp || !bmp.isReady() || bmp.isError?.()) return null;
        const img = bmp._canvas || bmp._image;
        if (!img) return null;
        let rect = opts.rect;
        if (!rect && opts._faceIndex !== undefined) {
            const fw = ImageManager.faceWidth;
            const fh = ImageManager.faceHeight;
            const i = opts._faceIndex;
            rect = [(i % 4) * fw, Math.floor(i / 4) * fh, fw, fh];
        }
        if (!rect) rect = [0, 0, bmp.width, bmp.height];
        return { img, rect };
    }

    function drawAvatarBg(ctx) {
        roundRectPath(ctx, AV.x, AV.y, AV.size, AV.size, AV.r);
        ctx.fillStyle = '#2a2830';
        ctx.fill();
    }

    // 很淡的网格（剪贴到头像底板）
    function drawAvatarGrid(ctx) {
        const { x, y, size } = AV;
        ctx.strokeStyle = 'rgba(200,180,220,0.06)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = x + 19.5; gx < x + size; gx += 19) { ctx.moveTo(gx, y); ctx.lineTo(gx, y + size); }
        for (let gy = y + 19.5; gy < y + size; gy += 19) { ctx.moveTo(x, gy); ctx.lineTo(x + size, gy); }
        ctx.stroke();
    }

    // 右上角小编码（剪贴到头像底板）
    function drawAvatarCode(ctx) {
        ctx.fillStyle = ctx.strokeStyle = 'rgba(190,178,192,0.28)';
        ctx.lineWidth = 0.9;
        const tx = AV.x + AV.size - 42;
        const ty = AV.y + 9;
        for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc(tx + i * 5, ty, 1.7, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillRect(tx + 19.5, ty - 2.2, 1, 4.4);
        ctx.fillRect(tx + 24, ty - 1.8, 4, 0.9);
        ctx.fillRect(tx + 24, ty - 0.45, 4, 0.9);
        ctx.fillRect(tx + 24, ty + 0.9, 4, 0.9);
    }

    // 头像图：裁中心铺满（剪贴到头像底板）
    function drawAvatarFace(ctx, opts) {
        const src = faceSourceOf(opts);
        if (!src) return;
        const { x, y, size } = AV;
        let [sx, sy, sw, sh] = src.rect;
        const k = Math.max(size / sw, size / sh);
        const vw = size / k;
        const vh = size / k;
        sx += (sw - vw) / 2;
        sy += (sh - vh) / 2;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(src.img, sx, sy, vw, vh, x, y, size, size);
    }

    // 底部压暗（剪贴到头像底板）
    function drawAvatarShade(ctx) {
        const { x, y, size } = AV;
        const lg = ctx.createLinearGradient(0, y + size * 0.55, 0, y + size);
        lg.addColorStop(0, 'rgba(26,20,30,0)');
        lg.addColorStop(1, 'rgba(26,20,30,0.42)');
        ctx.fillStyle = lg;
        ctx.fillRect(x, y, size, size);
    }

    function drawAvatarBorder(ctx) {
        roundRectPath(ctx, AV.x + 1, AV.y + 1, AV.size - 2, AV.size - 2, AV.r - 1);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(146,128,140,0.9)';
        ctx.stroke();
    }

    //--------------------------------------------------------------------------
    // 星 / 文字
    //--------------------------------------------------------------------------
    function starGradient(ctx, opts) {
        const { x, y, r } = STAR;
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, mix(opts.accent, '#d24a84', 0.4));
        rg.addColorStop(0.35, opts.accent);
        rg.addColorStop(0.8, mix(opts.accent, '#ffffff', 0.25));
        rg.addColorStop(1, mix(opts.accent, '#ffffff', 0.55));
        return rg;
    }

    // 星的光晕：只画投影不画本体（本体画到很远的画布外，投影偏移回来）
    function drawStarGlow(ctx, opts, s) {
        const FAR = 10000;
        ctx.save();
        ctx.shadowColor = rgba(opts.accent, 0.45);
        ctx.shadowBlur = 8 * s;
        ctx.shadowOffsetX = FAR * s;   // 投影偏移按设备像素算，不受 scale 影响
        starPath(ctx, STAR.x - FAR, STAR.y, STAR.r, 0.3);
        ctx.fillStyle = '#000';
        ctx.fill();
        ctx.restore();
    }

    function drawStarBody(ctx, opts) {
        starPath(ctx, STAR.x, STAR.y, STAR.r, 0.3);
        ctx.fillStyle = starGradient(ctx, opts);
        ctx.fill();
    }

    // 浅色内描边（剪贴到星本体，所以只剩内侧一半）
    function drawStarRim(ctx, opts) {
        starPath(ctx, STAR.x, STAR.y, STAR.r, 0.3);
        ctx.lineWidth = 3;
        ctx.strokeStyle = rgba(mix(opts.accent, '#ffffff', 0.6), 0.6);
        ctx.stroke();
    }

    function fontOf(weight, size, face) {
        return `${weight} ${size}px ${face}`;
    }
    function fontFaceOf() {
        return CFG.fontFace || ($gameSystem ? $gameSystem.mainFontFace() : 'sans-serif');
    }

    function drawName(ctx, opts) {
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.font = fontOf(CFG.fontWeight, NAME.size, fontFaceOf());
        ctx.fillStyle = opts.accent;
        drawSpacedText(ctx, opts.name, NAME.x, NAME.y, NAME.spacing, NAME.maxWidth);
    }

    function drawValue(ctx, opts) {
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.font = fontOf(CFG.fontWeight, VALUE.size, fontFaceOf());
        ctx.fillStyle = opts.valueColor;
        drawSpacedText(ctx, opts.value, VALUE.x, VALUE.y, VALUE.spacing, 480);
    }

    function drawGlint(ctx, cx, cy, r) {
        ctx.save();
        const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.4);
        rg.addColorStop(0, 'rgba(255,226,240,0.35)');
        rg.addColorStop(1, 'rgba(255,200,228,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3);
        starPath(ctx, cx, cy, r, 0.12);
        ctx.fillStyle = 'rgba(255,232,244,0.7)';
        ctx.fill();
        ctx.restore();
    }

    //--------------------------------------------------------------------------
    // 图层表（从下到上）。clip = 剪贴到下方最近的非剪贴图层，和 Photoshop
    // 剪贴蒙版同义。游戏内合成和导出给 PS 的分层用的是同一张表。
    //--------------------------------------------------------------------------
    const LAYERS = [
        { key: 'panelBase', name: '面板 底色', draw: drawPanelBase },
        { key: 'panelGlow', name: '面板 底部粉色辉光', clip: true, draw: drawPanelGlow },
        { key: 'panelEdge', name: '面板 底边亮线', clip: true, draw: drawPanelEdge },
        { key: 'dots', name: '面板 右侧圆点', draw: drawDots },
        { key: 'glyphs', name: '面板 底部符文', draw: ctx => drawGlyphRow(ctx, GLYPH_ROW.x, GLYPH_ROW.y, GLYPH_ROW.h, 'rgba(226,196,214,0.42)') },
        { key: 'avatarBg', name: '头像 底板', draw: drawAvatarBg },
        { key: 'avatarGrid', name: '头像 网格', clip: true, draw: drawAvatarGrid },
        { key: 'avatarCode', name: '头像 角落小编码', clip: true, draw: drawAvatarCode },
        { key: 'avatarFace', name: '头像 头像图', clip: true, draw: drawAvatarFace },
        { key: 'avatarShade', name: '头像 底部压暗', clip: true, draw: drawAvatarShade },
        { key: 'avatarBorder', name: '头像 描边', draw: drawAvatarBorder },
        { key: 'starGlow', name: '星 光晕', draw: drawStarGlow },
        { key: 'starBody', name: '星 本体', draw: drawStarBody },
        { key: 'starRim', name: '星 浅色内描边', clip: true, draw: drawStarRim },
        { key: 'name', name: '文字 名字', draw: drawName },
        { key: 'value', name: '文字 数值', draw: drawValue }
    ];

    function buildLayers(opts, s) {
        const cw = Math.ceil(W * s);
        const ch = Math.ceil(H * s);
        return LAYERS.map(L => {
            const c = makeCanvas(cw, ch);
            const ctx = c.getContext('2d');
            ctx.scale(s, s);
            L.draw(ctx, opts, s);
            return { key: L.key, name: L.name, clip: !!L.clip, canvas: c };
        });
    }

    // 按 PS 规则合成：非剪贴层开一组，后面紧跟的剪贴层用 source-atop 叠进这组
    function compositeLayers(ctx, layers) {
        const cw = ctx.canvas.width;
        const ch = ctx.canvas.height;
        for (let i = 0; i < layers.length; i++) {
            const base = layers[i];
            let j = i + 1;
            while (j < layers.length && layers[j].clip) j++;
            if (j === i + 1) {
                ctx.drawImage(base.canvas, 0, 0);
            } else {
                const g = makeCanvas(cw, ch);
                const gc = g.getContext('2d');
                gc.drawImage(base.canvas, 0, 0);
                gc.globalCompositeOperation = 'source-atop';
                for (let k = i + 1; k < j; k++) gc.drawImage(layers[k].canvas, 0, 0);
                ctx.drawImage(g, 0, 0);
                g.width = g.height = 0;
            }
            i = j - 1;
        }
    }

    //--------------------------------------------------------------------------
    // 文本转义
    //--------------------------------------------------------------------------
    function convertEscapes(text) {
        return String(text ?? '')
            .replace(/\\V\[(\d+)\]/gi, (_, n) => String($gameVariables ? $gameVariables.value(Number(n)) : ''))
            .replace(/\\N\[(\d+)\]/gi, (_, n) => {
                const a = $gameActors ? $gameActors.actor(Number(n)) : null;
                return a ? a.name() : '';
            });
    }

    //--------------------------------------------------------------------------
    // 单条提示窗
    //--------------------------------------------------------------------------
    const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
    const easeInQuad = t => t * t;

    class Sprite_PortraitToast extends Sprite {
        constructor(opts) {
            super();
            this._opts = opts;
            this._scaleK = CFG.scale;
            this._phase = 'load';
            this._t = 0;
            this._hold = opts.duration;
            this._offsetX = -ENTER_DX;
            this._slotY = null;
            this.opacity = 0;
            this.visible = false;
            this._glint = null;
            this._glintT = Math.random() * 200;
        }

        isLoaded() {
            const bmp = this._opts._faceBitmap;
            return !bmp || bmp.isReady() || bmp.isError();
        }

        isActive() {
            return this._phase === 'in' || this._phase === 'hold' || this._phase === 'out';
        }

        isDead() {
            return this._phase === 'dead';
        }

        startExit(fast) {
            if (this._phase === 'load') {
                this._phase = 'dead';
                return;
            }
            if (this._phase === 'out' || this._phase === 'dead') return;
            this._phase = 'out';
            this._t = fast ? Math.floor(EXIT / 2) : 0;
        }

        // 注意别叫 render：那是 PIXI 每帧渲染时调用的方法名
        drawToast() {
            const s = this._scaleK;
            const bmp = new Bitmap(Math.ceil(W * s), Math.ceil(H * s));
            bmp.smooth = true;
            const layers = buildLayers(this._opts, s);
            compositeLayers(bmp.context, layers);
            for (const l of layers) l.canvas.width = l.canvas.height = 0;   // 尽快释放（手机上省内存）
            bmp._baseTexture.update();
            this.bitmap = bmp;

            // 顶边小闪光：单独一张小图，慢慢明灭
            const gs = Math.ceil(GLINT.r * 3.2 * s);
            const gb = new Bitmap(gs, gs);
            gb.smooth = true;
            const gc = gb.context;
            gc.save();
            gc.scale(s, s);
            drawGlint(gc, gs / s / 2, gs / s / 2, GLINT.r);
            gc.restore();
            gb._baseTexture.update();
            this._glint = new Sprite(gb);
            this._glint.anchor.set(0.5, 0.5);
            this._glint.x = GLINT.x * s;
            this._glint.y = GLINT.y * s;
            this.addChild(this._glint);
        }

        setSlotY(y) {
            if (this._slotY === null) this.y = y;
            this._slotY = y;
        }

        update() {
            super.update();
            if (this._phase === 'load') {
                if (this.isLoaded()) {
                    this.drawToast();
                    this._phase = 'in';
                    this._t = 0;
                    this.visible = true;
                    const se = this._opts.se;
                    if (se) AudioManager.playSe({ name: se, volume: CFG.seVolume, pitch: 100, pan: 0 });
                }
                return;
            }
            if (this._phase === 'dead') return;
            this._t++;
            if (this._phase === 'in') {
                const p = Math.min(1, this._t / ENTER);
                this._offsetX = -ENTER_DX * (1 - easeOutCubic(p));
                this.opacity = 255 * Math.min(1, p * 1.5);
                if (this._t >= ENTER) {
                    this._phase = 'hold';
                    this._t = 0;
                }
            } else if (this._phase === 'hold') {
                this._offsetX = 0;
                this.opacity = 255;
                if (this._t >= this._hold) {
                    this._phase = 'out';
                    this._t = 0;
                }
            } else if (this._phase === 'out') {
                const p = Math.min(1, this._t / EXIT);
                this._offsetX = -EXIT_DX * easeInQuad(p);
                this.opacity = 255 * (1 - p);
                if (this._t >= EXIT) this._phase = 'dead';
            }
            this.x = CFG.x + this._offsetX * this._scaleK;
            if (this._slotY !== null) {
                const dy = this._slotY - this.y;
                this.y = Math.abs(dy) < 0.5 ? this._slotY : this.y + dy * 0.22;
            }
            if (this._glint) {
                this._glintT++;
                const w = 0.5 + 0.5 * Math.sin(this._glintT * 0.045);
                this._glint.alpha = 0.35 + 0.65 * w;
                this._glint.scale.set(0.8 + 0.25 * w);
            }
        }

        destroyAll() {
            const bitmaps = [this.bitmap, this._glint && this._glint.bitmap];
            this.destroy();
            for (const b of bitmaps) if (b) b.destroy();
        }
    }

    //--------------------------------------------------------------------------
    // 容器：挂在当前场景上，由场景 updateChildren 驱动
    //--------------------------------------------------------------------------
    class PortraitToastLayer extends Sprite {
        constructor() {
            super();
            this._toasts = [];
            this._reallyDestroyed = false;
        }

        attach() {
            const scene = SceneManager._scene;
            if (!scene) return false;
            if (this.parent !== scene) {
                if (this.parent) this.parent.removeChild(this);
                scene.addChild(this);
            }
            return true;
        }

        add(toast) {
            this._toasts.push(toast);
            this.addChild(toast);
            const active = this._toasts.filter(t => t.isActive() || t._phase === 'load');
            const over = active.length - CFG.maxVisible;
            for (let i = 0; i < over; i++) active[i].startExit(true);
        }

        clear() {
            for (const t of this._toasts) t.startExit(true);
        }

        update() {
            super.update();
            let changed = false;
            for (let i = this._toasts.length - 1; i >= 0; i--) {
                const t = this._toasts[i];
                if (t.isDead()) {
                    this._toasts.splice(i, 1);
                    this.removeChild(t);
                    t.destroyAll();
                    changed = true;
                }
            }
            const step = (H * CFG.scale + CFG.gap) * (CFG.stackUp ? -1 : 1);
            let slot = 0;
            for (const t of this._toasts) {
                if (t._phase === 'load') continue;
                t.setSlotY(CFG.y + step * slot);
                slot++;
            }
            if (!this._toasts.length && this.parent) {
                this.parent.removeChild(this);
            }
            return changed;
        }

        // 旧场景销毁时（SceneManager.onSceneStart 里），不跟着销毁，搬到新场景
        destroy(options) {
            const scene = SceneManager._scene;
            if (this._toasts.length && scene && scene !== this.parent && !scene._destroyed) {
                if (this.parent) this.parent.removeChild(this);
                scene.addChild(this);
                return;
            }
            this._reallyDestroyed = true;
            for (const t of this._toasts) {
                const bitmaps = [t.bitmap, t._glint && t._glint.bitmap];
                for (const b of bitmaps) if (b) b.destroy();
            }
            this._toasts = [];
            super.destroy(options);
        }
    }

    let layer = null;
    function getLayer() {
        if (!layer || layer._reallyDestroyed) layer = new PortraitToastLayer();
        return layer;
    }

    //--------------------------------------------------------------------------
    // 公开接口
    //--------------------------------------------------------------------------
    function normalize(o) {
        const opts = Object.assign({}, o || {});
        const actor = opts.actorId ? $gameActors.actor(Number(opts.actorId)) : null;
        if (opts.bitmap) {
            opts._faceBitmap = opts.bitmap;
        } else if (opts.picture) {
            opts._faceBitmap = ImageManager.loadPicture(opts.picture);
        } else if (opts.face) {
            opts._faceBitmap = ImageManager.loadFace(opts.face);
            if (!opts.rect) opts._faceIndex = Number(opts.faceIndex) || 0;
        } else if (actor && actor.faceName()) {
            opts._faceBitmap = ImageManager.loadFace(actor.faceName());
            if (!opts.rect) opts._faceIndex = actor.faceIndex();
        }
        let name = opts.name;
        if ((name === undefined || name === null || name === '') && actor) name = actor.name();
        opts.name = convertEscapes(name);
        opts.value = convertEscapes(opts.value ?? '');
        opts.duration = Math.max(1, Number(opts.duration) || CFG.duration);
        opts.accent = opts.accent || CFG.accent;
        opts.valueColor = opts.valueColor || CFG.valueColor;
        opts.glow = opts.glow || CFG.glow;
        opts.se = opts.se === undefined ? CFG.se : opts.se;
        return opts;
    }

    const PortraitToast = {
        show(o) {
            const l = getLayer();
            if (!l.attach()) return null;
            const t = new Sprite_PortraitToast(normalize(o));
            l.add(t);
            return t;
        },
        clear() {
            if (layer && !layer._reallyDestroyed) layer.clear();
        },
        // 导出分层用（调试）：从下到上的图层，每层一张面板尺寸的画布；头像图要先加载好
        _buildLayers(o, scale) {
            const s = scale || 1;
            const opts = normalize(o);
            const layers = buildLayers(opts, s);
            const c = makeCanvas(Math.ceil(W * s), Math.ceil(H * s));
            const ctx = c.getContext('2d');
            ctx.scale(s, s);
            drawGlint(ctx, GLINT.x, GLINT.y, GLINT.r);
            layers.push({ key: 'glint', name: '闪光 顶边小闪光', clip: false, canvas: c });
            return layers;
        },
        // 调试用：当前在显示/排队的条数
        count() {
            return layer && !layer._reallyDestroyed ? layer._toasts.length : 0;
        }
    };
    window.PortraitToast = PortraitToast;

    PluginManager.registerCommand(PLUGIN_NAME, 'show', args => {
        const o = {
            actorId: Number(args.actorId) || 0,
            name: args.name || '',
            value: args.value ?? '',
            duration: Number(args.duration) || 0,
            accent: args.accent || ''
        };
        if (args.faceName) {
            o.face = args.faceName;
            o.faceIndex = Number(args.faceIndex) || 0;
        }
        PortraitToast.show(o);
    });

    PluginManager.registerCommand(PLUGIN_NAME, 'clear', () => PortraitToast.clear());
})();
