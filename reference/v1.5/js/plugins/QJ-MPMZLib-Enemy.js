//=============================================================================
//
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][敌人模板]
 * @author 仇九
 *
 * @help 
 * 
 *
 */
//=============================================================================
//
//=============================================================================

// 解除所有异常状态
QJ.MPMZ.tl.enemyClearAllAddedStatus = function () {
    const eid = this._eventId;
    const enemy = $gameMap.event(eid);
    if (!enemy) return;
    // 清除这个敌人身上的所有异常状态弹幕
    const groups = [
        "enemyBleeding",   // 出血
        "enemyPoison",     // 中毒
        "enemyFreeze",     // 冻结
        "enemyBurn",       // 炎上
        "enemySwordScar",  // 灼热剑痕
        "enemyparalysis",  // 感电，注意这里是小写 p
        "enemyDizzy",      // 眩晕
        "enemyFullness",   // 饱腹感
        "Waterlogged"     // 积水
    ];

    for (const group of groups) {
        QJ.MPMZ.deleteProjectile(group + eid);
    }

    // 解除冻结、感电、眩晕等造成的行动限制
    enemy._IsDisabledCounter = 0;
    enemy._IsDisabled = false;

    // 清除出血标记、饱腹度和感电抖动
    enemy.drill_COET_removeTag("出血标记");
    enemy._fullness = 0;
    // 感电震动自行检查状态特效是否仍存在，不打断其他效果接管的震动。

    // 清除积水造成的全部减速层数
    enemy.removeSpeedFactor("Waterlogged" + eid, true);

    // 解除恐惧造成的逃跑状态
    if (enemy._enemyState === Game_Event.ENEMY_STATE_FLEE) {
        enemy.enterNormalState();
    }
};


// 敌人跌落效果处理
QJ.MPMZ.tl.ex_enemyFallCheck = function (region, etraData = {}, args) {

  if (!region || !args?.target || !(args.target instanceof Game_Event)) return;

  /* 统一成数组，方便 includes 判断 -------------------- */
  const regionList = Array.isArray(region) ? region : [region];
  
  const ev   = args.target;
  const regionId   = ev.dotRegionId();
  
  let effects = {};
  if (regionId === 248) effects = {immediateEffect:true};
  
  if (regionList.includes(regionId)) {	  
      $gameMap.steupCEQJ(133, ev._eventId, effects);     
  }
};

// 伤害结算（对弹幕攻击 ex_toBulletAttack、对敌人攻击 ex_toEnemyAttack、无命中伤害 ex_damageEnemy、
// 受击反应 ex_enemyOnHit、附加异常 ex_checkAddedStatus、击杀结算 ex_enemyDeathEffectResolution）
// 已移到 QJ-MPMZLib-DamagePipeline.js，名字和参数不变。

// Life steal：从敌人当前位置释放血珠；数量取死亡时的最大生命，之后不再引用敌人。
// 死的时候身上在出血（出血标记），返还的血多 50%：血珠数量不变，每颗回得更多（大块头一死就是几十颗血珠，不再加数量）
QJ.MPMZ.tl.absorbLifeEnergy = function(enemy) {
    if (!enemy) return;
    const mhp = Number($gameSelfVariables.value([$gameMap.mapId(), enemy._eventId, 'MHP']));
    if (!Number.isFinite(mhp)) return;
    const count = 1 + Math.floor(Math.round(mhp * 0.3) / 10);
    if (count <= 0) return;
    const bleeding = !!enemy.drill_COET_hasTag?.('出血标记');
    const heal = Math.round(QJ.MPMZ.tl.absorbLifeEnergy.orbHeal * (bleeding ? QJ.MPMZ.tl.absorbLifeEnergy.bleedingRate : 1));
    const x = enemy.screenBoxXShowQJ(), y = enemy.screenBoxYShowQJ();
    AudioManager.playSe({name:"Ice5", volume:60, pitch:120, pan:0});
    QJ.MPMZ.Shoot({
        img:'life-steal/wound[6,4,2]', position:[['S',x],['S',y]],
        initialRotation:0, imgRotation:['F'], moveType:['S',0], existData:[{t:['Time',48]}]
    });
    for (let i=0; i<count; i++) {
        QJ.MPMZ.Shoot({
            img:'life-steal/orb[8,1,2]', position:[['S',x],['S',y]],
            initialRotation:['S',Math.randomInt(360)], imgRotation:['F'],
            moveType:['TP',6,10,10],
            afterImage:['0|#ff9a8a~3/#ff5a50~5/#d42a30~8/#3a0a14','0|1~16/0',16,'0|4~16/1'],
            existData:[
                {t:['Time',300], d:[1,10,1.5]},
                {t:['P'], a:['F',QJ.MPMZ.tl.absorbLifeEnergyOnContact,[heal]], d:[1,10,1.5]}
            ]
        });
    }
};
QJ.MPMZ.tl.absorbLifeEnergy.orbHeal = 10;        // 每颗血珠回多少 HP
QJ.MPMZ.tl.absorbLifeEnergy.bleedingRate = 1.5;  // 死时在出血：返还的血 × 这个数

// 只有血珠碰到玩家时才结算；同帧多颗到账，各自回血，共用一次吸收闪光。
// heal 是生成时定好的每颗回血量（旧存档里还在飞的血珠没带参数，按 10）；QJ 会把碰撞参数接在后面，所以只认数字
QJ.MPMZ.tl.absorbLifeEnergyOnContact = function(heal) {
    $gameParty.leader().gainHp(typeof heal === 'number' ? heal : 10);
    AudioManager.playSe({name:"Heal3", volume:50, pitch:150, pan:0});
    if ($gameTemp._lifeEnergyFlashFrame === Graphics.frameCount) return;
    $gameTemp._lifeEnergyFlashFrame = Graphics.frameCount;
    QJ.MPMZ.Shoot({
        img:'life-steal/absorb[6,5,2]', position:[['P'],['P']],
        initialRotation:0, imgRotation:['F'], moveType:['D',true], existData:[{t:['Time',60]}]
    });
};

// 自定义位置击退目标
QJ.MPMZ.tl.customPositionKnockbackTarget = function(distance,args) {

    if (!distance) distance = 2;
	
	let posX = this.inheritX(); 
    let posY = this.inheritY();
	let tarX = 0;
	let tarY = 0;
    let angle = 0;
	if (!args.target) return;	
	tarX = args.target.screenShootXQJ();
	tarY = args.target.screenShootYQJ();
	
	angle = QJ.calculateAngleByTwoPointAngle(posX, posY, tarX, tarY);	

    if ( args.target instanceof Game_Event ) {
	  QJ.MPMZ.tl.ex_jumpWithAngle(args.target._eventId,angle,distance);
	  return;
	}
	
	if ( args.target instanceof Game_Player ) {	
	  QJ.MPMZ.tl.ex_jumpWithAngle(-1,angle,distance);
	  return;
	}
	
};

// 卡墙的碰撞伤害
QJ.MPMZ.tl.customEnemyDamageCalculation = function(damage,target,args) {
	// 三种调用写法：(伤害, 事件)、(伤害, false/{}，QJ 追加的 {target})
	if (args && args.target && args.target instanceof Game_Event) target = args.target;
	if (!(target instanceof Game_Event)) return;
	if ($gameMessage.isBusy()) return;	
	if (!Utils.isMobileDevice()) target.requestAnimation(141);

     var seNames = "Damage3" ;
     var randomPitch = Math.randomInt(60) + 70;
     var se = { name: seNames, volume: 40, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	

    let posX = target.screenBoxXShowQJ();
    let posY = target.screenBoxYShowQJ();
    QJ.MPMZ.Shoot({
        img:"animehit[5,4]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        collisionBox:['C',1],
        moveType:['S',0],
        existData:[	
		  {t:['Time',19]},
        ],
    });

	// 扣血走统一伤害结算入口 B（献祭、闪步接触、矿车）：算玩家伤害，吃调皮的杰克、种族特攻、逆咒缚契约等；
	// 但不是武器攻击：不减防御、不扣耐久、不附加异常（击杀被动、宝石魔术、附魔之刃本来就只认武器攻击）
	QJ.MPMZ.tl.ex_damageEnemy.call(null, target, damage,
		{ignoreDefense: true, noDurLoss: true, specifyAddedStatus: true, addedStatusType: 0});
};


//=============================================================================
//敌用模板
//=============================================================================

// 精英化触发逻辑。返回 true = 这只成了精英(事件里可据此换发光颜色等)
QJ.MPMZ.tl.ex_enemyEliteUpgrade = function(index) {
	
    if (!this) return;
    const target = $gameMap.event(this._eventId);
    if (!target) return;

    // 读取击杀数
    const k        = Math.min(200, $gameSelfVariables.value([1, index, 'KillCount']));
    const k0       = 30;   // 开始生效的击杀数
    const kMax     = 300;  // 达到最大概率时的击杀数
    const minRate  = 0.01; // 最低转化率
    const maxRate  = 0.33; // 最高转化率

    // 线性插值计算当前转化率
    let pElite = 0;
    if (k > k0) {
        const t = Math.min((k - k0) / (kMax - k0), 1);  // 归一化到 [0,1]
        pElite = minRate + t * (maxRate - minRate);
    }
    if (Utils.isOptionValid("test")) pElite = 2;
    // 随机决定是否精英化
    if (Math.random() >= pElite) {
        return;
    }

    // 精英化外观:按敌人种类换色(配色表 ELITE_PALETTES,表里没有的敌人外观不变)
    QJ.MPMZ.tl.ex_enemyEliteTintApply(this._eventId);

    // 设置敌人强度
    const level = Math.randomInt(k) + 20;
    $gameSelfVariables.set(this, 'enemyLevel', level);
    return true;
};

//=============================================================================
// 精英化换色
//
//  每种敌人只有一套配色,同种精英共用同一份换色贴图(一种敌人一份缓存)。
//  - Drill 动画序列敌人:该序列登记的全部帧一起换色,登记到虚拟文件夹
//    img/Special__actionSeq/@eliteN/system/ 下。只给这只敌人的控制器实例的取图文件夹
//    挂访问器,读取时原文件夹 → 虚拟文件夹;不改 Drill 原型,不改共享的序列数据。
//  - 普通行走图敌人:该角色块换色后登记成虚拟行走图名「@elite编号/system/原名」,
//    只给这个事件实例挂 characterName。
//  - 虚拟地址含 /system/ → MZ 放进 ImageManager._system,地图转移的 ImageManager.clear
//    不清它,换色图整局只建一次,同图转移后不用重建、不闪原色。
//  - 实例钩子是函数,不进存档。不做读档恢复:存档点(含篝火所在地图)一律没有敌人。
//=============================================================================

// 配色表。键:'seq:N' = Drill 动画序列编号(事件注释里的 动画序列[N]);
//            'chara:文件名#角色编号' = 普通行走图。
// 组(按顺序取第一个命中的):hue 色相区间(OKLCH 角度,可跨 0) / cMin cMax 彩度 /
//   lMin lMax 明度 / hex 直接点名的颜色(小写 #rrggbb)
// 映射:ramp 暗→亮色带,组内按明度归一化取样 / to 整组换成一色
// 预览:docs/enemy-variants/tools/elite.cjs 读这张表出对比图
// @@ELITE_PALETTES_BEGIN
QJ.MPMZ.tl.ELITE_PALETTES = {
    'seq:64': { name: '血红斗篷', groups: [
        { cMax: 0.02, lMin: 0.25, lMax: 0.45, ramp: ['#2c0a14', '#4a1220', '#6a1a2c'] },
    ] },
    'seq:67': { name: '冰霜法袍', groups: [
        { hue: [5, 45], cMin: 0.12, ramp: ['#1a2f72', '#2652b0', '#3c86e0', '#6cc0ff', '#bdeeff'] },
        { hue: [100, 110], cMin: 0.15, to: '#d8fbff' },
    ] },
    'seq:61': { name: '黄金手指', groups: [
        { hue: [270, 320], cMin: 0.012, ramp: ['#6a3c0e', '#a8681a', '#dca22a', '#f6d65a', '#fff6c8'] },
    ] },
    'seq:42': { name: '暗紫恶魔猫', groups: [
        { hue: [255, 295], lMax: 0.3, ramp: ['#140420', '#2c0c44', '#4a1a6e'] },
        { hue: [0, 30], cMin: 0.15, to: '#38e0ff' },
        { hue: [350, 35], cMax: 0.1, lMin: 0.5, ramp: ['#5a3c84', '#9a7ccc', '#e6daff'] },
    ] },
    'seq:40': { name: '翠绿鬼火', groups: [
        { hue: [300, 350], cMin: 0.08, ramp: ['#0e3a2a', '#14663a', '#22a046', '#7ae07a'] },
        { hue: [60, 110], cMin: 0.08, ramp: ['#c8ff9a', '#f4ffe0'] },
    ] },
    'seq:53': { name: '黑金小红怪', groups: [
        { hue: [5, 35], cMin: 0.03, ramp: ['#0a0806', '#1e1810', '#3c2e14', '#6e541a', '#b08a24', '#f0c840'] },
    ] },
    'seq:56': { name: '蓝焰史莱姆', groups: [
        { hue: [15, 110], cMin: 0.06, ramp: ['#0c1a4a', '#12307e', '#1a52b4', '#2a86e0', '#5cc4ff', '#b4ecff', '#f0fcff'] },
    ] },
    'seq:57': { name: '紫焰炎魔', groups: [
        { hue: [20, 110], cMin: 0.1, ramp: ['#4a0c6a', '#7a1aa0', '#b030d0', '#e070f0', '#ffc8ff'] },
    ] },
    'chara:walkingmushroom#2': { name: '红伞歩き茸', groups: [
        { hue: [315, 345], cMin: 0.03, ramp: ['#3a0a0e', '#701216', '#a81e1c', '#d8402a', '#f08a6a'] },
    ] },
    'chara:Monster#2': { name: '铁皮兽人', groups: [
        { hue: [110, 140], cMin: 0.04, ramp: ['#1c222c', '#323c4a', '#4e5a68', '#76828e', '#aab4bc'] },
    ] },
    'chara:Monster2#1': { name: '冰尸', groups: [
        { hue: [130, 155], cMin: 0.06, ramp: ['#081a2c', '#14365a', '#285e8c', '#4e8cba', '#8cc4e6', '#d4f0ff'] },
    ] },
    'chara:monster (2)#0': { name: '暗夜怪鸟', groups: [
        { hue: [115, 145], cMin: 0.05, ramp: ['#140c24', '#281a48', '#40307a', '#6a54b4', '#a08ce6'] },
        { hue: [315, 350], cMin: 0.1, ramp: ['#5a300c', '#9a6014', '#d8a028', '#ffe07a'] },
    ] },
    'chara:WaterWeirds#4': { name: '血水怪', groups: [
        { hue: [185, 250], cMin: 0.01, ramp: ['#2a060c', '#560e18', '#86182a', '#b8303e', '#e47a80', '#ffd8da'] },
    ] },
    // 非精英:毒素统一紫色。通用爆弹模板生成毒性爆弹时主动换色(QJ-MPMZLib-Item.js 的 BOMB_KINDS.poison.tint)。
    // 代替 MZ 下失效的 Drill 序列色调值 184/183;色带取 MV 色相 +184 的结果,但只换绿色,黑边和引信火花保持原色
    'seq:26': { name: '紫色毒性炸弹', groups: [
        { hue: [120, 165], cMin: 0.08, ramp: ['#8c0b8f', '#b622bf', '#f23eff'] },
    ] },
};
// @@ELITE_PALETTES_END

QJ.MPMZ.tl._eliteTint = (function() {
    // ---- OKLab / OKLCH ----
    const toLin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const toSrgb = c => { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(c * 255))); };
    function rgb2lab(r, g, b) {
        r = toLin(r); g = toLin(g); b = toLin(b);
        const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
        const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
        const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
        return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
                1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
                0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
    }
    function lab2rgb(L, a, b) {
        const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
        const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
        const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
        return [toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
                toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
                toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)];
    }
    const hexLab = h => rgb2lab(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
    const hueIn = (h, r) => r[0] <= r[1] ? (h >= r[0] && h <= r[1]) : (h >= r[0] || h <= r[1]);

    function matches(g, hex, L, C, H) {
        if (g.hex && g.hex.includes(hex)) return true;
        const crit = g.hue || g.cMin != null || g.cMax != null || g.lMin != null || g.lMax != null;
        if (!crit) return false;
        if (g.hue && !hueIn(H, g.hue)) return false;
        if (g.cMin != null && C < g.cMin) return false;
        if (g.cMax != null && C > g.cMax) return false;
        if (g.lMin != null && L < g.lMin) return false;
        if (g.lMax != null && L > g.lMax) return false;
        return true;
    }
    function sampleRamp(stops, t) {
        t = Math.max(0, Math.min(1, t));
        const n = stops.length - 1;
        if (n <= 0) return hexLab(stops[0]);
        const i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i;
        const a = hexLab(stops[i]), b = hexLab(stops[i + 1]);
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
    // colors: Set<0xRRGGBB>  →  Map<0xRRGGBB, 0xRRGGBB>
    function buildMap(colors, groups) {
        const members = groups.map(() => []);
        for (const c of colors) {
            const r = c >> 16, g = (c >> 8) & 255, b = c & 255;
            const lab = rgb2lab(r, g, b), C = Math.hypot(lab[1], lab[2]);
            let H = Math.atan2(lab[2], lab[1]) * 180 / Math.PI; if (H < 0) H += 360;
            const hex = '#' + (0x1000000 | c).toString(16).slice(1);
            const gi = groups.findIndex(gr => matches(gr, hex, lab[0], C, H));
            if (gi >= 0) members[gi].push([c, lab[0]]);
        }
        const map = new Map();
        groups.forEach((gr, gi) => {
            const m = members[gi]; if (!m.length) return;
            if (gr.to) { const t = parseInt(gr.to.slice(1), 16); m.forEach(([c]) => map.set(c, t)); return; }
            let lo = Infinity, hi = -Infinity;
            for (const [, L] of m) { if (L < lo) lo = L; if (L > hi) hi = L; }
            for (const [c, L] of m) {
                const rgb = lab2rgb(...sampleRamp(gr.ramp, hi > lo ? (L - lo) / (hi - lo) : 0.5));
                map.set(c, (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]);
            }
        });
        return map;
    }

    const T = { sets: {}, buildMap };
    const urlOf = (folder, name) => folder + Utils.encodeURI(name) + '.png';

    T.isLive = s => s.ready && ImageManager._system[s.probeUrl] === s.probe;

    // Drill 动画序列:序列编号 N(从 1 起) → 换色集合
    T.seqSet = function(seqNo) {
        const key = 'seq:' + seqNo;
        if (this.sets[key]) return this.sets[key];
        const pal = QJ.MPMZ.tl.ELITE_PALETTES[key];
        const data = pal && typeof DrillUp !== 'undefined' && DrillUp.g_COAS_list && DrillUp.g_COAS_list[seqNo - 1];
        if (!data) return null;
        const files = [], seen = {};
        let src = 'img/Special__actionSeq/';
        for (const tank of [data['state_tank'] || [], data['act_tank'] || []]) {
            for (const d of tank) {
                if (!d || !d['gif_src']) continue;
                if (d['gif_src_file']) src = d['gif_src_file'];
                for (const n of d['gif_src']) if (n && !seen[n]) { seen[n] = true; files.push(n); }
            }
        }
        if (!files.length) return null;
        const folder = src + '@elite' + seqNo + '/system/';
        return (this.sets[key] = { key, pal, srcFolder: src, folder, files,
            outUrl: n => urlOf(folder, n), rect: null });
    };
    // 普通行走图:文件名 + 角色编号 → 换色集合(只换该角色块)
    T.charaSet = function(name, index) {
        if (!name) return null;
        const key = 'chara:' + name + '#' + index;
        if (this.sets[key]) return this.sets[key];
        const pal = QJ.MPMZ.tl.ELITE_PALETTES[key];
        if (!pal) return null;
        // 保留 $/! 前缀,大角色/物件判定不变
        const vname = (name.match(/^[!$]+/) || [''])[0] + '@elite' + index + '/system/' + name;
        return (this.sets[key] = { key, pal, srcFolder: 'img/characters/', folder: 'img/characters/', files: [name], vname,
            outUrl: () => urlOf('img/characters/', vname),
            rect: (w, h) => {
                if (ImageManager.isBigCharacter(name)) return [0, 0, w, h];
                const pw = w / 12, ph = h / 8;
                return [(index % 4) * pw * 3, Math.floor(index / 4) * ph * 4, pw * 3, ph * 4];
            } });
    };

    // 等原图读完 → 分帧换色(每次最多占 4ms) → 全部完成后一次性登记进 ImageManager._system
    // 原图在构建途中被地图转移清掉时放弃这次,下一帧钩子会重新发起
    T.build = function(s) {
        if (s.building && performance.now() - s.buildAt < 10000) return;
        s.ready = false; s.building = true; s.buildAt = performance.now();
        const token = s.token = (s.token || 0) + 1;
        const origs = s.files.map(n => ImageManager.loadBitmap(s.srcFolder, n));
        let left = origs.length;
        const onLoad = () => { if (--left === 0) setTimeout(() => T.run(s, token, origs), 0); };
        origs.forEach(b => b.addLoadListener(onLoad));
    };
    T.run = function(s, token, origs) {
        const cv = T._cv || (T._cv = document.createElement('canvas'));
        const ctx = T._ctx || (T._ctx = cv.getContext('2d', { willReadFrequently: true }));
        const datas = [], rects = [], colors = new Set(), out = [];
        let phase = 0, i = 0, map = null;
        const abort = () => {
            out.forEach(b => b.destroy());
            if (token === s.token) s.building = false;
        };
        const step = () => {
            if (token !== s.token) return abort();
            const t0 = performance.now();
            while (performance.now() - t0 < 4) {
                if (phase === 0) {
                    if (i >= origs.length) { map = buildMap(colors, s.pal.groups); phase = 1; i = 0; continue; }
                    const b = origs[i], w = b.width, h = b.height, img = b._canvas || b._image;
                    if (!img || !w || !h) return abort();
                    cv.width = w; cv.height = h;
                    ctx.clearRect(0, 0, w, h);
                    ctx.drawImage(img, 0, 0);
                    const id = ctx.getImageData(0, 0, w, h), d = id.data;
                    const r = s.rect ? s.rect(w, h).map(Math.round) : [0, 0, w, h];
                    for (let y = r[1]; y < r[1] + r[3]; y++) {
                        for (let x = r[0], k = (y * w + x) * 4; x < r[0] + r[2]; x++, k += 4) {
                            if (d[k + 3]) colors.add((d[k] << 16) | (d[k + 1] << 8) | d[k + 2]);
                        }
                    }
                    datas.push(id); rects.push(r); i++;
                } else {
                    if (i >= datas.length) {
                        // 全部完成:一次性登记
                        out.forEach((bmp, j) => { ImageManager._system[s.outUrl(s.files[j])] = bmp; });
                        s.probe = out[0]; s.probeUrl = s.outUrl(s.files[0]);
                        s.ready = true; s.building = false;
                        return;
                    }
                    const id = datas[i], d = id.data, r = rects[i], w = id.width;
                    for (let y = r[1]; y < r[1] + r[3]; y++) {
                        for (let x = r[0], k = (y * w + x) * 4; x < r[0] + r[2]; x++, k += 4) {
                            if (!d[k + 3]) continue;
                            const v = map.get((d[k] << 16) | (d[k + 1] << 8) | d[k + 2]);
                            if (v !== undefined) { d[k] = v >> 16; d[k + 1] = (v >> 8) & 255; d[k + 2] = v & 255; }
                        }
                    }
                    const bmp = new Bitmap(w, id.height);
                    bmp.context.putImageData(id, 0, 0);
                    bmp._baseTexture.update();
                    bmp.smooth = origs[i].smooth;
                    out.push(bmp); datas[i] = null; i++;
                }
            }
            setTimeout(step, 0);
        };
        step();
    };

    // Drill 控制器实例钩子:取图文件夹改成访问器,读取时原文件夹 → 虚拟文件夹(换色图不在缓存就退回原图并重建)
    // 不挂 update:被举起的事件(Drill_PickThrow)整段跳过控制器帧刷新,挂在 update 上会一直停在原色
    T.hookController = function(ctrl) {
        const d = Object.getOwnPropertyDescriptor(ctrl, '_drill_curBitmapPath');
        if (d && d.get) return;
        let path = ctrl._drill_curBitmapPath, sid = -1, s = null;
        Object.defineProperty(ctrl, '_drill_curBitmapPath', {
            configurable: true, enumerable: true,
            set(v) { path = v; },
            get() {
                if (this._drill_sequenceData_id !== sid) { sid = this._drill_sequenceData_id; s = T.seqSet(sid + 1); }
                if (!s || path !== s.srcFolder) return path;
                if (T.isLive(s)) return s.folder;
                T.build(s);
                return path;
            },
        });
    };
    // 普通行走图事件实例钩子:characterName 返回虚拟名
    T.hookCharacter = function(ev) {
        if (Object.prototype.hasOwnProperty.call(ev, 'characterName')) return;
        ev.characterName = function() {
            const n = this._characterName;
            const s = T.charaSet(n, this._characterIndex);
            if (!s) return n;
            if (T.isLive(s)) return s.vname;
            T.build(s);
            return n;
        };
    };
    // 事件实例钩子:按行走图名绑定的序列(Drill_EventActionSequenceBind)出镜头范围会销毁控制器、
    // 回到镜头里再新建,新控制器建好就补挂上面的访问器
    T.hookOwner = function(ev) {
        if (Object.prototype.hasOwnProperty.call(ev, 'drill_EASe_setActionSequence')) return;
        const base = ev.drill_EASe_setActionSequence;
        ev.drill_EASe_setActionSequence = function(as_id, type) {
            base.call(this, as_id, type);
            if (this._drill_EASe_controller) T.hookController(this._drill_EASe_controller);
        };
    };
    return T;
})();

// 精英化时调用:给这只敌人挂上换色钩子;这种敌人没有配色时返回 false
// EID 也可直接传事件对象:=>scriptCall[QJ.MPMZ.tl.ex_enemyEliteTintApply(this)] 注释在事件构造途中执行,$gameMap.event 还取不到
QJ.MPMZ.tl.ex_enemyEliteTintApply = function(EID) {
    const ev = typeof EID === 'object' ? EID : $gameMap.event(EID);
    if (!ev) return false;
    const T = QJ.MPMZ.tl._eliteTint;
    const ctrl = ev._drill_EASe_controller;
    if (ctrl && typeof Drill_COAS_MainController !== 'undefined') {
        const s = T.seqSet(ctrl._drill_sequenceData_id + 1);
        if (!s) return false;
        T.hookController(ctrl);
        T.hookOwner(ev);
        if (!T.isLive(s)) T.build(s);
        return true;
    }
    const s = T.charaSet(ev._characterName, ev._characterIndex);
    if (!s) return false;
    T.hookCharacter(ev);
    if (!T.isLive(s)) T.build(s);
    return true;
};

//生成敌人掉落物
QJ.MPMZ.tl.ex_enemyGenerateDrop = function(extraData = {}) { 

    if (!this) return;
	let eid = undefined;
	// 万宝槌效果
	if (extraData.magicalMallet) {
	    eid = 174;
	}
	// 正常掉落
	let target = $gameMap.event(this._eventId);
	if (!target) return;
	
	if (target.drill_COET_hasTag("从者")) return;
	
    let times = Math.max(1,$gameSelfVariables.get(this, 'lootNumber'));
	// 精英化额外奖励	
	if ( $gameSelfVariables.get(this, 'enemyLevel') > 20 ) {
		times += 1;
	}
	
    for (let i = 0; i < times; i++) {
    dingk.Loot.generateEnemyDrops(target);
	    if (!!eid) {
			dingk.Loot.generateEnemyDrops(target, eid);
		}
    }
	// 幸运兔耳
    let extraTimes = $gameParty.leader().skillMasteryLevel(80);
    if (extraTimes > 0) {
    for (let i = 0; i < extraTimes; i++) {
        if (Math.random() < 0.33) { 
            dingk.Loot.generateEnemyDrops(target);
			if (!!eid) {
			   dingk.Loot.generateEnemyDrops(target, eid);
		    }
        }
	  }
	}	
};

//敌人异常状态检查
QJ.MPMZ.tl.ex_enemyConditionCheck = function(EID) { 
  if(!$gameMap.event(EID)) return;
	let posX = $gameMap.event(EID).screenShootXQJ();
    let posY = $gameMap.event(EID).screenShootYQJ();
    // [Shiroin 2026-11-17] 每只魔物一颗、每帧都跑：
    //   · 原 existData {t:['S',"!$gameMap.event(EID)",true]} 每帧 eval 一次，但 moveType ['B',EID] 取的也是
    //     $gameMap.event(EID)，事件不存在时在 updateMove 里就当帧 setDead(同样无死亡动画)，这条判定从不生效，删去；
    //   · initialRotation ['S',0] 每帧求值结果同为 0，改数字后不再走 eval。
    QJ.MPMZ.Shoot({
        img:"null1",
        position:[['E',posX],['E',posY]],
        initialRotation:0,
        imgRotation:['F'],
        collisionBox:['C',1],
        moveType:['B',EID],
        existData:[],
		moveF:[
		[60,60,QJ.MPMZ.tl.ex_enemyStuckCheck,[EID]]
		],
    });
}

//敌人卡墙检查
QJ.MPMZ.tl.ex_enemyStuckCheck = function(EID) {  
    if(!$gameMap.event(EID)) return;
	
	let enemyIsdead = $gameSelfSwitches.value([$gameMap.mapId(), EID, 'D']) || $gameSelfSwitches.value([$gameMap.mapId(), EID, 'F']);
    //溺水检查
	if ($gameMap.event(EID).dotRegionId() === 8 && !enemyIsdead) {
		$gameMap.event(EID)._alertTimer = 0; 
        $gameMap.event(EID)._enemyState = 1;
        $gameMap.event(EID)._moveSpeed = 0
		$gameSelfSwitches.setValue([$gameMap.mapId(), EID, 'F'], true);
		$gameSelfSwitches.setValue([$gameMap.mapId(), EID, 'D'], true);
		$gameMap.steupCEQJ(205,EID,{deadType:2});
		return;
	  }

var enemyX = Math.floor($gameMap.event(EID).centerRealX());
var enemyY = Math.floor($gameMap.event(EID).centerRealY());
var canThrough = $gameMap.event(EID)._through;
var canMoveUp = $gamePlayer.canPass(enemyX, enemyY, 8);    // 上
var canMoveDown = $gamePlayer.canPass(enemyX, enemyY, 2);  // 下
var canMoveLeft = $gamePlayer.canPass(enemyX, enemyY, 4);  // 左
var canMoveRight = $gamePlayer.canPass(enemyX, enemyY, 6); // 右

// 如果四个方向都不可通行，则玩家处于一个无法移动的位置
if (!enemyIsdead && !canThrough && !canMoveUp && !canMoveDown && !canMoveLeft && !canMoveRight) {
   // 卡墙的碰撞伤害
	QJ.MPMZ.tl.ex_enemyStuckCollisionDamage(EID);
    var XX = $gameMap.event(EID).centerRealX();  
	var YY = $gameMap.event(EID).centerRealY();
    var condition = DrillUp.g_COFA_condition_list[ 10 ];
    var c_area = $gameMap.drill_COFA_getShapePointsWithCondition( XX,YY,"圆形区域",5, condition );
	   
    if(c_area.length > 0) {
       var p = c_area[ Math.floor( Math.random()*c_area.length ) ];
       var xPlus = p.x - XX;  var yPlus = p.y - YY;	
       $gameMap.event(EID).jumpEx(xPlus, yPlus, 18);
      } else {
	   $gameMap.event(EID).jumpEx(0, 0, 18);  
	  }
   }

};

// 卡墙的碰撞伤害
QJ.MPMZ.tl.ex_enemyStuckCollisionDamage = function(EID) {
    if(!$gameMap.event(EID)) return;	
	
	if (!Utils.isMobileDevice()) $gameMap.event(EID).requestAnimation(141);

     var seNames = "Damage5" ;
     var randomPitch = Math.randomInt(60) + 70;
     var se = { name: seNames, volume: 80, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	
	
    QJ.MPMZ.Shoot({
        img:"animehit[5,4]",
        position:[['E',EID],['E',EID]],
        initialRotation:['S',0],
        imgRotation:['F'],
        collisionBox:['C',1],
        moveType:['S',0],
        existData:[	
		  {t:['Time',19]},
        ],
    });

	// 扣血走统一伤害结算入口 B：固定 100 点、脱手伤害、不减防御（物理红字、血条、生死由管线处理）
	QJ.MPMZ.tl.ex_damageEnemy.call(null, $gameMap.event(EID), 100, {nonPlayerDamage: true, ignoreDefense: true});
};

// 敌人的坠落死亡判定
QJ.MPMZ.tl.ex_enemyFallHole = function(EID) {
    const target = $gameMap.event(EID);
	if(!target) return;
	let enemyIsdead = $gameSelfSwitches.value([$gameMap.mapId(), EID, 'D']) || $gameSelfSwitches.value([$gameMap.mapId(), EID, 'F']);
	let enemyIsFall = target.dotRegionId() === 250 && !target._through && !target.isJumping() && target._Drill_ECE?.playing_type !== "空中飘浮";
	  if (!enemyIsdead && enemyIsFall) {
		  $gameSelfSwitches.setValue([$gameMap.mapId(), EID, 'F'], true);
		  $gameSelfSwitches.setValue([$gameMap.mapId(), EID, 'D'], true);
		  $gameMap.steupCEQJ(205,EID,{deadType:1});
		  return true;
	  }
	      return false;
}

// 检查敌人对应状态的有效度。仅实际尝试赋予异常时传入true，普通查询不播放提示。
QJ.MPMZ.tl.ex_getEnemyStateEffectiveness = function(EID,stateId,showImmuneHint = false) {
   const target = $gameMap.event(EID);
   if(!target) return 1;
   let enemyId = $gameSelfVariables.value([$gameMap.mapId(), EID, 'enemyId']);
   let enemy = $dataEnemies[enemyId];  
   if(!enemy) return 1;
   var stateRate = 1;  
    enemy.traits.forEach(function(trait) {
        if (trait.code === 13 && trait.dataId === stateId) {
            stateRate = trait.value;  
        }
    });
    if (showImmuneHint && stateRate === 0) QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(target);
	return stateRate;
};

//敌人掉落物动画
QJ.MPMZ.tl.ex_pickupDropsAnimation = function(item) {
	if (!item) return;
	let colourCode,name,data;
	if (this instanceof Game_QJBulletMZ || this instanceof Game_QJLaserMZ) {
		name     = 'orb_cp' + this.index;
   		let posX = (this.x - 24) / 48;
   		let posY = (this.y - 24) / 48;
	    data = $gameScreen._particle.particleSet(0, name, 'tilemap', 'orb_cp', 'above', posX, posY);
	} else {
		name = 'orb_cp' + this._eventId;
		data = $gameScreen._particle.particleSet(0,name,'this','orb_cp');	
	}
    if (!data) return;	
	
	$gameScreen._particle.particleUpdate([name,'pos','0','-5']);
	$gameScreen._particle.particleUpdate([name,'alpha','0.7']);
    let colourMatch = item.note.match(/<颜色:([^>]+)>/i);
	colourCode = colourMatch ? colourMatch[1] : 0;

    switch (colourCode) {
		case '13': 
		  $gameScreen._particle.particleUpdate([name,'color','#FFB90F']);
			break;
		case '14': 
		  $gameScreen._particle.particleUpdate([name,'color','#FF00FF']);
			break;
		case '15': 
		  $gameScreen._particle.particleUpdate([name,'color','#B36BFF']);
			break;
		case '16': 
		  $gameScreen._particle.particleUpdate([name,'color','#63B8FF']);
			break;
    }		
    data.clear = true;	  
};

// 杰克爆弹倒计时
QJ.MPMZ.tl.ex_jackBombCountdown = function(time) {
    if (!this) return;

    let eid = this._eventId;
    let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
    let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() - 24 : $gameMap.displayY()`;
    let deadCode = `$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`;

    if (!time) time = 180;

    QJ.MPMZ.Shoot({
        img: [
            'T',
            {
                text: '3',
                arrangementMode: 0,
                textColor: "#ffffff",
                fontSize: 14,
                outlineColor: "#000000",
                outlineWidth: 0,
                fontFace: null,
                fontItalic: false,
                fontBold: true,
                width: 300,
                height: 100,
                textAlign: 5,
                lineWidth: 0,
                lineColor: "#ffffff",
                lineRate: 1.0,
                backgroundColor: null,
                backgroundOpacity: 1,
                shadowBlur: 0,
                shadowColor: "#270000",
                shadowOffsetX: 0,
                shadowOffsetY: 0
            }
        ],
        position: [['S', posX], ['S', posY]],
        extra: eid,
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['D', true],
        collisionBox: ['C', 12],
		opacity: 1,
        anchor: [0.5, 0.5],
        existData: [
            { t: ['S', deadCode, true] },
            { t: ['Time', time], a: ['F', QJ.MPMZ.tl.ex_changeEventSelfSwitch, [eid, 'D']] }
        ],
        moveF: [
            [10, 10, QJ.MPMZ.tl.ex_jackBombCountdownChange,[time]]
        ]
    });
};

QJ.MPMZ.tl.ex_jackBombCountdownChange = function(time) {
	if (!time) time = 180;
    let timeLeft = time - this.time;
    let result = (timeLeft / 60).toFixed(1).toString();
    let durRate = 100 * (timeLeft / this.time);
        // 根据 durRate 判断颜色
        let durColour, shadowColour;
        if (durRate > 70) {
            durColour = "#ffffff";
            shadowColour = "#000000";
        } else if (durRate > 50) {
            durColour = "#ffcfd7";
            shadowColour = "#bc8992";
        } else if (durRate > 20) {
            durColour = "#ff738a";
            shadowColour = "#b85364";
        } else {
            durColour = "#b9001f";
            shadowColour = "#b91e38";
        }

    let bulletText = {
        text: result,
        arrangementMode: 0,
        textColor: durColour,
        fontSize: 14,
        outlineColor: "#000000",
        outlineWidth: 0,
        fontFace: null,
        fontItalic: false,
        fontBold: true,
        width: 300,
        height: 100,
        textAlign: 5,
        lineWidth: 0,
        lineColor: "#ffffff",
        lineRate: 1.0,
        backgroundColor: null,
        backgroundOpacity: 1,
        shadowBlur: 8,
        shadowColor: shadowColour,
        shadowOffsetX: 0,
        shadowOffsetY: 0
    };
    this.changeAttribute("img", ["T", bulletText]);
};


// 猫史莱姆唱歌：身份、阵容和站位放在已配置跨地图保存的 cachedTags 中。
QJ.MPMZ.tl.ex_catSlimeTemplateId = function(event) {
    if (event._sourceMapId === 1) return event._sourceeventId;
    return !event.isSpawnEvent() && $gameMap.mapId() === 1 ? event.eventId() : 0;
};

QJ.MPMZ.tl.ex_catSlimeEnterSinging = function(event) {
    const tags = event.cachedTags;
    tags.isSinging = true;
    tags.singingPosition = tags.singingPosition || { x: event._realX, y: event._realY };
    event.cancelMove();
    event._moveRouteForcing = false;
    event.locate(tags.singingPosition.x, tags.singingPosition.y);
    QJ.MPMZ.deleteProjectile('enemyReaction' + event.eventId());
    const key = [$gameMap.mapId(), event.eventId()];
    $gameSelfSwitches.setValue([...key, 'B'], false);
    $gameSelfSwitches.setValue([...key, 'C'], true);
    event.refresh();
    event.setDirection(2);
    // 招募可能打断成员第一页；影子函数自身按事件 ID 去重。
    QJ.MPMZ.tl.ex_objectShadowGeneration.call(event, 0, 3, 0.9);
};

// 四种猫第一页调用。失败的抽签也保存，重返地图不会再抽一次。
QJ.MPMZ.tl.ex_catSlimeInitialize = function(eid) {
    const event = $gameMap.event(eid);
    const tags = event.cachedTags = event.cachedTags || {};
    if (tags.isSinging === undefined) {
        tags.isSinging = QJ.MPMZ.tl.ex_catSlimeTemplateId(event) === 69 && Math.random() < 0.75;
        tags.generateLeader = tags.isSinging;
    }
    if (!tags.isSinging) return false;
    QJ.MPMZ.tl.ex_catSlimeEnterSinging(event);
    return true;
};

// 从领唱周围一至四格依次找空位，不把猫传送进水里、墙里或其他角色身上。
QJ.MPMZ.tl.ex_catSlimeChoirPositions = function(leader) {
    const positions = [];
    const characters = $gameMap.events().filter(event => !event._erased &&
        event.isNormalPriority() && !event.isThrough()).concat($gamePlayer);
    for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
            const distance = dx * dx + dy * dy;
            if (!distance || distance > 16) continue;
            const x = $gameMap.roundX(Math.round(leader._realX) + dx);
            const y = $gameMap.roundY(Math.round(leader._realY) + dy);
            if (!$gameMap.isValid(x, y) || [8, 254, 255].includes($gameMap.regionId(x, y))) continue;
            if (![2, 4, 6, 8].every(direction => $gameMap.isPassable(x, y, direction))) continue;
            if (characters.some(event => Math.abs($gameMap.deltaX(event._realX, x)) < 1 &&
                Math.abs($gameMap.deltaY(event._realY, y)) < 1)) continue;
            if (!positions.some(pos => pos.x === x && pos.y === y)) positions.push({ x, y, distance });
        }
    }
    return positions.sort((a, b) => a.distance - b.distance || a.y - b.y || a.x - b.x);
};

QJ.MPMZ.tl.ex_catSlimeFormChoir = function(leader) {
    const tags = leader.cachedTags;
    if (tags.choirMembers) return; // 包括空阵容：独唱也只决定一次。
    const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
    const candidates = $gameMap.events().filter(event => {
        if (event === leader || event._erased) return false;
        const templateId = QJ.MPMZ.tl.ex_catSlimeTemplateId(event);
        if (templateId < 66 || templateId > 69) return false;
        const other = event.cachedTags;
        // 不抢已成立的领唱或成员；尚未绑定脚本的暹罗猫也可以加入。
        if (other?.isSinging && (!other.generateLeader || other.choirMembers)) return false;
        const key = [$gameMap.mapId(), event.eventId()];
        if (['B', 'D', 'F'].some(sw => $gameSelfSwitches.value([...key, sw]))) return false;
        const dx = $gameMap.deltaX(event._realX, leader._realX) * tw;
        const dy = $gameMap.deltaY(event._realY, leader._realY) * th;
        return dx * dx + dy * dy <= 400 * 400 + 1e-6;
    });
    const positions = QJ.MPMZ.tl.ex_catSlimeChoirPositions(leader);
    tags.choirMembers = [];
    for (const event of candidates) {
        const position = positions.shift();
        if (!position) break; // 没有安全空位的猫维持原状态。
        const other = event.cachedTags = event.cachedTags || {};
        other.generateLeader = false;
        other.singingLeaderId = leader.eventId();
        other.singingPosition = { x: position.x, y: position.y };
        tags.choirMembers.push(event.eventId());
        QJ.MPMZ.tl.ex_catSlimeEnterSinging(event);
    }
    tags.singingBgm = tags.choirMembers.length ? 'Song of the Neko Slime1' :
        'Song of the Neko Slime' + (2 + Math.randomInt(2));
};

QJ.MPMZ.tl.ex_catSlimeLeaderExists = function(eid) {
    const event = $gameMap.event(eid);
    return !!(event && !event._erased && event.cachedTags?.isSinging &&
        event.cachedTags.generateLeader &&
        $gameSelfSwitches.value([$gameMap.mapId(), eid, 'C']) &&
        !$gameSelfSwitches.value([$gameMap.mapId(), eid, 'D']));
};

// 同地图共用森林曲。重叠时保留当前领唱，离开后交给仍在范围内的另一位。
QJ.MPMZ.tl.ex_catSlimeSetMusic = function(eid, inside) {
    const music = $gameMap._catSlimeMusic;
    if (!music) return;
    music.activeLeaders = music.activeLeaders.filter(id =>
        (id !== eid || inside) && QJ.MPMZ.tl.ex_catSlimeLeaderExists(id));
    if (inside && QJ.MPMZ.tl.ex_catSlimeLeaderExists(eid) && !music.activeLeaders.includes(eid)) {
        music.activeLeaders.push(eid);
    }
    const owner = music.activeLeaders.includes(music.owner) ? music.owner : (music.activeLeaders[0] || 0);
    if (owner === music.owner) return;
    music.owner = owner;
    const bgm = owner ? {
        name: $gameMap.event(owner).cachedTags.singingBgm, volume: 90, pitch: 100, pan: 0
    } : music.forestBgm;
    music.previousBgmName = AudioManager._currentBgm?.name || '';
    music.songName = bgm.name;
    AudioManager.crossFadeBgm(bgm, 3);
};

// 仅暹罗猫第四页调用；被招募的暹罗猫在这里直接返回。
QJ.MPMZ.tl.ex_catSlimeBindSinging = function(eid) {
    const leader = $gameMap.event(eid);
    if (!QJ.MPMZ.tl.ex_catSlimeLeaderExists(eid)) return;
    QJ.MPMZ.tl.ex_catSlimeFormChoir(leader);
    const group = 'catSlimeBgmListener' + eid;
    if ($gameMap.getGroupBulletListQJ(group).length) return;
    $gameMap._catSlimeMusic = $gameMap._catSlimeMusic || {
        forestBgm: AudioManager.saveBgm(), activeLeaders: [], owner: 0
    };
    const tileSize = $gameMap.tileWidth();
    QJ.MPMZ.Shoot({
        img: 'null1', opacity: 0,
        position: [['E', eid], ['E', eid]],
        initialRotation: ['S', 0], moveType: ['D', true],
        groupName: ['catSlimeBgmListener', group],
        collisionBox: ['C', 7 * tileSize],
        existData: [
            {
                t: ['S', `!QJ.MPMZ.tl.ex_catSlimeLeaderExists(${eid})`, true],
                a: ['S', `QJ.MPMZ.tl.ex_catSlimeSetMusic(${eid}, false);`]
            },
            {
                t: ['P'], cb: ['C', 5 * tileSize],
                p: [-1, false, true, `QJ.MPMZ.tl.ex_catSlimeSetMusic(${eid}, true);`, '']
            },
            {
                t: ['P'], cb: ['C', 7 * tileSize],
                p: [-1, false, true, '', `QJ.MPMZ.tl.ex_catSlimeSetMusic(${eid}, false);`]
            }
        ]
    });
};

// 换图销毁监听器时不会触发离圈回调，先还原森林曲，再交给新地图的 BGM 设置。
(() => {
    const setup = Game_Map.prototype.setup;
    Game_Map.prototype.setup = function(mapId) {
        const music = this._catSlimeMusic;
        if (music?.owner) {
            const currentName = AudioManager._currentBgm?.name || '';
            // 猫歌尚在加载、或领唱刚被移除时，也要取消旧地图的切歌请求。
            if ([music.songName, music.previousBgmName].includes(currentName)) {
                AudioManager.crossFadeBgm(music.forestBgm, 3);
            }
        }
        this._catSlimeMusic = null;
        setup.call(this, mapId);
    };
})();

// 敌人受击自动反应 
QJ.MPMZ.tl.ex_enemyAutomaticHitReaction = function (eid) {
	
  const posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxXShowQJ() : $gameMap.displayX()`;
  const posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxYShowQJ() : $gameMap.displayY()`;
  const deadCode = `!$gameMap.event(${eid})`;

  QJ.MPMZ.Shoot({
    position: [
      ['S', posX],
      ['S', posY]
    ],
    groupName: [`enemyReaction${eid}`],
    extra: eid,
    initialRotation: ['S', 0],
    imgRotation: ['F'],
    moveType: ['D', true],
    collisionBox: ['C', 12],
    anchor: [0.5, 0.5],
    existData: [
      { t: ['S', deadCode, true] },
      {
        t: ['B', ['playerSkill', 'playerBullet']],
        a: ['F', QJ.MPMZ.tl.ex_changeEventSelfSwitch, [eid, 'B']],
        p: [-1, false, true]
      }
    ]
  });
};


// 自动打开独立开关
QJ.MPMZ.tl.ex_changeEventSelfSwitch = function(eventId,switchId) {
	if (!switchId) switchId = 'B';
    if ($gameMap.event(eventId)) {
	var key = [$gameMap.mapId(), eventId, switchId];
	// 每次写入都会刷新整张地图的事件；反击监听器切页后还在，命中频繁时这里每下都会走到
	if ($gameSelfSwitches.value(key)) return;
	$gameSelfSwitches.setValue(key,true);
    }
};

// 敌人毒接触伤害 
QJ.MPMZ.tl.ex_enemyContactDamage = function(eid) {
	
    let deadCode = '!$gameMap.event('+ eid + ')';
    const posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxXShowQJ() : $gameMap.displayX()`;
    const posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxYShowQJ() : $gameMap.displayY()`;
	
	QJ.MPMZ.Shoot({
		groupName: ['contactDamage'],
		img: 'null1',
		collisionBox:['C',20],
		position:[['S',posX],['S',posY]],
		initialRotation: ['S',0],
		moveType:['D',true],
		existData: [
	        {t:['S',deadCode,true]},
	        {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[2,1,5,5]],c:['T',0,30,true],p:[-1,false,true]},
	    ],       
	});
};
//=============================================================================
//异常状态
//=============================================================================

// 免疫拦截提示；同一事件30帧内只提示一次，避免多元素和持续攻击叠加音效。
QJ.MPMZ.tl.ex_enemyStatusImmuneHint = function() {
    const frame = Graphics.frameCount;
    const elapsed = frame - (this._statusImmuneHintFrame ?? -30);
    if (elapsed >= 0 && elapsed < 30) return;
    this._statusImmuneHintFrame = frame;
    QJ.MPMZ.tl.ex_effectFonts("miss", this._eventId);
    AudioManager.playSe({ name: 'Evasion1', volume: 70, pitch: 100, pan: 0 });
};

/* 出血 ------------------------------------------------------------------ */
// 出血的 PixelFX（敌人和玩家共用）：伤口画在角色精灵上，种子决定伤口落在躯干哪里；角色转向时改用该朝向的站立帧；
// groupName 这个 QJ 状态组全部消失后自动淡出。起不来（插件未启用、实例快满）返回 false，调用处退回旧贴图。
// 种子越多伤口越多样，但每个种子、每个朝向各占一份录制，所以只取 seeds 个。
QJ.MPMZ.tl.ex_bleedFxStart = function (eventId, groupName) {
    const fx = globalThis.ShiroinPixelFX;
    if (!fx?.play || fx.room() < 16) return false;
    try {
        fx.play(`bleeding${eventId}`, 'bleeding', {
            eventId, onCharacter: true, recapture: true, holdWhile: groupName,
            seed: Math.randomInt(QJ.MPMZ.tl.ex_bleedFxStart.seeds)
        });
        QJ.MPMZ.tl.ex_bloodPuddle.prewarm();
        return true;
    } catch (error) {
        console.warn('[出血] PixelFX 启动失败', error);
        return false;
    }
};
QJ.MPMZ.tl.ex_bleedFxStart.seeds = 4;

// 出血每跳一次（damage 为这一跳实际的出血伤害）：角色精灵闪一下红（真实精灵，走路哪一帧都对得上），
// 血滴到脚下积成血水迹（ex_bloodPuddle，伤害不到10不滴）。
QJ.MPMZ.tl.ex_bleedTick = function (eventId, damage = 0) {
    const character = eventId === -1 ? $gamePlayer : $gameMap.event(eventId);
    if (!character) return;
    QJ.MPMZ.Shoot({
        img: "null1",
        groupName: ["bleedFlash"],
        position: [["S", 0], ["S", 0]],
        initialRotation: ["S", 0],
        moveType: ["S", 0],
        collisionBox: ["C", 1],
        existData: [{ t: ["Time", QJ.MPMZ.tl.ex_bleedFlashStep.frames] }],
        moveF: [[1, 0, QJ.MPMZ.tl.ex_bleedFlashStep, [eventId]]],
        deadF: [[QJ.MPMZ.tl.ex_bleedFlashStep, [eventId, true]]]
    });
    QJ.MPMZ.tl.ex_bloodPuddle(eventId, damage);
};

// 出血滴到脚下的血（每跳一次）：落点已有水迹（血水迹、普通水迹、毒潭都算）就并进去——水量增加、在 growFrames 帧内慢慢长大、
// 存在时间重新计；普通水迹掺了血就变成血水迹（颜色 毒 > 血 > 水，见 ex_puddleColor：毒潭照样转紫，结冰结成红冰）。
// 没有就新生成一滩血水迹（spawnWaterPuddle 的 blood），它仍是水（water 组）：照样导电、浇灭炎上、结冰、被毒雾染色、接住水元素的水。
// 血自己最多把一滩积到 maxVolume，已经比这更大的水迹只变红不再变大。场上血水迹超过 maxPuddles 滩时，剩余时间最短的那滩淡出。
// 滴下的血量由这一跳的出血伤害 damage 决定（volumeRate）：不到 minDamage 不滴，之后每多 10 点多 10%。
// 落点的散布按身体大小（ShiroinPixelFX.body：45 像素高为 1 倍，0.5~2 倍）放大。
QJ.MPMZ.tl.ex_bloodPuddle = function (eventId, damage = 0) {
    const self = QJ.MPMZ.tl.ex_bloodPuddle, tl = QJ.MPMZ.tl;
    const character = eventId === -1 ? $gamePlayer : $gameMap.event(eventId);
    const rate = self.volumeRate(damage);
    if (!character || !tl.spawnWaterPuddle || !(rate > 0)) return null;
    const size = Math.min(2, Math.max(0.5, (globalThis.ShiroinPixelFX?.body?.(`bleeding${eventId}`)?.h ?? 45) / 45));
    // 脚下：同 QJ 的 ['P']/['E', id] 取 screenShootX/YQJ（Y 往下 18 像素是脚底），前后左右错开几像素；sx/sy 屏幕坐标
    const sx = character.screenShootXQJ() + Math.round((Math.randomInt(13) - 6) * size);
    const sy = character.screenShootYQJ() + 18 - Math.round(Math.randomInt(5) * size);
    return self.at(sx, sy, rate, size);
};
// 在屏幕坐标 (sx, sy) 留一滩血：rate 放大新血迹的水量和并入时加的水量，size 放大"算滴进去"的距离。
// 落点有水迹（血/水/毒潭）就并入，否则新生成；水面和水迹会消失的区域不留。出血（上面）和穿血箭（Bow.js）共用
QJ.MPMZ.tl.ex_bloodPuddle.at = function (sx, sy, rate = 1, size = 1) {
    const self = QJ.MPMZ.tl.ex_bloodPuddle, tl = QJ.MPMZ.tl;
    if (!tl.spawnWaterPuddle || !(rate > 0)) return null;
    const x = sx + $gameMap.displayX() * $gameMap.tileWidth(), y = sy + $gameMap.displayY() * $gameMap.tileHeight();
    if (self.noRegions.includes($gameMap.regionId(Math.floor(x / $gameMap.tileWidth()), Math.floor(y / $gameMap.tileHeight())))) return null;
    const timerOf = puddle => puddle.data.existData.find(detail => detail.t && detail.t[0] === 'Time');
    const distance = puddle => Math.hypot(puddle.x - x, puddle.y - y);
    const host = tl.ex_waterBulletsAt(x, y, self.reach * size)
        .filter(puddle => puddle.data.waterVolume > 0)
        .sort((a, b) => distance(a) - distance(b))[0];
    if (host) {
        const before = host.data.waterVolume;
        const merged = Math.max(before, Math.min(self.maxVolume, before + Math.round(self.volumePerTick * rate)));
        if (merged > before) {
            host.data.waterVolume = merged;
            self.grow(host, merged / 100);
        }
        const timer = timerOf(host);
        if (timer) timer.t[1] = Math.max(timer.t[1], host.time + self.life);
        if (!host.data.bloodPuddle) self.stain(host);
        return host;
    }
    const own = $gameMap.getGroupBulletListQJ('bloodPuddle')
        .map(index => $gameMap.bulletQJ(index))
        .filter(puddle => puddle && !puddle.dead);
    if (own.length >= self.maxPuddles) {
        const remaining = puddle => (timerOf(puddle)?.t[1] ?? Infinity) - puddle.time;
        own.sort((a, b) => remaining(a) - remaining(b))
            .slice(0, own.length - self.maxPuddles + 1)
            .forEach(puddle => puddle.setDead({t: ['Time', 0], d: [0, 30]}));
    }
    return tl.spawnWaterPuddle.call({inheritX: () => sx, inheritY: () => sy},
        {waterVolume: Math.min(self.maxVolume, Math.round(self.startVolume * rate)), jitter: 0, blood: true, life: self.life});
};
// 出血伤害 damage 时滴下的血量倍数：不到 minDamage 为 0（不滴），10~19 为 1，20~29 为 1.1，每多 10 点再加 10%。
QJ.MPMZ.tl.ex_bloodPuddle.volumeRate = function (damage) {
    damage = Number(damage) || 0;
    if (damage < this.minDamage) return 0;
    return 1 + 0.1 * Math.floor((damage - this.minDamage) / 10);
};
QJ.MPMZ.tl.ex_bloodPuddle.minDamage = 10;
// 出血伤害 10~19 时：新的一滩约14px宽（100 水量约36px），每跳加15，站着流血约8秒积到上限150（约54px）；伤害更高按 volumeRate 放大。
QJ.MPMZ.tl.ex_bloodPuddle.startVolume = 40;
QJ.MPMZ.tl.ex_bloodPuddle.volumePerTick = 15;
QJ.MPMZ.tl.ex_bloodPuddle.maxVolume = 150;
QJ.MPMZ.tl.ex_bloodPuddle.life = 1800;
QJ.MPMZ.tl.ex_bloodPuddle.maxPuddles = 60;
QJ.MPMZ.tl.ex_bloodPuddle.growFrames = 12;
// 落点离水迹边缘这么近也算滴进去（不然刚生成的小血迹旁边会再冒一滩）
QJ.MPMZ.tl.ex_bloodPuddle.reach = 8;
// 水迹在这些区域会消失（spawnWaterPuddle 的 R），地图水面(8/88)也不留
QJ.MPMZ.tl.ex_bloodPuddle.noRegions = [5, 8, 88, 254, 250, 255];
// 水迹慢慢长大：QJ 的缩放时间线从现在的大小过渡到 to（只改显示，PixelFX 水面跟着缩放，不多录制）
QJ.MPMZ.tl.ex_bloodPuddle.grow = function (puddle, to) {
    const from = Math.round(puddle.scaleX * 1000) / 1000, frames = this.growFrames;
    puddle.changeAttribute('scale', `0|${from}~${frames}/${to}~999999|${to}`);
};
// 普通水迹掺了血：加入 bloodPuddle 组、换成血水的颜色；PixelFX 新颜色还没录好时，每10帧再试一次（换好后这条只做一次比较）
QJ.MPMZ.tl.ex_bloodPuddle.stain = function (puddle) {
    puddle.data.bloodPuddle = true;
    if (!puddle.data.groupName.includes('bloodPuddle')) {
        puddle.data.groupName.push('bloodPuddle');
        $gameMap.addMapBulletsNameQJ(puddle.index, puddle.data.groupName);
    }
    if (!QJ.MPMZ.tl.ex_puddleLook(puddle) && !puddle.data.bloodLookRetry) {
        puddle.data.bloodLookRetry = true;
        // addMoveData 不整理 moveF 条目，写满五项：[开始前等待, 计数, 函数, 参数, 两次之间再等的帧数]
        puddle.addMoveData("F", [10, 0, QJ.MPMZ.tl.ex_bloodPuddle.retryLook, [], 9]);
    }
};
QJ.MPMZ.tl.ex_bloodPuddle.retryLook = function () {
    QJ.MPMZ.tl.ex_puddleLook(this);
};
// 第一次出血时先把两种轮廓的血水面录好，掺血时能马上换色
QJ.MPMZ.tl.ex_bloodPuddle.prewarm = function () {
    if (this.prewarmed || !globalThis.ShiroinPixelFX?.prewarm) return;
    this.prewarmed = true;
    try {
        const {palette, look} = QJ.MPMZ.tl.ex_puddleColor(0, true);
        for (const seed of QJ.MPMZ.tl.ex_icePuddle.crustSeeds) ShiroinPixelFX.prewarm('puddle', {seed, palette, look});
    } catch (error) {
        console.warn('[出血] 血水迹预录失败', error);
    }
};
// 闪红：第一帧最红，frames 帧内按平方褪掉；结束时清掉混合色
QJ.MPMZ.tl.ex_bleedFlashStep = function (eventId, end = false) {
    const character = eventId === -1 ? $gamePlayer : $gameMap.event(eventId);
    const sprite = character && SceneManager._scene?._spriteset?.findTargetSprite?.(character);
    if (!sprite?.setBlendColor) return;
    // QJ 会在参数末尾追加一个对象，所以只认 end === true
    const k = end === true ? 0 : Math.max(0, 1 - this.time / QJ.MPMZ.tl.ex_bleedFlashStep.frames);
    sprite.setBlendColor([255, 36, 48, Math.round(96 * k * k)]);
};
QJ.MPMZ.tl.ex_bleedFlashStep.frames = 10;

QJ.MPMZ.tl.ex_enemyBleeding = function (damage, time) {
	
    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常") || this.drill_COET_hasTag("免疫出血")) {
        return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);
    }

    this.drill_COET_addTag("出血标记");
    const target = this._eventId;
	const stateName = `enemyBleeding${target}`;
    damage = damage ?? chahuiUtil.checkWeaponQuality("出血");
    time   = time   ?? 320 + Math.randomInt(160);

    // ---------------------------------------------------------------------
    // 重复叠加状态
    // ---------------------------------------------------------------------
    const groupList = $gameMap.getGroupBulletListQJ(stateName);
    if (groupList.length > 0) {
        const BID    = groupList[0];
        const bullet = $gameMap._mapBulletsQJ[BID];
        if (!bullet) return;

        bullet._extraDamage = (bullet._extraDamage || 0) + Math.max(1, Math.floor(damage / 2));
        const extraTime = Math.floor(time / 2);

        // 找到持续时间记录并累加
        for (const element of bullet.data.existData) {
            if (Array.isArray(element.t) && element.t[0] === "Time") {
                element.t[1] += extraTime;
                break;
            }
        }
        return;
    }

    const removeTagCode = `$gameMap.event(${target})?.drill_COET_removeTag('出血标记')`;
    const deadCode      = `!$gameMap.event(${target})`;
    const posX          = `$gameMap.event(${target})?.screenBoxXShowQJ()||0`;
    const posY          = `$gameMap.event(${target})?.screenBoxYShowQJ()||0`;

    // 有 PixelFX 时伤口画在敌人精灵上，状态子弹不再显示旧的出血贴图；没有时照旧（移动端旧贴图掉帧，不显示）
    const pixelFx    = !!globalThis.ShiroinPixelFX?.play && ShiroinPixelFX.room() >= 16;
    const isAndroidBuild = Utils.isMobileDevice && Utils.isMobileDevice();
    const IMG_NAME   = pixelFx || isAndroidBuild ? "null1" : "Bleeding[6,10,1]";
    const BLEND_MODE = pixelFx || isAndroidBuild ? 0       : 1;

    QJ.MPMZ.Shoot({
        groupName:       ["enemyBleeding", "bleeding", stateName],
        img:             IMG_NAME,
        position:        [["S", posX], ["S", posY]],
        initialRotation: ["S", 0],
        imgRotation:     ["F"],
        blendMode:       BLEND_MODE,
        scale:           0.4,
        moveType:        ["D", true],
        collisionBox:    ["C", 1],
        existData: [
            { t: ["S", deadCode, true], d: [0, 30] },
            { t: ["Time", time],        d: [0, 30], a: ["S", removeTagCode] },
        ],
		moveF: [
		    [29,29,QJ.MPMZ.tl.ex_enemyBleedingEffects, [damage, target]]
		]
    });
    if (pixelFx) QJ.MPMZ.tl.ex_bleedFxStart(target, stateName);

    QJ.MPMZ.tl.ex_effectFonts("xueyan", target);
};



QJ.MPMZ.tl.ex_enemyBleedingEffects = function(damage,eventId) {
	
	     let target = $gameMap.event(eventId);
	     if (!target)  return;			 
         // 每30帧检查；感电时每次扣血，否则隔一次扣血。
         this._bleedingFrames = (this._bleedingFrames || 0) + 30;
         const electrified = $gameMap.getGroupBulletListQJ(`enemyparalysis${eventId}`).some(id => {
             const bullet = $gameMap._mapBulletsQJ[id];
             return bullet && !bullet.dead;
         });
         if (this._bleedingFrames < (electrified ? 30 : 60)) return;
         this._bleedingFrames = 0;
         // 冻结时跳过本轮出血，解冻后不补算。
         const frozen = $gameMap.getGroupBulletListQJ(`enemyFreeze${eventId}`).some(id => {
             const bullet = $gameMap._mapBulletsQJ[id];
             return bullet && !bullet.dead;
         });
         if (frozen) return;
         let randomPitch = Math.randomInt(30) + 91;
         AudioManager.playSe({ name: "血がたれる1", volume: 90, pitch: randomPitch, pan: 0 });

	     //伤害结算
		 if (this._extraDamage) {
		 damage += this._extraDamage;
	     }		 
         // 炎上灼烧伤口：只降低本次出血伤害，不改动已叠加的出血量。
         const burning = $gameMap.getGroupBulletListQJ(`enemyBurn${eventId}`).some(id => {
             const bullet = $gameMap._mapBulletsQJ[id];
             return bullet && !bullet.dead;
         });
         if (burning) damage *= 0.1;
         QJ.MPMZ.tl.ex_bleedTick(eventId, damage);
         // 扣血走统一伤害结算入口 B：脱手伤害、不减防御（不足 1 点不算），物理红字
         QJ.MPMZ.tl.ex_damageEnemy.call(this, target, damage, {nonPlayerDamage: true, ignoreDefense: true});
};


// =========================================================================
// 中毒
// =========================================================================
QJ.MPMZ.tl.ex_enemyPoison = function (damage, time, extra = {}, args) {
    const actor = $gameParty.leader();
    // ---------------------------------------------------------------------
    // 触发毒伤
    // ---------------------------------------------------------------------
    if (extra.poisonEffect) {
	     const event = $gameMap.event(this.data.eid);
	     if (!event) return;
         const posX = this.inheritX();
         const posY = this.inheritY();
         if (QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['G',['"enemy"']],[],['C',2]).length === 0) return;
         let randomPitch = Math.randomInt(30) + 91;
         AudioManager.playSe({ name: "Poison", volume: 40, pitch: randomPitch, pan: 0 });        
	     //伤害结算
         let poisonDamage = extra.damage;
		 if (this._extraDamage) {
		     poisonDamage += this._extraDamage;
	     }
	     let extraDamage = poisonDamage * 0.1;
         if (actor.hasSkill(87)) {
             const skillLevel = actor.skillMasteryLevel(87);
             extraDamage += poisonDamage * 0.1 * (skillLevel / 100);
         }
         this._extraDamage = this._extraDamage || 0;         
         this._extraDamage += Math.floor(extraDamage);
         const arg = {target: event};
         QJ.MPMZ.tl.ex_toEnemyAttack.call(this, poisonDamage, {addedStatusType:0, nonPlayerDamage:true, magicAttack:true}, arg);
         return;
    }
    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);

    // 未指定时按玩家当前中毒附加率计算基础毒伤：40% → 4。
    damage = damage ?? actor.attackStatesRate(5) * 10;
    time   = time   ?? 480 + Math.randomInt(240);

    const target    = this._eventId;
    const stateName = `enemyPoison${target}`;

    // ---------------------------------------------------------------------
    // 重复叠加状态
    // ---------------------------------------------------------------------
    const groupList = $gameMap.getGroupBulletListQJ(stateName);
    if (groupList.length > 0) {
        const BID    = groupList[0];
        const bullet = $gameMap._mapBulletsQJ[BID];
        if (!bullet) return;
        
        if (actor.hasSkill(87)) {
            const skillLevel = actor.skillMasteryLevel(87);
            damage *= 1 + (skillLevel / 100);
        }
        bullet._extraDamage = (bullet._extraDamage || 0) + Math.max(1, Math.floor(damage / 4));
        const extraTime = Math.floor(time / 4);

        // 找到持续时间记录并累加
        for (const element of bullet.data.existData) {
            if (Array.isArray(element.t) && element.t[0] === "Time") {
                element.t[1] += extraTime;
                break;
            }
        }
        // 飘字
        QJ.MPMZ.tl.ex_effectFonts("zhongdu", target);        
        return;
    }

    // ---------------------------------------------------------------------
    // 首次附加状态
    // ---------------------------------------------------------------------
    const deadCode = `!$gameMap.event(${target}) || $gameSelfSwitches.value([$gameMap.mapId(), ${target}, 'D'])`;
    const posX     = `$gameMap.event(${target})?.screenBoxXShowQJ() || 0`;
    const posY     = `$gameMap.event(${target})?.screenBoxYShowQJ() || 0`;

    QJ.MPMZ.Shoot({
        groupName:       ["enemyPoison", "poison", stateName],
        img:             "poison[6,10,1]",
        position:        [["S", posX], ["S", posY]],
        initialRotation: ["S", 0],
        imgRotation:     ["F"],
        blendMode:       1,
        scale:           [0.4, 0.4],
        moveType:        ["D", true],
        collisionBox:    ["C", 1],
        eid: target,
        existData: [
            { t: ["S", deadCode, true],                               d: [0, 30] },
            { t: ["Time", time],                                      d: [0, 30] }
        ],
        moveF: [
            [60, 60, QJ.MPMZ.tl.ex_enemyPoison, [undefined, undefined, {poisonEffect:true, damage}]]
        ],
    });

    // 飘字
    QJ.MPMZ.tl.ex_effectFonts("zhongdu", target);
};

//冻结
QJ.MPMZ.tl.ex_enemyFreeze = function (time, args) {
    // ==================== 前置校验 ====================
    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);
 
    // ==================== 播放冻结音效 ====================
    AudioManager.playSe({
        name: "凍りつく時の効果音「キーーーン」",
        volume: 30,
        pitch: 90+Math.randomInt(20),
        pan: 0
    });
 
    // ==================== 参数初始化 ====================
    const freezeTime = time || (180 + Math.randomInt(180));
    const ratio = Math.random() * 3;
    const baseDamage = Math.round(chahuiUtil.getVarianceDamage(4) * (1 + ratio));   // 碎裂伤害不吃剑术修行
    const masteryBonus = $gameParty.leader().skillMasteryLevel(65) * 2;
    const weaponDamage = baseDamage + masteryBonus * baseDamage;
    // 碎裂时无视多少物理防御（%）：args.defPenetration 可为这次冰冻单独指定，冻住时写进冰冻弹幕；
    // 没指定就不写，碎裂时用默认值 QJ.MPMZ.tl.ex_FreezeBreak.defPenetration
    const breakOptions = typeof args?.defPenetration === 'number' ? {defPenetration: args.defPenetration} : {};
 
    const target = this._eventId;
    const stateName = `enemyFreeze${target}`;
    const deadCode = `!$gameMap.event(${target})`;
    const posX = `$gameMap.event(${target})?.screenBoxXShowQJ() || 0`;
    const posY = `$gameMap.event(${target})?.screenBoxYShowQJ() || 0`;
 
    // ==================== 计算缩放比例 ====================
    const calcScale = () => {
        const body = this._boxBodyQJ;
        if (body.type === 0) return body.r / 30;
        if (body.type === 1) return (body.w + body.h) / 96;
        return 1;
    };
    const Iscale = calcScale();
 
    // ==================== 已存在冰冻状态:叠加时间 ====================
    // 刚被打碎、正在消失的冰冻弹幕不算:同一刀打碎又冻住时应重新结冰,而不是叠加到消失中的冰上
    const existingBullets = $gameMap.getGroupBulletListQJ(stateName).filter(i => !$gameMap.bulletQJ(i)?.dead);
 
    if (existingBullets.length > 0) {
        // 50% 概率忽略本次叠加
        if (Math.random() > 0.5) return;
 
        const index = existingBullets[0];
        const bullet = $gameMap.bulletQJ(index);
 
        // BOSS 抗性更高,叠加时间衰减更多
        const stackedTime = this.drill_COET_hasTag("BOSS")
            ? Math.floor(freezeTime / 20)
            : Math.floor(freezeTime / 10);
 
        // 查找并延长 Time 类型的存在条件
        const timeData = bullet.data.existData.find(
            el => el.t && Array.isArray(el.t) && el.t[0] === "Time"
        );
        if (timeData) timeData.t[1] += stackedTime;
 
        this._IsDisabledCounter += stackedTime;

        // PixelFX:提前破冰的时刻跟着推迟;若已放出(最后几帧内再次冻结),重新结冰并重新约好
        const early = bullet.data.moveF?.find(m => m._qjRuntimeMoveF === QJ.MPMZ.tl.ex_freezeFxEarlyBreak);
        if (early) {
            if (early[1] === -2) {
                QJ.MPMZ.tl.ex_freezeFxStart(target, stateName, bullet.index);
                early[0] = Math.max(0, (timeData ? timeData.t[1] : 0) - bullet.time - QJ.MPMZ.tl.ex_freezeFxThaw);
                early[1] = -1;
            } else early[0] += stackedTime;
        }
 
        // 发射叠加层冰晶特效
        /*
        QJ.MPMZ.Shoot({
            groupName: ['enemyFreeze', 'freeze', stateName],
            //img: "Ice[8,6]",
            img: ['A', 178],
            position: [['S', posX], ['S', posY]],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            blendMode: 0,
            opacity: 0.4,
            scale: Iscale,
            anchor: [0.45, 0.65],
            moveType: ['D', true],
            collisionBox: ['C', 1],
            existData: [
                { t: ['BE', index] }
            ],
        });
        */
    }
    // ==================== 首次施加冰冻 ====================
    else {
        this._IsDisabledCounter += freezeTime;
        // 冰冻外观:启用 Shiroin_PixelFxWorkerMZ 时由 PixelFX Freeze 演出(见 ex_freezeFxStart),弹幕本身不带图像
        const usePixelFx = QJ.MPMZ.tl.ex_freezeFxReady();
 
        const freezeBullet = QJ.MPMZ.Shoot({
            groupName: ['enemyFreeze', 'freeze', stateName],
            img: usePixelFx ? '' : ['A', 178],
            position: [['S', posX], ['S', posY]],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            blendMode: 0,
            opacity: 0.8,
            scale: Iscale,
            anchor: [0.45, 0.65],
            moveType: ['D', true],
            //z: "MF_UG",
            z: 6,
            collisionBox: ['R', 115, 165],
            // PixelFX:冰冻自然结束前提前放出破冰演出,冰在敌人恢复行动的那一刻正好融尽
            moveF: usePixelFx ? [[Math.max(0, freezeTime - QJ.MPMZ.tl.ex_freezeFxThaw), -1, QJ.MPMZ.tl.ex_freezeFxEarlyBreak]] : [],
            existData: [
                { t: ['S', deadCode, true], d: [0, 30] },
                { t: ['Time', freezeTime], a: ['F', QJ.MPMZ.tl.ex_FreezeBreak, [this]] },
                {
                    t: ['B', ['playerBullet', 'playerSkill']],
                    a: ['F', QJ.MPMZ.tl.ex_FreezeBreak, [this, weaponDamage, breakOptions]],
                    c: ['S', 'this.time > 30 && Math.random() > 0.8']
                },
                {
                    t: ['B', ['paralysis']],
                    a: [],
                    p: [-1, false, true, QJ.MPMZ.tl.ex_iceElectricReaction]
                },
            ],
        });
        // PixelFX 没能启动就换回原冰冻动画
        if (usePixelFx && freezeBullet && !QJ.MPMZ.tl.ex_freezeFxStart(target, stateName, freezeBullet.index)) freezeBullet.changeAttribute('img', ['A', 178]);
    }
 
    // ==================== 效果字演出 ====================
    QJ.MPMZ.tl.ex_effectFonts("bingjie", this._eventId);
};

// PixelFX 冰冻外观(Shiroin_PixelFxWorkerMZ):挂在敌人行走图上,按冻住那一刻的帧沿轮廓结冰(15 帧封冰),
// 冰块保持到冰冻弹幕组 stateName 全部消失(到时、被打碎、解除异常、敌人消失都算),随即碎裂解冻。
// 冰冻期间事件 update 被跳过,行走图停在同一帧,正好对得上冰层。
QJ.MPMZ.tl.ex_freezeFxReady = function() {
    return !!globalThis.ShiroinPixelFX && SceneManager._scene instanceof Scene_Map;
};
// 每颗冰冻弹幕各自一段演出(ID 带弹幕序号):刚碎的冰壳与紧接着的新冰冻可以同时播放,互不打断
QJ.MPMZ.tl.ex_freezeFxId = (stateName, index) => `${stateName}#${index}`;
QJ.MPMZ.tl.ex_freezeFxStart = function(eventId, stateName, index) {
    try {
        ShiroinPixelFX.play(QJ.MPMZ.tl.ex_freezeFxId(stateName, index), 'freeze', {eventId, onCharacter: true, hold: true, holdWhile: stateName});
        return true;
    } catch (e) {
        console.warn('[ex_enemyFreeze] PixelFX', e);
        return false;
    }
};

// PixelFX 碎裂段:放出后第 1 帧就炸开,约 12 帧后冰从身上融尽
QJ.MPMZ.tl.ex_freezeFxThaw = 12;
// 冰冻弹幕的 moveF:放出 PixelFX 破冰演出。冰冻弹幕本身照常走到时间结束
QJ.MPMZ.tl.ex_freezeFxEarlyBreak = function() {
    const stateName = this.data.groupName.find(g => /^enemyFreeze\d+$/.test(g));
    if (stateName) globalThis.ShiroinPixelFX?.release(QJ.MPMZ.tl.ex_freezeFxId(stateName, this.index));
};

// options.defPenetration：冻住时为这次冰冻指定的无视物理防御比例；没指定（含旧存档里的冰冻弹幕，
// 第三个参数是 QJ 追加的参数对象）就用默认值
QJ.MPMZ.tl.ex_FreezeBreak = function(target,damage,options) {
     //结算剩余时间
	  let totalTime;
      for (var i = 0; i < this.data.existData.length; i++) {
      var element = this.data.existData[i];
      if (element.t && Array.isArray(element.t) && element.t[0] === "Time") {
         totalTime = element.t[1];  
         break;  
          }
      }	
	if (this.time < totalTime) {
	 let remaining = totalTime - this.time;
	 // PixelFX:被打碎时冰立即炸开,敌人等冰从身上融尽(约 12 帧)再恢复行动;
	 // 已提前放出(最后 12 帧内)则冰正好在原定结束时融尽,照原定时间恢复
	 const early = this.data.moveF?.find(m => m._qjRuntimeMoveF === QJ.MPMZ.tl.ex_freezeFxEarlyBreak);
	 if (early && globalThis.ShiroinPixelFX?.bullet(QJ.MPMZ.tl.ex_freezeFxId(`enemyFreeze${target._eventId}`, this.index))) {
	     remaining -= early[1] === -2 ? remaining : Math.min(remaining, QJ.MPMZ.tl.ex_freezeFxThaw);
	 }
	 target._IsDisabledCounter -= remaining;
	}
	//破冰音效
     var se = { name: "氷系魔法を発動した効果音", volume: 55, pitch: 90+Math.randomInt(20), pan: 0 };
     AudioManager.playSe(se);	

    // PixelFX 冰冻:碎裂由它的 out 段演出,不再放破冰动画 179
    const freezeFx = QJ.MPMZ.tl.ex_freezeFxId(`enemyFreeze${target._eventId}`, this.index);
    if (globalThis.ShiroinPixelFX?.bullet(freezeFx)) ShiroinPixelFX.release(freezeFx);
    else {
    let posX = this.inheritX();
    let posY = this.inheritY();
	var magicScale = this.scaleX;
	
    QJ.MPMZ.Shoot({
        //img:'IceBreak[8,4]',
        img: ['A', 179],
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        scale:magicScale,
        moveType:['S',0],
        imgRotation:['F'],
        anchor:[0.5,0.5],
		opacity:0.8,
        //z: "MF_UG",
        z: 6,
        existData:[	
		   //{t:['Time',31]},
           {t:['AE']}
        ],
        collisionBox:['C',1],
    });
    }
	// 破冰伤害（冻住时就按玩家伤害算好，自然到时碎裂不扣血）：走统一伤害结算入口 B，
	// 脱手伤害、减物理防御（无视其中 defPenetration%），碎冰专用的 4 号浅蓝字
	if (typeof damage === 'number') {
		const defPenetration = typeof options?.defPenetration === 'number' ? options.defPenetration : QJ.MPMZ.tl.ex_FreezeBreak.defPenetration;
		QJ.MPMZ.tl.ex_damageEnemy.call(this, target, damage,
			{nonPlayerDamage: true, defPenetration, damageNumber: {index: 4, oy: -96}});
	}
};
// 冰结碎裂默认无视的物理防御（%，0~100）
QJ.MPMZ.tl.ex_FreezeBreak.defPenetration = 50;

// 炎上
QJ.MPMZ.tl.ex_enemyBurn = function(damage, time, args) {
    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);

    var target = this._eventId;

    // 未指定时按玩家当前炎上附加率计算基础火伤：40% → 4。
    damage = damage ?? $gameParty.leader().attackStatesRate(8) * 10;

    // 计算燃烧时间
    if (!time) {
        time = 240 + Math.randomInt(120);
    }

    let stateName = 'enemyBurn' + target;

    let posX      = `$gameMap.event(${target})?.screenBoxXShowQJ()||0`;
    let posY      = `$gameMap.event(${target})?.screenBoxYShowQJ()||0`;

		  let length;
             if (this._boxBodyQJ.type === 1) {
            length = Math.floor((this._boxBodyQJ.w + this._boxBodyQJ.h) / 2);
              } else {
            length = this._boxBodyQJ.r * 2;
              }		 
		  let Iscale = length / 60;

    QJ.MPMZ.Shoot({
        groupName: ['fire','enemyBurn', 'burn', stateName],
        img: "burn[6,10,1]",
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        blendMode: 1,
        scale: Iscale,
        anchor: [0.5, 0.5],
        moveType: ['D', true],
        collisionBox: ['C', 55],
        existData: [
            { t: ['Time', time], a: ['F', QJ.MPMZ.tl.ex_enemyBurnEndEffect, [stateName]], d: [0, 30] },
            { t: ['B', ['freeze']], a: ['F', QJ.MPMZ.tl.ex_enemyBurnEndEffect, [stateName]], d: [0, 30] },
            { t: ['R', QJ.MPMZ.tl.ex_waterRegionIds.slice()], a: ['F', QJ.MPMZ.tl.ex_enemyBurnEndEffect, [stateName]], d: [0, 30] },
            { t: ['B', 'water'], a: ['F', QJ.MPMZ.tl.ex_enemyBurnEndEffect, [stateName]], d: [0, 30] },
			{ t:['G',['"enemy"','"object"'] ], a:['F',QJ.MPMZ.tl.ex_burningEffect,[damage]], p:[-1,true,true], c:['T',15,15,true] },
			{ t:['P'], a:['F',QJ.MPMZ.tl.ex_burningEffect,[damage]], p:[-1,true,true], c:['T',15,15,true] },
        ],
    });

    QJ.MPMZ.tl.ex_effectFonts("yanshang", target);
};

// 只在该敌人的最后一层炎上结束时播放熄灭音效。
QJ.MPMZ.tl.ex_enemyBurnEndEffect = function(stateName) {
    // 结束动作执行时当前弹幕尚未标记 dead；已进入淡出的其他层也不再算燃烧。
    const stillBurning = $gameMap.getGroupBulletListQJ(stateName).some(id => {
        const bullet = $gameMap._mapBulletsQJ[id];
        return bullet && bullet !== this && !bullet.dead;
    });
    if (!stillBurning) this.playAnimation(181);
};


// 打雷
QJ.MPMZ.tl.ex_enemyparalysis = function(time = 120, args) {
    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);

    var targetId = this._eventId;
    var stateName = 'enemyparalysis' + targetId;
    var list = $gameMap.getGroupBulletListQJ(stateName);
    const stopCondition = `this._IsDisabledCounter <= 0 || !$gameMap.getGroupBulletListQJ('${stateName}').some(id => {
        const bullet = $gameMap.bulletQJ(id);
        return bullet && !bullet.dead;
    })`;

    if (list.length > 0) {
        // 目标已存在感电状态，延长时间
		this._IsDisabledCounter += Math.round(time/2);
        let BID = list[0];
        let bullet = $gameMap._mapBulletsQJ[BID];
        if (!bullet) return;

        for (let element of bullet.data.existData) {
            if (element.t && Array.isArray(element.t) && element.t[0] === "Time") {
				let old      = element.t[1];
				let max      = bullet.time + 360;
                    old     += Math.round(time/2);
				element.t[1] = Math.min(old, max);
                break;
            }
        }
    } else {
        // 目标未感电，生成新的感电特效
		this._IsDisabledCounter += time;
        let Tcode = `($gameMap.event(${targetId}) && $gameMap.event(${targetId})._IsDisabledCounter>0)`;


        let posX = `if($gameMap.event(${targetId})){
                        $gameMap.event(${targetId}).screenBoxXShowQJ();
                    } else {
                        $gameMap.displayX();
                    }`;

        let posY = `if($gameMap.event(${targetId})){
                        $gameMap.event(${targetId}).screenBoxYShowQJ();
                    } else {
                        $gameMap.displayX();
                    }`;

		  let length;
             if (this._boxBodyQJ.type === 1) {
                length = Math.floor((this._boxBodyQJ.w + this._boxBodyQJ.h) / 2);
              } else {
                length = this._boxBodyQJ.r * 2;
              }		 
		  let Iscale = length / 75;

        QJ.MPMZ.Shoot({
            groupName: ['enemyparalysis', 'paralysis', stateName],
			trembleStopCondition: stopCondition,
			img: "paralysis[6,10,1]",
            //img: "paralysis[6,10,1]",
            position: [['S', posX], ['S', posY]],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            blendMode: 1,
            extra: targetId,
            scale: Iscale,
            moveType: ['D', true],
            collisionBox: ['C', 72],
            existData: [
                { t: ['Time', time], d: [0, 30] },
                { t: ['S', Tcode, false], d: [0, 30] },
                { t: ['P'], a: ['S', `let probability = 100000 * $gameParty.leader().stateRate(7);
				                      if (probability >= Math.randomInt(100000)) {
				                      QJ.MPMZ.tl.ex_playerElectrified(1)}`], p: [-1, false, true], c: ['T', 20, 60, true] },
                { c: ['S', 'this.time>5'], t: ['R', QJ.MPMZ.tl.ex_waterRegionIds.slice()], a: ['F', QJ.MPMZ.tl.ex_conductiveEffectOnWater, [{}]], p: [-1, false, true] },
                // 站在水球、水迹里的感电敌人同样向相连的水面放电
                { c: ['S', 'this.time>5'], t: ['B', 'water'], a: ['F', QJ.MPMZ.tl.ex_conductiveEffectOnWater, [{}]], p: [-1, false, true] }
            ],
        });
    }

    // 先结算本次持续时间，再启动震动；所有结束路径（含直接删弹）都由感电自身的条件收尾。
    Fuku_Plugins.EventTremble.start(targetId, 1, 1, Math.ceil(this._IsDisabledCounter / (Math.PI * 2)), stopCondition);

    // 麻痹音效
    var seNames = "バチバチ（感電したような音）";
    var se = { name: seNames, volume: 80, pitch: 100, pan: 0 };
    AudioManager.playSe(se);

    // 触发感电效果字体
    QJ.MPMZ.tl.ex_effectFonts("dalei", targetId);
};

// 眩晕
QJ.MPMZ.tl.ex_enemyDizzy = function(time = 90, args) {
    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);

    var targetId = this._eventId;
    var stateName = 'enemyDizzy' + targetId;
    var list = $gameMap.getGroupBulletListQJ(stateName);

    this._IsDisabledCounter += time;

    if (list.length > 0) {
        // 目标已存在眩晕状态，延长时间
        let BID = list[0];
        let bullet = $gameMap._mapBulletsQJ[BID];
        if (!bullet) return;

        for (let element of bullet.data.existData) {
            if (element.t && Array.isArray(element.t) && element.t[0] === "Time") {
                element.t[1] += time;
                break;
            }
        }
    } else {
        // 目标未眩晕，生成新的眩晕演出
        let Tcode = `($gameMap.event(${targetId}) && $gameMap.event(${targetId})._IsDisabledCounter>0)`;

        let posX = `if($gameMap.event(${targetId})){
                        $gameMap.event(${targetId}).screenBoxXShowQJ();
                    } else {
                        $gameMap.displayX();
                    }`;

        let posY = `if($gameMap.event(${targetId})){
                        $gameMap.event(${targetId}).screenBoxYShowQJ();
                    } else {
                        $gameMap.displayX();
                    }`;

        QJ.MPMZ.Shoot({
            groupName: ['enemyparalysis', 'paralysis', stateName],
			img: "dizzy[5,3,4]",
            //img: "paralysis[6,10,1]",
            position: [['S', posX], ['S', posY]],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            blendMode: 0,
            extra: targetId,
            scale: 0.5,
			anchor:[0.5,1],
            moveType: ['D', true],
            collisionBox: ['C', 72],
            existData: [
                { t: ['Time', time], d: [0, 30] },
            ],
        });
    }
    // 眩晕音效
    var seNames = "ヒヨコが頭の上を回る";
    var se = { name: seNames, volume: 50, pitch: 100, pan: 0 };
    AudioManager.playSe(se);
};

// 致盲(17 号,2026-11-29):敌人把握不准玩家在哪。每只敌人自己一个"以为玩家在这"的幻影坐标(事件上的 _enemyBlind),
// 各自按随机间隔重抽:trueChance 的几率这一轮看对(跟着真实位置),其余是重抽那一刻玩家周围 offset 格内的随机一点(之后不跟着玩家动)。
// 读它的地方:YEP_EventChasePlayer 的追击/警戒/逃跑/视野(chaseTarget)、QJ.MPMZ.Shoot 里致盲敌人自己打出的 ['P'] 瞄准与落点
// (ex_enemyBlindAim)、本文件里直接读玩家坐标的招式(ex_enemyBlindShift / ex_enemyAimPoint)。稻草人诱饵(decoyObject)照旧优先。
// 由 DP.applyStatus 的指定异常调用(addedStatusType 17,addedStatusDamage = 游戏分钟),也可以直接 ex_enemyBlind.call(敌人事件, 分钟)。
// 持续 = 分钟 × framesPerMinute 帧(深渊不戴怀表时 1 游戏分钟),再中刷新成两者里长的那个,不叠加。
// 计时靠一颗不显示的状态子弹(enemyBlind<事件号> 组);头顶一小团黑雾是 TRP 粒子 darkness_blind_c(复用玩家致盲的烟团),结束时停止发射、自然散掉。
QJ.MPMZ.tl.ex_enemyBlindFx = {
    framesPerMinute: 186,
    reroll: [70, 110],     // 每隔多少帧重抽一次(每只敌人、每一轮各自随机)
    offset: [2, 4],        // 猜错时离重抽那一刻的玩家多少格
    trueChance: 0.2,       // 这一轮看对的几率
    preset: 'darkness_blind_c',
    headY: -14             // 黑雾中心在判定框中心往上多少像素(粒子挂在事件脚底,脚本按每只敌人的判定框换算)
};
QJ.MPMZ.tl.ex_enemyBlind = function(minutes = 2, args) {
    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);
    const fx = QJ.MPMZ.tl.ex_enemyBlindFx, eid = this._eventId, stateName = 'enemyBlind' + eid;
    const frames = Math.max(1, Math.round((Number(minutes) || 2) * fx.framesPerMinute));
    const bullet = $gameMap.getGroupBulletListQJ(stateName).map(id => $gameMap._mapBulletsQJ[id]).find(b => b && !b.dead);
    QJ.MPMZ.tl.ex_effectFonts("mangmu", eid);   // 效果字「盲目」(再中刷新时间也弹)
    if (bullet) {
        // 已经致盲:剩下的时间不够这次的就补到这次的长度
        const timer = bullet.data.existData.find(el => el.t && Array.isArray(el.t) && el.t[0] === 'Time');
        if (timer) timer.t[1] = Math.max(timer.t[1], bullet.time + frames);
        return;
    }
    this._enemyBlind = {next: 0};
    QJ.MPMZ.tl.ex_enemyBlindReroll(this);
    QJ.MPMZ.Shoot({
        groupName: ['enemyBlind', stateName],
        img: 'null1', opacity: 0,
        position: [['S', 0], ['S', 0]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', 1],
        existData: [{t: ['Time', frames], d: [0, 0]}],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_enemyBlindTick, [eid]]],
        deadF: [[QJ.MPMZ.tl.ex_enemyBlindEnd, [eid]]]
    });
    QJ.MPMZ.tl.ex_enemyBlindFog(this);
    AudioManager.playSe({name: 'Darkness3', volume: 30, pitch: 120, pan: 0});
};
// 头顶黑雾:TRP 粒子挂在事件上(event:ID 的发射点在脚底),pos 调到判定框中心往上 headY;停掉见 ex_enemyBlindEnd
QJ.MPMZ.tl.ex_enemyBlindFog = function(event) {
    const particle = $gameScreen._particle, id = 'enemyBlind-' + event._eventId;
    if (!particle) return;
    const fx = QJ.MPMZ.tl.ex_enemyBlindFx;
    particle.particleSet(0, id, 'event:' + event._eventId, fx.preset, 'above');
    particle.particleUpdate([id, 'pos', 0, Math.round(event.screenBoxYShowQJ() - event.screenY()) + fx.headY]);
};
// 状态子弹结束(到时、事件没了):停掉黑雾(事件已删掉也按编号停),清掉幻影坐标
QJ.MPMZ.tl.ex_enemyBlindEnd = function(eid) {
    $gameScreen._particle?.particleClear('enemyBlind-' + eid, false);
    const event = $gameMap.event(eid);
    if (event) event._enemyBlind = null;
};
// 状态子弹每帧:记下"还在致盲"(seen),到点重抽幻影坐标;事件没了就收掉
QJ.MPMZ.tl.ex_enemyBlindTick = function(eid) {
    const event = $gameMap.event(eid);
    if (!event || event._erased) return this.setDead({t: ['Time', 0], d: [0, 0]});
    const blind = event._enemyBlind || (event._enemyBlind = {next: 0});
    blind.seen = Graphics.frameCount;
    if (--blind.next <= 0) QJ.MPMZ.tl.ex_enemyBlindReroll(event);
};
QJ.MPMZ.tl.ex_enemyBlindReroll = function(event) {
    const fx = QJ.MPMZ.tl.ex_enemyBlindFx, blind = event._enemyBlind;
    blind.next = fx.reroll[0] + Math.randomInt(fx.reroll[1] - fx.reroll[0] + 1);
    blind.seen = Graphics.frameCount;
    blind.track = Math.random() < fx.trueChance;
    if (blind.track) return;
    const a = Math.random() * Math.PI * 2, d = fx.offset[0] + Math.random() * (fx.offset[1] - fx.offset[0]);
    blind.x = Math.max(0, Math.min($gameMap.width() - 1, $gamePlayer._realX + Math.cos(a) * d));
    blind.y = Math.max(0, Math.min($gameMap.height() - 1, $gamePlayer._realY + Math.sin(a) * d));
};
// 这只敌人以为的玩家位置相对真实位置的偏移(像素,{dx, dy});没致盲返回 null。
// 状态子弹两帧没更新(被清掉、换图)就当已经恢复,事件上残留的 _enemyBlind 不起作用
QJ.MPMZ.tl.ex_enemyBlindShift = function(event) {
    const blind = event && event._enemyBlind;
    if (!blind || !(Graphics.frameCount - blind.seen <= 2)) return null;
    if (blind.track) return {dx: 0, dy: 0};
    const tw = $gameMap.tileWidth();
    return {dx: (blind.x - $gamePlayer._realX) * tw, dy: (blind.y - $gamePlayer._realY) * tw};
};
// 这只敌人以为的玩家中心(屏幕坐标,同 $gamePlayer.screenShootXQJ/YQJ,即 QJ 的 ['P'])
QJ.MPMZ.tl.ex_enemyAimPoint = function(event) {
    const s = QJ.MPMZ.tl.ex_enemyBlindShift(event);
    return {x: $gamePlayer.screenShootXQJ() + (s ? s.dx : 0), y: $gamePlayer.screenShootYQJ() + (s ? s.dy : 0)};
};
// QJ.MPMZ.Shoot 开头调用(QJ-MapProjectileMZ.js):致盲敌人在自己的事件指令里打出的子弹,
// 朝玩家的初始角度 ['P', 加角] → 朝它以为的玩家位置;落在玩家处的位置 ['P', 加值] → 它以为的位置(跟随型 moveType D 不换,那是挂在玩家身上的)
QJ.MPMZ.tl.ex_enemyBlindAim = function(data, interpreter) {
    const eid = interpreter && interpreter.eventId ? interpreter.eventId() : 0;
    if (!(eid > 0)) return;
    const event = $gameMap.event(eid), s = QJ.MPMZ.tl.ex_enemyBlindShift(event);
    if (!s || (!s.dx && !s.dy)) return;
    const px = $gamePlayer.screenShootXQJ() + s.dx, py = $gamePlayer.screenShootYQJ() + s.dy;
    const rot = data.initialRotation;
    if (Array.isArray(rot) && rot[0] === 'P') data.initialRotation = ['PO', [['S', px], ['S', py]], rot[1] || 0];
    const pos = data.position, follow = Array.isArray(data.moveType) && data.moveType[0] === 'D';
    if (Array.isArray(pos) && pos.length === 2 && !follow) {
        if (Array.isArray(pos[0]) && pos[0][0] === 'P') pos[0] = ['S', px, pos[0][1] || 0];
        if (Array.isArray(pos[1]) && pos[1][0] === 'P') pos[1] = ['S', py, pos[1][1] || 0];
    }
};

//饱腹感
QJ.MPMZ.tl.ex_enemyFullness = function(extraData = {}, args) {
  if (!this || !(this instanceof Game_Event)) return;
  if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);

  this._fullness = this._fullness || 0;
  let value = 0;
  if (extraData.value) value += extraData.value;
  // --- 吃东西音效 ---
  const sePool = ["リンゴをかじる", "お菓子を食べる1", "お菓子を食べる2"];
  const seName = sePool[Math.floor(Math.random() * sePool.length)];
  const se = {
    name: seName,
    volume: 90,
    pitch: Math.randomInt(80) + 41,
    pan: 0,
  };
  AudioManager.playSe(se);

  const eid = this._eventId;

  // --- 根据武器属性累积饱腹度 ---
  const leader = $gameParty.leader();
  const weapon = leader && leader.equips ? leader.equips()[0] : null;
  if (weapon?.params)  value += weapon.params[1] || 0;

  this._fullness += value;
  const stateName = `enemyFullness${eid}`;
  const list = $gameMap.getGroupBulletListQJ(stateName) || [];
  if (list.length > 0) return;

  const posX = `($gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxXShowQJ() : $gameMap.displayX())`;
  const posY = `($gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxYShowQJ() - 48 : $gameMap.displayY())`;
  const deadCode = `!$gameMap.event(${eid})`;

  QJ.MPMZ.Shoot({
    groupName: ['enemyFullness', 'fullness', stateName],
    img: "fullness_1",
    position: [['S', posX], ['S', posY]],
    initialRotation: ['S', 0],
    imgRotation: ['S', 0],
    moveType: ['D', true],
    anchor: [0.5, 0.5],
    collisionBox: ['C', 1],
    extra: eid,
    existData: [
      { t: ['S', deadCode, true] },
    ],
    moveF: [
      [5, 15, QJ.MPMZ.tl.ex_enemyFullnessUpdate],
    ],
    timeline: [
      ['B', 0, 120, [0.9, 60]],
    ],
  });
};

QJ.MPMZ.tl.ex_enemyFullnessUpdate = function() {
  const targetId = this.data.extra;
  const ev = $gameMap.event(targetId);
  if (!ev) return;

  const fullness = ev._fullness || 0;
  // 吃撑了就爆炸
  if (fullness > 1000) {
    QJ.MPMZ.tl.ex_enemyFullnessExplode.call(this, ev);
    this.setDead();
    return;
  }

  let newImg = null;
  if (fullness > 950) newImg = "fullness_5";
  else if (fullness > 700) newImg = "fullness_4";
  else if (fullness > 450) newImg = "fullness_3";
  else if (fullness > 200) newImg = "fullness_2";
  else if (fullness > 50) newImg = "fullness_1";
  else if (fullness <= 0) {
    this.setDead();
    return;
  }

  if (newImg) this.changeAttribute("img", newImg);
  // 每次更新消耗饱腹度
  ev._fullness = fullness - 10;
};

QJ.MPMZ.tl.ex_enemyFullnessExplode = function(ev) {

  if (!ev) return;
  let targetId = ev._eventId;
  const posX = this.inheritX();
  const posY = this.inheritY() + 48;
  const realDamage = 99999999;

  // 爆炸音效
  AudioManager.playSe({
    name: "ゲップ音02(ミドル)",
    volume: 90,
    pitch: Math.randomInt(40) + 81,
    pan: 0,
  });

  // 爆炸演出
  QJ.MPMZ.Shoot({
    groupName: ['Bomb'],
    img: 'MGC_W2_Explosion_V4_Lv1[5,10,2]',
    position: [['S', posX], ['S', posY]],
    scale: 1,
    initialRotation: ['S', 0],
    imgRotation: ['F'],
    opacity: 1,
    hue: 0,
    moveType: ['S', 0],
    blendMode: 1,
    existData: [
      { t: ['Time', 98] },
    ],
  });

  // 伤害结算
  const key = [$gameMap.mapId(), targetId, 'HP'];
  const enemyHP = $gameSelfVariables.value(key) || 0;

  SimpleMapDamageQJ.put(2, targetId, realDamage, 0, -72);
  $gameSelfVariables.setValue(key, enemyHP - realDamage);

  // 死亡判断
  const afterHP = $gameSelfVariables.value(key) || 0;
  if (afterHP <= 0) {
    $gameSelfSwitches.setValue([$gameMap.mapId(), targetId, 'D'], true);
  }
};
//=============================================================================
//敌用技能
//=============================================================================

//=============================================================================
//水球魔法的 PixelFX（水怪的水球魔法和潮汐之诗的水爆弹共用）
//=============================================================================
// 蓄力时水滴和水线盘旋汇聚成球，74 帧正好接上循环。飞行时水球被惯性甩变形：球头压扁、身后拖出水舌，按飞行方向每 15 度一份录制，
// 这样变形跟方向走，光还是一直从左上来。破裂是单独一颗视觉子弹，比判定子弹播得久，水珠落地时水迹正好浮现。
// 判定、伤害、时机都不变，起不来时退回旧贴图。scale 只影响画面。
// turn 是水球转向的跟手程度：弹道拐弯时水是慢慢甩过去的，所以变形的方向每帧只追上这么多。
QJ.MPMZ.tl.ex_waterOrbFx = {orb: {seed: 2}, burst: {seed: 5}, scale: 1, step: 15, turn: 0.14};
// aim 是大致要飞的方向（QJ 的角度），从它开始向两边录，起飞时最可能用到的方向最先录好
QJ.MPMZ.tl.ex_waterOrbFx.prewarm = function(aim = 90) {
    try {
        const pixelFx = globalThis.ShiroinPixelFX;
        pixelFx?.prewarm?.('water-orb', this.orb);
        pixelFx?.prewarm?.('water-orb-burst', this.burst);
        const first = this.snap(aim), count = 360 / this.step;
        for (let i = 0; i < count; i++) {
            const side = i % 2 ? (i + 1) / 2 : -i / 2;
            pixelFx?.prewarm?.('water-orb-fly', {...this.orb, direction: first + side * this.step});
        }
    } catch (error) {
        console.warn('[水球] Water orb 预录失败', error);
    }
};
QJ.MPMZ.tl.ex_waterOrbFx.snap = function(angle) {
    return Math.round(angle / this.step) * this.step;
};

// 蓄力子弹，make 返回一份新的 Shoot 参数（不含 img）。rate 是登场动画的倍速，子弹的时长由调用方配套。
// 旧贴图的 'auto' 判定框是一帧的大小；没有贴图就没有帧，要写明，否则斩断和格挡判不到它。
QJ.MPMZ.tl.ex_waterOrbCharge = function(make, aim, rate = 1) {
    const fx = QJ.MPMZ.tl.ex_waterOrbFx, pixelFx = globalThis.ShiroinPixelFX;
    if (pixelFx?.shoot) {
        try {
            const params = make();
            if (params.collisionBox[0] === 'auto') params.collisionBox = ['R', 96, 64];
            // 到时立刻消失，由飞行的水球接上
            params.existData = params.existData.map(data => ({...data, d: [0, 0]}));
            const bullet = pixelFx.shoot('water-orb', {...fx.orb, scale: fx.scale, hold: true, stream: true, rate}, params);
            if (bullet) {
                fx.prewarm(aim ?? bullet.rotationMove);
                return bullet;
            }
        } catch (error) {
            console.warn('[水球] Water orb 启动失败', error);
        }
    }
    return QJ.MPMZ.Shoot({...make(), img: 'waterMineStartUp[5,3,6]'});
};

// 飞行子弹，make 同上
QJ.MPMZ.tl.ex_waterOrbFlight = function(make) {
    const fx = QJ.MPMZ.tl.ex_waterOrbFx, pixelFx = globalThis.ShiroinPixelFX;
    if (pixelFx?.shoot) {
        try {
            const params = make();
            // 特效自己画朝向，子弹图像不转。碰到东西立刻消失，由破裂接上
            params.existData = params.existData.map(data => ({...data, d: [0, 0]}));
            params.moveF = [...(params.moveF || []), [1, 0, QJ.MPMZ.tl.ex_waterOrbInertia]];
            const bullet = pixelFx.shoot('water-orb-fly', {...fx.orb, scale: fx.scale, hold: true, stream: true}, params);
            if (bullet) {
                // 方向要等子弹算出来，第一帧画之前换上
                bullet._orbHeading = bullet.rotationMove;
                bullet._orbShown = fx.snap(bullet.rotationMove);
                pixelFx.set(bullet, {direction: bullet._orbShown});
                return bullet;
            }
        } catch (error) {
            console.warn('[水球] Water orb 启动失败', error);
        }
    }
    return QJ.MPMZ.Shoot({...make(), img: 'waterMine[4,2,4]'});
};

// 弹道拐弯（追踪、被弹回）时水不会立刻跟上，变形的方向慢慢甩过去，换一档就换一份录制
QJ.MPMZ.tl.ex_waterOrbInertia = function() {
    const fx = QJ.MPMZ.tl.ex_waterOrbFx;
    const gap = ((this.rotationMove - this._orbHeading + 540) % 360) - 180;
    this._orbHeading = (this._orbHeading + gap * fx.turn + 360) % 360;
    const shown = fx.snap(this._orbHeading);
    if (shown !== this._orbShown && globalThis.ShiroinPixelFX?.swap?.(this, 'water-orb-fly', {direction: shown})) {
        this._orbShown = shown;
    }
};

//水球魔法启动
QJ.MPMZ.tl.ex_enemy_waterMineStartUp = function(EID,enemyId) {

	let posX = $gameMap.event(EID).screenShootXQJ();
    let posY = $gameMap.event(EID).screenShootYQJ();

     var seNames = "Water5";
     var randomPitch = Math.randomInt(30) + 91;
     var se = { name: seNames, volume: 50, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	

    QJ.MPMZ.tl.ex_waterOrbCharge(() => ({
        position:[['S',posX],['S',posY]],
		anchor:[0.5,0.5],
        initialRotation:['S',0],
        moveType:['S',0],
		imgRotation:['F'],
		collisionBox:['auto'],
		scale:[1,1],
		extra:enemyId,
		z:'W',
        existData:[
            {t:['Time',74]},	
        ],
        groupName:['enemyBullet'],
		deadJS:["if(this.time>70){QJ.MPMZ.tl.ex_enemy_waterMine.call(this)}"]
    }), (aim => QJ.calculateAngleByTwoPointAngle(posX,posY,aim.x,aim.y))(QJ.MPMZ.tl.ex_enemyAimPoint($gameMap.event(EID))));   // 致盲时朝它以为的位置

}

//水球魔法
QJ.MPMZ.tl.ex_enemy_waterMine = function() {

	let enemyId = this.data.extra;
	let Damage = $dataEnemies[23].params[4];
    let posX = this.inheritX();
    let posY = this.inheritY();

     var seNames = "Water4";
     var randomPitch = Math.randomInt(30) + 91;
     var se = { name: seNames, volume: 50, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	

    QJ.MPMZ.tl.ex_waterOrbFlight(() => ({
        position:[['S',posX],['S',posY]],
        initialRotation:['P'],
        moveType:['S',6],
		z:'W',
		damage:Damage,
		anchor:[0.5,0.5],
		imgRotation:['S',0],
		collisionBox:['C',10],
		scale:[1,1],
        existData:[
		    {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[Damage,2]],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()'],},
			{t:['Time',210]},
			{t:['R',[254,255]],c:['S','this.time > 10']},	
            {t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[Damage,{ magicAttack:true, noHitEffect: true, noDurLoss: true, specifyAddedStatus:true}]],c:['S','this._countered']},
            {t:['B','cancelEnemyBullet'],d:[0,10]}
        ],
		deadJS:["QJ.MPMZ.tl.ex_enemy_waterMineBreak.call(this)"],
        groupName:['enemyBullet'],
    }));
};

//水球魔法破裂
QJ.MPMZ.tl.ex_enemy_waterMineBreak = function() {

    let posX  = this.inheritX();
    let posY  = this.inheritY();
	let scale = this.scaleX; 

    // 破裂的画面比判定子弹播得久，所以分开：这颗判定子弹照旧 29 帧后留下水迹，画面由单独一颗视觉子弹播完
    const fx = QJ.MPMZ.tl.ex_waterOrbFx, pixelFx = globalThis.ShiroinPixelFX;
    let played = false;
    if (pixelFx?.shoot) {
        try {
            played = !!pixelFx.shoot('water-orb-burst', {...fx.burst, scale: fx.scale, flip: Math.randomInt(2) === 0, stream: true, removeOnEnd: true}, {
                position:[['S',posX],['S',posY]],
                initialRotation:['S',0],
                imgRotation:['S',0],
                moveType:['S',0],
                anchor:[0.5,0.5],
                collisionBox:['C',1],
                groupName:[],
                existData:[],
                scale:scale,
                z:'W',
            });
        } catch (error) {
            console.warn('[水球] Water orb burst 启动失败', error);
        }
    }

    QJ.MPMZ.Shoot({
        img:played ? '' : "waterMineBreak[5,3,2]",
        position:[['S',posX],['S',posY]],
        initialRotation:['P'],
        moveType:['S',0],
		z:'W',
		anchor:[0.5,0.5],
		imgRotation:['S',0],
		collisionBox:played ? ['R',96,64] : ['auto'],
		scale:scale,
        existData:[
			{t:['Time',29], a:['F', QJ.MPMZ.tl.spawnWaterPuddle]}
        ],
        groupName:['enemyBullet'],
    });

};

//水法术启动
QJ.MPMZ.tl.ex_enemy_waterMagicStartUp = function(EID) {
	
	const aim = QJ.MPMZ.tl.ex_enemyAimPoint($gameMap.event(EID));   // 致盲时落在它以为的位置
	let posX = aim.x;
    let posY = aim.y + 10;
    QJ.MPMZ.Shoot({
        img:"Water StartUp 1 SpriteSheet[1,11,5]",
        position:[['S',posX],['S',posY]],
		anchor:[0.5,0.3],
        initialRotation:['S',0],
        moveType:['S',0],
		imgRotation:['F'],
		collisionBox:['auto'],
		scale:[1,1],
		extra:EID,
		z:'E',
        existData:[
            {t:['Time',54]},
			{t:['R',[0,5]]},	
        ],
        groupName:['enemyBullet'],
		deadJS:["if(this.time>50){QJ.MPMZ.tl.ex_enemy_waterSpike.call(this)}"]
    });

};

//水突袭
QJ.MPMZ.tl.ex_enemy_waterSpike = function() {

	let enemyId = this.data.extra;
	let Damage = $dataEnemies[23].params[4] * 2;
    let posX = this.inheritX();
    let posY = this.inheritY();

     var seNames = "Water" + (Math.randomInt(2) + 1);
     var randomPitch = Math.randomInt(30) + 91;
     var se = { name: seNames, volume: 50, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	
	
	if (Math.random() > 0.5) {
    QJ.MPMZ.Shoot({
        img:"Water Spike 01 - SpriteSheet[5,4,3]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        moveType:['S',0],
		z:'W',
		anchor:[0.5,0.92],
		imgRotation:['F'],
		collisionBox:['R',12,8],
		scale:[1,1],
        existData:[
            {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[Damage,2]],c:['S','this.time > 15 && this.time < 30'],p:[-1,false,true]},
			{t:['Time',58]}
        ],
		moveJS:[[5,10,'QJ.MPMZ.tl.ex_enemy_generalMagicZadjustment.call(this)']],
        groupName:['enemyBullet'],
    });
	} else {
    QJ.MPMZ.Shoot({
        img:"Water Splash 01 - Spritesheet[5,4,3]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        moveType:['S',0],
		z:'W',
		anchor:[0.5,0.88],
		imgRotation:['F'],
		collisionBox:['R',12,8],
		scale:[1,1],
        existData:[
            {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[Damage,2]],c:['S','this.time > 5 && this.time < 18'],p:[-1,false,true]},
			{t:['Time',58]}
        ],
		moveJS:[[5,10,'QJ.MPMZ.tl.ex_enemy_generalMagicZadjustment.call(this)']],
        groupName:['enemyBullet'],
    });		
	}

};

//通用魔法Z轴适配
QJ.MPMZ.tl.ex_enemy_generalMagicZadjustment = function() {
	
     let posY = this.inheritY();
	 let playerY = $gamePlayer.screenShootYQJ() + 10;
	 
	 if (playerY < posY) {
		 this.changeAttribute("z","W");
	  } else {
		 this.changeAttribute("z","E"); 
	  }


}

//兔子洞
QJ.MPMZ.tl.ex_enemy_rabbitHoleFadeIn = function() {
	
let EID = this._eventId;	
let posX = this.screenShootXQJ();
let posY = this.screenShootYQJ() - 35;
    QJ.MPMZ.Shoot({
        img:"pipofm-groundeffect05[5,4,4]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        scale:0.66,
		moveType:['S',0],
        existData:[	
          {t:['Time',75]},
        ],
		moveF:[
		  [74,999,QJ.MPMZ.tl.ex_enemy_rabbitHole,[EID]]
		],
        z:"E"
    });

};

QJ.MPMZ.tl.ex_enemy_rabbitHole = function(EID) {
	
let posX = this.inheritX();	
let posY = this.inheritY();	
let deadCode = "!$gameMap.event(" + EID +")";
let Bname = 'rabbitHole' + EID;
    QJ.MPMZ.Shoot({
        img:"pipofm-groundeffect05",
		groupName: [Bname],
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        scale:0.66,
		moveType:['S',0],
        existData:[	
          {t:['S',deadCode,true]}
        ],
        z:"E",
		deadF:[[QJ.MPMZ.tl.ex_enemy_rabbitHoleFadeOut]]
    });	
};

QJ.MPMZ.tl.ex_enemy_rabbitHoleFadeOut = function() {
	
	let posX = this.inheritX();	
    let posY = this.inheritY();	
	    QJ.MPMZ.Shoot({
        img:"pipofm-groundeffect05_alt[5,4,4]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        scale:0.66,
		moveType:['S',0],
        existData:[	
          {t:['Time',75]},
        ],
        z:"E"
    });
};

//女仆兔专用
QJ.MPMZ.tl.ex_enemy_carrotThrow = function () {
  if (!this) return;

  let values            = [1, 2, 3, 4];
  let weights           = [60, 10, 20, 10];
  let weaponDamage      = $dataEnemies[20].params[2];
  let posX              = 0;
  let posY              = 0;
  let initialRotation   = ['P'];
  let addedStatusType   = 0;
  let addedStatusChance = 0;

  if (this instanceof Game_Event) {
    let enemyId = $gameSelfVariables.value([$gameMap.mapId(), this._eventId, 'enemyId']);
    posX = this.screenBoxXShowQJ();
    posY = this.screenBoxYShowQJ() + 4;
  }

  if (this instanceof Game_QJBulletMZ) {
    weaponDamage    = $dataEnemies[115].params[2];
    posX            = this.inheritX();
    posY            = this.inheritY();
    initialRotation = ['S', this.inheritRotation()];
	weights         = [86, 2, 10, 2];
  }
  // 选择胡萝卜类型
  let totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let random      = Math.random() * totalWeight;
  let carrot      = 1;
  for (let i = 0; i < values.length; i++) {
    if (random < weights[i]) {
      carrot = values[i];
      break;
    }
    random -= weights[i];
  }
  
	switch (carrot) {
       case 2:
          addedStatusType   = 9;
          addedStatusChance = 9000;
          break;	
       case 3:
          addedStatusType   = 5;
          addedStatusChance = 9000;		 
          break;		 
	}  
  
  let enemyWeapon = 'weapon/enemy_weapon28_' + carrot;
  // 投掷音效
  let seNames = ["風切り音（誇張のない音。素早く）", "剣・棒状の風切り音1 ヒュン！"];
  let randomSeName = seNames[Math.floor(Math.random() * seNames.length)];
  AudioManager.playSe({ name: randomSeName, volume: 60, pitch: Math.randomInt(40) + 81, pan: 0 });
  
  let carrotBullet = QJ.MPMZ.Shoot({
    img: enemyWeapon,
    position:        [['S', posX], ['S', posY]],
    initialRotation: initialRotation,
    moveType:        ['S', '0|10~60/6~999999|6'],
    imgRotation:     ['F'],
    collisionBox:    ['auto'],
    scale:           1,
	damage:          weaponDamage,
    existData: [
      { t: ['Time', 240] },
      { t: ['R', [255]], a: ['F', QJ.MPMZ.tl.ex_enemy_carrotThrowEffect, [weaponDamage, carrot]], c: ['S', 'this.time > 10'] },
      { t: ['P'],              a: ['F', QJ.MPMZ.tl.ex_enemy_carrotThrowEffect, [weaponDamage, carrot]], c: ['S', 'this.time > 5'] },
      {
        t: ['G', '"enemy"'],
        a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, {
          counteredBullet:      true,
          noHitEffect:          true,
          noDurLoss:            true,
          specifyAddedStatus:   true,
          addedStatusType:      addedStatusType,
          addedStatusChance:    addedStatusChance
        }]],
        c: ['S', 'this._countered']
      },
      { t: ['B', 'cancelEnemyBullet'], d: [0, 10] }
    ],
    groupName: ['enemyBullet']
  });

  if (carrot === 4) {
    if (!Utils.isMobileDevice()) {
      carrotBullet.changeAttribute('tone', ['10|0~20/255~10/0', 0, 0, 0]);
    }
    carrotBullet.addExistData({
      t: ['G', ['"enemy"', '"object"']],
      a: ['F', QJ.MPMZ.tl.ex_enemy_carrotThrowEffect, [0, 4]],
      c: ['S', 'this.time > 10']
    });
  }
};


QJ.MPMZ.tl.ex_enemy_carrotThrowEffect = function(weaponDamage,effectType,args) {
	
  if ( effectType && effectType === 4 ) {
     var se = { name: 'Explosion2', volume: 90, pitch: 100, pan: 0 };
     AudioManager.playSe(se);	
     let posX = this.inheritX();	
     let posY = this.inheritY();	
	  QJ.MPMZ.Shoot({
		groupName: ['JackBomb', 'fire'], // 火焰爆炸算火元素（fire 组）
        // 胡萝卜爆炸独立结算，玩家弹反也不继承玩家被动。
        nonPlayerDamage: true,
        img:'MGC_W2_Explosion_V4_Lv1[5,10,2]',
        position:[['S',posX],['S',posY]],
		scale:[1,1],
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:1,
        moveType:['S',0],
        blendMode:1,
		collisionBox:['C',45],
        existData:[	
		{t:['Time',98]},
		{t:['P'],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[1]],p:[-1,true,true],c:['S','this.time > 16 && this.time < 40']},
		{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[1]],p:[-1,true,true],c:['S','this.time > 16 && this.time < 40']},
        ],       
    });
	return;
  }

     var se = { name: 'Blow3', volume: 70, pitch: 100, pan: 0 };
     AudioManager.playSe(se);

     let posX = this.inheritX();	
     let posY = this.inheritY();
   QJ.MPMZ.Shoot({
   img:'animehit[5,4]',
   initialRotation:['S',Math.randomInt(360)],
   position:[['S',posX],['S',posY]],
   scale:[1,1],
   moveType:['S',0],
   existData:[
   {t:['Time',19]},],		
     });
  
  if (args.target && args.target instanceof Game_Player) {

	  QJ.MPMZ.tl.ex_playerDamageCheck(weaponDamage);
	  
	  if ( effectType ) {
        switch(effectType) {	 
	    case 2:	
		  QJ.MPMZ.tl.ex_playerFreeze(5);
		  break;
        case 3:	
		  QJ.MPMZ.tl.ex_playerPoison(4,4);
		  break;
		}
	  }
  }

};


//敌标准投掷武器
QJ.MPMZ.tl.ex_enemy_weaponThrow = function( effect1 = undefined, effect2 = undefined ) {
	
  if (!this) return;
  var EID = $gameSelfVariables.get(this, 'enemyId');
  var enemyLevel = $gameSelfVariables.get(this, 'enemyLevel');
  var user = $gameMap.event(this._eventId);
  if (!user) return;
  var enemyWeapon = 'weapon/enemy_weapon' + EID;
    // 防范旧存档自变量赋值错误时，试图读取不存在的图片
	let chips = "enemy_weapon" + EID + ".rpgmvp";	
    
	if (!Utils.isMobileDevice()) { 
    if ( !QJ.MPMZ.tl.checkPictureExists(['img', 'projectiles', 'weapon'], chips) ) return;
    }
	
  var weaponDamage = $dataEnemies[Number(EID)].params[2];   
  weaponDamage = Math.floor(weaponDamage * ((100 + enemyLevel) / 100));
  if (effect2) effect2 *= 100;

	var xx = $gamePlayer.x;
    var	yy = $gamePlayer.y;
	if (user.decoyObject) {	
		xx = user.decoyObject.x;
		yy = user.decoyObject.y;
	} else {
		const blind = QJ.MPMZ.tl.ex_enemyBlindShift(user);   // 致盲时朝它以为的位置扔
		if (blind) { xx += blind.dx / $gameMap.tileWidth(); yy += blind.dy / $gameMap.tileWidth(); }
	}
    const deg = QJ.calculateAngleByTwoPointAngle(user.x, user.y, xx, yy);
	
    QJ.MPMZ.Shoot({
        img:enemyWeapon,
        position:[['E',0],['E',0]],
        initialRotation:['S',deg],
        moveType:['S',6],
		extra:0,
		imgRotation:['R',12,true],
		collisionBox:['auto'],
		damage: weaponDamage,
		scale:0.75,
        existData:[
            {t:['Time',360]},
			{t:['R',[255]],c:['S','this.time > 10']},	
            //{t:['P'],a:['C',151,[weaponDamage,effect1,effect2]],c:['S','$gameParty.leader()._damageableCount > 0']},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[weaponDamage,1,effect1,effect2]],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
			{t:['G','"enemy"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[weaponDamage,{ counteredBullet:true, noHitEffect: true, noDurLoss: true, specifyAddedStatus:true, addedStatusType:effect1, addedStatusChance:effect2}]],c:['S','this._countered']},
            {t:['B','cancelEnemyBullet'],d:[0,10]}
        ],
        groupName:['enemyBullet']
    });
	
};

//敌标准挥砍武器
QJ.MPMZ.tl.enemy_meleeAttack = function(EID) {
	var enemyWeapon = 'weapon/enemy_weapon' + EID;
	var rotation = -135;
	var angle = 15;
	var scaleXY = [-0.75,0.75];
	var Anchor = [1,1];

    QJ.MPMZ.Shoot({
        img:enemyWeapon,
		groupName:['enemyWeapon'],
        position:[['E',0],['E',0]],
        initialRotation:['ED',0,rotation],
        scale:scaleXY,//动态缩放
        moveType:['D',false],
        imgRotation:['R',angle,true],//剑的旋转，速度是动态的
        anchor:Anchor,
        existData:[
            {t:['Time',10],d:[0,6]}           
        ],
        z:"E",collisionBox:['C',1],
    });
};

QJ.MPMZ.tl.enemy_meleeAttackTrail = function(EID) {

    var weaponDamage = $dataEnemies[Number(EID)].params[2];   
	var rotation = -90;
	var angle = 15;
	var scaleXY = [-0.75,0.75];

    QJ.MPMZ.Shoot({
        img:'null1',
		groupName:['enemyWeapon'],
        position:[['E',0],['E',0]],
        initialRotation:['ED',0,rotation],
        scale:scaleXY,//动态缩放
        moveType:['D',false],
		opacity:0,
        imgRotation:['R',angle,true],//剑的旋转，速度是动态的
        anchor:[0.5,0.95],
        existData:[
            {t:['Time',10]},
            //{t:['P'],a:['C',151,[weaponDamage,0,0,0]],p:[-1,false,true],c:['S','$gameParty.leader()._damageableCount > 0']},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[weaponDamage,1]],p:[-1,false,true],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
        ],
        z:"E",collisionBox:['R',8,50],
        judgeAccuracyRotation:5,//判定精度，防止挥剑速度太快导致无法攻击到敌人
    });
};

//敌咆哮
QJ.MPMZ.tl.enemy_roar = function() {
   let eid  = this._eventId;
   let posX = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxXShowQJ():0`;
   let posY = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxYShowQJ():0`;
   let code = `let chance = 0.9;
               chance *= $gameParty.leader().stateRate(11);
			   if (chance > Math.random()) {
                  QJ.MPMZ.tl.ex_playerParalysis(1);
			   }`;
   QJ.MPMZ.Shoot({
     position:[['S',posX],['S',posY]],
     initialRotation:['S',0],
	 imgRotation:['F'],
     moveType:['D',true],
	 collisionBox:['C',100],
	 skillUser: eid,
     existData:[ 
	    {t:['Time',25]},
		{t:['P'],a:['S',code],p:[-1,false,true], c:['T',0,15,true]}, 
		{t:['G','"enemy"'], a:['F',QJ.MPMZ.tl.ex_checkAddedStatus,[11, 9000, undefined]], p:[-1,false,true], c:['T',0,15,true]}
	 ],
   });	
};


// 让敌人原地不动若干帧，事件里蓄力、施法时调用，再次调用会改成新的时长。
// 事件里写 _chaseSpeed = 0 停不住：_chaseSpeed 只在进入追击状态那一刻读一次，出招时已经在追击中。
// 用计时子弹解除，不靠事件脚本：敌人被击飞换页时事件脚本会中断，靠脚本解除就永远定住了。
QJ.MPMZ.tl.ex_enemyHoldMove = function(EID, frames) {
    const enemy = $gameMap.event(EID);
    if (!enemy) return;
    if (!enemy.hasSpeedFactor('castHold')) enemy.addSpeedFactor('castHold', 0);
    // 后一次调用作废前一次的计时
    const token = enemy._castHoldToken = (enemy._castHoldToken || 0) + 1;
    QJ.MPMZ.Shoot({
        img: 'null1',
        opacity: 0,
        position: [['P'], ['P']],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        collisionBox: ['C', 1],
        existData: [{t: ['Time', frames], a: ['F', QJ.MPMZ.tl.ex_enemyReleaseMove, [EID, token]]}]
    });
};
QJ.MPMZ.tl.ex_enemyReleaseMove = function(EID, token) {
    const enemy = $gameMap.event(EID);
    if (enemy && enemy._castHoldToken === token) enemy.removeSpeedFactor('castHold', true);
};

// 恶魔猫的黑洞炮。吸力是每帧叠加在目标身上的位移，和目标自身的移动相加，不做“够快就放行”的判断：
// 玩家朝外跑的速度超过当前位置的吸力，就能一点点挣脱。登场动画期间没有吸力，等它飞出吸力范围才开始吸，恶魔猫不会被卷进去。
QJ.MPMZ.tl.ex_darkDevourerFx = {
    hole: {seed: 7},
    blast: {seed: 4},
    holeScale: 1.7,        // 画面缩放，外缘收缩环约等于吸力范围
    blastScale: 1.6,
    speed: 5,              // 飞行速度(像素/帧)
    lifetime: 600,         // 飞行上限，到时同样爆炸
    entryFrames: 48,       // 登场时长(和 devourer-hole 的 in 段一致)，48×5=240 超过吸力半径
    windupFrames: 65,      // 事件里蓄力等待的帧数
    recoverFrames: 60,     // 喷射后原地不动的帧数：黑洞炮飞远之后再动，否则会追着玩家走进吸力范围
    reach: 190,            // 吸力半径
    edgePull: 4.4,         // 吸力范围边缘的吸力(像素/帧)。作为参照，移速属性 1.9 时玩家走路 2.8、奔跑 8.6、奔跑中闪步 19.5
    corePull: 23,          // 中心的吸力：实测横向挣脱要约 20 像素/帧，奔跑和常规闪步都不够。向后跑借黑洞的飞行速度容易些，向前跑等于跟着黑洞飞，要更快
    carryRadius: 60,       // 这个半径内的目标会被黑洞带着走，越靠中心带得越实
    fudouLimit: 40,        // 不动值高于它的敌人不受吸引
    blastDamage: 70,
    blastRadius: 56,
    sound: {name: 'Thunder7', volume: 80}
};
QJ.MPMZ.tl.ex_darkDevourerFx.prewarm = function() {
    try {
        globalThis.ShiroinPixelFX?.prewarm?.('devourer-hole', this.hole);
        globalThis.ShiroinPixelFX?.prewarm?.('devourer-burst', this.blast);
    } catch (error) {
        console.warn('[黑洞炮] PixelFX 预录失败', error);
    }
};

// 恶魔猫蓄力时站住：事件蓄力开始时调用，默认站到喷射后，喷射时再改成剩余时长
QJ.MPMZ.tl.ex_darkDevourerHold = function(EID, frames) {
    const fx = QJ.MPMZ.tl.ex_darkDevourerFx;
    QJ.MPMZ.tl.ex_enemyHoldMove(EID, frames ?? fx.windupFrames + fx.recoverFrames);
};

// 黑洞炮射击
QJ.MPMZ.tl.ex_darkDevourerShoot = function(EID) {
    const caster = $gameMap.event(EID);
    if (!caster) return;
    const fx = QJ.MPMZ.tl.ex_darkDevourerFx, pixelFx = globalThis.ShiroinPixelFX;
    QJ.MPMZ.tl.ex_darkDevourerHold(EID, fx.recoverFrames);
    const explode = () => ['F', QJ.MPMZ.tl.ex_darkDevourerExplode];
    const pull = () => ['F', QJ.MPMZ.tl.ex_darkDevourerPull];
    // QJ 会就地改写传入的数组，所以用函数每次新建
    const hole = () => ({
        groupName: ['darkDevourer'],    // 只是给灯光插件认的标签（Shiroin_GpuLighting 分组发光表）
        position: [['S', caster.screenShootXQJ()], ['S', caster.screenShootYQJ()]],
        initialRotation: ['P'],
        imgRotation: ['S', 0],
        moveType: ['S', fx.speed],
        collisionBox: ['C', 40],
        existData: [
            {t: ['Time', fx.lifetime], a: explode(), d: [0, 0]},
            {t: ['NP'], a: explode(), cb: ['C', 5], d: [0, 0]},
            // 吞掉碰到的玩家子弹
            {t: ['B', ['playerBullet']], a: [], p: [-1, true, true, QJ.MPMZ.tl.ex_collisionDarkDevourerBullet], c: ['T', 0, 1, true]},
            // 吸力每帧结算：['T', 1, 1, true] 其实是隔一帧
            {t: ['G', ['"enemy"', '"object"']], a: pull(), p: [-1, false, true], c: ['T', 0, 0, true], cb: ['C', fx.reach]},
            {t: ['P'], a: pull(), p: [-1, false, true], c: ['T', 0, 0, true], cb: ['C', fx.reach]}
        ]
    });
    fx.prewarm();
    let bullet = null;
    if (pixelFx?.shoot) {
        try {
            bullet = pixelFx.shoot('devourer-hole', {...fx.hole, scale: fx.holeScale, hold: true, stream: true}, {...hole(), z: "E"});
        } catch (error) {
            console.warn('[黑洞炮] Devourer hole 启动失败', error);
        }
    }
    if (!bullet) QJ.MPMZ.Shoot({...hole(), img: "Darkness3[4,4]", scale: `0|0.1~${fx.entryFrames}/1.2~999|1.2`, opacity: 0.75});
};

// 黑洞炮的吸力：离中心越近越强，中心附近还会被黑洞带着走
QJ.MPMZ.tl.ex_darkDevourerPull = function(args) {
    const fx = QJ.MPMZ.tl.ex_darkDevourerFx, target = args?.target;
    if (this.time < fx.entryFrames) return;
    if (target instanceof Game_Event) {
        if (target._erased || $gameSelfVariables.value([$gameMap.mapId(), target.eventId(), 'fudou']) > fx.fudouLimit) return;
    } else if (target instanceof Game_Player) {
        // 强控期间不被吸。无敌不算：闪步自带无敌帧，算上就能白嫖挣脱
        if ($gameParty.leader().isStateAffected(69)) return;
    } else return;

    const dx = this.inheritX() - target.screenBoxXShowQJ(), dy = this.inheritY() - target.screenBoxYShowQJ();
    const distance = Math.hypot(dx, dy);
    if (!distance) return;
    const near = Math.max(0, 1 - distance / fx.reach);
    const pull = Math.min(distance, fx.edgePull + (fx.corePull - fx.edgePull) * near * near);
    // 黑洞自己在飞：中心附近的目标和它一起走，否则抓住的东西会被自己甩掉
    const carry = fx.speed * Math.max(0, 1 - distance / fx.carryRadius);
    const angle = this.rotationMove * Math.PI / 180;
    const moveX = (dx / distance) * pull + Math.sin(angle) * carry;
    const moveY = (dy / distance) * pull - Math.cos(angle) * carry;
    const move = Math.hypot(moveX, moveY);
    if (!move) return;
    // 只改坐标(带碰撞)，不动目标的朝向和步数，也不打断它自己的移动
    const degree = ((Math.atan2(moveX, -moveY) * 180 / Math.PI) + 360) % 360;
    target.mover().createDotMoveProcess().dotMoveByDeg(new DotMoveSystem.Degree(degree), move / $gameMap.tileWidth());
};

// 黑洞炮爆炸：撞到障碍或飞到头。画面比判定长，单独挂在一颗无判定子弹上
QJ.MPMZ.tl.ex_darkDevourerExplode = function() {
    const fx = QJ.MPMZ.tl.ex_darkDevourerFx, pixelFx = globalThis.ShiroinPixelFX;
    const posX = this.inheritX(), posY = this.inheritY();
    AudioManager.playSe({...fx.sound, pitch: Math.randomInt(60) + 70, pan: 0});

    let played = false;
    if (pixelFx?.shoot) {
        try {
            played = !!pixelFx.shoot('devourer-burst', {...fx.blast, scale: fx.blastScale, flip: Math.randomInt(2) === 0, removeOnEnd: true, stream: true}, {
                position: [['S', posX], ['S', posY]],
                initialRotation: ['S', 0],
                imgRotation: ['F'],
                moveType: ['S', 0],
                anchor: [0.5, 0.5],
                z: "W",
                existData: [{t: ['Time', 150], d: [0, 0]}]
            });
        } catch (error) {
            console.warn('[黑洞炮] Devourer burst 启动失败', error);
        }
    }
    QJ.MPMZ.Shoot({
        groupName: ['darkDevourerBurst'],    // 只是给灯光插件认的标签（Shiroin_GpuLighting 分组发光表）
        img: played ? 'null1' : ['A', 193],
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        opacity: 0.85,
        anchor: [0.5, 0.5],
        moveType: ['S', 0],
        collisionBox: ['C', fx.blastRadius],
        existData: [
            {t: ['Time', 39]},
            {t: ['P'], a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [fx.blastDamage, 1]], p: [-1, false, true]},
            {t: ['G', ['"enemy"', '"object"']], a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [fx.blastDamage, {nonPlayerDamage: true, magicAttack: true, noHitEffect: true, noDurLoss: true, specifyAddedStatus: true}]], p: [-1, false, true]}
        ],
        z: "MF_UG"
    });
};

// 碰到就消灭子弹：黑洞炮和大恶魔领域共用
QJ.MPMZ.tl.ex_collisionDarkDevourerBullet = function(target) {
    if (this.time < 20 || !(target instanceof Game_QJBulletMZ)) return;
    target.setDead({t: ['Time', 0], a: ['S', 'this._destroyed = true'], d: [1, 15, 0.1]});
};

// 旧存档里飞行中的黑洞炮还引用这两个名字
QJ.MPMZ.tl.ex_darkDevourerBullet = function(target) {
    QJ.MPMZ.tl.ex_darkDevourerPull.call(this, {target});
};
QJ.MPMZ.tl.ex_exitDarkDevourerBullet = function() {};

// 「不可名状的M³」(1 号图 23 号模板,敌人 64,动作序列 69)的远程触手:触手插进地里把影子注入地底 →
// 玩家脚下冒出影子池,一圈触手抽向中心(PixelFX m3-tendrils 下层 + m3-tendrils-front 上层,同种子同一帧)。
// 由 ex_m3Attack(下面的选招)在玩家 90~250 像素时调用,返回整套动作的帧数。
// 整套节奏由一颗控制子弹逐帧推进,时停期间不计数(QJ 子弹不受 LiuYue_TheWorld 冻结,PixelFX 和事件会被冻住)。
QJ.MPMZ.tl.ex_m3TendrilsFx = {
    seeds: [3, 7, 11],     // 每个种子两层各一份录制,触手站位和动作各不相同;手机只用前两个,省内存
    damage: 50,            // 抽中伤害(魔法):damage ~ damage + damageRange 随机,出判定子弹那一刻抽
    damageRange: 40,
    damageType: 2,         // 1 物理 / 2 魔法
    blind: {stateId: 17, chance: 75, minutes: 2},   // 抽中时 chance% 几率致盲(再乘玩家对 17 号的抗性),持续 minutes 游戏分钟
    hitRadius: 26,         // 判定圆半径(以玩家被锁定时的判定中心为圆心):池子半宽 34,站进中间那圈才算被抽中
    plungeFrames: 25,      // 插地动作扎进地里那一帧(6+6+10+3):这一刻玩家脚下开始冒影子
    castFrames: 37,        // 插地动作总长,之后切到注入循环(攻击第 6~9 帧)
    hitFrames: 63,         // 冒影子后多久抽中(m3-tendrils 的 HIT 1.05 秒)
    sinkFrames: 138,       // 冒影子后多久触手开始沉回(SHUT 2.3 秒):这时 M³ 拔出触手
    pullFrames: 21,        // 拔出动作总长,播完回到全标签播放
    lifetime: 200          // 特效子弹的寿命(m3-tendrils 3.2 秒 = 192 帧)
};
// 自发光:M³ 本体是黑的,有黑幕的地图上几乎看不见 → 一圈非常微弱的紫黑色光,只是让玩家察觉到附近有它
//   本体:模板第 1 页登记(ex_m3Glow,setEventGlow 跟着事件走、登场时 fadeIn 帧内渐亮),死亡页开头 fadeOut 帧内淡掉(和融化、渗入地下同步)
//   触手陷阱:光挂在影子池那颗 PixelFX 子弹上,fadeAt 帧(影子池开始收拢)起 fadeFrames 帧内淡掉
//   都用平铺光型(不聚光、没有白色光心和灯下光斑);没有黑幕的地图不登记(GPU 灯光在那种地图本来也不画)
QJ.MPMZ.tl.ex_m3GlowFx = {
    color: '#6b4a9e',
    // 用户嫌第一版(本体 96/0.28、陷阱 72/0.3)太弱,提亮;第二版(110/80)亮度可以但范围大,半径缩到 2/3
    body: {radius: 73, gain: 0.5, offsetY: -23, fadeIn: 150, fadeOut: 140},   // offsetY:光心从"脚底往上半格"挪到身体中心
    trap: {radius: 53, gain: 0.55, offsetY: -12, fadeIn: 18, fadeAt: 138, fadeFrames: 54}
};
QJ.MPMZ.tl.ex_m3GlowLighting = function() {
    const L = window.ShiroinGpuLighting;
    return L && L.isMapDark?.() ? L : null;
};
QJ.MPMZ.tl.ex_m3GlowOpts = function(o) {
    return {radius: o.radius, color: QJ.MPMZ.tl.ex_m3GlowFx.color, gain: o.gain, flicker: false, core: 0,
        offsetY: o.offsetY, fadeIn: o.fadeIn, falloff: 1, height: 0, shine: 0};
};
QJ.MPMZ.tl.ex_m3Glow = function(EID) {
    QJ.MPMZ.tl.ex_m3GlowLighting()?.setEventGlow?.(EID, QJ.MPMZ.tl.ex_m3GlowOpts(QJ.MPMZ.tl.ex_m3GlowFx.body));
};
QJ.MPMZ.tl.ex_m3GlowFadeOut = function(EID) {
    window.ShiroinGpuLighting?.fadeEventGlow?.(EID, QJ.MPMZ.tl.ex_m3GlowFx.body.fadeOut);
};
QJ.MPMZ.tl.ex_m3TrapGlow = function(bullet) {
    if (bullet) QJ.MPMZ.tl.ex_m3GlowLighting()?.setBulletGlow?.(bullet, QJ.MPMZ.tl.ex_m3GlowOpts(QJ.MPMZ.tl.ex_m3GlowFx.trap));
};
// 子弹 moveF:fadeBulletGlow 只在第一次调用时开始淡出,之后每帧再调也不会重来
QJ.MPMZ.tl.ex_m3GlowFadeBullet = function(frames) {
    window.ShiroinGpuLighting?.fadeBulletGlow?.(this, frames);
};
QJ.MPMZ.tl.ex_m3TendrilsFx.seedList = function() {
    return this.seeds.slice(0, Utils.isMobileDevice() ? 2 : this.seeds.length);
};
QJ.MPMZ.tl.ex_m3TendrilsFx.prewarm = function() {
    try {
        for (const seed of this.seedList()) for (const effect of ['m3-tendrils', 'm3-tendrils-front']) globalThis.ShiroinPixelFX?.prewarm?.(effect, {seed});
    } catch (error) {
        console.warn('[M³ 触手] PixelFX 预录失败', error);
    }
};
QJ.MPMZ.tl.ex_m3TendrilsFx.isTimeStopped = function() {
    return !!($gameSystem.getZzyTWFIsSetup?.() && $gameSystem.getZzyTWFTheWorlding?.());
};
// M³ 还活着、还在这张图上(死亡页 D、被消除都算不在)
QJ.MPMZ.tl.ex_m3TendrilsFx.casterAlive = function(EID) {
    const event = $gameMap.event(EID);
    return !!event && !event._erased && !$gameSelfSwitches.value([$gameMap.mapId(), EID, 'D']);
};

QJ.MPMZ.tl.ex_m3TendrilsAttack = function(EID) {
    const fx = QJ.MPMZ.tl.ex_m3TendrilsFx, event = $gameMap.event(EID);
    if (!event) return 0;
    const total = fx.plungeFrames + fx.sinkFrames + fx.pullFrames;
    // 原地站住到拔出结束:和 ex_enemyHoldMove 同一个 castHold 系数与令牌,但不挂计时子弹(那颗会随时停照走,
    // 而且每次攻击留一颗 99999 帧的子弹),由控制子弹收尾时按令牌解除
    if (!event.hasSpeedFactor('castHold')) event.addSpeedFactor('castHold', 0);
    event._castHoldToken = (event._castHoldToken || 0) + 1;
    QJ.MPMZ.tl.ex_m3FacePlayer(event);          // 只分左右(turnTowardPlayer 会转成上/下,二方向图就沿用旧的左右)
    QJ.MPMZ.tl.ex_m3LockFacing(event, event._castHoldToken);
    if (event._drill_EASe_controller !== undefined) {
        event.drill_EASA_setEnabled?.(false);   // 关掉全标签播放,否则注入循环会被它按静止/移动标签切回待机
        QJ.MPMZ.tl.ex_enemySeqSpeedReset(event);
        event.drill_EASe_setAct('插地');
    }
    fx.prewarm();
    QJ.MPMZ.Shoot({
        groupName: ['m3TendrilsController'],
        img: 'null1', opacity: 0,
        position: [['S', 0], ['S', 0]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', 1],
        existData: [],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_m3TendrilsTick, [{eid: EID, token: event._castHoldToken, frame: 0}]]]
    });
    return total;
};

// 控制子弹每帧:插地扎进去那一下在玩家脚下放触手,之后切注入循环、到点判定、拔出、收尾
QJ.MPMZ.tl.ex_m3TendrilsTick = function(state) {
    const fx = QJ.MPMZ.tl.ex_m3TendrilsFx;
    if (fx.isTimeStopped()) return;
    const f = ++state.frame, EID = state.eid, alive = fx.casterAlive(EID), event = $gameMap.event(EID);
    const hasSeq = alive && event._drill_EASe_controller !== undefined;
    // M³ 在扎进地里之前就死了:什么都不放
    if (f <= fx.plungeFrames && !alive) return this.setDead({t: ['Time', 0], d: [0, 0]});
    if (f === fx.plungeFrames) {
        // 判定位置记地图坐标(QJ 的 'S' 是发射那一刻的屏幕坐标,镜头跟着玩家走,63 帧后再用旧屏幕坐标就落到玩家身上,躲开也挨打)
        // 致盲时整套落在它以为的玩家位置(ex_enemyBlindShift)
        const tw = $gameMap.tileWidth(), blind = QJ.MPMZ.tl.ex_enemyBlindShift(event) || {dx: 0, dy: 0};
        state.hx = $gamePlayer.screenBoxXShowQJ() + blind.dx + $gameMap.displayX() * tw;
        state.hy = $gamePlayer.screenBoxYShowQJ() + blind.dy + $gameMap.displayY() * tw;
        QJ.MPMZ.tl.ex_m3TendrilsSpawn($gamePlayer.screenX() + blind.dx, $gamePlayer.screenY() + blind.dy);
    }
    if (f === fx.castFrames && hasSeq) event.drill_EASe_setSimpleStateNode(['注入']);
    // 影子已经注进地底:M³ 中途死了也照样抽
    if (f === fx.plungeFrames + fx.hitFrames) {
        const tw = $gameMap.tileWidth();
        QJ.MPMZ.tl.ex_m3TendrilsHit(state.hx - $gameMap.displayX() * tw, state.hy - $gameMap.displayY() * tw);
    }
    // 拔出:先把底下的状态切回默认(待机)再播,不然拔出播完、全标签播放还没接手的那两帧会露出循环里插在地上的「注入」图
    if (f === fx.plungeFrames + fx.sinkFrames && hasSeq) { event.drill_EASe_setStateNodeDefault(); event.drill_EASe_setAct('拔出'); }
    if (f >= fx.plungeFrames + fx.sinkFrames + fx.pullFrames) {
        if (alive) {
            if (event._drill_EASe_controller !== undefined) event.drill_EASA_setEnabled?.(true);
            QJ.MPMZ.tl.ex_enemyReleaseMove(EID, state.token);
            QJ.MPMZ.tl.ex_m3UnlockFacing(EID, state.token);
        }
        this.setDead({t: ['Time', 0], d: [0, 0]});
    }
};

// 玩家脚下的影子池和触手:两层同位置、同种子、同一帧发射,随机水平镜像(共用录制)
// x/y 是屏幕坐标(85 号影子从者也用它在敌人脚下放,见 ex_m3ServantStrike)
QJ.MPMZ.tl.ex_m3TendrilsSpawn = function(x, y) {
    const fx = QJ.MPMZ.tl.ex_m3TendrilsFx, pixelFx = globalThis.ShiroinPixelFX, seeds = fx.seedList();
    const options = {seed: seeds[Math.randomInt(seeds.length)], scale: 1, flip: Math.randomInt(2) === 0, removeOnEnd: true, stream: true};
    // QJ 会就地改写传入的配置,每颗子弹新建一份
    const g = QJ.MPMZ.tl.ex_m3GlowFx.trap;
    const glowFade = () => [[g.fadeAt, 0, QJ.MPMZ.tl.ex_m3GlowFadeBullet, [g.fadeFrames]]];   // 影子池收拢时自发光淡出
    const at = (z, moveF) => ({
        position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0], z,
        existData: [{t: ['Time', fx.lifetime], d: [0, 0]}], ...(moveF ? {moveF} : {})
    });
    AudioManager.playSe({name: 'Darkness8', volume: 40, pitch: 50, pan: 0});
    if (pixelFx?.shoot) {
        try {
            const back = pixelFx.shoot('m3-tendrils', {...options}, at('E', glowFade()));
            if (back) {
                pixelFx.shoot('m3-tendrils-front', {...options}, at(3.5)); // 3.5:角色之上、树冠之下(同黑洞)
                QJ.MPMZ.tl.ex_m3TrapGlow(back);
                return true;
            }
        } catch (error) {
            console.warn('[M³ 触手] PixelFX 启动失败', error);
        }
    }
    // 没有 PixelFX 时至少让玩家看见脚下的影子(判定照常)
    const shadow = QJ.MPMZ.Shoot({
        img: 'Darkness3[4,4]', opacity: 0.75, scale: `0|0.1~18/0.9~150/0.9~24/0`,
        position: [['S', x], ['S', y - 8]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0], z: 'E',
        existData: [{t: ['Time', fx.lifetime], d: [0, 0]}], moveF: glowFade()
    });
    QJ.MPMZ.tl.ex_m3TrapGlow(shadow);
    return false;
};

// 抽中:以冒影子那一刻玩家的判定中心(地图上不动)为圆心的一圈,只打玩家一次;x/y 传当前的屏幕坐标
QJ.MPMZ.tl.ex_m3TendrilsHit = function(x, y) {
    const fx = QJ.MPMZ.tl.ex_m3TendrilsFx, damage = fx.damage + Math.randomInt((fx.damageRange || 0) + 1);
    AudioManager.playSe({name: 'Battle1', volume: 40, pitch: 90 + Math.randomInt(31), pan: 0});   // 音调 90~120 随机
    QJ.MPMZ.Shoot({
        groupName: ['m3TendrilsHit'],
        img: 'null1', opacity: 0,
        position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', fx.hitRadius],
        existData: [
            {t: ['Time', 4], d: [0, 0]},
            {t: ['P'], a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [damage, fx.damageType || 1, fx.blind.stateId, fx.blind.chance, fx.blind.minutes, 0]], p: [-1, false, true]}
        ]
    });
};

// 「不可名状的M³」的近身攻击与选招。事件第 2 页: this.wait(QJ.MPMZ.tl.ex_m3Attack(this._eventId) || 30)
// - 鞭打:右上那根触手先一路往下挥、鼓成镰刀压到身体底下蓄力,再从脚下极速往上甩,经正前方甩到头顶前方,
//   触手和拖影甩成一整道月牙(动作元「鞭打」,帧图 224×240、脚底在画布正中 → 出招时设 drill_EASe_setCenterAlign,
//   只有这种高帧才居中对齐,其余动作照旧底部对齐);判定是跟着判定框中心的扇形,朝右时从 -60°(前上)扫到 +100°(脚下偏后),
//   二方向敌人没有上下朝向,上下都要盖住
// - 恐怖凝视:绷紧身体、瞪大眼睛(动作元「凝视起」→ 循环状态「凝视」→「凝视收」),持续放冲击波(RoarShockwave)
//   并每 15 帧判一次眩晕,判定照 enemy_roar(玩家 90%×麻痹抗性 → ex_playerParalysis,其他敌人加 11 号状态)
// 两招都由控制子弹逐帧推进(时停不计数),M³ 中途死了就不再出判定、不再碰动作序列
QJ.MPMZ.tl.ex_m3MeleeFx = {
    meleeRange: 90,        // 玩家离 M³ 多近(像素)时用近身攻击
    rangedRange: 250,      // 远一点时放影子触手(ex_m3TendrilsAttack)
    gazeChance: 0.4,       // 近身时用凝视的几率,上一招是凝视时不会连着再放
    meleeRest: 45,         // 近身攻击后再等多少帧才选下一招
    rangedRest: 120,       // 影子触手之后(同原来的冷却)
    // hitAt = 抽出那张图出现的那帧(前 4 张蓄力 5+5+7+6 = 23 帧,动作元从调用后下一帧才开始显示,实测第 25 帧出图);from = 朝右时扇形起始角(QJ 扇形 0° 朝右、顺时针),朝左时左右镜像
    whip: {frames: 63, hitAt: 26, hitFrames: 10, damage: 35, damageRange: 10, radius: 95, from: -60, sweep: 160, centerAlignHeight: 200, se: {name: 'Wind9', volume: 40, pitch: 130, pitchRange: 20}},   // 音调 pitch ~ pitch + pitchRange 随机
    gaze: {upFrames: 14, wideAt: 9, stareFrames: 72, downFrames: 14, radius: 130, interval: 15, chance: 0.9,
        se: {name: 'Darkness5', volume: 80, pitch: 50}}
};
// 面向玩家(只分左右,二方向动作序列按 4/6 选图),返回 1 = 朝右、-1 = 朝左。出招那一下才调,固定朝向也照转
QJ.MPMZ.tl.ex_m3FacePlayer = function(event) {
    const blind = QJ.MPMZ.tl.ex_enemyBlindShift(event);   // 致盲时转向它以为的位置
    const dir = $gamePlayer._realX + (blind ? blind.dx / $gameMap.tileWidth() : 0) >= event._realX ? 6 : 4, fix = event.isDirectionFixed();
    event.setDirectionFix(false);
    event.setDirection(dir);
    event.setDirectionFix(fix);
    return dir === 6 ? 1 : -1;
};
// 出招期间锁朝向:站住不动时追击的移动路线仍每帧往玩家那边转,玩家在身边来回走,二方向图就左右乱翻。
// 令牌用同一招的 castHold 令牌,收招按令牌解锁(回到事件页自己的「固定朝向」设置);中途死了换到死亡页,页设置会重置
QJ.MPMZ.tl.ex_m3LockFacing = function(event, token) {
    event.setDirectionFix(true);
    event._m3FacingLock = token;
};
QJ.MPMZ.tl.ex_m3UnlockFacing = function(EID, token) {
    const event = $gameMap.event(EID);
    if (!event || event._m3FacingLock !== token) return;
    event._m3FacingLock = undefined;
    const page = event.page();
    event.setDirectionFix(!!(page && page.directionFix));
};
// 出招前把动作序列倍速设回 1:全标签播放在「<行走图-移动>」时按移动速度给整个序列变速(移动速度 3 → 0.75),
// 走着出招时这个倍速会带进动作元/循环状态(关掉全标签后更不会自己恢复),动画就比按帧数算的判定慢 1.33 倍。
// 收招重开全标签后,下次切到移动标签会自己设回
QJ.MPMZ.tl.ex_enemySeqSpeedReset = function(event) {
    event?._drill_EASe_controller?.drill_controllerMain_setCurSpeed?.(1);
};
QJ.MPMZ.tl.ex_m3Attack = function(EID) {
    const fx = QJ.MPMZ.tl.ex_m3MeleeFx, event = $gameMap.event(EID);
    if (!event || !QJ.MPMZ.tl.ex_m3TendrilsFx.casterAlive(EID)) return 0;
    // 致盲时按它以为的位置判断远近(calcDistance 传坐标对象时是格坐标,返回像素)
    const blind = QJ.MPMZ.tl.ex_enemyBlindShift(event), tw = $gameMap.tileWidth();
    const d = blind ? event.calcDistance({x: $gamePlayer.centerRealX() + blind.dx / tw, y: $gamePlayer.centerRealY() + blind.dy / tw}) : $gamePlayer.calcDistance(EID);
    if (d < fx.meleeRange) {
        const gaze = event._m3LastMove !== 'gaze' && Math.random() < fx.gazeChance;
        event._m3LastMove = gaze ? 'gaze' : 'whip';
        return (gaze ? QJ.MPMZ.tl.ex_m3GazeAttack(EID) : QJ.MPMZ.tl.ex_m3WhipAttack(EID)) + fx.meleeRest;
    }
    if (d < fx.rangedRange) {
        event._m3LastMove = 'tendrils';
        return QJ.MPMZ.tl.ex_m3TendrilsAttack(EID) + fx.rangedRest;
    }
    return 0;
};
// 出招:原地站住(castHold)、锁朝向,挂控制子弹;收尾时按令牌一起解除
QJ.MPMZ.tl.ex_m3StartMove = function(EID, kind, extra) {
    const event = $gameMap.event(EID);
    if (!event.hasSpeedFactor('castHold')) event.addSpeedFactor('castHold', 0);
    event._castHoldToken = (event._castHoldToken || 0) + 1;
    QJ.MPMZ.tl.ex_m3LockFacing(event, event._castHoldToken);
    QJ.MPMZ.Shoot({
        groupName: ['m3MoveController'],
        img: 'null1', opacity: 0,
        position: [['S', 0], ['S', 0]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', 1],
        existData: [],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_m3MoveTick, [{eid: EID, kind, token: event._castHoldToken, frame: 0, ...extra}]]]
    });
};
QJ.MPMZ.tl.ex_m3WhipAttack = function(EID) {
    const fx = QJ.MPMZ.tl.ex_m3MeleeFx.whip, event = $gameMap.event(EID);
    const face = QJ.MPMZ.tl.ex_m3FacePlayer(event);
    // 鞭打帧图要画到脚下:帧高 ≥ 200 的图锚点居中(按正在显示的帧图判断,和换图同一帧生效),待机等 96 高的图照旧底部对齐
    event.drill_EASe_setCenterAlign?.(fx.centerAlignHeight);
    if (event._drill_EASe_controller !== undefined) { QJ.MPMZ.tl.ex_enemySeqSpeedReset(event); event.drill_EASe_setAct('鞭打'); }
    QJ.MPMZ.tl.ex_m3StartMove(EID, 'whip', {face});
    return fx.frames;
};
QJ.MPMZ.tl.ex_m3GazeAttack = function(EID) {
    const fx = QJ.MPMZ.tl.ex_m3MeleeFx.gaze, event = $gameMap.event(EID);
    QJ.MPMZ.tl.ex_m3FacePlayer(event);
    if (event._drill_EASe_controller !== undefined) {
        event.drill_EASA_setEnabled?.(false);              // 关掉全标签播放,否则循环状态「凝视」会被切回待机
        QJ.MPMZ.tl.ex_enemySeqSpeedReset(event);
        event.drill_EASe_setSimpleStateNode(['凝视']);
        event.drill_EASe_setAct('凝视起');
    }
    QJ.MPMZ.tl.ex_m3StartMove(EID, 'gaze', {});
    return fx.upFrames + fx.stareFrames + fx.downFrames;
};
QJ.MPMZ.tl.ex_m3MoveTick = function(state) {
    const fx = QJ.MPMZ.tl.ex_m3MeleeFx;
    if (QJ.MPMZ.tl.ex_m3TendrilsFx.isTimeStopped()) return;
    const f = ++state.frame, EID = state.eid, alive = QJ.MPMZ.tl.ex_m3TendrilsFx.casterAlive(EID), event = $gameMap.event(EID);
    if (!alive) return this.setDead({t: ['Time', 0], d: [0, 0]});
    const end = () => {
        if (event._drill_EASe_controller !== undefined) event.drill_EASA_setEnabled?.(true);
        QJ.MPMZ.tl.ex_enemyReleaseMove(EID, state.token);
        QJ.MPMZ.tl.ex_m3UnlockFacing(EID, state.token);
        this.setDead({t: ['Time', 0], d: [0, 0]});
    };
    if (state.kind === 'whip') {
        const w = fx.whip;
        if (f === w.hitAt) QJ.MPMZ.tl.ex_m3WhipHit(EID, state.face);
        if (f >= w.frames) end();
        return;
    }
    const g = fx.gaze;
    if (f === g.wideAt) QJ.MPMZ.tl.ex_m3GazeWave(EID);
    // 收势:先把状态切回默认(待机),收势动作播完就接待机,不会再闪一下循环里的瞪眼图
    if (f === g.upFrames + g.stareFrames && event._drill_EASe_controller !== undefined) { event.drill_EASe_setStateNodeDefault(); event.drill_EASe_setAct('凝视收'); }
    if (f >= g.upFrames + g.stareFrames + g.downFrames) end();
};
// 鞭打判定:跟着 M³ 判定框中心的扇形,只打玩家一次。QJ 扇形的角度是 0° 朝右、顺时针(画面 y 向下):
// 朝右从 whip.from(-60°)扫过 whip.sweep(160°)到 +100°,朝左左右镜像成 80° 到 240°(实测按 0° 朝上算会转到正下方)
QJ.MPMZ.tl.ex_m3WhipHit = function(EID, face) {
    const w = QJ.MPMZ.tl.ex_m3MeleeFx.whip;
    AudioManager.playSe({pan: 0, name: w.se.name, volume: w.se.volume, pitch: w.se.pitch + Math.randomInt((w.se.pitchRange || 0) + 1)});
    const posX = `$gameMap.event(${EID})?$gameMap.event(${EID}).screenBoxXShowQJ():0`;
    const posY = `$gameMap.event(${EID})?$gameMap.event(${EID}).screenBoxYShowQJ():0`;
    const start = face > 0 ? w.from : 180 - w.from - w.sweep;   // 朝左:θ → 180° − θ
    QJ.MPMZ.Shoot({
        groupName: ['m3WhipHit'],
        img: 'null1', opacity: 0,
        position: [['S', posX], ['S', posY]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['D', true],
        collisionBox: ['S', w.radius, start, w.sweep, 0.5, 0.5],
        existData: [
            {t: ['Time', w.hitFrames], d: [0, 0]},
            {t: ['P'], a: ['F', QJ.MPMZ.tl.ex_m3WhipDamage, [w.damage + Math.randomInt((w.damageRange || 0) + 1)]], p: [-1, false, true]}   // 物理 damage ~ damage + damageRange,出判定那一刻抽
        ]
    });
};
// 一颗判定子弹只结算一次(p 的穿透标记在玩家离开再进来时会放行第二次)
QJ.MPMZ.tl.ex_m3WhipDamage = function(damage) {
    if (this._m3WhipDealt) return;
    this._m3WhipDealt = true;
    return QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 1);
};
// 恐怖凝视:冲击波演出 + 持续的眩晕判定(同 enemy_roar,范围更大、持续到凝视结束)
QJ.MPMZ.tl.ex_m3GazeWave = function(EID) {
    const g = QJ.MPMZ.tl.ex_m3MeleeFx.gaze;
    QJ.MPMZ.tl.RoarShockwave?.call({_eventId: EID}, {eid: EID, duration: g.stareFrames, se: g.se});
    const posX = `$gameMap.event(${EID})?$gameMap.event(${EID}).screenBoxXShowQJ():0`;
    const posY = `$gameMap.event(${EID})?$gameMap.event(${EID}).screenBoxYShowQJ():0`;
    const code = `let chance = ${g.chance};
                  chance *= $gameParty.leader().stateRate(11);
                  if (chance > Math.random()) {
                      QJ.MPMZ.tl.ex_playerParalysis(1);
                  }`;
    QJ.MPMZ.Shoot({
        groupName: ['m3Gaze'],
        img: 'null1', opacity: 0,
        position: [['S', posX], ['S', posY]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['D', true],
        collisionBox: ['C', g.radius],
        skillUser: EID,
        existData: [
            {t: ['Time', g.stareFrames]},
            {t: ['P'], a: ['S', code], p: [-1, false, true], c: ['T', 0, g.interval, true]},
            {t: ['G', '"enemy"'], a: ['F', QJ.MPMZ.tl.ex_checkAddedStatus, [11, 9000, undefined]], p: [-1, false, true], c: ['T', 0, g.interval, true]}
        ]
    });
};

// 「不可名状」系列(M³ = 1 号图 23 号、M = 1 号图 20 号黑猫)的生成:只在迷いの森(QJ.MPMZ.tl.generateAdventureMapRegularObjects 的迷失森林地图)
// 每次要生成时从 members 里等概率挑一种;同时存在上限、草丛召唤的冷却和每日次数都按整个系列合计
// (2026-12-01 起黑猫暂时注释掉,目前只生成 M³)
// - 直接生成:每天第一次进图时 dailyChance 几率生成 1 只(模板第 1 页自带随机出生点)
// - 草丛召唤:玩家在没断的草里走动,每走 1 格判一次,chancePerTile 几率从离玩家 minDist~maxDist 格、还有草的格子里
//   召唤 1 只(第 1 页播登场动画 —— M³:黑点 → 影子 → 睁眼 → 浮起;黑猫:水潭上睁眼 → 伸出两只手 → 像蜗牛探头伸出身体 → 末端分化出两条腿),
//   跳出来就和挨了玩家一下一样警戒;
//   地图上同时最多 maxAlive 只(直接生成的也算),召唤后 cooldown 帧内不再判定;时停、剧情事件进行中不判定;
//   每天(游戏内日期)通过草丛最多累计召唤 grassDailyMax 只(所有迷いの森地图合计,直接生成的不算),
//   计数记在 $gameTemp:读档、重开游戏会清零(用户定:不用进存档)
//   由一颗控制子弹(组名 unnameableGrassSummon)每帧推进,换图随子弹清掉(迷いの森没有存档点,子弹不会进存档)
QJ.MPMZ.tl.ex_unnameableSpawn = {
    templateMap: 1,
    members: [
        {templateId: 23, name: '不可名状的M³'},
        // {templateId: 20, name: '不可名状的M'},   // 黑猫:2026-12-01 用户暂时撤下 —— 掉落物还没设计、激光攻击要重做,做好后再加回来
    ],
    dailyChance: 1 / 3,
    chancePerTile: 0.12,
    maxAlive: 2,
    grassDailyMax: 8,
    cooldown: 1200,
    minDist: 3, maxDist: 6
};
// 等概率挑一种,返回模板事件编号
QJ.MPMZ.tl.ex_unnameablePickTemplate = function() {
    const m = QJ.MPMZ.tl.ex_unnameableSpawn.members;
    return m[Math.randomInt(m.length)].templateId;
};
// 地图上还活着的系列怪物(按复制来源认,没被消除、没进死亡页)
QJ.MPMZ.tl.ex_unnameableAliveCount = function() {
    const c = QJ.MPMZ.tl.ex_unnameableSpawn, mapId = $gameMap.mapId(), ids = c.members.map(m => m.templateId);
    return $gameMap.events().filter(e => e && !e._erased && e._sourceMapId === c.templateMap && ids.includes(e._sourceeventId) &&
        !$gameSelfSwitches.value([mapId, e.eventId(), 'D'])).length;
};
// 今天通过草丛召唤了几只(换天自动从 0 算)
QJ.MPMZ.tl.ex_unnameableGrassSummonUsed = function() {
    const rec = $gameTemp._unnameableGrassSummonDaily;
    return rec && rec.day === $gameSystem.day() ? rec.count : 0;
};
QJ.MPMZ.tl.ex_unnameableGrassSummonAdd = function() {
    const day = $gameSystem.day();
    let rec = $gameTemp._unnameableGrassSummonDaily;
    if (!rec || rec.day !== day) rec = $gameTemp._unnameableGrassSummonDaily = {day, count: 0};
    rec.count++;
};
QJ.MPMZ.tl.ex_unnameableDailySpawn = function() {
    const c = QJ.MPMZ.tl.ex_unnameableSpawn;
    if (Math.random() >= c.dailyChance || QJ.MPMZ.tl.ex_unnameableAliveCount() >= c.maxAlive) return;
    QJ.SE.spawnRegionNum(c.templateMap, QJ.MPMZ.tl.ex_unnameablePickTemplate(), [0], 1, true);
};
QJ.MPMZ.tl.ex_unnameableStartGrassSummon = function() {
    if ($gameMap.getGroupBulletListQJ('unnameableGrassSummon').length > 0) return;
    QJ.MPMZ.Shoot({
        groupName: ['unnameableGrassSummon'],
        img: 'null1', opacity: 0,
        position: [['S', 0], ['S', 0]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', 1],
        existData: [],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_unnameableGrassSummonTick, [{walked: 0, cd: 0}]]]
    });
};
QJ.MPMZ.tl.ex_unnameableGrassSummonTick = function(state) {
    const c = QJ.MPMZ.tl.ex_unnameableSpawn;
    if (QJ.MPMZ.tl.ex_m3TendrilsFx.isTimeStopped() || $gameMap.isEventRunning()) return;
    if (state.cd > 0) { state.cd--; return; }
    const step = window.ShiroinTallGrass?.playerWadeStep?.() || 0;
    if (step <= 0) return;
    state.walked += step;
    const tile = $gameMap.tileWidth();
    if (state.walked < tile) return;
    state.walked -= tile;
    if (Math.random() >= c.chancePerTile) return;
    if (QJ.MPMZ.tl.ex_unnameableGrassSummonUsed() >= c.grassDailyMax || QJ.MPMZ.tl.ex_unnameableAliveCount() >= c.maxAlive) return;
    if (QJ.MPMZ.tl.ex_unnameableSummonFromGrass() > 0) { QJ.MPMZ.tl.ex_unnameableGrassSummonAdd(); state.cd = c.cooldown; state.walked = 0; }
};
// 在离玩家 minDist~maxDist 格、还有没断的草、能站、没有事件的格子里召唤一只(种类等概率);没有合适的格子就不召唤(返回 0)
QJ.MPMZ.tl.ex_unnameableSummonFromGrass = function() {
    const c = QJ.MPMZ.tl.ex_unnameableSpawn, TG = window.ShiroinTallGrass;
    const px = Math.round($gamePlayer._realX), py = Math.round($gamePlayer._realY), list = [];
    for (let y = py - c.maxDist; y <= py + c.maxDist; y++) for (let x = px - c.maxDist; x <= px + c.maxDist; x++) {
        const d = Math.hypot(x - px, y - py);
        if (d < c.minDist || d > c.maxDist || !$gameMap.isValid(x, y)) continue;
        if (!(TG?.tileHasGrass?.(x, y)) || $gameMap.eventsXy(x, y).length > 0) continue;
        if (![2, 4, 6, 8].some(dir => $gameMap.isPassable(x, y, dir))) continue;
        list.push([x, y]);
    }
    if (!list.length) return 0;
    const [x, y] = list[Math.randomInt(list.length)];
    const eid = $gameMap.spawnEventQJ(c.templateMap, QJ.MPMZ.tl.ex_unnameablePickTemplate(), x, y, true);
    const ev = eid != null && $gameMap.event(eid);
    if (!ev) return 0;
    ev.locate(x, y);   // 模板带随机出生点,构造时会被挪走,指定位置要事后挪回来
    // 先藏起来:登场动作元调用后下一帧才开始显示,不藏的话生成那一两帧会先闪一下待机图(整只猫 / 浮着的 M³);第 1 页播登场后自己显形
    ev.setOpacity(0);
    ev.onAttacked?.({x: $gamePlayer.x, y: $gamePlayer.y});   // 同草丛惊扰出的敌人:受击记录留到能警戒的页面才起作用
    return eid;
};

// 「不可名状的M」(黑猫)的瞪眼激光攻击(2026-11-29 的 ex_memeCatAttack / ex_memeCatLaserTick 和 img/projectiles 的 memeCatEyeBeam 贴图)
// 2026-12-01 用户不满意已删,等重做;动作序列 70 的「瞪眼起 / 发射激光 / 瞪眼收」帧还在。黑猫暂时不进刷怪(见 ex_unnameableSpawn.members)

// 鬼火喷射：保留30帧起手、固定瞄准和10点魔法基础伤害，TRP负责紫色火舌。
QJ.MPMZ.tl.ex_ghostFlame = function(posId) {
    const event = $gameMap.event(posId);
    if (!event || event._erased) return;

    QJ.MPMZ.tl.ex_ghostFlamePresets();
    const posX = event.screenBoxXShowQJ();
    const posY = event.screenBoxYShowQJ() + 4;
    const angle = QJ.calculateAngleByTwoPointAngle(posX, posY,
        $gamePlayer.screenBoxXShowQJ(), $gamePlayer.screenBoxYShowQJ());
    return QJ.MPMZ.Shoot({
        // 控制器不属于fire组：起手时的透明喷口不能点燃毒雾。
        groupName: ['ghostFlameController'],
        eid: posId,
        img: 'null1', opacity: 0,
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', 0],
        moveType: ['S', 0],
        existData: [{t: ['Time', 85]}],
        z: 'E',
        moveF: [[30, 1, QJ.MPMZ.tl.ex_ghostFlameThrower, [angle]]]
    });
};

// 每两帧两枚透明判定弹；沿用龙娘吐息的停发、伤害压制、冰火对冲和蒸汽。
QJ.MPMZ.tl.ex_ghostFlameThrower = function(angle) {
    const event = $gameMap.event(this.data.eid);
    if (!event || event._erased) {
        this.setDead();
        return;
    }
    const flame = QJ.MPMZ.tl.ex_dragonGirlFlameBullet;
    const speed = `0|${(10 + Math.randomInt(3)) * 0.5}~16/4.5~22/1.5~14/0~999|0`;
    // 补偿ArcRange不包含右端点的半个间隔，让20度扇形围绕瞄准方向对称。
    const bullets = QJ.MPMZ.Shooter_ArcRange(['S', angle + 5], {
        groupName: ['ghostFlame', 'Flame', 'magic', 'fire'],
        eid: this.data.eid,
        damage: 10,
        nonPlayerDamage: true,
        position: [['S', this.inheritX()], ['S', this.inheritY()]],
        img: 'null1', opacity: 0,
        moveType: ['S', 0],
        dragonFlameSpeed: speed,
        anchor: [0.5, 0.5],
        collisionBox: ['C', 20],
        z: 'E',
        existData: [
            // 失速后保留载体30帧，让最长0.32秒的粒子自然淡出。
            {t: ['Time', 84]},
            {t: ['P'], a: ['F', flame, [{hit: true}]], p: [-1, false, true],
                c: ['S', '!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
            {t: ['B', 'ice'], a: ['F', flame, [{clash: true}]], p: [-1, false, true],
                c: ['F', flame, [{clashReady: true}]]}
        ],
        moveF: [
            [1, 0, flame, [{particleSetup: true, preset: 'ghostFlameMist', alignDirection: true}]],
            [1, 0, flame, [{particleFade: true}]]
        ]
    }, -10, 10, 2, 10, 1, 1.15);
    flame.suppression(this.data.eid, bullets.length * 10 * flame.heatPerDamage);
    return bullets;
};

// 直接派生龙娘普通吐息及其压制变体，保留火舌形状、贴图、寿命与混合方式。
QJ.MPMZ.tl.ex_ghostFlamePresets = function() {
    if ($dataTrpParticlePreset.ghostFlameMist) return;
    QJ.MPMZ.tl.ex_dragonGirlFlamePresets();
    for (let level = 0; level <= 4; level++) {
        const suffix = level ? `_w${level}` : '';
        const preset = QJ.makeDeepCopy($dataTrpParticlePreset[`dragonGirlFlameMist${suffix}`]);
        for (const point of preset.scale.list) point.value *= 0.75;
        preset.color.list = [
            {time: 0, value: '#8c32ed'},
            {time: 0.35, value: ['#d58aff', '#bd6cef', '#a650d8', '#8b38bd', '#70279e'][level]},
            {time: 1, value: '#5b1cb5'}
        ];
        preset.comment = `紫色鬼火吐息：沿瞄准方向喷射，冰焰压制等级${level}`;
        $dataTrpParticlePreset[`ghostFlameMist${suffix}`] = preset;
    }
};


//BOSS触发器-废弃
QJ.MPMZ.tl.ex_BossSummoner = function() {
	
   if ($gameMap.drill_COET_getEventsByTag_direct("BOSS前置").length > 0 ) {
	   let EID = $gameMap.drill_COET_getEventsByTag_direct("BOSS前置")[0]._eventId;
	       $gameSelfSwitches.setValue([$gameMap.mapId(), EID, 'C'], true);
		   return true; 
   } else {
	   return false; 
   }	
};

// 恶魔房召唤
QJ.MPMZ.tl.openDemonRoomPortal = function() {
	
   var XX = (this.x - 30) / 48;	
   var YY = (this.y + 30) / 48;
   var exist = true;
   var eid = $gameMap.spawnEventQJ(1,86,XX,YY,exist);
   var e = $gameMap.event(eid);
		   e._opacity = 0;	

};


// aki商店招牌演出动画
QJ.MPMZ.tl.akiSignboard = function() {
let target = $gameMap.event(this._eventId);
let posX = target.screenBoxXShowQJ() - 72;
let posY = target.screenBoxYShowQJ() - 40;
    QJ.MPMZ.Shoot({
        img:"Aki'sSignboard",
        position:[["S",posX],["S",posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
		anchor:[0.465,0],
        moveType:['S',0],
        existData:[
         //{t:['Time',999]},	
        ],
        z:"W",
        moveF:[
		  [1,1,QJ.MPMZ.tl.akiSignboardSpin]
		]
    });
	
};

QJ.MPMZ.tl.akiSignboardSpin = function () {
    this._switch = this._switch || 0; // 0: 顺时针, 1: 逆时针
    this.rotationMove = this.rotationMove || 0; // 确保 rotationMove 初始化
    this._currentSpeed = this._currentSpeed || 0; // 当前旋转速度

    const targetAngle = this._switch === 0 ? 30 : -30; // 目标角度
    const acceleration = 0.1; // 加速度
    const maxSpeed = 2; // 最大速度

    // 计算目标角度与当前位置的差距
    let delta = targetAngle - this.rotationMove;

    // 判断是否接近目标角度并切换方向
    if (Math.abs(delta) < 0.5) {
        this._switch = this._switch === 0 ? 1 : 0;
        this._currentSpeed = 0; // 重置速度以实现从慢到快的效果
    }

    // 根据方向调整速度
    if (this._currentSpeed < maxSpeed) {
        this._currentSpeed += acceleration; // 加速到最大速度
    }

    // 根据方向和当前速度更新旋转角度
    this.rotationMove += delta > 0 ? this._currentSpeed : -this._currentSpeed;

    // 防止超出目标角度，强制锁定到目标角度
    if ((delta > 0 && this.rotationMove > targetAngle) || (delta < 0 && this.rotationMove < targetAngle)) {
        this.rotationMove = targetAngle;
    }
};

//大恶魔领域展开
QJ.MPMZ.tl.archdemonDomainBarrier = function () {
   let target = $gameMap.event(this._eventId);
   let posX = target.screenBoxXShowQJ();
   let posY = target.screenBoxYShowQJ();
     QJ.MPMZ.Shoot({
        img:"null1",
        position:[["S",posX],["S",posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
		anchor:[0.5,0.6],
        collisionBox:['C',240],
        moveType:['S',0],
        existData:[
		  {t:['B',['enemyBullet','playerBullet','playerSkill']],p:[-1,true,true,QJ.MPMZ.tl.ex_collisionDarkDevourerBullet],c:['T',10,10,true]},
		  {t:['P'],a:['F',QJ.MPMZ.tl.restrictPlayerAttacks],p:[-1,false,true],c:['T',0,10,true]},

		  {t:['G',['"enemy"']],a:[],p:[-1,true,true,QJ.MPMZ.tl.ex_enemyInFear],c:['T',15,60,true]}	
        ],
        moveF:[
		  
		]
    });
};

// 领域效果：禁止玩家攻击行为
QJ.MPMZ.tl.restrictPlayerAttacks = function () {
	
  if ($gameSystem.hasGameTimeEvent("state55")) {
	  this._coolDown = this._coolDown || 0;
	  this._coolDown += 1;
	  if (this._coolDown > 30) {
      $gameParty.leader().addState(55);
      $gameSystem.adjustGameTimeEventDelay('state55', 1, true);
	  this._coolDown = 0;
	  }
    } else {
	  $gameParty.leader().addState(55);
      $gameSystem.addGameTimeEvent({
        key: 'state55',
        command: 'remove',
        delayMinutes: 1,
        target: 55, 
        condition: 'true' 
      });		  
	  this._coolDown = this._coolDown || 0;
  }	
};

//史莱姆黏液溅射攻击启动
QJ.MPMZ.tl.ex_enemy_SlimeMucusSplatterStartUp = function(EID,enemyId) {

	let posX = $gameMap.event(EID).screenShootXQJ();
    let posY = $gameMap.event(EID).screenShootYQJ() - 28; 
	let angle = Math.randomInt(360);

     var seNames = "Water5";
     var randomPitch = Math.randomInt(30) + 91;
     var se = { name: seNames, volume: 30, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	

    QJ.MPMZ.Shoot({
        img:"slime_ucus_splatter_prepare[7,4]",
        position:[['S',posX],['S',posY]],
		anchor:[0.5,0.3],
        initialRotation:['S',angle],
        moveType:['S',1],
		imgRotation:['F'],
		collisionBox:['auto'],
		scale:0.5,
		extra:enemyId,
		z:'W',
        existData:[
            {t:['Time',27]},	
        ],
        groupName:['enemyBullet'],
		deadF:[[QJ.MPMZ.tl.ex_enemy_SlimeMucusSplatter,[angle]]]
    });

}

//史莱姆黏液溅射攻击
QJ.MPMZ.tl.ex_enemy_SlimeMucusSplatter = function(angle) {

	let enemyId = this.data.extra;
	let damage = $dataEnemies[30].params[4];
    let posX = this.inheritX();
    let posY = this.inheritY();

     var seNames = "Water4";
     var randomPitch = Math.randomInt(30) + 91;
     var se = { name: seNames, volume: 15, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	

    QJ.MPMZ.Shoot({
        img:"slime_ucus_splatter[14,4]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',angle],
        moveType:['S',8],
		z:'W',
		anchor:[0.5,0.3],
		imgRotation:['F'],
		collisionBox:['C',10],
		scale:0.5,
        existData:[
            {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage,2,5,20,1,4]],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
			{t:['Time',210]},
			{t:['R',[255]],c:['S','this.time > 10']},	
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[damage,{ magicAttack:true, noHitEffect: true, noDurLoss: true, specifyAddedStatus:true}]],c:['S','this._countered']},
            {t:['B','cancelEnemyBullet'],d:[0,10]}
        ],
		deadF:[
		[QJ.MPMZ.tl.ex_enemy_SlimeMucusSplatterBreak,[angle]]
		],
        groupName:['enemyBullet'],
    });
};

//史莱姆黏液溅射攻击受击效果
QJ.MPMZ.tl.ex_enemy_SlimeMucusSplatterBreak = function(angle) {

    let posX = this.inheritX();
    let posY = this.inheritY();

    QJ.MPMZ.Shoot({
        img:"slime_ucus_splatter_break[16,4]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',angle],
        moveType:['S',0],
		z:'W',
		anchor:[0.5,0.5],
		imgRotation:['F'],
		collisionBox:['auto'],
		scale:0.5,
        existData:[
			{t:['Time',63]}
        ],
    });

};
		
//恶灵史莱姆正面诅咒咬击
QJ.MPMZ.tl.ex_enemy_SlimeFrontalAttack = function(eid,state,chance) {

    let posX = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxXShowQJ():0`;
    let posY = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxYShowQJ():0`;
    let enemyId = $gameSelfVariables.value([$gameMap.mapId(), eid, 'enemyId']);
	let enemy = $dataEnemies[enemyId];
	if (!enemy) enemy = $dataEnemies[32];
    let damage = enemy.params[2]; 
	
	if (!state) state = 6;
	if (!chance) chance = 30;
	
    QJ.MPMZ.Shoot({
        img:"null1",
        position:[['S',posX],['S',posY]],
        initialRotation:['ED',0],
        moveType:['D',true],
		anchor:[0.5,0.85],
		imgRotation:['F'],
		collisionBox:['R',32,48],
        existData:[
			{t:['Time',25]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage,1,state,chance,2,2]],p:[-1,false,true],c:['T',0,15,true]},
			//{t:['P'],a:['S',"console.log('yyyyy')"],p:[-1,false,true],c:['T',0,15,true]},
        ],
    });

};

//哔哩哔哩史莱姆的放电攻击
QJ.MPMZ.tl.ex_slimeElectricDischarge = function(eid) {
	
    let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ()??0`;
    let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ()??0`;
	let enemyId = $gameSelfVariables.value([$gameMap.mapId(), eid, 'enemyId']);
	let limit = Math.randomInt(6) + 4;
	//闪电音效	 
	let seNames = "Thunder10";
    let randomPitch = Math.randomInt(60) + 70;
    let se = { name: seNames, volume: 60, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);		

    if ($gameParty.leader().isStateAffected(9)) laserLength = ['S',60,0,[['B',['LightningReflection']],['R',[254,255]]]];
	if ($gameParty.leader().isStateAffected(67)) laserLength = ['S',480,0,[['B',['LightningReflection']],['R',[0,254,255]]]];
	
    for (let i=0;i<limit;i++) {
		const laserLength = ['S',180 + Math.randomInt(300),0,[['B',['LightningReflection']],['NP']]];
		const randomDamage = 11 + Math.randomInt(7);
        QJ.MPMZ.Laser({
			imgPoint:'null1',img:"MSE/lightning_1[9,1,2]",
			rotation:i*60+60*Math.random()-30,
			judgeWidth:10,
			judgeMode:['W',15],
			blendMode:1,
			rotationStatic:false,
	        positionStatic:false,
			positionSpread:20,
			length:laserLength,
            existData:[
			    { t: ['Time', 18] },
				{t:['G','"enemy"','"object"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[4,{nonPlayerDamage:true,immuneItself:eid,magicAttack:true,orbitingDamage:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:7,addedStatusChance:1800}]],p:[-1,false,true]},
			    {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[randomDamage,2,7,18]],p:[-1,false,true],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
			],
			position:[['S',posX],['S',posY]],
        });
    }
};

// 史莱姆喷射寒流：锁定施放时的方向，喷口跟随事件，持续24帧。
QJ.MPMZ.tl.ex_SlimeColdStreamBlast = function() {
    const eid = this._eventId;
    const event = $gameMap.event(eid);
    if (!event || event._erased || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])) return;
    const posX = `$gameMap.event(${eid})?.screenBoxXShowQJ() ?? 0`;
    const posY = `$gameMap.event(${eid})?.screenBoxYShowQJ() ?? 0`;
    const stop = `!$gameMap.event(${eid}) || $gameMap.event(${eid})._erased || $gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`;

    return QJ.MPMZ.Shoot({
        groupName: ['Flame', 'magic'],
        img: 'null1', opacity: 0,
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', 0],
        moveType: ['D', true],
        Angle: event.calcDeg($gamePlayer),
        eid,
        existData: [
            {t: ['Time', 24]},
            {t: ['S', stop, true]}
        ],
        // 与寒冰喷射一样每4帧一批，由TRP粒子填满连续寒流。
        moveF: [[0, 3, QJ.MPMZ.tl.ex_SlimeColdStreamBlastThrower]]
    });
};

// 复用寒冰喷射的蓝色粒子、减速曲线、冷量换算及停发逻辑。
QJ.MPMZ.tl.ex_SlimeColdStreamBlastThrower = function() {
    const frost = QJ.MPMZ.tl.ex_frostFlameBullet;
    const hit = QJ.MPMZ.tl.ex_SlimeColdStreamBlastHit;
    const speed = `0|${12 + Math.randomInt(6)}~12/12~18/5~12/0~999|0`;
    return QJ.MPMZ.Shooter_ArcRange(['S', this.data.Angle + 0.25], {
        // 使用独立技能组，避免被玩家冰地板误判为法杖寒冰喷射的连携。
        groupName: ['Flame', 'slimeColdStream', 'ice'],
        eid: this.data.eid,
        nonPlayerDamage: true,
        damage: 4,
        // 按对玩家的基础魔法伤害换算，避免继承玩家的魔攻、冻结率或被动。
        iceCold: Math.round(4 * frost.coldPerDamage),
        position: [['S', this.inheritX()], ['S', this.inheritY()]],
        img: 'null1', opacity: 0,
        moveType: ['S', speed],
        anchor: [0.5, 0.5],
        collisionBox: ['C', 24],
        z: 'E',
        existData: [
            {t: ['R', [254, 255]]},
            // 42帧后失速，保留载体至90帧，容纳最长0.42秒的粒子淡出。
            {t: ['Time', 90]},
            {t: ['P'], a: ['F', hit, [false]], p: [3, false, true],
                c: ['S', '!!this.data.frostFlameParticleId && !this._iceQuenched && !this._frostFlameParticleFading && !QJ.MPMZ.tl.ex_playerBulletPhasing()']},
            {t: ['G', ['"enemy"', '"object"']], a: ['F', hit, [true]], p: [3, false, true],
                c: ['S', '!!this.data.frostFlameParticleId && !this._iceQuenched && !this._frostFlameParticleFading && Math.random() > 0.8']}
        ],
        moveF: [
            [1, 0, frost, [{frostFlameParticleSetup: true}]],
            [1, 0, frost, [{frostFlameParticleFade: true}]]
        ]
    // 保留窄束喷射，补偿ArcRange不包含右端点的半个间隔。
    }, -0.5, 0.5, 2, 0.5, 0.8, 1.2);
};

// 寒流保留自身的冻结参数；部分冷量被火焰消耗时，按剩余比例衰减伤害。
QJ.MPMZ.tl.ex_SlimeColdStreamBlastHit = function(toEvent, args) {
    if (!this.data.frostFlameParticleId || this._iceQuenched || this._frostFlameParticleFading) return;
    let damage = toEvent ? 1 : this.data.damage;
    if (this._iceColdMax > 0) damage = Math.max(1, Math.floor(damage * this._iceCold / this._iceColdMax));
    if (toEvent) {
        QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage, {
            nonPlayerDamage: true, immuneItself: this.data.eid,
            magicAttack: true, orbitingDamage: true,
            noHitEffect: true, noDurLoss: true, specifyAddedStatus: true,
            addedStatusType: 9, addedStatusChance: 200
        }, args);
    } else {
        QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 2, 9, 1, 2);
    }
};

// 二方向动画序列的朝向：素材第 1 行朝右、第 2 行朝左(左右镜像)，朝上/朝下时沿用贴图上一次的左右。
// 朝右返回 1、朝左返回 -1；不是二方向动画序列的事件一律返回 1。
QJ.MPMZ.tl.ex_shadowFacingSign = function(event) {
	if (!event || event._drill_EASe_type !== "2dir") return 1;
	const d = event.direction();
	if (d === 4) return -1;
	if (d === 6) return 1;
	const sprite = SceneManager._scene?._spriteset?.findTargetSprite?.(event);
	return sprite?._drill_EASe_lastSpriteDir === 4 ? -1 : 1;
};

//影子作成
// extra.mirrorX：手动开启。二方向动画序列的事件人物在帧里不居中时用，
//   OffsetX 按“朝右”的素材量，朝左时自动取反；对其他事件无效。不传时 OffsetX 固定不翻转。
//   用法：QJ.MPMZ.tl.ex_objectShadowGeneration.call(event, OffsetX, OffsetY, scale, {mirrorX: true})
QJ.MPMZ.tl.ex_objectShadowGeneration = function(OffsetX, OffsetY, Scale, extra = {}) {

    if (!this) return;
    let eid = this._eventId;
    let offsetXCode = OffsetX && extra.mirrorX
        ? `${OffsetX} * QJ.MPMZ.tl.ex_shadowFacingSign($gameMap.event(${eid}))`
        : `${OffsetX}`;
    // [Shiroin 2026-11-17] 影子每帧都要重算位置(moveType D)。偏移是普通数字时改用 QJ 自带的 'E' 类型：
    //   同样取 screenShootX/YQJ()+偏移，但不再每帧 eval 字符串；第 4 参是事件不存在时的后备位置
    //   (只在那时求值)，与原脚本回落到 displayX/Y 的结果逐位相同。
    //   镜像影子的 X 偏移随朝向变、偏移不是有限数字(原脚本会算出 NaN 再归零)时，保留原脚本。
    const plainOffset = v => typeof v === 'number' && Number.isFinite(v);
    let posX = !(OffsetX && extra.mirrorX) && plainOffset(OffsetX)
        ? ['E', eid, OffsetX, ['S', '$gameMap.displayX()']]
        : ['S', `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() + ${offsetXCode} : $gameMap.displayX()`];
    let posY = plainOffset(OffsetY)
        ? ['E', eid, OffsetY, ['S', '$gameMap.displayY()']]
        : ['S', `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() + ${OffsetY} : $gameMap.displayY()`];
	let deadCode = `$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`;
	let tag = `shadow${eid}`;
	if ($gameMap.getGroupBulletListQJ(tag).length > 0) return;

    QJ.MPMZ.Shoot({
        img:"Shadow1",
        position:[posX,posY],
		groupName:['shadow', tag],
		opacity:1,
        initialRotation:0,   // 原为 ['S',0]，每帧求值结果同为 0，改数字后不再走 eval
		scale:Scale,
        imgRotation:['F'],
        moveType:['D',true],
		blendMode:0,
        existData:[   
		   { t: ['S', `!$gameMap.event(${eid})`, true], c:['T',10,10,true] },
		   { t: ['S', deadCode, true], c:['T',10,10,true] },
		],
		z:"E",
    });
		
};

// 通用死亡烟雾：事件原地炸成一团烟，身体在烟下淡出。事件里写 QJ.MPMZ.tl.ex_poofDeath.call(this, {look: 'sacabambaspis'});
// look 是 src/poof.js 的配色表，省略用默认紫灰；scale 默认等于角色缩放，让烟的像素和贴图一样大，身体大过约54素材像素时要传更大的值。
// 烟团自动对准贴图中心（动画序列的锚点有的在脚底、有的在中心），x/y 是在此基础上的像素偏移。
// 特效挂在独立子弹上，事件删除后继续播完（1.6秒）。身体淡出必须走 Drill 消失动作且不短于16帧：
// BOSS王冠等靠 drill_EFOE_isPlaying 判断主人消失（RoyalDecreeMark 每16帧看一次）。
// 点金术金像要交给金像碎裂，PixelFX 不可用时同样退回挤扁。返回是否播放了烟雾。
QJ.MPMZ.tl.ex_poofDeath = function(extra = {}) {
	const event = $gameMap.event(extra.eid ?? this._eventId);
	if (!event) return false;
	// 位置取事件：画面外的精灵不刷新，坐标是旧的。
	const sprite = SceneManager._scene?._spriteset?.findTargetSprite?.(event);
	const scale = extra.scale ?? Math.abs(sprite?.scale.x ?? 1);
	const center = sprite ? (0.5 - sprite.anchor.y) * sprite._frame.height * Math.abs(sprite.scale.y) : 0;
	let played = false;
	if (!event._oldGroup && !event._fehuCurrencyOnly && globalThis.ShiroinPixelFX?.shoot) {
		try {
			played = !!ShiroinPixelFX.shoot('poof', {
				look: extra.look, scale, stream: true, removeOnEnd: true
			}, {
				// 烟团中心在特效原点上方17素材像素
				position: [['S', event.screenX() + (extra.x ?? 0)], ['S', event.screenY() + center + 17 * scale + (extra.y ?? 0)]],
				initialRotation: ['S', 0], imgRotation: ['F'],
				// 盖住事件自己，死亡页优先级再低也要在角色层之上
				moveType: ['S', 0], z: Math.max(event.screenZ(), 3) + 0.5,
				immuneTimeStop: true,
				existData: [{t: ['Time', 180]}]
			});
		} catch (error) {
			console.warn('[ex_poofDeath] Poof 启动失败', error);
		}
	}
	if (played) event.drill_EFOE_playHidingDisappear(20);
	else event.drill_EFOE_playHidingVerticalFlat(30, 1.5, false);
	return played;
};

// 通用解体死亡：角色当前这一帧从上往下化成粉尘。事件里写 QJ.MPMZ.tl.ex_disintegrateDeath.call(this, {look: 'asaba'});
// look 是 src/disintegrate.js 的配色表，要取自角色贴图，省略是蓝紫色。身体约 101 帧散完，全程 3.4 秒；
// 特效挂在独立子弹上，事件删除后继续播完。点金术金像和 PixelFX 不可用时退回 startOpacity(fade, 0)，fade 默认 120。
// 返回是否播放了特效。
QJ.MPMZ.tl.ex_disintegrateDeath = function(extra = {}) {
	const event = $gameMap.event(extra.eid ?? this._eventId);
	if (!event) return false;
	const sprite = SceneManager._scene?._spriteset?.findTargetSprite?.(event);
	let played = false;
	if (sprite && !event._oldGroup && !event._fehuCurrencyOnly && globalThis.ShiroinPixelFX?.shoot) {
		try {
			played = !!ShiroinPixelFX.shoot('disintegrate', {
				actorFrom: event._eventId, look: extra.look, stream: true, scale: 1, removeOnEnd: true
			}, {
				eid: event._eventId,
				// 位置取事件：画面外的精灵不刷新，坐标是旧的。
				position: [['S', event.screenX()], ['S', event.screenY()]],
				scale: [sprite.scale.x, sprite.scale.y],
				initialRotation: ['S', 0], imgRotation: ['F'],
				moveType: ['S', 0], z: "E",
				immuneTimeStop: true,
				moveF: [[1, 0, QJ.MPMZ.tl.ex_disintegrateDeathBody]],
				existData: [{t: ['Time', 300]}]
			});
		} catch (error) {
			console.warn('[ex_disintegrateDeath] Disintegrate 启动失败', error);
		}
	}
	if (!played) event.startOpacity(extra.fade ?? 120, 0);
	return played;
};

// 特效从 0.32 秒（src/disintegrate.js 的 BODY_AT）起自己画全身，到点隐藏本体。
// 只隐藏一次：事件删除后编号可能被新生成的事件复用，特效还要再播一阵。
QJ.MPMZ.tl.ex_disintegrateDeathBody = function() {
	if (this.data.bodyHidden || ShiroinPixelFX.elapsed(this) < 0.32) return;
	this.data.bodyHidden = true;
	$gameMap.event(this.data.eid)?.setOpacity(0);
};

QJ.MPMZ.tl.ex_fireTrapArrow = function() {

    let posX = this.inheritX() - 432;
    let posY = this.inheritY(); 
	let angle = 90;
	
	if (Math.randomInt(101) > 0) {
		posX += 864;
		angle = 270;
	}
	
    let damage = 1;
	
    QJ.MPMZ.Shoot({
        groupName:['bullet'],
		collisionBox:['auto'],
        img:"weapon/weaponBullet101",
		moveType:['S','0|20~60/12~999|12'],
        position:[['S',posX],['S',posY]],
		initialRotation:['S',angle],
        imgRotation:['F'],
		afterImage:null,
		z:"E",
        existData:[  
			 {t:['Time',180]},
			 {t:['R',[255]],c:['S','this.time > 10']},	
		     {t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[damage,{nonPlayerDamage:true,noDurLoss:true}]]},
			 {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage,1]],p:[-1,false,true]},
			 
		 ],		
    });
	
};

//邪恶斗篷-巨口吞噬
QJ.MPMZ.tl.evilCloakDevouringMaw = function() {
	
	if (!this) return;
	let eid = this._eventId; 
    let posX = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxXShowQJ():0`;
    let posY = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxYShowQJ():0`;
    let enemyId = $gameSelfVariables.value([$gameMap.mapId(), eid, 'enemyId']);
	let enemy = $dataEnemies[enemyId];
	if (!enemy) enemy = $dataEnemies[39];
    let damage = enemy.params[2]; 
	    damage += 15 + Math.floor(damage * Math.random());
	
	let angle = 90;
	const blind = QJ.MPMZ.tl.ex_enemyBlindShift($gameMap.event(eid));   // 致盲时朝它以为的位置
	if ($gameMap.event(eid).centerRealX() > $gamePlayer.centerRealX() + (blind ? blind.dx / $gameMap.tileWidth() : 0))  angle = 270;
	
    QJ.MPMZ.Shoot({
        position:[['S',posX],['S',posY]],
        initialRotation:['S',angle],
        moveType:['D',true],
		anchor:[0.5,0.85],
		imgRotation:['F'],
		collisionBox:['R', 25, 55],
        existData:[
			{t:['Time',25]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage,1,6,40,2,2]],p:[-1,false,true],c:['T',0,15,true]},
			//{t:['P'],a:['S',"console.log('yyyyy')"],p:[-1,false,true],c:['T',0,15,true]},
        ],
    });	
	
};


//恐惧
QJ.MPMZ.tl.ex_enemyInFear = function(target, extra={playSound:true}) {

	  if (target instanceof Game_Event) {
	     if(target?._canBeAlerted){
			 target.requestBalloon(7);
			 target._alertTimer = 0; 
			 target._enemyState = 3;
			 target._fleeSpeed = 28;
			 
             if (extra.playSound) {
				 let seNames = "034myuu_YumeSE_MassageGag01";
				 let randomPitch = Math.randomInt(50) + 81;
				 AudioManager.playSe({ name: seNames, volume: 30, pitch: randomPitch, pan: 0 });
			 }
	     }
     }
};

// 积水异常状态
QJ.MPMZ.tl.ex_enemyWaterlogged = function(extra={}, args) {

    const stateName = 'Waterlogged';

    if (extra.consumeStacks) {
        const eid = this.data.eid;
        const target = $gameMap.event(eid);
        if (!target) return;
        let stacks = this.data.stacks || 0;
        target.removeSpeedFactor(stateName);
        stacks -= 1;
        if (stacks <= 0) {
            // 留下水迹
            target.removeSpeedFactor(stateName, true);
            QJ.MPMZ.tl.spawnWaterPuddle.call(this);
            this.setDead({t:['Time',0],d:[0, 20]});
        }
        return;
    }   


    if (!this || !(this instanceof Game_Event)) return;
    if (this.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(this);

    const targetId = this._eventId;
    const tagName = stateName + targetId;
    const list = $gameMap.getGroupBulletListQJ(tagName);
    this.addSpeedFactor(tagName, 0.9);
    if (list.length > 0) {
        // 目标已存在积水状态，延长时间和层数
        let BID = list[0];
        let bullet = $gameMap._mapBulletsQJ[BID];
        if (!bullet) return;
        bullet.data.stacks += 1;
    } else {
        // 生成积水的演出效果
        let Tcode = `!$gameMap.event(${targetId}) || $gameSelfSwitches.value([$gameMap.mapId(), ${targetId}, 'D'])`;
        let posX = `$gameMap.event(${targetId})?.screenBoxXShowQJ() ?? 0`;
        const posY = `($gameMap.event(${targetId})?.screenBoxYShowQJ() ?? 0) + ($gameMap.event(${targetId})?.height() ?? 0) * 20`;
        QJ.MPMZ.Shoot({
            groupName: ['enemyWaterlogged', 'Waterlogged', tagName],
			img: ['A', 196, -1],
            position: [['S', posX], ['S', posY]],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            blendMode: 0,
            eid: targetId,
            scale: 0.5,
            stacks: 1,
			anchor:[0.5, 0.5],
            moveType: ['D', true],
            collisionBox: ['C', 30],
            z: "E",
            existData: [
                { t: ['S', Tcode, true], d: [0, 20] },
            ],
            moveF: [
                [300, 300, QJ.MPMZ.tl.ex_enemyWaterlogged, [{consumeStacks: true}]]
            ]
        });
    }

};

// 湿润异常状态（12号）：水元素的水花、水箭检定成功时调用（QJ-MPMZLib-WeaponEffects.js 的 ex_elementMist.register('water')），this 为目标敌人。
// 计划效果是降低移动速度，尚未实现，现在什么都不做。可参考上面积水（ex_enemyWaterlogged）的 addSpeedFactor 写法。
QJ.MPMZ.tl.ex_enemyWet = function() {
};
