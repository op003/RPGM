//=============================================================================
// TRP_ParticleMZ_ElementalReaction.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc [TRP粒子预设] 元素反应粒子：冰（冰焰/冰雾/冰箭）、火（火雾/火箭）、雷（金色雷电/雷雾/雷箭）、毒（杀虫剂毒雾/毒柱/毒气泡/毒箭）、水（水花/水箭）、冰火对冲蒸汽
 * @author Shiroin
 * @requiredAssets img/particles/dust1
 * @requiredAssets img/particles/dust2
 * @requiredAssets img/particles/dust3
 * @requiredAssets img/particles/dust4
 * @requiredAssets img/particles/smog1
 * @requiredAssets img/particles/smog2
 * @requiredAssets img/particles/bubble1
 * @requiredAssets img/particles/cloud1
 * @requiredAssets img/particles/cloud2s
 * @requiredAssets img/particles/cloud2
 * @requiredAssets img/particles/smoke1
 * @requiredAssets img/particles/smoke2
 * @requiredAssets img/particles/thunder1
 * @requiredAssets img/particles/particle8
 * @requiredAssets img/particles/thunder3
 * @requiredAssets img/particles/thunder2
 * @requiredAssets img/particles/thunder1_2
 *
 * @help
 * 本插件必须放在 TRP_ParticleMZ_Preset.js 之后。
 *
 * 元素相关的 TRP 粒子预设统一定义在这里（2026-10-25 由 TRP_ParticleMZ_FrostFlame.js、
 * TRP_ParticleMZ_BurnMist.js 与 TRP_ParticleMZ_PoisonMist.js 合并而成）。
 *
 * 新增元素时，按元素雾的三件套补齐预设，再到 QJ-MPMZLib-WeaponEffects.js 的
 * QJ.MPMZ.tl.ex_elementMist.register 里填上预设名：
 *   xxxMistArc       普通挥砍：一次性小团（emitterLifetime 0.12、每波2颗、发射半径10px），
 *                    喷出方向由技能逻辑按各团所在角度改为沿刀光弧线向外，不要加向上的加速度；
 *   xxxMistArcFaint  燕返等额外攻击：由 xxxMistArc 派生，透明度 ×0.4、每波1颗；
 *   xxxMistArrow     箭矢：绑在箭头持续喷发（frequency 0.01、emitterLifetime -1），
 *                    需要尾迹朝箭的反方向时在 register 里设 arrowTrailSpread。
 *
 * ━━━━━━━━━━━━━━━━━━━━ 冰 ━━━━━━━━━━━━━━━━━━━━
 *
 * 预设名：frostFlameMist
 * 使用贴图：smog1.png, smog2.png, cloud2s.png, cloud2.png
 *
 * 供透明 QJ 冰焰判定弹使用。粒子会跟随判定弹喷出，判定弹速度
 * 归零时由技能逻辑停止发射，已经生成的粒子随后自然淡出。
 *
 * 预设名：frostEffect（冰霜效果）
 * 使用贴图：smoke2.png, smoke1.png, smog1.png
 *
 * 冰霜陷阱雾气：持续喷发、白色渐变冰蓝、滤色混合，从无到有慢慢浮现。
 * 由外部提供的模板（原名 icesmoke1）收录，参数未改。
 *
 * 预设名：iceMistArc
 * 使用贴图：smoke2.png, smoke1.png, smog1.png
 *
 * 由 frostEffect 派生，供冰属性近战的冰雾（QJ.MPMZ.tl.ex_elementMist 的 ice 元素）使用：
 * 每次挥砍沿刀光弧线放 5 团，一出现就有一定大小和浓度、约 0.15 秒鼓到最大，
 * 0.12 秒内喷完，粒子 0.7~1.1 秒淡出，紧跟挥砍成形；发射半径收到 10px、
 * 放大上限降到 1.3，多团排成一道弧形雾气而不糊成一片；
 * 喷出方向由技能逻辑按各团所在角度改为沿弧线向外。
 *
 * 预设名：iceMistArcFaint
 * 使用贴图：smoke2.png, smoke1.png, smog1.png
 *
 * 由 iceMistArc 派生，供燕返等额外攻击的冰雾使用：透明度为四成、每波1颗，
 * 与主挥砍的冰雾重叠时不会叠成一大团白光。
 *
 * 预设名：iceMistArrow
 * 使用贴图：smoke2.png, smoke1.png, smog1.png
 *
 * 由 frostEffect 派生，供冰属性箭矢（QJ.MPMZ.tl.ex_elementArrow 的 ice 元素）使用：
 * 绑在箭头持续喷发（每秒100颗），粒子几乎不动、0.35~0.5 秒内鼓大并快速淡出，
 * 沿弹道留下一道冰雾尾迹；箭消失时停止喷发，已留下的尾迹照常淡出。
 *
 * ━━━━━━━━━━━━━━━━━━━━ 火 ━━━━━━━━━━━━━━━━━━━━
 *
 * 预设名：burnMistArc
 * 使用贴图：smog2.png, smoke2.png, smoke1.png
 *
 * 参考 TRP 自带的 fire_c（キャラ:大きな炎，红→橙、加算混合）改写，
 * 供炎上属性近战的火雾（QJ.MPMZ.tl.ex_elementMist 的 fire 元素）使用：
 * 每次挥砍沿刀光弧线放 5 团，一出现就可见、约 0.1 秒窜到最旺，
 * 0.12 秒内喷完，火苗 0.45~0.7 秒内缩小熄灭；不加向上的加速度（fire_c 同样没有），
 * 火苗从头到尾都沿弧线向外，弧形不会被往上拽散；
 * 发射半径 10px（与冰雾相同），喷出方向由技能逻辑按各团所在角度改为沿弧线向外。
 * fire_c 原版是从 96px 宽的底边以 250px/秒往上喷的大火柱，直接套在刀光上会糊成一片火墙。
 *
 * 预设名：burnMistArcFaint
 * 使用贴图：smog2.png, smoke2.png, smoke1.png
 *
 * 由 burnMistArc 派生，供燕返等额外攻击的火雾使用：透明度为四成、每波1颗，
 * 与主挥砍的火雾重叠时不会加算成一大团白光。
 *
 * 预设名：burnMistArrow
 * 使用贴图：smog2.png, smoke2.png, smoke1.png
 *
 * 由 burnMistArc 派生，供炎上属性箭矢（QJ.MPMZ.tl.ex_elementArrow 的 fire 元素）使用：
 * 绑在箭头持续喷发（每秒100颗），火苗朝箭的反方向喷出（方向由技能逻辑按箭的飞行角度设定），
 * 0.25~0.4 秒内缩小熄灭，沿弹道拖出一道火焰尾迹；箭消失时停止喷发，已留下的尾迹照常熄灭。
 *
 * ━━━━━━━━━━━━━━━━━━━━ 雷 ━━━━━━━━━━━━━━━━━━━━
 *
 * 预设名：goldThunder（金色雷电）
 * 使用贴图：thunder1.png, particle8.png
 *
 * 外部提供的模板 darkthunder1（紫色雷球）原样收录，只把颜色从淡紫→深蓝改为金黄→深琥珀。
 *
 * 预设名：thunderMistArc
 * 使用贴图：thunder3.png, thunder2.png, thunder1_2.png
 *
 * 供打雷属性近战的雷雾（QJ.MPMZ.tl.ex_elementMist 的 thunder 元素）使用：沿刀光弧线噼啪跳动约 0.25 秒的电弧。
 * 颜色、混合沿用 goldThunder，其余按电弧重新设定：每道闪电只亮 2~4 帧就消失，紧接着在旁边换贴图、
 * 换角度和翻转再闪（每 2 帧闪 2 道），看起来是同一道电弧在不停跳动；约 30~45px、不移动、不放大；
 * 贴图转 90°（angle），电弧横躺在刀光弧线上。不用自带大片雾光的 thunder1 和光点 particle8（叠起来是一团雾）。
 * 雷雾不补喷，挥砍完约 0.3 秒停止。
 *
 * 预设名：thunderMistArcFaint
 * 由 thunderMistArc 派生，供燕返等额外攻击的雷雾使用：透明度为四成、每 2 帧只闪 1 道。
 *
 * 预设名：thunderMistArrow
 * 由 thunderMistArc 派生，供打雷属性箭矢（QJ.MPMZ.tl.ex_elementArrow 的 thunder 元素）使用：
 * 箭飞行期间每 2 帧闪 2 道，贴图不转、喷出方向由技能逻辑设为箭的反方向，电弧顺着弹道断续跳动。
 *
 * ━━━━━━━━━━━━━━━━━━━━ 毒 ━━━━━━━━━━━━━━━━━━━━
 *
 * 预设名：poisonMist
 * 使用贴图：smog1.png, smog2.png, cloud2s.png, cloud2.png
 *
 * 供灭虫杖的杀虫剂毒雾（QJ.MPMZ.tl.ex_exterminationMagicBullet）使用，固定是绿色，不要改色。
 * 以 aura_static_b 为设计基础，但改为覆盖圆心的实心圆出生区域，
 * 并降低向外速度，避免形成中央镂空的圆环。
 *
 * 预设名：poisonPillar（毒柱）
 * 使用贴图：bubble1.png, smog2.png
 *
 * 外部提供的模板 poisonpillar1（250403）原样收录。不是雾，而是毒气泡：圈状的气泡（bubble1）和软雾团（smog2）混在一起，
 * 原地不动，由小鼓大，颜色从深紫（#410d62）渐变成淡紫（#e1b9fa），寿命过半后淡出。
 * 中毒属性的毒雾三件套从它派生，与冰（霜雾）、火（火苗）、雷（电弧）的风格区分开。
 *
 * 预设名：poisonMistArc
 * 使用贴图：bubble1.png, smog2.png
 *
 * 由 poisonPillar 派生，供中毒属性近战的毒气泡（QJ.MPMZ.tl.ex_elementMist 的 poison 元素）使用：
 * 每次挥砍沿刀光弧线放 5 团，每团在约 0.2 秒内陆续冒出气泡，气泡由小鼓大、略向外飘，约 0.5~1.0 秒后淡出；
 * 气泡缩到约 33px（原版柱状的一半），5 团才能排成弧形；喷出方向由技能逻辑按各团所在角度改为沿弧线向外。
 *
 * 预设名：poisonMistArcFaint
 * 使用贴图：bubble1.png, smog2.png
 *
 * 由 poisonMistArc 派生，供燕返等额外攻击的毒气泡使用：透明度为四成、每波1颗。
 *
 * 预设名：poisonMistArrow
 * 使用贴图：bubble1.png, smog2.png
 *
 * 由 poisonMistArc 派生，供中毒属性箭矢（QJ.MPMZ.tl.ex_elementArrow 的 poison 元素）使用：
 * 绑在箭头持续冒泡（每秒约70颗），气泡原地不动、0.4~0.6 秒内淡出，沿弹道留下一串紫色气泡。
 *
 * 预设名：poisonIceMistArc
 * 使用贴图：smoke2.png, smoke1.png, smog1.png
 *
 * 毒冰雾：玩家同时拥有冰属性和毒属性时，冰雾（iceMistArc）换用的外观（QJ.MPMZ.tl.ex_elementMist.looks），
 * 白色的冰雾"异化"成紫色的毒雾：只改颜色和透明度曲线，形状、大小、喷发时长、粒子寿命全部照搬 iceMistArc，
 * 所以冰结的判定时长、冷量、几率都不变（判定时长由预设算出）。颜色用时间渐变（colorMode 0）：
 * 刚喷出时是霜白（#f6eeff），霜白保持约 0.3 秒，到约六成寿命转为荧光紫，最后落到深紫（#6f33c4），看得出是冰雾在变质；
 * 毒气泡不画在这套预设里——同样沿着刀光弧线的毒属性毒气泡（poisonMistArc）本来就叠在同一个位置上，
 * 两层各自的疏密都不用动。
 *
 * 预设名：poisonIceMistArcFaint
 * 使用贴图：smoke2.png, smoke1.png, smog1.png
 *
 * 由 iceMistArcFaint 改色，燕返等额外攻击的毒冰雾：颜色同 poisonIceMistArc，透明度为其四成。
 *
 * 预设名：poisonIceMistArrow
 * 使用贴图：smoke2.png, smoke1.png, smog1.png
 *
 * 由 iceMistArrow 改色，箭矢的毒冰雾尾迹：寿命只有半秒，颜色渐变压缩成淡紫→紫，其余同 iceMistArrow。
 *
 * ━━━━━━━━━━━━━━━━━━━━ 水 ━━━━━━━━━━━━━━━━━━━━
 *
 * 水属性绑定12号"湿润"状态（计划降低移动速度）。已在 ex_elementMist.register('water', …) 登记，
 * 攻击附加湿润时自动生效；湿润的效果本身尚未实现（ex_enemyWet 为占位）。
 *
 * 预设名：waterSplash（水花）
 * 使用贴图：dust4.png, dust2.png, smog1.png
 *
 * 外部提供的模板 ikawater1（241122）原样收录。小水滴（dust4、dust2）混着软雾团（smog1），蓝→青的随机色、加算混合，
 * 以 500px/秒高速溅出、0.2 秒内失速。水属性的三件套从它派生，与冰（霜雾）、火（火苗）、雷（电弧）、毒（气泡）区分开。
 *
 * 预设名：waterMistArc
 * 使用贴图：dust4.png, dust2.png, dust1.png, dust3.png, smog1.png
 *
 * 由 waterSplash 派生，供水属性近战的水花（QJ.MPMZ.tl.ex_elementMist 的 water 元素）使用：
 * 每次挥砍沿刀光弧线放 5 团，每团 0.11 秒内一口气溅出约 25 颗，出生即可见，
 * 先沿弧线向外高速甩出约 7~54px、再迅速失速，并在重力（y=150）下往下落，0.4~0.6 秒内淡出——挥刀甩出一道水花。
 * 贴图加上 dust1、dust3，水滴占八成、雾团只占两成，并略微放大，一颗颗水珠看得清
 * （原版三张贴图在亮草地上加算成一片发白的青雾，像雾不像水，也容易和冰雾混淆）。
 * 发射半径 10px，喷出方向由技能逻辑按各团所在角度改为沿弧线向外。判定时长约 43 帧（particleSpan）。
 *
 * 预设名：waterMistArcFaint
 * 使用贴图：同 waterMistArc
 *
 * 由 waterMistArc 派生，供燕返等额外攻击的水花使用：透明度为四成、每波2颗（原来每波5颗，同为约四成；
 * 每波1颗时一团只剩5颗小水滴，几乎看不见）。
 *
 * 预设名：waterMistArrow
 * 使用贴图：同 waterMistArc
 *
 * 由 waterMistArc 派生，供水属性箭矢（QJ.MPMZ.tl.ex_elementArrow 的 water 元素）使用：
 * 绑在箭头持续甩出水滴（每秒约125颗），水滴比挥砍的小一圈、朝箭的反方向（±30°，见 register 的 arrowTrailSpread）甩开后往下落约 7~15px，
 * 0.3~0.45 秒内淡出，沿弹道留下一串淋漓的水迹；箭消失时停止喷发，已甩出的水滴照常落尽。
 *
 * ━━━━━━━━━━━━━━━━━━━━ 元素反应 ━━━━━━━━━━━━━━━━━━━━
 *
 * 预设名：smoke_c3
 * 使用贴图：smoke2.png, smoke1.png
 *
 * 冰火对冲点的一次性白色蒸汽：0.15 秒内在半径 14px 内喷出一小团，
 * 半透明、缓慢鼓大并上浮约一格，1.5 秒内淡出，集中在被抵消的火焰附近
 * （对比 smoke_c2 的 80px 宽发射区与 3 倍放大）。用 particlePlay 播放，播完自动清理。
 *
 */

(() => {
    "use strict";

    if (typeof $dataTrpParticlePreset === "undefined") return;

    // ==================== 冰 ====================

    $dataTrpParticlePreset.frostFlameMist = {
        version: 4,
        alpha: {
            list: [
                { time: 0, value: 0 },
                { time: 0.06, value: 0.34 },
                { time: 0.58, value: 0.2 },
                { time: 1, value: 0 }
            ]
        },
        scale: {
            list: [
                { time: 0, value: 0.22 },
                { time: 0.48, value: 0.58 },
                { time: 1, value: 0.82 }
            ],
            minimumScaleMultiplier: 0.72
        },
        speed: {
            list: [
                { time: 0, value: 72 },
                { time: 0.22, value: 18 },
                { time: 0.62, value: 4 },
                { time: 1, value: 0 }
            ],
            minimumSpeedMultiplier: 0.58
        },
        color: {
            list: [
                { time: 0, value: "#e8fbff" },
                { time: 0.42, value: "#79ddff" },
                { time: 1, value: "#348cff" }
            ]
        },
        colorMode: 0,
        acceleration: { x: 0, y: -1 },
        maxSpeed: NaN,
        startRotation: { min: 0, max: 360 },
        rotationSpeed: { min: -20, max: 20 },
        angle: -1,
        mirrorType: 2,
        orderedArt: 0,
        // 最后一批粒子约在25帧内完全淡出；判定弹会保留到淡出结束。
        lifetime: { min: 0.32, max: 0.42 },
        blendMode: "screen",
        // 提高单个发射器的视觉密度，填满高速移动时相邻采样点之间的空隙。
        // 这里只增加轻量的 PIXI 粒子，不增加负责碰撞的 QJ 子弹数量。
        frequency: 0.02,
        spawnChance: 1,
        particlesPerWave: 3,
        // 持续喷射，速度归零时由 particleClear(false) 精确停止。
        emitterLifetime: -1,
        maxParticles: 64,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "circle",
        pos: { x: 0, y: 0 },
        spawnCircle: { x: 0, y: 0, r: 11, minR: 0 },
        noRotation: false,
        addAtBack: false,
        image: "smog1,smog2,cloud2s,cloud2",
        targetType: 0,
        comment: "QJ冰焰判定弹用蓝色聚焦喷雾；失速后自然淡出"
    };

    // 冰霜效果：冰霜陷阱雾气，外部提供的模板（原名 icesmoke1）按原参数收录。
    $dataTrpParticlePreset.frostEffect = {
        alpha: {
            list: [
                { time: 0, value: 0 },
                { time: 0.1, value: 0.4 },
                { time: 0.5, value: 0.35 },
                { time: 1, value: 0 }
            ]
        },
        scale: {
            list: [
                { time: 0, value: 0 },
                { time: 0.5, value: 2 },
                { time: 1, value: 1 }
            ],
            minimumScaleMultiplier: 0.5
        },
        speed: {
            list: [
                { time: 0, value: 1 },
                { time: 0.2, value: 30 },
                { time: 1, value: 10 }
            ],
            minimumSpeedMultiplier: 0.5
        },
        color: {
            list: [
                { time: 0, value: "#ffffff" },
                { time: 1, value: "#94eef8" }
            ]
        },
        colorMode: 1,
        acceleration: { x: 0, y: 0 },
        maxSpeed: null,
        startRotation: { min: -90, max: -90 },
        noRotation: false,
        rotationSpeed: { min: 0, max: 0 },
        angle: 0,
        mirrorType: 0,
        orderedArt: 0,
        lifetime: { min: 1, max: 2 },
        blendMode: "SCREEN",
        frequency: 0.02,
        spawnChance: 1,
        particlesPerWave: 1,
        emitterLifetime: -1,
        maxParticles: 10000,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "circle",
        pos: { x: 0, y: 0 },
        spawnRect: null,
        spawnCircle: { x: 0, y: -36, r: 40 },
        particleSpacing: 0,
        angleStart: 0,
        bdt: 0,
        brt: 0,
        br: 0,
        bdr: 0,
        bdx: 0,
        bdy: 0,
        addAtBack: false,
        image: "smoke2,smoke1,smog1",
        targetType: 0,
        comment: "冰霜效果：冰霜陷阱雾气（外部模板 icesmoke1，250131）"
    };

    // 冰属性近战冰雾：拷贝冰霜效果后改为短促的一次性喷发，原版保持不变。
    const iceMistArc = JSON.parse(JSON.stringify($dataTrpParticlePreset.frostEffect));
    // 原版透明度、大小都从0开始、到寿命一半才最大，陷阱慢慢浮现合适，跟在挥砍后面却显得慢半拍；
    // 改为一出现就可见，约0.15秒鼓到最大。放大上限从2降到1.3，5团排在一起才看得出弧形。
    iceMistArc.alpha.list = [
        { time: 0, value: 0.25 },
        { time: 0.05, value: 0.4 },
        { time: 0.5, value: 0.35 },
        { time: 1, value: 0 }
    ];
    iceMistArc.scale.list = [
        { time: 0, value: 0.6 },
        { time: 0.2, value: 1.3 },
        { time: 1, value: 0.8 }
    ];
    // 原版初速只有1、0.2秒后才加速；冰雾一出现就向外鼓出。
    iceMistArc.speed.list = [
        { time: 0, value: 30 },
        { time: 1, value: 10 }
    ];
    // 0.12秒内喷完（每波2颗），粒子0.7~1.1秒淡出；冰雾的判定时长就是粒子散尽的时长（约74帧，见 ex_elementMist.particleSpan）。
    iceMistArc.lifetime = { min: 0.7, max: 1.1 };
    iceMistArc.emitterLifetime = 0.12;
    iceMistArc.particlesPerWave = 2;
    iceMistArc.maxParticles = 20;
    // 原版为陷阱上移36px、半径40px；冰雾每团只占弧线上的一小段。
    iceMistArc.spawnCircle = { x: 0, y: 0, r: 10 };
    iceMistArc.comment = "冰属性近战冰雾：沿刀光弧线的一次性冰霜雾气（改自冰霜效果 frostEffect）";
    $dataTrpParticlePreset.iceMistArc = iceMistArc;

    // 燕返等额外攻击的冰雾：与主挥砍落在同一片弧线上，多个发射器滤色叠加会糊成一大团白光（用户实测），
    // 透明度降到四成、每波只喷1颗，叠在主挥砍的冰雾上只加一层薄雾。
    const iceMistArcFaint = JSON.parse(JSON.stringify(iceMistArc));
    for (const point of iceMistArcFaint.alpha.list) point.value = Math.round(point.value * 0.4 * 1000) / 1000;
    iceMistArcFaint.particlesPerWave = 1;
    iceMistArcFaint.comment = "额外攻击冰雾：燕返留下的淡冰雾（改自 iceMistArc）";
    $dataTrpParticlePreset.iceMistArcFaint = iceMistArcFaint;

    // 冰属性箭矢：箭头持续喷出冰雾，沿弹道留下一道淡出的尾迹（QJ.MPMZ.tl.ex_elementArrow）。
    const iceMistArrow = JSON.parse(JSON.stringify($dataTrpParticlePreset.frostEffect));
    // 每秒100颗：箭速8~20px/帧时相邻两颗相隔约5~12px，一帧内的几颗由发射器沿飞行路线均匀插值，连成一条不断开的雾带；
    // 相邻几颗互相重叠、滤色叠亮，单颗透明度不用太高。
    iceMistArrow.frequency = 0.01;
    // 出生后很快变淡，后半段只剩一层薄雾：箭飞过的地方马上散掉，不会被误认成残留在地图上的冰雾。
    iceMistArrow.alpha.list = [
        { time: 0, value: 0.35 },
        { time: 0.1, value: 0.32 },
        { time: 0.45, value: 0.12 },
        { time: 1, value: 0 }
    ];
    // 箭头处约10~20px收得很紧，往后鼓到约22~45px再淡出，像冷气在弹道上扩散。
    iceMistArrow.scale.list = [
        { time: 0, value: 0.45 },
        { time: 0.3, value: 0.8 },
        { time: 1, value: 1 }
    ];
    // 初速很低，粒子留在出生位置附近，尾迹保持弹道的形状。
    iceMistArrow.speed.list = [
        { time: 0, value: 12 },
        { time: 1, value: 2 }
    ];
    iceMistArrow.startRotation = { min: 0, max: 360 };
    // 寿命0.35~0.5秒：尾迹约覆盖最近20~30帧的弹道（普通箭约300px），较浓的只有前一半。每支箭同时约43颗。
    // 0.6~1秒时箭飞走后尾迹还停留太久，看起来像残留在地图上（用户实测）。
    iceMistArrow.lifetime = { min: 0.35, max: 0.5 };
    iceMistArrow.emitterLifetime = -1;
    iceMistArrow.maxParticles = 60;
    iceMistArrow.spawnCircle = { x: 0, y: 0, r: 4 };
    iceMistArrow.comment = "冰属性箭矢：箭头持续喷雾、沿弹道留下冰雾尾迹，箭消失后尾迹淡出（改自冰霜效果 frostEffect）";
    $dataTrpParticlePreset.iceMistArrow = iceMistArrow;

    // ==================== 火 ====================

    // 篝火：沿用 fire_c 的红橙渐变、加算和三张烟片，收窄到木柴底座的中央。
    // 出火口宽30px，位于事件脚底上方20px的木柴中心；持续喷发，熄灭时由 particleOff 自然收尾。
    $dataTrpParticlePreset.bonfireFlame = {
        alpha: {list: [{time: 0, value: 0}, {time: 0.15, value: 0.85}, {time: 0.55, value: 0.65}, {time: 1, value: 0}]},
        scale: {list: [{time: 0, value: 0.27}, {time: 0.2, value: 0.85}, {time: 0.6, value: 0.54}, {time: 1, value: 0}], minimumScaleMultiplier: 0.6},
        speed: {list: [{time: 0, value: 140}, {time: 1, value: 70}], minimumSpeedMultiplier: 0.75},
        color: {list: [{time: 0, value: '#ff2e2e'}, {time: 1, value: '#ffb92e'}]},
        colorMode: 0, acceleration: {x: 0, y: 0}, maxSpeed: 0,
        startRotation: {min: -98, max: -82}, rotationSpeed: {min: 0, max: 0},
        angle: 0, mirrorType: 0, orderedArt: 0,
        lifetime: {min: 0.6, max: 0.9}, blendMode: 'ADD',
        frequency: 0.02, spawnChance: 1, particlesPerWave: 2,
        emitterLifetime: -1, maxParticles: 96,
        fluctuation: {max: 0, sensitivity: 0},
        spawnType: 'rect', pos: {x: 0, y: -20}, spawnRect: {x: -15, y: 0, w: 30, h: 2},
        noRotation: false, addAtBack: false,
        image: 'smog2,smoke2,smoke1', targetType: 0,
        comment: '篝火：木柴底座上的持续火焰（改自 fire_c）'
    };

    // 矿洞火把：复用篝火的火焰风格，收窄到 !fsm_Flame04 的火盆口。
    // 角色目标以脚底为原点；火盆口位于上方约70px，偏移必须写在预设 pos 中。
    const torchFlame = JSON.parse(JSON.stringify($dataTrpParticlePreset.bonfireFlame));
    for (const point of torchFlame.scale.list) point.value *= 0.9;
    torchFlame.pos = {x: 0, y: -70};
    torchFlame.spawnRect = {x: -8, y: 0, w: 16, h: 2};
    torchFlame.speed.list = [{time: 0, value: 120}, {time: 1, value: 55}];
    torchFlame.lifetime = {min: 0.5, max: 0.75};
    torchFlame.particlesPerWave = 1;
    torchFlame.maxParticles = 40;
    torchFlame.comment = '矿洞火把：火盆口上的持续火焰（改自 bonfireFlame）';
    $dataTrpParticlePreset.torchFlame = torchFlame;

    // 炎上属性近战火雾：改自 fire_c 的一次性小团火焰。
    $dataTrpParticlePreset.burnMistArc = {
        // fire_c 从0开始、0.2秒后才最亮，跟在挥砍后面会慢半拍；改为出生即半亮、0.1秒最旺。
        alpha: {
            list: [
                { time: 0, value: 0.5 },
                { time: 0.1, value: 0.9 },
                { time: 0.5, value: 0.7 },
                { time: 1, value: 0 }
            ]
        },
        // 火苗先鼓起再缩成一点熄灭（fire_c 同样缩到0），最大约为冰雾的六成，5团排成一道火弧。
        scale: {
            list: [
                { time: 0, value: 0.35 },
                { time: 0.2, value: 0.75 },
                { time: 0.6, value: 0.55 },
                { time: 1, value: 0 }
            ],
            minimumScaleMultiplier: 0.5
        },
        // 沿弧线向外窜出（fire_c 的250px/秒会把火喷出刀光外）。
        speed: {
            list: [
                { time: 0, value: 60 },
                { time: 1, value: 25 }
            ],
            minimumSpeedMultiplier: 0.5
        },
        // 颜色与混合沿用 fire_c：红→橙、加算，几颗重叠处自然亮成橙黄。
        color: {
            list: [
                { time: 0, value: "#ff2e2e" },
                { time: 1, value: "#ffb92e" }
            ]
        },
        colorMode: 0,
        // 不加向上的加速度：实测 y=-60 时朝下那几团的火苗约0.3秒就掉头往上窜，平均偏离刀光方向127°；
        // 为0时整个寿命都只偏8~9°（最多20°，即发射角的扩散），弧形清楚。
        acceleration: { x: 0, y: 0 },
        maxSpeed: 0,
        startRotation: { min: -90, max: -90 },
        noRotation: false,
        rotationSpeed: { min: 0, max: 0 },
        angle: 0,
        mirrorType: 0,
        orderedArt: 0,
        lifetime: { min: 0.45, max: 0.7 },
        blendMode: "ADD",
        // 与冰雾相同的发射节奏：0.12秒内喷完（每波2颗），只喷这一次；火雾的判定时长就是粒子散尽的时长（约50帧）。
        frequency: 0.02,
        spawnChance: 1,
        particlesPerWave: 2,
        emitterLifetime: 0.12,
        maxParticles: 20,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "circle",
        pos: { x: 0, y: 0 },
        spawnRect: null,
        spawnCircle: { x: 0, y: 0, r: 10 },
        particleSpacing: 0,
        angleStart: 0,
        bdt: 0,
        brt: 0,
        br: 0,
        bdr: 0,
        bdx: 0,
        bdy: 0,
        addAtBack: false,
        image: "smog2,smoke2,smoke1",
        targetType: 0,
        comment: "炎上属性近战火雾：沿刀光弧线的一次性小团火焰（改自 fire_c）"
    };

    // 燕返等额外攻击的火雾：与主挥砍落在同一片弧线上，加算叠加会亮成一大团，透明度降到四成、每波只喷1颗。
    const burnMistArcFaint = JSON.parse(JSON.stringify($dataTrpParticlePreset.burnMistArc));
    for (const point of burnMistArcFaint.alpha.list) point.value = Math.round(point.value * 0.4 * 1000) / 1000;
    burnMistArcFaint.particlesPerWave = 1;
    burnMistArcFaint.comment = "额外攻击火雾：燕返留下的淡火雾（改自 burnMistArc）";
    $dataTrpParticlePreset.burnMistArcFaint = burnMistArcFaint;

    // 炎上属性箭矢：箭头持续喷火，火苗朝箭的反方向喷出，沿弹道拖出一道火焰尾迹（QJ.MPMZ.tl.ex_elementArrow）。
    const burnMistArrow = JSON.parse(JSON.stringify($dataTrpParticlePreset.burnMistArc));
    // 每秒100颗：与冰箭相同，一帧内的几颗由发射器沿飞行路线插值，连成不断开的火带。
    burnMistArrow.frequency = 0.01;
    burnMistArrow.particlesPerWave = 1;
    burnMistArrow.emitterLifetime = -1;
    burnMistArrow.maxParticles = 40;
    // 箭头处最亮，往后迅速变暗熄灭。
    burnMistArrow.alpha.list = [
        { time: 0, value: 0.8 },
        { time: 0.3, value: 0.7 },
        { time: 1, value: 0 }
    ];
    // 箭头处约14~28px，往后缩成火星。
    burnMistArrow.scale.list = [
        { time: 0, value: 0.3 },
        { time: 0.3, value: 0.55 },
        { time: 1, value: 0.1 }
    ];
    // 朝箭的反方向喷出（方向由技能逻辑设定），比箭速慢得多，火苗留在弹道上拖成尾迹。
    burnMistArrow.speed.list = [
        { time: 0, value: 40 },
        { time: 1, value: 10 }
    ];
    burnMistArrow.startRotation = { min: 0, max: 360 };
    // 寿命0.25~0.4秒：比冰箭的尾迹更短更烫，箭飞过后很快熄灭，不会像留在地图上的火。
    burnMistArrow.lifetime = { min: 0.25, max: 0.4 };
    burnMistArrow.spawnCircle = { x: 0, y: 0, r: 3 };
    burnMistArrow.comment = "炎上属性箭矢：箭头持续喷火、朝反方向拖出火焰尾迹，箭消失后尾迹熄灭（改自 burnMistArc）";
    $dataTrpParticlePreset.burnMistArrow = burnMistArrow;

    // ==================== 雷 ====================

    // 金色雷电：外部提供的 darkthunder1（紫色雷球）原样收录，只把颜色从淡紫→深蓝改为金黄→深琥珀（用户定）。
    $dataTrpParticlePreset.goldThunder = {
        alpha: {
            list: [
                { time: 0, value: 0 },
                { time: 0.1, value: 1 },
                { time: 0.5, value: 0.8 },
                { time: 1, value: 0 }
            ]
        },
        scale: {
            list: [
                { time: 0, value: 1 },
                { time: 0.3, value: 1 },
                { time: 1, value: 1.7 }
            ],
            minimumScaleMultiplier: 0.1
        },
        speed: {
            list: [
                { time: 0, value: 150 },
                { time: 1, value: 0 }
            ],
            minimumSpeedMultiplier: 0.5
        },
        // 原版 #bc6ef6 → #11056f。
        color: {
            list: [
                { time: 0, value: "#ffd84a" },
                { time: 1, value: "#7a3c00" }
            ]
        },
        colorMode: 0,
        acceleration: { x: 0, y: 0 },
        maxSpeed: null,
        startRotation: { min: -60, max: -120 },
        noRotation: false,
        rotationSpeed: { min: 0, max: 0 },
        angle: 0,
        mirrorType: 0,
        orderedArt: 0,
        lifetime: { min: 0.1, max: 0.4 },
        blendMode: "SCREEN",
        frequency: 0.004,
        spawnChance: 1,
        particlesPerWave: 1,
        emitterLifetime: -1,
        maxParticles: 100,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "ring",
        pos: { x: 0, y: 0 },
        spawnRect: null,
        spawnCircle: { x: 0, y: -24, r: 32, minR: 0 },
        particleSpacing: 0,
        angleStart: 0,
        bdt: 0,
        brt: 0,
        br: 0,
        bdr: 0,
        bdx: 0,
        bdy: 0,
        addAtBack: false,
        image: "thunder1,particle8",
        targetType: 0,
        comment: "金色雷电：外部模板 darkthunder1（250416）只改颜色"
    };

    // 打雷属性近战雷雾：沿刀光弧线噼啪跳动约0.25秒的电弧。颜色、混合沿用金色雷电，其余按电弧重新设定。
    // 真实的电弧一闪一闪、不断变形：每道闪电只亮2~4帧就消失，紧接着在旁边换一张贴图、换一个角度和翻转再闪，
    // 看起来就是同一道电弧在不停跳动。原版每颗亮0.1~0.4秒、一边放大一边飞出，只像一张贴图滑过去（用户实测违和）；
    // 原版的 thunder1 自带大片雾光、particle8 是光点，叠起来是一团雾，这里不用。
    const thunderMistArc = JSON.parse(JSON.stringify($dataTrpParticlePreset.goldThunder));
    thunderMistArc.image = "thunder3,thunder2,thunder1_2";
    // 出现即最亮，最后一帧熄灭，不渐变（寿命只有几帧，渐变只会让电弧发虚）。
    thunderMistArc.alpha.list = [
        { time: 0, value: 1 },
        { time: 0.7, value: 1 },
        { time: 1, value: 0 }
    ];
    // 一道约30~45px，与刀身（约64px）相称；不放大（原版1~1.7倍，单颗约165~280px，套在刀光上像一大团雾）。
    thunderMistArc.scale = {
        list: [
            { time: 0, value: 0.15 },
            { time: 1, value: 0.15 }
        ],
        minimumScaleMultiplier: 0.7
    };
    // 不移动：电弧在原地闪烁，靠不断换形状跳动，而不是飞出去。
    thunderMistArc.speed = {
        list: [
            { time: 0, value: 0 },
            { time: 1, value: 0 }
        ],
        minimumSpeedMultiplier: 1
    };
    // 金黄（与 goldThunder 的起始色相同），熄灭前略偏橙；实测淡金色的细电弧在滤色混合下偏白。
    thunderMistArc.color.list = [
        { time: 0, value: "#ffd84a" },
        { time: 1, value: "#ffb92e" }
    ];
    // 每道只亮0.03~0.07秒（2~4帧）。
    thunderMistArc.lifetime = { min: 0.03, max: 0.07 };
    // 贴图转90°：电弧横躺在刀光弧线上（喷出方向由技能逻辑改为沿弧线向外 ±20°，电弧与之垂直）；随机左右翻转，形状更多变。
    thunderMistArc.angle = 90;
    thunderMistArc.mirrorType = 2;
    // 每2帧闪2道，持续0.25秒（发射器每波先扣寿命再喷，共7波14道）；同一时刻每团只有2~4道，5团合起来十来道。
    // 闪电一瞬即逝：每团雾只喷这一次（所有元素的雾团都不再补喷，旋转类斩击再次扫过时的补喷见 ex_elementMist.replay），挥砍完约0.3秒停止。
    thunderMistArc.frequency = 0.033;
    thunderMistArc.particlesPerWave = 2;
    thunderMistArc.emitterLifetime = 0.25;
    thunderMistArc.maxParticles = 12;
    // 在雾团中心8px内随机出现，电弧的位置也跟着跳。
    thunderMistArc.spawnType = "circle";
    thunderMistArc.spawnCircle = { x: 0, y: 0, r: 8 };
    thunderMistArc.comment = "打雷属性近战雷雾：沿刀光弧线噼啪跳动的电弧，每道只亮2~4帧（颜色、混合同 goldThunder）";
    $dataTrpParticlePreset.thunderMistArc = thunderMistArc;

    // 燕返等额外攻击的雷雾：透明度降到四成、每2帧只闪1道。
    const thunderMistArcFaint = JSON.parse(JSON.stringify(thunderMistArc));
    for (const point of thunderMistArcFaint.alpha.list) point.value = Math.round(point.value * 0.4 * 1000) / 1000;
    thunderMistArcFaint.particlesPerWave = 1;
    thunderMistArcFaint.comment = "额外攻击雷雾：燕返留下的淡电弧（改自 thunderMistArc）";
    $dataTrpParticlePreset.thunderMistArcFaint = thunderMistArcFaint;

    // 打雷属性箭矢：箭头一路噼啪跳动的电弧，电弧顺着弹道（QJ.MPMZ.tl.ex_elementArrow）。
    const thunderMistArrow = JSON.parse(JSON.stringify(thunderMistArc));
    // 贴图不转：喷出方向由技能逻辑设为箭的反方向（±扩散角），电弧顺着弹道。
    thunderMistArrow.angle = 0;
    // 箭飞行期间持续放电，每2帧2道（每2帧1道时同一刻只有1~2道、一部分压在箭身下，在亮草地上几乎看不出）；
    // 箭飞得快，每道留在出生处的2~4帧里已被箭甩在后面，沿弹道连成断续的电弧。
    thunderMistArrow.emitterLifetime = -1;
    thunderMistArrow.maxParticles = 10;
    thunderMistArrow.spawnCircle = { x: 0, y: 0, r: 6 };
    thunderMistArrow.comment = "打雷属性箭矢：箭头一路跳动、顺着弹道的电弧，箭消失后熄灭（改自 thunderMistArc）";
    $dataTrpParticlePreset.thunderMistArrow = thunderMistArrow;

    // ==================== 毒 ====================

    $dataTrpParticlePreset.poisonMist = {
        version: 4,
        alpha: {
            list: [
                { time: 0, value: 0 },
                // 高密度粒子叠加时保持半透明，避免雾团变成实体色块。
                // 约2帧内显形，避免高速 QJ 弹已经飞远后雾才慢慢出现。
                { time: 0.04, value: 0.16 },
                { time: 0.68, value: 0.08 },
                { time: 1, value: 0 }
            ]
        },
        scale: {
            list: [
                { time: 0, value: 0.32 },
                { time: 0.45, value: 0.82 },
                { time: 1, value: 1.18 }
            ],
            minimumScaleMultiplier: 0.68
        },
        speed: {
            list: [
                // 喷口阶段高速扩散，随后迅速失速并悬浮成雾。
                { time: 0, value: 180 },
                { time: 0.18, value: 24 },
                { time: 0.45, value: 4 },
                { time: 1, value: 0.5 }
            ],
            minimumSpeedMultiplier: 0.55
        },
        color: {
            list: [
                { time: 0, value: "#efff9a" },
                { time: 0.55, value: "#b7ff4a" },
                { time: 1, value: "#78e82f" }
            ]
        },
        colorMode: 0,
        acceleration: { x: 0, y: -2 },
        maxSpeed: NaN,
        startRotation: { min: 0, max: 360 },
        rotationSpeed: { min: -24, max: 24 },
        angle: -1,
        mirrorType: 2,
        orderedArt: 0,
        lifetime: { min: 0.75, max: 0.95 },
        // 滤色比正片叠底更适合荧光毒雾：提亮重叠区域但比加算柔和。
        blendMode: "screen",
        // 每次同时生成两片雾，单枚 QJ 判定弹约维持 30~36 个可见粒子。
        frequency: 0.05,
        spawnChance: 1,
        particlesPerWave: 2,
        // 约123帧后停止发射，最后一批粒子仍会在180帧前后淡出。
        emitterLifetime: 2.05,
        maxParticles: 40,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "circle",
        pos: { x: 0, y: 0 },
        spawnCircle: { x: 0, y: 0, r: 24, minR: 0 },
        noRotation: false,
        addAtBack: false,
        image: "smog1,smog2,cloud2s,cloud2",
        targetType: 0,
        comment: "QJ弹幕用实心毒雾；无中央镂空"
    };

    // 毒柱：外部提供的模板 poisonpillar1（250403）按原参数收录，只改了预设名。
    // 毒气泡而非雾：原地不动的气泡（bubble1）混着软雾团（smog2），由小鼓大、深紫渐变成淡紫、过半后淡出。
    // 中毒属性（用户 2026-10-26 定）用这种气泡风格，与冰、火、雷区分；杀虫剂的 poisonMist 仍固定是绿色的云雾，不动。
    $dataTrpParticlePreset.poisonPillar = {
        alpha: {
            list: [
                { time: 0, value: 0 },
                { time: 0.005, value: 0.5 },
                { time: 0.5, value: 0.5 },
                { time: 1, value: 0 }
            ]
        },
        scale: {
            list: [
                { time: 0, value: 0 },
                { time: 0.005, value: 0.1 },
                { time: 0.5, value: 0.8 },
                { time: 1, value: 1 }
            ],
            minimumScaleMultiplier: 0.5
        },
        speed: {
            list: [
                { time: 0, value: 0 },
                { time: 1, value: 0 }
            ],
            minimumSpeedMultiplier: 0
        },
        color: {
            list: [
                { time: 0, value: "#410d62" },
                { time: 1, value: "#e1b9fa" }
            ]
        },
        colorMode: 0,
        acceleration: { x: 0, y: 0 },
        maxSpeed: null,
        startRotation: { min: 0, max: 0 },
        noRotation: false,
        rotationSpeed: { min: 0, max: 0 },
        angle: 0,
        mirrorType: 0,
        orderedArt: 0,
        lifetime: { min: 0.5, max: 1.5 },
        blendMode: "SRC_OVER",
        frequency: 0.03,
        spawnChance: 1,
        particlesPerWave: 1,
        emitterLifetime: -1,
        maxParticles: 1000,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "circle",
        pos: { x: 0, y: 0 },
        spawnRect: null,
        spawnCircle: { x: 0, y: -32, r: 24 },
        particleSpacing: 0,
        angleStart: 0,
        bdt: 0,
        brt: 0,
        br: 0,
        bdr: 0,
        bdx: 0,
        bdy: 0,
        addAtBack: false,
        image: "bubble1,smog2",
        targetType: 0,
        comment: "毒柱：外部模板 poisonpillar1（250403）原样收录"
    };

    // 中毒属性近战毒气泡：拷贝毒柱后改为沿刀光弧线的一次性喷发（同冰雾、火雾、雷雾的做法），原版保持不变。
    const poisonMistArc = JSON.parse(JSON.stringify($dataTrpParticlePreset.poisonPillar));
    // 原版气泡最大约60px（bubble1 为60px），柱状发射区半径24px；每次挥砍的5团各只占弧线上约24px，
    // 气泡缩到约一半（最大0.55倍，随机下限0.5倍），5团排在一起才看得出弧形，不糊成一整片。
    poisonMistArc.scale = {
        list: [
            { time: 0, value: 0 },
            { time: 0.005, value: 0.08 },
            { time: 0.5, value: 0.4 },
            { time: 1, value: 0.55 }
        ],
        minimumScaleMultiplier: 0.5
    };
    // 气泡略向外飘（喷出方向由技能逻辑按各团所在角度改为沿弧线向外），越飘越慢，不加向上的加速度，弧形不被拽散。
    poisonMistArc.speed = {
        list: [
            { time: 0, value: 22 },
            { time: 1, value: 0 }
        ],
        minimumSpeedMultiplier: 0.3
    };
    // 约0.2秒内陆续冒出（每波3颗、每2帧一波），气泡0.5~1.0秒淡出：判定约71帧（particleSpan）。
    // 每波3颗时圈状气泡和深色雾团疏密正好，一眼是一串气泡；再密（每波3颗且放大、延长喷发）就糊成一团紫雾，看不出气泡了（试过）。
    poisonMistArc.lifetime = { min: 0.5, max: 1.0 };
    poisonMistArc.frequency = 0.03;
    poisonMistArc.particlesPerWave = 3;
    poisonMistArc.emitterLifetime = 0.18;
    poisonMistArc.maxParticles = 45;
    poisonMistArc.spawnCircle = { x: 0, y: 0, r: 10 };
    poisonMistArc.comment = "中毒属性近战毒气泡：沿刀光弧线的一次性气泡（改自毒柱 poisonPillar）";
    $dataTrpParticlePreset.poisonMistArc = poisonMistArc;

    // 燕返等额外攻击的毒气泡：与主挥砍落在同一片弧线上，叠加会糊成一大团，透明度降到四成、每波只冒1颗。
    const poisonMistArcFaint = JSON.parse(JSON.stringify(poisonMistArc));
    for (const point of poisonMistArcFaint.alpha.list) point.value = Math.round(point.value * 0.4 * 1000) / 1000;
    poisonMistArcFaint.particlesPerWave = 1;
    poisonMistArcFaint.comment = "额外攻击毒气泡：燕返留下的淡气泡（改自 poisonMistArc）";
    $dataTrpParticlePreset.poisonMistArcFaint = poisonMistArcFaint;

    // 中毒属性箭矢：箭头持续冒泡，气泡原地不动，沿弹道留下一串淡出的紫色气泡（QJ.MPMZ.tl.ex_elementArrow）。
    const poisonMistArrow = JSON.parse(JSON.stringify(poisonMistArc));
    // 每秒约70颗：箭速8~20px/帧时相邻两颗相隔约一帧多的路程，沿弹道连成一串气泡（每秒50颗时只剩断续的小点，试过）。
    poisonMistArrow.frequency = 0.014;
    poisonMistArrow.particlesPerWave = 1;
    poisonMistArrow.emitterLifetime = -1;
    poisonMistArrow.maxParticles = 80;
    // 气泡原地不动，尾迹保持弹道的形状。
    poisonMistArrow.speed = {
        list: [
            { time: 0, value: 0 },
            { time: 1, value: 0 }
        ],
        minimumSpeedMultiplier: 0
    };
    poisonMistArrow.scale = {
        list: [
            { time: 0, value: 0 },
            { time: 0.005, value: 0.1 },
            { time: 0.4, value: 0.42 },
            { time: 1, value: 0.52 }
        ],
        minimumScaleMultiplier: 0.5
    };
    // 寿命0.4~0.6秒：箭飞走后尾迹很快散掉，不会被误认成残留在地图上的毒气泡。
    poisonMistArrow.lifetime = { min: 0.4, max: 0.6 };
    poisonMistArrow.spawnCircle = { x: 0, y: 0, r: 4 };
    poisonMistArrow.comment = "中毒属性箭矢：箭头持续冒泡、沿弹道留下一串紫色气泡，箭消失后尾迹淡出（改自 poisonMistArc）";
    $dataTrpParticlePreset.poisonMistArrow = poisonMistArrow;

    // ==================== 水 ====================

    // 水花：外部提供的模板 ikawater1（241122）按原参数收录，只改了预设名。
    // 蓝→青的随机色（colorMode 1）、加算混合，小水滴（dust4、dust2）混着软雾团（smog1）高速溅出、迅速失速，带一点向下的加速度。
    // 水属性（12号"湿润"，用户 2026-10-27 定）的三件套从它派生，与冰（霜雾）、火（火苗）、雷（电弧）、毒（气泡）区分开。
    $dataTrpParticlePreset.waterSplash = {
        alpha: {
            list: [
                { time: 0, value: 0 },
                { time: 0.2, value: 1 },
                { time: 1, value: 0 }
            ]
        },
        scale: {
            list: [
                { time: 0, value: 0.5 },
                { time: 1, value: 1 }
            ],
            minimumScaleMultiplier: 0.5
        },
        speed: {
            list: [
                { time: 0, value: 500 },
                { time: 0.2, value: 100 },
                { time: 1, value: 0 }
            ],
            minimumSpeedMultiplier: 0.2
        },
        color: {
            list: [
                { time: 0, value: "#1b8ce2" },
                { time: 1, value: "#5dd5e2" }
            ]
        },
        colorMode: 1,
        acceleration: { x: 0, y: 20 },
        maxSpeed: null,
        startRotation: { min: -120, max: -80 },
        noRotation: false,
        rotationSpeed: { min: 0, max: 0 },
        angle: -1,
        mirrorType: 0,
        orderedArt: 0,
        lifetime: { min: 0.4, max: 0.6 },
        blendMode: "ADD",
        frequency: 0.005,
        spawnChance: 1,
        particlesPerWave: 3,
        emitterLifetime: -1,
        maxParticles: 250,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "circle",
        pos: { x: 0, y: 0 },
        spawnRect: null,
        spawnCircle: { x: -8, y: -8, r: 16 },
        particleSpacing: 0,
        angleStart: 0,
        bdt: 0,
        brt: 0,
        br: 0,
        bdr: 0,
        bdx: 0,
        bdy: 0,
        addAtBack: false,
        image: "dust4,dust2,smog1",
        targetType: 0,
        comment: "水花：外部模板 ikawater1（241122）原样收录"
    };

    // 水属性近战水花：拷贝水花后改为沿刀光弧线的一次性溅射（同冰雾、火雾、雷雾、毒气泡的做法），原版保持不变。
    const waterMistArc = JSON.parse(JSON.stringify($dataTrpParticlePreset.waterSplash));
    // 贴图加上 dust1、dust3：每颗粒子从贴图里等概率抽一张，水滴（dust1~4）占八成、雾团（smog1）占两成。
    // 原版三张里雾团占三成多，加算混合后在亮草地上是一片发白的青雾，看起来像雾而不是溅出的水，也容易和冰雾混淆（浏览器实测）。
    waterMistArc.image = "dust4,dust2,dust1,dust3,smog1";
    // 放大从 0.5→1 提到 0.7→1.2：水滴约3~12px、雾团约12~42px，一颗颗水珠才看得清（原版大小时多是2~3px的小点，实测太淡）。
    waterMistArc.scale.list = [
        { time: 0, value: 0.7 },
        { time: 1, value: 1.2 }
    ];
    // 原版从0开始、0.2秒（约7帧）后才最亮，跟在挥砍后面会慢半拍；改为出生即可见、0.1秒最亮。
    // 加算混合下 smog1 雾团几颗叠在一起就会亮成白光，峰值压到0.8，水滴仍看得出是蓝的。
    waterMistArc.alpha.list = [
        { time: 0, value: 0.6 },
        { time: 0.1, value: 0.8 },
        { time: 0.6, value: 0.5 },
        { time: 1, value: 0 }
    ];
    // 先高速甩出再迅速失速：同原版的"一冲即停"，初速略降（500→450）。满速的水滴约飞出 90×寿命（36~54px），
    // 随机下限0.2倍，近的只溅出几像素，远近错落成一片水花；起点在刀身七成处，最远的水滴约落在刀尖外30px。
    waterMistArc.speed.list = [
        { time: 0, value: 450 },
        { time: 0.2, value: 90 },
        { time: 1, value: 0 }
    ];
    // 重力：原版 y=20 在0.5秒内只下坠约3px，看不出来；改为150，水滴在整个寿命（0.4~0.6秒）里往下落约12~27px，
    // 溅出去的水花呈抛物线落下。TRP 把加速度累加在速度上、逐帧把飞行方向往下掰：甩出的那一下（约0.1秒）仍沿刀光向外，弧形看得清，
    // 落下的是失速之后的尾段。（冰、火、毒的"不要加向上的加速度"是怕雾团被拽离弧线往上飘；水滴向下落是水花本来的样子。）
    waterMistArc.acceleration = { x: 0, y: 150 };
    // 一次性溅射：约每帧一波、每波5颗，0.11秒内喷5波（发射器每波先扣寿命再喷），每团约25颗，其中约20颗是水滴。
    // 水的判定时长就是粒子散尽的时长（约43帧，见 ex_elementMist.particleSpan）。
    waterMistArc.frequency = 0.02;
    waterMistArc.particlesPerWave = 5;
    waterMistArc.emitterLifetime = 0.11;
    waterMistArc.maxParticles = 30;
    // 原版的发射区偏到左上（-8,-8）、半径16px；水花每团只占弧线上的一小段，以雾团为中心、半径10px（同其他元素）。
    // 喷出方向（startRotation）由技能逻辑按各团所在角度改为沿弧线向外 ±20°，这里沿用原版的值，不起作用。
    waterMistArc.spawnCircle = { x: 0, y: 0, r: 10 };
    waterMistArc.comment = "水属性近战水花：沿刀光弧线向外溅出、再往下落的一次性水花（改自水花 waterSplash）";
    $dataTrpParticlePreset.waterMistArc = waterMistArc;

    // 燕返等额外攻击的水花：与主挥砍落在同一片弧线上，加算叠加会亮成一大团，透明度降到四成。
    // 其他元素的淡版每波只喷1颗（原来每波2~3颗）；水花原来每波5颗、多是小水滴，每波1颗时一团只剩5颗、几乎看不见，
    // 降到每波2颗（同样约为四成）。
    const waterMistArcFaint = JSON.parse(JSON.stringify(waterMistArc));
    for (const point of waterMistArcFaint.alpha.list) point.value = Math.round(point.value * 0.4 * 1000) / 1000;
    waterMistArcFaint.particlesPerWave = 2;
    waterMistArcFaint.comment = "额外攻击水花：燕返留下的淡水花（改自 waterMistArc）";
    $dataTrpParticlePreset.waterMistArcFaint = waterMistArcFaint;

    // 水属性箭矢：箭头一路甩出水滴，水滴往下落，沿弹道留下一串淋漓的水迹（QJ.MPMZ.tl.ex_elementArrow）。
    const waterMistArrow = JSON.parse(JSON.stringify(waterMistArc));
    // 每秒约125颗：箭速8~20px/帧时相邻两颗相隔约4~10px，连成一串不断开的水滴。
    // 实测每秒80颗、透明度0.7、0.35~0.6倍大小时，水滴在亮草地上只剩零星几点，几乎看不出尾迹（浏览器实测）。
    waterMistArrow.frequency = 0.008;
    waterMistArrow.particlesPerWave = 1;
    waterMistArrow.emitterLifetime = -1;
    waterMistArrow.maxParticles = 70;
    // 箭头处最亮，往后迅速变淡。
    waterMistArrow.alpha.list = [
        { time: 0, value: 0.9 },
        { time: 0.3, value: 0.7 },
        { time: 1, value: 0 }
    ];
    // 比挥砍的水花小一圈：水滴约2~9px、雾团约10~32px，尾迹细，不会糊成一条发光的水管。贴图沿用水花（水滴占八成）。
    waterMistArrow.scale = {
        list: [
            { time: 0, value: 0.6 },
            { time: 1, value: 0.9 }
        ],
        minimumScaleMultiplier: 0.5
    };
    // 从箭上甩开（比箭速慢得多，留在弹道上），随后在重力下往下落约7~15px，像箭身带着的水往下滴。
    // 甩出方向由 register 的 arrowTrailSpread 设为箭的反方向 ±30°，沿弹道拖成一道水迹（四散时只是零散的水点，实测不如向后连贯）。
    waterMistArrow.speed = {
        list: [
            { time: 0, value: 100 },
            { time: 1, value: 0 }
        ],
        minimumSpeedMultiplier: 0.3
    };
    waterMistArrow.startRotation = { min: 0, max: 360 };
    // 寿命0.3~0.45秒：箭飞走后水迹很快落尽，不会像残留在地图上的水。
    waterMistArrow.lifetime = { min: 0.3, max: 0.45 };
    waterMistArrow.spawnCircle = { x: 0, y: 0, r: 3 };
    waterMistArrow.comment = "水属性箭矢：箭头一路甩出往下落的水滴、沿弹道留下水迹，箭消失后水滴落尽（改自 waterMistArc）";
    $dataTrpParticlePreset.waterMistArrow = waterMistArrow;

    // ==================== 元素组合外观 ====================

    // 火雷共存时的蓝白电弧：尺寸在现有倍率上再乘1.5、每波数量翻倍。
    // 保留闪烁频率、喷发时长和单颗寿命，避免改变雷雾的异常判定时长；普通雷雾预设不变。
    for (const suffix of ['Arc', 'ArcFaint', 'Arrow']) {
        const preset = JSON.parse(JSON.stringify($dataTrpParticlePreset[`thunderMist${suffix}`]));
        for (const point of preset.scale.list) point.value *= 1.5;
        preset.particlesPerWave *= 2;
        preset.maxParticles *= 2;
        preset.color.list = [{time: 0, value: '#dff3ff'}, {time: 1, value: '#a8d8ff'}];
        for (const point of preset.alpha.list) point.value *= 0.65;
        // 滤色配合较低透明度，避免密集电弧与火焰叠加后过曝成纯白。
        preset.blendMode = 'SCREEN';
        preset.comment = '火雷反应：更大、更密的蓝白电弧，柔和滤色发光，只增强外观';
        $dataTrpParticlePreset[`fireThunderMist${suffix}`] = preset;
    }

    // 毒冰雾：同时拥有冰、毒属性时，冰雾（含燕返的淡雾、箭矢尾迹）换用的紫色外观，只改颜色和透明度曲线，其余照搬冰雾预设
    // （判定时长由预设的喷发时长和粒子寿命算出，保持不变；毒气泡由毒属性自己的雾团叠在同一位置，不画在这里）。
    // 冰雾原来是白→淡青的随机色（colorMode 1）+ 滤色；毒冰雾改为时间渐变：刚喷出仍是霜白，转为荧光紫后落到深紫，
    // 看起来是白色冰雾在变质（试过整团纯紫的版本，一出现就是紫雾，没有"异化"的过程，且盖住毒气泡）。
    // 渐变要放在粒子最浓的那段时间里才看得见：第一版在寿命的35%（约0.3秒，还在挥砍途中）就已变紫，用户反馈"看不出渐变"；
    // 现在霜白保持到约28%、60%才完全转紫，透明度的峰值也相应拖到62%，霜白阶段约0.3秒、转紫在约0.5秒。
    const poisonIceColor = list => ({ list: list.map(([time, value]) => ({ time, value })) });
    const poisonIceMistColors = [[0, "#f6eeff"], [0.28, "#e6d2ff"], [0.6, "#a458f0"], [1, "#6f33c4"]];
    const poisonIceMistArc = JSON.parse(JSON.stringify($dataTrpParticlePreset.iceMistArc));
    poisonIceMistArc.colorMode = 0;
    poisonIceMistArc.color = poisonIceColor(poisonIceMistColors);
    poisonIceMistArc.alpha.list = [
        { time: 0, value: 0.25 },
        { time: 0.05, value: 0.4 },
        { time: 0.62, value: 0.36 },
        { time: 1, value: 0 }
    ];
    poisonIceMistArc.comment = "毒冰雾：同时拥有冰、毒属性时冰雾的紫色外观，霜白渐变成毒紫（改自 iceMistArc，只改颜色和透明度曲线）";
    $dataTrpParticlePreset.poisonIceMistArc = poisonIceMistArc;

    const poisonIceMistArcFaint = JSON.parse(JSON.stringify($dataTrpParticlePreset.iceMistArcFaint));
    poisonIceMistArcFaint.colorMode = 0;
    poisonIceMistArcFaint.color = poisonIceColor(poisonIceMistColors);
    poisonIceMistArcFaint.alpha.list = poisonIceMistArc.alpha.list.map(point => ({ time: point.time, value: Math.round(point.value * 0.4 * 1000) / 1000 }));
    poisonIceMistArcFaint.comment = "额外攻击毒冰雾：燕返留下的淡紫雾（改自 iceMistArcFaint，只改颜色和透明度曲线）";
    $dataTrpParticlePreset.poisonIceMistArcFaint = poisonIceMistArcFaint;

    const poisonIceMistArrow = JSON.parse(JSON.stringify($dataTrpParticlePreset.iceMistArrow));
    poisonIceMistArrow.colorMode = 0;
    poisonIceMistArrow.color = poisonIceColor([[0, "#efe0ff"], [1, "#a468f5"]]);
    poisonIceMistArrow.comment = "毒冰雾箭矢：箭头持续喷出的淡紫雾尾迹（改自 iceMistArrow，只改颜色）";
    $dataTrpParticlePreset.poisonIceMistArrow = poisonIceMistArrow;

    // ==================== 元素反应 ====================

    $dataTrpParticlePreset.smoke_c3 = {
        version: 4,
        // 一出现就可见（避免像 smoke_c2 那样飘离对冲点后才显形），但保持半透明，叠在一起也不会糊成实心团。
        // 寿命1.5秒内缓慢淡出：前半程保持较浓，后半程才消散。
        alpha: {
            list: [
                { time: 0, value: 0.75 },
                { time: 0.5, value: 0.55 },
                { time: 1, value: 0 }
            ]
        },
        // 贴图约45~60px：单片从约40px鼓到约150px，大小差异明显，能分辨出一缕缕。
        scale: {
            list: [
                { time: 0, value: 0.8 },
                { time: 0.4, value: 2.2 },
                { time: 1, value: 2.8 }
            ],
            minimumScaleMultiplier: 0.6
        },
        // 先快后慢地往上冒，并持续受向上的浮力：每团都会离开对冲点，前后几团不会叠成一块。
        // 寿命拉长到1.5秒后同步放慢，整个寿命内约上浮一格，不会飘散到远处。
        speed: {
            list: [
                { time: 0, value: 50 },
                { time: 1, value: 10 }
            ],
            minimumSpeedMultiplier: 0.5
        },
        // 全程白色：末端变灰在暗色地面上会像尘土。
        color: {
            list: [
                { time: 0, value: "#ffffff" },
                { time: 1, value: "#f2f6f8" }
            ]
        },
        colorMode: 0,
        acceleration: { x: 0, y: -10 },
        maxSpeed: NaN,
        // TRP 以向右为0°、向上为-90°：在正上方 ±35° 内散开。
        startRotation: { min: -125, max: -55 },
        rotationSpeed: { min: -60, max: 60 },
        angle: 0,
        mirrorType: 0,
        orderedArt: 0,
        lifetime: { min: 1.5, max: 1.5 },
        // 正常混合：叠在明亮的火焰和熔岩上也看得清。
        blendMode: "normal",
        frequency: 0.04,
        spawnChance: 1,
        particlesPerWave: 2,
        emitterLifetime: 0.15,
        maxParticles: 10,
        fluctuation: { max: 0, sensitivity: 0 },
        spawnType: "circle",
        pos: { x: 0, y: 0 },
        // 半径约为 smoke_c2 发射宽度的三分之一：集中在对冲点，又不至于每片都重叠。
        spawnCircle: { x: 0, y: 0, r: 14, minR: 0 },
        noRotation: false,
        addAtBack: false,
        // 只用边缘破碎的烟片；smog2 是边缘柔和的圆团，容易显得像尘土。
        image: "smoke2,smoke1",
        targetType: 0,
        comment: "冰火对冲蒸汽：一次性白色小团，向上冒散"
    };
})();
