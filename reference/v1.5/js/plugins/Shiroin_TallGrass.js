//=============================================================================
// Shiroin_TallGrass.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc [v0.3] 可交互高草：按区域铺站立的草簇，角色走过时拨开、踩扁、遮住下半身；锐器砍草、钝器扫草
 * @author Shiroin
 * @base QJ-MapProjectileMZ
 * @orderAfter QJ-MapProjectileMZ
 *
 * @help
 * 照 SpriteCook「Interactive tall grass in top-down pixel art」的做法：
 * - 每一簇草是单独的小图，按草根的 y 和角色一起前后排序；
 * - 角色靠近时草簇按阻尼弹簧往两边倒，刚碰到时沙沙抖一下、飞几片碎叶；
 * - 脚后面的草被踩扁(变矮、变暗)，0.7 秒内长回来，留下一条短短的暗色小道；
 * - 脚前面的草把玩家的下半身遮住：按前排草簇实际画出来的轮廓逐列裁掉玩家的像素。
 *   站在草丛格子上的事件(敌人等)同样遮；脚底线按帧里最低的不透明行算(贴图画布大、身体下面留透明边的
 *   史莱姆、浅羽小动物，锚点比看得见的脚低 30~40 像素)，放大缩小过的精灵(史莱姆 ×1.8)按屏幕像素算。
 *   拨草、站在着火的草里烫伤、算不算进了草丛，也都按看得见的脚(TG.footLift)。
 * - 挥武器：读普攻 / 旋风斩 / 投掷 / 闪步太刀的刀身判定子弹(不改出招代码)，
 *   锐器(武器类型 1)把扫到的草砍成草茬、断掉的上半截拆成草屑飞出去、草下的阴影擦淡；
 *   钝器(武器类型 2)把草沿挥刀方向打到一边再弹回来。
 * - 锐器标签：组名里带 'Sharp' 的子弹算锐器伤害，不管武器类型，判定碰到的草一律砍断(按子弹自己的碰撞体：
 *   圆、矩形、月牙、扇形……；飞得快、转得快的两帧之间按顶点每 6 像素补一次)，只在它打敌人的判定生效的那几帧砍。
 *   要让新的攻击砍草，只要往它的 groupName 里加 'Sharp'。
 * - 砍断的草不会自己长回来：换图回来、读档后照旧是草茬，下雨天才长回来(和炸鱼的水下遗物一起，
 *   chahuiUtil.customWeatherConditionChanges 雨天分支调 ShiroinTallGrass.resetGrowth(深渊地图列表))。
 *   记录在 $gameSystem._tallGrass，随存档保存；改了区域/参数/草簇表后旧记录自动作废。
 *   (Core.P.regrow 设秒数可以让草当场慢慢长回来，默认 0 = 不长)
 * - 火：QJ 的 fire 分组子弹(龙娘喷火、火焰爆炸、焰弹、火属性武器的火雾、角色身上的炎上……)碰到草就点着；
 *   烧的时候草快速枯黄→转褐→发黑，3 秒变成焦黑草茬、地面留焦痕(也记进砍草记录)，0.4 秒后引燃邻簇蔓延；
 *   下雨时点不着也不蔓延。火苗是草丛层自己的精灵(img/system/TallGrass_Fire：用 PixelFX 的 burn()——和 Torch
 *   同一套火舌——离线渲染，3 种大火 + 2 种小火 × 18 帧)，不建子弹、不用粒子发射器。
 *   烧的过程中草身变矮变色，每条草条最多 4 帧重画一次、按草条错开(Core.P.fireRedrawEvery；火苗、火星每帧照常动)：
 *   同时点着的几百簇草会同步变档，不错开就挤在同一帧全部重画、重传(真机大火最慢帧 16~18ms → 10~12ms)。
 *   暗图(有 CL 黑幕)里着火的草会发光(交给 Shiroin_GpuLighting 当外部火源，和火元素的光一样合并、闪烁、淡出)。
 *   玩家和敌人站在着火的草里：每 15 帧按炎上的结算烫伤一次，每秒 50% 几率被点着(玩家同熔浆 ex_playerBurning(4,2)，已经在烧也会再叠一层、
 *   敌人 ex_enemyBurn(6))；锐器砍掉着火的草立即灭火，草茬留着砍下那一刻的枯萎颜色。
 *   敌人身上着火、或站在着火的草里时，把身边一圈草点着(半径同炎上子弹：55×体长/60，史莱姆约 18px，上限 80)，
 *   着火的敌人跑进草里会留下一条火线；敌人死亡消除后残留的炎上子弹不再点草。玩家身上着火只点脚边 14px。
 * - 冰和水：ice / water / freeze 分组的子弹(同篝火的认法；耗尽的冰不算)碰到的草，着火的立即熄灭(水汽 + 嘶声)，
 *   停在烧到的样子(枯黄程度、高度；之后再着从那里接着烧，砍断后草茬也是那个颜色，也记进砍草记录)；
 *   被浇到的草湿 8 秒点不着、火也蔓延不过来(可以浇出防火带)。下雨时正在烧的草约一秒内被浇灭。
 * - 样式：按地图的图块集自动选(见代码里的 Core.STYLES)。
 *   forest  默认，户外高草约 30px(13 号图)，精灵表 TallGrass_Forest01。
 *   darkForest  图块 20(迷いの森 17 号图等、尼伯龙根)：和森林同形状同手感，换成暗色板 TallGrass_DarkForest01。
 *   ruins   图块 15(37 号图遗迹迷宫)：矮草 16~19px，精灵表 TallGrass_Ruins01 上下两套色板，
 *           草长在 A2 第 14/24 种(亮)地面草上用亮的、第 15/25 种(暗)上用暗的；草根只长在能走的格子上
 *           (不长到墙顶、区域 255、水上)；烧得快(1.8 秒烧完)、变色只分 4 档、只用小火。
 * - 掉落物：进图铺草时，这张图还能掉几个，就把几个掉落标记随机分给还没断的草簇(每次进图重新洗牌)。
 *   有标记的草不管是被钝器打到、锐器砍断还是烧成焦草茬，都消耗标记、必定掉一个(掉落表没掉就重抽，最多 30 次)；
 *   没标记的草不掉。幸运值不影响草丛掉落，把整张图的草清光就能拿满。踩扁、被浇灭不算。
 *   掉落表里写「Spawn 66: 权重」= 惊扰藏在草里的敌人(1 号地图 66 号事件)：打中时和物品按权重二选一，
 *   同样用掉一个名额；生成在物品会出现的位置，事件带 fromTallGrass = true、全透明，由模板淡入；跳出来后和受到攻击一样警戒。
 *   掉落池按图块集分配(TG.dropLoot 里的 switch，掉落池 = 敌人编号的 <Loot Table>)，
 *   统一调用 dingk.Loot.specifiedLocationGenerateDrops；也可以自己调 ShiroinTallGrass.dropLoot(像素x, 像素y)。
 *   数量上限照炸鱼：每张图 区域格数 ÷ 15 个(2~50)，掉光不再掉，下雨天补满(人在图里时下雨，剩下没断的草重新分标记)。
 *   剩余数在独立变量 [图号, 1, 'maxGrassLoot'](1 = 待初始化、0 = 掉光、n = 还剩 n − 1)，
 *   ShiroinTallGrass.lootLeft() 读剩几个(初号机「侦查到草丛的遗物」)。
 * - 只给屏幕附近的草条、阴影建精灵(离开屏幕就收回来给别处用)，大地图不会一次建几百张画布。
 *
 * ■ 用法（地图初始化事件 E1 的脚本里写一行；同一张地图重复调用只生效一次）
 *   ShiroinTallGrass.start();
 *   ShiroinTallGrass.start({region: 5, style: 'ruins'});
 *
 *   region  铺草的区域编号（默认 5）
 *   style   样式 forest / ruins（默认按图块集自动选，都对不上用 forest）
 *   sheet   草簇精灵表，img/system/ 下的文件名（默认用样式自己的；换表要和样式的格子高度一致）
 *   seed    排布随机种子（默认用地图编号）
 *
 * 由一颗管家 QJ 子弹（组名 tallGrassManager）每帧驱动，换图随子弹一起清掉，存档后读档会重建。
 * 没有调用 start 的地图不跑任何代码；不重写任何引擎方法。
 *
 * ■ 给别的功能查的
 *   ShiroinTallGrass.playerWadeStep()   玩家这一帧在没断的草里走了多少像素(没在草里、没动 = 0)；
 *                                       按"在草里走了多远"做判定用(迷いの森的 M³ 草丛召唤)
 *   ShiroinTallGrass.tileHasGrass(x, y) 这一格还有没断的草
 *
 * ■ 调试
 *   ShiroinTallGrass.stats()     当前草簇数、活动草簇数、每帧耗时
 *   ShiroinTallGrass.stop()      移除本图的高草
 */

(function(root) {
'use strict';

//=============================================================================
// 核心：排布、弹簧、绘制、遮挡裁切。纯函数，不碰 MZ，Node 里可直接 require 做离线验证
//=============================================================================
const Core = {};
Core.CW = 28;          // 草簇格子宽
Core.CH = 32;          // 草簇格子高；草根中心 = 第 14 列左缘、最底行
Core.EXT = 4;          // 草条在排序线下面多留几行：草簇上下错开画(dy 最多 +3)，下沿不再是一条直线
Core.ROOT_X = 14;
Core.SHADES = 3;       // 正常 / 暗一档 / 暗两档
Core.TILE = 48;
Core.BASE_CHUNK = 96;  // 阴影按 96×96 像素分块

// 帖子参数按 1.6 倍放大（帖子：32px 高的狐狸、18px 高的草；这里玩家 48px、草 30px）
Core.P = {
	rowStep: 12, colStep: 16, jitter: 3,          // 排布：行距、列距、横向抖动
	edgeNoise: 0.24,                               // 草地轮廓的噪声幅度(平滑后场值单位)
	darkRate: 0.12,                                // 静止时就暗一档的草簇比例(内部有点层次)
	shadowAlpha: 0.32, shadowFade: 0.3, shadowSmear: 0.06,   // 草地下的阴影：半透明黑；从边缘往里在这段场值内由 0 加深到 shadowAlpha(边上不留一条暗带)；涂抹点再深一点
	edgeHeight: 0.5, edgeDepth: 0.45,              // 最外圈草簇的高度比例，往里在这段场值内逐渐长到 1(边上像从地面长起来)
	dyJitter: 2,                                   // 每簇草相对排序线上下错开画的像素(打散整排草根的直线)
	fringeBand: 0.24, fringeRate: 0.6,             // 草地外沿：场值差这么多以内的地方，按这个比例撒小草簇
	// 倾倒目标
	zoneX: 19, zoneY0: -6, zoneY1: 16, leanMax: 11, leanFadeX: 10, leanFadeY: 8, leanMidY: 5,
	frontDy: -1, frontX: 14, frontClamp: 3,        // 脚前面的草最多倒 3px，继续挡住腿
	// 弹簧
	springHz: 2.6, damping: 0.22, leanClamp: 13,
	// 踩扁
	pressX: 11, pressY0: -16, pressY1: -1, pressRise: 0.12, pressFall: 0.7, flatten: 0.67,
	// 前排遮挡时变矮：草尖不超过脚底以上 faceClear 像素(帖子：前排草矮一点，脸露出来)
	coverX: 26, coverY: 24, coverRamp: 6, coverRise: 0.05, coverTau: 0.35, faceClear: 22,
	// 沙沙抖动
	rustleLean: 2.4, rustleGap: 0.7, rustleHold: 0.5, shakeAmp: 2.1, shakeFreq: 55, shakeLen: 0.35,
	// 遮住下半身
	tipShow: 2, smoothR: 2, maxHide: 24, crumb: 16,
	hideRatio: 0.5, faceRatio: 0.45,               // 按角色自己的身高：最多藏一半；前排草压到身高的 45%(玩家 49px → 24 行、22px，矮的史莱姆按比例少藏)
	// 武器挥砍：刀身(判定框长轴)扫过草簇身体中间那一点就算砍到
	bladePad: 8,                                   // 刀身两侧多算几像素(草簇有宽度)
	bluntKick: 320,                                // 钝器：横向冲量(像素/秒)，弹簧把草打到一边再弹回来
	cutLow: 0.2, cutRand: 0.12, cutMin: 4, cutMax: 9,   // 锐器：剩下的草茬高度 = 静止高度 × (0.2~0.32)，夹在 4~9 像素
	clipCount: 18,                                 // 砍断的上半截拆成多少粒草屑
	regrow: 0,                                     // 砍断后多少秒长回来(0 = 这次进图不再长，换图回来重铺)
	rehit: 12,                                     // 同一颗刀身子弹隔这么多帧可以再次打到同一簇(旋风斩每圈都打得到；普攻一刀约 11 帧不受影响)
	// 燃烧
	burnTime: 3,                                   // 点着后烧多少秒变成焦黑草茬
	spreadAfter: 0.4, spreadRadius: 20, spreadRate: 2.2,   // 着了 0.4 秒后开始引燃 20px 内的邻簇(每簇每秒的引燃率)
	emberRate: 0.06,                               // 每簇燃烧的草每帧冒火星的几率
	scorchAlpha: 0.5,                              // 烧过的地面焦痕(阴影加深到这么黑)
	wetTime: 8,                                    // 被冰/水浇过的草湿多少秒(这期间点不着、火也蔓延不过来)
	rainDouse: 1.5,                                // 下雨时每簇正在烧的草每秒被浇灭的几率(约一秒内灭)
	scaldDamage: 6,                                // 站在着火的草里：每 15 帧烫伤一次(结算同炎上，ex_burningEffect)；每秒 50% 几率被点着(ex_playerBurning(4,2)，同熔浆，可叠加)
	scaldBurnChance: 0.5,
	witherSteps: 8, burnShrink: 0.5, burnStep: 2,  // 烧的过程分几档变色(档位变了才重画)；最多烧矮多少；烧矮按几像素一档
	fireRedrawEvery: 4,                            // 烧出来的变化(变矮、变色)每条草条最多隔几帧重画一次，按草条编号错开帧(1 = 每帧)。
	                                               // 同时点着的草会同步变档，不错开就挤在同一帧全部重画；火苗、火星、被推被砍、烧成焦草茬不受影响
	glowRadius: 96, glowGain: 0.6,                 // 暗图里每簇着火的草的光(交给 Shiroin_GpuLighting，48px 一格合并：烧满一格约半径 144、亮度 1.2；72 时照不到旁边的草)
};
Core.P0 = Object.assign({}, Core.P);

//-----------------------------------------------------------------------------
// 样式：不同图块的草长得不一样。start() 不指定 style 时按地图的图块集自动选，都对不上用森林
//   forest  13 号图那种户外高草(约 30px，到玩家脖子)
//   ruins   37 号图遗迹迷宫(图块 15)：矮草 16~19px，按地面亮/暗两种草地分两套色板；草少，烧得快(1.8 秒)、变色只分 4 档、只用小火
// ch：精灵表每格高；classes：精灵表里按内容高度分 [≥ 高草簇, ≥ 外沿小草簇, 其余草茬]
// tones：地面草是 A2 的第几种自动图块(0~31) → 第几套色板(精灵表每 3 行一套，0 亮 / 1 暗)；lum：每套色板最暗/最亮色，枯萎、烧焦按亮度取色时映射到森林色板的亮度范围
//-----------------------------------------------------------------------------
Core.STYLES = {
	forest: { name: 'forest', sheet: 'TallGrass_Forest01', ch: 32, classes: [18, 9], flameBig: 0.5, P: {} },
	// 黑暗森林(图块 20：迷いの森、尼伯龙根)：图块 18 的暗色版，草簇形状、高度、手感、燃烧都和森林一样，只换色板
	darkForest: {
		name: 'darkForest', tilesets: [20], sheet: 'TallGrass_DarkForest01', ch: 32, classes: [18, 9], flameBig: 0.5,
		lum: [['#0e1e07', '#649f4c']],
		lightenTo: '#84bd6a',
		specks: ['#649f4c', '#78b45e', '#508636'],
		P: {},
	},
	ruins: {
		name: 'ruins', tilesets: [15], sheet: 'TallGrass_Ruins01', ch: 24, classes: [14, 7], flameBig: 0,
		tones: { 14: 0, 24: 0, 15: 1, 25: 1 },
		lum: [['#373617', '#d3ce60'], ['#1c1e0d', '#827f2b']],
		lightenTo: '#e0dc78',
		specks: ['#d3ce60', '#b5ac42', '#e0dc78'],
		floorOnly: true,   // 草根只长在能走的格子上(遗迹的草地挨着墙、水、地图外的黑色区域，毛边和外沿小草簇不能长到那上面去)
		P: {
			leanMax: 8, leanClamp: 9, frontClamp: 2, rustleLean: 1.8, shakeAmp: 1.6, clipCount: 12,
			burnTime: 1.8, witherSteps: 4, burnStep: 3,
			glowRadius: 72, glowGain: 0.5,
		},
	},
};
Core.style = Core.STYLES.forest;
Core.hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
Core.lumRgb = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
Core.FOREST_LUM = [Core.lumRgb(0x35, 0x5a, 0x14), Core.lumRgb(0xc2, 0xf4, 0x74)];   // 森林色板最暗/最亮的亮度
Core.useStyle = function(s) {
	s = typeof s === 'string' ? Core.STYLES[s] : s;
	s = s || Core.STYLES.forest;
	Core.style = s;
	Core.P = Object.assign({}, Core.P0, s.P || {});
	Core.CH = s.ch || 32;
	// 每套色板的亮度换算 L' = a + b × L
	Core._lum = (s.lum || []).map(pair => {
		const lo = Core.lumRgb(...Core.hexRgb(pair[0])), hi = Core.lumRgb(...Core.hexRgb(pair[1]));
		const b = (Core.FOREST_LUM[1] - Core.FOREST_LUM[0]) / Math.max(1, hi - lo);
		return [Core.FOREST_LUM[0] - lo * b, b];
	});
	const lt = Core.hexRgb(s.lightenTo || '#c2f474');
	Core._lightenTo = lt;
	Core._specks = s.specks ? s.specks.map(h => { const c = Core.hexRgb(h); return (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; }) : Core.SPECK_COLORS;
	Core._witherCache.clear();
	return s;
};
// 按图块集选样式
Core.styleForTileset = function(tilesetId) {
	for (const k in Core.STYLES) {
		const s = Core.STYLES[k];
		if (s.tilesets && s.tilesets.indexOf(tilesetId) >= 0) return s;
	}
	return Core.STYLES.forest;
};
// 像素亮度(换算到森林色板的范围)：枯萎、烧焦按它取色
Core.lumOf = function(q, tone) {
	const L = Core.lumRgb(q & 255, (q >>> 8) & 255, (q >>> 16) & 255);
	const m = Core._lum && Core._lum[tone | 0];
	return m ? m[0] + m[1] * L : L;
};
// 烧到 bp(0~1) 时的变色档位：烧到 92% 时已经全黑
Core.witherStep = function(bp) {
	const n = Core.P.witherSteps || 8;
	return bp > 0 ? Math.round(Math.min(1, bp / 0.92) * n) / n : 0;
};

Core.rng = function(seed) {
	let s = seed >>> 0;
	return function() {
		s = (s + 0x6D2B79F5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

Core.hash2 = function(x, y, seed) {
	let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// 平滑值噪声 0..1
Core.noise = function(x, y, seed) {
	const x0 = Math.floor(x), y0 = Math.floor(y);
	let fx = x - x0, fy = y - y0;
	fx = fx * fx * (3 - 2 * fx);
	fy = fy * fy * (3 - 2 * fy);
	const h = Core.hash2;
	const a = h(x0, y0, seed), b = h(x0 + 1, y0, seed), c = h(x0, y0 + 1, seed), d = h(x0 + 1, y0 + 1, seed);
	return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
};

// 草地场值：区域格子(0/1)在格子中心之间做 smoothstep 插值 → 直边仍在格子边上、外凸角变圆、内凹角补满
Core.field = function(isGrass, px, py) {
	const T = Core.TILE;
	const fx = px / T - 0.5, fy = py / T - 0.5;
	const x0 = Math.floor(fx), y0 = Math.floor(fy);
	let ax = fx - x0, ay = fy - y0;
	ax = ax * ax * (3 - 2 * ax);
	ay = ay * ay * (3 - 2 * ay);
	const g00 = isGrass(x0, y0) ? 1 : 0, g10 = isGrass(x0 + 1, y0) ? 1 : 0;
	const g01 = isGrass(x0, y0 + 1) ? 1 : 0, g11 = isGrass(x0 + 1, y0 + 1) ? 1 : 0;
	return (g00 * (1 - ax) + g10 * ax) * (1 - ay) + (g01 * (1 - ax) + g11 * ax) * ay;
};

// 带噪声的草地轮廓：两层噪声叠出不规则的毛边
Core.edgeOffset = function(px, py, seed) {
	const n = Core.noise(px / 22, py / 22, seed) * 0.6 + Core.noise(px / 9, py / 9, seed + 7) * 0.28 + Core.noise(px / 4, py / 4, seed + 13) * 0.12;
	return (n - 0.5) * 2 * Core.P.edgeNoise;
};
Core.inside = function(isGrass, px, py, seed) {
	return Core.field(isGrass, px, py) + Core.edgeOffset(px, py, seed) > 0.5;
};

// 精灵表(RGBA 字节)切成每种草簇 × 是否镜像 × 明暗档 的 Uint32 像素。
// 精灵表每 3 行(正常 / 暗一 / 暗二)是一套色板；有几套(遗迹：亮草地、暗草地)就切几遍，第 k 套的草簇编号排在 k × 种数之后
Core.buildImages = function(rgba, sheetW, sheetH) {
	const CW = Core.CW, CH = Core.CH;
	const nv = Math.floor(sheetW / CW), rows = Math.floor(sheetH / CH);
	const ns = Math.min(Core.SHADES, rows), nt = Math.max(1, Math.floor(rows / Core.SHADES));
	const src = new Uint32Array(rgba.buffer, rgba.byteOffset, (rgba.byteLength / 4) | 0);
	const variants = [];
	for (let tone = 0; tone < nt; tone++) for (let v = 0; v < nv; v++) {
		const flips = [];
		let top = CH;
		for (let f = 0; f < 2; f++) {
			const shades = [];
			for (let s = 0; s < ns; s++) {
				const pix = new Uint32Array(CW * CH);
				for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
					const sx = v * CW + (f ? CW - 1 - x : x), sy = (tone * ns + s) * CH + y;
					const p = src[sy * sheetW + sx];
					if ((p >>> 24) < 128) continue;
					pix[y * CW + x] = p | 0xff000000;
					if (y < top) top = y;
				}
				shades.push(pix);
			}
			while (shades.length < Core.SHADES) shades.push(shades[shades.length - 1]);
			flips.push(shades);
		}
		// 烧焦版(只用正常明暗)：按亮度换成炭黑色板
		const charred = flips.map(sh => {
			const src0 = sh[0], out = new Uint32Array(src0.length);
			for (let i = 0; i < src0.length; i++) {
				const q = src0[i];
				if (!q) continue;
				const L = Core.lumOf(q, tone);
				out[i] = Core.CHAR_RAMP[L < 90 ? 0 : L < 125 ? 1 : L < 165 ? 2 : 3];
			}
			return out;
		});
		variants.push({ flips: flips, charred: charred, top: top, h: CH - top, tone: tone });
	}
	return variants;
};

Core.CHAR_RAMP = [0xff101114, 0xff191d23, 0xff242a32, 0xff323b46];   // #141110 #231d19 #322a24 #463b32 (ABGR)

// 烧的时候草先快速枯黄、再转褐、最后发黑：按原像素亮度在三条色板里取色(保留原来的明暗)，按进度 k(0~1) 两两混合
Core.WITHER_YELLOW = ['#6b5a17', '#8c7621', '#ad942c', '#c9af3e', '#e0c95a', '#f0e08a'];
Core.WITHER_BROWN = ['#3a2a12', '#553d1a', '#6e5122', '#86662c', '#9c7b38'];
Core.WITHER_STEPS = [0.3, 0.7];   // k < 0.3 绿→黄；0.3~0.7 黄→褐；0.7~1 褐→炭黑
Core._witherCache = new Map();
Core.witherColor = function(p, k, tone) {
	if (k <= 0) return p;
	const key = (p * 17 + Math.round(k * 16)) * 4 + (tone | 0);
	let c = Core._witherCache.get(key);
	if (c !== undefined) return c;
	const rgb = (q) => [q & 255, (q >>> 8) & 255, (q >>> 16) & 255];
	const hexRgb = Core.hexRgb;
	const o = rgb(p), L = Core.lumOf(p, tone);
	const pick = (ramp) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(Math.max(0, Math.min(1, (L - 50) / 170)) * (ramp.length - 1))))];
	const Y = hexRgb(pick(Core.WITHER_YELLOW)), B = hexRgb(pick(Core.WITHER_BROWN));
	const C = rgb(Core.CHAR_RAMP[L < 90 ? 0 : L < 125 ? 1 : L < 165 ? 2 : 3]);
	const [s1, s2] = Core.WITHER_STEPS;
	let a, b, f;
	if (k < s1) { a = o; b = Y; f = k / s1; }
	else if (k < s2) { a = Y; b = B; f = (k - s1) / (s2 - s1); }
	else { a = B; b = C; f = Math.min(1, (k - s2) / (1 - s2)); }
	const m = (i) => Math.round(a[i] + (b[i] - a[i]) * f);
	c = (0xff000000 | (m(2) << 16) | (m(1) << 8) | m(0)) >>> 0;
	Core._witherCache.set(key, c);
	return c;
};

// 排布：o = {width, height(格), isGrass(tx,ty), seed, variants,
//        toneAt(px,py) 可选：这一点的地面用第几套色板；canGrow(tx,ty) 可选：这一格能不能长草(遗迹：能走的格子)}
Core.layout = function(o) {
	const P = Core.P, T = Core.TILE, CW = Core.CW, CH = Core.CH;
	const isGrass = o.isGrass, seed = o.seed | 0;
	const rnd = Core.rng(seed * 7919 + 17);
	// 精灵表里按内容高度区分(森林：≥18 高草簇，9~17 外沿小草簇，≤8 砍断后的草茬；遗迹见 Core.STYLES)，每套色板各一份
	const cls = Core.style.classes || [18, 9];
	const lists = [];
	o.variants.forEach((vv, i) => {
		const tl = lists[vv.tone | 0] || (lists[vv.tone | 0] = { main: [], fringe: [], stub: [] });
		(vv.h >= cls[0] ? tl.main : vv.h >= cls[1] ? tl.fringe : tl.stub).push(i);
	});
	if (!lists[0]) lists[0] = { main: [], fringe: [], stub: [] };
	if (!lists[0].main.length) return { tufts: [], strips: [], bases: [], grid: new Map(), seed: seed, cutList: [], active: [], burning: [], stubV: [], stubT: [] };   // 精灵表没读到高草簇：不铺
	const toneOf = (x, y) => { const k = o.toneAt ? o.toneAt(x, y) | 0 : 0; return lists[k] && lists[k].main.length ? k : 0; };
	const stubV = lists[0].stub;
	let fringeV = lists[0].fringe;
	let minTx = Infinity, minTy = Infinity, maxTx = -1, maxTy = -1;
	for (let ty = 0; ty < o.height; ty++) for (let tx = 0; tx < o.width; tx++) {
		if (!isGrass(tx, ty)) continue;
		if (tx < minTx) minTx = tx; if (tx > maxTx) maxTx = tx;
		if (ty < minTy) minTy = ty; if (ty > maxTy) maxTy = ty;
	}
	const res = { tufts: [], strips: [], bases: [], grid: new Map(), seed: seed, cutList: [], active: [], burning: [], stubV: stubV, stubT: lists.map(l => l ? l.stub : []) };
	if (maxTx < 0) return res;
	const inside = (px, py) => Core.inside(isGrass, px, py, seed);
	const skipFar = P.edgeNoise < 0.5 - P.fringeBand;
	res.isGrass = isGrass;   // 阴影块用到时才画(Core.baseBuf)
	const y0 = Math.floor((minTy * T) / P.rowStep) * P.rowStep + P.rowStep / 2;
	const y1 = (maxTy + 1) * T + P.rowStep;
	for (let y = y0, k = 0; y <= y1; y += P.rowStep, k++) {
		const xs = minTx * T - P.colStep + ((k & 1) ? P.colStep / 2 : 0);
		for (let gx = xs; gx <= (maxTx + 1) * T + P.colStep; gx += P.colStep) {
			const x = Math.round(gx + (rnd() - 0.5) * 2 * P.jitter);
			const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd(), r6 = rnd(), r7 = rnd();
			// 周围四个格子中心都不是草：场值 0，加上噪声(±edgeNoise)也够不到外沿小草簇的门槛，省掉噪声
			// (37 号图草地散在整张图上，包围盒里九成候选点离草很远；随机数已经取过，排布不变)
			if (skipFar) {
				const ax = Math.floor(x / T - 0.5), ay = Math.floor((y - 2) / T - 0.5);
				if (!isGrass(ax, ay) && !isGrass(ax + 1, ay) && !isGrass(ax, ay + 1) && !isGrass(ax + 1, ay + 1)) continue;
			}
			const f = Core.field(isGrass, x, y - 2) + Core.edgeOffset(x, y - 2, seed);
			const tone = lists.length > 1 ? toneOf(x, y - 2) : 0;
			const tuft = (v, h, edge, dark, dy) => res.tufts.push({
				x: x, y: y, v: v, flip: r2 < 0.5 ? 1 : 0, h: Math.max(4, Math.round(h)), dy: dy,
				edge: edge, phase: r3, order: r4, dark: dark, tone: tone,
				lean: 0, vel: 0, side: 0, press: 0, cover: 0, near: 0, cap: 99, target: 0,
				touch: -10, active: false, sig: 0, strip: null, loot: false,
			});
			fringeV = lists[tone].fringe;
			if (o.canGrow && f > 0.5 - P.fringeBand && !o.canGrow(Math.floor(x / T), Math.floor((y - 2) / T))) continue;   // 随机数照样取，不打乱后面的排布
			if (f <= 0.5) {
				// 草地外沿：差一点就进草地的地方稀疏撒小草簇，高草从地面慢慢长起来，不像一刀切的断层
				if (!fringeV.length || f < 0.5 - P.fringeBand || r6 > P.fringeRate) continue;
				const v = fringeV[Math.floor(r1 * fringeV.length)];
				tuft(v, o.variants[v].h * (0.75 + 0.25 * r7), true, 0, Math.round((r5 - 0.5) * 2 * (P.dyJitter + 1)));
				continue;
			}
			const depth = Math.max(0, Math.min(1, (f - 0.5) / P.edgeDepth));
			const mv = lists[tone].main;
			const v = mv[Math.floor(r1 * mv.length)];
			const hs = (P.edgeHeight + (1 - P.edgeHeight) * depth * depth * (3 - 2 * depth)) * (depth < 1 ? 0.88 + 0.12 * r7 : 1);
			const edge = !inside(x, y - 14) || !inside(x - 12, y - 2) || !inside(x + 12, y - 2) || !inside(x, y + 6);
			tuft(v, o.variants[v].h * hs, edge, !edge && r5 < P.darkRate ? 1 : 0, Math.round((r6 - 0.5) * 2 * (edge ? P.dyJitter + 1 : P.dyJitter)));
		}
	}
	// 同一行(同一个草根 y)按 x 连成一条，隔太远就断开 —— 一条就是一个精灵，和角色按 y 排序
	const rows = new Map();
	for (const t of res.tufts) {
		if (!rows.has(t.y)) rows.set(t.y, []);
		rows.get(t.y).push(t);
	}
	const pad = Math.ceil(P.leanClamp + P.shakeAmp) + 1;
	for (const [y, list] of rows) {
		list.sort((a, b) => a.x - b.x);
		let cur = null;
		for (const t of list) {
			if (!cur || t.x - cur.tufts[cur.tufts.length - 1].x > P.colStep * 4) {
				cur = { y: y, tufts: [], x0: 0, w: 0, h: CH + Core.EXT, buf: null, dirty: true, L: res };
				res.strips.push(cur);
			}
			cur.tufts.push(t);
			t.strip = cur;
		}
	}
	for (const s of res.strips) {
		const first = s.tufts[0].x, last = s.tufts[s.tufts.length - 1].x;
		s.x0 = first - Core.ROOT_X - pad;
		s.w = last - first + CW + pad * 2;
		s.tufts.sort((a, b) => a.order - b.order);   // 同一行里随机先后，别让重叠方向一边倒
	}
	res.strips.sort((a, b) => a.y - b.y);
	res.strips.forEach((s, k) => { s.k = k; });   // 草条编号：燃烧时的重画按它错开帧(见 TG.updateSprites)
	res.tufts.forEach((t, i) => { t.i = i; });   // 编号：砍草记录按它存
	// 网格索引：按草根所在格子分桶，找推草的角色附近的草簇
	for (const t of res.tufts) {
		const key = Math.floor(t.y / T) * 4096 + Math.floor(t.x / T);
		if (!res.grid.has(key)) res.grid.set(key, []);
		res.grid.get(key).push(t);
	}
	// 地面阴影：按 8 连通的草地格子分块，每块一张
	const seen = new Set();
	for (let ty = minTy; ty <= maxTy; ty++) for (let tx = minTx; tx <= maxTx; tx++) {
		const k0 = ty * 4096 + tx;
		if (!isGrass(tx, ty) || seen.has(k0)) continue;
		let bx0 = tx, by0 = ty, bx1 = tx, by1 = ty;
		const stack = [[tx, ty]];
		seen.add(k0);
		while (stack.length) {
			const [cx, cy] = stack.pop();
			if (cx < bx0) bx0 = cx; if (cx > bx1) bx1 = cx; if (cy < by0) by0 = cy; if (cy > by1) by1 = cy;
			for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
				const nx = cx + dx, ny = cy + dy, k = ny * 4096 + nx;
				if (seen.has(k) || !isGrass(nx, ny)) continue;
				seen.add(k);
				stack.push([nx, ny]);
			}
		}
		// 再切成 2×2 格的小块：砍草擦阴影时只重传被擦的那一块
		const X0 = bx0 * T - 12, Y0 = by0 * T - 12, X1 = (bx1 + 1) * T + 12, Y1 = (by1 + 1) * T + 12, C = Core.BASE_CHUNK;
		for (let cy = Y0; cy < Y1; cy += C) for (let cx = X0; cx < X1; cx += C) {
			res.bases.push({ x0: cx, y0: cy, w: Math.min(C, X1 - cx), h: Math.min(C, Y1 - cy), buf: null, dirty: false });
		}
	}
	return res;
};

// 草地下的阴影(帖子：草簇之间的缝看成纵深，被踩扁的地方露出暗处)。半透明黑，透出底下的地面。
// 缓冲只存 alpha(Uint8，每像素 1 字节；37 号图 300 块阴影整图常驻 1.9MB，存 RGBA 要 7.7MB)，传纹理时再展开成黑色
Core.shadowColor = function(a) {
	return Math.round(Math.max(0, Math.min(1, a)) * 255);
};
// 阴影块的缓冲：第一次用到(进屏幕、砍草擦阴影、烧焦)才画。37 号图 300 块一次画完要 46ms(Mac)，进图会卡一下
Core.baseBuf = function(L, b) {
	return b.buf || Core.drawBase(b, L.isGrass, L.seed);
};
Core.drawBase = function(base, isGrass, seed) {
	base.used = false;
	const buf = base.buf || (base.buf = new Uint8Array(base.w * base.h));
	buf.fill(0);
	const P = Core.P, T = Core.TILE;

	// 场值按 2×2 像素一块算(进图时一次性的开销减到约四分之一)；毛边大半被草根盖住，看不出差别
	const row = new Float32Array(base.w);
	for (let y = 0; y < base.h; y++) {
		const py = base.y0 + y;
		if ((y & 1) === 0) {
			const ty0 = Math.floor(py / T - 0.5);
			for (let x = 0; x < base.w; x += 2) {
				const px = base.x0 + x;
				const tx0 = Math.floor(px / T - 0.5);
				// 周围四个格子中心全是草 / 全不是草：场值是 1 / 0，加上噪声也越不过 0.5，省掉噪声
				const n = (isGrass(tx0, ty0) ? 1 : 0) + (isGrass(tx0 + 1, ty0) ? 1 : 0) + (isGrass(tx0, ty0 + 1) ? 1 : 0) + (isGrass(tx0 + 1, ty0 + 1) ? 1 : 0);
				const f = n === 0 ? 0 : n === 4 ? 1 : Core.field(isGrass, px, py) + Core.edgeOffset(px, py, seed);
				row[x] = f;
				if (x + 1 < base.w) row[x + 1] = f;
			}
		}
		for (let x = 0; x < base.w; x++) {
			const px = base.x0 + x;
			const f = row[x];
			if (f <= 0.5) continue;
			const k = Math.min(1, (f - 0.5) / P.shadowFade), fade = k * k * (3 - 2 * k);
			const smear = Core.hash2(px >> 1, py, seed + 3) < 0.18 ? P.shadowSmear : 0;   // 一点涂抹
			buf[y * base.w + x] = Core.shadowColor((P.shadowAlpha + smear) * fade);
			base.used = true;
		}
	}
	return buf;
};

// 草簇当前的画法：明暗档、画出的高度、倾斜量
Core.visual = function(t, now) {
	const P = Core.P;
	const p = t.press, s = p * p * (3 - 2 * p);
	// 燃烧中：烧得越久越矮(最后剩一半)、越暗；被浇灭的草停在浇灭那一刻(t.singeBp)
	const bp = t.burning ? Math.min(1, (now - t.burnAt) / P.burnTime) : (t.singed ? t.singeBp : 0);
	const shade = Math.min(Core.SHADES - 1, (p > 0.6 ? 2 : (p > 0.3 ? 1 : 0)) + t.dark);
	// 枯萎进度：烧到 92% 时已经全黑(森林分 8 档、遗迹 4 档，档位变了才重画)
	const wither = Core.witherStep(bp);
	let hh = t.h * (1 - P.flatten * s);
	if (bp > 0) hh = Math.max(2, Math.round(hh * (1 - P.burnShrink * Math.pow(bp, 1.3)) / P.burnStep) * P.burnStep);   // 烧矮按 burnStep 像素一档，少重画
	if (t.cover > 0 && t.cap < hh) hh -= (hh - t.cap) * t.cover;
	const h2 = Math.max(1, Math.round(hh));
	const age = now - t.touch;
	const shake = age >= 0 && age < P.shakeLen ? P.shakeAmp * Math.sin(age * P.shakeFreq + t.phase * 6) * (1 - age / P.shakeLen) : 0;
	// 砍断的草茬：只画原图最底下 cutH 行(不压缩，切口就是叶片的横截面)，几乎不晃
	// 砍断着火的草：草茬保留砍下那一刻的枯萎颜色(t.wither)
	if (t.cut) return t.stubV >= 0
		? { shade: Math.min(Core.SHADES - 1, t.dark), h2: t.cutH, L: (t.lean + shake) * 0.3, stub: t.stubV, charred: !!t.charred, wither: t.wither || 0 }
		: { shade: Math.min(Core.SHADES - 1, t.dark), h2: t.cutH, L: (t.lean + shake) * 0.3, crop: true, charred: !!t.charred, wither: t.wither || 0 };
	return { shade: shade, h2: h2, L: t.lean + shake, wither: wither };
};

Core.rowShift = function(L, i, h2) {
	if (Math.abs(L) < 0.5 || h2 <= 1) return 0;
	return Math.round(L * Math.pow((h2 - 1 - i) / (h2 - 1), 1.6));
};

Core.signature = function(t, vis) {
	let h = vis.shade * 131 + vis.h2 + (vis.crop ? 7919 : 0) + (vis.stub !== undefined ? 104729 * (vis.stub + 1) : 0) + (vis.charred ? 1299709 : 0) + Math.round((vis.wither || 0) * 16) * 15485863;
	for (let i = 0; i < vis.h2; i++) h = (Math.imul(h, 31) + Core.rowShift(vis.L, i, vis.h2) + 64) | 0;
	return h;
};

// 把一簇草按当前画法画进 buf(宽 bw 高 bh)。ox = 草簇格子左缘的列，baseRow = 草根那一行；images = 精灵表切出来的全部草簇
Core.drawTuft = function(buf, bw, bh, ox, baseRow, images, t, vis) {
	const CW = Core.CW;
	const img = images[vis.stub !== undefined ? vis.stub : t.v];
	const pix = vis.charred ? img.charred[t.flip] : img.flips[t.flip][vis.shade];
	const top = Core.CH - t.h;                 // 草簇在格子里的上缘(已按高度比例缩过)
	const srcTop = img.top, srcH = img.h;
	const h2 = vis.h2;
	for (let i = 0; i < h2; i++) {
		const dy = baseRow - (h2 - 1) + i;
		if (dy < 0 || dy >= bh) continue;
		// 行重采样：保留最底行；先按静止高度 t.h 缩，再按踩扁/遮挡后的 h2 缩。草茬直接取原图最底下几行
		let sr;
		if (vis.stub !== undefined) sr = srcTop + i;              // 草茬原样画
		else if (vis.crop) sr = srcTop + srcH - h2 + i;
		else {
			const ri = h2 === 1 ? t.h - 1 : Math.round(i * (t.h - 1) / (h2 - 1));
			sr = srcTop + (t.h === 1 ? srcH - 1 : Math.round(ri * (srcH - 1) / (t.h - 1)));
		}
		const sh = Core.rowShift(vis.L, i, h2);
		const so = sr * CW, x0 = ox + sh, row = dy * bw;
		for (let c = 0; c < CW; c++) {
			const p = pix[so + c];
			if (p === 0) continue;
			if (vis.charred && Core.hash2(c >> 1, t.i, 91) < 0.4) continue;   // 焦草茬每簇随机少四成茎，别排成一行行黑道
			const xx = x0 + c;
			if (xx >= 0 && xx < bw) buf[row + xx] = vis.wither && !vis.charred ? Core.witherColor(p, vis.wither, img.tone) : p;
		}
	}
	return top;
};

Core.drawStrip = function(strip, images, now) {
	const buf = strip.buf || (strip.buf = new Uint32Array(strip.w * strip.h));
	buf.fill(0);
	for (const t of strip.tufts) {
		const vis = Core.visual(t, now);
		Core.drawTuft(buf, strip.w, strip.h, t.x - Core.ROOT_X - strip.x0, Core.CH - 1 + t.dy, images, t, vis);
		t.sig = Core.signature(t, vis);
	}
	strip.dirty = false;
	if (strip.fireDirty) { strip.fireDirty = false; if (strip.L.fireSet) strip.L.fireSet.delete(strip); }   // 等着限频重画的这次也画掉了
	return buf;
};

// 弹簧一步。pushers = [{x, y}] 地图像素(脚底中点、脚底线)
Core.step = function(L, pushers, now, dt, events) {
	const P = Core.P, T = Core.TILE;
	const active = L.active || (L.active = []);
	for (const pu of pushers) {
		const tx = Math.floor(pu.x / T), ty = Math.floor(pu.y / T);
		for (let gy = ty - 1; gy <= ty + 1; gy++) for (let gx = tx - 1; gx <= tx + 1; gx++) {
			const list = L.grid.get(gy * 4096 + gx);
			if (!list) continue;
			for (const t of list) {
				if (t.active) continue;
				const dx = t.x - pu.x, dy = t.y - pu.y;
				if (Math.abs(dx) < P.coverX + 2 && dy > P.pressY0 - 2 && dy < P.coverY + 2) {
					t.active = true;
					active.push(t);
				}
			}
		}
	}
	const w = 2 * Math.PI * P.springHz;
	for (let i = active.length - 1; i >= 0; i--) {
		const t = active[i];
		let target = 0, bestAbs = 0, pressed = false, near = 0, inZone = false, sideDx = 0, cap = 99;
		for (const pu of pushers) {
			const dx = t.x - pu.x, dy = t.y - pu.y, adx = Math.abs(dx);
			if (adx < P.zoneX && dy > P.zoneY0 && dy < P.zoneY1) {
				inZone = true;
				if (!t.side) t.side = dx > 0 ? 1 : (dx < 0 ? -1 : (t.phase < 0.5 ? -1 : 1));
				let tg = t.side * P.leanMax * Math.min(1, (P.zoneX - adx) / P.leanFadeX) *
					Math.min(1, (P.zoneY1 - Math.abs(dy - P.leanMidY)) / P.leanFadeY);
				if (dy > P.frontDy && adx < P.frontX) tg = Math.max(-P.frontClamp, Math.min(P.frontClamp, tg));
				if (Math.abs(tg) > bestAbs) { bestAbs = Math.abs(tg); target = tg; sideDx = dx; }
			}
			if (!t.edge && !t.cut && adx < P.pressX && dy > P.pressY0 && dy <= P.pressY1) pressed = true;
			if (dy >= 0) {
				const n = Math.max(0, Math.min(1, (P.coverX - adx) / P.coverRamp)) *
					Math.max(0, Math.min(1, (P.coverY - dy) / P.coverRamp));
				const face = pu.face || P.faceClear;
				if (n > 0 && face + dy < cap) cap = face + dy;
				if (n > near) near = n;
			}
		}
		if (!inZone) t.side = 0;
		t.target = target;
		const acc = w * w * (target - t.lean) - 2 * P.damping * w * t.vel;
		t.vel += acc * dt;
		t.lean += t.vel * dt;
		if (t.lean > P.leanClamp) { t.lean = P.leanClamp; if (t.vel > 0) t.vel = 0; }
		if (t.lean < -P.leanClamp) { t.lean = -P.leanClamp; if (t.vel < 0) t.vel = 0; }
		t.press = pressed ? Math.min(1, t.press + dt / P.pressRise) : Math.max(0, t.press - dt / P.pressFall);
		const dc = near - t.cover;
		t.cover += dc > 0 ? Math.min(dc, dt / P.coverRise) : Math.max(dc, -dt / P.coverTau);
		t.near = near;
		if (cap < 99) t.cap = cap;
		if (Math.abs(target) > P.rustleLean) {
			if (now - t.touch > P.rustleGap) {
				t.touch = now;
				if (events) events.push(t);
			} else {
				t.touch = Math.max(t.touch, now - P.rustleHold);
			}
		}
		const vis = Core.visual(t, now);
		const sig = Core.signature(t, vis);
		if (sig !== t.sig) t.strip.dirty = true;
		const resting = target === 0 && !pressed && near === 0 && Math.abs(t.lean) < 0.05 && Math.abs(t.vel) < 0.05 &&
			t.press === 0 && t.cover < 0.001 && now - t.touch > P.shakeLen;
		if (resting) {
			t.lean = 0; t.vel = 0; t.cover = 0; t.side = 0;
			t.active = false;
			active[i] = active[active.length - 1];
			active.pop();
			if (Core.signature(t, Core.visual(t, now)) !== t.sig) t.strip.dirty = true;
		}
	}
};

// 砍掉的草下面不再有草荫：以草根为中心的椭圆里把阴影擦淡(中心剩 15%，往外渐变回原样)
Core.eraseShadow = function(L, x, y) {
	const rx = 11, ry = 8;
	for (const b of L.bases) {
		if (x + rx < b.x0 || x - rx >= b.x0 + b.w || y + ry < b.y0 || y - ry >= b.y0 + b.h) continue;
		if (!b.buf && L.isGrass) Core.baseBuf(L, b);
		if (!b.buf) continue;
		for (let yy = Math.max(0, Math.floor(y - ry - b.y0)); yy <= Math.min(b.h - 1, Math.ceil(y + ry - b.y0)); yy++) {
			for (let xx = Math.max(0, Math.floor(x - rx - b.x0)); xx <= Math.min(b.w - 1, Math.ceil(x + rx - b.x0)); xx++) {
				const dx = (b.x0 + xx + 0.5 - x) / rx, dy = (b.y0 + yy + 0.5 - y) / ry, d = dx * dx + dy * dy;
				if (d >= 1) continue;
				const i = yy * b.w + xx, a = b.buf[i];
				if (!a) continue;
				const keep = 0.15 + 0.85 * d * d;
				b.buf[i] = Math.round(a * keep);
				b.dirty = true;
			}
		}
	}
};

Core.activate = function(L, t) {
	if (t.active) return;
	t.active = true;
	(L.active || (L.active = [])).push(t);
};

// 刀身扫过：seg0 → seg1 = 上一帧和这一帧的刀身线段 [ax, ay, bx, by](地图像素)，中间按每 6 像素插一段。
// 草簇的受击点 = 草根往上画出高度的一半(和画面上刀扫过草身对得上)。
// hits = Map(草簇 → 上次被这把刀打到的帧)，frame = 现在的帧：隔 P.rehit 帧以内不重复算
// cb(t, dir)：dir = 刀在这一点的移动方向的横向分量正负(朝右 +1)；刀几乎竖着走时退回按离 awayX 的左右
Core.bladeHits = function(L, seg0, seg1, hits, awayX, cb, frame) {
	const P = Core.P, T = Core.TILE;
	const move = Math.max(Math.hypot(seg1[0] - seg0[0], seg1[1] - seg0[1]), Math.hypot(seg1[2] - seg0[2], seg1[3] - seg0[3]));
	const K = Math.max(1, Math.ceil(move / 6));
	const pad = P.bladePad;
	const minX = Math.min(seg0[0], seg0[2], seg1[0], seg1[2]) - pad - 2, maxX = Math.max(seg0[0], seg0[2], seg1[0], seg1[2]) + pad + 2;
	const minY = Math.min(seg0[1], seg0[3], seg1[1], seg1[3]) - pad - 2, maxY = Math.max(seg0[1], seg0[3], seg1[1], seg1[3]) + pad + Core.CH;
	for (let gy = Math.floor(minY / T); gy <= Math.floor(maxY / T); gy++) for (let gx = Math.floor(minX / T); gx <= Math.floor(maxX / T); gx++) {
		const list = L.grid.get(gy * 4096 + gx);
		if (!list) continue;
		for (const t of list) {
			const last = hits.get(t);
			if (last !== undefined && frame - last < P.rehit) continue;
			const hh = t.cut ? t.cutH : t.h;
			const px = t.x, py = t.y + t.dy - hh * 0.5;
			if (px < minX || px > maxX || py < minY || py > maxY) continue;
			let best = Infinity, bu = 0;
			for (let k = 0; k <= K; k++) {
				const f = k / K;
				const ax = seg0[0] + (seg1[0] - seg0[0]) * f, ay = seg0[1] + (seg1[1] - seg0[1]) * f;
				const bx = seg0[2] + (seg1[2] - seg0[2]) * f, by = seg0[3] + (seg1[3] - seg0[3]) * f;
				const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
				const u = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2));
				const d = Math.hypot(ax + vx * u - px, ay + vy * u - py);
				if (d < best) { best = d; bu = u; }
			}
			if (best > pad) continue;
			hits.set(t, frame);
			const mx = (seg1[0] + (seg1[2] - seg1[0]) * bu) - (seg0[0] + (seg0[2] - seg0[0]) * bu);
			const my = (seg1[1] + (seg1[3] - seg1[1]) * bu) - (seg0[1] + (seg0[3] - seg0[1]) * bu);
			const dir = Math.abs(mx) > 0.35 * Math.hypot(mx, my) ? Math.sign(mx) : (px >= awayX ? 1 : -1);
			cb(t, dir);
		}
	}
};

// 砍断：返回被砍掉那一截的像素(拆成草屑用)，[{dx 离草根中心, z 离地高度, c 颜色}]，按 clipCount 均匀抽样
Core.cutTuft = function(t, images, now, rnd) {
	const P = Core.P, CW = Core.CW, L = t.strip.L;
	const img = images[t.v];
	const vis = Core.visual(t, now);
	// 有草茬图就换成草茬(随机一种)，没有就截原图最底下几行
	t.stubV = Core.stubOf(L, t);
	const cutH = t.stubV >= 0 ? images[t.stubV].h : Math.max(P.cutMin, Math.min(P.cutMax, Math.round(t.h * (P.cutLow + P.cutRand * rnd()))));
	const pix = img.flips[t.flip][vis.shade];
	const out = [];
	const h2 = vis.h2;
	for (let i = 0; i < h2 - cutH; i++) {
		const ri = h2 === 1 ? t.h - 1 : Math.round(i * (t.h - 1) / (h2 - 1));
		const sr = img.top + (t.h === 1 ? img.h - 1 : Math.round(ri * (img.h - 1) / (t.h - 1)));
		const sh = Core.rowShift(vis.L, i, h2);
		for (let c = 0; c < CW; c++) {
			const p = pix[sr * CW + c];
			if (p) out.push({ dx: c - Core.ROOT_X + sh, z: h2 - 1 - i, c: vis.wither ? Core.witherColor(p, vis.wither, img.tone) : p });
		}
	}
	t.cut = true;
	t.cutH = cutH;
	t.cutAt = now;
	L.cutList.push(t);
	Core.eraseShadow(L, t.x, t.y + t.dy - 3);
	t.press = 0;
	t.strip.dirty = true;
	const n = Math.min(P.clipCount, out.length), picks = [];
	for (let k = 0; k < n; k++) picks.push(out[Math.min(out.length - 1, Math.floor((k + rnd()) * out.length / n))]);
	return picks;
};

// 草屑/碎叶粒子：x、y = 地图像素(y 是落地线)，z = 离地高度。全程不透明：寿命最后 30% 缩成 1 像素再消失
Core.PART = { gravity: 300, drag: 0.93, bounce: 0.25, flutter: 18, lighten: 0.45, max: 400 };   // max：同时存在的粒子上限(一刀砍几十簇时后面的少出几粒)
// 颜色往亮部(森林 #c2f474，样式里的 lightenTo)提一点：草屑在草丛前面才看得清
Core.lighten = function(c, k) {
	const r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
	const to = Core._lightenTo || [0xc2, 0xf4, 0x74];
	return (0xff000000 | (Math.round(b + (to[2] - b) * k) << 16) | (Math.round(g + (to[1] - g) * k) << 8) | Math.round(r + (to[0] - r) * k)) >>> 0;
};
Core.spawnClips = function(parts, t, picks, dir, rnd) {
	const room = Core.PART.max - parts.length;
	if (room <= 0) return;
	if (picks.length > room) picks = picks.slice(0, Math.max(3, room));
	for (const p of picks) {
		const r = rnd(), long = r < 0.62;
		parts.push({
			x: t.x + p.dx, y: t.y + t.dy + (rnd() - 0.5) * 4, z: p.z,
			vx: dir * (55 + 110 * rnd()) + (rnd() - 0.5) * 70, vy: (rnd() - 0.5) * 24, vz: 55 + 95 * rnd(),
			c: Core.lighten(p.c, Core.PART.lighten), w: long ? (r < 0.17 ? 3 : 2) : (rnd() < 0.5 ? 1 : 2), h: long ? 1 : 2, tumble: long ? 3 + Math.floor(rnd() * 4) : 0,
			life: 0.6 + 0.45 * rnd(), max: 0, age: 0, bounced: false, ph: rnd() * 6.28,
		});
		parts[parts.length - 1].max = parts[parts.length - 1].life;
	}
};
Core.SPECK_COLORS = [0xff56eda5, 0xff5effbc, 0xff47cf8a];   // ABGR
Core.spawnSpecks = function(parts, t, rnd) {
	if (parts.length >= Core.PART.max) return;
	const n = 2 + Math.floor(rnd() * 3);
	for (let k = 0; k < n; k++) {
		const size = rnd() < 0.4 ? 2 : 1;
		parts.push({
			x: t.x + (rnd() - 0.5) * 10, y: t.y + t.dy + 1, z: t.h * (0.55 + rnd() * 0.4),
			vx: (rnd() - 0.5) * 50 + (t.lean > 0 ? 18 : -18), vy: 0, vz: 35 + rnd() * 45,
			c: (Core._specks || Core.SPECK_COLORS)[Math.floor(rnd() * 3)], w: size, h: size * (rnd() < 0.5 ? 1 : 2), tumble: 0,
			life: 0.4 + rnd() * 0.35, max: 0, age: 0, bounced: false,
		});
		parts[parts.length - 1].max = parts[parts.length - 1].life;
	}
};
Core.stepParticles = function(parts, dt) {
	const G = Core.PART;
	for (let i = parts.length - 1; i >= 0; i--) {
		const p = parts[i];
		p.age += dt;
		p.life -= dt;
		if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
		p.vz -= (p.g !== undefined ? p.g : G.gravity) * dt;
		p.vx *= G.drag; p.vy *= G.drag;
		// 下落时左右飘(草屑轻)
		const fl = p.ph !== undefined && p.vz < 0 && p.z > 0 ? Math.sin(p.age * 14 + p.ph) * G.flutter * dt : 0;
		p.x += p.vx * dt + fl; p.y += p.vy * dt; p.z += p.vz * dt;
		if (p.z <= 0) {
			p.z = 0;
			if (!p.bounced && p.vz < -40) { p.vz = -p.vz * G.bounce; p.bounced = true; }
			else { p.vz = 0; p.vx *= 0.6; p.vy *= 0.6; }
		}
	}
};
// 这一帧的画法：[宽, 高]
Core.particleSize = function(p) {
	if (p.life < p.max * 0.3) return [1, 1];
	if (p.tumble && Math.floor(p.age * 60 / p.tumble) % 2) return [p.h, p.w];
	return [p.w, p.h];
};

// 草茬种类按草簇编号定(不随机)：进图恢复砍草记录时长得和砍的时候一样
Core.stubOf = function(L, t) {
	const list = (L.stubT && L.stubT[t.tone | 0] && L.stubT[t.tone | 0].length) ? L.stubT[t.tone | 0] : L.stubV;
	return list.length ? list[Math.floor(Core.hash2(t.i, 7, L.seed) * list.length)] : -1;
};

// 排布签名：草簇位置、种类、高度、错开量 + 精灵表种数。改了区域、参数或草簇表就变，旧的砍草记录作废
Core.layoutSig = function(L, images) {
	let h = (Math.imul(L.tufts.length, 2654435761) ^ images.length) | 0;
	for (const t of L.tufts) {
		h = Math.imul(h ^ t.x, 16777619);
		h = Math.imul(h ^ t.y, 16777619);
		h = Math.imul(h ^ ((t.v << 16) | (t.h << 4) | (t.dy + 8)), 16777619);
	}
	return h >>> 0;
};

// 按记录恢复砍断的草(进图时、精灵还没建之前)：bits = 每簇 1 位
Core.applyCuts = function(L, images, bits, now, charred, withers) {
	let n = 0;
	for (const t of L.tufts) {
		if (!(bits[t.i >> 3] & (1 << (t.i & 7))) || t.cut) continue;
		if (charred && (charred[t.i >> 3] & (1 << (t.i & 7)))) { Core.charTuft(L, t, images, now); n++; continue; }
		t.stubV = Core.stubOf(L, t);
		t.cut = true;
		t.cutH = t.stubV >= 0 ? images[t.stubV].h : Math.max(Core.P.cutMin, Math.round(t.h * Core.P.cutLow));
		t.cutAt = now;
		if (withers && withers[t.i]) t.wither = withers[t.i] / 16;
		L.cutList.push(t);
		Core.eraseShadow(L, t.x, t.y + t.dy - 3);
		n++;
	}
	return n;
};

//-----------------------------------------------------------------------------
// 燃烧：点着 → 烧 burnTime 秒(边烧边矮、变暗，0.4 秒后引燃邻簇) → 焦黑草茬 + 地面焦痕
//-----------------------------------------------------------------------------
Core.ignite = function(L, t, now) {
	if (t.cut || t.burning || (t.wetUntil && now < t.wetUntil)) return false;
	t.burning = true;
	t.burnAt = now - (t.singed ? t.singeBp * Core.P.burnTime : 0);   // 浇灭过又着：从上次烧到的地方接着烧
	t.singed = false;
	L.burning.push(t);
	// 不标重画：点着那一刻样子没变(没烧过 bp = 0；浇灭过的从 singeBp 接着烧，也一样)，火苗是另外的精灵；
	// 之后变矮变色由 Core.stepFire 比签名接住
	return true;
};
Core.extinguish = function(L, t) {
	if (!t.burning) return;
	t.burning = false;
	const i = L.burning.indexOf(t);
	if (i >= 0) { L.burning[i] = L.burning[L.burning.length - 1]; L.burning.pop(); }
	t.strip.dirty = true;
};
// 冰/水浇到：正在烧的灭掉(停在当时烧到的样子)，不管烧没烧都湿 wetTime 秒。返回 true = 灭了一簇火
Core.douse = function(L, t, now) {
	const P = Core.P;
	t.wetUntil = now + P.wetTime;
	if (!t.burning) return false;
	const bp = Math.min(1, (now - t.burnAt) / P.burnTime);
	Core.extinguish(L, t);
	t.singed = true;
	t.singeBp = bp;
	t.wither = Core.witherStep(bp);   // 之后砍断，草茬也是这个颜色
	return true;
};
Core.STEAM_COLORS = [0xffe0e8e8, 0xffc8d0d0, 0xffb0b8b8];   // 淡灰白(ABGR)
Core.spawnSteam = function(parts, t, rnd) {
	const n = 3 + Math.floor(rnd() * 2);
	for (let k = 0; k < n && parts.length < Core.PART.max; k++) {
		parts.push({
			x: t.x + (rnd() - 0.5) * 12, y: t.y + t.dy + 1, z: t.h * (0.3 + 0.4 * rnd()),
			vx: (rnd() - 0.5) * 14, vy: 0, vz: 18 + rnd() * 16, g: -8,
			c: Core.STEAM_COLORS[Math.floor(rnd() * Core.STEAM_COLORS.length)], w: rnd() < 0.5 ? 2 : 1, h: rnd() < 0.5 ? 2 : 1, tumble: 0,
			life: 0.7 + rnd() * 0.5, max: 0, age: 0, bounced: true, ph: rnd() * 6.28,
		});
		parts[parts.length - 1].max = parts[parts.length - 1].life;
	}
};
Core.neighbors = function(L, t, r) {
	const T = Core.TILE, out = [];
	const tx = Math.floor(t.x / T), ty = Math.floor(t.y / T);
	for (let gy = ty - 1; gy <= ty + 1; gy++) for (let gx = tx - 1; gx <= tx + 1; gx++) {
		const list = L.grid.get(gy * 4096 + gx);
		if (!list) continue;
		for (const u of list) if (u !== t && Math.hypot(u.x - t.x, u.y - t.y) <= r) out.push(u);
	}
	return out;
};
// 烧过的地面：椭圆里阴影加深(焦痕)，和砍草擦淡相反
Core.scorchShadow = function(L, x, y) {
	const rx = 12, ry = 8, A = Core.P.scorchAlpha * 255;
	for (const b of L.bases) {
		if (x + rx < b.x0 || x - rx >= b.x0 + b.w || y + ry < b.y0 || y - ry >= b.y0 + b.h) continue;
		if (!b.buf && L.isGrass) Core.baseBuf(L, b);
		if (!b.buf) continue;
		for (let yy = Math.max(0, Math.floor(y - ry - b.y0)); yy <= Math.min(b.h - 1, Math.ceil(y + ry - b.y0)); yy++) {
			for (let xx = Math.max(0, Math.floor(x - rx - b.x0)); xx <= Math.min(b.w - 1, Math.ceil(x + rx - b.x0)); xx++) {
				const dx = (b.x0 + xx + 0.5 - x) / rx, dy = (b.y0 + yy + 0.5 - y) / ry, d = dx * dx + dy * dy;
				if (d >= 1) continue;
				const i = yy * b.w + xx, a = b.buf[i];
				if (!a) continue;   // 只加深草地范围里原有的阴影，焦痕边缘跟着草地轮廓走
				const want = Math.round(A * (1 - d * d) * (0.6 + 0.6 * Core.noise((b.x0 + xx) / 5, (b.y0 + yy) / 5, 57)));   // 焦痕深浅不匀
				if (want > a) { b.buf[i] = Math.min(255, want); b.dirty = true; }
			}
		}
	}
};
Core.charTuft = function(L, t, images, now) {
	t.stubV = Core.stubOf(L, t);
	t.cut = true;
	t.charred = true;
	t.cutH = t.stubV >= 0 ? images[t.stubV].h : Math.max(Core.P.cutMin, Math.round(t.h * Core.P.cutLow));
	t.cutAt = now;
	L.cutList.push(t);
	Core.scorchShadow(L, t.x, t.y + t.dy - 3);
	t.strip.dirty = true;
};
// 一步燃烧。noSpread：下雨等不让蔓延。onCharred(t)：烧完一簇；onIgnite(t)：引燃了一簇
Core.stepFire = function(L, images, now, dt, rnd, parts, noSpread, onCharred, onIgnite) {
	const P = Core.P, list = L.burning;
	const pr = 1 - Math.exp(-P.spreadRate * dt);
	for (let i = list.length - 1; i >= 0; i--) {
		const t = list[i];
		if (!t.burning) { list[i] = list[list.length - 1]; list.pop(); continue; }
		const age = now - t.burnAt;
		if (age >= P.burnTime) {
			t.burning = false;
			list[i] = list[list.length - 1]; list.pop();
			Core.charTuft(L, t, images, now);
			if (onCharred) onCharred(t);
			continue;
		}
		// 变矮变暗了才重画：记进 fireSet，由 TG.updateSprites 按 fireRedrawEvery 错开帧画(已经要画的草条不用再比)
		const s = t.strip;
		if (!s.dirty && !s.fireDirty && Core.signature(t, Core.visual(t, now)) !== t.sig) {
			s.fireDirty = true;
			(L.fireSet || (L.fireSet = new Set())).add(s);
		}
		if (parts && rnd() < P.emberRate) Core.spawnEmber(parts, t, rnd, now);
		if (noSpread || age < P.spreadAfter) continue;
		const nb = t.nb || (t.nb = Core.neighbors(L, t, P.spreadRadius));
		for (const u of nb) if (!u.burning && !u.cut && rnd() < pr && Core.ignite(L, u, now) && onIgnite) onIgnite(u);
	}
};
Core.EMBER_COLORS = [0xff2e6aff, 0xff2eb9ff, 0xff7ae0ff, 0xff1e2eff];   // #ff6a2e #ffb92e #ffe07a #ff2e1e (ABGR)
Core.spawnEmber = function(parts, t, rnd, now) {
	if (parts.length >= Core.PART.max) return;
	const P = Core.P, bp = Math.min(1, (now - t.burnAt) / P.burnTime);
	parts.push({
		x: t.x + (rnd() - 0.5) * 12, y: t.y + t.dy + 1, z: t.h * (1 - 0.5 * bp) * (0.5 + 0.5 * rnd()),
		vx: (rnd() - 0.5) * 20, vy: 0, vz: 20 + rnd() * 30, g: -25,
		c: Core.EMBER_COLORS[Math.floor(rnd() * Core.EMBER_COLORS.length)], w: 1, h: 1, tumble: 0,
		life: 0.45 + rnd() * 0.5, max: 0, age: 0, bounced: true, ph: rnd() * 6.28,
	});
	parts[parts.length - 1].max = parts[parts.length - 1].life;
};

// 长回来：砍断超过 regrow 秒的草从踩扁的样子(1/3 高)按踩扁恢复的速度长回去
Core.regrow = function(L, now) {
	const P = Core.P;
	if (!(P.regrow > 0) || !L.cutList.length) return 0;
	let n = 0;
	for (let i = L.cutList.length - 1; i >= 0; i--) {
		const t = L.cutList[i];
		if (!t.cut || now - t.cutAt < P.regrow) continue;
		t.cut = false;   // 长回来的草不带掉落标记(标记只在进图时分)
		t.press = 1;
		t.strip.dirty = true;
		Core.activate(L, t);
		L.cutList[i] = L.cutList[L.cutList.length - 1];
		L.cutList.pop();
		n++;
	}
	return n;
};

// 遮住下半身：alpha = 角色当前帧(w×h)的不透明度，cover = 前排草簇画在这一帧上的覆盖(非 0 = 盖住)
// 返回每列从第几行起隐藏(cut)，以及被草切下来的碎块像素(crumbs，下标列表)
Core.wading = function(alpha, cover, w, h) {
	const P = Core.P;
	const raw = new Int16Array(w), cut = new Int16Array(w);
	let any = false;
	for (let c = 0; c < w; c++) {
		raw[c] = h;
		for (let r = 0; r < h; r++) if (cover[r * w + c]) { raw[c] = Math.min(h, r + P.tipShow); any = true; break; }
	}
	if (!any) return null;
	let lowest = -1, highest = -1;
	for (let r = h - 1; r >= 0 && lowest < 0; r--) for (let c = 0; c < w; c++) if (alpha[r * w + c]) { lowest = r; break; }
	if (lowest < 0) return null;
	for (let r = 0; r <= lowest && highest < 0; r++) for (let c = 0; c < w; c++) if (alpha[r * w + c]) { highest = r; break; }
	const limit = lowest + 1 - Math.min(P.maxHide, Math.round((lowest - highest + 1) * P.hideRatio));
	const R = P.smoothR;
	for (let c = 0; c < w; c++) {
		let m = h;
		for (let k = -R; k <= R; k++) {
			let j = c + k;
			if (j < 0) j = -j;
			if (j >= w) j = 2 * (w - 1) - j;
			if (raw[j] < m) m = raw[j];
		}
		cut[c] = Math.max(m, limit);
	}
	// 剩下的像素按 8 连通分块，小于 crumb 的碎块也藏掉(草缝里漏出来的一小撮)
	const lab = new Int32Array(w * h).fill(-1);
	const crumbs = [];
	const stack = [];
	let hidden = false;
	for (let c = 0; c < w; c++) if (cut[c] < h) { hidden = true; break; }
	if (!hidden) return null;
	let id = 0;
	for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
		const i0 = r * w + c;
		if (!alpha[i0] || r >= cut[c] || lab[i0] >= 0) continue;
		const piece = [];
		lab[i0] = id;
		stack.push(i0);
		while (stack.length) {
			const i = stack.pop();
			piece.push(i);
			const pr = (i / w) | 0, pc = i - pr * w;
			for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
				const nr = pr + dr, nc = pc + dc;
				if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
				const j = nr * w + nc;
				if (!alpha[j] || nr >= cut[nc] || lab[j] >= 0) continue;
				lab[j] = id;
				stack.push(j);
			}
		}
		if (piece.length < P.crumb) for (const i of piece) crumbs.push(i);
		id++;
	}
	return { cut: cut, crumbs: crumbs };
};

// 遮挡结果 → 每列可见的行段 [r0, r1)，相邻同样的列合成一个矩形 [x, y, w, h]
Core.maskRects = function(res, w, h) {
	const segs = [];
	const crumbSet = new Set(res.crumbs);
	for (let c = 0; c < w; c++) {
		const list = [];
		let r0 = -1;
		for (let r = 0; r <= h; r++) {
			const vis = r < res.cut[c] && !crumbSet.has(r * w + c);
			if (vis && r0 < 0) r0 = r;
			if (!vis && r0 >= 0) { list.push(r0, r); r0 = -1; }
		}
		segs.push(list.join(','));
	}
	const rects = [];
	for (let c = 0; c < w;) {
		let e = c + 1;
		while (e < w && segs[e] === segs[c]) e++;
		const parts = segs[c] ? segs[c].split(',').map(Number) : [];
		for (let k = 0; k < parts.length; k += 2) rects.push([c, parts[k], e - c, parts[k + 1] - parts[k]]);
		c = e;
	}
	return rects;
};

if (typeof module !== 'undefined' && module.exports) module.exports = Core;
if (typeof Scene_Map === 'undefined' || typeof QJ === 'undefined') return;

//=============================================================================
// MZ 部分：管家子弹 + 图块层里的草条精灵
//=============================================================================
const TG = root.ShiroinTallGrass = root.ShiroinTallGrass || {};
TG.Core = Core;
TG.GROUP = 'tallGrassManager';
TG.Z = 3;              // 和普通优先级角色同一层，按 y 排序
TG.BASE_Z = 1;         // 地面阴影(半透明黑)：图块之上、角色之下
TG._state = null;
TG._perf = { tick: 0, draw: 0, wade: 0, n: 0 };

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

TG.managerBullet = function() {
	const group = $gameMap._mapBulletsNameQJ && $gameMap._mapBulletsNameQJ[TG.GROUP];
	if (!group) return null;
	for (const id in group) {
		const b = $gameMap._mapBulletsQJ[id];
		if (b && !b.deadOver) return b;
	}
	return null;
};

TG.start = function(opts) {
	const old = TG.managerBullet();
	if (old) return old;
	if (TG._state) TG.dispose();
	// v:2 = 新版配置(样式按图块集选，sheet 只在指定时覆盖)。旧存档里的管家子弹配置没有 v，带着默认的森林表名，按样式重新选
	const conf = Object.assign({ v: 2, region: 5, fireSheet: 'TallGrass_Fire', seed: $gameMap.mapId() }, opts || {});
	ImageManager.loadSystem(TG.sheetOf(conf, TG.styleOf(conf)));
	ImageManager.loadSystem(conf.fireSheet);
	return QJ.MPMZ.Shoot({
		img: '', position: [0, 0], initialRotation: 0, moveType: ['S', 0], opacity: 0,
		existData: [], groupName: [TG.GROUP], collisionBox: ['C', 1], isPluginObject: true,
		immuneTimeStop: true, tallGrass: conf,
		moveF: [[0, 0, QJ.MPMZ.tl.ex_tallGrassTick]]
	});
};

TG.styleOf = function(conf) {
	return (conf && conf.style && Core.STYLES[conf.style]) || Core.styleForTileset($gameMap.tilesetId());
};
TG.sheetOf = function(conf, style) {
	return conf && conf.v && conf.sheet ? conf.sheet : style.sheet;
};

TG.stop = function() {
	const b = TG.managerBullet();
	if (b) b.setDead();
	TG.dispose();
};

// 管家子弹每帧调用(逻辑阶段)
TG.tick = function(bullet) {
	const t0 = now();
	let st = TG._state;
	if (!st || st.bullet !== bullet || st.mapId !== $gameMap.mapId()) {
		if (st) TG.dispose();
		st = TG._state = TG.createState(bullet);
	}
	if (!st.ready && !TG.prepare(st)) return;
	TG.ensureLayer(st);
	st.time += 1 / 60;
	const pushers = TG.collectPushers(st);
	const pl = pushers.length && pushers[0].ch === $gamePlayer ? pushers[0] : null;
	const moved = pl && st._plPrev ? Math.hypot(pl.x - st._plPrev[0], pl.y - st._plPrev[1]) : 0;
	st.playerMoved = moved > 0.3;
	// 玩家在没断的草里走了多少像素(同图瞬移那一帧不算)：给 playerWadeStep 用
	st.wadeStep = st.playerMoved && moved < 24 && TG.footInGrass(st, pl) ? moved : 0;
	st._plPrev = pl ? [pl.x, pl.y] : null;
	TG.weaponHits(st);
	TG.sharpHits(st);
	TG.fireTick(st, pushers);
	Core.step(st.L, pushers, st.time, 1 / 60, st.events);
	if (st.events.length && st.frame >= st.nextWalkSe) TG.walkSe(st, pushers);
	for (let i = 0; i < st.events.length; i++) Core.spawnSpecks(st.parts, st.events[i], st.rnd);
	st.events.length = 0;
	Core.stepParticles(st.parts, 1 / 60);
	if ((++st.frame % 30) === 0) { const n = Core.regrow(st.L, st.time); if (n > 0) TG.rewriteCuts(st); }
	TG._perf.tick += now() - t0;
};
QJ.MPMZ.tl.ex_tallGrassTick = function() {
	TG.tick(this);
};
// 脚下踩着没断的草(和踩扁同一个范围)：草茬、区域边上不长草的格子不算
TG.footInGrass = function(st, pu) {
	const P = Core.P, T = Core.TILE, tx = Math.floor(pu.x / T), ty = Math.floor(pu.y / T);
	for (let gy = ty - 1; gy <= ty + 1; gy++) for (let gx = tx - 1; gx <= tx + 1; gx++) {
		const list = st.L.grid.get(gy * 4096 + gx);
		if (!list) continue;
		for (const t of list) {
			if (t.cut || t.edge) continue;
			const dx = t.x - pu.x, dy = t.y - pu.y;
			if (Math.abs(dx) < P.pressX && dy > P.pressY0 && dy <= P.pressY1) return true;
		}
	}
	return false;
};
TG.readyState = function() {
	const st = TG._state;
	return st && st.ready && st.mapId === $gameMap.mapId() ? st : null;
};
TG.playerWadeStep = function() {
	const st = TG.readyState();
	return st ? (st.wadeStep || 0) : 0;
};
TG.tileHasGrass = function(tx, ty) {
	const st = TG.readyState(), list = st && st.L.grid.get(ty * 4096 + tx);
	return !!(list && list.some(t => !t.cut && !t.edge));
};

//-----------------------------------------------------------------------------
// 火：QJ 的 fire 分组就是火源(龙娘喷火、火焰爆炸、焰弹、火属性武器的火雾、角色身上的炎上……)
// 子弹碰撞体覆盖到的草点着；跟着角色走的状态火(炎上)只点脚边一小圈。下雨时点不着、也不蔓延
//-----------------------------------------------------------------------------
TG.SE_FIRE = { name: 'Fire1', volume: 25, pan: 0 };
TG.fireTick = function(st, pushers) {
	const L = st.L;
	const rain = typeof hasRainParticle === 'function' && hasRainParticle();
	TG.waterTick(st);
	if (!rain) TG.fireIgnite(st);
	else if (L.burning.length) TG.rainDouse(st);
	if (!L.burning.length) { if (st.fireCount) st.fireCount.clear(); return; }
	Core.stepFire(L, st.images, st.time, 1 / 60, st.rnd, st.parts, rain, (t) => { TG.recordCut(st, t); TG.takeLoot(st, t); }, null);
	TG.scald(st, pushers);
};
TG.fireIgnite = function(st) {
	const names = $gameMap._mapBulletsNameQJ, group = names && names.fire;
	if (!group) return;
	const bullets = $gameMap._mapBulletsQJ, box = st.gbox;
	let lit = 0;
	for (const id in group) {
		const b = bullets[id];
		if (!b || b.deadOver || !b.data) continue;
		const gn = b.data.groupName || [];
		let cx, cy, r;
		if (gn.indexOf('Status') >= 0 || gn.indexOf('burning') >= 0 || gn.indexOf('enemyBurn') >= 0) {
			// 角色身上的炎上：圆心在脚底。玩家只点脚边一小圈；敌人点燃身边一圈(按体型，见 TG.enemyFireRadius)
			let ev = null;
			for (const g of gn) { const m = /^enemyBurn(\d+)$/.exec(g); if (m) { ev = $gameMap.event(+m[1]); break; } }
			if (ev && ev._erased) continue;   // 敌人已经没了(死亡消除)，残留几秒的炎上子弹不再点草
			const ch = ev || (gn.indexOf('playerBurning') >= 0 ? $gamePlayer : null);
			if (ch) { cx = ch.screenX() + $gameMap.displayX() * Core.TILE; cy = ch.screenY() + $gameMap.displayY() * Core.TILE - 6; }
			else { cx = b.x; cy = b.y + 18; }
			r = ev ? TG.enemyFireRadius(ev) : 14;
		} else {
			const c = TG.bulletCircle(b);
			if (!c) continue;
			cx = c[0]; cy = c[1]; r = c[2];
		}
		r = Math.min(r, 160);
		if (cx + r < box[0] || cx - r > box[2] || cy + r < box[1] || cy - r - Core.CH > box[3]) continue;
		lit += TG.igniteArea(st, cx, cy, r);
	}
	if (lit && st.frame - st.lastFireSe > 30) {
		st.lastFireSe = st.frame;
		AudioManager.playSe(Object.assign({ pitch: 90 + Math.floor(Math.random() * 21) }, TG.SE_FIRE));
	}
};
// 子弹碰撞体 → 圆 [中心x, 中心y, 半径](地图像素)：圆用 r，多边形取中心和最远角
TG.bulletCircle = function(b) {
	const body = b.QJBody;
	if (!body || !body.pos) return null;
	if (body.r) return [body.pos.x, body.pos.y, body.r];
	const pts = body.calcPoints;
	if (!pts || !pts.length) return null;
	let sx = 0, sy = 0, r = 0;
	for (const q of pts) { sx += q.x; sy += q.y; }
	sx /= pts.length; sy /= pts.length;
	for (const q of pts) r = Math.max(r, Math.hypot(q.x - sx, q.y - sy));
	return [body.pos.x + sx, body.pos.y + sy, r];
};

//-----------------------------------------------------------------------------
// 冰和水：ice / water / freeze 分组的子弹(水球、穿刺波纹、水迹、冰雾、冰刺……，同篝火的认法)碰到的草，
// 着火的立即熄灭(冒水汽、"嘶"一声)，所有草湿 8 秒点不着(可以浇出防火带)。耗尽的冰(_iceQuenched)、消失中的子弹不算
//-----------------------------------------------------------------------------
TG.WATER_GROUPS = ['ice', 'water', 'freeze'];
TG.SE_DOUSE = { name: 'シューという火が消える時のSE', volume: 40, pitch: 100, pan: 0 };
TG.waterTick = function(st) {
	const names = $gameMap._mapBulletsNameQJ;
	if (!names) return;
	const bullets = $gameMap._mapBulletsQJ, box = st.gbox, L = st.L, T = Core.TILE;
	let doused = 0;
	const done = st._waterSeen || (st._waterSeen = new Set());
	done.clear();
	for (const g of TG.WATER_GROUPS) {
		const group = names[g];
		if (!group) continue;
		for (const id in group) {
			if (done.has(id)) continue;
			done.add(id);
			const b = bullets[id];
			if (!b || b.dead || b.deadOver || !b.data || b._iceQuenched) continue;
			const c = TG.bulletCircle(b);
			if (!c) continue;
			const cx = c[0], cy = c[1], r = Math.min(c[2], 160);
			if (cx + r < box[0] || cx - r > box[2] || cy + r < box[1] || cy - r - Core.CH > box[3]) continue;
			for (let gy = Math.floor((cy - r) / T); gy <= Math.floor((cy + r + 12) / T); gy++) {
				for (let gx = Math.floor((cx - r) / T); gx <= Math.floor((cx + r) / T); gx++) {
					const list = L.grid.get(gy * 4096 + gx);
					if (!list) continue;
					for (const t of list) {
						if (t.cut || Math.hypot(t.x - cx, t.y - 6 - cy) > r) continue;
						if (Core.douse(L, t, st.time)) { doused++; Core.spawnSteam(st.parts, t, st.rnd); TG.recordSinged(st, t); }
					}
				}
			}
		}
	}
	if (doused) TG.douseSe(st);
};
TG.douseSe = function(st) {
	if (st.frame - (st.lastDouseSe || -1e9) <= 20) return;
	st.lastDouseSe = st.frame;
	AudioManager.playSe(TG.SE_DOUSE);
};
// 下雨：正在烧的草约一秒内被浇灭
TG.rainDouse = function(st) {
	const L = st.L, pr = 1 - Math.exp(-Core.P.rainDouse / 60);
	let doused = 0;
	for (let i = L.burning.length - 1; i >= 0; i--) {
		const t = L.burning[i];
		if (st.rnd() < pr && Core.douse(L, t, st.time)) { doused++; Core.spawnSteam(st.parts, t, st.rnd); TG.recordSinged(st, t); }
	}
	if (doused) TG.douseSe(st);
};

// 暗图里着火的草发光：报给 Shiroin_GpuLighting 当外部火源，和 fire 组的火一样按 48px 一格合并、闪烁、淡出、防过曝。
// 灯光插件只在有黑幕的地图画光罩时调用，明亮地图上什么都不做。光心在草身一半高；刚点着、快烧完(小火)时暗一些
TG.glowSource = function(add) {
	const st = TG._state;
	if (!st || !st.ready || !st.L || !st.L.burning.length) return;
	const P = Core.P;
	for (const t of st.L.burning) {
		const age = st.time - t.burnAt, bp = Math.min(1, age / P.burnTime);
		add(t.x, t.y + t.dy - Math.round(t.h * 0.5), P.glowRadius, P.glowGain * (age < 0.3 || bp > 0.82 ? 0.5 : 1));
	}
};

TG.igniteArea = function(st, cx, cy, r) {
	const L = st.L, T = Core.TILE;
	let n = 0;
	for (let gy = Math.floor((cy - r) / T); gy <= Math.floor((cy + r + 12) / T); gy++) {
		for (let gx = Math.floor((cx - r) / T); gx <= Math.floor((cx + r) / T); gx++) {
			const list = L.grid.get(gy * 4096 + gx);
			if (!list) continue;
			for (const t of list) {
				if (t.cut || t.burning) continue;
				if (Math.hypot(t.x - cx, t.y - 6 - cy) <= r && Core.ignite(L, t, st.time)) n++;
			}
		}
	}
	return n;
};
// 站在着火的草里：烫伤结算和炎上一样(直接调 ex_burningEffect)，每秒 50% 几率被点着
// 站在着火的草里(玩家和敌人一样)：每 15 帧按炎上的结算烫伤一次(ex_burningEffect，敌人走统一伤害入口 B 的魔法伤害)，
// 每秒 50% 几率被点着：玩家 ex_playerBurning(4,2)，和踩熔浆一样已经在烧也照样叠加(每跳伤害累加)；敌人 ex_enemyBurn(6)，已经在烧就不再加
TG.scald = function(st, pushers) {
	const tl = QJ.MPMZ.tl, P = Core.P;
	const counts = st.fireCount || (st.fireCount = new Map());
	const seen = st._fireSeen || (st._fireSeen = new Set());
	seen.clear();
	const enemyList = $gameMap._groupListQJ && $gameMap._groupListQJ['"enemy"'];
	for (const pu of pushers) {
		const ch = pu.ch, isPlayer = ch === $gamePlayer;
		if (!isPlayer && !(ch instanceof Game_Event && enemyList && enemyList.some(id => id == ch.eventId()))) continue;
		let inFire = false;
		for (const t of st.L.burning) {
			const dx = t.x - pu.x, dy = t.y - pu.y;
			if (Math.abs(dx) < 14 && dy > -14 && dy < 8) { inFire = true; break; }
		}
		if (!inFire) continue;
		seen.add(ch);
		const f = counts.get(ch) || 0;
		counts.set(ch, f + 1);
		// 敌人站在着火的草里：不管自己有没有被点着，都把身边一圈草点着
		if (!isPlayer) TG.igniteArea(st, pu.x, pu.y - 6, TG.enemyFireRadius(ch));
		// 伤害管线会读子弹的 data 和计数字段，给一个空壳
		if (f % 15 === 0 && tl.ex_burningEffect) tl.ex_burningEffect.call({ _extraDamage: 0, data: {} }, P.scaldDamage, { target: ch });
		if (f % 60 === 0 && Math.random() < P.scaldBurnChance) {
			if (isPlayer) { if (tl.ex_playerBurning) tl.ex_playerBurning(4, 2); }
			else if (tl.ex_enemyBurn && !TG.enemyBurning(ch)) tl.ex_enemyBurn.call(ch, 6);
		}
	}
	for (const ch of counts.keys()) if (!seen.has(ch)) counts.delete(ch);
};
// 敌人点燃身边草的范围：和 ex_enemyBurn 给炎上子弹算的碰撞半径一样(55 × 体长 / 60，体长 = 圆的直径或矩形长宽平均)，
// 史莱姆约 18px，大个子相应更大，上限 80
TG.enemyFireRadius = function(ev) {
	const box = ev._boxBodyQJ;
	if (!box) return 18;
	const len = box.type === 1 ? (box.w + box.h) / 2 : box.r * 2;
	return Math.max(14, Math.min(80, 55 * len / 60));
};
TG.enemyBurning = function(ev) {
	return $gameMap.getGroupBulletListQJ('enemyBurn' + ev.eventId()).some(id => { const b = $gameMap._mapBulletsQJ[id]; return b && !b.dead; });
};

// 玩家走过草丛：这一帧有草被碰得沙沙响，且碰到的草就在玩家脚边(别的角色推草不算)。
// 装了 DotMove 时 isMoving() 一直是 false，所以按脚底位置和上一帧比有没有动
TG.walkSe = function(st, pushers) {
	const pl = pushers.find(p => p.ch === $gamePlayer);
	if (!pl || !st.playerMoved) return;
	for (const t of st.events) {
		if (Math.abs(t.x - pl.x) < Core.P.zoneX + 2 && Math.abs(t.y - pl.y) < Core.P.zoneY1 + 4) {
			TG.playSe(TG.SE_WALK, TG.SE_WALK_VOLUME);
			st.nextWalkSe = st.frame + TG.SE_WALK_GAP[0] + Math.floor(Math.random() * (TG.SE_WALK_GAP[1] - TG.SE_WALK_GAP[0] + 1));
			return;
		}
	}
};

TG.createState = function(bullet) {
	const conf = (bullet.data && bullet.data.tallGrass) || {};
	const style = TG.styleOf(conf);
	Core.useStyle(style);
	return {
		bullet: bullet, mapId: $gameMap.mapId(), conf: conf, ready: false, style: style,
		sheet: ImageManager.loadSystem(TG.sheetOf(conf, style)),
		fireSheet: ImageManager.loadSystem(conf.fireSheet || 'TallGrass_Fire'), flameTex: null, flames: [], fireFrames: 0, lastFireSe: -1e9,
		L: null, images: null, time: 0, frame: 0, events: [], parts: [], blades: new WeakMap(), lastSe: -1e9, nextWalkSe: 0,
		rnd: Core.rng(($gameMap.mapId() * 2654435761) >>> 0),
		tilemap: null, controller: null, strips: [], bases: [], free: { strip: [], base: [] }, particles: null, mask: null,
		alphaCache: new WeakMap(),
		sheetAlpha: new WeakMap(),   // 图片元素 → 整张图的不透明度(后台解码，见 TG.sheetAlpha)
		liftOf: new WeakMap(),       // 角色 → 上一帧算出的脚底抬高(等后台解码时沿用)
		faceOf: new WeakMap(),   // 角色 → 前排草压到的高度(按这一帧可见身高算)；不写在游戏对象上，免得进存档
	};
};

TG.prepare = function(st) {
	if (!st.sheet.isReady()) return false;
	Core.useStyle(st.style);
	const gl = root.ShiroinGpuLighting;
	if (gl && gl.addFireSource) gl.addFireSource(TG.glowSource);   // 登记是一个 Set，重复登记无妨
	const img = st.sheet._image || st.sheet._canvas;
	const w = st.sheet.width, h = st.sheet.height;
	const cv = document.createElement('canvas');
	cv.width = w; cv.height = h;
	const ctx = cv.getContext('2d', { willReadFrequently: true });
	ctx.drawImage(img, 0, 0);
	const data = ctx.getImageData(0, 0, w, h).data;
	// 图刚标成"已加载"的那一帧偶尔还画不出像素(实测读出来整张透明)：下一帧再读，最多等 2 秒
	let opaque = false;
	for (let i = 3; i < data.length; i += 4) if (data[i]) { opaque = true; break; }
	if (!opaque && (st.sheetRetry = (st.sheetRetry || 0) + 1) < 120) return false;
	st.images = Core.buildImages(new Uint8Array(data.buffer), w, h);
	const region = st.conf.region || 5;
	const isGrass = (tx, ty) => tx >= 0 && ty >= 0 && tx < $gameMap.width() && ty < $gameMap.height() && $gameMap.regionId(tx, ty) === region;
	st.isGrass = isGrass;
	// 能走的格子：通行判断 + 不是墙顶(A4 上半的屋顶/天花板，37 号图地图外那片黑就是它，通行标志却是可走) + 不是区域 255
	// (MPP_HiddenPassage 的不可通行区域；玩家层级 300 时它不拦 255，所以另外判)
	const canGrow = st.style.floorOnly ? (tx, ty) => tx >= 0 && ty >= 0 && tx < $gameMap.width() && ty < $gameMap.height() &&
		$gameMap.regionId(tx, ty) !== 255 && !Tilemap.isWallTopTile($gameMap.tileId(tx, ty, 0)) && $gameMap.checkPassage(tx, ty, 0x0f) : null;
	st.L = Core.layout({ width: $gameMap.width(), height: $gameMap.height(), isGrass: isGrass, seed: st.conf.seed | 0, variants: st.images, toneAt: TG.toneAt(st), canGrow: canGrow });
	// 阴影块不在这里画：进屏幕时(或被砍草/烧焦改动时)才画，见 Core.baseBuf
	st.sig = Core.layoutSig(st.L, st.images);
	let tiles = 0;
	for (let ty = 0; ty < $gameMap.height(); ty++) for (let tx = 0; tx < $gameMap.width(); tx++) if (isGrass(tx, ty)) tiles++;
	st.grassTiles = tiles;
	const xs = st.L.tufts.map(t => t.x), ys = st.L.tufts.map(t => t.y);
	st.gbox = xs.length ? [Math.min(...xs) - 16, Math.min(...ys) - Core.CH, Math.max(...xs) + 16, Math.max(...ys) + 8] : [0, 0, -1, -1];
	TG.restoreCuts(st);
	TG.initLoot(st);
	TG.dealLoot(st);   // 套回砍断记录之后再分，草茬不会分到
	st.ready = true;
	return true;
};

// 地面是哪套草色：看格子上(先上层后下层)的 A2 自动图块种类，按样式的 tones 对到色板；
// 亮暗交界在格子中心之间插值再加噪声，跟地图上草地图块那种毛边差不多，不按格子切成方块
TG.toneAt = function(st) {
	const tones = st.style.tones;
	if (!tones) return null;
	const W = $gameMap.width(), H = $gameMap.height(), cache = new Map();
	const toneOfTile = (tx, ty) => {
		tx = Math.max(0, Math.min(W - 1, tx)); ty = Math.max(0, Math.min(H - 1, ty));
		const key = ty * 4096 + tx;
		let k = cache.get(key);
		if (k !== undefined) return k;
		k = 0;
		for (let z = 1; z >= 0; z--) {
			const id = $gameMap.tileId(tx, ty, z);
			if (!Tilemap.isTileA2(id)) continue;
			const t = tones[Math.floor((id - Tilemap.TILE_ID_A2) / 48)];   // A2 里的第几种(0~31，编辑器 A2 页从左到右、从上到下)
			if (t !== undefined) { k = t; break; }
		}
		cache.set(key, k);
		return k;
	};
	const isDark = (tx, ty) => toneOfTile(tx, ty) === 1;
	const seed = (st.conf.seed | 0) + 31;
	return (px, py) => Core.field(isDark, px, py) + Core.edgeOffset(px, py, seed) > 0.5 ? 1 : 0;
};

//-----------------------------------------------------------------------------
// 砍草记录：砍掉、烧掉的草换图回来、读档后都不恢复，下雨天才长回来(和炸鱼的水下遗物一起，
// 由 chahuiUtil.customWeatherConditionChanges 的雨天分支调 TG.resetGrowth 清掉)。
// 存在 $gameSystem._tallGrass[图号] = {sig, bits}，随存档保存；bits 每簇 1 位(普通数组)，
// sig = 排布签名，用户改了区域/参数/草簇表就作废(否则编号会对到别的草簇)。旧版记录里多一个 day，不再看
//-----------------------------------------------------------------------------
TG.store = function() {
	return $gameSystem._tallGrass || ($gameSystem._tallGrass = {});
};
// 草长回来：清掉这些地图的砍草记录(不传 = 全部)，下次进图重新铺满。正待在其中一张图里时眼前的草不变，换图回来才长
TG.resetGrowth = function(mapIds) {
	const store = TG.store();
	if (!mapIds) { for (const k in store) delete store[k]; return; }
	for (const id of mapIds) delete store[id];
};
TG.restoreCuts = function(st) {
	const store = TG.store();
	const rec = store[$gameMap.mapId()];
	if (!rec) return;
	if (rec.sig !== st.sig || !Array.isArray(rec.bits)) { delete store[$gameMap.mapId()]; return; }
	st.restored = Core.applyCuts(st.L, st.images, rec.bits, st.time, rec.charred, rec.wither);
	if (rec.singed) for (const k in rec.singed) {
		const t = st.L.tufts[+k];
		if (!t || t.cut) continue;
		t.singed = true;
		t.singeBp = rec.singed[k] / 1000;
		t.wither = Core.witherStep(t.singeBp);
	}
	for (const b of st.L.bases) b.dirty = false;   // 阴影精灵还没建，建的时候直接用擦过的图
};
// 砍断一簇时记一笔。记录被清掉了(人待在图里时下了雨)就按眼前还断着的草重建
TG.recordCut = function(st, t) {
	const store = TG.store(), id = $gameMap.mapId();
	let rec = store[id];
	const nb = (st.L.tufts.length + 7) >> 3;
	if (!rec || rec.sig !== st.sig) {
		rec = store[id] = { sig: st.sig, bits: new Array(nb).fill(0) };
		for (const u of st.L.tufts) if (u.cut) TG.setBit(rec, u);
	}
	TG.setBit(rec, t);
};
// 断了的草记一位；烧焦的另外在 charred 里记一位(第一次有烧焦时才建)
TG.setBit = function(rec, t) {
	rec.bits[t.i >> 3] |= 1 << (t.i & 7);
	if (t.charred) {
		if (!rec.charred) rec.charred = new Array(rec.bits.length).fill(0);
		rec.charred[t.i >> 3] |= 1 << (t.i & 7);
	} else if (t.wither > 0) {
		(rec.wither || (rec.wither = {}))[t.i] = Math.round(t.wither * 16);   // 着火时被砍断：记下枯萎到几档
	}
};
// 浇灭(没断)的草：记下烧到的进度(千分比)，进图时恢复成那个样子
TG.recordSinged = function(st, t) {
	const store = TG.store(), id = $gameMap.mapId();
	let rec = store[id];
	if (!rec || rec.sig !== st.sig) {
		rec = store[id] = { sig: st.sig, bits: new Array((st.L.tufts.length + 7) >> 3).fill(0) };
		for (const u of st.L.tufts) if (u.cut) TG.setBit(rec, u);
	}
	(rec.singed || (rec.singed = {}))[t.i] = Math.round(t.singeBp * 1000);
};

// 有草长回来(Core.P.regrow > 0 时)：按眼前还断着的草重写记录
TG.rewriteCuts = function(st) {
	const store = TG.store(), id = $gameMap.mapId();
	const rec = { sig: st.sig, bits: new Array((st.L.tufts.length + 7) >> 3).fill(0) };
	let any = false;
	for (const u of st.L.tufts) if (u.cut) { TG.setBit(rec, u); any = true; }
	if (any) store[id] = rec;
	else delete store[id];
};

//-----------------------------------------------------------------------------
// 掉落物(用户定)：进图铺草时，这张图还剩几个，就把几个掉落标记(t.loot)随机分给还没断的草簇；标记不进存档，
//   每次进图(含读档)重新洗牌。有标记的草被钝器打到、锐器砍断、烧成焦草茬，都消耗标记、必定掉一个；没标记的不掉。
//   幸运值不参与，清光整张图就能拿满。砍过、烧过的草换图回来还是草茬，下雨前分不到标记
//   数量上限照炸鱼(QJ.MPMZ.tl.initializeWaterDropState)：每张图 = 区域格数 ÷ 15(四舍五入，2~50)个掉落物，
//   掉光就不再掉
//   剩余数存在独立变量 [图号, 1, 'maxGrassLoot']，写法同炸鱼的 maxFishing：
//     1 = 待初始化(新游戏、雨天由 chahuiUtil 写入)，进图铺草时按格数算好；0 = 掉光；n ≥ 2 = 还剩 n − 1 个
//   掉什么看草丛的图块类型：TG.dropLoot 按图块集编号分配掉落池，统一交给 dingk.Loot.specifiedLocationGenerateDrops
//-----------------------------------------------------------------------------
TG.LOOT_KEY = 'maxGrassLoot';
TG.LOOT_PER_TILES = 15;
TG.LOOT_MIN = 2;
TG.LOOT_MAX = 50;
TG.initLoot = function(st) {
	const key = [$gameMap.mapId(), 1, TG.LOOT_KEY];
	if ($gameSelfVariables.value(key) !== 1) return;
	const n = Math.max(TG.LOOT_MIN, Math.min(TG.LOOT_MAX, Math.round(st.grassTiles / TG.LOOT_PER_TILES)));
	$gameSelfVariables.setValue(key, n + 1);
};
// 这张图还能掉几个(初号机的「侦查到草丛的遗物」也读这个)
TG.lootLeft = function(mapId) {
	const v = $gameSelfVariables.value([mapId || $gameMap.mapId(), 1, TG.LOOT_KEY]);
	return v >= 2 ? v - 1 : 0;
};
TG.useLoot = function(n) {
	const left = Math.max(0, TG.lootLeft() - n);
	$gameSelfVariables.setValue([$gameMap.mapId(), 1, TG.LOOT_KEY], left > 0 ? left + 1 : 0);
};
// 把掉落标记随机分给还没断的草：先清掉旧标记，再从没断的草里不重复地抽 min(剩余数, 没断的簇数) 簇
TG.dealLoot = function(st) {
	TG.clearLootHints(st, true);   // 旧标记的提示(含读档带回来的)立即删掉
	const pool = [];
	for (const t of st.L.tufts) { t.loot = false; if (!t.cut) pool.push(t); }
	const n = Math.min(TG.lootLeft(), pool.length);
	for (let k = 0; k < n; k++) {
		const j = k + Math.floor(Math.random() * (pool.length - k));
		const tmp = pool[k]; pool[k] = pool[j]; pool[j] = tmp;
		pool[k].loot = true;
	}
	TG.showLootHints(st);
};
// 一簇草被钝器打到、被锐器砍断(已经是草茬)、或烧成焦草茬时调用：有标记就消耗掉、生成一个掉落物
TG.takeLoot = function(st, t) {
	if ($gameSelfVariables.value([$gameMap.mapId(), 1, TG.LOOT_KEY]) === 1) {   // 人在图里时下雨被重置成"待初始化"了
		TG.initLoot(st);
		TG.dealLoot(st);
	}
	if (!t.loot) return;
	t.loot = false;
	TG.hideLootHint(st, t);
	if (TG.lootLeft() <= 0) return;
	let n = TG.lootCount(TG.dropLoot(t.x, t.y + t.dy));
	// 掉落表本身没掉(表的几率不满 100%)就重抽，最多 30 次；惊扰出敌人(Spawn 条目)也算掉了
	for (let k = 0; !n && k < 30; k++) n = TG.lootCount(TG.dropLoot(t.x, t.y + t.dy));
	if (n) TG.useLoot(n);
};
// dropLoot 的结果算几个名额：物品数 + 惊扰出来的敌人数
TG.lootCount = function(got) {
	return got ? got.length + (got.spawned ? got.spawned.length : 0) : 0;
};
// 掉落提示(用户定)：75 号护甲「恶魔眼球」的真视效果也能看见带掉落标记的草。沿用隐藏物品的 TRP 粒子 trueSightEye，
//   每个标记一个发射器，同时打 trueSightEye 标签(卸下护甲时 DemonEyeballEffect 按这个标签一起清掉)和 tallGrassLoot 标签。
//   开关由 DemonEyeballEffect 调 setLootReveal 设置，存在 $gameTemp：不进存档，开新档/读档清零，进图时装备效果重放会再打开。
//   铺草、人在图里下雨重新分标记时都会重放提示；标记被消耗就清掉那一个(停止发射，已有粒子自然消失)。
//   TRP 的 $gameScreen._particle 会进存档，读档回来旧位置的提示还在，所以每次分标记前先按标签立即删掉
TG.HINT_PRESET = 'trueSightEye';
TG.HINT_TAG = 'tallGrassLoot';
TG.lootRevealOn = function() {
	return !!($gameTemp && $gameTemp._tallGrassLootReveal);
};
TG.setLootReveal = function(on) {
	if (!$gameTemp) return;
	$gameTemp._tallGrassLootReveal = !!on;
	const st = TG._state;
	if (!st || !st.ready || st.mapId !== $gameMap.mapId()) return;   // 还没铺草：铺草分标记时按开关补上
	if (on) TG.showLootHints(st);
	else TG.clearLootHints(st, false);
};
TG.particle = function() {
	const p = typeof $gameScreen !== 'undefined' && $gameScreen && $gameScreen._particle;
	return p && typeof p.particleSet === 'function' ? p : null;
};
TG.showLootHints = function(st) {
	if (!TG.lootRevealOn()) return;
	for (const t of st.L.tufts) if (t.loot) TG.showLootHint(st, t);
};
TG.showLootHint = function(st, t) {
	const p = TG.particle(), hints = st.hints || (st.hints = new Map());
	if (!p || hints.has(t)) return;
	// 每放一次换一个编号：卸下再装上、重新分标记时，TRP 还留着正在淡出的旧数据，同名会被当成"已经有了"(放不出来)
	st.hintSeq = (st.hintSeq || 0) + 1;
	const id = TG.HINT_TAG + st.mapId + '_' + t.i + '_' + st.hintSeq;
	// tilemap 坐标按格、画在格子中心，所以减半格；放在草根，粒子从草身往上冒
	p.particleSet(0, id, 'tilemap', TG.HINT_PRESET, 'above', t.x / Core.TILE - 0.5, (t.y + t.dy) / Core.TILE - 0.5);
	p.particleTag(id, TG.HINT_PRESET);
	p.particleTag(id, TG.HINT_TAG);
	hints.set(t, id);
};
TG.hideLootHint = function(st, t) {
	const id = st.hints && st.hints.get(t);
	if (!id) return;
	st.hints.delete(t);
	const p = TG.particle();
	if (p) p.particleClear(id);
};
// quit = true：立即删掉；否则停止发射，已有粒子自然消失
TG.clearLootHints = function(st, quit) {
	if (st.hints) st.hints.clear();
	const p = TG.particle();
	if (p) p.particleClear('tag:' + TG.HINT_TAG, quit);
};
// 统一入口：在地图像素 (px, py)(草根)按草丛的图块类型生成掉落物。返回生成的物品数组(惊扰出的敌人事件编号在 .spawned)
//   掉落池 = 敌人编号，用它备注里的 <Loot Table>；0 = 这种草不掉东西
//   表里可以写「Spawn 66: 权重」：抽中就惊扰藏在草里的敌人(1 号地图 66 号事件)，和物品二选一、同样用掉一个名额，
//   生成在物品会出现的位置，事件带 fromTallGrass = true(跳出草丛的演出、卡墙由模板自己处理)、生成时全透明(_opacity = 0)：
//   模板第 1 页要认 fromTallGrass 把它淡入出来(startOpacity)，没写这段的模板会一直看不见
TG.dropLoot = function(px, py) {
	let pool = 0;
	switch ($gameMap.tilesetId()) {
		case 15: pool = 62; break;    // 遗迹迷宫(37 号图，遗迹矮草)          → 62「遗迹迷宫草丛」
		case 20: pool = 63; break;    // 森と洞窟・暗い森(17 号图，暗色高草)    → 63「迷失之森草丛」
		case 18:                      // 森林(13 号图)，没单独分配的图块集也按森林算
		default: pool = 61; break;    //                                        → 61「遗迹之森草丛」
	}
	if (!pool || !$dataEnemies[pool] || typeof dingk === 'undefined' || !dingk.Loot) return [];
	// 掉落物事件的坐标是格子左上角，往左上挪半格让它从草根冒出来；带了 options = 普通掉落音效(不传是炸鱼的钓鱼音效)
	//   source = 抽取来源标签(带了才认 Spawn 条目)，spawnData = 生成敌人时写到事件上的额外数据
	const got = dingk.Loot.specifiedLocationGenerateDrops(pool, px / Core.TILE - 0.5, py / Core.TILE - 0.75,
		{ source: 'tallGrass', spawnData: { fromTallGrass: true, _opacity: 0 } });
	// 惊扰出来的敌人和挨了玩家一下一样警戒：受击记录会留到它切到能警戒的页面，跳出来之后才起作用
	for (const id of got.spawned) $gameMap.event(id)?.onAttacked({ x: $gamePlayer.x, y: $gamePlayer.y });
	return got;
};

TG.collectPushers = function(st) {
	const list = st._pushers || (st._pushers = []);
	list.length = 0;
	const T = Core.TILE;
	const dx = $gameMap.displayX() * T, dy = $gameMap.displayY() * T;
	// 推草、烫伤按看得见的脚算(lift = 看得见的脚比锚点高多少，见 TG.footLift)
	const add = (ch, lift) => {
		if (ch.jumpHeight && ch.jumpHeight() > 12) return;
		list.push({ x: ch.screenX() + dx, y: ch.screenY() + dy - lift, ch: ch, face: st.faceOf.get(ch) || 0 });
	};
	if (!$gamePlayer.isTransparent()) add($gamePlayer, TG.footLift(st, $gamePlayer));
	if ($gamePlayer.followers().isVisible()) for (const f of $gamePlayer.followers().visibleFollowers()) add(f, TG.footLift(st, f));
	for (const ev of $gameMap.events()) {
		// 不看行走图名：敌人多半是 Drill 动作序列直接换精灵贴图，characterName 是空的(没画面的事件在遮挡那步按帧大小跳过)
		if (!ev || ev._erased || ev.isTransparent() || ev._priorityType !== 1) continue;
		// 先按逻辑格粗筛(往上多看两格：看得见的脚可能比逻辑格高)，再按看得见的脚所在的格子判定
		const tx = Math.round(ev._realX), ty = Math.round(ev._realY);
		if (!st.isGrass(tx, ty) && !st.isGrass(tx, ty + 1) && !st.isGrass(tx, ty - 1) && !st.isGrass(tx, ty - 2)) continue;
		const lift = TG.footLift(st, ev);
		const vy = Math.round(ev._realY - lift / T);
		if (!st.isGrass(tx, vy) && !st.isGrass(tx, vy + 1)) continue;
		add(ev, lift);
	}
	return list;
};

// 看得见的脚比精灵锚点高多少(屏幕像素)：贴图画布大、身体下面留了透明边的角色(1 号图 8 号浅羽小动物 28px、
// 史莱姆 ×1.8 约 43px)，锚点在画布下沿。按帧里最低的不透明行算；没画面、转着的精灵按 0
TG.footLift = function(st, ch) {
	const sp = TG.spriteOf(st, ch);
	if (!sp || !sp.visible || sp.rotation) return 0;
	const fr = TG.characterFrame(sp);
	if (!fr || !(fr.width > 0) || !(fr.height > 0)) return 0;
	const a0 = TG.frameAlpha(st, fr);
	if (!a0) return st.liftOf.get(ch) || 0;   // 这张图还在后台解码：沿用上一帧的结果
	const fw = Math.round(fr.width), fh = Math.round(fr.height);
	const rows = TG.alphaRows(a0, fw, fh);
	let lift = 0;
	if (rows.lo >= 0) {
		const ky = Math.abs(sp.scale.y), k = ky > 0.9 && ky < 1.1 ? 1 : ky;
		lift = Math.max(0, (fh * sp.anchor.y - (rows.lo + 1)) * k);
	}
	st.liftOf.set(ch, lift);
	return lift;
};

//-----------------------------------------------------------------------------
// 精灵：草条、地面阴影、碎叶、控制器。全部直接挂在图块层上，和角色一起按 z、y 排序。
// 场景重建(开菜单、读档)时图块层会连子精灵带纹理一起销毁 → 这里只摘下，换图才真销毁
//-----------------------------------------------------------------------------
class TallGrassSprite extends PIXI.Sprite {
	destroy(options) {
		if (this._destroyed) return;
		if (this._tgFree) return super.destroy({ children: true, texture: !this._tgShared, baseTexture: !this._tgShared });
		if (this.parent) this.parent.removeChild(this);
	}
}

function canvasSprite(w, h) {
	const cv = document.createElement('canvas');
	cv.width = Math.max(1, w); cv.height = Math.max(1, h);
	const ctx = cv.getContext('2d');
	const tex = PIXI.Texture.from(cv);
	tex.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
	const sp = new TallGrassSprite(tex);
	sp._tgCanvas = cv;
	sp._tgCtx = ctx;
	sp._tgImage = ctx.createImageData(cv.width, cv.height);
	return sp;
}

function blit(sp, buf) {
	const img = sp._tgImage;
	new Uint32Array(img.data.buffer).set(buf);
	sp._tgCtx.putImageData(img, 0, 0);
	sp.texture.baseTexture.update();
}
// 阴影缓冲只存 alpha：展开成黑色(ABGR 只有 alpha 位)再传
function blitAlpha(sp, a) {
	const img = sp._tgImage, d = new Uint32Array(img.data.buffer);
	for (let i = 0; i < a.length; i++) d[i] = a[i] << 24;
	sp._tgCtx.putImageData(img, 0, 0);
	sp.texture.baseTexture.update();
}

//-----------------------------------------------------------------------------
// 精灵池：草条、阴影只给屏幕附近的建精灵(37 号图 4800 簇、700 条草条 + 300 块阴影，全建要几十 MB 画布，
// 图块层每帧还要给上千个子节点排序)；离开屏幕就还回池子，换给刚进屏幕的那条用(画布够大就复用，按需重画)
//-----------------------------------------------------------------------------
TG.POOL_SPARE = 48;   // 空闲精灵最多留这么多，再多的直接销毁
TG.acquireSprite = function(st, kind, w, h) {
	const free = st.free[kind];
	let best = -1;
	for (let i = 0; i < free.length; i++) {
		const c = free[i]._tgCanvas;
		if (c.width >= w && c.height >= h && (best < 0 || c.width * c.height < free[best]._tgCanvas.width * free[best]._tgCanvas.height)) best = i;
	}
	let sp;
	if (best >= 0) {
		sp = free[best];
		free[best] = free[free.length - 1];
		free.pop();
	} else {
		sp = canvasSprite(Math.ceil(w / 32) * 32, h);
		sp.z = kind === 'base' ? TG.BASE_Z : TG.Z;
		sp.spriteId = Sprite._counter++;   // 比角色精灵晚建 → 同一 y 时画在角色后面(帖子：草根和脚平齐的草在前面)
		if (st.tilemap) st.tilemap.addChild(sp);
	}
	if (sp._tgW !== w || sp._tgH !== h) {
		sp._tgW = w; sp._tgH = h;
		sp.texture.frame = new PIXI.Rectangle(0, 0, w, h);
		sp._tgImage = sp._tgCtx.createImageData(w, h);
	}
	sp.visible = true;
	(kind === 'base' ? st.bases : st.strips).push(sp);
	return sp;
};
TG.releaseSprite = function(st, kind, o) {
	const sp = o.sp;
	o.sp = null;
	if (kind === 'strip') o.buf = null;   // 草条的像素缓冲下次进屏幕时重画，不常驻
	sp._tgStrip = sp._tgBase = null;
	sp.visible = false;
	const used = kind === 'base' ? st.bases : st.strips;
	const i = used.indexOf(sp);
	if (i >= 0) { used[i] = used[used.length - 1]; used.pop(); }
	const free = st.free[kind];
	if (free.length < TG.POOL_SPARE) { free.push(sp); return; }
	sp._tgFree = true;
	if (sp.parent) sp.parent.removeChild(sp);
	sp.destroy();
};

class TallGrassController extends PIXI.Container {
	constructor(st) {
		super();
		this._st = st;
		this.z = 9;          // 排在所有角色后面 → update 在角色精灵更新完之后跑(遮挡要用角色这一帧的图)
		this.y = 0;
		this.spriteId = Sprite._counter++;
	}
	update() {
		const t0 = now();
		TG.updateSprites(this._st);
		TG._perf.draw += now() - t0;
		TG._perf.n++;
	}
	destroy(options) {
		const st = this._st;
		if (this.parent) this.parent.removeChild(this);
		// 换图或读档后管家子弹已经不在了 → 连草一起真销毁；只是开菜单就留着，回来再挂
		if (st === TG._state && st.bullet !== TG.managerBullet()) TG.dispose();
	}
}

TG.ensureLayer = function(st) {
	const scene = SceneManager._scene;
	const tilemap = scene instanceof Scene_Map && scene._spriteset ? scene._spriteset._tilemap : null;
	if (!tilemap || st.tilemap === tilemap) return;
	st.tilemap = tilemap;
	// 草条、阴影精灵在 updateSprites 里按需从池子取；这里把池子里已有的(在用的、空闲的)重新挂上。
	// 新挂上的精灵重新编号：同一 y 时排在角色后面(帖子：草根和脚平齐的草画在前面)
	for (const sp of st.bases.concat(st.free.base)) { sp.spriteId = Sprite._counter++; tilemap.addChild(sp); }
	for (const sp of st.strips.concat(st.free.strip)) { sp.spriteId = Sprite._counter++; tilemap.addChild(sp); }
	for (const sp of st.flames) { sp.spriteId = Sprite._counter++; tilemap.addChild(sp); }
	if (!st.particles) st.particles = [new TallGrassParticles(false), new TallGrassParticles(true)];
	for (const pl of st.particles) { pl.spriteId = Sprite._counter++; tilemap.addChild(pl); }
	st.controller = new TallGrassController(st);
	tilemap.addChild(st.controller);
	// 旧的遮罩随旧角色精灵一起被引擎销毁了，只丢引用
	st.wade = new Map();
	st._spriteOf = null;
};

TG.dispose = function() {
	const st = TG._state;
	TG._state = null;
	if (!st) return;
	if (st.hints && st.hints.size && st.mapId === $gameMap.mapId()) TG.clearLootHints(st, true);   // 换图时 TRP 自己会清
	for (const sp of st.strips.concat(st.bases, st.free.strip, st.free.base)) {
		sp._tgFree = true;
		if (sp.parent) sp.parent.removeChild(sp);
		sp.destroy();
	}
	st.free.strip.length = st.free.base.length = 0;
	if (st.L) { for (const o of st.L.strips) o.sp = null; for (const o of st.L.bases) o.sp = null; }
	for (const sp of st.flames) {
		sp._tgFree = true;
		if (sp.parent) sp.parent.removeChild(sp);
		sp.destroy();
	}
	st.flames.length = 0;
	if (st.flameTex) { for (const tx of st.flameTex) tx.destroy(false); st.flameTex = null; }
	if (st.particles) {
		for (const pl of st.particles) {
			pl._tgFree = true;
			if (pl.parent) pl.parent.removeChild(pl);
			pl.destroy();
		}
		st.particles = null;
	}
	if (st.controller && st.controller.parent) st.controller.parent.removeChild(st.controller);
	TG.clearMask(st);
	st.strips.length = st.bases.length = st.parts.length = 0;
};

TG.screenX = function(px, zoom) {
	return Math.round($gameMap.adjustX(px / Core.TILE) * Core.TILE * zoom) / zoom;
};
TG.screenY = function(py, zoom) {
	return Math.round($gameMap.adjustY(py / Core.TILE) * Core.TILE * zoom) / zoom;
};

TG.updateSprites = function(st) {
	if (!st.ready) return;
	const zoom = $gameScreen.zoomScale() || 1;
	const margin = 96;
	const W = Graphics.width / zoom + margin, H = Graphics.height / zoom + margin;
	// 阴影：进屏幕取精灵(取到就整块重传)，出屏幕还回去；砍草擦过、烧过的阴影标 dirty 重传
	for (const b of st.L.bases) {
		if (b.used === false) continue;  // 画过、整块没有阴影就不建精灵
		const x = TG.screenX(b.x0, zoom), y = TG.screenY(b.y0, zoom);
		if (!(x < W && y < H && x + b.w > -margin && y + b.h > -margin)) { if (b.sp) TG.releaseSprite(st, 'base', b); continue; }
		if (!b.buf) { Core.baseBuf(st.L, b); if (!b.used) continue; }
		let sp = b.sp;
		if (!sp) { sp = b.sp = TG.acquireSprite(st, 'base', b.w, b.h); sp._tgBase = b; b.dirty = true; }
		sp.x = x; sp.y = y;
		if (b.dirty) { b.dirty = false; blitAlpha(sp, b.buf); }
	}
	// 燃烧造成的变化：每条草条最多隔 fireRedrawEvery 帧画一次，按草条编号错开(不在屏幕上的直接交给进屏幕时的整条重画)
	const fs = st.L.fireSet;
	if (fs && fs.size) {
		const every = Math.max(1, Core.P.fireRedrawEvery | 0);
		for (const s of fs) {
			if (!s.sp) { s.fireDirty = false; fs.delete(s); continue; }
			if ((st.frame + s.k) % every === 0) s.dirty = true;
		}
	}
	for (const s of st.L.strips) {
		const x = TG.screenX(s.x0, zoom), y = TG.screenY(s.y, zoom);
		if (!(x < W && y - Core.CH < H && x + s.w > -margin && y + Core.EXT > -margin)) { if (s.sp) TG.releaseSprite(st, 'strip', s); continue; }
		let sp = s.sp;
		if (!sp) { sp = s.sp = TG.acquireSprite(st, 'strip', s.w, s.h); sp._tgStrip = s; s.dirty = true; }
		sp.pivot.y = Core.CH;   // y = 排序线(草根)，图从 y-CH 画到 y+EXT
		sp.x = x; sp.y = y;
		if (s.dirty) blit(sp, Core.drawStrip(s, st.images, st.time));
	}
	TG.updateFlames(st, zoom);
	if (st.particles) {
		const psp = TG.playerSprite(st);
		const feet = $gamePlayer.screenY() + $gameMap.displayY() * Core.TILE;
		if (psp) st.particles[0].setSortY(psp.y - 0.5);
		st.particles[0].paint(st.parts, zoom, feet);
		st.particles[1].paint(st.parts, zoom, feet);
	}
	TG.updateWading(st, zoom);
};

//-----------------------------------------------------------------------------
// 草屑、碎叶：一个容器装全部粒子(只占图块层一个子节点，不参与逐个排序)。
// 排在 z=3 的最后(角色、草条之后)、上层图块(z=4)之下；全部用同一张白纹理染色，一次批量画完
//-----------------------------------------------------------------------------
class TallGrassParticles extends PIXI.Container {
	constructor(front) {
		super();
		this.z = TG.Z;
		this._front = front;
		this.setSortY(front ? 1e7 : 0);
		this._pool = [];
	}
	// 排序用的 y：身前那层排到同 z 最后；身后那层排在玩家前一点(玩家之前画)。pivot 抵消偏移，子精灵按图块层坐标画
	setSortY(y) {
		this.y = y;
		this.pivot.y = y;
	}
	// splitY：玩家脚底线(地图像素)；落地线在它上面的草屑归身后那层
	paint(parts, zoom, splitY) {   // 别叫 render：会盖掉 PIXI 容器自己的渲染方法
		const pool = this._pool, front = this._front;
		let n = 0;
		for (let i = 0; i < parts.length; i++) {
			const p = parts[i];
			if ((p.y >= splitY) !== front) continue;
			if (n >= pool.length) {
				if (pool.length >= 480) break;
				const s = new PIXI.Sprite(PIXI.Texture.WHITE);
				pool.push(s);
				this.addChild(s);
			}
			const sp = pool[n++];
			const sz = Core.particleSize(p);
			sp.visible = true;
			sp.scale.set(sz[0] / 16, sz[1] / 16);
			const c = p.c;
			sp.tint = ((c & 0xff) << 16) | (c & 0xff00) | ((c >>> 16) & 0xff);
			sp.x = TG.screenX(Math.round(p.x), zoom);
			sp.y = TG.screenY(Math.round(p.y), zoom) - Math.round(p.z) - sz[1] + 1;
		}
		for (let i = n; i < pool.length; i++) pool[i].visible = false;
	}
	destroy(options) {
		if (this._destroyed) return;
		// 子精灵用的是共用白纹理，只销毁精灵本身
		if (this._tgFree) return super.destroy({ children: true, texture: false, baseTexture: false });
		if (this.parent) this.parent.removeChild(this);
	}
}

//-----------------------------------------------------------------------------
// 火苗：每簇燃烧的草一个精灵(火苗表 3 种 × 8 帧，12 帧/秒循环)，和角色一起按草根 y 排序，画在自己那簇草前面
//-----------------------------------------------------------------------------
// 火苗表(grassfire.mjs 用 PixelFX 的 burn() 渲染)：每格 32×48，18 帧 15 帧/秒循环，火焰底部在格子第 44 行；
// 行 0~2 大火、行 3~4 小火
TG.FLAME_W = 32; TG.FLAME_H = 48; TG.FLAME_FRAMES = 18; TG.FLAME_FPS = 15; TG.FLAME_OY = 44; TG.FLAME_MAX = 160;
TG.FLAME_BIG = [0, 1, 2]; TG.FLAME_SMALL = [3, 4]; TG.FLAME_BIG_SHARE = 0.5;
TG.flameTextures = function(st) {
	if (st.flameTex) return st.flameTex;
	const bm = st.fireSheet;
	if (!bm || !bm.isReady()) return null;
	bm.smooth = false;
	const base = bm.baseTexture, out = [];
	const rows = Math.floor(bm.height / TG.FLAME_H);
	for (let v = 0; v < rows; v++) for (let f = 0; f < TG.FLAME_FRAMES; f++) {
		out.push(new PIXI.Texture(base, new PIXI.Rectangle(f * TG.FLAME_W, v * TG.FLAME_H, TG.FLAME_W, TG.FLAME_H)));
	}
	st.flameRows = rows;
	return (st.flameTex = out);
};
TG.updateFlames = function(st, zoom) {
	const L = st.L, pool = st.flames;
	let n = 0;
	const tex = L.burning.length ? TG.flameTextures(st) : null;
	if (tex) for (const t of L.burning) {
		if (n >= TG.FLAME_MAX) break;
		let sp = pool[n];
		if (!sp) {
			sp = new TallGrassSprite(tex[0]);
			sp._tgShared = true;
			sp.anchor.set(0.5, 1);
			sp.z = TG.Z;
			sp.spriteId = Sprite._counter++;
			pool.push(sp);
			if (st.tilemap) st.tilemap.addChild(sp);
		}
		n++;
		const age = st.time - t.burnAt, bp = Math.min(1, age / Core.P.burnTime);
		// 刚点着、快烧完、外沿小草簇用小火；其余按编号一半大火一半小火交错(全是大火会糊成一锅)
		// 遗迹矮草(样式 flameBig 0)只用小火
		const big = st.style.flameBig !== undefined ? st.style.flameBig : TG.FLAME_BIG_SHARE;
		const small = age < 0.3 || bp > 0.82 || t.h < Core.style.classes[0] || Core.hash2(t.i, 3, 0) >= big;
		const rows = small ? TG.FLAME_SMALL : TG.FLAME_BIG;
		const row = Math.min(st.flameRows - 1, rows[t.i % rows.length]);
		const frame = Math.floor(st.time * TG.FLAME_FPS + t.phase * TG.FLAME_FRAMES) % TG.FLAME_FRAMES;
		sp.texture = tex[row * TG.FLAME_FRAMES + frame];
		const h2 = t.h * (1 - Core.P.burnShrink * Math.pow(bp, 1.3));
		sp.visible = true;
		sp.x = TG.screenX(t.x + Math.round((t.phase - 0.5) * 4), zoom);
		// 画在自己那簇草前面(下一排之前)；火焰底部抬到草身约三分之一高，火舌顶出草尖。
		// (试过画在草后面从草根升起：30px 的草把 24px 的火整个挡住，只剩火星)
		sp.y = TG.screenY(t.y, zoom) + 0.25;
		sp.pivot.y = Math.round(h2 * 0.35 - t.dy) - (TG.FLAME_H - TG.FLAME_OY);
	}
	for (let i = n; i < pool.length; i++) pool[i].visible = false;
};

//-----------------------------------------------------------------------------
// 武器挥砍：读刀身判定子弹(QJ 算好的矩形碰撞体)，长轴 = 刀身线段，和上一帧连起来扫
// 锐器(武器类型 1)砍成草茬 + 草屑；钝器(2)横向一记冲量，弹簧打到一边再弹回来
// 只读子弹，不改普攻代码：普攻 meleeAttack、旋风斩 senpuuGiriTrail、投出去的 SenpuuGiri、闪步太刀 senpoTach
//-----------------------------------------------------------------------------
TG.BLADE_GROUPS = ['meleeAttack', 'senpuuGiriTrail', 'SenpuuGiri', 'senpoTach'];
// 草丛音效(用户定)：走过草丛音调 90~110 随机、音量 20(走动很频繁)；砍草/钝器打草音调 130~150 随机、音量 40
TG.SE_NAME = '草むら-茂み_ガサッ_';
TG.SE_VOLUME = 40;
TG.SE_WALK_VOLUME = 10;
TG.SE_WALK = [90, 110];
TG.SE_HIT = [130, 150];
TG.SE_WALK_GAP = [18, 26];   // 走路沙沙声最短间隔(帧，随机)，免得每碰一簇响一次
TG.SE_BLADE_TURN = 300;      // 同一颗刀身子弹：刀身转过这么多度才再响一次(普攻一刀 150° 只响一次，旋风斩约每圈一次)
TG.SE_BLADE_MIN = 15;        // 同一颗刀身子弹两次响声至少隔这么多帧(投出去的刀每帧转 30°，否则一秒响 6 次)
TG.SE_BLADE_GAP = 45;        // 不怎么转的刀身(闪步、直线飞)：隔这么多帧也可以再响
TG.playSe = function(range, volume) {
	AudioManager.playSe({ name: TG.SE_NAME, volume: volume || TG.SE_VOLUME, pitch: range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1)), pan: 0 });
};

TG.bladeSegment = function(b) {
	const body = b.QJBody;
	const pts = body && body.calcPoints;
	if (!pts || pts.length !== 4 || !body.pos) return null;
	// 矩形四个角：两条短边的中点连起来就是刀身(长轴)
	const e01 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), e12 = Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y);
	const ox = body.pos.x, oy = body.pos.y;
	if (e01 <= e12) {
		return [ox + (pts[0].x + pts[1].x) / 2, oy + (pts[0].y + pts[1].y) / 2, ox + (pts[2].x + pts[3].x) / 2, oy + (pts[2].y + pts[3].y) / 2];
	}
	return [ox + (pts[1].x + pts[2].x) / 2, oy + (pts[1].y + pts[2].y) / 2, ox + (pts[3].x + pts[0].x) / 2, oy + (pts[3].y + pts[0].y) / 2];
};

TG.weaponHits = function(st) {
	const names = $gameMap._mapBulletsNameQJ;
	if (!names) return;
	let groups = null;
	for (const g of TG.BLADE_GROUPS) if (names[g]) { for (const id in names[g]) { groups = true; break; } if (groups) break; }
	if (!groups) return;
	const actor = $gameParty.leader();
	const weapon = actor && actor.equips()[0];
	const mode = weapon ? (weapon.wtypeId === 1 ? 'cut' : weapon.wtypeId === 2 ? 'push' : null) : null;
	if (!mode) return;
	const bullets = $gameMap._mapBulletsQJ;
	const awayX = $gamePlayer.screenX() + $gameMap.displayX() * Core.TILE;
	for (const g of TG.BLADE_GROUPS) {
		const group = names[g];
		if (!group) continue;
		for (const id in group) {
			const b = bullets[id];
			if (!b || b.deadOver || !b.data) continue;
			const cb = b.data.collisionBox;
			if (!cb || cb[0] !== 'R' || Math.max(cb[1], cb[2]) < 16) continue;   // 展示用武器的判定是 ['C',1]，跳过
			const seg = TG.bladeSegment(b);
			if (!seg) continue;
			let rec = st.blades.get(b);
			if (!rec) { rec = { seg: seg, hits: new Map(), lastSe: -1, turn: 0, turnAtSe: 0 }; st.blades.set(b, rec); }
			// 刀身方向转过的角度累计(取最短方向)
			const a0 = Math.atan2(rec.seg[3] - rec.seg[1], rec.seg[2] - rec.seg[0]), a1 = Math.atan2(seg[3] - seg[1], seg[2] - seg[0]);
			let da = (a1 - a0) * 180 / Math.PI;
			da = ((da % 360) + 540) % 360 - 180;
			rec.turn += Math.abs(da);
			let effective = 0;   // 这一帧真砍到/打到的草(扫过草茬不算)
			Core.bladeHits(st.L, rec.seg, seg, rec.hits, awayX, (t, dir) => {
				effective++;
				if (mode === 'cut') {
					if (t.cut) { effective--; return; }
					TG.cutOne(st, t, dir);
				} else {
					Core.activate(st.L, t);
					t.vel += dir * Core.P.bluntKick;
					if (st.time - t.touch > Core.P.rustleGap) { t.touch = st.time; Core.spawnSpecks(st.parts, t, st.rnd); }
					t.strip.dirty = true;
					TG.takeLoot(st, t);
				}
			}, st.frame);
			rec.seg = seg;
			const since = st.frame - rec.lastSe;
			const again = rec.lastSe < 0 || (since >= TG.SE_BLADE_MIN && (rec.turn - rec.turnAtSe >= TG.SE_BLADE_TURN || since >= TG.SE_BLADE_GAP));
			if (effective > 0 && again && st.frame - st.lastSe > 6) {
				rec.lastSe = st.lastSe = st.frame;
				rec.turnAtSe = rec.turn;
				TG.playSe(TG.SE_HIT);
			}
		}
	}
};

// 砍断一簇草(锐器挥砍和锐器标签共用)：换成草茬、草屑往 dir 那边飞(+1 右)、记进当天的砍草记录、碰到掉落标记就掉
TG.cutOne = function(st, t, dir) {
	let wither = 0;
	if (t.burning) {   // 砍掉正在烧的草：立即灭火，草茬留着砍下那一刻的枯萎颜色
		wither = Core.visual(t, st.time).wither;
		Core.extinguish(st.L, t);
		t.burning = true;   // 让 cutTuft 按着火时的样子(变色、变矮)取草屑
	} else if (t.singed) wither = t.wither || 0;   // 浇灭过的草：草茬也是那个颜色
	const picks = Core.cutTuft(t, st.images, st.time, st.rnd);
	t.burning = false;
	if (wither > 0) t.wither = wither;
	Core.spawnClips(st.parts, t, picks, dir, st.rnd);
	TG.recordCut(st, t);
	TG.takeLoot(st, t);
	Core.activate(st.L, t);
};

//-----------------------------------------------------------------------------
// 锐器标签：组名带 'Sharp' 的子弹(剑气、光剑横扫、回旋斩……)算锐器伤害，不看武器类型，碰撞体碰到的草一律砍断。
// 按子弹自己的碰撞体判断草的受击点(草根往上画出高度的一半，和 bladeHits 一样)在不在里面：圆、凸多边形、复合体
// (月牙、扇形是几块凸多边形拼的)。每帧记下碰撞体各顶点(圆是圆心)的位置，两帧之间顶点移动超过 6 像素时，
// 按顶点从上一帧插值过来、每 6 像素补判一次(最多 12 次)：飞得快的剑气、转得快的剑身(回旋斩)都不会跳过草。
// 碰撞体的形状这一帧变了(块数、顶点数不一样，如光剑横扫每个关键帧换一次扇形)就只判这一帧的。
// 只在子弹打敌人/物件的判定(existData 里 t 是 'G' 的那条)这一帧生效时才砍：月光斩这种子弹活 59 帧、只有出刀那几帧有伤害，
// 草就跟着伤害一起断，不会提前被砍。子弹没有这种判定时一直算生效
//-----------------------------------------------------------------------------
TG.SHARP_GROUP = 'Sharp';
TG.SHARP_STEP = 6;
TG.SHARP_MAX_STEPS = 12;
// 碰撞体此刻的形状(地图像素)：圆 {c:true, x, y, r}，凸多边形 {c:false, v:[x0, y0, x1, y1, …]}；复合体拆成几块
TG.shapesOf = function(body, out) {
	if (!body || !body.pos) return out;
	if (body.type === 0) {
		out.push({ c: true, x: body.pos.x + (body.offset ? body.offset.x : 0), y: body.pos.y + (body.offset ? body.offset.y : 0), r: body.r || 0 });
		return out;
	}
	if (body.type === 2 && body.parts) {
		for (const part of body.parts) TG.shapesOf(part, out);
		return out;
	}
	const pts = body.calcPoints;
	if (!pts || pts.length < 3) return out;
	const v = new Array(pts.length * 2);
	for (let i = 0; i < pts.length; i++) { v[i * 2] = body.pos.x + pts[i].x; v[i * 2 + 1] = body.pos.y + pts[i].y; }
	out.push({ c: false, v: v });
	return out;
};
// 两帧的形状能不能一一对上(块数、种类、顶点数都一样)
TG.sameShapes = function(a, b) {
	if (!b || a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) if (a[i].c !== b[i].c || (!a[i].c && a[i].v.length !== b[i].v.length)) return false;
	return true;
};
// 点在不在形状里；b 是上一帧同一块的形状，f 是从这一帧往上一帧插值的比例(0 = 这一帧)
TG.inShape = function(a, b, f, x, y) {
	if (a.c) {
		const cx = b ? a.x + (b.x - a.x) * f : a.x, cy = b ? a.y + (b.y - a.y) * f : a.y, dx = x - cx, dy = y - cy;
		return dx * dx + dy * dy <= a.r * a.r;
	}
	const v = a.v, w = b ? b.v : null, n = v.length >> 1;
	let sign = 0;
	for (let i = 0; i < n; i++) {
		const i2 = i * 2, j2 = ((i + 1) % n) * 2;
		const ax = w ? v[i2] + (w[i2] - v[i2]) * f : v[i2], ay = w ? v[i2 + 1] + (w[i2 + 1] - v[i2 + 1]) * f : v[i2 + 1];
		const bx = w ? v[j2] + (w[j2] - v[j2]) * f : v[j2], by = w ? v[j2 + 1] + (w[j2 + 1] - v[j2 + 1]) * f : v[j2 + 1];
		const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
		if (cross === 0) continue;
		const sg = cross > 0 ? 1 : -1;
		if (sign === 0) sign = sg;
		else if (sg !== sign) return false;
	}
	return true;
};
// 子弹这一帧的伤害判定生效没有：任一条 'G' 判定的条件满足(或没写条件)就算
TG.sharpActive = function(b) {
	const list = b.data.existData;
	if (!list || typeof b.isExistDataConditionNotMeet !== 'function') return true;
	let any = false;
	for (const d of list) {
		if (!d || !d.t || d.t[0] !== 'G') continue;
		any = true;
		if (!d.c || !b.isExistDataConditionNotMeet(d)) return true;
	}
	return !any;
};
TG.sharpHits = function(st) {
	const names = $gameMap._mapBulletsNameQJ, group = names && names[TG.SHARP_GROUP];
	if (!group) return;
	const bullets = $gameMap._mapBulletsQJ, L = st.L, T = Core.TILE;
	const recs = st.sharp || (st.sharp = new WeakMap());
	const awayX = $gamePlayer.screenX() + $gameMap.displayX() * T;
	for (const id in group) {
		const b = bullets[id];
		if (!b || b.dead || b.deadOver || !b.data) continue;
		const now = TG.shapesOf(b.QJBody, []);
		if (!now.length) continue;
		let rec = recs.get(b);
		if (!rec) { rec = { shapes: null, lastSe: -1 }; recs.set(b, rec); }
		const prev = TG.sameShapes(now, rec.shapes) ? rec.shapes : null;
		rec.shapes = now;
		if (!TG.sharpActive(b)) continue;
		// 外框(这一帧和上一帧合起来)、顶点最远移动了多少、平均往哪边走
		let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, move = 0, sumDx = 0, count = 0;
		const grow = (x, y) => { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; };
		for (let i = 0; i < now.length; i++) {
			const a = now[i], o = prev ? prev[i] : null;
			if (a.c) {
				grow(a.x - a.r, a.y - a.r); grow(a.x + a.r, a.y + a.r);
				if (o) { grow(o.x - o.r, o.y - o.r); grow(o.x + o.r, o.y + o.r); move = Math.max(move, Math.hypot(a.x - o.x, a.y - o.y)); sumDx += a.x - o.x; count++; }
				continue;
			}
			for (let k = 0; k < a.v.length; k += 2) {
				grow(a.v[k], a.v[k + 1]);
				if (o) { grow(o.v[k], o.v[k + 1]); move = Math.max(move, Math.hypot(a.v[k] - o.v[k], a.v[k + 1] - o.v[k + 1])); sumDx += a.v[k] - o.v[k]; count++; }
			}
		}
		const K = prev ? Math.min(TG.SHARP_MAX_STEPS, Math.max(1, Math.ceil(move / TG.SHARP_STEP))) : 1;
		const dir0 = count && Math.abs(sumDx / count) > 0.5 ? Math.sign(sumDx) : 0;
		let n = 0;
		for (let gy = Math.floor(minY / T); gy <= Math.floor((maxY + Core.CH) / T); gy++) {
			for (let gx = Math.floor(minX / T); gx <= Math.floor(maxX / T); gx++) {
				const list = L.grid.get(gy * 4096 + gx);
				if (!list) continue;
				for (const t of list) {
					if (t.cut) continue;
					const px = t.x, py = t.y + t.dy - t.h * 0.5;
					if (px < minX || px > maxX || py < minY || py > maxY) continue;
					// f = 0 是这一帧，往上一帧插值(f = 1 上一帧已经判过)
					let hit = false;
					for (let k = 0; k < K && !hit; k++) {
						const f = k / K;
						for (let i = 0; i < now.length && !hit; i++) hit = TG.inShape(now[i], prev ? prev[i] : null, f, px, py);
					}
					if (!hit) continue;
					TG.cutOne(st, t, dir0 || (px >= awayX ? 1 : -1));
					n++;
				}
			}
		}
		if (n > 0 && (rec.lastSe < 0 || st.frame - rec.lastSe >= TG.SE_BLADE_MIN) && st.frame - st.lastSe > 6) {
			rec.lastSe = st.lastSe = st.frame;
			TG.playSe(TG.SE_HIT);
		}
	}
};

//-----------------------------------------------------------------------------
// 遮住玩家下半身：按前排草簇这一帧实际画的像素，逐列算出从哪一行往下藏(帖子的 wading cut)
//-----------------------------------------------------------------------------
TG.playerSprite = function(st) {
	return TG.spriteOf(st, $gamePlayer);
};

// 角色 → 精灵(按精灵组缓存；场景重建或找不到时重扫一次)
TG.spriteOf = function(st, ch) {
	const set = SceneManager._scene && SceneManager._scene._spriteset;
	if (!set || !set._characterSprites) return null;
	const map = st._spriteOf || (st._spriteOf = new Map());
	let sp = map.get(ch);
	if (sp && sp.parent && sp._character === ch) return sp;
	if (st._spriteOfSet !== set || !sp) {
		map.clear();
		for (const s of set._characterSprites) if (s && s._character) map.set(s._character, s);
		st._spriteOfSet = set;
		sp = map.get(ch);
	}
	return sp && sp.parent ? sp : null;
};

// 角色这一帧在贴图里的矩形。站在草丛(半身)格子上时 MZ 把精灵拆成上半身+下半身两个子精灵，
// 自己的帧宽是 0；拼回完整的一帧，本地坐标照旧是锚点 (0.5, 1)
TG.characterFrame = function(sp) {
	// bmp：精灵当前的位图(半身时上下两半也是它)，后台解码要靠它的 _url 重新读文件
	if (sp._bushDepth > 0 && sp._upperBody && sp._lowerBody) {
		const fu = sp._upperBody.texture.frame, fl = sp._lowerBody.texture.frame;
		return { tex: sp._upperBody.texture, bmp: sp.bitmap, x: fu.x, y: fu.y, width: fu.width, height: fu.height + fl.height };
	}
	const fr = sp.texture.frame;
	return { tex: sp.texture, bmp: sp.bitmap, x: fr.x, y: fr.y, width: fr.width, height: fr.height };
};

// 读像素用的画布(只在主线程同步用，大小只增不减)
TG.alphaContext = function(st, w, h) {
	const cv = st._alphaCanvas || (st._alphaCanvas = document.createElement('canvas'));
	if (cv.width < w) cv.width = w;
	if (cv.height < h) cv.height = h;
	return st._alphaCtx || (st._alphaCtx = cv.getContext('2d', { willReadFrequently: true }));
};

TG.frameAlpha = function(st, fr) {
	const base = fr.tex.baseTexture;
	const src = base && base.resource && base.resource.source;
	if (!src || !base.valid) return null;   // 图还没读完：别把全透明的结果缓存下来(推草每帧都会问，刚生成的事件常碰上)
	let m = st.alphaCache.get(src);
	if (!m) { m = new Map(); st.alphaCache.set(src, m); }
	const key = fr.x + ',' + fr.y + ',' + fr.width + ',' + fr.height;
	let a = m.get(key);
	if (a) return a;
	const w = Math.round(fr.width), h = Math.round(fr.height);
	if (w <= 0 || h <= 0) return null;
	const sheet = TG.sheetAlpha(st, src, fr.bmp);
	if (sheet && sheet.state === 'pending') return null;   // 后台解码中：调用处沿用这个角色上一帧的结果
	if (sheet && sheet.state === 'ready') {
		a = TG.cropAlpha(sheet, Math.round(fr.x), Math.round(fr.y), w, h);
		m.set(key, a);
		return a;
	}
	// 不是图片文件(画布、换色图)或后台读取失败：照旧同步读
	const ctx = TG.alphaContext(st, w, h);
	ctx.clearRect(0, 0, w, h);
	ctx.drawImage(src, fr.x, fr.y, w, h, 0, 0, w, h);
	const d = ctx.getImageData(0, 0, w, h).data;
	a = new Uint8Array(w * h);
	for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
	m.set(key, a);
	return a;
};

// 整张图的不透明度，后台解码。Drill 动作序列每张切片都是单独的图，第一次画到读像素的画布上要在主线程同步解码，
// 安卓实测每次 3~9ms，一个新动作每 50~100ms 换一张切片，就成串掉帧(2026-11-29 37 号图实测 2 秒内 25 次)。
// 改成按位图的 _url 重新读一遍文件(加密版照引擎的做法解密)，交给 createImageBitmap(Blob) 在后台线程解码，
// 主线程只剩画一次、读一次(实测 0.2~0.5ms)；之后这张图所有帧都从整图里切，不再读画布。
// 返回 null = 不走这条路(不是图片元素、找不到文件地址、浏览器不支持)，调用处照旧同步读
TG.ALPHA_ASYNC = true;
TG.sheetAlpha = function(st, src, bmp) {
	if (!TG.ALPHA_ASYNC || typeof createImageBitmap !== 'function' || typeof HTMLImageElement === 'undefined') return null;
	if (!(src instanceof HTMLImageElement)) return null;
	let job = st.sheetAlpha.get(src);
	if (job) return job.state === 'failed' ? null : job;
	if (!bmp || bmp._image !== src || !bmp._url) return null;
	const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
	if (!(sw > 0) || !(sh > 0)) return null;
	job = { state: 'pending', w: 0, h: 0, a: null };
	st.sheetAlpha.set(src, job);
	const fail = () => { job.state = 'failed'; };
	const encrypted = typeof Utils !== 'undefined' && Utils.hasEncryptedImages && Utils.hasEncryptedImages();
	const xhr = new XMLHttpRequest();
	xhr.open('GET', bmp._url + (encrypted ? '_' : ''));
	xhr.responseType = 'arraybuffer';
	xhr.onerror = fail;
	xhr.onload = () => {
		if (xhr.status >= 400 || !xhr.response) return fail();
		let buf = xhr.response;
		try {
			if (encrypted) buf = Utils.decryptArrayBuffer(buf);
		} catch (e) {
			return fail();
		}
		createImageBitmap(new Blob([buf])).then(img => {
			const w = img.width, h = img.height;
			// 和画面上用的那张对不上(读到别的文件、尺寸被改过)就不用，退回同步读
			if (w !== sw || h !== sh) { img.close(); return fail(); }
			const ctx = TG.alphaContext(st, w, h);
			ctx.clearRect(0, 0, w, h);
			ctx.drawImage(img, 0, 0);
			const d = ctx.getImageData(0, 0, w, h).data;
			img.close();
			const a = new Uint8Array(w * h);
			for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
			job.w = w; job.h = h; job.a = a; job.state = 'ready';
		}, fail);
	};
	try {
		xhr.send();
	} catch (e) {
		fail();
	}
	return job;
};

// 从整张图的不透明度里切出一帧(超出图的部分算透明)
TG.cropAlpha = function(sheet, x, y, w, h) {
	const a = new Uint8Array(w * h);
	const x0 = Math.max(0, x), x1 = Math.min(sheet.w, x + w);
	if (x1 <= x0) return a;
	for (let r = 0; r < h; r++) {
		const sy = y + r;
		if (sy < 0 || sy >= sheet.h) continue;
		a.set(sheet.a.subarray(sy * sheet.w + x0, sy * sheet.w + x1), r * w + (x0 - x));
	}
	return a;
};

// 取下一个角色的遮罩。换图时引擎可能已经连角色精灵带遮罩一起销毁了，不能再销毁一次
TG.clearWade = function(rec) {
	const sp = rec.sp, g = rec.g;
	if (sp && !sp._destroyed && sp.mask === g) sp.mask = null;
	if (g && !g._destroyed) {
		if (g.parent) g.parent.removeChild(g);
		g.destroy();
	}
	rec.g = null;
	rec.key = '';
	rec.hash = 0;
};
TG.clearMask = function(st) {
	if (st.wade) for (const rec of st.wade.values()) TG.clearWade(rec);
	st.wade = new Map();
};

// 遮住下半身的角色：玩家 + 站在草丛格子上的事件(敌人等，和推草的是同一批)
TG.WADE_MARGIN = 120;   // 遮罩外圈留白：帧外这么远以内照常显示(角色身上挂的冰冻、血条等子精灵不被裁)
TG.updateWading = function(st, zoom) {
	const t0 = now();
	const wade = st.wade || (st.wade = new Map());
	const seen = st._wadeSeen || (st._wadeSeen = new Set());
	seen.clear();
	const pushers = st._pushers || [];
	for (let i = 0; i < pushers.length; i++) {
		const ch = pushers[i].ch;
		if (ch !== $gamePlayer && !(ch instanceof Game_Event)) continue;
		const sp = TG.spriteOf(st, ch);
		if (!sp) continue;
		let rec = wade.get(sp);
		if (!rec) { rec = { sp: sp, g: null, key: '', hash: 0, lastAlpha: null }; wade.set(sp, rec); }
		seen.add(sp);
		TG.wadeOne(st, rec);
	}
	// 走出草丛、被删掉的角色：取下遮罩
	for (const [sp, rec] of wade) {
		if (seen.has(sp)) continue;
		TG.clearWade(rec);
		wade.delete(sp);
	}
	TG._perf.wade += now() - t0;
};

// 帧的不透明度换到屏幕像素：缩放按 1 算的直接用原图那份；放大/缩小的(史莱姆放大 1.8 倍)最近邻缩放，按尺寸缓存在原图那份上
TG.screenAlpha = function(a, fw, fh, w, h) {
	if (w === fw && h === fh) return a;
	const cache = a.scaled || (a.scaled = new Map());
	const key = w * 65536 + h;
	let s = cache.get(key);
	if (s) return s;
	s = new Uint8Array(w * h);
	for (let r = 0; r < h; r++) {
		const sr = Math.min(fh - 1, Math.floor(r * fh / h)) * fw;
		for (let c = 0; c < w; c++) s[r * w + c] = a[sr + Math.min(fw - 1, Math.floor(c * fw / w))];
	}
	cache.set(key, s);
	return s;
};
// 最低、最高的不透明行和可见身高(第一次用到时算好，记在这份数组上)
TG.alphaRows = function(a, w, h) {
	if (a.lo !== undefined) return a;
	let lo = -1, hi = -1;
	for (let r = h - 1; r >= 0 && lo < 0; r--) for (let c = 0; c < w; c++) if (a[r * w + c]) { lo = r; break; }
	for (let r = 0; r <= lo && hi < 0; r++) for (let c = 0; c < w; c++) if (a[r * w + c]) { hi = r; break; }
	a.lo = lo; a.hi = hi; a.visH = lo < 0 ? 0 : lo - hi + 1;
	return a;
};

TG.wadeOne = function(st, rec) {
	const sp = rec.sp;
	let res = null, w = 0, h = 0, fw = 0, fh = 0, kx = 1, ky = 1, ax = 0, ay = 0;
	// 只处理没转的精灵。缩放 ±10% 以内(呼吸效果)按 1 算，误差不到 3 像素；放得更大更小的(史莱姆放大 1.8 倍)按屏幕像素算
	const sxA = Math.abs(sp.scale.x), syA = Math.abs(sp.scale.y);
	const fr = sp.visible && sp.texture && !sp.rotation && sxA > 0.2 && syA > 0.2 ? TG.characterFrame(sp) : null;
	if (fr && fr.width > 0 && fr.height > 0) {
		fw = Math.round(fr.width); fh = Math.round(fr.height);
		kx = sxA > 0.9 && sxA < 1.1 ? 1 : sxA; ky = syA > 0.9 && syA < 1.1 ? 1 : syA;
		w = Math.round(fw * kx); h = Math.round(fh * ky);   // 以下 w、h、遮挡计算都是屏幕像素
		ax = sp.anchor.x; ay = sp.anchor.y;
		const left = sp.x - w * ax, top = sp.y - h * ay;
		const CH = Core.CH;
		// 脚底线 = 帧里最低的不透明行。贴图画布大、身体下面留了透明边的(史莱姆、浅羽小动物)，
		// 锚点 sp.y 比看得见的脚低 30~40 像素：按锚点挑草条会全落在身体下面，真脚和锚点之间的草又排在角色后面画
		// 这帧的图还在后台解码(TG.sheetAlpha)：沿用这个角色上一帧同尺寸的结果，别让遮罩空掉一两帧
		let a0 = TG.frameAlpha(st, fr), stale = false;
		if (a0) rec.lastAlpha = { a: a0, fw: fw, fh: fh };
		else if (rec.lastAlpha && rec.lastAlpha.fw === fw && rec.lastAlpha.fh === fh) { a0 = rec.lastAlpha.a; stale = true; }
		const alpha = a0 ? TG.alphaRows(TG.screenAlpha(a0, fw, fh, w, h), w, h) : null;
		const foot = alpha && alpha.lo >= 0 ? Math.min(sp.y, top + alpha.lo + 1) : sp.y;
		// 草根不高于脚底线的草条才会盖住角色：锚点以下的本来就排在角色之后画；脚底线和锚点之间的排在角色之前，
		// 靠遮罩把身体挖掉露出来。先收集，输入没变(站着不动、草也不动)就沿用上一帧的遮罩
		const list = st._wadeList || (st._wadeList = []);
		list.length = 0;
		// 沿用旧结果的那几帧另算哈希：真结果到了以后即使帧和草都没变也要重算一次遮罩
		let hash = (Math.imul(fr.x | 0, 31) + (fr.y | 0) * 7 + w * 131 + h + (sp.scale.x < 0 ? 977 : 0) + (stale ? 7919 : 0)) | 0;
		for (const s of st.strips) {
			if (!s.visible) continue;
			const strip = s._tgStrip;
			if (s.y < foot || s.y - CH - Core.EXT >= foot) continue;
			for (const t of strip.tufts) {
				const tx = s.x + (t.x - strip.x0);
				if (tx + Core.CW + 16 < left || tx - Core.CW - 16 > left + w) continue;
				const vis = Core.visual(t, st.time);
				const ox = Math.round(tx - Core.ROOT_X - left), oy = Math.round(s.y - 1 - top) + t.dy;
				hash = (Math.imul(hash, 31) + Math.imul(ox + 512, 4099) + Math.imul(oy + 512, 65537) + Core.signature(t, vis)) | 0;
				list.push(t, vis, ox, oy);
			}
		}
		if (list.length && rec.g && hash === rec.hash) return;
		rec.hash = hash;
		const cover = st._cover && st._cover.length >= w * h ? st._cover : (st._cover = new Uint32Array(w * h));
		cover.fill(0, 0, w * h);
		for (let i = 0; i < list.length; i += 4) {
			const t = list[i];
			Core.drawTuft(cover, w, h, list[i + 2], list[i + 3], st.images, t, list[i + 1]);
		}
		if (list.length) {
			if (alpha) {
				if (alpha.visH) st.faceOf.set(sp._character, Math.round(alpha.visH * Core.P.faceRatio));
				if (sp.scale.x < 0) {
					// 左右翻转的角色：遮挡按画面算，图像素按翻转后读
					const m = st._flipAlpha && st._flipAlpha.length >= w * h ? st._flipAlpha : (st._flipAlpha = new Uint8Array(w * h));
					for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) m[r * w + c] = alpha[r * w + (w - 1 - c)];
					res = Core.wading(m, cover, w, h);
				} else {
					res = Core.wading(alpha, cover, w, h);
				}
			}
		}
	}
	if (!res) {
		if (rec.g) TG.clearWade(rec);
		return;
	}
	const key = res.cut.join(',') + '|' + res.crumbs.join(',');
	if (key === rec.key && rec.g) return;
	rec.key = key;
	let g = rec.g;
	if (!g) {
		g = rec.g = new PIXI.Graphics();
		sp.addChild(g);
		sp.mask = g;
	}
	g.clear();
	g.beginFill(0xffffff, 1);
	const sx = sp.scale.x < 0 ? -1 : 1;
	// 帧外一圈照常显示，只藏帧里被草挡住的部分(本地坐标：原点在锚点，缩放前的帧像素 fw × fh)
	const M = TG.WADE_MARGIN, fl = -fw * ax, ft = -fh * ay;
	g.drawRect(fl - M, ft - M, fw + 2 * M, M);          // 上
	g.drawRect(fl - M, ft, M, fh + M);                  // 左
	g.drawRect(fl + fw, ft, M, fh + M);                 // 右
	g.drawRect(fl, ft + fh, fw, M);                     // 下
	for (const r of Core.maskRects(res, w, h)) {
		// 屏幕像素 → 本地坐标(除以缩放)；翻转精灵的本地 x 方向和画面相反
		const lx = sx > 0 ? r[0] - w * ax : (w * ax) - (r[0] + r[2]);
		g.drawRect(lx / kx, (r[1] - h * ay) / ky, r[2] / kx, r[3] / ky);
	}
	g.endFill();
};

TG.stats = function() {
	const st = TG._state, p = TG._perf;
	const n = Math.max(1, p.n);
	const out = {
		tufts: st && st.L ? st.L.tufts.length : 0,
		style: st ? st.style.name : '',
		strips: st && st.L ? st.L.strips.length : 0,
		sprites: st ? st.strips.length + st.bases.length + st.free.strip.length + st.free.base.length : 0,
		active: st && st.L ? st.L.active ? st.L.active.length : 0 : 0,
		cut: st && st.L ? st.L.tufts.filter(t => t.cut).length : 0,
		restored: st ? st.restored || 0 : 0,
		grassTiles: st ? st.grassTiles || 0 : 0, lootLeft: TG.lootLeft(),
		lootMarked: st && st.L ? st.L.tufts.filter(t => t.loot).length : 0,
		tickMs: +(p.tick / n).toFixed(4), drawMs: +(p.draw / n).toFixed(4), wadeMs: +(p.wade / n).toFixed(4), frames: p.n,
	};
	p.tick = p.draw = p.wade = p.n = 0;
	return out;
};

})(typeof window !== 'undefined' ? window : globalThis);
