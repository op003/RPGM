//=============================================================================
//
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][远程武器-弓]
 * @author 仇九
 *
 * @help 
 * 
 *
 */
//=============================================================================
//
//=============================================================================

//=============================================================================
//弓箭
//=============================================================================

QJ.MPMZ.tl.ex_playerBowAttackCheck = function() {
	
     $dataMap.disableDashing = false;
	 $gamePlayer.drill_EASA_setEnabled( true );
	 let bow = $gameParty.leader().equips()[0];
	 if(!bow) return;
	 let weaponType = bow.wtypeId;
	 if (weaponType !== 3) return;	 
	 
	 if($gameMap.getGroupBulletListQJ('playerBow').length > 0) return;
     // 拉弓状态（94）解除时会把移速打回走路的 8；闪步途中松手的话，闪步剩下的那段照原来的速度跑完
     const senpoSpeed = $gameParty.leader().isStateAffected(63) ? $gamePlayer._moveSpeed : null;
     $gameParty.leader().removeState(94);
     if (senpoSpeed !== null) $gamePlayer._moveSpeed = senpoSpeed;
	 destroyTemporaryBar(-1);	   
       QJ.MPMZ.Shoot({
            groupName: ['playerBow','attackMonitoring'],
            position: [['P'], ['P']],
            initialRotation: ['S',0],
            moveType: ['B',-1],
			opacity:0,
			collisionBox:['C',1],
            existData: [
            ],          
            moveF: [
			[2,2,QJ.MPMZ.tl.ex_playerBowAttackTypeCheck],
            //[2,2,QJ.MPMZ.tl.ex_playerSpecialAttackTrigger],
            ],
			moveJS: [
				[2, 2, "$gamePlayer._directionFix = false"]
			]
        });
	
};

//弓攻击行为检测
QJ.MPMZ.tl.ex_playerBowAttackTypeCheck = function() {
	const player = $gameParty.leader();
	const bow = player.equips()[0];
	if (bow?.wtypeId !== 3) {
		// 检测到装备的不是弓
		this.setDead({t:['Time',0]});	
		return;		
	}
	let GamepadsAttack = false;
	let isMobileDevice = Utils.isMobileDevice();
	let isLeftSkill,isRightSkill;
	// 手柄检测
	if ( navigator.getGamepads() && navigator.getGamepads()[0] !== null ) {
		$gamePlayer._directionFix = false;
		GamepadsAttack = Input.drill_isPadPressed('右摇杆上') || Input.drill_isPadPressed('右摇杆下') || Input.drill_isPadPressed('右摇杆左') || Input.drill_isPadPressed('右摇杆右');
		QJ.MPMZ.tl.ex_GamepadsChangePlayerDirection();
	}

	isRightSkill = isMobileDevice ? $gameMap.chahuiMapTemp?.bowChargedAttack : TouchInput.drill_isRightPressed();
	isLeftSkill  = isMobileDevice ? $gameMap.chahuiMapTemp?.bowAttack : TouchInput.drill_isLeftPressed();

	if (isRightSkill) {
		if ( QJ.MPMZ.tl.ex_playerAntiClickDetection("normalAttack") )  return;
		QJ.MPMZ.tl.ex_chargedBowDraw();
		this.setDead({t:['Time',0]});	
		return;
	}

	if ( isLeftSkill || GamepadsAttack) {
        if (window.isHoveringHotbar?.()) return;
		if ( QJ.MPMZ.tl.ex_playerAntiClickDetection("normalAttack") )  return;
		if (SLGSceneFreeExploration.Buttons.isPointerOverButton()) return;
		QJ.MPMZ.tl.ex_bowReady(GamepadsAttack);
		this.setDead({t:['Time',0]});	
		return;
	}
   
};	
	

//左键拉弓
QJ.MPMZ.tl.ex_bowReady = function (GamepadsAttack) {

    $dataMap.disableDashing = true;
    if ($gamePlayer?._drill_EASe_controller !== undefined) {
        $gamePlayer.drill_EASe_setSimpleStateNode(["弓箭蓄力"]);
    }

    // ==================== 拉弓音效(随机音高) ====================
    AudioManager.playSe({
        name: "弓を引き絞る1",
        volume: 90,
        pitch: Math.randomInt(20) + 90,
        pan: 0
    });

    // ==================== 计算射击间隔 ====================
    const leader = $gameParty.leader();
    $gameMap.chahuiMapTemp = $gameMap.chahuiMapTemp || {};
    $gameMap.chahuiMapTemp.normalBowAttack = true;
    leader.addState(94);

    // ==================== 根据操作方式决定瞄准模式 ====================
    let iniRotation = ['M'];  
    if (Utils.isMobileDevice()) {
        iniRotation = ['S', "Input._pressAngle['ok']?Input._pressAngle['ok']:0"];
    }
    if (GamepadsAttack) {
        iniRotation = ['S', 'QJ.MPMZ.tl.ex_gamepadsCheckDirection()'];
    }

    // ==================== 武器贴图路径 ====================
    const weaponImage = `weapon/weapon${leader.equips()[0].baseItemId}`;

    // bowDrawing：拉弓中的弓体（左键、右键都有），闪步认它放行（见 ex_senpo）
    const bowReady = QJ.MPMZ.Shoot({
        groupName: ['playerBullet', 'playerSkill', 'weaponMarker', 'bowDrawing'],
        img: weaponImage,
        scale: 1,
        position: [['P'], ['P']],
        initialRotation: iniRotation,
        imgRotation: ['F'],
        moveType: ['D', true],
        anchor: [0.5, 1],
        blendMode: 0,
        z: "W",
        collisionBox: ['C', 5],
        existData: [
            { t: ['S', '$gameParty?.leader()?.equips()?.[0]?.wtypeId !== 3', true] },
            {
                t: ['S', '$gameMap.regionId(Math.floor($gamePlayer.centerRealX()), Math.floor($gamePlayer.centerRealY())) === 8', true],
                a: ['S', '$gamePlayer.drill_EASA_setEnabled( true )']
            },
        ],
        moveF: [
            [45, 0, QJ.MPMZ.tl.ex_shootArrows, [GamepadsAttack]],
			[4, 4, QJ.MPMZ.tl.ex_checkBowAlignment]
        ],
        deadJS: ["QJ.MPMZ.tl.ex_playerBowAttackCheck()"] // 重置监听器
    });

    // ==================== 终止条件:依设备类型注入 ====================
    if (Utils.isMobileDevice()) {
        // 移动端
        bowReady.addExistData({ t: ['S', '!$gameMap.chahuiMapTemp?.bowAttack', true] });
    } else {
        // PC 端:松开左键则停止
        bowReady.addExistData({ t: ['S', '!TouchInput.drill_isLeftPressed()', true] });
    }
    // ==================== 手柄模式额外处理 ====================
    if (GamepadsAttack) {
        const padReleasedExpr = [
            "Input.drill_isPadPressed('右摇杆上')",
            "Input.drill_isPadPressed('右摇杆下')",
            "Input.drill_isPadPressed('右摇杆左')",
            "Input.drill_isPadPressed('右摇杆右')"
        ].join('||');

        // 任一摇杆方向松开 → 停止蓄力
        bowReady.addExistData({ t: ['S', padReleasedExpr, false] });
        bowReady.addMoveData('F', [4, 4, QJ.MPMZ.tl.ex_checkBowAlignment], [GamepadsAttack]);
    }
};

//手柄状态校准弓箭Z轴
QJ.MPMZ.tl.ex_gamepadsCheckDirection = function(change) {
   if (change) {
    var up    = Input.drill_isPadPressed('左摇杆上');
    var down  = Input.drill_isPadPressed('左摇杆下');
    var left  = Input.drill_isPadPressed('左摇杆左');
    var right = Input.drill_isPadPressed('左摇杆右');	   
   } else {
    var up    = Input.drill_isPadPressed('右摇杆上');
    var down  = Input.drill_isPadPressed('右摇杆下');
    var left  = Input.drill_isPadPressed('右摇杆左');
    var right = Input.drill_isPadPressed('右摇杆右');
   }
    var isPadPressed = up || down || left || right;
    if (isPadPressed) {
        // 上下优先判断
        if (up) {
            if (left) {
                return 315;	  // ↖(上左)
            } else if (right) {
                return 45;	// ↗(上右)
            } else {
                return 0;	// ↑(上)
            }
        } else if (down) {
            if (left) {
                return 225;	// ↙(下左)
            } else if (right) {
                return 135;	// ↘(下右)
            } else {
                return 180;	// ↓(下)
            }
        } else {
            // 这里说明既没上也没下，但检测到左右
            if (left) {
                return 270;	// ←(左)
            } else if (right) {
                return 90;	// →(右)
            }
        }
    } else {
		return 0;
	}
};

//校准弓箭Z轴
QJ.MPMZ.tl.ex_checkBowAlignment = function(GamepadsAttack) {

    if (GamepadsAttack) {
		QJ.MPMZ.tl.ex_GamepadsChangePlayerDirection();
	}

	if (this.rotationImg <= 90 || this.rotationImg >= 270) {
	this.changeAttribute("z","E");
	} else {
	this.changeAttribute("z","W");
	}
	
	if ($gameVariables.value(129) >= 60 && TouchInput.drill_isRightPressed()){ 
	var red = $gameVariables.value(129) - 45;
	this.changeAttribute("tone",[red,0,0,0]);
	}
	// 防止玩家被锁视角
	$gamePlayer._directionFix = false;
}

// 弓武器通用耐久度结算
QJ.MPMZ.tl.ex_consumeBowDurability = function (weaponDamage, extraCount = 0) {
    const leader = $gameParty.leader();
    const weapon = leader.equips()[0];
    if (!weapon) return;
 
    let durabilityDamage = weaponDamage;
    if (durabilityDamage < 0) durabilityDamage = 0;
	// 减少耐久损耗
    if (leader.hasSkill(30)) {
        const reduction = Math.max(0, (100 - leader.skillMasteryLevel(30)) / 100);
        durabilityDamage *= reduction;
    }
 
    // 扣耐久
    weapon.durability -= Math.floor(durabilityDamage);
    if (extraCount > 0) {
		// 连发箭也会扣除耐久度
		weapon.durability -= Math.floor(durabilityDamage * 0.66 * extraCount);
	} 
    // 武器破损处理
    if (weapon.durability <= 0) {
        const weaponBullets = $gameMap.getGroupBulletListQJ('playerWeaponImg');
        if (weaponBullets.length > 0) {
            const bulletId = weaponBullets[0];
            $gameMap._mapBulletsQJ[bulletId]._broken = true;
        }
    }
};

// 箭矢飞行速度（QJ DEFrame 写法）：初速 start 在 frames 帧内减到 cruise，之后保持。
// rate 是快放倍率（吸到血的血箭）：速度 ×rate、减速时间 ÷rate；飞行时间等帧数用 ex_arrowFrames 一起 ÷rate，弹道和射程不变。
// rate 为 1 时和原来手写的字符串逐字相同
QJ.MPMZ.tl.ex_arrowSpeed = function (start, cruise, frames, rate = 1) {
    const v = n => +(n * rate).toFixed(2);
    return `0|${v(start)}~${QJ.MPMZ.tl.ex_arrowFrames(frames, rate)}/${v(cruise)}~999|${v(cruise)}`;
};
// 按快放倍率换算的帧数（飞行时间、出手后不查墙的宽限）
QJ.MPMZ.tl.ex_arrowFrames = function (frames, rate = 1) {
    return Math.max(1, Math.round(frames / rate));
};
// 吸到血的左键血箭快放几倍（追踪时的速度一起乘）：飞得更快，射程不变
QJ.MPMZ.tl.ex_bloodArrowSpeedRate = 2;

// 86 号连发：这一发额外多射几支（触发几率按熟练度和幸运，触发时多 1~4 支）。
// 左键在发射那一刻判定；蓄力箭在拉弓开始时判定一次、记在弓上（_extraVolley），血狩拉弓吸血按它分摊，松手时不再重掷
QJ.MPMZ.tl.ex_bowExtraVolley = function (leader = $gameParty.leader()) {
    if (!leader.hasSkill(86)) return 0;
    const chance = (0.1 + 0.08 * leader.skillMasteryLevel(86)) * 1.2 * QJ.MPMZ.tl.randHighByLuckSmooth(leader.luk);
    return Math.random() < chance ? 1 + Math.randomInt(4) : 0;
};

// 左键的普通射击箭矢
QJ.MPMZ.tl.ex_shootArrows = function (GamepadsAttack) {
    // 冷却时间   
    this._coolDown = this._coolDown || 0;	
    if (this._coolDown > 0) {
        this._coolDown -= 1;
        return;
    }
    const leader = $gameParty.leader();
    const weapon = leader.equips()[0];
    // ==================== 角色动作 + 射箭音效 ====================
    $gamePlayer.drill_EASe_stopAct();
    $gamePlayer.drill_EASe_setAct("弓箭射击");
    AudioManager.playSe({
        name: "弓矢を放つ",
        volume: 90,
        pitch: Math.randomInt(40) + 81,
        pan: 0
    });
    // ==================== 基础参数 ====================
    const weaponImage = `weapon/weaponBullet${weapon.baseItemId}`;
    const baseDamage = chahuiUtil.getVarianceDamage(1);
    const extraCount = leader.skillMasteryLevel(99);   // 连发箭
    const extra = QJ.MPMZ.tl.ex_bowExtraVolley(leader);  // 86 号连发多出的箭：先判定，血箭按总支数吸血
    let afterImage = null;
    let weaponDamage = baseDamage;
    let speedRate = 1;
    // ==================== 血箭:自损 + 加伤 + 加速 ====================
    // 每发吸 3% 最大 HP（连发箭按支数加倍，86 号多出的箭也算），至少给玩家留 1 点 HP。吸到了：红色拖尾、加伤、整体加速；
    // HP 不足 2 吸不到：就是普通箭。当场扣血：留 1 点的判断和扣血在同一刻，高攻速连射时才不会叠过头
    if (leader.hasSkill(53) && leader.hp >= 2) {
        const share = 1 + extraCount + extra;
        const cost = Math.min(Math.round(leader.mhp * 0.03) * share, leader.hp - 1);
        if (cost > 0) {
            QJ.MPMZ.tl.ex_playerSelfDamage(cost);   // 算作受伤（触发受击装备效果），不经过护盾
            afterImage = ['#ff0000', '0|1~10/0', 10, 3];
            weaponDamage = baseDamage + Math.round(4 * cost / share);   // 吸不满时按吸到的比例加伤
            speedRate = QJ.MPMZ.tl.ex_bloodArrowSpeedRate;   // 快放：更快飞到同一个射程
        }
    }
 
    // ==================== 瞄准模式 ====================
    // ★Shiroin: 必须每次返回【全新数组】，不能把同一个数组喂给两次发射。
    //   QJ.MPMZ.Shoot 会就地改写传进去的 initialRotation：
    //   model.initialRotationExtra 里 `value[0] = Number(eval(value[1]))`，
    //   主箭射完后数组就从 ['S',表达式] 变成 [算好的角度数字, 表达式]。
    //   再把它交给 Shooter_ArcRange，getRotationAddValueIndex 拿 value[0] 做 switch
    //   已经匹配不到 'S'/'M' → 返回 -1 → 走进"当成数字直接相加"的分支
    //   （数组 + 数字 = 字符串拼接）→ 角度变成垃圾值，表现为固定朝 0 度。
    const makeAimRotation = () => Utils.isMobileDevice()
        ? ['S', "Input._pressAngle['ok']?Input._pressAngle['ok']:0"]
        : ['M'];
    let iniRotation = makeAimRotation();
    // if (GamepadsAttack) iniRotation = ['S', 'QJ.MPMZ.tl.ex_gamepadsCheckBowAlignment()'];
    // ==================== 主箭弹幕 ====================
    let PenCount = leader._defPenCount || 0;
	const speed = QJ.MPMZ.tl.ex_arrowSpeed(13 + PenCount * 2, 8, 60, speedRate);
    const trackingSpeed = 10 * speedRate;   // ex_projectileTrackingEffect 追踪时的速度（默认 10）
    const life = QJ.MPMZ.tl.ex_arrowFrames(120, speedRate);     // 飞行时间：快放时缩短，射程不变
    const wallGrace = QJ.MPMZ.tl.ex_arrowFrames(10, speedRate); // 出手后这么多帧不查 255 区域（同样按距离不变）
    const arrowConfig = {
        groupName: ['playerBullet'],
        collisionBox: ['auto'],
        img: weaponImage,
        moveType: ['S', speed],
        trackingSpeed,
        position: [['P'], ['P']],
        initialRotation: iniRotation,
        imgRotation: ['F'],
        afterImage,
		z:15,
        existData: [
            { t: ['Time', life] },
            { t: ['R', [255]], c: ['S', `this.time > ${wallGrace}`] },
            {
                t: ['G', ['"enemy"', '"object"']],
                a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, { noDurLoss: true, weaponAttack: true }]],
                p: [PenCount, false, true]
            },
        ]
    };
    const Arrows = QJ.MPMZ.Shoot(arrowConfig);
    if (!Arrows) return;
    // 追踪效果
    if (leader.hasSkill(41)) {
        Arrows.addMoveData("F", [0, 4, QJ.MPMZ.tl.ex_projectileTrackingEffect]);
    }
    // ==================== 连发箭:弧形扇射 ====================
    let extraArrows = [];
    if (extraCount > 0 || extra > 0) {
        extraArrows = QJ.MPMZ.Shooter_ArcRange(
            makeAimRotation(),
            {
                groupName: Arrows.data.groupName,
                collisionBox: ['auto'],
                img: weaponImage,
                moveType: ['S', speed],
                trackingSpeed,
                position: [['P'], ['P']],
                initialRotation: makeAimRotation(),
                imgRotation: ['F'],
                subBullet: true,
				z:15,
                moveF: Arrows.data.moveF,
                existData: [
                    { t: ['Time', life] },
                    { t: ['R', [255]], c: ['S', `this.time > ${wallGrace}`] },
                    {
                        t: ['G', ['"enemy"', '"object"']],
                        a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, { noDurLoss: true, weaponAttack: true }]],
                        p: [PenCount, false, true]
                    },
                ],
            },
            -20, 20, extraCount + extra, 15, 1, 1
        );
    }
    // 元素箭（攻击附加冰结等）：主箭与连发箭各自带着箭头雾飞行。连发箭会复制主箭的分组与 moveF，
    // 所以等全部射出后再逐支挂载，避免副箭继承出第二个发射器。
    QJ.MPMZ.tl.ex_elementArrow.attachAll([Arrows, ...extraArrows], weaponDamage);
    // ==================== 耐久度结算 ====================
    QJ.MPMZ.tl.ex_consumeBowDurability?.(weaponDamage, extraCount);
    // ==================== 下次攻击 CD 结算 ====================
    // 攻速 cnt 分两段计算,在 cnt=0 处衔接:
    //   正攻速(cnt ≥ 0):指数加速,快速逼近极限
    //     cnt = 1   → 90/30   = 3 帧(最快)
    //     cnt = 0.5 → 90/5.48 ≈ 16 帧
    //     cnt = 0   → 90/1    = 90 帧(基准)
    //   负攻速(cnt < 0):线性衰减,避免 CD 暴涨产生"卡 bug"错觉
    //     每 -1.0 攻速增加 180 帧
    //     cnt = -0.5 → 90 + 90  = 180 帧
    //     cnt = -1.0 → 90 + 180 = 270 帧
    const MAX_DPS_MULTIPLIER = 30;        // 正攻速:cnt=1 时的倍率基数
    const BASE_INTERVAL = 90;             // cnt=0 的基准 CD
    const NEGATIVE_SLOPE = 180;           // 负攻速:每 -1.0 攻速增加的帧数
    const MIN_INTERVAL = 3;               // 下限:防超高攻速算出过小/为 0

    const cnt = leader.cnt;
    const rawInterval = cnt >= 0
        ? Math.round(BASE_INTERVAL / Math.pow(MAX_DPS_MULTIPLIER, cnt))   // 指数加速
        : Math.round(BASE_INTERVAL - cnt * NEGATIVE_SLOPE);              // 线性衰减(cnt 为负)

    const intervalTime = Math.max(rawInterval, MIN_INTERVAL);

    this._coolDown = intervalTime;
};

//右键蓄力拉弓
QJ.MPMZ.tl.ex_chargedBowDraw = function () {
 
    const leader = $gameParty.leader();
    // ==================== 状态初始化 ====================
    leader.addState(94);
    $gameVariables.setValue(129, 0);          // 蓄力进度变量清零
    $dataMap.disableDashing = true;
    if ($gamePlayer?._drill_EASe_controller !== undefined) {
        $gamePlayer.drill_EASe_setSimpleStateNode(["弓箭蓄力"]);
    }
    // 创建蓄力进度条
    createTemporaryBar(-1, 129, 300, { offsetY: 64, radius: 20, lineWidth: 6, shape: 'circle' });
    // ==================== 拉弓音效(随机音高) ====================
    AudioManager.playSe({
        name: "弓を引き絞る1",
        volume: 90,
        pitch: Math.randomInt(20) + 90,
        pan: 0
    });
    // ==================== 武器贴图 ====================
    const weaponImage = `weapon/weapon${leader.equips()[0].baseItemId}`;
    // ==================== 瞄准模式 ====================
    let iniRotation = ['M'];
    if (Utils.isMobileDevice()) {
        iniRotation = ['S', "Input._pressAngle['ok']?Input._pressAngle['ok']:0"];
    }	
    // ==================== 蓄力期间的弓体弹幕 ====================    
    // bowDrawing：拉弓中的弓体，闪步认它放行，闪步途中照常蓄力（见 ex_senpo）
    const bowReady = QJ.MPMZ.Shoot({
        groupName: ['playerBullet', 'playerSkill', 'chargedBow', 'bowDrawing'],
        img: weaponImage,
        scale: 1,
        position: [['P'], ['P']],
        initialRotation: iniRotation,
        imgRotation: ['F'],
        moveType: ['D', true],
        anchor: [0.5, 1],
        blendMode: 0,
        z: 15,
        collisionBox: ['C', 5],
        existData: [
            // 武器切换为非弓 → 中断蓄力
            { t: ['S', '$gameParty?.leader()?.equips()?.[0]?.wtypeId !== 3', true] },
            // 在水域中断蓄力
            {
                t: ['S', '$gameMap.regionId(Math.floor($gamePlayer.centerRealX()), Math.floor($gamePlayer.centerRealY())) === 8', true],
                a: ['S', '$gamePlayer.drill_EASA_setEnabled( true )']
            },
        ],
        moveF: [
            [4, 4, QJ.MPMZ.tl.ex_checkBowAlignment]
        ],
        moveJS: [
            // 每 10 帧累加蓄力值
            // 攻速 cnt 影响蓄力速率,分两段避免负攻速算出负增量:
            //   正攻速:rate = 1 + 3*cnt(满攻速 4 倍速)
            //   负攻速:rate = max(0.2, 1 + cnt)(线性放缓,但始终正向)
            // 每次增量再用 max(1, ...) 兜底,保证至少 +1
            [30, 10, `var cnt = $gameParty.leader().cnt;
                     var rate = cnt >= 0 ? (1 + 3 * cnt) : Math.max(0.2, 1 + cnt);
                     var number = Math.max(1, Math.round(10 * rate));
                     $gameVariables.setValue(129, $gameVariables.value(129) + number)`]
        ],
        deadJS: ["QJ.MPMZ.tl.ex_playerBowAttackCheck()"]
    });
    // ==================== 终止条件:依设备类型注入 ====================
    const releaseCondition = Utils.isMobileDevice()
        ? "!$gameMap.chahuiMapTemp?.bowChargedAttack"
        : "!TouchInput.drill_isRightPressed()";

    bowReady.addExistData({
        t: ['S', releaseCondition, true],
        a: ['F', QJ.MPMZ.tl.ex_shootChargedArrows],
        c: ['S', 'this.time>60']      // 蓄力 ≥ 90 帧才允许射出
    });
    // 86 号连发在拉弓开始时就判定：血狩拉弓吸血要按射出的总支数分摊，松手时直接用这个结果
    bowReady._extraVolley = QJ.MPMZ.tl.ex_bowExtraVolley(leader);
    // 血狩：拉弓期间就开始吸血，蓄力每满 30 点结算一次（每帧检查），每次都播吸血动画；吸到的血在弓前聚成血球
    if (QJ.MPMZ.tl.ex_bloodHunt.isEquipped(leader)) {
        bowReady.addMoveData('F', [1, 0, QJ.MPMZ.tl.ex_bloodBowDrain]);
        bowReady.addMoveData('F', [1, 0, QJ.MPMZ.tl.ex_bloodBowOrb]);
        QJ.MPMZ.tl.ex_bloodHunt.prewarm();
    }
};

//蓄力箭矢发射
QJ.MPMZ.tl.ex_shootChargedArrows = function () {

    const leader = $gameParty.leader();
    const weapon = leader.equips()[0];
    // ==================== 角色动作 + 射箭音效 ====================
    $gamePlayer.drill_EASe_setAct("弓箭射击");
    AudioManager.playSe({
        name: "弓矢を放つ",
        volume: 90,
        pitch: Math.randomInt(40) + 81,
        pan: 0
    });
    destroyTemporaryBar(-1);
    // ==================== 基础参数 ====================
    const weaponImage = `weapon/weaponBullet${weapon.baseItemId}`;
    const extraCount = leader.skillMasteryLevel(99);
    // 86 号连发多出的箭：拉弓开始时已经判定（血狩的吸血按它分摊）；读档前就在蓄力、没有记录的弓在这里补判定
    const extra = this._extraVolley ?? QJ.MPMZ.tl.ex_bowExtraVolley(leader);

    // 蓄力值上限 300,转换为伤害倍率
    const chargeValue = $gameVariables.value(129);
    let damageRatio = 1.5 * (1 + Math.min(chargeValue, 300) / 100);
    if (chargeValue > 300) damageRatio += 0.5;
    const baseDamage = chahuiUtil.getVarianceDamage(1);   // 攻击力浮动：蓄力箭乘蓄力倍率，穿血箭直接用
    let weaponDamage = Math.round(baseDamage * damageRatio);
    let afterImage = [['P', weaponImage], '0|1~16/0', 16, 2];
    // ==================== 武器特殊技能解析 ====================
    let specialSkill = null;
    const skillMatch = $dataWeapons[weapon.baseItemId]?.note?.match(/<specialSkill:([^>]+)>/i);
    if (skillMatch) {
        specialSkill = eval(`QJ.MPMZ.tl.ex_${skillMatch[1]}`);
        if (skillMatch[1] === 'iceboundArrows') {
            try { for (const seed of QJ.MPMZ.tl.ex_iceboundArrowsFx.seeds) globalThis.ShiroinPixelFX?.prewarm('ice-spikes', { seed }); }
            catch (error) { console.warn('[冰封箭] Ice spikes 预录失败', error); }
        }
        if (skillMatch[1] === 'explosiveArrows') {
            try { globalThis.ShiroinPixelFX?.prewarm('explosion-burst', QJ.MPMZ.tl.ex_explosiveArrows.look); }
            catch (error) { console.warn('[爆炸箭] Explosion burst 预录失败', error); }
        }
        if (skillMatch[1] === 'lightningBolt') {
            try { QJ.MPMZ.tl.ex_lightningBoltFx.prewarm(); }
            catch (error) { console.warn('[雷击箭] 预录失败', error); }
        }
    }
    // ==================== 血狩:穿血箭 ====================
    // 每道激光 = 攻击力浮动（不乘蓄力倍率）+ 转化比例 × 每道激光分到的吸血量，合成一个伤害（一个红字、减一次防御）。
    // 转化比例按松手时的攻击力 300%~900%（ex_bloodHunt.conversionRate）。
    // 一次都没吸到血（HP 不足 2）就照常射蓄力穿透箭，不扣血
    const bloodHunt = QJ.MPMZ.tl.ex_bloodHunt.isEquipped(leader);
    // 蓄力刚跨过一档的那一帧松手，那一档的吸血要先结算（每帧的结算排在加蓄力之后）
    if (bloodHunt) QJ.MPMZ.tl.ex_bloodBowDrain.call(this);
    if (bloodHunt) QJ.MPMZ.tl.ex_bloodHunt.removeOrb(this);
    if (bloodHunt && this._bloodDrained > 0) {
        const B = QJ.MPMZ.tl.ex_bloodHunt;
        const converted = Math.round(B.conversionRate(leader.atk) * this._bloodDrained);
        QJ.MPMZ.tl.ex_shootBloodLaser(this.inheritRotation(), baseDamage + converted, this._bloodLevel || 1, extraCount + extra);
        // 耐久照弓的规则：攻击力那部分照扣，吸血转化的那部分按 bonusDurabilityRate
        QJ.MPMZ.tl.ex_consumeBowDurability?.(baseDamage + converted * B.bonusDurabilityRate, extraCount);
        return;
    }
    // ==================== 血箭:自损 + 加伤 ====================
    // 血狩的蓄力不走这里：血在拉弓时已经吸过（或者吸不动了，就是普通蓄力箭）
    if (leader.hasSkill(53) && !bloodHunt) {
        afterImage = ['#ff0000', '0|1~16/0', 16, 3];
        const baseCostPerHp = Math.round(leader.mhp * 0.03);
        const costMultiplier = Math.min(chargeValue / 10, 30);
        const scaledCost = baseCostPerHp * costMultiplier;
        // 加伤(基于缩放后的扣血,但不算 extraCount)
        weaponDamage += Math.round(4 * scaledCost);
        // 实际扣血量(扩展到 extraCount)
        let totalCostHp = scaledCost * (1 + extraCount);
        let costTime = 9;
        // 大量扣血时拉长时间分摊
        if (totalCostHp > 60) {
            costTime = 60;
            totalCostHp = Math.round(totalCostHp / 6);
        }
        QJ.MPMZ.Shoot({
            groupName: ['costHp'],
            existData: [
                { t: ['Time', costTime] }
            ],
            moveJS: [
                [0, 10, `QJ.MPMZ.tl.ex_playerSelfDamage(${totalCostHp})`]
            ]
        });
    }
    // ==================== 主蓄力箭弹幕 ====================
    let PenCount = leader._defPenCount || 0;
	const speed = QJ.MPMZ.tl.ex_arrowSpeed(20 + PenCount * 2, 7, 120);
	let angle = this.inheritRotation();
    const ChargedArrows = QJ.MPMZ.Shoot({
        groupName: ['playerBullet'],
        collisionBox: ['auto'],
        img: weaponImage,
        moveType: ['S', speed],
        position: [['P'], ['P']],
        initialRotation: ['S', angle],
        imgRotation: ['F'],
        afterImage,
        existData: [
            { t: ['Time', 120] },
            { t: ['R', [255]], c: ['S', 'this.time > 10'] },
            {
                t: ['G', ['"enemy"', '"object"']],
                // 异常照玩家的异常附加率判定（同左键箭、连发副箭）。原来写的 specifyAddedStatus + addedStatusType: true
                // 在指定模式里找不到编号 true 的异常，主箭什么异常都挂不上（11-27 修）
                a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, {
                    noDurLoss: true,
                    attackFallOff: true,
                    weaponAttack: true
                }]],
                p: [3 + PenCount, false, true, specialSkill]   // 穿透效果
            },
        ],
    });
    if (!ChargedArrows) return;
    // 追踪效果
    if (leader.hasSkill(41)) {
        ChargedArrows.addMoveData("F", [0, 4, QJ.MPMZ.tl.ex_projectileTrackingEffect]);
    }
    // ==================== 连发箭:弧形扇射 ====================
    let extraArrows = [];
    if (extraCount + extra > 0) {
        extraArrows = QJ.MPMZ.Shooter_ArcRange(
            ['S', angle],
            {
                groupName: ChargedArrows.data.groupName,
                collisionBox: ['auto'],
                img: weaponImage,
                moveType: ['S', speed],
                position: [['P'], ['P']],
                initialRotation: ['S', angle],
                imgRotation: ['F'],
                subBullet: true,
                moveF: ChargedArrows.data.moveF,
                afterImage: [['P', weaponImage], '0|1~16/0', 16, 2],
                existData: [
                    { t: ['Time', 120] },
                    { t: ['R', [255]], c: ['S', 'this.time > 10'] },
                    {
                        t: ['G', ['"enemy"', '"object"']],
                        a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [weaponDamage, {
                            noDurLoss: true,
                            attackFallOff: true,
                            weaponAttack: true
                        }]],
                        p: [3 + PenCount, false, true, specialSkill]
                    },
                ],
            },
            -5, 5, extraCount + extra, 2, 1, 1
        );
    }
    // 元素箭（攻击附加冰结等）：同普通射击，全部射出后逐支挂载箭头雾。
    QJ.MPMZ.tl.ex_elementArrow.attachAll([ChargedArrows, ...extraArrows], weaponDamage);
    // ==================== 耐久度结算 ====================
	let durabilityDamage = weaponDamage * 1.2;
	if (specialSkill) durabilityDamage *= 2;
    QJ.MPMZ.tl.ex_consumeBowDurability?.(weaponDamage, extraCount);	
};

// ==================== 血狩（107 号弓）：蓄力吸血 + 穿血箭 ====================
// 拉弓期间每次吸血都播 blood-drain（血从身上被扯出、卷进弓前的血球），当场扣血并跳红字，弓前的血球 blood-orb 变大一级；
// 松手时把血球当高压水枪射出：一道 QJ 激光，瞬间贯穿路径上所有单位，碰到 255 区域截断。画面是 blood-laser（按激光实际长度 clip），
// 撞墙处 blood-splash 反溅，每个被贯穿的目标身上 blood-splash 往前喷。PixelFX 起不来时激光退回旧贴图。
// 吸血按蓄力进度结算：每满 30 点一次，0~300 正好 10 次，蓄满的那一刻就吸满（攻速快时结算跟着变密，一次跨过两档就合成一次）。
// 血球、血柱、判定宽度、血花都按同一个等级（1~10）：每次吸血至少大一级，按吸血量占满蓄力吸血量的比例追上去（吸满时等级 = 档数）。
// 吸血量沿用旧血箭：每 10 点蓄力扣 3% 最大 HP，按射出的激光道数加倍（连发熟练度 + 86 号连发多出的，86 号在拉弓开始时判定），
// 蓄力 300 封顶；至少给玩家留 1 点 HP，HP 不足 2 时只蓄力不吸血。
// 不满 30 点的零头不吸；蓄力不到 30 就松手，射普通蓄力穿透箭。
// 每道激光 = 攻击力浮动（不乘蓄力倍率，蓄力只决定吸几档血）+ 转化比例 × 吸血量 ÷ 激光道数，每道一样，合成一个伤害（一个红字）；
// 转化比例按松手时的攻击力：20 以下 300%、100 以上 900%，中间线性（conversionRate）。
// 一次都没吸到就是普通蓄力穿透箭。耐久按攻击力那部分扣，吸血转化的那部分默认不扣（bonusDurabilityRate）。
// 命中没打死时只判定出血：几率按血柱等级 20%~80%（bleedChance），连发的副激光 ÷3（同副弹幕修正）；不判定其他异常。
// 只认 107 号武器本身：技能 53 也挂在厕纸、寄坏剑上，不能让别的弓变成穿血箭。
QJ.MPMZ.tl.ex_bloodHunt = {
    weaponId: 107,
    range: 620,            // 激光最远长度（地图像素），等于 blood-laser 录制的长度
    orbDistance: 32,       // 血球在弓前多远（从玩家中心沿瞄准方向），等于 blood-drain 的落点
    orbDelay: 20,          // 吸血后多少帧血球变大：血珠落进血球的时候
    drainStep: 30,         // 蓄力每满多少点结算一次吸血（300 / 30 = 10 次，对应血球 10 级）
    bendMax: 45,           // 41 号追踪拐弯：靠近目标时急拐最多拐几度（只改形状，追不追、追谁不变）
    // 吸血转化的伤害 = 转化比例 × 每道激光分到的吸血量（11-27 用户定）：攻击力 conversionAtkMin 以下 conversionMin（300%），
    // conversionAtkMax 以上 conversionMax（900%），中间按攻击力线性涨。攻击力取松手时的当前值
    conversionMin: 3,
    conversionMax: 9,
    conversionAtkMin: 20,
    conversionAtkMax: 100,
    conversionRate(atk) {
        const t = ((Number(atk) || 0) - this.conversionAtkMin) / (this.conversionAtkMax - this.conversionAtkMin);
        return this.conversionMin + (this.conversionMax - this.conversionMin) * Math.max(0, Math.min(1, t));
    },
    // 出血几率按血柱等级（粗细）从 bleedMin 线性涨到 bleedMax：1 级 20%、10 级 80%，再乘目标的出血有效度
    bleedMin: 0.2,
    bleedMax: 0.8,
    // 管线的异常几率单位是万分之一
    bleedChance(level) {
        const lv = Math.max(1, Math.min(10, level));
        return Math.round(10000 * (this.bleedMin + (this.bleedMax - this.bleedMin) * (lv - 1) / 9));
    },
    // 吸血转化的伤害算进耐久消耗的比例：消耗 = 攻击力浮动 + 转化的伤害 × 这个数，再照常吃武器节制（30 号）减免、连发箭各 ×0.66。
    // 0 = 吸血换来的伤害不扣耐久，一发只扣一支普通箭的量；1 = 整道伤害都按同额扣
    bonusDurabilityRate: 0,
    drainSeeds: [4, 9, 15],
    laserSeeds: [3],       // 每级一份录制（约 0.3~1.2 MiB），只用一个种子
    splashSeeds: [5, 11],
    burstSeeds: [5, 9],    // blood-burst：命中处炸开的一团血（每级一份录制，约 0.1~0.6 MiB）
    // 命中处/撞墙处留下的血迹：血量 20 + 10×等级（1 级约 11 像素宽、10 级约 43 像素宽；出血的血迹起始 40），
    // 和出血共用 ex_bloodPuddle.at（落点有水迹就并入、血水上限 60 滩）。这里换成它的倍率（起始血量 40 为 1 倍）
    puddleRate(level) { return (20 + 10 * Math.max(1, Math.min(10, level))) / 40; },
    // 撞墙：血迹留在墙前（墙格本身不留）。水迹碰到 255 区域就会消失（spawnWaterPuddle 的 R），它的碰撞圆半径是
    // 12 × 血量/100，所以从撞墙点沿激光往回退半径再多 6 像素；sx/sy 屏幕坐标，heading 是这一段的朝向
    wallPuddle(sx, sy, heading, level) {
        const r = heading * Math.PI / 180, rate = this.puddleRate(level);
        const back = 6 + 12 * (QJ.MPMZ.tl.ex_bloodPuddle?.startVolume ?? 40) * rate / 100;
        return QJ.MPMZ.tl.ex_bloodPuddle?.at?.(sx - back * Math.sin(r), sy + back * Math.cos(r), rate);
    },
    isEquipped(leader = $gameParty.leader()) {
        return leader?.equips()?.[0]?.baseItemId === this.weaponId;
    },
    look(level) { return 'lv' + Math.max(1, Math.min(10, level | 0)); },
    // 判定宽度跟着血柱粗细：1 级约 7，10 级 20
    judgeWidth(level) { return 6 + 1.4 * Math.max(1, Math.min(10, level)); },
    pick(list) { return list[Math.randomInt(list.length)]; },
    prewarm() {
        const fx = globalThis.ShiroinPixelFX;
        if (!fx?.prewarm) return;
        try {
            for (const seed of this.drainSeeds) fx.prewarm('blood-drain', {seed});
            for (let level = 1; level <= 10; level++) fx.prewarm('blood-orb', {look: this.look(level)});
            this.prewarmLevel(1);
        } catch (error) { console.warn('[血狩] 预录失败', error); }
    },
    // 血球长到这一级时先录好这一级的血柱和血花
    prewarmLevel(level) {
        const fx = globalThis.ShiroinPixelFX;
        if (!fx?.prewarm) return;
        try {
            for (const seed of this.laserSeeds) fx.prewarm('blood-laser', {seed, look: this.look(level)});
            for (const seed of this.splashSeeds) fx.prewarm('blood-splash', {seed, look: this.look(level)});
            for (const seed of this.burstSeeds) fx.prewarm('blood-burst', {seed, look: this.look(level)});
        } catch (error) { console.warn('[血狩] 预录失败', error); }
    },
    // 无判定的画面子弹：特效朝右画，imgRotation 减 90 度对上 QJ 的 0 度朝上；extra 并入 QJ 参数
    shoot(effect, options, position, rotation, moveType, extra = {}) {
        const fx = globalThis.ShiroinPixelFX;
        if (!fx?.shoot || !(fx.room?.() > 0)) return null;
        try {
            return fx.shoot(effect, {scale: 1, rotate: true, removeOnEnd: true, ...options}, {
                position, initialRotation: rotation, imgRotation: ['F', -90], moveType: moveType || ['S', 0],
                z: 'W', existData: [], collisionBox: ['C', 1], ...extra
            });
        } catch (error) { console.warn('[血狩] ' + effect + ' 启动失败', error); return null; }
    },
    // 血球的位置：蓄力中的弓（chargedBow 组）沿它的朝向往前 orbDistance；弓没了就停在最后的位置
    orbAt() {
        const id = $gameMap.getGroupBulletListQJ('chargedBow')[0];
        const bow = id == null ? null : $gameMap.bulletQJ(id);
        if (bow?.data) {
            const r = bow.rotationMove * Math.PI / 180;
            this._orbAt = [bow.inheritX() + this.orbDistance * Math.sin(r), bow.inheritY() - this.orbDistance * Math.cos(r)];
        }
        return this._orbAt || [0, 0];
    },
    orbX() { return this.orbAt()[0]; },
    orbY() { return this.orbAt()[1]; },
    // 射出或取消时收掉血球（射出时被血柱的白闪盖住）
    removeOrb(bow) {
        const orb = bow?._bloodOrb;
        bow._bloodOrb = null;
        if (orb?.data && !orb.dead) orb.setDead({t: ['Time', 0], d: [0, 3]});
    },
};

// 拉弓期间吸血（this = 蓄力中的弓，每帧）：蓄力每跨过一档（30 点）结算一次，把跨过的档一起扣血，
// 每次播一段吸血动画，血球等级 +1 以上
QJ.MPMZ.tl.ex_bloodBowDrain = function () {
    const leader = $gameParty.leader();
    const B = QJ.MPMZ.tl.ex_bloodHunt;
    if (!B.isEquipped(leader)) return;
    const reached = Math.floor(Math.min($gameVariables.value(129), 300) / B.drainStep) * B.drainStep;
    const due = reached - (this._bloodCharge || 0);
    if (due <= 0) return;
    this._bloodCharge = reached;           // 这几档结算过了，吸不到也不补
    if (leader.hp < 2) return;             // 至少留 1 点 HP：吸不动了就只蓄力，血球不再变大
    // 按射出的激光道数分摊：主激光 + 连发熟练度 + 86 号连发多出的（拉弓开始时判定，见 ex_chargedBowDraw）
    const share = 1 + leader.skillMasteryLevel(99) + (this._extraVolley || 0);
    const want = Math.max(1, Math.round(Math.round(leader.mhp * 0.03) * due / 10 * share));
    const total = Math.min(want, leader.hp - 1);
    this._bloodDrained = (this._bloodDrained || 0) + total / share;   // 每道激光分到的部分：附伤和血球大小按它
    // 算作受伤（触发受击装备效果），不经过护盾；数字自己出
    QJ.MPMZ.tl.ex_playerSelfDamage(total);
    SimpleMapDamageQJ.put(2, -1, total, 0, -64);
    AudioManager.playSe({name: 'Absorb1', volume: 45, pitch: 110 + Math.randomInt(25), pan: 0});
    // 血球：每次至少大一级，吸血量占满蓄力吸血量（30 × 3%）的比例更高时追上去；等血珠落进去再变大
    const full = 30 * Math.max(1, Math.round(leader.mhp * 0.03));
    this._bloodLevel = Math.min(10, Math.max((this._bloodLevel || 0) + 1, Math.ceil(10 * this._bloodDrained / full)));
    // 血球等这一次的血珠落进去再变大；结算很密时排队，各自到点再变
    (this._bloodOrbQueue ??= []).push([this.time + B.orbDelay, this._bloodLevel]);
    B.prewarmLevel(this._bloodLevel);
    // 跟着弓的瞄准方向转（和弓用同一个朝向写法）
    const aim = Utils.isMobileDevice() ? ['S', "Input._pressAngle['ok']?Input._pressAngle['ok']:0"] : ['M'];
    B.shoot('blood-drain', {seed: B.pick(B.drainSeeds)}, [['P'], ['P']], aim, ['D', true]);
};

// 每帧（this = 蓄力中的弓）：血球按排到点的等级出现、换大（swap 同一个时钟无缝换；新的一级没录好就下一帧再试）
QJ.MPMZ.tl.ex_bloodBowOrb = function () {
    const queue = this._bloodOrbQueue;
    while (queue?.length && queue[0][0] <= this.time) this._bloodOrbWant = queue.shift()[1];
    const level = this._bloodOrbWant;
    if (!level) return;
    const B = QJ.MPMZ.tl.ex_bloodHunt;
    const orb = this._bloodOrb;
    if (!orb || !orb.data || orb.dead) {
        this._bloodOrb = B.shoot('blood-orb', {look: B.look(level), rotate: false, removeOnEnd: false, fadeIn: 6},
            [['S', 'QJ.MPMZ.tl.ex_bloodHunt.orbX()'], ['S', 'QJ.MPMZ.tl.ex_bloodHunt.orbY()']], ['S', 0], ['D', false],
            {existData: [{t: ['S', "!$gameMap.getGroupBulletListQJ('chargedBow').length", true], d: [0, 8]}]});
        this._bloodOrbLevel = level;
        return;
    }
    if (this._bloodOrbLevel !== level && ShiroinPixelFX.swap(orb, 'blood-orb', {look: B.look(level)})) this._bloodOrbLevel = level;
};

// 穿血箭：主激光 + 连发箭的散射激光（角度同旧连发箭的 -5~5 度扇形）。粗细、判定宽度、血花、出血几率都按血球等级。
// weaponDamage 是每道激光的完整伤害（攻击力浮动 + 吸血转化）。异常只判定出血（6 号），几率在发射时写进攻击参数；副激光 ÷3
QJ.MPMZ.tl.ex_shootBloodLaser = function (angle, weaponDamage, level, extraCount = 0) {
    AudioManager.playSe({name: 'Water1', volume: 50 + 2 * level, pitch: 140 - 2 * level + Math.randomInt(16), pan: 0});
    const chance = QJ.MPMZ.tl.ex_bloodHunt.bleedChance(level);
    const attackData = sub => ({
        noDurLoss: true, weaponAttack: true, noHitEffect: true,
        specifyAddedStatus: true, addedStatusType: 6, addedStatusChance: sub ? Math.round(chance / 3) : chance,
    });
    QJ.MPMZ.tl.ex_bloodLaser(angle, weaponDamage, attackData(false), false, level);
    for (let i = 0; i < extraCount; i++) {
        const offset = -5 + i * 10 / extraCount + (Math.random() - 0.5) * 2;
        QJ.MPMZ.tl.ex_bloodLaser(angle + offset, weaponDamage, attackData(true), true, level);
    }
};

// 一道血激光：判定 12 帧（画面上血柱持续喷射的 0.2 秒），期间碰到的每个目标只结算一次，不衰减不限数量；
// 判定从玩家中心起，画面从弓前的血球起，按实际长度裁
QJ.MPMZ.tl.ex_bloodLaser = function (angle, weaponDamage, attackData, subBullet, level = 10) {
    const B = QJ.MPMZ.tl.ex_bloodHunt;
    const fx = !!(globalThis.ShiroinPixelFX?.shoot && ShiroinPixelFX.room?.() > 2);
    const laser = QJ.MPMZ.Laser({
        groupName: ['playerBullet', 'bloodLaser'],
        img: fx ? 'null1' : 'Magic/Eletric A-Red[3,3,4]',
        imgPoint: 'null1',
        blendMode: fx ? 0 : 1,
        scaleX: fx ? 1 : 0.3 + 0.07 * level,
        rotation: ['S', angle],
        position: [['P'], ['P']],
        judgeWidth: B.judgeWidth(level),
        length: ['S', B.range, 0, [['R', [255]]]],
        z: 'W',
        subBullet,
        existData: [
            {t: ['Time', 12]},
            {
                t: ['G', ['"enemy"', '"object"']],
                a: ['F', QJ.MPMZ.tl.ex_bloodLaserStrike, [weaponDamage, attackData, angle, level]],
                p: [-1, false, true]
            },
        ],
    });
    if (!laser) return laser;
    // 41 号追踪（如 62 号手套）：照箭的追踪规则算出拐弯的路径，判定改走这条折线
    const bend = QJ.MPMZ.tl.ex_bloodLaserPath(laser.x, laser.y, angle, B.range, B.orbDistance);
    if (bend) {
        laser._bloodPath = bend;
        laser.updaeLength = QJ.MPMZ.tl.ex_bloodLaserPathLength;
        laser.updaeLength();
    }
    // 撞墙：墙前留一滩血（有没有 PixelFX 都留）
    {
        const pts = laser.lineList || [];
        if (bend ? bend.wall : pts.length > 1 && Math.hypot(pts.at(-1)[0] - pts[0][0], pts.at(-1)[1] - pts[0][1]) < B.range - 4)
            B.wallPuddle(pts.at(-1)[0], pts.at(-1)[1], bend ? bend.heading : angle, level);
    }
    if (!fx) return laser;
    const look = B.look(level);
    if (bend) {
        QJ.MPMZ.tl.ex_bloodLaserBentFx(bend, angle, level);
        return laser;
    }
    const pts = laser.lineList || [];
    if (pts.length < 2) return laser;
    const [x0, y0] = pts[0], [x1, y1] = pts[pts.length - 1];
    const length = Math.hypot(x1 - x0, y1 - y0), r = angle * Math.PI / 180, d = Math.min(B.orbDistance, length);
    if (length - d > 2) {
        B.shoot('blood-laser', {seed: B.pick(B.laserSeeds), look, clip: length - d + 1},
            [['S', x0 + d * Math.sin(r)], ['S', y0 - d * Math.cos(r)]], ['S', angle]);
    }
    // 撞墙：血朝射手这边反溅
    if (length < B.range - 4) B.shoot('blood-splash', {seed: B.pick(B.splashSeeds), look, flip: true, scale: 1.2}, [['S', x1], ['S', y1]], ['S', angle]);
    return laser;
};

// 穿血箭的追踪拐弯：出手瞬间让一颗"虚拟箭"从弓前的血球沿激光方向每 6 像素走一步。追不追、追谁和箭的通用追踪
// ex_projectileTrackingEffect 一样：每步用 ex_trackingTarget 挑目标（360 内、前方、照直会以 ≤120+20×熟练度 擦过、按转弯半径
// 160 拐得过去）。拐弯的形状不同（用户 2026-11-20 嫌一选中就缓拐太不明显）：先照直射，到目标前才急拐甩进去——按偏移量 h
// 拐 acos(1 − h/160) 度（偏得越多拐得越狠），封顶 bendMax 度（封顶时弧放大到正好穿过目标），弧在目标中心结束。
// 穿过目标中心 16 像素内算命中一次，再直走 24 像素才找下一个；命中 max(1, 熟练度) 次后不再拐；碰到 255 区域停下。
// 返回地图坐标的折线（玩家中心 → 血球 → …，拐弯处每转约 6 度一个点），没拐弯返回 null（照旧直射）
QJ.MPMZ.tl.ex_bloodLaserPath = function (x0, y0, angle, range, skip) {
    const leader = $gameParty.leader();
    if (!leader.hasSkill(41)) return null;
    const lv = leader.skillMasteryLevel(41), maxHits = Math.max(1, lv);
    const RANGE = 360, R = 160, TOLERANCE = 120 + 20 * lv, STEP = 6, HIT = 16, RESUME = 24;
    const HOOK_MAX = QJ.MPMZ.tl.ex_bloodHunt.bendMax * Math.PI / 180, ts = $gameMap.tileWidth();
    const a0 = angle * Math.PI / 180;
    const probe = {x: x0 + Math.sin(a0) * skip, y: y0 - Math.cos(a0) * skip, rotationMove: angle};
    const pts = [[x0, y0], [probe.x, probe.y]];
    let travelled = skip, hits = 0, resume = 0, bent = false, mark = angle, wall = false, lock = 0, lockR = R;
    while (travelled < range) {
        if (hits < maxHits && travelled >= resume) {
            // 急拐开始后锁定这个目标直到穿过（不再每步重挑，免得弧走到一半被离散步长判成"拐不过去"）
            const id = lock || QJ.MPMZ.tl.ex_trackingTarget(probe, RANGE, TOLERANCE, R), e = id ? $gameMap.event(id) : null;
            if (e && !e._erased) {
                const dx = e.screenBoxXQJ() - probe.x, dy = e.screenBoxYQJ() - probe.y;
                const h0 = probe.rotationMove * Math.PI / 180, ux = Math.sin(h0), uy = -Math.cos(h0);
                const ahead = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux);
                if (dx * dx + dy * dy <= HIT * HIT) {
                    hits++;
                    resume = travelled + RESUME;
                    lock = 0;
                } else if (lock && ahead <= 0) {
                    lock = 0;   // 擦过去了
                } else {
                    // 照现在的朝向，目标在前方 ahead、偏 side；急拐的弧（半径 r、拐 hook 弧度）在目标中心结束，
                    // 所以离目标还剩 r·sin(hook) 才开始拐（早两步，免得离散步长错过）
                    if (!lock) {
                        const hook = Math.min(Math.acos(Math.max(-1, 1 - side / R)), HOOK_MAX);
                        const r = side > 0.5 ? Math.max(R, side / (1 - Math.cos(hook))) : 1e6;
                        if (ahead <= (r >= 1e6 ? 0 : r * Math.sin(hook)) + 2 * STEP) { lock = id; lockR = r; }
                    }
                    if (lock) {
                        const maxTurn = 2 * Math.asin(Math.min(1, STEP / (2 * lockR))) * 180 / Math.PI;
                        const diff = ((Math.atan2(dx, -dy) * 180 / Math.PI - probe.rotationMove) % 360 + 540) % 360 - 180;
                        const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
                        if (Math.abs(turn) > 1e-6) { probe.rotationMove += turn; bent = true; }
                    }
                }
            } else lock = 0;
        }
        const a = probe.rotationMove * Math.PI / 180, step = Math.min(STEP, range - travelled);
        const nx = probe.x + Math.sin(a) * step, ny = probe.y - Math.cos(a) * step;
        if ($gameMap.regionId(Math.floor(nx / ts), Math.floor(ny / ts)) === 255) { wall = true; break; }
        probe.x = nx; probe.y = ny; travelled += step;
        if (Math.abs(probe.rotationMove - mark) >= 6) { pts.push([probe.x, probe.y]); mark = probe.rotationMove; }
    }
    pts.push([probe.x, probe.y]);
    return bent ? {pts, length: travelled, wall, heading: probe.rotationMove} : null;
};

// 拐弯的穿血箭：这一道激光自己的折线（只替换这一个实例的 updaeLength，不动 QJ 原型）。lineList 每项是 [屏幕x, 屏幕y,
// 这一段的朝向（弧度，0 朝上）]，QJ 按每段建一个碰撞框，所以命中判定沿着折线走
QJ.MPMZ.tl.ex_bloodLaserPathLength = function () {
    const p = this._bloodPath.pts, dx = $gameMap.displayX() * $gameMap.tileWidth(), dy = $gameMap.displayY() * $gameMap.tileHeight();
    this.lineList = p.map(([x, y], i) => {
        const [ax, ay] = i + 1 < p.length ? [x, y] : p[i - 1], [bx, by] = i + 1 < p.length ? p[i + 1] : [x, y];
        return [x - dx, y - dy, Math.atan2(bx - ax, -(by - ay))];
    });
};

// 激光（直的或拐弯的）折线上离 (sx, sy)（屏幕坐标）最近的点，和那一段的朝向（度，0 朝上）：血从这里炸开、按这个方向喷
QJ.MPMZ.tl.ex_bloodLaserNearest = function (laser, sx, sy) {
    const list = laser.lineList || [];
    let best = Infinity, out = {x: sx, y: sy, heading: laser.rotation || 0};
    for (let i = 1; i < list.length; i++) {
        const [ax, ay] = list[i - 1], [bx, by] = list[i], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
        const u = Math.max(0, Math.min(1, ((sx - ax) * vx + (sy - ay) * vy) / L2)), px = ax + vx * u, py = ay + vy * u, d = Math.hypot(px - sx, py - sy);
        if (d < best) { best = d; out = {x: px, y: py, heading: Math.atan2(vx, -vy) * 180 / Math.PI}; }
    }
    return out;
};

// 拐弯的穿血箭的画面：同一份直的录制沿路径弯过去（PixelFX 的 path 选项），从血球起；撞墙处按最后的朝向反溅
QJ.MPMZ.tl.ex_bloodLaserBentFx = function (bend, angle, level) {
    const B = QJ.MPMZ.tl.ex_bloodHunt, look = B.look(level);
    const dx = $gameMap.displayX() * $gameMap.tileWidth(), dy = $gameMap.displayY() * $gameMap.tileHeight();
    const a = angle * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a);
    const [ox, oy] = bend.pts[1];
    // 特效自己的坐标：原点在血球、+x 是出手方向、+y 是它的右手边
    const path = bend.pts.slice(1).map(([x, y]) => {
        const rx = x - ox, ry = y - oy;
        return [+(rx * ux + ry * uy).toFixed(2), +(-rx * uy + ry * ux).toFixed(2)];
    });
    B.shoot('blood-laser', {seed: B.pick(B.laserSeeds), look, path, clip: bend.length - B.orbDistance + 1}, [['S', ox - dx], ['S', oy - dy]], ['S', angle]);
    if (bend.wall) {
        const [ex, ey] = bend.pts[bend.pts.length - 1];
        B.shoot('blood-splash', {seed: B.pick(B.splashSeeds), look, flip: true, scale: 1.2}, [['S', ex - dx], ['S', ey - dy]], ['S', bend.heading]);
    }
};

// 激光命中（this = 激光）：伤害走统一管线，命中有效时在目标身上往前喷血、
// 炸开一团血（blood-burst），脚下留一滩血（大小按这发激光的等级）。
// QJ 的穿透记录在目标离开判定后会清掉，被击退出去再进来会重复命中，所以这里按激光自己记一份
QJ.MPMZ.tl.ex_bloodLaserStrike = function (weaponDamage, attackData, angle, level, args) {
    const target = args?.target;
    if (!target) return;
    const struck = this._bloodStruck ??= {};
    if (struck[target._eventId]) return;
    struck[target._eventId] = true;
    const result = QJ.MPMZ.tl.ex_toEnemyAttack.call(this, weaponDamage, {...attackData}, args);
    if (result?.outcome === 'invalid') return result;
    AudioManager.playSe({name: '弓矢が刺さる', volume: 50, pitch: Math.randomInt(40) + 81, pan: 0});
    const B = QJ.MPMZ.tl.ex_bloodHunt;
    // 血柱穿过目标的那一点（拐弯的激光按那一段的朝向喷）
    const hit = QJ.MPMZ.tl.ex_bloodLaserNearest(this, target.screenBoxXShowQJ(), target.screenBoxYShowQJ());
    B.shoot('blood-splash', {seed: B.pick(B.splashSeeds), look: B.look(level)},
        [['S', target.screenBoxXShowQJ()], ['S', target.screenBoxYShowQJ()]], ['S', hit.heading]);
    // 血液爆炸（俯视、直立不转）：录制里血在原点往上 20 像素炸开、落回原点一带，所以原点放在穿过点下方 20 像素，
    // 血球正好在血柱上（各角色脚底离血柱的高度不一样，录制只能取一个值）
    B.shoot('blood-burst', {seed: B.pick(B.burstSeeds), look: B.look(level), rotate: false, flip: Math.randomInt(2) === 0},
        [['S', hit.x], ['S', hit.y + 20]], ['S', 0]);
    // 脚下留一滩血（同出血：screenShootY 往下 18 是脚底）
    const footX = target.screenShootXQJ(), footY = target.screenShootYQJ() + 18;
    QJ.MPMZ.tl.ex_bloodPuddle?.at?.(footX + Math.randomInt(9) - 4, footY - Math.randomInt(4), B.puddleRate(level));
    return result;
};

//火烧云：爆炸箭
QJ.MPMZ.tl.ex_explosiveArrows = function() {

    let posX = this.inheritX();
    let posY = this.inheritY();
        posX +=  24 * Math.sin(this.rotationMove*Math.PI/180);
        posY += -24 * Math.cos(this.rotationMove*Math.PI/180);		
    const magicImage = "Magic/explosion_3[8,3,3]";
    let magicScale = 1 + ($gameVariables.value(129) / 150);
	magicScale = Math.min(magicScale, 10);
	let magicDamage = 10 + chahuiUtil.getVarianceDamage(3) * 2.5;
	    magicDamage = Math.round(magicDamage * magicScale);
	let timing = 'this.time > 12 && this.time < 30';
	// 判定挂在显示爆炸的这颗子弹上；QJ 会就地改写传入的数组，所以每次都要新的一份
	const bullet = () => ({
		groupName:['playerBullet','fire'],
        position:[['S',posX],['S',posY]],
        scale:magicScale,
        moveType:['S',0],
        imgRotation:['F'],
        anchor:[0.5,0.5],
		blendMode:0,
        existData:[	
			{t:['Time',70]},
			// 爆炸伤害（原来调用的 152 号公共事件已清空，打敌人不扣血）：玩家伤害（弓的衍生，吃种族特攻、调皮的杰克等被动），
			// 魔法紫字、无视防御（和杰克炸弹一样按爆炸固定伤害算）；不算武器攻击，不扣耐久；箭本身命中时已判定过异常，爆炸不再附加
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[magicDamage,{magicAttack:true,ignoreDefense:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:0}]],p:[-1,true,true],c:['S',timing]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.attackKnockbackEffect,[null]],p:[-1,false,true],c:['S',timing]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[magicDamage,2]],p:[-1,false,true],c:['S',timing]},
			{t:['P'],a:['F',QJ.MPMZ.tl.attackKnockbackEffect,[null]],p:[-1,false,true],c:['S',timing]},
        ],
        z:"W",
		collisionBox:['C',32],
    });
	let played = false;
	if (globalThis.ShiroinPixelFX?.shoot) {
		try {
			played = !!ShiroinPixelFX.shoot('explosion-burst', {
				...QJ.MPMZ.tl.ex_explosiveArrows.look, scale: 1, flip: Math.randomInt(2) === 0, stream: true
			}, {...bullet(), initialRotation:['S',0]});
		} catch (error) {
			console.warn('[爆炸箭] Explosion burst 启动失败', error);
		}
	}
	if (!played) QJ.MPMZ.Shoot({...bullet(), img:magicImage, initialRotation:['S',Math.randomInt(360)]});
	
     let seNames = "Fire3";
     let randomPitch = Math.randomInt(40) + 81;
     let se = { name: seNames, volume: 80, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	
	this.setDead({t:['Time',0]});
};
QJ.MPMZ.tl.ex_explosiveArrows.look = {seed: 11};

// 冰封箭的 PixelFX 冰刺：一颗无判定子弹从喷发挂到碎裂，z:3 + ySort 和角色按 y 前后遮挡；
// 下面两段判定弹都带着返回的组名，组里没有子弹时冰刺自动碎裂。起不来返回 null，退回原贴图
QJ.MPMZ.tl.ex_iceboundArrowsFx = function(posX, posY, magicScale) {
	if (!globalThis.ShiroinPixelFX?.shoot) return null;
	const group = 'iceboundSpikes' + this.index, seeds = QJ.MPMZ.tl.ex_iceboundArrowsFx.seeds;
	try {
		const host = ShiroinPixelFX.shoot('ice-spikes', {
			seed: seeds[Math.randomInt(seeds.length)], scale: 1, flip: Math.randomInt(2) === 0, ySort: true,
			hold: true, holdWhile: group, removeOnEnd: true
		}, {
			position: [['S', posX], ['S', posY]],
			initialRotation: ['S', 0],
			imgRotation: ['F'],
			moveType: ['S', 0],
			scale: magicScale * QJ.MPMZ.tl.ex_iceboundArrowsFx.scale,
			z: 3,
			existData: [{ t: ['Time', Math.floor(60 + 150 * magicScale) + 150] }]
		});
		return host ? group : null;
	} catch (error) {
		console.warn('[冰封箭] Ice spikes 启动失败', error);
		return null;
	}
};
// 外观池：每个种子一份录制(约 6.5 MiB)，冰刺数量和分布各不相同，再随机水平镜像。手机只用前两个，省内存
QJ.MPMZ.tl.ex_iceboundArrowsFx.seeds = [3, 24, 35].slice(0, Utils.isMobileDevice() ? 2 : 3);
// 冰霜椭圆直径约 122(ice-spikes.js 的 RF 的两倍)，比判定椭圆宽 10%：以冰刺实际戳到敌人为准
QJ.MPMZ.tl.ex_iceboundArrowsFx.scale = 51 * 1.1 / 122;
// 判定弹的外观和判定：PixelFX 冰刺呈地面椭圆，判定是与落点同心的椭圆(面积与原 20×60 相同，高宽比同地面倾斜)；
// 原贴图是竖直的晶体，判定竖着跟随它
QJ.MPMZ.tl.ex_iceboundArrowsHit = function(fxGroup, img) {
	return fxGroup
		? { groupName: ['playerBullet', fxGroup], img: "null1", z: "E", anchor: [0.5, 0.5], collisionBox: ['E', 51, 30] }
		: { groupName: ['playerBullet'], img, z: "MF_UG", anchor: [0.5, 0.8], collisionBox: ['R', 20, 60] };
};

//雪见：冰封箭
QJ.MPMZ.tl.ex_iceboundArrows = function() {

    let posX = this.inheritX();
    let posY = this.inheritY();
        posX +=  24 * Math.sin(this.rotationMove*Math.PI/180);
        posY += -24 * Math.cos(this.rotationMove*Math.PI/180);		
    var magicImage = "Magic/PapoyCore_IceEffect2[6,4]";
    var magicScale = 1 + ($gameVariables.value(129) / 200);
	magicScale = Math.min(magicScale, 3);
	var magicDamage = 20 + chahuiUtil.getVarianceDamage(3) * 0.5;
	    magicDamage = Math.round(magicDamage * magicScale);
	var fxGroup = QJ.MPMZ.tl.ex_iceboundArrowsFx.call(this, posX, posY, magicScale);

    QJ.MPMZ.Shoot({
		...QJ.MPMZ.tl.ex_iceboundArrowsHit(fxGroup, magicImage),
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        scale:[magicScale,magicScale],//动态缩放
        moveType:['S',0],
        imgRotation:['F'],
		blendMode:0,
        existData:[	
			{t:['Time',23]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[magicDamage,{noHitEffect:true,noDurLoss:true,magicAttack:true,specifyAddedStatus:true,addedStatusType:9,addedStatusChance:15000}]],p:[-1,true,true],c:['S','this.time > 10']},
        ],
		deadF:[[QJ.MPMZ.tl.ex_iceboundArrowsEffect,[magicDamage,fxGroup]]]
    });
	
     var seNames = "氷が砕ける音・氷系の魔法SE（中レベル）";
     var randomPitch = Math.randomInt(40) + 81;
     var se = { name: seNames, volume: 70, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	
	 this.setDead({t:['Time',0]});
	
};

//冰封箭效果
QJ.MPMZ.tl.ex_iceboundArrowsEffect = function(damage, fxGroup) {
	
    let posX = this.inheritX();
    let posY = this.inheritY();
    let magicScale = this.scaleX;
    let	time = Math.floor(60 + 150 * magicScale);
	let endTime = time - 1;
	if (damage && damage > 0) {
		damage = Math.floor(damage * 0.15);
	} else {
		damage = 1;
	}
    QJ.MPMZ.Shoot({
		...QJ.MPMZ.tl.ex_iceboundArrowsHit(fxGroup, "Magic/PapoyCore_IceEffect2"),
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        scale:magicScale,
        moveType:['S',0],
		opacity:0.75,
        imgRotation:['F'],
		blendMode:0,
        existData:[	
			{t:['Time',time]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[damage,{noHitEffect:true,noDurLoss:true,magicAttack:true,specifyAddedStatus:true,addedStatusType:9,addedStatusChance:5000}]],p:[-1,true,true],c:['T',0,40,true]}
        ],
		moveF:fxGroup ? [] : [
		  [endTime,9999,QJ.MPMZ.tl.ex_iceboundArrowsEnd]
		],
		//dead:[[QJ.MPMZ.tl.ex_iceboundArrowsEnd]]
    });
};

//冰封箭消失
QJ.MPMZ.tl.ex_iceboundArrowsEnd = function() {
	
    let posX = this.inheritX();
    let posY = this.inheritY();
    let magicScale = this.scaleX; 
	
    QJ.MPMZ.Shoot({
		groupName:['playerBullet'],
        img:"Magic/PapoyCore_IceEffect2_end[6,2,4]",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        scale:magicScale,
        moveType:['S',0],
		opacity:0.75,
        imgRotation:['F'],
        anchor:[0.5,0.8],
		blendMode:0,
        existData:[	
			{t:['Time',47]},
			//{t:['G',['"enemy"','"object"']],a:['C',152,[magicDamage,0,0,0]],p:[-1,true,true],c:['S','this.time > 20']},
        ],
        z:"MF_UG",
		collisionBox:['R',20,60],
		//dead:[[QJ.MPMZ.tl.ex_iceboundArrowsEnd]]
    });
};

// 雷击箭的 PixelFX：雷击第一帧就落地，0.1 秒后雷暴炸开。三颗无判定子弹各挂一层，同时开始、播完自动移除：
// 雷击和雷暴在角色之上(z 与原动画相同)，雷暴的地面部分(冲击环、裂纹、焦痕)在角色之下。
// 雷击不随蓄力等比缩放：太小就不像从天上劈下来了；落点离屏幕顶部越远放得越大，保证顶端伸出屏幕。起不来返回 false，退回动画 184
QJ.MPMZ.tl.ex_lightningBoltFx = function(posX, posY, magicScale) {
	if (!globalThis.ShiroinPixelFX?.shoot) return false;
	const fx = QJ.MPMZ.tl.ex_lightningBoltFx, flip = Math.randomInt(2) === 0;
	// QJ 会就地改写传入的数组，所以每颗子弹都要新的一份；stream 保证第一帧不被跳过
	const host = (effect, seed, z, scale) => ShiroinPixelFX.shoot(effect, {
		seed, scale: 1, flip, removeOnEnd: true, stream: true
	}, {
		position: [['S', posX], ['S', posY]],
		initialRotation: ['S', 0],
		imgRotation: ['F'],
		moveType: ['S', 0],
		scale,
		z,
		existData: [{ t: ['Time', 150] }]
	});
	try {
		if (!host('thunderclap-floor', fx.clapSeed, "E", magicScale)) return false;
		host('thunderclap', fx.clapSeed, "MF_UA", magicScale);
		const strikeScale = Math.max(Math.min(1.1, 0.6 + 0.5 * magicScale), (posY + 40) / fx.strikeHeight);
		host('lightning-strike', fx.strikeSeeds[Math.randomInt(fx.strikeSeeds.length)], "MF_UA", strikeScale);
	} catch (error) {
		console.warn('[雷击箭] Lightning strike 启动失败', error);
		return false;
	}
	for (const se of fx.sounds) AudioManager.playSe({ ...se, pan: 0 });
	return true;
};
// 雷击形状最显眼，种子多备几个，每个约 3.5~4 MiB；雷暴一个种子(约 5.5 MiB)加随机镜像。手机只用前两个，省内存
QJ.MPMZ.tl.ex_lightningBoltFx.strikeSeeds = [5, 8, 13].slice(0, Utils.isMobileDevice() ? 2 : 3);
// lightning-strike.js 的 TOP：雷击在缩放 1 时的高度，略留余量
QJ.MPMZ.tl.ex_lightningBoltFx.strikeHeight = 490;
QJ.MPMZ.tl.ex_lightningBoltFx.clapSeed = 6;
// 原来写在动画 184 里的音效，现在在雷击落地时播放
QJ.MPMZ.tl.ex_lightningBoltFx.sounds = [
	{ name: 'Explosion4', volume: 15, pitch: 150 },
	{ name: 'Thunder5', volume: 90, pitch: 100 },
	{ name: 'Thunder6', volume: 70, pitch: 110 },
	{ name: 'Paralyze3', volume: 20, pitch: 150 }
];
QJ.MPMZ.tl.ex_lightningBoltFx.prewarm = function() {
	const fx = globalThis.ShiroinPixelFX, own = QJ.MPMZ.tl.ex_lightningBoltFx;
	if (!fx?.prewarm) return;
	for (const seed of own.strikeSeeds) fx.prewarm('lightning-strike', { seed });
	fx.prewarm('thunderclap', { seed: own.clapSeed });
	fx.prewarm('thunderclap-floor', { seed: own.clapSeed });
	fx.prewarm('electric-net', QJ.MPMZ.tl.ex_electricTrapFx.look);
};
// 雷暴炸开时的电流声(原动画第 10 帧)
QJ.MPMZ.tl.ex_lightningBoltCrackle = function() {
	AudioManager.playSe({ name: 'Paralyze1', volume: 55, pitch: 100, pan: 0 });
};

//千鸟-雷击箭
QJ.MPMZ.tl.ex_lightningBolt = function() {


    let posX = this.inheritX();
    let posY = this.inheritY();
    let magicScale = 0.2 + ($gameVariables.value(129) / 200);
	magicScale = Math.min(magicScale, 1.5);
	let magicDamage = Math.round((20 + chahuiUtil.getVarianceDamage(3)) * magicScale);
    const effectTag = 'shiroinLightningBoltEffect';
    const showEffect = $gameMap.getGroupBulletListQJ(effectTag).length < 2;
    const pixelFx = showEffect && QJ.MPMZ.tl.ex_lightningBoltFx(posX, posY, magicScale);
    // 判定窗口对齐画面：PixelFX 雷击第一帧就落地，动画 184 要到第 30 帧才劈下
    const strikeTiming = pixelFx ? "this.time > 2 && this.time < 10" : "this.time > 30 && this.time < 38";
    let bullet = QJ.MPMZ.Shoot({
		img: showEffect && !pixelFx ? ['A', 184] : "null1",
        position:[['S',posX],['S',posY]],
		groupName:showEffect ? [effectTag] : [],
        initialRotation:['S',0],
        imgRotation:['F'],
        scale:magicScale,
        opacity:1,
		anchor:[0.5,0.5],
        moveType:['S',0],
		collisionBox:['E', 200, 150],
        blendMode:1,
        existData:[	
		    {t:['Time',59]},
			{t:['G',['"enemy"','"object"']], a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[magicDamage,{noDurLoss:true,noHitEffect:true,magicAttack:true,specifyAddedStatus:true,addedStatusType:7,addedStatusChance:5000}]],p:[-1,true,true],c:['S',strikeTiming]},
        ],
        z:pixelFx ? "E" : "MF_UA"
    });
	if (pixelFx) bullet.addMoveData("F",[8,9999,QJ.MPMZ.tl.ex_lightningBoltCrackle]);
	
	let chance = 5000;
	let onWater = QJ.MPMZ.tl.ex_isWaterAt(this.x, this.y, 12);
	if( onWater || chance > Math.randomInt(10000) ){
	    bullet.addMoveData("F",[30,9999,QJ.MPMZ.tl.ex_electricTrap]);
	}
}

// 电击陷阱的 PixelFX 电网：一颗无判定子弹从铺开挂到收回，判定弹带着返回的组名，组里没有子弹时电网自动收回。
// z 与原动画相同(角色之下、加算)。电网半径 110 = 判定椭圆宽度的一半，子弹缩放与判定弹的 magicScale 一致。起不来返回 null，退回原动画
QJ.MPMZ.tl.ex_electricTrapFx = function(posX, posY, magicScale) {
	if (!globalThis.ShiroinPixelFX?.shoot) return null;
	const group = 'electricNet' + this.index;
	try {
		const host = ShiroinPixelFX.shoot('electric-net', {
			...QJ.MPMZ.tl.ex_electricTrapFx.look, scale: 1, flip: Math.randomInt(2) === 0,
			hold: true, holdWhile: group, removeOnEnd: true
		}, {
			position: [['S', posX], ['S', posY]],
			initialRotation: ['S', 0],
			imgRotation: ['F'],
			moveType: ['S', 0],
			scale: magicScale,
			z: "MF_BA",
			existData: [{ t: ['Time', 420] }]
		});
		if (host) QJ.MPMZ.tl.ex_electricTrapGlow(host, group);
		return host ? group : null;
	} catch (error) {
		console.warn('[电击陷阱] Electric net 启动失败', error);
		return null;
	}
};
// 一份录制 72 帧约 8 MiB，闪电每帧都是新的，一个种子 + 随机水平镜像就够了
QJ.MPMZ.tl.ex_electricTrapFx.look = {seed: 7};

// 电网的自发光(Shiroin_GpuLighting,挂在电网宿主子弹上):金色取 electric-net 色板 GOLD 的第六阶,像电一样闪烁;
// 半径按电网半径 110 放宽一些,随宿主缩放(蓄力越大电网越大,光也越大)。铺开(in 16 帧 30fps)时渐亮;
// group 是判定弹的组名:组空了电网开始收回(out 16 帧 30fps ≈ 32 游戏帧),光同时淡掉。
// 没有 group 时(PixelFX 起不来、退回动画 132)光挂在判定弹上,判定弹到时消失
QJ.MPMZ.tl.ex_electricTrapGlow = function(bullet, group) {
	const lighting = globalThis.ShiroinGpuLighting;
	if (!lighting?.setBulletGlow?.(bullet, QJ.MPMZ.tl.ex_electricTrapGlow.look) || !group) return;
	bullet.addMoveData('F', [2, 2, QJ.MPMZ.tl.ex_electricTrapGlowCheck, [group]]);
};
QJ.MPMZ.tl.ex_electricTrapGlow.look = {
	radius: 140, gain: 0.9, color: '#ffd23c', core: 0, flicker: true, fadeIn: 24,
	falloff: 1, height: 0, shine: 0, scaleWithBullet: true
};
QJ.MPMZ.tl.ex_electricTrapGlow.fadeOut = 32;
QJ.MPMZ.tl.ex_electricTrapGlowCheck = function(group) {
	if ($gameMap.getGroupBulletListQJ(group).length) return;
	globalThis.ShiroinGpuLighting?.fadeBulletGlow?.(this, QJ.MPMZ.tl.ex_electricTrapGlow.fadeOut);
};

//电击陷阱
QJ.MPMZ.tl.ex_electricTrap = function() {

    let posX = this.inheritX();
    let posY = this.inheritY();
	let magicScaleX = this.scaleY * 0.8;
	let magicScaleY = magicScaleX * 0.6;
	let damage = Math.round(0.2 * chahuiUtil.getVarianceDamage(2) * magicScaleX);
	const effectTag = 'shiroinElectricTrapEffect';
	const showEffect = $gameMap.getGroupBulletListQJ(effectTag).length < 2;
	const fxGroup = showEffect ? QJ.MPMZ.tl.ex_electricTrapFx.call(this, posX, posY, magicScaleX) : null;
	const trap = QJ.MPMZ.Shoot({
		img: showEffect && !fxGroup ? ['A', 132, -1] : "null1",
		groupName:showEffect ? (fxGroup ? [effectTag, fxGroup] : [effectTag]) : [],
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        scale:[magicScaleX,magicScaleY],
        opacity: 1,
        moveType:['S',0],
        //blendMode:3,
        ...(fxGroup ? {} : {hue: 236}),
		collisionBox:['E', 220, 165],
		//collisionBox:['R',160,160],
        existData:[	
		    {t:['Time',300]},
			{t:['G',['"enemy"','"object"']],
          a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [
            damage,
            {
			  magicAttack:true,
              orbitingDamage:true,
              noHitEffect:true,
              noDurLoss:true,
              specifyAddedStatus:true,
              addedStatusType:7,
              addedStatusChance:3300
            }
          ]],p:[-1,true,true],c:['T',0,15,true]},
		    {t:['B',['playerFeet']],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[10,2,7,3300]],p:[-1,true,true],c:['T',0,15,true]}
        ],
        z:fxGroup ? "E" : "MF_BA",
        moveF: [ 
        ]
    });
	// 退回动画 132 时没有电网宿主,光挂在判定弹上
	if (trap && showEffect && !fxGroup) QJ.MPMZ.tl.ex_electricTrapGlow(trap, null);
}
