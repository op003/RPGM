//=============================================================================
//
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][装备特效模板]
 * @author 仇九
 *
 * @help 
 * 
 *
 */


//=============================================================================
// 
//=============================================================================

// 创伤救援的三种契约（技能 104 只来自这三件护甲）：
//   297 Mio的急救箱（作弊）：每天不限次数，成功率固定 90%，救回来回满血（优先于另外两件）
//   205 白金会员（姐姐）：每天只能触发一次，成功率固定 95%，救回来回满血
//   204 白金会员（妹妹）：每天不限次数，成功率看幸运和打雷（7 号状态）有效度，当天第二次起每次再乘 0.6，在 5%~99% 之间；
//       救回来只有 20% 最大体力
// 正常流程拿不到两件白金会员；都没装时（理论上不会触发）沿用旧的五五开。
QJ.MPMZ.tl.ex_nurseRescueContract = function (actor = $gameParty.leader()) {
    for (const id of [297, 205, 204]) if (actor?.hasArmor($dataArmors[id])) return id;
    return 0;
};

// 当天已经救过几次（真正开始治疗才算；召唤因地形失败不算）。$gameSystem.day() 到 9999 才会回绕。
QJ.MPMZ.tl.ex_nurseRescueUsesToday = function () {
    const uses = $gameSystem._nurseRescueUses;
    return uses?.day === $gameSystem.day() ? uses.count : 0;
};

// 公共事件 325 开头调用：205 号当天已经救过就不再召唤，按正常死亡处理。
QJ.MPMZ.tl.ex_nurseRescueAvailable = function () {
    return QJ.MPMZ.tl.ex_nurseRescueContract() !== 205 || QJ.MPMZ.tl.ex_nurseRescueUsesToday() < 1;
};

// 这一次救援的成功率（0~1）。
QJ.MPMZ.tl.ex_nurseRescueSuccessRate = function (actor = $gameParty.leader()) {
    switch (QJ.MPMZ.tl.ex_nurseRescueContract(actor)) {
    case 297: return 0.9;
    case 205: return 0.95;
    case 204: {
        // 基准：幸运 40、打雷有效度 100% 时 45%。两项各自最多把基准变成 3 倍，乘算，最高 405%。
        // 幸运 40→999 线性从 ×1 到 ×3（只装 204 时幸运约 63，×1.05）。
        const luk = Math.min(999, actor.luk);
        const byLuck = Math.max(0, 1 + 2 * (luk - 40) / (999 - 40));
        // 打雷有效度 100%→0% 线性从 ×1 到 ×3（安全手套 1% 约 ×3，妖精女王的晶翼 40% ×2.2）；
        // 高于 100% 时按有效度除（千鸟 200% ×0.5）。完全免疫按 0% 算。
        const thunder = actor.isStateResist(7) ? 0 : actor.stateRate(7);
        const byThunder = thunder <= 1 ? 3 - 2 * thunder : 1 / thunder;
        // 当天第二次起每次再乘 0.6（405% 时依次 405、243、146、87.5、52.5%……），最后夹在 5%~99%。
        const rate = 0.45 * byLuck * byThunder * Math.pow(0.6, QJ.MPMZ.tl.ex_nurseRescueUsesToday());
        return Math.min(0.99, Math.max(0.05, rate));
    }
    default: return 0.5;
    }
};

// 公共事件 325 结算治疗结果时调用：先按当天已用次数算成功率，再记下这一次，返回 "Success" 或 "Failure"。
QJ.MPMZ.tl.ex_rollNurseRescue = function () {
    const rate = QJ.MPMZ.tl.ex_nurseRescueSuccessRate();
    const day = $gameSystem.day();
    $gameSystem._nurseRescueUses = { day, count: QJ.MPMZ.tl.ex_nurseRescueUsesToday() + 1 };
    const result = Math.random() < rate ? "Success" : "Failure";
    // 测试时在控制台看最近一次的结算
    $gameMap.chahuiMapTemp.nurseRescueRoll = { contract: QJ.MPMZ.tl.ex_nurseRescueContract(), rate, result };
    return result;
};

// 公共事件 325 救活后（已解除死亡状态）调用：按契约设定体力。205、297 回满，204 为 20% 最大体力，都没有时沿用旧的 +259。
QJ.MPMZ.tl.ex_nurseRescueHeal = function (actor = $gameParty.leader()) {
    const contract = QJ.MPMZ.tl.ex_nurseRescueContract(actor);
    if (!contract) return actor.gainHp(259);
    actor.setHp(Math.max(1, Math.ceil(actor.mhp * (contract === 204 ? 0.2 : 1))));
};

// 死在水里（区域 8）、熔浆上（<Lava Terrain> 地图的区域 250）或掉进熔浆时，护士救援必定失败。
QJ.MPMZ.tl.ex_nurseRescueTerrainBlocked = function () {
    const region = $gameMap.regionId(Math.floor($gamePlayer.centerRealX()), Math.floor($gamePlayer.centerRealY()));
    return region === 8 || (($dataMap?.note || "").includes("<Lava Terrain>") && region === 250)
        || $gameStrings.value(20).trim() === "掉入熔浆";
};

// 创伤救援小组：浅羽贴近玩家，澪在对侧寻找空位；返回是否成功生成两人。
// maxDistance 只控制澪的搜索距离；insetPixels 控制两人向玩家靠近的像素数。
// 地形不允许（水里、熔浆上，或附近没有足够的空地）时返回 false，但照样在玩家两侧播放召唤光柱：
// 写到一半光柱变红、人像故障消失（见 ex_nurseRescueFailTick），公共事件 325 的等待循环会等它演完。
QJ.MPMZ.tl.ex_spawnNurseRescueTeam = function (maxDistance = 6, insetPixels = 12) {
    const map = $gameMap;
    const temp = map.chahuiMapTemp;
    const inset = insetPixels / map.tileWidth();
    const px = $gamePlayer._realX + $gamePlayer.offsetX();
    const py = map.roundY($gamePlayer._realY + $gamePlayer.offsetY());
    const directions = [2, 4, 6, 8];
    temp.NurseAsaba = 0;
    temp.NurseMio = 0;
    temp.NurseTurner = 0;

    // 当前两个护士模板的 DotMove 占地都是 1×1，无显示偏移。
    const pass = (x, y, d) => {
        x = map.roundX(x);
        y = map.roundY(y);
        if (!map.isValid(x, y)) return false;
        const region = map.regionId(x, y);
        if (region === 254 || region === 255) return false;
        if (region && map.restrictEventRegions().includes(region)) return false;
        return (region !== 0 && map.allowEventRegions().includes(region)) || map.isPassable(x, y, d);
    };
    const floorClear = (x, width) => {
        const left = Math.floor(x);
        const right = Math.ceil(x + width - 0.000001) - 1;
        const top = Math.floor(py);
        const bottom = Math.ceil(py + 1 - 0.000001) - 1;
        for (let tx = left; tx <= right; tx++) {
            for (let ty = top; ty <= bottom; ty++) {
                if (!directions.some(d => pass(tx, ty, d))) return false;
                if (tx < right && (!pass(tx, ty, 6) || !pass(tx + 1, ty, 4))) return false;
                if (ty < bottom && (!pass(tx, ty, 2) || !pass(tx, ty + 1, 8))) return false;
            }
        }
        return true;
    };

    // 先确定翻面人选，再安排她站左侧；浅羽始终保持贴近玩家。
    const fx = globalThis.ShiroinPixelFX;
    const blocked = QJ.MPMZ.tl.ex_nurseRescueTerrainBlocked();
    let pair = null;
    for (let distance = 1; distance <= maxDistance && !pair && !blocked; distance++) {
        const asabaDistance = Math.abs(1 - inset) * map.tileWidth();
        const mioDistance = Math.abs(distance - inset) * map.tileWidth();
        const asabaTurns = asabaDistance <= 32.000001 && mioDistance <= 32.000001
            ? Math.random() > 0.5 : asabaDistance <= mioDistance;
        const side = asabaTurns ? -1 : 1;
        const ax = map.roundX(px + side * (1 - inset));
        const mx = map.roundX(px - side * (distance - inset));
        // 循环地图也必须保持两人的相对方向，不能绕一圈选到背后。
        if (Math.abs(map.deltaX(mx, ax) + side * (distance + 1 - 2 * inset)) > 0.000001) continue;
        // 忽略事件、队友和载具占位，只检查墙体和地形通行性。
        const left = side < 0 ? px - 1 + inset : px - distance + inset;
        if (floorClear(left, distance + 2 - 2 * inset)) {
            pair = { ax, mx, direction: side < 0 ? 6 : 4, asabaTurns };
        }
    }
    // 召唤失败：两人不管地形，照样站到玩家紧邻的两侧，只为播放失败光柱；没有 PixelFX 就什么都不演。
    const fail = !pair;
    if (fail) {
        if (!fx?.startPrepared) return false;
        const sides = Math.random() > 0.5 ? [-1, 1] : [1, -1];
        // 地图边上优先选两人都落在地图内的一侧。
        const inside = side => [side, -side].every(s =>
            map.isValid(Math.floor(map.roundX(px + s * (1 - inset))), Math.floor(py)));
        const side = sides.find(inside) ?? sides[0];
        pair = { ax: map.roundX(px + side * (1 - inset)), mx: map.roundX(px - side * (1 - inset)),
            direction: side < 0 ? 6 : 4, asabaTurns: side < 0 };
    }

    const spawn = (templateId, x, direction) => {
        const id = map.spawnEventQJ(1, templateId, x, py, false, {
            _opacity: 0,
            _nurseRescuePreparing: !!globalThis.ShiroinPixelFX?.startPrepared,
            _nurseRescueEntrance: 'fade',
            _direction: direction
        });
        if (!id) return 0;
        const event = map.event(id);
        // 只改本次生成副本；切到第二页、退场页也保留正确朝向。
        for (const page of event.event().pages) page.image.direction = direction;
        // 默认播放状态节点“待机”（待机→眨眼→待机循环），而不是同名的单个状态元。
        // 换页时序列号不变，Drill 不会重建控制器，节点会一直保留。
        event.drill_EASe_setStateNode?.("待机");
        return id;
    };
    temp.NurseAsaba = spawn(122, pair.ax, pair.direction);
    if (!temp.NurseAsaba) return false;
    temp.NurseMio = spawn(123, pair.mx, 10 - pair.direction);
    if (!temp.NurseMio) {
        map.clearSpawnEventQJ(temp.NurseAsaba);
        temp.NurseAsaba = 0;
        return false;
    }
    temp.NurseTurner = pair.asabaTurns ? temp.NurseAsaba : temp.NurseMio;
    // 两人都已落位，再在同一帧分别播放；模板第一页据此选择光柱或原淡入。
    // 失败时播放 '-fail' 录像（js/libs/pixelfx-worker/nurse-respawn-fail.js）。
    if (fx?.startPrepared) {
        temp.nurseRescuePrepareTicks = 0;
        for (const id of [temp.NurseAsaba, temp.NurseMio]) {
            const nurse = map.event(id);
            const name = id === temp.NurseAsaba ? 'asaba' : 'mio';
            try {
                nurse._nurseRescueBeamId = fx.play("nurseRescueBeam:" + id, "respawn-beam", {
                    eventId: id, onCharacter: true, immuneTimeStop: true, prepare: true,
                    nurseTake: name + nurse.direction() + (fail ? '-fail' : '')
                });
            } catch (error) {
                console.warn("[创伤救援小组] 护士召唤光柱未能启动", id, error);
            }
        }
    }
    if (fail) QJ.MPMZ.tl.ex_startNurseRescueFail();
    return !fail;
};

// 召唤失败演出：由一颗隐形子弹每帧推进，公共事件没在等它（比如还是旧版 325）也能演完并清掉两人。
QJ.MPMZ.tl.ex_startNurseRescueFail = function () {
    $gameMap.chahuiMapTemp.nurseRescueFail = { ticks: 0, started: 0, cue: 0, frame: -1 };
    QJ.MPMZ.Shoot({
        img: '', position: [0, 0], initialRotation: 0, moveType: ['S', 0], opacity: 0,
        existData: [], groupName: ['nurseRescueFail'], collisionBox: ['C', 1], isPluginObject: true,
        immuneTimeStop: true, moveF: [[0, 0, QJ.MPMZ.tl.ex_nurseRescueFailTick]]
    });
};

// 等两段失败光柱录像加载好后同时开播，按光柱的播放时间放音效、切表情，演完删掉两人。
// 驱动子弹和公共事件 325 的等待循环都会调用，每帧只推进一次。
QJ.MPMZ.tl.ex_nurseRescueFailTick = function () {
    // 光柱变红的时间（秒），烘焙录像时写进 nurse-respawn-fail.js（src/respawn-fail.js 的 FAIL_FRAME）。
    const cues = globalThis.ShiroinNurseBeamFailCues || { fail: 36 / 30, collapse: 103 / 30 };
    const temp = $gameMap.chahuiMapTemp, st = temp?.nurseRescueFail;
    if (!st) {
        if (typeof this?.setDead === 'function') this.setDead();
        return;
    }
    if (st.frame === Graphics.frameCount) return;
    st.frame = Graphics.frameCount;
    st.ticks++;
    const fx = globalThis.ShiroinPixelFX;
    const nurses = [temp.NurseAsaba, temp.NurseMio].map(id => $gameMap.event(id));
    const ids = nurses.map(n => n?._nurseRescueBeamId);
    if (!st.started) {
        let result = 'failed';
        try {
            if (fx?.startPrepared && ids.every(Boolean)) result = fx.startPrepared(ids);
        } catch (error) {
            console.warn('[创伤救援小组] 播放召唤失败光柱出错', error);
        }
        // 录像第一次加载最多等 5 秒（300 帧），等不到就不演了。
        if (result === 'pending' && st.ticks < 300) return;
        temp.nurseRescueEntranceResult = { result, ids, waited: st.ticks, failed: true };
        if (result !== 'started') {
            console.warn('[创伤救援小组] 召唤失败光柱未能播放（' + result + '）', ids);
            QJ.MPMZ.tl.ex_endNurseRescueFail();
            return;
        }
        st.started = st.ticks;
        // 人像由光柱自己画，角色本体由 PixelFX 隐藏，演完也不会露出来。
        for (const nurse of nurses) nurse?.setOpacity(255);
        QJ.MPMZ.tl.ex_startNurseBeamGlow(true);
        return;
    }
    const time = Math.max(0, ...ids.map(id => fx?.elapsed(id) || 0));
    // 光柱变红、故障动画开始：蜂鸣和杂音一起响。
    if (st.cue < 1 && time >= cues.fail) {
        st.cue = 1;
        AudioManager.playSe({ name: '012myuu_YumeSE_SystemBuzzer01', volume: 75, pitch: 100, pan: 0 });
        AudioManager.playSe({ name: 'Noise', volume: 55, pitch: 70, pan: 0 });
        // 光柱里的人像会换成这两个状态的帧（已烘焙进录像），本体同步切换。
        $gameMap.event(temp.NurseMio)?.drill_EASe_setSimpleStateNode?.(["惊讶"]);
        $gameMap.event(temp.NurseAsaba)?.drill_EASe_setSimpleStateNode?.(["无语"]);
    }
    // 两段光柱都播完（或被清掉）就收尾；最多 10 秒，防止卡住死亡流程。
    if (ids.some(id => id && fx?.bullet(id)) && st.ticks - st.started < 600) return;
    QJ.MPMZ.tl.ex_endNurseRescueFail();
};

QJ.MPMZ.tl.ex_endNurseRescueFail = function () {
    const map = $gameMap, temp = map.chahuiMapTemp, fx = globalThis.ShiroinPixelFX;
    for (const key of ['NurseAsaba', 'NurseMio']) {
        const nurse = map.event(temp[key]);
        if (nurse) {
            nurse.setOpacity(0);
            const id = nurse._nurseRescueBeamId;
            if (id && fx?.bullet(id)) fx.stop(id);
            map.clearSpawnEventQJ(temp[key]);
        }
        temp[key] = 0;
    }
    temp.NurseTurner = 0;
    delete temp.nurseRescuePrepareTicks;
    delete temp.nurseRescueFail;
    for (const i of map.getGroupBulletListQJ('nurseRescueFail')) map.bulletQJ(i)?.setDead();
};

// 公共事件 325 每逻辑帧调用一次。等待期间两人保持透明；成功或回退同时放行。
// 召唤失败时等失败演出放完才放行，之后 325 号因 nurseRescueReady 为 false 中止。
QJ.MPMZ.tl.ex_startNurseRescueEntrance = function () {
    const temp = $gameMap.chahuiMapTemp;
    if (temp.nurseRescueFail) {
        QJ.MPMZ.tl.ex_nurseRescueFailTick();
        return !temp.nurseRescueFail;
    }
    const nurses = [temp.NurseAsaba, temp.NurseMio].map(id => $gameMap.event(id));
    if (!nurses.some(n => n?._nurseRescuePreparing)) return true;
    const fx = globalThis.ShiroinPixelFX;
    const ids = nurses.map(n => n?._nurseRescueBeamId);
    let result = 'failed';
    try {
        if (fx?.startPrepared && ids.every(Boolean)) result = fx.startPrepared(ids);
    } catch (error) {
        console.warn('[创伤救援小组] 播放召唤光柱失败', error);
    }
    // 素材缺失或 Worker 不响应时仍能救援；给冷启动最多 5 秒（300 个逻辑帧）。
    if (result === 'pending' && ++temp.nurseRescuePrepareTicks < 300) return false;
    temp.nurseRescueEntranceResult = {result, ids, waited:temp.nurseRescuePrepareTicks};
    if (result !== 'started') {
        const reason = result === 'pending' ? '准备超时' : '光柱实例不可用';
        console.warn('[创伤救援小组] ' + reason + '，护士淡入', ids);
    }
    for (const nurse of nurses) {
        if (!nurse) continue;
        delete nurse._nurseRescuePreparing;
        if (result === 'started') {
            nurse._nurseRescueEntrance = 'beam';
            nurse.setOpacity(255);
        } else {
            const id = nurse._nurseRescueBeamId;
            if (id && fx?.bullet(id)) fx.stop(id);
            delete nurse._nurseRescueBeamId;
        }
    }
    delete temp.nurseRescuePrepareTicks;
    if (result === 'started') QJ.MPMZ.tl.ex_startNurseBeamGlow(false);
    return true;
};

// 召唤光柱的自发光（Shiroin_GpuLighting）：挂在两位护士事件上，一颗隐形子弹每帧按光柱的播放时间更新，光柱放完就关。
// 光柱子弹本身停在地图原点（画面挂在护士精灵上），所以不能用 setBulletGlow。每人三盏光：
// 脚底光池、光柱光带（从脚底竖直往上的光束，锥顶放得很远，两边近乎平行）、扫描光（跟着扫描线从脚爬到头顶）。
// 成功：青绿（respawn-beam 色阶 #45d1a8 提亮），砸下时一闪，扫描光爬到头顶，写完人像中心一闪，光柱从底部抽走时光带跟着上移淡出。
// 失败：变红前和成功一样（时间轴更慢）；变红第一帧爆闪，第二帧闪回一点青色，之后红光在故障段乱跳、偶尔掉暗，
// 扫描光卡在半身抖，RETRY 往上挣一下又被打回；崩散时光带收窄变暗，光柱消失的那几帧光也灭，收成线后全灭。
QJ.MPMZ.tl.ex_startNurseBeamGlow = function (fail) {
    if (!globalThis.ShiroinGpuLighting?.setEventGlow) return;
    for (const i of $gameMap.getGroupBulletListQJ('nurseBeamGlow')) $gameMap.bulletQJ(i)?.setDead();
    QJ.MPMZ.Shoot({
        img: '', position: [0, 0], initialRotation: 0, moveType: ['S', 0], opacity: 0,
        existData: [], groupName: ['nurseBeamGlow'], collisionBox: ['C', 1], isPluginObject: true,
        immuneTimeStop: true, moveF: [[0, 0, QJ.MPMZ.tl.ex_nurseBeamGlowTick, [!!fail]]]
    });
};
QJ.MPMZ.tl.ex_nurseBeamGlowTick = function (fail) {
    const lighting = globalThis.ShiroinGpuLighting, fx = globalThis.ShiroinPixelFX, temp = $gameMap.chahuiMapTemp;
    let playing = false;
    for (const [key, name] of [['NurseAsaba', 'asaba'], ['NurseMio', 'mio']]) {
        const nurse = $gameMap.event(temp?.[key]), id = nurse?._nurseRescueBeamId;
        if (!nurse) continue;
        const on = !!(id && fx?.bullet(id));
        playing ||= on;
        const lights = on ? QJ.MPMZ.tl.ex_nurseBeamGlow.at(fx.elapsed(id), fail, name) : null;
        if (lights || nurse._nurseBeamGlow) lighting?.setEventGlow(nurse, lights);
        nurse._nurseBeamGlow = !!lights;
    }
    if (!playing) this.setDead();
};
QJ.MPMZ.tl.ex_nurseBeamGlow = {
    colors: { beam: '#60f5cc', scan: '#c0ffec', red: '#ff3a44' },
    // 两段光柱的时间轴，抄自 vendor/src/fx/spawn/respawn-beam.js 和 src/respawn-fail.js（测试会查）：秒；失败段按 30fps 帧计
    beam: { SLAM: 0.32, WRITE0: 0.4, WRITE: 0.95, LIFT: 1.47 },
    fail: {
        SLAM: 0.42, WRITE0: 0.5, WRITE: 1.4, FAIL_FRAME: 36, RETRY: 52, COLLAPSE: 67, GONE: 79,
        BURSTS: [[0, 4, 0.75], [15, 17, 0.8], [27, 31, 0.85], [40, 43, 0.8], [52, 56, 0.9], [67, 79, 1]],
        BEAM_OFF: [69, 72, 75, 77]
    },
    // 烘焙用的人像高度、脚底比格子底边高多少（录像的 footY），像素
    body: { asaba: { h: 51, foot: -6 }, mio: { h: 57, foot: -4 } },
    flat: { core: 0, flicker: false, falloff: 1, height: 0, shine: 0 },
    // 光柱第 t 秒的三盏光（setEventGlow 的数组）；全暗时返回 null
    at(t, fail, name) {
        const T = fail ? this.fail : this.beam, B = this.body[name] || this.body.asaba, C = this.colors;
        const clamp01 = v => Math.min(1, Math.max(0, v));
        const smooth = (a, b) => { const q = clamp01((t - a) / (b - a)); return q * q * (3 - 2 * q); };
        const feet = 24 + B.foot;                          // 光心默认在角色图中心（脚底往上半格），换算到脚底
        const done = T.WRITE0 + T.WRITE;
        let color = C.beam, scanColor = C.scan, lift = 0, narrow = 1;
        // 落下前地上的引导标记微微亮起；光柱落下后常亮，砸下时一闪，跟着光柱宽度一起抖
        let pool = 0.3 * smooth(0, T.SLAM * 0.7), strip = 0;
        if (t >= T.SLAM - 0.07) {
            const slam = t >= T.SLAM ? Math.exp(-(t - T.SLAM) * 7) : 0, shimmer = 0.94 + 0.06 * Math.sin(t * 40);
            pool = (1 + 1.2 * slam) * shimmer;
            strip = (smooth(T.SLAM - 0.07, T.SLAM) + 0.8 * slam) * shimmer;
        }
        // 扫描光：从脚底爬到头顶（ease.inOutSine，和扫描线同一条曲线）
        let scanK = t > T.WRITE0 - 0.05 && t < done ? 0.8 * smooth(T.WRITE0 - 0.05, T.WRITE0 + 0.1) : 0;
        let scanY = -(0.5 - 0.5 * Math.cos(Math.PI * clamp01((t - T.WRITE0) / T.WRITE))) * (B.h + 2);
        if (!fail) {
            if (t >= done) { scanK = 0.9 * Math.exp(-(t - done) * 6); scanY = -B.h / 2; }   // 写完：人像中心一闪
            const k = 1 - smooth(T.LIFT, T.LIFT + 0.35);   // 光柱从底部抽走、变细
            lift = -150 * clamp01((t - T.LIFT) / 0.4) ** 3;
            pool *= k;
            strip *= k;
        } else if (t >= T.FAIL_FRAME / 30 - 1e-6) {
            const g = Math.floor((t - T.FAIL_FRAME / 30) * 30 + 1e-4);
            const hash = i => { const s = Math.sin((g + 1) * 12.9898 + i * 78.233) * 43758.5453; return s - Math.floor(s); };
            color = scanColor = g === 1 ? QJ.MPMZ.tl.ex_mixHexColor(C.beam, C.red, 0.35) : C.red;   // 第二帧闪回一点青色
            const burst = T.BURSTS.find(([a, b]) => g >= a && g <= b);
            let k = g === 0 ? 1.6 : 0.85 + 0.05 * Math.sin(g * 2.7);
            if (burst && g) k *= hash(1) < 0.25 * burst[2] ? 0.25 : 0.7 + 0.8 * hash(2) * burst[2];
            const fold = clamp01((g - T.COLLAPSE) / (T.GONE - T.COLLAPSE)) ** 3;
            narrow = 1 - 0.85 * fold;
            k *= narrow;
            if (T.BEAM_OFF.includes(g) || g > T.GONE) k = 0;
            pool = strip = k;
            // 扫描线卡在半身（FAIL 正好是扫描到一半）发抖；RETRY 往上挣 10px 又被打回
            const jam = -(B.h + 2) / 2;
            scanY = g >= T.RETRY && g <= T.RETRY + 4 ? jam - 10 * Math.sin(Math.PI * (g - T.RETRY) / 4) : jam + (hash(3) - 0.5) * 4;
            scanK = g < T.COLLAPSE ? 0.6 * k : 0;
        }
        if (Math.max(pool, strip, scanK) < 0.01) return null;
        return [
            { ...this.flat, color, radius: 90, gain: 0.5 * pool, offsetY: feet },
            { ...this.flat, color, radius: 150 + lift, gain: 0.55 * strip, offsetY: feet + lift,
              beam: { angle: 270, spread: 3, back: 420 * Math.max(0.15, narrow), soft: 0.7, rise: 6, riseFrom: 0 } },
            { ...this.flat, color: scanColor, radius: 40, gain: 0.6 * scanK, offsetY: feet + scanY }
        ];
    }
};
QJ.MPMZ.tl.ex_mixHexColor = function (a, b, k) {
    const ca = parseInt(a.slice(1), 16), cb = parseInt(b.slice(1), 16);
    const ch = s => Math.round(((ca >> s) & 255) + (((cb >> s) & 255) - ((ca >> s) & 255)) * k);
    return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
};

// 翻面分支读取生成时确定的人选，避免演出中重新随机导致站位不符。
QJ.MPMZ.tl.ex_nurseAsabaTurnsPlayer = function () {
    const temp = $gameMap.chahuiMapTemp;
    return temp.NurseTurner > 0 && temp.NurseTurner === temp.NurseAsaba;
};

// 澪把 AED 抛给浅羽：固定飞行 40 帧，和公共事件的接取音效同步。
QJ.MPMZ.tl.ex_throwNurseAED = function (arcHeight = 72) {
    const map = $gameMap;
    const mio = map.event(map.chahuiMapTemp.NurseMio);
    const asaba = map.event(map.chahuiMapTemp.NurseAsaba);
    if (!mio || !asaba) return;
    // 手部位置：朝向前方 10px、脚底上方 16px。
    const fromHand = mio.direction() === 4 ? -10 : 10;
    const toHand = asaba.direction() === 4 ? -10 : 10;
    const dx = map.deltaX(asaba.screenX() / map.tileWidth(), mio.screenX() / map.tileWidth())
        * map.tileWidth() + toHand - fromHand;
    const dy = map.deltaY(asaba.screenY() / map.tileHeight(), mio.screenY() / map.tileHeight())
        * map.tileHeight();
    return QJ.MPMZ.Shoot({
        img: 'AED', groupName: ['NurseAED'],
        position: [['S', mio.screenX() + fromHand], ['S', mio.screenY() - 35]],
        initialRotation: ['S', 0], imgRotation: ['S', 0],
        anchor: [0.5, 0.5], scale: 1.2, z: 11,
        immuneTimeStop: true,
        // F 轨迹在初始角度 0 时，第一项是向上距离，第二项是向右距离。
        moveType: ['F', `${4 * arcHeight}*(t/40)*(1-t/40)-(${dy})*(t/40)`, `${dx}*(t/40)`],
        existData: [{ t: ['Time', 40] }]
    });
};

// 67 号地图首次急救（9 号事件）：澪从衣服里掏出大锤（40 号武器的图标）抛给浅羽，浅羽跳起来砸床上的玩家。
// step：'raise' 澪举锤 / 'throw' 抛给浅羽 / 'catch' 浅羽接住 / 'heave' 使劲举起 / 'smash' 跳起砸下。
// 每一步先清掉上一段的锤子；持锤段用 moveType D + 位置 E 逐帧贴在手上（跳跃时跟着走），
// 持锤人换成别的动作状态时锤子自动缩回手里消失。
QJ.MPMZ.tl.ex_nurseHammer = function (step, ownerId, targetId) {
    const map = $gameMap;
    for (const i of map.getGroupBulletListQJ('nurseHammer')) map.bulletQJ(i)?.setDead();
    const owner = map.event(ownerId);
    if (!owner) return;
    // 手：朝右那一帧（动作序列 64×128 的上帧）里握锤处的像素坐标，朝左按镜像换算。
    const HANDS = { mioRaise: [21.5, 19.5], mioThrow: [44, 40], asaba: [44.5, 38.5] };
    // 角度按朝右写：0 = 图标原样（锤头朝左上），45 = 锤头朝正上，顺时针为正；朝左时镜像成 90 - 角度。
    const CATCH_ANGLE = 70, HEAVE_ANGLE = 52;
    const FLIGHT = 40;    // 飞行帧数：对上第 3 页 prepareSurgery 分支的「等待 40 帧」后接住
    const ARC = 56;       // 抛物线最高点比两只手高出的像素
    const SIZE = 0.5;     // QJ 图标子弹默认按 64px 显示；0.5 = 图标原尺寸 32px，和角色像素一比一
    const IMPACT_DELAY = 14;   // smash 的 moveJS 延迟：第 14 个关键帧（落地、角度到 160）那次更新触发

    // 二方向动作序列朝上/下时沿用上次的左右朝向（贴图上记着），默认朝右。
    const facing = ch => {
        const d = ch.direction();
        if (d === 4 || d === 6) return d;
        const sprite = SceneManager._scene?._spriteset?._characterSprites?.find(s => s._character === ch);
        return sprite?._drill_EASe_lastSpriteDir === 4 ? 4 : 6;
    };
    // 帧左上角 = 脚底中心 (screenShootX - 32, screenShootY - 46)。
    const handOffset = (f, [px, py]) => [f === 4 ? 31 - px : px - 32, py - 46];
    const angle = (f, a) => f === 4 ? 90 - a : a;
    // 关键帧 [帧, 值, 缓动] → DEFrame 字符串；最后一个值保持 99999 帧（DEFrame 播完会从头循环）。
    // 缓动：lin 线性 / in 加速 / out 减速 / io 先加速后减速 / step 段首直接跳到该值。
    const track = keys => {
        let s = '0|' + keys[0][1];
        for (let i = 1; i < keys.length; i++) {
            const [f0, v0] = keys[i - 1], [f1, v1, ease = 'lin'] = keys[i], n = f1 - f0;
            if (ease === 'lin') { s += `~${n}/${v1}`; continue; }
            if (ease === 'step') { s += `~${n}|${v1}`; continue; }
            for (let j = 1; j <= n; j++) {
                const p = j / n;
                const q = ease === 'in' ? p * p : ease === 'out' ? 1 - (1 - p) * (1 - p)
                    : p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
                s += `~1/${+(v0 + (v1 - v0) * q).toFixed(2)}`;
            }
        }
        return s + `~99999|${keys[keys.length - 1][1]}`;
    };
    const grip = 27 / 32;   // 锚点放在图标握把 (27,27)，旋转和缩放都绕着手
    const shoot = data => QJ.MPMZ.Shoot(Object.assign({
        img: ['I', $dataWeapons[40].iconIndex], groupName: ['nurseHammer'],
        initialRotation: ['S', 0], anchor: [grip, grip],
        // 4.5：盖过角色(3)和上层图块(4，病房的监护仪就是)，低于「在角色上方」的事件(5)和气泡(7)。
        z: 4.5, immuneTimeStop: true, collisionBox: ['C', 1],
    }, data));
    // 拿在手里：rotKeys/scaleKeys 都是关键帧；states 是允许拿着锤子的动作状态，用 | 分隔。
    const hold = (hand, states, rotKeys, scaleKeys, extra) => {
        const f = facing(owner), [ox, oy] = handOffset(f, hand), id = owner.eventId();
        return shoot(Object.assign({
            position: [['E', id, ox], ['E', id, oy]],
            moveType: ['D'],
            imgRotation: ['S', track(rotKeys.map(([t, a, e]) => [t, angle(f, a), e]))],
            scale: scaleKeys ? track(scaleKeys.map(([t, s, e]) => [t, s * SIZE, e])) : SIZE,
            existData: [{ t: ['S', `QJ.MPMZ.tl.ex_nurseHammerPutAway(${id},'${states}')`, true], d: [1, 10, 0.3] }],
        }, extra));
    };

    switch (step) {
    case 'raise':   // 「嘿」地从衣服里拽出来：从手心里弹大，稍微晃一下停在头顶偏后
        return hold(HANDS.mioRaise, '举起物品',
            [[0, 60], [6, 15, 'out'], [10, 30, 'io'], [13, 25, 'io']],
            [[0, 0.2], [6, 1.15, 'out'], [10, 0.95, 'io'], [13, 1, 'io']]);
    case 'throw': {  // 甩手抛出：抛物线飞到浅羽手上，转 1.75 圈刚好落成接住时的角度
        const target = map.event(targetId);
        if (!target) return;
        const fm = facing(owner), ft = facing(target);
        const end = angle(ft, CATCH_ANGLE), start = end - Math.sign(target.x - owner.x || 1) * 630;
        // 飞行中绕重心（锤头附近，图标 (14,14)）转；起止时握把分别落在两人手上。
        const com = 14 / 32, len = (com - grip) * 64 * SIZE;
        const comOffset = a => {
            const r = a * Math.PI / 180;
            return [len * (Math.cos(r) - Math.sin(r)), len * (Math.sin(r) + Math.cos(r))];
        };
        const [sx, sy] = handOffset(fm, HANDS.mioThrow), [ex, ey] = handOffset(ft, HANDS.asaba);
        const [scx, scy] = comOffset(start), [ecx, ecy] = comOffset(end);
        const x0 = owner.screenShootXQJ() + sx + scx, y0 = owner.screenShootYQJ() + sy + scy;
        const dx = target.screenShootXQJ() + ex + ecx - x0, dy = target.screenShootYQJ() + ey + ecy - y0;
        const p = `(Math.min(t,${FLIGHT})/${FLIGHT})`;
        return shoot({
            position: [['S', x0], ['S', y0]],
            anchor: [com, com],
            // F 轨迹在初始角度 0 时，第一项是向上距离，第二项是向右距离。
            moveType: ['F', `${4 * ARC}*${p}*(1-${p})-(${dy})*${p}`, `${dx}*${p}`],
            imgRotation: ['S', track([[0, start], [FLIGHT, end]])],
            scale: SIZE,
            existData: [{ t: ['Time', FLIGHT + 50] }],   // 正常由 catch 接走；接不到就自己消失
        });
    }
    case 'catch':   // 接住：顺着飞来的转势多转一点再弹回
        return hold(HANDS.asaba, '拿东西|拿东西2',
            [[0, CATCH_ANGLE], [3, CATCH_ANGLE - 12, 'out'], [8, CATCH_ANGLE + 5, 'io'], [12, CATCH_ANGLE, 'io']],
            [[0, 1.12], [8, 1, 'out']]);
    case 'heave': {  // 使劲举起：锤头抬高，然后吃力地抖（抖 10 秒左右后稳住）
        const keys = [[0, CATCH_ANGLE], [8, HEAVE_ANGLE, 'out']];
        for (let t = 8; t < 600; t += 6) keys.push([t + 3, HEAVE_ANGLE + 2.5, 'step'], [t + 6, HEAVE_ANGLE - 2, 'step']);
        keys.push([603, HEAVE_ANGLE, 'step']);
        return hold(HANDS.asaba, '拿东西|拿东西2', keys);
    }
    case 'smash': {  // 和 jump(0,0) 同一帧调用：起跳 7 帧往后抡，下落 7 帧砸下（第 14 帧落地命中），压住一会再收回
        const f = facing(owner), [ox, oy] = handOffset(f, HANDS.asaba);
        const impact = `QJ.MPMZ.tl.ex_nurseHammerImpact(${owner.eventId()},${ox},${oy},${angle(f, 160)},${1.3 * SIZE})`;
        return hold(HANDS.asaba, '拿东西|拿东西2',
            [[0, HEAVE_ANGLE], [7, 28, 'out'], [14, 160, 'in'], [17, 150, 'out'], [20, 160, 'in'],
             [40, 160], [58, CATCH_ANGLE, 'io']],
            [[0, 1], [7, 1.05, 'out'], [14, 1.3, 'in'], [17, 1.22, 'out'], [20, 1.26, 'in'],
             [40, 1.26], [58, 1, 'io']],
            // 落地命中那一帧（关键帧 14，角度 160、缩放 1.3）在锤头击打面播撞击动画
            { moveJS: [[IMPACT_DELAY, -1, impact]] });
    }
    }
};

// 大锤砸中：在锤头击打面的中点（图标 (8,8)，锤头离握把最远那一面）播 176 号「撞击」动画。
// 由 smash 锤子的 moveJS 在落地那帧调用。moveJS 比同一帧的角度、位置更新先执行，
// 所以握把偏移 (ox,oy)、命中角度 rotation、数据缩放 scale 都由参数直接给，不读锤子当前值。
QJ.MPMZ.tl.ex_nurseHammerImpact = function (eventId, ox, oy, rotation, scale) {
    const ch = $gameMap.event(eventId);
    if (!ch) return;
    const d = (8 - 27) * scale * 2;   // 击打面中点相对握把 (27,27)；QJ 图标按 64px 显示，所以 × 2
    const r = rotation * Math.PI / 180;
    const x = ch.screenShootXQJ() + ox + d * (Math.cos(r) - Math.sin(r));
    const y = ch.screenShootYQJ() + oy + d * (Math.sin(r) + Math.cos(r));
    return QJ.MPMZ.Shoot({
        img: ['A', 176], groupName: ['nurseHammerImpact'],
        position: [['S', x], ['S', y]],
        initialRotation: ['S', 0], imgRotation: ['S', 0],
        scale: 0.4,   // 按 1 会铺满整个床头；0.4 刚好罩住玩家的脑袋
        moveType: ['S', 0], z: 11, immuneTimeStop: true, collisionBox: ['C', 1],
        existData: [{ t: ['AE'] }],
    });
};

// 锤子的存在条件：持锤人不在了，或不再处于允许的动作状态时返回 true（锤子收起）。
QJ.MPMZ.tl.ex_nurseHammerPutAway = function (eventId, states) {
    const ctrl = $gameMap.event(eventId)?._drill_EASe_controller;
    return !ctrl || !states.split('|').includes(ctrl.drill_controllerMain_Node_getCurStateName());
};

// 打架烟（ケンカ煙）：两层 PixelFX 白烟（fight-cloud 在下、fight-cloud-front 在上）中间夹头像子弹，
// 烟团不断往外冒烟又很快淡掉；姐妹俩的头在云团里轮流冒出来（每人同时只露一个），冒头时周围飞出小烟团和星星，
// 乱晃一阵再缩回去，露头时还会朝对方扔东西（ITEMS 里的图标）；云里的人在烟团盖住后藏起来，散开时再显出来。
//   const group = QJ.MPMZ.tl.ex_fightCloud({eids:[浅羽, 澪], frames:300});   // 返回组名，PixelFX 起不来返回 null
//   QJ.MPMZ.tl.ex_fightCloud({eids:[浅羽, 澪], frames:-1});                  // 一直打（中间可以插对话），直到：
//   QJ.MPMZ.tl.ex_fightCloudStop(group);
//   QJ.MPMZ.tl.ex_fightCloudStop();       // 不传组名：停掉地图上所有打架烟（驱动子弹都带 'fightCloud' 组），别的事件里用这个
// 结束时先不再冒头，等烟团循环转回开头（最多 2.4 秒）再散开，和循环无缝；散完驱动子弹自毁，
// 事件里等 $gameMap.getGroupBulletListQJ(group).length === 0 即可。对话、时停都不会让它停下（子弹都免疫时停）。
// opts：eids 打架的人（云团中心取他们脚底的平均位置，也可直接给屏幕坐标 x/y）、
//       frames 打多久（大于 0 才会自己结束；-1、0 或省略 = 一直打，只能 ex_fightCloudStop 结束）、
//       seed 云团花纹、heads 头像表（省略用护士姐妹）。
QJ.MPMZ.tl.ex_fightCloud = function (opts = {}) {
    const fx = globalThis.ShiroinPixelFX, C = QJ.MPMZ.tl.ex_fightCloud, map = $gameMap;
    const eids = opts.eids || [], chars = eids.map(id => QJ.getCharacter(id)).filter(Boolean);
    if (!fx?.shoot || (!chars.length && opts.x == null)) return null;
    const avg = f => chars.reduce((s, c) => s + f(c), 0) / chars.length;
    const x = opts.x ?? avg(c => c.screenX()), y = opts.y ?? avg(c => c.screenY());
    const heads = opts.heads || C.HEADS;
    for (const list of heads) for (const [file] of list) ImageManager.loadActionSeq(file);
    // 驱动子弹先建：两层烟团 holdWhile 它的组，没有时间上限（对话停多久都行）；驱动子弹没了（换图等）就自己散开
    const group = 'fightCloud' + (map._fightCloudSeq = (map._fightCloudSeq || 0) + 1);
    const driver = QJ.MPMZ.Shoot({
        img: 'null1', groupName: [group, 'fightCloud'],
        position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['S', 0], moveType: ['S', 0],
        immuneTimeStop: true, collisionBox: ['C', 1], existData: [],
        // 延迟 1 帧：生成当帧 QJ 就会跑一次 moveF，那时 _fight 还没挂上
        moveF: [[1, 0, QJ.MPMZ.tl.ex_fightCloudTick]]
    });
    if (!driver) return null;
    // 两层同种子同时发射，时钟一致；数组每次新建（QJ 会就地改写参数）
    const layer = (effect, z) => fx.shoot(effect, {seed: opts.seed ?? 5, hold: true, holdWhile: group, removeOnEnd: true, scale: 1}, {
        position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        z, immuneTimeStop: true, collisionBox: ['C', 1], existData: []
    });
    let back = null, front = null;
    try {
        back = layer('fight-cloud', C.Z_BACK);
        front = layer('fight-cloud-front', C.Z_FRONT);
    } catch (error) {
        console.warn('[打架烟] PixelFX 启动失败', error);
    }
    if (!back || !front) { back?.setDead(); front?.setDead(); driver.setDead(); return null; }
    driver._fight = {group, back: back.index, front: front.index, eids, heads, t: 0, frames: opts.frames > 0 ? opts.frames : 0,
        next: C.HIDE_AT + 4, last: Math.randomInt(2), stopping: false, phase: 0, released: 0, hidden: null,
        nextItem: C.HIDE_AT + 30, items: []};
    return group;
};
// 与 js/libs/pixelfx-worker/src/fight-cloud.js 同步：登场段长、循环长、前两排烟团上沿（相对脚底）
QJ.MPMZ.tl.ex_fightCloud.IN = 0.5;
QJ.MPMZ.tl.ex_fightCloud.LOOP = 2.4;
QJ.MPMZ.tl.ex_fightCloud.FRONT_TOP = -28;
// 层级：后层烟团 < 头像 < 前层烟团 < 冒头飞出物，都盖过角色(3)和上层图块(4)
QJ.MPMZ.tl.ex_fightCloud.Z_BACK = 4.4;
QJ.MPMZ.tl.ex_fightCloud.Z_HEAD = 4.5;
QJ.MPMZ.tl.ex_fightCloud.Z_FRONT = 4.6;
// 冒头时飞出的小烟团和星星在最上面；fight-pop 用几种花纹（seed 1..POP_SEEDS），预录也录这几种
QJ.MPMZ.tl.ex_fightCloud.Z_POP = 4.7;
QJ.MPMZ.tl.ex_fightCloud.POP_SEEDS = 3;
// 互扔的东西（IconSet 图标号）：抽一个删一个，抽空了再装满，同一轮里不会重复
QJ.MPMZ.tl.ex_fightCloud.ITEMS = [90, 113, 116, 231, 279, 290, 291, 296, 314, 325, 334, 386, 466, 912, 1204, 1243];
// 每隔多少帧扔一次（随机在这个范围里）；一般扔 1 件，有 ITEM_DOUBLE 的概率连扔 2 件
QJ.MPMZ.tl.ex_fightCloud.ITEM_GAP = [10, 25];
QJ.MPMZ.tl.ex_fightCloud.ITEM_DOUBLE = 0.3;
// 整场演出在原地附近一冲一停地乱挪：在原点周围 ±DRIFT[0]×±DRIFT[1] 的椭圆里挑一个新位置，用 DRIFT_TIME 帧
// 冲过去（起步最快、快到时减速，像被撞了一下猛地滑出去），再停 DRIFT_PAUSE 帧换方向
QJ.MPMZ.tl.ex_fightCloud.DRIFT = [18, 9];
QJ.MPMZ.tl.ex_fightCloud.DRIFT_TIME = [18, 36];
QJ.MPMZ.tl.ex_fightCloud.DRIFT_PAUSE = [0, 12];
// 爆开后第几帧藏人（烟团已盖住）、散开后第几帧显人（烟团已散得差不多）
QJ.MPMZ.tl.ex_fightCloud.HIDE_AT = 14;
QJ.MPMZ.tl.ex_fightCloud.SHOW_AFTER = 20;
// 头像表：[浅羽, 澪]，每项 [动作序列图, 上帧(朝右)里头部的 x, y, 宽, 高]；朝左取下帧镜像。之后换成打架专用图只改这里
QJ.MPMZ.tl.ex_fightCloud.HEADS = [
    [['NurseAsaba_emptyHand_effort', 15, 7, 33, 32], ['NurseAsaba_speechless', 18, 8, 31, 32], ['NurseAsaba_Success_切片_5', 17, 6, 31, 32],
     ['NurseAsaba_Mocking_切片_2', 14, 10, 38, 32], ['NurseAsaba_Kick_切片_2', 16, 8, 31, 32], ['NurseAsaba_handsOnHips', 18, 8, 31, 32],
     ['NurseAsaba_Mocking_切片_4', 14, 10, 38, 32], ['NurseAsaba_angry', 18, 8, 31, 32]],
    [['NurseMio_Surprised_切片_5', 15, 4, 33, 32], ['NurseMio_speechless_NoAED', 18, 5, 33, 32], ['NurseMio_Surprised_切片_2', 16, 4, 33, 32],
     ['NurseMio_Throw_NoAED', 17, 4, 33, 32], ['NurseMio_TurnOver_切片_0', 14, 10, 33, 32], ['NurseMio_angry_NoAED', 18, 5, 33, 32]],
];
// 预录两层（三段都录），第一次开打就不用等 Worker；在开打前几秒调用，seed 与开打时一致
QJ.MPMZ.tl.ex_fightCloudPrewarm = function (seed = 5) {
    const fx = globalThis.ShiroinPixelFX;
    try {
        fx?.prewarm?.('fight-cloud', {seed});
        fx?.prewarm?.('fight-cloud-front', {seed});
        for (let k = 1; k <= QJ.MPMZ.tl.ex_fightCloud.POP_SEEDS; k++) fx?.prewarm?.('fight-pop', {seed: k});
    } catch (error) {
        console.warn('[打架烟] 预录失败', error);
    }
};
QJ.MPMZ.tl.ex_fightCloudStop = function (group = 'fightCloud') {
    for (const i of $gameMap.getGroupBulletListQJ(group)) {
        const b = $gameMap.bulletQJ(i);
        if (b?._fight) b._fight.stopping = true;
    }
};
// 驱动子弹每帧：藏人 → 按节奏冒头 → 结束时等循环转回开头放手 → 显人 → 两层播完自毁。
// s.t 从云团第一帧上屏才开始数（第一次播放要等 Worker 录制），藏人、冒头、frames 都跟着烟团走
QJ.MPMZ.tl.ex_fightCloudTick = function () {
    const s = this._fight, map = $gameMap, fx = globalThis.ShiroinPixelFX, C = QJ.MPMZ.tl.ex_fightCloud;
    if (!s) return this.setDead();
    const back = map.bulletQJ(s.back), front = map.bulletQJ(s.front);
    if (!s.released && back && front && fx && !(fx.elapsed(back) > 0)) return;
    s.t++;
    QJ.MPMZ.tl.ex_fightCloudDrift.call(this, s);
    if (s.t === C.HIDE_AT) s.hidden = s.eids.map(id => {
        const c = QJ.getCharacter(id), o = c ? c.opacity() : 255;
        c?.setOpacity(0);
        return o;
    });
    // frames 大于 0 才自己结束；-1 / 0 一直打，等 ex_fightCloudStop
    if (s.frames > 0 && s.t >= s.frames) s.stopping = true;
    if (!s.released) {
        if (!back || !front || !fx) s.released = s.t;
        else if (!s.stopping) {
            if (s.t >= s.next) QJ.MPMZ.tl.ex_fightCloudHead.call(this, s);
            if (s.t >= s.nextItem) QJ.MPMZ.tl.ex_fightCloudThrow.call(this, s);
        } else {
            // 循环相位转回开头的那一帧放手，两层同帧切到散开段
            const time = fx.elapsed(back) - C.IN, phase = ((time % C.LOOP) + C.LOOP) % C.LOOP;
            if (time >= 0 && phase < s.phase) {
                fx.release(back); fx.release(front);
                s.released = s.t;
            }
            s.phase = time >= 0 ? phase : 0;
        }
    } else if (s.t - s.released === C.SHOW_AFTER) {
        s.eids.forEach((id, i) => QJ.getCharacter(id)?.setOpacity(s.hidden ? s.hidden[i] : 255));
    } else if (s.t - s.released > C.SHOW_AFTER && !back && !front && !map.getGroupBulletListQJ(s.group + 'Head').length
        && !map.getGroupBulletListQJ(s.group + 'Pop').length && !map.getGroupBulletListQJ(s.group + 'Item').length) {
        this.setDead();
    }
};
// 漂移：驱动子弹一冲一停地挪到随机目标，把这一帧的位移同样加到两层烟团、头像（F 轨迹的起点）和冒头飞出物上；
// 已经扔出去的东西在空中自己飞，不跟着挪。喊停后先挪回原点（40 帧），散开时人正好在烟团中间
QJ.MPMZ.tl.ex_fightCloudDrift = function (s) {
    const map = $gameMap, C = QJ.MPMZ.tl.ex_fightCloud;
    const w = s.wander || (s.wander = {x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, t0: s.t, dur: 1, hold: 0, home: false});
    const span = ([lo, hi]) => lo + Math.randomInt(hi - lo + 1);
    if ((s.stopping || s.released) && !w.home) Object.assign(w, {home: true, fx: w.x, fy: w.y, tx: 0, ty: 0, t0: s.t, dur: 40, hold: 0});
    else if (!w.home && s.t - w.t0 >= w.dur + w.hold) {
        const a = Math.random() * Math.PI * 2, r = 0.4 + 0.6 * Math.sqrt(Math.random());
        Object.assign(w, {fx: w.x, fy: w.y, tx: Math.cos(a) * C.DRIFT[0] * r, ty: Math.sin(a) * C.DRIFT[1] * r, t0: s.t,
            dur: span(C.DRIFT_TIME), hold: span(C.DRIFT_PAUSE)});
    }
    // 冲出去：起步最快（ease out cubic）；回原点时缓入缓出
    const k = Math.min(1, (s.t - w.t0) / w.dur), e = w.home ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 3);
    const nx = w.fx + (w.tx - w.fx) * e, ny = w.fy + (w.ty - w.fy) * e, dx = nx - w.x, dy = ny - w.y;
    w.x = nx; w.y = ny;
    if (!dx && !dy) return;
    const shift = b => { if (b) { b.x += dx; b.y += dy; } };
    shift(this); shift(map.bulletQJ(s.back)); shift(map.bulletQJ(s.front));
    for (const i of map.getGroupBulletListQJ(s.group + 'Pop')) shift(map.bulletQJ(i));
    for (const i of map.getGroupBulletListQJ(s.group + 'Head')) {
        const b = map.bulletQJ(i);
        if (b) { b._x += dx; b._y += dy; }
    }
};
// 冒一个头：从前两排烟团后面弹上来，乱晃一阵再缩回去，周围不断飞出小烟团和星星（fight-pop）。
// 每人同时只露一个头：两人都露着就等，只有一人空着就轮到她，两人都空着时七成换人。
// 两人始终脸对脸：独自冒头时朝云团中间；另一人露着时，冒在她面朝的那一侧并转身对着她
QJ.MPMZ.tl.ex_fightCloudHead = function (s) {
    const map = $gameMap, C = QJ.MPMZ.tl.ex_fightCloud, fx = globalThis.ShiroinPixelFX;
    const heads = map.getGroupBulletListQJ(s.group + 'Head').map(i => map.bulletQJ(i)).filter(b => b && !b.dead);
    s.next = s.t + 8 + Math.randomInt(16);
    const shown = heads.map(b => b._fightWho), free = [0, 1].filter(w => s.heads[w]?.length && !shown.includes(w));
    if (!free.length) return;
    const who = free.length === 2 ? (Math.random() < 0.7 ? 1 - s.last : s.last) : free[0], pool = s.heads[who];
    s.last = who;
    // 独自冒头在云团中间 ±22 内；另一人露着时贴着她冒（间距 30~40，头宽约 33），不超出 ±38，再往外会露出烟团轮廓
    const other = heads.find(b => b._fightX != null);
    let hx, faceRight;
    if (other) {
        const side = other._fightFaceRight ? 1 : -1;
        hx = Math.max(-38, Math.min(38, other._fightX + side * (30 + Math.random() * 10)));
        faceRight = side < 0;
    } else {
        hx = Math.randomInt(45) - 22;
        faceRight = hx < 0 || (hx === 0 && Math.randomInt(2) === 0);
    }
    hx = Math.round(hx);
    // 歪头：基础角度 ±5°~8°（太小看不出来），露头时再左右晃 ±2°（24 帧一个来回，DEFrame 播完自动循环）
    const tilt = (Math.randomInt(2) ? 1 : -1) * Math.round(50 + Math.random() * 30) / 10;
    const sway = `0|${tilt}~6/${tilt + 2}~12/${tilt - 2}~6/${tilt}`;
    // 动作序列上帧朝右、下帧朝左（上帧的镜像）
    const [file, rx, ry, rw, rh] = pool[Math.randomInt(pool.length)], flip = !faceRight;
    // 露头 34~56 帧：fight-pop 前 0.6 秒不断往外甩东西，正好在头还露着时甩完
    const up = rh, life = 34 + Math.randomInt(23), sink = life - 6, ph = (Math.random() * 6).toFixed(2);
    // F 轨迹在初始角度 0 时，第一项是向上距离，第二项是向右距离：6 帧弹上来（略冲过头）、晃、6 帧缩回
    const rise = `t<6?${up}*(1+2.2*Math.pow(t/6-1,3)+1.2*Math.pow(t/6-1,2)):t<${sink}?${up}+1.5*Math.sin(t*0.8+${ph}):${up}*(1-Math.pow((t-${sink})/6,2))`;
    const shake = `Math.round(2*Math.sin(t*1.7+${ph}))`;
    const sx = this.x - map.displayX() * map.tileWidth(), sy = this.y - map.displayY() * map.tileHeight();
    const chin = sy + C.FRONT_TOP + 3;
    const head = QJ.MPMZ.Shoot({
        img: ['C', 0, file, flip ? 64 - rx - rw : rx, flip ? 64 + ry : ry, rw, rh], isActionSequence: true,
        groupName: [s.group + 'Head'],
        // 头完全藏在前两排烟团后面时下巴的位置
        position: [['S', sx + hx], ['S', chin + up]],
        initialRotation: ['S', 0], imgRotation: ['S', sway],
        anchor: [0.5, 1], moveType: ['F', rise, shake],
        z: C.Z_HEAD, immuneTimeStop: true, collisionBox: ['C', 1],
        existData: [{t: ['Time', life]}]
    });
    if (!head) return;
    head._fightX = hx;
    head._fightWho = who;
    head._fightFaceRight = faceRight;
    head._fightLife = life;
    // 头像中心（下巴往上 16）甩出小烟团和星星：三种花纹随机，再随机左右镜像
    try {
        fx?.shoot?.('fight-pop', {seed: 1 + Math.randomInt(C.POP_SEEDS), scale: 1, flip: Math.randomInt(2) === 1, removeOnEnd: true}, {
            groupName: [s.group + 'Pop'],
            position: [['S', sx + hx], ['S', chin - 16]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
            z: C.Z_POP, immuneTimeStop: true, collisionBox: ['C', 1], existData: [{t: ['Time', 90]}]
        });
    } catch (error) {
        console.warn('[打架烟] 冒头特效启动失败', error);
    }
};

// 扔东西：露着头的人（露出 8 帧以上、还没开始缩回）朝对手那边扔 1 件（有时连扔 2 件，隔 4 帧、角度力度不同），
// 带着转圈走抛物线，出手 14 帧后就开始淡出。物品从 ITEMS 里抽，抽一个删一个，抽空了再装满（不装还在空中的那几件）
QJ.MPMZ.tl.ex_fightCloudThrow = function (s) {
    const map = $gameMap, C = QJ.MPMZ.tl.ex_fightCloud;
    const ready = map.getGroupBulletListQJ(s.group + 'Head').map(i => map.bulletQJ(i))
        .filter(b => b && !b.dead && b.time >= 8 && b._fightLife - b.time > 8);
    if (!ready.length) { s.nextItem = s.t + 5; return; }
    s.nextItem = s.t + C.ITEM_GAP[0] + Math.randomInt(C.ITEM_GAP[1] - C.ITEM_GAP[0] + 1);
    const from = ready[Math.randomInt(ready.length)], dir = from._fightFaceRight ? 1 : -1;
    // 从脸前面出手：头像锚点在下巴，脸的中心约在下巴上 14
    const x = from.x - map.displayX() * map.tileWidth() + dir * 12, y = from.y - map.displayY() * map.tileHeight() - 14;
    const count = Math.random() < C.ITEM_DOUBLE ? 2 : 1;
    for (let k = 0; k < count; k++) {
        if (!s.items?.length) {
            const flying = map.getGroupBulletListQJ(s.group + 'Item').map(i => map.bulletQJ(i)?.data.img[1]);
            s.items = C.ITEMS.filter(id => !flying.includes(id));
        }
        const icon = s.items.splice(Math.randomInt(s.items.length), 1)[0];
        // 第 k 件晚 4k 帧出手：之前停在手边不显示
        const d = k * 4, T = `Math.max(0,t-${d})`, fly = 30 + Math.randomInt(7), life = d + fly;
        const vx = (2.4 + Math.random() * 0.9).toFixed(2), vy = (2.2 + Math.random() * 1.8).toFixed(2);
        QJ.MPMZ.Shoot({
            img: ['I', icon], groupName: [s.group + 'Item'],
            position: [['S', x], ['S', y]],
            // F 轨迹在初始角度 0 时，第一项是向上距离，第二项是向右距离：往前上方抛出，受重力落下
            initialRotation: ['S', 0], moveType: ['F', `${vy}*${T}-0.14*${T}*${T}`, `${dir * vx}*${T}`],
            imgRotation: ['R', dir * (12 + Math.randomInt(10))],
            // QJ 图标按 64px 显示，0.5 = 原尺寸 32px；出手后 14 帧开始淡出
            scale: 0.5, opacity: `0|0~${d}|0~0|1~14|1~${fly - 14}/0`,
            z: C.Z_POP, immuneTimeStop: true, collisionBox: ['C', 1],
            existData: [{t: ['Time', life]}]
        });
    }
};

// 护士姐妹抢玩家：浅羽、澪各站玩家一侧，抓住玩家张开的手臂左右拉扯。
// 先用事件指令让两人走到玩家左右两边，再调用这个函数：它把两人对到抓手的准确位置、转身面向玩家，
// 然后隐藏两个事件和玩家，换成三颗 QJ 子弹（护士用拉东西帧，玩家用 player_electric 第 1 帧），玩家被两人轮流猛拽到自己身上、停住时轻轻发抖。
//   const group = QJ.MPMZ.tl.ex_nurseTug({asaba: 浅羽事件ID, mio: 澪事件ID, frames: 240});   // 返回组名，失败返回 null
//   QJ.MPMZ.tl.ex_nurseTugStop(group);   // frames 为 -1/0 时一直拉，用这个喊停；不传组名 = 停掉地图上所有的
// 结束时先慢慢回到正中（约 10 帧）再收，子弹删掉、三人显示恢复；事件里等 $gameMap.getGroupBulletListQJ(group).length === 0。
// opts：frames 拉多久（大于 0 才会自己结束）、face 'effort'（默认，使劲脸）或 'normal'、grip 两人往玩家那边靠几格（默认 4）。
// 左右按两人当前位置判断：x 小的那个站玩家左边、用朝右的上帧（x 一样时浅羽在左）。
// 影子：三人原来的影子（护士 shadow事件号、玩家 system 监听子弹）透明度临时调成 0，另外照样复制三颗专用影子跟着身体被拖动，结束时还原。
QJ.MPMZ.tl.ex_nurseTug = function (opts = {}) {
    const C = QJ.MPMZ.tl.ex_nurseTug, map = $gameMap, player = $gamePlayer;
    const asaba = map.event(opts.asaba), mio = map.event(opts.mio);
    if (!asaba || !mio) return null;
    const face = opts.face === 'normal' ? 'normal' : 'effort';
    // 谁在左：两人谁的 x 小谁在左（x 一样时浅羽在左）
    const asabaLeft = asaba._realX <= mio._realX;
    const sides = asabaLeft ? [['asaba', opts.asaba], ['mio', opts.mio]] : [['mio', opts.mio], ['asaba', opts.asaba]];
    for (const name of ['asaba', 'mio']) ImageManager.loadActionSeq(C.NURSES[name][face]);
    ImageManager.loadActionSeq(C.PLAYER.file);
    const group = 'nurseTug' + (map._nurseTugSeq = (map._nurseTugSeq || 0) + 1);
    const driver = QJ.MPMZ.Shoot({
        img: 'null1', groupName: [group, 'nurseTug'],
        position: [['S', player.screenX()], ['S', player.screenY()]],
        initialRotation: ['S', 0], imgRotation: ['S', 0], moveType: ['S', 0],
        immuneTimeStop: true, collisionBox: ['C', 1], existData: [],
        // 延迟 1 帧：生成当帧 QJ 就会跑一次 moveF，那时 _tug 还没挂上
        moveF: [[1, 0, QJ.MPMZ.tl.ex_nurseTugTick]]
    });
    if (!driver) return null;
    driver._tug = {group, face, grip: opts.grip ?? C.GRIP, left: sides[0], right: sides[1],
        frames: opts.frames > 0 ? opts.frames : 0, started: false, stopping: false, t: 0, hidden: null, waited: 0};
    return group;
};
// 帧数据（按图量好的）：tip = 上帧（朝右）里远侧手指尖所在列，feet = 脚底所在行；帧都是 64×64，上帧朝右、下帧朝左
QJ.MPMZ.tl.ex_nurseTug.NURSES = {
    asaba: {effort: 'NurseAsaba_Pull_effort', normal: 'NurseAsaba_Pull', tip: 53, feet: 57},
    mio: {effort: 'NurseMio_Pull_NoAED_effort', normal: 'NurseMio_Pull_NoAED', tip: 52, feet: 53},
};
// 玩家：player_electric 第 1 帧（朝前、双臂张开），50×50；两只手最外侧在 x8 / x40，脚底 46 行
// scale：玩家贴图放大倍数，以脚底为中心放大（脚踩的位置不变），手跟着往外伸，护士站位按放大后的手算
QJ.MPMZ.tl.ex_nurseTug.PLAYER = {file: 'player_electric_切片_0', size: 50, handL: 8, handR: 40, feet: 46, scale: 1.1};
QJ.MPMZ.tl.ex_nurseTug.GRIP = 4;
// 护士在角色层（和其他角色按 y 排），玩家略高一层，盖住护士伸过来的手
QJ.MPMZ.tl.ex_nurseTug.Z_NURSE = 3;
QJ.MPMZ.tl.ex_nurseTug.Z_PLAYER = 3.1;
// 抢玩家：玩家时不时被一个人猛地拽到她身上，没多久又被另一个人拽回去，所有权来回快速易手。
// 玩家横向偏移 p：拽到左边那人身上时 p = −PULL，右边 p = +PULL。抢到的人原地不动（手藏到玩家身后），
// 输的那个手不松开、被一起拖过去：左护士偏移 = max(p, 0)，右护士 = min(p, 0)。
// 一轮：猛拽到自己这边（5~8 帧、起步最快）→ 停一会 → 输的人 0~2 次往回扯几格又被拽回 → 下一轮换对面那人猛拽。
// 停住时三人轻轻发抖（每 3 帧重抽，一半概率横向偏半格 = 画面上 1 个像素），拽的途中不抖。
QJ.MPMZ.tl.ex_nurseTug.PULL = [8, 11];
QJ.MPMZ.tl.ex_nurseTugMotion = function (m, stopping) {
    const C = QJ.MPMZ.tl.ex_nurseTug, span = (lo, hi) => lo + Math.randomInt(hi - lo + 1);
    if (!m.init) Object.assign(m, {init: true, t: 0, p: 0, from: 0, to: 0, t0: 0, dur: 1, hold: 10, fast: false,
        owner: 0, legs: [], home: false, jit: [0, 0, 0], jitNext: 0});
    m.t++;
    if (stopping && !m.home) {
        Object.assign(m, {home: true, legs: [], from: m.p, to: 0, t0: m.t, dur: 10, hold: 0, fast: false});
    } else if (!m.home && m.t - m.t0 >= m.dur + m.hold) {
        if (!m.legs.length) {
            // 新一轮：换对面那人抢（开头随机一边）
            m.owner = m.owner ? -m.owner : (Math.random() < 0.5 ? -1 : 1);
            const d = span(C.PULL[0], C.PULL[1]);
            m.legs.push({to: m.owner * d, dur: span(5, 8), hold: span(8, 16), fast: true});
            for (let k = Math.randomInt(3); k > 0; k--) {
                const back = span(2, 4);
                m.legs.push({to: m.owner * (d - back), dur: span(8, 14), hold: span(3, 8), fast: false});   // 输的人往回扯
                m.legs.push({to: m.owner * span(C.PULL[0], C.PULL[1]), dur: span(4, 6), hold: span(6, 14), fast: true});   // 又被拽回去
            }
        }
        const leg = m.legs.shift();
        Object.assign(m, {from: m.p, to: leg.to, t0: m.t, dur: leg.dur, hold: leg.hold, fast: leg.fast});
    }
    const k = Math.min(1, (m.t - m.t0) / m.dur);
    const e = m.fast ? 1 - Math.pow(1 - k, 3) : k * k * (3 - 2 * k);
    m.p = m.from + (m.to - m.from) * e;
    m.done = m.home && k >= 1;
    const p = Math.round(m.p);
    m.off = [Math.max(p, 0), Math.min(p, 0), p];
    // 发抖：只在停住或慢慢扯的时候，幅度半格
    if (m.home || (m.fast && k < 1)) m.jit = [0, 0, 0];
    else if (m.t >= m.jitNext) {
        m.jitNext = m.t + 3;
        m.jit = [0, 1, 2].map(() => Math.random() < 0.5 ? (Math.random() < 0.5 ? -0.5 : 0.5) : 0);
    }
    return m;
};
// 相对玩家锚点（脚下正中）的偏移：两人和玩家脚底对齐，远侧指尖压进玩家的手 grip 格。
// 玩家贴图放大 scale 倍后，手离帧中心的距离也乘 scale（帧中心 = 玩家锚点）
QJ.MPMZ.tl.ex_nurseTugOffset = function (name, side, grip) {
    const C = QJ.MPMZ.tl.ex_nurseTug, n = C.NURSES[name], P = C.PLAYER, half = P.size / 2, k = P.scale || 1;
    const dx = side === 'left' ? (P.handL - half) * k + grip - n.tip + 32    // 上帧：指尖在 tip 列
        : (P.handR - half) * k - grip - (63 - n.tip) + 32;                   // 下帧（镜像）：指尖在 63-tip 列
    const dy = (P.feet - n.feet) + 64 - P.size;
    return {dx: Math.round(dx), dy};
};
QJ.MPMZ.tl.ex_nurseTugStop = function (group = 'nurseTug') {
    for (const i of $gameMap.getGroupBulletListQJ(group)) {
        const b = $gameMap.bulletQJ(i);
        if (b?._tug) b._tug.stopping = true;
    }
};
// 驱动子弹：等三张图读好 → 对位、隐藏角色、放三颗子弹 → 每帧按角力模型摆位置 → 回到正中时收掉、恢复显示
QJ.MPMZ.tl.ex_nurseTugTick = function () {
    const s = this._tug, map = $gameMap, player = $gamePlayer, C = QJ.MPMZ.tl.ex_nurseTug;
    if (!s) return this.setDead();
    const chars = [player, map.event(s.left[1]), map.event(s.right[1])];
    const restore = () => {
        if (s.hidden) chars.forEach((c, i) => c?.setOpacity(s.hidden[i]));
        // 原影子透明度还原（玩家的影子就是玩家身上的 system 监听子弹，只调透明度、不能删）
        for (const o of s.shadowOrig || []) if (o && !o.bullet.dead) o.bullet.changeAttribute('opacity', o.opacity);
        for (const i of map.getGroupBulletListQJ(s.group + 'Shadow')) map.bulletQJ(i)?.setDead();
        if (s.moveTypes) [chars[1], chars[2]].forEach((c, i) => { if (c) c._moveType = s.moveTypes[i]; });
        for (const i of map.getGroupBulletListQJ(s.group + 'Body')) map.bulletQJ(i)?.setDead();
        this.setDead();
    };
    if (!s.started) {
        // 事件没了（换图等）就不演了；图没读好最多等 60 帧
        if (!chars[1] || !chars[2]) return restore();
        const files = [C.PLAYER.file, C.NURSES[s.left[0]][s.face], C.NURSES[s.right[0]][s.face]];
        if (!files.every(f => ImageManager.loadActionSeq(f).isReady()) && ++s.waited < 60) return;
        const tw = map.tileWidth(), th = map.tileHeight();
        // 拉扯期间两人停掉自主移动（浅羽有闲逛路线，不停的话藏起来以后还会自己走开），结束时还原
        s.moveTypes = [chars[1]._moveType, chars[2]._moveType];
        chars[1]._moveType = 0; chars[2]._moveType = 0;
        // 子弹本身不动（moveType S 速度 0，直接改 x/y 会保留），由驱动每帧按角力模型摆位置；role 0 左护士、1 右护士、2 玩家
        const shoot = (img, x, y, z, role, scale = 1, anchorY = 1) => {
            const b = QJ.MPMZ.Shoot({
                img, isActionSequence: true, groupName: [s.group + 'Body'],
                position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['S', 0],
                anchor: [0.5, anchorY], scale, moveType: ['S', 0],
                z, immuneTimeStop: true, collisionBox: ['C', 1], existData: []
            });
            if (b) { b._tugRole = role; b._tugBase = [b.x, b.y]; }
        };
        // 两人对到抓手的位置（DotMove 可以停在小数格上），面向玩家。
        // DotMove 的 screenX 会按各自碰撞框宽度加偏移（玩家框窄、事件框宽），所以按屏幕位置差来挪，不按格子算
        [[s.left, 'left', 6, 0, 0], [s.right, 'right', 4, 64, 1]].forEach(([[name, eid], side, dir, frameY, role]) => {
            const ev = map.event(eid), {dx, dy} = QJ.MPMZ.tl.ex_nurseTugOffset(name, side, s.grip);
            const x = player.screenX() + dx, y = player.screenY() + dy;
            // 正在走的那一步先取消（DotMove 会把没走完的一步继续走完，对好的位置又偏掉）
            ev.cancelMove?.();
            ev.setPosition(ev._realX + (x - ev.screenX()) / tw, ev._realY + (y - ev.screenY()) / th);
            ev.setDirection(dir);
            (s.spots = s.spots || [])[role] = [ev._realX, ev._realY];
            shoot(['C', 0, C.NURSES[name][s.face], 0, frameY, 64, 64], x, y, C.Z_NURSE, role);
        });
        // 玩家：锚点放在脚底那行的下沿，放大时脚踩的位置不动（不放大时和锚点在帧底边完全一样）
        const P = C.PLAYER, below = P.size - P.feet - 1;
        shoot(['C', 0, P.file, 0, 0, P.size, P.size], player.screenX(), player.screenY() - below, C.Z_PLAYER, 2,
            P.scale || 1, (P.feet + 1) / P.size);
        s.motion = {};
        s.hidden = chars.map(c => c.opacity());
        chars.forEach(c => c.setOpacity(0));
        s.started = true;
        // 影子下一帧再换：两人刚转身，原影子（二方向镜像的 X 偏移跟朝向走）要更新一帧才在对的位置
        s.shadowPending = true;
        return;
    }
    if (s.shadowPending) {
        // 照原影子复制一颗专用影子（图、缩放、锚点、混合、透明度、层都一样，位置取原影子当前位置），
        // 之后跟着身体被拖动；原影子透明度调成 0。role 0 左护士、1 右护士、2 玩家
        s.shadowPending = false;
        const tw = map.tileWidth(), th = map.tileHeight();
        const first = g => map.bulletQJ(map.getGroupBulletListQJ(g)[0]);
        const originals = [first('shadow' + s.left[1]), first('shadow' + s.right[1]), first('system')];
        s.shadowOrig = originals.map((o, role) => {
            if (!o || o.dead) return null;
            const scale = o.scaleX === o.scaleY ? o.scaleX : [o.scaleX, o.scaleY];
            const b = QJ.MPMZ.Shoot({
                img: o.data.img, groupName: [s.group + 'Shadow'],
                position: [['S', o.x - map.displayX() * tw], ['S', o.y - map.displayY() * th]],
                initialRotation: ['S', 0], imgRotation: ['S', 0], moveType: ['S', 0],
                scale, anchor: [o.anchorX, o.anchorY], blendMode: o.data.blendMode, opacity: o.opacity,
                z: o.data.z, immuneTimeStop: true, collisionBox: ['C', 1], existData: []
            });
            if (b) { b._tugRole = role; b._tugBase = [b.x, b.y]; }
            const saved = {bullet: o, opacity: o.opacity};
            o.changeAttribute('opacity', 0);
            return saved;
        });
    }
    // 原影子保持透明（玩家影子每 120 帧会被离水检查改回 0.8）
    for (const o of s.shadowOrig || []) if (o && !o.bullet.dead && o.bullet.opacity !== 0) o.bullet.changeAttribute('opacity', 0);
    s.t++;
    if (s.frames > 0 && s.t >= s.frames) s.stopping = true;
    const body = map.getGroupBulletListQJ(s.group + 'Body').map(i => map.bulletQJ(i)).filter(Boolean);
    if (body.length < 3 || chars.some(c => !c)) return restore();
    // 保险：拉扯中途有别的脚本给两人装上自主移动（比如浅羽的闲逛是进图 1.2 秒后用定时器装的），
    // 记下新值留到结束时还原、这期间继续停住，人也按回对好的位置
    [chars[1], chars[2]].forEach((ev, i) => {
        if (ev._moveType !== 0) { s.moveTypes[i] = ev._moveType; ev._moveType = 0; }
        const [x, y] = s.spots[i];
        if (ev._realX !== x || ev._realY !== y) { ev.cancelMove?.(); ev.setPosition(x, y); }
    });
    const m = QJ.MPMZ.tl.ex_nurseTugMotion(s.motion, s.stopping);
    for (const b of body) b.x = b._tugBase[0] + (m.off[b._tugRole] || 0) + (m.jit[b._tugRole] || 0);
    // 影子跟着身体被拖动，不跟着发抖（脚还踩在地上）
    for (const i of map.getGroupBulletListQJ(s.group + 'Shadow')) {
        const b = map.bulletQJ(i);
        if (b) b.x = b._tugBase[0] + (m.off[b._tugRole] || 0);
    }
    // 喊停后回到正中再收，三人出现的位置和子弹完全一样
    if (m.done) restore();
};

// 急救失败后的抬担架离场：6 帧奔跑循环，从屏幕右下方跑向左下方。
QJ.MPMZ.tl.ex_electrotherapyFailureRun = function () {
    const scale = 3 * Graphics.height / 1080 / $gameScreen.zoomScale();
    return QJ.MPMZ.Shoot({
        img: 'electrotherapyFailure[6,10]',
        groupName: ['electrotherapyFailureRun'],
        position: [['S', 0], ['S', 0]],
        initialRotation: ['S', 0], imgRotation: ['S', 0],
        anchor: [0.5, 1], scale, z: 'TOP',
        onScreen: true, immuneTimeStop: true,
        moveType: ['S', 0],
        existData: [{ t: ['Time', 180] }],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_electrotherapyFailureRunUpdate]]
    });
};

QJ.MPMZ.tl.ex_electrotherapyFailureRunUpdate = function () {
    const frame = Math.max(0, this.time - 1);
    const t = Math.min(frame / 180, 1);
    const size = Graphics.height / 1080;
    const zoom = $gameScreen.zoomScale();
    // 每帧宽 144px、显示为 3 倍；两端留出半帧宽，让整副担架跑出画面。
    const margin = (144 * 3 / 2 + 16) * size;
    const progress = 0.85 * t + 0.15 * t * t;
    const stride = 2 * size * Math.sin(frame * Math.PI / 15);
    const bob = 6 * size * Math.abs(Math.sin(frame * Math.PI / 30));
    const x = Graphics.width + margin - (Graphics.width + 2 * margin) * progress + stride;
    const y = Graphics.height * 0.96 - bob;
    // 按屏幕坐标逐帧定位，地图滚动不会改变离场路线。
    this._x = this.x = x / zoom + $gameMap.displayX() * $gameMap.tileWidth();
    this._y = this.y = y / zoom + $gameMap.displayY() * $gameMap.tileHeight();
};

// 米斯特汀从者：绑定独立装备ID；slot只决定按钮位置，换槽不重建从者。
QJ.MPMZ.tl.MistilteinnServantEquipment = function (item, mode = 'equip') {
    if (!item || (item.baseItemId || item.id) !== 81) return;
    const aid = item.id;
    const actor = $gameParty.leader();
    const slot = actor.equips().indexOf(item);
    const timerKey = 'MistilteinnServantAwake-' + aid;
    const servants = $gameMap.drill_COET_getEventsByTag_direct('bindArmor' + aid)
        .filter(event => event._mistilteinnArmorId === aid && !event._erased);
    if (mode === 'expire') {
        if (!item._mistilteinnAwake) return;
        item._mistilteinnAwake = false;
        item._mistilteinnFinishPending = slot > 0;
        return;
    }
    if (mode === 'remove' || slot < 1) {
        item._mistilteinnAwake = false;
        item._mistilteinnFinishPending = false;
        $gameSystem.removeGameTimeEventByKey(timerKey);
        for (const id of $gameMap.getGroupBulletListQJ('MistilteinnServantButton-' + aid)) {
            const button = $gameMap.bulletQJ(id);
            if (button) QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(button, false);
        }
        QJ.MPMZ.deleteProjectile('MistilteinnServantButton-' + aid);
        QJ.MPMZ.deleteProjectile('MistilteinnServantControl-' + aid);
        for (const event of servants) {
            item._mistilteinnServantHp = $gameSelfVariables.value([$gameMap.mapId(), event._eventId, 'HP']);
            QJ.MPMZ.tl.MistilteinnServantFinish(event, false);
            if (!event._mistilteinnDying) $gameMap.clearSpawnEventQJ(event._eventId);
        }
        return;
    }
    let event = servants[0];
    if (!event) {
        const eid = $gameMap.spawnEventQJ(1, 64, $gamePlayer._x, $gamePlayer._y, false,
            {_mistilteinnArmorId: aid});
        event = $gameMap.event(eid);
        if (!event) return;
        event.drill_COET_addTag('bindArmor' + aid);
    }
    if (event._mistilteinnDying) return;
    // While Equipped在读档/换图恢复；已经初始化的事件不重设HP或重复创建控制器。
    if (event._mistilteinnInitialized) QJ.MPMZ.tl.MistilteinnServantAI.call(event, {restore: true});
    if ($gameMap.getGroupBulletListQJ('MistilteinnServantButton-' + aid).length) return;
    const mobile = Utils.isMobileDevice();
    QJ.MPMZ.Shoot({
        img: ['I', 64], groupName: ['MistilteinnServantButtons', 'MistilteinnServantButton-' + aid],
        servantArmorId: aid, servantButtonMobile: mobile,
        position: [['S', 1776 / $gameScreen.zoomScale()], ['S', (228 + slot * 80) / $gameScreen.zoomScale()]],
        initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', mobile ? 16 : 8],
        scale: 1 / $gameScreen.zoomScale(), opacity: item._mistilteinnAwake ? 0 : 1,
        immuneTimeStop: true, onScreen: true, z: 'A', existData: [],
        moveF: [[1, 0, QJ.MPMZ.tl.MistilteinnServantButton]]
    });
};

// 鼠标与触摸共用命中范围；不分配键盘快捷键，也不创建武器按钮的E提示。
QJ.MPMZ.tl.MistilteinnServantButton = function (extra = {}) {
    if (extra.capture) {
        return $gameMap.getGroupBulletListQJ('MistilteinnServantButtons').some(id => {
            const button = $gameMap.bulletQJ(id);
            return button && !button.dead && QJ.MPMZ.tl.MistilteinnServantButton.call(button, {hit: true});
        });
    }
    if (this.dead) return false;
    const data = this.data;
    const equips = $gameParty.leader().equips();
    const slot = equips.findIndex((item, index) => index > 0 && item && item.id === data.servantArmorId && (item.baseItemId || item.id) === 81);
    const item = equips[slot];
    const mobile = data.servantButtonMobile;
    const pressed = mobile ? TouchInput.isPressed() : TouchInput.drill_isLeftPressed();
    if (!pressed) this._mistilteinnClickCaptured = false;
    if (extra.hit && this._mistilteinnClickCaptured && pressed) return true;
    if (!item) {
        if (!extra.hit) {
            QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(this, false);
            this.setDead();
        }
        return false;
    }
    const parent = SceneManager._scene?._spriteset;
    const zoom = $gameScreen.zoomScale();
    const scale = 1 / zoom;
    const hitScale = mobile ? 1 : 0.5;
    const pointer = mobile ? TouchInput : TouchInput.drill_COI_getMousePos();
    // 从当前槽位直接计算UI坐标，不受按钮上一帧的位置或地图滚动影响。
    const hovered = !item._mistilteinnAwake && !!parent && !SceneManager.isSceneChanging()
        && !$gameMessage.isBusy() && !$gameMap.isEventRunning()
        && Math.abs(pointer.x - 1776) <= ImageManager.iconWidth * hitScale
        && Math.abs(pointer.y - (228 + slot * 80)) <= ImageManager.iconHeight * hitScale;
    if (extra.hit) return hovered;
    const displayX = $gameMap.displayX() * QJ.tileSize;
    const displayY = $gameMap.displayY() * QJ.tileSize;
    this._x = this.x = (1776 - (parent?.x || 0)) / zoom + displayX;
    this._y = this.y = (228 + slot * 80 - (parent?.y || 0)) / zoom + displayY;
    this._orginDisplayX = displayX;
    this._orginDisplayY = displayY;
    const desiredScale = scale * (hovered ? 1.25 : 1);
    if (this._servantButtonScale !== desiredScale) {
        this._servantButtonScale = desiredScale;
        this.changeAttribute('scale', desiredScale);
    }
    if (this._servantAwake !== !!item._mistilteinnAwake) {
        this._servantAwake = !!item._mistilteinnAwake;
        this.changeAttribute('opacity', item._mistilteinnAwake ? 0 : 1);
    }
    const hasStone = $gameParty.numItems($dataItems[20]) > 0;
    if (this._servantHasStone !== hasStone) {
        this._servantHasStone = hasStone;
        this.changeAttribute('tone', hasStone ? [0, 0, 0, 0] : [0, 0, 0, 255]);
    }
    QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(this, hasStone && !item._mistilteinnAwake);
    if (!hovered || !(mobile ? TouchInput.isTriggered() : TouchInput.drill_isLeftTriggered())) return;
    this._mistilteinnClickCaptured = true;
    if (!hasStone) { SoundManager.playBuzzer(); return; }
    if (item._mistilteinnServantHp <= 0 || $gameParty.leader().isDead()) return;
    const servant = $gameMap.drill_COET_getEventsByTag_direct('bindArmor' + item.id)
        .find(event => event._mistilteinnArmorId === item.id && !event._erased && !event._mistilteinnDying);
    if (!servant) return;
    $gameParty.gainItem($dataItems[20], -1);
    item._mistilteinnAwake = true;
    item._mistilteinnFinishPending = false;
    // 先恢复本体再播放唤醒演出，避免演出截取到共鸣中的占位贴图。
    if (servant._mistilteinnCast?.resonance) QJ.MPMZ.tl.MistilteinnServantFinish(servant, true, true);
    $gameSystem.addGameTimeEvent({
        key: 'MistilteinnServantAwake-' + item.id, command: 'script', delayMinutes: 10,
        target: `QJ.MPMZ.tl.MistilteinnServantEquipment($dataArmors[${item.id}], 'expire');`, condition: 'true'
    });
    // 在对应从者上运行第三页演出，保持当前跟随/战斗页不变。
    servant.steupCEQJ(3);
    this.changeAttribute('opacity', 0);
    QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(this, false);
};

// 搜索只在空闲决策时运行；敌人及Boss的可攻击物体组去重，并排除所有友方从者。
QJ.MPMZ.tl.MistilteinnServantFindTarget = function (event, range = 300) {
    const enemies = new Set($gameMap.getGroupEventListQJ('"enemy"'));
    const ids = new Set([...enemies, ...$gameMap.getGroupEventListQJ('"object"')]);
    let target = null, distance = range * range;
    for (const eid of ids) {
        const enemy = $gameMap.event(eid);
        if (!enemy || enemy === event || enemy._erased || enemy.drill_COET_hasTag('从者')
            || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])
            || !($gameSelfVariables.value([$gameMap.mapId(), eid, 'HP']) > 0)) continue;
        if (!enemies.has(eid) && !enemy.drill_COET_hasTag('BOSS') && !enemy.drill_COET_hasTag('Mistilteinn')) continue;
        const dx = enemy.screenBoxXQJ() - event.screenBoxXQJ();
        const dy = enemy.screenBoxYQJ() - event.screenBoxYQJ();
        if (dx * dx + dy * dy > distance) continue;
        distance = dx * dx + dy * dy;
        target = enemy;
    }
    return target;
};

QJ.MPMZ.tl.MistilteinnServantAim = function (cast) {
    // 共鸣无目标时，冲锋由固定方向控制；ScarletFork收招回到玩家附近。
    return $gameMap.event(cast.targetId) || (cast.resonance ? $gamePlayer : $gameMap.event(cast.eid));
};

// 魔剑的两个命中入口 MistilteinnFriendlyHit、MistilteinnServantHit 已移到 QJ-MPMZLib-DamagePipeline.js，名字和参数不变。

// 王权征令沿用101号熟练度；施法途中保持本次技能的体型，收招后应用最新等级。
QJ.MPMZ.tl.MistilteinnServantScale = function (event) {
    const scale = event._mistilteinnCast?.scale ?? (1 + 0.25 * $gameParty.leader().skillMasteryLevel(101));
    event._mistilteinnScale = scale;
    const effect = event._Drill_ECE = event._Drill_ECE || {};
    effect.scale_x = effect.scale_y = scale - 1;
    if (!effect.playing_type) effect.playing_type = '王权征令';
    // 换页会重建碰撞盒；只在尺寸变化时刷新，保留事件原本的碰撞中心。
    if (event._boxBodyQJ?.w !== 56 * scale || event._boxBodyQJ?.h !== 14 * scale) {
        event.changeCBQJ(['R', 56 * scale, 14 * scale], 0, 6);
    }
    return scale;
};

QJ.MPMZ.tl.MistilteinnServantFinish = function (event, restore = true, immediate = false) {
    const cast = event._mistilteinnCast;
    if (restore && cast) {
        for (const id of $gameMap.getGroupBulletListQJ(cast.group)) {
            const body = $gameMap.bulletQJ(id);
            if (!body || body.dead) continue;
            if (body.data.mistilteinnReturnBody) event.setPosition(body._realX, body._realY);
            else if (body.data.slashReady) event.setPosition(
                event._realX + (body.x - event.screenBoxXQJ()) / $gameMap.tileWidth(),
                event._realY + (body.y - event.screenBoxYQJ()) / $gameMap.tileHeight());
            // 强制结束共鸣时，拖尾与技能本体同时消失，不再等待残影淡出。
            if (immediate) body.dataRem.length = 0;
        }
    }
    event._mistilteinnCast = null; // 先解除绑定，旧回调不能再次恢复或发动下一段。
    QJ.MPMZ.deleteProjectile(cast?.group || 'MistilteinnServantCast-' + event._mistilteinnArmorId);
    if (!restore || event._erased || event._mistilteinnDying
        || $gameSelfSwitches.value([$gameMap.mapId(), event._eventId, 'D'])) return;
    event.cancelMove();
    event._moveType = 3;
    event.setOpacity(255);
    event.drill_EASe_stopAct();
    event.drill_EASe_setSimpleStateNode(['剑形态-待机']);
    event._drill_EASe_controller?.update();
    QJ.MPMZ.tl.MistilteinnServantScale(event);
    event._groupListQJ = ['object', '"object"'];
    event.updateBoxBodyPositionQJ();
    $gameMap.refreshUpdateBoxDataQJ();
    const item = $dataArmors[event._mistilteinnArmorId];
    const actor = $gameParty.leader();
    const weapon = actor.equips()[0];
    const resonance = !item?._mistilteinnAwake && (weapon?.baseItemId || weapon?.id) === 37
        && actor.isStateAffected(96);
    event._mistilteinnCooldown = item?._mistilteinnAwake ? 18 : resonance ? 0 : 120;
};

// 技能子弹执行：即使控制效果暂停了事件解释器，也会立即中止并恢复本体。
QJ.MPMZ.tl.MistilteinnServantInterrupted = function () {
    const cast = this.data.mistilteinnServant;
    const event = cast.mapId === $gameMap.mapId() ? $gameMap.event(cast.eid) : null;
    if (!event || event._erased || event._mistilteinnCast?.serial !== cast.serial) {
        this.setDead();
        return true;
    }
    if (cast.resonance) {
        const actor = $gameParty.leader();
        const weapon = actor.equips()[0];
        if ((weapon?.baseItemId || weapon?.id) !== 37 || !actor.isStateAffected(96)) {
            QJ.MPMZ.tl.MistilteinnServantFinish(event, true, true);
            this.setDead();
            return true;
        }
    }
    if (event._IsDisabledCounter > 0 || event._IsDisabled || event._mistilteinnDying
        || $gameSelfSwitches.value([cast.mapId, cast.eid, 'D'])) {
        if (this.data.slashCasterMapId != null) {
            event.setPosition(event._realX + (this.x - event.screenBoxXQJ()) / $gameMap.tileWidth(),
                event._realY + (this.y - event.screenBoxYQJ()) / $gameMap.tileHeight());
        } else if (this.data.mistilteinnReturnBody) event.setPosition(this._realX, this._realY);
        QJ.MPMZ.tl.MistilteinnServantFinish(event);
        this.setDead();
        return true;
    }
    return false;
};

QJ.MPMZ.tl.MistilteinnServantCast = function (skill, target, extra = {}) {
    QJ.MPMZ.tl.ex_spinSlashFx.prewarm();
    const event = this;
    const item = $dataArmors[event._mistilteinnArmorId];
    // 从者固定伤害配置：不读取玩家atk/mat，也不套用武器版的伤害/穿透。
    const damage = {MoonlightSlash: 60, ForceWave: 60, ScarletFork: 60,
        SpinningSlash: 40, VortexCharge: 90, ScatterSwordBeamCluster: 60};
    // 以本次出招时的唤醒状态计算，派生剑气及ScarletFork收招沿用同一份伤害。
    const oldSkillRate = item._mistilteinnAwake ? 1.5 : 1;
    const isOldSkill = ['MoonlightSlash', 'ForceWave', 'ScarletFork'].includes(skill);
    const level = $gameParty.leader().skillMasteryLevel(101);
    const damageRate = 1.33 ** level; // 每级在上一级基础上增加33%，再乘唤醒加成。
    const cast = {
        eid: event._eventId, armorId: item.id, mapId: $gameMap.mapId(), targetId: target?._eventId || 0,
        resonance: extra.resonance === true,
        resonanceAngle: extra.resonance && !target ? chahuiUtil.getCharacterAngle(-1) : undefined,
        serial: event._mistilteinnSerial = (event._mistilteinnSerial || 0) + 1,
        group: 'MistilteinnServantCast-' + item.id, beamGroup: 'MistilteinnServantBeam-' + item.id,
        // 所有倍率相乘后统一取整，避免浮点尾数进入伤害显示和HP结算。
        damage: Math.round(damage[skill] * damageRate * (isOldSkill ? oldSkillRate : 1)),
        beamDamage: Math.round(QJ.MPMZ.tl.ex_forceWaveFx.beamDamage * damageRate * oldSkillRate),
        returnDamage: Math.round(60 * damageRate * oldSkillRate),
        scale: 1 + 0.25 * level
    };
    event._mistilteinnCast = cast;
    QJ.MPMZ.tl.MistilteinnServantScale(event);
    event.cancelMove();
    event._moveType = 0;
    const angle = target ? (QJ.calculateAngleByTwoPointAngle(event.screenBoxXShowQJ(), event.screenBoxYShowQJ(),
        target.screenBoxXShowQJ(), target.screenBoxYShowQJ()) || 0) : chahuiUtil.getCharacterAngle(-1);
    QJ.MPMZ.tl['Mystletainn' + skill].call(event, {
        playerCast: true, servantCast: cast, eid: event._eventId, angle, damage: cast.damage, scale: cast.scale
    });
};

// 初始化/恢复由事件第一页及While Equipped调用；思考由第二页每15帧调用。
// 独立QJ控制器每帧负责HP、死亡、技能结束和受控中断，不依赖事件解释器运行。
QJ.MPMZ.tl.MistilteinnServantAI = function (extra = {}) {
    if (extra.update && this.data.servantMapId !== $gameMap.mapId()) { this.setDead(); return; }
    const event = extra.update ? $gameMap.event(this.data.eid) : $gameMap.event(this._eventId);
    if (!event || event._erased) { if (extra.update) this.setDead(); return; }
    const actor = $gameParty.leader();
    const equips = actor.equips();
    const item = equips.find((equip, index) => index > 0 && equip
        && equip.id === event._mistilteinnArmorId && (equip.baseItemId || equip.id) === 81);
    if (!item) {
        if (!event._mistilteinnDying) {
            const removed = $dataArmors[event._mistilteinnArmorId];
            if (removed) QJ.MPMZ.tl.MistilteinnServantEquipment(removed, 'remove');
            else $gameMap.clearSpawnEventQJ(event._eventId);
        }
        if (extra.update) this.setDead();
        return;
    }
    const weaponAwake = (equips[0]?.baseItemId || equips[0]?.id) === 37 && actor.isStateAffected(96);
    const resonance = !item._mistilteinnAwake && weaponAwake;
    if (!extra.update) QJ.MPMZ.tl.MistilteinnServantScale(event);
    const key = [$gameMap.mapId(), event._eventId, 'HP'];
    if (extra.initialize || extra.restore) {
        event.drill_COET_addTag('Mistilteinn');
        event.drill_COET_addTag('从者');
        event.drill_COET_addTag('bindArmor' + item.id);
        if (!event._mistilteinnInitialized) {
            event._mistilteinnInitialized = true;
            const mhp = 7200 * (1 + $gameParty.leader().skillMasteryLevel(101));
            $gameSelfVariables.setValue(key, item._mistilteinnServantHp ?? mhp);
            $gameSelfVariables.setValue([$gameMap.mapId(), event._eventId, 'MHP'], mhp);
            $gameSelfVariables.setValue([$gameMap.mapId(), event._eventId, 'fudou'], 99);
            $gameSelfVariables.setValue([$gameMap.mapId(), event._eventId, 'enemyId'], 120);
            event.drill_EASe_setSimpleStateNode(['剑形态-待机']);
            event._mistilteinnCooldown = 15 + Math.randomInt(31);
            event._mistilteinnNormalStep = Math.randomInt(3);
            event._mistilteinnAwakeStep = Math.randomInt(9);
            $gameSelfSwitches.setValue([$gameMap.mapId(), event._eventId, 'A'], true);
        }
        if (!$gameMap.getGroupBulletListQJ('MistilteinnServantControl-' + item.id).length) {
            QJ.MPMZ.Shoot({groupName: ['MistilteinnServantControl-' + item.id],
                eid: event._eventId, servantMapId: $gameMap.mapId(),
                position: [['S', 0], ['S', 0]], initialRotation: ['S', 0], moveType: ['S', 0],
                existData: [], moveF: [[1, 0, QJ.MPMZ.tl.MistilteinnServantAI, [{update: true}]]]});
        }
        return;
    }
    if (extra.update) {
        item._mistilteinnServantHp = $gameSelfVariables.value(key);
        if (item._mistilteinnServantHp <= 0) {
            QJ.MPMZ.tl.MistilteinnServantFinish(event, false);
            $gameSelfSwitches.setValue([$gameMap.mapId(), event._eventId, 'D'], true);
            QJ.MPMZ.tl.MistilteinnServantDeath.call(event);
            this.setDead();
            return;
        }
        const cast = event._mistilteinnCast;
        if (cast) {
            const target = cast.targetId ? $gameMap.event(cast.targetId) : null;
            const lost = cast.targetId && (!target || target._erased || $gameSelfSwitches.value([cast.mapId, cast.targetId, 'D'])
                || !($gameSelfVariables.value([cast.mapId, cast.targetId, 'HP']) > 0));
            if (cast.resonance && !weaponAwake) QJ.MPMZ.tl.MistilteinnServantFinish(event, true, true);
            else if (lost || event._IsDisabledCounter > 0 || event._IsDisabled || $gameParty.leader().isDead()
                || !$gameMap.getGroupBulletListQJ(cast.group).length) QJ.MPMZ.tl.MistilteinnServantFinish(event);
        } else if (event._mistilteinnCooldown > 0 && SceneManager.isGameActive()) event._mistilteinnCooldown--;
        // 武器唤醒期间自动共鸣；技能结束即接续，不检测玩家攻击，也不等待普通冷却。
        if (resonance && SceneManager.isGameActive()
            && !event._mistilteinnCast && !event._mistilteinnDying && !item._mistilteinnFinishPending
            && !(event._IsDisabledCounter > 0) && !event._IsDisabled
            && !actor.isDead() && !$gameSelfSwitches.value([$gameMap.mapId(), event._eventId, 'D'])) {
            const target = QJ.MPMZ.tl.MistilteinnServantFindTarget($gamePlayer, 300);
            event._mistilteinnCooldown = 0;
            QJ.MPMZ.tl.MistilteinnServantCast.call(event, 'VortexCharge', target, {resonance: true});
        }
        return;
    }
    if (event._mistilteinnCast || event._mistilteinnDying || event._IsDisabledCounter > 0 || event._IsDisabled
        || $gameParty.leader().isDead() || $gameSelfSwitches.value([$gameMap.mapId(), event._eventId, 'D'])) return;
    // 等第三页演出执行完再出招，避免新的技能重新隐藏剑身。
    if (event._commonEventQJ?.some(interpreter => interpreter.pageIndex === 2 && !interpreter.overLifeQJ)) return;
    if (!item._mistilteinnFinishPending && event._mistilteinnCooldown > 0) return;
    if (resonance && !item._mistilteinnFinishPending) return; // 共鸣出招交给逐帧控制器，避免事件页重复施法。
    const target = QJ.MPMZ.tl.MistilteinnServantFindTarget(event, 300);
    if (item._mistilteinnFinishPending) {
        item._mistilteinnFinishPending = false;
        QJ.MPMZ.tl.MistilteinnServantCast.call(event, 'SpinningSlash', target);
        return;
    }
    if (!target) return; // 保持移动路线中的familiarMove，空闲时始终跟随。
    // 唤醒时每两个高级技能穿插一个旧技能；三种高级技能各出现两次。
    const skills = item._mistilteinnAwake
        ? ['SpinningSlash', 'ScatterSwordBeamCluster', 'ForceWave',
            'VortexCharge', 'SpinningSlash', 'MoonlightSlash',
            'ScatterSwordBeamCluster', 'VortexCharge', 'ScarletFork']
        : ['MoonlightSlash', 'ForceWave', 'ScarletFork'];
    const index = item._mistilteinnAwake ? (event._mistilteinnAwakeStep || 0) : (event._mistilteinnNormalStep || 0);
    if (item._mistilteinnAwake) event._mistilteinnAwakeStep = index + 1;
    else event._mistilteinnNormalStep = index + 1;
    QJ.MPMZ.tl.MistilteinnServantCast.call(event, skills[index % skills.length], target);
};

QJ.MPMZ.tl.MistilteinnServantDeath = function () {
    const event = $gameMap.event(this._eventId);
    if (!event || event._mistilteinnDying) return;
    event._mistilteinnDying = true;
    if (event._IsDisabledCounter > 0 || event._IsDisabled) QJ.MPMZ.tl.enemyClearAllAddedStatus.call(event);
    event.cancelMove();
    QJ.MPMZ.tl.MistilteinnServantFinish(event, false);
    const item = $dataArmors[event._mistilteinnArmorId];
    if (item) {
        QJ.MPMZ.tl.MistilteinnServantEquipment(item, 'remove');
        QJ.MPMZ.tl.ex_unequipPlayerSpecifiedEquipment(item, true);
    }
};

//炸弹魔之魂
QJ.MPMZ.tl.ex_bombFiendSoul = function(posX,posY,extraData = {}) {
	
	if (!posX || !posY) {
	  if (!this) return;
	  if (!(this instanceof Game_QJBulletMZ)) return;
    var posX = this.inheritX();
    var posY = this.inheritY();
	}	
	// 飞行道具需要校准坐标
	// 先看 posFix：地图上的雾团引爆时武器可能已经损坏卸下（equips()[0] 为 null）。
	if (!extraData.posFix && ![1,2].includes($gameParty.leader().equips()[0]?.wtypeId)) {
        posX +=  24 * Math.sin(this.rotationMove*Math.PI/180);
        posY += -24 * Math.cos(this.rotationMove*Math.PI/180);	
	}

	let bombScale = 1;
	if (extraData.scaleFix) {
	    bombScale *= extraData.scaleFix;
	}
	if ($gameParty.leader().hasSkill(33)) {
		bombScale += $gameParty.leader().skillMasteryLevel(33) / 100;
	}
		
	var type = 1;
	var HUE,damage;
    switch(type) {
    case 1:
        HUE = 0;
		damage = 200; 
        break;
    case 2:
        HUE = 171;
		damage = 40; 
        break;
    case 3:
        HUE = 244;
		damage = 40; 
        break;
    default:
        HUE = 0;
		damage = 200; 
        break;
    }
	var animation = QJ.MPMZ.Shoot({
        img:'MGC_W2_Explosion_V4_Lv1[5,10,2]',
        position:[['S',posX],['S',posY]],
		scale:bombScale,
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:1,
		hue:HUE,
		collisionBox:['C',1],
        moveType:['S',0],
        blendMode:1,
        existData:[	
		   {t:['Time',98]},
        ],
		moveJS:[
		   [12,999,"AudioManager.playSe({ name: 'Explosion2', volume: 80, pitch: 100, pan: 0 })"]
		]
    });
		
    var bombeffect = QJ.MPMZ.Shoot({
		// 火焰爆炸算火元素（fire 组，能点燃篝火/火把）。
		// noFire：毒雾、粉尘、诱饵这类可燃物被火点着后的反应爆炸不算火源——它在原地停留98帧，若算火，
		// 喷射中的杀虫剂一出瓶口就会撞上前一次爆炸再炸，一路炸回喷口并持续自燃。
		groupName: extraData.noFire ? ['JackBomb', 'explosion'] : ['JackBomb', 'explosion', 'fire'],
        position:[['S',posX],['S',posY]],
		scale:bombScale,
		// 调用方指定的基准伤害（不随缩放），缺省按 233 × 缩放，见 ex_JackBombExplode
		explosionDamage: extraData.damage,
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:0,
		hue:HUE,
		collisionBox:['C',60],
        moveType:['S',0],
        blendMode:1,
        existData:[	
		{t:['Time',98]},
		{t:['P'],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[type]],p:[-1,false,true],c:['S','this.time > 12 && this.time < 24']},
		{t:['G',['"enemy"','"object"','isExplodable']],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[type]],p:[-1,false,true],c:['S','this.time > 12 && this.time < 24']},
		{t:['R',[8,248]],a:['F',QJ.MPMZ.tl.bombInWaterEffect],p:[-1,false,true],cb:['C',1],c:['S','this.time > 12 && this.time < 24']},
        ],       
    });
	
	// 纵火狂手套
	if ($gameParty.leader().hasSkill(33) && !extraData.canTrigger) {
		let chance = 10 + 8 * ($gameParty.leader().skillMasteryLevel(33)/30);
		if (chance > Math.randomInt(100)) {
        // 追加的那一下沿用反应爆炸的性质；指定了伤害的（杀虫剂毒雾）沿用同样的规模和伤害，不退回 233 的默认爆炸
        const echo = extraData.noFire ? {noFire: true} : {};
        if (extraData.damage !== undefined) Object.assign(echo, {scaleFix: extraData.scaleFix, damage: extraData.damage});
        bombeffect.addMoveData("F",[24,999,QJ.MPMZ.tl.ex_bombFiendSoul,[null,null,{posFix:true,canTrigger:true,...echo}]]);
	  }
	}		
	
};

//芳草心-效果结算
QJ.MPMZ.tl.ex_fragrantGrassRingEffectResolve = function() {
	
	let actor = $gameParty.leader();
	let value = actor.skillMasteryLevel(35);
	let hp = 25;
	if ( value > 0 ) {
	 	hp = ((value*(value + 1)/2)*hp) / value;
	}
	return Math.round(hp);
	
};

//=============================================================================
//环绕物
//=============================================================================

// 初始化环绕物、从者弹幕配置
QJ.MPMZ.tl.bulletConfig = {
  // 毒蛇之拥
  serpentEmbrace: function() {
    let level = 1 + $gameParty.leader().skillMasteryLevel(101);
    let actor = $gameParty.leader();
    let bulletDamage = Math.floor(actor.mat * 0.1) * level;
	let scale = 0.75 + (0.25 * level);
	let chance = 4000 + (level * 2000);
    let poisonDamage = level;
	// 安卓版刀光会报错
	let TrailEffect = [];
    if (!Utils.isMobileDevice()) {
        TrailEffect = [{
        img: ['L', 0.5, 1, 0, 0.999999999, 0.4, 0, 0, 0],
        existTime: 0,
        blendMode: 1,
        alpha: 0.75,
        scale:scale,
        disappearTime: 20,
        imgStretchMode: 0,
        hOrV: true,
        aboveProjectile: true
      }];
    }	
	
	
    return {
      groupName: ['serpentEmbrace', 'surrounds','playerBullet','servant'],
      img: 'armor/armor45',
      moveEllipse: [64, 21],
      rotationSpeed: 3,
      scale: scale,

      existData: [
        {
          t:['G',['"enemy"']],
          a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [
            bulletDamage,
            {
			  magicAttack:true,
              nonPlayerDamage:true,
              orbitingDamage:true,
              noHitEffect:true,
              noDurLoss:true,
              specifyAddedStatus:true,
              addedStatusType:5,
              addedStatusChance:chance,
			  addedStatusDamage:poisonDamage
            }
          ]],
          p: [-1, false, true],
		  c:['S','!$gameMessage.isBusy()']
        }
      ],

      trailEffect: TrailEffect,
      collisionBox: ['C', 8]
    };
  },

  // 愤怒的拳头
  FacePunchGloves: function() {
    let level = 1 + $gameParty.leader().skillMasteryLevel(101);	  
    let actor = $gameParty.leader();
    let bulletDamage = (10 + Math.floor(actor.atk * 0.1)) * level;
	let scale = 0.5 + (0.2 * level);
	let power = level;
    return {
      groupName: ['FacePunchGloves', 'surrounds','servant'],
      img: 'armor/armor46',
      moveEllipse: [72, 32],
      rotationSpeed: 3,
      scale: scale,
      existData: [
        { t: ['G', '"enemy"'], a: ['F', QJ.MPMZ.tl.customPositionKnockbackTarget, [power]], p: [-1, false, true], c:['S','!$gameMessage.isBusy()'] },
        {
          t:['G',['"enemy"']],
		  c:['S','!$gameMessage.isBusy()'],
          a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[ bulletDamage, {nonPlayerDamage:true,orbitingDamage:true, noHitEffect:true, noDurLoss:true, specifyAddedStatus:true,addedStatusType:0} ]],
          p:[-1,false,true]
        },
      ],
      collisionBox: ['C', 16]
    };
  }
};

// 招财猫
QJ.MPMZ.tl.ex_ManekiNeko = function (target, extra = {}, args) {
    const actor = $gameParty.leader();

    // 获取碰撞回调中的实际目标
    const collisionTarget = args && (args.target || args.bulletTarget);

    // 标记被招财猫吸引的掉落物弹幕
    if (extra.pickUp) {
        const bullet = collisionTarget;

        if (!bullet || bullet._ManekiNeko || bullet._ManekiNekoRejected) {
            return;
        }

        bullet._ManekiNeko = true;
        bullet.changeAttribute("moveType", ["TG", 'manekiNeko', 6, 10, 15]);
        // itemGiverCharacter 的物品信息保存在玩家拾取动作中，没有普通掉落物的 itemType/itemId。
        // 沿用该动作及消失效果，保留赠送数量和生成后 30 帧的拾取等待。
        if (bullet.data.itemType === undefined) {
            const pickup = bullet.data.existData.find(detail => detail.t?.[0] === 'P');
            if (pickup) {
                bullet.addExistData({
                    t: ['G', 'manekiNeko'],
                    a: QJ.makeDeepCopy(pickup.a),
                    d: QJ.makeDeepCopy(pickup.d),
                    c: ['S', 'this.time >= 30']
                });
                return;
            }
        }
		// 掉落物生成后的前 40 帧不能拾取。首次接触若发生得太早，回调会直接
		// 返回，因此必须周期性重置接触记录；否则追踪到目标中心后双方不再分离，
		// 这条碰撞规则也就永远没有第二次触发机会。
		bullet.addExistData({
			t:['G', 'manekiNeko'],
			a:['F',QJ.MPMZ.eventDropItemIndicator,[{pickUp:true}]],
			p:[-1,false,true],
			c:['T',0,1,true]
		});
        return;
    }

    // 定时刷新招财猫的探测范围
    if (extra.refreshDetectionRange) {
        if (!this || !actor) {
            return;
        }

        const equipCount = actor
            .equips()
            .filter(equip => equip && equip.baseItemId === 36)
            .length;

        const masteryLevel = 1 + actor.skillMasteryLevel(101);
        const range = Math.round(
            (70 + 40 * masteryLevel) * (1 + equipCount)
        );

        this.data.collisionBox = ["C", range];
        this.refreshBox();
        return;
    }

    // 吸引并拾取物品
    if (extra.attractsItems) {
        const itemEvent = collisionTarget || target;
        const force = extra.force === true;

        if (!(itemEvent instanceof Game_Event)) {
            return;
        }

        if (itemEvent._drawn || (itemEvent.isJumping() && !force)) {
            return;
        }

        const eventId = itemEvent._eventId;
        const variableKey = [$gameMap.mapId(), eventId];
        const itemType =
            $gameSelfVariables.value([...variableKey, "dropsType"]) - 1;
        const itemId = $gameSelfVariables.value([...variableKey, "dropsId"]);

        // 物品/武器/护甲却查不到数据(编号失效，如独立装备实例已被回收)：
        // 和 82 号掉落物事件被玩家碰到时一样，直接删掉，不再交给 itemGiverCharacter
        const itemData = itemType === 0 ? $dataItems[itemId]
            : itemType === 1 ? $dataWeapons[itemId]
            : itemType === 2 ? $dataArmors[itemId] : null;
        if (itemType >= 0 && itemType <= 2 && !itemData) {
            itemEvent._drawn = true;
            $gameMap.clearSpawnEventQJ(eventId);
            return;
        }

        const item = itemType === 0 ? null : itemData;
        const weightless = QJ.MPMZ.tl.ex_isKeiyakuEquipment(item);

        // 检查武器栏容量
        if (itemType === 1 && !weightless) {
            const weaponLimit =
                actor._weaponAmountLimit + actor._weaponAmountBonus;
            const weaponCount = QJ.MPMZ.tl.ex_playerInventoryWeight('weapon');

            if (weaponCount >= weaponLimit) {
                return;
            }
        }

        // 检查装备栏容量
        if (itemType === 2 && !weightless) {
            const armorLimit =
                actor._armorAmountLimit + actor._armorAmountBonus;
            const armorCount = QJ.MPMZ.tl.ex_playerInventoryWeight('gear');

            if (armorCount >= armorLimit) {
                return;
            }
        }

        itemEvent._drawn = true;

        QJ.MPMZ.itemGiverCharacter(itemType, itemId, eventId, 1);
        $gameMap.clearSpawnEventQJ(eventId);
        return;
    }

    // 生成招财猫
    if (!target || !actor) {
        return;
    }

    const eventId = target._eventId;

    const equipCount = actor
        .equips()
        .filter(equip => equip && equip.baseItemId === 36)
        .length;

    const masteryLevel = 1 + actor.skillMasteryLevel(101);
    const initialRange = Math.round(
        (60 + 40 * masteryLevel) * (1 + equipCount * 0.5)
    );

    const positionX = `
        $gameMap.event(${eventId})
            ? $gameMap.event(${eventId}).screenShootXQJ()
            : $gameMap.displayX()
    `;

    const positionY = `
        $gameMap.event(${eventId})
            ? $gameMap.event(${eventId}).screenShootYQJ()
            : $gameMap.displayY()
    `;

    const deadCode = `
        if (this._needJS) {
            QJ.MPMZ.tl.ex_ManekiNekoDisappear.call(this);
            $gameMap.clearSpawnEventQJ(${eventId});
        }
    `;

    const manekiNeko = QJ.MPMZ.Shoot({
        groupName: ["servant", "manekiNeko"],
        position: [
            ["S", positionX],
            ["S", positionY]
        ],
        initialRotation: ["S", 0],
        imgRotation: ["F"],
        moveType: ["D", false],
        extra: eventId,
        anchor: [0.5, 0.5],
        collisionBox: ["C", initialRange],

        existData: [
            {
                t: [
                    "S",
                    "$gameMap.drill_COET_getEventsByTag_direct('招财猫').length === 0",
                    true
                ],
                a: ["F", QJ.MPMZ.tl.ex_ManekiNekoDisappear],
                c: ["T", 60, 60, true]
            },
            {
                t: ["G", ["drops"]],
                a: [
                    "F",
                    QJ.MPMZ.tl.ex_ManekiNeko,
                    [null, { attractsItems: true }]
                ],
                p: [-1, true, true],
                c: ["T", 0, 60, true]
            },
            {
                t: ["B", ["itemDrops"]],
                a: [
                    "F",
                    QJ.MPMZ.tl.ex_ManekiNeko,
                    [null, { pickUp: true }]
                ],
                p: [-1, true, true],
                c: ["T", 0, 60, true]
            }
        ],

        moveF: [
            [
                60,
                60,
                QJ.MPMZ.tl.ex_ManekiNeko,
                [null, { refreshDetectionRange: true }]
            ]
        ],

        // 无限穿透碰撞也会执行 deadF/deadJS；仅在卸装或事件消失时清理牵引。
        deadJS: [deadCode]
    });

    // 逆咒缚契约
    if (actor.hasSkill(71)) {
        QJ.MPMZ.tl.ex_chainSpellBinding(
            undefined,
            manekiNeko.index
        );
    }
};

// 招财猫消失时，让已被牵引的掉落物停在原地，并允许下次重新吸引。
QJ.MPMZ.tl.ex_ManekiNekoDisappear = function () {
    for (const id of $gameMap.getGroupBulletListQJ('itemDrops')) {
        const bullet = $gameMap.bulletQJ(id);
        if (!bullet || bullet.dead || !bullet._ManekiNeko) continue;

        bullet.changeAttribute('moveType', ['S', 0]);
        bullet._ManekiNeko = false;
        bullet.data.existData = bullet.data.existData.filter(detail =>
            !(detail.t?.[0] === 'G' && detail.t[1] === 'manekiNeko')
        );
    }
};


// 猪猪存钱罐
QJ.MPMZ.tl.ex_piggyBank = function(target) {
    
	if (!target) return;
    let actor = $gameParty.leader(); 
	let eid = target._eventId;
	let level = 1 + $gameParty.leader().skillMasteryLevel(101);
    let equips = actor.equips().filter(equip => equip && equip.baseItemId === 37);
	let range = 180 + (60 * level);

    for (var equip of equips) {
    var tag = "GearBinding" + equip.id; 
	var BName = 'piggyBank' + equip.id; 
    if ($gameMap.drill_COET_getEventsByTag_direct(tag).length == 0) { 
        target.drill_COET_addTag(tag); 
		$gameTemp._drill_COET_needRestatistics = true;
		break;
       }
    }
	
	let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
	let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() : $gameMap.displayY()`;
	let dCode = "if(this._needJS){$gameMap.clearSpawnEventQJ(" + eid + ")}";
	  var piggyBank = QJ.MPMZ.Shoot({
             img:'null1',
		     moveType:['D',false],
			 groupName:['servant','piggyBank',BName],
             position:[['S',posX],['S',posY]],
			 initialRotation:['S',0],
			 imgRotation:['F'],
			 extra:eid,
			 anchor:[0.5,0.55],
             existData:[
			      {t:['S',`$gameMap.event(${eid})`,false]},
                  //{t:['G',['drops']],a:[],p:[-1,true,true,QJ.MPMZ.tl.ex_piggyBankChasingMoney],c:['T',0,30,true]},
				  {t:['B',['money']],a:['F',QJ.MPMZ.tl.ex_piggyBankChasingMoney],p:[-1,true,true],c:['T',0,30,true]},
				  {t:['B',['money']],a:['F',QJ.MPMZ.tl.ex_piggyBankCollectingMoney],p:[-1,true,true,],cb:['C',15]},
				  {t:['F',QJ.MPMZ.tl.ex_piggyBankChaseStep]}
             ],
             collisionBox:['C',range],
			 deadJS:[dCode],
			 deadF:[
			    //[QJ.MPMZ.tl.ex_piggyBankDisappear,[tag]]
			 ]
       });		

		// 逆咒缚契约
		if ($gameParty.leader().hasSkill(71)) {	 
	       let index = piggyBank.index;
		   QJ.MPMZ.tl.ex_chainSpellBinding(undefined, index);		
		}      	 
};

// 猪猪存钱罐-拆卸装备消失
QJ.MPMZ.tl.ex_piggyBankDisappear = function(tag) {
	
	if (!this._needJS) return;
	
    if ($gameMap.drill_COET_getEventsByTag_direct(tag).length > 0) {
	    let eid = $gameMap.drill_COET_getEventsByTag_direct(tag)[0]._eventId;
		$gameMap.clearSpawnEventQJ(eid);
	}
};

// 猪猪存钱罐-追逐金钱(目标锁定)
// 只负责"选目标/换目标"，实际移动由 ex_piggyBankChaseStep 每帧驱动。
// this = 挂在存钱罐身上的探测弹幕；每个碰撞窗口(31帧)对范围内每个 money 弹幕各回调一次。
// (旧版以事件为目标的 'G' 分支已随注释掉的 existData 一并移除，如需恢复见 git 历史)
QJ.MPMZ.tl.ex_piggyBankChasingMoney = function(args) {

	let money = args && args.bulletTarget;
	if (!(money instanceof Game_QJBulletMZ) && !(money instanceof Game_QJLaserMZ)) return;
	if (money.dead) return;
	let piggyBank = $gameMap.event(this.data.extra);
	if (!piggyBank) return;
	if (piggyBank._evolution) return;
	// 追不上而被拉黑的目标，冷却期内不再锁定
	if (this._chaseBlacklist && this.time < this._chaseBlacklist[money.index]) return;

	let mid = piggyBank._chasingMoney;
	if (mid != null) {  // 不能写 if(mid)：弹幕编号可以为0
		let locked = $gameMap.bulletQJ(mid);
		if (locked && !locked.dead) {
			if (mid === money.index) return;
			// 已有锁定目标时，只有候选目标明显更近(70%以内)才换锁，防止在多个目标间来回摇摆
			let lockedFar    = QJ.MPMZ.tl.ex_piggyBankFarToMoney(piggyBank, locked);
			let candidateFar = QJ.MPMZ.tl.ex_piggyBankFarToMoney(piggyBank, money);
			if (candidateFar < lockedFar * 0.7) piggyBank._chasingMoney = money.index;
			return;
		}
		piggyBank._chasingMoney = null;
	}
	piggyBank._chasingMoney = money.index;
	// 跟随逻辑贴脸时会把移速降到0，起追前恢复基础追逐速度
	if (piggyBank._moveSpeed <= 0) piggyBank.setMoveSpeed(12);
};

// 猪猪存钱罐-吸收锚点到金钱中心的像素距离(锚点=探测/吸收弹幕的挂点，事件中心)
QJ.MPMZ.tl.ex_piggyBankFarToMoney = function(piggyBank, money) {
	let dx = money.x - ($gameMap.displayX() * 48 + piggyBank.screenShootXQJ());
	let dy = money.y - ($gameMap.displayY() * 48 + piggyBank.screenShootYQJ());
	return Math.hypot(dx, dy);
};

// 猪猪存钱罐-追逐移动(每帧执行)
// 每帧读取锁定目标的实时坐标并把吸收锚点对准金钱中心，取代旧版"每31帧用一次
// 过期坐标 moveToTarget、到点被跟随逻辑拉回"造成的左右拉锯。
// 到位后直接结算吸收，绕开"首次接触时金钱未满40帧、穿透机会被消耗，
// 此后一直贴着也吸不到"的死锁(见 QJ setDead 的 havePierceCharacters 机制)。
// 以 existData 的 F 型条件挂载，恒返回 false(不触发弹幕死亡)。
QJ.MPMZ.tl.ex_piggyBankChaseStep = function() {

	let piggyBank = $gameMap.event(this.data.extra);
	if (!piggyBank) return false;
	let mid = piggyBank._chasingMoney;
	if (mid == null) return false;
	if (piggyBank._evolution) { piggyBank._chasingMoney = null; return false; }
	let money = $gameMap.bulletQJ(mid);
	if (!money || money.dead) { piggyBank._chasingMoney = null; return false; }
	if (piggyBank.isJumping()) return false;

	let far = QJ.MPMZ.tl.ex_piggyBankFarToMoney(piggyBank, money);

	// 已进入吸收范围：金钱落地满40帧就直接结算；未满则原地守着等，不反复起步
	if (far <= 15) {
		if (money.time >= 40) {
			QJ.MPMZ.tl.ex_piggyBankCollectingMoney.call(this, {bulletTarget: money});
			piggyBank._chasingMoney = null;
			this._chaseWatchMid = null;
		}
		return false;
	}

	// 看门狗：持续2秒毫无接近(被墙/玩家挡住等)就放弃该目标并拉黑5秒，交还给跟随逻辑
	if (this._chaseWatchMid !== mid) {
		this._chaseWatchMid = mid;
		this._chaseWatch    = 0;
		this._chaseBestFar  = far;
	}
	if (far < this._chaseBestFar - 4) {
		this._chaseBestFar = far;
		this._chaseWatch   = 0;
	} else if (far > this._chaseBestFar + 48) {
		// 目标被重新抛掷/大幅移动(如 positionCheck 换落点)，以新距离为基准重新计时，防误拉黑
		this._chaseBestFar = far;
		this._chaseWatch   = 0;
	} else if (++this._chaseWatch >= 120) {
		this._chaseBlacklist = this._chaseBlacklist || {};
		this._chaseBlacklist[mid] = this.time + 300;
		piggyBank._chasingMoney = null;
		this._chaseWatchMid = null;
		return false;
	}

	// 目标点扣除锚点相对事件坐标原点的偏移(通常为半格)，让锚点正好落在金钱中心，
	// 而不是旧版那样把事件原点开到金钱中心、锚点瞄偏半格导致到点吸不到
	let offX = $gameMap.displayX() + piggyBank.screenShootXQJ() / 48 - piggyBank._realX;
	let offY = $gameMap.displayY() + piggyBank.screenShootYQJ() / 48 - piggyBank._realY;
	piggyBank.moveToTarget(money.x / 48 - offX, money.y / 48 - offY);
	return false;
};

// 猪猪存钱罐-吸收金钱
QJ.MPMZ.tl.ex_piggyBankCollectingMoney = function(args) {

    if (args.bulletTarget instanceof Game_QJBulletMZ || args.bulletTarget instanceof Game_QJLaserMZ) {
		let eid = this.data.extra;
		let piggyBank = $gameMap.event(eid);
		if (!piggyBank) return;
		if (args.bulletTarget.time < 40) return;
		let soundName = "ANIMAL-PIG-Grunt-" + Math.randomInt(3); 
		AudioManager.playSe({name: soundName, volume: 90, pitch: 100, pan: 0}); 
		
		piggyBank.drill_EASe_stopAct();
		
		if (piggyBank.drill_COET_hasTag("贪欲存钱罐")) {
		    piggyBank.drill_EASe_setSimpleStateNode( ["变身待机"] );
	        piggyBank.drill_EASe_setAct( "捡金币2" );			
		} else {
	        piggyBank.drill_EASe_setAct( "捡金币" );			
		}
		setTimeout(() => {
		   let soundName = "ANIMAL-PIG-Grunt-" + Math.randomInt(3); 
		   AudioManager.playSe({name: soundName, volume: 90, pitch: 100, pan: 0}); 	
        }, 330);		
        AudioManager.playSe({ name: "レジスターで精算", volume: 80, pitch: Math.randomInt(30) + 91, pan: 0 });
		let itemId = args.bulletTarget.data.itemId;
		let money  = $dataItems[itemId];
		if (!money) return;
		let price = money.price;
		let deposit = $gameSelfVariables.value([1, 110, 'deposit']);
		// 增加总存款
		$gameSelfVariables.setValue([1, 110, 'deposit'], deposit + price);
		// 额外计算单个存钱罐存款	
	    let tags = piggyBank._drill_COET_tag || [];
	    for (let tag of tags) {
		   let match = tag.match(/^GearBinding(\d+)$/); 
		   if (match) { 
		       let extractedNumber = parseInt(match[1], 10); 
			   let depositIndex    = "deposit" + extractedNumber; 
			   let singleValue     = $gameSelfVariables.value([1, 110, depositIndex]);
			   singleValue += price;
			   $gameSelfVariables.setValue([1, 110, depositIndex], singleValue);
			   break;   
			}  
		}		
		
		let ownerEid = args.bulletTarget.data.ownerEid;
		$gameMap._backUpSpawnEventDataQJ = $gameMap._backUpSpawnEventDataQJ || {};
		delete $gameMap._backUpSpawnEventDataQJ[ownerEid];
		args.bulletTarget.setDead({t:['Time', 0], d:[1, 20, 1.5]});
		// 吃掉的正是锁定目标时立刻解锁，让追逐逻辑马上能选下一个
		if (piggyBank._chasingMoney === args.bulletTarget.index) piggyBank._chasingMoney = null;

	    if ( piggyBank.drill_COET_hasTag("贪欲存钱罐") ) return;
        // 猪猪存钱罐进化
        if ( deposit + price >= 1000000 ) {
		    piggyBank._evolution = true;
		    $gameSelfSwitches.setValue([$gameMap.mapId(), piggyBank._eventId, 'B'], true); 
	    }		
		return;
	}
	
};

// 猪猪存钱罐-失去存款
QJ.MPMZ.tl.ex_piggyBankLosesMoney = function(target) {
    if (!target) return;
    let eid = target._eventId;
    let tags = target._drill_COET_tag || []; 
    let extractedNumber = null;
    for (let tag of tags) {
        let match = tag.match(/^GearBinding(\d+)$/); 
        if (match) {
            extractedNumber = parseInt(match[1], 10); 
            break; // 只提取第一个匹配项
        }
    }	

    // 猪猪存钱罐物品破碎
    let armor = $dataArmors[extractedNumber];
    QJ.MPMZ.tl.ex_unequipPlayerSpecifiedEquipment(armor);
    // 累计被摧毁的次数
    $gameSelfVariables.addValue([1, 111, 'KillCount'], 1);
    // 失去存款
    let totalDeposit = $gameSelfVariables.value([1, 110, 'deposit']);  
    let depositIndex = "deposit" + extractedNumber;
    let deposit = $gameSelfVariables.value([1, 110, depositIndex]); 
    totalDeposit -= deposit;
    $gameSelfVariables.setValue([1, 110, depositIndex], 0);
	$gameSelfVariables.deleteValue([1, 110, depositIndex]);
    $gameSelfVariables.setValue([1, 110, 'deposit'], totalDeposit);
	let lossRate = (20 + Math.randomInt(30)) / 100;
	deposit = Math.floor(deposit * ( 1 - lossRate ));

    QJ.MPMZ.tl.spawnMoneyDropsByAmount(deposit, eid);

    // 消灭绑定子弹	
    let BName = 'piggyBank' + extractedNumber; 
    QJ.MPMZ.deleteProjectile(BName,{});		
};

// 根据金额按照钞票面值生成掉落物
QJ.MPMZ.tl.spawnMoneyDropsByAmount = function(amount, target = -1, dropPosition) {
    
	let string = "$gamePlayer";
    if (target < 0) {
		target = $gamePlayer;
	}
    if (target > 0) {
		string = `$gameMap.event(${target})`;
		target = $gameMap.event(target);
	}
    if (!target && !dropPosition) return;

    function splitDeposit(deposit) {
        // 递减顺序的大额优先面值
        const coinValues = [50000, 10000, 5000, 1000, 500, 100, 50, 10];
        let result = [];

        for (let coin of coinValues) {
            let c = Math.floor(deposit / coin);
            if (c > 0) {
                result.push({ coinValue: coin, count: c });
                deposit -= c * coin;
            }
        }
        return result;
    }
	
    function coinValueToItemId(coinValue) {

        let coinArr = [10, 50, 100, 500, 1000, 5000, 10000, 50000];
        let index = coinArr.indexOf(coinValue); 
        // 找到后 itemId = index + 4
        if (index >= 0) {
            return index + 4;
        }
        return 6; 
    }

    let pieces = splitDeposit(amount); 
    // 例如 deposit=12400 => pieces=[ {coinValue:10000,count:1},{coinValue:1000,count:2},{coinValue:100,count:4} ]
    for (let piece of pieces) {
        let coinValue = piece.coinValue;
        let c = piece.count;
        if (c <= 0) continue;

        // 获取 itemId
        let itemId = coinValueToItemId(coinValue);
        // 金身击杀使用当时的地图坐标，原死亡页可以在钞票全部生成前退场。
        const spawn = dropPosition
            ? `QJ.MPMZ.tl.ex_getEnemyDrops(null, $dataItems[${itemId}], {mapDrops:true, posX:${Number(dropPosition.posX)}, posY:${Number(dropPosition.posY)}})`
            : `dingk.Loot.getMapDrops(${string}, $dataItems[${itemId}])`;
        QJ.MPMZ.Shoot({
            position:[['P'],['P']],
            initialRotation:['S',0],
            imgRotation:['F'],
            collisionBox:['C',1],
            moveType:['S',0],
            existData:[	
                ...(dropPosition ? [] : [{ t:['S',string,false] }]),
				{ t:['Time',c]},
            ],
            moveJS:[
                [1,0,spawn],
                [1,0,"AudioManager.playSe({ name: 'Heal1', volume: 40, pitch: 130, pan: 0 })"],
            ]
        });
    }		
};

// 黄金猪猪存钱罐-光环效果 
QJ.MPMZ.tl.ex_piggyBankGoldenHalo = function(target) {
	
    let actor = $gameParty.leader(); 
	let eid = target._eventId;
	let level = 1 + $gameParty.leader().skillMasteryLevel(101);
    let equips = actor.equips().filter(equip => equip && equip.baseItemId === 37);
	let scale = 1 + (level * 0.25);
	
    for (let equip of equips) {
    let tag = "GearBinding" + equip.id; 
	var BName = 'goldenPiggyBank' + equip.id; 
    if ($gameMap.drill_COET_getEventsByTag_direct(tag).length == 0) { 
        target.drill_COET_addTag(tag); 
		$gameTemp._drill_COET_needRestatistics = true;
		break;
       }
    }
	
    let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
    let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() : $gameMap.displayY()`;
	let dCode = "if(this._needJS){$gameMap.clearSpawnEventQJ(" + eid + ");$gameActors.actor(1).removeState(116);}";
	  // 这颗子弹只管光环的判定和吸钱，本身不显示；金色光环是挂在它身上的史诗掉落外发光
	  var piggyBank = QJ.MPMZ.Shoot({
             img:'',
		     moveType:['D',true],
			 groupName:['servant','MamonAura','goldenPiggyBank',BName],
             position:[['S',posX],['S',posY]],
			 initialRotation:['S',0],
			 imgRotation:['F'],
			 extra:eid,
			 scale:scale,
			 z:"E",
             existData:[
			      {t:['S',`$gameMap.event(${eid})`,false]},
				  {t:['B',['money']],a:['F',QJ.MPMZ.tl.ex_piggyBankChasingMoney],p:[-1,true,true],c:['T',0,30,true],cb:['C',240]},
				  //{t:['G',['drops']],a:['F',QJ.MPMZ.tl.ex_piggyBankChasingMoney],p:[-1,true,true],c:['T',0,30,true]},
				  {t:['B',['money']],a:['F',QJ.MPMZ.tl.ex_piggyBankCollectingMoney],p:[-1,true,true,],cb:['C',15]},
				  {t:['F',QJ.MPMZ.tl.ex_piggyBankChaseStep]}
             ],
             collisionBox:['C',80],
			 moveF:[
			    [4,30,QJ.MPMZ.tl.ex_auraMamonsDemand],
				[300,600,QJ.MPMZ.tl.ex_piggyBankGenerateInterest],
			 ],
			 deadJS:[
			      dCode
			 ]
       });
		// 金色光环：和原来的 Light4 一样在事件下层、随熟练度放大，光心比事件坐标高约 4×scale 像素（原来锚点 0.52）。
		// 光效也进 goldenPiggyBank 组：存钱罐被打碎时 deleteProjectile 让它和光环子弹一起淡出 30 帧
		if (piggyBank && globalThis.dingk?.Loot?.legendaryDropFlare) {
		   dingk.Loot.legendaryDropFlare(piggyBank.index, null, { scale, y: -4 * scale, z: 'E', groups: ['goldenPiggyBank'] });
		}
		// 逆咒缚契约
		if (actor.hasSkill(71)) {	 
	       let index = piggyBank.index;
		   QJ.MPMZ.tl.ex_chainSpellBinding(undefined, index);		
		}	   		
};

// 玛门的索取
QJ.MPMZ.tl.ex_auraMamonsDemand = function() {
	
	let check = QJ.MPMZ.getBulletNumberBM(-1,['C',15],["MamonAura"]);
	if (check > 0) {
		$gameActors.actor(1).addState(116);
	} else {
		$gameActors.actor(1).removeState(116);
	}
	
};

// 贪欲存钱罐-吐利息
QJ.MPMZ.tl.ex_piggyBankGenerateInterest = function() {
	
    let eid = this.data.extra;
	let target = $gameMap.event(eid);
	if (!target) return;
	
	let totalDeposit = $gameSelfVariables.value([1, 110, 'deposit']);
 	    totalDeposit *= (1 + 0.5 * $gameParty.leader().skillMasteryLevel(101));
	let interest = Math.floor(totalDeposit * 0.00015);
	if (interest < 10) return;
    if (interest > 1000000) {
        const overflow = interest - 1000000;
        $gameSelfVariables.addValue([1, 110, 'deposit'], overflow);
        interest = 1000000;
    }
    QJ.MPMZ.tl.spawnMoneyDropsByAmount(interest, eid);
};


// 萨卡班甲鱼回旋攻击
QJ.MPMZ.tl.SacabambaspisCycloneJetCannon = function(initialize,args) {
  if (initialize === "attract") {
     const target = args && args.target;
     if (!(target instanceof Game_Event)) return;
     const eventId = target.eventId();
     const fudou = $gameSelfVariables.value([$gameMap.mapId(), eventId, 'fudou']);
     if (!$gameMap.event(eventId) || fudou > 80) return;

     const targetX = target.screenBoxXShowQJ();
     const targetY = target.screenBoxYShowQJ();
     const posX = this.inheritX();
     const posY = this.inheritY();
     const angle = QJ.calculateAngleByTwoPointAngle(targetX, targetY, posX, posY);
     if (Number.isNaN(angle)) return;
     // 每帧最多吸引 8 像素，不依赖敌人移速；接近中心时缩短距离，避免越过中心。
     const distance = Math.min(8, Math.hypot(posX - targetX, posY - targetY)) / $gameMap.tileWidth();
     target.mover().dotMoveByDeg(new DotMoveSystem.Degree(angle), distance);
     target._dotMovingCounter = 5;
     return;
  }
  
  if (initialize && initialize === "damage") { 
     let posX   = this.inheritX();
     let posY   = this.inheritY();
	 let scale  = this.scaleX;
 	 let damage = 5;
	 damage    += Math.randomInt(this.data.extraDamage);
	 //const rotDeg = Number.isFinite(this.rotationMove) ? this.rotationMove : 0;
	 //posX += 24 * Math.sin(rotDeg * Math.PI / 180);
	 //posY += -24 * Math.cos(rotDeg * Math.PI / 180);
	 let randomSeArray = ["軽いパンチ1","軽いパンチ2"];
	 let randomSe = randomSeArray[Math.floor(Math.random() * randomSeArray.length)];
	 AudioManager.playSe({ name: randomSe, volume: 80, pitch: 80 + Math.randomInt(40), pan: 0 });
	 // 撞墙演出
     QJ.MPMZ.Shoot({
          img: "animehit[5,4]",
          initialRotation: ['S', Math.randomInt(360)],
          position: [['S', posX], ['S', posY]],
          scale: scale,
          moveType: ['S', 0],
          opacity: 1,
          blendMode: 0,
          z: "E",
          existData: [
    	    { t: ['Time', 19] }
    	  ]
     });	 
	 // 撞击到目标后减速
	 if (!this._collided) {
		 this._collided = true;
		 this.changeAttribute('moveType',['S', '0|7~10/0~999|0']);
	 }
	 // 伤害结算；吸附由独立的每帧碰撞判定处理。
     const target = args && args.target;
     if (!(target instanceof Game_Event)) return;
	 QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage,{nonPlayerDamage:true,orbitingDamage:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:0}, args);
	 
     return;
  }

  if (initialize && initialize === "shoot") {
	  // 发射鱼雷
	 $gameMap.steupCEQJ(140,1,{throwObject:true});
     let posX        = this.inheritX();
     let posY        = this.inheritY();
	 let scale       = this.scaleY;
	 let extraDamage = 5 + $gameParty.leader().skillMasteryLevel(101) * 5;
	    extraDamage += 7 * (this.data.servantLevel || 1);
	 AudioManager.playSe({ name: "Explosion1", volume: 70, pitch: 150, pan: 0 });
     QJ.MPMZ.Shoot({
        img:"Sacabambaspis_attack[4,4]",
		groupName: ['Sacabambaspis'],
		position:[['S',posX],['S',posY]],
        initialRotation:['M'],
		imgRotation:['F'],
        moveType:['S','0|10~40/7~999|7'],
        scale:scale,
		extraDamage: extraDamage,
		aid: this.data.aid,
		collisionBox:['R', 16, 48],
		anchor:[0.5,0.5],
		z: 500,
        existData:[
		    {t:['Time', 180],a:['F',QJ.MPMZ.tl.SacabambaspisCycloneJetCannon,["crash"]]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.SacabambaspisCycloneJetCannon,["damage"]],p:[-1,false,true],c:['T',0,4,true]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.SacabambaspisCycloneJetCannon,["attract"]],p:[-1,false,true],c:['T',1,1,true]},
        ],
		moveJS:[
		    [4,4,`if (!this._collided) {
				    let xx = this.x / 48;
					let yy = this.y / 48;
				    let regionId = $gameMap.regionId( xx, yy );
					if ([255].includes(regionId)) {
						this._collided = true;
						this.changeAttribute('moveType',['S', 0]);
					}
			     }
		    `]
		]
     });
     return;
  }

  if (initialize && initialize === "crash") {
	  
     // 动作重置
	 if ( $gameMap.getGroupBulletListQJ('SacabambaspisCycloneJetCannon').length <= 1 ) {		 
	   if ($gamePlayer._drill_EASe_controller && $gamePlayer._drill_EASe_controller._drill_curBitmapName.includes("lift")) {
		   setTimeout(() => $gamePlayer.drill_EASA_setEnabled( true ), 200);
	   }
	 }
	 
	 // 考虑玩家有没有临时拆掉装备
     let lives = $gameMap.drill_COET_getEventsByTag_direct("萨卡班甲鱼").length;
	 let equipped = 0;
	 const eqs = $gameParty.leader().equips();
     for (let i = 1; i < eqs.length; i++) {
        const a = eqs[i];
        if (a && DataManager.isArmor(a)) {
          const baseId = (typeof a.baseItemId === 'number') ? a.baseItemId : a.id; 
          if (baseId == 44) equipped += 1;
        }
     }	 
	 if (lives >= equipped) return;
     this.changeAttribute('opacity',0);	  
     let XX  = this.x / 48;
     let YY  = this.y / 48;
	 let eid = $gameMap.spawnEventQJ(1,56,XX,YY,false);
	 let e   = $gameMap.event(eid);
	 if (!e) return;
	 let aid = this.data.aid;
     let tag = "bindArmor" + aid;
	 e.servantLevel = $dataArmors[aid].servantLevel || 1;
     e.drill_COET_addTag(tag);
     let condition = DrillUp.g_COFA_condition_list[10];
     let c_area = $gameMap.drill_COFA_getShapePointsWithCondition(Math.floor(XX), Math.floor(YY), "圆形区域", 3, condition);	 
        if (c_area.length > 0) {
                let p = c_area[Math.floor(Math.random() * c_area.length)];
                let xPlus = p.x - XX;
                let yPlus = p.y - YY;
                e.jump(xPlus, yPlus);
            } else {
                e.jump(0, 0);
        }	 
	 AudioManager.playSe({ name: "Jump2", volume: 80, pitch: 80 + Math.randomInt(40), pan: 0 });	 
	 
     return;
  }

  if (initialize && initialize === "start") {
	 // 举物动作 
	 $gameMap.steupCEQJ(140,1,{liftObject:true}); 
     let posX         = "$gamePlayer.screenBoxXShowQJ()";
	 let fixY         = 24 + (this._Drill_ECE.scale_x * 18);
	 let posY         = "$gamePlayer.screenBoxYShowQJ()-" + fixY; 	
	 let scale        = 1 + this._Drill_ECE.scale_x;
	 let scaleX       = scale;
	 let servantLevel = this.servantLevel || 1;
     let cur_dir      = this.direction();
	 if (cur_dir     == 2 || cur_dir == 4) scaleX = -scale;
	 // 捕获装备ID
	 const tags = this._drill_COET_tag || [];
     let ItemId = null;
     for (var i = 0; i < tags.length; i++) {
       let t = String(tags[i]);
       let m = t.match(/bindArmor\s*(\d+)/);
       if (m) { ItemId = Number(m[1]); break; }
     }
     QJ.MPMZ.Shoot({
        img:"Sacabambaspis",
		groupName: ['SacabambaspisCycloneJetCannon'],
		position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
		imgRotation:['S',0],
        moveType:['D',true],
        scale:[scaleX,scale],
		collisionBox:['C', 1],
		servantLevel: servantLevel,
		anchor:[0.5,0.5],
		aid: ItemId,
		z: 500,
        existData:[
		    {t:['S','TouchInput.drill_isLeftPressed()',true],a:['F',QJ.MPMZ.tl.SacabambaspisCycloneJetCannon,["shoot"]]},  
			{t:['S','TouchInput.drill_isRightPressed()||$gamePlayer.drill_EFOE_isPlaying()',true],a:['F',QJ.MPMZ.tl.SacabambaspisCycloneJetCannon,["crash"]]}, 
        ],
		moveJS:[
		    
		]
     });
      return;	  
  }

  if (initialize && initialize === "summon") {
	  let XX = $gamePlayer._x;
      let YY = $gamePlayer._y;
	  let eid = $gameMap.spawnEventQJ(1,56,XX,YY,false);
	  let e   = $gameMap.event(eid);
	  if (!e) return;
	  let condition = DrillUp.g_COFA_condition_list[10];
      let c_area = $gameMap.drill_COFA_getShapePointsWithCondition(Math.floor(XX), Math.floor(YY), "圆形区域", 3, condition);
        if (c_area.length > 0) {	  
		   let p = c_area[Math.floor(Math.random() * c_area.length)];
		   e.locate(p.x, p.y);
		}
	  let tag = "bindArmor" + this.id;
	  e.servantLevel = this.servantLevel || 1;
      e.drill_COET_addTag(tag);
      return;	  
  }
  
  if (initialize && initialize === "listener") {	  
	  if (!this) return;
	  this._Drill_ECE = this._Drill_ECE || {};
	  let servantLevel = this.servantLevel || 1;
	  let level = $gameParty.leader().skillMasteryLevel(101) + (this.servantLevel - 1);
	  // 适配王权征令
	  this._Drill_ECE.scale_x = 0.25 * level;
      this._Drill_ECE.scale_y = 0.25 * level;
      this._Drill_ECE.playing_type = "王权征令";
	  // 生成影子
	  let OffsetY = 3; 
	  let scale   = 0.9;
	  scale      *= (1 + this._Drill_ECE.scale_x);
	  OffsetY    -= this._Drill_ECE.scale_x  * 16;
	  QJ.MPMZ.tl.ex_objectShadowGeneration.call(this,0,OffsetY,scale);
	  // 事件碰撞体设置
	  let width   = 1 + (0.25 * level);
	  let height  = 0.5 + (0.125 * level);
	  this.setWidth(width);
	  this.setHeight(height);
	  this.setOffsetX(0.125 * level);
	  this.setOffsetY(-0.5 + 0.1 * level);
	  // 移动方式设定
	  this.setDpf(0.05);
      this.setAcc(40, 3);
      this.setInertia(0.5);	  
	  // 子弹碰撞体设置
	  setTimeout(() => {
		  let range = 8 + level * 2;
		  let ox    = 5 * level;
		  let oy    = -15 + 2 * level;;
		  this.changeCBQJ(['C',range],ox,oy);
	  // 从者监听器
	  let eid   =  this._eventId;
      let posX  = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
      let posY  = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() : $gameMap.displayY()`;
	  let sCode = `$gameMap.steupCEQJ(205, ${eid}, {deadType:2})`;
	  let dCode = "if(this._needJS){$gameMap.clearSpawnEventQJ(" + eid + ")}";
	  let Sacabambaspis = QJ.MPMZ.Shoot({
		     moveType:['D',false],
			 groupName:['servant','Sacabambaspis',`Sacabambaspis${eid}`],
             position:[['S',posX],['S',posY]],
			 initialRotation:['S',0],
			 imgRotation:['F'],
			 extra:eid,
			 anchor:[0.5,0.5],
             existData:[
			      {t:['S',`!$gameMap.event(${eid})`,true], c:['T',10,10,true]},  
			      {t:['S',`$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`,true], c:['T',10,10,true]},  
				  {t:['S',`$gameMap.event(${eid}) && !$gameMap.event(${eid}).isJumping() && $gameMap.regionId( $gameMap.event(${eid}).centerRealX(), $gameMap.event(${eid}).centerRealY() ) === 8
				  `,true], a:['S', sCode], c:['T',20,20,true]}, 
             ],
			 moveF: [	
			 ],
             collisionBox:['C',2],
			 deadJS:[dCode],
       });
	   
		// 逆咒缚契约
		if ($gameParty.leader().hasSkill(71)) {	 
	       let index = Sacabambaspis.index;
		   QJ.MPMZ.tl.ex_chainSpellBinding(undefined, index);		
		}
      }, 400);		
      return;	  
  }  
};


// 玩家通过铁砧修复武器/打铁
QJ.MPMZ.tl.playerRepairWeaponWithAnvil = function(initialize) {
	
   // 刷新武器温度和锻造情况
   if (initialize && initialize === "refresh") { 
       this._residualHeat = this._residualHeat || 0;
	   let durMax = this.data.durMax;
	   let ratio = this._residualHeat / durMax;
	   let Heat = 0;
	   if (ratio > 0) {
		   Heat = Math.round(ratio * 255);
		   Heat = Math.min(255, Heat);
		   this._residualHeat -= 8;
		   if (ratio > 0.8)  this._residualHeat -= 14;
		   if (ratio > 0.4)  this._residualHeat -= 10;
		   this._residualHeat = Math.max(0, this._residualHeat);
	   }
	   if (Heat <= 0) return;
	   this.changeAttribute('tone', [Heat, 0, 0, 0]);
	   // 温度恢复、结束过热效果
       if (ratio < 0.8 && this._smoke) {
           this._smoke = false;
		   $gameScreen._particle.reservePluginCommand(20,{},['clear', 'smoke_c-A'],0);
		   AudioManager.playSe({ name: "シューという火が消える時のSE", volume: 60, pitch: 100, pan: 0 });
	   }		   
	   return;
   }
   // 敲打武器的演出
   if (initialize && initialize === "repair") {
       AudioManager.playSe({name: "Hammer",volume: 65,pitch: Math.randomInt(100) + 50,pan: 0});
	   let actor = $gameParty.leader();
  	   let eid = this.data.eid;
	   let wid = this.data.weapon;
	   let index = Math.randomInt(9999);
	   let tag = "tag:event" + index;
	   let xx = -5 + Math.randomInt(10);
       let yy = -30 + Math.randomInt(10);
       $gameScreen._particle.particleGroupSet(eid, `smithHit_cp-${index}`, `event:${eid}`, tag, "smithHit_cp");      
       setTimeout(() => $gameScreen._particle.pluginCommand(null, ['update', tag, 'pos', String(xx), String(yy)], eid), 20);
	   //let distance = 1 + Math.randomInt(2);
	   //this.addTimelineEffect('S',[Math.randomInt(360),distance,4]); 
       this._residualHeat = this._residualHeat || 0;
	   let damage = chahuiUtil.getVarianceDamage(1);
	   if (actor.hasSkill(45)) {
	     let ratio = actor.skillMasteryLevel(45) / 100;
         let extra = Math.round(ratio * chahuiUtil.getVarianceDamage(2));
         damage += extra;		 
	   }
	   this._residualHeat += damage;
	   const dx2 = 15 - Math.randomInt(30);
	   const durMax = this.data.durMax;
	   SimpleMapDamageQJ.put(1, eid, damage, dx2, -68);
	   // 武器过热-失去打磨效果
	   if (this._residualHeat >= durMax && !this._smoke) {
		 $gameScreen._particle.particleSet(0,'smoke_c-A',`event:${eid}`,'smoke_c');	
         $gameScreen._particle.particleUpdate(['smoke_c-A','pos',0,-40]);
		 AudioManager.playSe({ name: "Fire2", volume: 60, pitch: 100, pan: 0 });
         this._smoke = true;		 
	   }
	   // 获得耐久度奖励	   
	   if (!this._smoke) {
		 let ratio = this._residualHeat / durMax;   
		 let dur = Math.randomInt(3);
		 if (ratio > 0.8) dur += Math.randomInt(5);
		 if (ratio > 0.4) dur += Math.randomInt(5);
		 if (dur > 0) {
			if ($dataWeapons[wid].durability >= durMax)  return;
		    $dataWeapons[wid].durability += dur;
			let heal = "+" + dur;
			let index = this.index;
            QJ.MPMZ.Shoot({
                img: ['T', heal, 0, '#06ff00', 12],
                position: [['B',index], ['B',index]],
                initialRotation: ['S', 0],
                imgRotation: ['F'],
                opacity: '0|1~90/0',
                moveType: ['S', '0|1~90/0.1~999|0.1'],
                existData: [{ t: ['Time', 90] }]
            });			
		 }
	   }	   
	   return;
   }
   // 召唤铁砧
   if (initialize && initialize === "summon") {
	   
     let failed = false;
	 let weapon = $gameParty.leader().equips()[0];
     let wtype  = weapon.wtypeId;	 
	 // 无法修理魔法武器和美食武器
	 if (wtype >= 4)  failed = true;
	 if ($gameParty.leader().hasSkill(81))  failed = true;
	 if (weapon.traits && weapon.traits[0].dataId === 2 )  failed = true;
	 // 可能遇到的锻造锤问题
	 if (weapon.baseItemId && weapon.baseItemId === 22 )  failed = true;
	 // 无法修理史诗武器
	 if (weapon?.meta?.颜色 == "13")  failed = true;
	 
	 if (failed) {
		QJ.MPMZ.tl.ex_chahuiExpressWarning(6);
        return;		
	 }
	 
     $gameMap.spawnEventQJ(1, 21, this.data.landing[0], this.data.landing[1], true);
     return;
   }
   // 举起铁砧并检查场地：铁砧画在头顶，判定在玩家身上，所以是两颗子弹
   if (initialize && initialize === "preview") {
     let anvil = QJ.MPMZ.Shoot({
        img: "Anvil",
        position: [['S', $gamePlayer.screenBoxXShowQJ()], ['S', $gamePlayer.screenBoxYShowQJ() - 35]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.5, 0.32],
        existData: [{t:['Time',60]}],
     });
     // 扇形查敌人和物件，圆形查不可通行图块；高亮直接读这两条规则。举满才判定，所以两条都卡在最后几帧。
     let bullet = QJ.MPMZ.Shoot({
        position: [['P'], ['P']],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.5, 0.5],
        collisionBox: ['S', 120, 45, 90],
        landing: [(anvil.x - 25) / 48, (anvil.y + 60) / 48],
        deadJS: ["QJ.MPMZ.tl.endBulletTileCheck()"],
        existData: [
           {t:['G',['"enemy"','"object"']], a:['S', "QJ.MPMZ.tl.ex_chahuiExpressWarning(5)"], c:['S', "this.time > 55"]},
           {t:['NP'], a:['S', "QJ.MPMZ.tl.ex_chahuiExpressWarning(5)"], cb:['C',32], c:['S', "this.time > 55"]},
           {t:['Time',60], a:['F', QJ.MPMZ.tl.playerRepairWeaponWithAnvil, ["summon"]]},
        ],
     });
     QJ.MPMZ.tl.showBulletTileCheck(bullet);
     return;
   }
   // 移除铁砧
   if (initialize && initialize === "remove") {
     let list = $gameMap.getGroupBulletListQJ('Anvil');
	 if (list > 0) {
		 let bid = list[0];
		 let bullet = $gameMap._mapBulletsQJ[bid];
		 if (!bullet || !bullet.data) return;
		 let eid = bullet.data.eid;
		 let wid = bullet.data.weapon;		 
		 // 确保锻造锤被替换
		 let actor = $gameParty.leader();
		 if (!actor.equips()[0] || actor.equips()[0].baseItemId == 22) {
			 actor.changeEquipById(1, 4);
		 }
		 QJ.MPMZ.deleteProjectile('Anvil');
		 $gameMap.clearSpawnEventQJ(eid);
		 let weapon = $dataWeapons[wid];
		 if (weapon) {
			 $gameParty.gainItem(weapon, 1);			 
			 let weapons = $gameParty.allItems().filter(function(item) {
			     return item && DataManager.isWeapon(item) && item.baseItemId === 22;
			 });
			 weapons.forEach(function(w) {
    			 $gameParty.loseItem(w, 1);
			 });
			 // 移除特定状态并更新武器图像
			 QJ.MPMZ.tl.ex_playerWeaponImage(true);
		 }

	 }
     return;
   }   

   if (initialize && initialize === "start") {
	 // 放置铁砧和放置武器  
     AudioManager.playSe({name: "Hammer",volume: 75,pitch: Math.randomInt(60) + 70,pan: 0});	   
	 let weapon = $gameParty.leader().equips()[0];
     let weaponImage = "weapon/weapon" + weapon.baseItemId; 
     let eid = this._eventId;
     let posX = $gameMap.event(eid).screenBoxXShowQJ();
     let posY = $gameMap.event(eid).screenBoxYShowQJ() - 15;	 
     let Anvil = QJ.MPMZ.Shoot({
        img:weaponImage,
		groupName: ['Anvil'],
		position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
		imgRotation:['F',-45],
        moveType:['S',0],
        scale:0.8,
		collisionBox:['R',2,32],
		weapon: weapon.id,
		eid: eid,
		z: 5,
		durMax: weapon.durMax,
        existData:[
           {t:['B',['playerSkill']], a:['F', QJ.MPMZ.tl.playerRepairWeaponWithAnvil, ["repair"]], p:[-1,false,true]},
        ],
		moveF:[
		   [16,16,QJ.MPMZ.tl.playerRepairWeaponWithAnvil, ["refresh"]]
		]
     });
     // 隐藏并替换武器
	 $gameParty.leader().changeEquipById(1, 22);
     $gameParty.loseItem(weapon, 1);
     // 移除特定状态并更新武器图像
     $gameParty.leader().removeState(62);
     QJ.MPMZ.tl.ex_playerWeaponImage(true);
	 // 标记事件
	 $gameSelfVariables.setValue([$gameMap.mapId(), eid, 'weaponId'], weapon.id);
     return;	 
   }
   
   // 检查铁砧召唤环境
   if (initialize && initialize === "environmentCheck") {
      if (!this)  return;
	  // 正在水里
	  if ( $gameParty.leader()._characterName == "$player_swim" ) {
		  QJ.MPMZ.tl.ex_chahuiExpressWarning(4);
		  return false;
	  }	  
	  // 系统忙碌状态
	  if ( !$gameSwitches.value(3) || $gameSwitches.value(14) ) {
		  QJ.MPMZ.tl.ex_chahuiExpressWarning(2);
		  return false;
	  }
	  // 正在举物
	  if ( $gamePlayer._drill_PT_is_lifting ) {
		  QJ.MPMZ.tl.ex_chahuiExpressWarning(3);
		  return false;
	  }
       return true;	  
   }	   
};


// 红色的角/红色有角三倍速
QJ.MPMZ.tl.redHornRecharge = function (extra = {}) {
	
    if (extra.listener) {
      if ($gameMap.getGroupBulletListQJ('redHorn').length > 0) return		
      QJ.MPMZ.Shoot({
		groupName: ['redHorn'],
		position:[['S',0],['S',0]],
        moveType:['S',0],
        existData:[
           {t:['S',"!$gameParty.leader().hasSkill(68)",true]},
        ],
		moveF:[
		   [30,5,QJ.MPMZ.tl.redHornRecharge, [{update:true}]]
		]
     }); 
     return;	 
	}
	
	if (extra.update) {
		
	  this._coolDown = this._coolDown || 0;	
	  if (this._coolDown > 0) {
	     this._coolDown -= 1;
	     return;
	  }
	  
	   const leader = $gameParty.leader();
	   if (leader.hasSkill(68) && leader.skillMasteryUses(68) < 3 ) { 
		   AudioManager.playSe({ name: "Flash1", volume: 60, pitch: 130, pan: 0 });
		   let data = $gameScreen._particle.particleSet(0,'explode_cp_1','player');
		   $gameScreen._particle.particleUpdate(['explode_cp_1','pos','0','-12']);
		   $gameScreen._particle.particleUpdate(['explode_cp_1','color','#ff4665']);
		   if (data) data.clear = true;		   
		   leader.gainSkillMasteryUses(68, 1);
		   QJ.MPMZ.tl.redHornRecharge({redHornMark:true});
		   let baseCD = 70;
		   baseCD    -= 12 * leader.skillMasteryLevel(68);
		   baseCD    *= (100 - (15 * leader.skillMasteryLevel(28))) / 100;
		   baseCD     = Math.max(1, Math.round(baseCD));
		   this._coolDown = baseCD;
	   } else {
		   this._coolDown = 6;
	   }
		return;  
	}
	
	if (extra.redHornMark) {
	   // 更新可使用次数标记
	   for (let i = 1; i <= $gameParty.leader().skillMasteryUses(68); i++) {
          const pos  = PlayerHpHud.getPosition();
          const zoom = $gameScreen.zoomScale();
          const Ad   = Utils.isMobileDevice();
		  let posX   = (pos.x - 10 - 32 * i) / zoom;
          let posY   = (pos.y + 16) / zoom;
          if (Ad)  posY += 8;
		  let name   = `redHornMark${i}`;
		  if ($gameMap.getGroupBulletListQJ(name).length == 0) {
		  QJ.MPMZ.Shoot({
			 img: ['I', 609], 
			 groupName: [`redHornMark${i}`],
			 position: [['S', posX],['S', posY]],
			 initialRotation: ["S", 0],
             imgRotation: ["S", 0],
			 moveType: ['S',0],
             opacity: 1,
             scale: 0.5,
             collisionBox: ['C', Ad ? 16 : 8],
			 onScreen:true,			 
			 existData: [
				{t:['S',`!$gameParty.leader().hasSkill(68) || $gameParty.leader().skillMasteryUses(68) < ${i}`,true]},
			 ],
			 timeline: ['B',0,120,[0.75,60]]
		  });
		 }		  
	   }
     }	   
	
};


// 连锁咒缚
QJ.MPMZ.tl.ex_chainSpellBinding = function(unchain, index) {

    let actor = $gameParty.leader(); 	
	// 解除装备效果
	if (unchain) {
    $dataStates[97].plusXParams[7] = 0;    
    let equips = actor.equips(); 
	let count = 0;
       for (let index = 1; index < equips.length; index++) {
           let equip = equips[index];
           if (!equip) continue; // 跳过空装备
           if ( equip.baseItemId === 48 ) {
			count += 1;			
           }
	     }
	  // 卸除最后一个装备时，视为解除效果	 
	  if (count <= 1) {
		  QJ.MPMZ.deleteProjectile('spellBindingContract',{d:[0,30]});		
	  }
	  return;
    }	  
	
  // ---------- 契约模板 ----------
  const spawnLaserByIndex = (idx) => {
    QJ.MPMZ.Laser({
      imgPoint: 'null1',
      img: "Magic/Eletric A-Red[3,3,4]",
      groupName: ['spellBindingContract'],
      rotation: ['BT', idx],
      position: [['P'], ['P']],
      judgeWidth: 5,
      judgeMode: ['W', 5],
      blendMode: 1,
      scaleX: 0.5,
      opacity: 0.9,
      rotationStatic: false,
      positionStatic: false,
      positionSpread: 0,
      z: "E",
      length: ['D', ['P'], ['P'], ['B', idx], ['B', idx]],
      existData: [
        { t: ['BE', idx] },
      ],
      moveJS: [
            [4, 30, `const list = $gameMap.getGroupBulletListQJ('spellBindingContract');
                let HPvalue = list.length * 0.01;
                $dataStates[97].plusXParams[7] = HPvalue;`]
      ]
    });
  };
  
  // ---------- 指定生成 ----------
  if (index && index > 0) { 
    const list = $gameMap.getGroupBulletListQJ('servant');
    spawnLaserByIndex(index);
    return;
  }

  if ($gameMap.getGroupBulletListQJ('spellBindingContract').length > 0) return;

  // ---------- 针对在场从者生成 ----------
  const list = $gameMap.getGroupBulletListQJ('servant');
  for (let i = 0; i < list.length; i++) {
    spawnLaserByIndex(list[i]);
  }  
  
};	


// 站立回复体力
QJ.MPMZ.tl.ex_standHpRegen = function(initialize, regionId) {

    if (initialize && initialize === "start") {
	 QJ.MPMZ.Shoot({
		groupName:['standHpRegen'],
        position:[['P'],['P']],
		moveType:['D',true],
        existData:[	
		    { t: ["S", "$gameParty.leader().hasSkill(58)", false],a: ["S", "$gameParty.leader().removeState(90)"] }  
        ],
		moveF:[
		    [30, 30, QJ.MPMZ.tl.ex_standHpRegen, [undefined, 5]]			
		]		
     });
	}		
	
	let stand = !$gamePlayer.isMoved();
	let region = null;
	if (regionId) {
		region = $gameMap.regionId( Math.floor($gamePlayer.centerRealX()), Math.floor($gamePlayer.centerRealY()) ) !== regionId;
	}
	
	if (stand && !region) {
		$gameParty.leader().addState(90);
	} else {
		$gameParty.leader().removeState(90);
	}
	
};


// 宝石魔术-宝石攻击
QJ.MPMZ.tl.ex_gemMagicAttack = function(initialize, args) {
	
	if (initialize && initialize === "start") {

    const target = args && args.target;
    if (!(target instanceof Game_Event)) return;

	// 结算宝石属性
    let list = $gameParty.customItemTypeList('gem');
	if (list.length == 0) return;
    let gemId = list[Math.floor(Math.random() * list.length)];
    let item = $dataItems[gemId];
    let color = '#34c2fc';
    let addedStatusType, addedStatusChance, addedStatusDamage;
    switch(gemId) {
        case 314:
        color = '#d00000';
        addedStatusType = 8;
        addedStatusChance = 6000;
        addedStatusDamage = 12;
        break;
    }	  
	let posX = $gamePlayer.screenBoxXShowQJ();
	let posY = $gamePlayer.screenBoxYShowQJ(); 
	let tarX = target.screenBoxXShowQJ();
	let tarY = target.screenBoxYShowQJ();
    let angle = QJ.calculateAngleByTwoPointAngle(posX, posY, tarX, tarY);
    // 播放随机 SE 音效
    let randomSeArray = ["Ice4","Ice5","Ice6","Ice7","Ice8"];
    let randomSe = randomSeArray[Math.floor(Math.random() * randomSeArray.length)];
    let randomPitch = 100 + Math.randomInt(50);
    AudioManager.playSe({ name: randomSe, volume: 45, pitch: randomPitch, pan: 0 });

	let damage = Math.round(item.price / 10);
	damage = QJ.MPMZ.tl.randIntByRatio(damage);
            QJ.MPMZ.Shoot({
               img:['I', item.iconIndex],
			   initialRotation:['S',angle],
               afterImage:[color,'0|1~16/0',16,4],
               moveType:['S','0|12~30/8~999|8'],
               position:[['P'],['P']],
			   imgRotation:['F'],
			   gem: gemId,
			   scale:0.25,
			   collisionBox: ['C', 12],
               existData:[
                  {t:['Time',180],d:[1,20,0.1]},
                  {t:['G',['"enemy"','"object"']],
                   a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,
                     [damage,{magicAttack:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true, addedStatusType, addedStatusChance, addedStatusDamage}]]}
               ],
			   deadF:[
			      [QJ.MPMZ.tl.ex_gemMagicAttack,["broken"]]
			   ]
            });
	 return;		
	}			

   if (initialize && initialize === "broken") {
	   this.changeAttribute("opacity",0);	
       let posX = this.inheritX();
       let posY = this.inheritY();
	   let itemId = this.data.gem;
        // 武器碎片破损粒子演出
        QJ.MPMZ.Shoot({
            initialRotation: 90,
            existData: [
                { t: ['Time', 3] }
            ],
            moveType: ['S', 0],
            position: [['S', posX],['S', posY]],
            particles: [
                {
                    img: `weapon/gem${itemId}[8]`,
                    intervalTime: 1,
                    bundleNumber: 5,
                    synScale: true,
                    offsetMin: [-2, 0, -10],
                    offsetMax: [0, 2, 10],
                    existTime: 60,
                    disappearTime: 20,
                    disappearScale: 0.5,
                    scaleXMin: 0.5,
                    scaleXMax: 0.5,
                    moveType: [
                        '(()=>{let a = this.remA = this.remA ? this.remA : (Math.random()*3-1.5);return a*t;})()',
                        '(()=>{let a = t<30?t:(30+(t-30)/2);return 8/60*a*(60-a);})()'
                    ]
                }
            ]
        });
        // 失去宝石
        let item = $dataItems[itemId];
        $gameParty.loseItem(item, 1);
        $gameSystem._drill_GFTH_styleId = 4;
        let context = "\\fs[22]\\ii[" + itemId + "]";
        if (ConfigManager.language > 1) context = "\\fs[18]\\ii[" + itemId + "]";
        $gameTemp.drill_GFTH_pushNewText( context );      
  }
   
};


// 夜雾幻影
QJ.MPMZ.tl.ex_mistyNightPhantom = function(unchain) {

    QJ.MPMZ.deleteProjectile('MistyNightPhantom');
	$gamePlayer._opacity = 255;

    let actor = $gameParty.leader(); 	
    let equips = actor.equips(); 
	let count = 0;
       for (let index = 1; index < equips.length; index++) {
           let equip = equips[index];
           if (!equip) continue; // 跳过空装备
           if ( equip.baseItemId === 31 ) {
			count += 1;			
           }
	     }	 
	  // 卸除最后一个装备时，视为解除效果	 
	  if (count <= 0 && unchain) {
		  return;
	  }
	
	
	 let time = 400;
	 time -= 40 * count;
	 let reTime = time + 90;
	 // 结算状态显示的描述时长
	 let value = Math.round(time / 0.6) / 100;
	 $gameVariables.setValue(221, value);
	 
	 QJ.MPMZ.Shoot({
		groupName:['MistyNightPhantom'],
        position:[['P'],['P']],
		moveType:['D',true],
        existData:[	

        ],
		moveJS:[
		    [time, time, "$gamePlayer.startOpacity(60, 40);AudioManager.playSe({ name: 'Darkness3', volume: 50, pitch: 80, pan: 0 })"],
			[reTime, time, "$gamePlayer.startOpacity(60, 255)"],
		],
		deadJS:[]		
    });

	
};

//=============================================================================
// 85 号护甲(名字未定,捏他 JOJO 第六部的替身「潜水员坠落 Diver Down」):「不可名状的M³」作为从者潜伏在玩家影子里
//=============================================================================
// - 队长身上有 85 号时,玩家监听器(ex_playerConditionCheck,兼玩家影子)的贴图 Shadow1 换成空图,改由一颗跟着玩家的
//   PixelFX m3-shadow(一滩长着 M³ 眼睛的影子)当影子;穿几件都只换一次,全部卸下换回 Shadow1。
//   显隐跟着原影子走:原影子不透明度为 0 时(水里、51 号图、掉进熔浆、死亡演出等各处改的都是监听器的不透明度)M³ 影子也藏起来,
//   藏起来期间 M³ 不出招(比如玩家在游泳)
// - 每件 85 号是一个独立的出招位:空着的时候每隔 scanInterval 帧找一次玩家身边 range 像素内最近的敌人(enemy 组 + BOSS 组,
//   如 1 号图 126 号哥雷姆),有就在它的判定框中心放影子触手(m3-tendrils,同 M³ 的远程攻击)。放出去之后这个出招位一直占着,
//   等触手播完(busyFrames)再冷却 cooldown 帧才空出来;n 件最多同时 n 次触手,两次之间至少隔 launchGap 帧,
//   优先打还没被触手瞄上的敌人。出招位就是还活着的 m3ServantStrike 控制子弹(播完 + 冷却后才消失),换图时随子弹一起清空
// - 影子池定在放下那一刻的位置(同 M³ 打玩家,敌人走开就躲掉了,不做锁头),
//   抽中时以放下那一刻它的判定框中心为圆心结算一次(魔法、从者伤害不继承玩家特性,不打从者;object 组只打同时在 BOSS 组的)
// - 伤害 ×(1 + damageStep·(n−1)),101 号从者熟练度(王权征令每件 +1)每级再 ×(1 + masteryStep·级);伤害在放触手那一刻抽好
// - 抽中时 blind.chance% 让敌人致盲:敌人版致盲还没做,先占位(见 blind)
// - 时停、事件执行中、对话中、队长死亡或在坠落/死亡演出中(20 号字符串非空)都不出招;时停时控制子弹也不计数
// 不用数据库备注:监听器每 30 帧(和进图建好监听器时)调用 ex_m3ServantSync 对一次件数,穿上、卸下、换图、读档都能跟上
QJ.MPMZ.tl.ex_m3ServantFx = {
    armorId: 85,
    group: 'm3ServantShadow',
    // 除了 enemy 组还打的组:事件页备注 <Group:"object",BOSS> / <Group:"enemy",BOSS>(逗号后不留空格、BOSS 不加引号,
    // QJ 按逗号原样切分;沙卡班甲鱼王、BOSS 型妹抖兔已经这么写)。页面备注每页各算,只有写了的那页才是 BOSS。
    // 脚本里整个改写 _groupListQJ 的要自己带上 BOSS(被封印的米斯特汀:QJ.MPMZ.tl.MystletainnHitGroups)
    bossGroup: 'BOSS',
    range: 250,           // 索敌半径(像素,玩家与敌人判定框中心的距离;同 M³ 自己放影子触手的距离)
    scanInterval: 60,     // 有空出招位时每隔多少帧找一次敌人(没找到就等下一轮)
    busyFrames: 192,      // 一次影子触手从放下到播完(m3-tendrils 3.2 秒),这段时间出招位一直占着
    cooldown: 60,         // 播完之后这个出招位再冷却多少帧(用户定:从触手攻击结束才开始 60 帧倒计时)
    poolOffsetY: 12,      // 影子池放在目标判定框中心再往下多少像素(用户定 +12)
    launchGap: 30,        // 几个出招位同时空着时,两次放触手之间至少隔多少帧(用户定 30,15 不够)
    damage: 50,           // 1 件时每次抽中 damage ~ damage + damageRange(魔法),同 M³ 抽玩家
    damageRange: 40,
    damageStep: 0.5,      // 每多一件伤害 +50%:5 件 ×3
    masteryStep: 0.33,    // 101 号从者熟练度每级伤害 +33%(和件数的倍率相乘)
    // 抽中存活的敌人时 chance% 致盲 minutes 分钟:走统一伤害结算的指定异常(addedStatusType),
    // 敌人版致盲还没做 —— DamagePipeline.js 的 DP.applyStatus 异常表里还没有 17 号,现在什么都不发生;登记进去就自动生效
    blind: {stateId: 17, chance: 75, minutes: 2},
    fadeIn: 20            // 穿上时 M³ 影子淡入的帧数(进图、读档时直接出现)
};

// 身上装备的 85 号件数(独立物品按 baseItemId 认)
QJ.MPMZ.tl.ex_m3ServantCount = function (actor = $gameParty.leader()) {
    if (!actor) return 0;
    const id = QJ.MPMZ.tl.ex_m3ServantFx.armorId;
    return actor.equips().filter(e => e && DataManager.isArmor(e) && (e.baseItemId || e.id) === id).length;
};

// 占着的出招位:还活着的控制子弹(触手播完 + 冷却后才消失)
QJ.MPMZ.tl.ex_m3ServantBusy = function () {
    return $gameMap.getGroupBulletListQJ('m3ServantStrike').map(id => $gameMap._mapBulletsQJ[id]).filter(b => b && !b.dead);
};

// 玩家监听器(system 组,只有它一颗)
QJ.MPMZ.tl.ex_m3ServantListener = function () {
    for (const id of $gameMap.getGroupBulletListQJ('system')) {
        const b = $gameMap._mapBulletsQJ[id];
        if (b && !b.dead) return b;
    }
    return null;
};

// 对一次件数:有就把原影子换成 M³ 影子(没有 PixelFX 或特效满了就保留原影子、也不出招),没有就换回原影子、M³ 影子淡出
// extra.instant:进图建监听器时调用,M³ 影子直接出现不淡入
QJ.MPMZ.tl.ex_m3ServantSync = function (extra = {}) {
    if (!(SceneManager._scene instanceof Scene_Map) || !$dataMap || !$gameMap._mapBulletsQJ) return;
    const fx = QJ.MPMZ.tl.ex_m3ServantFx;
    const listener = QJ.MPMZ.tl.ex_m3ServantListener();
    const count = listener ? QJ.MPMZ.tl.ex_m3ServantCount() : 0;
    const shadows = $gameMap.getGroupBulletListQJ(fx.group).map(id => $gameMap._mapBulletsQJ[id]).filter(b => b && !b.dead);
    if (count <= 0) {
        if (shadows.length) QJ.MPMZ.deleteProjectile(fx.group, {d: [0, fx.fadeIn]});
        if (listener && listener._m3ServantShadow) {
            listener.changeAttribute('img', 'Shadow1');
            listener._m3ServantShadow = false;
        }
        return;
    }
    let shadow = shadows[0];
    if (!shadow) {
        if (!globalThis.ShiroinPixelFX?.shoot || !(ShiroinPixelFX.room() > 0)) return;
        const shown = listener.opacity > 0 ? 1 : 0;
        try {
            shadow = ShiroinPixelFX.shoot('m3-shadow', {scale: 1, fadeIn: extra.instant ? 0 : fx.fadeIn}, {
                groupName: [fx.group],
                position: [['P'], ['P', 17]],      // 原影子是玩家格子中心往下 18(脚底往上 6),用户看过嫌靠下,上移 1
                initialRotation: 0,
                imgRotation: ['F'],
                moveType: ['D', true],
                z: 'E',
                opacity: shown,
                collisionBox: ['C', 1],
                existData: [],
                moveF: [[0, 0, QJ.MPMZ.tl.ex_m3ServantTick, [{scan: fx.scanInterval}]]]
            });
        } catch (error) {
            console.warn('[M³ 影子] m3-shadow 启动失败', error);
            shadow = null;
        }
        if (!shadow) return;
        shadow._m3ShadowShown = shown;
        QJ.MPMZ.tl.ex_m3TendrilsFx.prewarm();   // 先把触手录好,第一次出招不用边播边录
    }
    shadow._m3ServantCount = count;
    shadow._m3ListenerIndex = listener.index;
    if (!listener._m3ServantShadow) {
        listener.changeAttribute('img', 'null1');
        listener._m3ServantShadow = true;
    }
};

// M³ 影子每帧:跟着原影子显隐;有空出招位时到点找敌人放触手
QJ.MPMZ.tl.ex_m3ServantTick = function (state) {
    const tl = QJ.MPMZ.tl, fx = tl.ex_m3ServantFx;
    // 只存监听器的编号(存档里别存别的子弹对象),对不上(监听器重建过)再找一次
    let listener = $gameMap._mapBulletsQJ[this._m3ListenerIndex];
    if (!listener || listener.dead || !listener.data?.groupName?.includes('system')) {
        listener = tl.ex_m3ServantListener();
        this._m3ListenerIndex = listener ? listener.index : null;
    }
    const shown = listener && listener.opacity > 0 ? 1 : 0;
    if (this._m3ShadowShown !== shown) {
        this.changeAttribute('opacity', shown);
        this._m3ShadowShown = shown;
    }
    const leader = $gameParty.leader();
    if (!shown || tl.ex_m3TendrilsFx.isTimeStopped() || $gameMap.isEventRunning() || $gameMessage.isBusy()
        || !leader || leader.isDead() || String($gameStrings.value(20) || '').trim() !== '') return;
    const n = Math.max(1, this._m3ServantCount || 1);
    if (state.scan > 0) state.scan--;           // 占满时也照走,出招位一空出来就能立刻找(不再多等 launchGap)
    if (state.scan > 0) return;
    const busy = tl.ex_m3ServantBusy();
    if (busy.length >= n) return;               // 出招位都占着:不找(冷却中)
    // 已经被触手瞄上、还没抽中的敌人先不挑(有别的可打时)
    const target = tl.ex_m3ServantFindTarget(fx.range, new Set(busy.filter(b => !b._m3Hit).map(b => b._m3TargetId)));
    state.scan = target ? fx.launchGap : fx.scanInterval;
    if (target) tl.ex_m3ServantStrike(target, n);
};

// 不打从者(魔剑从者也在 enemy 组里)
QJ.MPMZ.tl.ex_m3ServantCanHit = function (event) {
    return !!event && !event._erased && !event.drill_COET_hasTag?.('从者');
};

// 玩家身边最近的目标(enemy 组 + BOSS 组,没死、HP 大于 0);avoid 里的事件编号只在没有别的目标时才挑
QJ.MPMZ.tl.ex_m3ServantFindTarget = function (range, avoid = null) {
    const mapId = $gameMap.mapId(), px = $gamePlayer.screenBoxXQJ(), py = $gamePlayer.screenBoxYQJ();
    let target = null, distance = range * range, fallback = null, fallbackDistance = range * range;
    const ids = new Set([...$gameMap.getGroupEventListQJ('"enemy"'), ...$gameMap.getGroupEventListQJ(QJ.MPMZ.tl.ex_m3ServantFx.bossGroup)]);
    for (const eid of ids) {
        const enemy = $gameMap.event(eid);
        if (!QJ.MPMZ.tl.ex_m3ServantCanHit(enemy)
            || $gameSelfSwitches.value([mapId, eid, 'D'])
            || !($gameSelfVariables.value([mapId, eid, 'HP']) > 0)) continue;
        const dx = enemy.screenBoxXQJ() - px, dy = enemy.screenBoxYQJ() - py, d = dx * dx + dy * dy;
        if (avoid && avoid.has(eid)) {
            if (d <= fallbackDistance) { fallbackDistance = d; fallback = enemy; }
            continue;
        }
        if (d > distance) continue;
        distance = d;
        target = enemy;
    }
    return target || fallback;
};

// 伤害倍率:件数 × 101 号从者熟练度
QJ.MPMZ.tl.ex_m3ServantDamageRate = function (n, actor = $gameParty.leader()) {
    const fx = QJ.MPMZ.tl.ex_m3ServantFx, mastery = actor ? actor.skillMasteryLevel(101) : 0;
    return (1 + fx.damageStep * (Math.max(1, n) - 1)) * (1 + fx.masteryStep * mastery);
};

// 在目标判定框中心放影子触手(定在原地;不用 screenX/Y 的脚底:哥雷姆这种 offsetY 很大的事件,脚底在身体下面很远),
// 一颗控制子弹数到抽中那一帧,在放下那一刻目标判定框中心(地图像素)结算;
// 控制子弹同时是这次占着的出招位:触手播完再冷却完才消失
QJ.MPMZ.tl.ex_m3ServantStrike = function (target, n) {
    const tl = QJ.MPMZ.tl, fx = tl.ex_m3ServantFx;
    const damage = Math.round((fx.damage + Math.randomInt(fx.damageRange + 1)) * tl.ex_m3ServantDamageRate(n));
    tl.ex_m3TendrilsSpawn(target.screenBoxXShowQJ(), target.screenBoxYShowQJ() + fx.poolOffsetY);
    const ctrl = QJ.MPMZ.Shoot({
        groupName: ['m3ServantStrike'],
        img: 'null1', opacity: 0,
        position: [['S', 0], ['S', 0]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', 1],
        existData: [],
        moveF: [[0, 0, tl.ex_m3ServantStrikeTick, [{frame: 0, damage, x: target.screenBoxXQJ(), y: target.screenBoxYQJ()}]]]
    });
    if (ctrl) ctrl._m3TargetId = target.eventId();
};

// 控制子弹每帧:时停不计数,到抽中那一帧结算,触手播完 + 冷却完消失(空出出招位)
QJ.MPMZ.tl.ex_m3ServantStrikeTick = function (state) {
    const tl = QJ.MPMZ.tl, fx = tl.ex_m3ServantFx;
    if (tl.ex_m3TendrilsFx.isTimeStopped()) return;
    const f = ++state.frame;
    if (f === tl.ex_m3TendrilsFx.hitFrames) {
        const tw = $gameMap.tileWidth();
        tl.ex_m3ServantHit(state.x - $gameMap.displayX() * tw, state.y - $gameMap.displayY() * tw, state.damage);
        this._m3Hit = true;
    }
    if (f >= fx.busyFrames + fx.cooldown) this.setDead({t: ['Time', 0], d: [0, 0]});
};

// 抽中:x/y 为屏幕坐标,半径同 M³ 抽玩家,圈里每个目标结算一次
QJ.MPMZ.tl.ex_m3ServantHit = function (x, y, damage) {
    const blind = QJ.MPMZ.tl.ex_m3ServantFx.blind;
    AudioManager.playSe({name: 'Battle1', volume: 40, pitch: 90 + Math.randomInt(31), pan: 0});   // 同 M³ 抽中玩家
    QJ.MPMZ.Shoot({
        groupName: ['m3ServantHit'],
        img: 'null1', opacity: 0,
        position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        collisionBox: ['C', QJ.MPMZ.tl.ex_m3TendrilsFx.hitRadius],
        existData: [
            {t: ['Time', 4], d: [0, 0]},
            {t: ['G', ['"enemy"', QJ.MPMZ.tl.ex_m3ServantFx.bossGroup]], a: ['F', QJ.MPMZ.tl.ex_m3ServantHitEnemy, [damage, {magicAttack: true, nonPlayerDamage: true, noHitEffect: true, noDurLoss: true,
                specifyAddedStatus: true, addedStatusType: blind.stateId, addedStatusChance: blind.chance * 100, addedStatusDamage: blind.minutes}]], p: [-1, false, true]}
        ]
    });
};

// 不打从者,其余交给统一伤害结算(既在 enemy 组又在 BOSS 组的,QJ 对同一个事件只结算一次)
QJ.MPMZ.tl.ex_m3ServantHitEnemy = function (damage, attackData, args) {
    if (!QJ.MPMZ.tl.ex_m3ServantCanHit(args?.target)) return;
    return QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage, attackData, args);
};
