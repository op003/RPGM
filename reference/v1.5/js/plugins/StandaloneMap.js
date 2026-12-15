/*:
 * @target MZ
 * @plugindesc v0.6.0 独立地图界面：实时渲染整张地图(含事件行走图)，GBRO 迷雾/标记/事件图标，打标记，切换去过的地图，世界总览。
 * @author shiroin
 * @orderAfter GBRO_EtrianMinimap
 *
 * @param requiredArmorId
 * @text 需要装备的护甲
 * @desc 队长装备这件护甲(含 YEP 独立物品的实例)时才能打开地图。0 = 不限制。
 * @type armor
 * @default 100
 *
 * @param fogPadding
 * @text 迷雾外扩格数
 * @desc 已探索的格子在地图界面上向外多露出几格(只影响显示，不改 GBRO 探索数据)。
 * @type number
 * @min 0
 * @max 8
 * @default 2
 *
 * @param fogColor
 * @text 迷雾颜色
 * @default #0b0d13
 *
 * @param worldLayout
 * @text 世界总览手调坐标
 * @desc 每行「地图编号: x, y」(单位：格，左上角)。优先于 data/StandaloneMapWorld.json。
 * 写了的地图固定位置，其余按传送连接自动接在旁边。
 * @type note
 * @default ""
 *
 * @param maxPixelsDesktop
 * @text 渲染像素上限(电脑)
 * @desc 整图像素数超过上限时按比例缩小渲染。默认 1200 万像素(约 48MB 显存)。
 * @type number
 * @default 12000000
 *
 * @param maxPixelsMobile
 * @text 渲染像素上限(手机)
 * @desc 手机/平板用的上限。默认 400 万像素(约 16MB 显存)。
 * @type number
 * @default 4000000
 *
 * @command Open
 * @text 打开地图
 *
 * @help
 * StandaloneMap.open();   // 地图场景空闲时打开当前地图，成功返回 true
 * 也可以用插件命令「打开地图」。
 *
 * StandaloneMap.isAvailable();  // 是否满足打开条件(装备了需要的护甲)
 *
 * v0.2：只浏览当前地图。
 * - 接入 GBRO_EtrianMinimap(没启用时自动跳过这三项)：
 *   · 迷雾：读 GBRO 的探索记录，没探索过的格子盖住；向外多露 fogPadding 格、边缘柔化。
 *   · 标记：显示玩家在 GBRO 里打的填色、画线、文字、箭头、自定义图标；鼠标悬停
 *     或轻点文字标记显示内容。标记不受迷雾遮挡。
 *   · 事件图标：事件页注释「Minimap Icon:文件名」的图标(img/minimap/)，只在已探索的
 *     格子上显示；地图缩小时显示、放大到能看清行走图时淡出。
 * - 没装备 requiredArmorId 号护甲时 open() 返回 false。
 * - 打标记(v0.3)：右侧工具栏来自 GBRO「commands」参数里的画线、填色、文字、箭头、
 *   自定义图标和橡皮擦(缩放/自动寻路/提示/退出这类动作不放进来)。拿起工具后
 *   点地图格子放下；画线放在离点击处最近的那条格子边；文字用网页输入框(支持输入法)，
 *   Enter 确定、Esc 取消。橡皮擦先擦点击处附近的画线，否则擦这格最上层的标记；
 *   GBRO 的擦除开关(eraseSwitch)没开时擦不掉。放置/擦除公共事件和 Trigger By Slate
 *   事件照 GBRO 原规则排队，回到地图后执行。Esc/右键先放下工具，再按一次关闭地图。
 *   键盘/手柄：Shift 换工具，确定键在屏幕中心准星处放标记。
 * - 切换去过的地图(v0.4)：左上角按钮或 Tab 打开地图列表。列表只收「有探索记录
 *   或打过标记」的地图(GBRO 记录，没装初号机时路过的不算)，按编辑器地图树排序；
 *   地图名取 systemFeatureText.minimapName，没登记的显示 MAP 编号，同名的加序号。
 *   其他地图的事件优先按「看到过的样子」画(v0.6)：打开地图界面时记下整张图、装着
 *   初号机时雷达监听器每 60 帧记下屏幕上的事件(图片路径、切帧、缩放、位置)，存进
 *   存档 $gameSystem._standaloneMapSeen；运行时生成的事件、Drill 动画序列事件也能还原。
 *   没记录的事件按地图数据 + 当前开关/独立开关/变量/物品/队员推算生效页来画
 *   (含 Drill_EventSelfSwitch 的 <<出现条件>> 独立开关)。迷雾、标记、事件图标、
 *   打标记在其他地图同样可用(Trigger By Slate 只对当前地图)。所在地图的渲染结果
 *   整场保留，切回来不用重拍；确定键(没拿工具时)回到所在地图。
 * - 世界总览(v0.5)：左上角地球按钮，或地图缩到最小再按 Q/LB。去过的地图按传送事件的
 *   出入口拼在一起(出口在东边缘 → 目标图放东边并让出入口同一行)，门/洞口放在旁边空位；
 *   出口那格看到过但没去过的邻图画成问号。缩略图按 6 像素/格渲染，本次游戏期间缓存。
 *   点地图框或方向键选中后按确定打开；Esc/右键回到刚才的地图。
 *   公共事件、脚本里的传送拿不到，排版不满意就手调：
 *   测试模式(?test / 编辑器测试)下总览列出全部地图、不盖雾，按住 Shift 拖动地图框，
 *   松手写入 data/StandaloneMapWorld.json({"地图编号": [x, y]}，单位格)。
 *   写了坐标的地图固定，其余从它们自动接出去；插件参数「世界总览手调坐标」优先。
 * - GBRO 放大模式退役：启用本插件后，地图场景不再创建 GBRO 的工具栏/文字窗口，
 *   GBRO.EtrianMinimap.maximize()/toggle() 改为打开本界面。
 * - 打开时把当前地图的图块、视差图、事件和玩家离屏分块渲染成贴图；
 *   不读预先导出的图片，地图改了自动跟上。
 * - 事件和玩家用地图场景里精灵的现成样子拍快照(Drill 动画序列、缩放、
 *   偏移等都照原样)。快照在本场景 create→isReady 之间拍：旧 Scene_Map 已停止
 *   但未销毁，游戏世界不会再走。镜头外的精灵(Drill_CoreOfEventFrame 镜头外
 *   不更新、Shiroin_OffscreenSpriteCull 屏幕外摘下)临时绕过这两层优化强制
 *   刷新，等图片载入后再拍。没有地图场景可拍时退回按行走图名绘制。
 * - QJ 子弹、PixelFX、Drill 图层等不是事件精灵的东西不会出现在地图上。
 * - 独立场景：打开期间 Scene_Map 已被引擎销毁，不叠加地图场景的消耗。
 * - 鼠标拖动/方向键平移；滚轮、双指捏合、PageUp(Q)/PageDown(W) 缩放；
 *   确定键回到玩家位置；Esc/右键/右上角 × 关闭。
 * - 不修改任何已有原型方法；离屏 Tilemap 的排序只在本场景自己的实例上改。
 * StandaloneMap.lastStats 记录最近一次渲染的缩放、分块数和耗时。
 */
(() => {
    'use strict';
    const NAME = 'StandaloneMap';
    const VERSION = '0.6.0';
    const params = PluginManager.parameters(NAME);
    const isMobile = () => typeof Utils !== 'undefined' && Utils.isMobileDevice && Utils.isMobileDevice();
    const maxPixels = () => isMobile()
        ? Number(params.maxPixelsMobile) || 4000000
        : Number(params.maxPixelsDesktop) || 12000000;
    const REQUIRED_ARMOR_ID = params.requiredArmorId === undefined || params.requiredArmorId === ''
        ? 100 : Number(params.requiredArmorId) || 0;
    const FOG_PADDING = params.fogPadding === undefined || params.fogPadding === ''
        ? 2 : Math.max(0, Math.min(8, Math.floor(Number(params.fogPadding) || 0)));
    const FOG_COLOR = String(params.fogColor || '#0b0d13');

    const CHUNK_TILES = 20;       // 每块源区域 20×20 格
    const FRAME_BUDGET_MS = 10;   // 每帧渲染预算，超出顺延到下一帧
    const ZOOM_MAX = 2;
    const HEADER_H = 72;
    const FIT_PADDING = 40;
    const PAN_SPEED = 18;
    const FOG_SCALE = 8;          // 迷雾遮罩每格 8px 再模糊，边缘柔和
    const ICON_PX = 34;           // 事件图标在屏幕上的固定大小
    const SLATE_MIN_PX = 22;      // 图片标记缩小时的最小屏幕尺寸
    const ICON_FADE = [0.45, 0.85]; // 缩放 ≤0.45 图标全显，≥0.85 完全淡出
    const LIST_W = 380;           // 地图列表面板宽度
    const LIST_ROW_H = 52;

    let lastStats = null;

    //-------------------------------------------------------------------------
    // 纯计算（可单测）

    // 整图像素超过上限时等比缩小，最大 1。
    function renderScale(pxW, pxH, limit) {
        const area = pxW * pxH;
        if (!(area > 0)) return 1;
        return Math.min(1, Math.sqrt(limit / area));
    }

    // 按离焦点（玩家所在位置）由近到远排列分块，先画玩家附近。
    function planChunks(pxW, pxH, chunkW, chunkH, focusX, focusY) {
        const cols = Math.max(1, Math.ceil(pxW / chunkW));
        const rows = Math.max(1, Math.ceil(pxH / chunkH));
        const list = [];
        for (let cy = 0; cy < rows; cy++) {
            for (let cx = 0; cx < cols; cx++) {
                const x = cx * chunkW, y = cy * chunkH;
                const w = Math.min(chunkW, pxW - x), h = Math.min(chunkH, pxH - y);
                const dx = x + w / 2 - focusX, dy = y + h / 2 - focusY;
                list.push({ x, y, w, h, d: dx * dx + dy * dy });
            }
        }
        list.sort((a, b) => a.d - b.d);
        return list;
    }

    // 与 Sprite_Character 相同的行走图切帧。
    function characterFrame(name, index, direction, pattern, bitmapW, bitmapH) {
        const big = ImageManager.isBigCharacter(name);
        const pw = bitmapW / (big ? 3 : 12);
        const ph = bitmapH / (big ? 4 : 8);
        const bx = big ? 0 : (index % 4) * 3;
        const by = big ? 0 : Math.floor(index / 4) * 4;
        const dir = [2, 4, 6, 8].includes(direction) ? direction : 2;
        const pat = pattern >= 0 && pattern < 3 ? pattern : 1;
        return { x: (bx + pat) * pw, y: (by + (dir - 2) / 2) * ph, w: pw, h: ph };
    }

    // B~E 图块事件的切帧（Sprite_Character.updateTileFrame）。
    function tileFrame(tileId, tw, th) {
        return {
            setNumber: 5 + Math.floor(tileId / 256),
            x: ((Math.floor(tileId / 128) % 2) * 8 + (tileId % 8)) * tw,
            y: (Math.floor((tileId % 256) / 8) % 16) * th,
            w: tw, h: th
        };
    }

    function fitZoom(pxW, pxH, viewW, viewH) {
        return Math.min((viewW - FIT_PADDING * 2) / pxW, (viewH - FIT_PADDING * 2) / pxH);
    }

    // 地图比视口小就居中；比视口大就限制在边缘留 margin 的范围内。
    function clampPan(pan, size, viewStart, viewSize, margin) {
        if (size <= viewSize) return viewStart + (viewSize - size) / 2;
        const min = viewStart + viewSize - size - margin;
        const max = viewStart + margin;
        return Math.max(min, Math.min(max, pan));
    }

    // GBRO 位数组(32 位一组，下标 y*w+x)→ 每格 0/1。尺寸对不上(地图改过尺寸还没进过)按全未探索。
    function unpackBits(bits, w, h) {
        const out = new Uint8Array(w * h);
        if (!bits || bits.w !== w || bits.h !== h || !Array.isArray(bits.rv)) return out;
        for (let i = 0; i < w * h; i++) {
            if ((bits.rv[i >> 5] & (1 << (i & 31))) !== 0) out[i] = 1;
        }
        return out;
    }

    // 已探索的格子向外扩 r 格(圆形)，只用于地图界面显示。
    function dilateMask(mask, w, h, r) {
        if (!(r > 0)) return mask.slice();
        const out = new Uint8Array(w * h);
        const offsets = [];
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                if (dx * dx + dy * dy <= r * r + r) offsets.push(dx, dy);
            }
        }
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (!mask[y * w + x]) continue;
                for (let k = 0; k < offsets.length; k += 2) {
                    const nx = x + offsets[k], ny = y + offsets[k + 1];
                    if (nx >= 0 && ny >= 0 && nx < w && ny < h) out[ny * w + nx] = 1;
                }
            }
        }
        return out;
    }

    // 事件图标随缩放淡入淡出：缩得越小越需要图标，放大后直接看行走图。
    function iconAlpha(zoom) {
        const [full, none] = ICON_FADE;
        if (zoom <= full) return 1;
        if (zoom >= none) return 0;
        return (none - zoom) / (none - full);
    }

    function hexOf(color) {
        const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color || '').trim());
        if (!m) return 0xffffff;
        const s = m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1];
        return parseInt(s, 16);
    }

    function rgbOf(color) {
        const n = hexOf(color);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    // YEP 独立物品：装备的是实例，按 baseItemId 认原型。
    function isArmorOf(item, armorId) {
        return !!item && DataManager.isArmor(item) && (item.id === armorId || item.baseItemId === armorId);
    }

    //-------------------------------------------------------------------------
    // 地图来源：当前地图的实时状态

    function characterInfo(ch, tw, th) {
        if (!ch || ch._erased) return null;
        if (ch.isTransparent && ch.isTransparent()) return null;
        const name = ch.characterName ? ch.characterName() : '';
        const tileId = ch.tileId ? ch.tileId() : 0;
        if (!name && !(tileId > 0)) return null;
        const opacity = ch.opacity ? ch.opacity() : 255;
        if (opacity <= 0) return null;
        const realX = Number.isFinite(ch._realX) ? ch._realX : ch.x;
        const realY = Number.isFinite(ch._realY) ? ch._realY : ch.y;
        const shiftY = ch.shiftY ? ch.shiftY() : 6;
        const jump = ch.jumpHeight ? ch.jumpHeight() : 0;
        return {
            name, tileId,
            index: ch.characterIndex ? ch.characterIndex() : 0,
            direction: ch.direction ? ch.direction() : 2,
            pattern: ch.pattern ? ch.pattern() : 1,
            x: realX * tw + tw / 2,
            y: realY * th + th - shiftY - jump,
            z: ch.screenZ ? ch.screenZ() : 3,
            opacity,
            blendMode: ch.blendMode ? ch.blendMode() : 0
        };
    }

    // 把一个精灵(含子节点)按它当前的样子画进独立贴图。以精灵自身为根渲染
    // (临时父节点=单位矩阵)，得到的包围盒就是它在 tilemap 里的局部坐标。
    function captureSprite(renderer, sprite) {
        const cache = sprite.enableTempParent();
        let bounds;
        try {
            sprite.updateTransform();
            bounds = sprite.getBounds(true).clone();
        } finally {
            sprite.disableTempParent(cache);
        }
        if (!(bounds.width >= 1) || !(bounds.height >= 1)) return null;
        const x = Math.floor(bounds.x), y = Math.floor(bounds.y);
        const w = Math.ceil(bounds.x + bounds.width) - x;
        const h = Math.ceil(bounds.y + bounds.height) - y;
        if (w > 2048 || h > 2048) return null;
        const texture = PIXI.RenderTexture.create({ width: w, height: h });
        renderer.render(sprite, { renderTexture: texture, clear: true, transform: new PIXI.Matrix(1, 0, 0, 1, -x, -y) });
        return { texture, x, y, w, h };
    }

    const alwaysTrue = () => true;

    // 强制刷新一个精灵：镜头外的事件精灵平时被两层优化跳过(Drill_CoreOfEventFrame
    // 镜头外 5.5 格不更新并隐藏；Shiroin_OffscreenSpriteCull 屏幕外摘下不更新)。
    // 只在这个精灵实例上临时盖掉 Drill 的判定，刷新完立即删掉，不动原型。
    function forceSpriteUpdate(sprite) {
        const coef = typeof sprite.drill_COEF_isOptimizationPassed === 'function';
        if (coef) sprite.drill_COEF_isOptimizationPassed = alwaysTrue;
        try {
            sprite.update();
        } catch (e) {
            console.warn(`[${NAME}] 行走图刷新失败`, e);
        } finally {
            if (coef) delete sprite.drill_COEF_isOptimizationPassed;
        }
    }

    function spriteBitmapsReady(sprite) {
        const stack = [sprite];
        while (stack.length) {
            const node = stack.pop();
            const bitmap = node.bitmap;
            if (bitmap && bitmap.isReady && !bitmap.isReady() && !(bitmap.isError && bitmap.isError())) return false;
            if (node.children && node.children.length) stack.push(...node.children);
        }
        return true;
    }

    // 给地图场景里所有行走图精灵拍快照：Drill 动画序列、缩放、偏移等插件对外观的
    // 改动都照原样保留。在新场景 create→isReady 之间进行：此时旧 Scene_Map 已停止
    // 但还没销毁，游戏世界不会再走。镜头外的精灵先强制刷新，等图片载入完再拍。
    const SHOT_WAIT_LIMIT = 90;
    class CharacterShotter {
        constructor(mapScene) {
            const spriteset = mapScene && mapScene._spriteset;
            this.shots = [];
            this.steps = 0;
            this.done = !spriteset || !spriteset._characterSprites;
            this.available = !this.done;
            if (this.done) return;
            this.spriteset = spriteset;
            this.sprites = spriteset._characterSprites.filter(s => s && s._character);
            this.stale = this.sprites.filter(s => !s.visible || !s.parent || s._shiroinCullOnScreen === false);
            this.refresh();
        }
        refresh() {
            if (!this.stale.length) return;
            const cull = window.ShiroinOffscreenCull;
            const cullWas = cull ? cull.enabled : false;
            if (cull) cull.enabled = false;
            try {
                for (const sprite of this.stale) forceSpriteUpdate(sprite);
            } finally {
                if (cull) cull.enabled = cullWas;
            }
        }
        // 每帧调一次；拍完返回 true。
        // 实测镜头外精灵第一次刷新只换上图片、帧尺寸还是 0，第二次才算出帧，
        // 所以每次检查前都再刷一次，图片全部载入后拍之前再补刷一次。
        step() {
            if (this.done) return true;
            this.steps++;
            this.refresh();
            if (this.sprites.every(spriteBitmapsReady) || this.steps >= SHOT_WAIT_LIMIT) {
                this.refresh();
                this.capture();
                this.done = true;
            }
            return this.done;
        }
        capture() {
            const renderer = Graphics.app && Graphics.app.renderer;
            if (!renderer) return;
            const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
            const ox = $gameMap.displayX() * tw, oy = $gameMap.displayY() * th;
            const pxW = $gameMap.width() * tw, pxH = $gameMap.height() * th;
            const wrap = (v, size, loop) => loop ? ((v % size) + size) % size : v;
            for (const sprite of this.sprites) {
                try {
                    if (!sprite.visible || !(sprite.alpha > 0)) continue;
                    const shot = captureSprite(renderer, sprite);
                    if (!shot) continue;
                    const dx = wrap(sprite.x + ox, pxW, $gameMap.isLoopHorizontal()) - sprite.x;
                    const dy = wrap(sprite.y + oy, pxH, $gameMap.isLoopVertical()) - sprite.y;
                    shot.x += dx;
                    shot.y += dy;
                    shot.sortY = sprite.y + dy;
                    shot.z = sprite.z;
                    shot.isPlayer = sprite._character === $gamePlayer;
                    this.shots.push(shot);
                } catch (e) {
                    console.warn(`[${NAME}] 行走图快照失败`, e);
                }
            }
            // 所有精灵刚强制刷新过，顺便给整张图记一份「看到过的样子」(其他地图视图用)
            try {
                recordSeen({ spriteset: this.spriteset, all: true });
            } catch (e) {
                console.warn(`[${NAME}] 记录事件外观失败`, e);
            }
            this.sprites = this.stale = null;
            this.spriteset = null;
        }
        // 场景没拍完就被销毁时释放已拍的贴图。
        dispose() {
            for (const shot of this.shots) if (shot.texture) shot.texture.destroy(true);
            this.shots.length = 0;
            this.sprites = this.stale = null;
            this.done = true;
        }
    }

    //-------------------------------------------------------------------------
    // GBRO_EtrianMinimap 数据：迷雾、标记、事件图标(插件没启用时全部返回空)

    function gbroApi() {
        return typeof GBRO !== 'undefined' && GBRO.EtrianMinimap ? GBRO.EtrianMinimap : null;
    }

    function loadMinimapImage(file) {
        return ImageManager.loadMinimap ? ImageManager.loadMinimap(file) : ImageManager.loadBitmap('img/minimap/', file);
    }

    // 返回每格是否已探索(Uint8Array)；GBRO 没启用返回 null(不盖雾)。
    function explorationMask(mapId, w, h) {
        const api = gbroApi();
        if (!api || typeof api.tileBits !== 'function') return null;
        return unpackBits(api.tileBits(mapId), w, h);
    }

    function collectMarkers(mapId) {
        const api = gbroApi();
        const data = api && $gameMap._minimapData && $gameMap._minimapData[mapId];
        if (!data) return [];
        const out = [];
        const add = (type, o, extra) => {
            if (o && Number.isFinite(o.x) && Number.isFinite(o.y)) {
                out.push(Object.assign({ type, x: o.x, y: o.y, z: Number(o.zIndex) || 0, key: o.key }, extra));
            }
        };
        for (const k in data.fills || {}) {
            const o = data.fills[k];
            if (o) add('fill', o, { color: o.color || api.fillColor || '#a9bffc' });
        }
        for (const k in data.penDraws || {}) {
            const o = data.penDraws[k];
            if (o) add('pen', o, { quadrant: o.quadrant, color: o.color || api.penColor || '#ffffff' });
        }
        for (const k in data.texts || {}) {
            const o = data.texts[k];
            if (o) add('text', o, { image: 'textSlate', text: String(o.text || '') });
        }
        for (const k in data.moves || {}) {
            const o = data.moves[k];
            if (o && o.dir) add('move', o, { image: `move${o.dir}Slate` });
        }
        for (const k in data.customs || {}) {
            const o = data.customs[k];
            if (o && o.slateImg) add('custom', o, { image: o.slateImg });
        }
        out.sort((a, b) => a.z - b.z);
        return out;
    }

    // 和 GBRO 雷达同规则：有 Minimap Icon、isVisibleInMinimap、所在格已探索。
    function collectEventIcons(revealed, w, h, tw, th) {
        const out = [];
        for (const ev of $gameMap.events()) {
            if (!ev || ev._erased || typeof ev.minimapIcon !== 'function') continue;
            const file = ev.minimapIcon();
            if (!file) continue;
            if (typeof ev.isVisibleInMinimap === 'function' && !ev.isVisibleInMinimap()) continue;
            const tx = Math.floor(ev.x), ty = Math.floor(ev.y);
            if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
            if (revealed && !revealed[ty * w + tx]) continue;
            const realX = Number.isFinite(ev._realX) ? ev._realX : ev.x;
            const realY = Number.isFinite(ev._realY) ? ev._realY : ev.y;
            const rotating = typeof ev.isMinimapIconRotating === 'function' && ev.isMinimapIconRotating();
            const rotation = rotating ? ({ 2: Math.PI, 4: -Math.PI / 2, 6: Math.PI / 2 }[ev.direction()] || 0) : 0;
            out.push({ file, x: realX * tw + tw / 2, y: realY * th + th / 2, rotation });
        }
        return out;
    }

    //-------------------------------------------------------------------------
    // 打标记：工具来自 GBRO 的「commands」参数，写入走 GBRO 的 addMinimapData/removeMinimapData，
    // 并照搬 GBRO 工具栏的附加规则(放置/擦除公共事件、Trigger By Slate、擦除开关、lastSlateAdded/Removed)。
    // 公共事件和被触发的事件都只是排队，回到地图后执行。

    const TOOL_KIND = { pen: 'pen', fill: 'fill', text: 'text', eraser: 'eraser',
        moveUp: 'move', moveDown: 'move', moveLeft: 'move', moveRight: 'move' };
    const MOVE_DIR = { moveUp: 'Up', moveDown: 'Down', moveLeft: 'Left', moveRight: 'Right' };
    const SLATE_LISTS = { pen: 'penDraws', fill: 'fills', text: 'texts', move: 'moves', custom: 'customs' };

    function evalFlag(code, fallback) {
        if (code === undefined || code === null || String(code).trim() === '') return fallback;
        try {
            return !!eval(String(code));
        } catch (e) {
            console.warn(`[${NAME}] 标记工具条件出错: ${code}`, e);
            return false;
        }
    }

    // 缩放/自动寻路/提示/退出等「动作」由地图界面自己的操作代替，只保留会写标记的工具和橡皮擦。
    function markerTools() {
        const api = gbroApi();
        if (!api || !Array.isArray(api.commands) || typeof $gameMap.addMinimapData !== 'function') return [];
        const tools = [];
        for (const c of api.commands) {
            if (!c || !c.symbol) continue;
            const kind = TOOL_KIND[c.symbol] || (c.type === 'placeable' && c.slateImg ? 'custom' : null);
            if (!kind) continue;
            if (!evalFlag(c.visibleEval, true)) continue;
            tools.push({
                symbol: c.symbol, kind, dir: MOVE_DIR[c.symbol] || null, slateImg: c.slateImg || '',
                zIndex: Number(c.zIndex) || 1, usable: evalFlag(c.usableEval, true),
                ceOnPlace: Number(c.ceOnPlace) || 0, ceOnErase: Number(c.ceOnErase) || 0,
                icon: `${c.symbol}Icon`
            });
        }
        return tools;
    }

    function reserveCommonEvent(id) {
        if (id > 0 && $dataCommonEvents[id]) $gameTemp.reserveCommonEvent(id);
    }

    // 画线的边按格子边界归一：横线 = (列, 第几条横线)，竖线 = (第几条竖线, 行)。
    function penSegment(o) {
        if (o.quadrant === 'top' || o.quadrant === 'bottom') {
            return { horizontal: true, col: o.x, line: o.y + (o.quadrant === 'bottom' ? 1 : 0) };
        }
        return { horizontal: false, row: o.y, line: o.x + (o.quadrant === 'right' ? 1 : 0) };
    }

    // 点在格子里离哪条边最近；fx/fy 是格内 0~1 的位置。
    function nearestQuadrant(fx, fy) {
        const d = { top: fy, bottom: 1 - fy, left: fx, right: 1 - fx };
        return Object.keys(d).reduce((a, b) => (d[b] < d[a] ? b : a));
    }

    // 橡皮擦目标：点在边附近(0.25 格内)且那条边有画线就擦线；否则擦这格 zIndex 最高的标记；再没有就擦最近的线。
    function eraseTarget(data, x, y, fx, fy) {
        if (!data) return null;
        let bestPen = null;
        for (const key in data.penDraws || {}) {
            const o = data.penDraws[key];
            if (!o) continue;
            const s = penSegment(o);
            let dist = null;
            if (s.horizontal && s.col === x && (s.line === y || s.line === y + 1)) dist = s.line === y ? fy : 1 - fy;
            if (!s.horizontal && s.row === y && (s.line === x || s.line === x + 1)) dist = s.line === x ? fx : 1 - fx;
            if (dist !== null && (!bestPen || dist < bestPen.dist)) bestPen = { type: 'pen', key, slate: o, dist };
        }
        if (bestPen && bestPen.dist <= 0.25) return bestPen;
        let best = null;
        for (const type of ['fill', 'text', 'move', 'custom']) {
            const list = data[SLATE_LISTS[type]] || {};
            for (const key in list) {
                const o = list[key];
                if (!o || o.x !== x || o.y !== y) continue;
                const z = Number(o.zIndex) || 0;
                if (!best || z >= best.z) best = { type, key, slate: o, z };
            }
        }
        return best || bestPen;
    }

    function placeMarker(mapId, tool, x, y, extra = {}) {
        const api = gbroApi();
        const opt = { zIndex: tool.zIndex, onAddCe: tool.ceOnPlace, onEraseCe: tool.ceOnErase };
        let type = tool.kind, key = null;
        if (type === 'pen') {
            key = $gameMap.addMinimapData('pen', x, y, Object.assign(opt, { quadrant: extra.quadrant, color: api.penColor }), mapId);
        } else if (type === 'fill') {
            key = $gameMap.addMinimapData('fill', x, y, Object.assign(opt, { color: api.fillColor }), mapId);
        } else if (type === 'text') {
            key = $gameMap.addMinimapData('text', x, y, Object.assign(opt, { text: String(extra.text || '') }), mapId);
        } else if (type === 'move') {
            key = $gameMap.addMinimapData('move', x, y, Object.assign(opt, { dir: tool.dir }), mapId);
        } else if (type === 'custom') {
            key = $gameMap.addMinimapData('custom', x, y,
                Object.assign(opt, { slateImg: tool.slateImg, symbol: tool.symbol }), mapId);
        }
        if (!key) return false;
        const data = $gameMap.getMinimapData(mapId);
        const slate = data && data[SLATE_LISTS[type]] && data[SLATE_LISTS[type]][key];
        if (slate) $gameTemp.lastSlateAdded = JSON.parse(JSON.stringify(slate));
        if (type !== 'pen' && mapId === $gameMap.mapId()) {   // Trigger By Slate 只对当前地图的事件
            const wanted = `slate_${type === 'custom' ? tool.symbol : type}`;
            for (const ev of $gameMap.eventsXy(x, y)) {
                if (ev && ev._trigger === wanted) ev.start();
            }
        }
        reserveCommonEvent(tool.ceOnPlace);
        return true;
    }

    // 返回 'erased' / 'locked'(擦除开关没开) / 'empty'
    function eraseMarker(mapId, x, y, fx, fy) {
        const target = eraseTarget($gameMap.getMinimapData(mapId), x, y, fx, fy);
        if (!target) return 'empty';
        const sw = Number(target.slate.eraseSwitch) || 0;
        if (sw > 0 && !$gameSwitches.value(sw)) return 'locked';
        const removed = JSON.parse(JSON.stringify(target.slate));
        if (!$gameMap.removeMinimapData(target.type, target.key, mapId)) return 'empty';
        $gameTemp.lastSlateRemoved = removed;
        reserveCommonEvent(Number(removed.onEraseCe) || 0);
        return 'erased';
    }

    function textSlateAtTile(mapId, x, y) {
        const data = $gameMap.getMinimapData(mapId);
        for (const key in (data && data.texts) || {}) {
            const o = data.texts[key];
            if (o && o.x === x && o.y === y) return o;
        }
        return null;
    }

    //-------------------------------------------------------------------------
    // 去过的其他地图：没有活的事件精灵可拍，按地图数据 + 当前游戏状态推算每个事件的生效页来画。
    // 运行时脚本生成的事件、只靠 Drill 动画序列显示(行走图名为空)的事件只在当前地图看得到。

    // 地图名：systemFeatureText.minimapName(官方四语言)；没登记的回退 "MAP 编号"(同 Shiroin_AnsuzMessage)。
    function mapDisplayName(mapId) {
        const raw = window.systemFeatureText && window.systemFeatureText.minimapName &&
            window.systemFeatureText.minimapName[String(mapId)];
        const text = Array.isArray(raw) ? raw.join('') : raw;
        return text != null && String(text).trim() ? String(text) : `MAP ${mapId}`;
    }

    // 有探索记录(任一格已揭示)或打过标记才算「去过」——没装初号机时路过的地图不列出来。
    function hasExploration(data) {
        if (!data) return false;
        if (Array.isArray(data.rv) && data.rv.some(v => v !== 0)) return true;
        return Object.keys(SLATE_LISTS).some(type => {
            const list = data[SLATE_LISTS[type]];
            return list && Object.keys(list).some(k => list[k]);
        });
    }

    // [{ id, name }]，按编辑器地图树顺序；同名的加序号区分；当前地图一定在列表里。
    function visitedMapList(currentMapId) {
        const all = ($gameMap && $gameMap._minimapData) || {};
        const ids = Object.keys(all).map(Number)
            .filter(id => id > 0 && $dataMapInfos[id] && (id === currentMapId || hasExploration(all[id])));
        if (!ids.includes(currentMapId) && $dataMapInfos[currentMapId]) ids.push(currentMapId);
        ids.sort((a, b) => ($dataMapInfos[a].order || 0) - ($dataMapInfos[b].order || 0));
        const names = ids.map(mapDisplayName);
        const total = {}, seen = {};
        for (const n of names) total[n] = (total[n] || 0) + 1;
        return ids.map((id, i) => {
            const n = names[i];
            seen[n] = (seen[n] || 0) + 1;
            return { id, name: total[n] > 1 ? `${n} ${seen[n]}` : n };
        });
    }

    // 地图 JSON 本会话内缓存最近几张，来回切换不重复读盘。
    const mapJsonCache = new Map();
    function loadMapJson(mapId) {
        if (mapJsonCache.has(mapId)) return Promise.resolve(mapJsonCache.get(mapId));
        return new Promise((resolve, reject) => {
            const url = `data/Map${String(mapId).padStart(3, '0')}.json`;
            const xhr = new XMLHttpRequest();
            xhr.open('GET', url);
            xhr.overrideMimeType('application/json');
            xhr.onload = () => {
                if (xhr.status >= 400) { reject(new Error(`${url} ${xhr.status}`)); return; }
                try {
                    const map = JSON.parse(xhr.responseText);
                    DataManager.extractMetadata(map);
                    mapJsonCache.set(mapId, map);
                    while (mapJsonCache.size > 4) mapJsonCache.delete(mapJsonCache.keys().next().value);
                    resolve(map);
                } catch (e) {
                    reject(e);
                }
            };
            xhr.onerror = () => reject(new Error(url));
            xhr.send();
        });
    }

    const DRILL_SELF_SWITCH_CONDITION = /<<出现条件>>\s*:\s*独立开关\s*:\s*(\w+)\s*:\s*为(ON|OFF)/;

    // 引擎 Game_Event.meetsConditions 的同款判断 + Drill_EventSelfSwitch 的 <<出现条件>> 独立开关。
    function pageMeetsConditions(mapId, eventId, page) {
        const c = page.conditions || {};
        if (c.switch1Valid && !$gameSwitches.value(c.switch1Id)) return false;
        if (c.switch2Valid && !$gameSwitches.value(c.switch2Id)) return false;
        if (c.variableValid && $gameVariables.value(c.variableId) < c.variableValue) return false;
        if (c.selfSwitchValid && !$gameSelfSwitches.value([mapId, eventId, c.selfSwitchCh])) return false;
        if (c.itemValid && !$gameParty.hasItem($dataItems[c.itemId])) return false;
        if (c.actorValid && !$gameParty.members().includes($gameActors.actor(c.actorId))) return false;
        for (const cmd of page.list || []) {
            if (cmd.code !== 108 && cmd.code !== 408) continue;
            const m = DRILL_SELF_SWITCH_CONDITION.exec(String(cmd.parameters[0]));
            if (m && $gameSelfSwitches.value([mapId, eventId, m[1]]) !== (m[2] === 'ON')) return false;
        }
        return true;
    }

    function activeDataPage(mapId, ev) {
        for (let i = ev.pages.length - 1; i >= 0; i--) {
            if (pageMeetsConditions(mapId, ev.id, ev.pages[i])) return ev.pages[i];
        }
        return null;
    }

    function pageComments(page) {
        return (page.list || []).filter(c => c.code === 108 || c.code === 408).map(c => String(c.parameters[0]));
    }

    function dataEventCharacters(mapId, map, tw, th) {
        const out = [];
        for (const ev of map.events || []) {
            if (!ev) continue;
            const page = activeDataPage(mapId, ev);
            const img = page && page.image;
            if (!img) continue;
            const name = img.characterName || '', tileId = img.tileId || 0;
            if (!name && !(tileId > 0)) continue;
            const object = tileId > 0 || ImageManager.isObjectCharacter(name);
            out.push({
                name, tileId, index: img.characterIndex || 0, direction: img.direction || 2, pattern: img.pattern,
                x: ev.x * tw + tw / 2, y: ev.y * th + th - (object ? 0 : 6),
                z: (page.priorityType || 0) * 2 + 1, opacity: 255, blendMode: 0
            });
        }
        return out;
    }

    // GBRO 事件图标(数据版)：生效页的「Minimap Icon:文件名」注释，所在格已揭示才显示。
    function dataEventIcons(mapId, map, revealed, tw, th) {
        const api = gbroApi();
        if (!api) return [];
        const out = [];
        for (const ev of map.events || []) {
            if (!ev) continue;
            const page = activeDataPage(mapId, ev);
            if (!page) continue;
            const comments = pageComments(page);
            const line = comments.find(c => c.includes('Minimap Icon'));
            const file = line && line.split(':')[1] ? line.split(':')[1].trim() : '';
            if (!file) continue;
            if (ev.x < 0 || ev.y < 0 || ev.x >= map.width || ev.y >= map.height) continue;
            if (revealed && !revealed[ev.y * map.width + ev.x]) continue;
            const rotating = !!api.autoRotate && !comments.some(c => c.includes('No Minimap Icon Rotation'));
            const dir = page.image ? page.image.direction : 2;
            out.push({ file, x: ev.x * tw + tw / 2, y: ev.y * th + th / 2,
                rotation: rotating ? ({ 2: Math.PI, 4: -Math.PI / 2, 6: Math.PI / 2 }[dir] || 0) : 0 });
        }
        return out;
    }

    // 已探索格子的重心，打开其他地图时镜头先对准这里。
    function exploredFocus(revealed, w, h, tw, th) {
        let sx = 0, sy = 0, n = 0;
        if (revealed) {
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    if (revealed[y * w + x]) { sx += x; sy += y; n++; }
                }
            }
        }
        return n ? { x: (sx / n + 0.5) * tw, y: (sy / n + 0.5) * th } : { x: w * tw / 2, y: h * th / 2 };
    }

    // 有「看到过的样子」的事件按记录画，其余按数据推算；图标同理(记录里的图标也要所在格已揭示)。
    function otherMapSource(mapId, map) {
        const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
        const tileset = $dataTilesets[map.tilesetId];
        const revealed = explorationMask(mapId, map.width, map.height);
        const seen = seenRecords(mapId);
        const seenIds = new Set(Object.keys(seen));
        const dataEvents = Object.assign({}, map, { events: (map.events || []).filter(ev => ev && !seenIds.has(String(ev.id))) });
        const seenIcons = [];
        for (const key in seen) {
            const o = seen[key];
            if (!o.icon || o.tx < 0 || o.ty < 0 || o.tx >= map.width || o.ty >= map.height) continue;
            if (revealed && !revealed[o.ty * map.width + o.tx]) continue;
            seenIcons.push({ file: o.icon, x: o.tx * tw + tw / 2, y: o.ty * th + th / 2, rotation: 0 });
        }
        return {
            mapId, live: false,
            name: mapDisplayName(mapId),
            width: map.width, height: map.height, tileWidth: tw, tileHeight: th,
            data: map.data,
            tilesetNames: tileset ? tileset.tilesetNames : [],
            flags: tileset ? tileset.flags : [],
            parallaxName: map.parallaxName || '',
            characters: dataEventCharacters(mapId, dataEvents, tw, th),
            seen: Object.values(seen),
            shots: [],
            player: null,
            focus: exploredFocus(revealed, map.width, map.height, tw, th),
            fog: revealed ? dilateMask(revealed, map.width, map.height, FOG_PADDING) : null,
            markers: collectMarkers(mapId),
            icons: dataEventIcons(mapId, dataEvents, revealed, tw, th).concat(seenIcons)
        };
    }

    //-------------------------------------------------------------------------
    // 世界总览：按「传送事件」的出入口把去过的地图拼在一起。
    // 出口在地图东边缘 → 目标图放在东边，并让出口那一行和入口那一行对齐(南北同理)；
    // 不在边缘的传送(门、洞口)放在旁边空着的一侧。重叠就沿该方向继续往外推。
    // 写在插件参数「世界总览手调坐标」里的地图固定在那个位置，其余从它们接出去。

    const WORLD_GAP = 6;                 // 相邻地图之间留 6 格
    const STUB_W = 10, STUB_H = 8;       // 没去过的邻图(问号)的大小
    const OPPOSITE = { E: 'W', W: 'E', N: 'S', S: 'N' };

    function exitDirection(w, h, x, y) {
        if (x <= 1) return 'W';
        if (x >= w - 2) return 'E';
        if (y <= 1) return 'N';
        if (y >= h - 2) return 'S';
        return 'door';
    }

    // 地图里所有「直接指定」的场所移动(公共事件/脚本里的传送拿不到，可用手调坐标补)。
    function extractTransfers(mapId, map) {
        const out = [];
        for (const ev of map.events || []) {
            if (!ev) continue;
            const seen = new Set();
            for (const page of ev.pages || []) {
                for (const cmd of page.list || []) {
                    if (cmd.code !== 201 || cmd.parameters[0] !== 0) continue;
                    const to = cmd.parameters[1];
                    if (to === mapId || seen.has(to)) continue;
                    seen.add(to);
                    out.push({ from: mapId, to, fx: ev.x, fy: ev.y, tx: cmd.parameters[2], ty: cmd.parameters[3],
                        dir: exitDirection(map.width, map.height, ev.x, ev.y) });
                }
            }
        }
        return out;
    }

    function parseWorldLayout(text) {
        const out = {};
        for (const line of String(text || '').split(/\r?\n/)) {
            const m = /^\s*(\d+)\s*[:：]\s*(-?\d+(?:\.\d+)?)\s*[,，]\s*(-?\d+(?:\.\d+)?)/.exec(line);
            if (m) out[Number(m[1])] = { x: Number(m[2]), y: Number(m[3]) };
        }
        return out;
    }

    // nodes: [{ id, w, h, order }]；edges: extractTransfers 的结果；返回 { id: { x, y } }(格，左上角)。
    function layoutWorld(nodes, edges, overrides = {}) {
        const byId = new Map(nodes.map(n => [n.id, n]));
        const rel = new Map();   // id → [{ other, dir, ax, ay, bx, by, rank }]
        const addRel = (a, b, r) => {
            if (!rel.has(a)) rel.set(a, []);
            rel.get(a).push(Object.assign({ other: b }, r));
        };
        for (const e of edges) {
            if (!byId.has(e.from) || !byId.has(e.to)) continue;
            const edgeExit = e.dir !== 'door';
            addRel(e.from, e.to, { dir: e.dir, ax: e.fx, ay: e.fy, bx: e.tx, by: e.ty, rank: edgeExit ? 0 : 2 });
            addRel(e.to, e.from, { dir: edgeExit ? OPPOSITE[e.dir] : 'door', ax: e.tx, ay: e.ty, bx: e.fx, by: e.fy, rank: edgeExit ? 1 : 2 });
        }
        for (const list of rel.values()) list.sort((p, q) => p.rank - q.rank);
        const pos = {};
        const placed = [];
        const overlaps = (id, x, y) => {
            const n = byId.get(id), m = WORLD_GAP / 2;
            return placed.some(o => {
                const on = byId.get(o), p = pos[o];
                return x < p.x + on.w + m && x + n.w + m > p.x && y < p.y + on.h + m && y + n.h + m > p.y;
            });
        };
        const put = (id, x, y) => { pos[id] = { x: Math.round(x), y: Math.round(y) }; placed.push(id); };
        const tryDir = (a, b, r, dir) => {
            const A = byId.get(a), B = byId.get(b), p = pos[a];
            const door = r.dir === 'door';
            let x, y, sx = 0, sy = 0;
            if (dir === 'E') { x = p.x + A.w + WORLD_GAP; y = door ? p.y + r.ay - B.h / 2 : p.y + r.ay - r.by; sx = 1; }
            if (dir === 'W') { x = p.x - B.w - WORLD_GAP; y = door ? p.y + r.ay - B.h / 2 : p.y + r.ay - r.by; sx = -1; }
            if (dir === 'S') { y = p.y + A.h + WORLD_GAP; x = door ? p.x + r.ax - B.w / 2 : p.x + r.ax - r.bx; sy = 1; }
            if (dir === 'N') { y = p.y - B.h - WORLD_GAP; x = door ? p.x + r.ax - B.w / 2 : p.x + r.ax - r.bx; sy = -1; }
            for (let step = 0; step < 60; step++) {
                if (!overlaps(b, x, y)) return { x, y, step };
                x += sx * WORLD_GAP; y += sy * WORLD_GAP;
            }
            return null;
        };
        const placeFrom = (a, b, r) => {
            const dirs = r.dir === 'door' ? ['E', 'S', 'W', 'N'] : [r.dir];
            let best = null;
            for (const d of dirs) {
                const c = tryDir(a, b, r, d);
                if (c && (!best || c.step < best.step)) best = c;
                if (best && best.step === 0) break;
            }
            if (!best) {   // 四周都挤满：放到整体最右边
                const right = Math.max(...placed.map(o => pos[o].x + byId.get(o).w));
                best = { x: right + WORLD_GAP, y: pos[a].y };
            }
            put(b, best.x, best.y);
        };
        const bfs = start => {
            const queue = [start];
            while (queue.length) {
                const a = queue.shift();
                for (const r of rel.get(a) || []) {
                    if (pos[r.other]) continue;
                    placeFrom(a, r.other, r);
                    queue.push(r.other);
                }
            }
        };
        const ordered = nodes.slice().sort((p, q) => (p.order || 0) - (q.order || 0) || p.id - q.id);
        // 先放手调坐标的地图，再从它们向外接
        for (const n of ordered) if (overrides[n.id]) put(n.id, overrides[n.id].x, overrides[n.id].y);
        for (const n of ordered) if (overrides[n.id]) bfs(n.id);
        // 不连通的几组依次排在右边
        for (const n of ordered) {
            if (pos[n.id]) continue;
            if (placed.length) {
                const right = Math.max(...placed.map(o => pos[o].x + byId.get(o).w));
                const top = Math.min(...placed.map(o => pos[o].y));
                put(n.id, right + WORLD_GAP * 3, top);
            } else {
                put(n.id, 0, 0);
            }
            bfs(n.id);
        }
        return pos;
    }

    const WORLD_FILE = 'data/StandaloneMapWorld.json';
    const THUMB_SCALE = 0.125;           // 总览缩略图 6 像素/格
    const WORLD_ZOOM_MAX = 12;           // 总览最多放大到 12 像素/格
    const thumbCache = new Map();        // mapId → 渲染好的缩略图 job(本次游戏期间保留，约 12MB 封顶)

    function isTestPlay() {
        return typeof Utils !== 'undefined' && Utils.isOptionValid && Utils.isOptionValid('test');
    }

    function loadJson(url) {
        return new Promise(resolve => {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', url);
            xhr.overrideMimeType('application/json');
            xhr.onload = () => {
                if (xhr.status >= 400) { resolve(null); return; }
                try { resolve(JSON.parse(xhr.responseText)); } catch (e) { resolve(null); }
            };
            xhr.onerror = () => resolve(null);
            xhr.send();
        });
    }

    // 手调坐标：data/StandaloneMapWorld.json({ "18": [x, y] })，插件参数里的同名条目优先。
    async function worldOverrides() {
        const file = await loadJson(WORLD_FILE);
        const out = {};
        for (const k in file || {}) {
            const v = file[k];
            if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) out[Number(k)] = { x: v[0], y: v[1] };
        }
        return Object.assign(out, parseWorldLayout(params.worldLayout ? JSON.parse(params.worldLayout) : ''));
    }

    // 测试模式下在总览里拖动后写回 data/StandaloneMapWorld.json(只有 NW.js 能写文件)。
    function saveWorldLayout(nodes) {
        if (!isTestPlay() || typeof require !== 'function') return false;
        try {
            const fs = require('fs'), path = require('path');
            const file = path.join(path.dirname(process.mainModule.filename), WORLD_FILE);
            const out = {};
            for (const n of nodes.filter(n => !n.stub).sort((a, b) => a.id - b.id)) out[n.id] = [n.x, n.y];
            fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
            return true;
        } catch (e) {
            console.warn(`[${NAME}] 保存世界总览坐标失败`, e);
            return false;
        }
    }

    // 总览的数据：去过的地图 + 它们之间的连接 + 「看到过出口但没去过」的邻图(问号)。
    // 测试模式列出全部地图、不盖雾，方便排版。
    async function buildWorldModel(liveMapId) {
        const showAll = isTestPlay();
        const ids = showAll
            ? $dataMapInfos.filter(Boolean).map(i => i.id)
            : visitedMapList(liveMapId).map(e => e.id);
        const maps = {};
        await Promise.all(ids.map(async id => {
            const map = mapJsonCache.get(id) || await loadJson(`data/Map${String(id).padStart(3, '0')}.json`);
            if (map) maps[id] = map;
        }));
        const real = ids.filter(id => maps[id]);
        const masks = {};
        for (const id of real) masks[id] = showAll ? null : explorationMask(id, maps[id].width, maps[id].height);
        const nodes = real.map(id => ({ id, w: maps[id].width, h: maps[id].height, order: ($dataMapInfos[id] || {}).order || 0,
            name: mapDisplayName(id), map: maps[id], mask: masks[id] }));
        const edges = real.flatMap(id => extractTransfers(id, maps[id]));
        // 没去过的邻图：出口那格看到过才画问号
        const stubIds = new Set();
        const stubEdges = [];
        for (const e of edges) {
            if (maps[e.to] || !$dataMapInfos[e.to]) continue;
            const m = masks[e.from], w = maps[e.from].width;
            if (m && !m[e.fy * w + e.fx]) continue;
            stubIds.add(e.to);
            stubEdges.push(Object.assign({}, e, { tx: STUB_W / 2, ty: STUB_H / 2 }));
        }
        for (const id of stubIds) nodes.push({ id, w: STUB_W, h: STUB_H, order: ($dataMapInfos[id] || {}).order || 0, stub: true });
        const allEdges = edges.filter(e => maps[e.to]).concat(stubEdges);
        const pos = layoutWorld(nodes, allEdges, await worldOverrides());
        for (const n of nodes) Object.assign(n, pos[n.id]);
        return { nodes, edges: allEdges, showAll };
    }

    // 每对地图只连一条线：优先边缘出口，其次门。
    function worldLinks(model) {
        const byId = new Map(model.nodes.map(n => [n.id, n]));
        const best = new Map();
        for (const e of model.edges) {
            const a = byId.get(e.from), b = byId.get(e.to);
            if (!a || !b) continue;
            const key = Math.min(a.id, b.id) + '|' + Math.max(a.id, b.id);
            const rank = e.dir === 'door' ? 1 : 0;
            if (best.has(key) && best.get(key).rank <= rank) continue;
            best.set(key, { rank, ax: a.x + e.fx + 0.5, ay: a.y + e.fy + 0.5, bx: b.x + e.tx + 0.5, by: b.y + e.ty + 0.5, a: a.id, b: b.id, e });
        }
        return [...best.values()];
    }

    // 缓存的缩略图图层万一被销毁(例如场景异常结束)就丢弃重画。
    function usableThumb(id) {
        const job = thumbCache.get(id);
        if (job && job.layer && !job.layer.destroyed) return job;
        thumbCache.delete(id);
        return null;
    }

    function thumbSource(id, map) {
        const tileset = $dataTilesets[map.tilesetId];
        return { mapId: id, live: false, name: '', width: map.width, height: map.height, tileWidth: 48, tileHeight: 48,
            data: map.data, tilesetNames: tileset ? tileset.tilesetNames : [], flags: tileset ? tileset.flags : [],
            parallaxName: map.parallaxName || '', characters: [], shots: [], player: null, focus: null };
    }

    //-------------------------------------------------------------------------
    // 看到过的事件外观：其他地图没有活精灵，运行时生成的事件、Drill 动画序列事件按数据画不出来。
    // 在地图场景里记下事件精灵的样子(图片路径 + 切帧 + 锚点 + 缩放 + 位置)，存进存档
    // ($gameSystem._standaloneMapSeen[mapId])，其他地图按记录画，没记录的仍按数据推算。
    //   · 打开地图界面时：所有精灵已强制刷新，整张图拍一份完整记录(覆盖旧的)；
    //   · 装着初号机时：雷达监听器每 60 帧记一次屏幕上的事件；镜头里原来有记录、这次
    //     没看到的说明已经不在了，删掉。效果是「最后一次看到时的样子」。
    // 存储格式：{ u: [图片路径], n: [图标名], r: { 事件编号: [路径序号, 切帧x, y, w, h, 世界x, y,
    //   z, 缩放x, y, 锚点x, y, 不透明度, 混合, 旋转, 图标序号, 格x, 格y] } }，每条约 60 字节。

    const SEEN_KEY = '_standaloneMapSeen';

    function seenStore() {
        if (!$gameSystem[SEEN_KEY] || typeof $gameSystem[SEEN_KEY] !== 'object') $gameSystem[SEEN_KEY] = {};
        return $gameSystem[SEEN_KEY];
    }

    const r1 = v => Math.round(v * 10) / 10;
    const r3 = v => Math.round(v * 1000) / 1000;

    function packSeen(records) {
        const u = [], n = [], r = {};
        const index = (list, v) => { let i = list.indexOf(v); if (i < 0) { i = list.length; list.push(v); } return i; };
        for (const key in records) {
            const o = records[key];
            r[key] = [index(u, o.url), o.fx, o.fy, o.fw, o.fh, r1(o.x), r1(o.y), o.z, r3(o.sx), r3(o.sy),
                r3(o.ax), r3(o.ay), r3(o.alpha), o.blend, r3(o.rot), o.icon ? index(n, o.icon) : -1, o.tx, o.ty];
        }
        return { u, n, r };
    }

    function unpackSeen(entry) {
        const out = {};
        if (!entry || !entry.r) return out;
        for (const key in entry.r) {
            const a = entry.r[key];
            if (!Array.isArray(a) || !entry.u || !entry.u[a[0]]) continue;
            out[key] = { url: entry.u[a[0]], fx: a[1], fy: a[2], fw: a[3], fh: a[4], x: a[5], y: a[6], z: a[7],
                sx: a[8], sy: a[9], ax: a[10], ay: a[11], alpha: a[12], blend: a[13], rot: a[14],
                icon: a[15] >= 0 && entry.n ? entry.n[a[15]] : null, tx: a[16], ty: a[17] };
        }
        return out;
    }

    // 站在草丛里的精灵主切帧宽度为 0，图像由上下半身两个子精灵画：按子精灵把宽度补回来。
    function spriteFrame(sprite) {
        const f = sprite._frame;
        if (!f) return null;
        let w = f.width;
        if (!(w > 0) && sprite._upperBody && sprite._upperBody._frame) w = sprite._upperBody._frame.width;
        return w > 0 && f.height > 0 ? { x: f.x, y: f.y, w, h: f.height } : null;
    }

    // 只记有图片文件的(Drill 运行时生成的图标图没有路径，记了也画不出来)。
    function spriteSeenRecord(sprite, ox, oy) {
        const ch = sprite._character, bmp = sprite.bitmap;
        const url = bmp && bmp.url;
        if (!url || !bmp.isReady()) return null;
        const f = spriteFrame(sprite);
        if (!f) return null;
        const icon = typeof ch.minimapIcon === 'function' ? ch.minimapIcon() : null;
        return { url, fx: f.x, fy: f.y, fw: f.w, fh: f.h, x: sprite.x + ox, y: sprite.y + oy, z: sprite.z,
            sx: sprite.scale.x, sy: sprite.scale.y, ax: sprite.anchor.x, ay: sprite.anchor.y,
            alpha: sprite.alpha, blend: sprite.blendMode || 0, rot: sprite.rotation || 0,
            icon: icon || null, tx: Math.floor(ch.x), ty: Math.floor(ch.y) };
    }

    // 镜头里旧记录这次没看到 → 删除；镜头外的保留。view 是世界像素矩形(四周各内缩一格防误删)。
    function mergeSeen(old, fresh, view) {
        const out = Object.assign({}, old, fresh);
        if (view) {
            for (const key in old) {
                if (fresh[key]) continue;
                const o = old[key];
                if (o.x >= view.x && o.x <= view.x + view.w && o.y >= view.y && o.y <= view.y + view.h) delete out[key];
            }
        }
        return out;
    }

    // options.spriteset：指定精灵组(打开地图界面时用旧地图场景的)；options.all：整张图完整记录。
    function recordSeen(options = {}) {
        if (!$gameSystem || !$gameMap || !($gameMap.mapId() > 0)) return 0;
        let spriteset = options.spriteset;
        if (!spriteset) {
            const scene = SceneManager._scene;
            if (!(scene instanceof Scene_Map) || SceneManager.isSceneChanging()) return 0;
            spriteset = scene._spriteset;
        }
        if (!spriteset || !spriteset._characterSprites) return 0;
        const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
        const ox = $gameMap.displayX() * tw, oy = $gameMap.displayY() * th;
        const fresh = {};
        for (const sprite of spriteset._characterSprites) {
            const ch = sprite && sprite._character;
            if (!(ch instanceof Game_Event) || ch._erased) continue;
            if (!sprite.visible || !(sprite.alpha > 0)) continue;
            if (!options.all && (!sprite.parent || sprite._shiroinCullOnScreen === false)) continue;
            const rec = spriteSeenRecord(sprite, ox, oy);
            if (rec) fresh[String(ch.eventId())] = rec;
        }
        const store = seenStore(), mapId = $gameMap.mapId();
        let view = null;
        if (!options.all) {
            const tilemap = spriteset._tilemap;
            const scale = (tilemap && tilemap.worldTransform && tilemap.worldTransform.a) || 1;
            view = { x: ox + tw, y: oy + th, w: Graphics.width / scale - tw * 2, h: Graphics.height / scale - th * 2 };
        }
        const merged = options.all ? fresh : mergeSeen(unpackSeen(store[mapId]), fresh, view);
        store[mapId] = packSeen(merged);
        return Object.keys(fresh).length;
    }

    function seenRecords(mapId) {
        const store = $gameSystem && $gameSystem[SEEN_KEY];
        return unpackSeen(store && store[mapId]);
    }

    // useShots=true 时行走图稍后由 CharacterShotter 填进 source.shots。
    function currentMapSource(useShots) {
        const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
        const tileset = $gameMap.tileset();
        const characters = [];
        if (!useShots) {
            // 没有地图场景可拍(直接 push 进来)时，按行走图数据画，插件外观改动不生效。
            const add = ch => { const info = characterInfo(ch, tw, th); if (info) characters.push(info); };
            for (const event of $gameMap.events()) add(event);
            const followers = $gamePlayer.followers();
            if (followers && followers.visibleFollowers) for (const f of followers.visibleFollowers()) add(f);
            add($gamePlayer);
        }
        const playerInfo = characterInfo($gamePlayer, tw, th);
        const playerX = (Number.isFinite($gamePlayer._realX) ? $gamePlayer._realX : $gamePlayer.x) * tw + tw / 2;
        const playerFeet = playerInfo ? playerInfo.y
            : (Number.isFinite($gamePlayer._realY) ? $gamePlayer._realY : $gamePlayer.y) * th + th - 6;
        const playerHead = playerFeet - characterHeight(playerInfo, th);
        const mapId = $gameMap.mapId(), w = $gameMap.width(), h = $gameMap.height();
        const revealed = explorationMask(mapId, w, h);
        return {
            fog: revealed ? dilateMask(revealed, w, h, FOG_PADDING) : null,
            markers: collectMarkers(mapId),
            icons: collectEventIcons(revealed, w, h, tw, th),
            mapId: $gameMap.mapId(),
            live: true,
            name: mapDisplayName($gameMap.mapId()),
            width: $gameMap.width(), height: $gameMap.height(),
            tileWidth: tw, tileHeight: th,
            data: $dataMap.data,
            tilesetNames: tileset ? tileset.tilesetNames : [],
            flags: tileset ? tileset.flags : [],
            parallaxName: $gameMap.parallaxName ? $gameMap.parallaxName() : '',
            characters,
            shots: [],
            player: { x: playerX, y: playerFeet - th / 2, headY: playerHead },
            get focus() { return this.player; }
        };
    }

    // 行走图单帧高度；图片还没载入时按一格算。
    function characterHeight(info, th) {
        if (!info || info.tileId > 0 || !info.name) return th;
        const bitmap = ImageManager.loadCharacter(info.name);
        if (!bitmap.isReady() || !bitmap.height) return th;
        return bitmap.height / (ImageManager.isBigCharacter(info.name) ? 4 : 8);
    }

    //-------------------------------------------------------------------------
    // 离屏渲染：一张地图拆成若干块，逐块画进 RenderTexture

    class MapRenderJob {
        // options.scale：指定渲染缩放(总览缩略图用)；options.quiet：不记 lastStats。
        constructor(source, options = {}) {
            this.source = source;
            this.quiet = !!options.quiet;
            const tw = source.tileWidth, th = source.tileHeight;
            this.pxW = source.width * tw;
            this.pxH = source.height * th;
            this.scale = options.scale > 0 ? Math.min(1, options.scale) : renderScale(this.pxW, this.pxH, maxPixels());
            this.chunkW = CHUNK_TILES * tw;
            this.chunkH = CHUNK_TILES * th;
            const focus = source.focus || source.player || { x: this.pxW / 2, y: this.pxH / 2 };
            this.queue = planChunks(this.pxW, this.pxH, this.chunkW, this.chunkH, focus.x, focus.y);
            this.total = this.queue.length;
            this.layer = new PIXI.Container();
            this.textures = [];
            this.cpuMs = 0;
            this.frames = 0;
            this.startedAt = 0;
            this.done = false;
            this.tilesetBitmaps = source.tilesetNames.map(n => ImageManager.loadTileset(n || ''));
            this.parallaxBitmap = source.parallaxName ? ImageManager.loadParallax(source.parallaxName) : null;
            this.characterBitmaps = new Map();
            for (const info of source.characters) {
                if (info.name && !this.characterBitmaps.has(info.name)) {
                    this.characterBitmaps.set(info.name, ImageManager.loadCharacter(info.name));
                }
            }
            this.seenBitmaps = new Map();
            for (const o of source.seen || []) {
                if (!this.seenBitmaps.has(o.url)) this.seenBitmaps.set(o.url, ImageManager.loadBitmapFromUrl(o.url));
            }
        }
        bitmaps() {
            return [...this.tilesetBitmaps, this.parallaxBitmap, ...this.characterBitmaps.values(), ...this.seenBitmaps.values()]
                .filter(Boolean);
        }
        isReady() {
            const list = this.bitmaps();
            if (!list.every(b => b.isReady() || (b.isError && b.isError()))) return false;
            // 其他地图按数据推算的事件页可能指向缺失的图片：从图片缓存里移除，
            // 免得回到地图时 ImageManager.isReady 因为这张坏图弹出读取错误。
            for (const b of list) {
                if (b.isError && b.isError() && ImageManager._cache && b._url) delete ImageManager._cache[b._url];
            }
            return true;
        }
        progress() {
            return this.total ? 1 - this.queue.length / this.total : 1;
        }
        buildStage() {
            const s = this.source, tw = s.tileWidth, th = s.tileHeight;
            this.stage = new PIXI.Container();
            if (this.parallaxBitmap && this.parallaxBitmap.isReady()) {
                this.parallax = new TilingSprite(this.parallaxBitmap);
                this.stage.addChild(this.parallax);
            }
            const tilemap = new Tilemap();
            tilemap.tileWidth = tw;
            tilemap.tileHeight = th;
            tilemap.setData(s.width, s.height, s.data);
            tilemap.horizontalWrap = false;
            tilemap.verticalWrap = false;
            tilemap.flags = s.flags;
            tilemap.animationCount = 0;
            tilemap.animationFrame = 0;
            tilemap.setBitmaps(this.tilesetBitmaps);
            // 只改本实例：按引擎原版规则 z → 脚底 y → 先后顺序排序（Drill_COEF 的全局覆写不比 y）。
            tilemap._sortChildren = function() {
                const key = sp => (sp._smSortY !== undefined ? sp._smSortY : sp.y);
                this.children.sort((a, b) => (a.z - b.z) || (key(a) - key(b)) || ((a._smOrder || 0) - (b._smOrder || 0)));
            };
            this.stage.addChild(tilemap);
            this.tilemap = tilemap;
            this.characterSprites = [];
            const addSprite = sprite => {
                sprite._smOrder = this.characterSprites.length;
                tilemap.addChild(sprite);
                this.characterSprites.push(sprite);
            };
            for (const shot of s.shots) {
                const sprite = new PIXI.Sprite(shot.texture);
                sprite.z = shot.z;
                sprite._smWorldX = shot.x;
                sprite._smWorldY = shot.y;
                sprite._smFeetOffset = shot.sortY - shot.y;
                addSprite(sprite);
            }
            for (const info of s.characters) {
                const sprite = this.makeCharacterSprite(info);
                if (sprite) addSprite(sprite);
            }
            for (const o of s.seen || []) {
                const bitmap = this.seenBitmaps.get(o.url);
                if (!bitmap || !bitmap.isReady() || !bitmap.width) continue;
                const sprite = new Sprite(bitmap);
                sprite.setFrame(o.fx, o.fy, o.fw, o.fh);
                sprite.anchor.set(o.ax, o.ay);
                sprite.scale.set(o.sx, o.sy);
                sprite.rotation = o.rot || 0;
                sprite.alpha = o.alpha;
                sprite.blendMode = o.blend || 0;
                sprite.z = o.z;
                sprite._smWorldX = o.x;
                sprite._smWorldY = o.y;
                sprite._smFeetOffset = 0;   // 锚点在脚底：位置就是排序用的脚底 y
                addSprite(sprite);
            }
            if (this.scale < 1) {
                this.scratch = PIXI.RenderTexture.create({
                    width: this.chunkW, height: this.chunkH, scaleMode: PIXI.SCALE_MODES.LINEAR
                });
                this.scratchSprite = new PIXI.Sprite(new PIXI.Texture(this.scratch.baseTexture,
                    new PIXI.Rectangle(0, 0, this.chunkW, this.chunkH)));
            }
        }
        makeCharacterSprite(info) {
            const s = this.source;
            let sprite;
            if (info.tileId > 0) {
                const f = tileFrame(info.tileId, s.tileWidth, s.tileHeight);
                const bitmap = this.tilesetBitmaps[f.setNumber];
                if (!bitmap || !bitmap.isReady()) return null;
                sprite = new Sprite(bitmap);
                sprite.setFrame(f.x, f.y, f.w, f.h);
            } else {
                const bitmap = this.characterBitmaps.get(info.name);
                if (!bitmap || !bitmap.isReady() || !bitmap.width) return null;
                const f = characterFrame(info.name, info.index, info.direction, info.pattern, bitmap.width, bitmap.height);
                sprite = new Sprite(bitmap);
                sprite.setFrame(f.x, f.y, f.w, f.h);
            }
            sprite.anchor.set(0.5, 1);
            sprite.z = info.z;
            sprite.opacity = info.opacity;
            sprite.blendMode = info.blendMode;
            sprite._smWorldX = Math.round(info.x);
            sprite._smWorldY = Math.round(info.y);
            return sprite;
        }
        // 每帧在预算内画若干块；返回本帧是否画过。
        step() {
            if (this.done) return false;
            if (!this.stage) {
                if (!this.isReady()) return false;
                this.buildStage();
                this.startedAt = performance.now();
            }
            const begin = performance.now();
            let drew = false;
            while (this.queue.length) {
                this.renderChunk(this.queue.shift());
                drew = true;
                if (performance.now() - begin >= FRAME_BUDGET_MS) break;
            }
            this.cpuMs += performance.now() - begin;
            this.frames++;
            if (!this.queue.length) this.finish();
            return drew;
        }
        renderChunk(chunk) {
            const renderer = Graphics.app.renderer;
            const { x, y, w, h } = chunk;
            const tilemap = this.tilemap;
            tilemap.origin.set(x, y);
            tilemap.width = w;
            tilemap.height = h;
            tilemap.refresh();
            if (this.parallax) {
                this.parallax.move(0, 0, w, h);
                this.parallax.origin.set(x, y);
            }
            for (const sprite of this.characterSprites) {
                sprite.x = sprite._smWorldX - x;
                sprite.y = sprite._smWorldY - y;
                sprite._smSortY = sprite.y + (sprite._smFeetOffset || 0);
            }
            const sw = Math.max(1, Math.round(w * this.scale));
            const sh = Math.max(1, Math.round(h * this.scale));
            const texture = PIXI.RenderTexture.create({ width: sw, height: sh });
            if (this.scale >= 1) {
                renderer.render(this.stage, { renderTexture: texture, clear: true });
            } else {
                renderer.render(this.stage, { renderTexture: this.scratch, clear: true });
                const frame = this.scratchSprite.texture.frame;
                frame.width = w;
                frame.height = h;
                this.scratchSprite.texture.updateUvs();
                this.scratchSprite.scale.set(sw / w, sh / h);
                renderer.render(this.scratchSprite, { renderTexture: texture, clear: true });
            }
            const sprite = new PIXI.Sprite(texture);
            sprite.position.set(x, y);
            sprite.scale.set(w / sw, h / sh);
            this.layer.addChild(sprite);
            this.textures.push(texture);
        }
        finish() {
            this.done = true;
            const wallMs = performance.now() - this.startedAt;
            if (this.quiet) { this.releaseStage(); return; }
            lastStats = {
                mapId: this.source.mapId,
                mapPx: [this.pxW, this.pxH],
                scale: Number(this.scale.toFixed(3)),
                chunks: this.total,
                characters: this.characterSprites ? this.characterSprites.length : 0,
                cpuMs: Number(this.cpuMs.toFixed(1)),
                wallMs: Number(wallMs.toFixed(1)),
                frames: this.frames,
                mobile: isMobile()
            };
            this.releaseStage();
        }
        releaseStage() {
            if (this.characterSprites) {
                for (const sprite of this.characterSprites) {
                    if (sprite.parent) sprite.parent.removeChild(sprite);
                    sprite.destroy();
                }
                this.characterSprites = null;
            }
            // 行走图快照烘焙进分块后就没用了，和舞台一起释放。
            for (const shot of this.source.shots) {
                if (shot.texture) shot.texture.destroy(true);
                shot.texture = null;
            }
            if (this.stage) {
                this.stage.destroy({ children: true });
                this.stage = null;
                this.tilemap = null;
                this.parallax = null;
            }
            if (this.scratchSprite) {
                this.scratchSprite.destroy({ texture: true });
                this.scratchSprite = null;
            }
            if (this.scratch) {
                this.scratch.destroy(true);
                this.scratch = null;
            }
        }
        // 放大(屏幕像素 ≥ 贴图像素)用最近邻保持像素清晰，缩小用线性过滤减少闪烁。
        setMagnified(magnified) {
            if (this._magnified === magnified) return;
            this._magnified = magnified;
            const mode = magnified ? PIXI.SCALE_MODES.NEAREST : PIXI.SCALE_MODES.LINEAR;
            for (const texture of this.textures) texture.baseTexture.setStyle(mode);
        }
        destroy() {
            this.releaseStage();
            for (const texture of this.textures) texture.destroy(true);
            this.textures.length = 0;
            this.layer.destroy({ children: true });
            this.queue.length = 0;
        }
    }

    //-------------------------------------------------------------------------
    // 场景

    class Scene_StandaloneMap extends Scene_Base {
        initialize() {
            super.initialize();
            this._closing = false;
            this._ownedBitmaps = [];
            this._drag = null;
            this._touchState = null;
            this._touchTap = null;
            this._listeners = null;
        }
        useParticleSystem() { return false; }
        create() {
            super.create();
            const previous = SceneManager._previousScene;
            this._shotter = new CharacterShotter(previous instanceof Scene_Map ? previous : null);
            this._source = currentMapSource(this._shotter.available);
            this._job = new MapRenderJob(this._source);
            this._liveSource = this._source;   // 玩家所在地图：渲染结果整场保留
            this._liveJob = this._job;
            this._loadingMapId = 0;
            this.createBackground();
            this.createView();
            this.createHeader();
            this.createPalette();
            this.createMapList();
            this.createWorldUi();
            // 预载各工具的标记图，放下时立刻显示
            for (const tool of this._tools) {
                const image = tool.kind === 'text' ? 'textSlate' : tool.kind === 'move' ? `move${tool.dir}Slate` : tool.slateImg;
                if (image) loadMinimapImage(image);
            }
        }
        makeBitmap(width, height) {
            const bitmap = new Bitmap(width, height);
            this._ownedBitmaps.push(bitmap);
            return bitmap;
        }
        createBackground() {
            this._backgroundSprite = new Sprite(SceneManager.backgroundBitmap());
            this._backgroundBlur = new PIXI.filters.BlurFilter(6);
            this._backgroundSprite.filters = [this._backgroundBlur];
            this.addChild(this._backgroundSprite);
            const shade = new Sprite(this.makeBitmap(Graphics.width, Graphics.height));
            shade.bitmap.fillAll('rgba(8,9,14,0.78)');
            this.addChild(shade);
        }
        createView() {
            this._view = new PIXI.Container();
            // 每张地图自己的底纸、渲染分块、迷雾放在 _mapRoot，切换地图时整组换掉
            this._mapRoot = new PIXI.Container();
            this._view.addChild(this._mapRoot);
            this._markerLayer = new PIXI.Container();
            this._view.addChild(this._markerLayer);
            this._previewGraphics = new PIXI.Graphics();
            this._view.addChild(this._previewGraphics);
            this.addChild(this._view);
            // 屏幕空间图层：事件图标、图片标记(大小不随地图缩放到看不见)
            this._overlay = new PIXI.Container();
            this._iconLayer = new PIXI.Container();
            this._slateLayer = new PIXI.Container();
            this._overlay.addChild(this._iconLayer);
            this._overlay.addChild(this._slateLayer);
            this.addChild(this._overlay);
            this._iconSprites = [];
            this._slateSprites = [];
            this._previewIcon = new Sprite();
            this._previewIcon.anchor.set(0.5);
            this._previewIcon.alpha = 0.65;
            this._previewIcon.visible = false;
            this._overlay.addChild(this._previewIcon);
            this._crosshair = new PIXI.Graphics();
            this._crosshair.lineStyle(3, 0x1a1408, 0.8);
            this._crosshair.moveTo(-14, 0).lineTo(14, 0).moveTo(0, -14).lineTo(0, 14);
            this._crosshair.lineStyle(1.5, 0xffe27a, 1);
            this._crosshair.moveTo(-13, 0).lineTo(13, 0).moveTo(0, -13).lineTo(0, 13);
            this._crosshair.visible = false;
            this.addChild(this._crosshair);
            // 玩家标记：头顶向下的箭头，屏幕上大小固定，不挡住行走图。
            this._marker = new PIXI.Graphics();
            this._marker.lineStyle(3, 0x1a1408, 0.9);
            this._marker.beginFill(0xffe27a, 1);
            this._marker.drawPolygon([-13, -22, 13, -22, 0, 0]);
            this._marker.endFill();
            this.addChild(this._marker);
            this._bubble = new Sprite();
            this._bubble.visible = false;
            this.addChild(this._bubble);
            this.attachMap(this._source, this._job);
        }
        // 换上一张地图：底纸 + 渲染分块 + 迷雾 + 标记 + 图标，并重置镜头。
        attachMap(source, job) {
            this._source = source;
            this._job = job;
            const paper = new PIXI.Graphics();
            paper.beginFill(0x000000, 0.45);
            paper.drawRect(0, 0, job.pxW, job.pxH);
            paper.endFill();
            this._mapRoot.addChild(paper);
            this._mapRoot.addChild(job.layer);
            this.createFog();
            this.createWorldMarkers();
            this.createIcons();
            this.createImageSlates();
            this._marker.visible = !!source.player;
            this._job._magnified = undefined;
            this.refreshHeaderName();
            this.resetView();
        }
        // 卸下当前地图的显示层；keepJob 为真时保留渲染好的分块(当前所在地图要留着，切回来不用重拍)。
        detachMap(keepJob) {
            this.setBubbleTarget(null);
            this._tappedText = null;
            for (const child of this._mapRoot.removeChildren()) {
                if (child !== this._job.layer) child.destroy();
            }
            if (this._fogBitmap) { this._fogBitmap.destroy(); this._fogBitmap = null; }
            this._fogSprite = null;
            if (this._markerGraphics) { this._markerGraphics.destroy(); this._markerGraphics = null; }
            for (const sp of this._slateSprites) sp.destroy();
            for (const sp of this._iconSprites) sp.destroy();
            this._slateLayer.removeChildren();
            this._iconLayer.removeChildren();
            this._slateSprites = [];
            this._iconSprites = [];
            this._previewGraphics.clear();
            if (!keepJob) this._job.destroy();
        }
        // 迷雾：每格 1 像素的遮罩放大 FOG_SCALE 倍再模糊，外围多垫一圈雾防止地图边缘被模糊透出。
        createFog() {
            const s = this._source, mask = s.fog;
            if (!mask) return;
            const w = s.width, h = s.height, S = FOG_SCALE;
            const small = document.createElement('canvas');
            small.width = w + 2;
            small.height = h + 2;
            const sctx = small.getContext('2d');
            const image = sctx.createImageData(w + 2, h + 2);
            const [r, g, b] = rgbOf(FOG_COLOR);
            for (let y = 0; y < h + 2; y++) {
                for (let x = 0; x < w + 2; x++) {
                    const open = x >= 1 && y >= 1 && x <= w && y <= h && mask[(y - 1) * w + (x - 1)];
                    const o = (y * (w + 2) + x) * 4;
                    image.data[o] = r;
                    image.data[o + 1] = g;
                    image.data[o + 2] = b;
                    image.data[o + 3] = open ? 0 : 255;
                }
            }
            sctx.putImageData(image, 0, 0);
            const bitmap = new Bitmap(w * S, h * S);   // 随地图切换销毁(detachMap)
            this._fogBitmap = bitmap;
            const ctx = bitmap.context;
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.filter = `blur(${S * 0.75}px)`;
            ctx.drawImage(small, -S, -S, (w + 2) * S, (h + 2) * S);
            ctx.restore();
            bitmap.smooth = true;
            bitmap.baseTexture.update();
            const sprite = new Sprite(bitmap);
            sprite.scale.set(s.tileWidth / S, s.tileHeight / S);
            this._mapRoot.addChild(sprite);
            this._fogSprite = sprite;
        }
        // 填色和画线按地图格子画(随缩放)，在迷雾之上：玩家自己打的标记不该被雾盖住。
        createWorldMarkers() {
            const s = this._source, tw = s.tileWidth, th = s.tileHeight;
            const g = new PIXI.Graphics();
            for (const m of s.markers) {
                if (m.type === 'fill') {
                    const color = hexOf(m.color);
                    g.lineStyle(3, color, 0.95);
                    g.beginFill(color, 0.42);
                    g.drawRect(m.x * tw + 1.5, m.y * th + 1.5, tw - 3, th - 3);
                    g.endFill();
                } else if (m.type === 'pen') {
                    const t = Math.max(4, tw * 0.15);
                    g.lineStyle(0);
                    g.beginFill(hexOf(m.color), 1);
                    if (m.quadrant === 'top' || m.quadrant === 'bottom') {
                        const y = (m.y + (m.quadrant === 'bottom' ? 1 : 0)) * th;
                        g.drawRect(m.x * tw - t / 2, y - t / 2, tw + t, t);
                    } else if (m.quadrant === 'left' || m.quadrant === 'right') {
                        const x = (m.x + (m.quadrant === 'right' ? 1 : 0)) * tw;
                        g.drawRect(x - t / 2, m.y * th - t / 2, t, th + t);
                    }
                    g.endFill();
                }
            }
            this._markerLayer.addChild(g);
            this._markerGraphics = g;
        }
        createIcons() {
            this._iconSprites = this._source.icons.map(icon => {
                const sprite = new Sprite(loadMinimapImage(icon.file));
                sprite.anchor.set(0.5);
                sprite.rotation = icon.rotation;
                sprite._smWorldX = icon.x;
                sprite._smWorldY = icon.y;
                this._iconLayer.addChild(sprite);
                return sprite;
            });
        }
        createImageSlates() {
            const s = this._source, tw = s.tileWidth, th = s.tileHeight;
            this._slateSprites = [];
            for (const m of s.markers) {
                if (!m.image) continue;
                const sprite = new Sprite(loadMinimapImage(m.image));
                sprite.anchor.set(0.5);
                sprite._smMarker = m;
                sprite._smWorldX = (m.x + 0.5) * tw;
                sprite._smWorldY = (m.y + 0.5) * th;
                this._slateLayer.addChild(sprite);
                this._slateSprites.push(sprite);
            }
        }
        // 标记增删后整层重建(标记数量少，重建比增量维护简单可靠)。
        refreshMarkers() {
            this._source.markers = collectMarkers(this._source.mapId);
            if (this._markerGraphics) {
                this._markerLayer.removeChild(this._markerGraphics);
                this._markerGraphics.destroy();
                this._markerGraphics = null;
            }
            for (const sp of this._slateSprites) {
                this._slateLayer.removeChild(sp);
                sp.destroy();
            }
            this._slateSprites = [];
            this._tappedText = null;
            this.setBubbleTarget(null);
            this.createWorldMarkers();
            this.createImageSlates();
        }

        //---------------------------------------------------------------------
        // 打标记：右侧工具栏 + 点地图格子

        createPalette() {
            this._tools = markerTools();
            this._toolIndex = -1;
            this._paletteHover = -1;
            this._inputMode = 'mouse';
            if (!this._tools.length) return;
            const cell = 64, pad = 8;
            const maxRows = Math.max(1, Math.floor((Graphics.height - HEADER_H - 40 - pad * 2) / cell));
            const cols = Math.ceil(this._tools.length / maxRows);
            const rows = Math.ceil(this._tools.length / cols);
            const w = cols * cell + pad * 2, h = rows * cell + pad * 2;
            const x0 = Graphics.width - w - 20, y0 = HEADER_H + 12;
            this._palette = new PIXI.Container();
            this._palette.position.set(x0, y0);
            const bg = new PIXI.Graphics();
            bg.lineStyle(1, 0xf2f2e9, 0.18);
            bg.beginFill(0x0a0c12, 0.74);
            bg.drawRoundedRect(0, 0, w, h, 10);
            bg.endFill();
            this._palette.addChild(bg);
            this._paletteHighlight = new PIXI.Graphics();
            this._palette.addChild(this._paletteHighlight);
            this._paletteCells = this._tools.map((tool, i) => {
                const cx = pad + (i % cols) * cell, cy = pad + Math.floor(i / cols) * cell;
                const icon = new Sprite(loadMinimapImage(tool.icon));
                icon.anchor.set(0.5);
                icon.position.set(cx + cell / 2, cy + cell / 2);
                icon.alpha = tool.usable ? 1 : 0.35;
                this._palette.addChild(icon);
                return { icon, rect: new Rectangle(x0 + cx, y0 + cy, cell, cell), local: new Rectangle(cx, cy, cell, cell) };
            });
            this._paletteRect = new Rectangle(x0, y0, w, h);
            this.addChild(this._palette);
        }
        currentTool() {
            return this._toolIndex >= 0 ? this._tools[this._toolIndex] : null;
        }
        paletteIndexAt(x, y) {
            if (!this._paletteRect || !this._paletteRect.contains(x, y)) return -1;
            return this._paletteCells.findIndex(c => c.rect.contains(x, y));
        }
        isOverUi(x, y) {
            return y < HEADER_H || (this._paletteRect && this._paletteRect.contains(x, y)) ||
                this._closeRect.contains(x, y) || (this._listOpen && this._listRect.contains(x, y)) ||
                (this._worldButtonRect && this._worldButtonRect.contains(x, y)) ||
                (this._listButtonRect && this._listButtonRect.contains(x, y));
        }
        selectTool(index) {
            this._toolIndex = index;
            this._tappedText = null;
        }
        toggleTool(index) {
            const tool = this._tools[index];
            if (!tool) return;
            if (!tool.usable) { SoundManager.playBuzzer(); return; }
            this.selectTool(this._toolIndex === index ? -1 : index);
            SoundManager.playCursor();
        }
        cycleTool() {
            if (!this._tools || !this._tools.length) return;
            const n = this._tools.length;
            for (let step = 1; step <= n; step++) {
                const i = (this._toolIndex + step + n) % n;
                if (this._tools[i].usable) { this.selectTool(i); SoundManager.playCursor(); return; }
            }
        }
        tileAtScreen(sx, sy) {
            const s = this._source, tw = s.tileWidth, th = s.tileHeight;
            const wx = (sx - this._view.x) / this._zoom, wy = (sy - this._view.y) / this._zoom;
            const x = Math.floor(wx / tw), y = Math.floor(wy / th);
            if (x < 0 || y < 0 || x >= s.width || y >= s.height) return null;
            return { x, y, fx: wx / tw - x, fy: wy / th - y };
        }
        viewCenter() {
            const v = this.viewRect();
            return { x: v.x + v.width / 2, y: v.y + v.height / 2 };
        }
        applyToolAt(sx, sy) {
            const tool = this.currentTool();
            const t = tool && this.tileAtScreen(sx, sy);
            if (!t) { SoundManager.playBuzzer(); return; }
            if (!tool.usable) { SoundManager.playBuzzer(); return; }
            if (tool.kind === 'eraser') {
                const result = eraseMarker(this._source.mapId, t.x, t.y, t.fx, t.fy);
                if (result === 'erased') { SoundManager.playOk(); this.refreshMarkers(); }
                else SoundManager.playBuzzer();
                return;
            }
            if (tool.kind === 'text') {
                this.openTextInput(tool, t.x, t.y);
                return;
            }
            const placed = placeMarker(this._source.mapId, tool, t.x, t.y, { quadrant: nearestQuadrant(t.fx, t.fy) });
            if (placed) { SoundManager.playOk(); this.refreshMarkers(); }
            else SoundManager.playBuzzer();
        }
        // 文字标记用网页输入框，中文/日文输入法和手机软键盘都能用。Enter 确定、Esc 取消、点别处也算确定。
        openTextInput(tool, x, y) {
            this.closeTextInput(false);
            const existing = textSlateAtTile(this._source.mapId, x, y);
            const api = gbroApi();
            const canvas = Graphics._canvas || document.querySelector('canvas');
            const r = canvas.getBoundingClientRect();
            const k = r.width / Graphics.width;
            const input = document.createElement('input');
            input.type = 'text';
            input.maxLength = (api && api.tdMaxChars) || 50;
            input.value = existing ? String(existing.text || '') : '';
            Object.assign(input.style, {
                position: 'fixed', left: `${r.left + r.width * 0.2}px`, top: `${r.top + r.height * 0.44}px`,
                width: `${r.width * 0.6}px`, height: `${60 * k}px`, padding: `0 ${16 * k}px`,
                boxSizing: 'border-box', fontSize: `${28 * k}px`, fontFamily: $gameSystem.mainFontFace(),
                color: '#f2f2e9', background: 'rgba(14,16,24,0.96)', border: '1px solid rgba(242,242,233,0.6)',
                borderRadius: `${8 * k}px`, outline: 'none', zIndex: 1000
            });
            const editing = { input, tool, x, y, mapId: this._source.mapId };
            const stop = e => e.stopPropagation();
            input.addEventListener('keydown', e => {
                e.stopPropagation();
                if (e.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') { e.preventDefault(); this.closeTextInput(true); }
                else if (e.key === 'Escape') { e.preventDefault(); this.closeTextInput(false); }
            });
            input.addEventListener('keyup', stop);
            for (const type of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel']) input.addEventListener(type, stop);
            input.addEventListener('blur', () => this.closeTextInput(true));
            document.body.appendChild(input);
            this._textEditing = editing;
            input.focus();
        }
        closeTextInput(commit) {
            const editing = this._textEditing;
            if (!editing) return;
            this._textEditing = null;
            const text = editing.input.value.trim();
            if (editing.input.parentNode) editing.input.parentNode.removeChild(editing.input);
            Input.clear();
            TouchInput.clear();
            if (!commit || this._closing) return;
            if (!text) { SoundManager.playCancel(); return; }
            if (editing.mapId === this._source.mapId && placeMarker(editing.mapId, editing.tool, editing.x, editing.y, { text })) {
                SoundManager.playOk();
                this.refreshMarkers();
            }
        }
        updatePalette() {
            const g = this._paletteHighlight;
            if (!g) return;
            g.clear();
            const drawCell = (i, fill, alpha, line) => {
                const c = this._paletteCells[i];
                if (!c) return;
                if (line) g.lineStyle(2, line, 1); else g.lineStyle(0);
                g.beginFill(fill, alpha);
                g.drawRoundedRect(c.local.x + 3, c.local.y + 3, c.local.width - 6, c.local.height - 6, 8);
                g.endFill();
            };
            if (this._paletteHover >= 0 && this._paletteHover !== this._toolIndex) drawCell(this._paletteHover, 0xffffff, 0.08);
            if (this._toolIndex >= 0) drawCell(this._toolIndex, 0xffe27a, 0.2, 0xffe27a);
            for (const c of this._paletteCells) {
                const bw = c.icon.bitmap && c.icon.bitmap.width;
                if (bw) c.icon.scale.set(44 / bw);
            }
        }
        // 目标格子预览：鼠标指着的格子；键盘/手柄时是屏幕中心的准星。触屏不预览(点下去就放)。
        updateToolPreview() {
            const g = this._previewGraphics;
            g.clear();
            this._previewIcon.visible = false;
            this._crosshair.visible = false;
            const tool = this.currentTool();
            if (!tool || this._inputMode === 'touch') return;
            let sx = TouchInput.x, sy = TouchInput.y;
            if (this._inputMode === 'keys') {
                const c = this.viewCenter();
                sx = c.x; sy = c.y;
                this._crosshair.visible = true;
                this._crosshair.position.set(sx, sy);
            } else if (this.isOverUi(sx, sy)) {
                return;
            }
            const t = this.tileAtScreen(sx, sy);
            if (!t) return;
            const s = this._source, tw = s.tileWidth, th = s.tileHeight, z = this._zoom;
            const x = t.x * tw, y = t.y * th;
            if (tool.kind === 'pen') {
                const q = nearestQuadrant(t.fx, t.fy), w = Math.max(4, tw * 0.15);
                g.beginFill(hexOf(gbroApi().penColor), 0.85);
                if (q === 'top' || q === 'bottom') g.drawRect(x - w / 2, y + (q === 'bottom' ? th : 0) - w / 2, tw + w, w);
                else g.drawRect(x + (q === 'right' ? tw : 0) - w / 2, y - w / 2, w, th + w);
                g.endFill();
                return;
            }
            if (tool.kind === 'eraser') {
                g.lineStyle(3 / z, 0xff6b6b, 1);
                g.drawRect(x, y, tw, th);
                g.moveTo(x + tw * 0.25, y + th * 0.25).lineTo(x + tw * 0.75, y + th * 0.75);
                g.moveTo(x + tw * 0.75, y + th * 0.25).lineTo(x + tw * 0.25, y + th * 0.75);
                return;
            }
            if (tool.kind === 'fill') {
                g.lineStyle(2 / z, 0xffffff, 0.9);
                g.beginFill(hexOf(gbroApi().fillColor), 0.4);
                g.drawRect(x, y, tw, th);
                g.endFill();
                return;
            }
            g.lineStyle(2 / z, 0xffffff, 0.9);
            g.drawRect(x, y, tw, th);
            const image = tool.kind === 'text' ? 'textSlate' : tool.kind === 'move' ? `move${tool.dir}Slate` : tool.slateImg;
            if (this._previewIconName !== image) {
                this._previewIconName = image;
                this._previewIcon.bitmap = loadMinimapImage(image);
            }
            const bw = this._previewIcon.bitmap && this._previewIcon.bitmap.width;
            if (bw) {
                this._previewIcon.visible = true;
                this._previewIcon.scale.set(Math.max(tw * z, SLATE_MIN_PX) / bw);
                this._previewIcon.position.set(this._view.x + (x + tw / 2) * z, this._view.y + (y + th / 2) * z);
            }
        }
        textSlateAt(x, y) {
            for (let i = this._slateSprites.length - 1; i >= 0; i--) {
                const sp = this._slateSprites[i];
                if (sp._smMarker.type !== 'text' || !sp._smMarker.text) continue;
                const half = sp._smHalf || SLATE_MIN_PX / 2;
                if (Math.abs(x - sp.x) <= half && Math.abs(y - sp.y) <= half) return sp;
            }
            return null;
        }
        // 文字标记的内容气泡：鼠标悬停或轻点时显示。
        setBubbleTarget(sprite) {
            if (this._bubbleFor === sprite) return;
            this._bubbleFor = sprite;
            if (this._bubbleBitmap) {
                this._bubble.bitmap = null;
                this._bubbleBitmap.destroy();
                this._bubbleBitmap = null;
            }
            this._bubble.visible = !!sprite;
            if (!sprite) return;
            const text = sprite._smMarker.text;
            const fontSize = 24, padX = 16, h = 44;
            const probe = new Bitmap(1, 1);
            probe.fontFace = $gameSystem.mainFontFace();
            probe.fontSize = fontSize;
            const w = Math.min(640, Math.ceil(probe.measureTextWidth(text)) + padX * 2);
            probe.destroy();
            const bitmap = new Bitmap(w, h);
            bitmap.fillRect(0, 0, w, h, 'rgba(14,16,24,0.92)');
            bitmap.strokeRect(0.5, 0.5, w - 1, h - 1, 'rgba(242,242,233,0.55)');
            bitmap.fontFace = $gameSystem.mainFontFace();
            bitmap.fontSize = fontSize;
            bitmap.outlineWidth = 0;
            bitmap.textColor = '#f2f2e9';
            bitmap.drawText(text, padX, 0, w - padX * 2, h, 'center');
            this._bubbleBitmap = bitmap;
            this._bubble.bitmap = bitmap;
        }
        updateBubble() {
            const sp = this._bubbleFor;
            if (!sp || !this._bubbleBitmap) return;
            const b = this._bubbleBitmap;
            const x = Math.round(sp.x - b.width / 2);
            const y = Math.round(sp.y - (sp._smHalf || SLATE_MIN_PX / 2) - b.height - 6);
            this._bubble.x = Math.max(8, Math.min(Graphics.width - b.width - 8, x));
            this._bubble.y = Math.max(HEADER_H, y);
        }
        createHeader() {
            const W = Graphics.width;
            const header = new Sprite(this.makeBitmap(W, HEADER_H));
            header.bitmap.gradientFillRect(0, 0, W, HEADER_H, 'rgba(0,0,0,0.80)', 'rgba(0,0,0,0)', true);
            this.addChild(header);
            this._titleSprite = new Sprite(this.makeBitmap(W - 240, 56));
            this._titleSprite.move(120, 8);
            this.addChild(this._titleSprite);
            this.refreshHeaderName();
            this._progress = new PIXI.Graphics();
            this.addChild(this._progress);
            const close = this.makeBitmap(64, 64);
            const c = close.context;
            c.strokeStyle = '#f2f2e9';
            c.lineWidth = 5;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(20, 20); c.lineTo(44, 44);
            c.moveTo(44, 20); c.lineTo(20, 44);
            c.stroke();
            close.baseTexture.update();
            this._closeButton = new Sprite(close);
            this._closeButton.move(W - 84, 4);
            this._closeButton.opacity = 190;
            this._closeRect = new Rectangle(W - 84, 4, 64, 64);
            this.addChild(this._closeButton);
        }
        refreshHeaderName() {
            const sprite = this._titleSprite;
            if (!sprite) return;
            const b = sprite.bitmap;
            b.clear();
            b.fontFace = $gameSystem.mainFontFace();
            b.fontSize = 30;
            b.outlineWidth = 4;
            b.textColor = '#f2f2e9';
            let text = this._source.name || '';
            if (this._mode === 'world') {
                const n = this._worldHover || this._worldSel;
                text = n ? (n.stub ? '?' : n.name) : '';
            }
            b.drawText(text, 0, 4, b.width, 44, 'center');
        }

        //---------------------------------------------------------------------
        // 去过的地图列表：左上角按钮开关，左侧面板；Tab 键也能开关，面板打开时上下键选、确定键切换。

        createMapList() {
            this._mapList = visitedMapList(this._liveSource.mapId);
            this._listOpen = false;
            this._listScroll = 0;
            this._listCursor = -1;
            this._listHover = -1;
            if (this._mapList.length < 2) return;   // 只有当前一张图时不显示列表按钮
            const button = this.makeBitmap(64, 64);
            const c = button.context;
            c.strokeStyle = '#f2f2e9';
            c.lineWidth = 4;
            c.lineCap = 'round';
            c.beginPath();
            for (const y of [22, 32, 42]) { c.moveTo(18, y); c.lineTo(46, y); }
            c.stroke();
            button.baseTexture.update();
            this._listButton = new Sprite(button);
            this._listButton.move(20, 4);
            this._listButton.opacity = 190;
            this._listButtonRect = new Rectangle(20, 4, 64, 64);
            this.addChild(this._listButton);
            const rows = Math.max(3, Math.floor((Graphics.height - HEADER_H - 40) / LIST_ROW_H));
            this._listRows = Math.min(rows, this._mapList.length);
            const w = LIST_W, h = this._listRows * LIST_ROW_H + 16;
            this._listRect = new Rectangle(20, HEADER_H + 12, w, h);
            this._listPanel = new Sprite(this.makeBitmap(w, h));
            this._listPanel.move(this._listRect.x, this._listRect.y);
            this._listPanel.visible = false;
            this.addChild(this._listPanel);
            this._listSignature = '';
        }
        setListOpen(open) {
            if (!this._listPanel) return;
            this._listOpen = open;
            this._listPanel.visible = open;
            if (open) {
                const i = this._mapList.findIndex(m => m.id === this._source.mapId);
                this._listCursor = Math.max(0, i);
                this.scrollListTo(this._listCursor);
            }
        }
        scrollListTo(index) {
            const max = Math.max(0, this._mapList.length - this._listRows);
            if (index < this._listScroll) this._listScroll = index;
            if (index >= this._listScroll + this._listRows) this._listScroll = index - this._listRows + 1;
            this._listScroll = Math.max(0, Math.min(max, this._listScroll));
        }
        listIndexAt(x, y) {
            if (!this._listOpen || !this._listRect.contains(x, y)) return -1;
            const row = Math.floor((y - this._listRect.y - 8) / LIST_ROW_H);
            const i = this._listScroll + row;
            return row >= 0 && row < this._listRows && i < this._mapList.length ? i : -1;
        }
        // 只在内容变化时重画(滚动、悬停、光标、当前查看的地图、读取中)。
        updateMapList() {
            if (!this._listPanel) return;
            this._listButton.opacity = this._listOpen || this._listButtonRect.contains(TouchInput.x, TouchInput.y) ? 255 : 190;
            if (!this._listOpen) return;
            const sig = [this._listScroll, this._listHover, this._listCursor, this._source.mapId, this._loadingMapId].join(',');
            if (sig === this._listSignature) return;
            this._listSignature = sig;
            const b = this._listPanel.bitmap;
            b.clear();
            b.fillRect(0, 0, b.width, b.height, 'rgba(10,12,18,0.82)');
            b.strokeRect(0.5, 0.5, b.width - 1, b.height - 1, 'rgba(242,242,233,0.18)');
            b.fontFace = $gameSystem.mainFontFace();
            b.fontSize = 24;
            b.outlineWidth = 0;
            for (let r = 0; r < this._listRows; r++) {
                const i = this._listScroll + r;
                const entry = this._mapList[i];
                if (!entry) break;
                const y = 8 + r * LIST_ROW_H;
                const viewing = entry.id === this._source.mapId;
                if (viewing) b.fillRect(8, y + 2, b.width - 16, LIST_ROW_H - 4, 'rgba(255,226,122,0.18)');
                else if (i === this._listHover || i === this._listCursor) b.fillRect(8, y + 2, b.width - 16, LIST_ROW_H - 4, 'rgba(255,255,255,0.08)');
                if (i === this._listCursor) b.strokeRect(8.5, y + 2.5, b.width - 17, LIST_ROW_H - 5, 'rgba(255,226,122,0.8)');
                // 当前所在地图前面画个小三角，和玩家标记同色
                if (entry.id === this._liveSource.mapId) {
                    const ctx = b.context;
                    ctx.fillStyle = '#ffe27a';
                    ctx.beginPath();
                    ctx.moveTo(22, y + 18); ctx.lineTo(36, y + 18); ctx.lineTo(29, y + 32);
                    ctx.closePath();
                    ctx.fill();
                    b.baseTexture.update();
                }
                b.textColor = entry.id === this._loadingMapId ? 'rgba(242,242,233,0.5)' : '#f2f2e9';
                b.drawText(entry.name, 48, y, b.width - 64, LIST_ROW_H, 'left');
            }
            if (this._mapList.length > this._listRows) {
                const track = b.height - 16, thumb = Math.max(24, track * this._listRows / this._mapList.length);
                const top = 8 + (track - thumb) * this._listScroll / (this._mapList.length - this._listRows);
                b.fillRect(b.width - 6, top, 3, thumb, 'rgba(242,242,233,0.35)');
            }
        }
        // 切换到另一张地图：当前所在地图的渲染结果留着(切回来不用重拍)，其他地图用完即销毁。
        switchMap(mapId) {
            if (mapId === this._source.mapId || this._loadingMapId) return;
            if (mapId === this._liveSource.mapId) {
                this.detachMap(this._job === this._liveJob);
                this._liveSource.markers = collectMarkers(mapId);
                this.attachMap(this._liveSource, this._liveJob);
                SoundManager.playCursor();
                return;
            }
            this._loadingMapId = mapId;
            loadMapJson(mapId).then(map => {
                if (this._closing || this._loadingMapId !== mapId) return;
                this._loadingMapId = 0;
                const source = otherMapSource(mapId, map);
                this.detachMap(this._job === this._liveJob);
                this.attachMap(source, new MapRenderJob(source));
                SoundManager.playCursor();
            }).catch(e => {
                console.warn(`[${NAME}] 读取地图 ${mapId} 失败`, e);
                if (this._loadingMapId === mapId) this._loadingMapId = 0;
                SoundManager.playBuzzer();
            });
        }
        //---------------------------------------------------------------------
        // 世界总览：左上角地球按钮；地图缩到最小再按 Q(PageUp/LB) 也能进入。
        // 点地图框(或方向键选中后按确定)打开那张图；Esc/右键回到刚才的地图。
        // 测试模式：列出全部地图、不盖雾；按住 Shift 拖动地图框改位置，松手写回 data/StandaloneMapWorld.json。

        createWorldUi() {
            this._mode = 'map';
            this._camera = {};
            this._world = null;
            this._worldBuilding = false;
            this._thumbQueue = [];
            this._thumbJob = null;
            // 总览模式再压暗一层背景，地图框更清楚
            this._worldShade = new PIXI.Graphics();
            this._worldShade.beginFill(0x05060a, 0.7);
            this._worldShade.drawRect(0, 0, Graphics.width, Graphics.height);
            this._worldShade.endFill();
            this._worldShade.visible = false;
            this.addChildAt(this._worldShade, this.getChildIndex(this._view) + 1);
            this._worldView = new PIXI.Container();
            this._worldView.visible = false;
            this._worldLinks = new PIXI.Graphics();
            this._worldNodesLayer = new PIXI.Container();
            this._worldFrames = new PIXI.Graphics();
            this._worldView.addChild(this._worldNodesLayer, this._worldLinks, this._worldFrames);
            this.addChildAt(this._worldView, this.getChildIndex(this._worldShade) + 1);
            this._worldLabels = new PIXI.Container();
            this._worldLabels.visible = false;
            this.addChildAt(this._worldLabels, this.getChildIndex(this._worldView) + 1);
            this._worldMarker = new PIXI.Graphics();
            this._worldMarker.lineStyle(2, 0x1a1408, 0.9);
            this._worldMarker.beginFill(0xffe27a, 1);
            this._worldMarker.drawPolygon([-9, -15, 9, -15, 0, 0]);
            this._worldMarker.endFill();
            this._worldMarker.visible = false;
            this.addChildAt(this._worldMarker, this.getChildIndex(this._worldLabels) + 1);
            if (!gbroApi() && !isTestPlay()) return;   // 没有探索记录就没有总览可看
            const b = this.makeBitmap(64, 64);
            const c = b.context;
            c.strokeStyle = '#f2f2e9';
            c.lineWidth = 3.5;
            c.beginPath(); c.arc(32, 32, 15, 0, Math.PI * 2); c.stroke();
            c.beginPath(); c.ellipse(32, 32, 6.5, 15, 0, 0, Math.PI * 2); c.stroke();
            c.beginPath(); c.moveTo(17, 32); c.lineTo(47, 32); c.stroke();
            b.baseTexture.update();
            const x = this._listButton ? 92 : 20;
            this._worldButton = new Sprite(b);
            this._worldButton.move(x, 4);
            this._worldButton.opacity = 190;
            this._worldButtonRect = new Rectangle(x, 4, 64, 64);
            this.addChild(this._worldButton);
        }
        toggleWorld() {
            if (this._mode === 'world') this.leaveWorld(0);
            else this.enterWorld();
        }
        enterWorld() {
            if (this._mode === 'world' || this._worldBuilding || this._loadingMapId) return;
            this.selectTool(-1);
            this.setListOpen(false);
            this._camera.map = this.saveCamera();
            if (this._world) {
                this.setMode('world');
                this.loadCamera(this._camera.world);
                SoundManager.playCursor();
                return;
            }
            this._worldBuilding = true;
            buildWorldModel(this._liveSource.mapId).then(model => {
                this._worldBuilding = false;
                if (this._closing) return;
                try {
                    this.buildWorldView(model);
                } catch (e) {   // 建到一半出错：清掉半成品，留在地图模式
                    this.destroyWorld();
                    this._worldNodesLayer.removeChildren().forEach(c => c.destroy({ children: true }));
                    this._worldLabels.removeChildren().forEach(c => c.destroy());
                    throw e;
                }
                this.setMode('world');
                this.resetWorldView();
                SoundManager.playCursor();
            }).catch(e => {
                this._worldBuilding = false;
                console.warn(`[${NAME}] 世界总览生成失败`, e);
                SoundManager.playBuzzer();
            });
        }
        // mapId 为 0：回到刚才看的那张图；否则切到那张图。
        leaveWorld(mapId) {
            if (this._mode !== 'world') return;
            this._camera.world = this.saveCamera();
            this.setMode('map');
            if (mapId && mapId !== this._source.mapId) {
                this.loadCamera(this._camera.map);
                this.switchMap(mapId);
            } else {
                this.loadCamera(this._camera.map);
            }
        }
        setMode(mode) {
            this._mode = mode;
            const world = mode === 'world';
            this._view.visible = !world;
            this._overlay.visible = !world;
            this._marker.visible = !world && !!this._source.player;
            this._crosshair.visible = false;
            this._previewIcon.visible = false;
            this._previewGraphics.clear();
            this.setBubbleTarget(null);
            if (this._palette) this._palette.visible = !world;
            this._worldView.visible = world;
            this._worldShade.visible = world;
            this._worldLabels.visible = world;
            this._worldMarker.visible = false;
            this._worldHover = null;
            this.refreshHeaderName();
        }
        buildWorldView(model) {
            const nodes = model.nodes;
            const minX = Math.min(...nodes.map(n => n.x)), minY = Math.min(...nodes.map(n => n.y));
            const maxX = Math.max(...nodes.map(n => n.x + n.w)), maxY = Math.max(...nodes.map(n => n.y + n.h));
            const fogRgb = rgbOf(FOG_COLOR);
            this._world = Object.assign(model, { minX, minY, w: maxX - minX, h: maxY - minY, links: worldLinks(model) });
            for (const n of nodes) {
                const c = new PIXI.Container();
                c.position.set(n.x - minX, n.y - minY);
                const bg = new PIXI.Graphics();
                bg.beginFill(n.stub ? 0x1a1d27 : 0x05060a, n.stub ? 0.9 : 0.85);
                bg.drawRect(0, 0, n.w, n.h);
                bg.endFill();
                c.addChild(bg);
                n.view = c;
                if (!n.stub) {
                    n.holder = new PIXI.Container();
                    c.addChild(n.holder);
                    const cached = usableThumb(n.id);
                    if (cached) this.attachThumb(n, cached);
                    else this._thumbQueue.push(n);
                    if (n.mask) {   // 迷雾：每格 1 像素，线性放大自然柔边
                        const bmp = new Bitmap(n.w, n.h);
                        const img = bmp.context.createImageData(n.w, n.h);
                        for (let i = 0; i < n.w * n.h; i++) {
                            img.data[i * 4] = fogRgb[0]; img.data[i * 4 + 1] = fogRgb[1]; img.data[i * 4 + 2] = fogRgb[2];
                            img.data[i * 4 + 3] = n.mask[i] ? 0 : 255;
                        }
                        bmp.context.putImageData(img, 0, 0);
                        bmp.smooth = true;
                        bmp.baseTexture.update();
                        n.fogBitmap = bmp;
                        c.addChild(new Sprite(bmp));
                    }
                }
                this._worldNodesLayer.addChild(c);
                // 名字标签(屏幕空间)；没去过的地图只显示问号
                const text = n.stub ? '?' : n.name;
                const probe = new Bitmap(1, 1);
                probe.fontFace = $gameSystem.mainFontFace();
                probe.fontSize = n.stub ? 30 : 20;
                const tw = Math.ceil(probe.measureTextWidth(text)) + 12;
                probe.destroy();
                const lb = new Bitmap(tw, n.stub ? 40 : 30);
                lb.fontFace = $gameSystem.mainFontFace();
                lb.fontSize = n.stub ? 30 : 20;
                lb.outlineWidth = 4;
                lb.outlineColor = 'rgba(0,0,0,0.85)';
                lb.textColor = n.stub ? 'rgba(242,242,233,0.55)' : '#f2f2e9';
                lb.drawText(text, 0, 0, tw, lb.height, 'center');
                n.label = new Sprite(lb);
                n.label.anchor.set(0.5, n.stub ? 0.5 : 0);
                this._worldLabels.addChild(n.label);
            }
            const live = nodes.find(n => n.id === this._liveSource.mapId);
            this._thumbQueue.sort((a, b) => (a === live ? -1 : b === live ? 1 : 0));
            this._worldSel = live || nodes.find(n => !n.stub) || null;
            this._worldLinksZoom = 0;
        }
        attachThumb(n, job) {
            job.layer.scale.set(1 / 48);
            n.holder.addChild(job.layer);
            n.thumb = job;
        }
        // 每帧在预算内画缩略图，离开总览也继续(后台慢慢补完)。
        updateThumbs() {
            if (!this._world) return;
            if (!this._thumbJob) {
                const n = this._thumbQueue.shift();
                if (!n) return;
                const cached = usableThumb(n.id);
                if (cached) { this.attachThumb(n, cached); return; }
                this._thumbJob = new MapRenderJob(thumbSource(n.id, n.map), { scale: THUMB_SCALE, quiet: true });
                this._thumbJob._node = n;
                this.attachThumb(n, this._thumbJob);
            }
            const job = this._thumbJob;
            job.step();
            if (job.done) {
                thumbCache.set(job._node.id, job);
                job.source.data = null;
                job._node.map = null;
                this._thumbJob = null;
            }
        }
        resetWorldView() {
            const v = this.viewRect(), w = this._world;
            const fit = fitZoom(w.w, w.h, v.width, v.height);
            this._minZoom = Math.min(fit, 1);
            this._zoom = Math.min(WORLD_ZOOM_MAX, Math.max(this._minZoom, fit));
            const live = this._world.nodes.find(n => n.id === this._liveSource.mapId);
            this.centerOn(live ? { x: live.x - w.minX + live.w / 2, y: live.y - w.minY + live.h / 2 } : null);
        }
        worldNodeAt(sx, sy) {
            if (!this._world || this.isOverUi(sx, sy)) return null;
            const w = this._world;
            const wx = (sx - this._worldView.x) / this._zoom + w.minX;
            const wy = (sy - this._worldView.y) / this._zoom + w.minY;
            const pad = 6 / this._zoom;   // 小框好点一些
            let hit = null;
            for (const n of w.nodes) {
                if (wx >= n.x - pad && wx <= n.x + n.w + pad && wy >= n.y - pad && wy <= n.y + n.h + pad) {
                    if (!hit || n.w * n.h < hit.w * hit.h) hit = n;
                }
            }
            return hit;
        }
        openWorldNode(n) {
            if (!n) return;
            if (n.stub) { SoundManager.playBuzzer(); return; }
            SoundManager.playOk();
            this.leaveWorld(n.id);
        }
        // 方向键在地图框之间移动选中：找该方向上最近的(偏离角度越大越吃亏)。
        moveWorldSelection(dir) {
            const from = this._worldSel;
            if (!from) return;
            const dx0 = { left: -1, right: 1, up: 0, down: 0 }[dir], dy0 = { left: 0, right: 0, up: -1, down: 1 }[dir];
            const cx = from.x + from.w / 2, cy = from.y + from.h / 2;
            let best = null, bestScore = Infinity;
            for (const n of this._world.nodes) {
                if (n === from) continue;
                const dx = n.x + n.w / 2 - cx, dy = n.y + n.h / 2 - cy;
                const along = dx * dx0 + dy * dy0;
                if (along <= 0) continue;
                const across = Math.abs(dx * dy0 - dy * dx0);
                const score = along + across * 2;
                if (score < bestScore) { bestScore = score; best = n; }
            }
            if (!best) return;
            this._worldSel = best;
            SoundManager.playCursor();
            const v = this.viewRect(), w = this._world;
            const sx = this._panX + (best.x - w.minX + best.w / 2) * this._zoom;
            const sy = this._panY + (best.y - w.minY + best.h / 2) * this._zoom;
            if (sx < v.x + 80 || sx > v.x + v.width - 80 || sy < v.y + 80 || sy > v.y + v.height - 80) {
                this.centerOn({ x: best.x - w.minX + best.w / 2, y: best.y - w.minY + best.h / 2 });
            }
            this.refreshHeaderName();
        }
        updateWorldInput() {
            const x = TouchInput.x, y = TouchInput.y;
            if (TouchInput.isHovered() || TouchInput.isMoved()) this._inputMode = 'mouse';
            this._closeButton.opacity = this._closeRect.contains(x, y) ? 255 : 190;
            this._listHover = this.listIndexAt(x, y);
            const hover = this._drag || this._nodeDrag ? this._worldHover : this.worldNodeAt(x, y);
            if (hover !== this._worldHover) { this._worldHover = hover; this.refreshHeaderName(); }
            if (TouchInput.isTriggered()) {
                if (this.handleHeaderButtons(x, y)) return;
                if (this._listHover >= 0) { this.leaveWorld(this._mapList[this._listHover].id); return; }
                if (this.isOverUi(x, y)) return;
                const n = this.worldNodeAt(x, y);
                if (n && !n.stub && isTestPlay() && Input.isPressed('shift')) {
                    this._nodeDrag = { node: n, sx: x, sy: y, ox: n.x, oy: n.y };
                } else {
                    this._drag = { x, y, sx: x, sy: y, moved: false, node: n };
                }
            }
            const nd = this._nodeDrag;
            if (nd) {
                if (TouchInput.isPressed()) {
                    nd.node.x = Math.round(nd.ox + (x - nd.sx) / this._zoom);
                    nd.node.y = Math.round(nd.oy + (y - nd.sy) / this._zoom);
                    nd.node.view.position.set(nd.node.x - this._world.minX, nd.node.y - this._world.minY);
                    this._world.links = worldLinks(this._world);
                    this._worldLinksZoom = 0;
                } else {
                    this._nodeDrag = null;
                    if (saveWorldLayout(this._world.nodes)) SoundManager.playSave();
                }
                return;
            }
            const d = this._drag;
            if (d) {
                if (TouchInput.isPressed()) {
                    if (!d.moved && Math.hypot(x - d.sx, y - d.sy) >= 8) d.moved = true;
                    if (d.moved) { this.pan(x - d.x, y - d.y); d.x = x; d.y = y; }
                } else {
                    this._drag = null;
                    if (!d.moved && d.node) this.openWorldNode(d.node);
                }
            }
            const wheel = TouchInput.wheelY;
            if (wheel && this._listOpen && this._listRect.contains(x, y)) this.scrollList(Math.sign(wheel));
            else if (wheel) this.zoomAt(this._zoom * Math.exp(-Math.max(-240, Math.min(240, wheel)) * 0.0015), x, y);
            // 键盘/手柄
            if (this._listPanel && Input.isTriggered('tab')) { this.setListOpen(!this._listOpen); SoundManager.playCursor(); }
            if (this._listOpen) {
                const n = this._mapList.length;
                if (Input.isRepeated('down')) { this._listCursor = (this._listCursor + 1) % n; this.scrollListTo(this._listCursor); SoundManager.playCursor(); }
                if (Input.isRepeated('up')) { this._listCursor = (this._listCursor - 1 + n) % n; this.scrollListTo(this._listCursor); SoundManager.playCursor(); }
                if (Input.isTriggered('ok') && this._mapList[this._listCursor]) this.leaveWorld(this._mapList[this._listCursor].id);
                return;
            }
            for (const dir of ['left', 'right', 'up', 'down']) {
                if (Input.isRepeated(dir)) { this._inputMode = 'keys'; this.moveWorldSelection(dir); }
            }
            const c = this.viewCenter();
            if (Input.isPressed('pageup')) this.zoomAt(this._zoom / 1.05, c.x, c.y);
            if (Input.isPressed('pagedown')) this.zoomAt(this._zoom * 1.05, c.x, c.y);
            if (Input.isTriggered('ok')) this.openWorldNode(this._worldSel);
        }
        // 左上角的列表/总览按钮和右上角关闭按钮，两种模式共用；处理了就返回 true。
        handleHeaderButtons(x, y) {
            if (this._closeRect.contains(x, y)) { this.popScene(); return true; }
            if (this._listButtonRect && this._listButtonRect.contains(x, y)) {
                this.setListOpen(!this._listOpen);
                SoundManager.playCursor();
                return true;
            }
            if (this._worldButtonRect && this._worldButtonRect.contains(x, y)) { this.toggleWorld(); return true; }
            return false;
        }
        updateWorldView() {
            const w = this._world;
            if (!w) return;
            const z = this._zoom;
            this._worldView.position.set(this._panX, this._panY);
            this._worldView.scale.set(z);
            if (this._worldLinksZoom !== z) {   // 线宽保持屏幕上固定粗细
                this._worldLinksZoom = z;
                const g = this._worldLinks;
                g.clear();
                // 相邻地图之间的短连线醒目；没排在一起的长连线淡一些，免得满屏交叉
                const near = l => Math.hypot(l.bx - l.ax, l.by - l.ay) <= WORLD_GAP * 4;
                for (const l of w.links) {
                    g.lineStyle((near(l) ? 3 : 1.5) / z, 0xd8605a, near(l) ? 0.85 : 0.22);
                    g.moveTo(l.ax - w.minX, l.ay - w.minY);
                    g.lineTo(l.bx - w.minX, l.by - w.minY);
                }
                g.lineStyle(0);
                for (const l of w.links) {
                    g.beginFill(0xd8605a, near(l) ? 0.95 : 0.4);
                    g.drawCircle(l.ax - w.minX, l.ay - w.minY, 5 / z);
                    g.drawCircle(l.bx - w.minX, l.by - w.minY, 5 / z);
                    g.endFill();
                }
            }
            const f = this._worldFrames;
            f.clear();
            for (const n of w.nodes) {
                const live = n.id === this._liveSource.mapId;
                const active = n === this._worldHover || (this._inputMode === 'keys' && n === this._worldSel);
                const color = live ? 0xffe27a : 0xf2f2e9;
                f.lineStyle((active ? 3 : 1.5) / z, active ? 0xffffff : color, active ? 1 : (live ? 0.9 : 0.35));
                f.drawRect(n.x - w.minX, n.y - w.minY, n.w, n.h);
            }
            for (const n of w.nodes) {
                const sw = n.w * z;
                const show = n.stub ? sw >= 16 : (sw >= 72 || n === this._worldHover || n === this._worldSel);
                n.label.visible = show;
                if (!show) continue;
                const cx = this._panX + (n.x - w.minX + n.w / 2) * z;
                n.label.position.set(cx, n.stub ? this._panY + (n.y - w.minY + n.h / 2) * z : this._panY + (n.y - w.minY + n.h) * z + 4);
            }
            for (const n of w.nodes) if (n.thumb) n.thumb.setMagnified(z / (THUMB_SCALE * 48) >= 1);
            const live = w.nodes.find(n => n.id === this._liveSource.mapId);
            const p = this._liveSource.player;
            this._worldMarker.visible = !!(live && p);
            if (live && p) {
                const bob = 3 * Math.sin(Graphics.frameCount / 10);
                this._worldMarker.position.set(this._panX + (live.x - w.minX + p.x / 48) * z,
                    this._panY + (live.y - w.minY + p.y / 48) * z - 4 + bob);
            }
            const g = this._progress;
            g.clear();
            const total = w.nodes.filter(n => !n.stub).length;
            const remaining = this._thumbQueue.length + (this._thumbJob ? 1 : 0);
            if (remaining) {
                g.beginFill(0xffe27a, 0.85);
                g.drawRect(0, 0, Graphics.width * (1 - remaining / Math.max(1, total)), 3);
                g.endFill();
            }
        }
        destroyWorld() {
            if (this._thumbJob) {   // 没画完的不进缓存
                if (this._thumbJob.layer.parent) this._thumbJob.layer.parent.removeChild(this._thumbJob.layer);
                this._thumbJob.destroy();
                this._thumbJob = null;
            }
            for (const job of thumbCache.values()) {   // 缓存的缩略图留到下次打开
                if (job.layer.parent) job.layer.parent.removeChild(job.layer);
            }
            if (this._world) {
                for (const n of this._world.nodes) {
                    if (n.fogBitmap) n.fogBitmap.destroy();
                    if (n.label && n.label.bitmap) { const b = n.label.bitmap; n.label.bitmap = null; b.destroy(); }
                }
                this._world = null;
            }
            this._thumbQueue = [];
        }
        viewRect() {
            return new Rectangle(0, HEADER_H, Graphics.width, Graphics.height - HEADER_H);
        }
        resetView() {
            const job = this._job, v = this.viewRect();
            const fit = fitZoom(job.pxW, job.pxH, v.width, v.height);
            this._minZoom = Math.min(fit, 1);
            this._zoom = Math.min(ZOOM_MAX, Math.max(this._minZoom, Math.max(fit, 0.5)));
            this.centerOn(this._source.focus || this._source.player);
        }
        // 镜头内容尺寸：地图模式是整张地图(像素)，总览模式是所有地图框的外框(格)。
        contentSize() {
            if (this._mode === 'world' && this._world) return { w: this._world.w, h: this._world.h };
            return { w: this._job.pxW, h: this._job.pxH };
        }
        maxZoom() {
            return this._mode === 'world' ? WORLD_ZOOM_MAX : ZOOM_MAX;
        }
        centerOn(point) {
            const v = this.viewRect(), c = this.contentSize();
            const p = point || { x: c.w / 2, y: c.h / 2 };
            this._panX = v.x + v.width / 2 - p.x * this._zoom;
            this._panY = v.y + v.height / 2 - p.y * this._zoom;
            this.clampView();
        }
        clampView() {
            const c = this.contentSize(), v = this.viewRect();
            const margin = 48;
            this._panX = clampPan(this._panX, c.w * this._zoom, v.x, v.width, margin);
            this._panY = clampPan(this._panY, c.h * this._zoom, v.y, v.height, margin);
        }
        saveCamera() {
            return { zoom: this._zoom, panX: this._panX, panY: this._panY, minZoom: this._minZoom };
        }
        loadCamera(cam) {
            this._zoom = cam.zoom; this._panX = cam.panX; this._panY = cam.panY; this._minZoom = cam.minZoom;
            this.clampView();
        }
        zoomAt(zoom, sx, sy) {
            const next = Math.max(this._minZoom, Math.min(this.maxZoom(), zoom));
            if (next === this._zoom) return;
            const wx = (sx - this._panX) / this._zoom;
            const wy = (sy - this._panY) / this._zoom;
            this._zoom = next;
            this._panX = sx - wx * next;
            this._panY = sy - wy * next;
            this.clampView();
        }
        pan(dx, dy) {
            this._panX += dx;
            this._panY += dy;
            this.clampView();
        }
        // 旧地图场景要等这里返回 true 后才被销毁，所以行走图快照必须在这里拍完。
        isReady() {
            const shotsDone = this.updateShotter();
            return super.isReady() && shotsDone;
        }
        updateShotter() {
            const shotter = this._shotter;
            if (!shotter) return true;
            if (!shotter.step()) return false;
            const live = this._liveSource;
            live.shots = shotter.shots;
            const player = shotter.shots.find(s => s.isPlayer);
            if (player) {
                live.player.headY = player.y;
                live.player.y = player.sortY - live.tileHeight / 2;
            }
            this._shotter = null;
            return true;
        }
        start() {
            super.start();
            this.bindTouch();
            Input.clear();
            TouchInput.clear();
        }
        update() {
            super.update();
            if (this._closing || !this.isActive()) return;
            this._job.step();
            if (this._textEditing) {   // 输入文字期间地图不响应按键和点击
                this.updateViewTransform();
                return;
            }
            if (Input.isTriggered('cancel') || TouchInput.isCancelled()) {
                // 依次：收起地图列表 → (总览)回到地图 → 放下手里的工具 → 关闭地图
                if (this._listOpen) { this.setListOpen(false); SoundManager.playCancel(); }
                else if (this._mode === 'world') { this.leaveWorld(0); SoundManager.playCancel(); }
                else if (this.currentTool()) { this.selectTool(-1); SoundManager.playCancel(); }
                else { this.popScene(); return; }
            }
            const pageupDown = Input.isPressed('pageup');
            this._pageupEdge = pageupDown && !this._pageupHeld;
            this._pageupHeld = pageupDown;
            this.updateThumbs();
            if (this._mode === 'world') {
                this.updateWorldInput();
                if (this._closing) return;
                this.updateWorldView();
                this.updateMapList();
                if (this._worldButton) this._worldButton.opacity = 255;
                return;
            }
            if (this._worldButton) this._worldButton.opacity = this._worldButtonRect.contains(TouchInput.x, TouchInput.y) ? 255 : 190;
            this.updateMouse();
            if (this._closing) return;
            this.updateKeys();
            this.updateViewTransform();
            this.updatePalette();
            this.updateMapList();
            this.updateToolPreview();
            this.updateHover();
        }
        // 鼠标悬停优先；触屏轻点过的文字标记一直显示到下一次轻点。
        updateHover() {
            let target = this._tappedText || null;
            if (!this._drag) {
                const hovered = this.textSlateAt(TouchInput.x, TouchInput.y);
                if (hovered) target = hovered;
            }
            this.setBubbleTarget(target);
            this.updateBubble();
        }
        // 鼠标：按下后移动超过 8px 算拖动(平移地图)，没拖动就松开算点击(拿着工具时放标记)。
        updateMouse() {
            const x = TouchInput.x, y = TouchInput.y;
            if (TouchInput.isHovered() || TouchInput.isMoved()) this._inputMode = 'mouse';
            const hoverClose = this._closeRect.contains(x, y);
            this._closeButton.opacity = hoverClose ? 255 : 190;
            this._paletteHover = this.paletteIndexAt(x, y);
            this._listHover = this.listIndexAt(x, y);
            if (TouchInput.isTriggered()) {
                this._inputMode = 'mouse';
                if (this.handleHeaderButtons(x, y)) { this._drag = null; return; }
                if (this._listHover >= 0) { this.switchMap(this._mapList[this._listHover].id); this._drag = null; return; }
                if (this._paletteHover >= 0) { this.toggleTool(this._paletteHover); this._drag = null; return; }
                if (this.isOverUi(x, y)) { this._drag = null; return; }
                this._drag = { x, y, sx: x, sy: y, moved: false };
            }
            const d = this._drag;
            if (d) {
                if (TouchInput.isPressed()) {
                    if (!d.moved && Math.hypot(x - d.sx, y - d.sy) >= 8) d.moved = true;
                    if (d.moved) {
                        this.pan(x - d.x, y - d.y);
                        d.x = x;
                        d.y = y;
                    }
                } else {
                    this._drag = null;
                    if (!d.moved && this.currentTool()) this.applyToolAt(d.sx, d.sy);
                }
            }
            const wheel = TouchInput.wheelY;
            if (wheel && this._listOpen && this._listRect.contains(x, y)) {
                this.scrollList(Math.sign(wheel));
            } else if (wheel) {
                this.zoomAt(this._zoom * Math.exp(-Math.max(-240, Math.min(240, wheel)) * 0.0015), x, y);
            }
        }
        scrollList(rows) {
            const max = Math.max(0, this._mapList.length - this._listRows);
            this._listScroll = Math.max(0, Math.min(max, this._listScroll + rows));
        }
        // 键盘/手柄：方向键平移，Q/W 缩放，Shift 换工具，确定键在屏幕中心放标记(没拿工具时回到玩家)。
        updateKeys() {
            if (this._listPanel && Input.isTriggered('tab')) {
                this.setListOpen(!this._listOpen);
                SoundManager.playCursor();
            }
            if (this._listOpen) {
                const n = this._mapList.length;
                if (Input.isRepeated('down')) { this._listCursor = (this._listCursor + 1) % n; this.scrollListTo(this._listCursor); SoundManager.playCursor(); }
                if (Input.isRepeated('up')) { this._listCursor = (this._listCursor - 1 + n) % n; this.scrollListTo(this._listCursor); SoundManager.playCursor(); }
                if (Input.isTriggered('ok') && this._mapList[this._listCursor]) this.switchMap(this._mapList[this._listCursor].id);
                return;
            }
            let dx = 0, dy = 0;
            if (Input.isPressed('left')) dx += PAN_SPEED;
            if (Input.isPressed('right')) dx -= PAN_SPEED;
            if (Input.isPressed('up')) dy += PAN_SPEED;
            if (Input.isPressed('down')) dy -= PAN_SPEED;
            if (dx || dy) { this.pan(dx, dy); this._inputMode = 'keys'; }
            const c = this.viewCenter();
            // 地图已经缩到最小，再按一下 Q/LB 就进世界总览。
            // 注意：Drill_OperateKeys 把手柄功能键映射成 pageup，Input.isTriggered('pageup') 恒为 false，只能自己判按下沿。
            if (this._pageupEdge && this._zoom <= this._minZoom + 1e-6 && this._worldButton) {
                this.enterWorld();
                return;
            }
            if (Input.isPressed('pageup')) this.zoomAt(this._zoom / 1.04, c.x, c.y);
            if (Input.isPressed('pagedown')) this.zoomAt(this._zoom * 1.04, c.x, c.y);
            if (Input.isTriggered('shift')) { this.cycleTool(); this._inputMode = 'keys'; }
            if (Input.isTriggered('ok')) {
                if (this.currentTool()) {
                    if (this._inputMode !== 'keys') this._inputMode = 'keys';   // 先显示准星，再按一次放下
                    else this.applyToolAt(c.x, c.y);
                } else if (this._source !== this._liveSource) {
                    this.switchMap(this._liveSource.mapId);
                } else {
                    this.centerOn(this._source.player);
                }
            }
        }
        updateViewTransform() {
            const job = this._job;
            const magnified = this._zoom / job.scale >= 1;
            job.setMagnified(magnified);
            // 放大时对齐整数屏幕像素，避免最近邻采样出现粗细不均的像素。
            const px = magnified ? Math.round(this._panX) : this._panX;
            const py = magnified ? Math.round(this._panY) : this._panY;
            this._view.position.set(px, py);
            this._view.scale.set(this._zoom);
            const p = this._source.player;
            if (p) {
                const bob = 4 * Math.sin(Graphics.frameCount / 10);
                this._marker.position.set(px + p.x * this._zoom, py + p.headY * this._zoom - 6 + bob);
            }
            this.updateOverlay(px, py);
            const g = this._progress;
            g.clear();
            if (!job.done) {
                g.beginFill(0xffe27a, 0.85);
                g.drawRect(0, 0, Graphics.width * job.progress(), 3);
                g.endFill();
            }
        }
        updateOverlay(px, py) {
            const zoom = this._zoom, tw = this._source.tileWidth;
            const alpha = iconAlpha(zoom);
            for (const sp of this._iconSprites) {
                sp.visible = alpha > 0;
                if (!sp.visible) continue;
                sp.alpha = alpha;
                sp.position.set(px + sp._smWorldX * zoom, py + sp._smWorldY * zoom);
                const bw = sp.bitmap && sp.bitmap.width;
                if (bw) sp.scale.set(ICON_PX / bw);
            }
            const slatePx = Math.max(tw * zoom, SLATE_MIN_PX);
            for (const sp of this._slateSprites) {
                sp._smHalf = slatePx / 2;
                sp.position.set(px + sp._smWorldX * zoom, py + sp._smWorldY * zoom);
                const bw = sp.bitmap && sp.bitmap.width;
                if (bw) sp.scale.set(slatePx / bw);
            }
        }
        bindTouch() {
            if (this._listeners) return;
            this._listeners = [];
            const handler = event => this.onTouch(event);
            for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
                window.addEventListener(type, handler, { capture: true, passive: false });
                this._listeners.push([type, handler]);
            }
        }
        unbindTouch() {
            for (const [type, handler] of this._listeners || []) window.removeEventListener(type, handler, true);
            this._listeners = null;
            this._touchState = null;
            this._touchTap = null;
        }
        // 触屏由本场景独占：单指拖动、双指捏合；两指不会被 TouchInput 当成取消键关掉界面。
        onTouch(event) {
            if (this._closing || !this.isActive() || this._textEditing) return;
            this._inputMode = 'touch';
            event.preventDefault();
            event.stopImmediatePropagation();
            const toCanvas = t => new Point(Graphics.pageToCanvasX(t.pageX), Graphics.pageToCanvasY(t.pageY));
            const points = Array.from(event.touches, toCanvas);
            if (event.type === 'touchstart' && !this._touchTap && points.length) {
                this._touchTap = { start: points[0], moved: false };
            }
            const tap = this._touchTap;
            if (tap && (points.length > 1 || (points[0] &&
                    Math.hypot(points[0].x - tap.start.x, points[0].y - tap.start.y) >= 10))) tap.moved = true;
            const center = points.length >= 2
                ? new Point((points[0].x + points[1].x) / 2, (points[0].y + points[1].y) / 2)
                : points[0];
            const distance = points.length >= 2
                ? Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y) : 0;
            const prev = this._touchState;
            if (event.type === 'touchmove' && prev && center && prev.count === points.length) {
                this.pan(center.x - prev.center.x, center.y - prev.center.y);
                if (distance > 0 && prev.distance > 0) this.zoomAt(this._zoom * distance / prev.distance, center.x, center.y);
            }
            this._touchState = center ? { center, distance, count: points.length } : null;
            if (!points.length) {
                this._touchTap = null;
                this._touchState = null;
                if (event.type === 'touchend' && tap && !tap.moved) {
                    const { x, y } = tap.start;
                    const palette = this.paletteIndexAt(x, y);
                    const row = this.listIndexAt(x, y);
                    if (this.handleHeaderButtons(x, y)) return;
                    else if (row >= 0) { if (this._mode === 'world') this.leaveWorld(this._mapList[row].id); else this.switchMap(this._mapList[row].id); }
                    else if (this._mode === 'world') this.openWorldNode(this.worldNodeAt(x, y));
                    else if (palette >= 0) this.toggleTool(palette);
                    else if (this.isOverUi(x, y)) return;
                    // 在触摸事件里直接打开输入框，手机才会弹出软键盘
                    else if (this.currentTool()) this.applyToolAt(x, y);
                    else this._tappedText = this.textSlateAt(x, y);
                }
            }
        }
        popScene() {
            if (this._closing) return;
            this._closing = true;
            this.closeTextInput(false);
            this.unbindTouch();
            SoundManager.playCancel();
            Input.clear();
            TouchInput.clear();
            SceneManager.pop();
        }
        stop() {
            this.unbindTouch();
            super.stop();
        }
        terminate() {
            this.closeTextInput(false);
            this.unbindTouch();
            super.terminate();
        }
        destroy(options) {
            this.closeTextInput(false);
            this.unbindTouch();
            if (this._shotter) {
                this._shotter.dispose();
                this._shotter = null;
            }
            this._loadingMapId = 0;
            this.destroyWorld();
            // 当前查看的地图和玩家所在地图的渲染结果都要释放(两者可能是同一个)
            for (const job of new Set([this._job, this._liveJob].filter(Boolean))) {
                if (job.layer.parent) job.layer.parent.removeChild(job.layer);
                job.destroy();
            }
            this._job = this._liveJob = null;
            if (this._fogBitmap) {
                this._fogBitmap.destroy();
                this._fogBitmap = null;
            }
            if (this._backgroundSprite) {
                this._backgroundSprite.filters = null;
                this._backgroundSprite.bitmap = null;
            }
            if (this._backgroundBlur) {
                this._backgroundBlur.destroy();
                this._backgroundBlur = null;
            }
            if (this._bubbleBitmap) {
                if (this._bubble) this._bubble.bitmap = null;
                this._bubbleBitmap.destroy();
                this._bubbleBitmap = null;
            }
            super.destroy(options);
            for (const bitmap of this._ownedBitmaps) bitmap.destroy();
            this._ownedBitmaps.length = 0;
        }
    }

    //-------------------------------------------------------------------------
    // 入口

    // 地图系统和 requiredArmorId 号护甲(默认 100 号初号机枢)绑定：队长装备着才能打开。
    function isAvailable() {
        if (!(REQUIRED_ARMOR_ID > 0)) return true;
        const leader = $gameParty && $gameParty.leader();
        return !!leader && leader.equips().some(item => isArmorOf(item, REQUIRED_ARMOR_ID));
    }

    function open() {
        if (!($gameSystem && $gameMap && $gamePlayer) || !($gameMap.mapId() > 0)) return false;
        if (!isAvailable()) return false;
        const scene = SceneManager._scene;
        if (!(scene instanceof Scene_Map) || SceneManager.isSceneChanging() ||
            $gamePlayer.isTransferring() || $gameMessage.isBusy()) return false;
        if (scene._MapSelectEquipWindow && !scene._MapSelectEquipWindow.isClosed()) return false;
        Input.clear();
        TouchInput.clear();
        SceneManager.push(Scene_StandaloneMap);
        return true;
    }

    window.Scene_StandaloneMap = Scene_StandaloneMap;
    window.StandaloneMap = Object.freeze({
        open,
        isAvailable,
        recordSeen: () => recordSeen(),
        version: VERSION,
        get lastStats() { return lastStats; },
        _internals: Object.freeze({
            renderScale, planChunks, characterFrame, tileFrame, fitZoom, clampPan,
            unpackBits, dilateMask, iconAlpha, isArmorOf, hexOf, CHUNK_TILES,
            nearestQuadrant, penSegment, eraseTarget, packSeen, unpackSeen, mergeSeen, spriteFrame,
            mapDisplayName, hasExploration, visitedMapList, pageMeetsConditions, activeDataPage,
            dataEventCharacters, dataEventIcons, exploredFocus,
            exitDirection, extractTransfers, parseWorldLayout, layoutWorld
        })
    });
    PluginManager.registerCommand(NAME, 'Open', () => open());
})();
