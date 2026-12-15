//=============================================================================
//
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][武器特效模板]
 * @author 仇九
 *
 * @help 
 * 
 *
 */
//=============================================================================
//近战武器特效
//=============================================================================

// 米斯特汀武器化按钮：与武器图标使用同一屏幕坐标系。
QJ.MPMZ.tl.mistilteinnButtonIsMobile = function (bullet) {
    const options = bullet.data.extra.mistilteinnButton;
    // 新按钮在创建时缓存；旧存档中的按钮只补查一次。
    if (options.mobile === undefined) options.mobile = Utils.isMobileDevice();
    return options.mobile;
};

// 只由米斯特汀武器按钮刷新：提示挂在按钮 Sprite 下，随其缩放、隐藏和销毁。
QJ.MPMZ.tl.updateMistilteinnKeyHint = function () {
    const spriteset = SceneManager._scene?._spriteset;
    if (!spriteset) return;
    let sprite = this._mistilteinnHintSprite;
    if (!sprite?.parent || sprite._destroyed || sprite._mistilteinnHintSpriteset !== spriteset) {
        // 仅首次创建或返回地图重建 Sprite 时查找，不逐帧扫描弹幕容器。
        sprite = $gameMap.findBulletSpriteQJ(this);
        if (!sprite) return;
        // Sprite 只作运行期缓存，不写进弹幕存档。
        Object.defineProperty(this, '_mistilteinnHintSprite', {value: sprite, writable: true, configurable: true});
        sprite._mistilteinnHintSpriteset = spriteset;
    }
    if (!sprite._mistilteinnKeyHintBitmap) {
        const bitmap = new Bitmap(32, 36);
        bitmap.fontFace = 'Arial';
        bitmap.fontSize = 22;
        bitmap.fontBold = true;
        bitmap.textColor = '#ffffff';
        bitmap.outlineColor = '#181018';
        bitmap.outlineWidth = 5;
        bitmap.drawText('E', 0, 0, 32, 36, 'center');
        const hint = new Sprite(bitmap);
        hint.anchor.set(1, 1);
        sprite._mistilteinnKeyHintBitmap = bitmap;
        sprite._mistilteinnKeyHint = hint;
        sprite.addChild(hint);
        // 只处理这一枚按钮的实例，不改写所有 QJ 弹幕精灵的 destroy。
        const destroy = sprite.destroy;
        sprite.destroy = function () {
            const bitmap = this._mistilteinnKeyHintBitmap;
            this._mistilteinnKeyHintBitmap = null;
            destroy.apply(this, arguments);
            if (bitmap) bitmap.destroy();
        };
    }
    // 图标按显示尺寸放大，提示是它的子节点会被一起放大，要除掉。图标可能晚于提示载入，所以每次都看
    const hint = sprite._mistilteinnKeyHint, iconScale = sprite._iconDisplayScale || 1;
    if (hint._iconScale === iconScale) return;
    hint._iconScale = iconScale;
    hint.scale.set(1 / iconScale, 1 / iconScale);
    hint.x = sprite._frame.width * (1 - sprite.anchor.x) + 4 / iconScale;
    hint.y = sprite._frame.height * (1 - sprite.anchor.y) + 4 / iconScale;
};

QJ.MPMZ.tl.isPointerOverMistilteinnButton = function (bullet) {
    const checkAttackCapture = !bullet;
    if (!bullet) {
        const id = $gameMap.getGroupBulletListQJ('MistilteinnWeapon')[0];
        bullet = id === undefined ? null : $gameMap.bulletQJ(id);
    }
    if (!bullet || bullet.dead || !bullet.data.extra?.mistilteinnButton) return false;
    const mobile = QJ.MPMZ.tl.mistilteinnButtonIsMobile(bullet);
    // 激活后按钮虽然隐藏，仍吞掉本次尚未松开的按压，避免同帧或长按穿透为普攻。
    if (checkAttackCapture && bullet._mistilteinnClickCaptured && (mobile ? TouchInput.isPressed() : TouchInput.drill_isLeftPressed())) return true;
    const actor = $gameParty.leader();
    const weapon = actor?.equips()[0];
    if (!weapon || (weapon.baseItemId || weapon.id) !== 37 || actor.isStateAffected(96)) return false;
    const parent = SceneManager._scene?._spriteset;
    if (!parent || SceneManager.isSceneChanging()) return false;
    const pointer = mobile ? TouchInput : TouchInput.drill_COI_getMousePos();
    // 使用基础图标范围，悬停演出不会改变命中范围；无需遍历子弹精灵。
    const x = bullet.screenXShowQJ() * parent.scale.x + parent.x;
    const y = bullet.screenYShowQJ() * parent.scale.y + parent.y;
    const baseScale = (mobile ? 2 : 1) / $gameScreen.zoomScale();
    return Math.abs(pointer.x - x) <= ImageManager.iconWidth * baseScale * Math.abs(parent.scale.x) / 2 &&
        Math.abs(pointer.y - y) <= ImageManager.iconHeight * baseScale * Math.abs(parent.scale.y) / 2;
};

// 独立发射器 ID，不覆盖场景火炬或玩家身上的激活粒子。
QJ.MPMZ.tl.updateMistilteinnButtonParticle = function (visible) {
    const particle = $gameScreen._particle;
    if (!visible) {
        if (this._mistilteinnParticleId) particle.particleClear(this._mistilteinnParticleId, true);
        this._mistilteinnParticleId = null;
        return;
    }
    const current = this._mistilteinnParticleId && particle.dataWithId(this._mistilteinnParticleId, true);
    if (current && !current.destroy && !current.quit) return;
    // Sprite 尚未建立时绑定会失败，下帧重试。
    this._mistilteinnParticleSerial = (this._mistilteinnParticleSerial || 0) + 1;
    const id = `MistilteinnButton-${this.index}-${this._mistilteinnParticleSerial}`;
    const data = particle.particleSet(0, id, `QJBullet:${this.index}`, 'mysterious_torch_c', 1);
    if (!data) return;
    this._mistilteinnParticleId = id;
    particle.particleUpdate([id, 'pos', 0, 15]);
    particle.particleUpdate([id, 'color', '#ff5d78']);
};

// 只在激活/状态切换时更新现有武器图标，不重建装备栏、不修改武器数据库图标。
QJ.MPMZ.tl.refreshMistilteinnWeaponIcon = function () {
    const actor = $gameParty.leader();
    const weapon = actor?.equips()[0];
    if (!weapon || (weapon.baseItemId || weapon.id) !== 37) return;
    const icon = actor.isStateAffected(96) ? 261 : 277;
    for (const id of $gameMap.getGroupBulletListQJ('playerWeaponImg')) {
        const bullet = $gameMap.bulletQJ(id);
        if (!bullet || bullet.dead || !bullet.data) continue;
        if (bullet.data.img?.[0] !== 'I' || bullet.data.img[1] !== icon) {
            bullet.changeAttribute('img', ['I', icon]);
            if (bullet.data.z === 'A') dingk.Loot.equipSurfaceFx(bullet, weapon, icon, 0);
        }
    }
};

QJ.MPMZ.tl.MistilteinnWeaponizationEffect = function (extra = {}) {
    const tag = 'MistilteinnWeapon';
    const actor = $gameParty.leader();
    const weapon = actor?.equips()[0];
    const equipped = weapon && (weapon.baseItemId || weapon.id) === 37;

    // 仅由96号状态的到期计时器调用；卸装/死亡移除状态不会进入这里。
    if (extra.expire) {
        const owner = $gameActors.actor(1);
        if (!owner.isStateAffected(96)) return;
        if (actor === owner) QJ.MPMZ.tl.MistilteinnWeaponAttack({finish: true});
        owner.removeState(96);
        return;
    }
    // 兼容旧存档中尚未到期的remove计时器，保留原定到期时间。
    if (!extra.refresh && equipped && actor.isStateAffected(96)) {
        const timer = $gameSystem.getGameTimeEventByKey('state96');
        if (timer && timer.command === 'remove' && timer.target === 96) {
            timer.command = 'script';
            timer.target = 'QJ.MPMZ.tl.MistilteinnWeaponizationEffect({expire:true});';
        }
    }

    if (extra.refresh) {
        if (this.dead) return;
        if (!equipped) {
            QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(this, false);
            this.setDead();
            return;
        }
        // 旧存档中的无图监听弹幕也迁移为按钮，不再检查攻击动作。
        if (!this.data.extra?.mistilteinnButton) {
            QJ.MPMZ.tl.MistilteinnWeaponizationEffect();
            return;
        }
        const options = this.data.extra.mistilteinnButton;
        const mobile = QJ.MPMZ.tl.mistilteinnButtonIsMobile(this);
        if (!mobile) QJ.MPMZ.tl.updateMistilteinnKeyHint.call(this);
        // 装备恢复可能先于地图缩放恢复：不能只在 Shoot 时除以 zoomScale。
        // 每帧抵消地图缩放、镜头偏移和滚动，维持固定 HUD 坐标与屏幕尺寸。
        const zoom = $gameScreen.zoomScale();
        const parent = SceneManager._scene?._spriteset;
        const displayX = $gameMap.displayX() * QJ.tileSize;
        const displayY = $gameMap.displayY() * QJ.tileSize;
        this._x = this.x = (1776 - (parent?.x || 0)) / zoom + displayX;
        this._y = this.y = (228 - (parent?.y || 0)) / zoom + displayY;
        this._orginDisplayX = displayX;
        this._orginDisplayY = displayY;
        const scale = 1 / zoom;
        const previousZoom = this._mistilteinnZoom || this.data.extra.mistilteinnButton.initialZoom || zoom;
        const zoomChanged = previousZoom !== zoom;
        let currentScale = this.scaleX * previousZoom / zoom;
        this._mistilteinnZoom = zoom;
        if (this._mistilteinnClickCaptured && !(mobile ? TouchInput.isPressed() : TouchInput.drill_isLeftPressed())) {
            this._mistilteinnClickCaptured = false;
        }
        const active = actor.isStateAffected(96);
        if (this._mistilteinnActive !== active) {
            QJ.MPMZ.tl.refreshMistilteinnWeaponIcon();
            this._mistilteinnActive = active;
            this.changeAttribute('opacity', active ? 0 : 1);
            this._mistilteinnHovered = false;
            this.timelineEffectList.B.length = 0;
            this.changeAttribute('scale', scale);
            currentScale = scale;
        }
        // 保留这一枚隐藏按钮监听状态结束，隐藏期间不进行指针或点击检测。
        if (active) {
            QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(this, false);
            if (zoomChanged) this.changeAttribute('scale', scale);
            return;
        }
        const stone = $dataItems[20];
        const hasStone = $gameParty.numItems(stone) > 0;
        // 数量直接查库存；只有可用性变化时更新静态 tone，避免每帧重设滤镜。
        if (options.hasStone !== hasStone) {
            options.hasStone = hasStone;
            this.changeAttribute('tone', hasStone ? [0, 0, 0, 0] : [0, 0, 0, 255]);
        }
        QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(this, hasStone);
        const hovered = QJ.MPMZ.tl.isPointerOverMistilteinnButton(this);
        if (hovered !== !!this._mistilteinnHovered || zoomChanged) {
            this.timelineEffectList.B.length = 0;
            const targetScale = scale * (hovered ? 1.35 : 1);
            // 从当前大小过渡，快速移入移出时也连续；只在状态/缩放变化时重建。
            this.changeAttribute('scale', `0|${currentScale}~10/${targetScale}~9999999|${targetScale}`);
        }
        this._mistilteinnHovered = hovered;
        const clicked = hovered && (mobile ? TouchInput.isTriggered() : TouchInput.drill_isLeftTriggered());
        const keyTriggered = !mobile && !SceneManager.isSceneChanging() &&
            !$gameMessage.isBusy() && !$gameMap.isEventRunning() && Input.drill_isKeyTriggered('e');
        if (!clicked && !keyTriggered) return;
        if (clicked) this._mistilteinnClickCaptured = true;
        if (!hasStone) {
            SoundManager.playBuzzer();
            return;
        }
        /*
        const particleTag = 'Mistilteinn-P';
        $gameScreen._particle.particleSet(0, particleTag, 'player', 'monster_sp2');
        $gameScreen._particle.particleUpdate([particleTag, 'color', '#ff0000']);
        */
        actor.addState(96);
        QJ.MPMZ.tl.refreshMistilteinnWeaponIcon();
        weapon.wtypeId = 1;
        $gameParty.gainItem(stone, -1);
        $gameSystem._drill_GFTH_styleId = 4;
        $gameTemp.drill_GFTH_pushNewText("\\ii[20]");
        this._mistilteinnActive = true;
        this._mistilteinnHovered = false;
        this.changeAttribute('opacity', 0);
        this.timelineEffectList.B.length = 0;
        QJ.MPMZ.tl.updateMistilteinnButtonParticle.call(this, false);
        return;
    }

    QJ.MPMZ.deleteProjectile(tag);
    if (!equipped) return;
    const mobile = Utils.isMobileDevice();
    const hasStone = $gameParty.numItems($dataItems[20]) > 0;
    QJ.MPMZ.Shoot({
        groupName: [tag],
        img: ['I', 64],
        // 武器图标为 (1872, 228)，按钮向左留出 96 像素。
        position: [['S', 1776 / $gameScreen.zoomScale()], ['S', 228 / $gameScreen.zoomScale()]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        scale: 1 / $gameScreen.zoomScale(),
        collisionBox: ['C', mobile ? 16 : 8],
        opacity: actor.isStateAffected(96) ? 0 : 1,
        tone: hasStone ? [0, 0, 0, 0] : [0, 0, 0, 255],
        immuneTimeStop: true,
        onScreen: true,
        z: actor.hasSkill(55) ? 'MF_UR' : 'A',
        moveType: ['S', 0],
        existData: [],
        extra: { mistilteinnButton: { mobile, hasStone, initialZoom: $gameScreen.zoomScale() } },
        moveF: [[1, 0, QJ.MPMZ.tl.MistilteinnWeaponizationEffect, [{ refresh: true }]]]
    });
};


// 米斯特汀唤醒（96号状态）的物理/魔法防御穿透百分比，唯一来源：
// 96号状态的 Custom Apply/Remove Effect 按它加减角色的 _defPenetration/_mdfPenetration，
// 魔剑自己的剑气、回旋斩（不读角色身上的穿透）也用它。
QJ.MPMZ.tl.mistilteinnPenetration = 33;

// 魔剑自身的追加攻击：唤醒期间每个实际攻击动作/回旋周期必定追加一次剑波。
QJ.MPMZ.tl.MistilteinnWeaponAttack = function (extra = {}) {
    const actor = $gameParty.leader();
    const weapon = actor?.equips()[0];
    if (!weapon || (weapon.baseItemId || weapon.id) !== 37
        || actor.isDead() || !actor.isStateAffected(96)) return;

    const beams = QJ.MPMZ.tl.ex_mistilteinnBeamFx;
    QJ.MPMZ.tl.ex_spinSlashFx.prewarm();
    beams.prewarm();
    const spinningSlash = extra.finish && Math.randomInt(2) === 1;
    // 普通攻击打出的剑气随机一种，收招另算。回旋斩每击100%攻击力，沿用±10%伤害浮动。
    const beamKind = extra.finish ? 'plain' : beams.pick();
    let damage = Math.round(chahuiUtil.getVarianceDamage(3) * beams.rates[beamKind]);
    if (spinningSlash) damage = Math.round(20 + 2 * chahuiUtil.getVarianceDamage(1));
    const posX = extra.finish ? $gamePlayer.screenBoxXShowQJ() : this.inheritX();
    const posY = extra.finish ? $gamePlayer.screenBoxYShowQJ() : this.inheritY();
    let angle = extra.angle ?? (extra.bladeDirection ? this.rotationImg : chahuiUtil.getCharacterAngle(-1));
    if (extra.mouseDirection) {
        // 与ex_swordEnergyAttack的方向模式1一致，每次发射时读取当前瞄准方向。
        angle = Utils.isMobileDevice() ? (Input._pressAngle['ok'] || 0)
            : QJ.MPMZ.model[0].initialRotationExtra(['M'], null, [posX, posY]);
    }
    const options = {
        playerCast: true, posX, posY, angle, damage,
        // 只保留96号状态提供的物理/魔法穿透，不复制其他来源的穿透。
        defPenetration: QJ.MPMZ.tl.mistilteinnPenetration, mdfPenetration: QJ.MPMZ.tl.mistilteinnPenetration,
        // 41 号敌性追踪：三种剑气和收招散射射出的剑气都会拐向附近的敌人，见 ex_mistilteinnBeamTracking
        tracking: actor.hasSkill(41)
    };
    if (spinningSlash) {
        // 收招时在10格内选择最近的存活敌人，朝它出手并一路追踪。
        let nearestDistance = 480 * 480;
        const mapId = $gameMap.mapId();
        for (const eid of $gameMap.getGroupEventListQJ('"enemy"')) {
            const enemy = $gameMap.event(eid);
            if (!enemy || enemy._erased || $gameSelfSwitches.value([mapId, eid, 'D'])
                || !($gameSelfVariables.value([mapId, eid, 'HP']) > 0)) continue;
            const x = enemy.screenBoxXShowQJ();
            const y = enemy.screenBoxYShowQJ();
            const distance = (x - posX) ** 2 + (y - posY) ** 2;
            if (distance > nearestDistance) continue;
            nearestDistance = distance;
            // 完全重叠时没有有效瞄准角度，沿用原始朝向。
            options.angle = distance > 0 ? QJ.calculateAngleByTwoPointAngle(posX, posY, x, y) : angle;
            options.targetId = enemy._eventId;
        }
        return QJ.MPMZ.tl.MystletainnSpinningSlash(options);
    }
    if (beamKind === 'force' || beamKind === 'fork') {
        const beam = beams.shoot(beamKind, options);
        if (beam) return beam;
        // 挑的时候名额还够，但还是没放出来(PixelFX 别的错误)：这一击照样补一道旧贴图剑气，伤害换成它的倍率
        options.damage = Math.round(damage / beams.rates[beamKind] * beams.rates.plain);
    }
    options.beam = !extra.finish;
    if (options.beam) options.scarChance = beams.scarChance;
    return QJ.MPMZ.tl.MystletainnScatterSwordBeamCluster(options);
};

// 冲撞攻击移动路线
QJ.MPMZ.tl.ex_playerDashAttackPath = function (initialize, angle) {
	
  if (initialize && initialize === "start") {
	  let angle = 0;
	  if (Utils.isMobileDevice()) {
		 angle = Input._pressAngle['ok']?Input._pressAngle['ok']:0;
	  } else {
        let ax = ($gamePlayer._realX + 0.5 - $gameMap.displayX()) * 48;
        let ay = ($gamePlayer._realY + 0.5 - $gameMap.displayY()) * 48;
        let bx = TouchInput.x / 2 + $gameMap.displayX();
        let by = TouchInput.y / 2 + $gameMap.displayY();
        angle = QJ.calculateAngleByTwoPointAngle(ax, ay, bx, by);
	}
    let deadCode =
      `$gameParty.leader().removeState(82);
       $gamePlayer.drill_EASe_stopAct();
       $gamePlayer.drill_EASA_setEnabled( true );`;

    let color = [255, 255, 255, 255];
    if (!$gameParty.leader().isStateAffected(67)) {
      var r = 255, g = 150, b = 0;
      color = [r, g, b, 255];
    } else {
      var r = 50, g = 140, b = 200;
      color = [r, g, b, 255];
    }

    // 幽灵闪步效果
    if ($gameParty.leader().hasSkill(92)) {
      r = 144; g = 0; b = 255;
      color = [r, g, b, 255];
    }

    // 附加加速 buff
    $gameParty.leader().addState(82);

    var dash = QJ.MPMZ.Shoot({
      position:       [['P'], ['P']],
      initialRotation:['S', 0],
      imgRotation:    ['F'],
      moveType:       ['D', true],
      collisionBox:   ['C', 30],
      existData: [
        { t: ['Time', 65], a: ['S', deadCode] },
        { t: ['G', ['"enemy"', '"object"']], a: ['F', QJ.MPMZ.tl.ex_playerDashCombo, ['start']] }
      ],
      moveF: [
        [1, 0, QJ.MPMZ.tl.ex_playerDashAttackPath, ['move', angle]],
        [0, 3, QJ.MPMZ.tl.ex_senpoResidualEffect, [-1, color]]
      ]
    });
    return;
  }

  if (initialize && initialize === "move") {
    let target = $gamePlayer;
    target.dotMoveByDeg(angle);
  }
};


// 玩家必杀技
QJ.MPMZ.tl.ex_playerDashCombo = function (initialize, args) {

	
  if (initialize && initialize === "start") {
	  
    if (!args.target || !args.target instanceof Game_Event) {
	    return;
    }
	
	let posX = args.target.screenBoxXShowQJ();
    let posY = args.target.screenBoxYShowQJ(); - 4; 	
	const player = $gameParty.leader();
    $gameScreen.showPicture(9, "black", 0, 0, 0, 120, 120, 0, 0);
    $gameScreen.movePicture(9, 0, 0, 0, 120, 120, 255, 0, 20);
    // 敌人被控
	args.target._IsDisabledCounter += 210;
	// 玩家被控
	$gameSwitches.setValue(14, true);
	$gameSystem._drill_COI_map_mouse = false;
	player.addState(69);
    TouchInput._mousePressed = false;
	$gameSystem._drill_COI_map_KPMove = false;
    if (player.equips()?.[0]?.wtypeId === 1) {
        QJ.MPMZ.Shoot({
        img: ['A', 223],
	    initialRotation: ['S', 0],
        imgRotation: ['S', 0],
        position: [["S",posX], ["S",posY]],	
        eid:args.target._eventId,
        moveType: ["S", 0],	
        z: "A",
        existData: [{ t: ["Time", 175] }],
        deadF: [[QJ.MPMZ.tl.ex_playerDashCombo, ["end"]]]
        });
    } else {
        QJ.MPMZ.Shoot({
        position: [["S",posX], ["S",posY]],	
        eid:args.target._eventId,
        moveType: ["S", 0],		  
        existData: [{ t: ["Time", 150] }],
        moveF: [[30, 5, QJ.MPMZ.tl.ex_playerDashCombo]],
        deadF: [[QJ.MPMZ.tl.ex_playerDashCombo, ["end"]]]
        });
    }
    return;
  }

  if (initialize && initialize === "end") {
	  
	  $gamePlayer.drill_EASA_setEnabled( true );
	  $gamePlayer.drill_EASe_setAct( "技能动作1" );
    setTimeout(() => {
      $gameScreen.erasePicture(9);
      AudioManager.playSe({ name: "Battle3", volume: 60, pitch: 70, pan: 0 });
    let posX = this.inheritX();
    let posY = this.inheritY();
    let damage = Math.round(5 * chahuiUtil.getVarianceDamage(1) + (0.5 * $gameParty.leader().mhp));
	if ($gameParty.leader().equips()[0] && $gameParty.leader().equips()[0].baseItemId == 4) {
		damage += 20 * chahuiUtil.getVarianceDamage(1);
	}
	damage += Math.round(damage * (1 - $gameParty.leader().hpRate()));

    QJ.MPMZ.Shoot({
	  img: "Magic/kusa",
	  initialRotation: ['S', 0],
      imgRotation: ['S', 0],
	  scale: '0|0.6~60/1.2~999|1.2',
	  opacity:'0|1~60/0~999|0',
	  collisionBox:['C',4],
      position: [["S",posX], ["S",posY]],
      moveType: ["S", 0],	
      z: "A",	  
      existData: [
	                { t: ["Time", 60], a: ["S", `$gameSwitches.setValue(14, false);
					                            $gameParty.leader().removeState(69);
	                                            $gameParty.leader().removeState(82);
	                                            $gameSystem._drill_COI_map_mouse = true;
	                                        `] },
					{ t:['G',['"enemy"','"object"']], a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[damage,{noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:0,weaponAttack:true}]], p:[-1,false,true], c:['T',10,66,true] },						
											
				],
    });	  
    }, 350);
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
  let posX = this.inheritX();
  let posY = this.inheritY();

  const p = randPointInCircle(posX, posY, 40);
  posX = p.x;
  posY = p.y;

  let scale = (50 + Math.randomInt(50)) / 100;

  QJ.MPMZ.Shoot({
      //img: "Magic/HitSpecial2[5,2,4]",
      img: ['A', 222],
      initialRotation: ["S", angle],
      //existData: [{ t: ["Time", 39] }],
      existData: [{ t: ["AE"] }],
      position: [["S", posX], ["S", posY]],
      moveType: ["S", 0],
      z: "A",
      scale: scale,
      moveJS: [[
        1, 999,
        `let seName = 'Blow' + (1 + Math.randomInt(3));
         AudioManager.playSe({ name: seName, volume: 50, pitch: 80 + Math.randomInt(40), pan: 0 });`
      ]]
   });

};

// ==================== 元素雾 ====================
// 附着在武器上的异常状态（攻击附加冰结、炎上、打雷、中毒、湿润）共用的雾团模板，触发逻辑全部共用：
// · 普通挥砍（含燕返）：ex_elementMist.swing 沿刀光扫过的弧线生成5团雾，各团在刀光扫过它的那一帧冒出、随挥砍逐段铺开；
// · 旋转/飞行类斩击：ex_elementMist.attachTrail 给刀身判定弹挂上 ex_elementMistTrail，沿刀身轨迹留雾；
// · 弓箭：ex_elementArrow.attachAll 在箭头挂雾，每碰到一个敌人检定一次，雾不在地图上残留。
// 元素可以另在地上留下东西（register 的 swingResidue / trailResidue / arrowResidue）：现在只有水元素，
// 挥砍在身前留一滩水迹、旋风斩和闪步太刀每转过约150°留一滩、主箭沿途每6帧留一滩。
// 雾团固定在地图上、本身不造成伤害；刀光扫到该处时才出现（判定区与粒子同时出现，之前只有1px的占位判定），
// 缺省出现后第10帧起每21帧对雾中敌人做一次异常检定（雷雾只在第2帧检定一次）；
// 判定时长 = 该团粒子从喷出到最后一颗消失的时长（由粒子预设算出），雾气散尽时子弹与判定区一起消失。
// 挥砍与旋转类的雾团判定区是扇形：顶点在挥砍/旋转中心、半径等于刀身长度，各团首尾相接铺满刀身扫过的扇面（刀尖也判得到）；
// 扇形都交汇在中心，同一次攻击的雾团对同一个敌人每轮只检定一次（claimCheck），不同攻击的雾团照样各自检定。
// 各元素的差异写在注册表 ex_elementMist.elements 里（register 登记）：异常状态 id、检定几率与存在时间公式、加成备注、
// 粒子预设、施加函数、是否跳过已中招的目标，以及元素反应（加入的元素分组、元素量、失效判定、遇水/遇火的反应）。新增元素只需 register 一条，调用点不用改。
// 已登记的异常不再随武器命中继承（ex_checkAddedStatus 读 managesState）。
// 子弹进存档：data 只记元素名 mistElement，函数走全局路径，配置里的函数不进存档。
QJ.MPMZ.tl.ex_elementMist = function(extra = {}, args) {
    const mist = QJ.MPMZ.tl.ex_elementMist;
    const element = mist.elements[this.data && this.data.mistElement];
    if (!element) return;

    if (extra.particleSetup) {
        if (this.deadOver || mist.isSpent(this, this.data.mistElement)) return;
        const id = `${this.data.mistElement}Mist_${$gameMap.mapId()}_${this.index}`;
        // QJ 构造期间还没有可绑定的弹幕 Sprite，成功后才停止重试。
        if (!mist.placeParticle(this, id)) return;
        this.data.mistParticleId = id;
        element.onParticle?.(this, id);
        args[4] = -2;
        return;
    }

    // 刀光扫到这一团：换上真正的判定区（扇形或圆形）。挥砍开始时就建好的子弹之前只有1px的占位判定。
    if (extra.appear) {
        if (this.deadOver || !this.data.mistBox) return;
        this.data.collisionBox = this.data.mistBox;
        this.refreshBox();
        return;
    }

    // 旧版雾团（开发期存档）：判定结束前50帧停止补喷。现行雾团只喷一次，判定随粒子散尽而结束。
    if (extra.fadeOut) {
        const particle = $gameScreen._particle;
        const id = this.data.mistParticleId;
        if (particle && id && particle._data[id]) particle.particleClear(id, false);
        return;
    }

    // 异常检定：由 existData 定期对雾中的敌人和可攻击物件触发，概率乘目标模板的状态有效度。
    if (extra.statusCheck) {
        const target = args && args.target;
        if (mist.isSpent(this, this.data.mistElement) || !(target instanceof Game_Event)) return;
        if (this.data.mistSkipAfflicted && element.isAfflicted?.(target)) return;
        if (this.data.mistGroup && !mist.claimCheck(`${this.data.mistGroup}:${this.data.mistElement}:${target._eventId}`, element.checkCooldown)) return;
        // chanceBonus（破伤风等）按旧版"每次命中"的单位给出，按生成时记下的折算系数换成与基础几率相同的检定频率。
        mist.rollStatus(this.data.mistElement, target, this.data.mistChance, this.data.mistBonusScale ?? 1, this);
        return;
    }

    // 挥砍残留（水元素的水迹等）：同一刀只由正中那一团在出现 residueDelay 帧后调用一次，见 spawn 的 opts.residue。
    if (extra.residue) {
        if (this.deadOver || mist.isSpent(this, this.data.mistElement)) return;
        element.swingResidue?.(this);
        return;
    }

    // 雾团碰到水（水球、水迹，或地图水面 region）：由 spawn 给有水反应的元素登记，同一次攻击对同一种水只反应一次。
    if (extra.waterContact) {
        const water = args && args.bulletTarget;
        if (mist.isSpent(this, this.data.mistElement) || !element.waterReaction) return;
        const attack = this.data.mistGroup ?? this.data.mistSource ?? this.index;
        if (!mist.claimCheck(`${attack}:${this.data.mistElement}:${water ? 'pool' : 'region'}`, element.checkCooldown)) return;
        element.waterReaction.call(this, water);
        return;
    }

    // 雾团碰到水迹（地上的一滩水，waterVolume > 0）：由 spawn 给有 puddleReaction 的元素登记，碰到几滩就对每一滩各调用一次。
    if (extra.puddleContact) {
        const puddle = args && args.bulletTarget;
        if (!puddle || !(puddle.data?.waterVolume > 0) || mist.isSpent(this, this.data.mistElement)) return;
        element.puddleReaction.call(this, puddle);
        return;
    }

    // 雾团碰到火（fire 组的子弹：篝火、火雾、火箭、敌人的火焰等）：由 spawn 给有火反应的元素登记。
    if (extra.fireContact) {
        const fire = args && args.bulletTarget;
        if (this.deadOver || mist.isSpent(this, this.data.mistElement) || !element.fireReaction) return;
        element.fireReaction.call(this, fire);
        return;
    }

    // 旧版雾团（开发期存档）的判定到时：退出元素分组，载体再留40帧等粒子淡出。现行雾团到时即消失。
    if (extra.expire) {
        this._mistSpent = true;
        for (const group of element.groups) QJ.MPMZ.tl.ex_leaveBulletGroup(this, group);
        return;
    }
};

// 元素注册表：键为元素名（写进子弹 data.mistElement），值为该元素的配置，字段见 register。
QJ.MPMZ.tl.ex_elementMist.elements = {};

// 登记一种元素。配置字段（标"缺省"的可省略）：
// stateId              对应的异常状态 id（攻击附加该状态即拥有此元素，几率取 attackStatesRate）；
// 检定几率按攻击类型（chanceOf）：每次检定几率 = 异常发生率 × 该类型的系数 × (1 + 备注加成 + 增幅熟练度加成)，再按该类型的上限截断。
//   swingChancePerRate / swingChanceMax   普通挥砍（含燕返、旋风斩各形态）：缺省 ×0.4、上限60%（冰结定下的"方案②"的几率部分）；
//   trailChancePerRate / trailChanceMax   其他旋转/飞行类斩击：缺省 ×0.2、无上限；
//   arrowChancePerRate / arrowChanceMax   箭矢（每碰到一个敌人检定一次）：缺省 ×1、无上限，即与旧版命中触发一致；
//   判定时长不按发生率计算，而是该团粒子的存在时间（particleSpan），雾气散尽即结束；
// arrowTrailSpread     设定后箭矢的粒子朝箭的反方向喷出（±此角度），拖出顺着弹道的尾迹；缺省各方向均匀扩散；
// bonusMeta            加成备注名：角色、职业、装备、状态备注 <名字:50> 即检定几率 ×1.5，多个来源相加，所有攻击类型都吃；
// masterySkillId       该元素的增幅技能（熟练度由装备提供：冰爆65←永冻结晶，火元素增幅72←火蝾螈之卷），按发射时的熟练度计算；
// chancePerMasteryLevel  每级增幅熟练度给检定几率的加成（与 bonusMeta 相加：0.2 即每级 +20%），所有攻击类型都吃。
//                      冰元素的熟练度改为强化冷量（见 ice 的 masteryScale），不加几率；
// sizePerMasteryLevel  每级增幅熟练度让近战（挥砍、旋转/飞行类斩击）的雾团放大多少（0.1 即每级 +10%，与 PDR 相乘）：
//                      雾团沿更远的弧线排开、扇形判定伸得更远、粒子同比放大，即该元素的攻击射程变长；箭矢不受影响（见 sizeScaleOf）；
// preset / extraAttackPreset / arrowPreset   雾团、燕返等额外攻击、箭矢的 TRP 粒子预设（与其他元素同时生效时的组合外观见 looks）；
// apply(target, bullet)    施加异常；isAfflicted(target) 目标已中招时返回 true；
// chanceBonus(target)  目标满足条件时额外增加的几率（可省略，旧版"每次命中"的单位，如 +1.5 即 +150%；
//                      按攻击类型的系数折算后与检定几率相加（箭矢 ×1 即直接相加），不吃加成、不受上限限制；破伤风用）；
// skipAfflicted        true：雾团不再检定已中招的目标；'swing'：只有普通挥砍的雾团跳过；缺省都检定（箭矢始终每次命中检定）；
// groups               元素分组（元素反应识别用），雾团与箭矢加入、雾团到时退出；
// decorate(data, damage, degrees)   写入元素反应用的元素量，degrees 为该团所占的刀光角度（一次普通挥砍 = 150°，一支箭按150°算）；
// onParticle(bullet, id)   粒子绑定成功后调用；isSpent(bullet)  元素反应把它耗尽时返回 true（与到时一样不再检定、不再起雾）；
// checkStart / checkInterval   雾团出现后第几帧开始检定、之后每隔多少帧再检定（缺省10、20，即第10帧起每21帧一次）；
// checkCooldown        同一次攻击的雾团对同一个敌人，多少帧内只检定一次（缺省21，即缺省检定节奏的一轮）；
// waterReaction(water) 与水的反应（可省略）：雾团碰到水球、水迹时 water 为该水弹幕，碰到地图水面(region)时为 undefined，
//                      this 是雾团。同一次攻击对同一种水只调用一次；地图水面由 region 触发，会让这团雾随反应消失。
//                      水的识别见 QJ-MPMZLib-0.js 的"水体识别"。
// puddleReaction(puddle)  与水迹的反应（可省略，毒雾染毒、冰雾结冰）：只认地上的一滩水（spawnWaterPuddle 留下的，waterVolume > 0），
//                      地图水面与水球不算，元素自身决定是否消耗雾团。出现后 checkStart+1 帧起每 puddleCheckInterval+1 帧（缺省10帧）
//                      看一次碰到的水迹，碰到几滩就各调用一次（同一滩会被反复调用，元素自己处理重复），this 是雾团。
//                      比异常检定（约21帧）勤：毒潭每20帧结算一轮"这一轮被毒雾碰过没有"，21帧看一次会时不时漏掉一轮。
// fireReaction(fire)   与火的反应（可省略）：雾团出现 fireReactionStart 帧（缺省20）后起，直到雾气散尽，每帧看有没有碰到
//                      fire 组的子弹（篝火、火雾、火箭、敌人的火焰等），碰到就调用，fire 为该火源弹幕，this 是雾团。
//                      反应把雾团耗尽后（consume）不会再调用。玩家自己的火雾也在 fire 组：同时拥有火元素时，同一刀的火雾就叠在雾团上。
// swingResidue(bullet) 挥砍留在地上的东西（可省略，水元素的水迹）：每次普通挥砍（含燕返）只调用一次，bullet 是刀光正中那一团雾，
//                      在它出现 residueDelay 帧（缺省0）后调用；这团雾已失效（isSpent）时不调用。
// trailResidue(piece, trail)  旋转/飞行类斩击（旋风斩各形态、闪步太刀）留在地上的东西（可省略）：刀身每留下一团新雾调用一次
//                      （补喷 replay 不算），piece 是这团雾，trail 是这把刀身该元素的轨迹记录，元素可在上面记自己的进度。
// arrowResidue(arrow)  箭矢飞行途中留在地上的东西（可省略）：主箭发射后每 arrowResidueInterval 帧（缺省20）调用一次，副箭不调用；
//                      箭的元素已失效时不调用。
QJ.MPMZ.tl.ex_elementMist.register = function(key, config) {
    this.elements[key] = Object.assign({
        groups: [],
        swingChancePerRate: 0.4,
        swingChanceMax: 0.6,
        trailChancePerRate: 0.2,
        trailChanceMax: Infinity,
        arrowChancePerRate: 1,
        arrowChanceMax: Infinity,
        skipAfflicted: false,
        checkStart: 10,
        checkInterval: 20,
        checkCooldown: 21,
        fireReactionStart: 20,
        residueDelay: 0,
        arrowResidueInterval: 20,
        puddleCheckInterval: 9
    }, config);
};

// 互相抵消的元素：同时拥有时两者都不生效（冰与火，用户定）。
QJ.MPMZ.tl.ex_elementMist.cancels = [['ice', 'fire']];

// 玩家当前生效的元素（攻击附加对应异常：武器、装备、状态、角色、职业均算），已扣除互相抵消的元素。
// 其余元素反应在雾团之间结算，不在这里：如火与毒同时生效时两种雾都照常生成，毒雾碰到同一刀的火雾就爆炸（见 poison 的 fireReaction）。
QJ.MPMZ.tl.ex_elementMist.activeElements = function(actor = $gameParty.leader()) {
    const states = actor.attackStates();
    const keys = Object.keys(this.elements).filter(key => states.includes(this.elements[key].stateId));
    const cancelled = this.cancels.filter(pair => pair.every(key => keys.includes(key))).flat();
    return keys.filter(key => !cancelled.includes(key));
};

// 元素组合外观：玩家同时拥有 with 里的全部元素时，target 元素的雾换用另一套粒子预设（只换外观，检定、元素量、判定时长都照 target 元素自己的来）。
// 条目：{target, with: [其他元素], preset, extraAttackPreset, arrowPreset}，缺的项沿用 target 元素自己的预设。
// 判定时长由粒子预设算出（particleSpan），所以组合预设必须保持与原预设相同的喷发时长和粒子寿命；可调整颜色、混合、透明度、尺寸和密度。
QJ.MPMZ.tl.ex_elementMist.looks = [];

// key 元素的雾在当前生效元素组合 active 下使用的粒子预设：kind 为 'preset'、'extraAttackPreset' 或 'arrowPreset'。
QJ.MPMZ.tl.ex_elementMist.presetOf = function(key, kind, active = this.activeElements()) {
    const look = this.looks.find(item => item.target === key && item.with.every(other => active.includes(other)) && item[kind]);
    return look ? look[kind] : this.elements[key][kind];
};

// 由元素雾负责的异常：武器命中不再按120~127号变量继承，见 ex_checkAddedStatus。
QJ.MPMZ.tl.ex_elementMist.managesState = function(stateId) {
    return Object.values(this.elements).some(element => element.stateId === stateId);
};

// 子弹的 key 元素是否已失效：到时（雾团）或被元素反应耗尽。
QJ.MPMZ.tl.ex_elementMist.isSpent = function(bullet, key) {
    return !!(bullet._mistSpent || this.elements[key]?.isSpent?.(bullet));
};

// 加成备注的合计（百分比换算为小数）。
QJ.MPMZ.tl.ex_elementMist.bonus = function(meta) {
    if (!meta) return 0;
    return $gameParty.leader().traitObjects()
        .reduce((sum, obj) => sum + (Number(obj?.meta?.[meta]) || 0), 0) / 100;
};

// 元素增幅技能（masterySkillId）的当前熟练度；没有增幅技能的元素为0，负数（卸装记账）按0算。
QJ.MPMZ.tl.ex_elementMist.masteryLevel = function(element) {
    if (!element.masterySkillId) return 0;
    return Math.max(0, $gameParty.leader().skillMasteryLevel(element.masterySkillId));
};

// 增幅技能熟练度给检定几率的加成（小数）：元素登记了 chancePerMasteryLevel 才有。
QJ.MPMZ.tl.ex_elementMist.masteryBonus = function(element) {
    return element.chancePerMasteryLevel ? this.masteryLevel(element) * element.chancePerMasteryLevel : 0;
};

// key 元素的大小倍率：近战与 PDR 的 size() 相乘，箭矢只吃火雷共存加成。
// swing、ex_elementMistTrail 用它把雾团排到更远的弧线上、扇形判定伸得更远，spawn 用它放大粒子与圆形判定。
QJ.MPMZ.tl.ex_elementMist.sizeScaleOf = function(key, kind = 'mist') {
    const element = this.elements[key];
    let scale = 1 + (kind !== 'arrow' && element.sizePerMasteryLevel ? this.masteryLevel(element) * element.sizePerMasteryLevel : 0);
    // 火、雷同时生效时，两者尺寸额外乘1.33，与火元素增幅（72号技能）乘算。
    if (key === 'fire' || key === 'thunder') {
        const active = this.activeElements();
        if (active.includes('fire') && active.includes('thunder')) scale *= 1.33;
    }
    return scale;
};

// 各攻击类型在元素配置里对应的系数与上限（见 register）。
QJ.MPMZ.tl.ex_elementMist.chanceKinds = {
    swing: ['swingChancePerRate', 'swingChanceMax'],
    trail: ['trailChancePerRate', 'trailChanceMax'],
    arrow: ['arrowChancePerRate', 'arrowChanceMax']
};

// 统一的附加几率接口：key 元素在 kind 攻击类型（swing 普通挥砍、trail 旋转/飞行类斩击、arrow 箭矢）下每次检定的几率，
// 未乘目标有效度，也未计燕返的1/3、副箭的1/3。rate 为异常发生率（缺省现取）。
// 几率 = rate × 该类型的系数 × (1 + 备注加成 + 增幅熟练度加成)，再按该类型的上限截断：各攻击类型只差系数与上限，加成规则相同。
QJ.MPMZ.tl.ex_elementMist.chanceOf = function(key, kind, rate) {
    const element = this.elements[key];
    const [perRate, max] = this.chanceKinds[kind];
    if (rate === undefined) rate = $gameParty.leader().attackStatesRate(element.stateId);
    const chance = rate * element[perRate] * (1 + this.bonus(element.bonusMeta) + this.masteryBonus(element));
    return Math.min(element[max], chance);
};

// 对 target 掷一次 key 元素的异常（雾团、箭矢共用）：chance 为发射时由 chanceOf 算好的几率；
// bonusScale 为 chanceBonus（破伤风等，旧版"每次命中"的单位）折算到该攻击类型的系数；scale 为副箭1/3等额外倍率。
// 几率再乘目标的状态有效度（有效度为0且本次有几率时显示免疫提示），成功则施加异常。
QJ.MPMZ.tl.ex_elementMist.rollStatus = function(key, target, chance, bonusScale, bullet, scale = 1) {
    const element = this.elements[key];
    const base = (chance || 0) + (element.chanceBonus?.(target) ?? 0) * bonusScale;
    const total = base * scale * QJ.MPMZ.tl.ex_getEnemyStateEffectiveness(target._eventId, element.stateId, base > 0);
    if (total * 10000 > Math.randomInt(10000)) element.apply(target, bullet);
};

// 燕返等额外攻击留下的雾团，检定几率为正常的1/3（判定时长与元素量不变）。
QJ.MPMZ.tl.ex_elementMist.extraAttackScale = 1 / 3;

// 路线模式（回旋镖）等没有固定转轴的雾团的圆形判定半径（PDR 为1时）。
QJ.MPMZ.tl.ex_elementMist.collisionRadius = 12;

// 扇形判定区：顶点在挥砍/旋转中心 (arc.cx, arc.cy)、半径为刀身长度、以雾团所在角度为中线张开 span 度。
// QJ 的扇形以锚点定顶点（顶点相对子弹的偏移 = 2R ×（0.5 - 锚点）），雾团子弹本身仍放在粒子所在的刀身七成处。
// SAT 角度以向右为0°，比 QJ 角度少90°。reach 为负（停留斩等镜像刀身）时雾团在转角的反方向，扇形跟着转180°。
QJ.MPMZ.tl.ex_elementMist.sectorBox = function(x, y, angle, arc, span) {
    const R = Math.max(1, Math.abs(arc.reach));
    const mid = (arc.reach < 0 ? angle + 180 : angle) - 90;
    return ['S', R, mid - span / 2, span, 0.5 - (arc.cx - x) / (2 * R), 0.5 - (arc.cy - y) / (2 * R)];
};

// 旋转类斩击的去重：旧雾团的扇形转轴与当前转轴几乎重合（4px 内）、且是同一个角度的那一块，才算同一块。
// 只比较雾团所在的点的话，边走边转时新一圈的点会落在上一圈的旧雾团附近而被跳过，
// 旧扇形的转轴却留在原地，玩家身边只剩一部分扇形（用户实测"高转速后只有一半范围"）。
QJ.MPMZ.tl.ex_elementMist.sameSector = function(other, arc, angle, spacing) {
    const offset = other.data.mistApexOffset;
    if (!offset) return false;
    const apart = Math.hypot(other.inheritX() + offset[0] - arc.cx, other.inheritY() + offset[1] - arc.cy);
    const turn = Math.abs((((other.data.mistAngle - angle) % 360) + 540) % 360 - 180);
    return apart < 4 && turn < spacing / 2;
};

// 同一次攻击的雾团对同一个敌人 cooldown 帧内只检定一次：key 为"攻击编号:元素:敌人"，第一次检定时登记，返回能否检定。
// 扇形都交汇在挥砍中心，贴身的敌人会同时压在好几团上；只按雾团各自检定的话，一刀会对它掷好几次骰。
QJ.MPMZ.tl.ex_elementMist.claimCheck = function(key, cooldown) {
    const now = Graphics.frameCount;
    const claims = this._claims || (this._claims = new Map());
    const last = claims.get(key);
    if (last !== undefined && now - last < cooldown) return false;
    claims.set(key, now);
    // 同时进行的攻击不多：记录超过200条时清掉10秒前的。
    if (claims.size > 200) {
        for (const [k, t] of claims) if (now - t >= 600) claims.delete(k);
    }
    return true;
};

// 雾团大小倍率 = 玩家 PDR（武器缩放；塔罗牌"力"的巨神兵等巨大化效果会放大刀身）。
// 刀身放大后雾团沿更大的弧线排开，判定半径、粒子大小、鼓出速度与发射范围同比放大，相邻两团仍刚好衔接。
// 下限0.25，避免 PDR 异常时雾团缩没。
QJ.MPMZ.tl.ex_elementMist.size = function() {
    return Math.max(0.25, $gameParty.leader().pdr);
};

// 按倍率改写刚生成的粒子（TRP 节点参数写作"值@时间"）。发射器建立时即套用，第一颗粒子就是缩放后的大小。
// 刀身再次扫过自己留下、还没到时的雾团时，在那里补喷一小团粒子；判定不变（同一位置仍只保留一团雾）。
// 旋转类斩击的雾团要到时才让出位置，而粒子在判定结束前50帧就停喷（雷雾更是只在起雾时放一次）：转速越快，刀身扫过时越常碰上
// "判定还在、雾气已散"的雾团。满速一圈只要24帧，不补喷的话要连转3圈才看到新雾，像是雾不再跟着刀身生成。
QJ.MPMZ.tl.ex_elementMist.replay = function(bullet) {
    const key = bullet.data.mistElement;
    const particle = $gameScreen._particle;
    if (!particle || bullet.deadOver || this.isSpent(bullet, key)) return;
    // 两次补喷至少间隔12帧：停留斩等半径小、步长大的旋转，相邻两步可能落在同一团雾上。
    if (bullet._mistReplayTime !== undefined && bullet.time - bullet._mistReplayTime < 12) return;
    bullet._mistReplayTime = bullet.time;
    // 每次用新 id（TRP 遇同名未销毁的发射器会直接复用）；一团粒子约70帧散完，8个轮换足够。
    bullet._mistReplayCount = ((bullet._mistReplayCount || 0) + 1) % 8;
    const data = this.placeParticle(bullet, `${key}MistReplay_${$gameMap.mapId()}_${bullet.index}_${bullet._mistReplayCount}`);
    if (!data) return;
    // 同 particlePlay：喷完、粒子散尽后自动清理。
    data.clear = true;
    // 补喷的粒子散尽之前判定都还在：顺延这团雾的存在时间。
    const timer = bullet.data.existData.find(detail => detail.t && detail.t[0] === 'Time');
    if (timer) timer.t[1] = Math.max(timer.t[1], bullet.time + this.particleSpan(bullet.data.mistPreset));
};

// 一团雾的粒子从喷出到最后一颗消失的帧数（一次性喷发：喷发时长 + 粒子最长寿命），即该团的判定时长。
// 由粒子预设算出，调整预设时判定时长自动跟着变。
QJ.MPMZ.tl.ex_elementMist.particleSpan = function(preset) {
    const config = typeof $dataTrpParticlePreset !== 'undefined' ? $dataTrpParticlePreset[preset] : null;
    if (!config || !(config.emitterLifetime > 0)) return 60;
    return Math.ceil((config.emitterLifetime + config.lifetime.max) * 60);
};

// 雾团被元素反应耗尽：不再检定、不再起雾、退出元素分组，粒子立即消失，子弹在下一次寿命检查时退场。
// 反应多由这团雾自己的碰撞回调触发，那时它的 setDead 还没返回，不能同步销毁（同杀虫剂毒雾聚合引爆），所以改为让寿命立刻到期。
QJ.MPMZ.tl.ex_elementMist.consume = function(bullet) {
    bullet._mistSpent = true;
    for (const group of this.elements[bullet.data.mistElement]?.groups ?? []) QJ.MPMZ.tl.ex_leaveBulletGroup(bullet, group);
    const particle = $gameScreen._particle;
    const id = bullet.data.mistParticleId;
    if (particle && id && particle._data[id]) particle.particleClear(id, true);
    const timer = bullet.data.existData.find(detail => detail.t && detail.t[0] === 'Time');
    if (timer) timer.t[1] = Math.min(timer.t[1], bullet.time);
};

// 雾团遇火引爆（this 为本模板）：bullet 是碰到火的那团 key 元素雾。以它为入口，把附近（该元素的 ignitionRadius × 雾团大小）
// 已经出现、还没失效的同元素雾团一起耗尽（不分是哪次攻击留下的），在这群雾团的中心炸一次。
// 爆炸与毒雾瓶粉尘爆炸、杀虫剂毒雾聚合引爆相同（ex_bombFiendSoul：炸敌人也炸玩家，炸弹魔抗性减免），
// 团数越多爆炸越大（与杀虫剂毒雾同一公式：平方根增长，上限3.2倍；一刀5团约1.68倍）。
// 刀光还没扫到的雾团（只有占位判定、看不见）不参与：它出现后会照常检定，再碰到火时自己引爆。
QJ.MPMZ.tl.ex_elementMist.ignite = function(bullet, key) {
    const element = this.elements[key];
    const tileSize = QJ.tileSize || 48;
    const mapWidth = $gameMap.width() * tileSize;
    const mapHeight = $gameMap.height() * tileSize;
    const radius = element.ignitionRadius * (bullet.data.mistSize ?? 1);
    const fuel = [];
    let offsetX = 0, offsetY = 0;
    for (const index of $gameMap.getGroupBulletListQJ('elementMist')) {
        const other = $gameMap.bulletQJ(index);
        if (!other || other.dead || other.deadOver || other.data.mistElement !== key || this.isSpent(other, key)) continue;
        if (other !== bullet && other.time < (other.data.mistAppear ?? 0)) continue;
        // 地图坐标；循环地图取最近的那一份。
        let dx = other.x - bullet.x;
        let dy = other.y - bullet.y;
        if ($gameMap.isLoopHorizontal() && mapWidth > 0) dx -= Math.round(dx / mapWidth) * mapWidth;
        if ($gameMap.isLoopVertical() && mapHeight > 0) dy -= Math.round(dy / mapHeight) * mapHeight;
        if (dx * dx + dy * dy > radius * radius) continue;
        fuel.push(other);
        offsetX += dx;
        offsetY += dy;
    }
    // 分组表尚未刷新的极端情况下，至少引爆入口这一团。
    if (!fuel.includes(bullet)) fuel.push(bullet);
    // 先全部耗尽再爆炸：同一帧里碰到火的其他雾团不会再炸一次。
    for (const other of fuel) this.consume(other);
    const count = fuel.length;
    QJ.MPMZ.tl.ex_bombFiendSoul.call(bullet,
        bullet.x + offsetX / count - $gameMap.displayX() * tileSize,
        bullet.y + offsetY / count - $gameMap.displayY() * tileSize,
        // noFire：反应爆炸不算火源，不会连锁引爆后来飘进爆炸里的雾
        {posFix: true, scaleFix: Math.min(3.2, 0.9 + Math.sqrt(count) * 0.35), noFire: true});
};

// 在雾团上放出它的粒子（预设 data.mistPreset），返回 TRP 的粒子数据；绑定失败返回 undefined。
// 不传贴图参数：TRP 传入的贴图会盖过预设自带的贴图，各元素用自己预设里的贴图。
QJ.MPMZ.tl.ex_elementMist.placeParticle = function(bullet, id) {
    const particle = $gameScreen._particle;
    const preset = bullet.data.mistPreset;
    const data = particle?.particleSet(0, id, `QJBullet:${bullet.index}`, preset, 1, 0, 0);
    if (!data) return data;
    // 武器巨大化时雾团同比放大，与放大后的刀光弧线衔接。
    const size = bullet.data.mistSize ?? 1;
    if (size !== 1) this.resizeParticle(id, preset, size);
    // 沿弧线向外鼓出：TRP 以向右为0°，比 QJ 角度少90°。
    particle.particleUpdate([id, 'startRotation', bullet.data.mistAngle - 110, bullet.data.mistAngle - 70]);
    return data;
};

QJ.MPMZ.tl.ex_elementMist.resizeParticle = function(id, preset, size) {
    const particle = $gameScreen._particle;
    const config = $dataTrpParticlePreset[preset];
    if (!particle || !config) return;
    for (const key of ['scale', 'speed']) {
        particle.particleUpdate([id, key, ...config[key].list.map(p => `${p.value * size}@${p.time}`)]);
    }
    // 发射区按预设原来的类型改写（'circle' 会把环形发射区改成实心圆）。
    const circle = config.spawnCircle;
    if (config.spawnType === 'ring') {
        particle.particleUpdate([id, 'ring', circle.x * size, circle.y * size, circle.r * size, (circle.minR || 0) * size]);
    } else {
        particle.particleUpdate([id, 'circle', circle.x * size, circle.y * size, circle.r * size]);
    }
};

// 普通挥砍（含燕返）：玩家身上每种生效元素各沿刀光弧线生成5团雾。
// 参数：{damage, start, sweep, reach, time, extraAttack}。start/sweep 为 QJ 角度（正上方0°、顺时针），
// reach 为刀身长度，time 为挥砍帧数；extraAttack 为燕返等额外攻击（检定几率 × extraAttackScale、粒子更淡）。
QJ.MPMZ.tl.ex_elementMist.swing = function(extra = {}) {
    const pieces = 5;
    const sweep = extra.sweep ?? 150;
    const cx = $gamePlayer.screenBoxXShowQJ(), cy = $gamePlayer.screenBoxYShowQJ();
    // 同一次挥砍的雾团共用一个编号，对同一个敌人每轮只检定一次。
    const group = `swing${this._groupSerial = (this._groupSerial || 0) + 1}`;
    const active = this.activeElements();
    // 刀光正中的那一团负责挥砍残留（swingResidue，水迹等）。
    const middle = Math.floor(pieces / 2);
    for (const key of active) {
        // 雾团（粒子）排在刀身约七成处，与刀光的弧线重合；判定区是从挥砍中心到刀尖的扇形。
        // 火元素增幅等让该元素的雾团变大（sizeScaleOf）：弧线与扇形按倍率伸到刀尖之外，射程变长。
        const reach = (extra.reach ?? 64) * this.sizeScaleOf(key);
        const radius = reach * 0.7;
        for (let i = 0; i < pieces; i++) {
            const t = (i + 0.5) / pieces;
            const angle = (extra.start ?? 0) + sweep * t;
            const rad = angle * Math.PI / 180;
            // 刀光第 time×t 帧扫过这一团，就在那一帧起雾。
            this.spawn(key, cx + Math.sin(rad) * radius, cy - Math.cos(rad) * radius, angle, {
                damage: extra.damage, degrees: sweep / pieces, delay: Math.round((extra.time ?? 0) * t),
                extraAttack: extra.extraAttack, swing: true, arc: {cx, cy, reach}, group, active, residue: i === middle
            });
        }
    }
};

// 旋转/飞行类斩击：给刀身判定弹挂上每种生效元素的留雾逻辑（ex_elementMistTrail），参数见该函数。
QJ.MPMZ.tl.ex_elementMist.attachTrail = function(blade, extra = {}) {
    if (!blade) return;
    for (const key of this.activeElements()) {
        blade.addMoveData("F", [0, 0, QJ.MPMZ.tl.ex_elementMistTrail, [{...extra, element: key}]]);
    }
};

// 在画面坐标 (x, y) 放一团 key 元素的雾：angle 为所在刀光角度（雾气沿此方向向外鼓出）。
// 参数：{damage, degrees, delay, source, extraAttack, swing, arc, group, active, residue}。damage、degrees 换算元素量；delay 帧后起雾；
// residue 为这一刀负责挥砍残留的那一团（元素有 swingResidue 时，出现 residueDelay 帧后调用）；
// active 为当前生效的元素（挑选组合外观用，缺省现取）；
// arc {cx, cy, reach} 为挥砍/旋转中心与刀身长度，给了就用扇形判定区（张角 = degrees），否则为圆形；
// group 为攻击编号，同编号的雾团对同一个敌人 checkCooldown 帧内只检定一次；
// source 为生成它的刀身判定弹 index（旋转类技能据此只与自己留下的同元素雾去重）；
// swing 为普通挥砍：检定几率按 swing 公式，并可跳过已中招的目标。
// useSwingChance 让旋风斩只沿用普通挥砍的概率，保留旋转类的重复附加规则。
// 异常发生率在生成时读取，决定检定几率。
QJ.MPMZ.tl.ex_elementMist.spawn = function(key, x, y, angle, opts = {}) {
    const mist = QJ.MPMZ.tl.ex_elementMist;
    const element = mist.elements[key];
    const swing = !!opts.swing;
    const rate = $gameParty.leader().attackStatesRate(element.stateId);
    // 攻击类型：普通挥砍与沿用挥砍几率的旋风斩为 swing，其他旋转/飞行类为 trail。
    const kind = swing || opts.useSwingChance ? 'swing' : 'trail';
    const chance = mist.chanceOf(key, kind, rate);
    // 雾团大小 = PDR × 元素倍率（火元素增幅等，见 sizeScaleOf）：粒子、圆形判定按它放大；扇形半径由调用方的 arc.reach 带入。
    const size = mist.size() * mist.sizeScaleOf(key);
    // 与其他元素同时生效时可能换用组合外观（mist.looks）；旋转类斩击逐团生成，不预先传入 active 就在这里现取。
    const preset = mist.presetOf(key, opts.extraAttack ? 'extraAttackPreset' : 'preset', opts.active);
    // 刀光扫到该处的那一帧雾团出现：粒子与判定区同时出现，检定也从这一帧起算。
    // TRP 在同帧的场景更新里建出发射器并喷发；最早第1帧（构造期间子弹尚未加入地图，与寒冰喷射相同），绑定失败逐帧重试。
    const appear = Math.max(1, opts.delay ?? 0);
    // 判定时长 = 粒子从喷出到最后一颗消失的时长：雾气散尽时，子弹连同判定区一起消失。
    const life = mist.particleSpan(preset);
    const data = {
        groupName: ['elementMist', ...element.groups],
        img: 'null1', opacity: 0,
        position: [['S', x], ['S', y]],
        initialRotation: ['S', 0],
        moveType: ['S', 0],
        // 出现前只有1px的占位判定，出现时换成 mistBox。
        collisionBox: ['C', 1],
        mistBox: opts.arc ? mist.sectorBox(x, y, angle, opts.arc, Math.abs(opts.degrees ?? 30))
            : ['C', Math.max(1, Math.round(mist.collisionRadius * size))],
        // 扇形转轴相对雾团的偏移（旋转类去重用；镜头滚动时雾团与转轴一起移动，偏移不变）。
        mistApexOffset: opts.arc ? [opts.arc.cx - x, opts.arc.cy - y] : undefined,
        mistElement: key,
        // 刀光扫到这一团（出现）的帧，子弹 time 到这一帧之前只有占位判定。
        mistAppear: appear,
        // 发射时的异常发生率（冻结率等）：结冰这类反应按它给冷量加成（ex_waterFreeze.freezeRateBonus）。
        mistRate: rate,
        mistSize: size,
        mistAngle: angle,
        mistLife: life,
        mistChance: opts.extraAttack ? chance * mist.extraAttackScale : chance,
        // 基础几率相对"每次命中几率"的折算系数（chanceBonus 按同样的系数折算）。
        mistBonusScale: element[mist.chanceKinds[kind][0]] * (opts.extraAttack ? mist.extraAttackScale : 1),
        mistSkipAfflicted: element.skipAfflicted === true || (swing && element.skipAfflicted === 'swing'),
        mistPreset: preset,
        mistSource: opts.source,
        mistGroup: opts.group,
        existData: [
            // 旋转类斩击再次扫过时补喷的粒子会顺延这一项（replay）。
            {t: ['Time', appear + life]},
            // 敌人与可攻击物件都参与检定，是否免疫由目标模板的状态有效度决定。
            // 缺省出现后第10帧起每20帧检定一次，到点时重置穿透锁，同一目标每次都能被检定。
            {t: ['G', ['"enemy"', '"object"']], a: ['F', mist, [{statusCheck: true}]], p: [-1, false, true],
                c: ['T', appear + element.checkStart, element.checkInterval, true]}
        ],
        moveF: [
            [appear, 9999, mist, [{appear: true}]],
            [appear, 0, mist, [{particleSetup: true}]]
        ]
    };
    if (opts.residue && element.swingResidue) {
        data.moveF.push([appear + element.residueDelay, 9999, mist, [{residue: true}]]);
    }
    // 雷雾延迟碰水时使用生成时的攻击伤害，不重新读取玩家装备或属性。
    if (key === 'thunder') data.conductionDamage = opts.damage;
    // 有水反应的元素：判定区出现后（异常检定的下一帧）看一次有没有碰到水。
    // 水球、水迹靠 'water' 组识别；地图水面靠 region（R 触发会消耗雾团，反应后雾团随之消失）。
    if (element.waterReaction) {
        const contact = t => ({t, a: ['F', mist, [{waterContact: true}]], c: ['T', appear + element.checkStart + 1, 999, true]});
        data.existData.push({...contact(['B', 'water']), p: [-1, false, true]}, contact(['R', QJ.MPMZ.tl.ex_waterRegionIds.slice()]));
    }
    // 有水迹反应的元素：异常检定开始后每 puddleCheckInterval+1 帧看碰到的水迹（B 型不消耗雾团，碰到几滩触发几次）。
    if (element.puddleReaction) {
        data.existData.push({t: ['B', 'water'], a: ['F', mist, [{puddleContact: true}]], p: [-1, false, true],
            c: ['T', appear + element.checkStart + 1, element.puddleCheckInterval, true]});
    }
    // 有火反应的元素：出现 fireReactionStart 帧后起每帧看有没有碰到火（间隔0 = 每帧），反应耗尽雾团后不再触发。
    // 每帧都看：飞过的火箭、火球只在雾里待一两帧。
    if (element.fireReaction) {
        data.existData.push({t: ['B', 'fire'], a: ['F', mist, [{fireContact: true}]], p: [-1, false, true],
            c: ['T', appear + element.fireReactionStart, 0, false]});
    }
    // 挥砍方向相反时 sweep 为负，元素量按所占角度的绝对值换算。
    element.decorate?.(data, opts.damage ?? 0, Math.abs(opts.degrees ?? 0));
    return QJ.MPMZ.Shoot(data);
};

// 元素箭矢：箭头带着一团雾飞行，不在地图上残留。
// 箭本身加入元素分组、带元素量（一支箭 = 一次挥砍），每碰到一个敌人做一次异常检定，
// 几率 = chanceOf(元素, 'arrow') × 目标有效度（连发副箭 /3），与雾团共用同一套加成。元素被反应耗尽后停止喷雾、不再触发异常，箭的伤害与穿透不受影响。
// 雾的发射器绑在箭头，沿弹道留下尾迹；箭消失时停止喷发，尾迹淡出。
// 挂载：QJ.MPMZ.tl.ex_elementArrow.attachAll([主箭, ...副箭], damage)，须在 Shooter_ArcRange 射出全部副箭之后
// （副箭复制主箭的分组与 moveF，先挂主箭会多出发射器）。
QJ.MPMZ.tl.ex_elementArrow = function(extra = {}, args) {
    const mist = QJ.MPMZ.tl.ex_elementMist;
    const key = extra.element;
    const element = mist.elements[key];
    if (!element) return;

    if (extra.attach) {
        const groups = element.groups.filter(group => !this.data.groupName.includes(group));
        if (groups.length > 0) {
            this.data.groupName.push(...groups);
            $gameMap.addMapBulletsNameQJ(this.index, this.data.groupName);
        }
        element.decorate?.(this.data, extra.damage ?? 0, 150);
        const rate = $gameParty.leader().attackStatesRate(element.stateId);
        // 发射时的异常发生率（冰箭的结冰补正读它，见 ex_waterFreeze.freezeRateOf）与已含加成的每次命中几率。
        (this.data.arrowRate = this.data.arrowRate || {})[key] = rate;
        (this.data.arrowChance = this.data.arrowChance || {})[key] = mist.chanceOf(key, 'arrow', rate);
        (this.data.arrowSize = this.data.arrowSize || {})[key] = mist.sizeScaleOf(key, 'arrow');
        const check = {t: ['G', ['"enemy"', '"object"']], a: ['F', QJ.MPMZ.tl.ex_elementArrow, [{statusCheck: true, element: key}]], p: [-1, false, true]};
        this.addExistData(check);
        // 命中耗尽穿透时，QJ 在伤害判定那一项就结束本帧的碰撞处理，排在后面的检定不会执行；
        // 把检定挪到第一项敌人/物件碰撞判定之前，确保射中即检定（不能穿透的箭也一样）。
        const list = this.data.existData;
        list.splice(list.indexOf(check), 1);
        const at = list.findIndex((detail, i) => i > 0 && detail.t && detail.t[0] === 'G');
        list.splice(at > 0 ? at : list.length, 0, check);
        // 与其他元素同时生效时可能换用组合外观（mist.looks）：发射时定下，箭上记着选用的预设名。
        (this.data.arrowPreset = this.data.arrowPreset || {})[key] = mist.presetOf(key, 'arrowPreset', extra.active);
        // baked：这个元素的外观已经画在特效里(剑气)，不再喷粒子
        if (!extra.baked) this.addMoveData("F", [1, 0, QJ.MPMZ.tl.ex_elementArrow, [{particleSetup: true, element: key}]]);
        // 箭矢残留（水迹等）：只有主箭留，每 arrowResidueInterval 帧一次。
        // addMoveData 不像 Shoot 那样整理 moveF 条目，要自己写满五项：[开始前等待, 计数, 函数, 参数, 两次之间再等的帧数]。
        if (element.arrowResidue && !this.data.subBullet) {
            const every = element.arrowResidueInterval;
            this.addMoveData("F", [every, 0, QJ.MPMZ.tl.ex_elementArrow, [{residue: true, element: key}], every - 1]);
        }
        return;
    }

    if (extra.residue) {
        if (this.deadOver || mist.isSpent(this, key)) return;
        element.arrowResidue(this);
        return;
    }

    if (extra.particleSetup) {
        if (this.deadOver || mist.isSpent(this, key)) return;
        const size = this.data.arrowSize?.[key] ?? 1;
        if (size !== 1) {
            const box = this.data.collisionBox;
            // 箭本体使用auto判定，等贴图尺寸就绪再设置元素独立判定；不放大箭本体的伤害碰撞。
            if (box[0] === 'auto' && !(this.data.bitmapWidth && this.data.bitmapHeight)) return;
            const check = this.data.existData.find(detail => detail.a?.[2]?.[0]?.statusCheck && detail.a[2][0].element === key);
            check.cb = box[0] === 'auto' ? ['R', this.data.bitmapWidth, this.data.bitmapHeight] : box.slice();
            check.cb[1] *= size;
            if (check.cb[0] === 'R') check.cb[2] *= size;
        }
        const particle = $gameScreen._particle;
        const id = `${key}Arrow_${$gameMap.mapId()}_${this.index}`;
        // 箭矢贴图长48px、锚点居中：发射器放在中心前方20px的箭头处（QJ 角度以正上方为0°）。
        // 尾迹较浓，层级放在箭矢下面（z=0），不盖住箭身。
        const rad = this.rotationMove * Math.PI / 180;
        const data = particle?.particleSet(0, id, `QJBullet:${this.index}`, this.data.arrowPreset?.[key] ?? element.arrowPreset, 0,
            Math.sin(rad) * 20, -Math.cos(rad) * 20);
        if (!data) return;
        if (size !== 1) mist.resizeParticle(id, this.data.arrowPreset?.[key] ?? element.arrowPreset, size);
        // 朝箭的反方向喷出：QJ 角度以正上方为0°，TRP 以向右为0°，反方向 = 飞行角度 - 90° + 180°。
        if (element.arrowTrailSpread !== undefined) {
            const back = this.rotationMove + 90;
            particle.particleUpdate([id, 'startRotation', back - element.arrowTrailSpread, back + element.arrowTrailSpread]);
        }
        // 箭消失时只停止喷发，弹道上的尾迹淡出后再销毁（TRP_ParticleMZ_QJBulletTarget.js）。
        data.qjBulletLinger = true;
        element.onParticle?.(this, id);
        args[4] = -2;
        return;
    }

    if (extra.statusCheck) {
        const target = args && args.target;
        if (mist.isSpent(this, key) || !(target instanceof Game_Event)) return;
        // 连发副箭 1/3；燕返等额外攻击打出的飞行弹（子弹 data.extraAttack）和它们留下的雾团一样打折
        const scale = this.data.subBullet ? 1 / 3 : this.data.extraAttack ? mist.extraAttackScale : 1;
        mist.rollStatus(key, target, this.data.arrowChance?.[key], element.arrowChancePerRate ?? 1, this, scale);
        return;
    }
};

// 给一组箭（主箭与连发副箭）或别的飞行弹挂上玩家身上每种生效元素。baked 为外观已画在特效里的元素列表，它们不喷粒子。
QJ.MPMZ.tl.ex_elementArrow.attachAll = function(arrows, damage, baked) {
    const active = QJ.MPMZ.tl.ex_elementMist.activeElements();
    for (const key of active) {
        for (const arrow of arrows) {
            if (arrow) QJ.MPMZ.tl.ex_elementArrow.call(arrow, {attach: true, element: key, damage, active, baked: !!baked?.includes(key)});
        }
    }
};

// 旋转/飞行类斩击（旋风斩、闪步太刀、旋风斩回旋镖）的元素雾：挂在刀身判定弹的 moveF 上逐帧检查。
// 转角模式：刀身每转过 spacing 度，就在刀身扫过的位置（距转轴 reach×0.7）留下一团，元素量按所转角度换算。
// 路线模式（path）：高速自转飞行的回旋镖扫过的是一个圆盘，改为每飞过 step 像素在刀身中心留下一团，
// 雾气交替向路线两侧鼓出；不旋转的突刺形态同样适用。每团元素量相当于30°刀光。
// 该位置已有这把刀身自己留下、未失效的同元素雾（转角模式：转轴重合、同一角度；路线模式：距离不到相邻两团间距的60%）就不重复生成，只在那团雾上补喷粒子
// （ex_elementMist.replay）：原地旋转时同屏约一圈，移动时沿途留下雾带；其他攻击留下的雾不算，不同攻击的雾可以自由重叠、叠加检定。
// 参数：{element, damage, reach, spacing, path, step, extraAttack}；reach 为转轴到刀尖的长度（已含 PDR），
// step 为 PDR 为1时的间隔，extraAttack 见 ex_elementMist.swing。雾团大小随 PDR 缩放见 ex_elementMist.size。
// useSwingChance 为true时使用该元素的普通挥砍概率，供旋风斩及其投掷、停留形态使用。
QJ.MPMZ.tl.ex_elementMistTrail = function(extra = {}) {
    const mist = QJ.MPMZ.tl.ex_elementMist;
    const key = extra.element;
    const element = mist.elements[key];
    if (!element) return;
    const spacing = extra.spacing ?? 30;
    // 火元素增幅等让该元素的雾团变大（sizeScaleOf）：转角模式的扇形与雾团位置按倍率伸到刀身之外，路线模式的雾团与间隔同比放大。
    const scale = mist.sizeScaleOf(key);
    // 路线模式的间隔随雾团大小（PDR × 元素倍率）放大，相邻两团仍刚好衔接；转角模式的间隔已随刀身长度（reach）放大。
    const step = (extra.step ?? 24) * (extra.path ? mist.size() * scale : 1);
    // 停留斩等沿用旋风斩镜像缩放（scaleX 为负）的刀身，reach 为负：贴图翻转了180°，雾团位置随之取反，正好落在看得见的刀身上。
    const reach = (extra.reach ?? 64) * scale;
    const radius = reach * 0.7;
    // 相邻两团的间距：路线模式为 step，转角模式为该半径上 spacing 度所对的弦长（取绝对值，否则 reach 为负时去重失效、雾团无限堆叠）。
    const gap = extra.path ? step : Math.abs(2 * radius * Math.sin(spacing * Math.PI / 360));
    // 每种元素各记一份轨迹进度，同一刀身挂多种元素时互不干扰。
    const trail = (this._mistTrail = this._mistTrail || {})[key] || (this._mistTrail[key] = {});
    // arc 为转角模式的转轴与刀身长度（判定区为扇形）；路线模式没有固定转轴，仍是圆形判定。
    const spawnAt = (x, y, angle, arc) => {
        for (const index of $gameMap.getGroupBulletListQJ('elementMist')) {
            const other = $gameMap.bulletQJ(index);
            if (other && other.data.mistElement === key && other.data.mistSource === this.index && !mist.isSpent(other, key) &&
                (arc ? mist.sameSector(other, arc, angle, spacing) : Math.hypot(other.inheritX() - x, other.inheritY() - y) < gap * 0.6)) {
                // 不重复生成，但在那团雾上补喷一小团粒子，让雾气每一圈都跟着刀身冒出。
                mist.replay(other);
                return;
            }
        }
        // 同一把刀身留下的雾团共用一个编号：旋转时扇形都交汇在转轴，贴身的敌人每轮只检定一次。
        const piece = mist.spawn(key, x, y, angle, {damage: extra.damage, degrees: spacing, source: this.index, extraAttack: extra.extraAttack,
            useSwingChance: extra.useSwingChance,
            arc, group: `blade${this.index}`});
        // 旋转/飞行类斩击的残留（水迹等）：只算新留下的雾，上面补喷的不算。
        if (piece) element.trailResidue?.(piece, trail);
    };

    if (extra.path) {
        // 用地图坐标量飞行距离，镜头滚动不影响间隔。
        if (trail.x !== undefined && Math.hypot(this.x - trail.x, this.y - trail.y) < step) return;
        trail.x = this.x;
        trail.y = this.y;
        trail.side = -(trail.side || 1);
        spawnAt(this.inheritX(), this.inheritY(), this.rotationMove + 90 * trail.side);
        return;
    }

    const cx = this.inheritX(), cy = this.inheritY();
    const spawnOnBlade = angle => {
        const rad = angle * Math.PI / 180;
        spawnAt(cx + Math.sin(rad) * radius, cy - Math.cos(rad) * radius, angle, {cx, cy, reach});
    };
    // 首帧在当前刀身位置起雾；之后按转过的角度等距补齐，单帧转过多个间隔也不漏。
    if (trail.rotation === undefined) {
        trail.rotation = this.rotationImg;
        spawnOnBlade(this.rotationImg);
        return;
    }
    while (Math.abs(this.rotationImg - trail.rotation) >= spacing) {
        trail.rotation += spacing * Math.sign(this.rotationImg - trail.rotation);
        spawnOnBlade(trail.rotation);
    }
};

// 冰结：霜月、冻萝卜大剑、雪见、永冻结晶等"攻击附加冰结"的来源。冷量参与冰火对冲（ex_iceAbsorbHeat，QJ-MPMZLib-0.js）。
QJ.MPMZ.tl.ex_elementMist.register('ice', {
    stateId: 9,
    // ice 组供火焰吐息等识别、对冲；到时或冷量耗尽即退出。
    groups: ['ice'],
    // 几率用缺省的"方案②"：霜月（冻结率50%）普通挥砍每次20%，旋转/飞行类每次10%；判定约1.2秒（冰雾粒子散尽）。
    // 补强接口：备注 <iceMistFreezeBonus:50> 即每次检定几率 ×1.5。
    bonusMeta: 'iceMistFreezeBonus',
    preset: 'iceMistArc',
    // 额外攻击的雾与主挥砍重叠，改用透明度四成的淡冰雾，避免多个发射器叠成一大团白光。
    extraAttackPreset: 'iceMistArcFaint',
    arrowPreset: 'iceMistArrow',
    // 普通挥砍的冰雾存在时间长，不再补冻已冻结的敌人，避免反复播放冻结音效、无限延长冻结（旋转/飞行类照旧补冻）。
    skipAfflicted: 'swing',
    isAfflicted: target => $gameMap.getGroupBulletListQJ(`enemyFreeze${target._eventId}`).length > 0,
    apply: target => QJ.MPMZ.tl.ex_enemyFreeze.call(target),
    // 冷量 = 伤害 × coldPerDamage × 所占刀光角度 / 150 × 冰爆加成（取整）。
    // 攻击力300（挥砍伤害约300）时一次挥砍（150°）总冷量1440（每团288），正好挡住普通吐息1秒（每帧24热量×60帧）。
    coldPerDamage: 4.8,
    // 冰爆加成：冰爆（65号技能，装备永冻结晶时熟练度+1）每级熟练度冷量 +20%，按发射时的熟练度计算（不加几率，所以不登记 chancePerMasteryLevel）。
    // 加在冷量本身上，火焰对冲和水面结冰都变强（结冰另有冻结率补正，见 QJ-MPMZLib-0.js 的 ex_waterFreeze.freezeRateBonus）。
    // 寒冰喷射（staff.js ex_frostFlameBullet）也乘这个倍率；敌人的冰弹（寒流史莱姆等）不乘。
    masterySkillId: 65,
    coldPerMasteryLevel: 0.2,
    masteryScale() {
        return 1 + QJ.MPMZ.tl.ex_elementMist.masteryLevel(this) * this.coldPerMasteryLevel;
    },
    decorate(data, damage, degrees) {
        data.iceCold = Math.round(damage * this.coldPerDamage * degrees / 150 * this.masteryScale());
    },
    // 冷量耗尽时由 ex_iceAbsorbHeat 按 iceParticleId 停发粒子，并标记 _iceQuenched。
    onParticle: (bullet, id) => {
        bullet.data.iceParticleId = id;
    },
    isSpent: bullet => !!bullet._iceQuenched,
    // 陆地水迹逐步吸收冷量；地图水面仍由 ex_waterFreeze 处理。
    puddleReaction(puddle) {
        QJ.MPMZ.tl.ex_icePuddle.call(puddle, {contact: true}, this);
    }
});

// 水迹结冰：冷量实际从冰雾扣除；每20帧最多提升一张阶段图，不让多团重叠的冰雾瞬间跳完演出。
// this：contact 为水迹，progress 为阶段图，solid 为生成演出，freeze 为成型冰地板。
QJ.MPMZ.tl.ex_icePuddle = function(extra = {}, source) {
    const ice = QJ.MPMZ.tl.ex_icePuddle;
    if (this.dead) return;

    // 炸弹、冰封术和水迹共用成型入口；水面铺冰、熔浆凝固成陆地，普通陆地播放冰地板动画。
    if (extra.spawn) {
        // 冰炸弹沿用爆炸本身的缩放，再增加33%基础尺寸；只在成型入口计算一次。
        const scale = extra.scale ?? this.scaleX * (this.data.groupName?.includes('JackBomb') ? 1.33 : 1);
        const offsetY = extra.offsetY ?? 0;
        const posY = this.y + offsetY;
        const tileWidth = $gameMap.tileWidth(), tileHeight = $gameMap.tileHeight();
        const tileX = Math.floor(this.x / tileWidth), tileY = Math.floor(posY / tileHeight);
        const region = $gameMap.regionId(tileX, tileY);
        const terrain = region === 8 ? QJ.MPMZ.tl.ex_waterFreeze
            : QJ.MPMZ.tl.ex_lavaFreeze.isTerrain(region) ? QJ.MPMZ.tl.ex_lavaFreeze : null;
        if (terrain) {
            const halfWidth = ice.collisionBox[1] * Math.abs(scale) / 2;
            const halfHeight = ice.collisionBox[2] * Math.abs(scale) * ice.scaleYRate / 2;
            for (let x = Math.floor((this.x - halfWidth) / tileWidth); x < Math.ceil((this.x + halfWidth) / tileWidth); x++) {
                for (let y = Math.floor((posY - halfHeight) / tileHeight); y < Math.ceil((posY + halfHeight) / tileHeight); y++) {
                    if ($gameMap.regionId(x, y) === region) terrain.freeze(x, y);
                }
            }
            return;
        }
        // 颜色优先级 毒 > 血 > 冰（ex_puddleColor）：掺血的水迹结成红冰，染了毒再按染色度转紫
        const poisonStain = extra.poisonStain ?? 0, blood = !!extra.blood, color = QJ.MPMZ.tl.ex_puddleColor(poisonStain, blood, 'ice'), tone = color.tone;
        ImageManager.loadProjectileQJ('states/ice_freezing_ground_spawn[6,8]');
        ImageManager.loadProjectileQJ('states/ice_freezing_ground_idle[5,8]');
        ImageManager.loadProjectileQJ('states/ice_freezing_ground_disappear[7,8]');
        const crustGroup = ice.crust.call(this, this.inheritX(), this.inheritY() + offsetY, scale, color, extra.shape);
        QJ.MPMZ.Shoot({
            ...ice.look(crustGroup, 'icePuddleSpawn', 'states/ice_freezing_ground_spawn[6,8]', tone),
            poisonPool: extra.poisonPool,
            position: [['S', this.inheritX()], ['S', this.inheritY() + offsetY]],
            initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
            anchor: [0.5, 0.75], scale: [scale, scale * ice.scaleYRate], z: 'E',
            poisonStain, bloodIce: blood,
            collisionBox: ['C', 1], freezeChance: extra.chance,
            // QJ 的 Time 在 time > 阈值时结束；moveF 在等待帧归零后的下一帧执行。
            existData: [{t: ['Time', 47]}],
            moveF: [[46, -1, QJ.MPMZ.tl.ex_icePuddle, [{solid: true}]]]
        });
        AudioManager.playSe({name: 'Ice8', volume: 60, pitch: 80 + Math.randomInt(21), pan: 0});
        return;
    }

    if (extra.contact) {
        if (!(this.data.waterVolume > 0) || source.dead || source._iceQuenched || source._mistSpent) return;
        const remaining = source._iceCold ?? source.data.iceCold;
        if (!(remaining > 0)) return;
        const scale = this.scaleX * ice.scaleRate;
        const poisonStain = this.data.poisonPool?.stain ?? 0, blood = !!this.data.bloodPuddle;
        let frost = $gameMap.bulletQJ(this.data.icePuddleIndex);
        if (!frost || frost.dead || frost.time >= ice.life) {
            // 第一份冷气到来时预载整套贴图，生成动画结束前再提前一帧创建 idle 子弹。
            for (let stage = 1; stage <= 4; stage++) ImageManager.loadProjectileQJ(`states/ice_freezing_ground_spawn${stage}`);
            ImageManager.loadProjectileQJ('states/ice_freezing_ground_spawn[6,8]');
            ImageManager.loadProjectileQJ('states/ice_freezing_ground_idle[5,8]');
            ImageManager.loadProjectileQJ('states/ice_freezing_ground_disappear[7,8]');
            const shape = ice.shapeOf(this);
            try {
                const {palette, tint} = QJ.MPMZ.tl.ex_puddleColor(poisonStain, blood, 'ice');
                globalThis.ShiroinPixelFX?.prewarm('ice-frost', { seed: shape.seed, palette, tint });
                globalThis.ShiroinPixelFX?.prewarm('ice-crust', { seed: shape.seed, palette, tint });
            } catch (error) { console.warn('[水迹结冰] 冰霜特效预录失败', error); }
            frost = ice.frost(scale, shape, {
                groupName: ['icePuddleProgress'],
                position: [['S', this.inheritX()], ['S', this.inheritY()]],
                initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0], z: 'E',
                poisonStain, bloodIce: blood, tone: QJ.MPMZ.tl.ex_puddleColor(poisonStain, blood, 'ice').tone,
                collisionBox: ['C', 1],
                icePuddle: {waterIndex: this.index, cold: 0, stage: 1, stageAt: 0, chance: 0},
                existData: [
                    {t: ['Time', ice.life - 1], d: [0, 30]},
                    {t: ['BE', this.index], d: [0, 30]}
                ],
                moveF: [[19, 19, QJ.MPMZ.tl.ex_icePuddle, [{progress: true}]]]
            });
            this.data.icePuddleIndex = frost.index;
        }
        const state = frost.data.icePuddle;
        // spawn4 至少显示一帧；下一次吸收到任意正数冷量，就进入成型演出。
        if (state.stage === 4 && frost.time === state.stageAt) return;
        const wanted = state.stage === 4 ? Math.min(remaining, 1)
            : Math.max(0, state.stage * this.data.waterVolume * ice.coldPerWater - state.cold);
        if (!(wanted > 0)) return;
        const absorbed = wanted - QJ.MPMZ.tl.ex_iceAbsorbHeat.call(source, wanted);
        if (!(absorbed > 0)) return;
        state.cold += absorbed;
        state.chance = Math.max(state.chance, extra.chance ?? source.data.mistChance);
        if (state.stage < 4) return;

        // 水迹消失前保存毒潭的最终毒性；元素毒雾未指定毒伤时，固定为此刻毒潭会施加的值。
        const poison = this.data.poisonPool;
        const poisonPool = poisonStain >= QJ.MPMZ.tl.ex_poisonPool.poisonousStain ? {
            stain: poisonStain, chance: poison.chance, bonusScale: poison.bonusScale,
            damage: poison.damage ?? $gameParty.leader().attackStatesRate(5) * 10
        } : undefined;
        ice.call(this, {spawn: true, scale, chance: state.chance, poisonStain, blood: !!this.data.bloodPuddle, poisonPool, shape: ice.shapeOf(this)});
        // 霜面淡出，它下面小冰刺的霜正好铺开，两者是同一片像素
        if (state.frostFx) frost.setDead({t: ['Time', 0], d: [0, 24]});
        else frost.setDead();
        this.setDead();
        return;
    }

    if (extra.progress) {
        const state = this.data.icePuddle;
        const water = $gameMap.bulletQJ(state.waterIndex);
        if (!water || water.dead || this.time >= ice.life) return;
        // 结冰途中也可能被毒雾染色、滴进血；只在颜色变化时更新，成型后各动画沿用最终颜色。
        const poisonStain = water.data.poisonPool?.stain ?? 0, blood = !!water.data.bloodPuddle;
        if (this.data.poisonStain !== poisonStain || !!this.data.bloodIce !== blood) {
            const color = QJ.MPMZ.tl.ex_puddleColor(poisonStain, blood, 'ice');
            // 霜面的颜色录在动画里：新颜色没录好时这一轮先不算，下一轮再换
            if (!state.frostFx) this.changeAttribute('tone', color.tone);
            if (!state.frostFx || ShiroinPixelFX.swap(this, 'ice-frost', {palette: color.palette, tint: color.tint})) {
                this.data.poisonStain = poisonStain;
                this.data.bloodIce = blood;
            }
        }
        // 水元素补水会扩大水迹；阶段图跟随大小，下一档所需冷量也按当前水量计算。
        const scale = water.scaleX * ice.scaleRate;
        const scaleX = state.frostFx ? scale * ice.crustScale : scale, scaleY = state.frostFx ? scaleX : scale * ice.scaleYRate;
        if (this.scaleX !== scaleX || this.scaleY !== scaleY) this.changeAttribute('scale', [scaleX, scaleY]);
        if (state.stage < 4 && state.cold >= state.stage * water.data.waterVolume * ice.coldPerWater) {
            state.stage++;
            state.stageAt = this.time;
            if (!state.frostFx) this.changeAttribute('img', `states/ice_freezing_ground_spawn${state.stage}`);
        }
        if (state.frostFx) {
            const until = ice.frostUntil(state.cold / (3 * water.data.waterVolume * ice.coldPerWater));
            if (until !== state.until) ShiroinPixelFX.set(this, {until: state.until = until});
        }
        return;
    }

    if (extra.solid) {
        QJ.MPMZ.Shoot({
            ...ice.look(this.data.crustGroup, 'icePuddleFloor', 'states/ice_freezing_ground_idle[5,8]',
                QJ.MPMZ.tl.ex_puddleColor(this.data.poisonStain ?? 0, !!this.data.bloodIce, 'ice').tone),
            iceHP: ice.life,
            poisonPool: this.data.poisonPool,
            poisonStain: this.data.poisonStain ?? 0, bloodIce: !!this.data.bloodIce,
            position: [['S', this.inheritX()], ['S', this.inheritY()]],
            initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
            anchor: [0.5, 0.75], scale: [this.scaleX, this.scaleY], z: 'E',
            // 用内收的矩形覆盖冰地面中央，减少擦到边缘时触发；判定中心仍与水迹中心一致。
            collisionBox: ice.collisionBox, freezeChance: this.data.freezeChance,
            existData: [
                {t: ['Time', ice.life - 1], a: ['F', QJ.MPMZ.tl.ex_icePuddle, [{melt: true}]]},
                // 每帧重置接触记录，避免占位火雾提前碰到冰面后，正式出现时不再供热。
                {t: ['B', 'fire'], a: ['F', QJ.MPMZ.tl.ex_icePuddle, [{heat: true}]],
                    p: [-1, false, true], c: ['T', 0, 0, true]},
                {t: ['G', ['"enemy"']], a: ['F', QJ.MPMZ.tl.ex_icePuddle, [{freeze: true}]],
                    p: [-1, false, true], c: ['T', 19, 19, true]},
                {t: ['P'], a: ['F', QJ.MPMZ.tl.ex_icePuddle, [{freeze: true}]],
                    p: [-1, false, true], c: ['T', 19, 19, true]}
            ]
        });
        return;
    }

    if (extra.heat) {
        // HP表示可存在到第几帧；自然流逝由time承担，受热只扣HP，不额外重复扣时间。
        const wanted = Math.max(0, (this.data.iceHP - this.time) / ice.meltFramesPerHeat);
        const consumed = QJ.MPMZ.tl.ex_fireHeat.consume(source.bulletTarget, wanted);
        if (!(consumed > 0)) return;
        this.data.iceHP -= consumed * ice.meltFramesPerHeat;
        // QJ在existData首项插入无t字段的汇总对象，只查找实际存在条件。
        const timer = this.data.existData.find(detail => detail.t?.[0] === 'Time');
        timer.t[1] = this.data.iceHP - 1;
        // QJ的Time以time > 阈值结束；直接复用同一条死亡流程，消失演出和异常判定一起收尾。
        if (this.time > timer.t[1]) this.setDead(timer);
        return;
    }

    if (extra.freeze) {
        const target = source.target;
        const chance = this.data.freezeChance;
        const poison = this.data.poisonPool;
        const poisonChance = poison ? poison.chance * (poison.stain >= 1 ? 1 : 0.5) : 0;
        // 共用每20帧的碰撞检定，冻结与中毒分别掷骰；已冻结也继续检定中毒。
        if (target instanceof Game_Event) {
            if (!QJ.MPMZ.tl.ex_elementMist.elements.ice.isAfflicted(target)) {
                QJ.MPMZ.tl.ex_elementMist.rollStatus('ice', target, chance, 1, this);
            }
            if (poison) QJ.MPMZ.tl.ex_elementMist.rollStatus('poison', target, poisonChance, poison.bonusScale, this);
        } else if (target === $gamePlayer && !$gameMessage.isBusy() && !$gameMap.isEventRunning()) {
            const actor = $gameParty.leader();
            if (!actor.isStateAffected(9) && chance * actor.stateRate(9) * 10000 > Math.randomInt(10000)) {
                QJ.MPMZ.tl.ex_playerFreeze();
            }
            // 玩家沿用原毒潭的毒伤与持续时间。
            if (poison && poisonChance * actor.stateRate(5) * 10000 > Math.randomInt(10000)) {
                QJ.MPMZ.tl.ex_playerPoison(4, 3);
            }
        }
        return;
    }

    if (extra.melt) {
        if (this.data.crustGroup) return; // 小冰刺在组空时自己碎裂
        QJ.MPMZ.Shoot({
            img: 'states/ice_freezing_ground_disappear[7,8]',
            groupName: ['icePuddleDisappear'],
            poisonStain: this.data.poisonStain ?? 0,
            tone: QJ.MPMZ.tl.ex_puddleColor(this.data.poisonStain ?? 0, !!this.data.bloodIce, 'ice').tone,
            position: [['S', this.inheritX()], ['S', this.inheritY()]],
            initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
            anchor: [0.5, 0.75], scale: [this.scaleX, this.scaleY], z: 'E',
            collisionBox: ['C', 1], existData: [{t: ['Time', 55]}]
        });
    }
};
// 冰地板的 PixelFX 小冰刺：只冻结不伤害，所以用 ice-crust 而不是冰封箭的 ice-spikes。一颗无判定子弹从成型挂到碎裂，
// 毒水颜色录在动画里(tint)，不走滤镜；成型、持续两颗判定弹带着返回的组名，组里没有子弹时碎裂。起不来返回 null，退回原贴图。
// color：ex_puddleColor 的结果（毒、血的颜色录在动画里）。
QJ.MPMZ.tl.ex_icePuddle.crust = function(x, y, scale, color, shape = QJ.MPMZ.tl.ex_icePuddle.shapeOf(this)) {
    const ice = QJ.MPMZ.tl.ex_icePuddle;
    if (!globalThis.ShiroinPixelFX?.shoot) return null;
    const group = 'icePuddleCrust' + this.index;
    try {
        const host = ShiroinPixelFX.shoot('ice-crust', {
            seed: shape.seed, scale: 1, flip: shape.flip, palette: color.palette, tint: color.tint,
            hold: true, holdWhile: group, removeOnEnd: true
        }, {
            position: [['S', x], ['S', y]],
            initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0],
            scale: Math.abs(scale) * ice.crustScale, z: 'E',
            existData: [{t: ['Time', ice.life + 200]}]
        });
        return host ? group : null;
    } catch (error) {
        console.warn('[水迹结冰] Ice crust 启动失败', error);
        return null;
    }
};
// 冷量累积时的霜面：这颗阶段弹自己挂 ice-frost，缩放照常改在它身上，颜色录在动画里(tint)；霜随冷量生长(until)，不用 4 张阶段图。
// 起不来时退回 spawn1~4，用 2 倍高的冰图缩放和 tone。base：两种情况共用的 QJ 参数。
QJ.MPMZ.tl.ex_icePuddle.frost = function(scale, shape, base) {
    const ice = QJ.MPMZ.tl.ex_icePuddle;
    if (globalThis.ShiroinPixelFX?.shoot) {
        try {
            const until = ice.frostUntil(0), color = QJ.MPMZ.tl.ex_puddleColor(base.poisonStain ?? 0, !!base.bloodIce, 'ice');
            const bullet = ShiroinPixelFX.shoot('ice-frost', {seed: shape.seed, scale: 1, flip: shape.flip, until, palette: color.palette, tint: color.tint},
                {...base, tone: [0, 0, 0, 0], scale: Math.abs(scale) * ice.crustScale});
            if (bullet) {
                Object.assign(bullet.data.icePuddle, {frostFx: true, until});
                return bullet;
            }
        } catch (error) {
            console.warn('[水迹结冰] Ice frost 启动失败', error);
        }
    }
    return QJ.MPMZ.Shoot({...base, img: 'states/ice_freezing_ground_spawn1', anchor: [0.5, 0.75], scale: [scale, scale * ice.scaleYRate]});
};
// 冷量到第 4 档时(share = 1)霜面铺满；第一份冷气就先铺开三成，让人看得见。ice-frost 全长 0.6 秒，停在末帧之前。
QJ.MPMZ.tl.ex_icePuddle.frostUntil = function(share) {
    return Math.round((0.16 + 0.39 * Math.min(1, share)) * 100) / 100;
};
// 水迹、霜面、小冰刺的轮廓和镜像：结冰的水迹沿用自己的，转化时边缘不动；炸弹、冰封术直接成型的随机取一个。
QJ.MPMZ.tl.ex_icePuddle.shapeOf = function(bullet) {
    const seeds = QJ.MPMZ.tl.ex_icePuddle.crustSeeds, own = bullet.data.extra?.pixelFX?.options;
    return own ? {seed: own.seed, flip: own.flip} : {seed: seeds[Math.randomInt(seeds.length)], flip: Math.randomInt(2) === 0};
};
// 判定弹的外观：有小冰刺时自身不显示，也不挂 tone，免得空跑一次滤镜。
QJ.MPMZ.tl.ex_icePuddle.look = function(crustGroup, groupName, img, tone) {
    return crustGroup
        ? {img: 'null1', groupName: [groupName, crustGroup], crustGroup}
        : {img, groupName: [groupName], tone};
};
QJ.MPMZ.tl.ex_icePuddle.crustSeeds = [4, 5];
// 小冰刺的霜面直径约 122，缩放到和 128px 宽的冰图一样宽。
QJ.MPMZ.tl.ex_icePuddle.crustScale = 128 / 122;
// 每档冷量 = 水量 × 2；150水量需300冷量推进一档，三次推进到spawn4后再吸收任意正数冷量成型。
QJ.MPMZ.tl.ex_icePuddle.coldPerWater = 2;
QJ.MPMZ.tl.ex_icePuddle.life = 900;
QJ.MPMZ.tl.ex_icePuddle.meltFramesPerHeat = 2; // 每点热量扣除的寿命HP（帧）。
QJ.MPMZ.tl.ex_icePuddle.collisionBox = ['R', 80, 20, 0.5, 0.5];
// 128px宽的冰图匹配水迹原有尺寸（100水量约36px宽），中心落在贴图下部的地面上。
QJ.MPMZ.tl.ex_icePuddle.scaleRate = 0.3;
QJ.MPMZ.tl.ex_icePuddle.scaleYRate = 2.0;

// 火源统一热量接口：生成时cache(data, 伤害, 所占角度, 加成倍率)，150°为一次完整挥砍/一支箭。
// data.fireHeat保留初始热量；remaining(bullet)查询可用余量，consume(bullet, 数量)返回实际消耗量。
// 仅显式缓存的火源参与；其他火焰可逐步接入，不从实时角色属性或粒子外观推算热量。
QJ.MPMZ.tl.ex_fireHeat = {
    heatPerDamage: 4.8,
    cache(data, damage, degrees = 150, multiplier = 1) {
        data.fireHeat = Math.max(0, Math.round(damage * this.heatPerDamage * Math.abs(degrees) / 150 * multiplier));
        return data.fireHeat;
    },
    remaining(bullet) {
        if (!bullet.data || bullet.dead || bullet._mistSpent || bullet._fireQuenched) return 0;
        // 刀光尚未扫到的雾团只有占位判定，此时不能供热。
        if (bullet.data.mistElement === 'fire' && bullet.time < bullet.data.mistAppear) return 0;
        return bullet._fireHeat ?? bullet.data.fireHeat ?? 0;
    },
    consume(bullet, amount) {
        const remaining = this.remaining(bullet);
        const consumed = Math.min(remaining, Math.max(0, amount));
        if (!(consumed > 0)) return 0;
        bullet._fireHeat = remaining - consumed;
        if (bullet._fireHeat === 0) {
            bullet._fireQuenched = true;
            const particle = $gameScreen._particle;
            const id = bullet.data.fireParticleId;
            if (particle && id && particle._data[id]) particle.particleClear(id, false);
            QJ.MPMZ.tl.ex_leaveBulletGroup(bullet, 'fire');
        }
        return consumed;
    }
};

// 炎上：阳炎、日轮、火烧云等"攻击附加炎上"的来源（熔岩杖的火球、陨石另按命中触发，见 hitStatusRates）。
// 火雾加入 fire 组：会引爆毒雾瓶粉尘、聚合引爆杀虫剂毒雾、烧掉诱饵（识别方见各自的 ['B','fire'] 判定）。
QJ.MPMZ.tl.ex_elementMist.register('fire', {
    stateId: 8,
    groups: ['fire'],
    // 普通挥砍每次检定乘0.5，完整两次检定的叠加层数期望与旧版一次检定相同（未触及概率上限时）。
    swingChancePerRate: 0.5,
    // 判定约0.8秒（火苗熄灭）。补强接口：备注 <fireMistBurnBonus:50> 即每次检定几率 ×1.5。
    bonusMeta: 'fireMistBurnBonus',
    // 火元素增幅（72号技能，装备火蝾螈之卷时熟练度+1），熟练度每级——
    // · 炎上检定几率 +20%（火雾与火箭都吃，与上面的备注加成相加；普通挥砍仍受60%上限限制）；
    // · 近战火雾大小 +10%（与武器大小 PDR 相乘）：火雾沿更远的弧线排开、扇形判定伸到刀尖之外，炎上的射程变长；火箭不变。
    masterySkillId: 72,
    chancePerMasteryLevel: 0.2,
    sizePerMasteryLevel: 0.1,
    // 与冰爆冷量加成一致，每级热量+20%；只在生成时计算，与几率和尺寸加成分别计算。
    heatPerMasteryLevel: 0.2,
    decorate(data, damage, degrees) {
        const multiplier = 1 + QJ.MPMZ.tl.ex_elementMist.masteryLevel(this) * this.heatPerMasteryLevel;
        QJ.MPMZ.tl.ex_fireHeat.cache(data, damage, degrees, multiplier);
    },
    onParticle: (bullet, id) => {bullet.data.fireParticleId = id;},
    isSpent: bullet => !!bullet._fireQuenched,
    preset: 'burnMistArc',
    extraAttackPreset: 'burnMistArcFaint',
    arrowPreset: 'burnMistArrow',
    // 火箭的火苗朝箭的反方向喷出（±20°），沿弹道拖出火焰尾迹。
    arrowTrailSpread: 20,
    // 炎上允许叠加：已燃烧的目标仍参与检定，每次成功都追加一层燃烧光环。
    // 同一刀同一轮仍由claimCheck去重，后续轮次和其他攻击可以继续叠加。
    apply: target => QJ.MPMZ.tl.ex_enemyBurn.call(target)
});

// 打雷：会漏电的不良品、千鸟等"攻击附加打雷"的来源（千鸟的雷击箭、电击陷阱按指定异常另行判定，不受影响）。
// 冰电反应不用另做：被冻结的敌人在雷雾里感电时，冻结特效碰到感电特效（paralysis 组）即触发 ex_iceElectricReaction。
QJ.MPMZ.tl.ex_elementMist.register('thunder', {
    stateId: 7,
    // lightning 组与雷系法杖的雷爆、连锁闪电相同，供之后的元素反应识别；到时退出。
    groups: ['lightning'],
    // 补强接口：备注 <thunderMistParalysisBonus:50> 即每次检定几率 ×1.5。
    bonusMeta: 'thunderMistParalysisBonus',
    // 一团雷雾 = 一次电击：电弧约0.3秒散尽，判定随之结束；出现后第2帧对碰到的敌人检定一次。
    // 只检定一次，普通挥砍的几率 = 打雷率（同旧版每次命中、同雷箭；会漏电的不良品50%），不再乘方案②的0.4；
    // 旋风斩各形态沿用此概率，其他旋转/飞行类默认乘0.2；雷雾散去后可重新生成并检定。
    swingChancePerRate: 1,
    swingChanceMax: 1,
    checkStart: 2,
    checkInterval: 999,
    // 一刀的5团在第3~13帧依次检定，24帧内只算一次 = 一刀电一次；旋转时约一圈一次（满速一圈24帧）。
    checkCooldown: 24,
    // 粒子是噼啪跳动的电弧：每道只亮2~4帧，不断换形状再闪（TRP_ParticleMZ_ElementalReaction.js）。
    preset: 'thunderMistArc',
    extraAttackPreset: 'thunderMistArcFaint',
    arrowPreset: 'thunderMistArrow',
    // 雷箭的电弧顺着弹道（±20°，与刀光上的电弧相同的抖动幅度）。
    arrowTrailSpread: 20,
    // 再次感电会延长麻痹并重播音效，与冰结一样只让普通挥砍的雷雾跳过已感电的敌人，避免反复延长、音效刷屏。
    skipAfflicted: 'swing',
    isAfflicted: target => $gameMap.getGroupBulletListQJ(`enemyparalysis${target._eventId}`).length > 0,
    apply: target => QJ.MPMZ.tl.ex_enemyparalysis.call(target),
    // 雷碰到水就沿水放电：水球、水迹沿相连的水，地图水面向四周放射（空挥也一样，不需要先电到敌人）。
    waterReaction(water) {
        QJ.MPMZ.tl.ex_conductiveEffectOnWater.call(this, {damage: this.data.conductionDamage}, {bulletTarget: water});
    }
});

// 中毒：臭鱼骨、生锈的铁剑、毒孢针、霉萝卜大剑、三头连弓地狱犬等"攻击附加中毒"的来源。
// 灭虫杖的杀虫剂毒雾不在此列：它按指定异常（specifyAddedStatus）直接上毒，粒子固定用绿色的 poisonMist。
QJ.MPMZ.tl.ex_elementMist.register('poison', {
    stateId: 5,
    // 没有元素分组：灭虫杖的 poisonMist 组会被火源聚合引爆（ex_exterminationMagicBullet），紫雾不加入；
    // 火毒反应由紫雾自己检测火源（fireReaction），引爆时按 elementMist 组里 mistElement 为 poison 识别同伴。
    // 几率用缺省的"方案②"：普通挥砍每次检定 = 中毒率 × 0.4、旋转/飞行类 × 0.2，判定约1.1秒（毒雾粒子散尽）。
    // 补强接口：备注 <poisonMistPoisonBonus:50> 即每次检定几率 ×1.5。
    bonusMeta: 'poisonMistPoisonBonus',
    preset: 'poisonMistArc',
    extraAttackPreset: 'poisonMistArcFaint',
    arrowPreset: 'poisonMistArrow',
    // 中毒本来就设计成可叠加（重复中毒累加毒伤、延长时间，蛇蝎心还会放大），所以已中毒的目标照常检定，不跳过。
    // 同一刀同一轮仍由 claimCheck 去重，后续轮次和其他攻击可以继续叠加。
    // 破伤风（技能74，生锈的铁剑自带）：目标出血时中毒几率 +150%（旧版命中时 +15000/10000，见 ex_checkAddedStatus）。
    chanceBonus: target => $gameParty.leader().hasSkill(74) &&
        $gameMap.getGroupBulletListQJ(`enemyBleeding${target._eventId}`).length > 0 ? 1.5 : 0,
    // 毒潭上毒时带着染毒来源的毒伤（杀虫剂毒雾染的毒潭用它自己的毒伤），其余不传参数，用 ex_enemyPoison 的缺省值（当前中毒率×10）。
    apply: (target, bullet) => {
        const damage = bullet?.data?.poisonPool?.damage;
        if (damage === undefined) QJ.MPMZ.tl.ex_enemyPoison.call(target);
        else QJ.MPMZ.tl.ex_enemyPoison.call(target, damage);
    },
    // 火毒反应：毒雾出现20帧后起碰到火（篝火等场地的火、火箭、敌人的火焰）就爆炸，附近的毒雾一起炸掉（ex_elementMist.ignite）。
    // 同时拥有火与毒时，同一刀的火雾就叠在毒雾上：挥刀后毒雾出现20帧（已做过第一次异常检定）就会炸开，炸敌人也炸自己。
    // 引爆半径（雾团大小为1时）：与杀虫剂毒雾相同，一刀的5团都在范围内。
    ignitionRadius: 144,
    fireReaction() {
        QJ.MPMZ.tl.ex_elementMist.ignite(this, 'poison');
    },
    // 毒水反应：毒雾罩着水迹（水元素、水杖、水弹炮留下的一滩水）就把它慢慢染紫，染到一半起成为毒潭（ex_poisonPool），
    // 继承这团毒雾的检定几率，每20帧对踩在上面的玩家和敌人做中毒检定——像一团固定不动、不会散的毒雾。地图水面与水球不算。
    // 毒雾出现后第11帧起每10帧看一次，后来才淌进雾里的水迹（水元素同一刀的水迹、水箭的水路）也会被染上。
    // 灭虫杖的杀虫剂毒雾不是元素毒雾，另在 ex_exterminationMagicBullet 里登记了同样的反应（poisonMistPuddle）。
    puddleReaction(puddle) {
        QJ.MPMZ.tl.ex_poisonPool.call(puddle, {contact: true, chance: this.data.mistChance, bonusScale: this.data.mistBonusScale ?? 1});
    }
});

// 毒潭：被毒雾慢慢染紫的水迹（this 为水迹弹幕）。仍然是水：water 组不变，照样导电、浇灭炎上、被水杖吸走、接住水元素的水。
// 染毒的来源：中毒属性的元素毒雾（poison 的 puddleReaction），以及灭虫杖的杀虫剂毒雾（ex_exterminationMagicBullet 的 poisonMistPuddle）。
// 判定都缓存在水迹的 data.poisonPool 里：{stain 染色度0~1, touched 这一轮被毒雾碰过, chance, bonusScale, damage, toneMoving}，
// 碰到时只改这几个值，每 interval 帧才真正结算一次，逐帧没有额外开销。
// {contact, chance, bonusScale, damage}：毒雾碰到这滩水。第一次碰到时建缓存、挂上每 interval 帧一次的结算（moveF），此时还不变色；
//   之后每次碰到只记下"这一轮被碰过"。几率与折算系数取碰它的毒雾（元素毒雾的 mistChance 已含燕返1/3等修正，见 ex_elementMist.spawn；
//   杀虫剂毒雾按元素毒雾普通挥砍的公式另算，灭虫杖为20%），damage 为它上毒时的毒伤（杀虫剂毒雾的 poisonDamage；元素毒雾不给，用 ex_enemyPoison 的缺省值）。
//   几率较高的毒雾碰到时换成它的那一份（连同毒伤）。
// {tick}：每 interval 帧结算一次，先看自己染成了没有：
//   ① 这一轮被毒雾碰过：染色度 +stainStep（满1为止），tone 用 toneFrames 帧的曲线过渡到新颜色（紫色 × 染色度），看得出是被慢慢染紫的；
//      这一轮没被碰过：染色度不变（也不褪），上一轮的过渡已经走完，把 tone 定成静态数字（QJ 不再逐帧重算，存档里也只是数字）。
//   ② 染色度达到 poisonousStain（50%）才算毒潭（加入 poisonPool 组），中毒检定的几率只有一半；染满（100%）才是完整几率。
//      踩在毒潭上（身体与水迹的碰撞圆相交，半径 12×缩放，同其他碰水判定）的敌人按毒雾的规则掷骰（ex_elementMist.rollStatus：
//      状态有效度、免疫提示、破伤风都算）；玩家按同一几率 × 中毒有效度（stateRate）掷骰，成功则与毒沼泽地形相同（ex_playerPoison(4, 3)），
//      剧情、对话进行中不判玩家。毒性一直留到水迹干掉。
// 一刀元素毒雾在散去前约能染3档（75%，半毒的毒潭），两刀叠在一起或杀虫剂喷一会儿就能染满。
QJ.MPMZ.tl.ex_poisonPool = function(extra = {}) {
    const pool = QJ.MPMZ.tl.ex_poisonPool;
    if (!this || this.dead || !this.data) return;
    if (extra.contact) {
        let state = this.data.poisonPool;
        if (!state) {
            state = this.data.poisonPool = {stain: 0, touched: false, chance: 0, bonusScale: 0, damage: undefined, toneMoving: false};
            // PixelFX 的颜色录在动画里：先把后面每一档录好，染到时直接换
            if (this.data.extra?.pixelFX) {
                try {
                    for (let stain = pool.stainStep; stain <= 1; stain += pool.stainStep) {
                        const color = QJ.MPMZ.tl.ex_puddleColor(stain, !!this.data.bloodPuddle);
                        globalThis.ShiroinPixelFX?.prewarm(pool.effectAt(stain), {seed: this.data.extra.pixelFX.options.seed, palette: color.palette, tint: color.tint, look: color.look});
                    }
                } catch (error) { console.warn('[毒潭] 水面特效预录失败', error); }
            }
            // addMoveData 不整理 moveF 条目，写满五项：[开始前等待, 计数, 函数, 参数, 两次之间再等的帧数]。
            this.addMoveData("F", [pool.interval, 0, QJ.MPMZ.tl.ex_poisonPool, [{tick: true}], pool.interval - 1]);
        }
        state.touched = true;
        if (extra.chance > state.chance) {
            state.chance = extra.chance;
            state.bonusScale = extra.bonusScale ?? 1;
            state.damage = extra.damage;
        }
        return;
    }
    if (extra.tick) {
        const state = this.data.poisonPool;
        if (!state) return;
        const fx = !!this.data.extra?.pixelFX;
        // ① 先看这一轮染了没有。
        // 掺了血的水迹从血红染向紫色（ex_puddleColor）
        const toneOf = stain => QJ.MPMZ.tl.ex_puddleColor(stain, !!this.data.bloodPuddle).tone;
        if (state.touched && state.stain < 1) {
            const from = toneOf(state.stain);
            state.stain = Math.min(1, state.stain + pool.stainStep);
            const to = toneOf(state.stain);
            if (!fx) {
                this.changeAttribute('tone', from.map((value, i) => value === to[i] ? to[i] : `0|${value}~${pool.toneFrames}/${to[i]}~999999|${to[i]}`));
                state.toneMoving = true;
            }
            if (state.stain >= pool.poisonousStain && !this.data.groupName.includes('poisonPool')) {
                this.data.groupName.push('poisonPool');
                $gameMap.addMapBulletsNameQJ(this.index, this.data.groupName);
            }
        } else if (state.toneMoving) {
            this.changeAttribute('tone', toneOf(state.stain));
            state.toneMoving = false;
        }
        state.touched = false;
        // PixelFX 水面按染色度换一份录制，到毒潭时冒出气泡和毒气；新颜色没录好就下一轮再换，这期间先保持原色。
        if (fx) QJ.MPMZ.tl.ex_puddleLook(this);
        // ② 染到一半以上才是毒潭；没染满时几率减半。
        if (state.stain < pool.poisonousStain) return;
        const chance = state.chance * (state.stain >= 1 ? 1 : 0.5);
        // rangeAtk 会就地把位置数组改写成地图坐标（第二次传同一个数组会再加一遍镜头偏移），每次都现建。
        const on = target => QJ.MPMZ.rangeAtk([['S', this.inheritX()], ['S', this.inheritY()]], target, [], ['C', 12 * Math.abs(this.scaleX || 1)]);
        for (const target of on(['G', ['"enemy"']])) {
            if (target instanceof Game_Event) QJ.MPMZ.tl.ex_elementMist.rollStatus('poison', target, chance, state.bonusScale, this);
        }
        if ($gameMessage.isBusy() || $gameMap.isEventRunning()) return;
        if (on(['P']).length === 0) return;
        if (chance * $gameParty.leader().stateRate(5) * 10000 > Math.randomInt(10000)) QJ.MPMZ.tl.ex_playerPoison(4, 3);
    }
};
QJ.MPMZ.tl.ex_poisonPool.interval = 20;
// 每轮被毒雾碰过就染上25%：碰满4轮（80帧）染满。
QJ.MPMZ.tl.ex_poisonPool.stainStep = 0.25;
// 染到这个程度才算毒潭（几率减半），染满才是完整几率。
QJ.MPMZ.tl.ex_poisonPool.poisonousStain = 0.5;
// 每次加深颜色的过渡帧数：比结算间隔短，下一轮结算时已经走完，可以定成静态数字。
QJ.MPMZ.tl.ex_poisonPool.toneFrames = 18;
// 染满时的紫色：加红、加蓝、减绿，淡蓝的水洼变成与毒气泡相近的紫色。
QJ.MPMZ.tl.ex_poisonPool.tone = [70, -50, 90, 0];
// 染色度 stain 时的 tone（紫色 × 染色度，取整）。
QJ.MPMZ.tl.ex_poisonPool.toneAt = function(stain) {
    return this.tone.map(value => Math.round(value * stain));
};
// 染色度 stain 时水迹用的 PixelFX：到毒潭那一档才有气泡和毒气。
QJ.MPMZ.tl.ex_poisonPool.effectAt = function(stain) {
    return stain >= this.poisonousStain ? 'toxic-puddle' : 'puddle';
};

// 水迹（及它结成的霜面、小冰刺）的颜色，优先级 毒 > 血 > 水：
// 不掺血：照旧只用 tint（紫色 × 染色度）。掺了血（data.bloodPuddle）：换整套红色调色板，被毒雾染色时按染色度从血红渐变到毒潭的
// 紫色，染满时和普通毒潭一模一样。kind 'ice' 是结冰后的霜面、小冰刺（红冰）。
// 返回 {palette, tint, look, tone}：palette、tint、look 给 PixelFX（录进动画，每种颜色一份录制），tone 给没有 PixelFX、退回贴图时的 QJ tone。
// 水迹本身半透明，血却完全不透明，所以血水用 look 'a<倍数>' 加厚（bloodAlpha，被毒染色时同样渐变回 1 倍）。
// WATER、ICE 是 puddle.js、ice-spikes.js 的默认调色板，改那边时要同步。
QJ.MPMZ.tl.ex_puddleColor = function(stain = 0, blood = false, kind = 'water') {
    const self = QJ.MPMZ.tl.ex_puddleColor, pool = QJ.MPMZ.tl.ex_poisonPool;
    const key = `${stain}|${blood ? 1 : 0}|${kind}`;
    if (self.cache[key]) return self.cache[key];
    const poison = pool.toneAt(stain);
    let color;
    // 染满毒的血水和普通毒潭一模一样，直接共用那份录制
    if (!blood || stain >= 1) color = {palette: null, tint: poison.slice(0, 3), look: null, tone: poison};
    else {
        const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
        const out = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
        const from = kind === 'ice' ? self.BLOOD_ICE : self.BLOOD, base = kind === 'ice' ? self.ICE : self.WATER;
        // 血的调色板 → (原色 + 满毒紫色) 按染色度插值
        const palette = from.map((c, i) => {
            const a = hex(c), b = hex(base[i]).map((v, j) => v + pool.tone[j]);
            return out(a.map((v, j) => v + (Math.max(0, Math.min(255, b[j])) - v) * stain));
        });
        const bloodTone = kind === 'ice' ? self.bloodIceTone : self.bloodTone;
        const alpha = Math.round((self.bloodAlpha + (1 - self.bloodAlpha) * stain) * 100) / 100;
        color = {palette, tint: null, look: kind === 'water' && alpha !== 1 ? 'a' + alpha : null,
            tone: bloodTone.map((v, i) => Math.round(v + (pool.tone[i] - v) * stain))};
    }
    return self.cache[key] = color;
};
QJ.MPMZ.tl.ex_puddleColor.cache = {};
QJ.MPMZ.tl.ex_puddleColor.WATER = ["#0e2a4a", "#174a78", "#2470a8", "#3a9ccc", "#66c4e6", "#a4e4f4", "#dcf8fc", "#ffffff"];
QJ.MPMZ.tl.ex_puddleColor.ICE = ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"];
QJ.MPMZ.tl.ex_puddleColor.BLOOD = ["#140106", "#24030a", "#33050d", "#3a050c", "#560912", "#6e0f1b", "#b0384a", "#f4c4ca"];
QJ.MPMZ.tl.ex_puddleColor.BLOOD_ICE = ["#2e0a14", "#561226", "#86203a", "#b4344e", "#da6276", "#f4a2ae", "#ffd8de", "#ffffff"];
// 退回贴图时的 tone（淡蓝水洼、冰图 → 血红、红冰）
QJ.MPMZ.tl.ex_puddleColor.bloodTone = [110, -110, -120, 0];
QJ.MPMZ.tl.ex_puddleColor.bloodIceTone = [120, -80, -70, 0];
// 血水比水不透明多少倍（puddle.js 的 look 'a<倍数>'，3.4 以上完全不透明，水面反光也跟着变淡；1 即和水一样透）
QJ.MPMZ.tl.ex_puddleColor.bloodAlpha = 4;

// 水迹按现在的血、毒状态换外观（毒潭的结算和掺血时调用）。PixelFX 换一份录制、同时钟无缝，新颜色没录好返回 false，下次再换；
// 没有 PixelFX 时直接改 tone。已经是这个样子返回 true。
QJ.MPMZ.tl.ex_puddleLook = function(puddle) {
    if (!puddle || puddle.dead || !puddle.data) return false;
    const pool = QJ.MPMZ.tl.ex_poisonPool, stain = puddle.data.poisonPool?.stain ?? 0, blood = !!puddle.data.bloodPuddle;
    const look = `${stain}|${blood ? 1 : 0}`;
    if (puddle.data.puddleLook === look) return true;
    const color = QJ.MPMZ.tl.ex_puddleColor(stain, blood);
    if (puddle.data.extra?.pixelFX) {
        if (!globalThis.ShiroinPixelFX?.swap(puddle, pool.effectAt(stain), {palette: color.palette, tint: color.tint, look: color.look})) return false;
    } else if (!puddle.data.poisonPool?.toneMoving) puddle.changeAttribute('tone', color.tone);
    puddle.data.puddleLook = look;
    return true;
};

// 湿润：攻击附加12号"湿润"的来源。挥砍甩出一道往下落的水花、箭矢一路甩出水滴（TRP_ParticleMZ_ElementalReaction.js 的 waterMistArc 三件套）。
// 湿润的效果（计划降低移动速度）还没做：检定成功时调用占位的 ex_enemyWet（QJ-MPMZLib-Enemy.js），实现时只改那里。
QJ.MPMZ.tl.ex_elementMist.register('water', {
    stateId: 12,
    // 不加入 water 组：水球、水迹靠 'water' 组识别（QJ-MPMZLib-0.js 的"水体识别"），水花加进去会被冰雾当成水面结冰、被雷雾当成水沿着放电。
    // 几率用缺省的"方案②"：普通挥砍每次检定 = 湿润率 × 0.4（上限60%）、旋转/飞行类 × 0.2；判定约0.7秒（水花落尽），一刀检定两轮。
    // 补强接口：备注 <waterMistWetBonus:50> 即每次检定几率 ×1.5。
    bonusMeta: 'waterMistWetBonus',
    preset: 'waterMistArc',
    extraAttackPreset: 'waterMistArcFaint',
    arrowPreset: 'waterMistArrow',
    // 水箭的水滴朝箭的反方向甩出（±30°，比火箭、雷箭的±20°略散），沿弹道拖成一道水迹；四散时只剩零散的水点（实测）。
    arrowTrailSpread: 30,
    apply: target => QJ.MPMZ.tl.ex_enemyWet.call(target),
    // 水量（data.waterAmount，同冰的冷量、火的火雾大小）：一团雾、一支箭带着的水，决定留在地上的水迹多大（水迹的 waterVolume，100 即约36px宽）。
    // 水量 = 所占刀光角度 × waterPerDegree × 雾团大小（武器 PDR，巨大化时更多）× (1 + 备注 <waterMistVolumeBonus:50> 等加成)，取整；
    // 一支箭按150°算。一次普通挥砍（150°、PDR 1）的5团合计150。
    // 不随攻击力变化：水迹是地上的一片范围，跟着伤害涨的话后期一刀就能铺满半个画面。
    waterPerDegree: 1,
    volumeBonusMeta: 'waterMistVolumeBonus',
    // degrees 度刀光、雾团大小 size 时的水量。
    waterOf(degrees, size = 1) {
        const mist = QJ.MPMZ.tl.ex_elementMist;
        return Math.round(degrees * this.waterPerDegree * size * (1 + mist.bonus(this.volumeBonusMeta)));
    },
    decorate(data, damage, degrees) {
        data.waterAmount = this.waterOf(degrees, data.mistSize ?? 1);
    },
    // 近战：同一刀5团水花的水量汇成一滩，落在刀光正中（身前约七成刀长处），水花落地时（正中那团出现后10帧）出现，
    // 一次普通挥砍约54px宽。落点已有水迹就并进去变大（ex_waterElementPuddle），在同一处反复挥砍能积成一大滩。
    residueDelay: 10,
    swingResidue(bullet) {
        const mist = QJ.MPMZ.tl.ex_elementMist;
        let volume = 0;
        for (const index of $gameMap.getGroupBulletListQJ('elementMist')) {
            const piece = $gameMap.bulletQJ(index);
            if (!piece || piece.dead || piece.data.mistElement !== 'water' || piece.data.mistGroup !== bullet.data.mistGroup) continue;
            if (!mist.isSpent(piece, 'water')) volume += piece.data.waterAmount || 0;
        }
        QJ.MPMZ.tl.ex_waterElementPuddle(bullet, volume, 8);
    },
    // 旋转/飞行类斩击（旋风斩及其燕返、投掷、停留、回收各形态，闪步太刀）：没有"一刀"的分界，改为刀身每留下一团新水雾
    // 就把它的水量攒在刀身上，攒够一次普通挥砍的量（150°的水量，随雾团大小、备注加成同比变化）就在这团雾的位置留一滩，水量清零重攒。
    // 原地旋转约每转150°在身边留一滩，多转几圈后挨着的几滩并成一圈水；边转边走、回旋镖飞行时沿路留下一串。
    // 刀身在原处补喷（replay）的雾不算，所以原地一直转时要等旧雾散去、重新生成才会再攒水。
    trailResidue(piece, trail) {
        trail.water = (trail.water || 0) + (piece.data.waterAmount || 0);
        if (trail.water < this.waterOf(150, piece.data.mistSize ?? 1)) return;
        QJ.MPMZ.tl.ex_waterElementPuddle(piece, trail.water, 8);
        trail.water = 0;
    },
    // 箭矢：主箭每6帧在箭下留一滩，大小 = 箭的水量 × arrowPuddleRatio（一般约60、22px宽），
    // 不加随机偏移，沿弹道排成间距稳定的一串：箭速13→8px/帧，相邻两滩约相隔48~78px，一支箭飞满120帧共19滩。副箭不留。
    arrowResidueInterval: 6,
    arrowPuddleRatio: 0.4,
    arrowResidue(arrow) {
        QJ.MPMZ.tl.ex_waterElementPuddle(arrow, (arrow.data.waterAmount || 0) * this.arrowPuddleRatio, 0);
    },
    // 一滩水迹最多积到300（约108px宽），存在时间与 spawnWaterPuddle 相同（60秒）、并入新水时重新计；
    // 场上水元素留下的水迹最多60滩（一支箭就能留19滩，30滩时第二支箭会把第一支的水路冲掉），再多时剩余时间最短的那滩淡出。
    maxPuddleVolume: 300,
    puddleLife: 3600,
    maxPuddles: 60
});

// 水元素留下一滩水迹：source 为提供落点的弹幕（雾团、箭），volume 为水量（即水迹的 waterVolume），jitter 为落点随机偏移的范围。
// 落点已在一滩水迹里（水杖、水弹炮留下的也算）：把水量并进那一滩（不超过 maxPuddleVolume），存在时间从现在起重新计；
// 否则新生成一滩（spawnWaterPuddle，另加入 waterElementPuddle 组），场上水元素的水迹超过 maxPuddles 滩时，剩余时间最短的那滩淡出。
// 返回接住这些水的水迹。
QJ.MPMZ.tl.ex_waterElementPuddle = function(source, volume, jitter = 0) {
    const tl = QJ.MPMZ.tl;
    const water = tl.ex_elementMist.elements.water;
    volume = Math.min(water.maxPuddleVolume, Math.round(volume));
    if (!(volume > 0)) return null;
    const timerOf = puddle => puddle.data.existData.find(detail => detail.t && detail.t[0] === 'Time');
    const distance = puddle => Math.hypot(puddle.x - source.x, puddle.y - source.y);
    const host = tl.ex_waterBulletsAt(source.x, source.y)
        .filter(puddle => puddle.data.waterVolume > 0)
        .sort((a, b) => distance(a) - distance(b))[0];
    if (host) {
        const merged = Math.min(water.maxPuddleVolume, host.data.waterVolume + volume);
        if (merged > host.data.waterVolume) {
            host.data.waterVolume = merged;
            host.changeAttribute('scale', merged / 100);
        }
        const timer = timerOf(host);
        if (timer) timer.t[1] = Math.max(timer.t[1], host.time + water.puddleLife);
        return host;
    }
    const own = $gameMap.getGroupBulletListQJ('waterElementPuddle')
        .map(index => $gameMap.bulletQJ(index))
        .filter(puddle => puddle && !puddle.dead);
    if (own.length >= water.maxPuddles) {
        const remaining = puddle => (timerOf(puddle)?.t[1] ?? Infinity) - puddle.time;
        own.sort((a, b) => remaining(a) - remaining(b))
            .slice(0, own.length - water.maxPuddles + 1)
            .forEach(puddle => puddle.setDead({t: ['Time', 0], d: [0, 30]}));
    }
    return tl.spawnWaterPuddle.call(source, {waterVolume: volume, jitter, groups: ['waterElementPuddle']});
};

// 冰+毒：冰雾的外观异化成紫色的毒冰雾（只换粒子预设）。冰结仍按冰雾自己的几率、冷量和判定时长结算；
// 毒气泡由毒元素自己的雾团叠在同一位置，所以毒冰雾预设只是冰雾预设改色，不含气泡（见 TRP_ParticleMZ_ElementalReaction.js 的"元素组合外观"）。
QJ.MPMZ.tl.ex_elementMist.looks.push({
    target: 'ice', with: ['poison'],
    preset: 'poisonIceMistArc', extraAttackPreset: 'poisonIceMistArcFaint', arrowPreset: 'poisonIceMistArrow'
});

// 火+雷：雷雾换成更大、更密的蓝白发光电弧，叠在火焰上仍能看清；只增强演出。
QJ.MPMZ.tl.ex_elementMist.looks.push({
    target: 'thunder', with: ['fire'],
    preset: 'fireThunderMistArc', extraAttackPreset: 'fireThunderMistArcFaint', arrowPreset: 'fireThunderMistArrow'
});

// 旧函数名（2026-10-24 开发期存档里的冰雾子弹按这些路径还原函数）：指向通用模板，旧数据没有 mistElement，不做任何处理。
QJ.MPMZ.tl.ex_iceMist = QJ.MPMZ.tl.ex_elementMist;
QJ.MPMZ.tl.ex_iceMistTrail = QJ.MPMZ.tl.ex_elementMistTrail;
QJ.MPMZ.tl.ex_iceArrow = QJ.MPMZ.tl.ex_elementArrow;

// 弹反子弹
QJ.MPMZ.tl.ex_weaponParry = function(target) {
    if (!target) return;

    let posX = target.inheritX();
    let posY = target.inheritY();
    
    if (!$gameParty.leader().equips()[0]) return;
    
    let weapon = $gameParty.leader().equips()[0];
    let wtype = weapon.wtypeId;

    if (wtype === 1) {
        // 吐息等标记 noParryCut 的子弹不能被斩断（钝器仍可击飞）。
        if (target.data.noParryCut) return;
        // 剑类武器 - 斩断
        target.setDead({ t: ['Time', 0], d: [0, 15] });

        // 斩断音效
        let se = {
            name: "剣の必殺技発動",
            volume: 40,
            pitch: Math.randomInt(60) + 70,
            pan: 0
        };
        AudioManager.playSe(se);

        // 斩击特效
        QJ.MPMZ.Shoot({
            img: '01_斬撃[3,5,2]',
            initialRotation: ['S', Math.randomInt(360)],
            position: [['S', posX], ['S', posY]],
            scale: [1, 1],
            moveType: ['S', 0],
            alpha: 0.6,
            blendMode: 1,
            z: "W",
            existData: [{ t: ['Time', 29] }],
        });

        return;
    }

    if (wtype === 2 && !target._countered) {
        // 棍棒类武器 - 击飞
        let parryRotation = (target.rotationMove + 180) % 360;
        target.rotationMove = parryRotation;
        target._countered = true;
        target.data.nonPlayerDamage = false;
        if (weapon.baseItemId === 12) {
			if (target.data.damage) target.data.damage *= 2;
			const move = target.data.moveType;
			if (move && move[0] == "S") {
				// moveType[2] 是子弹移动时才补上的当前速度缓存。moveType 刚被整个换掉、还没移动过时没有它
				// （如龙娘火焰开始飞时直接写 data.moveType = ['S', 速度串]），这时按新速度的起始值算，getTar 只读不推进
				let speed = move[2]?.speed;
				if (speed === undefined) speed = move[1]?.getOnly ? move[1].getOnly() : new DEFrameQJ(null, move[1], 0).getTar(0);
				if (Number.isFinite(speed)) target.changeAttribute("moveType", ['S', speed * 2]);
			}
	    }
		
		
        // 击飞特效
        QJ.MPMZ.Shoot({
            img: 'animehit[5,4]',
            position: [['S', posX], ['S', posY]],
            scale: [1.5, 1.5],
            moveType: ['S', 0],
            alpha: 1,
            z: "W",
            existData: [{ t: ['Time', 18] }],
        });

        // 击飞音效
        let se = {
            name: "金属バットで打つ（至近距離から録音）",
            volume: 45,
            pitch: Math.randomInt(60) + 70,
            pan: 0
        };
        AudioManager.playSe(se);
    }
};

//击退效果
QJ.MPMZ.tl.attackKnockbackEffect = function(power,args) {

	let posX = this.inheritX(); 
    let posY = this.inheritY();
	let tarX = 0;
	let tarY = 0;
    let angle = 0;
	if (!power) power = this.scaleX;
	if (!args.target) return;	
	
	tarX = args.target.screenShootXQJ();
	tarY = args.target.screenShootYQJ();
	angle = QJ.calculateAngleByTwoPointAngle(posX, posY, tarX, tarY);
	
    if ( args.target instanceof Game_Player ) {	
	
	QJ.MPMZ.tl.ex_jumpWithAngle(-1,angle,power);
	
	} else if ( args.target instanceof Game_Event ) {
		
	let eventId = args.target._eventId;
	QJ.MPMZ.tl.ex_jumpWithAngle(eventId,angle,power);
	
	}	
};


// 41 号追踪只补"差一点就打中"，不是自动瞄准：在 range 内、在前方、照直飞会以不超过 tolerance 擦过、
// 而且按转弯半径 radius 拐得过去的敌人才追。偏得远、在旁边或身后的不追，所以不会急转掉头。
// 符合的有好几个时挑擦得最近的(照直飞最接近打中的那个，也就是玩家瞄的那个)，返回它的事件 id，没有返回 0。
// 不按离弹幕远近挑：玩家身边、航线旁边的敌人更近也抢不走追踪。TG 第二项传这个 id 就只追它
QJ.MPMZ.tl.ex_trackingTarget = function (bullet, range, tolerance, radius) {
    const a = bullet.rotationMove * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a);
    let best = 0, bestSide = Infinity;
    for (const id of $gameMap.getGroupEventListQJ('"enemy"')) {
        const enemy = $gameMap.event(id);
        if (!enemy || enemy._erased) continue;
        const dx = enemy.screenBoxXQJ() - bullet.x, dy = enemy.screenBoxYQJ() - bullet.y;
        if (dx * dx + dy * dy > range * range) continue;
        const ahead = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux);
        // 拐得过去：目标在转弯圆外(圆心在目标那一侧、离弹幕 radius)
        if (ahead > 0 && side <= tolerance && side < bestSide && ahead * ahead + (radius - side) ** 2 >= radius * radius) {
            best = id;
            bestSide = side;
        }
    }
    return best;
};

//飞行物追踪效果
// 只补"差一点就打中"(见 ex_trackingTarget)：前方的敌人照直飞会以不超过 120 像素(熟练度每级 +20)擦过时才追，
// 360 像素内就开始按转弯半径 160 慢慢拐，每帧最多转 2·asin(速度/2R) 度，快的弹幕每帧转得多一点，弧一样大。
// 检测距离只管多早开始拐，不管追谁。离得近的敌人要一出手就拐才来得及，所以 moveF 挂 [0, 4]：第 1 帧起每 5 帧看一次。
// 以前挂 [10, 10] 第 11 帧才第一次看，弓箭那时已飞出约 140 像素，5 格内的敌人都拐不过去了
// 命中敌人的次数由 ex_toEnemyAttack 记在 _enemyHits：达到 41 号熟练度次(至少 1 次)就不再追，沿当前方向回到原来的移动方式；
// 没达到的话每次命中先放开，直线穿过去 12 帧，前方还有符合条件的敌人再追(穿过去的那个已在身后，不会掉头)
QJ.MPMZ.tl.ex_projectileTrackingEffect = function() {
	const TRACK_RANGE = 360, TRACK_TOLERANCE = 120, TRACK_RADIUS = 160;
	let enabled = this._Tracking || false;
	let skillLevel = $gameParty.leader().skillMasteryLevel(41);
	const speed = this.data.trackingSpeed ?? 10;
	let angle = 2 * Math.asin(Math.min(1, speed / (2 * TRACK_RADIUS))) * 180 / Math.PI;
	const hits = this._enemyHits || 0;
	if (hits > (this._trackingSeenHits || 0)) {
		this._trackingSeenHits = hits;
		this._trackingResume = this.time + 12;
	}
	const target = hits < Math.max(1, skillLevel) && this.time >= (this._trackingResume || 0)
		? QJ.MPMZ.tl.ex_trackingTarget(this, TRACK_RANGE, TRACK_TOLERANCE + 20 * skillLevel, TRACK_RADIUS) : 0;
	if (target) {
		// 已经在追：目标换了(原来那个擦过去了、前方另一个更接近打中)就改追新的
		if (enabled) {
			this.data.moveType[1] = target;
			return;
		}
		this.remMoveType = this.data.moveType;
		this.changeAttribute("moveType",['TG',target,speed,angle,Math.floor(angle/2)]);
		if (!Utils.isMobileDevice())  this.changeAttribute("tone",['20|0~70/134~20/0','20|0~70/61~20/0','20|0~70/255~20/0',0]);
		this._Tracking = true;
	} else {
		if (enabled) {
		this.changeAttribute("moveType",this.remMoveType);	
		if (!Utils.isMobileDevice())  this.changeAttribute("tone",[0,0,0,0]);
		this._Tracking = false;
		}
	}

};

// 柳叶剑-飞镖
QJ.MPMZ.tl.ex_willowLeafEffects = function(type,subBullet = false) {
    if (!type) return;

    let weaponDamage = 10 + Math.floor(0.3 * chahuiUtil.getVarianceDamage(1));

    // 近战攻击效果
    if (type === "meleeAttack") {
		
	    // 发射弹幕消耗耐久度
        if ($gameParty.leader().equips()[0]) {
	        $gameParty.leader().equips()[0].durability -= 5;
        }		
        let seNames = "Wind7";
        let randomPitch = Math.randomInt(40) + 81;
        let se = { name: seNames, volume: 60, pitch: randomPitch, pan: 0 };
        AudioManager.playSe(se);
        
        let id = this.index;
        let weaponScale = $gameParty.leader().pdr;
        let time = 180;
        if ($gameParty.leader().hasSkill(41)) {
            time += 90;
        }
        
        var bullet = QJ.MPMZ.Shoot({
            groupName: ['playerBullet'],
            collisionBox: ['C', 20],
            img: "weapon/weaponBullet80",
            moveType: ['S', 9],
            position: [['B', id], ['B', id]],
            initialRotation: ['PD'],
            imgRotation: ['R', 36, true],
            scale: weaponScale,
            //trailEffect: TrailEffect,
			afterImage:['#43db22','0|1~10/0',10,'0|10~10/0'],
            existData: [
                { t: ['Time', time] },
                { t: ['NP'], rb: [1, false, true] },
                {
                    t: ['G', ['"enemy"', '"object"']],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [
                        weaponDamage,
                        {
                            noHitEffect: true,
                            noDurLoss: true,
                            specifyAddedStatus: true,
                            addedStatusType: 0
                        }
                    ]]
                }
            ]
        });
        
        // 追踪效果：如果拥有技能 41，则添加追踪效果数据
        if ($gameParty.leader().hasSkill(41)) {
            bullet.addMoveData("F", [0, 4, QJ.MPMZ.tl.ex_projectileTrackingEffect]);
        }
        return true;
    }

    // 旋风斩蓄力中时点
    if (type === "senpuuGiri") {
        // 检查旋转数据是否满足要求
        if (this.data.imgRotation[1].get() < 9) return;
	    // 发射弹幕消耗耐久度
        if ($gameParty.leader().equips()[0]) {
	        $gameParty.leader().equips()[0].durability -= 3;
        }
        let baseValue = 300;
        let luk = $gameParty.leader().luk;
        luk = Math.max(0, Math.min(600, luk));
        let adjustedValue = baseValue + (luk / 600) * 700;
        if (subBullet) adjustedValue *= 0.5; 
        if (Math.randomInt(1001) > adjustedValue) return;

        let seNames = "Wind7";
        let randomPitch = Math.randomInt(40) + 81;
        let se = { name: seNames, volume: 60, pitch: randomPitch, pan: 0 };
        AudioManager.playSe(se);

        let id = this.index;
        let weaponScale = $gameParty.leader().pdr;
        let time = 180;
        if ($gameParty.leader().hasSkill(41)) {
            time += 90;
        }

        var bullet = QJ.MPMZ.Shoot({
            groupName: ['playerBullet'],
            collisionBox: ['C', 20],
            img: "weapon/weaponBullet80",
            moveType: ['S', 9],
            position: [['B', id], ['B', id]],
            initialRotation: ['S', Math.randomInt(360)],
            imgRotation: ['R', 36, true],
            scale: weaponScale,
			afterImage:['#43db22','0|1~10/0',10,'0|10~10/0'],
            //trailEffect: TrailEffect,
            existData: [
                { t: ['Time', time] },
                { t: ['NP'], rb: [1, false, true] },
                {
                    t: ['G', ['"enemy"', '"object"']],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [
                        weaponDamage,
                        {
                            noHitEffect: true,
                            noDurLoss: true,
                            specifyAddedStatus: true,
                            addedStatusType: 0
                        }
                    ]]
                }
            ]
        });

        // 追踪效果
        if ($gameParty.leader().hasSkill(41)) {
            bullet.addMoveData("F", [0, 4, QJ.MPMZ.tl.ex_projectileTrackingEffect]);
        }
        return true;
    }

    // 旋风斩投掷后（蓄力后或投掷后）
    if (type === "senpuuGiriHold" || type === "senpuuGiriThrow") {
        let baseValue = 300;
        let luk = $gameParty.leader().luk;
        luk = Math.max(0, Math.min(600, luk));
        let adjustedValue = baseValue + (luk / 600) * 700;
        if (Math.randomInt(1001) > adjustedValue) return;

	    // 发射弹幕消耗耐久度
        if ($gameParty.leader().equips()[0]) {
	        $gameParty.leader().equips()[0].durability -= 3;
        }

        let seNames = "Wind7";
        let randomPitch = Math.randomInt(40) + 81;
        let se = { name: seNames, volume: 60, pitch: randomPitch, pan: 0 };
        AudioManager.playSe(se);

        let posX = this.inheritX();
        let posY = this.inheritY();
        let weaponScale = $gameParty.leader().pdr;
        let time = 180;
        if ($gameParty.leader().hasSkill(41)) {
            time += 90;
        }

        var bullet = QJ.MPMZ.Shoot({
            groupName: ['playerBullet'],
            collisionBox: ['C', 20],
            img: "weapon/weaponBullet80",
            moveType: ['S', 9],
            position: [['S', posX], ['S', posY]],
            initialRotation: ['S', Math.randomInt(360)],
            imgRotation: ['R', 36, true],
            scale: weaponScale,
			afterImage:['#43db22','0|1~10/0',10,'0|10~10/0'],
            //trailEffect: TrailEffect,
            existData: [
                { t: ['Time', time] },
                { t: ['NP'], rb: [1, false, true] },
                {
                    t: ['G', ['"enemy"', '"object"']],
                    a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [
                        weaponDamage,
                        {
                            noHitEffect: true,
                            noDurLoss: true,
                            specifyAddedStatus: true,
                            addedStatusType: 0
                        }
                    ]]
                }
            ]
        });

        // 追踪效果
        if ($gameParty.leader().hasSkill(41)) {
            bullet.addMoveData("F", [0, 4, QJ.MPMZ.tl.ex_projectileTrackingEffect]);
        }
        return true;
    }
};


//香蕉大剑：香蕉榴弹炮
QJ.MPMZ.tl.ex_activateBananaGrenade = function(type) {
	
  if(!type) return;	
  if (type === "senpuuGiri" && Math.random() > 0.5) {	
  
     if ( this.data.img.includes("alt") ) return;  
     if ($gameParty.leader().equips()[0]) {
		 $gameParty.leader().equips()[0].durability -= 300;
	 }
     var seNames = "Explosion1" ;
     var se = { name: seNames, volume: 80, pitch: 150, pan: 0 };
     AudioManager.playSe(se);  
	 this.changeAttribute("img","weapon/weapon60_alt");
	 QJ.MPMZ.deleteProjectile('senpuuGiriTrail');
	 
     let posX = this.inheritX();
     let posY = this.inheritY();
     let angle = this.inheritRotation();	 
     var weaponScale = this.scaleX;
     QJ.MPMZ.Shoot({
		groupName:['playerBullet','bananaGrenade'],
        img:"weapon/weaponTrail60_alt",
        position:[['S',posX],['S',posY]],
        initialRotation:['M'],
		imgRotation:['F',180],
        scale:weaponScale,
        anchor:[0.5,0.5],
        existData:[
           // {t:['R',[255]],a:['F',QJ.MPMZ.tl.ex_senpuuGiriHold]},	
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_bananaGrenadeExplosive]},					
        ],
		moveType:['S',7],
		moveF:[
		],
        z:"E",
		collisionBox:['R',8,64],
		judgeAccuracyMove:8,
    });	 
  }
  
};

//香蕉榴弹炮爆炸
QJ.MPMZ.tl.ex_bananaGrenadeExplosive = function() {
	
	let posX = this.inheritX(); 
    let posY = this.inheritY();
	
     var se = { name: "Explosion2", volume: 60, pitch: 100, pan: 0 };
     AudioManager.playSe(se);
	
    QJ.MPMZ.Shoot({
		groupName: ['JackBomb', 'fire'], // 火焰爆炸算火元素（fire 组）
        img:'MGC_W2_Explosion_V4_Lv1[5,10,2]',
        position:[['S',posX],['S',posY]],
		scale:[3,3],
        initialRotation:['S',0],
        imgRotation:['F'],
		collisionBox:['C',60],
		opacity:1,
        moveType:['S',0],
        blendMode:1,
        existData:[	
		{t:['Time',98]},
		{t:['P'],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[1]],p:[-1,true,true],c:['S','this.time > 16 && this.time < 24']},
		{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[1]],p:[-1,true,true],c:['S','this.time > 16 && this.time < 24']},
        ],       
    });
	
};

//臭鱼骨-恶臭
QJ.MPMZ.tl.ex_stenchWeaponEffect = function() {
	
	if ($gameMap.getGroupBulletListQJ('stenchWeapon').length > 0) return;
      QJ.MPMZ.Shoot({
        //img:"Absorb0002[5,4,4]",
        img:"pipofm-badstate10_192[5,2,5]",
		groupName: ['stenchWeapon'],
        position:[['P'],['P']],
        initialRotation:['S',0],
        imgRotation:['F'],
        scale: 1,
        opacity: 0.7,
        moveType:['D',true],
        collisionBox:['C',48],
        blendMode: 0,
        existData:[
		  {t:['S','$gameActors.actor(1).equips()[0] && $gameActors.actor(1).equips()[0].baseItemId == 13',false],d:[1,30,0.1]},
          {t:['G',['"enemy"','"NPC"']],a:[],p:[-1,true,true,QJ.MPMZ.tl.ex_enemyInFear],d:['T',15,15,true]}	
        ],
		moveJS:[
		  [60,60,`let chance = 0.06;
		          let actor = $gameParty.leader();
		          chance *= actor.stateRate(5);
				  let condition = $gameMessage.isBusy();
				  if (chance > Math.random() && !condition) {
					 QJ.MPMZ.tl.ex_playerPoison(1);
				  }
				  if (!actor.isStateAffected(60)) {
					   actor.addState(60);
				  }`]
		],
        z:"W"
    });
};

// 剑气模板。ex_swordEnergyWave 管飞行、判定、追踪、元素和消散，外观只是传给特效的一个名字：
// 新武器要专属剑气，往 weaponLooks 加一行，再在 src/sword-wave.js 的 LOOKS 里加一套外观；要新元素外观同理，再加进 elementLooks。
// 外观的优先级：元素组合 > 元素 > 武器专属 > 默认。元素按 elementLooks 的顺序取第一个，其余生效的元素只挂元素反应，用粒子表现。
// scale 只影响画面。素材朝上，和旧贴图一样：月牙判定跟着 rotationImg 转，不能像别的弹幕那样转 -90 度。
// PixelFX 起不来时退回旧贴图，元素反应照常。
// 战斗修正跟着外观走，退回旧贴图时一样生效。
QJ.MPMZ.tl.ex_swordEnergyFx = {
    look: {seed: 13},
    scale: 1.44,
    weaponLooks: {36: 'jade'},   // 武器 id → 专属外观
    defaultLook: 'steel',
    elementLooks: ['fire', 'ice', 'poison', 'water', 'thunder'],
    comboLooks: {venomIce: ['ice', 'poison']},  // 同时拥有这些元素时用的外观
    pierce: 4,                   // 默认穿透次数
    // 外观 → 穿透次数(0 = 碰到第一个目标就碎)、伤害系数。紫色的冰剑气也是冰剑气
    traits: {ice: {pierce: 0, damageRate: 1.5}, venomIce: {pierce: 0, damageRate: 1.5}},
    wear: 20,                    // 每发一道剑气磨损的武器耐久
    crown: 59,                   // 月牙顶端离子弹中心多远（素材像素，乘 scale 才是画面上的）
    waterCheck: 3                // 带雷的剑气每几帧看一次月牙顶端是不是地图水面
};
// 剑气外发光(Shiroin_GpuLighting,挂在剑气子弹上):颜色取 src/sword-wave.js 各外观色板的第六阶(特效里“光”那一阶)。
// 火、雷的剑气亮、照得远,带闪烁;其余只有微弱的光芒。碎裂时光转给碎裂子弹,30 帧散掉。
// 子弹坐标在月牙弧心一侧,月牙本体在它前方(顶端 crown 59 素材像素):光心沿飞行方向前移 forward 素材像素,落在月牙中段
QJ.MPMZ.tl.ex_swordEnergyFx.glow = {
    strong: ['fire', 'thunder'],
    colors: {steel: '#a8c4d8', jade: '#58d8a8', fire: '#ff8c2a', ice: '#7fdcf0', poison: '#a868e8',
             water: '#86d3f5', thunder: '#ffe650', venomIce: '#a868e8'},
    strongLight: {radius: 170, gain: 1.2, core: 0, flicker: true},
    faintLight: {radius: 100, gain: 0.35, core: 0, flicker: false},
    vanish: 30,
    forward: 42                  // 素材像素,乘 scale 才是画面上的(插件再乘子弹自己的缩放);光照比子弹移动早一帧算,多给一点让光心落在月牙厚度中间
};
QJ.MPMZ.tl.ex_swordEnergyFx.glowOf = function(look) {
    const glow = this.glow, color = glow.colors[look] ?? glow.colors[this.defaultLook];
    return {...(glow.strong.includes(look) ? glow.strongLight : glow.faintLight), color, forward: Math.round(glow.forward * this.scale)};
};
// 当前该用的外观：active 为玩家生效的元素(冰火同时拥有时已互相抵消)
QJ.MPMZ.tl.ex_swordEnergyFx.lookOf = function(active = QJ.MPMZ.tl.ex_elementMist.activeElements()) {
    const combo = Object.keys(this.comboLooks).find(look => this.comboLooks[look].every(key => active.includes(key)));
    if (combo) return combo;
    const element = this.elementLooks.find(key => active.includes(key));
    if (element) return element;
    const weapon = $gameParty.leader().equips()[0];
    return this.weaponLooks[weapon?.baseItemId ?? weapon?.id] ?? this.defaultLook;
};
// 这个外观已经画出来的元素，它们不用再喷粒子
QJ.MPMZ.tl.ex_swordEnergyFx.bakedOf = function(look) {
    return this.comboLooks[look] ?? [look];
};
QJ.MPMZ.tl.ex_swordEnergyFx.prewarm = function(look) {
    try {
        globalThis.ShiroinPixelFX?.prewarm?.('sword-wave', {...this.look, look});
        globalThis.ShiroinPixelFX?.prewarm?.('sword-wave-end', {...this.look, look});
    } catch (error) {
        console.warn('[剑气] Sword wave 预录失败', error);
    }
};

// 剑气是脱手攻击，命中时不碰武器(noDurLoss)，只在击发时磨损一次。磨损率和武器节制照常生效，和近战、弓一样
QJ.MPMZ.tl.ex_swordEnergyFx.wearWeapon = function() {
    const actor = $gameParty.leader(), weapon = actor.equips()[0];
    if (!weapon || weapon.unbreakable || !weapon.durability) return;
    let wear = this.wear * actor.tcr;
    if (actor.hasSkill(30)) wear *= Math.max(0, (100 - actor.skillMasteryLevel(30)) / 100);
    weapon.durability -= Math.floor(wear);
    if (weapon.durability > 0) return;
    const bullet = $gameMap._mapBulletsQJ[$gameMap.getGroupBulletListQJ('playerWeaponImg')[0]];
    if (bullet) bullet._broken = true;
};

// 水剑气浇灭碰到的篝火和火把。水元素没有元素分组，只靠水迹的话要正好落在判定里才灭，所以让剑气自己去碰。
// 不加 water 组：那个组是“一摊水”的意思，加了以后挥刀就浇灭玩家身上的炎上，还会变成能导电的水面
QJ.MPMZ.tl.ex_swordEnergyQuench = function(args) {
    const target = args?.bulletTarget;
    if (!target || QJ.MPMZ.tl.ex_elementMist.isSpent(this, 'water')) return;
    const react = target.data.torchEventId !== undefined ? QJ.MPMZ.tl.ex_torchReact : QJ.MPMZ.tl.ex_bonfireReact;
    react.call(target, 'water', {bulletTarget: {data: {groupName: ['water']}}});
};

// 带雷的剑气碰到水就沿水放电，和雷雾碰水是同一个反应，但剑气不会因此消失。
// 水球、水迹走 B 判定，碰到几滩放几次，同一片水的去重在 ex_conductWaterBullets 里。
// 地图水面不能用 R 判定（会消耗子弹），改成隔几帧查一次月牙顶端的格子。放射闪电要从水面上起步，所以起点放在月牙顶端，
// 不放在子弹中心。飞过一大片水面时按雷的检定冷却，沿途隔一段放一次，不是每帧都放。
QJ.MPMZ.tl.ex_swordEnergyConduct = function(extra, args) {
    const tl = QJ.MPMZ.tl, mist = tl.ex_elementMist, fx = tl.ex_swordEnergyFx;
    if (this.deadOver || mist.isSpent(this, 'thunder')) return;
    if (args?.bulletTarget) {
        // 比剑气年轻的水是它自己一路留下的：水+雷的剑气要是电自己的水迹，刚出手就会电到玩家
        if (args.bulletTarget.time < this.time) return;
        tl.ex_conductiveEffectOnWater.call(this, {damage: extra.damage}, args);
        return;
    }
    const rad = this.rotationMove * Math.PI / 180, reach = fx.crown * fx.scale * this.scaleX;
    const x = this.x + Math.sin(rad) * reach, y = this.y - Math.cos(rad) * reach;
    const region = $gameMap.regionId(Math.floor(x / $gameMap.tileWidth()), Math.floor(y / $gameMap.tileHeight()));
    if (!tl.ex_waterRegionIds.includes(region)) return;
    if (!mist.claimCheck(`${this.index}:thunder:region`, mist.elements.thunder.checkCooldown)) return;
    tl.ex_lightningStrikeAt(x, y, 0, {damage: extra.damage});
};

// 毒剑气碰到火就引爆：和毒雾遇火是同一场爆炸，附近的毒雾一起炸。爆炸取代碎裂动画，所以撤掉 deadF，剑气立即消失
QJ.MPMZ.tl.ex_swordEnergyIgnite = function() {
    this.data.deadF = [];
    QJ.MPMZ.tl.ex_elementMist.ignite(this, 'poison');
};

// 剑气消散：撞墙、穿透次数用完或飞到头时接上碎裂的动画。这颗子弹没有判定，接过剑气此刻的速度继续往前冲再慢慢停下，
// 所以是飞行中碎掉，不是停在原地碎掉
QJ.MPMZ.tl.ex_swordEnergyVanish = function() {
    const fx = QJ.MPMZ.tl.ex_swordEnergyFx, pixelFx = globalThis.ShiroinPixelFX;
    if (!pixelFx?.shoot) return;
    // QJ 的运动数据：直线飞行在 moveType[2]，追踪时在 moveType[5]
    const moveType = this.data.moveType, speed = moveType[2]?.speed ?? moveType[5]?.speed ?? 10;
    const options = this.data.extra?.pixelFX?.options;
    try {
        const end = pixelFx.shoot('sword-wave-end', {
            ...fx.look, look: options?.look, scale: fx.scale, flip: !!options?.flip, rotate: true, removeOnEnd: true, stream: true
        }, {
            position: [["S", this.inheritX()], ["S", this.inheritY()]],
            initialRotation: ["S", this.rotationMove],
            imgRotation: ["F"],
            scale: this.scaleX,
            moveType: ["S", `0|${speed}~9/${speed * 0.45}~9/0~999|0`],
            existData: [{ t: ["Time", 40], d: [0, 0] }]
        });
        // 剑气本体这一帧就消失(d:[0,0]),光同一帧转给碎裂子弹,随碎裂散掉
        const lighting = globalThis.ShiroinGpuLighting;
        if (end && lighting?.setBulletGlow?.(end, fx.glowOf(options?.look))) lighting.fadeBulletGlow(end, fx.glow.vanish);
    } catch (error) {
        console.warn('[剑气] Sword wave end 启动失败', error);
    }
};

// 剑气模板：在 (posX, posY) 朝 rotation 放一道剑气。
// 参数：{posX, posY, rotation, rate(大小), randomAngle(旧贴图残影要用), damage, look(外观名，缺省按 lookOf), extraAttack(燕返等额外攻击打出的，元素几率打折)}
QJ.MPMZ.tl.ex_swordEnergyWave = function (extra = {}) {
    const {posX, posY, rotation, rate, randomAngle, damage: weaponDamage} = extra;

    const scaleExpression = `0|0~10/${rate}~999|${rate}`;
    const projectileScale = [scaleExpression, scaleExpression];

    // 飞行速度跟随攻速：+1% 攻速 = +1% 速度。负攻速线性放缓，最多减速 50%，再慢就不好看了
    const speedRate = Math.max(0.5, 1 + ($gameParty.leader().cnt || 0));

    const fx = QJ.MPMZ.tl.ex_swordEnergyFx, pixelFx = globalThis.ShiroinPixelFX;
    const look = extra.look ?? fx.lookOf();
    const {pierce = fx.pierce, damageRate = 1} = fx.traits[look] ?? {};

    // QJ 会就地改写传入的数组，所以用函数每次新建
    const wave = () => ({
        // Sharp:锐器伤害,判定碰到的草丛会被砍断(Shiroin_TallGrass)
        groupName: ["playerBullet", "Sharp"],
        position: [
            ["S", posX],
            ["S", posY]
        ],
        initialRotation: rotation.slice(),
        imgRotation: ["F"],
        scale: projectileScale.slice(),
        moveType: ["S", `0|0~10/${10 * speedRate}~360/${16 * speedRate}~999|${16 * speedRate}`],
        trackingSpeed: 10 * speedRate,
        extraAttack: !!extra.extraAttack,
        collisionBox: ["M", 82, 76, -150, 120, 0.5, 0.42],
        // 月牙判定只有几像素宽，高攻速下每帧跨度会超过敌人判定，所以按 6 像素补判定。默认攻速不到 12 像素/帧，不会触发
        reuseCollisionBody: true,
        judgeAccuracyMove: 6,
        anchor: [0.5, 0.65],
        existData: [
            { t: ["R", [255]] },
            { t: ["Time", 120] },
            {
                t: ["G", ['"enemy"', '"object"']],
                a: [
                    "F",
                    QJ.MPMZ.tl.ex_toEnemyAttack,
                    [Math.round(weaponDamage * damageRate), {noDurLoss: true}]
                ],
                p: [pierce, false, true]
            }
        ]
    });

    fx.prewarm(look);
    let swordEnergy = null;
    if (pixelFx?.shoot) {
        try {
            swordEnergy = pixelFx.shoot('sword-wave', {
                ...fx.look, look, scale: fx.scale, flip: Math.randomInt(2) === 0, hold: true, rotate: true, stream: true
            }, {
                ...wave(),
                // 淡出会和消散动画叠在一起，所以这里立刻消失，由消散接上
                existData: wave().existData.map(data => ({...data, d: [0, 0]})),
                deadF: [[QJ.MPMZ.tl.ex_swordEnergyVanish, []]]
            });
        } catch (error) {
            console.warn('[剑气] Sword wave 启动失败', error);
        }
    }
    const pixelWave = !!swordEnergy;
    if (!swordEnergy) {
        swordEnergy = QJ.MPMZ.Shoot({
            ...wave(),
            img: "swordEnergyAttack",
            opacity: 0.75,
            moveF: [
                [
                    1,
                    1,
                    QJ.MPMZ.tl.ex_swordEnergyAttack,
                    [rate, randomAngle, { trailEffect: true }]
                ]
            ]
        });
    }
    if (!swordEnergy) return;
    globalThis.ShiroinGpuLighting?.setBulletGlow?.(swordEnergy, fx.glowOf(look));
    fx.wearWeapon();
    // 同时带火时这两条都不挂：水会灭掉它自己要点的火；毒会被同一刀留下的火雾当场引爆，每一刀都炸在玩家脸上
    const active = QJ.MPMZ.tl.ex_elementMist.activeElements();
    // 毒排在前面：带毒的剑气碰到火一律爆炸，不先把火浇灭
    if (!active.includes('fire')) {
        if (active.includes('poison')) {
            swordEnergy.addExistData({t: ['B', 'fire'], a: ['F', QJ.MPMZ.tl.ex_swordEnergyIgnite, []], p: [0, false, true], d: [0, 0]});
        }
        if (active.includes('water')) {
            swordEnergy.addExistData({t: ['B', ['bonfire', 'torch']], a: ['F', QJ.MPMZ.tl.ex_swordEnergyQuench, []], p: [-1, false, true]});
        }
    }
    // 雷按元素算，不看外观：水+雷虽然显示水剑气，碰到水一样放电
    if (active.includes('thunder')) {
        const conduct = QJ.MPMZ.tl.ex_swordEnergyConduct, contact = [{damage: weaponDamage}];
        swordEnergy.addExistData({t: ['B', 'water'], a: ['F', conduct, contact], p: [-1, false, true]});
        swordEnergy.addMoveData('F', [fx.waterCheck, 0, conduct, contact, fx.waterCheck - 1]);
    }
    // 元素：分组、元素量和逐敌异常检定走箭矢入口，每个敌人检定一次。外观已画在特效里的元素不喷粒子
    QJ.MPMZ.tl.ex_elementArrow.attachAll([swordEnergy], weaponDamage, pixelWave ? fx.bakedOf(look) : null);
    // QJ 对负穿透(无限穿透)的碰撞也执行 deadF：元素检定和灭火每碰到一个目标，都会平白放一次消散，子弹却还在飞。
    // 换成用不完的正数穿透，碰撞照常，只有剑气真正消失才放。不用 Infinity：子弹进存档，JSON 会把它写成 null
    for (const detail of swordEnergy.data.existData) {
        if (detail.p?.[0] < 0) detail.p[0] = 1e9;
    }

    // 为剑气添加追踪效果。和其他弹幕一样第 1 帧起每 5 帧检测一次，高攻速下剑气飞得快，检测间隔跟着速度缩短(最快每帧一次)
    if ($gameParty.leader().hasSkill(41)) {
        swordEnergy.addMoveData(
            "F",
            [0, Math.max(0, Math.round(5 / Math.max(1, speedRate)) - 1), QJ.MPMZ.tl.ex_projectileTrackingEffect]
        );
    }

    const pitch = 80 + Math.randomInt(40);

    AudioManager.playSe({
        name: "剣で斬る2",
        volume: 70,
        pitch,
        pan: 0
    });
};

// 远程剑气斩击
QJ.MPMZ.tl.ex_swordEnergyAttack = function (rate = 0.75, randomAngle, extra = {}) {

    const posX = this.inheritX();
    const posY = this.inheritY();

    // 残影效果(只有退回旧贴图时用，PixelFX 的拖尾烘在特效里)
    if (extra.trailEffect) {
        QJ.MPMZ.Shoot({
            img: "swordEnergyAttack",
            position: [
                ["S", posX],
                ["S", posY]
            ],
            initialRotation: this.inheritRotation(),
            imgRotation: ["F"],
            scale: this.scaleX,
            moveType: ["S", 0],
            opacity: "0|0.5~10/0",
            anchor: [0.5, 0.65],
            existData: [
                { t: ["Time", 9] }
            ]
        });

        return;
    }

    let rotation = ["PD"];

    switch (randomAngle) {
        // 朝鼠标或触摸方向发射
        case 1:
            rotation = Utils.isMobileDevice()
                ? ["S", "Input._pressAngle['ok'] || 0"]
                : ["M"];
            break;

        // 随机方向发射
        case 2:
            rotation = ["S", Math.randomInt(360)];
            break;
    }

    QJ.MPMZ.tl.ex_swordEnergyWave({
        posX, posY, rotation, rate, randomAngle,
        extraAttack: extra.extraAttack,
        damage: 10 + Math.round(rate * chahuiUtil.getVarianceDamage(1) * 0.6)
    });
};

// 色拉的笔：为普通攻击留下的刀光创建持续伤害判定
QJ.MPMZ.tl.lingeringSwordWaveCollision = function () {
    if (!this || !this.data) return;

    const posX = this.inheritX();
    const posY = this.inheritY();
    const sourceBox = this.data.collisionBox || ["R", 8, 64];
    const trailData = this.data.trailEffect && this.data.trailEffect[0];
    // 移动端关闭了刀光渲染时，不生成玩家看不见的残留伤害区。
    if (!trailData) return;

    // 普通攻击使用锚点 [0.5, 1] 的纵向矩形作为刀身判定，
    // 矩形高度就是刀光从挥砍中心向外延伸的半径。
    let radius = 64 * Math.abs(this.scaleY || 1);
    if (sourceBox[0] === "R") {
        radius = Math.abs(sourceBox[2] * (this.scaleY || 1));
    } else if (sourceBox[0] === "C") {
        radius = Math.abs(sourceBox[1]) *
            (Math.abs(this.scaleX || 1) + Math.abs(this.scaleY || 1)) / 2;
    }

    const coreRemData = (this.dataRem || []).filter(point => point && point.ic);
    const firstRotation = coreRemData.length > 0
        ? coreRemData[0].ir
        : this.inheritImgRotation();

    // imgRotation 为 ['R', angle, true]。保留未归约角度后，可以直接由
    // 每帧旋转量和普通攻击总帧数还原整道刀光覆盖的扇形。
    let rotationStep = 0;
    if (this.data.imgRotation && this.data.imgRotation[0] === "R") {
        const rotationFrame = this.data.imgRotation[1];
        rotationStep = rotationFrame && rotationFrame.getOnly
            ? rotationFrame.getOnly()
            : Number(rotationFrame) || 0;
    }

    const timeData = this.data.existData.find(detail =>
        detail && detail.t && detail.t[0] === "Time"
    );
    const attackTime = timeData ? Number(timeData.t[1]) || 1 : 1;
    let sweepRotation = rotationStep * attackTime;

    // S 型碰撞体使用屏幕坐标系中的数学角度；刀身 0 度朝上，需减 90 度。
    let startRotation = firstRotation - 90;
    if (sweepRotation < 0) {
        startRotation += sweepRotation;
        sweepRotation = Math.abs(sweepRotation);
    }
    sweepRotation = Math.min(180, Math.max(1, sweepRotation));

    const totalTrailLife = trailData
        ? (Number(trailData.existTime) || 0) + (Number(trailData.disappearTime) || 0)
        : 216;
    const remainLife = Math.max(1, totalTrailLife - this.time);
    const segments = Math.max(6, Math.ceil(sweepRotation / 10));
    const weaponDamage = Math.floor(chahuiUtil.getVarianceDamage(1));

    return QJ.MPMZ.Shoot({
        img: "null1",
        groupName: ["lingeringSwordWaveCollision"],
        position: [["S", posX], ["S", posY]],
        initialRotation: ["S", 0],
        imgRotation: ["S", 0],
        scale: 1,
        opacity: 0,
        anchor: [0.5, 0.5],
        moveType: ["S", 0],
        collisionBox: [
            "S",
            radius,
            startRotation,
            sweepRotation,
            0.5,
            0.5,
            segments
        ],
        existData: [
            { t: ["Time", remainLife] },
            {
                t: ["G", ['"enemy"', '"object"']],
                a: [
                    "F",
                    QJ.MPMZ.tl.ex_toEnemyAttack,
                    [
                        weaponDamage,
                        {
                            extraAttack: true,
                            weaponAttack: true,
                            noDurLoss: true,
                            noHitEffect: true
                        }
                    ]
                ],
                p: [-1, false, true],
                c: ["T", 0, 20, true]
            }
        ],
        z: "E"
    });
};

// 色拉的笔：不规则刀光轨迹的采样与复合碰撞。
// 每段四边形拆成最多两个凸三角形，交给 QJ 的 type==2 SAT 复合体统一判定。
QJ.MPMZ.tl.lingeringTrailCollisionConfig = {
    moveThreshold: 12,
    sampleDistance: 8,
    sampleRotation: 15,
    spinMaxSamples: 12,
    senpoTachiMaxSamples: 32,
    innerRadiusRate: 0.45,
    outerRadiusRate: 1.0,
    edgePadding: 1
};

QJ.MPMZ.tl.lingeringTrailLife = function (source, fallback = 220) {
    const trailData = source?.data?.trailEffect?.[0];
    if (!trailData) return Math.max(1, fallback);
    return Math.max(
        1,
        (Number(trailData.existTime) || 0) +
        (Number(trailData.disappearTime) || 0)
    );
};

QJ.MPMZ.tl.lingeringTrailRadius = function (source) {
    const sourceBox = source?.data?.collisionBox || ["R", 8, 64];
    if (sourceBox[0] === "R") return Math.abs(Number(sourceBox[2]) || 64);
    if (sourceBox[0] === "C") return Math.abs(Number(sourceBox[1]) || 64);
    return 64;
};

QJ.MPMZ.tl.sampleLingeringTrailPoints = function (points, maxSamples) {
    const config = QJ.MPMZ.tl.lingeringTrailCollisionConfig;
    const valid = (points || []).filter(point =>
        point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
        Number.isFinite(point.ir)
    );
    if (valid.length <= 2) return valid;

    const sampled = [valid[0]];
    let previous = valid[0];
    for (let i = 1; i < valid.length - 1; i++) {
        const point = valid[i];
        const centerDistance = Math.hypot(point.x - previous.x, point.y - previous.y);
        const rotationDistance = Math.abs(point.ir - previous.ir);
        const anchorDistance = Math.abs((point.ay || 0) - (previous.ay || 0)) * 64;
        if (centerDistance >= config.sampleDistance ||
            rotationDistance >= config.sampleRotation ||
            anchorDistance >= 4) {
            sampled.push(point);
            previous = point;
        }
    }
    sampled.push(valid[valid.length - 1]);

    const limit = Math.max(2, Math.floor(maxSamples || sampled.length));
    if (sampled.length <= limit) return sampled;
    const reduced = [];
    for (let i = 0; i < limit; i++) {
        reduced.push(sampled[Math.round(i * (sampled.length - 1) / (limit - 1))]);
    }
    return reduced;
};

QJ.MPMZ.tl.makeLingeringTrailPolygons = function (source, points, originX, originY, maxSamples) {
    const config = QJ.MPMZ.tl.lingeringTrailCollisionConfig;
    const baseRadius = QJ.MPMZ.tl.lingeringTrailRadius(source);
    const sampled = QJ.MPMZ.tl.sampleLingeringTrailPoints(points, maxSamples);
    const sections = sampled.map(point => {
        const rotation = point.ir * Math.PI / 180;
        const scaleY = Math.abs(Number(point.sy) || 1);
        const anchorY = Math.max(0, Number(point.ay) || 0);
        const fullLength = baseRadius * scaleY * anchorY;
        const innerLength = fullLength * config.innerRadiusRate;
        const outerLength = fullLength * config.outerRadiusRate + config.edgePadding;
        const centerX = point.x - originX;
        const centerY = point.y - originY;
        const inner = [
            centerX + Math.sin(rotation) * innerLength,
            centerY - Math.cos(rotation) * innerLength
        ];
        const outer = [
            centerX + Math.sin(rotation) * outerLength,
            centerY - Math.cos(rotation) * outerLength
        ];
        return { inner, outer };
    });

    const polygons = [];
    const pushTriangle = function (a, b, c) {
        const twiceArea = (b[0] - a[0]) * (c[1] - a[1]) -
            (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(twiceArea) < 0.5) return;
        polygons.push(twiceArea > 0 ? [a, b, c] : [a, c, b]);
    };
    for (let i = 1; i < sections.length; i++) {
        const previous = sections[i - 1];
        const current = sections[i];
        pushTriangle(previous.inner, previous.outer, current.outer);
        pushTriangle(previous.inner, current.outer, current.inner);
    }
    return polygons;
};

QJ.MPMZ.tl.spawnLingeringTrailCollision = function (source, options = {}) {
    if (!source || !source.data) return null;
    const points = options.points || source.dataRem || [];
    if (points.length < 2) return null;

    const originX = Number(options.originX ?? points[0].x);
    const originY = Number(options.originY ?? points[0].y);
    const tileSize = Number(QJ.tileSize) || 48;
    // dataRem 保存地图绝对像素；Shoot 的 S 坐标是屏幕像素，内部还会加地图偏移。
    const screenOriginX = originX - $gameMap.displayX() * tileSize;
    const screenOriginY = originY - $gameMap.displayY() * tileSize;
    const life = Math.max(1, Math.floor(Number(options.life) || 220));
    const maxSamples = Number(options.maxSamples) || 12;
    const polygons = QJ.MPMZ.tl.makeLingeringTrailPolygons(
        source, points, originX, originY, maxSamples
    );
    if (polygons.length === 0) return null;

    const weaponDamage = Math.floor(
        Number(options.damage ?? source._lingeringSwordWaveDamage) ||
        chahuiUtil.getVarianceDamage(1)
    );
    const collision = QJ.MPMZ.Shoot({
        img: "null1",
        groupName: ["lingeringSwordWaveCollision", options.groupName || "lingeringTrailCollision"],
        position: [["S", screenOriginX], ["S", screenOriginY]],
        initialRotation: ["S", 0],
        imgRotation: ["S", 0],
        scale: 1,
        opacity: 0,
        anchor: [0.5, 0.5],
        moveType: ["S", 0],
        collisionBox: ["C", 1],
        existData: [
            { t: ["Time", life] },
            {
                t: ["G", ['"enemy"', '"object"']],
                a: ["F", QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, {
                    extraAttack: true,
                    weaponAttack: true,
                    noDurLoss: true,
                    noHitEffect: true
                }]],
                p: [-1, false, true],
                // QJBody 在 Shoot 返回后才替换完成，首次检测延到下一帧。
                c: ["T", 1, 20, true]
            }
        ],
        z: "E"
    });
    if (!collision) return null;
    const body = QJ.SAT.makePolygonCompound(originX, originY, polygons);
    if (body) {
        collision.QJBody = body;
        collision._qjKeepCustomCollisionBody = true;
    }
    return collision;
};

// 旋风斩每完成一圈时调用。原地或低位移使用廉价圆形；移动时才固化该圈轨迹。
QJ.MPMZ.tl.lingeringSenpuuGiriCollision = function () {
    if (!this || !this.data) return;
    if (!this.data.trailEffect || this.data.trailEffect.length === 0) return;
    const config = QJ.MPMZ.tl.lingeringTrailCollisionConfig;
    const allPoints = this.dataRem || [];
    const startIndex = Math.max(0, Number(this._lingeringTurnRemIndex) || 0);
    const points = allPoints.slice(startIndex);
    this._lingeringTurnRemIndex = Math.max(0, allPoints.length - 1);
    if (points.length < 2) return;

    const radius = QJ.MPMZ.tl.lingeringTrailRadius(this) * Math.abs(this.scaleY || 1);
    let pathLength = 0;
    for (let i = 1; i < points.length; i++) {
        pathLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    const life = QJ.MPMZ.tl.lingeringTrailLife(this);

    if (pathLength > config.moveThreshold) {
        return QJ.MPMZ.tl.spawnLingeringTrailCollision(this, {
            points,
            life,
            maxSamples: config.spinMaxSamples,
            groupName: "lingeringSenpuuGiriCollision"
        });
    }

    const centerX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
    const centerY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    const tileSize = Number(QJ.tileSize) || 48;
    const screenCenterX = centerX - $gameMap.displayX() * tileSize;
    const screenCenterY = centerY - $gameMap.displayY() * tileSize;
    let centerDeviation = 0;
    for (const point of points) {
        centerDeviation = Math.max(centerDeviation, Math.hypot(point.x - centerX, point.y - centerY));
    }
    const weaponDamage = Math.floor(
        Number(this._lingeringSwordWaveDamage) || chahuiUtil.getVarianceDamage(1)
    );
    return QJ.MPMZ.Shoot({
        img: "null1",
        groupName: ["lingeringSwordWaveCollision", "lingeringSenpuuGiriCollision"],
        position: [["S", screenCenterX], ["S", screenCenterY]],
        initialRotation: ["S", 0],
        imgRotation: ["S", 0],
        scale: 1,
        opacity: 0,
        anchor: [0.5, 0.5],
        moveType: ["S", 0],
        collisionBox: ["C", radius + centerDeviation + config.edgePadding],
        existData: [
            { t: ["Time", life] },
            {
                t: ["G", ['"enemy"', '"object"']],
                a: ["F", QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, {
                    extraAttack: true,
                    weaponAttack: true,
                    noDurLoss: true,
                    noHitEffect: true
                }]],
                p: [-1, false, true],
                c: ["T", 0, 20, true]
            }
        ],
        z: "E"
    });
};

// 闪步太刀持续读取源刀身留下的 remData，并在挥舞过程中实时扩展复合碰撞。
QJ.MPMZ.tl.updateSenpoTachiLingeringCollision = function () {
    const state = this?._senpoTachiLingeringState;
    if (!state || state.complete) return;
    const source = $gameMap.bulletQJ(state.sourceIndex);
    if (source && source.data && source.dataRem) {
        state.points = source.dataRem.slice();
        state.collisionBox = source.data.collisionBox || state.collisionBox;
    }
    if (state.points.length < 2) {
        if (!source || source.dead || !source.data) state.complete = true;
        return;
    }

    const geometrySource = source && source.data
        ? source
        : { data: { collisionBox: state.collisionBox } };

    const polygons = QJ.MPMZ.tl.makeLingeringTrailPolygons(
        geometrySource,
        state.points,
        this.x,
        this.y,
        state.maxSamples
    );
    const body = QJ.SAT.makePolygonCompound(this.x, this.y, polygons);
    if (body) this.QJBody = body;
    if (!source || source.dead || !source.data) state.complete = true;
};

QJ.MPMZ.tl.startSenpoTachiLingeringCollision = function (source) {
    if (!source || !source.data) return null;
    const config = QJ.MPMZ.tl.lingeringTrailCollisionConfig;
    const trailLife = QJ.MPMZ.tl.lingeringTrailLife(source, 230);
    const timeData = source.data.existData.find(detail =>
        detail && detail.t && detail.t[0] === "Time"
    );
    // 管理器从挥舞开始就存在，因此把挥舞时长也计入总寿命，
    // 保证最后生成的那段可见刀光消失前仍有判定。
    const life = trailLife + (timeData ? Math.max(0, Number(timeData.t[1]) || 0) : 0);
    const damage = Math.floor(
        Number(source._lingeringSwordWaveDamage) || chahuiUtil.getVarianceDamage(1)
    );
    const collision = QJ.MPMZ.Shoot({
        img: "null1",
        groupName: ["lingeringSwordWaveCollision", "lingeringSenpoTachiCollision"],
        position: [["S", source.inheritX()], ["S", source.inheritY()]],
        initialRotation: ["S", 0],
        imgRotation: ["S", 0],
        scale: 1,
        opacity: 0,
        anchor: [0.5, 0.5],
        moveType: ["S", 0],
        collisionBox: ["C", 1],
        existData: [
            { t: ["Time", life] },
            {
                t: ["G", ['"enemy"', '"object"']],
                a: ["F", QJ.MPMZ.tl.ex_toEnemyAttack, [damage, {
                    extraAttack: true,
                    weaponAttack: true,
                    noDurLoss: true,
                    noHitEffect: true
                }]],
                p: [-1, false, true],
                // 构造帧仍是占位 C1，下一帧复合体就绪后再开始检测。
                c: ["T", 1, 20, true]
            }
        ],
        moveF: [[0, 0, QJ.MPMZ.tl.updateSenpoTachiLingeringCollision]],
        z: "E"
    });
    if (!collision) return null;
    collision._qjKeepCustomCollisionBody = true;
    collision._senpoTachiLingeringState = {
        sourceIndex: source.index,
        collisionBox: source.data.collisionBox,
        points: source.dataRem ? source.dataRem.slice() : [],
        maxSamples: config.senpoTachiMaxSamples
    };
    QJ.MPMZ.tl.updateSenpoTachiLingeringCollision.call(collision);
    return collision;
};

// 忍者系技能-天诛触发检查
QJ.MPMZ.tl.ex_skillTenchuuCheck = function() {
	$gamePlayer.drill_EASe_stopAct();
	$gamePlayer.drill_EASe_setSimpleStateNode( ["技能动作1"] );
	QJ.MPMZ.Shoot({
		groupName:['tenchuuCheck'],
        img:"null1",
        position:[['M'],['M']],
        initialRotation:['S',0],
        scale:1,
        moveType:['S',0],
        opacity:1,
        blendMode:0,
        imgRotation:['F'],
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',60],a:['F',QJ.MPMZ.tl.ex_skillTenchuu,[{result:"fail"}]]},
			{t:['G',['"enemy"']],a:['F',QJ.MPMZ.tl.ex_skillTenchuu,[{result:"succeed"}]],c:['S','this.time > 30']},
        ],
		collisionBox:['C',24],
    });
	
    //$gameScreen._particle.particleClear('warp')
};

// 忍者系技能-天诛
QJ.MPMZ.tl.ex_skillTenchuu = function(extraData,args) {
	
	if (extraData.result && extraData.result == "fail") {
		$gameScreen._particle.particleSet(0,'warp','player','warp_hole_c');
	}
	
	
	 if (args && args.target && args.target instanceof Game_Event) {
		 
		 if (extraData.result && extraData.result == "succeed") {
			$gameScreen._particle.particleSet(0,'warp','player','warp_hole_c');
	QJ.MPMZ.Shoot({
		groupName:['tenchuuCheck'],
        img:"null1",
        moveType:['S',0],
		moveJS:[
		     [20,999,"$gameScreen._particle.particleClear('warp');$gamePlayer.drill_EFOE_playHidingVerticalFlat( 10,2, false );"]
		],
        existData:[
            {t:['Time',40],a:['F',QJ.MPMZ.tl.ex_skillTenchuuTeleportation,[args.target]]},
        ],
      });			

		 }
		 
	 }
};

// 忍者系技能-天诛瞬移
QJ.MPMZ.tl.ex_skillTenchuuTeleportation = function(target) {
	
	        if (!target) return;
            var direction = target.direction();
			var posX = target.centerRealX();
			var posY = target.centerRealY();
			
	        switch (direction) {
              case 2: // 下
              posY -= 1; 
              break;
              case 4: // 左
              posX += 1;     
              break;
              case 6: // 右
              posX -= 1;        
              break;
              case 8: // 上
              posY += 1;      
              break;
           }		
			 $gamePlayer.locate(posX, posY);	
			 $gamePlayer.startOpacity(20, 255);
			 $gameScreen._particle.particleGroupSet(0,'weapon_b6','player');
			 $gamePlayer.drill_EASA_setEnabled( true );
	
};

// 古树残骸生长效果
QJ.MPMZ.tl.ex_AncientTreeRemnantEffect = function(enemy) {
    const actor = $gameParty.leader();
    const weapon = actor?.equips()?.[0];
    if (!weapon) return;

    const durMax = Number(weapon.durMax) || 1;

    // 计算红化造成的耐久倍率；未红化时为 1
    const applications = weapon._rubedoFingerprint?.applications;
    const rubedoMultiplier = Array.isArray(applications)
        ? applications.reduce((result, application) => {
            const boost = Math.max(
                0,
                Number(application?.durabilityBoost) || 0
            );
            return result * (1 + boost / 100);
        }, 1)
        : 1;

    if (enemy) {
        const mapId = $gameMap.mapId();
        const eventId = enemy._eventId;
        const enemyMhp =
            Number($gameSelfVariables.value([mapId, eventId, "MHP"])) || 0;

        // 1%部分已经随当前最大耐久增长，只补偿敌人生命值部分
        const heal = Math.floor(
            durMax * 0.01 + enemyMhp * rubedoMultiplier
        );

        weapon.durability = Math.min(
            (Number(weapon.durability) || 0) + heal,
            114514
        );
    }

    const durability = Number(weapon.durability) || 0;
    const durRate = Math.floor(100 * durability / durMax);

    // 超出满值的部分：每 1% 加 1 点攻击力；每 100% 加 2% 攻速(cnt)和 1% 移速(eva)，攻速最多 60%、移速最多 30%
    // (超额 3000% 封顶，抵掉自带的 -10% 后攻速面板 +50%)。都写在这把武器实例上，卸下就不生效；低于 100% 时归零，顺便修复残留的加成
    const excess = Math.max(0, durRate - 100);
    const speed = Math.min(30, Math.floor(excess / 100)) / 100;
    // 移速写进 plus(加在基础值上、再乘倍率)，闪步等加速状态的倍率会把它一起放大，不会被稀释。
    // 旧存档的武器实例上留着撤销前的减速(flatXParams[6]、plusXParams[1]，更早写在 flatXParams[1])，在这里覆盖或清零
    if (!weapon.plusXParams) weapon.plusXParams = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (weapon.flatParams[2] === excess && weapon.flatXParams[6] === speed * 2 &&
        weapon.plusXParams[1] === speed && !weapon.flatXParams[1]) return;
    weapon.flatParams[2] = excess;
    weapon.flatXParams[6] = speed * 2;
    weapon.plusXParams[1] = speed;
    weapon.flatXParams[1] = 0;
    // 角色的能力值有缓存(_baseParamCache、_xparam)，刷新后才会用上新值
    actor.refresh();
};

// 普通攻击燕返
QJ.MPMZ.tl.meleeAttackTsubameGaeshi = function(initialize) {
    const actor = $gameParty.leader();
    const weapon = actor.equips()[0];
    if (!weapon) return;

    let weaponImage = `weapon/weapon${weapon.baseItemId}`;
    let weaponScale = actor.pdr;
    let weaponDamage = chahuiUtil.getVarianceDamage(1);
    let collisionBox = ['R', 8, 64];
    const noteMatch = weapon?.meta?.['hitBox'];
    if (noteMatch) collisionBox = JSON.parse(noteMatch.replace(/'/g, '"'));
    const attackOptions = {
        noHitEffect: undefined,
        noDurLoss: undefined,
        extraAttack: true,
        weaponAttack: true,
        specifyAddedStatus: undefined,
        addedStatusType: undefined,
        addedStatusChance: undefined,
        addedStatusDamage: undefined
    };

    // 胁差二刀流
    if (initialize === "wakizashi") {
        weaponImage = "weapon/weapon30";
        weaponScale = 0.75;
        weaponDamage = 16 * QJ.MPMZ.tl.ex_swordsmanshipScale(actor);   // 剑术修行
        attackOptions.specifyAddedStatus = "true";
        attackOptions.addedStatusType = 6;
        attackOptions.addedStatusChance = 2400;
        attackOptions.addedStatusDamage = 6;
        attackOptions.noHitEffect = true;
        attackOptions.noDurLoss = true;   // 装备攻击效果，不消耗主武器耐久
    }

    const level = actor.skillMasteryLevel(26);
    let angle;
    let time;
    if (level > 4) {
        angle = 25;
        time = 6;
    } else if (level > 2) {
        angle = 16.7;
        time = 9;
    } else {
        angle = 12.5;
        time = 12;
    }

    const reverseDirection = Math.random() > 0.5;
    const rotation = reverseDirection ? -135 : 135;
    const trailRotation = reverseDirection ? -90 : 90;
    const scaleXY = reverseDirection
        ? [-weaponScale, weaponScale]
        : [weaponScale, weaponScale];
    const anchor = [1, 1];
    const z = QJ.MPMZ.tl.ex_hasLightBlessing(actor) ? "MF_BR" : "MF_BG";
    if (!reverseDirection) angle = -angle;

    // 展示武器演出
    QJ.MPMZ.Shoot({
        img: weaponImage,
        groupName: ['meleeAttack', 'playerSkill'],
        position: [['P'], ['P']],
        initialRotation: ['PD', rotation],
        scale: scaleXY,
        opacity: 0.25,
        hue: 180,
        moveType: ['D', true],
        imgRotation: ['R', angle, true],
        anchor,
        existData: [
            { t: ['Time', time], d: [0, 10] }
        ],
        z,
        collisionBox: ['C', 1]
    });

    // 实际武器碰撞体判定
    const realBullet = QJ.MPMZ.Shoot({
        groupName: ['meleeAttack', 'playerSkill'],
        img: weaponImage,
        position: [['P'], ['P']],
        initialRotation: ['PD', trailRotation],
        scale: [weaponScale, weaponScale],
        moveType: ['D', true],
        opacity: 0,
        imgRotation: ['R', angle, true],
        anchor: [0.5, 0.95],
        existData: [
            { t: ['Time', time] },
            {
                t: ['G', ['"enemy"', '"object"']],
                a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [Math.floor(weaponDamage), attackOptions]],
                p: [-1, false, true]
            },
            {
                t: ['B', 'enemyBullet'],
                p: [-1, false, true, QJ.MPMZ.tl.ex_weaponParry]
            }
        ],
        collisionBox,
        judgeAccuracyRotation: 5
    });

    // 魔剑唤醒：追加挥砍也发射剑气，胁差不继承主武器效果。
    if (initialize !== "wakizashi" && (weapon.baseItemId || weapon.id) === 37 && actor.isStateAffected(96)) {
        realBullet.addMoveData("F", [Math.round(time * 2 / 3), 999, QJ.MPMZ.tl.MistilteinnWeaponAttack]);
    }

    // 斩裂剑-斩剑波：追加挥砍也发射剑气，时机和普通挥砍一样在刀光扫过三分之二时。胁差不继承主武器效果。
    if (initialize !== "wakizashi" && actor.hasSkill(44)) {
        realBullet.addMoveData("JS", [Math.round(time * 2 / 3), 999, 'QJ.MPMZ.tl.ex_swordEnergyAttack.call(this, undefined, undefined, {extraAttack: true})']);
    }

    // 元素雾（攻击附加冰结等）：额外攻击同样沿刀光弧线留下雾团，检定几率按额外攻击修正、粒子更淡。
    // 胁差是另一把武器、只指定附加出血，不继承主武器的攻击附加异常，不生成。
    if (initialize !== "wakizashi") {
        const bladeLength = (collisionBox[0] === 'R' ? collisionBox[2] : collisionBox[1]) * weaponScale;
        QJ.MPMZ.tl.ex_elementMist.swing({
            damage: weaponDamage,
            start: QJ.calculateAngleByDirectionAngle($gamePlayer.direction()) + trailRotation,
            sweep: angle * time,
            reach: bladeLength,
            time,
            extraAttack: true
        });
    }
};

//旋风斩燕返
QJ.MPMZ.tl.ex_senpuuGiriTsubameGaeshi = function(GamepadsAttack) {
	
	if(!$gameParty.leader().equips()[0]) return;
		
    var weaponImage = "weapon/weapon" + $gameParty.leader().equips()[0].baseItemId;
    var weaponScale = $gameParty.leader().pdr;
	
    var senpuuGiri = QJ.MPMZ.Shoot({
		groupName:['playerSkill','senpuuGiri'],
        img:weaponImage,
        position:[['P'],['P']],
        initialRotation:['S',-225],
        scale:[-weaponScale,weaponScale],//动态缩放
        moveType:['D',false],
		opacity:0.25,
		hue:180,
        imgRotation:['R','64|5.625~56|6.428~48|7.5~40|9~32|11.25~99999|15',true],//剑的旋转，速度是动态的
        anchor:[1.05,1.05],
        existData:[
		    {t:['S','$gameParty.leader().equips()[0]&&$gameParty.leader().equips()[0].baseItemId==4',true]},
			{t:['S','Fuku_Plugins.EventTremble.getRemainingCycles(-1) === 0',false]},	
            {t:['S','$gameMap.regionId( Math.floor($gamePlayer.centerRealX()), Math.floor($gamePlayer.centerRealY()) ) === 8',true]},				
        ],
        z:"MF_BG",
		collisionBox:['C',1],
    });
	
	QJ.MPMZ.tl.ex_senpuuGiriTrail.call(senpuuGiri);
		//读取操作模式
    if (GamepadsAttack) {
		var AnyPadReleased = "Input.drill_isPadPressed('右摇杆上')||Input.drill_isPadPressed('右摇杆下')||Input.drill_isPadPressed('右摇杆左')||Input.drill_isPadPressed('右摇杆右')";
		senpuuGiri.addExistData({t:['S',AnyPadReleased,false]});
	} else {
		senpuuGiri.addExistData({t:['S','!TouchInput.drill_isRightPressed()||!$gameParty.leader().equips()[0]',true]});
	}
	
		//柳叶剑特效
	if ($gameParty.leader().equips()[0].baseItemId === 80) {
		senpuuGiri.addMoveData("F",[10,10,QJ.MPMZ.tl.ex_willowLeafEffects,["senpuuGiri"]]);
	}
	//斩裂剑-斩剑波
	if ($gameParty.leader().hasSkill(44)) {
		senpuuGiri.addMoveData("JS",[64,99999,'QJ.MPMZ.tl.ex_swordEnergyAttack.call(this, undefined, 1)']);
		senpuuGiri.addMoveData("JS",[120,99999,'QJ.MPMZ.tl.ex_swordEnergyAttack.call(this, undefined, 1)']);
		senpuuGiri.addMoveData("JS",[168,99999,'QJ.MPMZ.tl.ex_swordEnergyAttack.call(this, undefined, 1)']);
		senpuuGiri.addMoveData("JS",[208,99999,'QJ.MPMZ.tl.ex_swordEnergyAttack.call(this, undefined, 1)']);
		senpuuGiri.addMoveData("JS",[240,24,'QJ.MPMZ.tl.ex_swordEnergyAttack.call(this, undefined, 1)']);
	}		
};

//旋风斩燕返判定
QJ.MPMZ.tl.ex_senpuuGiriTsubameGaeshiTrail = function() {
	
    var weaponImage = "weapon/weaponTrail" + $gameParty.leader().equips()[0].baseItemId;
    var weaponScale = $gameParty.leader().pdr;
	var weaponDamage = chahuiUtil.getVarianceDamage(1);

	// 安卓版刀光会报错
	let TrailEffect = [];

    if (!Utils.isMobileDevice()) {
        TrailEffect = [{
            img:['L',0.5,1,0,0.999999999,0.2,0,0,0],
            existTime:0,
			blendMode:1,
			alpha:Talpha,
            disappearTime:20,
            imgStretchMode:0,
			ifProjctileWait:true,
            hOrV:true,
        }];
    }
	
    QJ.MPMZ.Shoot({
		groupName:['playerSkill','senpuuGiriTrail'],
        img:weaponImage,
        position:[['P'],['P']],
        initialRotation:['S',-180],
        scale:weaponScale,//动态缩放
        moveType:['B',-1,0,0,0,0,0,0,0,0],
		opacity:0,
        imgRotation:['R','64|5.625~56|6.428~48|7.5~40|9~32|11.25~99999|15',true],//剑的旋转，速度是动态的
        anchor:[0.5,1],
        existData:[
			//{t:['G',['"enemy"','"object"']],a:['C',155,[weaponDamage,0,0,0]],p:[-1,true,true]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[weaponDamage,{extraAttack:true, weaponAttack:true}]],p:[-1,false,true]},
            {t:['BE',this.index]},      
            {t:['B','enemyBullet'],p:[-1,false,true,QJ.MPMZ.tl.ex_weaponParry]}			
        ],
        z:"E",
		collisionBox:['R',8,64],
        judgeAccuracyRotation:10,
        trailEffect:TrailEffect,
    });
};

// 旋风斩-回旋镖效果
QJ.MPMZ.tl.ex_senpuuGiriReturnToPlayer = function(args) {
	
    let posX = this.inheritX();
    let posY = this.inheritY();
	let angle = this.inheritRotation();
	let zz,Talpha;	
    let weaponImage = "weapon/weaponTrail" + $gameParty.leader().equips()[0].baseItemId;
    let weaponScale = this.scaleX;
	let weaponDamage = Math.round(0.5 * chahuiUtil.getVarianceDamage(3));	
    $gameMap.chahuiMapTemp.DensHandScytheCount = $gameMap.chahuiMapTemp.DensHandScytheCount || 0;
    weaponDamage +=  Math.round($gameMap.chahuiMapTemp.DensHandScytheCount * chahuiUtil.getVarianceDamage(3));
	if ($gameParty.leader().hasSkill(38)) {
		weaponDamage = Math.floor(1.5 * weaponDamage);
	}
    if (QJ.MPMZ.tl.ex_hasLightBlessing($gameParty.leader())) {
		zz = "MF_BR";
		Talpha = 0.1;
	} else {
		zz = "E";
		Talpha = 0.75;
	}
	// 刀光改由 PixelFX 画(ex_senpuuGiriThrowSmear)，不可用时用旧刀光；安卓版旧刀光会报错
	const leader = $gameParty.leader();
	const paletteImage = leader.isStateAffected(96) ? "weapon/weapon_alt37" : "weapon/weapon" + leader.equips()[0].baseItemId;
	const pixelSmear = QJ.MPMZ.tl.ex_senpuuGiriSmearReady(paletteImage);
	let TrailEffect = [];
    if (!Utils.isMobileDevice() && !pixelSmear) {
        TrailEffect = [{
            img:['L',0.5,1,0,0.999999999,0.4,0,0,0],
            existTime:0,
			blendMode:1,
			alpha:Talpha,
            disappearTime:10,
            imgStretchMode:0,
            hOrV:true
        }];
    }
    
    let senpuuGiri = QJ.MPMZ.Shoot({
		groupName:['playerBullet','SenpuuGiri','weaponMarker'],
        img:weaponImage,
        position:[['S',posX],['S',posY]],
        initialRotation:['M'],
		imgRotation:['S',angle],
        scale:weaponScale,
        imgRotation:['R',45,true],
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',600]},
			{t:['S',"!$gameParty.leader().equips()[0]",true]},
			{t:['P'],a:['S',"$gameMap.steupCEQJ(163,1,{rotation:8,removeStun:true})"],d:[1,30,1.2],cb:['C',2]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[weaponDamage,{weaponAttack:true}]],p:[-1,false,true]},
        ],
		moveType:['TP',8,12+Math.randomInt(36),12+Math.randomInt(36)],
        z:zz,
		collisionBox:['R',8,64],
        judgeAccuracyRotation:12,
		moveF:[
		],
        trailEffect:TrailEffect,
		deadJS:["AudioManager.fadeOutBgsByLine(1,9);$gameSwitches.setValue(182, false);"]
    });
    if (senpuuGiri && pixelSmear) QJ.MPMZ.tl.ex_senpuuGiriThrowSmear(senpuuGiri, weaponScale);
    // 元素雾（攻击附加冰结等）：与投掷出的回旋镖相同，沿飞回玩家的路线留下雾带。
    QJ.MPMZ.tl.ex_elementMist.attachTrail(senpuuGiri, {damage: weaponDamage, path: true});
};

// 巨大蟹钳-夹住目标
QJ.MPMZ.tl.ex_giantCrabClawGrabsEnemy = function(args) {

  if (args && args.target && args.target instanceof Game_Event) {

    let weaponId = $gameParty.leader().equips()[0].id;
	$gameParty.leader().changeEquipById(1, 4);
    $gameMap.steupCEQJ(100,1,{equipChange:true,equipIndex:-1});
	let diffX = this.inheritX() - args.target.screenBoxXShowQJ();
	let diffY = this.inheritY() - args.target.screenBoxYShowQJ();
	
	let target = args.target._eventId;
    let posX = `if($gameMap.event(${target})){
                    $gameMap.event(${target}).screenBoxXShowQJ()+${diffX};
                } else {
                    $gameMap.displayX();
                }`;

    let posY = `if($gameMap.event(${target})){
                    $gameMap.event(${target}).screenBoxYShowQJ()+${diffY};
                } else {
                    $gameMap.displayX();
                }`;
    let angle = this.inheritRotation()+180;
    let weaponImage = "weapon/weaponTrail14";
    let weaponScale = this.scaleX;
	let damage = Math.abs($dataWeapons[weaponId].params[2] * weaponScale);

	QJ.MPMZ.Shoot({
		groupName:['playerBullet','giantCrabClaw'],
        img:weaponImage,
        position:[['S',posX],['S',posY]],
        initialRotation:['S',angle],
        scale:weaponScale,
        imgRotation:['F'],
		countDown:4,
        anchor:[0.5,0.75],
        existData:[
		    {t:['Time',7200],a:['F',QJ.MPMZ.tl.ex_giantCrabClawDrops,[weaponId]]},
			{t:['S',`$gameSelfSwitches.value([${$gameMap.mapId()}, ${target}, 'D'])||$gameMap.event(${target})`,true],a:['F',QJ.MPMZ.tl.ex_giantCrabClawDrops,[weaponId]]},
			{t:['S','this.data.countDown<=0',true],a:['F',QJ.MPMZ.tl.ex_giantCrabClawDrops,[weaponId]]},
			{t:['G',['"enemy"','"object"']],a:['S','this.data.countDown+=1'],p:[-1,false,true],c:['T',0,15,true]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[damage,{noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:0}]],p:[-1,false,true],c:['T',0,15,true]},
        ],
		moveType:['D',true],
        z: 10,
		collisionBox:['R',6,48],
		moveJS:[
		  [0,15,'this.data.countDown-=1']
		],

    });
	
	$gameParty.loseItem($dataWeapons[weaponId], 1);
  }
};

// 蟹钳松了，返还武器
QJ.MPMZ.tl.ex_giantCrabClawDrops = function(weaponId) {
	
    let weapon = $dataWeapons[weaponId];
	let dropX = this.x / 48;
	let dropY = this.y / 48;
    dingk.Loot.specifyPositionGetMapDrops(dropX,dropY,weapon);
};


// 剑刃风暴：形态、攻击和移动都由同一颗子弹持有。
QJ.MPMZ.tl.ex_skillBladestorm = function() {
    if (!(this instanceof Game_Player || this instanceof Game_Event)) return;
    const tl = QJ.MPMZ.tl;
    const isPlayer = this instanceof Game_Player;
    // 保留原本的两道伤害：玩家另有一段魔法伤害，同次元素异常只在第一段检定。
    const hit = magic => ({
        t: ['G', ['"enemy"', '"object"']], a: ['F', tl.ex_skillBladestormHit, [magic]],
        p: [-1, false, true], c: ['T', 0, 10, true]
    });
    // F 的原点固定在释放位置，局部坐标依次是前方、右方。
    // 每转一圈向外扩 72px。两圈所需时间控制绕行速度，寿命单独控制。
    // 发射时独立抽取速度和旋向，写入这颗子弹的轨迹公式。
    const speedMultiplier = 1 + Math.randomInt(101) / 100;
    const spinDirection = Math.randomInt(2) === 0 ? 1 : -1;
    const framesForTwoTurns = 450 / speedMultiplier;
    const lifetimeFrames = 338;
    const turns = `((Math.sqrt(1 + t / ${framesForTwoTurns / 15}) - 1) * 2 / 3)`;
    const phase = `(2 * Math.PI * ${turns})`;
    const radius = `(72 * ${turns})`;
    const forward = `${radius} * Math.cos(${phase})`;
    const side = `${spinDirection} * ${radius} * Math.sin(${phase})`;
    for (const img of Object.values(tl.ex_skillBladestorm.images)) ImageManager.loadProjectileQJ(img);
    return QJ.MPMZ.Shoot({
        groupName: ['bladestorm'], damage: 15,
        // 素材从上往下看为顺时针；绕风脚镜像，火星、雪粒仍按原时序飘动。
        img: tl.ex_skillBladestorm.images.wind, scale: [spinDirection, 1],
        anchor: [spinDirection < 0 ? 0.4 + 28 / 128 : 0.4, 0.7], opacity: 1,
        position: [['S', this.screenShootXQJ()], ['S', this.screenShootYQJ()]],
        initialRotation: QJ.calculateAngleByDirectionAngle(this.direction()),
        imgRotation: ['S', 0], moveType: ['F', forward, side],
        // QJ 的矩形锚点按框自身宽高计算，让框底边中点对齐风脚 (+14, +23)。
        collisionBox: ['R', 20, 48, 0.5 - spinDirection * 14 / 20, 1 - 23 / 48], z: 'W',
        existData: [
            {t: ['Time', lifetimeFrames], a: ['F', tl.ex_skillBladestormFinish]},
            {t: ['R', [255]], a: ['F', tl.ex_skillBladestormFinish], c: ['S', 'this.time>22']},
            // 每帧重试：提前碰到尚未显现的元素雾时，显现那一帧仍可染色。
            {t: ['B', ['fire', 'ice']], a: ['F', tl.ex_skillBladestormReact], p: [-1, false, true], c: ['T', 0, 0, true]},
            {t: ['R', [8]], c: ['S', "this.data.bladestormElement === 'fire' && !this._fireQuenched"],
                a: ['F', tl.ex_skillBladestormEvaporate]},
            hit(false), ...(isPlayer ? [hit(true)] : [])
        ],
        moveF: [[6, 6, tl.ex_skillBladestormEffect]]
    });
};

QJ.MPMZ.tl.ex_skillBladestorm.images = {
    wind: 'Magic/tornado[8,5,3]',
    fire: 'Magic/fire-tornado[8,5,3]',
    ice: 'Magic/blizzard-vortex[8,5,3]'
};

// 每次吸收冰元素时获得的冷量。全新水格每格需 100，冰火对冲也消耗这份余量。
QJ.MPMZ.tl.ex_skillBladestorm.iceCold = 300;

QJ.MPMZ.tl.ex_skillBladestormReact = function({bulletTarget: source}) {
    if (this.data.bladestormElement || !source || source.dead || source._dragonFlameFading) return;
    if (source.data.mistElement && source.time < source.data.mistAppear) return;
    const element = source.data.groupName.includes('fire') ? 'fire' : 'ice';
    if (!source.data.groupName.includes(element) || QJ.MPMZ.tl.ex_elementMist.isSpent(source, element)) return;
    if (element === 'fire' && this._bladestormWetAt >= this.time - 1) return;

    // 风脚会沿路留下多个 tilemap 发射器；染色时连同已经喷出的普通粒子一起收掉。
    const particle = $gameScreen._particle;
    const dust = 'dust_walk' + this.index + '_';
    const grass = 'grass_walk' + this.index + '_';
    for (const id of particle.keys()) {
        if (id.startsWith(dust) || id.startsWith(grass)) particle.particleClear(id, true);
    }
    this.data.bladestormElement = element;
    // 元素化期间跳过整个火/冰分组的碰撞扫描，耗尽时再启用。
    this.data.existData.find(rule => rule.t?.[0] === 'B').t[1] = [];
    this.data.groupName.push(element);
    $gameMap.addMapBulletsNameQJ(this.index, [element]);
    if (element === 'ice') {
        this.data.iceCold = QJ.MPMZ.tl.ex_skillBladestorm.iceCold;
    } else {
        QJ.MPMZ.tl.ex_elementMist.elements.fire.decorate(this.data, this.data.damage, 150);
    }
    this.changeAttribute('img', QJ.MPMZ.tl.ex_skillBladestorm.images[element]);
};

QJ.MPMZ.tl.ex_skillBladestormHit = function(magic, args) {
    const attack = {noHitEffect: true, noDurLoss: true, specifyAddedStatus: true};
    if (magic) attack.magicAttack = true;
    const element = this.data.bladestormElement;
    if (element && this.data.groupName.includes(element)) {
        attack.addedStatusType = magic ? 0 : QJ.MPMZ.tl.ex_elementMist.elements[element].stateId;
        attack.addedStatusChance = 10000; // 再由 ex_checkAddedStatus 乘目标有效度。
    }
    QJ.MPMZ.tl.ex_toEnemyAttack.call(this, this.data.damage, attack, args);
};

QJ.MPMZ.tl.ex_skillBladestormLoop = function() {
    if (!this.data.bladestormElement) this.changeAttribute('img', QJ.MPMZ.tl.ex_skillBladestorm.images.wind);
};

QJ.MPMZ.tl.ex_skillBladestormEvaporate = function() {
    this._bladestormWetAt = this.time;
    if (this.data.bladestormElement !== 'fire') return;
    // QJ 会在区域动作返回后按 p[0] 决定是否销毁子弹。只将本颗风的水域规则改为穿过。
    const water = this.data.existData.find(rule => rule.t?.[0] === 'R' && rule.t[1].includes(8));
    water.p[0] = 1;
    // 仍在水中时只记录接触，不让重叠的火源逐帧重新点燃。离水后恢复原有染色规则。
    water.c = ['S', "this._bladestormWetAt >= this.time - 1 || (this.data.bladestormElement === 'fire' && !this._fireQuenched)"];
    QJ.MPMZ.tl.ex_leaveBulletGroup(this, 'fire');
    QJ.MPMZ.tl.ex_skillBladestormResetElement.call(this);
    const x = (this.x + 14 * Math.abs(this.scaleX)) / $gameMap.tileWidth();
    const y = (this.y + 23 * this.scaleY) / $gameMap.tileHeight();
    $gameScreen._particle.particlePlay(0, 'bladestormSteam' + this.index + '_' + this.time, 'tilemap', 'smoke_c3', 'above', x - 0.5, y - 0.5);
};

QJ.MPMZ.tl.ex_skillBladestormResetElement = function() {
    this.data.bladestormElement = null;
    this.data.existData.find(rule => rule.t?.[0] === 'B').t[1] = ['fire', 'ice'];
    delete this.data.fireHeat;
    delete this.data.iceCold;
    delete this._fireHeat;
    delete this._fireQuenched;
    delete this._iceCold;
    delete this._iceColdMax;
    delete this._iceQuenched;
    QJ.MPMZ.tl.ex_skillBladestormLoop.call(this);
};

QJ.MPMZ.tl.ex_skillBladestormEffect = function() {
    const element = this.data.bladestormElement;
    if (element && !this.data.groupName.includes(element)) {
        QJ.MPMZ.tl.ex_skillBladestormResetElement.call(this);
    }
    // 三种风的接地点在精灵锚点右 14px、下 23px，跨格时按风脚所在格取地形。
    const x = (this.x + 14 * Math.abs(this.scaleX)) / $gameMap.tileWidth();
    const y = (this.y + 23 * this.scaleY) / $gameMap.tileHeight();
    const particle = $gameScreen._particle;
    // 元素耗尽时上面已清除形态；仍带元素的风只在风脚喷一次对应的基础雾。
    const mist = QJ.MPMZ.tl.ex_elementMist.elements[this.data.bladestormElement]?.preset;
    if (mist) {
        particle.particlePlay(0, mist + this.index + '_' + this.time, 'tilemap', mist, 'below', x - 0.5, y - 0.5);
        return;
    }
    const region = $gameMap.regionId($gameMap.roundX(Math.floor(x)), $gameMap.roundY(Math.floor(y)));
    if (region === 8) {
        particle.particlePlay(0, 'bladestormSplash' + this.index + '_' + this.time, 'tilemap', 'waterMistArc', 'below', x - 0.5, y - 0.5);
        return;
    }
    const kickUp = preset => {
        const id = preset + this.index + '_' + this.time;
        // TRP 的 tilemap 坐标以格子中心为原点。
        particle.particlePlay(0, id, 'tilemap', preset, 'below', x - 0.5, y - 0.5);
        particle.particleUpdate([id, 'emitterLifetime', 0.5]); // 喷发 30 帧，粒子散尽后由 TRP 回收。
    };
    kickUp('dust_walk');
    if (region === 5) kickUp('grass_walk');
};

QJ.MPMZ.tl.ex_skillBladestormFinish = function() {
    const element = this.data.bladestormElement;
    const images = QJ.MPMZ.tl.ex_skillBladestorm.images;
    const img = this.data.groupName.includes(element) ? images[element] : images.wind;
    QJ.MPMZ.Shoot({
        groupName: ['bladestorm'], img,
        position: [['S', this.inheritX()], ['S', this.inheritY()]],
        anchor: [this.anchorX, this.anchorY], initialRotation: 0, imgRotation: ['S', 0],
        scale: [`0|${this.scaleX}~17/${Math.sign(this.scaleX) * 0.2}`, `0|${this.scaleY}~17/0.2`],
        opacity: '0|' + this.opacity + '~17/0', moveType: ['S', 0], z: 'MF_UG',
        collisionBox: ['C', 10], existData: [{t: ['Time', 17]}]
    });
};


// 日轮：陨石术（直接召唤），不蓄力，大小随机，不附加炎上。耐久由调用方扣。
QJ.MPMZ.tl.ex_meteorStrike = function(posX, posY) {
   if (!posX && !posY) {
     function randPointInCircle(cx, cy, R) {
       const a = Math.random() * Math.PI * 2;   // 随机角度
       const r = Math.sqrt(Math.random()) * R;  // 半径要开方，保证均匀分布
       const x = Math.round(cx + r * Math.cos(a));
       const y = Math.round(cy + r * Math.sin(a));
       return { x, y };
     }
	 
	 const playerX = $gamePlayer.screenBoxXShowQJ();
	 const playerY = $gamePlayer.screenBoxYShowQJ();
     const p = randPointInCircle(playerX, playerY, 250);
     posX = p.x;
     posY = p.y;
   }
   QJ.MPMZ.tl.ex_meteorCast({
       position: [['S', posX], ['S', posY]],
       size: QJ.MPMZ.tl.ex_meteorSize(200 + Math.randomInt(300)),
       speed: 5,
       damage: 360,
       circleIntro: 30
   });
};

//旋风斩派生-穿刺击退
QJ.MPMZ.tl.ex_spiralThrust = function(weaponDamage, initialize, args) { 

  const target = args && args.target;
  if (!(target instanceof Game_Event)) return;
  
	  let fudou = $gameSelfVariables.value([$gameMap.mapId(), target.eventId(), 'fudou']);
	  this._coolDown = this._coolDown || 0;
	  if (this._coolDown > 0) {
	     this._coolDown -= 1;
	  }	else {
		 QJ.MPMZ.tl.ex_toEnemyAttack.call(this, weaponDamage,{weaponAttack:true}, args);
		 this._coolDown = 20;
	  }
	  if (fudou > 90) return;
	  
	  if (initialize && initialize === "fixed") {
	     this._orgX = this._orgX || target._x;
	     this._orgY = this._orgY || target._y;
         target.locate(this._orgX, this._orgY);	
         return;		 
	  }
	  
	  this._disX = this._disX || this.x;
	  this._disY = this._disY || this.y;
	  
	  let disX = this.x - this._disX;
	  let disY = this.y - this._disY;	  
	  let posX = target._x + (disX / 55);
	  let posY = target._y + (disY / 55);
	  target.locate(posX, posY);
      this._disX = this.x;
	  this._disY = this.y;

};

//旋风斩派生-钉在墙上
QJ.MPMZ.tl.ex_senpuuGiriWallPinned = function(chargeTime,args) {
	
	if(!$gameParty.leader().equips()[0]) {
	AudioManager.fadeOutBgsByLine(1,9);
	$gameSwitches.setValue(182, false);	
	return;
	}
	
    let posX = this.inheritX();
    let posY = this.inheritY();
    let angle = this.inheritRotation();
	let zz,Talpha;
    let weaponImage = "weapon/weaponTrail" + $gameParty.leader().equips()[0].baseItemId;
    let weaponScale = this.scaleX;
	let weaponDamage = Math.round(0.5 * chahuiUtil.getVarianceDamage(1));
  	
	if ($gameParty.leader().hasSkill(38)) {
		weaponDamage = Math.floor(1.5 * weaponDamage);
	}
	let time = 60;
	if (chargeTime && chargeTime > 30) {
	    time += Math.min(Math.round(chargeTime/6),210);
	}
	$gameSwitches.setValue(182, true);
	// 克里乌之光
    if (QJ.MPMZ.tl.ex_hasLightBlessing($gameParty.leader())) {
		zz = "MF_BR";
		Talpha = 0.1;
	} else {
		zz = "E";
		Talpha = 0.75;
	}	
	
    var senpuuGiriWallPinned = QJ.MPMZ.Shoot({
		groupName:['playerBullet','SenpuuGiri','weaponMarker'],
        img:weaponImage,
        position:[['S',posX],['S',posY]],
        initialRotation:['S',angle],
		imgRotation:['F',180],
        scale:weaponScale,
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',time]},
			{t:['S',"!$gameParty.leader().equips()[0] || $gameParty.leader().equips()[0].baseItemId == 4",true]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[weaponDamage,{weaponAttack:true}]],p:[-1,false,true]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_spiralThrust,[weaponDamage,"fixed"]],p:[-1,true,true],c:['T',0,0,true]}
        ],
		moveType:['S',0],
        z:zz,
		collisionBox:['R',8,64],
        judgeAccuracyRotation:12,
		moveF:[
		],
		deadJS:["$gameSwitches.setValue(182, false)"]
    });

	//柳叶剑特效
	if ($gameParty.leader().equips()[0].baseItemId === 80) {
		senpuuGiriHold.addMoveData("F",[5,5,QJ.MPMZ.tl.ex_willowLeafEffects,["senpuuGiriHold"]]);
	}
	
};

// 赫拉克勒斯的断角
QJ.MPMZ.tl.herculesBrokenHornEffectProcess = function (extra = {}) {
	
	let base = 30;
	const leader = $gameParty.leader();
    const weapon = leader.equips()[0];
	if (!weapon) return base;
	
	let attack   = weapon.params[2] + weapon.flatParams[2];
	attack      += leader.paramFlat(2);
	
	base         = Math.max(30, attack);
	return base;
};


// 鹿管-时间到了
QJ.MPMZ.tl.ItsTimeEffect = function (extra = {}) {
    let leader = $gameParty.leader();
    if (extra.trigger) {
        $gamePlayer.refresh();
        leader.states();
        $gamePlayer.requestAnimation(173);
        let randomSeArray = ["ThatRemindsMe~", "It’sTime~"];
        let randomSe = randomSeArray[Math.floor(Math.random() * randomSeArray.length)];   
        let random = 90 + Math.randomInt(20);
        AudioManager.playSe({ name: randomSe, volume: 100, pitch: random, pan: 0 });
        return;
    }

    if ($gameSystem.minute() === 0) {
        if (leader.isStateAffected(118)) return;
        QJ.MPMZ.tl.ItsTimeEffect({trigger:true});
    }
};

// 恶魔眼球-真视效果
QJ.MPMZ.tl.DemonEyeballEffect = function (extra = {}) {

    if (extra.clearEffect) {
        $gameScreen._particle.particleClear("tag:trueSightEye");
        window.ShiroinTallGrass?.setLootReveal?.(false);
        return;
    }

    const particle = $gameScreen._particle;
    // 显现带掉落物的草丛：草丛插件进图铺草分好掉落标记后自己放同款粒子(先铺草还是先执行这里都行)
    window.ShiroinTallGrass?.setLootReveal?.(true);
    // 显现隐藏通道
    particle.particleSet(0, 'revealHiddenPassage', 'region:240', 'trueSightEye');
    particle.particleTag('revealHiddenPassage', 'trueSightEye');
    // 显现隐藏可互动实体
    const hiddenItem = $gameMap.drill_COET_getEventsByTag_direct("hiddenItem");
    if (hiddenItem.length > 0) {
        for (let Item of hiddenItem) {
             let xx   = Math.floor(Item.centerRealX());
             let yy   = Item.centerRealY();
             let name = 'hiddenItem' + Item._eventId;
             particle.particleSet(0, name, 'tilemap', 'trueSightEye', 'above', xx, yy);
             particle.particleTag(name, 'trueSightEye');
        }
    }
};

// 支配者的凝视效果
QJ.MPMZ.tl.GazeOfTheRulerPassiveEffect = function (extra = {}, args) {
    const stateId = 92;

    // 只判定被动是否激活
    if (extra.envDetector) {
        const player = $gamePlayer;
        const onWater = player._characterName === "$player_swim";
        const isWaterlogged = this.isStateAffected(93);
        return !!(onWater || isWaterlogged);
    }

    if (extra.effectsOnMonsters) {
        const target = args && args.target;
        if (!(target instanceof Game_Event)) return;
        if (!target._canBeAlerted || target._enemyState === 3) return;
        if (target._enemyState === 2) {
            // 概率令其恐惧
            let chance = 0.01 + this.data.stacks * 0.03;
            if (Math.random() < chance) {
                target.requestAnimation(216);
                setTimeout(() => QJ.MPMZ.tl.ex_enemyInFear(target, {}), 200);
            }
            return;
        }
        target.enterChaseState();
        return;
    }
  
    if (extra.applyParams) {
        const stacks = this.passiveStateStacks(stateId);  
        const state = $dataStates[stateId];
        // 强化移速：八成写进倍率(会被减速按比例削弱)，两成留作不受减速影响的 flat；无减益时总量不变
        const moveBonus = 0.15 + stacks * 0.25;
        state.rateXParams[1] = 1 + moveBonus * 0.8;
        state.flatXParams[1] = moveBonus * 0.2;
        state.flatXParams[6] = 0.05 + stacks * 0.2;   // 强化攻速             
    }

    // 范围怪物仇恨变化
    const groupName = "GazeOfTheRuler";
    let stacks = $gameParty.leader().passiveStateSourceCount(stateId);
    QJ.MPMZ.deleteProjectile(groupName);
    QJ.MPMZ.Shoot({
            groupName: [groupName],
            position: [['P'],['P']],
            initialRotation: ["S", 0],
            imgRotation: ["S", 0],
            moveType: ['D', true],
            opacity: 1,
            stacks,
            collisionBox: ['C', 200],
            scale: 0.5 + stacks * 0.5,		 
            existData: [ 
                {
                    t: ['G', ['"enemy"']],
                    c: ['T', 0, 30], p: [-1, false, true],
                    a: ['F', QJ.MPMZ.tl.GazeOfTheRulerPassiveEffect, [{effectsOnMonsters: true}]]
                },   
            ]
    });     
};

// 黄金之力：仅由公共事件236、状态104备注和定时回调驱动，不包装引擎方法。
(() => {
    const tl = QJ.MPMZ.tl;
    const cooldownKey = id => `weapon70:${id}`;
    const layerKey = (actorId, id) => `goldenPower:${actorId}:${id}`;

    function rebuild(actor) {
        let atk = 0, mat = 0;
        for (const layer of Object.values(actor._goldenPowerLayers || {})) {
            atk += layer.atk;
            mat += layer.mat;
        }
        $dataStates[104].flatParams[2] = atk;
        $dataStates[104].flatParams[4] = mat;
        actor.refresh();
    }

    function clear(actor) {
        actor._goldenPowerLayers = {};
        rebuild(actor);
        // 不在定时回调中删改计时器数组；旧回调凭 token 自动失效，冷却继续保留。
    }

    tl.ex_goldenPowerCooldownRemaining = function(weaponId, extra = {}) {
        if (!extra.callback) {
            return Math.max(0, $gameSystem.getTimeEventRemainingMinutes(cooldownKey(weaponId)));
        }
        const actor = $gameActors.actor(extra.actorId);
        if (!actor) return;
        if (extra.callback === 'clear' || !actor.isStateAffected(104)) {
            clear(actor);
            return;
        }
        if (extra.callback === 'expire') {
            const layers = actor._goldenPowerLayers;
            if (!layers || layers[weaponId]?.token !== extra.token) return;
            delete layers[weaponId];
            if (Object.keys(layers).length === 0) {
                // Remove Effect 负责清空状态累积值并关闭100号开关。
                actor.removeState(104);
                return;
            }
        }
        rebuild(actor);
    };

    tl.ex_goldenPowerStartCooldown = function(weaponId) {
        $gameSystem.addGameTimeEvent({ key: cooldownKey(weaponId), delayMinutes: 10 });
    };

    tl.ex_goldenPowerApply = function(actorId, weaponId) {
        const actor = $gameActors.actor(actorId);
        const weapon = $dataWeapons[weaponId];
        if (!actor || weapon?.baseItemId !== 70) return 0;
        const atk = 2 * (actor.paramBase(2) + actor.paramPlus(2));
        const mat = 2 * (actor.paramBase(4) + actor.paramPlus(4));
        // Apply Effect 执行时状态已加入，须在 addState 前捕获首次获得标记。
        actor._goldenPowerFirstApply = !actor.isStateAffected(104);
        try {
            actor.addState(104);
        } finally {
            delete actor._goldenPowerFirstApply;
        }
        if (!actor.isStateAffected(104)) return 0;
        const token = actor._goldenPowerSerial = (actor._goldenPowerSerial || 0) + 1;
        const layers = actor._goldenPowerLayers || (actor._goldenPowerLayers = {});
        layers[weaponId] = { atk, mat, token };
        tl.ex_goldenPowerCooldownRemaining(weaponId, { callback: 'update', actorId });
        return token;
    };

    function expiryScript(actorId, weaponId, token) {
        return `QJ.MPMZ.tl.ex_goldenPowerCooldownRemaining(${weaponId},{callback:"expire",actorId:${actorId},token:${token}});`;
    }

    tl.ex_goldenPowerArmExpiry = function(actorId, weaponId, token) {
        const actor = $gameActors.actor(actorId);
        if (!token || !actor?.isStateAffected(104) ||
            actor._goldenPowerLayers?.[weaponId]?.token !== token) return;
        $gameSystem.addGameTimeEvent({
            key: layerKey(actorId, weaponId), command: 'script', delayMinutes: 5,
            target: expiryScript(actorId, weaponId, token)
        });
        // 保留原 HUD 的状态剩余时间查询入口；此标记不负责移除状态。
        $gameSystem.addGameTimeEvent({ key: 'state104', delayMinutes: 5 });
    };

    tl.ex_goldenPowerAura = function() {
        if (!$gameParty.leader()?.isStateAffected(104)) return;
        // 仅施法时检查，保留一份持续光环。
        let found = false;
        for (const bullet of Object.values($gameMap._mapBulletsQJ || {})) {
            if (!bullet || bullet.data?.img !== 'SSJ_Aura[5,2,4]') continue;
            if (bullet.dead) bullet.destroy();
            else if (found) bullet.setDead();
            else found = true;
        }
        if (found) return;
        // 光环兼作皇冠剑的无敌来源（'muteki'），换图/读档时由 While Equipped 重建
        QJ.MPMZ.Shoot({
            groupName: ['goldenPowerAura', 'muteki', 'powerUp'],
            img: 'SSJ_Aura[5,2,4]', position: [['P'], ['P']],
            initialRotation: ['S', 0], imgRotation: ['F'],
            moveType: ['D', true], scale: [0.5, 0.5],
            blendMode: 1, z: 'W', opacity: 1, anchor: [0.5, 0.6],
            existData: [{ t: ['S', '!$gameParty.leader().isStateAffected(104)', true], d: [0, 30] }]
        });
    };

})();
// 黄金之力实现结束。

//=============================================================================
// 35 号武器「克里乌之光」:结界解放
// 剑身被避光之结界(55 号无影剑)藏着,解放时光粒子凝到剑上,结界一破就换成光剑。
// 公共事件 166「克里乌之光解放」用 lockFlow 运行,期间 $gameMap.isEventRunning() 为真,玩家不能动:
//     $gameMap.steupCEQJ(166, 1, {lockFlow: true});
// 166 号事件的内容:
//     ◆脚本:this.wait(QJ.MPMZ.tl.ex_cliuLightRelease());
//     ◆脚本:this.wait(QJ.MPMZ.tl.ex_cliuLightSweep());
//     ◆脚本:QJ.MPMZ.tl.ex_cliuLightReleaseEnd();
// 流程:摆出闪步太刀的居合架势 → 手里是 MF_BR 扭曲滤镜下的 373 号图标(看不见原貌的剑) → PixelFX light-charge 蓄力,
// 光粒子凝到剑身上 → 特效爆光那一帧(播到 rel 秒)删掉图标、换上 PixelFX light-sword(E 层,剑身有一部分被身体挡住)。
// 换剑跟着特效自己的时钟走,录制慢了也对得上;PixelFX 用不了时到点直接换。
//=============================================================================
QJ.MPMZ.tl.ex_cliuLight = {
    rel: 1.6,          // 蓄力秒数,和 light-charge 的 REL 一致
    hold: 60,          // 换上光剑后再停多少帧,事件才往下走
    direction: -45,    // 剑身朝向(度,0 右、90 下):架势里武器朝右上
    length: 88,        // 光剑剑身长(look 'L88')
    icon: 373,         // 结界中的剑:克里乌之光的图标,放在扭曲滤镜里只显出轮廓
    // 图标里剑尖朝左上、护手宝石在 (21.5, 21):转 90° 朝右上,锚点放在宝石上,和光剑的十字中心对齐
    iconRotation: 90,
    iconAnchor: [0.67, 0.66],
    // 横扫(帧):膨胀并拉到起手、出刀前蓄住的一拍、三个关键帧各停几帧、碎成光粒子;膨胀倍数;
    // 出刀动作提前几帧放:「闪步太刀-左/右」前 4 张(各 2 帧)是拔刀,第 5~7 张转身,正好落在三个关键帧上;
    // 握剑:膨胀后十字中心离手(旋转中心)多远(地面像素),剑柄那一截落在玩家手里;
    // 斩击结束(光剑碎掉那一帧)固定扣多少耐久:命中不扣,不吃耐久消耗率和武器节制
    sweep: {grow: 10, beat: 4, keyHold: 2, burst: 30, scale: 3, actLead: 8, grip: 56, wear: 2000},
    // 伤害(出刀时算好,这一刀砍到的目标共用,之后照常过伤害管线的乘算和防御):
    // 斩击(魔法)= (base + (攻击力 × 攻击次数 + 魔法强度 × matRate) × rate) 上下浮动 variance,不加附魔之刃;
    // 剑痕(魔法)= (base + 魔法强度 × matRate) 上下浮动 variance。攻击次数见 ex_cliuLightDamage
    damage: {slash: {base: 200, matRate: 2, rate: 3, variance: 0.1}, scar: {base: 120, matRate: 1, variance: 0.1}},
    // 刀光,数字要和 light-slash.js 一致:地面的透视(竖直方向压成 0.55)、右边起手的地面角度(度,0 右、90 朝镜头)、
    // 挥过的角度、三个关键帧各挥到几成;刀光按 2 倍播放(录制是一半大小)。右边照「闪步太刀-右」:从左前方(刀在左腰)起手,
    // 顺时针经过身后挥到右前方,只留正前方 60° 不扫(第 5 张手伸向左、第 6 张转身、第 7 张背身手在右肩);左边是它的镜像
    slash: {tilt: 0.55, from: 135, span: 300, keys: [0.24, 0.62, 1], scale: 2},
    // 光之剑痕:控住目标多少帧(到点炸开)、特效 light-scar 炸开的秒数(和它的 BURST 一致)、
    // 种子、随机倾斜的最大角度;大小按碰撞箱面积开方:这个面积(玩家的 ['R',22,30])是 scale 倍,夹在 min~max 之间
    scar: {time: 120, burstAt: 2, seeds: [1, 2], tilt: 14, baseArea: 660, scale: 1.1, minScale: 1, maxScale: 2.2},
    // 解放按钮:武器栏左侧(和米斯特汀的按钮同一个位置)的屏幕坐标、悬停放大倍数、点击范围的半宽(PC / 手机)。
    // 图是 light-sword 烘焙的 64×64 循环帧,见 js/tools/build-cliu-light-button.mjs
    button: {img: 'cliuLightButton[12,10,2]', x: 1776, y: 228, hover: 1.35, hit: [24, 32]},
};

// 光之加护:35 号武器带的 55 号技能(光之太刀)。有它时武器、刀光藏在扭曲滤镜里(MF 层),附魔之刃不减魔抗。
// 解放(166 号)之后,这一把(按独立实例 id)直到当天 0 点都没有加护,同时持有的其他 35 号不受影响。
// 冷却看游戏时间事件:键名带实例 id,0 点执行完自己删掉。17 点必定回家,所以只算到当天 0 点
QJ.MPMZ.tl.ex_cliuLightBlessingKey = weapon => 'cliuLightBlessing-' + weapon.id;
QJ.MPMZ.tl.ex_cliuLightReleased = function (weapon) {
    if (!weapon || (weapon.baseItemId || weapon.id) !== 35) return false;
    const event = $gameSystem.getGameTimeEventByKey(QJ.MPMZ.tl.ex_cliuLightBlessingKey(weapon));
    return !!event && !event.cliuReturned;
};
// 「不可视」表现和附魔之刃不减魔抗都看这个,代替 hasSkill(55)。55 号只有 35 号武器给,武器只有一把
QJ.MPMZ.tl.ex_hasLightBlessing = function (actor = $gameParty.leader()) {
    return !!actor?.hasSkill(55) && !QJ.MPMZ.tl.ex_cliuLightReleased(actor.equips()[0]);
};

// 解放:这一把失去加护到当天 0 点,按钮马上消失;武器栏图标等斩击收尾(ex_cliuLightReleaseEnd)重建时离开滤镜层
QJ.MPMZ.tl.ex_cliuLightLoseBlessing = function (weapon) {
    const minutes = 24 * 60 - ($gameSystem.hour() * 60 + $gameSystem.minute());
    $gameSystem.addGameTimeEvent({
        key: QJ.MPMZ.tl.ex_cliuLightBlessingKey(weapon), command: 'script', delayMinutes: minutes,
        target: `QJ.MPMZ.tl.ex_cliuLightBlessingReturn(${weapon.id});`, condition: 'true'
    });
    QJ.MPMZ.deleteProjectile('cliuLightButton');
};

// 0 点加护回来。时间事件先执行这段脚本、之后才被删掉,所以先给它打上到点的标记,冷却判定就不再算它。
// 玩家手里正是这一把、武器栏也在时,武器栏重建(回到滤镜层)、按钮回来;否则不用管,下次进深渊或换上它时按当时的状态重建
QJ.MPMZ.tl.ex_cliuLightBlessingReturn = function (weaponId) {
    const event = $gameSystem.getGameTimeEventByKey(QJ.MPMZ.tl.ex_cliuLightBlessingKey({id: weaponId}));
    if (event) event.cliuReturned = true;
    const weapon = $gameParty.leader()?.equips()[0];
    if (!$dataMap || weapon?.id !== weaponId || !$gameMap.getGroupBulletListQJ('playerWeaponImg').length) return;
    QJ.MPMZ.tl.ex_cliuLightRebuildWeaponIcon();
    QJ.MPMZ.tl.ex_cliuLightButton();
};

// 武器栏跟着加护换图层:直接重建武器栏,和换武器时一样(ex_playerWeaponImage 按 ex_hasLightBlessing 选 MF_UR 或 A,
// 普通层时挂金色表面特效)。武器栏没显示时不建(它会把武器栏显示出来);这一刀把武器打坏了也不建:
// 坏掉的流程挂在武器栏子弹的 _broken 上,重建会把那颗子弹删掉
QJ.MPMZ.tl.ex_cliuLightRebuildWeaponIcon = function () {
    const weapon = $gameParty.leader()?.equips()[0];
    if (!weapon || (weapon.baseItemId || weapon.id) !== 35) return;
    const ids = $gameMap.getGroupBulletListQJ('playerWeaponImg');
    if (!ids.length || ids.some(id => $gameMap.bulletQJ(id)?._broken)) return;
    if (!weapon.unbreakable && typeof weapon.durability === 'number' && weapon.durability <= 0) return;
    QJ.MPMZ.tl.ex_playerWeaponImage();
};

//-----------------------------------------------------------------------------
// 界面里的 35 号图标:有光之加护时也套 MF 扭曲,和地图上一样(QJ-MapFilter 的 R 模式:图标本身不画,用它扭曲背后的画面)。
// 独立装备界面、地图选装备窗口画到这样的图标时不画进位图,改为登记一个提供者;场景里挂一个隐藏层,每帧问提供者要
// 这一帧的图标,照屏幕位置摆进层里,用 MapEffectFilter 套在整个场景上。没有 35 号的界面不会建这一层
// 没有 QJ-MapFilter(MapEffectFilter)时照常画图标
QJ.MPMZ.tl.ex_cliuLightIconHidden = item => !!item && (item.baseItemId || item.id) === 35 && item.wtypeId !== undefined
    && !!window.MapEffectFilter && !QJ.MPMZ.tl.ex_cliuLightReleased(item);

// 登记提供者:key 是窗口或精灵,同一个 key 只记一份。provider(icons) 往 icons 里放
// {source 显示对象, icon 图标号, x, y 左上角(source 局部坐标), size, clip 可见范围(同坐标,可省), alpha,
//  cutout 为真时 source 位图里这一格已经画了的东西(耐久度数字之类)不跟着扭曲},返回 false 就注销
QJ.MPMZ.tl.ex_cliuLightMenuMF = function (scene, key, provider) {
    if (!scene || !window.MapEffectFilter) return;
    let mf = scene._cliuLightMF;
    if (!mf || mf.layer._destroyed) {
        const layer = new Sprite();
        layer.visible = false;
        mf = scene._cliuLightMF = {scene, layer, glow: new PIXI.Container(), filter: null, filterArea: null,
            providers: new Map(), pool: [], erasers: [], idle: 0};
        // 场景每帧 updateChildren 会调到它
        layer.update = () => QJ.MPMZ.tl.ex_cliuLightMenuMFUpdate(mf);
        const destroy = layer.destroy;
        layer.destroy = function () {
            QJ.MPMZ.tl.ex_cliuLightMenuMFRelease(mf);
            for (const sprite of [...mf.pool, ...mf.erasers]) if (!sprite.parent) sprite.destroy();
            if (scene._cliuLightMF === mf) scene._cliuLightMF = null;
            return destroy.apply(this, arguments);
        };
        scene.addChild(layer);
    }
    mf.providers.set(key, provider);
};

// 隐藏层每帧:没有提供者、滤镜也收掉了就什么都不做(场景遍历子节点时不能把自己销毁,所以留着,随场景销毁)
QJ.MPMZ.tl.ex_cliuLightMenuMFPoints = [new PIXI.Point(), new PIXI.Point()];
QJ.MPMZ.tl.ex_cliuLightMenuMFUpdate = function (mf) {
    if (!mf.providers.size && !mf.filter) return;
    const {scene, layer, pool, erasers} = mf, icons = [], used = [];
    for (const [key, provider] of mf.providers) if (provider(icons) === false) mf.providers.delete(key);
    const inverse = scene.worldTransform.clone().invert();
    let count = 0, erased = 0;
    for (const it of icons) {
        if (!it.source || it.source._destroyed || !it.source.worldVisible) continue;
        // worldTransform 是上一次渲染留下的,刚建好的界面还没渲染过;toGlobal 会沿父节点重算一遍
        it.source.toGlobal(...QJ.MPMZ.tl.ex_cliuLightMenuMFPoints);
        const src = ShiroinIconAtlas.frame(it.icon, it.size), k = it.size / src.cell, clip = it.clip;
        let x0 = it.x, y0 = it.y, x1 = it.x + it.size, y1 = it.y + it.size;
        if (clip) {
            x0 = Math.max(x0, clip.x); y0 = Math.max(y0, clip.y);
            x1 = Math.min(x1, clip.x + clip.width); y1 = Math.min(y1, clip.y + clip.height);
        }
        if (x1 <= x0 || y1 <= y0) continue;
        const sprite = pool[count] || (pool[count] = new Sprite());
        count++;
        sprite.bitmap = src.bitmap;
        sprite.setFrame(src.x + (x0 - it.x) / k, src.y + (y0 - it.y) / k, (x1 - x0) / k, (y1 - y0) / k);
        sprite.transform.setFromMatrix(inverse.clone().append(it.source.worldTransform).append(new PIXI.Matrix(k, 0, 0, k, x0, y0)));
        sprite.alpha = (it.alpha ?? 1) * it.source.worldAlpha;
        used.push(sprite);
        // 叠在图标上的字(耐久度数字)不跟着扭曲:这一格位图里画了的像素当橡皮擦(ERASE),从扭曲贴图上擦掉,
        // 那些像素就不偏移,字照常显示在扭曲上面
        if (it.cutout && it.source.bitmap) {
            const eraser = erasers[erased] || (erasers[erased] = new Sprite());
            erased++;
            eraser.bitmap = it.source.bitmap;
            eraser.blendMode = PIXI.BLEND_MODES.ERASE;
            eraser.setFrame(x0, y0, x1 - x0, y1 - y0);
            eraser.transform.setFromMatrix(inverse.clone().append(it.source.worldTransform).append(new PIXI.Matrix(1, 0, 0, 1, x0, y0)));
            used.push(eraser);
        }
    }
    // 每帧按顺序重排:橡皮擦要画在它那一格的图标后面。MapEffectFilter 按层里有没有子节点判断要不要扭曲,用不到的不放进去
    layer.removeChildren();
    for (const sprite of used) layer.addChild(sprite);
    if (count) {
        mf.idle = 0;
        if (!mf.filter) {
            mf.filter = new MapEffectFilter(layer, mf.glow);
            // 只用 R 模式;发光贴图用不到,换成白图省一张全屏贴图
            mf.filter.uniforms.glowTexture.destroy(true);
            mf.filter.uniforms.glowTexture = PIXI.Texture.WHITE;
            // MapEffectFilter 的贴图按全屏坐标取,滤镜区域要正好是整个画面
            mf.filterArea = scene.filterArea;
            scene.filterArea = new Rectangle(0, 0, Graphics.width, Graphics.height);
            scene.filters = (scene.filters || []).concat(mf.filter);
        }
        mf.filter.update();
    } else if (mf.filter && ++mf.idle > 60) {
        // 滚出去一下不马上拆,空了一秒再收掉全屏贴图
        QJ.MPMZ.tl.ex_cliuLightMenuMFRelease(mf);
    }
};

QJ.MPMZ.tl.ex_cliuLightMenuMFRelease = function (mf) {
    const {scene, filter} = mf;
    if (!filter) return;
    const filters = (scene.filters || []).filter(f => f !== filter);
    scene.filters = filters.length ? filters : null;
    scene.filterArea = mf.filterArea;
    filter.uniforms.replaceTexture.destroy(true);
    mf.filter = null;
};

// 跟着玩家、不旋转、无判定的宿主。每颗子弹都要新建一份:QJ.MPMZ.Shoot 会改写传进去的 position 等数组,
// 两颗子弹共用同一份时,第二颗的 y 会再加一次画面偏移,跑到屏幕外看不见
QJ.MPMZ.tl.ex_cliuLightHost = () => ({position: [['P'], ['P']], initialRotation: ['S', 0], moveType: ['D', true], existData: [], collisionBox: ['C', 1]});
// 武器大小(actor.pdr,2.5 就是 250%):结界中的剑、蓄力、光剑、刀光、碎裂、握剑距离、判定和砍草的范围一起按它放大,伤害不变。
// 特效挂在宿主精灵上,放大宿主就行,特效选项和预录都不用变
QJ.MPMZ.tl.ex_cliuLightPdr = () => $gameParty.leader()?.pdr || 1;

QJ.MPMZ.tl.ex_cliuLightRelease = function () {
    const cfg = QJ.MPMZ.tl.ex_cliuLight;
    if (!$dataMap || $gamePlayer.isTransferring()) return 0;
    const actor = $gameParty.leader();
    // 先解除光之加护再出刀:这一刀的附魔之刃也按没有加护算
    const weapon = actor?.equips()[0];
    if (weapon && (weapon.baseItemId || weapon.id) === 35) QJ.MPMZ.tl.ex_cliuLightLoseBlessing(weapon);
    // 上一次没收拾干净的残留
    QJ.MPMZ.deleteProjectile('cliuLight', {d: [0, 0]});

    // 居合架势(同闪步太刀的准备动作)
    $gameSystem._drill_PAlM_enabled = false;
    $gamePlayer.drill_EASe_stopAct();
    $gamePlayer.drill_EASe_setSimpleStateNode(["闪步太刀准备"]);
    AudioManager.playSe({name: "剣を鞘にしまう", volume: 60, pitch: 100, pan: 0});

    const host = QJ.MPMZ.tl.ex_cliuLightHost, pdr = QJ.MPMZ.tl.ex_cliuLightPdr();
    // 结界中的剑
    QJ.MPMZ.Shoot({
        ...host(), img: ['I', cfg.icon], groupName: ['cliuLight', 'cliuLightBarrier'],
        initialRotation: ['S', cfg.iconRotation], imgRotation: ['F'], anchor: cfg.iconAnchor,
        scale: pdr, z: 'MF_BR'
    });
    // 蓄力:光粒子凝到剑身上;爆光时换剑。十字中心的实心光球单独一层放在 E(玩家身后,和剑的十字中心一样),其余在 W
    QJ.MPMZ.tl.ex_cliuLightFx('light-charge-core', {removeOnEnd: true},
        {...host(), scale: pdr, groupName: ['cliuLight', 'cliuLightChargeCore'], z: 'E'});
    const fx = QJ.MPMZ.tl.ex_cliuLightFx('light-charge', {removeOnEnd: true},
        {...host(), scale: pdr, groupName: ['cliuLight', 'cliuLightCharge'], z: 'W', moveF: [[0, 0, QJ.MPMZ.tl.ex_cliuLightChargeTick]]});
    if (!fx) QJ.MPMZ.Shoot({
        ...host(), img: '', groupName: ['cliuLight', 'cliuLightCharge'],
        existData: [{t: ['Time', Math.round(cfg.rel * 60) + 10]}],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_cliuLightChargeTick]]
    });
    AudioManager.playSe({name: "Absorb1", volume: 55, pitch: 110, pan: 0});
    // 横扫的刀光趁蓄力先录好:身前、身后两层,左右各一份。选项要和发射时一模一样(direction 也算进录制),不然预热白做
    try {
        const fx = globalThis.ShiroinPixelFX, tl = QJ.MPMZ.tl;
        for (const effect of ['light-slash', 'light-slash-back']) for (const look of ['R', 'L'])
            fx?.prewarm?.(effect, tl.ex_cliuLightFxOptions(tl.ex_cliuLightSlashOptions(look)));
        fx?.prewarm?.('light-sword-burst', tl.ex_cliuLightFxOptions({rotate: true, removeOnEnd: true}));
        for (const seed of cfg.scar.seeds) fx?.prewarm?.('light-scar', {seed});
    } catch (e) {}
    return Math.round(cfg.rel * 60) + cfg.hold;
};

// 光剑系特效的选项:direction、look 和光剑一致,两者的十字中心落在同一点。预热也用这一份
QJ.MPMZ.tl.ex_cliuLightFxOptions = function (extra) {
    const cfg = QJ.MPMZ.tl.ex_cliuLight;
    return {direction: cfg.direction, look: 'L' + cfg.length, stream: true, scale: 1, ...extra};
};
// 刀光(look 'R' 右边顺时针、'L' 左边逆时针)
QJ.MPMZ.tl.ex_cliuLightSlashOptions = look => ({look, scale: QJ.MPMZ.tl.ex_cliuLight.slash.scale, removeOnEnd: true});

// 挂光剑系特效。PixelFX 用不了时返回 null
QJ.MPMZ.tl.ex_cliuLightFx = function (effect, extra, params) {
    const fx = globalThis.ShiroinPixelFX;
    if (!fx) return null;
    try {
        return fx.shoot(effect, QJ.MPMZ.tl.ex_cliuLightFxOptions(extra), params);
    } catch (e) {
        console.warn('ex_cliuLightFx:', e);
        return null;
    }
};

// 蓄力子弹每帧:特效播到爆光那一刻换剑;录制卡住半秒也照样换
QJ.MPMZ.tl.ex_cliuLightChargeTick = function () {
    if (this._cliuReleased) return;
    const cfg = QJ.MPMZ.tl.ex_cliuLight, fx = globalThis.ShiroinPixelFX;
    const shown = this.data?.extra?.pixelFX && fx ? fx.elapsed(this) : this.time / 60;
    if (shown < cfg.rel && this.time < cfg.rel * 60 + 30) return;
    this._cliuReleased = true;
    QJ.MPMZ.tl.ex_cliuLightSwap();
};

// 结界解除:扭曲的剑当场消失(爆光正好盖住这一帧),光剑现身
QJ.MPMZ.tl.ex_cliuLightSwap = function () {
    QJ.MPMZ.deleteProjectile('cliuLightBarrier', {d: [0, 0]});
    // rotate:光剑跟着宿主转(横扫时转宿主),录制里剑身朝右上,宿主角度 0 就是原样
    QJ.MPMZ.tl.ex_cliuLightFx('light-sword', {rotate: true}, {...QJ.MPMZ.tl.ex_cliuLightHost(), scale: QJ.MPMZ.tl.ex_cliuLightPdr(),
        imgRotation: ['R', 0, true], groupName: ['cliuLight', 'cliuLightSword'], z: 'E'});
    AudioManager.playSe({name: "Saint3", volume: 70, pitch: 100, pan: 0});
    $gameScreen.startShake(2, 9, 10);
};

// 横扫:朝鼠标那一侧(同闪步太刀出刀)原地挥剑,平挥过倾斜的地面(刀光是透视的椭圆,头部沿整条剑身铺到护手,和剑是一体的)。
// 玩家握着剑柄:旋转中心在玩家身上,光剑膨胀到 3 倍时十字中心沿剑身推出去 grip 像素。拉到起手后蓄住一拍,然后三个关键帧
// (各停 2 帧)就砍完:24%、62%、100%;出刀动作提前放,第 5~7 张正好对上这三帧。砍到最后一帧光剑当场碎成光粒子,
// 刀光原地半透明淡出,头部一直贴着正在碎的剑。判定是刀光扫过的椭圆扇形,跟着关键帧扩大,每个敌人只砍一次。返回要等的帧数
// 角度是地面角度:度,0 朝右、90 朝镜头(画面下方)。挥过 300°:右边从 135°(左前方)顺时针经过身后挥到 75°(右前方),
// 左边从 45°(右前方)逆时针经过身后挥到 105°(左前方),只有正前方 60° 不扫
QJ.MPMZ.tl.ex_cliuLightSweep = function () {
    const cfg = QJ.MPMZ.tl.ex_cliuLight, sw = cfg.sweep;
    if (!$dataMap || $gamePlayer.isTransferring()) return 0;
    const id = $gameMap.getGroupBulletListQJ('cliuLightSword')[0], sword = id != null ? $gameMap._mapBulletsQJ[id] : null;
    if (!sword || sword.dead) return 0;
    const ax = $gamePlayer.centerRealX(), ay = $gamePlayer.centerRealY();
    const bx = TouchInput.x / $gameScreen.zoomScale() / 48 + $gameMap.displayX(), by = TouchInput.y / $gameScreen.zoomScale() / 48 + $gameMap.displayY();
    const left = QJ.calculateAngleByTwoPointAngle(ax, ay, bx, by) > 180, dir = left ? -1 : 1;
    // 起手角度换成从架势(-45°)往反方向拉过去能到的那个等价角:右边逆时针经过身后,左边顺时针
    let from = left ? 180 - cfg.slash.from : cfg.slash.from;
    if (dir > 0) { while (from > cfg.direction) from -= 360; while (from <= cfg.direction - 360) from += 360; }
    else { while (from < cfg.direction) from += 360; while (from >= cfg.direction + 360) from -= 360; }
    sword._cliuSweep = {t: 0, left, from, dir, key: -1, front: false, hit: null, slash: null, pdr: QJ.MPMZ.tl.ex_cliuLightPdr()};
    sword.addMoveData('F', [0, 0, QJ.MPMZ.tl.ex_cliuLightSweepTick, []]);
    // 光芒暴涨
    AudioManager.playSe({name: "Saint5", volume: 70, pitch: 100, pan: 0});
    $gameScreen.startFlash([255, 248, 225, 90], 10);
    return sw.grow + sw.beat + cfg.slash.keys.length * sw.keyHold + sw.burst;
};

// 光剑宿主每帧:膨胀和起手 → 蓄住 → 三个关键帧(最后一帧换上碎裂的光粒子,换上之前一直保持姿势)
QJ.MPMZ.tl.ex_cliuLightSweepTick = function () {
    const st = this._cliuSweep;
    if (!st) return;
    const cfg = QJ.MPMZ.tl.ex_cliuLight, sw = cfg.sweep, sl = cfg.slash, n = sl.keys.length, t = st.t++;
    const strike = sw.grow + sw.beat, cut = strike + n * sw.keyHold;
    if (t === strike - sw.actLead) QJ.MPMZ.tl.ex_cliuLightAct(st);
    const outCubic = u => 1 - Math.pow(1 - u, 3);
    const outBack = u => { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
    const last = st.from + st.dir * sl.span;
    // flat:剑身躺进地面透视的程度,0 是架势里立着的样子,1 是平挥时
    let angle = last, flat = 1, scale = sw.scale;
    if (t < sw.grow) {
        // 膨胀,同时从架势(右上)拉到身后起手
        const u = (t + 1) / sw.grow;
        scale = 1 + (sw.scale - 1) * outBack(u);
        angle = cfg.direction + (st.from - cfg.direction) * outCubic(u);
        flat = outCubic(u);
        // 十字中心沿剑身推出去,剑柄落到手里
        QJ.MPMZ.tl.ex_cliuLightGrip(this, outCubic(u));
    } else if (t < strike) {
        // 出刀前蓄住的一拍:剑再往后压一点
        angle = st.from - st.dir * 4 * Math.sin((t - sw.grow + 1) / sw.beat * Math.PI / 2);
    } else if (t < cut) {
        if (t === strike) QJ.MPMZ.tl.ex_cliuLightSwingStart(this, st);
        const k = QJ.MPMZ.tl.ex_cliuLightKeyAt(st, t - strike);
        if (k !== st.key) QJ.MPMZ.tl.ex_cliuLightKey(this, st, k);
        angle = st.from + st.dir * sl.span * sl.keys[k];
    } else if (st.key !== n - 1) {
        // 刀光的第三帧没赶上也补上判定和碎裂
        QJ.MPMZ.tl.ex_cliuLightKey(this, st, n - 1);
    }
    QJ.MPMZ.tl.ex_cliuLightPose(this, st, angle, flat, scale * (st.pdr || 1));
};

// 出刀动作:同闪步太刀出刀
QJ.MPMZ.tl.ex_cliuLightAct = function (st) {
    $gamePlayer.drill_EASe_stopAct();
    $gamePlayer.drill_EASe_setAct([st.left ? "闪步太刀-左" : "闪步太刀-右"]);
    $gamePlayer.drill_EASA_setEnabled(true);
};

// 光剑碎成光粒子:light-sword-burst 和光剑同选项、同原点、同一段握剑偏移,第一张就是完整的光剑。另开一颗宿主每帧套同一个
// 透视变换,等它接上变换、出了第一张图才露出来(约 2 帧,正好是最后一个关键帧停的时间),同一帧删掉光剑,换的那一下看不出来
QJ.MPMZ.tl.ex_cliuLightBurst = function (sword, st) {
    const cfg = QJ.MPMZ.tl.ex_cliuLight;
    const pose = {angle: st.from + st.dir * cfg.slash.span, scale: cfg.sweep.scale * (st.pdr || 1), key: st.key, front: st.front, shown: false};
    const burst = QJ.MPMZ.tl.ex_cliuLightFx('light-sword-burst', {rotate: true, removeOnEnd: true, ...QJ.MPMZ.tl.ex_cliuLightGripAt(1)}, {
        ...QJ.MPMZ.tl.ex_cliuLightHost(), imgRotation: ['R', 0, true], groupName: ['cliuLight', 'cliuLightBurst'],
        z: st.front ? 'W' : 'E', opacity: 0, existData: [{t: ['Time', cfg.sweep.burst + 20]}],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_cliuLightBurstTick]]
    });
    AudioManager.playSe({name: "Heal3", volume: 55, pitch: 130, pan: 0});
    if (!burst) {
        QJ.MPMZ.deleteProjectile('cliuLightSword', {d: [0, 10]});
        return;
    }
    burst._cliuBurst = pose;
    QJ.MPMZ.tl.ex_cliuLightPose(burst, pose, pose.angle, 1, pose.scale);
};
QJ.MPMZ.tl.ex_cliuLightBurstTick = function () {
    const st = this._cliuBurst;
    if (!st) return;
    QJ.MPMZ.tl.ex_cliuLightPose(this, st, st.angle, 1, st.scale);
    const fx = globalThis.ShiroinPixelFX, ready = !!QJ.MPMZ.tl.ex_cliuLightSprites.get(this) && (!fx || fx.elapsed(this) > 0);
    if (!st.shown && (ready || this.time > 8)) {
        st.shown = true;
        QJ.MPMZ.deleteProjectile('cliuLightSword', {d: [0, 0]});
    }
    this.opacity = st.shown ? 1 : 0;
};

// 出刀后第 since 帧该停在哪个关键帧:跟着刀光自己的时钟,刀光晚出图时剑就停在第一帧等它;刀光卡住时自己往下走,只晚 2 帧
QJ.MPMZ.tl.ex_cliuLightKeyAt = function (st, since) {
    const cfg = QJ.MPMZ.tl.ex_cliuLight, n = cfg.slash.keys.length, fx = globalThis.ShiroinPixelFX;
    let k = Math.floor((since - 2) / cfg.sweep.keyHold);
    const slash = st.slash != null ? $gameMap._mapBulletsQJ[st.slash] : null;
    // 读到的是刀光上一帧的时间,它本帧还要再走 1/60 秒才画出来;录制 30 帧/秒,一张图停两帧
    if (slash && !slash.dead && fx) k = Math.max(k, Math.floor((fx.elapsed(slash) + 1 / 60) * 30 + 1e-6));
    return Math.max(0, Math.min(n - 1, k));
};

// 十字中心离手的距离:录制里剑身朝右上(-45°),特效贴图沿这条轴偏出去,宿主的旋转、缩放、斜切会把它带到剑身方向上。
// k 是 0~1 的进度;满的时候地面距离 = sweep.grip
QJ.MPMZ.tl.ex_cliuLightGripAt = function (k) {
    const sw = QJ.MPMZ.tl.ex_cliuLight.sweep, d = sw.grip / sw.scale * k * Math.SQRT1_2;
    return {x: d, y: -d};
};
QJ.MPMZ.tl.ex_cliuLightGrip = function (bullet, k) {
    try { globalThis.ShiroinPixelFX?.set?.(bullet, QJ.MPMZ.tl.ex_cliuLightGripAt(k)); } catch (e) {}
};

// 到了第 k 个关键帧:判定扩到剑挥到的地方(判定带锐器标签 Sharp,扫过的草由草丛插件砍断);第二帧闪白,第三帧震屏、光剑碎成光粒子
QJ.MPMZ.tl.ex_cliuLightKey = function (sword, st, k) {
    const sl = QJ.MPMZ.tl.ex_cliuLight.slash;
    st.key = k;
    const hit = st.hit != null ? $gameMap._mapBulletsQJ[st.hit] : null;
    if (hit && !hit.dead) {
        const body = QJ.SAT.makePolygonCompound(hit.x, hit.y,
            QJ.MPMZ.tl.ex_cliuLightHitPolygons(st.from, st.from + st.dir * sl.span * sl.keys[k], st.pdr));
        if (body) {
            hit.QJBody = body;
            hit._qjKeepCustomCollisionBody = true;
        }
    }
    if (k === 1) $gameScreen.startFlash([255, 250, 235, 100], 10);
    if (k === sl.keys.length - 1) {
        $gameScreen.startShake(5, 9, 12);
        QJ.MPMZ.tl.ex_cliuLightBurst(sword, st);
        // 斩击结束
        QJ.MPMZ.tl.ex_cliuLightWear();
    }
};

// 斩击和剑痕的伤害。攻击次数 = 1 + 燕返斩(99)熟练度 + 攻速溢出的追加斩(和普攻同一个算法 ex_meleeCooldown),
// 公式里的攻击力按攻击次数翻倍;胁差(78)是装备的攻击效果,不算攻击次数
QJ.MPMZ.tl.ex_cliuLightDamage = function () {
    const {slash, scar} = QJ.MPMZ.tl.ex_cliuLight.damage, actor = $gameParty.leader();
    const times = 1 + (actor.hasSkill(99) ? actor.skillMasteryLevel(99) : 0) + QJ.MPMZ.tl.ex_meleeCooldown(actor.cnt).replayAttack;
    const vary = (value, variance) => Math.round(value * (1 - variance + 2 * variance * Math.random()));
    return {
        damage: Math.max(1, vary(slash.base + (actor.atk * times + actor.mat * slash.matRate) * slash.rate, slash.variance)),
        scarDamage: Math.max(1, vary(scar.base + actor.mat * scar.matRate, scar.variance)),
    };
};

// 斩击结束时固定扣耐久;和普通扣耐久一样,不可损坏、没有耐久的武器不扣,扣到 0 以下通知武器贴图坏掉
QJ.MPMZ.tl.ex_cliuLightWear = function () {
    const weapon = $gameParty.leader()?.equips()[0];
    if (!weapon || (weapon.baseItemId || weapon.id) !== 35 || weapon.unbreakable || !weapon.durability) return;
    weapon.durability -= QJ.MPMZ.tl.ex_cliuLight.sweep.wear;
    if (weapon.durability > 0) return;
    const id = $gameMap.getGroupBulletListQJ('playerWeaponImg')[0], bullet = id != null ? $gameMap._mapBulletsQJ[id] : null;
    if (bullet) bullet._broken = true;
};

// 判定的半径(草丛按判定砍,所以也是砍草的范围):从玩家中心到剑尖外 12 像素,整体按武器大小放大
QJ.MPMZ.tl.ex_cliuLightReach = function (pdr = 1) {
    const cfg = QJ.MPMZ.tl.ex_cliuLight;
    return (cfg.sweep.grip + cfg.length * cfg.sweep.scale + 12) * pdr;
};
// 判定的形状:半径 ex_cliuLightReach、地面角度 from 到 to 的椭圆扇形(竖直方向按透视压缩),拆成三角形
QJ.MPMZ.tl.ex_cliuLightHitPolygons = function (from, to, pdr = 1) {
    const cfg = QJ.MPMZ.tl.ex_cliuLight, R = QJ.MPMZ.tl.ex_cliuLightReach(pdr), k = cfg.slash.tilt, D = Math.PI / 180;
    const at = a => [R * Math.cos(a * D), R * k * Math.sin(a * D)];
    const n = Math.max(1, Math.ceil(Math.abs(to - from) / 10)), polygons = [];
    for (let i = 0; i < n; i++) {
        const a = at(from + (to - from) * i / n), b = at(from + (to - from) * (i + 1) / n);
        polygons.push(a[0] * b[1] - a[1] * b[0] > 0 ? [[0, 0], a, b] : [[0, 0], b, a]);
    }
    return polygons;
};

// 光剑在地面透视里的样子:剑身朝地面角度 angle,长度按透视压缩,宽度只跟着缩一部分(剑面朝着镜头;全不缩的话
// 朝身后时剑身短、护手长,像个大十字)。flat 为 0 时不压缩。
// 录制里剑身朝右上(-45°)。整个变换都写在宿主精灵上:QJ 每帧照 rotationImg、scaleX/Y 设旋转和缩放,不碰 skew,
// 斜切由这里补上(换 z 层时 QJ 只是把同一个精灵挪到别的容器)
QJ.MPMZ.tl.ex_cliuLightSprites = new WeakMap();
QJ.MPMZ.tl.ex_cliuLightPose = function (sword, st, angle, flat, scale) {
    const tilt = QJ.MPMZ.tl.ex_cliuLight.slash.tilt, D = Math.PI / 180, a = angle * D;
    const vx = Math.cos(a), vy = Math.sin(a) * (1 - flat * (1 - tilt));
    const f = Math.hypot(vx, vy), psi = Math.atan2(vy, vx), len = scale * f, wid = scale * (0.4 + 0.6 * f);
    // M = R(psi)·diag(len, wid)·R(45°):录制里的剑身先转到 x 轴,沿剑身压缩,再转到画面上的朝向
    const c = Math.SQRT1_2, cp = Math.cos(psi), sp = Math.sin(psi);
    const ax = (cp * len - sp * wid) * c, ay = (sp * len + cp * wid) * c;     // M·(1, 0)
    const bx = -(cp * len + sp * wid) * c, by = (cp * wid - sp * len) * c;    // M·(0, 1)
    const rot = Math.atan2(ay, ax);
    sword.rotationImg = rot / D;
    sword.scaleX = Math.hypot(ax, ay);
    sword.scaleY = Math.hypot(bx, by);
    const sprites = QJ.MPMZ.tl.ex_cliuLightSprites;
    let sprite = sprites.get(sword);
    if (!sprite || sprite._destroyed || !sprite.parent || sprite.data !== sword) {
        sprite = SceneManager._scene?._spriteset?.findBulletSpriteQJ?.(sword.index) || null;
        if (sprite) sprites.set(sword, sprite);
    }
    if (sprite) {
        const skew = rot + Math.PI / 2 - Math.atan2(by, bx);
        sprite.skew.x = Math.atan2(Math.sin(skew), Math.cos(skew));
    }
    // 玩家转身(出刀动作第 6 张,第二个关键帧)之后,剑身朝镜头那边时才放到身前;此前一直在身后(剑身有一部分被身体挡住)
    const front = st.key >= 1 && Math.sin(a) > 0.2;
    if (front !== st.front) {
        st.front = front;
        sword.changeAttribute('z', front ? 'W' : 'E');
    }
};

// 出刀:刀光(身后那半在 E、身前那半在 W;身前那半第二个关键帧才有东西,正好在玩家转身之后)、判定
QJ.MPMZ.tl.ex_cliuLightSwingStart = function (sword, st) {
    const cfg = QJ.MPMZ.tl.ex_cliuLight, sw = cfg.sweep, host = QJ.MPMZ.tl.ex_cliuLightHost;
    AudioManager.playSe({name: "剣を抜く", volume: 80, pitch: 100, pan: 0});
    AudioManager.playSe({name: "Slash10", volume: 70, pitch: 90, pan: 0});
    const options = QJ.MPMZ.tl.ex_cliuLightSlashOptions(st.left ? 'L' : 'R'), pdr = st.pdr || 1;
    QJ.MPMZ.tl.ex_cliuLightFx('light-slash-back', options,
        {...host(), scale: pdr, groupName: ['cliuLight', 'cliuLightSlash'], z: 'E', existData: [{t: ['Time', 60]}]});
    const slash = QJ.MPMZ.tl.ex_cliuLightFx('light-slash', options,
        {...host(), scale: pdr, groupName: ['cliuLight', 'cliuLightSlash'], z: 'W', existData: [{t: ['Time', 60]}]});
    st.slash = slash ? slash.index : null;
    // 判定:先放占位的小圆,关键帧里换成扇形;生成这一帧不检测(扇形还没换上)。斩击和剑痕爆炸的伤害出刀时就算好
    const {damage, scarDamage} = QJ.MPMZ.tl.ex_cliuLightDamage();
    const hit = QJ.MPMZ.Shoot({
        ...host(), img: 'null1', groupName: ['cliuLight', 'cliuLightHit', 'Sharp'], opacity: 0, z: 'W', collisionBox: ['C', 1],
        existData: [
            {t: ['Time', cfg.slash.keys.length * sw.keyHold + 8]},
            // 砍中还活着的敌人留下光之剑痕(控住、到点炸开)。被控住时击退会卡在半空,所以不击退
            {t: ['G', ['"enemy"', '"object"']], a: ['F', QJ.MPMZ.tl.ex_cliuLightHitEnemy, [damage, scarDamage]], p: [-1, false, true], c: ['T', 1, 0, false]},
            {t: ['B', 'enemyBullet'], p: [-1, false, true, QJ.MPMZ.tl.ex_weaponParry], c: ['T', 1, 0, false]}
        ]
    });
    st.hit = hit ? hit.index : null;
    $gameScreen.startShake(4, 9, 8);
};

//-----------------------------------------------------------------------------
// 光之剑痕:横扫砍中、这一刀没打死的敌人身上留一道光的伤口。像冻结一样计 _IsDisabledCounter,强制控住 scar.time 帧;
// 到点(特效 light-scar 自己的时钟走到 burstAt 秒;没有 PixelFX 时按帧数)炸开,打一次魔法伤害:入口 B、玩家伤害、
// 不扣耐久、不附加异常,伤害出刀时就按那一刀算好。目标先死了、消失了,剑痕淡掉不炸。一个目标同时只有一道。
// 剑痕跟着碰撞箱中心走(ex_swordScarPos,跳跃、飘浮也跟得上),大小按碰撞箱,随机倾斜一点。免疫异常的目标不被控住,照样会炸
//-----------------------------------------------------------------------------
// 横扫判定命中:先照常结算这一刀,没打死就留剑痕(QJ 在参数后面追加 {target, ...})
QJ.MPMZ.tl.ex_cliuLightHitEnemy = function (damage, scarDamage, ctx) {
    // 魔法伤害:紫字、减魔抗(吃玩家的魔抗穿透)。耐久在斩击结束时一次扣掉(ex_cliuLightWear),
    // 公式里已经算了魔法强度,不再加附魔之刃
    const result = QJ.MPMZ.tl.ex_toEnemyAttack.call(this, damage,
        {weaponAttack: true, magicAttack: true, noDurLoss: true, noEnchantedBlade: true}, ctx);
    const target = ctx?.target;
    if (target && result?.outcome === 'hit' && !result.killed) QJ.MPMZ.tl.ex_cliuLightScarApply(target, scarDamage);
    return result;
};

QJ.MPMZ.tl.ex_cliuLightScarApply = function (target, damage) {
    const cfg = QJ.MPMZ.tl.ex_cliuLight.scar;
    if (!(target instanceof Game_Event) || target._erased || !target._groupListQJ?.includes('"enemy"')) return;
    const id = target._eventId, group = 'cliuLightScar' + id;
    if ($gameMap.getGroupBulletListQJ(group).some(index => !$gameMap.bulletQJ(index)?.dead)) return;
    if (target.drill_COET_hasTag("免疫异常")) QJ.MPMZ.tl.ex_enemyStatusImmuneHint.call(target);
    else target._IsDisabledCounter = (target._IsDisabledCounter || 0) + cfg.time;
    // 碰撞箱中心相对脚底的偏移,减掉跳跃高度,半空中被砍也不会偏
    const x = target.screenBoxXShowQJ() - target.screenX();
    const y = target.screenBoxYShowQJ() - target.screenY() - target.jumpHeight();
    const body = target._boxBodyQJ, area = !body ? cfg.baseArea : body.type === 1 ? body.w * body.h : Math.PI * body.r * body.r;
    const scale = Math.max(cfg.minScale, Math.min(cfg.maxScale, cfg.scale * Math.sqrt(area / cfg.baseArea)));
    const params = {
        groupName: ['cliuLightScar', group], cliuScar: {id, damage, burst: false},
        position: [['S', `QJ.MPMZ.tl.ex_swordScarPos(${id},'x',${x})`], ['S', `QJ.MPMZ.tl.ex_swordScarPos(${id},'y',${y})`]],
        initialRotation: ['S', 0], imgRotation: ['S', (Math.random() * 2 - 1) * cfg.tilt],
        moveType: ['D', true], collisionBox: ['C', 1],
        existData: [
            {t: ['S', `!$gameMap.event(${id}) || $gameSelfSwitches.value([$gameMap.mapId(), ${id}, 'D'])`, true], d: [0, 20]},
            {t: ['Time', cfg.time + 90], d: [0, 0]}
        ],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_cliuLightScarTick]]
    };
    const fx = globalThis.ShiroinPixelFX, seed = cfg.seeds[Math.randomInt(cfg.seeds.length)];
    try {
        if (fx?.shoot && fx.shoot('light-scar', {seed, scale, rotate: true, removeOnEnd: true, stream: true}, params)) return;
    } catch (error) {
        console.warn('[光之剑痕] 特效启动失败', error);
    }
    QJ.MPMZ.Shoot({...params, img: 'null1'});
};

// 剑痕每帧:特效播到炸开的那一刻结算(读到的是上一帧的时间,本帧还要再走 1/60 秒);录制卡住时到点后 30 帧也照样炸
QJ.MPMZ.tl.ex_cliuLightScarTick = function () {
    const st = this.data?.cliuScar;
    if (!st || st.burst) return;
    const cfg = QJ.MPMZ.tl.ex_cliuLight.scar, fx = globalThis.ShiroinPixelFX;
    const shown = this.data.extra?.pixelFX && fx ? fx.elapsed(this) + 1 / 60 : this.time / 60;
    if (shown < cfg.burstAt && this.time < cfg.time + 30) return;
    st.burst = true;
    QJ.MPMZ.tl.ex_cliuLightScarBurst(this, st);
};

QJ.MPMZ.tl.ex_cliuLightScarBurst = function (bullet, st) {
    const target = $gameMap.event(st.id);
    if (!target || target._erased || $gameSelfSwitches.value([$gameMap.mapId(), st.id, 'D'])) return;
    AudioManager.playSe({name: "Saint3", volume: 55, pitch: 115 + Math.randomInt(20), pan: 0});
    $gameScreen.startShake(2, 8, 8);
    QJ.MPMZ.tl.ex_damageEnemy.call(bullet, target, st.damage,
        {magicAttack: true, noDurLoss: true, specifyAddedStatus: true, addedStatusType: 0});
};

// 收尾:光剑淡出,放下架势,恢复操作
QJ.MPMZ.tl.ex_cliuLightReleaseEnd = function () {
    QJ.MPMZ.deleteProjectile('cliuLightBarrier', {d: [0, 0]});
    QJ.MPMZ.deleteProjectile('cliuLightCharge', {d: [0, 0]});
    QJ.MPMZ.deleteProjectile('cliuLightChargeCore', {d: [0, 0]});
    QJ.MPMZ.deleteProjectile('cliuLightHit', {d: [0, 0]});
    // 只让宿主淡出,特效挂在它的精灵上一起淡;先 stop 特效会当场切掉
    QJ.MPMZ.deleteProjectile('cliuLightSword', {d: [0, 20]});
    // 架势是简单状态节点,它关掉了自动动作;重新打开,站立/走路照常接管
    $gamePlayer.drill_EASe_stopAct();
    $gamePlayer.drill_EASA_setEnabled(true);
    $gameSystem._drill_PAlM_enabled = true;
    // 斩击完了,重建武器栏:加护已经没了,图标离开滤镜层显出原样
    QJ.MPMZ.tl.ex_cliuLightRebuildWeaponIcon();
};

// 解放按钮:装备 35 号时武器栏左侧斜放一把光剑,点它(PC 另外可按 E)发动 166 号公共事件。
// 由 35 号武器的 Custom While Equipped Eval 调用(换上武器、每次进深渊地图都会调),每次重建;
// 之后按钮每帧自己刷新,武器换下、这一把失去光之加护时自己消失
QJ.MPMZ.tl.ex_cliuLightButton = function () {
    QJ.MPMZ.deleteProjectile('cliuLightButton');
    const weapon = $gameParty.leader()?.equips()[0];
    if (!weapon || (weapon.baseItemId || weapon.id) !== 35 || QJ.MPMZ.tl.ex_cliuLightReleased(weapon)) return;
    const cfg = QJ.MPMZ.tl.ex_cliuLight.button, zoom = $gameScreen.zoomScale(), mobile = Utils.isMobileDevice();
    QJ.MPMZ.Shoot({
        groupName: ['cliuLightButton'], img: cfg.img,
        position: [['S', cfg.x / zoom], ['S', cfg.y / zoom]],
        initialRotation: ['S', 0], imgRotation: ['F'], scale: 1 / zoom,
        collisionBox: ['C', 8], opacity: 1, immuneTimeStop: true, onScreen: true,
        // 武器栏图标在 55 号无影剑下藏进滤镜层;按钮是解放出来的光,照常显示
        z: 'A', moveType: ['S', 0], existData: [],
        extra: {cliuLightButton: {mobile, initialZoom: zoom}},
        moveF: [[1, 0, QJ.MPMZ.tl.ex_cliuLightButtonTick]]
    });
};

// 指针在不在按钮上:按 HUD 的屏幕坐标算,悬停放大不改变范围。
// 不带参数时给普攻防误触用:在按钮上按下去之后,一直按着也算,免得松手前挪出去变成普攻
QJ.MPMZ.tl.isPointerOverCliuLightButton = function (bullet) {
    const capture = !bullet;
    if (!bullet) {
        const id = $gameMap.getGroupBulletListQJ('cliuLightButton')[0];
        bullet = id === undefined ? null : $gameMap.bulletQJ(id);
    }
    if (!bullet || bullet.dead || !bullet.data.extra?.cliuLightButton) return false;
    const mobile = bullet.data.extra.cliuLightButton.mobile;
    if (capture && bullet._cliuClickCaptured && (mobile ? TouchInput.isPressed() : TouchInput.drill_isLeftPressed())) return true;
    if (!SceneManager._scene?._spriteset || SceneManager.isSceneChanging()) return false;
    const cfg = QJ.MPMZ.tl.ex_cliuLight.button, half = cfg.hit[mobile ? 1 : 0];
    const pointer = mobile ? TouchInput : TouchInput.drill_COI_getMousePos();
    return Math.abs(pointer.x - cfg.x) <= half && Math.abs(pointer.y - cfg.y) <= half;
};

// 按钮每帧:钉在 HUD 上、E 提示、悬停放大、点击/按键发动
QJ.MPMZ.tl.ex_cliuLightButtonTick = function () {
    if (this.dead) return;
    const weapon = $gameParty.leader()?.equips()[0];
    if (!weapon || (weapon.baseItemId || weapon.id) !== 35 || QJ.MPMZ.tl.ex_cliuLightReleased(weapon)) {
        this.setDead();
        return;
    }
    const cfg = QJ.MPMZ.tl.ex_cliuLight.button, options = this.data.extra.cliuLightButton, mobile = options.mobile;
    // 同米斯特汀按钮:每帧抵消地图缩放、镜头偏移和滚动,维持固定的 HUD 坐标和屏幕尺寸
    const zoom = $gameScreen.zoomScale(), parent = SceneManager._scene?._spriteset;
    const displayX = $gameMap.displayX() * QJ.tileSize, displayY = $gameMap.displayY() * QJ.tileSize;
    this._x = this.x = (cfg.x - (parent?.x || 0)) / zoom + displayX;
    this._y = this.y = (cfg.y - (parent?.y || 0)) / zoom + displayY;
    this._orginDisplayX = displayX;
    this._orginDisplayY = displayY;
    if (!mobile) {
        // E 提示和米斯特汀按钮共用一套;它按图标帧大小摆位置,图还没载入时会摆错,这里直接放到右下角
        // (按钮图 64 格、缩放 1/zoom,子节点坐标就是屏幕像素)
        QJ.MPMZ.tl.updateMistilteinnKeyHint.call(this);
        this._mistilteinnHintSprite?._mistilteinnKeyHint?.position.set(36, 36);
    }
    if (this._cliuClickCaptured && !(mobile ? TouchInput.isPressed() : TouchInput.drill_isLeftPressed())) {
        this._cliuClickCaptured = false;
    }
    const previousZoom = this._cliuZoom || options.initialZoom || zoom, zoomChanged = previousZoom !== zoom;
    this._cliuZoom = zoom;
    const hovered = QJ.MPMZ.tl.isPointerOverCliuLightButton(this);
    if (hovered !== !!this._cliuHovered || zoomChanged) {
        // 从当前大小过渡,快速移入移出也连续
        const current = this.scaleX * previousZoom / zoom, target = (hovered ? cfg.hover : 1) / zoom;
        this.timelineEffectList.B.length = 0;
        this.changeAttribute('scale', `0|${current}~10/${target}~9999999|${target}`);
    }
    this._cliuHovered = hovered;
    const clicked = hovered && (mobile ? TouchInput.isTriggered() : TouchInput.drill_isLeftTriggered());
    const keyed = !mobile && Input.drill_isKeyTriggered('e');
    if (!clicked && !keyed) return;
    if (clicked) this._cliuClickCaptured = true;
    // 演出中(166 号用 lockFlow,入队当帧 isEventRunning 就为真,连按不会排进两次)、换图、死亡、举物、
    // 其他动作(EASA 关着)、不在深渊时不发动
    if (SceneManager.isSceneChanging() || $gameMap.isEventRunning() || $gamePlayer.isTransferring()
        || QJ.MPMZ.tl.ex_playerAntiClickDetection('itemUsing')) return;
    $gameMap.steupCEQJ(166, 1, {lockFlow: true});
};
// 克里乌之光结界解放实现结束。
