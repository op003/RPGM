//=============================================================================
//
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][BOSS模板]
 * @author 仇九
 *
 * @help 
 * 
 *
 */
//=============================================================================
//
//=============================================================================

// 龙娘登场：二方向行走图朝右(6)从左上方飞入，朝左(4)从右上方飞入。
// 按当前镜头缩放计算屏幕外起点；目标只采样一次，默认180帧停在玩家上方2格。
QJ.MPMZ.tl.ex_dragonGirlEntrancePlan = function(direction = 6, extra = {}) {
    direction = direction === 4 ? 4 : 6;
    const zoom = $gameScreen.zoomScale();
    const screenOffsetX = Math.round(-$gameScreen.zoomX() * (zoom - 1)) + Math.round($gameScreen.shake());
    const screenEdgeX = ((direction === 4 ? Graphics.width : 0) - screenOffsetX) / zoom;
    const startX = $gameMap.displayX() + (screenEdgeX + (direction === 4 ? 128 : -128)) / $gameMap.tileWidth() - 0.5;
    const targetX = Math.max(0, Math.min($gameMap.width() - 1, $gamePlayer.centerRealX() - 0.5));
    const targetY = Math.max(0, Math.min($gameMap.height() - 1, $gamePlayer.centerRealY() - 2.5));
    const entryHeight = extra.entryHeight ?? 192;
    return {
        direction, startX, startY: targetY - entryHeight / $gameMap.tileHeight(), targetX, targetY,
        duration: extra.duration ?? 180, entryHeight
    };
};

// 常规召唤入口，返回动态事件ID。示例：QJ.MPMZ.tl.ex_spawnDragonGirl(6);
// 可选第二参数 {duration:180, entryHeight:192}：总帧数、起点高于停靠点的地图像素数。
QJ.MPMZ.tl.ex_spawnDragonGirl = function(direction = 6, extra = {}) {
    const entrance = QJ.MPMZ.tl.ex_dragonGirlEntrancePlan(direction, extra);
    return $gameMap.spawnEventQJ(1, 124, entrance.startX, entrance.startY, false, {
        _direction: entrance.direction, _dragonEntrance: entrance
    });
};

// 第一页自动执行：初始化后，每帧调用 {step:true}，抵达时返回true再进入对话。
QJ.MPMZ.tl.ex_dragonGirlEntrance = function(extra = {}) {
    const event = $gameMap.event(this._eventId);
    if (!event) return true;
    if (!extra.step) {
        // 直接用spawnEventQJ召唤时也可运行；推荐用上面的入口避免初始位置闪现。
        const entrance = event._dragonEntrance || QJ.MPMZ.tl.ex_dragonGirlEntrancePlan(event.direction());
        // 第一页也可传入参数覆盖本次登场；不读取事件移速或DotMove的Dpf。
        entrance.duration = Math.max(1, Math.round(extra.duration ?? entrance.duration ?? 180));
        entrance.entryHeight = extra.entryHeight ?? entrance.entryHeight ?? 192;
        entrance.startY = entrance.targetY - entrance.entryHeight / $gameMap.tileHeight();
        entrance.frame = 0;
        event._dragonEntrance = entrance;
        event.cancelMove();
        event.setThrough(true);
        event.setDirectionFix(false);
        event.setDirection(entrance.direction);
        event.setDirectionFix(true);
        event.setPosition(entrance.startX, entrance.startY);
        // 飞入时不叠加上下摆动，接近目标后逐渐恢复到常规±6px悬浮。
        event.drill_ECE_playSustainingFloating(60 * 60 * 60 * 24 * 100, 20, 8, 120, 0);
        return false;
    }
    const entrance = event._dragonEntrance;
    if (!entrance) return true;
    const time = Math.min(++entrance.frame / entrance.duration, 1);
    // 前65%时间推进，最后35%时间平滑减速到零；总行程归一化到1。
    const brakeStart = 0.65, brakeTime = 1 - brakeStart;
    const u = (time - brakeStart) / brakeTime;
    const progress = (time <= brakeStart ? time : brakeStart + brakeTime * (u - u * u / 2)) /
        (brakeStart + brakeTime / 2);
    const hoverBlend = Math.max(0, Math.min(u, 1));
    event._Drill_ECE.fB_scope = 6 * hoverBlend * hoverBlend * (3 - 2 * hoverBlend);
    // 屏幕外起点可能超出地图边界，登场期间直接插值坐标，避免DotMove边界挡住飞入。
    if (time >= 1) {
        event.setPosition(entrance.targetX, entrance.targetY);
        delete event._dragonEntrance;
        return true;
    }
    event.setPosition(
        entrance.startX + (entrance.targetX - entrance.startX) * progress,
        // 二次曲线：控制点在横向中点、目标高度，末端切线自然变为水平。
        entrance.targetY + (entrance.startY - entrance.targetY) * (1 - progress) ** 2
    );
    return false;
};

// 龙娘浅羽：在进入喷火状态时调用一次，duration 为持续发射帧数。
// 普通：QJ.MPMZ.tl.ex_dragonGirlFlameBullet.call(this, {duration:180});
// 大型：QJ.MPMZ.tl.ex_dragonGirlFlameBullet.call(this, {large:true, duration:180});
// 提前收招：QJ.MPMZ.tl.ex_dragonGirlFlameBullet.call(this, {stop:true});
// 被控制中断：{stop:true, interrupt:true}，空中已喷出的火焰随即消散且不再伤人（弹反火焰除外）。
// 固定向下喷射；damage 为魔法基础伤害，mouthX/mouthY 为相对贴图嘴部的微调（像素）。
// 判定弹属于 fire 组（火属性），可引爆杀虫剂毒雾、毒雾瓶粉尘，烧掉诱饵；淡出后退出 fire 组。
// 与 ice 组（寒冰喷射、冰属性近战的冰雾）对冲：热量 = 伤害×heatPerDamage，由 ex_iceAbsorbHeat 扣减冷量，热量耗尽即熄灭。
// 整股吐息按压制率（最近被抵消的热量 / 喷出的热量）一起变弱：伤害按比例降低，新喷出的火焰换用缩小变暗的预设。
// 按整股而非单颗减伤：玩家每21帧最多受伤5次，熄灭部分火焰并不会减少受伤次数，只有单次伤害能体现压制。
QJ.MPMZ.tl.ex_dragonGirlFlameBullet = function(extra = {}, args) {
    const flame = QJ.MPMZ.tl.ex_dragonGirlFlameBullet;

    if (extra.soundStop) {
        AudioManager.stopVoice(null, extra.channel);
        return;
    }

    // 熄灭：粒子停发后自然淡出，载体保留到Time结束但不再判定；未绑定粒子的不再绑定，并退出 fire 组。
    if (extra.extinguish) {
        if (this._dragonFlameFading) return;
        const id = this.data.dragonFlameParticleId;
        if (id) $gameScreen._particle.particleClear(id, false);
        delete this.data.dragonFlameParticleId;
        this._dragonFlameFading = true;
        QJ.MPMZ.tl.ex_leaveBulletGroup(this, 'fire');
        return;
    }

    // 对冲检测条件：只有可见的火焰参与；弹反后的火焰归玩家所有，不与冰焰对冲。
    if (extra.clashReady) return !this._dragonFlameFading && !this._countered;

    if (extra.clash) {
        const ice = args && args.bulletTarget;
        if (this._dragonFlameFading || !(ice?.data?.iceCold > 0)) return;
        if (this._dragonFlameHeat === undefined) this._dragonFlameHeat = (this.data.damage ?? 0) * flame.heatPerDamage;
        const before = this._dragonFlameHeat;
        const heat = QJ.MPMZ.tl.ex_iceAbsorbHeat.call(ice, before);
        if (!(heat < before)) return;
        this._dragonFlameHeat = heat;
        flame.suppression(this.data.eid, 0, before - heat);
        // 蒸汽与熄火声按龙娘节流：交火再密，每6帧最多一团蒸汽、每20帧最多一声。
        const key = `${$gameMap.mapId()}_${this.data.eid}`;
        const fx = (flame.clashFx || (flame.clashFx = {}))[key] || (flame.clashFx[key] = {puff: -99, se: -99, serial: 0});
        const now = Graphics.frameCount;
        if (now - fx.puff >= 6) {
            fx.puff = now;
            // 每团用新编号：TRP 遇到未销毁的同名发射器会直接复用旧位置。
            const id = `dragonGirlSteam_${key}_${fx.serial++ % 1000}`;
            // smoke_c3（TRP_ParticleMZ_ElementalReaction.js）：收敛的一次性蒸汽，放在被抵消的火焰处；
            // TRP 的 tilemap 目标使用格坐标，换算屏幕坐标时固定加24px。
            $gameScreen._particle.particlePlay(0, id, 'tilemap', 'smoke_c3', 'above',
                (this.x - 24) / $gameMap.tileWidth(), (this.y - 24) / $gameMap.tileHeight());
        }
        if (now - fx.se >= 20) {
            fx.se = now;
            AudioManager.playSe({name: 'シューという火が消える時のSE', volume: 45, pitch: 90 + Math.randomInt(21), pan: 0});
        }
        if (heat <= 0) flame.call(this, {extinguish: true});
        return;
    }

    if (extra.particleSetup) {
        if (this.deadOver || this._dragonFlameFading) return;
        const particle = $gameScreen._particle;
        if (!particle) return;
        const id = `dragonGirlFlame_${$gameMap.mapId()}_${this.index}`;
        // 被压制时换用预先生成的 _w1~_w4 变体（缩小、变淡、偏暗红），不在运行中改发射器参数。
        const level = Math.min(4, Math.round(flame.suppression(this.data.eid) * 4));
        const data = particle.particleSet(
            0, id, `QJBullet:${this.index}`,
            (extra.preset || (extra.large ? 'dragonGirlLargeFlameMist' : 'dragonGirlFlameMist')) + (level ? `_w${level}` : ''),
            1, 0, 0, 'smog2,smoke2,smoke1'
        );
        // QJ 构造期间还没有可绑定的弹幕 Sprite，成功后才停止重试。
        if (!data) return;
        this.data.dragonFlameParticleId = id;
        // 鬼火沿瞄准方向喷射；龙娘不传此项，仍使用预设的固定向下方向。
        if (extra.alignDirection) {
            const angle = this.rotationMove - 90;
            particle.particleUpdate([id, 'startRotation', angle - 3, angle + 3]);
        }
        if (extra.particleSpeed) particle.particleUpdate([id, 'speed', ...extra.particleSpeed]);
        // 先在喷口绑定可见粒子，再开始飞行，避免绑定前已向下移动数十像素。
        this.data.moveType = ['S', this.data.dragonFlameSpeed];
        args[4] = -2;
        return;
    }

    if (extra.particleFade) {
        if (!this.data.dragonFlameParticleId) return;
        const movement = this.data.moveType[2];
        if (!movement || movement.speed > 0) return;
        // 粒子自然淡出期间保留载体，但不再造成伤害，也不再作为火源点燃毒雾或与冰焰对冲。
        flame.call(this, {extinguish: true});
        args[4] = -2;
        return;
    }

    if (extra.hit || extra.hitEvent) {
        if ((!this.data.dragonFlameParticleId && !this.data.dragonFlameVisualReady) || this._dragonFlameFading) return;
        // 使用子弹自身伤害，兼容球棒弹反对data.damage的增幅；被冰焰压制时按压制率减伤。
        // 弹反后的火焰归玩家所有，不受压制影响；掠袭火焰没有 eid，同样不受影响。
        let damage = this.data.damage ?? extra.damage;
        if (!this._countered && this.data.eid !== undefined) {
            const suppression = flame.suppression(this.data.eid);
            if (suppression > 0) damage = Math.max(1, Math.round(damage * (1 - suppression)));
        }
        if (extra.hitEvent) {
            QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage, {
                nonPlayerDamage: true, magicAttack: true,
                // 弹反会设置_countered和data.nonPlayerDamage=false，允许火焰伤到龙娘。
                immuneItself: this._countered ? 0 : this.data.eid,
                noHitEffect: true, noDurLoss: true,
                specifyAddedStatus: true, addedStatusType: 0
            }, args);
        } else if (!this._countered) {
            QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 2);
        }
        return;
    }

    const eid = extra.eid ?? this._eventId;
    const controllerGroup = `dragonGirlFlameController${eid}`;
    const soundChannel = `dragonGirlFlame_${$gameMap.mapId()}_${eid}`;
    if (extra.stop) {
        // deleteProjectile 的直接销毁不执行 deadF，主动收招需在这里停声。
        AudioManager.stopVoice(null, soundChannel);
        QJ.MPMZ.deleteProjectile(controllerGroup);
        if (extra.interrupt) {
            for (const index of $gameMap.getGroupBulletListQJ('dragonGirlFlame')) {
                const bullet = $gameMap.bulletQJ(index);
                if (!bullet || bullet.data.eid !== eid || bullet._countered) continue;
                flame.call(bullet, {extinguish: true});
            }
        }
        return;
    }
    const event = $gameMap.event(eid);
    if (!event || event._erased || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])) {
        if (extra.thrower) {
            AudioManager.stopVoice(null, soundChannel);
            this.setDead();
        }
        return;
    }

    if (extra.thrower) {
        // 飞行控制器的喷火后退还没退完：先不出火（控制器寿命已按剩余帧数延长，喷射时长不变）。
        if (event._dragonFlameDelay > 0) return;
        const large = extra.large;
        const sprite = SceneManager._scene._spriteset._characterSprites.find(s => s._character === event);
        if (!sprite || !sprite._frame.height) return;
        // 动画序列37每个方向为100×100：普通喷火嘴部约(50,62)，大型约(50,56)。
        // 使用当前贴图的锚点、缩放和位置，包含跳跃/悬浮产生的显示偏移。
        const mouthX = sprite.x + (50 - sprite.anchor.x * sprite._frame.width) * sprite.scale.x + extra.mouthX;
        const mouthY = sprite.y + ((large ? 56 : 62) - sprite.anchor.y * sprite._frame.height) * sprite.scale.y + extra.mouthY;
        const number = large ? 3 : 2;
        const spread = large ? 10 : 6;
        const initialSpeed = (large ? 27 : 18) + Math.randomInt(3);
        // 普通明显减速、大型略微减速；延长飞行时间，保持普通短、大型远的射程差。
        const speed = large
            ? `0|${initialSpeed}~27/20~27/7~14/0~999|0`
            : `0|${initialSpeed}~16/13~22/4~14/0~999|0`;
        // 固定以正下方（180°）为中心；补偿 ArcRange 不包含右端点的半个间隔。
        const bullets = QJ.MPMZ.Shooter_ArcRange(['S', 180 + spread / number], {
            groupName: ['enemyBullet', 'dragonGirlFlame', 'fire'],
            eid,
            damage: extra.damage,
            nonPlayerDamage: true,
            // 吐息不能被剑类格挡斩断，只有钝器能击飞（ex_weaponParry）。
            noParryCut: true,
            position: [
                ['S', mouthX],
                ['S', mouthY]
            ],
            img: 'null1', opacity: 0,
            moveType: ['S', 0],
            dragonFlameSpeed: speed,
            anchor: [0.5, 0.5],
            collisionBox: ['C', large ? 44 : 32],
            existData: [
                // 速度归零后预留 30 帧，容纳最长 0.32 秒的粒子淡出。
                {t: ['Time', large ? 100 : 84]},
                {t: ['P'], a: ['F', flame, [{hit: true}]], p: [-1, false, true]},
                {t: ['G', ['"enemy"', '"object"']], a: ['F', flame, [{hitEvent: true}]], p: [-1, false, true]},
                // 条件在碰撞计算之前判断：已熄灭的火焰直接跳过，交火时只有可见火焰参与两两检测。
                {t: ['B', 'ice'], a: ['F', flame, [{clash: true}]], p: [-1, false, true], c: ['F', flame, [{clashReady: true}]]}
            ],
            moveF: [
                [1, 0, flame, [{particleSetup: true, large}]],
                [1, 0, flame, [{particleFade: true}]]
            ]
        // 每批在各自的角度区间内随机取样，填满扇形，避免形成几条分离的烟柱。
        }, -spread, spread, number, 2 * spread / number, 1, 1.15);
        flame.suppression(eid, bullets.length * extra.damage * flame.heatPerDamage);
        return bullets;
    }

    QJ.MPMZ.tl.ex_dragonGirlFlamePresets();

    // 同一事件重复调用时重新计时，避免叠加多个发射器。
    AudioManager.stopVoice(null, soundChannel);
    QJ.MPMZ.deleteProjectile(controllerGroup);
    const controller = QJ.MPMZ.Shoot({
        groupName: [controllerGroup],
        position: [['S', 0], ['S', 0]],
        img: 'null1', opacity: 0,
        moveType: ['S', 0],
        // 喷火后退未完成时（见 ex_dragonGirlFlight），出火推迟剩余帧数，寿命同步延长。
        existData: [{t: ['Time', (extra.duration ?? 180) + (event._dragonFlameDelay || 0)]}],
        deadF: [[flame, [{soundStop: true, channel: soundChannel}]]],
        // 每隔 2 帧发射一批，比玩家冰焰、毒雾的发射间隔更短。
        moveF: [[0, 1, flame, [{
            thrower: true, eid, large: !!extra.large,
            damage: extra.damage ?? (extra.large ? 40 : 24),
            mouthX: extra.mouthX ?? 0,
            mouthY: extra.mouthY ?? -10
        }]]]
    });
    if (controller) {
        AudioManager.playVoice({
            isSE: true,
            name: extra.large ? '火炎放射器：ヘビーブラスト' : '火炎放射・火柱や火災１０',
            volume: extra.large ? 80 : 55,
            pitch: extra.large ? 85 : 105,
            pan: 0
        }, true, soundChannel);
    }
    return controller;
};
// 热量 = 伤害（普通24、大型40）× 此系数；冷量换算见 ex_frostFlameBullet.coldPerDamage、ex_elementMist.elements.ice.coldPerDamage。
QJ.MPMZ.tl.ex_dragonGirlFlameBullet.heatPerDamage = 1;
// 压制率：按龙娘记录喷出与被抵消的热量，每帧衰减4%（约25帧时间常数），返回 抵消/喷出（0~1）。
// 只在喷火、对冲、命中时按需结算，不逐帧运行；不传热量即为查询。
QJ.MPMZ.tl.ex_dragonGirlFlameBullet.suppression = function(eid, emitted = 0, cancelled = 0) {
    const ledgers = this.heatLedgers || (this.heatLedgers = {});
    const key = `${$gameMap.mapId()}_${eid}`;
    const now = Graphics.frameCount;
    const ledger = ledgers[key] || (ledgers[key] = {emitted: 0, cancelled: 0, frame: now});
    const decay = Math.pow(0.96, now - ledger.frame);
    ledger.emitted = ledger.emitted * decay + emitted;
    ledger.cancelled = ledger.cancelled * decay + cancelled;
    ledger.frame = now;
    return ledger.emitted > 0 ? Math.min(1, ledger.cancelled / ledger.emitted) : 0;
};

// 战斗喷火与探索地图掠袭共用火焰预设。
QJ.MPMZ.tl.ex_dragonGirlFlamePresets = function() {
    // 参考 fire_c 的贴图组合、加色混合及透明度曲线，单独定义向下的喷射火焰。
    // QJ 判定弹从同一个喷口向扇形散开，粒子从小到大再收尖，避免整团云雾膨胀。
    for (const [name, size, flow] of [['dragonGirlFlameMist', 0.65, 0.6], ['dragonGirlLargeFlameMist', 0.95, 0.8]]) {
        if ($dataTrpParticlePreset[name]) continue;
        $dataTrpParticlePreset[name] = {
            version: 4,
            alpha: {list: [
                {time: 0, value: 0.8},
                {time: 0.12, value: 1},
                {time: 0.5, value: 1},
                {time: 1, value: 0}
            ]},
            scale: {
                list: [
                    {time: 0, value: 0.16},
                    {time: 0.35, value: size},
                    {time: 0.7, value: size * 0.65},
                    {time: 1, value: 0}
                ],
                minimumScaleMultiplier: 0.75
            },
            speed: {
                list: [
                    {time: 0, value: 260 * flow},
                    {time: 0.2, value: 220 * flow},
                    {time: 1, value: 100 * flow}
                ],
                minimumSpeedMultiplier: 0.75
            },
            color: {list: [
                {time: 0, value: '#ff6a16'},
                {time: 0.35, value: '#ffb92e'},
                {time: 1, value: '#ff2e2e'}
            ]},
            colorMode: 0,
            acceleration: {x: 0, y: 0},
            maxSpeed: NaN,
            // TRP 粒子以向右为 0°，向下为 90°，与 QJ 的角度定义不同。
            startRotation: {min: 87, max: 93},
            rotationSpeed: {min: 0, max: 0},
            angle: 0, mirrorType: 0, orderedArt: 0,
            lifetime: {min: 0.22, max: 0.32},
            blendMode: 'add',
            frequency: 0.01,
            spawnChance: 1,
            // 视觉粒子数量翻倍，增加尾部重叠；判定弹数量和伤害频率保持原样。
            particlesPerWave: 2,
            emitterLifetime: -1,
            maxParticles: 80,
            fluctuation: {max: 0, sensitivity: 0},
            spawnType: 'circle',
            pos: {x: 0, y: 0},
            spawnCircle: {x: 0, y: 0, r: 2, minR: 0},
            noRotation: false, addAtBack: false,
            image: 'smog2,smoke2,smoke1',
            targetType: 0,
            comment: '龙娘喷射火焰：窄喷口、向下扩散、火舌收尖'
        };
    }
    // 被冰焰压制的变体 _w1~_w4（压制率约25%/50%/75%/100%）：逐级缩小、变淡，
    // 中段亮黄偏向暗橙红显得降温；第3级起每波只发1颗，火柱变稀，粒子数也随之减少。
    const mix = (from, to, t) => '#' + [1, 3, 5].map(i => Math.round(
        parseInt(from.substr(i, 2), 16) * (1 - t) + parseInt(to.substr(i, 2), 16) * t
    ).toString(16).padStart(2, '0')).join('');
    for (const name of ['dragonGirlFlameMist', 'dragonGirlLargeFlameMist']) {
        for (let level = 1; level <= 4; level++) {
            if ($dataTrpParticlePreset[`${name}_w${level}`]) continue;
            const preset = QJ.makeDeepCopy($dataTrpParticlePreset[name]);
            for (const point of preset.scale.list) point.value *= 1 - 0.15 * level;
            for (const point of preset.alpha.list) point.value *= 1 - 0.12 * level;
            preset.color.list[1].value = mix(preset.color.list[1].value, '#d8401a', level / 4);
            if (level >= 3) preset.particlesPerWave = 1;
            preset.comment += `（被冰焰压制第${level}级）`;
            $dataTrpParticlePreset[`${name}_w${level}`] = preset;
        }
    }
};

// 掠袭只记录当天的血量和击退状态，不改正式BOSS的七天复活日期。
QJ.MPMZ.tl.ex_dragonGirlFlybyState = function() {
    const day = $gameSystem.day();
    let state = $gameSystem._dragonGirlFlybyState;
    if (!state || state.day !== day) {
        state = $gameSystem._dragonGirlFlybyState = {day, hp: 3000, maxHp: 3000, repelled: false};
    }
    return state;
};

// 124号事件的FlybySkill分支：C页承接受击，D页执行击退；QJ本体负责移动和画面。
QJ.MPMZ.tl.ex_dragonGirlFlybyEvent = function(extra = {}) {
    const event = $gameMap.event(extra.eid ?? this._eventId);
    if (!event) return;
    const eid = event._eventId;
    // C页只维护存活载体、跨日血量和存档缓存，不重复执行初始化或击退判定。
    if (extra.tick) {
        const body = $gameMap.bulletQJ(event._flybyBody);
        if (!body || body.dead) {
            QJ.MPMZ.tl.ex_dragonGirlFlyby({stop: true, keepTimer: true, eid});
            return;
        }
        const state = QJ.MPMZ.tl.ex_dragonGirlFlybyState();
        if (event._flybyDay !== state.day) {
            $gameSelfVariables.setValue([$gameMap.mapId(), eid, 'HP'], state.hp);
            event._flybyDay = state.day;
        }
        state.hp = $gameSelfVariables.value([$gameMap.mapId(), eid, 'HP']);
        return;
    }
    // 已交给D页的事件由事件指令删除，stop不提前移除退场演出。
    if (event._flybyDefeated) return;
    const key = name => [$gameMap.mapId(), eid, name];
    const state = QJ.MPMZ.tl.ex_dragonGirlFlybyState();
    if (extra.remove) {
        if (event._flybyDay === state.day) {
            state.hp = Math.max(0, $gameSelfVariables.value(key('HP')));
        }
        $gameMap.clearSpawnEventQJ(eid);
        return;
    }
    // 仅由124号事件D页调用；D页已完成切页和动画序列恢复。
    if (extra.defeated) {
        state.hp = 0;
        state.repelled = true;
        const body = $gameMap.bulletQJ(event._flybyBody);
        const x = body ? body.inheritX() : event.screenBoxXShowQJ();
        const y = body ? body.inheritY() : event.screenBoxYShowQJ();
        const direction = body ? body.data.dragonFlyby.direction : event.direction();
        event._flybyDefeated = true;
        // 保留静默计时器，次日仍在本地图时也能恢复；当天不再创建龙娘。
        QJ.MPMZ.tl.ex_dragonGirlFlyby({stop: true, keepTimer: true, eid});
        event.setOpacity(255);
        event.setThrough(true);
        event.setDirectionFix(false);
        event.setDirection(direction);
        event.setDirectionFix(true);
        // QJ图像中心锚点 -> 100x100事件动画的脚底锚点，交接时保持角色中心原位。
        event.setPosition(event._realX + (x - event.screenX()) / $gameMap.tileWidth(),
            event._realY + (y + 50 - event.screenY()) / $gameMap.tileHeight());
        event.updateBoxBodyPositionQJ();
        return;
    }
    $gameSelfVariables.setValue(key('enemyId'), 121);
    $gameSelfVariables.setValue(key('fudou'), 99);
    $gameSelfVariables.setValue(key('enemyLevel'), 0);
    $gameSelfVariables.setValue(key('HP'), state.hp);
    $gameSelfVariables.setValue(key('MHP'), state.maxHp);
    event._flybyDay = state.day;
    $gameSelfSwitches.setValue(key('C'), true);
    event.refresh();
    event.clearStartingFlag();
    event.drill_EASe_removeActionSequence();
    event.setOpacity(0);
    event.changeCBQJ(['C', 32 * (event._flybyScale || 1)], 0, 0);
};

// 探索地图掠袭：QJ.MPMZ.tl.ex_dragonGirlFlyby({direction:6, duration:240, y:160});
// direction省略时首次随机、之后与上一次实际出场方向相反；显式指定时按指定方向。
// y为出场时的画面像素，默认画面高度25%；scale为贴图缩放。
// 出场位置按当前画面计算一次，此后沿固定地图路线飞行，正常受镜头滚动影响。
// duration为飞过一屏的参考帧数（控制速度），实际飞到地图对面边界外才停止。
// interval为循环间隔帧数，首次立即出现；{stop:true}停止当前地图循环并清除技能。
// 复用124号事件的FlybySkill模式承接受击；进入正式战斗时调用stop清理掠袭。
QJ.MPMZ.tl.ex_dragonGirlFlyby = function(extra = {}, args) {
    const flyby = QJ.MPMZ.tl.ex_dragonGirlFlyby;
    const flame = QJ.MPMZ.tl.ex_dragonGirlFlameBullet;
    // 掠袭只按当前火段结算命中，不查询正式吐息的整股压制率。
    if (extra.hit || extra.hitEvent) {
        if (!this.data.dragonFlameParticleId || this._dragonFlameFading) return;
        const damage = this.data.damage;
        if (extra.hitEvent) {
            QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage, {
                nonPlayerDamage: true, magicAttack: true,
                immuneItself: this._countered ? 0 : this.data.eid,
                noHitEffect: true, noDurLoss: true,
                specifyAddedStatus: true, addedStatusType: 0
            }, args);
        } else if (!this._countered) {
            QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 2);
        }
        return;
    }
    // 冰火抵消只消耗本火段热量，不向正式吐息登记压制热量。
    if (extra.clash) {
        const ice = args && args.bulletTarget;
        if (this._dragonFlameFading || !(ice?.data?.iceCold > 0)) return;
        if (this._dragonFlameHeat === undefined) this._dragonFlameHeat = this.data.damage * flame.heatPerDamage;
        const before = this._dragonFlameHeat;
        const heat = QJ.MPMZ.tl.ex_iceAbsorbHeat.call(ice, before);
        if (!(heat < before)) return;
        this._dragonFlameHeat = heat;
        // 沿用每6帧一团蒸汽、每20帧一声的频率，节流记录仅属于掠袭。
        const key = `${$gameMap.mapId()}_${this.data.eid}`;
        const fx = (flyby.clashFx || (flyby.clashFx = {}))[key] || (flyby.clashFx[key] = {puff: -99, se: -99, serial: 0});
        const now = Graphics.frameCount;
        if (now - fx.puff >= 6) {
            fx.puff = now;
            const id = `dragonGirlFlybySteam_${key}_${fx.serial++ % 1000}`;
            $gameScreen._particle.particlePlay(0, id, 'tilemap', 'smoke_c3', 'above',
                (this.x - 24) / $gameMap.tileWidth(), (this.y - 24) / $gameMap.tileHeight());
        }
        if (now - fx.se >= 20) {
            fx.se = now;
            AudioManager.playSe({name: 'シューという火が消える時のSE', volume: 45, pitch: 90 + Math.randomInt(21), pan: 0});
        }
        if (heat <= 0) flame.call(this, {extinguish: true});
        return;
    }
    if (extra.stop) {
        AudioManager.stopVoice(null, 'dragonGirlFlyby');
        if (!extra.keepTimer) QJ.MPMZ.deleteProjectile('dragonGirlFlybyTimer');
        const eid = extra.eid ?? $gameMap.bulletQJ(
            $gameMap.getGroupBulletListQJ('dragonGirlFlybyBody')[0]
        )?.data.dragonFlyby.eid;
        if (eid !== undefined) QJ.MPMZ.tl.ex_dragonGirlFlybyEvent({eid, remove: true});
        for (const index of $gameMap.getGroupBulletListQJ('dragonGirlFlybyFlame')) {
            const bullet = $gameMap.bulletQJ(index);
            if (bullet) flame.call(bullet, {extinguish: true});
        }
        QJ.MPMZ.deleteProjectile('dragonGirlFlyby');
        return;
    }
    if (extra.flameVisual) {
        if (this._dragonFlameFading) return;
        const particle = $gameScreen._particle;
        const reflected = !!this._countered;
        // 每颗判定弹携带自己的火焰，冰焰抵消时才能只熄灭碰撞处的火段。
        // 弹反后仍沿用小火团；已经熄灭的判定弹不能重新生成火焰。
        if (reflected && !this.data.dragonFlybyReflected && this.data.dragonFlameParticleId) {
            particle.particleClear(this.data.dragonFlameParticleId, false);
            delete this.data.dragonFlameParticleId;
        }
        if (!this.data.dragonFlameParticleId) {
            const id = `dragonGirlFlyby${reflected ? 'Return' : 'Flame'}_${$gameMap.mapId()}_${this.index}`;
            const data = particle.particleSet(0, id, `QJBullet:${this.index}`,
                reflected ? 'dragonGirlFlybyReturn' : 'dragonGirlFlybyStream', 1, 0, 0, 'smog2,smoke2,smoke1');
            if (!data) return;
            this.data.dragonFlameParticleId = id;
            this.data.dragonFlybyReflected = reflected;
            if (this.data.dragonFlybyFlameStart === undefined) {
                this.data.dragonFlybyFlameStart = this.time;
                this.data.moveType = ['S', 25];
            }
            const flight = $gameMap.bulletQJ(this.data.dragonFlybyBody)?.data.dragonFlyby;
            if (flight && !flight.soundStarted && flight.finishedAt === undefined) {
                flight.soundStarted = true;
                AudioManager.playVoice({isSE: true, name: '火炎放射・火柱や火災１０',
                    volume: 65, pitch: 100, pan: 0}, true, 'dragonGirlFlyby');
            }
        }
        const age = this.time - this.data.dragonFlybyFlameStart;
        if (age >= 21) {
            flame.call(this, {extinguish: true});
            this.data.moveType = ['S', 0];
            return;
        }
        if (!reflected) {
            // 仍按距喷口的飞行时间扩散成火束；粒子自身不再向前穿过对冲点。
            const t = age / 21;
            const size = t < 0.4 ? 0.18 + 0.54 * t / 0.4 : 0.72 - 0.22 * (t - 0.4) / 0.6;
            const id = this.data.dragonFlameParticleId;
            // TRP的曲线节点按“数值@时间”字符串解析，直接传数字会在split时报错。
            particle.particleUpdate([id, 'scale', String(size), String(size * 0.8)]);
            particle.particleUpdate([id, 'alpha', String(t < 0.7 ? 1 : (1 - t) / 0.3), '0']);
        }
        return;
    }
    if (extra.sync) {
        const flight = this.data.dragonFlyby;
        // QJ在地图/玩家更新后运行；转移生效前由技能自身完成清理。
        if ($gamePlayer.isTransferring()) {
            flyby({stop: true, eid: flight.eid});
            return;
        }
        if (flight.finishedAt !== undefined) return;
        const event = $gameMap.event(flight.eid);
        if (!event || event._erased) {
            flyby({stop: true, keepTimer: true, eid: flight.eid});
            return;
        }
        // 对齐QJ实际碰撞中心，包含事件偏移和shiftY；镜头滚动不影响地图位置。
        event.setPosition(event._realX + (this.x - event.screenBoxXQJ()) / $gameMap.tileWidth(),
            event._realY + (this.y - event.screenBoxYQJ()) / $gameMap.tileHeight());
        event.updateBoxBodyPositionQJ();
        // 全局时停也算被控：事件已被时停冻住，本体子弹要自己停下、掐火、停音效，恢复后接着飞。
        const held = event._IsDisabledCounter > 0 || event._IsDisabled ||
            (flyby.isTimeStopped() && event.IsZzyTWFTheWorld?.());
        if (!!held !== !!flight.held) {
            flight.held = !!held;
            this.data.moveType = ['S', held ? 0 : flight.speed];
            if (held) {
                AudioManager.stopVoice(null, 'dragonGirlFlyby');
                flight.soundStarted = false;
                for (const index of $gameMap.getGroupBulletListQJ('dragonGirlFlybyFlame')) {
                    const bullet = $gameMap.bulletQJ(index);
                    if (bullet && !bullet._countered) flame.call(bullet, {extinguish: true});
                }
            }
        }
        return;
    }
    if (extra.emit) {
        const flight = this.data.dragonFlyby;
        if (flight.finishedAt !== undefined) {
            if (this.time - flight.finishedAt >= 30) this.setDead();
            return;
        }
        if (flight.direction === 6 ? this.x >= flight.endX : this.x <= flight.endX) {
            flight.finishedAt = this.time;
            this.changeAttribute('opacity', 0);
            AudioManager.stopVoice(null, 'dragonGirlFlyby');
            QJ.MPMZ.tl.ex_dragonGirlFlybyEvent({eid: flight.eid, remove: true});
            return;
        }
        if (flight.held) return;
        const x = this.inheritX(), y = this.inheritY();
        const angle = flight.direction === 6 ? 135 : 225;
        const sign = flight.direction === 6 ? 1 : -1;
        const spread = 6, number = 2;
        return QJ.MPMZ.Shooter_ArcRange(['S', angle + spread / number], {
            groupName: ['enemyBullet', 'dragonGirlFlame', 'dragonGirlFlyby', 'dragonGirlFlybyFlame', 'fire'],
            eid: flight.eid, damage: flight.damage, nonPlayerDamage: true, noParryCut: true,
            position: [['S', x + sign * flight.mouthForward * flight.scale], ['S', y + flight.mouthY * flight.scale]],
            img: 'null1', opacity: 0, z: 'W',
            // 绑定粒子之后以25px/帧飞行21帧，保留原来的射程。
            moveType: ['S', 0], dragonFlybyBody: this.index,
            anchor: [0.5, 0.5], collisionBox: ['C', 20],
            existData: [
                {t: ['Time', 51]},
                {t: ['P'], a: ['F', flyby, [{hit: true}]], p: [-1, false, true]},
                {t: ['G', ['"enemy"', '"object"']], a: ['F', flyby, [{hitEvent: true}]], p: [-1, false, true]},
                {t: ['B', 'ice'], a: ['F', flyby, [{clash: true}]], p: [-1, false, true],
                    c: ['F', flame, [{clashReady: true}]]}
            ],
            moveF: [[1, 0, flyby, [{flameVisual: true}]]]
        }, -spread, spread, number, 2 * spread / number, 1, 1);
    }
    // 循环计时器逐帧倒数，全局时停期间不计数，恢复后接着倒数；首次在第一个非时停帧出场。
    if (extra.timerTick > 0) {
        if (flyby.isTimeStopped()) return;
        if ((this._flybyCountdown ?? 0) > 0) {
            this._flybyCountdown--;
            return;
        }
        this._flybyCountdown = extra.timerTick - 1;
        flyby(extra.spawn);
        return;
    }
    if (extra.interval > 0) {
        QJ.MPMZ.deleteProjectile('dragonGirlFlybyTimer');
        return QJ.MPMZ.Shoot({
            groupName: ['dragonGirlFlybyTimer'], img: 'null1', opacity: 0,
            position: [['S', 0], ['S', 0]], moveType: ['S', 0], existData: [],
            moveF: [[0, 0, flyby, [{timerTick: Math.max(1, Math.round(extra.interval)), spawn: {...extra, interval: 0}}]]]
        });
    }
    // QJ子弹不受 LiuYue_TheWorld 冻结；存档里旧格式的计时器也在这里拦下，时停期间不出场。
    if (flyby.isTimeStopped()) return;
    if (QJ.MPMZ.tl.ex_dragonGirlFlybyState().repelled ||
        $gameSystem.day() < QJ.MPMZ.tl.getBossRespawnDay(124)) return;
    // 间隔短于一次飞行时也不叠出多个龙娘。
    if ($gameMap.getGroupBulletListQJ('dragonGirlFlybyBody').length > 0) return;
    QJ.MPMZ.tl.ex_dragonGirlFlamePresets();
    if (!$dataTrpParticlePreset.dragonGirlFlybyStream) {
        const stream = QJ.makeDeepCopy($dataTrpParticlePreset.dragonGirlFlameMist);
        stream.alpha = {list: [{time: 0, value: 1}, {time: 0.7, value: 1}, {time: 1, value: 0}]};
        // 由移动判定弹拼成火束，短寿命尾迹在被冰抵消后迅速消散。
        stream.scale = {list: [{time: 0, value: 0.18}, {time: 0.4, value: 0.72}, {time: 1, value: 0.5}], minimumScaleMultiplier: 0.85};
        stream.speed = {list: [{time: 0, value: 0}, {time: 1, value: 0}], minimumSpeedMultiplier: 1};
        stream.lifetime = {min: 0.06, max: 0.09};
        stream.frequency = 1 / 60;
        stream.particlesPerWave = 3;
        stream.maxParticles = 18;
        stream.spawnCircle.r = 1.5;
        stream.comment = '龙娘掠袭：随火焰判定弹移动，可逐段被冰抵消的火束';
        $dataTrpParticlePreset.dragonGirlFlybyStream = stream;
        const returned = QJ.makeDeepCopy(stream);
        returned.speed = {list: [{time: 0, value: 0}, {time: 1, value: 0}], minimumSpeedMultiplier: 1};
        returned.scale = {list: [{time: 0, value: 0.16}, {time: 0.4, value: 0.24}, {time: 1, value: 0.08}], minimumScaleMultiplier: 0.8};
        returned.lifetime = {min: 0.1, max: 0.15};
        returned.frequency = 0.016;
        returned.particlesPerWave = 1;
        returned.maxParticles = 12;
        returned.comment = '龙娘掠袭：反弹后随判定弹移动的小火团';
        $dataTrpParticlePreset.dragonGirlFlybyReturn = returned;
    }
    const lastDirection = $gameSystem._dragonGirlFlybyLastDirection;
    const direction = extra.direction ?? (lastDirection ? 10 - lastDirection : (Math.random() < 0.5 ? 4 : 6));
    const duration = Math.max(1, Math.round(extra.duration ?? 240));
    const scale = Math.max(0.1, extra.scale ?? 1);
    // 仅在出场时按镜头缩放换算可视边缘；QJ将S起点转换为地图坐标。
    const zoom = $gameScreen.zoomScale();
    const offsetX = Math.round(-$gameScreen.zoomX() * (zoom - 1)) + Math.round($gameScreen.shake());
    const offsetY = Math.round(-$gameScreen.zoomY() * (zoom - 1));
    const left = -offsetX / zoom, right = (Graphics.width - offsetX) / zoom;
    const margin = 50 * scale + 32;
    const x = direction === 6 ? left - margin : right + margin;
    const y = ((extra.y ?? Graphics.height * 0.25) - offsetY) / zoom;
    // spawnXy会拒绝地图外坐标；直接调用同一个复制入口，以便从屏幕外入场。
    const eid = $gameMap.spawnEventQJ(1, 124,
        x / $gameMap.tileWidth() + $gameMap.displayX() - 0.5,
        y / $gameMap.tileHeight() + $gameMap.displayY() - 0.5,
        false, {FlybySkill: true, _flybyScale: scale});
    if (eid == null) return;
    QJ.MPMZ.tl.ex_dragonGirlFlybyEvent({eid});
    const speed = (right - left + margin * 2) / duration;
    const bullet = QJ.MPMZ.Shoot({
        groupName: ['dragonGirlFlyby', 'dragonGirlFlybyBody'],
        img: 'DragonGirlAsaba_SideFireBreath[4,6]',
        position: [['S', x], ['S', y]],
        initialRotation: ['S', direction === 6 ? 90 : 270], imgRotation: ['S', 0],
        // 原始四帧朝左，向右飞时水平翻转，保持角色本身不旋转。
        scale: [direction === 6 ? -scale : scale, scale], anchor: [0.5, 0.5],
        z: 'W', opacity: 1,
        moveType: ['S', speed],
        dragonFlyby: {direction, scale, eid, speed,
            endX: direction === 6 ? $gameMap.width() * $gameMap.tileWidth() + margin : -margin,
            damage: extra.damage ?? 24,
            mouthForward: extra.mouthForward ?? 14, mouthY: extra.mouthY ?? 18},
        // 飞行结束后隐藏角色，保留30帧，让已喷出的火段自然消散。
        existData: [],
        deadF: [[flame, [{soundStop: true, channel: 'dragonGirlFlyby'}]]],
        moveF: [[1, 0, flyby, [{sync: true}]], [0, 1, flyby, [{emit: true}]]]
    });
    // 只记录实际出场，重复调用被跳过时不改变顺序；换图、读档后仍沿用上次方向。
    if (bullet) {
        $gameMap.event(eid)._flybyBody = bullet.index;
        $gameSystem._dragonGirlFlybyLastDirection = direction;
    } else {
        QJ.MPMZ.tl.ex_dragonGirlFlybyEvent({eid, remove: true});
    }
    return bullet;
};

// 全局时停(LiuYue_TheWorld)只冻结事件和玩家，不冻结QJ子弹；掠袭由子弹驱动，要自己判断。
QJ.MPMZ.tl.ex_dragonGirlFlyby.isTimeStopped = function() {
    return !!($gameSystem.getZzyTWFIsSetup?.() && $gameSystem.getZzyTWFTheWorlding?.());
};

// 掠袭击退退场：蓄力等待后调用一次，再在事件循环中调用{step:true}，返回true才彻底删除。
// speed/acceleration为地图像素每帧的速度/加速度，sway为摇晃幅度；不改变当前动画状态元。
QJ.MPMZ.tl.ex_dragonGirlFlybyEscape = function(extra = {}) {
    const event = $gameMap.event(this._eventId);
    if (!event || event._erased) return true;
    if (!extra.step) {
        event.cancelMove();
        const direction = event.direction() === 4 ? -1 : 1;
        event._dragonFlybyEscape = {
            direction, frame: 0, lastFrame: Graphics.frameCount, speed: 6,
            maxSpeed: extra.speed ?? 18, acceleration: extra.acceleration ?? 0.35,
            sway: extra.sway ?? 18, offsetY: 0, noCull: event._shiroin_noCull
        };
        // 只让这个退场事件保持贴图更新，以实际绘制边界判断出屏，结束后恢复。
        event._shiroin_noCull = true;
        return false;
    }
    const flight = event._dragonFlybyEscape;
    if (!flight) return false;
    // 按实际游戏帧间隔移动；同帧重复调用不加速，暂停恢复后不补走大段路程。
    const dt = Math.max(0, Math.min(2, Graphics.frameCount - flight.lastFrame));
    flight.lastFrame = Graphics.frameCount;
    flight.frame += dt;
    const maxSpeed = Math.max(flight.maxSpeed, $gamePlayer.distancePerFrame() * $gameMap.tileWidth() * 1.6);
    flight.speed = Math.min(maxSpeed, flight.speed + flight.acceleration * dt);
    const offsetY = flight.sway * (Math.sin(flight.frame * 0.22) + 0.35 * Math.sin(flight.frame * 0.37));
    event.setPosition(event._realX + flight.direction * flight.speed * dt / $gameMap.tileWidth(),
        event._realY + (-flight.speed * 0.35 * dt + offsetY - flight.offsetY) / $gameMap.tileHeight());
    flight.offsetY = offsetY;
    event.updateBoxBodyPositionQJ();
    const sprite = SceneManager._scene._spriteset._characterSprites.find(s => s._character === event);
    if (!sprite?.parent || !sprite.bitmap?.isReady() || !sprite._frame.width || !sprite._frame.height) return false;
    sprite.updatePosition();
    // getBounds包含镜头缩放、角色缩放、锚点与显示偏移，不能只检查事件中心点。
    const bounds = sprite.getBounds();
    const margin = 32;
    const outside = bounds.x + bounds.width < -margin || bounds.x > Graphics.width + margin ||
        bounds.y + bounds.height < -margin || bounds.y > Graphics.height + margin;
    if (event._dragonCoughSmoke) QJ.MPMZ.tl.ex_dragonGirlCoughSmoke.call(event, {update: true, sprite});
    if (!outside) return false;
    if (event._dragonCoughSmoke) QJ.MPMZ.tl.ex_dragonGirlCoughSmoke.call(event, {stop: true});
    event._shiroin_noCull = flight.noCull;
    delete event._dragonFlybyEscape;
    return true;
};

// 咳嗽嘴部冒烟：事件页负责开始/停止，现有飞行控制器逐帧修正嘴部偏移。
QJ.MPMZ.tl.ex_dragonGirlCoughSmoke = function(extra = {}) {
    const event = $gameMap.event(this._eventId);
    if (!event) return;
    const particle = $gameScreen._particle;
    if (extra.stop) {
        if (event._dragonCoughSmoke) particle.particleClear(event._dragonCoughSmoke, false);
        delete event._dragonCoughSmoke;
        return;
    }
    if (!extra.update) {
        const id = `dragonGirlCough_${$gameMap.mapId()}_${this._eventId}`;
        particle.particleSet(this._eventId, id, `event:${this._eventId}`, 'smoke_c', 'above');
        event._dragonCoughSmoke = id;
    }
    if (!event._dragonCoughSmoke) return;
    const sprite = extra.sprite || SceneManager._scene._spriteset._characterSprites.find(s => s._character === event);
    if (!sprite || !sprite._frame.height) return;
    const direction = event.direction();
    const leftFacing = direction === 4 ||
        ((direction === 2 || direction === 8) && sprite._drill_EASe_lastSpriteDir === 4);
    // Cough单帧100×100，嘴部随左右镜像位于x46/54，咳嗽起伏中心约y50。
    const x = sprite.x + ((leftFacing ? 54 : 46) - sprite.anchor.x * sprite._frame.width) * sprite.scale.x;
    const y = sprite.y + (50 - sprite.anchor.y * sprite._frame.height) * sprite.scale.y;
    // 覆盖smoke_c默认的(0,-64)偏移，补上动画序列和悬浮造成的显示位移。
    particle.particleUpdate([event._dragonCoughSmoke, 'pos', x - event.screenX(), y - event.screenY()]);
};

// 龙娘浅羽：保持玩家上方的站位，带惯性飞行。
// 战斗页开头调用一次（重复调用不会重启）；死亡页先调用 {stop:true}。
// distance 为上方间隔（格）；reactionFrames 为从静止加速到满速的帧数，越大惯性越重、越容易被折返甩开。
// 速度均为玩家当前移速的倍率：巡航chaseRate，喷火时再×sprayRate（默认0.25）；突进rushRate。
// 喷火后退：retreatActs（准备喷火、准备大型喷火）一开始，在retreatFrames帧内缓入缓出地向正上方多退retreatPixels像素，
// 拉开与玩家的Y轴距离；退完才开始喷火，整段喷火保持这段额外距离，收招后撤销、由惯性飞回原站位。
// 突进时机：离落点超过rushDistance格，或处于rushActs/rushStates（大型喷火准备）且离落点超过1.5格。
// holdActs/holdStates（得意、咳嗽）期间刹停不动，留给玩家输出。
// 冰冻、感电、眩晕、时停期间原地定住；若正在喷火则立即掐火，并让战斗页跳到recoverLabel（被呛到），解除控制后接着咳嗽。
// 悬停点在玩家上方随多组随机周期的正弦缓慢漂移（横向约±1.35×sway格），并不定期换边，轨迹平滑但不重复。
QJ.MPMZ.tl.ex_dragonGirlFlight = function(extra = {}) {
    const eid = extra.eid ?? this._eventId;
    const event = $gameMap.event(eid);
    const group = `dragonGirlFlight${eid}`;

    if (extra.stop) {
        QJ.MPMZ.deleteProjectile(group);
        if (event) {
            if (event._dragonCoughSmoke) QJ.MPMZ.tl.ex_dragonGirlCoughSmoke.call(event, {stop: true});
            delete event._dragonFlameDelay;
            event.cancelMove();
            // 用20帧缓冲落下，随后再进入死亡页第30帧的抛物线击飞。
            event.drill_ECE_endSustainingFloating();
        }
        return;
    }

    if (!event || event._erased || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D']) ||
        (extra.tick && event._pageIndex !== extra.pageIndex)) {
        if (extra.tick) QJ.MPMZ.tl.ex_dragonGirlFlight.call(this, {eid, stop: true});
        return;
    }

    if (extra.tick) {
        if (event._dragonCoughSmoke) QJ.MPMZ.tl.ex_dragonGirlCoughSmoke.call(event, {update: true});
        if (event.isJumping()) return;
        let flight = this._dragonFlight;
        if (!flight) {
            // 每场随机抽取四组互不成整数倍的周期，叠加出平滑且不重复的悬停轨迹。
            const wave = (min, max) => ({
                speed: Math.PI * 2 / (min + Math.random() * (max - min)),
                phase: Math.random() * Math.PI * 2
            });
            flight = this._dragonFlight = {
                frame: 0, vx: 0, vy: 0, hover: 1, bias: 0, biasTarget: 0, biasRemaining: 0,
                px: $gamePlayer._realX, py: $gamePlayer._realY, pvx: 0, pvy: 0,
                waves: [wave(220, 320), wave(110, 170), wave(260, 380), wave(130, 200)]
            };
        }
        // 平滑估计玩家每帧位移，让她跟上玩家的移动；传送等瞬移不计入。受控期间照常记录，解除时不会猛冲。
        const pdx = $gameMap.deltaX($gamePlayer._realX, flight.px);
        const pdy = $gameMap.deltaY($gamePlayer._realY, flight.py);
        flight.px = $gamePlayer._realX;
        flight.py = $gamePlayer._realY;
        if (Math.abs(pdx) + Math.abs(pdy) < 1) {
            flight.pvx += (pdx - flight.pvx) * 0.2;
            flight.pvy += (pdy - flight.pvy) * 0.2;
        }
        // 冰冻、感电、眩晕、时停领域（_IsDisabledCounter）及全局时停期间原地定住：
        // 飞行控制器是弹幕，不会随事件update一起被跳过，需在此拦截；惯性清零，悬停相位暂停，解除后从原地重新起飞。
        if (event._IsDisabledCounter > 0 || event._IsDisabled ||
            ($gameSystem.getZzyTWFIsSetup?.() && $gameSystem.getZzyTWFTheWorlding?.() && event.IsZzyTWFTheWorld?.())) {
            // 喷火途中被控制：立即掐火；事件页此时停在喷火后的等待上，改跳到被呛到分支。
            // 受控期间事件update被跳过，分支在控制结束时才开始：口中爆炸→咳嗽→生气2→大型喷火。
            if ($gameMap.getGroupBulletListQJ(`dragonGirlFlameController${eid}`).length > 0) {
                QJ.MPMZ.tl.ex_dragonGirlFlameBullet.call(event, {eid, stop: true, interrupt: true});
                const interpreter = event._interpreter;
                const label = interpreter?._list?.findIndex(c => c.code === 118 && c.parameters[0] === extra.recoverLabel) ?? -1;
                if (label >= 0) {
                    interpreter.jumpTo(label);
                    interpreter._waitCount = 0;
                }
            }
            flight.vx = flight.vy = 0;
            flight.rush = false;
            event.cancelMove();
            return;
        }
        flight.frame++;
        // 以实际喷火控制器为准：准备动作不减速，收招后立即恢复。
        const spraying = $gameMap.getGroupBulletListQJ(`dragonGirlFlameController${eid}`).length > 0;
        // 按当前动作元/状态元判断：得意、咳嗽时停飞；大型喷火准备期间突进到玩家上方。
        const controller = event._drill_EASe_controller;
        const act = controller ? controller.drill_controllerMain_Act_getCurName() : '';
        const state = controller ? controller.drill_controllerMain_Node_getCurStateName() : '';
        const hold = extra.holdActs.includes(act) || extra.holdStates.includes(state);
        const charging = extra.rushActs.includes(act) || extra.rushStates.includes(state);
        // 喷火后退：准备动作一开始（没有动作元时以喷火控制器出现为准）启动，retreatFrame从1数到retreatFrames。
        // 后退量是叠加在跟随速度之上的独立位移，同时把落点上移同样距离，跟随控制器不会把她拉回去，也不受喷火减速影响。
        // 收招、得意/咳嗽（含被呛到），或准备动作被打断后半秒仍未喷火时撤销，落点复位后由惯性飞回原站位。
        let retreatStep = 0;
        if (extra.retreatFrames > 0) {
            const windup = extra.retreatActs.includes(act);
            const starting = !(flight.retreatFrame > 0) && (windup || spraying) && !hold;
            if (starting) {
                flight.retreatFrame = flight.retreatOffset = flight.retreatIdle = 0;
                flight.retreatSprayed = false;
            } else if (flight.retreatFrame > 0) {
                flight.retreatIdle = windup || spraying ? 0 : flight.retreatIdle + 1;
                if (hold || (flight.retreatSprayed && !spraying) || flight.retreatIdle > 30) {
                    flight.retreatFrame = flight.retreatOffset = 0;
                }
            }
            if (flight.retreatFrame > 0 || starting) {
                if (spraying) flight.retreatSprayed = true;
                if (flight.retreatFrame < extra.retreatFrames) {
                    // smoothstep 缓入缓出：中段最快（平均速度的1.5倍），起止都不顿挫。
                    const ease = frame => {
                        const t = frame / extra.retreatFrames;
                        return t * t * (3 - 2 * t);
                    };
                    flight.retreatFrame++;
                    retreatStep = extra.retreatPixels / $gameMap.tileHeight() *
                        (ease(flight.retreatFrame) - ease(flight.retreatFrame - 1));
                    // 已贴地图顶端时退不动，不越界。
                    retreatStep = Math.max(0, Math.min(retreatStep, event._realY));
                }
            }
            // 剩余后退帧数：喷火控制器据此推迟出火并延长寿命（大型喷火的准备动作只有8帧，比后退短）。
            event._dragonFlameDelay = flight.retreatFrame > 0 ? extra.retreatFrames - flight.retreatFrame : 0;
        }
        // 喷火及大型喷火准备时悬停幅度渐收到三成，靠近玩家正上方；之后再慢慢放开。
        flight.hover += ((spraying || charging ? 0.3 : 1) - flight.hover) * 0.05;
        // 每4~7秒随机换一次偏向的一侧，用约2秒缓缓滑过去。
        if (--flight.biasRemaining <= 0) {
            flight.biasRemaining = 240 + Math.randomInt(180);
            flight.biasTarget = (Math.random() * 2 - 1) * extra.sway * 0.6;
        }
        flight.bias += (flight.biasTarget - flight.bias) * 0.01;
        const sine = w => Math.sin(flight.frame * w.speed + w.phase);
        const [w1, w2, w3, w4] = flight.waves;
        const offsetX = (flight.bias + extra.sway * (0.5 * sine(w1) + 0.25 * sine(w2))) * flight.hover;
        const offsetY = extra.sway * (0.2 * sine(w3) + 0.1 * sine(w4)) * flight.hover;
        const tx = Math.max(0, Math.min($gameMap.width() - event.width(),
            $gamePlayer.centerRealX() + offsetX - event.width() / 2));
        // 落点按已退的距离上移（本帧的后退量在移动后才计入，跟随控制器看到的偏差不受后退影响）。
        const ty = Math.max(0, Math.min($gameMap.height() - event.height(),
            $gamePlayer.centerRealY() + offsetY - event.height() / 2 - extra.distance - (flight.retreatOffset || 0)));
        if (retreatStep > 0) flight.retreatOffset += retreatStep;
        // 速度以玩家当前移速为基准；积水等移速倍率按比例生效，移速被设为0时原地停住。
        const raw = Game_CharacterBase.prototype.distancePerFrame.call(event);
        const base = $gamePlayer.distancePerFrame() * (raw > 0 ? event.distancePerFrame() / raw : 0);
        if (base <= 0) {
            flight.vx = flight.vy = 0;
            event.cancelMove();
            return;
        }
        const dx = $gameMap.deltaX(tx, event._realX);
        const dy = $gameMap.deltaY(ty, event._realY);
        const distance = Math.hypot(dx, dy);
        // 突进：被甩开rushDistance格以上，或大型喷火准备期间离落点超过1.5格时触发，飞到0.75格内结束；喷火时不突进。
        if (hold || spraying || distance < 0.75) {
            flight.rush = false;
        } else if (distance > (charging ? 1.5 : extra.rushDistance)) {
            flight.rush = true;
        }
        if (hold) {
            // 得意、咳嗽：约15帧刹停后悬在原地，直到动作结束。
            flight.vx *= 0.8;
            flight.vy *= 0.8;
        } else {
            // 玩家从下方逼近到上方间隔以内时急退，速度按逼近程度向突进速度过渡。
            const gap = $gamePlayer.centerRealY() - event._realY - event.height() / 2;
            const evade = Math.max(0, Math.min((extra.distance - 0.5 - gap) / Math.max(extra.distance - 0.5, 0.5), 1));
            const maxSpeed = base * (flight.rush ? extra.rushRate : extra.chaseRate + (extra.rushRate - extra.chaseRate) * evade) *
                (spraying ? extra.sprayRate : 1);
            // 期望速度 = 玩家速度 + 约24帧消除偏差。
            let wantX = flight.pvx + dx / 24;
            let wantY = flight.pvy + dy / 24;
            const want = Math.hypot(wantX, wantY);
            if (want > maxSpeed) {
                wantX *= maxSpeed / want;
                wantY *= maxSpeed / want;
            }
            let ax = wantX - flight.vx;
            let ay = wantY - flight.vy;
            // 加速度上限使满速需reactionFrames帧，转向划出弧线；突进起步、超速刹车时提到3倍，急退时按逼近程度提高。
            const speedNow = Math.hypot(flight.vx, flight.vy);
            const accel = Math.max(maxSpeed, speedNow) / extra.reactionFrames *
                (flight.rush || speedNow > maxSpeed ? 3 : 1 + 2 * evade);
            const length = Math.hypot(ax, ay);
            if (length > accel) {
                ax *= accel / length;
                ay *= accel / length;
            }
            flight.vx += ax;
            flight.vy += ay;
        }
        if (Math.hypot(flight.vx, flight.vy) < 0.002) flight.vx = flight.vy = 0;
        // 后退位移直接叠加到本帧移动上，不写进惯性速度。
        const moveX = flight.vx;
        const moveY = flight.vy - retreatStep;
        const step = Math.hypot(moveX, moveY);
        if (step < 0.002) {
            event.cancelMove();
        } else {
            const degree = (Math.atan2(moveY, moveX) * 180 / Math.PI + 450) % 360;
            event.mover().dotMoveByDeg(new DotMoveSystem.Degree(degree), step);
        }
        return;
    }

    if ($gameMap.getGroupBulletListQJ(group).length > 0) return;
    QJ.MPMZ.tl.ex_dragonGirlCorpseCollision.call(event, {restore: true});
    event.cancelMove();
    // 从登场对话切入战斗时延续已有悬浮，避免重新起浮导致贴图突然下沉。
    if (event._Drill_ECE.playing_type !== '空中飘浮') {
        event.drill_ECE_playSustainingFloating(60 * 60 * 60 * 24 * 100, 20, 8, 120, 6);
    }
    return QJ.MPMZ.Shoot({
        groupName: [group],
        position: [['S', 0], ['S', 0]],
        img: 'null1', opacity: 0,
        moveType: ['S', 0],
        existData: [],
        moveF: [[1, 0, QJ.MPMZ.tl.ex_dragonGirlFlight, [{
            tick: true, eid, pageIndex: event._pageIndex, distance: extra.distance ?? 2,
            reactionFrames: Math.max(1, extra.reactionFrames ?? 20),
            // 喷火移速倍率：原0.5，再减半为0.25。
            chaseRate: extra.chaseRate ?? 0.75, sprayRate: extra.sprayRate ?? 0.25,
            // 喷火后退：48px（1格），20帧退完。
            retreatPixels: extra.retreatPixels ?? 48, retreatFrames: extra.retreatFrames ?? 20,
            retreatActs: extra.retreatActs ?? ['准备喷火', '准备大型喷火'],
            rushRate: extra.rushRate ?? 1.6, rushDistance: extra.rushDistance ?? 3,
            sway: extra.sway ?? 1,
            holdActs: extra.holdActs ?? ['得意'], holdStates: extra.holdStates ?? ['咳嗽'],
            rushActs: extra.rushActs ?? ['准备大型蓄力', '准备大型喷火'], rushStates: extra.rushStates ?? ['大型蓄力'],
            recoverLabel: extra.recoverLabel ?? '被呛到'
        }]]]
    });
};

// 坠机优先落在附近安全陆地；没有陆地才选择熔浆（250号区域）。
QJ.MPMZ.tl.ex_dragonGirlCrashLanding = function(extra = {}) {
    const event = $gameMap.event(this._eventId);
    const range = extra.range ?? 8;
    const minDistance = extra.minDistance ?? 3;
    const x = Math.round(event._realX), y = Math.round(event._realY);
    // 与哥哥复活跳跃使用同一筛选器：可通行、无事件，排除玩家位置。
    const condition = {...DrillUp.g_COFA_condition_list[10]};
    let candidates = $gameMap.drill_COFA_getShapePointsWithCondition(x, y, '圆形区域', range, condition);
    if (candidates.length === 0) {
        candidates = $gameMap.drill_COFA_getShapePoints(x, y, '圆形区域', range)
            .filter(p => $gameMap.isValid(p.x, p.y) && $gameMap.regionId(p.x, p.y) === 250);
    }
    const far = candidates.filter(p => Math.hypot(
        $gameMap.deltaX(p.x, event._realX), $gameMap.deltaY(p.y, event._realY)
    ) >= minDistance);
    if (far.length > 0) candidates = far;
    // 极小陆地仍优先保留；正常战斗场地使用上面的3～8格落点。
    const point = candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : {x, y};
    event._dragonCrashLanding = {x: point.x, y: point.y, lava: $gameMap.regionId(point.x, point.y) === 250};
    return event._dragonCrashLanding;
};

// 熔浆落点替代倒地：复用公共事件135的落浆动画，角色不留下实体尸体。
QJ.MPMZ.tl.ex_dragonGirlLavaCrash = function() {
    const event = $gameMap.event(this._eventId);
    const point = event._dragonCrashLanding;
    event.setOpacity(0);
    event.setThrough(true);
    QJ.MPMZ.tl.ex_waterSplash('plunge', [['Map', point.x], ['Map', point.y]], {lava: true});
    AudioManager.playSe({name: 'Water1', volume: 70, pitch: 70, pan: 0});
};

// 倒地扬尘：以身体接地处为中心，在地图上播放一次，不跟随之后的碰撞箱调整。
QJ.MPMZ.tl.ex_dragonGirlLandingDust = function() {
    const event = $gameMap.event(this._eventId);
    const sprite = SceneManager._scene._spriteset._characterSprites.find(s => s._character === event);
    if (!sprite || !sprite._frame.height) return;
    const direction = event.direction();
    const leftFacing = direction === 4 ||
        ((direction === 2 || direction === 8) && sprite._drill_EASe_lastSpriteDir === 4);
    // FallDown身体中心：右朝向x73、左朝向x27，接地边缘约y72（100×100单帧）。
    const x = sprite.x + ((leftFacing ? 27 : 73) - sprite.anchor.x * sprite._frame.width) * sprite.scale.x;
    // 在身体接地坐标基础上向下微调10px。
    const y = sprite.y + (72 - sprite.anchor.y * sprite._frame.height) * sprite.scale.y + 20;
    // TRP的tilemap目标使用格坐标，并在转换屏幕坐标时固定加24px。
    const mapX = $gameMap.displayX() + (x - 24) / $gameMap.tileWidth();
    const mapY = $gameMap.displayY() + (y - 24) / $gameMap.tileHeight();
    const id = `dragonGirlLanding_${$gameMap.mapId()}_${this._eventId}`;
    const particle = $gameScreen._particle;
    particle.particlePlay(this._eventId, id, 'tilemap', 'jump_fuss_sp', 'above', mapX, mapY);
    particle.particleUpdate([id, 'scale', '0.3', '0.3@0.45', '0.1']);
    particle.particleUpdate([id, 'rect', -24 * sprite.scale.x, -2 * sprite.scale.y, 48 * sprite.scale.x, 4 * sprite.scale.y]);
    particle.particleUpdate([id, 'startRotation', -170, -10]);
    particle.particleUpdate([id, 'speed', '220', '70@0.2', '0']);
    particle.particleUpdate([id, 'particlesPerWave', 4]);
};

// 龙娘气绝贴图的身体位于100×100画布的一侧；DotMove默认1×1格与它不重合。
// 倒地动作完成后调用一次；重新进入飞行时恢复。尺寸/位置按当前贴图缩放换算。
QJ.MPMZ.tl.ex_dragonGirlCorpseCollision = function(extra = {}) {
    const event = $gameMap.event(this._eventId);
    if (!event) return;
    const saved = event._dragonCorpseCollision;
    if (extra.restore) {
        if (!saved) return;
        event.setOffsetX(saved.offsetX);
        event.setOffsetY(saved.offsetY);
        event.setWidth(saved.width);
        event.setHeight(saved.height);
        event._boxOffsetX = saved.boxOffsetX;
        event._boxOffsetY = saved.boxOffsetY;
        event.setPosition(event._realX - saved.dx, event._realY - saved.dy);
        event.updateBoxDataQJ();
        delete event._dragonCorpseCollision;
        return;
    }
    if (saved || event.isJumping()) return;
    const sprite = SceneManager._scene._spriteset._characterSprites.find(s => s._character === event);
    if (!sprite || !sprite._frame.height) return;
    const direction = event.direction();
    const leftFacing = direction === 4 ||
        ((direction === 2 || direction === 8) && sprite._drill_EASe_lastSpriteDir === 4);
    // FallDown_切片_9：右朝向身体约x48~98，左朝向约x2~52；两者y50~75。
    // 左右各留6px、下方留15px出血位，避免玩家贴近时身体贴图相互穿入；上沿不变。
    const paddingX = 6, paddingBottom = 15;
    const left = sprite.x + ((leftFacing ? 2 : 48) - paddingX - sprite.anchor.x * sprite._frame.width) * sprite.scale.x;
    const top = sprite.y + (50 - sprite.anchor.y * sprite._frame.height) * sprite.scale.y;
    const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
    const x = $gameMap.displayX() + left / tw;
    const y = $gameMap.displayY() + top / th;
    const dx = x - event._realX, dy = y - event._realY;
    event._dragonCorpseCollision = {
        width: event._width, height: event._height,
        offsetX: event._offsetX, offsetY: event._offsetY,
        boxOffsetX: event._boxOffsetX, boxOffsetY: event._boxOffsetY, dx, dy
    };
    event.cancelMove();
    // 移动逻辑坐标才能移动DotMove碰撞箱；反向补偿显示偏移，保持尸体原地不动。
    event.setOffsetX(event.offsetX() - dx);
    event.setOffsetY(event.offsetY() - dy);
    event.setWidth((50 + paddingX * 2) * sprite.scale.x / tw);
    event.setHeight((25 + paddingBottom) * sprite.scale.y / th);
    // QJ的显示坐标不读取DotMove显示偏移，另行补偿，保持死亡气泡等特效对齐。
    event._boxOffsetX -= dx * tw;
    event._boxOffsetY -= dy * th;
    event.setPosition(x, y);
    event.updateBoxDataQJ();
};

// 四个主 BOSS 的复活日独立存放，不能与地图每日生成的 day 标记共用。
QJ.MPMZ.tl.initializeBossRespawnDays = function() {
    if ($gameSystem._bossRespawnDaysMigrated) return;
    const currentDay = $gameSystem.day();
    for (const [bossId, mapId] of [[40, 12], [46, 48], [59, 56], [80, 50]]) {
        const oldDay = $gameSelfVariables.value([mapId, 1, 'day']);
        // 旧版在觉醒或召唤时也会记时；无论是否击杀过，都保留尚未结束的冷却。
        $gameSelfVariables.setValue([1, bossId, 'respawnDay'], oldDay > currentDay ? oldDay : 0);
        $gameSelfVariables.setValue([mapId, 1, 'day'], 0);
    }
    $gameSystem._bossRespawnDaysMigrated = true;
};

QJ.MPMZ.tl.getBossRespawnDay = function(bossId) {
    QJ.MPMZ.tl.initializeBossRespawnDays();
    return $gameSelfVariables.value([1, bossId, 'respawnDay']);
};

QJ.MPMZ.tl.recordBossRespawnDay = function(bossId) {
    QJ.MPMZ.tl.initializeBossRespawnDays();
    $gameSelfVariables.setValue([1, bossId, 'respawnDay'], $gameSystem.day() + 7);
};

// 世界塔罗牌主动刷新全部 BOSS；日常物件清理不修改复活日。
QJ.MPMZ.tl.resetBossRespawnDays = function() {
    QJ.MPMZ.tl.initializeBossRespawnDays();
    // 范围是 keyBossData 名单上的全部 BOSS（无条件，含未正式实装的 124 龙娘），新 BOSS 登记进名单即可；
    // 没用复活日的 BOSS 清零也无影响。名单定义在本函数下方，调用时早已就绪。
    for (const boss of QJ.MPMZ.tl.keyBossData) {
        $gameSelfVariables.setValue([1, boss.eventId, 'respawnDay'], 0);
    }
    // 同时清除龙娘当天的掠袭血量和击退记录，下次读取时恢复初始状态。
    delete $gameSystem._dragonGirlFlybyState;
    // 世界会先清空当前地图；在湖区使用时也要允许同日重新生成漩涡前置触手。
    $gameSelfVariables.setValue([48, 1, 'day'], 0);
    $gameSelfSwitches.setValue([1, 40, 'D'], false);
    $gameSelfSwitches.setValue([1, 60, 'D'], false);
};

// summonMapId 未填写的主线 BOSS 尚未正式实装，不参与召唤地图判定。
QJ.MPMZ.tl.keyBossData = Object.freeze([
    { eventId: 8,   name: "ASABA",      mainStory: false },
    { eventId: 28,  name: "沙卡班甲鱼王", mainStory: false },
    { eventId: 29,  name: "阿萨谢尔",     mainStory: false },
    { eventId: 40,  name: "支配者",       mainStory: true, summonMapId: 12 },
    { eventId: 41,  name: "猫车",         mainStory: false },
    { eventId: 46,  name: "魔剑米斯特汀",  mainStory: true, summonMapId: 48 },
    { eventId: 59,  name: "箱庭的白兔",   mainStory: true, summonMapId: 56 },
    { eventId: 80,  name: "红兽",         mainStory: true, summonMapId: 50 },
    { eventId: 110, name: "稻草人",       mainStory: false },
    { eventId: 124, name: "龙娘",        mainStory: true },
    { eventId: 126, name: "守护石像",     mainStory: true, summonMapId: 73 }
]);

// BOSS讨伐进度
QJ.MPMZ.tl.getKeyBossDefeatProgress = function(extra = {}) {
    const checkMainStoryBoss = extra.checkMainStoryBoss === true;

    //if (Utils.isOptionValid("test")) return 7;

    return QJ.MPMZ.tl.keyBossData.filter(boss => {
        // 指定检查主线BOSS时，排除非主线BOSS
        if (checkMainStoryBoss && !boss.mainStory) {
            return false;
        }

        return $gameSelfVariables.value([
            1,
            boss.eventId,
            "KillCount"
        ]) > 0;
    }).length;
};

// 首次击败的旋转击飞。事件脚本：QJ.MPMZ.tl.MystletainnKnockback.call(this);
// distance/height/searchRadius为地图像素；duration/turns为240像素距离下的基准帧数/翻转圈数。
QJ.MPMZ.tl.MystletainnKnockback = function (extra = {}) {
    const eid = extra.eid ?? this?._eventId;
    const event = $gameMap.event(eid);
    if (!event || event._erased || !event.drill_COET_hasTag("Mistilteinn")) return;

    if (extra.recover) {
        const point = event._mistilteinnKnockbackLanding;
        if (!point) return;
        event.setPosition(
            event._realX + (point.x - event.screenBoxXQJ()) / $gameMap.tileWidth(),
            event._realY + (point.y - event.screenBoxYQJ()) / $gameMap.tileHeight()
        );
        //event.drill_EASe_stopAct();
        event.drill_EASe_setSimpleStateNode(["剑形态-待机"]);
        event.updateBoxBodyPositionQJ();
        delete event._mistilteinnKnockbackLanding;
        return;
    }

    // 沿用最终击败的技能清理，防止旧技能回调覆盖落地后的封印状态。
    QJ.MPMZ.deleteProjectile(extra.servantDeath ? "MistilteinnServantCast-" + event._mistilteinnArmorId : "Mistilteinn");
    const startX = event.screenBoxXQJ();
    const startY = event.screenBoxYQJ();
    const dx = startX - $gamePlayer.screenBoxXQJ();
    const dy = startY - $gamePlayer.screenBoxYQJ();
    const length = Math.hypot(dx, dy);
    const ux = length > 0 ? dx / length : (event.direction() === 4 ? -1 : 1);
    const uy = length > 0 ? dy / length : 0;
    const distance = Math.max(0, extra.distance ?? 240);
    const landing = QJ.MPMZ.tl.MystletainnKnockbackLanding(
        startX, startY, ux, uy, distance, Math.max(distance, extra.searchRadius ?? 960)
    );
    // 全图没有允许区域时跳过击飞，既不隐藏本体，也不让事件页等待不存在的子弹。
    if (!landing) return;
    // 换页与隐藏本体不会清空DotMove的剩余移动，击飞前主动取消。
    event.cancelMove();
    const landX = landing.x;
    const landY = landing.y;
    // 按最终落点的平面距离换算圈数，屏内选点或岸边兜底改变距离后也能保持旋转密度。
    // 取整保留原来的落地角度；turns: 0仍只做最后的姿态调整。
    const baseTurns = Math.max(0, extra.turns ?? 2);
    const travelDistance = Math.hypot(landX - startX, landY - startY);
    const turns = baseTurns > 0 ? Math.max(1, Math.round(baseTurns * travelDistance / 240)) : 0;
    // 距离翻倍时耗时约增至1.41倍，既延长演出，也保留远距离飞得更快的力度。
    // 短距离至少保留一半基准时长，避免抛物线和翻转一闪而过。
    const baseDuration = Math.max(1, extra.duration ?? 32);
    const duration = Math.max(1, Math.round(baseDuration * Math.sqrt(Math.max(0.25, travelDistance / 240))));
    const right = landX === startX ? ux >= 0 : landX > startX;
    const endAngle = right ? 165 : 195;
    const radians = endAngle * Math.PI / 180;
    const scale = extra.scale ?? (extra.servantDeath ? event._mistilteinnScale ?? 1 : 1);
    const sword = QJ.MPMZ.Shoot({
        img: "Mistilteinn_swordIdle[6,6]",
        groupName: [extra.servantDeath ? "MistilteinnServantDeath-" + eid : "MistilteinnKnockback", 'MistilteinnBodyLight'],  // *Light:给灯光插件认的标签(Shiroin_GpuLighting 分组发光表)
        eid,
        knockbackMapId: $gameMap.mapId(),
        knockbackStartX: startX,
        knockbackStartY: startY,
        knockbackLandX: landX,
        knockbackLandY: landY,
        // 绕剑柄翻转，最后让剑尖略插入地面，再交接给封印贴图。
        knockbackEndX: landX - Math.sin(radians) * 82 * scale,
        knockbackEndY: landY + Math.cos(radians) * 82 * scale,
        knockbackScale: scale,
        knockbackHeight: Math.max(0, extra.height ?? 120),
        knockbackDuration: duration,
        knockbackTurns: turns,
        knockbackSeTurn: 0,
        knockbackRight: right,
        position: [['S', event.screenBoxXShowQJ()], ['S', event.screenBoxYShowQJ()]],
        initialRotation: ['S', right ? 90 : 270],
        imgRotation: ['R', 0, true],
        anchor: [0.5, 0.9],
        scale,
        moveType: ['S', 0],
        z: 11,
        existData: [],
        moveF: [[0, 0, QJ.MPMZ.tl.MystletainnKnockbackUpdate]]
    });
    if (!sword) return;
    event.drill_EASe_stopAct();
    event.drill_EASe_setSimpleStateNode(["占位符"]);
    event.drill_ECE_stopEffect();
    if (extra.servantDeath) {
        event._Drill_ECE.scale_x = event._Drill_ECE.scale_y = scale - 1;
        event._Drill_ECE.playing_type = '王权征令';
    }
    event._groupListQJ = [];
    $gameMap.refreshUpdateBoxDataQJ();
    return sword;
};

// 只在发动时检索。区域0/5是硬条件，屏内落点优先于距离和击飞方向。
QJ.MPMZ.tl.MystletainnKnockbackLanding = function (startX, startY, ux, uy, distance, searchRadius) {
    const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
    const width = $gameMap.width(), height = $gameMap.height();
    // 对应DP_MapZoom的Spriteset偏移，不能只用Graphics.width / zoom忽略缩放中心。
    const zoom = $gameScreen.zoomScale();
    const baseScale = drowsepost.rendersize.scale;
    const left = $gameMap.displayX() * tw + Math.round($gameScreen.zoomX() * (zoom - baseScale)) / zoom;
    const top = $gameMap.displayY() * th + Math.round($gameScreen.zoomY() * (zoom - baseScale)) / zoom;
    const right = left + Graphics.width / zoom;
    const bottom = top + Graphics.height / zoom;
    const padding = 48 / zoom;
    // 剑尖是落点，封印剑身向上延伸约90像素，顶部额外留出剑身空间。
    const innerLeft = left + padding, innerRight = right - padding;
    const innerTop = top + Math.max(padding, 96), innerBottom = bottom - padding;
    let forward = distance;
    if (ux > 0) forward = Math.min(forward, (width * tw - tw / 2 - startX) / ux);
    if (ux < 0) forward = Math.min(forward, (tw / 2 - startX) / ux);
    if (uy > 0) forward = Math.min(forward, (height * th - th / 2 - startY) / uy);
    if (uy < 0) forward = Math.min(forward, (th / 2 - startY) / uy);
    forward = Math.max(0, forward);
    const preferredX = startX + ux * forward;
    const preferredY = startY + uy * forward;
    const tileX = Math.floor(preferredX / tw), tileY = Math.floor(preferredY / th);
    // 越界regionId也可能返回0，因此必须先检查地图边界。
    if (tileX >= 0 && tileX < width && tileY >= 0 && tileY < height) {
        const region = $gameMap.regionId(tileX, tileY);
        if ((region === 0 || region === 5) && preferredX >= innerLeft && preferredX <= innerRight
            && preferredY >= innerTop && preferredY <= innerBottom) return {x: preferredX, y: preferredY};
    }

    // 按优先级分层检索：屏内留白区 → 整个屏幕 → 常规搜索半径 → 全图兜底。
    const bounds = [
        [innerLeft, innerTop, innerRight, innerBottom],
        [left, top, right, bottom],
        [startX - searchRadius, startY - searchRadius, startX + searchRadius, startY + searchRadius],
        [0, 0, width * tw, height * th]
    ];
    for (let pass = 0; pass < bounds.length; pass++) {
        const [x1, y1, x2, y2] = bounds[pass];
        // 候选点取图块中心，确保它确实落在当前层的可见边界内。
        const minX = Math.max(0, Math.ceil(x1 / tw - 0.5));
        const maxX = Math.min(width - 1, Math.floor(x2 / tw - 0.5));
        const minY = Math.max(0, Math.ceil(y1 / th - 0.5));
        const maxY = Math.min(height - 1, Math.floor(y2 / th - 0.5));
        let best = null, bestScore = Infinity;
        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                const region = $gameMap.regionId(x, y);
                if (region !== 0 && region !== 5) continue;
                const px = (x + 0.5) * tw, py = (y + 0.5) * th;
                const dx = px - startX, dy = py - startY;
                const length = Math.hypot(dx, dy);
                if (pass === 2 && length > searchRadius) continue;
                const alignment = length > 0 ? (dx * ux + dy * uy) / length : 0;
                // 方向惩罚最多两格，避免为了坚持向外飞而舍弃附近的岸上落点。
                const score = Math.abs(length - distance) + Math.max(tw, th) * (1 - alignment);
                if (score < bestScore) {
                    bestScore = score;
                    best = {x: px, y: py};
                }
            }
        }
        if (best) return best;
    }
    return null;
};

QJ.MPMZ.tl.MystletainnKnockbackUpdate = function () {
    const data = this.data;
    const event = $gameMap.event(data.eid);
    if (data.knockbackMapId !== $gameMap.mapId() || !event || event._erased || !event.drill_COET_hasTag("Mistilteinn")) {
        this.setDead();
        return;
    }
    // QJ创建时先执行一次update，此时time=1；从原位置开始完整播放duration帧。
    const t = Math.min((this.time - 1) / data.knockbackDuration, 1);
    this.x = data.knockbackStartX + (data.knockbackEndX - data.knockbackStartX) * t;
    this.y = data.knockbackStartY + (data.knockbackEndY - data.knockbackStartY) * t
        - 4 * data.knockbackHeight * t * (1 - t);
    const sign = data.knockbackRight ? 1 : -1;
    const rotatedAngle = (360 * data.knockbackTurns + 75) * t;
    this.rotationImg = (data.knockbackRight ? 90 : 270) + sign * rotatedAngle;
    const completedTurns = Math.floor(rotatedAngle / 360);
    while (data.knockbackSeTurn < completedTurns) {
        data.knockbackSeTurn++;
        // 旋转SE模板：每完成一整圈播放一次；可替换音效名、音量、音调和声像。
        AudioManager.playSe({name: "Wind7", volume: 80, pitch: 100+Math.randomInt(30), pan: 0});
    }
    if (t < 1) return;

    // 落地交接前再次清空移动，避免事件继续位移而裂痕留在原地。
    event.cancelMove();
    // 第一阶段击败资源50×200，二方向每帧50×100；入地点约在(43,99)/(7,99)。
    // 中心对齐后偏移为(+18,49)/(-18,49)，补偿裁去的透明边缘。
    event.setDirection(data.knockbackRight ? 6 : 4);
    event.drill_EASe_setCenterAlign(true);
    const screenX = data.knockbackLandX - $gameMap.displayX() * $gameMap.tileWidth();
    const screenY = data.knockbackLandY - $gameMap.displayY() * $gameMap.tileHeight();
    const scale = data.knockbackScale ?? 1;
    event.setPosition(
        event._realX + (screenX - sign * 18 * scale - event.screenX()) / $gameMap.tileWidth(),
        event._realY + (screenY - 49 * scale - event.screenY()) / $gameMap.tileHeight()
    );
    event._mistilteinnKnockbackLanding = {x: data.knockbackLandX, y: data.knockbackLandY};
    event.drill_EASe_stopAct();
    event.drill_EASe_setSimpleStateNode(["第一阶段击败"]);
    event.setOpacity(255);
    event.updateBoxBodyPositionQJ();
    // 裂痕对齐剑尖的实际入地点；screenX/Y已扣除地图滚动，供QJ的S坐标使用。
    QJ.MPMZ.Shoot({
        img: "swordGraveSlot",
        position: [['S', screenX], ['S', screenY]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.5, 0.5],
        scale,
        z: "E",
        existData: [
            {t: ['Time', 360], d: [0, 120]}
        ]
    });
    // 插地SE模板：本体显形、击飞子弹消失时播放一次。
    AudioManager.playSe({name: "Sword7", volume: 90, pitch: 90, pan: 0});
    // 演出期间保持不可被攻击，二阶段事件页负责重新加入碰撞分组。
    this.setDead();
};

// 米斯特汀回旋斩击
// 技能子弹负责控制中断；事件被冻结时解释器和动作序列均不会自行刷新。
// 返回true表示本段已中止。只挂在剑身/施法阶段上，已射出的独立剑气不受影响。
QJ.MPMZ.tl.MystletainnSkillInterrupt = function (mapId, moveType) {
    if (this.dead) return true;
    const data = this.data;
    if (data.mistilteinnServant && QJ.MPMZ.tl.MistilteinnServantInterrupted.call(this)) return true;
    if (data.vortexChargeId != null) {
        const owner = $gameMap.bulletQJ(data.vortexChargeId);
        if (!owner || owner.dead || QJ.MPMZ.tl.MystletainnSkillInterrupt.call(owner,
            owner.data.vortexMapId, owner.data.vortexMoveType)) {
            this.setDead();
            return true;
        }
        return false;
    }
    const event = mapId === $gameMap.mapId() ? $gameMap.event(data.eid) : null;
    const defeated = !event || event._erased || !event.drill_COET_hasTag("Mistilteinn")
        || $gameSelfSwitches.value([mapId, data.eid, 'D']);
    const controlled = !defeated && (event._IsDisabledCounter > 0 || event._IsDisabled);
    if (!defeated && !controlled) return false;

    if (controlled) {
        // 落剑归位中断时，在当前落剑的位置显形，不能跳回冲锋停止的屏外坐标。
        const returnBody = data.vortexReturning ? $gameMap.bulletQJ(data.vortexReturnId)
            : data.mistilteinnReturnBody ? this : null;
        if (returnBody && !returnBody.dead) event.setPosition(returnBody._realX, returnBody._realY);
        else if (data.slashCasterMapId != null) {
            event.setPosition(
                event._realX + (this.x - event.screenBoxXQJ()) / $gameMap.tileWidth(),
                event._realY + (this.y - event.screenBoxYQJ()) / $gameMap.tileHeight()
            );
        }
        if (moveType != null) event._moveType = moveType;
        event.drill_EASe_stopAct();
        event.drill_EASe_setSimpleStateNode(["剑形态-待机"]);
        // 只补一次刷新，使暂停中的事件也能立即输出待机贴图；不解除控制计时。
        event._drill_EASe_controller.update();
        event._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(event);
        event.updateBoxBodyPositionQJ();
        $gameMap.refreshUpdateBoxDataQJ();
        if (event._interpreter) {
            event._interpreter._mistilteinnComboStep = 1;
            event._interpreter._waitCount = 0;
        }
    }
    if (data.slashEffectId != null) {
        const effect = $gameMap.bulletQJ(data.slashEffectId);
        if (effect && !effect.dead) effect.setDead();
    }
    this.dataRem.length = 0;
    this.setDead();
    return true;
};

// 事件脚本：QJ.MPMZ.tl.MystletainnSpinningSlash.call(this, {angle: 90});
// 坐标调用：QJ.MPMZ.tl.MystletainnSpinningSlash({posX: 300, posY: 400, angle: 90, damage: 10});
// posX/posY 使用QJ的['S']坐标（未乘地图zoom），剑柄从这里出发。
// angle：0上/90右/180下/270左，起始方向；spinFrames：剑身自转每圈帧数；duration：持续帧数；speed：中心前进速度。
// 锁定了目标时方向会慢慢转向目标，默认值和追踪手感都在 ex_spinSlashFx。
// 魔剑可受击时的分组:object 两种写法;BOSS 本体再加 BOSS 组(M³ 影子从者等认 BOSS 组的才打得到),
// 81 号装备召出的魔剑从者(_mistilteinnArmorId)不加
QJ.MPMZ.tl.MystletainnHitGroups = function (event) {
    const groups = ["object", '"object"'];
    if (event && event._mistilteinnArmorId == null) groups.push("BOSS");
    return groups;
};

QJ.MPMZ.tl.MystletainnSpinningSlash = function (extra = {}) {
    const cast = extra.servantCast ?? this?.data?.mistilteinnServant;
    const skillScale = extra.scale ?? cast?.scale ?? this?.data?.mistilteinnScale ?? 1;

    const playerCast = extra.playerCast === true || !!cast;
    const eid = cast ? cast.eid : playerCast ? null : (extra.eid ?? this?._eventId);
    const caster = eid != null ? $gameMap.event(eid) : null;
    const posX = extra.posX ?? caster?.screenBoxXShowQJ();
    const posY = extra.posY ?? caster?.screenBoxYShowQJ();
    if (posX == null || posY == null) return;
    const restoreCaster = caster && !caster._erased && caster.drill_COET_hasTag("Mistilteinn");
    const casterMapId = restoreCaster ? $gameMap.mapId() : null;
    const deathScript = restoreCaster ? `$gameSelfSwitches.value([${casterMapId}, ${eid}, 'D'])` : null;
    if (restoreCaster && ($gameSelfSwitches.value([casterMapId, eid, 'D'])
        || caster._IsDisabledCounter > 0 || caster._IsDisabled)) return;

    const angle = extra.angle ?? 0;
    const fx = QJ.MPMZ.tl.ex_spinSlashFx;
    const spinFrames = Math.max(1, Math.round(extra.spinFrames ?? fx.spinFrames));
    const damage = extra.damage ?? (playerCast ? chahuiUtil.getVarianceDamage(1) : 60);
    const attackData = playerCast
        ? {mistilteinnFriendlyDamage: true, nonPlayerDamage: true, immuneItself: cast?.eid, magicAttack: false, defPenetration: cast ? 0 : (extra.defPenetration ?? QJ.MPMZ.tl.mistilteinnPenetration), swordScar: fx.scarChance, ...(cast ? {spinFarRate: fx.farRate} : {})}
        : {nonPlayerDamage: true, magicAttack: false, immuneItself: eid, swordScar: fx.scarChance, spinFarRate: fx.farRate};
    fx.prewarm();
    const clockwise = extra.clockwise !== false;
    const effect = fx.lightAt(posX, posY, angle, clockwise, {
        mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
        groupName: [cast ? cast.group : playerCast ? "MistilteinnWeaponSkill" : "Mistilteinn"],
        scale: skillScale
    }, [...(restoreCaster ? [{t: ['S', deathScript, true]}] : []), {t: ['Time', (extra.duration ?? fx.duration) + 60], d: [0, 0]}]);
    if (!effect) return;

    const sword = QJ.MPMZ.Shoot({
        mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
        img: "Mistilteinn_swordIdle[6,6]",
        // 锐器标签 Sharp:转过的剑身砍断碰到的草丛(Shiroin_TallGrass,转得快也按顶点补判)
        groupName: [cast ? cast.group : playerCast ? "MistilteinnWeaponSkill" : "Mistilteinn", ...(cast || !playerCast ? ['MistilteinnBodyLight'] : []), 'Sharp'],
        eid,
        playerMapId: playerCast ? $gameMap.mapId() : null,
        slashAttackData: attackData,
        slashCasterMapId: casterMapId,
        slashCasterMoveType: restoreCaster ? caster._moveType : null,
        slashLastCasterSync: -4,
        slashEffectId: effect.index,
        slashTargetId: extra.targetId ?? null,
        slashSpeed: extra.speed ?? fx.speed * skillScale,
        slashDuration: extra.duration ?? fx.duration,
        slashSpinFrames: spinFrames,
        slashHitFrames: Math.max(1, Math.round(extra.spinFrames ?? fx.hitFrames)),
        slashSpinSign: clockwise ? 1 : -1,
        slashHeading: angle,
        slashElapsed: 0,
        slashLastFrame: Graphics.frameCount,
        slashTurn: -1,
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', angle],
        moveType: ['S', 0],
        // 位置和自转都在 Update 里算。
        imgRotation: ['R', 0, true],
        // 单帧 61×118，旋转轴放在约 y=106 的剑柄处。
        damage,
        anchor: [0.5, 0.9],
        scale: skillScale,
        // 判定从剑柄延伸至剑尖，独立锚点让剑身矩形也绕剑柄转动。
        collisionBox: ['R', 22, 106, 0.5, 1],
        judgeAccuracyRotation: 6,
        judgeAccuracyMove: 8,
        z: 11,
        existData: [
            ...(playerCast ? [] : [{
                t: ['P'], p: [-1, false, true],
                a: ['F', QJ.MPMZ.tl.ex_swordScarPlayerHit, [damage, 1, fx.scarChance, 1, fx.farRate]]
            }]),
            {
                t: ['G', ['"enemy"', '"object"', 'object']], p: [-1, false, true],
                a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage * 2, attackData]]
            },
            ...(restoreCaster ? [{t: ['S', deathScript, true]}] : [])
        ],
        moveF: [[0, 0, QJ.MPMZ.tl.MystletainnSpinningSlashUpdate]]
    });
    if (!sword) {
        effect.setDead();
        return;
    }
    if (restoreCaster) {
        caster.drill_EASe_setSimpleStateNode(["占位符"]);
        // 事件页的其他技能会先清空分组，回旋斩必须重新加入，隐藏期间仍可受击。
        caster._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(caster);
        caster._moveType = 0;
        $gameMap.refreshUpdateBoxDataQJ();
    }
    return sword;
};

// 仅让带有米斯特汀标签的施法本体归位；纯坐标及其他事件模板不改变本体。
QJ.MPMZ.tl.MystletainnSpinningSlashEnd = function () {
    const data = this.data;
    // 刀光自己烧尽，已经没有人带着它走了
    const light = $gameMap.bulletQJ(data.slashEffectId);
    if (light && !light.dead) QJ.MPMZ.tl.ex_spinSlashFx.release(light);
    if (data.slashCasterMapId != null && data.slashCasterMapId === $gameMap.mapId()) {
        if ($gameSelfSwitches.value([data.slashCasterMapId, data.eid, 'D'])) {
            // 死亡页接管本体，不能再移动本体、恢复碰撞或覆盖死亡演出。
            const effect = $gameMap.bulletQJ(data.slashEffectId);
            if (effect && !effect.dead) effect.setDead();
            this.setDead();
            return;
        }
        const event = $gameMap.event(data.eid);
        if (event && !event._erased && event.drill_COET_hasTag("Mistilteinn")) {
            // x/y为地图像素坐标，将事件碰撞中心对齐剑柄，包含BoxOffset的补偿。
            const x = event._realX + (this.x - event.screenBoxXQJ()) / $gameMap.tileWidth();
            const y = event._realY + (this.y - event.screenBoxYQJ()) / $gameMap.tileHeight();
            event.setPosition(x, y);
            event._moveType = data.slashCasterMoveType;
            event.drill_EASe_setAct("闪现");
            event.drill_EASe_setSimpleStateNode(["剑形态-待机"]);
            event._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(event);
            event.updateBoxBodyPositionQJ();
            $gameMap.refreshUpdateBoxDataQJ();
        }
    }
    // 无参数setDead不会执行deadF，因此在销毁之前显式恢复本体。
    this.setDead();
};

// 回旋斩：中心沿方向前进，剑柄绕中心公转，剑身绕剑柄自转。全部由代码算，时长和方向都不受动画限制。
QJ.MPMZ.tl.MystletainnSpinningSlashUpdate = function () {
    const data = this.data;
    const skillScale = data.mistilteinnScale ?? 1;
    const fx = QJ.MPMZ.tl.ex_spinSlashFx;
    if (data.playerCast && (data.playerMapId !== $gameMap.mapId() || $gameParty.leader().isDead())) {
        const effect = $gameMap.bulletQJ(data.slashEffectId);
        if (effect && !effect.dead) effect.setDead();
        this.setDead();
        return;
    }
    // 在moveF的移动/伤害之前检查，避免existData尚未执行时再推进一帧技能。
    if (data.slashCasterMapId != null && QJ.MPMZ.tl.MystletainnSkillInterrupt.call(this,
        data.slashCasterMapId, data.slashCasterMoveType)) return;
    const orbit = fx.orbit * skillScale;
    if (data.slashCenterX == null) {
        // 第一帧：让剑柄正好在施法点，中心放在它的左手边
        const h = data.slashHeading * Math.PI / 180;
        data.slashOrbitAngle = data.slashHeading;
        data.slashCenterX = this.x - orbit * Math.cos(h);
        data.slashCenterY = this.y - orbit * Math.sin(h);
    }
    // 同一游戏帧可能回调多次，失焦时也不该前进，所以每个有效帧只走一步。
    if (data.slashLastFrame !== Graphics.frameCount) {
        data.slashLastFrame = Graphics.frameCount;
        if (SceneManager.isGameActive()) {
            data.slashElapsed++;
            fx.steer(data);
        }
    }
    const elapsed = data.slashElapsed;
    if (elapsed >= data.slashDuration) {
        QJ.MPMZ.tl.MystletainnSpinningSlashEnd.call(this);
        return;
    }
    const phase = (data.slashOrbitAngle + fx.orbitSpeed * elapsed) * Math.PI / 180;
    this.x = data.slashCenterX + orbit * Math.cos(phase);
    this.y = data.slashCenterY + orbit * Math.sin(phase);
    this.rotationImg = data.initialRotation + data.slashSpinSign * 360 * elapsed / data.slashSpinFrames;
    this._needRefreshBox = true;
    const light = $gameMap.bulletQJ(data.slashEffectId);
    if (light && !light.dead && light.data.spinLight) {
        light.x = this.x;
        light.y = this.y;
        light.rotationImg = this.rotationImg;
    }
    if (data.slashLastBurst !== elapsed) {
        data.slashLastBurst = elapsed;
        fx.burst(this.inheritX(), this.inheritY(), elapsed, skillScale, data.slashSpinSign > 0);
    }

    if (data.slashCasterMapId != null && data.slashCasterMapId === $gameMap.mapId()
        && elapsed - data.slashLastCasterSync >= 4) {
        data.slashLastCasterSync = elapsed;
        const event = $gameMap.event(data.eid);
        if (event && !event._erased && event.drill_COET_hasTag("Mistilteinn")) {
            // 与正常结束时相同，以剑柄位置对齐事件碰撞中心，包含BoxOffset补偿。
            event.setPosition(
                event._realX + (this.x - event.screenBoxXQJ()) / $gameMap.tileWidth(),
                event._realY + (this.y - event.screenBoxYQJ()) / $gameMap.tileHeight()
            );
            event.updateBoxBodyPositionQJ();
        }
    }

    // 范围攻击的节奏单独算，不跟着转速变
    const turn = Math.floor(elapsed / data.slashHitFrames);
    if (turn !== data.slashTurn) {
        data.slashTurn = turn;
        for (const detail of data.existData) {
            if (detail.t && (detail.t[0] === 'P' || detail.t[0] === 'G')) detail.havePierceCharacters = {};
        }
        if (turn > 0) {
            // 每轮命中播放一次SE；在此替换音效名、音量、音调和声像。
            AudioManager.playSe({name: "Sword5", volume: 70, pitch: 100, pan: 0});
            const damage = this.data.damage;
            console.log(damage);
            const posX = this.inheritX();
            const posY = this.inheritY();
            const extra = data.slashAttackData ?? {nonPlayerDamage: true, immuneItself: data.eid, swordScar: fx.scarChance};
            QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['G',['"enemy"','"object"']],['F',(data.mistilteinnServant ? QJ.MPMZ.tl.MistilteinnServantHit : data.playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack),[damage,extra]],['C', 70 * skillScale]);
            if (!data.playerCast) {
                QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['P'],['F',QJ.MPMZ.tl.ex_swordScarPlayerHit, [damage, 1, fx.scarChance]],['C', 70 * skillScale]);
            }
        }
    }
};

// 回旋斩的动作和 PixelFX 外观，说明见插件文档 Spin slash 一节
QJ.MPMZ.tl.ex_spinSlashFx = {
    duration: 140,    // 默认持续帧数
    speed: 2,         // 中心每帧前进多少像素，玩家走路约 2.8，要甩得开
    orbit: 58,        // 剑柄绕中心公转的半径
    orbitSpeed: -5.88, // 每帧公转多少度，负数是逆时针
    scarChance: 0.2,  // 每次命中附加灼热剑痕的概率
    nearRange: 70,    // 目标离剑柄多近算贴身，和每轮范围攻击的半径一样
    farRate: 25 / 40, // 剑尖扫到时的伤害比例，贴身 40、远处 25。范围攻击都算贴身
    turnRate: 1.2,    // 追踪时方向每帧最多转多少度，越小越容易甩开
    spinFrames: 16,   // 魔剑自转一圈要几帧，调用时可用 spinFrames 覆盖
    hitFrames: 30,    // 每隔多少帧放一次范围攻击并清空命中记录。剑身离开目标再进入时还能再命中，所以转得快时贴身命中会变多
    cutEvery: 2,      // 每隔多少帧来一道斩线，一次只有一道，角度随机
    ringEvery: 7,     // 每隔多少帧来一圈冲击环，大小交替
    whirlEvery: 6,    // 每隔多少帧在原地留下一团旋涡
    ringFade: [7, 17],  // 冲击环先不透明走几帧，再淡出几帧，加起来等于特效时长
    whirlFade: [8, 19], // 旋涡同上
    scatter: 40,      // 斩线穿过的点离剑柄多远以内，太集中会糊成一团
    ringScales: [1.98, 1],
    brakeFrom: 150,   // 离目标多近开始减速，不然会冲过头
    brakeTo: 0.35,    // 贴到目标时剩下的速度比例
    scale: 1.98,      // 和 Force wave 像素大小一致，刀光外缘正好在剑尖
    cutScale: 1,      // 斩线画得比其他特效细一倍，线才够尖
    crossScale: 1,    // 交叉斩线的大小，线长约 280~370 像素，交点放射约 120 像素
    z: 3.5,           // 角色之上、树冠之下
    lightSeeds: [1, 2],
    cutSeeds: [1, 2, 3, 4],
    crossSeeds: [1, 2, 3], // 交叉斩线，只有横砍用
    sparkSeeds: [1, 2],    // 交叉斩线交点迸发的火花，另外随机左右翻转
    ready() { return !!globalThis.ShiroinPixelFX?.shoot; },
    // 这些特效是边录边播的，帧没录好时动画会停住等，透明度却不等，看起来就只是定格变淡。
    // 所以魔剑的每个技能开头都调一次，赶在第一次回旋斩之前录好；已经录好时什么也不做
    prewarm() {
        const pixelFx = globalThis.ShiroinPixelFX;
        if (!pixelFx?.prewarm) return;
        try {
            for (const seed of this.lightSeeds) pixelFx.prewarm('spin-slash', {seed});
            for (const seed of this.cutSeeds) pixelFx.prewarm('spin-cut', {seed});
            for (const seed of this.lightSeeds) pixelFx.prewarm('spin-whirl', {seed});
            pixelFx.prewarm('spin-ring', {seed: 1});
        } catch (error) {
            console.warn('[回旋斩] 预录失败', error);
        }
    },
    // 交叉斩线只有横砍用，所以只在横砍开头录，别的技能不占这份缓存
    prewarmCross() {
        const pixelFx = globalThis.ShiroinPixelFX;
        if (!pixelFx?.prewarm) return;
        try {
            for (const seed of this.crossSeeds) pixelFx.prewarm('cross-cut', {seed});
            for (const seed of this.sparkSeeds) pixelFx.prewarm('cross-sparks', {seed});
        } catch (error) {
            console.warn('[交叉斩线] 预录失败', error);
        }
    },
    // 锁定的目标。Boss 打玩家，从者打它出招时选的敌人，武器版打施放时最近的敌人；目标没了就直着飞
    targetOf(data) {
        if (!data.playerCast) return $gamePlayer;
        const id = data.mistilteinnServant ? data.mistilteinnServant.targetId : data.slashTargetId;
        const event = id ? $gameMap.event(id) : null;
        return event && !event._erased ? event : null;
    },
    // 转向目标、再往前走一帧。转向和速度都有上限，所以能甩开；靠近时减速，所以不会冲过头
    steer(data) {
        const target = this.targetOf(data);
        let speed = data.slashSpeed;
        if (target) {
            const dx = target.screenBoxXQJ() - data.slashCenterX, dy = target.screenBoxYQJ() - data.slashCenterY;
            const want = Math.atan2(dx, -dy) * 180 / Math.PI, off = ((want - data.slashHeading + 540) % 360 + 360) % 360 - 180;
            data.slashHeading += Math.max(-this.turnRate, Math.min(this.turnRate, off));
            speed *= Math.max(this.brakeTo, Math.min(1, Math.hypot(dx, dy) / this.brakeFrom));
        }
        const h = data.slashHeading * Math.PI / 180;
        data.slashCenterX += speed * Math.sin(h);
        data.slashCenterY -= speed * Math.cos(h);
    },
    // 跟着魔剑转的刀光。PixelFX 起不来时放一次旧动画，只是外观，不影响魔剑的动作
    lightAt(x, y, angle, clockwise, params, rules) {
        if (this.ready()) {
            try {
                return globalThis.ShiroinPixelFX.shoot('spin-slash', {
                    seed: this.lightSeeds[Math.randomInt(this.lightSeeds.length)], scale: this.scale, flip: !clockwise,
                    hold: true, rotate: true, removeOnEnd: true, stream: true
                }, {
                    ...params, spinLight: true,
                    position: [['S', x], ['S', y]],
                    initialRotation: ['S', angle], imgRotation: ['R', 0, true], moveType: ['S', 0],
                    z: this.z,
                    existData: [...rules]
                });
            } catch (error) {
                console.warn('[回旋斩] Spin slash 启动失败', error);
            }
        }
        const radian = angle * Math.PI / 180, scale = params.scale;
        return QJ.MPMZ.Shoot({
            ...params,
            img: ['A', 224],
            initialRotation: ['S', angle - 90],
            existData: [...rules, {t: ['AE']}],
            position: [['S', x + Math.sin(radian) * 105 * scale], ['S', y - Math.cos(radian) * 105 * scale]],
            moveType: ['S', 0],
            opacity: 0.8,
            z: "MF_BG"
        });
    },
    release(light) {
        if (light.data.spinLight) globalThis.ShiroinPixelFX?.release?.(light);
    },
    // 这一下是不是剑尖扫到的。范围攻击不是魔剑本体打的，算贴身
    isFar(bullet, target) {
        if (!bullet?.data?.slashSpinFrames) return false;
        return Math.hypot(target.screenBoxXQJ() - bullet.x, target.screenBoxYQJ() - bullet.y) > this.nearRange * (bullet.data.mistilteinnScale ?? 1);
    },
    // 能留剑痕的攻击命中时的演出，落在目标身上的斩线。
    // 两道一组换成交叉斩线：两道依次切过，交点炸开放射光，不再是两道普通斩线叠在一起；单出来的一道还是普通斩线。
    // 交点迸发的火花另放一层、和斩线同一帧开始：斩线角度随机，火花不能跟着转，否则会往旁边“落”
    hitCut(target, count = 1) {
        if (!this.ready()) return;
        const x = target.screenBoxXShowQJ(), y = target.screenBoxYShowQJ();
        for (let i = 0; i + 1 < count; i += 2) {
            this.stamp('cross-cut', x, y, this.crossSeeds[Math.randomInt(this.crossSeeds.length)], this.crossScale);
            this.stamp('cross-sparks', x, y, this.sparkSeeds[Math.randomInt(this.sparkSeeds.length)], this.crossScale, undefined, Math.random() < 0.5, 0);
        }
        if (count % 2) this.stamp('spin-cut', x, y, this.cutSeeds[Math.randomInt(this.cutSeeds.length)], this.cutScale);
    },
    // 留在原地的一次性特效，放完自己消失
    stamp(effect, x, y, seed, scale, [life, fade] = [60, 0], flip = false, angle = Math.randomInt(360)) {
        try {
            globalThis.ShiroinPixelFX.shoot(effect, {seed, scale, flip, rotate: true, removeOnEnd: true, stream: true}, {
                position: [['S', x], ['S', y]],
                initialRotation: ['S', angle], imgRotation: ['S', angle], moveType: ['S', 0],
                z: this.z,
                // 淡出要用透明度曲线。死亡淡出时子弹不再更新，特效的时钟会停住，画面定格只剩变淡
                opacity: fade ? `${life}|1~${fade}/0~999|0` : 1,
                existData: [{t: ['Time', life + fade + 10], d: [0, 0]}]
            });
        } catch (error) {
            console.warn('[回旋斩] 特效启动失败', effect, error);
        }
    },
    // 旧动画里切割、冲击环和刀光一直在冒，这里按帧数不断放。x、y 是剑柄的 ['S'] 坐标
    burst(x, y, elapsed, skillScale, clockwise) {
        if (!this.ready()) return;
        if (elapsed % this.cutEvery === 0) {
            const angle = Math.random() * Math.PI * 2, far = Math.random() * this.scatter * skillScale;
            this.stamp('spin-cut', x + Math.cos(angle) * far, y + Math.sin(angle) * far, this.cutSeeds[Math.randomInt(this.cutSeeds.length)], this.cutScale * skillScale);
        }
        if (elapsed % this.ringEvery === 0) {
            const scale = this.ringScales[(elapsed / this.ringEvery) % this.ringScales.length];
            this.stamp('spin-ring', x, y, 1, scale * skillScale, this.ringFade);
        }
        if (elapsed % this.whirlEvery === 3) {
            this.stamp('spin-whirl', x, y, this.lightSeeds[Math.randomInt(this.lightSeeds.length)], this.scale * skillScale, this.whirlFade, !clockwise);
        }
    }
};

// 米斯特汀漩涡冲锋：同一入口负责发动、逐帧推进及ScarletFork归位后的收尾。
// QJ.MPMZ.tl.MystletainnVortexCharge.call(this, {angle: 90, damage: 10});
// angle只覆盖首轮朝向；每轮蓄势开始记录玩家位置，弧线瞄准后直线冲锋。
// speed为最高速度，startSpeed为蓄势速度，acceleration为冲锋每帧加速度（地图像素/帧）。
// windupFrames为每轮蓄势帧数，chargeFrames为每轮直线冲锋帧数。
// 冲锋出屏立即重新蓄势追击；duration为整段追击时长，默认300帧，结束后接ScarletFork归位。
QJ.MPMZ.tl.MystletainnVortexCharge = function (extra = {}) {
    const cast = extra.servantCast ?? this?.data?.mistilteinnServant;
    const skillScale = extra.scale ?? cast?.scale ?? this?.data?.mistilteinnScale ?? 1;
    const playerCast = extra.playerCast === true || this?.data?.playerCast === true || !!cast;

    if (extra.update || extra.finish) {
        if (this.dead) return;
        const data = this.data;
        if (QJ.MPMZ.tl.MystletainnSkillInterrupt.call(this, data.vortexMapId, data.vortexMoveType)) return;
        const event = $gameMap.event(data.eid);
        if (extra.finish) {
            event._moveType = data.vortexMoveType;
            this.setDead();
            return;
        }
        if (data.vortexReturning) return;
        if (data.vortexLastFrame === Graphics.frameCount) return;
        data.vortexLastFrame = Graphics.frameCount;
        if (!SceneManager.isGameActive()) return;
        data.vortexElapsed++;

        if (data.vortexRoundFrame === 0) {
            // 只在每轮开始读取玩家坐标，蓄势期间瞄准的是这个固定点。
            data.vortexTargetX = this.x + (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxXShowQJ() - this.inheritX();
            data.vortexTargetY = this.y + (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxYShowQJ() - this.inheritY();
            if (cast?.resonanceAngle != null) {
                // 共鸣无敌人时，每轮朝触发时玩家的面朝方向冲锋，不瞄准自身位置。
                const angle = cast.resonanceAngle * Math.PI / 180;
                data.vortexTargetX = this.x + 600 * Math.sin(angle);
                data.vortexTargetY = this.y - 600 * Math.cos(angle);
            }
            if (data.vortexTurn === 0 && data.vortexFirstAngle != null) {
                const distance = Math.max(240, Math.hypot(data.vortexTargetX - this.x, data.vortexTargetY - this.y));
                const angle = data.vortexFirstAngle * Math.PI / 180;
                data.vortexTargetX = this.x + distance * Math.sin(angle);
                data.vortexTargetY = this.y - distance * Math.cos(angle);
            }
            data.vortexWindupStartSpeed = data.vortexCurrentSpeed;
            for (const detail of data.existData) {
                if (detail.t && (detail.t[0] === 'P' || detail.t[0] === 'G')) detail.havePierceCharacters = {};
            }
            AudioManager.playSe({name: "Sword5", volume: 60, pitch: 85, pan: 0});
        }
        const charging = data.vortexRoundFrame >= data.vortexWindupFrames;
        let heading;
        if (!charging) {
            // 前6帧平滑刹车，余下时间保持低速，并逐渐弯向本轮锁定点。
            const brake = Math.min(1, (data.vortexRoundFrame + 1) / Math.min(6, data.vortexWindupFrames));
            const ease = brake * brake * (3 - 2 * brake);
            data.vortexCurrentSpeed = data.vortexWindupStartSpeed
                + (data.vortexStartSpeed - data.vortexWindupStartSpeed) * ease;
            const remaining = data.vortexWindupFrames - data.vortexRoundFrame;
            const targetHeading = Math.atan2(data.vortexTargetX - this.x, this.y - data.vortexTargetY)
                - data.vortexSign * Math.PI / 3 * (remaining - 1) / data.vortexWindupFrames;
            const currentHeading = this.rotationImg * Math.PI / 180;
            const turn = Math.atan2(Math.sin(targetHeading - currentHeading), Math.cos(targetHeading - currentHeading));
            heading = currentHeading + turn / remaining;
            // 最后一帧蓄势已指向锁定点；保存方向，之后整段冲锋不再转弯。
            data.vortexAim = heading;
        } else {
            if (data.vortexRoundFrame === data.vortexWindupFrames) {
                AudioManager.playSe({name: "Sword5", volume: 80, pitch: 125, pan: 0});
            }
            data.vortexCurrentSpeed = Math.min(data.vortexSpeed, data.vortexCurrentSpeed + data.vortexAcceleration);
            heading = data.vortexAim;
        }
        data.vortexRoundFrame++;
        this.x += data.vortexCurrentSpeed * Math.sin(heading);
        this.y -= data.vortexCurrentSpeed * Math.cos(heading);
        // 连续累计最短转角，避免atan2跨越±180°时让QJ插值出一次整圈碰撞。
        this.rotationImg += ((heading * 180 / Math.PI - this.rotationImg) % 360 + 540) % 360 - 180;
        // 横向速度尾迹读取移动角r；手动推进坐标时需同步，才能始终垂直于冲锋方向。
        this.rotationMove = this.rotationImg;
        const speedTrail = data.trailEffect[1];
        speedTrail.alpha = data.vortexRoundFrame > data.vortexWindupFrames
            ? Math.min(0.85, speedTrail.alpha + 0.08)
            : Math.max(0, speedTrail.alpha - 0.04);
        this._needRefreshBox = true;
        event.setPosition(
            event._realX + (this.x - event.screenBoxXQJ()) / $gameMap.tileWidth(),
            event._realY + (this.y - event.screenBoxYQJ()) / $gameMap.tileHeight()
        );
        event.updateBoxBodyPositionQJ();

        if (data.vortexRoundFrame >= data.vortexWindupFrames + data.vortexChargeFrames) {
            data.vortexTurn++;
            data.vortexRoundFrame = 0;
        }

        // 以61×118贴图旋转后的外框判断整把剑出屏，包含滚屏、缩放中心与震屏。
        const zoom = $gameScreen.zoomScale();
        const baseScale = drowsepost.rendersize.scale;
        const left = (Math.round($gameScreen.zoomX() * (zoom - baseScale)) - Math.round($gameScreen.shake())) / zoom;
        const top = Math.round($gameScreen.zoomY() * (zoom - baseScale)) / zoom;
        const sin = Math.sin(heading), cos = Math.cos(heading);
        const cx = this.inheritX() + 47.2 * skillScale * sin;
        const cy = this.inheritY() - 47.2 * skillScale * cos;
        const halfWidth = (30.5 * Math.abs(cos) + 59 * Math.abs(sin)) * skillScale;
        const halfHeight = (30.5 * Math.abs(sin) + 59 * Math.abs(cos)) * skillScale;
        const outside = cx + halfWidth < left || cx - halfWidth > left + Graphics.width / zoom
            || cy + halfHeight < top || cy - halfHeight > top + Graphics.height / zoom;
        if (data.vortexElapsed >= data.vortexDuration) {
            data.vortexReturning = true;
            // QJ每帧从data.opacity刷新透明度；归位期间持续隐藏剑身，避免下一帧重新显形。
            data.opacity = QJ.MPMZ.createDEFrameQJ(0, 0);
            this.opacity = 0;
            // 保留已有轨迹供拖尾淡出，停止追击控制子弹的记录和插值判定。
            this.needRemData = false;
            this.needAccuracy = false;
            event._groupListQJ = [];
            event.hideHpBar();
            $gameMap.refreshUpdateBoxDataQJ();
            // 追击计时结束，直接接落剑段，在此时锁定玩家附近并完成归位。
            QJ.MPMZ.tl.MystletainnScarletFork.call(this, {plungingAttack: true, vortexChargeId: this.index});
        } else if (charging && outside && !data.vortexOutside) {
            // 刚出屏就结束本轮冲锋，下一帧重新锁定玩家；不再带着高速惯性冲远。
            if (data.vortexRoundFrame !== 0) data.vortexTurn++;
            data.vortexRoundFrame = 0;
            data.vortexCurrentSpeed = data.vortexStartSpeed;
        }
        // 仍在屏外时不反复重置蓄势，允许新一轮追击正常冲回画面。
        data.vortexOutside = outside;
        return;
    }

    const eid = cast?.eid ?? extra.eid ?? this?._eventId;
    const event = eid != null ? $gameMap.event(eid) : null;
    if (!event || event._erased || !event.drill_COET_hasTag("Mistilteinn")
        || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])
        || event._IsDisabledCounter > 0 || event._IsDisabled) return;
    const posX = event.screenBoxXShowQJ(), posY = event.screenBoxYShowQJ();
    const angle = extra.angle ?? QJ.calculateAngleByTwoPointAngle(
        posX, posY, (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxXShowQJ(), (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxYShowQJ());
    const sign = extra.clockwise === false ? -1 : 1;
    QJ.MPMZ.tl.ex_spinSlashFx.prewarm();
    const damage = extra.damage ?? 60;
    const speed = Math.max(1, extra.speed ?? 24);
    const startSpeed = Math.min(speed, Math.max(1, extra.startSpeed ?? 3));
    const sword = QJ.MPMZ.Shoot({
        mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
        img: "Mistilteinn_swordIdle[6,6]",
        // 锐器标签 Sharp:冲锋时转着的剑身砍断碰到的草丛(Shiroin_TallGrass)
        groupName: [cast ? cast.group : "Mistilteinn", 'MistilteinnBodyLight', 'Sharp'],
        eid,
        vortexMapId: $gameMap.mapId(),
        vortexMoveType: event._moveType,
        vortexSign: sign, vortexFirstAngle: extra.angle ?? null,
        vortexAim: angle * Math.PI / 180,
        vortexRoundFrame: 0, vortexWindupFrames: Math.max(1, Math.round(extra.windupFrames ?? 30)),
        vortexChargeFrames: Math.max(1, Math.round(extra.chargeFrames ?? 48)),
        vortexDuration: Math.max(1, Math.round(extra.duration ?? 300)), vortexOutside: false,
        vortexSpeed: speed,
        vortexStartSpeed: startSpeed, vortexCurrentSpeed: startSpeed,
        vortexAcceleration: Math.max(0, extra.acceleration ?? 0.9),
        vortexTurn: 0, vortexElapsed: 0, vortexLastFrame: Graphics.frameCount,
        vortexReturning: false,
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', angle - sign * 90],
        imgRotation: ['R', 0, true],
        moveType: ['S', 0],
        anchor: [0.5, 0.9], scale: skillScale, z: 11,
        // 取六帧横排素材第一帧的剑身中线，按历史剑身角度铺出拖尾。
        trailEffect: [{
            img: ['L', 30, 1, 0, 0.999999999],
            existTime: 0, disappearTime: 24,
            alpha: 0.55, blendMode: 1,
            imgStretchMode: 0, hOrV: true,
            aboveProjectile: false, ifProjctileWait: false
        }, {
            // 第一帧y=78的横向截面，生成有宽度的后方尾迹；QJ裁切高度用比例指定1像素。
            img: ['L', 0, 61, 78, 1 / 118],
            existTime: 0, disappearTime: 24,
            alpha: 0, blendMode: 1,
            imgStretchMode: 0, hOrV: false,
            aboveProjectile: false, ifProjctileWait: false
        }],
        collisionBox: ['R', 22, 106, 0.5, 1],
        judgeAccuracyRotation: 6,
        judgeAccuracyMove: 4,
        existData: [
            ...(playerCast ? [] : [{t: ['P'], p: [-1, false, true], c: ['S', '!this.data.vortexReturning'],
                a: ['F', QJ.MPMZ.tl.ex_swordScarPlayerHit, [damage, 1]]}]),
            {t: ['G', ['"enemy"', '"object"', 'object']], p: [-1, false, true],
                c: ['S', '!this.data.vortexReturning'],
                a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage * 2, {...(playerCast ? {mistilteinnFriendlyDamage: true} : {}), nonPlayerDamage: true, immuneItself: eid, swordScar: true}]]}
        ],
        moveF: [[0, 0, QJ.MPMZ.tl.MystletainnVortexCharge, [{update: true}]]]
    });
    if (!sword) return;
    event.drill_EASe_setSimpleStateNode(["占位符"]);
    event._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(event);
    event._moveType = 0;
    $gameMap.refreshUpdateBoxDataQJ();
    return sword;
};

// 米斯特汀散射剑气簇：原地旋转240帧，以剑柄为轴，每隔随机4～8帧沿剑尖方向发射。
// QJ.MPMZ.tl.MystletainnScatterSwordBeamCluster.call(this, {damage: 10});
// angle为起始朝向；spinFrames为每圈帧数；clockwise:false反转旋转方向。
QJ.MPMZ.tl.MystletainnScatterSwordBeamCluster = function (extra = {}) {
    const cast = extra.servantCast ?? this?.data?.mistilteinnServant;
    const skillScale = extra.scale ?? cast?.scale ?? this?.data?.mistilteinnScale ?? 1;

    if (extra.update) {
        if (this.dead) return;
        const data = this.data;
        if (data.mistilteinnServant && QJ.MPMZ.tl.MistilteinnServantInterrupted.call(this)) return;
        if (data.playerCast) {
            if (data.scatterMapId !== $gameMap.mapId() || $gameParty.leader().isDead()) {
                this.setDead();
                return;
            }
        } else if (QJ.MPMZ.tl.MystletainnSkillInterrupt.call(this, data.scatterMapId, data.scatterMoveType)) return;
        const event = data.playerCast && !data.mistilteinnServant ? null : $gameMap.event(data.eid);
        if (data.scatterLastFrame === Graphics.frameCount) return;
        data.scatterLastFrame = Graphics.frameCount;
        if (!SceneManager.isGameActive()) return;
        data.scatterElapsed++;
        if (data.scatterElapsed >= 240) {
            if (event) {
                event._moveType = data.scatterMoveType;
                event.drill_EASe_setAct("闪现");
                event.drill_EASe_setSimpleStateNode(["剑形态-待机"]);
                event.updateBoxBodyPositionQJ();
            }
            // 正常结束后已射出的剑气继续飞行，剑身拖尾由QJ自然淡出。
            this.setDead();
            return;
        }

        this.rotationImg = data.scatterAngle + data.scatterSign * 360 * data.scatterElapsed / data.scatterSpinFrames;
        this._needRefreshBox = true;
        const turn = Math.floor(data.scatterElapsed / data.scatterSpinFrames);
        if (turn > data.scatterTurn) {
            data.scatterTurn = turn;
            for (const detail of data.existData) {
                if (detail.t && (detail.t[0] === 'P' || detail.t[0] === 'G')) detail.havePierceCharacters = {};
            }
        }
        if (data.scatterElapsed < data.scatterNextShot) return;
        data.scatterNextShot = data.scatterElapsed + 4 + Math.randomInt(5);
        const angle = this.rotationImg;
        const radians = angle * Math.PI / 180;
        QJ.MPMZ.tl.MystletainnScatterSwordBeamCluster({
            beam: true, scale: skillScale, playerCast: data.playerCast, eid: data.eid, servantCast: data.mistilteinnServant,
            damage: data.scatterDamage, defPenetration: data.scatterDefPenetration,
            mdfPenetration: data.scatterMdfPenetration, tracking: data.scatterTracking,
            posX: this.inheritX() + 106 * skillScale * Math.sin(radians),
            posY: this.inheritY() - 106 * skillScale * Math.cos(radians), angle
        });
        AudioManager.playSe({name: "Sword5", volume: 60, pitch: 110, pan: 0});
        return;
    }

    const playerCast = extra.playerCast === true || !!cast;
    const eid = cast ? cast.eid : playerCast ? null : (extra.eid ?? this?._eventId);
    const damage = extra.damage ?? (playerCast ? Math.round(chahuiUtil.getVarianceDamage(1) * 0.6) : 60);
    // 灼热剑痕只有旋转的魔剑本体才有，它射出去的剑气不带。37 号武器单独打的剑气用 scarChance 指定
    const scarChance = extra.beam ? (extra.scarChance ?? 0) : QJ.MPMZ.tl.ex_scatterBeamFx.scarChance;
    const attackData = playerCast
        ? {mistilteinnFriendlyDamage: true, nonPlayerDamage: true, immuneItself: cast?.eid, magicAttack: extra.beam === true,
            defPenetration: cast ? 0 : (extra.defPenetration ?? QJ.MPMZ.tl.mistilteinnPenetration),
            mdfPenetration: cast ? 0 : (extra.mdfPenetration ?? QJ.MPMZ.tl.mistilteinnPenetration), swordScar: scarChance}
        : {nonPlayerDamage: true, magicAttack: extra.beam === true, immuneItself: eid, swordScar: scarChance};
    // 单枚剑波与散射中的剑波共用运动、寿命和伤害规则。
    if (extra.beam) {
        const fx = QJ.MPMZ.tl.ex_scatterBeamFx;
        const beam = {
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            // 独立分组，魔剑击倒时清理Mistilteinn组不会抹除已射出的剑气。
            // 锐器标签 Sharp(魔剑 Boss、从者、玩家 37 号武器打出的都带):碰到的草丛会被砍断(Shiroin_TallGrass)
            groupName: [cast ? cast.beamGroup : playerCast ? "MistilteinnWeaponBeam" : "MistilteinnScatterBeam", 'MistilteinnBeamLight',
                'Sharp'],
            position: [['S', extra.posX], ['S', extra.posY]],
            initialRotation: ['S', extra.angle],
            imgRotation: ['F'],
            moveType: ['S', '0|6~30/15~999|15'],
            scale: skillScale,
            anchor: [0.5, 0.65],
            collisionBox: ['M', 90, 65, -165, 150, 0.5, 0.35],
            reuseCollisionBody: true, // 每枚剑气保留独立月牙体，高速补点时复用。
            judgeAccuracyMove: 6
        };
        // 37 号武器带 41 号时追踪，平贴地面跟着飞行方向转，不用另改朝向
        const tracking = extra.tracking ? [[1, 0, QJ.MPMZ.tl.ex_mistilteinnBeamTracking, [fx.life, null, 15]]] : [];
        // 烧尽的那几帧已经没有判定，所以 PixelFX 版要按时间关掉，寿命和旧贴图一样长
        const hits = window => [
            ...(playerCast ? [] : [{t: ['P'], p: [-1, false, true], a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [damage, 2]], ...window}]),
            {t: ['G', ['"enemy"', '"object"', 'object']], p: [-1, false, true], ...window,
                a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage * 2, attackData]]}
        ];
        if (fx.ready()) {
            try {
                return globalThis.ShiroinPixelFX.shoot('scatter-wave', {
                    seed: fx.seeds[Math.randomInt(fx.seeds.length)], scale: fx.scale, flip: Math.randomInt(2) === 0,
                    hold: true, rotate: true, removeOnEnd: true, stream: true
                }, {
                    ...beam,
                    z: fx.z,
                    existData: [
                        {t: ['R', [255]], d: [0, 8]},
                        {t: ['Time', fx.life + fx.out + 12], d: [0, 0]},
                        ...hits({c: ['S', `this.time < ${fx.life}`]})
                    ],
                    moveF: [...tracking, [fx.life, 999999, QJ.MPMZ.tl.ex_scatterBeamEnd]]
                });
            } catch (error) {
                console.warn('[散射剑气] Scatter wave 启动失败', error);
            }
        }
        return QJ.MPMZ.Shoot({
            ...beam,
            img: "ForceWaveBeam2[7,6]",
            opacity: 0.66,
            blendMode: 0,
            z: "MF_UG",
            existData: [
                {t: ['R', [255]]},
                {t: ['Time', fx.life], d: [0, 12]},
                ...hits({})
            ],
            moveF: tracking
        });
    }
    const event = eid != null ? $gameMap.event(eid) : null;
    if (!playerCast && (!event || event._erased || !event.drill_COET_hasTag("Mistilteinn")
        || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])
        || event._IsDisabledCounter > 0 || event._IsDisabled)) return;
    const posX = extra.posX ?? event?.screenBoxXShowQJ();
    const posY = extra.posY ?? event?.screenBoxYShowQJ();
    if (posX == null || posY == null) return;
    const angle = extra.angle ?? 0;
    QJ.MPMZ.tl.ex_scatterBeamFx.prewarm();
    QJ.MPMZ.tl.ex_spinSlashFx.prewarm();
    const sword = QJ.MPMZ.Shoot({
        mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
        img: "Mistilteinn_swordIdle[6,6]",
        // 锐器标签 Sharp:转着放剑气的剑身砍断碰到的草丛(Shiroin_TallGrass)
        groupName: [cast ? cast.group : playerCast ? "MistilteinnWeaponSkill" : "Mistilteinn", ...(cast || !playerCast ? ['MistilteinnBodyLight'] : []), 'Sharp'],
        eid,
        scatterDefPenetration: attackData.defPenetration,
        scatterMdfPenetration: attackData.mdfPenetration, scatterTracking: extra.tracking,
        scatterMapId: $gameMap.mapId(), scatterMoveType: event?._moveType,
        scatterAngle: angle, scatterSign: extra.clockwise === false ? -1 : 1,
        scatterSpinFrames: Math.max(1, extra.spinFrames ?? 18),
        scatterElapsed: 0, scatterLastFrame: Graphics.frameCount, scatterTurn: 0,
        scatterNextShot: 4 + Math.randomInt(5), scatterDamage: damage,
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', angle], imgRotation: ['R', 0, true], moveType: ['S', 0],
        // 单帧61×118，旋转轴位于约y=106的剑柄；判定从剑柄延伸至剑尖。
        anchor: [0.5, 0.9], scale: skillScale, z: 11,
        collisionBox: ['R', 22, 106, 0.5, 1], judgeAccuracyRotation: 6,
        trailEffect: [{
            img: ['L', 30, 1, 0, 0.999999999],
            existTime: 0, disappearTime: 18, alpha: 0.55, blendMode: 1,
            imgStretchMode: 0, hOrV: true, aboveProjectile: false, ifProjctileWait: false
        }],
        existData: [
            ...(playerCast ? [] : [{t: ['P'], p: [-1, false, true], a: ['F', QJ.MPMZ.tl.ex_swordScarPlayerHit, [damage, 1, scarChance]]}]),
            {t: ['G', ['"enemy"', '"object"', 'object']], p: [-1, false, true],
                a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage * 2, attackData]]}
        ],
        moveF: [[0, 0, QJ.MPMZ.tl.MystletainnScatterSwordBeamCluster, [{update: true}]]]
    });
    if (!sword) return;
    if (playerCast && !cast) return sword;
    event.drill_EASe_setSimpleStateNode(["占位符"]);
    event._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(event);
    event._moveType = 0;
    event.updateBoxBodyPositionQJ();
    $gameMap.refreshUpdateBoxDataQJ();
    return sword;
};

// 散射剑气的 PixelFX 外观。判定、速度、飞行时间都和旧贴图一样，说明见插件文档 Scatter wave 一节
QJ.MPMZ.tl.ex_scatterBeamFx = {
    scale: 1.98,      // 和 Force wave 像素大小一致，月牙正好盖住判定
    life: 90,         // 飞多少帧后开始烧尽，到这里判定结束
    out: 12,          // 烧尽要几帧，和特效的 out 段一样长
    scarChance: 0.2,  // 旋转的魔剑每次命中附加灼热剑痕的概率
    z: 3.5,           // 角色之上、树冠之下。旧贴图的 MF_UG 是曝光层，放不了像素画
    seeds: [1, 2, 3],
    ready() { return !!globalThis.ShiroinPixelFX?.shoot; },
    prewarm() {
        const pixelFx = globalThis.ShiroinPixelFX;
        if (!pixelFx?.prewarm) return;
        try {
            for (const seed of this.seeds) pixelFx.prewarm('scatter-wave', {seed});
        } catch (error) {
            console.warn('[散射剑气] 预录失败', error);
        }
    }
};
QJ.MPMZ.tl.ex_scatterBeamEnd = function () {
    globalThis.ShiroinPixelFX?.release?.(this);
};

// 米斯特汀弧光斩攻击
QJ.MPMZ.tl.MystletainnMoonlightSlash = function (extra = {}) {
    const cast = extra.servantCast ?? this?.data?.mistilteinnServant;
    const skillScale = extra.scale ?? cast?.scale ?? this?.data?.mistilteinnScale ?? 1;
    const playerCast = extra.playerCast === true || this?.data?.playerCast === true || !!cast;

    const skillMapId = this.data?.mistilteinnMapId ?? this.data?.vortexMapId ?? $gameMap.mapId();
    if (this.data?.mistilteinnMapId != null
        && QJ.MPMZ.tl.MystletainnSkillInterrupt.call(this, skillMapId)) return;


    if (extra.MoonlightSlash) {
        let posX = this.inheritX();
        let posY = this.inheritY();         
        let damage = cast?.damage ?? extra.damage ?? this.data?.castDamage ?? 60;
        let scaleX = this.data.isRight ? -1 : 1;
        QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img: "Mistilteinn_MoonlightSlash[10,6]",
            // 锐器标签 Sharp:月光斩扫过的扇形里的草丛被砍断(Shiroin_TallGrass)
            groupName: [cast ? cast.group : "Mistilteinn", 'MistilteinnBodyLight', 'Sharp'],
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            scale: [scaleX * skillScale, skillScale],
            opacity: 1,
            eid: this.data.eid, mistilteinnMapId: skillMapId,
            anchor: [0.5, 0.5],
            moveType: ['S', 0],
            collisionBox: this.data.isRight ? ['S', 135, 105, 120] : ['S', 135, -45, 120],
            z: 6,
            existData: [
                {t:['Time', 59], a:['S', `const Mistilteinn = $gameMap.event(${this.data.eid});
                                            if (Mistilteinn && !$gameSelfSwitches.value([$gameMap.mapId(), ${this.data.eid}, 'D'])) {
                                                Mistilteinn.drill_EASe_setAct( "攻击后摇" );
                                                Mistilteinn.drill_EASe_setSimpleStateNode( ["剑形态-待机"] );
                                                Mistilteinn._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(Mistilteinn);
                                                Mistilteinn.updateBoxBodyPositionQJ();
                                                $gameMap.refreshUpdateBoxDataQJ();
                                            }`]},
                ...(playerCast ? [] : [{t:['P'],a:['F',QJ.MPMZ.tl.ex_swordScarPlayerHit,[damage, 1, 1, 2]], p:[-1,false,true], c:['S', "this.time > 30 && this.time < 36"]}]),
                {
                    t: ['G', ['"enemy"', '"object"', 'object']],
                    c: ['S', 'this.time > 30 && this.time < 36'], p: [-1, false, true],
                    a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage*2, {...(playerCast ? {mistilteinnFriendlyDamage: true} : {}), nonPlayerDamage: true, immuneItself: this.data.eid, swordScar: true, swordScarCuts: 2}]]
                },
            ],
            moveF: [[0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]]],
            moveJS: [
                24, 999, "AudioManager.playSe({name: '剣で斬る3', volume: 85, pitch: 120 + Math.randomInt(30), pan: 0})"
            ]
        });     
        return;
    }

    const eid = cast?.eid ?? extra.eid ?? this._eventId;
    const Mistilteinn = $gameMap.event(eid);
    if (!Mistilteinn || Mistilteinn._erased || $gameSelfSwitches.value([skillMapId, eid, 'D'])
        || Mistilteinn._IsDisabledCounter > 0 || Mistilteinn._IsDisabled) return;
    Mistilteinn.drill_EASe_setAct( "攻击前摇" );
    Mistilteinn.drill_EASe_setSimpleStateNode( ["占位符"] );
    QJ.MPMZ.tl.ex_swordScarFx.prewarm();
    QJ.MPMZ.tl.ex_spinSlashFx.prewarm();
    QJ.MPMZ.tl.ex_spinSlashFx.prewarmCross();
    let posX = (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxXShowQJ() - 20 + Math.randomInt(40);
    let posY = (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxYShowQJ() - 12 + Math.randomInt(36);
    const isRight = Mistilteinn.screenBoxXShowQJ() > posX;
    if (isRight) {
        posX += 72 * skillScale;
    } else {
        posX -= 72 * skillScale;
    } 
    QJ.MPMZ.Shoot({
        mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
        castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
        castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
        position: [['S',posX], ['S',posY]],
        groupName: [cast ? cast.group : "Mistilteinn"],
        initialRotation: ['S', 0],
        imgRotation: ['S', 0],
        eid, mistilteinnMapId: skillMapId,
        isRight,
        moveType: ['S', 0],
        moveF: [[0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]]],
        existData: [
            {t:['Time', 40], a:['F', QJ.MPMZ.tl.MystletainnMoonlightSlash, [{MoonlightSlash:true}]]}        
        ]
    }); 
};

// 灼热剑痕：被魔剑本体砍中的目标身上叠一层剑痕，像炎上一样持续灼烧。
// 横砍、回旋斩、漩涡冲锋都带，散射只有旋转的魔剑带，剑气不带。
// 敌人那边由 ex_toEnemyAttack 在确认伤害后读 attackData.swordScar，所以友军、自伤、种族免疫都不用在这里再判断。
// swordScar 是附加概率，true 等于 100%。横砍和漩涡冲锋是 100%，回旋斩和散射的魔剑各有自己的 scarChance。
// swordScarCuts 是命中时放几道斩线，默认一道，横砍两道（两道合成一个交叉斩线 cross-cut）。
// 灼烧每层各算各的伤害，但一个目标只结算一次：第一道剑痕记着所有层，每次把它们加起来跳一个数字，其余几道只负责显示。
// 显示上两层合成一道大号：2 层一大，3 层一大一小，8 层四大；前两道交叉成 X。特效说明见插件文档 Sword scar 一节。
QJ.MPMZ.tl.ex_swordScarFx = {
    time: 360,        // 每层持续多少帧
    interval: 30,     // 每隔多少帧结算一次，要和特效的循环一样长，闪光才对得上
    damageRate: 0.1,  // 每次灼烧的魔法伤害，相对这一下的伤害
    maxStacks: 8,     // 超过时最旧的一层提前消失
    angles: [-50, 46, -12, 82], // 各道剑痕的角度，最多显示这么多道
    bigRate: 1.33,    // 两层合成的大号相对小号的大小
    resizeStep: 0.05, // 大小号切换时每帧变化多少，相对最终大小
    baseArea: 660,    // 这个碰撞箱面积的目标用 baseScale，就是玩家的 ['R',22,30]
    baseScale: 0.467,
    minScale: 0.333,  // 再小笔划就糊了，角兔这种小敌人用这个大小
    tick(damage) { return damage * this.damageRate; },
    // 面积开方才是长宽的比例：碰撞箱面积变成 4 倍，剑痕长宽各变成 2 倍
    scaleOf(target) {
        const body = target._boxBodyQJ;
        const area = !body ? this.baseArea : body.type === 1 ? body.w * body.h : Math.PI * body.r * body.r;
        return Math.max(this.minScale, this.baseScale * Math.sqrt(area / this.baseArea));
    },
    prewarm() {
        const pixelFx = globalThis.ShiroinPixelFX;
        if (!pixelFx?.prewarm) return;
        try {
            for (const seed of [1, 2, 3]) pixelFx.prewarm('sword-scar', {seed});
        } catch (error) {
            console.warn('[灼热剑痕] 预录失败', error);
        }
    }
};

// 给目标加一层剑痕。target 是敌人事件或 $gamePlayer，tick 是这一层每次灼烧的伤害
QJ.MPMZ.tl.ex_swordScarAdd = function (target, tick) {
    const fx = QJ.MPMZ.tl.ex_swordScarFx, isPlayer = target === $gamePlayer;
    if (!isPlayer) {
        if (target._erased) return;
        if (target.drill_COET_hasTag("免疫异常")) return QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(target);
    }
    const id = isPlayer ? -1 : target._eventId;
    const main = QJ.MPMZ.tl.ex_swordScarBullets(id).find(bullet => bullet.data.swordScarSlot === 0);
    const layers = main?.data.swordScarLayers ?? [];
    layers.push({tick, left: Math.round(fx.time / fx.interval)});
    if (layers.length > fx.maxStacks) layers.shift();
    QJ.MPMZ.tl.ex_swordScarShow(target, id, layers);
};

// 目标身上还在显示的剑痕，正在消失的不算
QJ.MPMZ.tl.ex_swordScarBullets = function (id) {
    return $gameMap.getGroupBulletListQJ(id < 0 ? 'playerSwordScar' : 'enemySwordScar' + id)
        .map(index => $gameMap.bulletQJ(index))
        .filter(bullet => bullet && !bullet.dead && !bullet.data.swordScarEnded);
};

// 按层数摆剑痕：从第一道填起，每道最多合两层
QJ.MPMZ.tl.ex_swordScarShow = function (target, id, layers) {
    const fx = QJ.MPMZ.tl.ex_swordScarFx, shown = QJ.MPMZ.tl.ex_swordScarBullets(id), small = fx.scaleOf(target);
    fx.angles.forEach((_, slot) => {
        const merged = layers.length - slot * 2, scale = merged >= 2 ? small * fx.bigRate : small;
        const bullet = shown.find(item => item.data.swordScarSlot === slot);
        if (merged > 0 && bullet) bullet.data.swordScarScale = scale;
        else if (merged > 0) QJ.MPMZ.tl.ex_swordScarSpawn(target, id, slot, scale, layers);
        else if (bullet) QJ.MPMZ.tl.ex_swordScarEnd.call(bullet);
    });
};

// 放一道剑痕，第一道带着所有层并负责结算。它活到层数耗尽，其余几道由 ex_swordScarShow 收掉
QJ.MPMZ.tl.ex_swordScarSpawn = function (target, id, slot, scale, layers) {
    const fx = QJ.MPMZ.tl.ex_swordScarFx, isMain = slot === 0;
    // 碰撞箱中心相对脚底的偏移，减掉跳跃高度，半空中被砍也不会偏
    const x = target.screenBoxXShowQJ() - target.screenX();
    const y = target.screenBoxYShowQJ() - target.screenY() - target.jumpHeight();
    const params = {
        groupName: id < 0 ? ['playerSwordScar', 'Status', 'ijou'] : ['enemySwordScar', 'enemySwordScar' + id],
        ijouClear: 'ex_swordScarEnd',
        swordScarSlot: slot,
        swordScarScale: scale,
        swordScarShown: scale,
        swordScarLayers: isMain ? layers : null,
        position: [['S', `QJ.MPMZ.tl.ex_swordScarPos(${id},'x',${x})`], ['S', `QJ.MPMZ.tl.ex_swordScarPos(${id},'y',${y})`]],
        initialRotation: ['S', 0],
        imgRotation: ['S', fx.angles[slot]],
        moveType: ['D', true],
        collisionBox: ['C', 1],
        existData: [{t: ['Time', 999999], d: [0, 0]}],
        moveF: [
            [1, 0, QJ.MPMZ.tl.ex_swordScarResize, []],
            ...(isMain ? [[fx.interval - 1, fx.interval - 1, QJ.MPMZ.tl.ex_swordScarTick, [id]]] : [])
        ]
    };
    const pixelFx = globalThis.ShiroinPixelFX;
    try {
        if (pixelFx?.shoot) {
            pixelFx.shoot('sword-scar', {seed: 1 + slot % 3, scale, hold: true, rotate: true, removeOnEnd: true, stream: true}, params);
            return;
        }
    } catch (error) {
        console.warn('[灼热剑痕] 特效启动失败', error);
    }
    QJ.MPMZ.Shoot({...params, img: "burn[6,10,1]", blendMode: 1, scale: 0.4 * scale / fx.baseScale});
};

// 大号和小号之间走几帧过渡，合层和到期时不跳变
QJ.MPMZ.tl.ex_swordScarResize = function () {
    const data = this.data, gap = data.swordScarScale - data.swordScarShown;
    if (!gap) return;
    const step = data.swordScarScale * QJ.MPMZ.tl.ex_swordScarFx.resizeStep;
    data.swordScarShown = Math.abs(gap) <= step ? data.swordScarScale : data.swordScarShown + Math.sign(gap) * step;
    globalThis.ShiroinPixelFX?.set?.(this, {scale: data.swordScarShown});
};

// 剑痕的位置，offset 是相对脚底的偏移。screenX/Y 已含跳跃高度，飘浮、抖动这些 Drill 效果另算。
// 不能挂成角色精灵的子节点：灼烧闪色是精灵上的滤镜，会把剑痕一起染掉
QJ.MPMZ.tl.ex_swordScarPos = function (id, axis, offset) {
    const target = id < 0 ? $gamePlayer : $gameMap.event(id);
    if (!target) return 0;
    const sprite = SceneManager._scene._spriteset?.findTargetSprite(target);
    return (axis === 'x' ? target.screenX() : target.screenY()) + offset + (sprite?._Drill_ECE?.[axis] || 0);
};

// 灼烧一次：所有层的伤害合成一个数字，音效和动画也只放一次，都走炎上那一套。每层固定结算 time / interval 次
QJ.MPMZ.tl.ex_swordScarTick = function (id) {
    if (this.data.swordScarEnded) return;
    const target = id < 0 ? $gamePlayer : $gameMap.event(id);
    if (!target || target._erased) {
        QJ.MPMZ.tl.ex_swordScarBullets(id).forEach(bullet => QJ.MPMZ.tl.ex_swordScarEnd.call(bullet));
        return;
    }
    const layers = this.data.swordScarLayers, damage = layers.reduce((sum, layer) => sum + layer.tick, 0);
    this.data.swordScarLayers = layers.filter(layer => --layer.left > 0);
    QJ.MPMZ.tl.ex_burningEffect.call(this, damage, {target, magic: true});
    QJ.MPMZ.tl.ex_swordScarShow(target, id, this.data.swordScarLayers);
};

QJ.MPMZ.tl.ex_swordScarEnd = function () {
    this.data.swordScarEnded = true;
    QJ.MPMZ.tl.ex_leaveBulletGroup(this, 'ijou');
    // PixelFX 起不来时是普通贴图，没有结尾可放，直接淡出
    if (!globalThis.ShiroinPixelFX?.release?.(this)) this.setDead({t: ['Time', 0], d: [0, 10]});
};

// 能留剑痕的攻击命中了：每次都放一道斩线作为命中演出，再按 chance 决定留不留剑痕。
// 打敌人的伤害管线把这两步拆开：斩线是 ② 命中时的受击表现，留剑痕是 ⑥ 存活时的异常状态
QJ.MPMZ.tl.ex_swordScarHit = function (target, damage, chance = 1, cuts = 1) {
    QJ.MPMZ.tl.ex_swordScarHitCut(target, cuts);
    QJ.MPMZ.tl.ex_swordScarApply(target, damage, chance);
};
// 命中演出：斩线（不管剑痕有没有留下都放）
QJ.MPMZ.tl.ex_swordScarHitCut = function (target, cuts = 1) {
    QJ.MPMZ.tl.ex_spinSlashFx.hitCut(target, cuts);
};
// 按几率留剑痕（只有玩家和敌人会留）；damage 是剑痕跳伤的基础，跳伤本身再按魔法伤害减魔抗
QJ.MPMZ.tl.ex_swordScarApply = function (target, damage, chance = 1) {
    if (target !== $gamePlayer && !target._groupListQJ?.includes('"enemy"')) return;
    if (Math.random() < chance) QJ.MPMZ.tl.ex_swordScarAdd(target, QJ.MPMZ.tl.ex_swordScarFx.tick(damage));
};

// 打到玩家：只有这一下真的算了伤害才算命中，无敌时没有演出也不留剑痕
// 没写概率的规则是 100%。QJ 回调会在参数后面多传一个上下文对象，所以第三个参数不一定是概率
QJ.MPMZ.tl.ex_swordScarPlayerHit = function (damage, damageType, chance, cuts, farRate) {
    if (typeof farRate === 'number' && QJ.MPMZ.tl.ex_spinSlashFx.isFar(this, $gamePlayer)) damage = Math.round(damage * farRate);
    const actor = $gameParty.leader(), before = actor._damageableCount;
    QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, damageType);
    if (actor._damageableCount < before) QJ.MPMZ.tl.ex_swordScarHit($gamePlayer, damage, typeof chance === 'number' ? chance : 1, typeof cuts === 'number' ? cuts : 1);
};

// 裂地波的 PixelFX 外观(插件文档 Force wave 一节)。月牙是这一刀的延续：它的两条边量自 Mistilteinn_forceWave 第 5 帧的刀光，
// 子弹放在挥砍子弹的坐标上(贴图锚点就是剑尖)。scale 2.2 时和刀光等大，现在小 10%，缩放以剑尖为基准，所以还是同一道弧，落在刀光内侧。
// 破土和地痕可以单独调。
// 判定、时机、射程都和旧版逐帧一致：旧版 28 帧发射，43 帧起判定、走过 90 像素，163 帧结束。
QJ.MPMZ.tl.ex_forceWaveFx = {
    beamDamage: 128,  // 剑气的魔法伤害，命中附加灼热剑痕。真红落刃的小剑气按 ex_scarletForkFx.damageRate 折算。从者版也从这里算
    scale: 1.98,      // 月牙
    burstScale: 1.4,  // 破土
    scarScale: 1.2,   // 地痕
    scarStep: 53,     // 每走多少像素放一截地痕
    launchTick: 25,   // 挥砍第几帧发射：贴图刀光出现的那一帧(QJ 的动画帧比 time 晚 1 帧)
    hitFrom: 18,      // 月牙第几帧开始有判定，即挥砍第 43 帧
    hitUntil: 138,    // 到这一帧判定结束、开始烧尽，即挥砍第 163 帧
    noGroundRegions: [8, 250], // 水和熔浆，这些区域上没有碎石、尘土和地面裂痕
    waterRegions: [8], // 水域，这些区域上换成浪花和水面尾迹
    crackReach: 157,  // 破土的裂缝向前伸多远
    groundFade: 0.14, // 碎石和尘土每帧淡入淡出多少
    sprayFade: 0.34,  // 浪花每帧淡入淡出多少，比尘土快，窄河也来得及
    // PixelFX 同屏最多 256 个特效，满了 shoot 会抛错。剩下的名额不到这么多时不放地痕和尾迹(真红落刃、魔剑剑气的也算)，
    // 名额留给剑气本体。地痕是装饰，一道剑气要放二十来截，高攻速时最容易把名额占满
    scarRoom: 64,
    ready() { return !!globalThis.ShiroinPixelFX?.shoot; },
    hasScarRoom() { return (globalThis.ShiroinPixelFX?.room?.() ?? Infinity) > this.scarRoom; },
    // 这个地图像素坐标是实地吗
    onGround(x, y) {
        const tile = $gameMap.tileWidth();
        return !this.noGroundRegions.includes($gameMap.regionId(Math.floor(x / tile), Math.floor(y / tile)));
    },
    onWater(x, y) {
        const tile = $gameMap.tileWidth();
        return this.waterRegions.includes($gameMap.regionId(Math.floor(x / tile), Math.floor(y / tile)));
    },
    // 从 x0 到 x1 这一段是不是全部满足 test，每 24 像素查一次
    allAlong(x0, x1, y, test) {
        const step = 24 * Math.sign(x1 - x0 || 1), n = Math.ceil(Math.abs(x1 - x0) / 24);
        for (let i = 0; i < n; i++) if (!test.call(this, x0 + step * i, y)) return false;
        return test.call(this, x1, y);
    },
    groundBetween(x0, x1, y) { return this.allAlong(x0, x1, y, this.onGround); },
    waterBetween(x0, x1, y) { return this.allAlong(x0, x1, y, this.onWater); },
    // 这张地图有没有水，每张图只扫一次。没水就不预录、不发射浪花
    mapHasWater() {
        const mapId = $gameMap.mapId();
        if (this.waterMapId !== mapId) {
            this.waterMapId = mapId;
            this.waterOnMap = false;
            for (let y = 0; y < $gameMap.height() && !this.waterOnMap; y++) {
                for (let x = 0; x < $gameMap.width(); x++) {
                    if (this.waterRegions.includes($gameMap.regionId(x, y))) { this.waterOnMap = true; break; }
                }
            }
        }
        return this.waterOnMap;
    },
    prewarm() {
        const pixelFx = globalThis.ShiroinPixelFX;
        if (!pixelFx?.prewarm) return;
        try {
            pixelFx.prewarm('force-wave', {});
            pixelFx.prewarm('force-wave-ground', {});
            pixelFx.prewarm('force-wave-burst', {});
            for (const seed of [3, 4, 5]) pixelFx.prewarm('force-wave-scar', {seed});
            if (this.mapHasWater()) {
                pixelFx.prewarm('force-wave-spray', {});
                pixelFx.prewarm('force-wave-burst', {look: 'water'});
                for (const seed of [3, 4, 5]) pixelFx.prewarm('force-wave-wake', {seed});
            }
        } catch (error) {
            console.warn('[裂地波] 预录失败', error);
        }
    }
};

// 米斯特汀裂地波攻击
QJ.MPMZ.tl.MystletainnForceWave = function (extra = {}) {
    const cast = extra.servantCast ?? this?.data?.mistilteinnServant;
    const skillScale = extra.scale ?? cast?.scale ?? this?.data?.mistilteinnScale ?? 1;
    const playerCast = extra.playerCast === true || this?.data?.playerCast === true || !!cast;

    const skillMapId = this.data?.mistilteinnMapId ?? this.data?.vortexMapId ?? $gameMap.mapId();
    if (this.data?.mistilteinnMapId != null
        && QJ.MPMZ.tl.MystletainnSkillInterrupt.call(this, skillMapId)) return;


    if (extra.trailingEffect) {
        const animX = this.inheritX();
        const animY = this.inheritY();
        let scaleX = this.scaleX;    
        QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img:"ForceWaveBeam_start[4,4]",
            groupName: [cast ? cast.beamGroup : "Mistilteinn"],
            position:[['S', animX],['S', animY]],
            initialRotation: ['S', this.rotationMove],
            imgRotation:['S', 0],
            scale: [scaleX, 2 * skillScale],
            moveType:['S',0],
            opacity:'0|0.5~13/0',
            existData:[
               {t:['Time', 12]},	  
            ],
            //z: "MF_UG"
        });           

        if (this.time % 5 !== 0) return;

        const posX = this.x / 48;
        const posY = (this.y + 90) / 48;
        let name = "dust_walk" + this.time;
        let data = $gameScreen._particle.particleSet(0, name, 'tilemap', 'dust_walk', 'below', posX, posY);   
        $gameScreen._particle.reservePluginCommand(30,{},["clear",name],1);
        
        if ($gameMap.regionId(Math.floor(posX), Math.floor(posY)) === 5) {
            name = "grass_walk" + this.time;
            data = $gameScreen._particle.particleSet(0, name, 'tilemap', 'grass_walk', 'below', posX, posY);   
            $gameScreen._particle.reservePluginCommand(30,{},["clear",name],1);	   
        }        
        return;
    }

    if (extra.ForceWaveBeamEffect) {
        const animX = this.inheritX();
        const animY = this.inheritY() - 144 * skillScale;
        const scaleX = this.scaleX < 0 ? -2 : 2;
        let damage = cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage ?? QJ.MPMZ.tl.ex_forceWaveFx.beamDamage;
        QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img:"ForceWaveBeam_start[4,4]",
            // 锐器标签 Sharp(魔剑 Boss、从者、玩家 37 号武器打出的都带):贴地走过的草丛会被砍断(Shiroin_TallGrass)
            groupName: [cast ? cast.beamGroup : "Mistilteinn", 'MistilteinnWaveLight', 'Sharp'],
            position: [['S',animX], ['S',animY]],
            initialRotation: ['S', this.rotationMove],
            imgRotation: ['S', 0],
            moveType: ['S', 9],
            anchor:[0.5, 0.5], 
            scale: [scaleX * skillScale, 2 * skillScale],
            collisionBox: this.scaleX < 0 ? ['S', 25, 90, 180, 0.6, -0.1] : ['S', 25, -90, 180, 0.6, -0.1],
            z: "MF_UG", 
            existData: [ 
                {t:['Time', 120], d:[0, 30]},
                ...(playerCast ? [] : [{t:['P'],a:['F',QJ.MPMZ.tl.ex_swordScarPlayerHit,[damage, 2]], p:[-1,false,true]}]),
                {
                    t: ['G', ['"enemy"', '"object"', 'object']], p: [-1, false, true],
                    a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage*2, {...(playerCast ? {mistilteinnFriendlyDamage: true} : {}), nonPlayerDamage: true, magicAttack: true, immuneItself: cast?.eid, swordScar: true}]]
                },                
            ],
            moveF: [
                [1, 1, QJ.MPMZ.tl.MystletainnForceWave, [{trailingEffect:true}]]
            ]
        });           	          
        return;
    }

    // 地痕：月牙一路放下去，留在原地慢慢冷却
    if (extra.forceWaveTrail) {
        const fx = QJ.MPMZ.tl.ex_forceWaveFx, data = this.data, x = this.inheritX(), dir = data.forceWaveDir;
        if (this.time >= fx.hitUntil || Math.abs(x - data.forceWaveScarX) < fx.scarStep * skillScale) return;
        data.forceWaveScarX = x;
        data.forceWaveScars = (data.forceWaveScars || 0) + 1;
        // 一截地痕或尾迹要整段都在同一种地面上，否则半截会伸到不该去的地方，岸边什么都不放
        const tileX = this.x + 6 * skillScale * dir, half = fx.scarStep / 2 * fx.scarScale / 1.2 * skillScale;
        const effect = fx.groundBetween(tileX - half, tileX + half, this.y) ? 'force-wave-scar'
            : fx.waterBetween(tileX - 16 * skillScale, tileX + 16 * skillScale, this.y) ? 'force-wave-wake' : null;
        if (!effect || !fx.hasScarRoom()) return;
        try {
            globalThis.ShiroinPixelFX.shoot(effect, {
                seed: 3 + data.forceWaveScars % 3, scale: fx.scarScale * skillScale, flip: data.forceWaveScars % 2 === 0, removeOnEnd: true
            }, {
                position: [['S', x + 6 * skillScale * dir], ['S', this.inheritY() + 1]],
                initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0], z: 'E',
                existData: [{t: ['Time', 140], d: [0, 0]}]
            });
        } catch (error) {
            console.warn('[裂地波] 地痕失败', error);
        }
        return;
    }

    // 碎石尘土和浪花：脚下不对就淡出。前后都查，上岸时等身后也离开水面才出现，不然碎石会甩到水上
    if (extra.forceWaveGround || extra.forceWaveWater) {
        const fx = QJ.MPMZ.tl.ex_forceWaveFx, data = this.data, dir = data.forceWaveDir;
        // 浪花只看月牙入水的那一点：水花本来就会甩出去，宁可早出现
        const shown = (extra.forceWaveWater ? fx.onWater(this.x + 13 * skillScale * dir, this.y)
            : fx.groundBetween(this.x - 64 * skillScale * dir, this.x + 24 * skillScale * dir, this.y)) ? 1 : 0;
        const alpha = data.forceWaveGroundAlpha ?? shown, step = extra.forceWaveWater ? fx.sprayFade : fx.groundFade;
        data.forceWaveGroundAlpha = shown > alpha ? Math.min(shown, alpha + step) : Math.max(shown, alpha - step);
        this.opacity = data.forceWaveGroundAlpha;
        return;
    }

    // 判定到点，月牙烧尽，放完连子弹一起移除
    if (extra.forceWaveRelease) {
        globalThis.ShiroinPixelFX?.release?.(this);
        return;
    }

    if (extra.ForceWaveBeam) {
        const fx = QJ.MPMZ.tl.ex_forceWaveFx;
        if (fx.ready()) {
            const dir = this.scaleX < 0 ? -1 : 1, x = this.inheritX(), y = this.inheritY() + 2 * skillScale;
            const damage = cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage ?? QJ.MPMZ.tl.ex_forceWaveFx.beamDamage;
            const hitWindow = ['S', `this.time > ${fx.hitFrom} && this.time < ${fx.hitUntil}`];
            try {
                const pixelFx = globalThis.ShiroinPixelFX, moveType = '2|0~10/9~126/9~14/2~999|2';
                // 落在水上是水墙和水花；落在熔浆上只有火；落在岸上但裂缝会伸到水里，就只去掉裂缝
                const look = fx.onWater(this.x, this.y) ? 'water' : !fx.onGround(this.x, this.y) ? 'bare'
                    : fx.groundBetween(this.x, this.x + fx.crackReach * skillScale * dir, this.y) ? null : 'nocrack';
                pixelFx.shoot('force-wave-burst', {scale: fx.burstScale * skillScale, flip: dir < 0, look, removeOnEnd: true, stream: true, ySort: true}, {
                    position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
                    z: 3, existData: [{t: ['Time', 80], d: [0, 0]}]
                });
                // 碎石和尘土单独一颗子弹，和月牙走同一条路，脚下不是实地时淡出。先发射，压在月牙下面
                pixelFx.shoot('force-wave-ground', {scale: fx.scale * skillScale, flip: dir < 0, hold: true, removeOnEnd: true, stream: true, ySort: true}, {
                    mistilteinnScale: skillScale, forceWaveDir: dir,
                    position: [['S', x], ['S', y]], initialRotation: ['S', dir < 0 ? 270 : 90], imgRotation: ['S', 0],
                    moveType: ['S', moveType], z: 3, existData: [{t: ['Time', 170], d: [0, 0]}],
                    moveF: [
                        [0, 0, QJ.MPMZ.tl.MystletainnForceWave, [{forceWaveGround: true}]],
                        [fx.hitUntil, 999999, QJ.MPMZ.tl.MystletainnForceWave, [{forceWaveRelease: true}]]
                    ]
                });
                const wave = pixelFx.shoot('force-wave', {scale: fx.scale * skillScale, flip: dir < 0, hold: true, removeOnEnd: true, stream: true, ySort: true}, {
                    mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
                    castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
                    castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
                    forceWaveDir: dir, forceWaveScarX: x,
                    // 锐器标签 Sharp(魔剑 Boss、从者、玩家 37 号武器打出的都带):贴地走过的草丛会被砍断(Shiroin_TallGrass)
                    groupName: [cast ? cast.beamGroup : "Mistilteinn", 'MistilteinnWaveLight', 'Sharp'],
                    position: [['S', x], ['S', y]],
                    initialRotation: ['S', dir < 0 ? 270 : 90],
                    imgRotation: ['S', 0],
                    moveType: ['S', moveType],
                    // 和旧版同一块区域：地面线上方约 100 高的前向半圆。子弹现在在地面线上，所以用 anchorY 把它抬回去
                    collisionBox: ['S', 50 * skillScale, -90 * dir, 180, dir < 0 ? 0.4 : 0.6, 1.01],
                    z: 3,
                    existData: [
                        {t: ['Time', 170], d: [0, 0]},
                        ...(playerCast ? [] : [{t: ['P'], a: ['F', QJ.MPMZ.tl.ex_swordScarPlayerHit, [damage, 2]], p: [-1, false, true], c: hitWindow}]),
                        {
                            t: ['G', ['"enemy"', '"object"', 'object']], p: [-1, false, true], c: hitWindow.slice(),
                            a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage*2, {...(playerCast ? {mistilteinnFriendlyDamage: true} : {}), nonPlayerDamage: true, magicAttack: true, immuneItself: cast?.eid, swordScar: true}]]
                        }
                    ],
                    moveF: [
                        [6, 2, QJ.MPMZ.tl.MystletainnForceWave, [{forceWaveTrail: true}]],
                        [fx.hitUntil, 999999, QJ.MPMZ.tl.MystletainnForceWave, [{forceWaveRelease: true}]]
                    ]
                });
                // 浪花压在月牙上面，所以后发射；没水的地图不发
                if (wave && fx.mapHasWater()) {
                    pixelFx.shoot('force-wave-spray', {scale: fx.scale * skillScale, flip: dir < 0, hold: true, removeOnEnd: true, stream: true, ySort: true}, {
                        mistilteinnScale: skillScale, forceWaveDir: dir,
                        position: [['S', x], ['S', y]], initialRotation: ['S', dir < 0 ? 270 : 90], imgRotation: ['S', 0],
                        moveType: ['S', moveType], z: 3, existData: [{t: ['Time', 170], d: [0, 0]}],
                        moveF: [
                            [0, 0, QJ.MPMZ.tl.MystletainnForceWave, [{forceWaveWater: true}]],
                            [fx.hitUntil, 999999, QJ.MPMZ.tl.MystletainnForceWave, [{forceWaveRelease: true}]]
                        ]
                    });
                }
                if (wave) {
                    AudioManager.playSe({name: "Fire1", volume: 70, pitch: 120 + Math.randomInt(30), pan: 0});
                    return;
                }
            } catch (error) {
                console.warn('[裂地波] Force wave 启动失败，退回旧贴图', error);
            }
        }
        const animX = this.inheritX();
        const animY = this.inheritY() + 35 * skillScale;
        let Rotation = this.scaleX < 0 ? 270 : 90;
        let scaleX = this.scaleX < 0 ? -2 : 2;
        QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img:"ForceWaveBeam_start[4,4]",
            groupName: [cast ? cast.beamGroup : "Mistilteinn"],
            position: [['S',animX], ['S',animY]],
            initialRotation: ['S', Rotation],
            imgRotation: ['S', 0],
            moveType: ['S', '0|0~10/9~99|9'],
            anchor:[0.5, 1], 
            scale: [scaleX * skillScale, 2 * skillScale],
            z: "MF_UG", 
            existData: [ 
                {t:['Time', 15], a:['F', QJ.MPMZ.tl.MystletainnForceWave, [{ForceWaveBeamEffect:true}]]}
            ]
        });           	   
        AudioManager.playSe({name: "Fire1", volume: 70, pitch: 120 + Math.randomInt(30), pan: 0});	         
        return;
    }

    if (extra.terrainDamageEffect) {
        const animX = this.inheritX();
        const animY = this.inheritY() + 4 * skillScale;
        QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img:"swordGraveSlot",
            position: [['S',animX], ['S',animY]],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            moveType: ['S', 0],
            anchor:[0.5,0.5], 
            scale: [this.scaleX, skillScale],
            z:"E", 
            existData: [ 
                {t:['Time', 360], d:[0,120]}
            ]
        });           	   
        AudioManager.playSe({name: "Earth1", volume: 70, pitch: 120 + Math.randomInt(30), pan: 0});	         
        return;
    }

    if (extra.forceWaveAction) {
        let posX = this.inheritX();
        let posY = this.inheritY();         
        let damage = cast?.damage ?? extra.damage ?? this.data?.castDamage ?? 60;
        let scaleX = this.data.isRight ? -1 : 1;
        QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img: "Mistilteinn_forceWave[10,6]",
            groupName: [cast ? cast.group : "Mistilteinn", 'MistilteinnBodyLight'],
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            scale: [scaleX * skillScale, skillScale],
            opacity: 1,
            eid: this.data.eid, mistilteinnMapId: skillMapId,
            anchor: [0.8, 0.8],
            moveType: ['S', 0],
            collisionBox:['R', 40, 20],
            z: 6,
            existData: [
                {t:['Time', 59], a:['S', `const Mistilteinn = $gameMap.event(${this.data.eid});
                                            if (Mistilteinn && !$gameSelfSwitches.value([$gameMap.mapId(), ${this.data.eid}, 'D'])) {
                                                Mistilteinn.drill_EASe_setAct( "攻击后摇" );
                                                Mistilteinn.drill_EASe_setSimpleStateNode( ["剑形态-待机"] );
                                                Mistilteinn._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(Mistilteinn);
                                                Mistilteinn.updateBoxBodyPositionQJ();
                                                $gameMap.refreshUpdateBoxDataQJ();
                                            }`]},
                ...(playerCast ? [] : [{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage, 1]], p:[-1,false,true], c:['S', "this.time > 30 && this.time < 36"]}]),
                {
                    t: ['G', ['"enemy"', '"object"', 'object']],
                    c: ['S', 'this.time > 30 && this.time < 36'], p: [-1, false, true],
                    a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage*2, {...(playerCast ? {mistilteinnFriendlyDamage: true} : {}), nonPlayerDamage: true, immuneItself: this.data.eid}]]
                },
            ],
            moveF: [
                [0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]],
                [QJ.MPMZ.tl.ex_forceWaveFx.ready() ? QJ.MPMZ.tl.ex_forceWaveFx.launchTick : 28, 999, QJ.MPMZ.tl.MystletainnForceWave, [{ForceWaveBeam: true}]],
                [32, 999, QJ.MPMZ.tl.MystletainnForceWave, [{terrainDamageEffect: true}]]
            ]
        });     
        return;
    }

    const eid = cast?.eid ?? extra.eid ?? this._eventId;
    const Mistilteinn = $gameMap.event(eid);
    if (!Mistilteinn || Mistilteinn._erased || $gameSelfSwitches.value([skillMapId, eid, 'D'])
        || Mistilteinn._IsDisabledCounter > 0 || Mistilteinn._IsDisabled) return;
    Mistilteinn.drill_EASe_setAct( "攻击前摇" );
    Mistilteinn.drill_EASe_setSimpleStateNode( ["占位符"] );
    QJ.MPMZ.tl.ex_forceWaveFx.prewarm();
    QJ.MPMZ.tl.ex_spinSlashFx.prewarm();
    let posX = (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxXShowQJ();
    let posY = (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxYShowQJ() - 12 + Math.randomInt(50);
    const isRight = Mistilteinn.screenBoxXShowQJ() > posX;
    if (isRight) {
        posX += 120 * skillScale;
    } else {
        posX -= 120 * skillScale;
    }
    QJ.MPMZ.Shoot({
        mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
        castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
        castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
        groupName: [cast ? cast.group : "Mistilteinn"],
        position: [['S',posX], ['S',posY]],
        initialRotation: ['S', 0],
        imgRotation: ['S', 0],
        eid, mistilteinnMapId: skillMapId,
        isRight,
        moveType: ['S', 0],
        moveF: [[0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]]],
        existData: [
            {t:['Time', 40], a:['F', QJ.MPMZ.tl.MystletainnForceWave, [{forceWaveAction:true}]]}        
        ]
    }); 
};

// 真红落刃落地时的放射裂缝和小剑气(插件文档 Fork wave 一节)。漩涡冲锋也走落剑流程，但不触发这些。
// 剑气画成朝右的侧视，靠 PixelFX 的 heading 按方向立在地上，所以任意角度共用一份录制。
QJ.MPMZ.tl.ex_scarletForkFx = {
    minWaves: 5,      // 每次放几道
    maxWaves: 9,
    spread: 0.35,     // 各道方向的随机幅度，1 时可能挤到相邻一道的位置，0 时均匀分布
    scale: 1.98,      // 和 Force wave 像素大小一致，刀身的尺寸在特效里
    crackScale: 0.99, // 裂缝，宽约 85。按地图像素大小画的，内壁才有地方画
    scarScale: 0.8,   // 剑气沿路留下的地痕
    wakeScale: 0.7,   // 水面上换成尾迹
    scarStep: 35,     // 每走多少像素放一截，等于地痕的长度，首尾相连
    scarRate: 2,      // 地痕和尾迹的播放倍速，放完就回收，同时存在的特效更少
    speed: 8.67,      // Force wave 是 9
    life: 72,         // 飞多少帧后烧尽
    maxDelay: 6,      // 各道起步最多错开几帧
    hitFrom: 14,      // 第几帧开始有判定，起点在玩家脚下，这样不会和落剑本身叠在一起
    hitWidth: 40,     // 判定矩形的宽，这是横着走时的值，方向一转会和画面一起变窄
    hitHeight: 50,    // 判定矩形的高，从地面算起。剑气高约 100，上半截只是演出
    damageRate: 48 / 128, // 相对裂地波的伤害，小剑气 48
    crackHold: 300,   // 裂缝留多少帧
    stopRegions: [255], // 碰到这些区域就消失
    ready() { return !!globalThis.ShiroinPixelFX?.shoot; },
    prewarm() {
        const pixelFx = globalThis.ShiroinPixelFX, wave = QJ.MPMZ.tl.ex_forceWaveFx;
        if (!pixelFx?.prewarm) return;
        try {
            pixelFx.prewarm('fork-wave', {});
            pixelFx.prewarm('fork-crack', {});
            for (const seed of [3, 4, 5]) pixelFx.prewarm('force-wave-scar', {seed});
            if (wave.mapHasWater()) for (const seed of [3, 4, 5]) pixelFx.prewarm('force-wave-wake', {seed});
        } catch (error) {
            console.warn('[真红落刃] 预录失败', error);
        }
    },
    // 贴地走的一道剑气，返回子弹。放不出来(比如 PixelFX 同屏特效满了)时返回 null，不抛错：
    // 这里在子弹的 moveF 里跑，抛出去会一路冒到 Scene_Map.update，游戏停在报错画面
    wave(o) {
        try {
            return this.shootWave(o);
        } catch (error) {
            console.warn('[真红落刃] 剑气失败', error);
            return null;
        }
    },
    // 贴地走的一道剑气，朝任意方向。真红落刃的小剑气用默认值，玩家武器的剑气通过 o 换效果、大小和判定
    shootWave(o) {
        const pixelFx = globalThis.ShiroinPixelFX, {heading, x, y, mapX, mapY, cast, playerCast, skillScale, damage} = o;
        const trail = o.trail ?? this, speed = o.speed ?? this.speed, life = o.life ?? this.life, hitFrom = o.hitFrom ?? this.hitFrom, delay = o.delay ?? 0;
        const hitWindow = () => ['S', `this.time > ${hitFrom} && this.time < ${life}`], hitWidth = (o.hitWidth ?? this.hitWidth) * skillScale;
        return pixelFx.shoot(o.effect ?? 'fork-wave', {scale: (o.scale ?? this.scale) * skillScale, heading, hold: true, removeOnEnd: true, stream: true, ySort: true}, {
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: o.castDamage, castBeamDamage: o.castBeamDamage,
            forkHeading: heading, forkScarX: mapX, forkScarY: mapY, forkTrail: o.trail,
            // 锐器标签 Sharp(魔剑 Boss、从者、玩家 37 号武器打出的都带):贴地走过的草丛会被砍断(Shiroin_TallGrass)
            groupName: [cast ? cast.beamGroup : o.group ?? "Mistilteinn", (o.effect ?? 'fork-wave') === 'force-wave' ? 'MistilteinnWaveLight' : 'MistilteinnBeamLight',
                'Sharp'],
            position: [['S', x], ['S', y]],
            initialRotation: ['S', heading + 90],
            imgRotation: ['S', 0],
            moveType: ['S', `${delay}|0~8/${speed}~999|${speed}`],
            // 底边贴着地面线往上长，只有刀身下半截有判定。宽度和画面用同一个压缩，朝镜头走时不会比细长的刀身宽出一截
            collisionBox: ['R', hitWidth * Math.abs(pixelFx.groundBasis(heading, 0.6)[0]), (o.hitHeight ?? this.hitHeight) * skillScale, 0.5, 1],
            z: 3,
            existData: [
                // 撞墙只看脚下这一点，矩形很高，不然贴着墙根平行飞也会被上方的墙吃掉
                {t: ['R', this.stopRegions], cb: ['C', 4], d: [0, 10]},
                {t: ['Time', life + 16], d: [0, 0]},
                ...(playerCast ? [] : [{t: ['P'], a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [damage, 2]], p: [-1, false, true], c: hitWindow()}]),
                {
                    t: ['G', ['"enemy"', '"object"', 'object']], p: [-1, false, true], c: hitWindow(),
                    a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage * 2, {...(playerCast ? {mistilteinnFriendlyDamage: true} : {}), nonPlayerDamage: true, magicAttack: true, immuneItself: cast?.eid, ...o.attack}]]
                }
            ],
            moveF: [
                ...(o.tracking ? [[1, 0, QJ.MPMZ.tl.ex_mistilteinnBeamTracking, [life, hitWidth, speed]]] : []),
                [3, 0, QJ.MPMZ.tl.MystletainnScarletFork, [{forkWaveTrail: true}]],
                [life, 999999, QJ.MPMZ.tl.MystletainnScarletFork, [{forkWaveRelease: true}]]
            ]
        });
    },
    // 随机几道、各朝哪：把一圈分成等份，每份里随机一个方向，这样是“向四周”，不会挤成一团
    headings() {
        const n = this.minWaves + Math.randomInt(this.maxWaves - this.minWaves + 1), base = Math.random() * 360, step = 360 / n;
        return Array.from({length: n}, (_, i) => (base + step * (i + (Math.random() - 0.5) * this.spread)) % 360);
    },
    // 落点周围一圈是不是都是实地，不是的话裂缝只留中间一小块，不然会伸到水里
    groundAround(x, y) {
        const wave = QJ.MPMZ.tl.ex_forceWaveFx;
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            if (!wave.onGround(x + Math.cos(a) * 45, y + Math.sin(a) * 27)) return false;
        }
        return true;
    }
};

// 37 号武器唤醒时打出的剑气，每次按权重随机一种。回旋斩的旋转魔剑另算，不走这里
QJ.MPMZ.tl.ex_mistilteinnBeamFx = {
    weights: [['force', 2], ['fork', 4], ['scatter', 4]], // 裂地波剑气、真红落刃小剑气、散射剑气
    scarChance: 1,    // 三种剑气命中时附加灼热剑痕的概率
    // 相对 3 号伤害的倍率。比例按 Boss 版的 128:48:60，加权平均仍是原来的 0.6，所以直接伤害不变
    rates: {force: 1.12, fork: 0.42, scatter: 0.52, plain: 0.6},
    // 裂地波的月牙比 Boss 版小一些，一次普通攻击放不下那么大一道
    force: {effect: 'force-wave', scale: 1.4, hitWidth: 62, hitHeight: 77, speed: 9, life: 90,
        trail: {life: 90, scarStep: 37, scarScale: 0.85, wakeScale: 0.7, scarRate: 2}},
    fork: {speed: 8.67},
    // 41 号敌性追踪：和其他武器的 ex_projectileTrackingEffect 一样只补"差一点就打中"(ex_trackingTarget)：
    // 前方的敌人照直飞会以不超过 tolerance(熟练度每级 +toleranceStep)擦过、按转弯半径 radius 拐得过去才追，range 内就开始慢慢拐。
    // 每帧最多转 2·asin(巡航速度/2R) 度，快的散射剑气每帧转得多一点，弧一样大。熟练度加容错和命中几次后不再追。
    // 速度不变，继续走剑气自己的加速曲线；也不染色，红黑剑气染上追踪的紫色不好看。every 是隔几帧看一次，
    // pass 是还能再追时，每次命中后先直线穿过去几帧
    tracking: {range: 360, tolerance: 120, toleranceStep: 20, radius: 160, every: 5, pass: 12},
    ready() { return QJ.MPMZ.tl.ex_scarletForkFx.ready(); },
    prewarm() {
        QJ.MPMZ.tl.ex_forceWaveFx.prewarm();
        QJ.MPMZ.tl.ex_scarletForkFx.prewarm();
    },
    // PixelFX 起不来、或同屏特效满了(上限 256，满了 shoot 会抛错)时那两种放不出来，只剩旧贴图的散射剑气，也按原来的倍率
    pick() {
        if (!this.ready() || !((globalThis.ShiroinPixelFX?.room?.() ?? Infinity) > 0)) return 'plain';
        const total = this.weights.reduce((sum, [, weight]) => sum + weight, 0);
        let roll = Math.random() * total;
        for (const [kind, weight] of this.weights) if ((roll -= weight) < 0) return kind;
        return this.weights[0][0];
    },
    // 放一道裂地波或小剑气。o 是武器剑气的 posX、posY、angle、damage、mdfPenetration、tracking
    shoot(kind, o) {
        const tile = $gameMap.tileWidth(), heading = o.angle - 90;
        return QJ.MPMZ.tl.ex_scarletForkFx.wave({
            ...this[kind], heading, x: o.posX, y: o.posY,
            mapX: o.posX + $gameMap.displayX() * tile, mapY: o.posY + $gameMap.displayY() * tile,
            playerCast: true, skillScale: 1, damage: o.damage, hitFrom: 0, group: "MistilteinnWeaponBeam", tracking: o.tracking,
            attack: {mdfPenetration: o.mdfPenetration, swordScar: this.scarChance}
        });
    }
};

// 37 号武器剑气的 41 号追踪，每帧跑。前方有差一点就打中的敌人时换成 TG 只追它(ex_trackingTarget 挑的那个)，没有了就沿当前方向直飞，判定结束(life)后不再拐。
// 命中次数的规则和 ex_projectileTrackingEffect 一样：命中敌人达到熟练度次(至少 1 次)就不再追；没达到时每次命中先直线穿过去 pass 帧再追，
// 否则 QJ 的 TG 会把它贴在敌人中心不动。次数由 ex_toEnemyAttack 记，这里每帧只比一个数。
// TG 和 S 共用剑气原来的速度曲线对象，切来切去加速不会从头来。
// hitWidth 只有立着切地的剑气(裂地波、小剑气)才传：画面朝向是发射时给 PixelFX 的 heading，拐弯时要跟着改，判定宽度也按新朝向压缩。
// 散射剑气平贴地面，只转角度。QJ 会在参数后面多传这条 moveF 本身，所以没传 hitWidth 时它是个数组，要判 typeof。
// speed：剑气的巡航速度，用来按转弯半径算每帧转多少
QJ.MPMZ.tl.ex_mistilteinnBeamTracking = function (life, hitWidth, speed) {
    const data = this.data, move = data.moveType, fx = QJ.MPMZ.tl.ex_mistilteinnBeamFx.tracking;
    const tracking = move[0] === 'TG', hits = this._enemyHits || 0;
    if (hits > (this._trackingSeenHits || 0)) {
        this._trackingSeenHits = hits;
        this._trackingResume = this.time + fx.pass;
        this._trackingDone = hits >= Math.max(1, $gameParty.leader().skillMasteryLevel(41));
    }
    if (this._trackingDone || this.time >= life || this.time < (this._trackingResume || 0)) {
        if (tracking) data.moveType = ['S', move[2], {speed: 0, oldSpeed: 0, moveX: 0, moveY: 0, rotation: NaN}];
    } else if (this.time % fx.every === 0) {
        const level = $gameParty.leader().skillMasteryLevel(41), cruise = typeof speed === 'number' ? speed : 9;
        const turn = 2 * Math.asin(Math.min(1, cruise / (2 * fx.radius))) * 180 / Math.PI;
        const target = QJ.MPMZ.tl.ex_trackingTarget(this, fx.range, fx.tolerance + fx.toleranceStep * level, fx.radius);
        if (target && !tracking) {
            data.moveType = ['TG', target, move[1], new DEFrameQJ(null, turn, 0), new DEFrameQJ(null, Math.floor(turn / 2), 0), {speed: 0, maxRotation: 0, rd: 0}];
        } else if (target) {
            move[1] = target;
        } else if (tracking) {
            data.moveType = ['S', move[2], {speed: 0, oldSpeed: 0, moveX: 0, moveY: 0, rotation: NaN}];
        }
    }
    if (typeof hitWidth !== 'number') return;
    const heading = this.rotationMove - 90;
    if (heading === data.forkHeading) return;
    data.forkHeading = heading;
    globalThis.ShiroinPixelFX.set(this, {heading: (heading % 360 + 360) % 360});
    const box = data.collisionBox;
    data.collisionBox = ['R', hitWidth * Math.abs(globalThis.ShiroinPixelFX.groundBasis(heading, 0.6)[0]), box[2], 0.5, 1];
    this.refreshBox();
};

// 米斯特汀真红落刃攻击
QJ.MPMZ.tl.MystletainnScarletFork = function (extra = {}) {
    const cast = extra.servantCast ?? this?.data?.mistilteinnServant;
    const skillScale = extra.scale ?? cast?.scale ?? this?.data?.mistilteinnScale ?? 1;
    const playerCast = extra.playerCast === true || this?.data?.playerCast === true || !!cast;

    const skillMapId = this.data?.mistilteinnMapId ?? this.data?.vortexMapId ?? $gameMap.mapId();
    if (this.data?.mistilteinnMapId != null
        && QJ.MPMZ.tl.MystletainnSkillInterrupt.call(this, skillMapId)) return;

    // 漩涡追击沿用本技能的落剑/收剑流程，并绑定到冲锋子弹的生命周期。
    const vortexId = extra.vortexChargeId ?? this.data?.vortexChargeId;
    const vortex = vortexId != null ? $gameMap.bulletQJ(vortexId) : null;
    const vortexMapId = this.data?.vortexMapId ?? vortex?.data.vortexMapId;
    if (vortexId != null && (!vortex || vortex.dead || vortexMapId !== $gameMap.mapId()
        || $gameSelfSwitches.value([vortexMapId, vortex.data.eid, 'D']))) return;
    const vortexData = vortex ? {vortexChargeId: vortexId, vortexMapId, eid: vortex.data.eid} : {};
    const vortexEnd = vortex ? [{t: ['S',
        `$gameMap.mapId() !== ${vortexMapId} || !$gameMap.bulletQJ(${vortexId}) || $gameMap.bulletQJ(${vortexId}).dead || $gameSelfSwitches.value([${vortexMapId}, ${vortex.data.eid}, 'D'])`, true]}] : [];

    // 小剑气沿路留下地痕，水面上是尾迹，其他地方什么都不留
    if (extra.forkWaveTrail) {
        const wave = QJ.MPMZ.tl.ex_forceWaveFx, data = this.data, fx = data.forkTrail ?? QJ.MPMZ.tl.ex_scarletForkFx;
        const step = fx.scarStep * skillScale, dx = this.x - data.forkScarX, dy = this.y - data.forkScarY, distance = Math.hypot(dx, dy);
        if (this.time >= fx.life || distance < step) return;
        // 从上一截朝子弹量一步，不直接放在子弹当前位置：子弹一帧走好几像素，用当前位置的话间距会大于地痕长度，线就断了。
        // 朝子弹量而不是沿发射方向量，追踪拐弯时地痕才跟着弹道走；直飞时两者一样
        const heading = Math.atan2(dy, dx) * 180 / Math.PI, mapX = data.forkScarX + dx / distance * step, mapY = data.forkScarY + dy / distance * step;
        data.forkScarX = mapX;
        data.forkScarY = mapY;
        data.forkScars = (data.forkScars || 0) + 1;
        const effect = wave.onGround(mapX, mapY) ? 'force-wave-scar' : wave.onWater(mapX, mapY) ? 'force-wave-wake' : null;
        if (!effect || !wave.hasScarRoom()) return;
        try {
            globalThis.ShiroinPixelFX.shoot(effect, {
                seed: 3 + data.forkScars % 3, scale: (effect === 'force-wave-scar' ? fx.scarScale : fx.wakeScale) * skillScale, flip: data.forkScars % 2 === 0, rate: fx.scarRate, rotate: true, removeOnEnd: true
            }, {
                position: [['S', this.inheritX() + mapX - this.x], ['S', this.inheritY() + mapY - this.y + 1]],
                initialRotation: ['S', 0], imgRotation: ['S', heading], moveType: ['S', 0], z: 'E',
                existData: [{t: ['Time', 140], d: [0, 0]}]
            });
        } catch (error) {
            console.warn('[真红落刃] 地痕失败', error);
        }
        return;
    }

    // 判定到点，小剑气烧尽，放完连子弹一起移除
    if (extra.forkWaveRelease) {
        globalThis.ShiroinPixelFX?.release?.(this);
        return;
    }

    // 落地：地面裂开，以裂缝中心为起点向四周放剑气。extra.headings 可以指定方向，默认随机
    if (extra.forkImpact) {
        const fx = QJ.MPMZ.tl.ex_scarletForkFx, wave = QJ.MPMZ.tl.ex_forceWaveFx, pixelFx = globalThis.ShiroinPixelFX;
        const x = this.inheritX() - 8 * skillScale, y = this.inheritY() - 24 * skillScale;
        const mapX = this.x - 8 * skillScale, mapY = this.y - 24 * skillScale;
        // 插在水或熔浆里不产生裂缝，直接出现剑气
        if (wave.onGround(mapX, mapY)) {
            const look = fx.groundAround(mapX, mapY) ? null : 'small', hold = fx.crackHold;
            try {
                pixelFx.shoot('fork-crack', {scale: fx.crackScale * skillScale, look, hold: true, removeOnEnd: true, stream: true}, {
                    position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
                    z: 'E', existData: [{t: ['Time', hold + 120], d: [0, 0]}],
                    moveF: [[hold, 999999, QJ.MPMZ.tl.MystletainnScarletFork, [{forkWaveRelease: true}]]]
                });
            } catch (error) {
                console.warn('[真红落刃] 裂缝失败', error);
            }
        }
        const damage = Math.round((cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage ?? wave.beamDamage) * fx.damageRate);
        for (const heading of extra.headings ?? fx.headings()) {
            fx.wave({heading, x, y, mapX, mapY, cast, playerCast, skillScale, damage, delay: Math.randomInt(fx.maxDelay + 1),
                castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
                castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage});
        }
        return;
    }

    if (extra.autoSheathe) {
        let posX = this.inheritX();
        let posY = this.inheritY(); 
        let mapX = this._realX;
        let mapY = this._realY;
        let eid  = this.data.eid;  
        const sword = QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img: "Mistilteinn_scarletFork4[2,12]",
            mistilteinnMapId: skillMapId, mistilteinnReturnBody: true,
            eid,
            groupName: [cast ? cast.group : "Mistilteinn", 'MistilteinnBodyLight'],
            ...vortexData,
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            scale: skillScale,
            opacity: 1,
            anchor: [0.72, 1.06],
            moveType: ['S', 0],
            z: 6,
            moveF: [[0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]]],
            existData: [
                ...vortexEnd,
                {t:['Time', 23], a:['S', `const event = $gameMap.event(${eid});
                                          if (event && event._drill_EASe_controller !== undefined && !$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])) {
                                              event._realX = ${mapX};
                                              event._realY = ${mapY};
                                              ${vortex || cast ? `event.setPosition(${mapX}, ${mapY});` : ''}
                                              event.drill_EASe_setAct( "闪现" );
                                              event.drill_EASe_setSimpleStateNode( ["剑形态-待机"] );
                                              event._groupListQJ = QJ.MPMZ.tl.MystletainnHitGroups(event);
                                              event.updateBoxBodyPositionQJ();
                                              $gameMap.refreshUpdateBoxDataQJ();
                                              ${vortex ? `QJ.MPMZ.tl.MystletainnVortexCharge.call($gameMap.bulletQJ(${vortexId}), {finish: true});` : ''}
                                         }`]}
            ]
        });
        if (vortex && sword) vortex.data.vortexReturnId = sword.index;
        AudioManager.playSe({name: "Sword5", volume: 70, pitch: 110 + Math.randomInt(30), pan: 0});     
        return;
    }

    if (extra.lingeringEffect) {
        let posX = this.inheritX();
        let posY = this.inheritY();   
        const sword = QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img: "Mistilteinn_scarletFork3",
            mistilteinnMapId: skillMapId, mistilteinnReturnBody: true,
            groupName: [cast ? cast.group : "Mistilteinn", 'MistilteinnBodyLight'],
            ...vortexData,
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            scale: skillScale,
            opacity: 1,
            eid: this.data.eid,
            anchor: [0.72, 1.06],
            moveType: ['S', 0],
            z: 6,
            moveF: [[0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]]],
            existData: [
                ...vortexEnd,
                {t:['Time', 16], a:['F', QJ.MPMZ.tl.MystletainnScarletFork, [{autoSheathe:true}]]}
            ]
        });
        if (vortex && sword) vortex.data.vortexReturnId = sword.index;
        return;
    }    

    if (extra.plungingAttack) {
        if (extra.hitEffect) {
            const animX = this.inheritX() - 8 * skillScale;
            const animY = this.inheritY() - 24 * skillScale;
            QJ.MPMZ.Shoot({
                mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
                castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
                castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
                img: ['A', 211],
                position: [['S',animX], ['S',animY]],
                initialRotation: ['S', 0],
                imgRotation: ['F'],
                moveType: ['S', 0],
                anchor:[0.5,0.5], 
                scale: skillScale,
                z:"E", 
                existData: [ 
                   {t:['Time', 90], d:[0,30]}
                ]
            });             
            return;
        }

        if (extra.terrainDamageEffect) {
            if (QJ.MPMZ.tl.ex_scarletForkFx.ready()) {
                try {
                    QJ.MPMZ.tl.MystletainnScarletFork.call(this, {forkImpact: true});
                    AudioManager.playSe({name: "Sword7", volume: 70, pitch: 90 + Math.randomInt(30), pan: 0});
                    return;
                } catch (error) {
                    console.warn('[真红落刃] 裂缝和剑气启动失败，退回旧贴图', error);
                }
            }
            const animX = this.inheritX() - 8 * skillScale;
            const animY = this.inheritY() - 24 * skillScale;
            QJ.MPMZ.Shoot({
                mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
                castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
                castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
                img:"swordGraveSlot",
                position: [['S',animX], ['S',animY]],
                initialRotation: ['S', 0],
                imgRotation: ['F'],
                moveType: ['S', 0],
                anchor:[0.5,0.5], 
                scale: skillScale,
                z:"E", 
                existData: [ 
                   {t:['Time', 360], d:[0,120]}
                ]
            });           	   
            AudioManager.playSe({name: "Sword7", volume: 70, pitch: 90 + Math.randomInt(30), pan: 0});	         
            return;
        }

        let posX = (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxXShowQJ() - 20 + Math.randomInt(40);
        let posY = (cast ? QJ.MPMZ.tl.MistilteinnServantAim(cast) : $gamePlayer).screenBoxYShowQJ() - 12 + Math.randomInt(36);

        let damage = (vortex ? cast?.returnDamage : cast?.damage) ?? extra.damage ?? this.data?.castDamage ?? 60;
        const sword = QJ.MPMZ.Shoot({
            mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
            castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
            castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
            img: "Mistilteinn_scarletFork2[5,9]",
            mistilteinnMapId: skillMapId, mistilteinnReturnBody: true,
            groupName: [cast ? cast.group : "Mistilteinn", 'MistilteinnBodyLight'],
            ...vortexData,
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            scale: skillScale,
            opacity: 1,
            eid: this.data.eid,
            anchor: [0.72, 1.06],
            moveType: ['S', 0],
            collisionBox:['E', 80, 60],
            z: 6,
            existData: [
                ...vortexEnd,
                {t:['Time', 44]},
                ...(playerCast ? [] : [{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage, 1, 6, 33]], p:[-1,false,true], c:['S', "this.time > 12 && this.time < 25"]}]),
                {
                    t: ['G', ['"enemy"', '"object"', 'object']],
                    c: ['S', 'this.time > 12 && this.time < 25'], p: [-1, false, true],
                    a: ['F', (cast ? QJ.MPMZ.tl.MistilteinnServantHit : playerCast ? QJ.MPMZ.tl.MistilteinnFriendlyHit : QJ.MPMZ.tl.ex_toEnemyAttack), [playerCast ? damage : damage*2, {...(playerCast ? {mistilteinnFriendlyDamage: true} : {}), nonPlayerDamage: true, immuneItself: this.data.eid}]]
                },
            ],
            moveF: [
                [0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]],
                //[11, 999, QJ.MPMZ.tl.MystletainnScarletFork, [{plungingAttack:true, hitEffect:true}]],
                [10, 999, QJ.MPMZ.tl.MystletainnScarletFork, [{plungingAttack:true, terrainDamageEffect:true}]],
                [42, 999, QJ.MPMZ.tl.MystletainnScarletFork, [{lingeringEffect:true}]],
            ]
        });
        if (vortex && sword) vortex.data.vortexReturnId = sword.index;
        return;
    }

    const eid = cast?.eid ?? extra.eid ?? this._eventId;
    const Mistilteinn = $gameMap.event(eid);
    if (!Mistilteinn || Mistilteinn._erased || $gameSelfSwitches.value([skillMapId, eid, 'D'])
        || Mistilteinn._IsDisabledCounter > 0 || Mistilteinn._IsDisabled) return;
    //Mistilteinn.drill_EASe_setAct( "闪现" );
    Mistilteinn.drill_EASe_setSimpleStateNode( ["占位符"] );
    QJ.MPMZ.tl.ex_scarletForkFx.prewarm();
    QJ.MPMZ.tl.ex_spinSlashFx.prewarm();
    let posX = `$gameMap.event(${eid}).screenBoxXShowQJ()`;
    let posY = `$gameMap.event(${eid}).screenBoxYShowQJ()`;   
    QJ.MPMZ.Shoot({
        mistilteinnServant: cast, playerCast, mistilteinnScale: skillScale,
        castDamage: cast?.damage ?? extra.damage ?? this.data?.castDamage,
        castBeamDamage: cast?.beamDamage ?? extra.beamDamage ?? this.data?.castBeamDamage,
        img: "Mistilteinn_scarletFork1[4,9]",
        groupName: [cast ? cast.group : "Mistilteinn", 'MistilteinnBodyLight'],
        position: [['S',posX], ['S',posY]],
        initialRotation: ['S', 0],
        imgRotation: ['S', 0],
        scale: skillScale,
        opacity: 1,
        eid, mistilteinnMapId: skillMapId,
        anchor: [0.5, 0.5],
        moveType: ['D', true],
        collisionBox:['C', 10],
        z: 6,
        moveF: [[0, 0, QJ.MPMZ.tl.MystletainnSkillInterrupt, [skillMapId]]],
        existData: [
            {t:['Time', 35], a:['F', QJ.MPMZ.tl.MystletainnScarletFork, [{plungingAttack:true}]]}        
        ]
    });
};

// 入图时补回石碑；冷却到期后恢复被打碎的石碑，不再等待雨天。
QJ.MPMZ.tl.restoreMystletainnEntrance = function() {
    const respawnDay = QJ.MPMZ.tl.getBossRespawnDay(46);
    const stone = $gameMap.events().find(event => !event._erased && event._sourceMapId === 1 && event._sourceeventId === 18);
    if (!stone) {
        $gameMap.spawnEventQJ(1, 18, 9, 55, true);
        return;
    }
    if ($gameSystem.day() < respawnDay) return;
    $gameSelfSwitches.setValue([$gameMap.mapId(), stone._eventId, 'A'], false);
    $gameSelfSwitches.setValue([$gameMap.mapId(), stone._eventId, 'D'], false);
    stone.refresh();
    QJ.MPMZ.tl.checkMystletainnSpawn.call(stone);
};

// 米斯特汀生成检测
QJ.MPMZ.tl.checkMystletainnSpawn = function (extra = {}) {
    const eid = this._eventId;
    // 石碑属性初始化
    const mapId = $gameMap.mapId();
    const HP    = 1000;
    $gameSelfVariables.setValue([mapId, eid, 'fudou'], 99);
    $gameSelfVariables.setValue([mapId, eid, 'enemyId'], 158);
    $gameSelfVariables.setValue([mapId, eid, 'HP'], HP);
    $gameSelfVariables.setValue([mapId, eid, 'MHP'], HP); 

    const unlocked = Utils.isOptionValid("test") || $gameSelfSwitches.value([1, 46, 'A']);
    const result = unlocked && $gameSystem.day() >= QJ.MPMZ.tl.getBossRespawnDay(46);
    if (result) {
        setTimeout(() => {
          // 石碑初始化和入图补生可能同时检查；只保留当前地图的一只魔剑。
          if ($gameMap.mapId() !== mapId || $gameMap.event(eid) !== this || this._erased) return;
          if ($gameMap.events().some(event => !event._erased && event._sourceMapId === 1 && event._sourceeventId === 46)) return;
          // 生成米斯特汀
          $gameMap.spawnEventQJ(1, 46, 6, 51, false);
        }, 100);
    }
    // 正常描述文本
    let id = 18;
    setTimeout(() => {
        const text = `QJ.MPMZ.tl.enemyDescriptionTextGeneration(${eid}, ${id})`;
        Saikey.MPMZ.bindEvent(eid, text, {
                background: "Window_enemyhud",
                backgroundScale: 1,
                needEval: true,
                backgroundOffsetX: -18,
                backgroundOffsetY: -18
        });  
    }, 250);
};

// 支配者的触手行动模式
QJ.MPMZ.tl.rulerTentacleMoveSet = function (extra = {}, args) {

    if (extra.RulerHpListener) {
        const aliveTentacles = $gameMap.drill_COET_getEventsByTag_direct("支配者的触手").length;
        if (aliveTentacles <= 0) {
            $gameSelfVariables.setValue([$gameMap.mapId(), extra.RulerHpListener, 'HP'], 0);
            $gameSelfSwitches.setValue([$gameMap.mapId(), extra.RulerHpListener, 'D'], true);
        }
        return;
    }

    if (extra.piercingAttack) {
        // 触手穿刺攻击
        if (extra.chasePlayer) {
            let action = [];
            let chance = extra.isProactive ? 1 : 0
            if (!extra.isProactive) {
                const aliveTentacles = $gameMap.drill_COET_getEventsByTag_direct("支配者的触手").length;
                chance = aliveTentacles * 0.2;
            } else {
                action = ['S', `$gameMap.event(${extra.isProactive})?.steupCEQJ?.(4, {resurface:true,needCheck:true});`];
            }
            if (chance < Math.random()) return; 
            let posX = $gamePlayer.screenBoxXShowQJ() - 20 + Math.randomInt(40);
            let posY = $gamePlayer.screenBoxYShowQJ() - 12 + Math.randomInt(36);  
            QJ.MPMZ.Shoot({
                position: [['S',posX], ['S',posY]],
                initialRotation: ['S', 0],
                imgRotation: ['S', 0],
                scale: 1,
                immuneItself: this._eventId,
                opacity: 0.9,
                eid: extra.isProactive,
                moveType: ['S', 0],
                collisionBox:['C', 10],
                z: "E",
                existData: [
                    {t:['Time', 60], d:[0, 40], a: action}        
                ],
                moveF: [
                    [30, 999, QJ.MPMZ.tl.rulerTentacleMoveSet, [{piercingAttack:true}]]
                ]
            });
            return;
        }       

        let posX = this.inheritX();
        let posY = this.inheritY();        
        let damage = 60 + Math.randomInt(40);
        QJ.MPMZ.Shoot({
            img: "rulerPiercingAttack[15,4]",
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            scale: 1,
            opacity: 1,
            moveType: ['S', 0],
            collisionBox:['C', 22],
            anchor: [0.5, 0.7],
            z: 10,
            existData: [
                {t:['Time', 59]},
                {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage, 1, 6, 33]], p:[-1,false,true], c:['S', "this.time > 12 && this.time < 20"]},
                {
                    t: ['G', ['"object"', 'object']],
                    c: ['S', 'this.time > 12 && this.time < 20'], p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [damage*5, {nonPlayerDamage: true, immuneItself: this.data.immuneItself}]]
                },                
            ]
        }); 
        AudioManager.playSe({ name: "Slash7", volume: 75, pitch: 90+Math.randomInt(20), pan: 0 });	       
       return;
    }

    if (extra.dashAttack) {
        let posX = this.inheritX();
        let posY = this.inheritY();           
        let damage = 60 + Math.randomInt(40);
        QJ.MPMZ.Shoot({
            img: "rulerTentacle_dashAttack[4,5]",
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', this.rotationMove],
            imgRotation: ['S', 0],
            scale: [this.scaleX, this.scaleY],
            opacity: 1,
            moveType: ['S', 6],
            collisionBox:['C', 22],
            anchor: [0.5, 0.85],
            z: 6,
            existData: [
                {t:['S', `$gameSelfSwitches.value([$gameMap.mapId(), ${this.data.immuneItself}, 'D'])`, true]},
                {t:['Time', 150], d:[1, 20, 0], a:['S', `$gameMap.event(${this.data.immuneItself})?.steupCEQJ?.(4, {resurface:true, needCheck:true})`]},
                {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage, 1]], p:[-1,false,true]},
                {
                    t: ['G', ['"object"', 'object']],
                    p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [damage*5, {nonPlayerDamage: true, immuneItself: this.data.immuneItself}]]
                },                
            ]
        }); 
        AudioManager.playSe({ name: "Slash7", volume: 75, pitch: 90+Math.randomInt(20), pan: 0 });	       
       return;
    }
    
    let eveX = $gameMap.event(this._eventId).screenBoxXShowQJ();
    let posX = $gamePlayer.screenBoxXShowQJ() - 150 - Math.randomInt(150);
    let posY = $gamePlayer.screenBoxYShowQJ() - 48 + Math.randomInt(96);  

    let angle = 90;
    let scaleX = 1; 
    if (eveX > $gamePlayer.screenBoxXShowQJ()) {
        posX = $gamePlayer.screenBoxXShowQJ() + 150 + Math.randomInt(150);
        angle = 270;
        scaleX = -1; 
    }
    QJ.MPMZ.Shoot({
        img:"rulerTentacle_rise[4,5]",
        position: [['S',posX], ['S',posY]],
        initialRotation: ['S', angle],
        imgRotation: ['S', 0],
        scale: [scaleX, 1],
        opacity: 1,
        immuneItself: this._eventId,
        moveType: ['S', 6],
        collisionBox:['C', 16],
        z: 10,
        anchor: [0.5, 0.8],
        existData: [
            {t:['Time', 19]}        
        ],
        moveF: [
            [18, 999, QJ.MPMZ.tl.rulerTentacleMoveSet, [{dashAttack:true}]]
        ]
    });        
};

// 潜入水中接近玩家
// 大家伙下潜和浮出共用的水花,只有一份录制。水花主体宽 66,取脚底宽的约 1.45 倍:触手脚底 55 放 1.2 倍,large(本体 136、恶魔房门 142)放 3 倍,临时站台的礁石 79 放 1.75 倍。
// y 是水环中心相对 QJ 判定框中心的偏移;fade 是身体显现或消失完的帧数,水冠原速第 37 帧落尽,按它算倍速,两边同时结束
// large 默认 25:支配者(1 号地图 40 号事件)的下潜/探头/死亡帧,水面画在 96x112 图第 91.5 行(离图底 20.5,放大 2 倍是 41),
// 判定框中心比格中心高 48、贴图底边比格中心低 18,算下来水面在判定框中心往下 25。以前身体靠 Drill 压扁沉到贴图底边,所以是 62
QJ.MPMZ.tl.ex_waterBodyFx = function (animationId, se, target, {large = false, y = large ? 25 : 17, fade = 45, scale = large ? 3 : 1.2, at = null} = {}) {
    if (!target) return null;
    const posX = target.screenBoxXShowQJ(), posY = target.screenBoxYShowQJ();
    const pixelFx = globalThis.ShiroinPixelFX;
    if (pixelFx?.shoot) {
        try {
            // 靠岸时脚下可能不是水,发射时就带上配色,否则默认配色那份录制会在后台白录
            const palette = QJ.MPMZ.tl.ex_waterPaletteAt.near(Math.floor(target.x), Math.floor(target.y));
            // 触手常常同一帧一起动,翻转加一点快慢就不会看着像复制出来的;只有一个的不抖,才对得准淡入
            const bullet = pixelFx.shoot('water-dive', {...(palette ? {palette} : {}), scale: 1, stream: true, removeOnEnd: true, flip: Math.randomInt(2) === 0, rate: (37 / fade) * (large ? 1 : 0.94 + Math.random() * 0.12)}, {
                position: [['S', at ? at[0] : posX], ['S', at ? at[1] : posY + y]], initialRotation: ['S', 0], imgRotation: ['S', 0], moveType: ['S', 0],
                anchor: [0.5, 0.5], collisionBox: ['C', 1], groupName: [], existData: [], z: 3.5, scale
            });
            if (bullet) {
                AudioManager.playSe({name: 'Water1', pan: 0, ...se});
                return bullet;
            }
        } catch (error) { console.warn('[水花] Water dive 启动失败', error); }
    }
    if (large) return $gameTemp.requestAnimation([target], animationId);
    return QJ.MPMZ.Shoot({img: ['A', animationId], position: [['S', posX], ['S', posY - 12]], initialRotation: ['S', 0], scale: 0.7, imgRotation: ['F'], anchor: [0.5, 0.5], moveType: ['S', 0], existData: [{t: ['Time', 70]}]});
};
QJ.MPMZ.tl.ex_waterDive = function (target, options) {
    return QJ.MPMZ.tl.ex_waterBodyFx(198, {volume: 90, pitch: 90}, target, options);
};
QJ.MPMZ.tl.ex_waterRise = function (target, options) {
    return QJ.MPMZ.tl.ex_waterBodyFx(197, {volume: 60, pitch: 80}, target, options);
};
// 临时站台(1 号地图 44 号事件)从水里冒出来:和 Boss 同一个水花,音效和回退用它自己的动画 177。large 只是让回退走动画、不加随机快慢
QJ.MPMZ.tl.ex_waterPlatformRise = function (target) {
    // 生成当帧判定框还没按 <width: 2> 展开,取到的是左上格,所以按格子算:礁石占 2×2 格,水线环中心在这 4 格的中心往下 6 坐标
    const at = [$gameMap.adjustX(target.x + 1) * 48, $gameMap.adjustY(target.y + 1) * 48 + 6];
    return QJ.MPMZ.tl.ex_waterBodyFx(177, {name: 'Water3', volume: 45, pitch: 80}, target, {large: true, scale: 1.75, fade: 30, at});
};

QJ.MPMZ.tl.diveAndApproachPlayer = function (extra = {}, args) {

    if (extra.ascendTrigger) {
        QJ.MPMZ.deleteProjectile("playerBait");
        const eid = this.data.eid;
        const boss = $gameMap.event(eid);
        if (!boss) return;
        const newX = this._realX - 1;
        const newY = this._realY - 0.4;
        boss.locate(newX, newY);
        boss.steupCEQJ(3);
        // 浮出水面还有撞击伤害
        setTimeout(() => QJ.MPMZ.tl.diveAndApproachPlayer.call(this, {impactDamage:true}), 500);	
        return;
    }

    if (extra.impactDamage) {
        let posX = this.inheritX();
        let posY = this.inheritY() + 20;  
        let damage = 120;
        QJ.MPMZ.Shoot({
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            scale: 5,
            anchor: [0.5, 0.9],
            moveType: ['S', 0],
            collisionBox:['R', 30, 20],
            existData: [
                {t:['Time', 30]},
                {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage, 1]], p:[-1,false,true]},
                {
                    t: ['G', ['"object"', 'object']],
                    p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [damage*10, {nonPlayerDamage: true}]]
                },
                {
                    t: ['B', 'frozenWater'],
                    p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.ex_waterFreezeBreak]
                }
            ]
        });
        return;
    }

    const eid  = this._eventId;
    const time = 320;
    let posX = `$gamePlayer.screenBoxXShowQJ()`;
    let random = 48 + Math.randomInt(48);
    let posY = `$gamePlayer.screenBoxYShowQJ() - ${random}`;  
    const playerBait = QJ.MPMZ.Shoot({
        position: [['S',posX], ['S',posY]],
        groupName: ['playerBait'],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['D', true],
        collisionBox:['C', 2],
        existData: [
            {t:['Time', time]},
        ]
    });    

    posX = `$gameMap.event(${eid}).screenBoxXShowQJ()`;
    posY = `$gameMap.event(${eid}).screenBoxYShowQJ()+48`;      
    const shadow = QJ.MPMZ.Shoot({
        img: "Shadow1",
        position: [['S',posX], ['S',posY]],
        initialRotation: ['S', 0],
        imgRotation: ['S', 0],
        scale: 4,
        eid,
        anchor: [0.5, 0.9],
        opacity: 0.9,
        moveType: ['TB','playerBait', 2, 2, 3],
        collisionBox:['R', 30, 8],
        z: "E",
        existData: [
            {t:['R',[0, 5, 254, 255]], a:['F', QJ.MPMZ.tl.diveAndApproachPlayer, [{ascendTrigger:true}]], d:[0, 30], c: ['S', 'this.time > 30']},
            {t:['Time', time], a:['F', QJ.MPMZ.tl.diveAndApproachPlayer, [{ascendTrigger:true}]], d:[0, 30]},
            {t:['B', ['playerBait']], a:['F', QJ.MPMZ.tl.diveAndApproachPlayer, [{ascendTrigger:true}]], d:[0, 30]},          
        ],
        moveF: [
            [30, 20, QJ.MPMZ.tl.rulerTentacleMoveSet, [{piercingAttack: true, chasePlayer: true}]]
        ],
        timeline:[['B', 0, 60, [1.2, 30]]]
    });
};

// 蓄力水激光
QJ.MPMZ.tl.waterChargedBeam = function (extra = {}, args) {

    const eid = this._eventId;
    if (extra.beamFire) {
        let posX = `$gameMap.event(${eid}).screenBoxXShowQJ()`;
        let posY = `$gameMap.event(${eid}).screenBoxYShowQJ()+56`;
        let damage = 88;
        QJ.MPMZ.Shoot({
            img: ['A', 205],
            position: [['S',posX], ['S',posY]],
            initialRotation: ['S', 180],
            imgRotation: ['F'],
            hue: 180,
            scale: 0.75,
            opacity: 0.9,
            moveType: ['D', true],
            collisionBox:['R', 150, 1600],
            anchor: [0.5, 1],
            z:"MF_UG",
            existData: [
                {t:['Time',120]},
                {t:['S', `$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`, true]},
                {t:['P'],a:['F',QJ.MPMZ.tl.waterCannonSpreadBurst, [{applyWaterloggedEffect:true, damageForPlayer: damage, applyChance: 0.15}]],p:[-1,false,true],c:['T',0,4,true]},
                {
                    t: ['G', ['"enemy"', '"object"', 'object']],
                    c: ['T', 0, 4, true], p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [damage*2, {nonPlayerDamage: true, magicAttack:true}]]
                },                
            ]
        });
        return;
    }

    let posX = `$gameMap.event(${eid}).screenBoxXShowQJ()`;
    let posY = `$gameMap.event(${eid}).screenBoxYShowQJ()+4`;
    QJ.MPMZ.Shoot({
        img: ['A', 204, -1],
        position: [['S',posX], ['S',posY]],
        initialRotation: ['S', 0],
        imgRotation: ['F', 270],
        hue: 180,
        scale: 0.5,
        opacity: 0.9,
        z:"MF_UG",
        moveType: ['D', true],
        existData: [
            //{t:['AE'], a:['S', "console.log(this.time)"]}
            {t:['Time',155]}
        ]
    });    
};

// 水炮弹-霰弹形式发射
QJ.MPMZ.tl.waterCannonSpreadBurst = function (extra = {}, args) {

    if (extra.hitEffect) {
        let posX = this.inheritX();
        let posY = this.inheritY();    
        let damage = 40;
        QJ.MPMZ.Shoot({
            img: ['A', 207],
            groupName: [],
            collisionBox: ['C', 25],
            position: [['S', posX], ['S', posY]],
            initialRotation:['S',0],
            imgRotation:['F'],
            moveType:['S',0],
            scale: this.scaleX,
            existData:[
                {t:['Time', 70]},
                {
                    t: ['G', ['"enemy"', '"object"', 'object']],
                    c: ['S', 'this.time < 2'], p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [damage*5, {nonPlayerDamage: true, magicAttack:true, immuneItself: this.data.immuneItself}]]
                },
                {
                    t: ['P'],
                    c: ['S', 'this.time > 6'], p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.waterCannonSpreadBurst, [{applyWaterloggedEffect:true, damageForPlayer: damage}]]
                },                              
            ],
        });	            
        return;
    }

    if (extra.applyWaterloggedEffect) {
        if (QJ.MPMZ.tl.ex_playerBulletPhasing()) return;
        const player = $gameParty.leader();
        let damage = extra.damageForPlayer || 40;
        QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 2);
        const effectId = 93; // 水浸状态效果ID
        const probability = player.stateRate(effectId);
        let chance = 0.8 * probability;
        if (extra.applyChance) {
            chance = extra.applyChance * probability;
        }
        if (chance > Math.random()) {
            player.addState(effectId);
        }
        return;
    }

    let target = $gameMap.event(this._eventId);
    if (!target) return;

	let posX  = target.screenBoxXShowQJ();
	let posY  = target.screenBoxYShowQJ()+52;
    let count = 3 + Math.randomInt(4);
    QJ.MPMZ.Shooter_ArcRange(
        ['S', 180],
        {
            groupName: [],
            collisionBox: ['C', 20],
            img: ['A', 206, -1],
            moveType: ['S', '0|15~30/9~999|9'],
            position: [['S', posX], ['S', posY]],
            initialRotation: ['S', 180],
            scale: 0.8,
            immuneItself: this._eventId,
            existData: [
                { t: ['Time', 150], d: [0, 30] },
                { t: ['R', [254, 255]], a: ['F', QJ.MPMZ.tl.waterCannonSpreadBurst, [{hitEffect: true}]], c: ['S', 'this.time > 10'] },
                {
                    t: ['G', ['"enemy"', '"object"', 'object']],
                    c: ['S', 'this.time > 6'],
                    a: ['F', QJ.MPMZ.tl.waterCannonSpreadBurst, [{hitEffect: true}]]
                },
                {
                    t: ['P'],
                    c: ['S', 'this.time > 6'],
                    a: ['F', QJ.MPMZ.tl.waterCannonSpreadBurst, [{hitEffect: true}]]
                },                
            ]
        },
        -20, 20, count, 8, 1, 1
    );
};

// 召唤堕落圣堂传送门
QJ.MPMZ.tl.playSummonDemonGateAnimation = async function (extra = {}) {
  let lang      = ConfigManager.language;
  let checkName = "demonSummon" + lang;

  const ok = await Promise.resolve(
    QJ.MPMZ.tl.checkPictureExists(['img','projectiles','object_name'], `${checkName}.rpgmvp`)
  );

  if (!ok) checkName = "demonSummon2";
  let imgName = "object_name/" + checkName;

  QJ.MPMZ.Shoot({
    img: imgName,
    opacity: '0|0~30/1~9999|1',
    position: [['S', 480], ['S', 270]],
    initialRotation: ['S', 0],
    imgRotation: ['F'],
    scale: 0.5,
    onScreen: true,
    moveType: ['S', 0],
    existData: [{ t:['Time',120], d:[1,30,1.25] }],
    z: "A"
  });
  
  AudioManager.playSe({
        name: '魔の時計塔の鐘',
        volume: 90,
        pitch: 100,
        pan: 0
  });    
  if (extra.eid) {
    QJ.MPMZ.tl.churchGateIsFallen(extra.eid, true);
    QJ.MPMZ.tl.churchGateEntrance.prewarm(extra.eid);
  }
};

// 大门通往哪座教堂在召唤时定下,法阵的颜色才能预告目的地;之后进门都读这个结果。
// 这次改动前存档里已有的门没掷过,进门时补掷。true=堕落教堂(恶魔汐音),false=纯净教堂(修女澪)。
QJ.MPMZ.tl.churchGateIsFallen = function (eid, reroll = false) {
    const key = [$gameMap.mapId(), eid, 'churchFate'];
    if (reroll || !$gameSelfVariables.value(key)) $gameSelfVariables.setValue(key, Math.random() < QJ.MPMZ.tl.getKarmaChurchChance() ? 1 : 2);
    return $gameSelfVariables.value(key) === 2;
};

// 大门登场:地面画出法阵 → 大门分两段从阵中升起 → 法阵收敛消失。法阵的颜色是目的地:fallen 靛紫、pure 奶金。
// 事件在条件分歧里调用,
// 返回 true 表示已开演并安排好等待,事件直接跳到 end;PixelFX 不可用时返回 false,走原来的粒子演出。
// 时间都是秒,与 src/priestess-sigil.js、src/priestess-gate.js 同步(主线程读不到 Worker 里的模块)。
QJ.MPMZ.tl.churchGateEntrance = function () {
    const event = $gameMap.event(this._eventId);
    const sprite = SceneManager._scene?._spriteset?.findTargetSprite?.(event);
    if (!sprite?.bitmap?.isReady?.() || !globalThis.ShiroinPixelFX?.shoot) return false;
    const eid = this._eventId, tuning = QJ.MPMZ.tl.churchGateEntrance, look = tuning.lookOf(eid);
    const visual = () => ({
        position: [['S', sprite.x], ['S', sprite.y]],
        scale: [sprite.scale.x, sprite.scale.y],
        initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
        immuneTimeStop: true,
        existData: [{t: ['Time', Math.ceil(tuning.END * 60) + 300]}]
    });
    try {
        const fx = {stream: true, scale: 1, removeOnEnd: true, look};
        const floor = ShiroinPixelFX.shoot('priestess-sigil', fx, {
            ...visual(), z: 'E',
            moveF: [[1, 0, QJ.MPMZ.tl.churchGateSigilGlow, [look]]]
        });
        const gate = ShiroinPixelFX.shoot('priestess-gate', {...fx, actorFrom: eid, ySort: true}, {
            ...visual(), z: 3, eid, cue: 0,
            moveF: [[1, 0, QJ.MPMZ.tl.churchGateEntranceCues]]
        });
        if (!floor || !gate) return false;
    } catch (error) {
        console.warn('[堕落圣堂] 登场特效启动失败', error);
        return false;
    }
    this.wait(Math.ceil(tuning.HANDOFF * 60) + 1);
    return true;
};
Object.assign(QJ.MPMZ.tl.churchGateEntrance, {
    END: 3.96, HANDOFF: 3.48,
    // 法阵的几个节拍(src/priestess-sigil.js):白闪、破土、开始收拢、拧成一点爆开
    FLARE: 1.36, BREAK: 1.5, SHUT: 2.8, POP: 3.18,
    cues: [
        {at: 0, se: {name: 'シュウィン（魔法陣、魔法発動）', volume: 80, pitch: 110, pan: 0}},
        {at: 1.05, se: {name: 'Earth2', volume: 50, pitch: 60, pan: 0}},
        {at: 1.5, se: {name: 'Earth3', volume: 90, pitch: 70, pan: 0}, shake: [6, 9, 24]},
        {at: 2.12, se: {name: 'Earth4', volume: 90, pitch: 60, pan: 0}, shake: [8, 9, 30]},
        {at: 2.6, se: {name: 'Break', volume: 80, pitch: 60, pan: 0}, shake: [4, 9, 12]},
        {at: 2.8, se: {name: 'シュウィン（魔法陣、魔法発動）', volume: 70, pitch: 150, pan: 0}}
    ],
    lookOf: eid => QJ.MPMZ.tl.churchGateIsFallen(eid) ? 'fallen' : 'pure',
    prewarm(eid) {
        if ([12, 50].includes($gameMap.mapId()) || !globalThis.ShiroinPixelFX?.prewarm) return;
        try {
            const look = this.lookOf(eid);
            ShiroinPixelFX.prewarm('priestess-sigil', {look});
            ShiroinPixelFX.prewarm('priestess-gate', {actorFrom: eid, look});
        } catch (error) {
            console.warn('[堕落圣堂] 登场特效预录失败', error);
        }
    }
});
// 音效和震屏跟特效的时钟走;特效停住时(比如切出窗口)不提前,到点才换回真正的大门,超时也要换
QJ.MPMZ.tl.churchGateEntranceCues = function () {
    const tuning = QJ.MPMZ.tl.churchGateEntrance, time = ShiroinPixelFX.elapsed(this), data = this.data;
    for (let cue; (cue = tuning.cues[data.cue]) && time >= cue.at; data.cue++) {
        if (cue.se) AudioManager.playSe(cue.se);
        if (cue.shake) $gameScreen.startShake(...cue.shake);
    }
    if (!data.shown && (time >= tuning.HANDOFF || this.time > tuning.HANDOFF * 60 + 120)) {
        data.shown = true;
        $gameMap.event(data.eid)?.setOpacity(255);
    }
};

// 法阵自发光(Shiroin_GpuLighting,挂在 priestess-sigil 子弹上,每帧按特效时钟更新):光色=法阵颜色=目的地,
// fallen 靛紫、pure 奶金,取各自色阶(src/priestess-sigil.js 的 LOOKS)的主色提亮。
// 描线时渐亮、蓄力时更亮,FLARE 白闪和 BREAK 破土各闪一下;SHUT 起法阵先胀大再被拧成一点,光的范围跟着收小,
// POP 爆开时一圈光扩开后熄灭,之后交给大门自己的紫光(第 1 页 setEventGlow,交接时 fadeIn 40 帧)。
// 光心=法阵中心(大门脚下往上 6px),半径按法阵外圈 115 放宽。平铺光型:光心不过曝,法阵和大门保持原色。
QJ.MPMZ.tl.churchGateSigilGlow = function (look) {
    const lighting = globalThis.ShiroinGpuLighting, glow = QJ.MPMZ.tl.churchGateEntrance.glow;
    if (!lighting?.setBulletGlow || !globalThis.ShiroinPixelFX?.elapsed) return;
    const [k, r] = glow.at(ShiroinPixelFX.elapsed(this)), own = glow.looks[look] || glow.looks.fallen;
    lighting.setBulletGlow(this, k > 0.005 ? {...glow.look, color: own.color, gain: own.gain * k, radius: glow.radius * r} : null);
};
QJ.MPMZ.tl.churchGateEntrance.glow = {
    radius: 200,
    // 色阶 #908dbd / #cdb67e 提亮。奶金光本身比靛紫亮约 1.5 倍,同样增益白闪时圆心会爆白,所以 pure 压低
    looks: {fallen: {color: '#8c84ff', gain: 0.7}, pure: {color: '#ffdc8a', gain: 0.55}},
    look: {core: 0, flicker: false, offsetY: -6, falloff: 1, height: 0, shine: 0, scaleWithBullet: true},
    // 特效第 t 秒的 [亮度倍率, 半径倍率]
    at(t) {
        const {FLARE, BREAK, SHUT, POP} = QJ.MPMZ.tl.churchGateEntrance;
        const smooth = (a, b) => { const q = Math.min(1, Math.max(0, (t - a) / (b - a))); return q * q * (3 - 2 * q); };
        const bump = (at, w) => Math.exp(-((t - at) ** 2) / w);
        if (t >= POP) {                                   // 爆开:光从一点扩开,0.34 秒内熄灭
            const q = (t - POP) / 0.34;
            return q >= 1 ? [0, 0] : [(1 - q) ** 1.5, 0.15 + 0.65 * (1 - (1 - q) ** 3)];
        }
        const k = 0.7 * smooth(0.02, 0.9) + 0.3 * smooth(0.7, BREAK)      // 描线渐亮,蓄力更亮
            + 0.45 * bump(FLARE + 0.05, 0.003) + 0.3 * bump(BREAK, 0.02);  // 白闪、破土
        let r = 1;
        if (t > SHUT) {   // 先胀大一点,再拧成一点:光的范围跟着收,亮度不变(线本身已经越拧越白,不用再加亮)
            const q = (t - SHUT) / (POP - SHUT);
            r = q < 0.35 ? 1 + 0.09 * Math.sin(q / 0.35 * Math.PI / 2) : 1.09 * (1 - ((q - 0.35) / 0.65) ** 1.7);
        }
        return [k, Math.max(r, 0.15)];
    }
};

// 汐音台词
QJ.MPMZ.tl.ShioneLinesEffect = function () {
	
  let textArray = window.MapEventDialogue53 && window.MapEventDialogue53?.["13"]?.["30"];
  if (!textArray) {
      textArray = [
	      "Look forward to it, little lamb ♥",
		  "I’ll squeeze you until every last trace of malice is gone~"
      ];
  }
  const zoom  = $gameScreen.zoomScale();
  const scale = 1 / zoom;
  // —— 屏幕上的目标位置（像素）——
  const baseX = 960;   
  const baseY = 720;
  // 折算成 QJ 坐标系
  const posX  = baseX / zoom;
  const posY  = baseY / zoom;
  
  let fontFace = "MPLUS2ExtraBold";
  if (ConfigManager.language === 0)  fontFace = "Mochiy Pop One";
  
  for (let i = 0; i < textArray.length; i++) {
	  let BulletText = textArray[i];
	  let yy = posY + (48*i);
	  QJ.MPMZ.Shoot({	  
		  img: ['T', {
				text: BulletText,
				arrangementMode: 0,
				textColor: "#ffffd5",
				fontSize: 54,
				outlineColor: "#e53789",
				outlineWidth: 0,
				fontFace: fontFace,
				fontItalic: false,
				fontBold: true,
				width: -1,
				height: -1,
				textAlign: 5,
				lineWidth: 0,
				lineColor: "#ffffff",
				lineRate: 1.0,
				backgroundColor: null,
				backgroundOpacity: 1,
				shadowBlur: 12,
				shadowColor: "#000000",
				shadowOffsetX: 0,
				shadowOffsetY: 0
		  }],
		  position: [['S', posX], ['S', yy]],
		  groupName: ['ShioneLines'],
		  initialRotation: ['S', 0],
		  imgRotation: ['F'],
		  opacity: '0|0~60/1~99999|1',
		  moveType: ['S', '0'],
		  z: 'A',
		  scale: scale,
		  onScreen: true,
		  anchor: [0.5, 0],         
		  existData: [
				  { t: ['Time', 360], d:[0,60] },
				  { t: ['S', "TouchInput.drill_isLeftPressed()||TouchInput.drill_isLeftTriggered()", true], d:[0,60], c:['S', `this.time > 120`] },
		  ],  
	  }); 
   }
};

// BOSS名演出(BOSS单位要加BOSS标签，不然不会显示血条)
// BOSS 演出文字样式(名字、副标题、血量数字共用)
// Isego 是日文字体，缺的字先回退 MPLUS2ExtraBold(补破折号、带音标字母等)；
// Mplus 也没有的(俄/韩/泰文等)最后落到当前语言的默认字体链。
// Isego 只有 Regular，关掉加粗避免浏览器假加粗把笔画描糊。
// 红字黑影(参照 PS 投影：距离 0、大小 13、扩展 16%)：画布阴影没有"扩展"，
// blur 取 13×(1-16%)≈11；100% 黑嫌太重，每层降到 65%。描边同色，不显出另一圈红。
QJ.MPMZ.tl.bossTextStyle = function () {
  return {
    textColor: "#ff3a3a",
    outlineColor: "#ff3a3a",
    fontFace: "Isego, MPLUS2ExtraBold, " + $gameSystem.mainFontFace(),
    fontBold: false,
    shadowColor: "rgba(0,0,0,0.65)",
    shadowBlur: 11,
  };
};

QJ.MPMZ.tl.BossSpecialNameDisplay = function (extra = {}) {
	
  if (!this) return;
  let oeid = this._eventId; 
  let boss = $gameMap.event(oeid);
  if (!boss || !boss._sourceeventId)  return;
  let bossName =  "?????";
  let subtitle =  "★${}★";
  let stext = "?????";
  
  let eid = String(boss._sourceeventId);
  let textArray1 = window?.prototypeEventTemplate?.[eid]?.bossName;
  if (textArray1) {
	  bossName = Array.isArray(textArray1) ? textArray1.join("\n") : (textArray1 ?? "");
  }
  let textArray2 = window?.prototypeEventTemplate?.[eid]?.subtitle;
  if (textArray2) {
	  stext = Array.isArray(textArray2) ? textArray2.join("\n") : (textArray2 ?? "");
  }
  if (window?.prototypeEventTemplate?.[eid]?.garble) {
  // 加密混淆  
      bossName = garble(bossName);
      stext    = garble(stext);
  }
  subtitle = subtitle.replace(/\$\{[^}]*\}/g, stext);

  // 初始化血条变量框
  let BossCount = $gameMap.drill_COET_getEventsByTag_direct("BOSS").length;
  boss.BossCount = BossCount;
  let HP  = $gameSelfVariables.get(this, 'HP');
  let MAX = $gameSelfVariables.get(this, 'MHP');
  if (HP <= 0 || MAX <= 0 ) {
	  HP  = 99999;
	  MAX = 99999; 
  }
  if (!extra.hideHPbar) {
    QJ.MPMZ.tl.ex_bossHpBar?.(oeid, BossCount);
  }
  
  
  // 生成boss名称
  // 名字和副标题各生成两遍叠加，两层阴影叠起来接近 PS 扩展 16% 的浓度。
  const bossTextStyle = QJ.MPMZ.tl.bossTextStyle();
  let bulletId = 0;
  const lang = ConfigManager.language;
  let bossNamePosY = 150 + 800 * (BossCount - 1);
  let subtitlePosY = 70 + 800 * (BossCount - 1);
  let fontSize = 72;

  if (![0,1,8,12].includes(lang)) {
      //bossNamePosY = 145 + 800 * (BossCount - 1);
      subtitlePosY = 70 + 800 * (BossCount - 1);
  }

  for (let i = 0; i < 2; i++) {
  let shootText = QJ.MPMZ.tl.BossNameshootText({
    ...bossTextStyle,
    text: bossName,
    x: 960,
	y: bossNamePosY,
    fontSize,
	oeid: oeid,
	BossIndex: BossCount,
    outlineWidth: 0,
    // 默认高度按字号估(85→113)，É 等带音标大写字母会顶到上沿、黑影被切出硬边，留足边距
    width: 1920,
    height: 160,
	z: extra.z ?? "A",
	existData: [
	   {t: ['S', `!$gameMap.event(${oeid})?._Immortality && $gameSelfSwitches.value([$gameMap.mapId(), ${oeid}, 'D'])`, true], a: ['S','$gameVariables.setValue(82, this.time)'], d:[0,60]},
	],
    //moveJS: [[60, 60, "this.addTimelineEffect('S',[-1,4,5])"]]
  });
  if (i == 0) bulletId = shootText;
  // 副标题
  QJ.MPMZ.tl.BossNameshootText({
    ...bossTextStyle,
    text: subtitle,
    x: 960,
	y: subtitlePosY,
    fontSize: 34,
	oeid: oeid,
    outlineWidth: 1,
    // 贴图默认按文字紧贴裁(高 47)，黑影会在四边被切出硬边，留足边距
    width: 1920,
    height: 100,
	z: extra.z ?? "A",
	existData: [
	   {t: ['S', `!$gameMap.event(${oeid})?._Immortality && $gameSelfSwitches.value([$gameMap.mapId(), ${oeid}, 'D'])`, true], d:[0,60]},
	]
  });
 }
  // 血量值显示
  if ($gameMap.chahuiMapTemp.canShowEnemyHP) {
      QJ.MPMZ.tl.ShowBossHPNumber.call(this, {HP});
  }

  // 追加血量监听和特殊机制
    setTimeout(() => {
		  let bullet = $gameMap._mapBulletsQJ[bulletId];
		  if (!bullet) return;
		  let bidList = $gameMap.getGroupBulletListQJ('boosBar');
		  bullet.addMoveData("F",[10,10,QJ.MPMZ.tl.ex_BossHealthCheck,[oeid,bidList]]);
		  // 支配者
		  if (Number(eid) == 40) {
		     bullet.addMoveData("F",[10,10,QJ.MPMZ.tl.rulerTentacleMoveSet,[{RulerHpListener:Number(oeid)}]]);
		  }		  
		  // 妹抖兔
		  if (Number(eid) == 59) {
		     bullet.addMoveData("F",[10,10,QJ.MPMZ.tl.MaidBunnyActionListener]);
		  }        		  
    }, 100); 
  // BOSS遭遇成就  
  setTimeout(() => chahuiUtil.unlockSpecificAchievement("BossFirstAppearance"), 600); 
 
};

// BOSS血量数值显示
// 字体和颜色跟 BOSS 名一致(QJ.MPMZ.tl.bossTextStyle)。名字和副标题各叠两层黑影，
// 数字只有一个子弹，单层浓度提到 88% 才和它们一样深。
// 文字靠左画(textAlign 4)，贴图左边缘会切掉黑影：前面垫两个空格(Isego 空格 0.3 字宽)
// 留出余量，子弹再左移 10 像素，数字的位置与原来一致。
QJ.MPMZ.tl.bossHpNumberImg = function(HP) {
    return [
        "T",
        {
            ...QJ.MPMZ.tl.bossTextStyle(),
            text: "  " + HP,
            arrangementMode: 0,
            fontSize: 28,
            outlineWidth: 1,
            fontItalic: false,
            width: 640,
            height: 100,
            textAlign: 4,
            lineWidth: 0,
            lineColor: "#ffffff",
            lineRate: 1.0,
            backgroundColor: null,
            backgroundOpacity: 1,
            shadowColor: "rgba(0,0,0,0.88)",
            shadowOffsetX: 0,
            shadowOffsetY: 0
        }
    ];
};

QJ.MPMZ.tl.ShowBossHPNumber = function(extra = {}) {
    
    if (extra.refresh) {
        let HP = $gameSelfVariables.value([$gameMap.mapId(), this.data.eid, 'HP']);
        if (HP === this.data.bossHP) return;
        if (HP <= 0) {
            this.setDead({ t: ["Time", 0], d: [0, 30] });
            return;
        }
        // 记下已画的值，否则第一次掉血后每 30 帧都会重画一遍
        this.data.bossHP = HP;
        this.changeAttribute("img", QJ.MPMZ.tl.bossHpNumberImg(HP));
        return;
    }


    const eid = this._eventId;
    const HP = extra.HP || 1000;

    const zoom = 2;
    const posX = 1100 / zoom;
    const posY = 248 / zoom;
    const Scale = 1 / zoom;

    QJ.MPMZ.Shoot({
        img: QJ.MPMZ.tl.bossHpNumberImg(HP),
        groupName: ['BossHPNumber'],
        position: [["S", posX], ["S", posY]],
        initialRotation: ["S", 0],
        imgRotation: ["S", 0],
        opacity : '0|0~120/1~99999999|1',
        moveType: ["S", 0],
        z: "A",
        scale: Scale,
        onScreen: true,
        anchor: [1, 1],
        existData: [],
        eid,
        bossHP: HP,
        moveF: [
            [30, 30, QJ.MPMZ.tl.ShowBossHPNumber, [{refresh: true}]]
        ]
    });
};


QJ.MPMZ.tl.BossNameshootText = function (opts) {
  opts = opts || {};
  var z = 2;
  var autoScale = (opts.autoScale !== false);     // 默认自动适配缩放

  var sx = autoScale ? (opts.x / z) : (opts.x || 0);
  var sy = autoScale ? (opts.y / z) : (opts.y || 0);
  // 为移动动画预留空间
      sy -= 120;
  var scale = autoScale ? (1 / z) : (opts.scale != null ? opts.scale : 1);

  var textCfg = {
    text: String(opts.text || ""),
    arrangementMode: 0,
    textColor: opts.textColor || "#ffffff",
    fontSize: (opts.fontSize != null ? opts.fontSize : 28),
    outlineColor: (opts.outlineColor || "#ff1818"),
    outlineWidth: (opts.outlineWidth != null ? opts.outlineWidth : 1),
    fontFace: (opts.fontFace || "Noto Sans JP Black"),
    fontItalic: !!opts.fontItalic,
    fontBold: (opts.fontBold !== false),          // 默认加粗
    width: (opts.width != null ? opts.width : -1),
    height: (opts.height != null ? opts.height : -1),
    textAlign: (opts.textAlign != null ? opts.textAlign : 5),
    lineWidth: 0,
    lineColor: "#ffffff",
    lineRate: 1.0,
    backgroundColor: null,
    backgroundOpacity: 1,
    shadowBlur: (opts.shadowBlur != null ? opts.shadowBlur : 5),
    shadowColor: (opts.shadowColor || "#ff0000"),
    shadowOffsetX: (opts.shadowOffsetX || 0),
    shadowOffsetY: (opts.shadowOffsetY || 0),
	BossIndex: (opts.BossIndex|| 1),
  };

  let bullet = QJ.MPMZ.Shoot({
    img: ['T', textCfg],
    position: [['S', sx], ['S', sy]],
	groupName: ['boosBar'],
    initialRotation: ['S', 180],
    imgRotation: ['S',0],
    opacity: (opts.opacity != null ? opts.opacity : '0|0~120/1~99999999|1'),
    moveType: ['S', '0|2~120/0~99999999|0'],
    z: (opts.z || "A"),
    scale: scale,
	oeid: opts.oeid,
	BossIndex: opts.BossIndex,
    onScreen: true,
    anchor: (opts.anchor || [0.5, 0.5]),
    existData: (opts.existData || []),
  });
  return bullet.index;
  
};


//BOSS血量监听
QJ.MPMZ.tl.ex_BossHealthCheck = function(EID,bidList) {
	
	 if (!EID) return;
	 
	 let currentHp = $gameSelfVariables.value([$gameMap.mapId(), EID, "HP"]);
	 this._recordHP = this._recordHP || currentHp;

	 if (currentHp < this._recordHP) {
		let value =  this._recordHP - currentHp;		 
		this._recordHP = currentHp;
		
		if (value < 200) return;
		
		if (bidList) {
			let angle = Math.randomInt(360);
			let distance = 1 + Math.randomInt(4);
    		bidList.forEach(function(bid) {
        		let bullet = $gameMap._mapBulletsQJ[bid];
				if (bullet) {
				    bullet.addTimelineEffect('S',[angle,distance,4]);
				}
    		});			
		}
	 }
	 
};

// BOSS皇冠-王权征令
QJ.MPMZ.tl.RoyalDecreeMark = function(extraData = {offsetX: 0, offsetY: 0, scale: 1}) {

    if (extraData.refresh) {
	  let eid   = this.data.eid;
	  let user  = $gameMap.event(eid); 
	  if (!user) {
		  this.setDead({ t: ["Time", 0] }); 
		  return;
	  }
	  let isDead = $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D']);
	  if (!isDead) return;
	  if (!user.drill_EFOE_isPlaying()) return;
	  // 无伤逃跑
	  if (user.NoDamageEscape) {
		  this.setDead({ t: ["Time", 0], d: [0, 20] });
		  return;
	  }
	  // 在岸上无力化
	  if (user.CannotEscape) {	  
	      QJ.MPMZ.tl.RoyalDecreeMark.call(this, {checkDrops:true});
		  this.setDead({ t: ["Time", 0], d: [0, 20] });
	  }
	  this.setDead({ t: ["Time", 0] });
	  return;	
	}
	
	if (extraData.checkDrops) {
	  let eid    = this.data.eid;
	  let target = $gameMap.event(eid);
	  if (!target || QJ.MPMZ.tl.ex_checkFehuKill(eid)) return;
	  let chance = 0.05;
	  if (target._interruptSleep) chance += 0.15;
	  let regionId = $gameMap.regionId(Math.round(this.x/48), Math.round(this.y/48));
	  if (regionId !== 8) chance += 0.3;
	  if (chance < Math.random()) return;
      let item   = $dataArmors[80];
      dingk.Loot.getMapDrops(target,item);
	  AudioManager.playSe({ name: "キラン☆キラーン 派手なインパクト3", volume: 80, pitch: 100, pan: 0 });	
	  return;
	}
	
    let eid     =  this._eventId;
	let offsetX = extraData.offsetX;
	let offsetY = extraData.offsetY;
	let scale   = extraData.scale;
    let posX    = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenShootXQJ()+${offsetX}:0`;
    let posY    = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenShootYQJ()+${offsetY}:0`;
	
    QJ.MPMZ.Shoot({
		img: "Magic/RoyalDecreeMark[10,7]",
		groupName: ['RoyalDecreeMark'],
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        moveType:['D',true],
		anchor:[0.5,0.5],
		scale: scale,
		eid: eid,
		opacity: "0|0~40/1~999999|1",
		imgRotation:['S',0],
		collisionBox:['C', 1],
		timeline:['S',0,120,[0,4,60]],
        existData:[
        ],
		moveF: [
		   [15,15,QJ.MPMZ.tl.RoyalDecreeMark,[{refresh:true}]]
		]
    });	
	
};
	

//兔子洞-出现
QJ.MPMZ.tl.rabbitHoleAppear = function(target, offsetX = 0, offsetY = 0, z = 1) {  
   
   if (!target) return;
   AudioManager.playSe({ name: "Push", volume: 70, pitch: 70, pan: 0 });
   let scale = 0.75;   
   let posX = 0;
   let posY = 0;
   
   if (target instanceof Game_Event || target instanceof Game_Player) {   
      posX = target.screenBoxXShowQJ() + offsetX;
      posY = target.screenBoxYShowQJ() + offsetY;
   } else {
      if ( Object.getPrototypeOf(target) == Object.prototype ) {
         posX = target.x + offsetX;
		 posY = target.y + offsetY;
	  }		  
   }
	 
   QJ.MPMZ.Shoot({
        img:'pipofm-groundeffect05[5,4,4]',
		position:[["S",posX],["S",posY]],
        initialRotation:['S',0],
		groupName:["rabbitHole"],
		scale:scale,
		opacity:1,
		anchor:[0.5,0.54],
        moveType:['S',0],
		z:z,
		existData:[
           {t:['Time',76]},
        ],
        collisionBox:['E', 46, 20],
		//collisionBox:['S', 48, 0, 60],
		moveF:[[74,999,QJ.MPMZ.tl.rabbitHoleEffect,["start"]]]
    });
	  	  
};

QJ.MPMZ.tl.rabbitHoleEffect = function(initialize) {  
   if (initialize && initialize === "refresh") {
     let hp = this.data.hp || 100;
	 if (hp > 0) return false;
     let posX    = this.inheritX();	
     let posY    = this.inheritY();
	 if ( QJ.MPMZ.rangeAtk([['S', posX],['S', posY]],['G','BOSS'],[],['C',8]).length > 0) { 
	     this.data.hp = 10;
	     return false;
	 }
	 return true;
   }

   if (initialize && initialize === "start") {   
    let posX    = this.inheritX();	
    let posY    = this.inheritY();
    let scale   = this.scaleX;	
	let z       = this.data.z;
    let rabbitHole = QJ.MPMZ.Shoot({
        img:'pipofm-groundeffect05',
		position:[["S",posX],["S",posY]],
	    initialRotation: ['S', 0],
        imgRotation: ['S', 0],
		groupName:["rabbitHole","Destructible","rabbitHoleEffect"],
		scale:scale,
		hp: 120,
		opacity:1,
		anchor:[0.5,0.54],
        moveType:['S',0],
		z:z,
		existData:[
           //{t:['Time',78]},
		   {t:['F',QJ.MPMZ.tl.rabbitHoleEffect,["refresh"],true], a:['F',QJ.MPMZ.tl.rabbitHoleDisappear,["needSE"]]},
		   {t:['B',["playerFeet"]],a:['C',134,[-1]],p:[-1,false,true],c:['S',"QJ.MPMZ.tl.ex_playerFallCheck('rabbitHole')"]},
		   {t:['G',['"object"','starDoor']],a:['F',QJ.MPMZ.tl.rabbitHoleSwallow],p:[-1,false,true],c:['T',0,60,true],cb:['E',52, 26]},
        ],
        collisionBox:['E', 46, 20],
		//moveF:[[180,180,QJ.MPMZ.tl.rabbitHoleJackBomb]]
      });
   }
};

// 兔子洞吞掉 object/starDoor 组的事件(交给公共事件 134 演出坠落)。
// 妹抖兔BOSS本体(1号图59号复制出来的事件)无论如何都不吞:
// 被点金术变成黄金后受体组会换成 object,不排除就会掉进自己脚下的洞,血条和洞都留在场上软锁。
QJ.MPMZ.tl.rabbitHoleSwallow = function(args = {}) {
   const target = args.target;
   if (!(target instanceof Game_Event)) return;
   const sourceMapId   = Number(target._sourceMapId ?? $gameMap.mapId());
   const sourceEventId = Number(target._sourceeventId ?? target.eventId());
   if (sourceMapId === 1 && sourceEventId === 59) return;
   // 与 QJ 的 ['C',134] 动作传参一致
   $gameMap.steupCEQJ(134, target.eventId(), {
      bulletId: this.index,
      ifPierce: args.ifPierce,
      ifRebound: args.ifRebound,
      targetId: target.eventId(),
      sendValue: []
   }, {});
};

// 召唤了妹抖兔BOSS的巨大化胡萝卜：1号图60号复制出来、停在第2页(A开、B/D关)。
// 不能按「巨大化胡萝卜」标签取第一个：标签换页不清，拔完的奖励胡萝卜停在第4页(土堆)也带着它，
// 还会因 needMemory 跟存档留到雨天。第二场起洞会开到旧土堆下面，新胡萝卜没被吞，战后出现两根。
QJ.MPMZ.tl.getMaidBunnySummonerCarrots = function() {
   const mapId = $gameMap.mapId();
   return $gameMap.events().filter(event => {
      if (!event || event._erased) return false;
      if (Number(event._sourceMapId) !== 1 || Number(event._sourceeventId) !== 60) return false;
      const eid = event.eventId();
      return $gameSelfSwitches.value([mapId, eid, 'A']) &&
             !$gameSelfSwitches.value([mapId, eid, 'B']) &&
             !$gameSelfSwitches.value([mapId, eid, 'D']);
   });
};

// 开战时在召唤者胡萝卜脚下开洞(59号第1页末尾调用)，胡萝卜第2页检测到洞后自己缩小消失
QJ.MPMZ.tl.hideMaidBunnySummonerCarrots = function() {
   for (const carrot of QJ.MPMZ.tl.getMaidBunnySummonerCarrots()) {
      QJ.MPMZ.tl.rabbitHoleAppear(carrot, 0, -3, "E");
   }
};

// 兜底(奖励胡萝卜出现时调用)：召唤者胡萝卜还没被洞吞掉，比如点金术开战即杀，
// 第3页只等 60 帧就删洞，脚下的洞还在播出现动画(74 帧才长成)就没了。
// 放一个隐形的 rabbitHoleEffect 判定让它照第2页原流程缩小消失；不带 rabbitHole 组，
// 紧接着的删洞不会删到它，30 帧后自己消失(第2页每 15 帧检查一次)。
QJ.MPMZ.tl.dismissMaidBunnySummonerCarrots = function() {
   for (const carrot of QJ.MPMZ.tl.getMaidBunnySummonerCarrots()) {
      QJ.MPMZ.Shoot({
         img: "null1",
         groupName: ["rabbitHoleEffect"],
         summonerCarrotMarker: true,
         position: [["S", carrot.screenBoxXShowQJ()], ["S", carrot.screenBoxYShowQJ() - 3]],
         initialRotation: ['S', 0],
         moveType: ['S', 0],
         collisionBox: ['E', 46, 20],
         existData: [{t: ['Time', 30]}]
      });
   }
};

// 兔子洞投掷炸弹
QJ.MPMZ.tl.rabbitHoleJackBomb = function() { 
   
   let bid = this.index;
   if (QJ.MPMZ.rangeAtk([['B', bid],['B', bid]],['G','BOSS'],[],['C',20]).length > 0) return
   
   let posX = this.x / 48;
   let posY = this.y / 48;
   // 通用爆弹模板,弹跳出场(生成时隐形,模板第 1 页淡入)
   let eid = QJ.MPMZ.tl.ex_spawnBomb(posX, posY, { mode: 'bounce' });
   if (eid == null) return;
   
   let angle = Math.randomInt(360);
   if (Math.random() > 0.3) {
	   let tarX = $gamePlayer._x;
	   let tarY = $gamePlayer._y;
	   angle = QJ.calculateAngleByTwoPointAngle(posX, posY, tarX, tarY);
   }
   
   let dis = 1.5 + (2 * Math.random());
   QJ.MPMZ.tl.ex_jumpWithAngle(eid, angle, dis);
   AudioManager.playSe({ name: "Jump2", volume: 50, pitch: 80 + Math.randomInt(40), pan: 0 });
	  
   
};

// 兔子洞消失
QJ.MPMZ.tl.rabbitHoleDisappear = function(initialize, returnPoint) {  

    if (initialize === "summonCarrot") {
        QJ.MPMZ.tl.dismissMaidBunnySummonerCarrots();

        const trySpawnCarrot = (pixelX, pixelY) => {
            if (!Number.isFinite(pixelX) ||
                !Number.isFinite(pixelY)) {
                return false;
            }

            const tileX = pixelX / 48;
            const tileY = pixelY / 48;
            const mapX = Math.floor(tileX);
            const mapY = Math.floor(tileY);

            if (!$gameMap.isValid(mapX, mapY)) return false;

            // 保留原来的地形限制。
            const regionId = $gameMap.regionId(mapX, mapY);
            if (![0, 5, 15].includes(regionId)) return false;

            // 保留原来的胡萝卜显示位置偏移。
            const eid = $gameMap.spawnEventQJ(
                1, 60,
                tileX - 0.5,
                tileY - 0.4,
                true
            );

            const carrot = $gameMap.event(eid);
            if (!carrot) return false;

            carrot._opacity = 0;
            carrot.drill_EFIE_playShowingEnlarge(60, 1, false);

            AudioManager.playSe({
                name: "Jump2",
                volume: 80,
                pitch: 80 + Math.randomInt(40),
                pan: 0
            });

            return true;
        };

        // 第一优先：死亡时保存的位置。
        if (returnPoint &&
            returnPoint.mapId === $gameMap.mapId() &&
            trySpawnCarrot(returnPoint.x, returnPoint.y)) {
            return;
        }

        // 兜底：死亡位置不适合生成时，再查找其他洞。
        for (const id of $gameMap.getGroupBulletListQJ("rabbitHoleEffect")) {
            const hole = $gameMap._mapBulletsQJ[id];
            if (!hole || hole.dead || hole.data?.summonerCarrotMarker) continue;

            if (trySpawnCarrot(hole.x, hole.y)) {
                return;
            }
        }

        // 最终兜底：使用固定地图坐标，不检查洞口区域或套用洞口偏移。
        const fallbackId = $gameMap.spawnEventQJ(1, 60, 13, 14, true);
        const fallbackCarrot = $gameMap.event(fallbackId);

        if (fallbackCarrot) {
            fallbackCarrot._opacity = 0;
            fallbackCarrot.drill_EFIE_playShowingEnlarge(60, 1, false);

            AudioManager.playSe({
                name: "Jump2",
                volume: 80,
                pitch: 80 + Math.randomInt(40),
                pan: 0
            });
        } else {
            console.warn(
                "[兔子BOSS] 地图中央兜底生成胡萝卜失败。",
                returnPoint
            );
        }
        return;
    }

    if (initialize && initialize === "needSE") {
		AudioManager.playSe({ name: "Push", volume: 30, pitch: 100, pan: 0 });
    }
	
    if (
      !(this instanceof Game_QJBulletMZ) &&
      !(this instanceof Game_QJLaserMZ) &&
      Object.getPrototypeOf(this) !== Object.prototype
    ) {
      return;
    }

    let posX    = this.inheritX();	
    let posY    = this.inheritY();
    let scale   = this.scaleX;	
	let z       = this.data.z;	 
       QJ.MPMZ.Shoot({
        img:'pipofm-groundeffect05_alt[5,4,4]',
		position:[["S",posX],["S",posY]],
        initialRotation:['S',0],
		//groupName:["rabbitHole"],
		scale:scale,
		opacity:1,
		anchor:[0.5,0.54],
        moveType:['S',0],
		z:z,
		existData:[
           {t:['Time',79]},
        ],
        collisionBox:['E', 58, 24],
      });
	  	  
};

// 连续召唤兔子洞
QJ.MPMZ.tl.spawnRabbitHoleChain = function(initialize) {

   if ( initialize && initialize === "start" ) {
	let eid = this._eventId; 
    let time = 240 + Math.randomInt(180);
    let deadCode = `!$gameMap.event(${eid}) || $gameMap.event(${eid})._IsDisabledCounter > 0`;	
    QJ.MPMZ.Shoot({
		groupName: ['spawnRabbitHole'],
        initialRotation: ['S', 0],
        position: [['E',eid], ['E',eid]],
        moveType: ['S', 0],
        existData: [
	       { t: ['Time', time] },
		   { t: ['S', deadCode,true], a:['S',`if ($gameMap.event(${eid})) {
			                                     $gameMap.event(${eid})._skillInterrupted = true;
		                                       }`]},
		   // BOSS 死了就别再刷洞：链寿命 240~420 帧，开战即杀时死亡演出删洞之后刷的洞会永久留在地图上
		   { t: ['S', `$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`, true] },
	    ],
		chance: 12,
	    moveF: [
	       [30,30,QJ.MPMZ.tl.spawnRabbitHoleChain,["spawn"]]
	   ]
    });
	return;
   }	

	
   if ( initialize && initialize === "spawn" ) {
     function randPointInCircle(cx, cy, R) {
       const a = Math.random() * Math.PI * 2;   // 随机角度
       const r = Math.sqrt(Math.random()) * R;  // 半径要开方，保证均匀分布
       const x = Math.round(cx + r * Math.cos(a));
       const y = Math.round(cy + r * Math.sin(a));
       return { x, y };
     }
	 
	 const playerX = $gamePlayer.screenBoxXShowQJ();
	 const playerY = $gamePlayer.screenBoxYShowQJ();
     const p = randPointInCircle(playerX, playerY, 350);
	 
	 const tileX = (p.x / 48) + $gameMap.displayX() - 0.5;
	 const tileY = (p.y / 48) + $gameMap.displayY() - 0.5;
	 const regionId = $gameMap.regionId(tileX, tileY);
     if ( QJ.MPMZ.rangeAtk([['S', p.x],['S', p.y]],['B','rabbitHole'],[],['C',40]).length == 0 && ![3,255].includes(regionId)) {
		 QJ.MPMZ.tl.rabbitHoleAppear(p);
	 } else if (this.data.chance > 0) {
        this.data.chance -= 1;		 
		QJ.MPMZ.tl.spawnRabbitHoleChain.call(this, "spawn");		
	 }
   }
   
   if ( initialize && initialize === "spawnJackBomb" ) {
	 
	 const playerX = $gamePlayer.screenBoxXShowQJ();
	 const playerY = $gamePlayer.screenBoxYShowQJ();	 
	 const list = QJ.MPMZ.rangeAtk([['S', playerX],['S', playerY]],['B','rabbitHole'],[],['C',80]);
	 if (list.length > 0) {
		 list.forEach(function(bullet) {
			 if (Math.random() > 0.7) return; 
			 if (bullet) {
				 QJ.MPMZ.tl.rabbitHoleJackBomb.call(bullet);
			 }			 
		});
	  }
   }   
};


// 随机切换兔子洞
QJ.MPMZ.tl.randomSwitchRabbitHole = function (initialize) {

  if (initialize && initialize === "check") {
    const eid  = this._eventId;
    const base = 0.1;
    const dis  = $gamePlayer.calcDistance(eid);

    // dis=600 → t=0；dis=0 → t=1
    const t = Math.max(0, Math.min(1, 1 - dis / 600));
    let chance = base + (0.8 - base) * t;
    chance = Math.min(chance, 0.99);

    return Math.random() < chance;
  }

  // BOSS进行兔子洞传送
  if (initialize && initialize === "switch") {
    const listRaw = $gameMap.getGroupBulletListQJ("rabbitHoleEffect") || [];
    const bidRaw  = $gameSelfVariables.get(this, "rabbitHole");

    // 统一成字符串比较、去空并去重
    const list = [...new Set(listRaw.filter(v => v != null).map(String))];
    const cur  = String(bidRaw);

    // 排除当前的兔子洞
    let pool = list.filter(id => id !== cur);
    if (pool.length === 0) return;

    // 打乱顺序（Fisher–Yates）
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    // 选一个存在且未触发追踪(_moved=false)的洞
    let chosen = null;
    let bullet = null;
    while (pool.length > 0) {
      const id = pool.pop();
      const b  = $gameMap._mapBulletsQJ[id];
      if (b && !b._moved) {
        chosen = id;
        bullet = b;
        break;
      }
    }
    if (!bullet) return; 

    // 更新记录 & 切换位置
    $gameSelfVariables.set(this, "rabbitHole", chosen);
    const xx = (bullet.x - 25) / 48;
    const yy = (bullet.y -  9) / 48;
    $gameMap.event(this._eventId).setPosition(xx, yy);
    return;
  }

  // 随机选一个非当前洞，让它追踪玩家
  if (initialize && initialize === "track") {
    const bulletList = $gameMap.getGroupBulletListQJ("rabbitHoleEffect") || [];
    const bidRaw     = $gameSelfVariables.get(this, "rabbitHole");

    const listKeys = [...new Set(bulletList.filter(v => v != null).map(String))];
    const bidKey   = String(bidRaw);

    // 过滤掉当前兔子洞记录
    let candidates = listKeys.filter(k => k !== bidKey);
    if (candidates.length === 0) candidates = listKeys.slice();

    let randomKey = null;
    while (candidates.length > 0) {
      const i   = Math.floor(Math.random() * candidates.length);
      const key = candidates.splice(i, 1)[0];
      const bullet = $gameMap._mapBulletsQJ[key];
      if (bullet) {
        randomKey = key;
        AudioManager.playSe({ name: "Magic2", volume: 80, pitch: 60, pan: 0 });
        bullet.changeAttribute("moveType", ["TB", "playerFeet", 1, 6, 12]);
        bullet._moved = true;
        bullet.addExistData({
          t: ["B", ["playerFeet"]],
          a: ["F", QJ.MPMZ.tl.rabbitHoleDisappear, ["needSE"]]
        });
        break;
      }
    }

    if (!randomKey) {
      console.warn("没有可用的兔子洞可选（可能都失效了）");
    }
    return;
  }

  // —— 玩家掉进兔子洞—— 
  if (initialize && initialize === "playerFall") {
	  
	function playerFallIntoAir() {
	  // 被送到了空中
      let labelName = "FallIntoAir";
      for (let i = 0; i < this._list.length; i++) {
        let command = this._list[i];
        if (command.code === 118 && command.parameters[0] === labelName) {
           this.jumpTo(i);
           break;
        }
      }		
	}			  
    const list = $gameMap.getGroupBulletListQJ("rabbitHole") || [];
    if (list.length > 1) {		
	  // 小概率还是被送去了空中		
	  if(Math.random() > 0.9) {
		playerFallIntoAir.call(this);  
        return;
	  }		  
      const bid         = this.bulletId;
      const candidates  = list.filter(v => v !== bid);
      const randomValue = candidates[Math.floor(Math.random() * candidates.length)];
      const bullet      = $gameMap._mapBulletsQJ[randomValue];

      if (bullet) {
        const xx = bullet.x / 48;
        const yy = bullet.y / 48;
        $gamePlayer.setPosition(xx, yy);
      }

      // 复原镜头位置
      drowsepost.camera.zoom($gameScreen.zoomScale(), 20, -1);
    } else {
	  playerFallIntoAir.call(this);   
    }
    return;
  }
};



// 妹抖兔BOSS行为监听
QJ.MPMZ.tl.MaidBunnyActionListener = function() {
	
	
	let eid = this.data.oeid;
	let bid = $gameSelfVariables.value([$gameMap.mapId(), eid, 'rabbitHole']);
	if (this.time % 60 > 50) {
		let posX = $gameMap.event(eid)?.screenBoxXShowQJ() || 0;
		let posY = $gameMap.event(eid)?.screenBoxYShowQJ() || 0;
		let check = QJ.MPMZ.rangeAtk([['S', posX],['S', posY]],['B','rabbitHole'],[],['C',4]);
		if (check.length > 0) {
			let newId = check[0].index;
		   // 记录值不匹配时需及时更新兔子洞ID	
		   if (newId !== bid) {
			  bid = newId; 
		      $gameSelfVariables.setValue([$gameMap.mapId(), eid, 'rabbitHole'], newId);
		   }
		}
	}
	
	let bullet = $gameMap._mapBulletsQJ[bid];
	// 妹抖兔待着的洞被破坏
	if (!bullet) {
		if ($gameMap.drill_COET_getEventsByTag_direct("妹抖兔").length > 0) {
			
		}
	}
};

// 胡萝卜导弹攻击模式
QJ.MPMZ.tl.carrotMissileAttack = function(initialize) {


   if (initialize && initialize === "MissileDropStart") {
   let offsetX = 100;  
   let offsetY = 360 + Math.randomInt(200);
   let angle = 90;   
   let posX = $gamePlayer.screenShootXQJ() - offsetX;
   let posY = $gamePlayer.screenShootYQJ() - offsetY;
   
   if (Math.random() > 0.5) {
	   posX  = $gamePlayer.screenShootXQJ() + offsetX;
	   angle = 270;
   }
   
   QJ.MPMZ.Shoot({
		position:[['S',posX],['S',posY]],
        initialRotation:['S',angle],
		imgRotation:['S',0],
		moveType:["S", '0|2~180/15~999|15'],
        existData:[ 
		    {t: ['Time', 150]}  
		],
		offsetX: offsetX,
		offsetY: offsetY,
        moveF: [
		    [0,15,QJ.MPMZ.tl.carrotMissileAttack,["MissileDrop"]]
		]
    });	
	
	return;
  }
  
  if (initialize && initialize === "MissileDrop") { 	  
  let posX = this.inheritX();
  let posY = this.inheritY(); 
  let angle = this.inheritRotation();
  let tarX = posX - this.data.offsetX;
  if (angle > 90)  tarX = posX + this.data.offsetX;
  var tarY = posY + this.data.offsetY + 32;  
  let peakRate = 0.5;
  let targetY = tarY + $gameMap.displayY() * 48;
  let { time, xExp, yExp } = QJ.MPMZ.tl.BulletMissileDropFormula(posX, posY, tarX, tarY, peakRate, 4, 40, 40);
  // 胡萝卜导弹
  let carrot = QJ.MPMZ.Shoot({
        img:'carrotMissle', 
		groupName:["carrotBomb","Stoppable"],
		position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
		scale:1,
		bombType: 1,
		anchor:[0.5,1],
		collisionBox: ['R', 18, 80],
		opacity:'0|1~${time-1}|1~999|0',
        imgRotation:['S',0],
		moveType:["F", xExp, yExp],
        existData:[ 
		    // {t: ['Time', time], a:['F',QJ.MPMZ.tl.ex_enemy_carrotThrowEffect,[0,4]]}  
			{t: ['Time', time], a:['F',QJ.MPMZ.tl.ex_JackBomb]},
            {t: ['B', "rabbitHole"], a:["S","AudioManager.playSe({ name: 'Fall', volume: 70, pitch: 90+Math.randomInt(20), pan: 0 })"],d:[1,30,0], cb:['R', 4, 85], c:['S',`this.y >= ${targetY} - 4`]}			
		],
    });
   // 导弹的影子
   let scaleXY = carrot.scaleX * 0.66;
   let index = carrot.index;
   QJ.MPMZ.Shoot({
        img:'missile_shadow', 
		groupName:["Stoppable"],
		position:[['S',posX],['S',tarY]],
        initialRotation: ['S', 0],
		scale:`0|0~${time}/${scaleXY}~999|${scaleXY}`,
        imgRotation:['S',180],
		moveType: ["F", '0', yExp],
		anchor:[0.5,1],
        existData:[ 
		    {t: ['BE', index]}  
		],

    });		
	AudioManager.playSe({ name: "Fall", volume: 50, pitch: 80, pan: 0 });
	return;
  }
   // 定点打击-自由落体
   if (initialize && initialize === "TargetedBombing") {
   let offsetX = 30;  
   let offsetY = 420 + Math.randomInt(240);
   let angle   = 180;   
   let posX    = $gamePlayer.screenBoxXShowQJ() - offsetX + Math.randomInt(60);
   let posY    = $gamePlayer.screenBoxYShowQJ() - offsetY;
   let tarY    = $gamePlayer.screenBoxYShowQJ() - 10 + Math.randomInt(32);
   let targetY = tarY + $gameMap.displayY() * 48;
   let { time, xExp, yExp } = QJ.MPMZ.tl.freeFallByTime(posY, tarY, 70);
   
   let carrot  = QJ.MPMZ.Shoot({
	    img:'carrotMissle', 
		groupName:["carrotBomb","Stoppable"],
		position:[['S',posX],['S',posY]],
        initialRotation:['S',180],
		imgRotation:['S',0],
		collisionBox: ['R', 18, 80],
		scale:1,
		bombType: 1,
		anchor:[0.5,1],
		opacity:'0|1~${time}|1~999|0',
		moveType:["F", yExp, "0"],
        existData:[ 
		    //{t: ['Time', time], a:['F',QJ.MPMZ.tl.ex_enemy_carrotThrowEffect,[0,4]]}  
			{t: ['Time', time], a:['F',QJ.MPMZ.tl.ex_JackBomb]},
			{t: ['B', "rabbitHole"], a:["S","AudioManager.playSe({ name: 'Fall', volume: 70, pitch: 90+Math.randomInt(20), pan: 0 })"],d:[1,30,0], cb:['R', 4, 85], c:['S',`this.y >= ${targetY} - 4`]}
		]
    });	
   // 导弹的影子
   time -= 4;
   tarY += 18;
   let scaleXY = carrot.scaleX * 0.66;
   let index = carrot.index;
   QJ.MPMZ.Shoot({
        img:'missile_shadow',
        groupName:["Stoppable"],		
		position:[['S',posX],['S',tarY]],
        initialRotation: ['S', 0],
		scale:`0|0~${time}/${scaleXY}~999|${scaleXY}`,
        imgRotation:['S',0],
		moveType: ["S", 0],
		anchor:[0.5,0.5],
        existData:[ 
		    {t: ['BE', index]}  
		],

    });		
	AudioManager.playSe({ name: "Fall", volume: 50, pitch: 80, pan: 0 });
	return;
  }  

   // 沙皇核弹
   if (initialize && initialize === "TsarCarrotNuke") {
   let offsetX = 30;  
   let offsetY = 420 + Math.randomInt(240);
   let angle   = 180;   
   let posX    = $gamePlayer.screenBoxXShowQJ() - offsetX + Math.randomInt(60);
   let posY    = $gamePlayer.screenBoxYShowQJ() - offsetY;
   let tarY    = $gamePlayer.screenBoxYShowQJ() - 10 + Math.randomInt(32);
   let targetY = tarY + $gameMap.displayY() * 48;
   let { time, xExp, yExp } = QJ.MPMZ.tl.freeFallByTime(posY, tarY, 120);
   
   let carrot  = QJ.MPMZ.Shoot({
	    img:'carrotMissle', 
		groupName:["carrotBomb","Stoppable"],
		position:[['S',posX],['S',posY]],
        initialRotation:['S',180],
		imgRotation:['S',90],
		collisionBox: ['R', 18, 80],
		scale:12,
		bombType: 1,
		anchor:[0.75,0.5],
		opacity:'0|1~${time}|1~999|0',
		moveType:["F", yExp, "0"],
        existData:[ 
		    //{t: ['Time', time], a:['F',QJ.MPMZ.tl.ex_enemy_carrotThrowEffect,[0,4]]}  
			{t: ['Time', time], a:['C',306]},
			{t: ['B', "rabbitHole"], a:["S","AudioManager.playSe({ name: 'Fall', volume: 70, pitch: 90+Math.randomInt(20), pan: 0 })"],d:[1,30,0], cb:['R', 4, 85], c:['S',`this.y >= ${targetY} - 4`]}
		]
    });	
   // 导弹的影子
   time -= 4;
   tarY += 18;
   let scaleXY = carrot.scaleX * 0.66;
   let index = carrot.index;
   QJ.MPMZ.Shoot({
        img:'missile_shadow',
        groupName:["Stoppable"],		
		position:[['S',posX],['S',tarY]],
        initialRotation: ['S', 0],
		scale:[`0|0~${time}/${2.2*scaleXY}~999|${2.2*scaleXY}`,`0|0~${time}/${scaleXY}~999|${scaleXY}`],
        imgRotation:['S',0],
		moveType: ["S", 0],
		anchor:[0.5,0.5],
        existData:[ 
		    {t: ['BE', index]}  
		],

    });		
	AudioManager.playSe({ name: "Fall", volume: 50, pitch: 80, pan: 0 });
	return;
  }
  
};


// 冲撞攻击box
QJ.MPMZ.tl.ex_dashCollisionBulletGeneration = function(damage, collisionBox) {
    let eid = this._eventId;
    QJ.MPMZ.Shoot({
        img: "null1",
        position: [['E', eid], ['E', eid]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['D', true],
        collisionBox: ['C', 25],
        existData: [
            { t: ['Time', 20] },
            { t: ['P'], a: ['F', QJ.MPMZ.tl.ex_dashCollisionBulletHitEffect], p: [-1, false, true] },
            { t: ['P'], a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [damage, 1, 0, 0]] }
        ]
    });
};

// 冲撞攻击演出
QJ.MPMZ.tl.ex_dashCollisionBulletHitEffect = function() {
    let posX = this.inheritX();
    let posY = this.inheritY();

    QJ.MPMZ.Shoot({
        img: "animehit[5,4]",
        position: [['S', posX], ['S', posY]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        scale: 0.6,
        collisionBox: ['C', 1],
        z: "MF_UG",
        existData: [
            { t: ['Time', 19] }
        ]
    });
};

// 冲撞攻击移动路线
QJ.MPMZ.tl.ex_dashAttackPath = function(initialize,angle) {

  if (initialize && initialize === "start") {
    this._moveSpeed = 0;	  
    let angle = this.calcDeg($gamePlayer);
    let eid = this._eventId;  
    let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ()||0`;
    let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ()||0`;
    let deadCode = `let target = $gameMap.event(${eid});
                    if (target) {
                        target._skillFailed = true;
                    }`;

  
    QJ.MPMZ.Shoot({
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        moveType:['D',true],
        collisionBox:['C',26],
        eid:eid,
        existData:[ 
        {t:['Time',25],a:["S",deadCode]},
        {t:['P'],a:["F",QJ.MPMZ.tl.ex_enemy_AsabaDashCombo,["start",eid]]}
        ],
        moveF:[
        [1,0,QJ.MPMZ.tl.ex_dashAttackPath,["move",angle]]
        ]
    });
    return;
  }

  if (initialize && initialize === "move") {
    let eid = this.data.eid;
    let target = $gameMap.event(eid);
    if (!target) return;
    target._moveSpeed = 72;
    target.dotMoveByDeg(angle);	
  }
};

//猫娘浅羽速攻投掷
QJ.MPMZ.tl._asabaThrowCfg = QJ.MPMZ.tl._asabaThrowCfg || (function() {
  const WEAPON_POOL = [1,2,3,8,9,10,11,12,13,14,15,16,17,18,19,20,21,27,36,42,51,53,60,62,63,70,80,81,82];

  // 魔法武器索引: attackType = 2
  const MAGIC_WEAPONS = new Set([15,16,17,19,42]);

  // 特效映射: weaponIndex -> [effect1, effect2]
  const EFFECT_MAP = {
    13: [5, 33],
    20: [5, 33],
    27: [5, 33],
    21: [6, 22],
    81: [6, 22],
    16: [7, 10],
    17: [8, 25],
    19: [8, 25],
    15: [9, 10],
    51: [9, 25],
  };

  const SE_POOL = ["キックの素振り1","パンチの素振り2","パンチの素振り3"];

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function hasStarDoor() {
    const list = $gameMap.drill_COET_getEventsByTag_direct("星之门");
    return list && list.length > 0;
  }

  return {
    WEAPON_POOL,
    MAGIC_WEAPONS,
    EFFECT_MAP,
    SE_POOL,
    pick,
    hasStarDoor,
  };
})();

QJ.MPMZ.tl.ex_enemy_AsabaWeaponThrow = function() {
  // 兼容一些“脱离事件对象直接调用”的情况
  if (!this) return;

  const cfg = QJ.MPMZ.tl._asabaThrowCfg;
  let effect1,effect2;
  // 随机武器
  const weaponIndex = cfg.pick(cfg.WEAPON_POOL);
  const weaponData = $dataWeapons && $dataWeapons[weaponIndex];
  if (!weaponData) return;

  const weaponDamage = (weaponData.params[2] || 0) + (weaponData.params[4] || 0);
  const weaponImg = "weapon/weapon" + weaponIndex;

  // 攻击类型
  const attackType = cfg.MAGIC_WEAPONS.has(weaponIndex) ? 2 : 1;

  // 特效覆盖
  const mapped = cfg.EFFECT_MAP[weaponIndex];
  if (mapped) {
    effect1 = mapped[0];
    effect2 = mapped[1];
  }

  // 发射起点
  const posX = this.screenShootXQJ();
  const posY = this.screenShootYQJ() - 5;

  // 锁定目标
  // 有星之门且概率满足 -> 朝 starDoor，否则朝玩家
  const target = (cfg.hasStarDoor() && Math.random() > 0.4)
    ? ['G','starDoor']
    : ['P'];

  // 弹道类型 + 存在时间
  const useTP = Math.random() > 0.75;
  const moveType = useTP ? ['TP', 12, 10, 12] : ['S','0|18~90/9~999|9'];
  const time = useTP ? 180 : 360;

  // 生成子弹
  const weapon = QJ.MPMZ.Shoot({
    img: weaponImg,
    position: [['S', posX], ['S', posY]],
    initialRotation: target,
    moveType: moveType,
    imgRotation: ['R', 32, true],
    collisionBox: ['R', 64, 8],
    scale: 0.8,
    existData: [
      { t: ['Time', time] },
      { t: ['R', [255]], c: ['S', 'this.time > 5'] },

      // 命中玩家
      {
        t: ['P'],
        a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [weaponDamage, attackType, effect1, effect2]],
        c: ['S', '!QJ.MPMZ.tl.ex_playerBulletPhasing()']
      },

      // 命中敌人/物体：同一套结算（打物件原来调用的 151 号公共事件已清空，碰到物件没有效果）
      {
        t: ['G', ['"enemy"', '"object"']],
		a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, {nonPlayerDamage:true, immuneItself: this._eventId, magicAttack:attackType>1,orbitingDamage:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:effect1,addedStatusChance:effect2*100}]],
        c: ['S', 'this.time > 24||this._countered']
      },

      // 星之门特殊处理
      { t: ['G', 'starDoor'], a: ['SS', 'C', true] },

      // 被 cancelEnemyBullet 之类击中则消失
      { t: ['B', 'cancelEnemyBullet'], d: [0, 10] },
    ],
    groupName: ['enemyBullet'],
  });

  // 音效
  const seName = cfg.pick(cfg.SE_POOL);
  const pitch = 95 + Math.randomInt(40);
  AudioManager.playSe({ name: seName, volume: 50, pitch: pitch, pan: 0 });

  return weapon;
};

// 萨卡班甲鱼王睡觉回复
QJ.MPMZ.tl.sacabambaspisSleepRecoverHP = function(initialize) {
	
	if (initialize && initialize === "sleep") {
        let eid = this.data.eid;
	    let currentHp = $gameSelfVariables.value([$gameMap.mapId(), eid, 'HP']);
	    let MHP = $gameSelfVariables.value([$gameMap.mapId(), eid, 'MHP']);
	    let name = 'enemyBleeding' + eid;
		let value = 1;
	    if ($gameMap.getGroupBulletListQJ(name).length == 0) { 
		   value = 5 + Math.randomInt(15);
	    }
		currentHp += value;
	    currentHp = Math.min(currentHp,MHP);
	    $gameSelfVariables.setValue([$gameMap.mapId(), eid, 'HP'], currentHp);
		if (currentHp < MHP) {
           QJ.MPMZ.Shoot({
               img: ['T', value, 0, '#06ff00', 12],
               position: [['S',this.inheritX()], ['S',this.inheritY()-72]],
               initialRotation: ['S', 0],
               imgRotation: ['F'],
               opacity: '0|1~90/0',
               moveType: ['S', '0|1~90/0.1~999|0.1'],
               existData: [{ t: ['Time', 90] }]
           });		
		}
		return;
	}
	
	if (initialize && initialize === "start") {	
	let eid  = this._eventId;
    let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
    let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() : $gameMap.displayY()`;
	let time = 360 + Math.randomInt(360);
    QJ.MPMZ.Shoot({
		img: "states/Regen[8,7]",
        position:[['S',posX],['S',posY]],
        moveType:['D',true],
		opacity:'0|0~90|0~60/1~9999|1',
        initialRotation:['S',0],
        imgRotation:['F'],
		anchor:[0.5,0.65],
		scale:2,
		eid: eid,
        collisionBox:['C',15],
        existData:[
            {t:['Time',time], d:[0,20]},
			{t:['S',`$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`,true]},
            {t:['B',[`enemyparalysis${eid}`,`enemyFreeze${eid}`,`enemyDizzy${eid}`]], a:['S',`let target = $gameMap.event(${eid});
			                                                                                  if (target) {
																								  target._interruptSleep = true;																								  
																								 }`], c:['S','this.time > 120']}
        ],
		moveF: [
		    [120,10,QJ.MPMZ.tl.sacabambaspisSleepRecoverHP,["sleep"]]
		],
		deadJS: [
		    `let target = $gameMap.event(${eid});
			 if (target) {
				 target._stopSleep = true;
			 }`
		]
    });
     return;
	}
	
	if (initialize && initialize === "escape") {
        let eid = this._eventId;
        let target = $gameMap.event(this._eventId);
		// 直接水遁
		if (target.NoDamageEscape) return;		
        target.drill_EASA_setEnabled( true );
        let condition = DrillUp.g_COFA_condition_list[7];
        let c_area = $gameMap.drill_COFA_getShapePointsWithCondition(Math.floor(target._x), Math.floor(target._y), "圆形区域", 4, condition);
        if (c_area.length > 0) {
        let p      = c_area[Math.floor(Math.random() * c_area.length)];
        let xPlus  = p.x - target._x; 
		let yPlus  = p.y - target._y;
		let dis    = Math.sqrt(Math.abs(xPlus) + Math.abs(yPlus));
		let height = Math.round(60 + (dis * 6));
		let time   = Math.round(30 + (dis * 5));
        target._drill_JSp['enabled'] = true;
        target._drill_JSp['height'] = height;
        target._drill_JSp['time'] = time;
        target._drill_JSp['speed'] = -1;			
        target.jump(xPlus, yPlus);
		AudioManager.playSe({ name: "Jump2", volume: 80, pitch: 60, pan: 0 });	
        this.wait(time);        
		} else {
		  target.CannotEscape = true;	
		  for (var i = 0; i < this._list.length; i++) {
    		  let command = this._list[i];
    		  if (command.code === 118 && command.parameters[0] === "CannotEscape") {
        		  this.jumpTo(i);
        		  break;
    		  }
		  }
		}			
		return;
	}
	
};

// 萨卡班甲鱼王地震冲击
QJ.MPMZ.tl.sacabambaspisQuakeImpact = function(initialize, args) {
  

  if (initialize && initialize === "damage")  {
  let angle = 0;
  if (!args || !args.target) return;  
  const isPlayer = args.target instanceof Game_Player;
  const isEvent  = args.target instanceof Game_Event;

  const posX    = this.inheritX();
  const posY    = this.inheritY();
  const tarX    = args.target?.screenBoxXShowQJ() || 0;
  const tarY    = args.target?.screenBoxYShowQJ() || 0;
  angle = QJ.calculateAngleByTwoPointAngle(posX, posY, tarX, tarY);
  if (!Number.isFinite(angle)) angle = 0;
  if (isPlayer) {
      const damage = 233;
      QJ.MPMZ.tl.ex_playerDamageCheck(damage, 1);
      QJ.MPMZ.tl.ex_jumpWithAngle(-1, angle, 2);
  } else if (isEvent) {
	  const eventId = args.target._eventId;
	  if (this.data.eid === eventId) return;
      const damage  = 233;
      QJ.MPMZ.tl.ex_toEnemyAttack.call(
        this,
        damage,
        { nonPlayerDamage: true, noHitEffect: true, noDurLoss: true },
        args
      );
      QJ.MPMZ.tl.ex_jumpWithAngle(eventId, angle, 2);
    }
   return;
  }   

  if (initialize && initialize === "start")  {	  
	let eid  = this._eventId;
    let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
    let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() : $gameMap.displayY()`;
	// 判定跟随 Boss，时长等于原 190 号动画的 34 帧。
    QJ.MPMZ.Shoot({
        img: 'null1',
        opacity: 0,
        position:[['S',posX],['S',posY]],
        moveType:['D',true],
        initialRotation:['S',0],
        imgRotation:['F'],
		eid: eid,
        collisionBox:['R',200, 120],
        z: "E",
        existData:[
            {t:['Time',34]},
			{t:['S',`$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`,true]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.sacabambaspisQuakeImpact,["damage"]],p:[-1,false,true]},
            {t:['P'],a:['F',QJ.MPMZ.tl.sacabambaspisQuakeImpact,["damage"]],p:[-1,false,true]}
        ],
    });

	// 画面比判定长（1.6 秒），留在落点上慢慢散去，不随 Boss 跳走。
	const event = $gameMap.event(eid);
	let played = false;
	if (event && globalThis.ShiroinPixelFX?.shoot) {
		try {
			// 快尘环半径约 64px，放大到判定半宽 100px；tilted 的 0.6 地面正好是 200×120。
			played = !!ShiroinPixelFX.shoot('heavy-landing', {
				seed: 14, look: 'tilted', scale: 100 / 64, removeOnEnd: true, stream: true
			}, {
				position: [['S', event.screenShootXQJ()], ['S', event.screenY()]],
				initialRotation: ['S', 0], imgRotation: ['F'],
				moveType: ['S', 0], z: "E",
				existData: [{t: ['Time', 180]}]
			});
		} catch (error) {
			console.warn('[沙卡班甲鱼王] Heavy landing 启动失败', error);
		}
	}
	if (played) {
		AudioManager.playSe({name: "EVFX03_01_MightySmash", volume: 90, pitch: 80, pan: 0});
	} else {
		QJ.MPMZ.Shoot({
			img: ['A', 190],
			position: [['S', posX], ['S', posY]],
			moveType: ['D', true],
			initialRotation: ['S', 0],
			imgRotation: ['F'],
			z: "E",
			existData: [{t: ['AE']}]
		});
	}
  }
};


// 使用草莓召唤ASABA
QJ.MPMZ.tl.spawnASABAchototsumoushin = function(extra = {}) {

  if (extra.dustWalk) {
	   let posX = this.x / 48;
	   let posY = this.y / 48;
	   var name = "dust_walk" + this.time;
	   var data = $gameScreen._particle.particleSet(0, name, 'tilemap', 'dust_walk', 'below', posX, posY);   
	   $gameScreen._particle.reservePluginCommand(30,{},["clear",name],1);
	   
	   if ($gameMap.regionId(Math.floor(posX), Math.floor(posY)) === 5) {
		  var name = "grass_walk" + this.time;
		  var data = $gameScreen._particle.particleSet(0, name, 'tilemap', 'grass_walk', 'below', posX, posY);   
		  $gameScreen._particle.reservePluginCommand(30,{},["clear",name],1);	   
	   }	  
	   return;
  }

  if (extra.trySpawn) {  
      let reverseDirection = this.data.isRight;
	  let tarX = this._realX - 1 + (Math.random() * 2); 
	  let posX = tarX - (7 + Math.randomInt(6));
	  if (reverseDirection) posX = tarX + (7 + Math.randomInt(6));
	  let posY = this._realY - 2 + (Math.random() * 4);	
	  let time = 150;
	  let speed = 6;
	  let scaleX = reverseDirection ? -1 : 1;
	  let ASABAstrawberry = false;
	  if (this.data.ASABAstrawberry) ASABAstrawberry = true;
		// ASABA猪突猛进
	  let chahui = QJ.MPMZ.Shoot({
			img: "ASABA_run[5,4]",
			groupName: ['ASABA'],
			position: [['Map',posX],['Map',posY]],
			initialRotation: ['S', reverseDirection ? 270 : 90],
			imgRotation: ['S',0],
			scale: [scaleX,1],
			opacity: '0|0~20/1~9999|1',
			moveType: ['S',speed],
			blendMode: 0,
			anchor: [0.5,0.5],
			collisionBox: ['C',25],
			ASABAstrawberry: ASABAstrawberry,
			existData:[
				{t:['S',` !${reverseDirection} ? this._realX > ${tarX} : this._realX < ${tarX} `,true],a:['F',QJ.MPMZ.tl.spawnASABAchototsumoushin,[{spawnSuccess:true, strawberryX:this._realX, strawberryY:this._realY}]], d:[0, 5]},
				{t:['P'],a:['C', 326, [150,6,0]], p:[-1,false,true]},	
				{t:['P'],a:['F', QJ.MPMZ.tl.spawnASABAchototsumoushin,[{spawnSuccess:true, collisionSuccess:true}]], p:[-1,false,true]},
			],
			moveF:[	   
			   [2,2,QJ.MPMZ.tl.spawnASABAchototsumoushin,[{dustWalk:true}]]
			],
			z: 35
		});
	  return;
  }
   
  if (extra.spawnSuccess) {
	   let posX  = this.x / 48;
	   let posY  = (this.y-10) / 48;
	   let name  = "fuss_startdash" + this.time;
       $gameScreen._particle.particlePlay(0, name, 'tilemap', 'fuss_startdash', 'below', posX, posY);	   
	   let eid   = $gameMap.spawnEventQJ(1, 8, posX, posY, true);
	   let ASABA = $gameMap.event(eid);
	   if (!ASABA) return;	
       ASABA._disableRandom = true;
	   ASABA._strawberryX  = Math.round(extra.strawberryX*10) / 10;
	   ASABA._strawberryY  = Math.round(extra.strawberryY*10) / 10;
	   console.log(ASABA);
	   if (this.data.ASABAstrawberry) {
	       ASABA._ASABAstrawberry = true;
	   }
	   if (extra.collisionSuccess) {
		   ASABA._collisionSuccess = true;
		   this.setDead({t:['Time',0]});
	   }
	   return;
  }

  if (!this) return;
  let mapName = $dataMapInfos[$gameMap.mapId()].name;
  let nameWithoutNumbers = mapName.replace(/[0-9]/g, ''); 
  if ( !["冒険の遊歩道", "遺跡の森"].includes(nameWithoutNumbers) )  {
	 // ASABA只会出现在这两个地方 
	  return;
  }
  
  let posX   = this.inheritX(); 
  let posY   = this.inheritY(); 
  let bonus  = Math.min(2, this.time / 3600);  
  let range  = Math.round(180 * (1 + bonus));
  let ASABAstrawberry = false;
  let ASABA  = $gameMap.drill_COET_getEventsByTag_direct("ASABA").length;
  if (ASABA >= 2) return;  
  let num    = QJ.MPMZ.rangeAtk([['S', posX],['S', posY]],['B',"Strawberry"],[],['C',range]).length;
  num       += QJ.MPMZ.rangeAtk([['S', posX],['S', posY]],['B',"ASABAstrawberry"],[],['C',range]).length * 5;
  if (this.data.groupName.includes("ASABAstrawberry")) {
	  ASABAstrawberry = true; 
  }

  let chance = num * 500 - (ASABA * 300);
  chance    += chance * bonus;
  chance     = Math.max(1, chance);
  if (chance < Math.randomInt(10000)) return;
  
  let isRight = Math.random() > 0.5;
  let anchorX = isRight ? -0.04 : 1.04;
  let bullet = QJ.MPMZ.Shoot({
				  position:[['S',posX],['S',posY]],
                  initialRotation:['S',0], 
				  imgRotation:['F'],
                  moveType:['D',true], 
				  anchor:[anchorX,0.5],
                  collisionBox:['R', 540, 80],
				  isRight: isRight,
				  ASABAstrawberry: ASABAstrawberry,
                  existData:[				
						//{t:['NP'], a:[], cb:['R', 540, 1]},
						{t:['R', [8, 250, 254, 255]], a:[]},
						{t:['Time', 5], a:['F', QJ.MPMZ.tl.spawnASABAchototsumoushin, [{trySpawn:true}]]}			 
                  ]				  
			    });	

};

//ASABA旋转攻击
QJ.MPMZ.tl.ex_enemy_AsabaSpinAttack = function() {
	
	if (!this) return;
	let eid = this._eventId;
	let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ()||0`;
	let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ()||0`;
    QJ.MPMZ.Shoot({
        img:"null1",
        position:[['S',posX],['S',posY]],
        moveType:['D',true],
        initialRotation:['S',0],
        imgRotation:['F'],
        collisionBox:['C',33],
		scale:1,
        existData:[
            {t:['Time',240]},
			{t:['S',`$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`,true]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[20,1,0,0]],c:['T',0,10,true],p:[-1,false,true]},
			{t:['G','"enemy"','"object"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[20,{nonPlayerDamage:true,immuneItself:eid,orbitingDamage:true,noHitEffect:true,noDurLoss:true}]],c:['T',0,10,true],p:[-1,false,true]},
            {t:['B',['enemyBullet','playerBullet']],a:['F',QJ.MPMZ.tl.ex_enemy_AsabaSpinAttackParry],p:[-1,false,true]}
        ],
		moveJS: [
		    [0,30,"AudioManager.playSe({ name: 'Raise2', volume: 50, pitch: 150, pan: 0 })"]
		]
    });
	
};

//ASABA反复横跳
QJ.MPMZ.tl.ex_enemy_AsabaZigZagMove = function() {
	
	if (!this) return;
	let eid = this._eventId;
	let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ()||0`;
	let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ()||0`;
    QJ.MPMZ.Shoot({
        eid: eid,
        position:[['S',posX],['S',posY]],
        moveType:['D',true],
        initialRotation:['S',0],
        imgRotation:['F'],
        collisionBox:['C',33],
		scale:1,
        existData:[
            {t:['Time',240]},
			{t:['S',`$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`,true]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[10,1,0,0]],c:['T',0,10,true],p:[-1,false,true]},
			{t:['G','"enemy"','"object"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[10,{nonPlayerDamage:true,immuneItself:eid,orbitingDamage:true,noHitEffect:true,noDurLoss:true}]],c:['T',0,10,true],p:[-1,false,true]},
            {t:['B',['playerSkill','enemyBullet','playerBullet']],a:['S',`AudioManager.playSe({ name: 'Evasion1', volume: 70, pitch: 100, pan: 0 });
			                                                             let eid = this.data.eid;
			                                                             QJ.MPMZ.tl.ex_effectFonts("miss", eid); `], p:[-1,false,true]}
        ],
		moveJS: [
		    [0,30,"AudioManager.playSe({ name: 'Evasion1', volume: 60, pitch: 75, pan: 0 })"]
		]
    });
	
};

QJ.MPMZ.tl.ex_enemy_AsabaSpinAttackParry = function(args) {

	if (args && args.bulletTarget) {
		
    let posX = args.bulletTarget.inheritX();
    let posY = args.bulletTarget.inheritY();
	let angle = Math.randomInt(360);
	// 格挡演出
    QJ.MPMZ.Shoot({
      img: "animehit[5,4]",
      initialRotation: ['S', angle],
      position: [['S', posX], ['S', posY]],
      scale: 1,
      moveType: ['S', 0],
      opacity: 1,
      blendMode: 0,
      z: "MF_UG",
      existData: [
	  { t: ['Time', 19] }
	  ]
    });		
		// 反弹弹幕
		args.bulletTarget.rotationMove = (args.bulletTarget.rotationMove + 180) % 360;
		args.bulletTarget.addExistData({t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[8,1,0,0]],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']});
		args.bulletTarget._countered = true;
        args.bulletTarget.data.nonPlayerDamage = true;
        let se = {
            name: "Hammer",
            volume: 50,
            pitch: Math.randomInt(60) + 70,
            pan: 0
        };
        AudioManager.playSe(se);		
	}
};


//ASABA咬人并吃掉食物
QJ.MPMZ.tl.ex_enemy_AsabaBite = function() {
	
	if (!this) return;
	let eid = this._eventId;	
	
    let posX = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxXShowQJ():0`;
    let posY = `$gameMap.event(${eid})?$gameMap.event(${eid}).screenBoxYShowQJ():0`;
    let damage = Math.round($dataEnemies[45].params[2] * (1 + 3 * Math.random())); 
    let bite = QJ.MPMZ.Shoot({
        position:[['S',posX],['S',posY]],
        initialRotation:['P'],
        moveType:['D',true],
		anchor:[0.5,0.85],
		imgRotation:['F'],
		collisionBox:['R',12,40],
        existData:[
			{t:['Time',8]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage,1]],p:[-1,false,true],c:['T',0,15,true]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_enemy_AsabaStealFood,[eid]],p:[-1,false,true],c:['T',0,15,true]},
        ],
    });
    
};

QJ.MPMZ.tl.ex_enemy_AsabaStealFood = function(eid) {

    const items = $gameParty.items();
    // ASABA只吃食材	
    const ingredients = items.filter(item =>
        item && item.note && item.note.includes("Ingredients")
    );
    // ASABA会吃掉随机数量的食材
	if (ingredients.length > 0) {
		
    const count = Math.min(
        ingredients.length,
        Math.floor(Math.random() * 3) + 1
    );
    // 随机抽选ASABA会吃掉的食材
    for (let i = ingredients.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ingredients[i], ingredients[j]] = [ingredients[j], ingredients[i]];
    }
    let selected = ingredients.slice(0, count);
        selected.forEach(item => {			
            $gameParty.loseItem(item, 1);
			$gameSystem._drill_GFTH_styleId = 4;
			let context = "\\fs[22]\\ii[" + item.id + "]";
			if (ConfigManager.language > 1) context = "\\fs[18]\\ii[" + item.id + "]";
			$gameTemp.drill_GFTH_pushNewText( context );
			
            let srandomSeName = ["リンゴをかじる", "お菓子を食べる1", "お菓子を食べる2"];
            let seNames = srandomSeName[Math.floor(Math.random() * srandomSeName.length)];	
            let randomPitch = Math.randomInt(80) + 41;
            AudioManager.playSe({ name: seNames, volume: 90, pitch: randomPitch, pan: 0 });	
            // 恢复体力
			let value = $gameSelfVariables.value([$gameMap.mapId(), eid, 'HP']);
			value += 25 + Math.randomInt(25);
			$gameSelfVariables.setValue([$gameMap.mapId(), eid, 'HP'], value);
        });

	}
	
};

// ASABA必杀技
QJ.MPMZ.tl.ex_enemy_AsabaDashCombo = function (initialize, eid) {
	
  if (initialize && initialize === "start") {
    $gameScreen.showPicture(9, "black", 0, 0, 0, 120, 120, 0, 0);
    $gameScreen.movePicture(9, 0, 0, 0, 120, 120, 255, 0, 20);
	if ($gameMap.event(eid)) {
		$gameMap.event(eid)._moveSpeed = 18;
		$gameMap.event(eid)._IsDisabledCounter += 210;
	}
	// 玩家被控
	$gameSwitches.setValue(14, true);
	$gameSystem._drill_COI_map_mouse = false;
	$gameParty.leader().addState(69);
    TouchInput._mousePressed = false;
	$gameSystem._drill_COI_map_KPMove = false;
    QJ.MPMZ.Shoot({
	  position: [["P"], ["P"]],	
	  eid:eid,
      moveType: ["S", 0],		  
      existData: [{ t: ["Time", 150] }],
      moveF: [[30, 5, QJ.MPMZ.tl.ex_enemy_AsabaDashCombo]],
      deadF: [[QJ.MPMZ.tl.ex_enemy_AsabaDashCombo, ["end"]]]
    });
    return;
  }

  if (initialize && initialize === "end") {
	  
	  let eid = this.data.eid;
	  let target = $gameMap.event(eid);
	  if (target) {
		  target.drill_EASe_setSimpleStateNode( ["待机"] );
		  target.drill_EASA_setEnabled( true );
	  }
	  
    setTimeout(() => {
        $gameScreen.erasePicture(9);
        AudioManager.playSe({ name: "Battle3", volume: 60, pitch: 70, pan: 0 });
        let posX = this.inheritX();
        let posY = this.inheritY();
        let hp = $gameSelfVariables.value([$gameMap.mapId(), eid, 'HP']);
        let mhp = $gameSelfVariables.value([$gameMap.mapId(), eid, 'MHP']);
        let hpRate = hp / mhp;
        let damage = 199;
        damage += Math.round(damage * (1 - hpRate)); 
        setTimeout(() => QJ.MPMZ.tl.ex_playerDamageCheck.call({data:{groupName:["Musou Burst Stream"]}}, damage,1), 500);
        QJ.MPMZ.Shoot({
        img: "Magic/kusa",
        initialRotation: ['S', 0],
        imgRotation: ['S', 0],
        scale: '0|0.6~60/1.2~999|1.2',
        opacity:'0|1~60/0~999|0',
        position: [["P"], ["P"]],
        moveType: ["S", 0],	  
        existData: [{ t: ["Time", 60], a: ["S", `	$gameSwitches.setValue(14, false);
                                                    $gameParty.leader().removeState(69);
                                                    $gameSystem._drill_COI_map_mouse = true;
                                                `] }],
        });	  
    }, 350);
	// 累加命中次数
	let count = $gameSelfVariables.value([1, 8, 'specialHitCount']);
	count += 1;
	$gameSelfVariables.setValue([1, 8, 'specialHitCount'], count);
    return;
  }

  function randPointInCircle(cx, cy, R) {
    const a = Math.random() * Math.PI * 2;     // 随机角度
    const r = Math.sqrt(Math.random()) * R;    // 半径开方，保证均匀分布
    const x = Math.round(cx + r * Math.cos(a));
    const y = Math.round(cy + r * Math.sin(a));
    return { x, y };
  }

  let angle = Math.randomInt(360);
  let posX = $gamePlayer.screenBoxXShowQJ();
  let posY = $gamePlayer.screenBoxYShowQJ();

  const p = randPointInCircle(posX, posY, 35);
  posX = p.x;
  posY = p.y;

  let scale = (50 + Math.randomInt(50)) / 100;

    QJ.MPMZ.Shoot({
        //img: "Magic/Hit2[3,4]",
        img: ['A', 222],
        initialRotation: ["S", angle],
        existData: [{ t: ["AE"] }],
        position: [["S", posX], ["S", posY]],
        moveType: ["S", 0],
        blendMode: 1,
        z: "A",
        scale: scale,
        moveJS: [[
            1, 999,
            `let seName = 'Blow' + (1 + Math.randomInt(3));
            AudioManager.playSe({ name: seName, volume: 50, pitch: 80 + Math.randomInt(40), pan: 0 });`
        ]]
    });
};


//红兽-猩红爪击
QJ.MPMZ.tl.ex_redBeastClawStrike = function() {
	
	if (!this) return;
    let enemyId = $gameSelfVariables.value([$gameMap.mapId(), this._eventId, 'enemyId']);
    let enemy = $dataEnemies[116]; 	
    let baseDamage = enemy.params[2];
	
	let bulletX = this.screenBoxXShowQJ();
	let bulletY = this.screenBoxYShowQJ();
	let targetX = $gamePlayer.screenBoxXShowQJ();
	let targetY = $gamePlayer.screenBoxYShowQJ();
	let angle = QJ.calculateAngleByTwoPointAngle(bulletX, bulletY, targetX, targetY);	
	
    let length;
    if ((angle >= 60 && angle <= 120) || (angle >= 240 && angle <= 300)) {
		length = 128;
	} else {
		length = 48;
	}	
	
    QJ.MPMZ.Shoot({
        img:"null1",
        anchor:[0.5,1],blendMode:0,
        position:[['S',bulletX],['S',bulletY]],
		collisionBox:['R',10,length],
        imgRotation:['F'],
		scale:1,
        moveType:['S',0],
		initialRotation:['P'],
        existData:[
         {t:['Time',24]},	
         {t:['P'],a:['F',QJ.MPMZ.tl.ex_redBeastDamageEvaluation,[baseDamage,{bleed:true}]],p:[-1,true,true],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
        ],     
    });	
};

//红兽-血裂冲击
QJ.MPMZ.tl.ex_redBeastBloodRiven = function() {
	
	if (!this) return;
    let enemyId = $gameSelfVariables.value([$gameMap.mapId(), this._eventId, 'enemyId']);
    let enemy = $dataEnemies[116]; 	
    let baseDamage = Math.floor(1.3 * enemy.params[2]);
	
    let posX = `$gameMap.event(${this._eventId}).screenBoxXShowQJ()`;
    let posY = `$gameMap.event(${this._eventId}).screenBoxYShowQJ()`;
   // this.requestAnimation(200);
    QJ.MPMZ.Shoot({
        img:['A',200], 
        z: "MF_UG",
        anchor:[0.5,0.5],
        onScreen: true, 
        position:[['S',posX],['S',posY]],
		collisionBox:['R',160, 96],
        imgRotation:['S', 0],
		scale: 0.66,
        opacity: 0.66,
		moveType:['D',true],
        initialRotation:['S',0],
		existData:[
         {t:['Time',68]},	
         {t:['P'],a:['F',QJ.MPMZ.tl.ex_redBeastDamageEvaluation,[baseDamage,{increasedDamage:true}]],p:[-1,false,true],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
        ],     
    });	
	
};

//红兽-攻击伤害判定
QJ.MPMZ.tl.ex_redBeastDamageEvaluation = function(damage,extraData = {}) {
	var type,probability,effect,time;
	type = 1;
	// 出血攻击
	if (extraData.bleed) {
	   probability = 66;
	   effect = 2;
	   time = 6;		
	}
    // 处于出血状态时
    if ( $gameParty.leader().isStateAffected(6) && extraData.increasedDamage) {
	   damage = Math.floor(1.25 * damage);
	   type = 2;
	   probability = 50;
	   effect = 4;
	   time = 6;
    } 
	
	QJ.MPMZ.tl.ex_playerDamageCheck(damage,type,6,probability,effect,time);
	
};

//红兽-召唤小红怪
QJ.MPMZ.tl.ex_redBeastSummonServent = function(target) {
	
	if (!target) return;
    var XX = target.centerRealX();
    var YY = target.centerRealY();	
    var condition = DrillUp.g_COFA_condition_list[10];
    //var c_area = $gameMap.drill_COFA_getShapePointsWithCondition(XX, YY, "圆形区域", 5, condition);	
	
	var p = c_area[Math.floor(Math.random() * c_area.length)];
	var eid = $gameMap.spawnEventQJ(1,101,XX,YY,false);	
	    $gameMap.event(eid)._opacity = 0;
    /*
    var posX = "$gameMap.event("+eid+").screenBoxXShowQJ()";
    var posY = "$gameMap.event("+eid+").screenBoxYShowQJ()-54";
	    QJ.MPMZ.Shoot({
        img:"Blood Summon[5,8,3]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        scale:0.4,
        opacity:0.8,
        moveType:['S',0],
        blendMode:0,
        existData:[	
		  {t:['Time',119]},
        ],
        z:"W"
    });
	*/
};

// 淫奔恶魔整点狂暴时身上的红色火焰，做法同哥雷姆苏醒（QJ.MPMZ.tl.GolemFlameLook.awake）：火只从轮廓后面透出来，
// contain 0 关在身体轮廓的包围盒里（不往头顶、大锤上方冒），转身按新朝向重读轮廓（recapture，攻击是 act，读轮廓会避开）。
// 出招会在第2、3页之间切，火两页都算（pages [1, 2]），进第4页（死亡，先淡出再删除）就熄。
// 它常在暗图里，glow 给一盏红色火光；过了整点和火一起淡掉，死亡时跟着事件的透明度淡掉。
QJ.MPMZ.tl.TheLustDemonFlameLook = {
    name: 'itsTime', density: 0.5, opacity: 0.85, front: false, contain: 0, recapture: true, fadeIn: 20, pages: [1, 2], z: [2.9, 3.5],
    glow: {radius: 140, gain: 0.7, color: '#ff2e2e', core: 0, flicker: true, offsetX: 0, offsetY: -60},
};

// 鹿管/淫奔恶魔 战斗指令集
QJ.MPMZ.tl.theLustDemonBattleCommand = function(extra={}) {

    if (extra.timeCheck) {
        let eid   = this.data.eid;
        let enemy = $gameMap.event(eid);
        if (!enemy) return;
        if ($gameSystem.minute() !== 0) {
        // 取消状态标记，身上的红色火焰和火光跟着它淡出（_gpuGlow 是点火时设的自发光，没有就不碰）
            enemy._ItsTimeMask = false;
            dingk.Loot.crimsonEventFlameStop(eid, 20, false);
            if (enemy._gpuGlow) globalThis.ShiroinGpuLighting?.fadeEventGlow?.(eid, 20);
            if (enemy._moveSpeed >= 15) enemy._moveSpeed = 15;
            return;
        }
        // 整点狂暴：沿贴图轮廓烧红色火焰，已经在烧就不再点（参数见 TheLustDemonFlameLook）
        enemy._ItsTimeMask = true;
        dingk.Loot.crimsonSpriteFlame.call(enemy, QJ.MPMZ.tl.TheLustDemonFlameLook);
        return;
    }

    if (extra.attack) {
        if (!this) return;
        let baseDamage = 66;
        let chance = 30;
        if (this._ItsTimeMask) {
            baseDamage *= 6;
            chance = 66;
        }
        let posX = this.screenBoxXShowQJ();
        let posY = this.screenBoxYShowQJ(); 
        let targetX = $gamePlayer.screenBoxXShowQJ();
        let targetY = $gamePlayer.screenBoxYShowQJ();
        let angle = QJ.calculateAngleByTwoPointAngle(posX, posY, targetX, targetY);	       
        let length = 64;
        if ((angle >= 60 && angle <= 120) || (angle >= 240 && angle <= 300)) {
            length = 120;
        }
        QJ.MPMZ.Shoot({
            anchor:[0.5,1],
            position:[['S',posX],['S',posY]],
            collisionBox:['R',10,length],
            imgRotation:['F'],
            moveType:['S',0],
            initialRotation:['P'],
            existData:[
               {t:['Time',12]},	
               {t:['P'], a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[baseDamage, 1, 11, chance]], p:[-1,false,true], c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
            ],     
        });	
        return;
    }
    if (extra.shouldResetTime) {
	    if (!this) return false;
	    let eid = this._eventId;
	    let enemy = $gameMap.event(eid);
        if (!enemy) return false;
        let dis = $gamePlayer.calcDistance(eid);
        let chance = 0.2;
        if (dis > 250) chance += 0.2;
        return chance > Math.random();
    }
    if (extra.ItsTime) {
        let randomSeArray = ["ThatRemindsMe~", "It’sTime~~"];
        let randomSe = randomSeArray[Math.floor(Math.random() * randomSeArray.length)];   
        let random = 90 + Math.randomInt(20);
        AudioManager.playSe({ name: randomSe, volume: 100, pitch: random, pan: 0 });

        const name = "ItsTime";
        // 20帧展开、保留约10帧后由事件原有脚本在10帧内收束并删除。
        // 使用FilterControllerMZ的单次取样圆形负片，比叠加遮罩/多滤镜更轻量。
        $gameMap.startNegativeField(name, 20);
        if (!Utils.isMobileDevice()) {
            // 安卓版可能带不动两个滤镜
            let name2 = "RGB";
            $gameMap.createFilter(name2, "rgbsplit", 0);
            $gameMap.setFilter(name2 ,[4,0]);
            $gameMap.moveFilter(name2, [0,0], 40);
            $gameMap.eraseFilterAfterMove(name2);
        }
        // 让时间重置回整点
        const needsCarry = $gameSystem.minute() > 30;
        $gameSystem.set_minute(0);
        if (needsCarry) $gameSystem.add_hour(1);
        $gamePlayer.refresh();
        let eid = this._eventId;
        // 短暂的时滞
        QJ.MPMZ.Shoot({
            position:[['E',eid],['E',eid]],
            groupName:["timeStopField"],
            moveType:['D',true],
            collisionBox: ['C', 420],
            eid: eid,
            existData:[
                {t:['Time',120]},
            ]
        });        
        return;
    }

	if (!this) return;
	let eid = this._eventId;
	let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ()||0`;
	let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ()||0`;
    QJ.MPMZ.Shoot({
        position:[['S',posX],['S',posY]],
        groupName:["TheLustDemon"],
        moveType:['D',true],
        eid: eid,
        existData:[
			{t:['S',`$gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`,true]},
        ],
        moveF: [
            [20, 20, QJ.MPMZ.tl.theLustDemonBattleCommand, [{timeCheck:true}]]
        ]
    });    
};

//=============================================================================
// 哥雷姆（1号地图126号事件，73号地图BOSS）
//=============================================================================
// 战斗页仿照46号米斯特汀：事件页负责选招，技能函数返回技能子弹，
// 事件页等待 !$gameMap.bulletQJ(id) 或D开关后跳到"进攻恢复"。
// 技能子弹统一归入 golemSkill{eid} 组，追击控制器在组内有子弹时让出移动权。
// 冰冻、感电、眩晕、时停期间事件的解释器与动作序列都会暂停，技能子弹同步暂停计时，解除后接着播放。
// 坐标约定：DotMove碰撞框1.5×1.5格即哥雷姆脚下，贴图按offsetY下移；['S']坐标取碰撞框中心，脚底约再往下24像素。

// 哥雷姆不可踏入的区域：21悬空墙面、22梯子（73号备注 All Allow，所有角色本可通行）、255虚空。
QJ.MPMZ.tl.GolemBlockedRegions = [21, 22, 255];

// 冰冻、感电、眩晕（_IsDisabledCounter）及时停领域期间事件update被跳过，追击与技能一并暂停。
QJ.MPMZ.tl.GolemIsHeld = function (event) {
    return event._IsDisabledCounter > 0 || !!event._IsDisabled ||
        !!($gameSystem.getZzyTWFIsSetup?.() && $gameSystem.getZzyTWFTheWorlding?.() && event.IsZzyTWFTheWorld?.());
};

// 以左上角(x, y)放置碰撞框时是否越界或压到禁入区域。
// landing:true 用于跳跃落点，额外排除不可通行图块和实体事件（跳跃途中不做碰撞判定）。
QJ.MPMZ.tl.GolemRectBlocked = function (event, x, y, landing = false) {
    const regions = QJ.MPMZ.tl.GolemBlockedRegions;
    const w = event.width(), h = event.height();
    for (let ty = Math.floor(y); ty < Math.ceil(y + h - 1e-6); ty++) {
        for (let tx = Math.floor(x); tx < Math.ceil(x + w - 1e-6); tx++) {
            if (!$gameMap.isValid(tx, ty) || regions.includes($gameMap.regionId(tx, ty))) return true;
            if (landing && !$gameMap.checkPassage(tx, ty, 0x0f)) return true;
        }
    }
    if (!landing) return false;
    return $gameMap.events().some(other => other !== event && !other._erased && !other.isThrough()
        && other.isNormalPriority() && x < other._realX + other.width() && other._realX < x + w
        && y < other._realY + other.height() && other._realY < y + h);
};

// 落点优先取目标点，否则在2.5格内找最近的可站立位置；找不到返回null。
QJ.MPMZ.tl.GolemFindLanding = function (event, tx, ty) {
    if (!QJ.MPMZ.tl.GolemRectBlocked(event, tx, ty, true)) return {x: tx, y: ty};
    let best = null, bestScore = Infinity;
    for (let oy = -2.5; oy <= 2.5; oy += 0.25) {
        for (let ox = -2.5; ox <= 2.5; ox += 0.25) {
            const score = Math.hypot(ox, oy);
            if (score >= bestScore || QJ.MPMZ.tl.GolemRectBlocked(event, tx + ox, ty + oy, true)) continue;
            best = {x: tx + ox, y: ty + oy};
            bestScore = score;
        }
    }
    return best;
};

// 跳跃落地或冲刺时与玩家互不阻挡：临时改为"在普通角色下方"，DotMove不再判定双方碰撞。
QJ.MPMZ.tl.GolemSetGhost = function (event) {
    if (event._golemGhostPriority == null) event._golemGhostPriority = event._priorityType;
    event._priorityType = 0;
};

// 玩家离开碰撞框后才恢复实体，避免落在玩家身上时把玩家卡在体内。
QJ.MPMZ.tl.GolemReleaseGhost = function (event) {
    if (event._golemGhostPriority == null) return;
    const p = $gamePlayer;
    if (event._realX < p._realX + p.width() && p._realX < event._realX + event.width()
        && event._realY < p._realY + p.height() && p._realY < event._realY + event.height()) return;
    event._priorityType = event._golemGhostPriority;
    delete event._golemGhostPriority;
};

QJ.MPMZ.tl.GolemFacePlayer = function (event) {
    const dx = $gamePlayer.centerRealX() - event.centerRealX();
    const dy = $gamePlayer.centerRealY() - event.centerRealY();
    event.setDirection(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 4 : 6) : (dy < 0 ? 8 : 2));
};

// 积水、减速等移速因子对自定义速度的倍率（与 ex_dragonGirlFlight 相同的取法）。
QJ.MPMZ.tl.GolemSpeedFactor = function (event) {
    const raw = Game_CharacterBase.prototype.distancePerFrame.call(event);
    return raw > 0 ? event.distancePerFrame() / raw : 0;
};

// 哥雷姆沉睡时守住出口：玩家走到出口附近（Y坐标大于y；73号15号事件"出口→溶岩帯2"在第68行）就擅自醒来。
// 第1页初始化调用一次：QJ.MPMZ.tl.GolemExitWatcher.call(this, {y: 64});
// 打开D开关等同受击唤醒（第4页复活→觉醒）；D开关打开（被打醒或本检测触发）或已觉醒时检测器自行消失。
QJ.MPMZ.tl.GolemExitWatcher = function (extra = {}) {
    const eid = extra.eid ?? this?._eventId;
    const group = `golemExitWatch${eid}`;

    if (extra.tick) {
        if (this.dead) return;
        const mapId = $gameMap.mapId();
        const event = $gameMap.event(eid);
        if (!event || event._erased || $gameSelfSwitches.value([mapId, eid, 'D'])
            || $gameSelfSwitches.value([mapId, eid, 'B'])) {
            this.setDead();
            return;
        }
        if ($gamePlayer.y > this.data.golemExitY) {
            $gameSelfSwitches.setValue([mapId, eid, 'D'], true);
            this.setDead();
        }
        return;
    }

    if (eid == null || $gameMap.getGroupBulletListQJ(group).length > 0) return;
    return QJ.MPMZ.Shoot({
        groupName: [group],
        position: [['S', 0], ['S', 0]],
        img: 'null1', opacity: 0,
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        existData: [],
        golemExitY: extra.y ?? 64,
        moveF: [[0, 0, QJ.MPMZ.tl.GolemExitWatcher, [{tick: true, eid}]]]
    });
};

// 哥雷姆追击：觉醒页开头调用一次（重复调用不会重启），换页或D开关后自行结束。
// QJ.MPMZ.tl.GolemChase.call(this, {speed: 10});
// speed为事件移速（_moveSpeed/256格每帧，10≈1.9像素/帧），玩家步行约1.5～2.8、奔跑约4.5～8.6像素/帧。
// 仿 YEP_EventChasePlayer 的追击：平时直线逼近玩家，连续stuckFrames帧推进不足时改用寻路方向绕行detourFrames帧。
// stopDistance（格，中心距离）以内原地转身面向玩家，不再往玩家身上挤。
QJ.MPMZ.tl.GolemChase = function (extra = {}) {
    const eid = extra.eid ?? this?._eventId;
    const event = $gameMap.event(eid);
    const group = `golemChase${eid}`;

    if (extra.stop) {
        QJ.MPMZ.deleteProjectile(group);
        return;
    }

    if (extra.tick) {
        if (this.dead) return;
        const data = this.data;
        if (!event || event._erased || event._pageIndex !== data.golemPageIndex
            || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])) {
            this.setDead();
            return;
        }
        if (data.golemTime === this.time) return;
        data.golemTime = this.time;
        if (QJ.MPMZ.tl.GolemIsHeld(event)) {
            event.cancelMove();
            return;
        }
        // 技能期间由技能子弹控制站位和动作。
        if ($gameMap.getGroupBulletListQJ(`golemSkill${eid}`).length > 0 || event.isJumping()) {
            data.golemStuck = 0;
            return;
        }
        QJ.MPMZ.tl.GolemReleaseGhost(event);
        if (event.calcFar($gamePlayer) <= data.golemStopDistance) {
            QJ.MPMZ.tl.GolemFacePlayer(event);
            data.golemStuck = 0;
            return;
        }
        let deg = event.calcDeg($gamePlayer);
        if (data.golemDetour > 0) {
            data.golemDetour--;
            deg = data.golemDetourDeg;
        }
        const x = event._realX, y = event._realY;
        event.dotMoveByDeg(deg);
        if (QJ.MPMZ.tl.GolemRectBlocked(event, event._realX, event._realY)) event.setPosition(x, y);
        // 沿前进方向的推进不足三成视为卡住；贴墙滑行仍有推进，不会误判。
        const rad = deg * Math.PI / 180;
        const progress = (event._realX - x) * Math.sin(rad) - (event._realY - y) * Math.cos(rad);
        data.golemStuck = progress < event.distancePerFrame() * 0.3 ? data.golemStuck + 1 : 0;
        if (data.golemStuck >= data.golemStuckFrames) {
            data.golemStuck = 0;
            // DotMove寻路会返回斜向方向（1/3/7/9），按八方向换算角度。
            const direction = event.findDirectionTo($gamePlayer.x, $gamePlayer.y);
            const detourDeg = direction > 0 ? DotMoveSystem.Degree.fromDirection(direction).value : NaN;
            if (Number.isFinite(detourDeg)) {
                data.golemDetourDeg = detourDeg;
                data.golemDetour = data.golemDetourFrames;
            }
        }
        return;
    }

    if (!event || event._erased) return;
    // 觉醒页的移动路线不再生效，速度与朝向全部由控制器接管；换页会重置这两项，每次调用都重新套用。
    event._moveType = 0;
    event._moveSpeed = extra.speed ?? 10;
    event.cancelMove();
    // 换页已按页面设置恢复优先级，残留的穿透记录作废。
    if (event._priorityType !== 0) delete event._golemGhostPriority;
    const current = $gameMap.getGroupBulletListQJ(group).map(id => $gameMap.bulletQJ(id)).find(b => b && !b.dead);
    if (current) {
        current.data.golemPageIndex = event._pageIndex;
        return current;
    }
    return QJ.MPMZ.Shoot({
        groupName: [group],
        position: [['S', 0], ['S', 0]],
        img: 'null1', opacity: 0,
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        existData: [],
        golemPageIndex: event._pageIndex, golemTime: 0,
        golemStopDistance: extra.stopDistance ?? 1.6,
        golemStuck: 0, golemStuckFrames: extra.stuckFrames ?? 20,
        golemDetour: 0, golemDetourDeg: 0, golemDetourFrames: extra.detourFrames ?? 30,
        moveF: [[0, 0, QJ.MPMZ.tl.GolemChase, [{tick: true, eid}]]]
    });
};

// 技能开始前的检查：哥雷姆存活、未被控制、没有正在进行的技能。
QJ.MPMZ.tl.GolemSkillTarget = function (eid) {
    const event = eid != null ? $gameMap.event(eid) : null;
    if (!event || event._erased || $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])
        || QJ.MPMZ.tl.GolemIsHeld(event) || $gameMap.getGroupBulletListQJ(`golemSkill${eid}`).length > 0) return null;
    return event;
};

// 技能子弹：不可见，跟踪技能进度；update为技能函数本身（以 {update:true} 逐帧调用）。
QJ.MPMZ.tl.GolemSkillShoot = function (event, update, extra = {}) {
    const eid = event._eventId;
    return QJ.MPMZ.Shoot({
        img: 'null1', opacity: 0,
        groupName: [`golemSkill${eid}`],
        eid, golemMapId: $gameMap.mapId(), golemPageIndex: event._pageIndex,
        // QJ创建时同步执行一次update（time=1），技能从下一次update开始计帧。
        golemFrame: 0, golemTime: 1, golemHeld: false,
        position: [['S', event.screenBoxXShowQJ()], ['S', event.screenBoxYShowQJ()]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        existData: [],
        moveF: [[0, 0, update, [{update: true}]]],
        ...extra
    });
};

// 技能子弹逐帧入口：哥雷姆失效时收尾并返回null；被控制时暂停计时同样返回null。
QJ.MPMZ.tl.GolemSkillEvent = function () {
    if (this.dead) return null;
    const data = this.data;
    const event = data.golemMapId === $gameMap.mapId() ? $gameMap.event(data.eid) : null;
    if (!event || event._erased || event._pageIndex !== data.golemPageIndex
        || $gameSelfSwitches.value([data.golemMapId, data.eid, 'D'])) {
        QJ.MPMZ.tl.GolemSkillEnd.call(this, event, true);
        return null;
    }
    if (data.golemTime === this.time) return null;
    data.golemTime = this.time;
    data.golemHeld = QJ.MPMZ.tl.GolemIsHeld(event);
    return data.golemHeld ? null : event;
};

// 技能收尾：恢复冲刺改动的贴墙滑行与全标签播放。aborted为死亡/换页，动作交给死亡页处理。
QJ.MPMZ.tl.GolemSkillEnd = function (event, aborted = false) {
    const data = this.data;
    if (event) {
        if (data.golemWallSlide != null) event.setEnableWallSlide(data.golemWallSlide);
        if (data.golemDirFix != null) event.setDirectionFix(data.golemDirFix);
        if (!aborted) {
            if (data.golemAutoAnim) event.drill_EASA_setEnabled(true);
            QJ.MPMZ.tl.GolemReleaseGhost(event);
        }
    }
    QJ.MPMZ.deleteProjectile(`golemWarn${data.eid}`);
    QJ.MPMZ.tl.GolemChargeDust.call(this, 'stop');
    this.setDead();
};

// 哥雷姆攻击命中：玩家受物理伤害，可附带眩晕（11号）与击飞；其他敌人/物件受非玩家伤害。
// 冲刺（子弹带golemHeading）把目标斜向甩到路线一侧，砸地则从冲击中心向外击飞。
QJ.MPMZ.tl.GolemHit = function (extra = {}, args) {
    const target = args?.target;
    if (!target) return;
    const data = this.data;
    const sx = this.inheritX(), sy = this.inheritY();
    const tx = target.screenBoxXShowQJ(), ty = target.screenBoxYShowQJ();
    let angle;
    if (data.golemHeading != null) {
        const rad = data.golemHeading * Math.PI / 180;
        const side = Math.sin(rad) * (ty - sy) + Math.cos(rad) * (tx - sx) >= 0 ? 1 : -1;
        angle = data.golemHeading + side * (extra.knockAngle ?? 50);
    } else {
        angle = QJ.calculateAngleByTwoPointAngle(sx, sy, tx, ty);
        if (!Number.isFinite(angle)) angle = 0;
    }
    // 冲刺伤害随当前速度提升：damage×(1+速度×speedDamageRate)；砸地没有速度，按原值。
    const speed = data.golemCurSpeed ?? 0;
    const damage = Math.round(extra.damage * (1 + speed * (extra.speedDamageRate ?? 0)));
    if (target instanceof Game_Player) {
        // 有stunFrames时眩晕按帧计时（GolemStunPlayer）；否则交给ex_playerDamageCheck，按游戏分钟计时。
        const frameStun = extra.stunChance > 0 && extra.stunFrames > 0;
        const minuteStun = extra.stunChance > 0 && !frameStun;
        QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 1, minuteStun ? 11 : undefined,
            minuteStun ? extra.stunChance : undefined, extra.stunTime);
        if (extra.knockback > 0) QJ.MPMZ.tl.ex_jumpWithAngle(-1, angle, extra.knockback);
        if (frameStun) QJ.MPMZ.tl.GolemStunPlayer(extra.stunChance, extra.stunFrames);
        const charge = extra.chargeStun;
        if (charge && speed > charge.speed) {
            QJ.MPMZ.tl.GolemStunPlayer(charge.chance + (speed - charge.speed) * charge.chancePerSpeed, charge.frames);
        }
        // 冲刺撞上玩家立刻刹住，不再一路冲到撞墙——否则每次冲刺都必定自伤，冲够次数就必死。
        if (data.golemPhase === 'run') {
            QJ.MPMZ.tl.GolemChargeImpactFx.call(this, (sx + tx) / 2, (sy + ty) / 2);
            QJ.MPMZ.tl.GolemChargeCrash.call(this, $gameMap.event(data.eid), false);
        }
    } else if (target instanceof Game_Event) {
        if (target._eventId === data.eid) return;
        QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage, {nonPlayerDamage: true, immuneItself: data.eid}, args);
        if (extra.knockback > 0) QJ.MPMZ.tl.ex_jumpWithAngle(target._eventId, angle, extra.knockback);
    }
};

// 按帧计时的眩晕：chance为几率%（再乘玩家对11号状态的抗性），frames为持续帧数。
// ex_playerParalysis 的时长单位是游戏分钟（深渊里约186帧一分钟），且到"下一分钟"就解除，实际时长在0~3秒间浮动；
// 这里沿用它的状态、音效与眩晕演出，再由计时弹幕准时解除。重复命中时从头计时。
QJ.MPMZ.tl.GolemStunPlayer = function (chance, frames) {
    const actor = $gameParty.leader();
    if (QJ.MPMZ.tl.ex_isPlayerMuteki()) return false;
    if (Math.min(100, chance) * actor.stateRate(11) <= Math.random() * 100) return false;
    QJ.MPMZ.deleteProjectile('golemStunTimer');
    QJ.MPMZ.tl.ex_playerParalysis(1);
    // state11 的分钟计时不能删：深渊时间流逝(ex_abyssTimeFlow)见眩晕没有这个计时就会立刻解除状态。
    // 把它推迟到必定晚于frames帧的时刻，只作计时弹幕意外丢失时的兜底。
    $gameSystem.adjustGameTimeEventDelay('state11', Math.ceil(frames / 186) + 1, false);
    QJ.MPMZ.Shoot({
        img: 'null1', opacity: 0,
        groupName: ['golemStunTimer'],
        position: [['P'], ['P']],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        existData: [{t: ['Time', frames],
            a: ['S', "$gameParty.leader().removeState(11);$gameSystem.removeGameTimeEventByKey('state11')"]}]
    });
    return true;
};

// 砸地：以脚底为圆心（沿朝向前移forward像素）结算一次圆形范围伤害，播放冲击动画与震屏。
// 跳跃中、闪步无敌、隐身的玩家不受影响（ex_playerBulletPhasing）。
QJ.MPMZ.tl.GolemImpact = function (event, extra = {}, landing = false) {
    const d = event.direction();
    const forward = extra.forward ?? 0;
    const x = (event.centerRealX() - $gameMap.displayX()) * $gameMap.tileWidth()
        + (d === 4 ? -forward : d === 6 ? forward : 0);
    const y = (event.centerRealY() - $gameMap.displayY()) * $gameMap.tileHeight() + 24
        + (d === 8 ? -forward : d === 2 ? forward : 0) * 0.5;
    const hit = {
        damage: extra.damage, stunChance: extra.stunChance, stunTime: extra.stunTime, stunFrames: extra.stunFrames,
        knockback: extra.knockback
    };
    QJ.MPMZ.Shoot({
        img: 'null1', opacity: 0,
        eid: event._eventId,
        position: [['S', x], ['S', y]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        collisionBox: ['C', extra.radius],
        existData: [
            {t: ['Time', 4]},
            {t: ['P'], a: ['F', QJ.MPMZ.tl.GolemHit, [hit]], p: [-1, false, true],
                c: ['S', '!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
            {t: ['G', ['"enemy"', '"object"']], a: ['F', QJ.MPMZ.tl.GolemHit, [hit]], p: [-1, false, true]}
        ]
    });
    if (extra.animation) {
        const visual = {
            position: [['S', x], ['S', y]], initialRotation: ['S', 0], imgRotation: ['F'],
            moveType: ['S', 0], scale: extra.animationScale ?? 1, z: "E"
        };
        let played = false;
        if (landing && extra.animation === 190 && globalThis.ShiroinPixelFX?.shoot) {
            try {
                // 快尘环的半径约 64px；在原默认 1.3 倍宿主缩放下对齐重击判定。
                played = !!ShiroinPixelFX.shoot('heavy-landing', {
                    seed: 14, scale: extra.radius / (64 * 1.3), removeOnEnd: true
                }, {...visual, existData: [{t: ['Time', 180]}]});
            } catch (error) {
                console.warn('[哥雷姆重击] Heavy landing 启动失败', error);
            }
        }
        if (!played) QJ.MPMZ.Shoot({...visual, img: ['A', extra.animation], existData: [{t: ['AE']}]});
    }
    if (extra.se) AudioManager.playSe(extra.se);
    if (extra.shake) $gameScreen.startShake(...extra.shake);
};

// 哥雷姆【轻击】：举双手敲击地面，脚下小范围物理伤害，概率眩晕。
// this._golemSkillId = QJ.MPMZ.tl.GolemLightSlam.call(this, {damage: 70})?.index;
// 默认时机对应动画序列68号"轻击"（6张×12帧）：第3张（24帧）砸地，72帧收招。
// radius/forward为像素；stunChance为眩晕几率%，stunTime为眩晕持续的游戏分钟。
QJ.MPMZ.tl.GolemLightSlam = function (extra = {}) {
    if (extra.update) {
        const event = QJ.MPMZ.tl.GolemSkillEvent.call(this);
        if (!event) return;
        const data = this.data;
        data.golemFrame++;
        if (data.golemFrame === data.golemImpactFrame) QJ.MPMZ.tl.GolemImpact(event, data.golemImpact);
        if (data.golemFrame >= data.golemDuration) QJ.MPMZ.tl.GolemSkillEnd.call(this, event);
        return;
    }

    const event = QJ.MPMZ.tl.GolemSkillTarget(extra.eid ?? this?._eventId);
    if (!event) return;
    event.cancelMove();
    QJ.MPMZ.tl.GolemFacePlayer(event);
    event.drill_EASe_stopAct();
    event.drill_EASe_setAct("轻击");
    return QJ.MPMZ.tl.GolemSkillShoot(event, QJ.MPMZ.tl.GolemLightSlam, {
        golemImpactFrame: extra.impactFrame ?? 24,
        golemDuration: extra.duration ?? 72,
        golemImpact: {
            damage: extra.damage ?? 70, radius: extra.radius ?? 100, forward: extra.forward ?? 30,
            stunChance: extra.stunChance ?? 35, stunTime: extra.stunTime ?? 1, knockback: extra.knockback ?? 0,
            // 轻击的冲击尘土已画在动作元贴图里，默认不再叠加动画；需要时传animation编号。
            animation: extra.animation ?? 0, animationScale: extra.animationScale ?? 1,
            se: {name: "Blow3", volume: 80, pitch: 60, pan: 0}
        }
    });
};

// 哥雷姆【重击】：蓄力后高高跃起，落到起跳时玩家所在的位置，落地砸出大范围伤害并震屏。
// this._golemSkillId = QJ.MPMZ.tl.GolemHeavySlam.call(this, {damage: 140})?.index;
// 默认时机对应动画序列68号"重击"（9张×12帧）：24帧起跳、60帧落地（第6张砸地）、108帧收招。
// maxJump为最远跳跃距离（格），jumpHeight为抛物线高度（像素）；落点压墙时就近挑选可站立位置。
// stunChance为眩晕几率%，stunFrames为眩晕帧数（默认120=2秒，按帧计时，不受游戏分钟取整影响）。
// 起跳后在落点显示预警圈；空中与落地后玩家不会被哥雷姆身体挡住，玩家离开后恢复实体。
QJ.MPMZ.tl.GolemHeavySlam = function (extra = {}) {
    if (extra.update) {
        const event = QJ.MPMZ.tl.GolemSkillEvent.call(this);
        if (!event) return;
        const data = this.data;
        data.golemFrame++;
        if (data.golemFrame === data.golemJumpFrame) QJ.MPMZ.tl.GolemHeavySlamJump.call(this, event);
        if (data.golemFrame === data.golemImpactFrame) {
            // 跳跃帧数与动作元对齐；万一仍在空中，最多再等20帧落地后结算。
            if (event.isJumping() && data.golemLandWait++ < 20) {
                data.golemFrame--;
                return;
            }
            event.setPosition(data.golemLandX, data.golemLandY);
            event.updateBoxBodyPositionQJ();
            QJ.MPMZ.deleteProjectile(`golemWarn${data.eid}`);
            QJ.MPMZ.tl.GolemImpact(event, data.golemImpact, true);
        }
        if (data.golemFrame >= data.golemDuration) QJ.MPMZ.tl.GolemSkillEnd.call(this, event);
        return;
    }

    const event = QJ.MPMZ.tl.GolemSkillTarget(extra.eid ?? this?._eventId);
    if (!event) return;
    event.cancelMove();
    QJ.MPMZ.tl.GolemFacePlayer(event);
    event.drill_EASe_stopAct();
    event.drill_EASe_setAct("重击");
    if ((extra.animation ?? 190) === 190 && globalThis.ShiroinPixelFX?.prewarm) {
        try { ShiroinPixelFX.prewarm('heavy-landing', {seed: 14}); }
        catch (error) { console.warn('[哥雷姆重击] Heavy landing 预录失败', error); }
    }
    AudioManager.playSe({name: "Earth2", volume: 70, pitch: 60, pan: 0});
    return QJ.MPMZ.tl.GolemSkillShoot(event, QJ.MPMZ.tl.GolemHeavySlam, {
        golemJumpFrame: extra.jumpFrame ?? 24,
        golemImpactFrame: extra.impactFrame ?? 60,
        golemDuration: extra.duration ?? 108,
        golemMaxJump: extra.maxJump ?? 9,
        golemJumpHeight: extra.jumpHeight ?? 160,
        golemLandX: event._realX, golemLandY: event._realY, golemLandWait: 0,
        golemImpact: {
            damage: extra.damage ?? 140, radius: extra.radius ?? 150, forward: 0,
            stunChance: extra.stunChance ?? 50, stunFrames: extra.stunFrames ?? 120, knockback: extra.knockback ?? 0,
            // 190号动画按1.3倍展开后与150像素判定圈大致等大。
            animation: extra.animation ?? 190, animationScale: extra.animationScale ?? 1.3,
            se: {name: "Earth4", volume: 90, pitch: 70, pan: 0},
            shake: extra.shake ?? [7, 9, 30]
        }
    });
};

// 起跳：锁定此刻玩家位置（超出maxJump时取同方向最远点），借Drill跳跃演出抛物线。
QJ.MPMZ.tl.GolemHeavySlamJump = function (event) {
    const data = this.data;
    let dx = $gamePlayer.centerRealX() - event.centerRealX();
    let dy = $gamePlayer.centerRealY() - event.centerRealY();
    const distance = Math.hypot(dx, dy);
    if (distance > data.golemMaxJump) {
        dx *= data.golemMaxJump / distance;
        dy *= data.golemMaxJump / distance;
    }
    const land = QJ.MPMZ.tl.GolemFindLanding(event, event._realX + dx, event._realY + dy)
        ?? {x: event._realX, y: event._realY};
    data.golemLandX = land.x;
    data.golemLandY = land.y;
    const frames = data.golemImpactFrame - data.golemJumpFrame;
    const jsp = event._drill_JSp;
    jsp.enabled = true;
    jsp.level = 1;
    jsp.height = 0;
    jsp.speed = -1;
    jsp.time = frames;
    event.cancelMove();
    // Drill跳跃从起点插值到_x/_y；先对齐小数坐标，避免DotMove取整后的_x让落点偏移。
    event._x = event._realX;
    event._y = event._realY;
    event.jump(land.x - event._realX, land.y - event._realY);
    jsp._realHight = data.golemJumpHeight;
    QJ.MPMZ.tl.GolemSetGhost(event);
    AudioManager.playSe({name: "Jump2", volume: 90, pitch: 55, pan: 0});
    // 每帧为 192×192，常态外圈约 174×104；按可见外圈对齐圆形砸地判定。
    const diameter = data.golemImpact.radius * 2;
    QJ.MPMZ.Shoot({
        img: "wst/warning_zone[16,1,5]",
        groupName: [`golemWarn${data.eid}`],
        position: [['S', (land.x + event.width() / 2 - $gameMap.displayX()) * $gameMap.tileWidth()],
            ['S', (land.y + event.height() / 2 - $gameMap.displayY()) * $gameMap.tileHeight() + 24]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        scale: [diameter / 174, diameter / 104],
        opacity: '0|0~12/0.45~999|0.45',
        z: 1,
        existData: [{t: ['Time', frames + 30]}]
    });
};

// 哥雷姆【冲刺】：蓄势后朝玩家方向狂奔，身体即伤害判定，撞到玩家就受伤并被甩飞，哥雷姆随即刹住；
// 没撞到玩家时惯性太强，只有撞上墙体、障碍物或禁入区域才停下。
// 本次冲刺累计不足crashMinDistance像素（默认3格）就撞上：只是刹住；超过后撞上：震屏、晕眩片刻（可趁机输出），
// 并受到无视防御的自伤——从1点起，按超出部分每像素+crashDamagePerPixel（默认0.7，即每10像素7点），最高crashDamageMax（默认700）。
// 哥雷姆防御极高，这是它的主要伤害来源（走 ex_toEnemyAttack，照常显示伤害数字、刷新血条、判定死亡）。
// 发动前沿冲刺方向探路1格（GolemChargeBlocked），一起步就会撞上时改放重击（fallback为重击参数）；
// 蓄势期间追踪玩家时也只接受前方1格畅通的方向，挡住时沿用上一个畅通方向。
// this._golemSkillId = QJ.MPMZ.tl.GolemCharge.call(this, {damage: 100, crashMinDistance: 144, crashDamageMax: 700})?.index;
// windup为蓄势帧数（最后lockFrames帧锁定方向）；速度单位为地图像素/帧：startSpeed起步、每帧加acceleration到maxSpeed，
// 之后越跑越快：每帧再加boostAcceleration，最高为maxSpeed×(1+speedBoost)（默认+100%）。
// 撞到玩家/其他敌人的物理伤害随当前速度提升：damage×(1+速度×speedDamageRate)，默认0.1——速度8为180%、20为300%。
// 速度超过stunSpeed（默认12）时撞到玩家还会尝试眩晕stunFrames帧（默认180=3秒）：
// 几率=stunChance（默认50%）+超出部分每1速度×stunChancePerSpeed（默认5%，22速封顶100%），再乘玩家的眩晕抗性。
// 狂奔中会朝玩家修正方向：起步时每帧最多转turnRate度，越快越迟钝，到最高速时只能笔直冲锋；
// 玩家偏离前方超过homingCone度（已在身侧或身后）就不再追。
// knockback为击飞距离（格）；radius/bodyOffsetY为身体判定圆半径与相对碰撞框中心的纵向偏移（像素）。
// recover为撞墙后的晕眩帧数（默认150）；maxRun为单次冲刺的帧数上限（兜底）。
// 狂奔期间留下拖影与扬尘标出冲刺路线（传false关闭）：
//   residual: {interval: 3, color: [255, 90, 40, 255], time: 10, z: 'E'}——每interval帧照抄一次奔跑帧（ex_senpoResidualEffect），color为残影色调；
//     z默认E（地面层，压在所有角色下面）；用闪步默认的MF_UG曝光层会叠成一大团火光，盖住哥雷姆本体。
//   dust: {x: -12, y: -156, width: 150, scale: 1.5}——fuss_c卡通烟团，x/y为相对贴图底边中点的出烟位置，width为出烟宽度，scale为烟团放大倍率。
// 撞到玩家或墙壁时在碰撞点播放撞击动画（传false关闭）：
//   impactFx: {animation: 176, scale: 1, reach: 48}——撞人取哥雷姆判定圆心与玩家的中点；撞墙取判定圆心沿前进方向前推reach像素。
//   长距离撞墙另有190号碎石冲击（GolemChargeCrash），两者叠加。
// ladderShake: true 为撼墙冲刺（玩家躲在竖井梯子/站台上时由选招脚本发动）：前方有墙也不改放重击，
//   撞上墙不论距离都强震，并把仍在梯子/站台上的玩家震下来（GolemShakePlayerOffLadder）；自伤仍按距离规则。
//   发动时先面朝玩家倒退backoff像素（默认144=3格，速度backoffSpeed像素/帧，默认同走路速度，约1.9）作为起跑线，给玩家看清的反应时间；
//   身后被挡住就提前停下。
QJ.MPMZ.tl.GolemCharge = function (extra = {}) {
    if (extra.update) {
        const event = QJ.MPMZ.tl.GolemSkillEvent.call(this);
        if (!event) {
            // 被冰冻/眩晕/时停时扬尘跟着停，免得在原地越堆越厚。
            if (this.data?.golemHeld) QJ.MPMZ.tl.GolemChargeDust.call(this, 'off');
            return;
        }
        const data = this.data;
        data.golemFrame++;
        if (data.golemPhase === 'backoff') {
            // 倒退：沿背离玩家的方向退backoff像素；身后被挡住（推进不足三成）就提前停下，就地开始蓄势。
            const tw = $gameMap.tileWidth();
            const step = data.golemBackoffSpeed * QJ.MPMZ.tl.GolemSpeedFactor(event) / tw;
            const rad = data.golemBackoffHeading * Math.PI / 180;
            const x = event._realX, y = event._realY;
            if (step > 0) event.mover().dotMoveByDeg(new DotMoveSystem.Degree(data.golemBackoffHeading), step);
            if (QJ.MPMZ.tl.GolemRectBlocked(event, event._realX, event._realY)) event.setPosition(x, y);
            const progress = (event._realX - x) * Math.sin(rad) - (event._realY - y) * Math.cos(rad);
            data.golemBackoffDistance += Math.max(0, progress) * tw;
            event.updateBoxBodyPositionQJ();
            const stuck = step > 0 && progress < step * 0.3;
            if (data.golemBackoffDistance < data.golemBackoff && !stuck) return;
            event.setDirectionFix(data.golemDirFix);
            data.golemDirFix = null;
            QJ.MPMZ.tl.GolemFacePlayer(event);
            QJ.MPMZ.tl.GolemChargePose(event);
            data.golemPhase = 'windup';
            data.golemFrame = 0;
            return;
        }
        if (data.golemPhase === 'windup') {
            if (data.golemFrame <= data.golemWindup - data.golemLockFrames) {
                const heading = event.calcDeg($gamePlayer);
                // 撼墙冲刺本来就是要撞墙，前方有墙也照样瞄准玩家。
                if (data.golemLadderShake || !QJ.MPMZ.tl.GolemChargeBlocked(event, heading)) {
                    QJ.MPMZ.tl.GolemFacePlayer(event);
                    data.golemHeading = heading;
                }
            }
            if (data.golemFrame < data.golemWindup) return;
            data.golemPhase = 'run';
            data.golemFrame = 0;
            data.golemCharging = true;
            data.golemWallSlide = event.isEnabledWallSlide();
            // 关闭贴墙滑行：斜撞墙面也会立刻停下，而不是顺着墙滑走。
            event.setEnableWallSlide(false);
            QJ.MPMZ.tl.GolemSetGhost(event);
            event.drill_EASe_setSimpleStateNode(["冲刺"]);
            AudioManager.playSe({name: "Wind7", volume: 80, pitch: 70, pan: 0});
            QJ.MPMZ.tl.GolemChargeDust.call(this, 'start');
        }
        if (data.golemPhase === 'run') {
            QJ.MPMZ.tl.GolemChargeDust.call(this, 'on');
            const tw = $gameMap.tileWidth();
            const accel = data.golemSpeed < data.golemMaxSpeed ? data.golemAcceleration : data.golemBoostAcceleration;
            data.golemSpeed = Math.min(data.golemTopSpeed, data.golemSpeed + accel);
            QJ.MPMZ.tl.GolemChargeSteer(event, data);
            // 实际速度（含减速等移速因子），撞人伤害与眩晕几率都按它算。
            data.golemCurSpeed = data.golemSpeed * QJ.MPMZ.tl.GolemSpeedFactor(event);
            const step = data.golemCurSpeed / tw;
            const rad = data.golemHeading * Math.PI / 180;
            const x = event._realX, y = event._realY;
            if (step > 0) event.mover().dotMoveByDeg(new DotMoveSystem.Degree(data.golemHeading), step);
            const blocked = QJ.MPMZ.tl.GolemRectBlocked(event, event._realX, event._realY);
            if (blocked) event.setPosition(x, y);
            const progress = (event._realX - x) * Math.sin(rad) - (event._realY - y) * Math.cos(rad);
            data.golemRunDistance += Math.max(0, progress) * tw;
            event.updateBoxBodyPositionQJ();
            QJ.MPMZ.tl.GolemChargeBody.call(this, event);
            const residual = data.golemResidual;
            if (residual && data.golemFrame % residual.interval === 0) {
                QJ.MPMZ.tl.ex_senpoResidualEffect(data.eid, residual.color, true, residual.z, residual.time, {matchSprite: true});
            }
            // 沉重的脚步：每跑176像素轻震一次（原速每16帧），越快步点越密。
            data.golemStride += data.golemSpeed;
            if (data.golemStride >= 176) {
                data.golemStride -= 176;
                $gameScreen.startShake(2, 9, 12);
                AudioManager.playSe({name: "Earth2", volume: 45, pitch: 60 + Math.randomInt(20), pan: 0});
            }
            if (blocked || (step > 0 && progress < step * 0.35)) {
                QJ.MPMZ.tl.GolemChargeCrash.call(this, event, true);
            } else if (data.golemFrame >= data.golemMaxRun) {
                QJ.MPMZ.tl.GolemChargeCrash.call(this, event, false);
            }
            return;
        }
        if (data.golemFrame >= data.golemRecover) QJ.MPMZ.tl.GolemSkillEnd.call(this, event);
        return;
    }

    const event = QJ.MPMZ.tl.GolemSkillTarget(extra.eid ?? this?._eventId);
    if (!event) return;
    // 一起步就撞墙太滑稽：冲刺方向前方1格内有障碍时改放重击（撼墙冲刺除外）。
    if (!extra.ladderShake && QJ.MPMZ.tl.GolemChargeBlocked(event)) {
        return QJ.MPMZ.tl.GolemHeavySlam.call(this, {...extra.fallback, eid: event._eventId});
    }
    const hit = {
        damage: extra.damage ?? 100, speedDamageRate: extra.speedDamageRate ?? 0.1,
        knockback: extra.knockback ?? 3, knockAngle: extra.knockAngle ?? 50,
        chargeStun: {
            speed: extra.stunSpeed ?? 12, chance: extra.stunChance ?? 50,
            chancePerSpeed: extra.stunChancePerSpeed ?? 5, frames: extra.stunFrames ?? 180
        }
    };
    event.cancelMove();
    QJ.MPMZ.tl.GolemFacePlayer(event);
    event.drill_EASe_stopAct();
    const autoAnim = !!event._drill_EASA_enabled;
    // 撼墙冲刺先面朝玩家倒退一段作为起跑线（锁定朝向，走路动作照常交给全标签播放），退完再摆威吓姿势蓄势。
    const backoff = extra.ladderShake ? Math.max(0, extra.backoff ?? 144) : 0;
    const dirFix = event.isDirectionFixed();
    if (backoff > 0) event.setDirectionFix(true);
    else QJ.MPMZ.tl.GolemChargePose(event);
    const startSpeed = Math.max(0, extra.startSpeed ?? 2);
    const maxSpeed = Math.max(startSpeed, extra.maxSpeed ?? 11);
    return QJ.MPMZ.tl.GolemSkillShoot(event, QJ.MPMZ.tl.GolemCharge, {
        golemAutoAnim: autoAnim,
        golemPhase: backoff > 0 ? 'backoff' : 'windup',
        golemBackoff: backoff, golemBackoffDistance: 0,
        // 默认按自身走路速度倒退（不含减速等移速因子，逐帧另乘GolemSpeedFactor）。
        golemBackoffSpeed: Math.max(0.5, extra.backoffSpeed ??
            Game_CharacterBase.prototype.distancePerFrame.call(event) * $gameMap.tileWidth()),
        golemBackoffHeading: (event.calcDeg($gamePlayer) + 180) % 360,
        golemDirFix: backoff > 0 ? dirFix : null,
        golemWindup: Math.max(1, extra.windup ?? 40),
        golemLockFrames: Math.max(0, extra.lockFrames ?? 10),
        golemHeading: event.calcDeg($gamePlayer),
        golemSpeed: startSpeed, golemStartSpeed: startSpeed, golemMaxSpeed: maxSpeed,
        golemTopSpeed: maxSpeed * (1 + Math.max(0, extra.speedBoost ?? 1)),
        golemAcceleration: Math.max(0, extra.acceleration ?? 0.6),
        golemBoostAcceleration: Math.max(0, extra.boostAcceleration ?? 0.2),
        golemCurSpeed: 0, golemStride: 176,
        golemTurnRate: Math.max(0, extra.turnRate ?? 4),
        golemHomingCone: extra.homingCone ?? 90,
        golemMaxRun: extra.maxRun ?? 300,
        golemRecover: extra.recover ?? 150,
        golemRunDistance: 0,
        golemCrashMinDistance: extra.crashMinDistance ?? 144,
        golemCrashDamagePerPixel: extra.crashDamagePerPixel ?? 0.7,
        golemCrashDamageMax: extra.crashDamageMax ?? 700,
        golemCharging: false,
        golemLadderShake: !!extra.ladderShake,
        golemResidual: extra.residual === false ? null
            : {interval: 3, color: [255, 90, 40, 255], time: 10, z: 'E', ...extra.residual},
        golemDust: extra.dust === false ? null : {x: -12, y: -156, width: 150, scale: 1.5, ...extra.dust},
        golemDustId: null, golemDustPaused: false,
        golemImpactFx: extra.impactFx === false ? null : {animation: 176, scale: 1, reach: 48, ...extra.impactFx},
        golemBodyOffsetY: extra.bodyOffsetY ?? -16,
        collisionBox: ['C', extra.radius ?? 64],
        existData: [
            {t: ['P'], a: ['F', QJ.MPMZ.tl.GolemHit, [hit]], p: [-1, false, true],
                c: ['S', 'this.data.golemCharging && !this.data.golemHeld && !QJ.MPMZ.tl.ex_playerBulletPhasing()']},
            {t: ['G', ['"enemy"', '"object"']], a: ['F', QJ.MPMZ.tl.GolemHit, [hit]], p: [-1, false, true],
                c: ['S', 'this.data.golemCharging && !this.data.golemHeld']}
        ]
    });
};

// 冲刺蓄势姿势：全标签播放开启时无法手动指定状态元，冲刺期间先关闭（收招时由GolemSkillEnd恢复），摆出威吓。
QJ.MPMZ.tl.GolemChargePose = function (event) {
    event.drill_EASA_setEnabled(false);
    event.drill_EASe_setSimpleStateNode(["威吓"]);
    AudioManager.playSe({name: "Earth3", volume: 70, pitch: 50, pan: 0});
};

// 冲刺探路：沿heading（默认朝向玩家）前进distance格是否会被挡下。
// 用DotMove计算碰撞修正后的落点但不实际移动，与冲刺同一套碰撞；冲刺中会穿过玩家，探路时同样不把玩家算作障碍。
QJ.MPMZ.tl.GolemChargeBlocked = function (event, heading = event.calcDeg($gamePlayer), distance = 1) {
    if (!Number.isFinite(heading)) return true;
    const rad = heading * Math.PI / 180;
    const deg = new DotMoveSystem.Degree(heading);
    const priority = event._priorityType;
    event._priorityType = 0;
    const process = event.mover().createDotMoveProcess();
    process._dpf = distance;
    const point = process.calcMovedPoint(deg.toDirection8(), process.calcDistance(deg));
    event._priorityType = priority;
    // 贴墙滑行会让落点偏离前进方向，冲刺时关闭了滑行，同样视为挡住。
    const progress = (point.x - event._realX) * Math.sin(rad) - (point.y - event._realY) * Math.cos(rad);
    return progress < distance * 0.99 || QJ.MPMZ.tl.GolemRectBlocked(event,
        event._realX + Math.sin(rad) * distance, event._realY - Math.cos(rad) * distance);
};

// 竖井里哥雷姆够不着的落脚点（按地图ID，格坐标含端点）。
// 73号：梯子 x20 第0~39行（第40行是梯子脚下的地面）、上站台 x24~26 第21行、下站台 x15~17 第30行。
QJ.MPMZ.tl.GolemLadderZones = {
    73: [
        {x1: 20, x2: 20, y1: 0, y2: 39},
        {x1: 24, x2: 26, y1: 21, y2: 21},
        {x1: 15, x2: 17, y1: 30, y2: 30}
    ]
};

// 玩家（碰撞框中心所在格）是否在梯子/站台上。
QJ.MPMZ.tl.GolemPlayerOnLadder = function () {
    const zones = QJ.MPMZ.tl.GolemLadderZones[$gameMap.mapId()];
    if (!zones) return false;
    const x = Math.floor($gamePlayer.centerRealX());
    const y = Math.floor($gamePlayer.centerRealY());
    return zones.some(z => x >= z.x1 && x <= z.x2 && y >= z.y1 && y <= z.y2);
};

// 撼墙把玩家从梯子/站台上震下来：沿用73号的高墙坠落（ex_wallFall，按落差结算摔伤，下坠中可闪步受身）。
// 闪步滞空、跳跃中、演出中等不满足 ex_playerFallCheck 的情况不会被震落。
QJ.MPMZ.tl.GolemShakePlayerOffLadder = function () {
    if (!QJ.MPMZ.tl.GolemPlayerOnLadder()) return false;
    if ($gameMap.isEventRunning() || $gamePlayer.isTransferring() ||
        $gameMap.getGroupBulletListQJ('wallFall').length > 0 || !QJ.MPMZ.tl.ex_playerFallCheck(true)) return false;
    const x = Math.floor($gamePlayer.centerRealX());
    let y = Math.floor($gamePlayer.centerRealY()) + 1;
    // ex_wallFallCanLand 会把梯子（22号区域放行）当成落脚点，这里改为跳过梯子、悬空墙面、虚空和不可通行的墙脚。
    const solid = (tx, ty) => ![21, 22, 255].includes($gameMap.regionId(tx, ty)) &&
        [2, 4, 6, 8].some(d => $gameMap.isPassable(tx, ty, d));
    while (y < $gameMap.height() && !solid(x, y)) y++;
    if (y >= $gameMap.height()) return false;
    QJ.MPMZ.tl.ex_wallFall(x, y);
    return true;
};

// 冲刺相撞演出：在碰撞点（屏幕坐标，与QJ的'S'定位相同）播放一次撞击动画，默认在W层盖住哥雷姆与玩家。
QJ.MPMZ.tl.GolemChargeImpactFx = function (x, y) {
    const fx = this.data.golemImpactFx;
    if (!fx) return;
    QJ.MPMZ.Shoot({
        img: ['A', fx.animation],
        position: [['S', x], ['S', y]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        scale: fx.scale,
        existData: [{t: ['AE']}]
    });
};

// 冲刺追踪：朝玩家修正golemHeading。可转角度随速度从turnRate线性降到0（起步最灵活，最高速时笔直冲锋）；
// 玩家偏离当前方向超过homingCone度就不再修正——冲过头不会掉头。
QJ.MPMZ.tl.GolemChargeSteer = function (event, data) {
    const target = event.calcDeg($gamePlayer);
    if (!Number.isFinite(target)) return;
    const diff = ((target - data.golemHeading) % 360 + 540) % 360 - 180;
    if (Math.abs(diff) > data.golemHomingCone) return;
    const span = data.golemTopSpeed - data.golemStartSpeed;
    const agility = span > 0 ? Math.max(0, Math.min(1, (data.golemTopSpeed - data.golemSpeed) / span)) : 0;
    const turn = data.golemTurnRate * agility;
    data.golemHeading = (data.golemHeading + Math.max(-turn, Math.min(turn, diff)) + 360) % 360;
};

// 冲刺扬尘：fuss_c挂在哥雷姆脚底持续喷出，烟团留在原地，连成沿途的一条烟带。
// mode：'start'开始喷出；'off'/'on'被控制时暂停/恢复；'stop'停止喷出，余烟自然散去。
// 预设按常人体型设计：烟团按scale放大、出烟范围拉宽；脚底在贴图底边上方156px（128帧第76行×3倍），身体中心比screenX偏左12px。
QJ.MPMZ.tl.GolemChargeDust = function (mode) {
    const particle = $gameScreen._particle;
    const data = this.data;
    if (!particle || !data) return;
    if (mode === 'start') {
        const dust = data.golemDust;
        if (!dust) return;
        // 每次冲刺用新编号：TRP遇到还没散尽的同名发射器会直接沿用旧的那个。
        const id = `golemChargeDust_${data.golemMapId}_${data.eid}_${this.index}`;
        if (!particle.particleSet(data.eid, id, `event:${data.eid}`, 'fuss_c', 'below')) return;
        particle.particleUpdate([id, 'pos', dust.x, dust.y]);
        particle.particleUpdate([id, 'rect', -dust.width / 2, -12, dust.width, 24]);
        particle.particleUpdate([id, 'scale', '0', `${dust.scale}@0.3`, String(dust.scale * 2)]);
        // 预设只喷0.5秒，改为一直喷到收招。
        particle.particleUpdate([id, 'emitterLifetime', -1]);
        data.golemDustId = id;
        data.golemDustPaused = false;
        return;
    }
    if (!data.golemDustId) return;
    if (mode === 'stop') {
        particle.particleClear(data.golemDustId, false);
        data.golemDustId = null;
    } else if ((mode === 'off') !== data.golemDustPaused) {
        data.golemDustPaused = mode === 'off';
        if (data.golemDustPaused) particle.particleOff(data.golemDustId);
        else particle.particleOn(data.golemDustId);
    }
};

// 冲刺判定跟随哥雷姆身体。
QJ.MPMZ.tl.GolemChargeBody = function (event) {
    this.x = event.centerRealX() * $gameMap.tileWidth();
    this.y = event.centerRealY() * $gameMap.tileHeight() + this.data.golemBodyOffsetY;
    this._needRefreshBox = true;
};

// 撞墙：冲刺距离超过crashMinDistance时停下、强震屏、在撞击处扬起碎石，头顶冒星星晕眩recover帧并撞伤自己。
// 距离不足就撞上，或跑满maxRun兜底收招（hitWall:false）：只刹住停顿20帧，不震屏、不晕眩、不自伤。
QJ.MPMZ.tl.GolemChargeCrash = function (event, hitWall = true) {
    const data = this.data;
    const crashed = hitWall && data.golemRunDistance > data.golemCrashMinDistance;
    data.golemPhase = 'crash';
    data.golemFrame = crashed ? 0 : Math.max(0, data.golemRecover - 20);
    data.golemCharging = false;
    QJ.MPMZ.tl.GolemChargeDust.call(this, 'stop');
    event.cancelMove();
    event.setEnableWallSlide(data.golemWallSlide);
    event.drill_EASe_setSimpleStateNode(["待机"]);
    // 撞墙（含距离不足的轻撞）都在碰撞点播撞击演出：冲刺判定圆心沿前进方向前推reach像素。
    if (hitWall && data.golemImpactFx) {
        const rad = data.golemHeading * Math.PI / 180;
        const reach = data.golemImpactFx.reach;
        QJ.MPMZ.tl.GolemChargeImpactFx.call(this,
            this.inheritX() + Math.sin(rad) * reach, this.inheritY() - Math.cos(rad) * reach);
    }
    // 长距离撞墙与撼墙（距离不足的轻撞也算）都强震屏并播撞击声；190号碎石动画另带砸地音效。
    if (crashed || (hitWall && data.golemLadderShake)) {
        $gameScreen.startShake(8, 9, 36);
        AudioManager.playSe({name: "Damage4", volume: 90, pitch: 75, pan: 0});
    }
    // 撼墙：把躲在梯子/站台上的玩家震下来。
    if (hitWall && data.golemLadderShake) QJ.MPMZ.tl.GolemShakePlayerOffLadder();
    if (!crashed) return;
    const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
    const rad = data.golemHeading * Math.PI / 180;
    const cx = event.centerRealX() - $gameMap.displayX();
    const cy = event.centerRealY() - $gameMap.displayY();
    QJ.MPMZ.Shoot({
        img: ['A', 190],
        position: [['S', (cx + Math.sin(rad)) * tw], ['S', (cy - Math.cos(rad)) * th]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        scale: 0.6,
        z: "E",
        existData: [{t: ['AE']}]
    });
    QJ.MPMZ.Shoot({
        img: "dizzy[5,3,4]",
        groupName: [`golemWarn${data.eid}`],
        position: [['S', cx * tw], ['S', (event._realY - $gameMap.displayY()) * th - 28]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        blendMode: 1,
        scale: 0.8,
        anchor: [0.5, 0.7],
        z: "E",
        existData: [{t: ['Time', data.golemRecover], d: [0, 10]}]
    });
    if (data.golemCrashDamageMax > 0) {
        AudioManager.playSe({name: "Break", volume: 90, pitch: 60, pan: 0});
        // 超出起算距离的额外距离每像素+crashDamagePerPixel点，至少1点、至多crashDamageMax点。
        const extraDistance = data.golemRunDistance - data.golemCrashMinDistance;
        const damage = Math.min(data.golemCrashDamageMax,
            Math.max(1, Math.floor(extraDistance * data.golemCrashDamagePerPixel)));
        // 防御穿透100%：无论防御多高都按上式结算；打空血量时由D开关进入死亡页。
        QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage,
            {nonPlayerDamage: true, defPenetration: 100}, {target: event});
    }
};

//=============================================================================
// 通用：魔物吼叫冲击波（FilterControllerMZ 的 shockwave 全屏滤镜）
//=============================================================================
// 吼叫演出：从魔物身上接连放出冲击波，持续 duration 帧，可附带吼叫音效与震屏。在事件脚本里调用一次：
//   QJ.MPMZ.tl.RoarShockwave.call(this, {duration: 90, se: "Monster8"});
//   QJ.MPMZ.tl.RoarShockwave.call(this, {duration: 60, se: {name: "Monster4", pitch: 130}, x: 18, y: -86});
// se 可写音效名（音量90、音调100）或音效对象（未写的项沿用默认）；不写则不播放。
// 圆心 = QJ判定框中心（screenBoxXShowQJ/YShowQJ，跟随事件页的 <BoxOffset>）+ x/y 地图像素偏移，对准嘴部即可；
//   eid 可指定其他事件（默认当前事件）。
// 每 interval 帧放出一圈，以 speed（屏幕像素/帧）扩散到 maxRadius 后消失，越往外越弱（滤镜自带衰减）；
// amplitude 为扭曲强度、wavelength 为波纹宽度（屏幕像素），brightness>1 时波纹带一点亮边。
// 圆心按屏幕像素逐帧换算，镜头缩放、震屏时也跟着魔物；每圈都是一次全屏滤镜，同屏最多 maxRings 圈（手机端默认2圈）。
// shake 为吼叫期间的震屏 [强度, 速度, 帧数]（默认 [3, 8, duration]，传 null 不震）。
// target 默认 "FullScreen"（整个地图画面，含挂在地图层的图片HUD与光照遮罩）；
// 只想扭曲地图与角色、不碰图片时用 "TileAndCharsAndParallax"（两者原本都挂着色调滤镜，不会多出离屏渲染层）。
// 黑暗处没有可扭曲的像素，波纹只在有光照的区域（光源、火把）和图片上看得出来。
QJ.MPMZ.tl.RoarShockwave = function (extra = {}) {
    if (extra.tick) {
        const data = this.data;
        const event = $gameMap.event(data.roarEid);
        const alive = event && !event._erased;
        const t = data.roarTime++;
        if (alive && t < data.roarDuration && t >= data.roarNextRing && data.roarRings.length < data.roarMaxRings) {
            const id = `roarShockwave${data.roarEid}_${this.index}_${data.roarRingCount++}`;
            $gameMap.createFilter(id, "shockwave", data.roarTarget);
            // ShockwaveFilter 的波纹半径 = time × speed(默认500)，FilterController 每帧给 time 加 addiTime。
            $gameMap.setFilterAddiTime(id, data.roarSpeed / 500);
            data.roarRings.push(id);
            data.roarNextRing = t + data.roarInterval;
        }
        const center = alive ? QJ.MPMZ.tl.RoarShockwaveCenter(event, data.roarOffsetX, data.roarOffsetY) : null;
        data.roarRings = data.roarRings.filter(id => {
            const fc = $gameMap.getFilterController(id);
            if (!fc || fc.isErased()) return false;
            if (!center || fc._time * 500 >= data.roarMaxRadius) {
                fc.erase();
                return false;
            }
            $gameMap.setFilter(id, [center.x, center.y, data.roarMaxRadius,
                data.roarAmplitude, data.roarWavelength, data.roarBrightness]);
            return true;
        });
        if (t >= data.roarDuration && data.roarRings.length === 0) this.setDead();
        return;
    }

    const eid = extra.eid ?? this?._eventId;
    const event = $gameMap.event(eid);
    if (!event) return;
    const duration = extra.duration ?? 90;
    const shake = extra.shake === undefined ? [3, 8, duration] : extra.shake;
    if (shake) $gameScreen.startShake(...shake);
    if (extra.se) {
        const se = typeof extra.se === "string" ? {name: extra.se} : extra.se;
        AudioManager.playSe({volume: 90, pitch: 100, pan: 0, ...se});
    }
    return QJ.MPMZ.Shoot({
        groupName: [`roarShockwave${eid}`],
        position: [['S', 0], ['S', 0]], img: 'null1', opacity: 0,
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        existData: [],
        roarEid: eid,
        roarTarget: extra.target ?? "FullScreen",
        roarTime: 0,
        roarDuration: duration,
        roarInterval: extra.interval ?? 15,
        roarNextRing: 0,
        roarRingCount: 0,
        roarRings: [],
        roarMaxRings: extra.maxRings ?? (Utils.isMobileDevice() ? 2 : 3),
        roarSpeed: extra.speed ?? 28,
        roarMaxRadius: extra.maxRadius ?? 1200,
        roarAmplitude: extra.amplitude ?? 36,
        roarWavelength: extra.wavelength ?? 140,
        roarBrightness: extra.brightness ?? 1.15,
        roarOffsetX: extra.x ?? 0,
        roarOffsetY: extra.y ?? 0,
        moveF: [[0, 0, QJ.MPMZ.tl.RoarShockwave, [{tick: true}]]]
    });
};

// 判定框中心加偏移后换算成屏幕像素：shockwave 滤镜挂在整个地图层上，圆心按屏幕坐标计算，
// 经由贴图父容器的变换即可计入镜头缩放与震屏；找不到贴图时按缩放倍率近似。
QJ.MPMZ.tl.RoarShockwaveCenter = function (event, ox = 0, oy = 0) {
    const local = new PIXI.Point(event.screenBoxXShowQJ() + ox, event.screenBoxYShowQJ() + oy);
    const sprite = SceneManager._scene?._spriteset?._characterSprites?.find(s => s._character === event && s.parent);
    if (sprite) return sprite.parent.toGlobal(local);
    const zoom = $gameScreen.zoomScale();
    return {x: local.x * zoom, y: local.y * zoom};
};

// 哥雷姆身上的红色火焰：1号地图126号事件第2页（沉睡）注释 =>scriptCall[QJ.MPMZ.tl.GolemFlame.call(this, 'sleep')]，
// 第3页（战斗）注释写 'awake'，第4页复活分支在咆哮（RoarShockwave）那行之后加脚本 QJ.MPMZ.tl.GolemFlame.call(this, 'awake')。
// - sleep：只是闷烧，火很淡、烧得慢（rate），没有盖在身上的前层，火光也弱。pages [1, 3]：第2页点着后，
//   被打醒进第4页复活、站起来时都不熄，直到咆哮换成 awake。contain 8 不是为了收范围（躺着时几乎看不出差别），而是让
//   轮廓里面不画火：站起来时躺姿轮廓内部的火才不会从腿间透出来（见 crimson-flame.js 的 contain）。
// - awake：咆哮时点着，换掉 sleep（名字不同就先淡掉），烧得明显些，contain 0 把火关在身体轮廓的包围盒里，fadeIn 接上
//   sleep 的淡出。pages [2, 3]：从第4页带进第3页。点着时是威吓姿势（双臂张开，比站姿宽一圈），第3页开头的注释再调一次，
//   已经在烧就 reread 按站姿重读轮廓（不熄火）；从第3页进图（读档、回图）时也由这条注释点着。追着玩家转身靠 recapture。
//   死亡也进第4页，pages 拦不住，until 认第4页开头 +1 的 _KillCount：到 2 就是真的死了，火淡出。
// glow 换掉第1页设的自发光（radius 180、gain 1），火光跟着换档；死亡时第4页照旧 fadeEventGlow。
// density 按 PixelFX 的量化 0.25 一档，写别的数也会吸到最近的档。
QJ.MPMZ.tl.GolemFlameLook = {
    sleep: {density: 0.25, opacity: 0.45, front: false, rate: 0.5, contain: 8, pages: [1, 3], glow: {radius: 130, gain: 0.4}},
    awake: {density: 0.5, opacity: 0.85, front: false, recapture: true, contain: 0, fadeIn: 20, pages: [2, 3], reread: true,
        until: (eid) => `($gameMap.event(${eid})?._KillCount || 0) >= 2`, glow: {radius: 180, gain: 0.8}},
};
// this 可以是事件（页注释 =>scriptCall）或事件的解释器（事件指令里的脚本）
QJ.MPMZ.tl.GolemFlame = function (stage) {
    const look = QJ.MPMZ.tl.GolemFlameLook[stage];
    const event = this instanceof Game_Interpreter ? $gameMap.event(this.eventId()) : this;
    if (!look || !event) return;
    const glow = {color: '#ff1d1d', core: 0, flicker: true, offsetX: -12, offsetY: -164, ...look.glow};
    const until = typeof look.until === 'function' ? look.until(event.eventId()) : look.until;
    dingk.Loot.crimsonSpriteFlame.call(event, {scale: 3, z: [2.9, 3.5], pages: true, ...look, name: stage, until, glow});
};

// 哥雷姆死亡（1号地图126号事件第4页）：等够原淡出的120帧再接"兄杀"演出，
// 身体约101帧散完，之后光点还能清楚地飘一拍，再被模糊和标题盖住。
QJ.MPMZ.tl.GolemDisintegrate = function () {
    if (QJ.MPMZ.tl.ex_disintegrateDeath.call(this, {look: 'golem'})) this.wait(120);
};
