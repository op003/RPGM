//=============================================================================
// QJ-MPMZLib-DamagePipeline.js
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][伤害结算管线] 敌人事件、可破坏子弹的统一伤害结算
 * @author shiroin
 *
 * @help
 * 必须放在 QJ-MPMZLib-Enemy.js、QJ-MPMZLib-GearEffects.js 之后：
 * 本文件接管它们里的旧结算函数（名字和参数不变，存档里的子弹照常能找到）。
 *
 * 设计稿：docs/DamagePipeline.md
 * 改动后对拍：node js/tests/damage-parity/run.cjs（必须和冻结的旧版逐位一致）
 *
 * ---------------------------------------------------------------------------
 * 时点（每个时点按 order 从小到大执行登记的效果）
 *   ① check    命中判定：这一下算不算数。只读，不能播表现、改计数
 *   ② hit      命中时：受击表现、命中计数、命中即触发的被动
 *   ③ 伤害结算前，固定四个阶段：
 *      modify   A 判定与准备（无敌、转移、读敌人属性）、B 基础值与加算（只加主伤害）
 *      multiply C 乘算：主伤害和每段附伤各跑一遍，fn(c, seg) 改 seg.value；同一击用同一组倍率
 *      defense  D 防御的准备（穿透、感度上升），之后每段按自己的类型减防御或魔抗
 *      （例外：背后暗杀的熟练度在 B 里先加，见该效果的注释）
 *   ④ apply    伤害结算：伤害数字、扣 HP 之后的表现
 *      bonus    附伤段：攻击方登记的常驻附伤往 c.segments 里放段 {name, kind, value, ignoreDefense}
 *   ⑤ after    伤害结算后：不论生死都做的事
 *   ⑥ kill     打死了
 *      survive  没打死
 *
 * 登记一个效果：
 *   QJ.MPMZ.DP.on('modify', {
 *       order: 350, name: '某个加算被动',
 *       skill: 46,                                    // 玩家没有这个技能就跳过（可省略）
 *       when: c => c.inherit && c.target.drill_COET_hasTag('树'),   // 其他条件（可省略）
 *       fn: c => { c.value += 10; },                  // 返回 false = 到此为止（乘算时点写 fn: (c, seg) => …）
 *   });
 *
 * 上下文 c 的常用字段：
 *   c.bullet   发起攻击的子弹（QJ 回调里的 this）    c.target   受击事件
 *   c.ad       攻击参数 attackData                  c.inherit  继承玩家特性（= 没打 nonPlayerDamage）
 *   c.actor    玩家                                  c.weapon   主武器
 *   c.base     基础伤害                              c.value    本段当前伤害
 *   c.dealtByPlayer 武器亲手（穿透、附魔之刃看这个）= 继承玩家特性 + 武器攻击 + 非环绕
 *   c.def / c.mdf   本次用的防御、魔抗               c.hpBefore 扣血前的 HP
 *   c.critical 暴击（伤害数字放大）                  c.durability 本次的耐久消耗量
 *   c.fallOffRate 穿透衰减比例（不写时用子弹的 fallOffRate，默认 0.66）
 *
 * 发射层预写的攻击参数（每颗子弹一次的判定在发射方法里做完，管线命中时只读）：
 *   critical: true     这一击按暴击显示（伤害数字放大；拳头的受击音效换 Damage3）
 *   mainBonus: {basis: 'targetMhp', rate, min, max}
 *                      主伤害加成（③ B 最前面加进主伤害，之后照常吃乘算和防御）：
 *                      目标最大 HP × rate 四舍五入，先封顶 max，再保底 min；
 *                      min 可写数字，或 {baseTimes: n} = 基础伤害的 n 倍
 *   punch: true        拳头：受击表现换成拳头专用的（animehit 动画随拳头缩放 + 軽いパンチ）
 *   ignoreDefense: true 不减防御、魔抗（如出血、杰克炸弹的爆炸）：向下取整；打敌人时不足 1 点不算伤害，
 *                      打可破坏子弹时至少 1 点
 *   damageNumber: {index, ox, oy}  主伤害数字的样式（damageQJ.png 的行：0 白 1 绿 2 红 3 紫 4 浅蓝 5 黄）
 *   noEnchantedBlade: true  这一击不加附魔之刃（武器自带魔伤 + 45 号）这段附伤，其他武器攻击效果照常
 *                      （如克里乌之光的解放斩击：公式里已经算了魔法强度）
 *
 * 入口：
 *   A  QJ.MPMZ.tl.ex_toEnemyAttack(damage, attackData, {target})   子弹命中事件（this = 子弹）
 *   A' QJ.MPMZ.tl.ex_toBulletAttack(damage, attackData, {bulletTarget})   命中可破坏子弹
 *   B  QJ.MPMZ.tl.ex_damageEnemy(target, damage, attackData)   没有命中的伤害（this = 来源，可为空），从 ③ 开始
 * ---------------------------------------------------------------------------
 */
//=============================================================================

(function () {
    const tl = QJ.MPMZ.tl;
    const DP = QJ.MPMZ.DP = {};

    //=========================================================================
    // 登记
    //=========================================================================
    const PHASES = ['check', 'hit', 'modify', 'multiply', 'defense', 'bonus', 'apply', 'after', 'kill', 'survive'];
    const hooks = {};
    for (const p of PHASES) hooks[p] = [];

    DP.on = function (phase, spec) {
        const list = hooks[phase];
        if (!list) throw new Error('[伤害管线] 没有这个时点：' + phase);
        list.push(spec);
        list.sort((a, b) => a.order - b.order);
        return spec;
    };
    DP.hooks = hooks;

    // 玩家有没有这个被动。hasSkill 每次都要重建整张技能列表（含装备、状态带来的技能，约 2.6µs），
    // 一次命中要问七八次。这里每帧只调用一次 skills()，把技能编号存成集合，同一帧里的其他命中直接查。
    // 同一帧里学会/遗忘技能、换装备，要到下一帧才生效；需要立刻生效时调用 DP.clearSkillCache()。
    // （引擎的 hasSkill 就是"skills() 里有没有 $dataSkills[id]"，没有插件改写玩家的这两个函数，所以两者等价）
    // 没有 skills() 的对象（测试替身等）不缓存，直接问 hasSkill。
    const skillCache = {actor: null, frame: -1, ids: null};
    function skillIds(actor) {
        if (typeof actor.skills !== 'function') return null;
        if (skillCache.actor !== actor || skillCache.frame !== Graphics.frameCount) {
            const ids = new Set();
            for (const skill of actor.skills()) if (skill) ids.add(skill.id);
            skillCache.actor = actor;
            skillCache.frame = Graphics.frameCount;
            skillCache.ids = ids;
        }
        return skillCache.ids;
    }
    DP.hasSkill = (actor, skillId) => {
        const ids = skillIds(actor);
        return ids ? ids.has(skillId) : actor.hasSkill(skillId);
    };
    DP.clearSkillCache = () => { skillCache.actor = null; };
    function has(c, skillId) {
        return DP.hasSkill(c.actor, skillId);
    }
    DP.has = has;

    // 依次执行一个时点的效果；有效果返回 false 时停下并返回 false。
    // 先看 when 再查技能：when 大多是标志、标签判断，比 hasSkill（每次都重建技能列表）便宜得多
    // seg：乘算时点（multiply）传入当前这一段伤害 {value, main}，主伤害和每段附伤各跑一遍
    function run(phase, c, seg) {
        const list = hooks[phase];
        for (let i = 0; i < list.length; i++) {
            const h = list[i];
            if (h.when && !h.when(c, seg)) continue;
            if (h.skill !== undefined && !has(c, h.skill)) continue;
            if (h.fn(c, seg) === false) return false;
        }
        return true;
    }
    DP.run = run;

    const result = (outcome, c) => ({
        outcome,
        damage: c ? c.dealt : 0,
        killed: c ? c.killed : false,
    });

    //=========================================================================
    // 入口 A：子弹命中事件
    //=========================================================================
    DP.hitEvent = function (bullet, damage, attackData = {}, args) {
        // ---------------- ① 命中判定 ----------------
        // （魔剑的两个入口先在各自的包装函数里过滤，见文件末尾）
        const target = args && args.target;
        if (!(target instanceof Game_Event)) return result('invalid');
        // 弹反或衍生爆炸会改变来源：以子弹当前的标记为准，不改写共享的攻击参数
        if (typeof bullet?.data?.nonPlayerDamage === 'boolean') {
            attackData = {...attackData, nonPlayerDamage: bullet.data.nonPlayerDamage};
        }
        const inherit = !attackData.nonPlayerDamage;
        const actor = $gameParty.leader();
        const weapon = actor && actor.equips()[0];
        if (inherit && !weapon) return result('invalid');
        if (bullet == null || (!(bullet instanceof Game_QJBulletMZ) && !(bullet instanceof Game_QJLaserMZ)
            && Object.getPrototypeOf(bullet) !== Object.prototype)) return result('invalid');

        const c = {
            bullet, target, args, ad: attackData, inherit, actor, weapon,
            hitX: () => target.screenBoxXShowQJ(), hitY: () => target.screenBoxYShowQJ(),
            eventId: target._eventId, base: damage, value: 0,
            dealtByPlayer: false, def: 0, mdf: 0, hpBefore: 0, enemy: null,
            critical: !!attackData.critical, durability: 0, dealt: 0, killed: false,
        };
        if (!run('check', c)) return result('invalid', c);

        // ---------------- ② 命中时 ----------------
        if (!run('hit', c)) return result('noDamage', c);
        return settle(c);
    };

    //=========================================================================
    // 入口 B：没有"命中"的伤害（持续伤害、碰撞、地形……）：跳过 ① ②，从 ③ 开始走完整管线
    //   source  伤害来源（如状态子弹，QJ 回调里的 this），可以为空
    //   不改写调用方的攻击参数
    //=========================================================================
    DP.damageEnemy = function (source, target, damage, attackData = {}) {
        if (!(target instanceof Game_Event)) return result('invalid');
        attackData = {...attackData};
        const inherit = !attackData.nonPlayerDamage;
        if (!inherit) markNonPlayer(attackData);
        const actor = $gameParty.leader();
        const weapon = actor && actor.equips()[0];
        if (inherit && !weapon) return result('invalid');
        const c = {
            bullet: source || {}, target, args: {target}, ad: attackData, inherit, actor, weapon, entry: 'B',
            hitX: () => target.screenBoxXShowQJ(), hitY: () => target.screenBoxYShowQJ(),
            eventId: target._eventId, base: damage, value: 0,
            dealtByPlayer: false, def: 0, mdf: 0, hpBefore: 0, enemy: null,
            critical: !!attackData.critical, durability: 0, dealt: 0, killed: false,
        };
        if (!(c.base > 0)) return result('noDamage', c);
        return settle(c);
    };

    // ③ ~ ⑥：入口 A（命中）和入口 B（无命中）共用
    function settle(c) {
        const {target, bullet, args} = c;
        // ---------------- ③ 伤害结算前：A 判定与准备 → B 基础值与加算 → C 乘算 → D 防御 ----------------
        c.value = c.base;
        if (!run('modify', c)) {   // A、B（加算只加主伤害）
            // 伤害被转移（逆咒缚契约：打从者时转给玩家）：③ 只做标记，在这里结算
            if (c.transferToPlayer !== undefined) {
                tl.ex_playerDamageCheck(c.transferToPlayer, 2);
                return result('transferred', c);
            }
            return result('immune', c);
        }
        const main = {value: c.value, main: true};
        run('multiply', c, main);   // C
        c.value = main.value;
        if (c.ad.swordScar) c.scarBase = c.value;   // 灼热剑痕跳伤的基础：防御前的最终伤害
        if (c.ad.ignoreDefense) {
            // 无视防御（如出血）：不减防御、魔抗，向下取整；不足 1 点就不算伤害（不弹数字、不扣血）
            c.value = Math.floor(c.value);
            if (!(c.value > 0)) return result('noDamage', c);
        } else {
            run('defense', c);                 // D 的准备：穿透、感度上升
            applyDefense(c);
        }

        // ---------------- ④ 伤害结算 ----------------
        showMainNumber(c);
        $gameSelfVariables.setValue([$gameMap.mapId(), c.eventId, 'HP'], c.hpBefore - c.value);
        c.dealt = c.value;
        run('apply', c);
        // 附伤段（独立弹数字）：常驻附伤由攻击方登记（bonus 时点），每段同样吃乘算、按自己的类型过防御
        c.segments = [];
        run('bonus', c);
        for (const seg of c.segments) resolveSegment(c, seg);

        // ---------------- ⑤ 伤害结算后 ----------------
        target.showHpBar?.();
        consumeDurability(c);
        run('after', c);

        // ---------------- ⑥ 生死 ----------------
        // 击杀结算、受击反应、异常判定经过公开名字调用：其他代码（和测试）包装这几个函数仍然生效
        if ($gameSelfVariables.value([$gameMap.mapId(), c.eventId, 'HP']) <= 0) {
            $gameSelfSwitches.setValue([$gameMap.mapId(), c.eventId, 'D'], true);
            c.killed = true;
            tl.ex_enemyDeathEffectResolution.call(bullet, target, c.ad, c);
            return result('hit', c);
        }
        tl.ex_enemyOnHit(target, c.inherit);
        run('survive', c);
        if (c.ad.specifyAddedStatus) {
            tl.ex_checkAddedStatus.call(bullet, c.ad.addedStatusType, c.ad.addedStatusChance, c.ad.addedStatusDamage, args);
        } else {
            tl.ex_checkAddedStatus.call(bullet, undefined, undefined, undefined, args);
        }
        // 灼热剑痕属于异常状态：和其他异常一样，打死的那一下不留
        if (c.ad.swordScar) tl.ex_swordScarApply(target, c.scarBase, +c.ad.swordScar);
        return result('hit', c);
    }

    //=========================================================================
    // 核心步骤
    //=========================================================================
    // 按武器类型播受击音效和受击弹幕；千年杀覆盖表现。受击位置由 c.hitX()/c.hitY() 提供
    function hitFeedback(c) {
        if (c.ad.punch) return punchFeedback(c);
        const {weapon, actor, bullet} = c;
        const baseId = (typeof weapon.baseItemId === 'number') ? weapon.baseItemId : weapon.id;
        const weaponData = $dataWeapons[baseId] || {};
        const wtype = weapon.wtypeId || 0;
        let seName, hitImg, time, posX, posY, effectScale;
        switch (wtype) {
            case 1: { // 刀剑
                const num = Math.randomInt(3) + 1;
                seName = `Slash${num}`;
                hitImg = 'Slash[4,4,2]';
                time = 31;
                posX = c.hitX();
                posY = c.hitY();
                effectScale = 0.8 * actor.pdr;
                break;
            }
            case 2: { // 拳套/棍棒；40 号玩具锤换音效
                let pool = ["ボグッ（殴る音・弱）", "ボグッ（殴る音・中）"];
                if (weaponData.id === 40) {
                    pool = ["ピコピコハンマーで軽く叩いた音", "ピコピコハンマーで強めに叩いた音", "ピコピコハンマーの音１（少し強め）"];
                }
                seName = pool[Math.floor(Math.random() * pool.length)];
                hitImg = 'Hit[4,4,2]';
                time = 31;
                posX = c.hitX();
                posY = c.hitY();
                effectScale = 0.66 * actor.pdr;
                break;
            }
            case 3: { // 弓箭：插在箭头位置
                seName = '弓矢が刺さる';
                hitImg = 'bulletHit[4,4,2]';
                time = 31;
                if (typeof bullet.inheritX === 'function' && typeof bullet.inheritY === 'function') {
                    posX = bullet.inheritX();
                    posY = bullet.inheritY();
                } else {
                    posX = 0; posY = 0;
                }
                const rotDeg = Number.isFinite(bullet.rotationMove) ? bullet.rotationMove : 0;
                posX += 24 * Math.sin(rotDeg * Math.PI / 180);
                posY += -24 * Math.cos(rotDeg * Math.PI / 180);
                effectScale = 0.5 * actor.pdr;
                break;
            }
            default: { // 兜底（常见于弓损坏）
                seName = '弓矢が刺さる';
                hitImg = 'bulletHit[4,4,2]';
                time = 31;
                posX = c.hitX();
                posY = c.hitY();
                effectScale = 0.5 * actor.pdr;
                break;
            }
        }
        if (c.ad.sennenGoroshi) { // 被爆菊
            seName = 'Damage3';
            hitImg = 'animehit[5,4]';
            time = 19;
            posX = c.hitX();
            posY = c.hitY();
            effectScale = 0.6 * actor.pdr;
        }
        const randomPitch = Math.randomInt(40) + 81;
        const volumeValue = weaponData.id === 40 ? 90 : 50;
        AudioManager.playSe({name: seName, volume: volumeValue, pitch: randomPitch, pan: 0});
        const angle = Math.randomInt(360);
        QJ.MPMZ.Shoot({
            img: hitImg,
            initialRotation: ['S', angle],
            position: [['S', posX], ['S', posY]],
            scale: effectScale,
            moveType: ['S', 0],
            opacity: 0.8,
            blendMode: 1,
            z: "W",
            existData: [{t: ['Time', time]}],
        });
    }

    // 拳头的受击表现：animehit 打在拳头前方 20×缩放 处，动画大小跟拳头子弹的缩放走
    // （有情破颜在发射时把拳头放大，动画跟着变大）；暴击时音效换 Damage3。
    // 右拳的 scaleX 是负的（贴图镜像），偏移取绝对值，否则动画会跑到拳头后方
    function punchFeedback(c) {
        const b = c.bullet;
        const angle = Math.randomInt(360);
        const fix = 20 * Math.abs(b.scaleX);
        const posX = b.inheritX() + fix * Math.sin(b.rotationMove * Math.PI / 180);
        const posY = b.inheritY() - fix * Math.cos(b.rotationMove * Math.PI / 180);
        const pool = ["軽いパンチ1", "軽いパンチ2"];
        let seName = pool[Math.floor(Math.random() * pool.length)];
        const pitch = 80 + Math.randomInt(40);
        if (c.critical) seName = "Damage3";
        AudioManager.playSe({name: seName, volume: 80, pitch, pan: 0});
        QJ.MPMZ.Shoot({
            img: "animehit[5,4]",
            initialRotation: ['S', angle],
            position: [['S', posX], ['S', posY]],
            scale: b.scaleX,
            moveType: ['S', 0],
            opacity: 1,
            blendMode: 0,
            z: "MF_UG",
            existData: [{t: ['Time', 19]}],
        });
    }

    // 主伤害加成的数值：按 basis 取基数 × rate 四舍五入，先封顶再保底（保底可以是基础伤害的倍数）
    function mainBonusValue(c, bonus) {
        let basis;
        switch (bonus.basis) {
            case 'targetMhp': basis = $gameSelfVariables.value([$gameMap.mapId(), c.eventId, 'MHP']); break;
            default: return 0;
        }
        let value = Math.round(basis * (bonus.rate || 0));
        if (bonus.max != null) value = Math.min(value, bonus.max);
        const min = (bonus.min && typeof bonus.min === 'object') ? c.value * (bonus.min.baseTimes || 0) : bonus.min;
        if (min != null) value = Math.max(min, value);
        return value;
    }

    // 防御或魔抗结算、上下限、取整。
    // （independentAttack 已废除：P3 起不再生效，P6 从调用点删掉；旧存档里的子弹带着它也只会被忽略）
    function applyDefense(c) {
        if (!c.ad.magicAttack) {
            c.value = Math.max(1, Math.min(99999999, c.value - Math.floor(c.def)));
        } else {
            const reduction = 0.01 * chahuiUtil.magicDefenseDamageReduction(c.mdf);
            c.value -= c.value * reduction;
            c.value = Math.floor(Math.max(1, Math.min(c.value, 99999)));
        }
    }

    // 一段附伤：乘算 → 防御（ignoreDefense 时不减）→ 至少 1 点 → 伤害数字（随机横向偏移）→ 扣 HP
    function resolveSegment(c, seg) {
        run('multiply', c, seg);
        if (seg.ignoreDefense) {
            seg.value = Math.max(1, seg.value);
        } else {
            if (seg.kind === 'magic') {
                const r = 0.01 * chahuiUtil.magicDefenseDamageReduction(c.mdf);
                seg.value -= seg.value * r;
                seg.value = Math.floor(Math.max(1, Math.min(seg.value, 99999)));
            } else {
                seg.value = Math.max(1, Math.min(99999999, seg.value - Math.floor(c.def)));
            }
        }
        const dx = 15 - Math.randomInt(30);
        SimpleMapDamageQJ.put(seg.kind === 'magic' ? 3 : 2, c.eventId, seg.value, dx, -64);
        const cur = $gameSelfVariables.value([$gameMap.mapId(), c.eventId, 'HP']);
        $gameSelfVariables.setValue([$gameMap.mapId(), c.eventId, 'HP'], cur - seg.value);
        c.dealt += seg.value;
    }

    // 主伤害的伤害数字：物理 2 号红字（额外攻击用白字 0 号），魔法 3 号紫字带随机横向偏移；
    // 攻击参数 damageNumber: {index, ox, oy} 可以指定样式（如冰结碎裂的 4 号浅蓝字）
    function showMainNumber(c) {
        const style = c.ad.damageNumber;
        if (style) {
            SimpleMapDamageQJ.put(style.index ?? 2, c.eventId, c.value, style.ox ?? 0, style.oy ?? -72, c.critical);
            return;
        }
        if (!c.ad.magicAttack) {
            if (c.ad.extraAttack) SimpleMapDamageQJ.put(0, c.eventId, c.value, 0, -92, c.critical);
            else SimpleMapDamageQJ.put(2, c.eventId, c.value, 0, -72, c.critical);
        } else {
            const dx = 15 - Math.randomInt(30);
            SimpleMapDamageQJ.put(3, c.eventId, c.value, dx, -92, c.critical);
        }
    }

    // 扣武器耐久：× tcr，武器节制（30）减免；耐久归零时通知武器贴图
    function consumeDurability(c) {
        const weapon = c.weapon;
        if (c.ad.noDurLoss || !(c.durability > 0) || weapon.unbreakable) return;
        let d = c.durability * c.actor.tcr;
        if (has(c, 30)) d *= Math.max(0, (100 - c.actor.skillMasteryLevel(30)) / 100);
        if (!weapon.durability) return;
        weapon.durability -= Math.floor(d);
        if (weapon.durability <= 0) {
            const list = $gameMap.getGroupBulletListQJ('playerWeaponImg');
            if (list.length > 0 && $gameMap._mapBulletsQJ[list[0]]) $gameMap._mapBulletsQJ[list[0]]._broken = true;
        }
    }

    // 敌人受击的统一反应：进入警戒；玩家造成的伤害还会让它走向玩家当时的位置。
    // 中立敌人靠反击监听器切战斗页，监听器只认子弹组，多数魔法不带这些组，这里按受伤再切一次。
    DP.hitReaction = function (target, fromPlayer) {
        target.onAttacked(fromPlayer ? {x: $gamePlayer.x, y: $gamePlayer.y} : undefined);
        const eid = target._eventId;
        if ($gameMap.getGroupBulletListQJ(`enemyReaction${eid}`).length > 0) {
            tl.ex_changeEventSelfSwitch(eid, 'B');
        }
    };

    // 回旋斩剑尖：这一下是剑尖扫到的就按 spinFarRate 折算（同一击只判断一次）
    const hitByFarTip = c => c.ad.spinFarRate && (c.spinFar ??= tl.ex_spinSlashFx.isFar(c.bullet, c.target));
    const farTip = (c, value) => Math.round(value * c.ad.spinFarRate);

    // 调皮的杰克（37）：目标当前 HP 越低，伤害越高
    function mischievousJack(value, eventId, actor) {
        const hp = $gameSelfVariables.value([$gameMap.mapId(), eventId, 'HP']);
        const mhp = $gameSelfVariables.value([$gameMap.mapId(), eventId, 'MHP']);
        if (!mhp || mhp <= 0) return value;
        if (!DP.hasSkill(actor, 37)) return value;
        const rate = 0.15 + 0.15 * actor.skillMasteryLevel(37);
        return Math.round(value * (1 + (1 - hp / mhp) * rate));
    }

    //=========================================================================
    // ① 命中判定
    //=========================================================================
    DP.on('check', {order: 100, name: '防自伤',
        when: c => c.ad.immuneItself && c.target._eventId === c.ad.immuneItself,
        fn: () => false});

    //=========================================================================
    // ② 命中时
    //=========================================================================
    // 41 号追踪按命中敌人的次数放开/解除，见 ex_projectileTrackingEffect。正在追的当场结算，
    // 不等下一次检测，否则 QJ 的 TG 会把它贴在敌人中心停一会
    DP.on('hit', {order: 100, name: '追踪命中计数',
        when: c => c.target._groupListQJ?.includes('"enemy"'),
        fn: c => {
            c.bullet._enemyHits = (c.bullet._enemyHits || 0) + 1;
            if (c.bullet._Tracking) tl.ex_projectileTrackingEffect.call(c.bullet);
        }});
    DP.on('hit', {order: 200, name: '弹反：基础伤害改用子弹自己的伤害',
        when: c => c.ad.counteredBullet,
        fn: c => { c.base = c.bullet.data.damage; }});
    // 脱手伤害统一关闭受击表现、耐久，异常只认子弹指定的（未指定就明确禁用）
    function markNonPlayer(ad) {
        ad.noHitEffect = true;
        ad.noDurLoss = true;
        ad.specifyAddedStatus = true;
        ad.addedStatusType ??= 0;
    }
    DP.on('hit', {order: 300, name: '脱手伤害统一标记',
        when: c => c.ad.nonPlayerDamage,
        fn: c => { markNonPlayer(c.ad); }});
    DP.on('hit', {order: 400, name: '炸弹魔之魂', skill: 34,
        when: c => c.inherit,
        fn: c => {
            let chance = 500 + 300 * c.actor.skillMasteryLevel(34);
            if (c.bullet.data && c.bullet.data.effectDecay) chance *= c.bullet.data.effectDecay || 1;
            if (chance > Math.randomInt(10000)) tl.ex_bombFiendSoul.call(c.bullet);
        }});
    DP.on('hit', {order: 500, name: '受击表现',
        when: c => !c.ad.noHitEffect,
        fn: hitFeedback});
    // 灼热剑痕的斩线：带剑痕的攻击每次命中都放，不管剑痕有没有留下（打无敌目标也放）
    DP.on('hit', {order: 510, name: '灼热剑痕斩线',
        when: c => c.ad.swordScar,
        fn: c => { tl.ex_swordScarHitCut(c.target, c.ad.swordScarCuts); }});
    DP.on('hit', {order: 600, name: '基础伤害不大于 0 就到此为止',
        fn: c => c.base > 0});
    DP.on('hit', {order: 700, name: '通用受击表现',
        fn: c => {
            if (!Utils.isMobileDevice()) c.target.requestAnimation?.(141);
            AudioManager.playSe({name: "Damage5", volume: 20, pitch: 80 + Math.randomInt(40), pan: 0});
        }});

    //=========================================================================
    // ③ 伤害结算前
    //   A 判定与准备、B 基础值与加算：modify 时点，只作用于主伤害
    //   C 乘算：multiply 时点，主伤害和每段附伤都走一遍（同一击用同一组倍率，随机倍率只掷一次）
    //   D 防御：defense 时点做准备（穿透、感度上升），再按每段的类型减防御或魔抗
    //=========================================================================
    // ---- A 判定与准备 ----
    DP.on('modify', {order: 100, name: '无敌',
        when: c => c.target.drill_COET_hasTag("无敌"),
        fn: () => false});
    // 逆咒缚契约：打从者时这一下的伤害转给玩家（只做标记，③ 结束后再结算）。
    // 转移的是基础伤害，但剑尖扫到时先打剑尖折扣
    DP.on('modify', {order: 110, name: '逆咒缚契约', skill: 71,
        when: c => c.inherit && c.target.drill_COET_hasTag("从者"),
        fn: c => { c.transferToPlayer = hitByFarTip(c) ? farTip(c, c.value) : c.value; return false; }});
    DP.on('modify', {order: 150, name: '读取敌人属性',
        fn: c => {
            const mapId = $gameMap.mapId();
            c.enemy = $dataEnemies[$gameSelfVariables.value([mapId, c.eventId, 'enemyId'])] || $dataEnemies[3];
            c.hpBefore = $gameSelfVariables.value([mapId, c.eventId, 'HP']);
            const level = $gameSelfVariables.value([mapId, c.eventId, 'enemyLevel']);
            c.def = Math.floor(c.enemy.params[3] * ((100 + level) / 100));
            c.mdf = Math.floor(c.enemy.params[5] * ((100 + level) / 100));
            c.dealtByPlayer = c.inherit && !c.ad.orbitingDamage && c.ad.weaponAttack;
        }});

    // ---- B 基础值与加算（只加主伤害） ----
    // 主伤害加成（发射层预写 mainBonus，如有情破颜按目标最大 HP 加伤）：并进主伤害，不弹单独的数字
    DP.on('modify', {order: 200, name: '主伤害加成',
        when: c => c.ad.mainBonus,
        fn: c => { c.value += mainBonusValue(c, c.ad.mainBonus); }});
    // 耐久消耗量；武器这一下就会坏时追加破损伤害（武器破坏者 48 加倍率），算暴击。
    // 只看 noDurLoss：受击表现（noHitEffect）和耐久是两件事
    // （打可破坏子弹也直接调用 durabilityCost）
    function durabilityCost(c) {
        c.durability = Math.min(c.value, chahuiUtil.getVarianceDamage(1));
        const w = c.actor.equips()[0];
        if (w && (w.durability - c.durability <= 0)) {
            let brokenBonus = 2;
            if (has(c, 48)) brokenBonus += 2 + c.actor.skillMasteryLevel(48);
            c.durability *= brokenBonus;
            c.value += c.durability;
            if (c.durability > 0) c.critical = true;
        }
    }
    DP.on('modify', {order: 300, name: '耐久消耗量与破损加成',
        when: c => !c.ad.noDurLoss, fn: durabilityCost});
    // 背后暗杀：潜行中、目标没警戒也看不见玩家时加伤。"偷袭"字样在 ④ 和伤害数字一起出。
    // 例外：熟练度在这里先加——加成按加完之后的等级算（第一次偷袭时等级从 0 变 1，公式才有意义）
    DP.on('modify', {order: 400, name: '背后暗杀', skill: 11,
        when: c => c.inherit && c.ad.allowAssassination && $gameSwitches.value(145),
        fn: c => {
            const canLOS = (window.Galv && Galv.DETECT && Galv.DETECT.los) ? Galv.DETECT.los($gamePlayer, c.target) : false;
            if (c.target._shouldAlert || canLOS) return;
            c.critical = true;
            tl.backstabProficiencyChange();
            let sneakDamage = Math.min(c.value, chahuiUtil.getVarianceDamage(1));
            const bonus = Math.round(200 + (2333 - 200) * Math.pow((c.actor.skillMasteryLevel(11) - 1) / 9, 1.8));
            sneakDamage = Math.round(sneakDamage * ((100 + bonus) / 100)) + c.actor.paramFlat(2);
            if ($gamePlayer._opacity < 100) sneakDamage *= 2; // 不可视状态伤害翻倍
            c.value += sneakDamage;
            c.backstab = true;
        }});
    DP.on('modify', {order: 450, name: '加算后没有伤害就到此为止',
        fn: c => !!c.value});

    // ---- C 乘算（主伤害和每段附伤；每一步沿用原来的取整方式） ----
    DP.on('multiply', {order: 100, name: '回旋斩剑尖',
        when: hitByFarTip,
        fn: (c, seg) => { seg.value = farTip(c, seg.value); }});
    // 树木特攻：×3，主伤害再 +45（+45 只加主伤害）
    DP.on('multiply', {order: 200, name: '树木特攻', skill: 46,
        when: c => c.inherit && c.target.drill_COET_hasTag("树"),
        fn: (c, seg) => { seg.value *= 3; if (seg.main) seg.value += 45; }});
    // 虫杀：×12~23，同一击的主伤害和附伤用同一个倍率
    DP.on('multiply', {order: 210, name: '虫杀', skill: 82,
        when: c => c.inherit && c.target.drill_COET_hasTag("虫"),
        fn: (c, seg) => { seg.value *= (c.bugMultiple ??= 12 + Math.randomInt(12)); }});
    DP.on('multiply', {order: 220, name: '出血特攻', skill: 47,
        when: c => c.inherit && c.target.drill_COET_hasTag("出血标记"),
        fn: (c, seg) => { seg.value = Math.floor(seg.value * 1.3); }});
    // 穿透衰减：第一个目标吃全额，之后每多穿透一个乘一次衰减比例。比例默认 0.66，子弹可预写 fallOffRate；
    // 装备类效果（如"穿透不衰减"）在这之前把 c.fallOffRate 改掉即可
    DP.on('multiply', {order: 300, name: '穿透衰减',
        when: c => c.ad.attackFallOff,
        fn: (c, seg) => {
            const rate = c.fallOffRate ?? c.ad.fallOffRate ?? 0.66;
            seg.value = Math.floor(seg.value * Math.pow(rate, c.bullet._pierceCount || 0));
        }});
    DP.on('multiply', {order: 400, name: '感度上升 ×2',
        when: c => c.target._SensitivityUp,
        fn: (c, seg) => { seg.value *= 2; }});
    DP.on('multiply', {order: 500, name: '调皮的杰克',
        when: c => c.inherit,
        fn: (c, seg) => { seg.value = mischievousJack(seg.value, c.eventId, c.actor); }});

    // ---- D 防御的准备（只做一次，主伤害和附伤共用） ----
    // 玩家的攻击贯通只对武器亲手生效；技能自身指定的穿透不读玩家被动（米斯特汀在唤醒结束前保存这项效果）
    DP.on('defense', {order: 100, name: '穿透防御',
        fn: c => {
            if (c.dealtByPlayer && c.actor._defPenetration) c.def *= (100 - c.actor._defPenetration) / 100;
            if (c.dealtByPlayer && c.actor._mdfPenetration) c.mdf *= (100 - c.actor._mdfPenetration) / 100;
            // 写成 (100 - x) / 100，和玩家穿透一样；1 - x / 100 会有浮点误差（80% 时 25 × 0.1999… 取整少减 1 点）
            if (c.ad.defPenetration != null) c.def *= (100 - Math.max(0, Math.min(100, c.ad.defPenetration))) / 100;
            if (c.ad.mdfPenetration != null) c.mdf *= (100 - Math.max(0, Math.min(100, c.ad.mdfPenetration))) / 100;
        }});
    DP.on('defense', {order: 200, name: '感度上升：防御、魔抗减半',
        when: c => c.target._SensitivityUp,
        fn: c => {
            c.def = Math.floor(c.def / 2);
            c.mdf = Math.floor(c.mdf / 2);
        }});

    //=========================================================================
    // ④ 伤害结算：表现、附伤段
    //=========================================================================
    DP.on('apply', {order: 10, name: '偷袭字样',
        when: c => c.backstab,
        fn: c => { tl.ex_effectFonts("tongji", c.eventId); }});
    // 附魔之刃（攻击方登记的常驻附伤）：武器自带魔伤 + 附魔之刃（45），魔法伤害、独立弹数字；
    // 克里乌之光（55）的光之加护让这一段不减魔抗，解放后当天没有（ex_cliuLightReleased）。两部分都计入耐久消耗。
    // 只要结算了这一段，就至少 1 点（如拳头的魔攻被压到 1%，算出来是 0 也照样打 1）
    DP.on('bonus', {order: 100, name: '附魔之刃',
        when: c => c.dealtByPlayer && !c.ad.noEnchantedBlade,
        fn: c => {
            const {actor, weapon} = c;
            const inheritedMagic = (!c.ad.magicAttack && weapon.traits && weapon.traits[0].dataId === 2);
            let value = 0;
            if (inheritedMagic) {
                const extra = Math.round(actor.paramKeepMainWeapon(4));
                value += extra;
                c.durability += extra;
            }
            if (inheritedMagic || has(c, 45)) {
                const extra = Math.round(actor.skillMasteryLevel(45) / 100 * chahuiUtil.getVarianceDamage(2));
                value += extra;
                c.durability += extra;
            }
            if (inheritedMagic || has(c, 45)) c.segments.push({name: '附魔之刃', kind: 'magic', value,
                ignoreDefense: has(c, 55) && !tl.ex_cliuLightReleased(weapon)});
        }});

    //=========================================================================
    // ⑤ 伤害结算后
    //=========================================================================
    // 穿透计数：真正造成了伤害的命中才算（无敌、闪避、没有伤害都不算），供穿透衰减读取
    DP.on('after', {order: 50, name: '穿透计数',
        when: c => c.entry !== 'B',   // 入口 B 没有命中，不算穿透
        fn: c => { c.bullet._pierceCount = (c.bullet._pierceCount || 0) + 1; }});
    DP.on('after', {order: 100, name: '自动修复：刷新攻击力', skill: 50,
        when: c => c.inherit,
        fn: () => { tl.ex_AncientTreeRemnantEffect(); }});

    //=========================================================================
    // ⑥ 打死了：击杀被动只认武器攻击打死"魔物"
    //=========================================================================
    const weaponKilledMonster = c => !c.ad.nonPlayerDamage && c.ad.weaponAttack && c.target.drill_COET_hasTag("魔物");
    DP.on('kill', {order: 100, name: '击杀回复', skill: 49,
        when: weaponKilledMonster,
        fn: c => {
            let heal = Math.floor(1.2 * c.actor.paramPlus(2));
            heal = Math.round(heal * c.actor.pha);
            c.actor.gainHp(heal);
            QJ.MPMZ.Shoot({
                img: ['T', heal.toString(), 0, '#06ff00', 12],
                position: [['P'], ['P']],
                initialRotation: ['S', 0],
                imgRotation: ['F'],
                opacity: '0|1~90/0',
                moveType: ['S', '0|1~90/0.1~999|0.1'],
                existData: [{t: ['Time', 90]}],
            });
        }});
    DP.on('kill', {order: 200, name: '自动修复：修武器', skill: 50,
        when: weaponKilledMonster,
        fn: c => { tl.ex_AncientTreeRemnantEffect(c.target); }});
    // 血狩：弓击杀可直接回收，其余武器需要目标带出血标记
    DP.on('kill', {order: 300, name: '血气回流', skill: 53,
        when: c => weaponKilledMonster(c) && (c.actor.equips()[0]?.wtypeId === 3 || c.target.drill_COET_hasTag('出血标记')),
        fn: c => { tl.absorbLifeEnergy(c.target); }});

    //=========================================================================
    // ⑥ 没打死
    //=========================================================================
    DP.on('survive', {order: 100, name: '宝石魔术', skill: 75,
        when: c => c.inherit && c.ad.weaponAttack,
        fn: c => { tl.ex_gemMagicAttack.call(c.bullet, "start", c.args); }});

    //=========================================================================
    // 异常状态（命中存活时判定一次；也供其他攻击直接调用 ex_checkAddedStatus）
    //=========================================================================
    // specify：指定异常编号（0 = 明确不附加）；不指定（null/undefined）就按玩家的异常附加率逐个判定
    DP.applyStatus = function (bullet, specify = null, chance = 0, damage = undefined, args) {
        if (!(args.target && args.target instanceof Game_Event)) return;
        const eventId = args.target._eventId;
        if (bullet.data && bullet.data.skillUser && eventId === bullet.data.skillUser) return; // 不能把技能释放者也算进去
        const statusList = [
            {id: 5, varId: 120, applyFn: tl.ex_enemyPoison},     // 中毒
            {id: 6, varId: 122, applyFn: tl.ex_enemyBleeding},   // 出血
            {id: 7, varId: 123, applyFn: tl.ex_enemyparalysis},  // 打雷
            {id: 8, varId: 124, applyFn: tl.ex_enemyBurn},       // 炎上
            {id: 9, varId: 125, applyFn: tl.ex_enemyFreeze},     // 冻结
            {id: 10, varId: 126, applyFn: tl.ex_enemyFullness},  // 饱腹感
            {id: 11, varId: 127, applyFn: tl.ex_enemyDizzy},     // 眩晕
            {id: 17, applyFn: tl.ex_enemyBlind, specifyOnly: true}, // 致盲:只走指定模式(玩家没有致盲附加率,默认模式跳过)
        ];
        // 指定模式
        if (specify !== null) {
            if (specify === 0) return;
            const status = statusList.find(s => s.id === specify);
            if (!status) return;
            let prob = chance;
            if (bullet.data && bullet.data.effectDecay) prob *= bullet.data.effectDecay;
            prob *= tl.ex_getEnemyStateEffectiveness(eventId, specify, prob > 0);
            if (prob > Math.randomInt(10000)) status.applyFn.call(args.target, damage);
            return;
        }
        // 生锈的铁剑-破伤风（74）：目标在出血时，中毒几率大幅提高
        if (DP.hasSkill($gameParty.leader(), 74)) {
            if ($gameMap.getGroupBulletListQJ(`enemyBleeding${eventId}`).length > 0) statusList[0].extra = 15000;
        }
        // 默认模式：遍历所有异常
        for (const status of statusList) {
            if (status.specifyOnly) continue;
            let prob;
            if (tl.ex_elementMist?.managesState(status.id)) {
                // 由元素雾负责的异常（中毒、冰结、炎上、打雷）不再由武器命中直接触发，改由攻击生成的元素雾判定。
                // 只有发射时写入 data.hitStatusRates（{异常id: 发生率}）的子弹（寒冰喷射、熔岩杖的火球与陨石）仍在命中时判定。
                prob = (bullet.data?.hitStatusRates?.[status.id] || 0) * 10000;
            } else {
                prob = $gameVariables.value(status.varId) * 100;
            }
            if (prob <= 0) continue; // 放大 100 倍提升判断精度
            if (status.extra) prob += status.extra;
            if (bullet.data && bullet.data.effectDecay) prob *= bullet.data.effectDecay || 1;
            if (bullet.data && bullet.data.subBullet === true) prob /= 3; // 副弹幕修正
            prob *= tl.ex_getEnemyStateEffectiveness(eventId, status.id, prob > 0);
            if (prob > Math.randomInt(10000)) status.applyFn.call(args.target);
        }
    };

    //=========================================================================
    // 入口 A'：子弹命中可破坏子弹（组名 Destructible，data.hp 是血量）
    //   受击表现、伤害数字、耐久规则和打事件相同；玩家被动只有炸弹魔之魂和破损加成
    //   （种族特攻、暗杀、调皮的杰克要读目标的标签和最大 HP，子弹没有；附伤也不作用于子弹）。
    //   打到 hp ≤ 0 后怎么消失由子弹自己判断（如兔子洞每帧检查 hp）
    //=========================================================================
    DP.hitBullet = function (bullet, damage, attackData = {}, args) {
        // ---------------- ① 命中判定 ----------------
        const bt = args.bulletTarget;
        if (!(bt instanceof Game_QJBulletMZ || bt instanceof Game_QJLaserMZ)) return result('invalid');
        // 没写 hp 的子弹视为没有血量：不扣血。斩断、击飞由近战碰撞回调 ex_weaponParry 处理
        if (typeof bt.data?.hp !== 'number') return result('invalid');
        if (typeof bullet?.data?.nonPlayerDamage === 'boolean') {
            attackData = {...attackData, nonPlayerDamage: bullet.data.nonPlayerDamage};
        }
        const inherit = !attackData.nonPlayerDamage;
        if (!inherit) {
            attackData.noHitEffect = true;
            attackData.noDurLoss = true;
        }
        const actor = $gameParty.leader();
        const weapon = actor && actor.equips()[0];
        if (inherit && !weapon) return result('invalid');
        if (bullet == null || (!(bullet instanceof Game_QJBulletMZ) && !(bullet instanceof Game_QJLaserMZ)
            && Object.getPrototypeOf(bullet) !== Object.prototype)) return result('invalid');
        const c = {
            bullet, target: bt, args, ad: attackData, inherit, actor, weapon,
            hitX: () => bt.inheritX(), hitY: () => bt.inheritY(),
            base: damage, value: 0, critical: !!attackData.critical, durability: 0, dealt: 0, killed: false,
        };

        // ---------------- ② 命中时 ----------------
        if (inherit && DP.hasSkill(actor, 34)) {   // 炸弹魔之魂
            let chance = 500 + 300 * actor.skillMasteryLevel(34);
            if (bullet.data && bullet.data.effectDecay) chance *= bullet.data.effectDecay;
            if (chance > Math.randomInt(10000)) tl.ex_bombFiendSoul.call(bullet);
        }
        if (!attackData.noHitEffect) hitFeedback(c);
        AudioManager.playSe({name: "Damage5", volume: 20, pitch: 80 + Math.randomInt(40), pan: 0});
        c.value = damage;
        if (!c.value) return result('noDamage', c);

        // ---------------- ③ 伤害结算前 ----------------
        // 耐久消耗量与破损加成：和打事件同一个函数，只看 noDurLoss
        if (!attackData.noDurLoss) durabilityCost(c);
        if (attackData.ignoreDefense) {
            // 无视防御（如杰克炸弹的爆炸）：不减防御、魔抗，向下取整、至少 1 点（和旧版打子弹的固定伤害一样）
            c.value = Math.max(1, Math.floor(c.value));
        } else {
            c.def = bt.data.def || 10;   // 没写防御、魔抗时默认 10、80
            c.mdf = bt.data.mdf || 80;
            applyDefense(c);
        }

        // ---------------- ④ 伤害结算 ----------------
        if (!attackData.magicAttack) {
            SimpleMapDamageQJ.putAt(attackData.extraAttack ? 0 : 2, bt.x, bt.y, c.value, 0, attackData.extraAttack ? -92 : -72, c.critical);
        } else {
            const dx = 15 - Math.randomInt(30);
            SimpleMapDamageQJ.putAt(3, bt.x, bt.y, c.value, dx, -92, c.critical);
        }
        bt.data.hp -= c.value;
        c.dealt = c.value;

        // ---------------- ⑤ 伤害结算后 ----------------
        consumeDurability(c);
        c.killed = !(bt.data.hp > 0);
        return result('hit', c);
    };

    //=========================================================================
    // 旧接口（名字和参数不变；存档里的子弹按 QJ.MPMZ.tl.xxx 的路径找函数）
    //=========================================================================
    tl.ex_toEnemyAttack = function (weaponDamage, attackData, args) {
        return DP.hitEvent(this, weaponDamage, attackData, args);
    };
    tl.ex_toBulletAttack = function (weaponDamage, attackData, args) {
        return DP.hitBullet(this, weaponDamage, attackData, args);
    };
    // 入口 B：this = 伤害来源（可为空），目标是敌人事件
    tl.ex_damageEnemy = function (target, damage, attackData) {
        return DP.damageEnemy(this, target, damage, attackData);
    };
    // 拳头普攻原来的独立结算（Player.js）已并入入口 A：左右拳发射时预写攻击参数（见 ex_punchAttackData）。
    // 这个名字只留给旧存档里还在飞的拳头子弹（它们挂的参数是空的 {}），补上拳头的默认参数后转给统一结算
    tl.ex_toEnemyPunchAttack = function (damage, attackData, args) {
        return tl.ex_toEnemyAttack.call(this, damage, {punch: true, weaponAttack: true, noDurLoss: true, ...attackData}, args);
    };
    // 魔剑的两个命中入口（① 命中判定的入口过滤）：过滤完再经公开名字交给 ex_toEnemyAttack。
    // 玩家方魔剑：标记随伤害参数传递，rangeAtk 也能识别，不依赖子弹 this.data；不打装着魔剑护甲的目标
    tl.MistilteinnFriendlyHit = function (damage, attackData, args) {
        const target = args?.target;
        if (!target || (attackData.mistilteinnFriendlyDamage && target._mistilteinnArmorId != null)) return result('invalid');
        return tl.ex_toEnemyAttack.call(this, damage, attackData, args);
    };
    // 从者攻击：不打从者，其余按友军魔剑处理（脱手伤害）
    tl.MistilteinnServantHit = function (damage, attackData, args) {
        if (!args?.target || args.target.drill_COET_hasTag('从者')) return result('invalid');
        return tl.MistilteinnFriendlyHit.call(this, damage,
            {...attackData, mistilteinnFriendlyDamage: true, nonPlayerDamage: true}, args);
    };
    tl.ex_enemyOnHit = function (target, fromPlayer) {
        DP.hitReaction(target, fromPlayer);
    };
    tl.ex_checkAddedStatus = function (specify, chance, damage, args) {
        DP.applyStatus(this, specify, chance, damage, args);
    };
    // 击杀结算：管线自己调用时传入完整的上下文 ctx；其他代码直接调用时只有目标和攻击参数
    tl.ex_enemyDeathEffectResolution = function (enemy, attackData = {}, ctx) {
        if (!enemy) return;
        run('kill', ctx || {bullet: this, target: enemy, ad: attackData, actor: $gameParty.leader()});
    };
})();
