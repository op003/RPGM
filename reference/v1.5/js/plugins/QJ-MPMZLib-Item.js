//=============================================================================
//
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][道具特效模板]
 * @author 仇九
 *
 * @help 
 * 
 *
 */
//=============================================================================
//
//=============================================================================

// 酊剂只附着于使用时的主手近战武器；换装时清除，不创建地图监听子弹。
(() => {
    const isMeleeWeapon = weapon => weapon && [1, 2].includes(weapon.wtypeId);

    QJ.MPMZ.tl.prepareWeaponTincture = function() {
        const actor = $gameParty.leader();
        const item = $gameParty.lastItem();
        const weapon = actor && actor.equips()[0];
        if (!item || item.id < 81 || item.id > 84 ||
            !isMeleeWeapon(weapon) || !$gameParty.hasItem(item)) return null;
        return {
            itemId: item.id,
            actorId: actor.actorId(),
            weaponId: weapon.id,
            revision: actor._weaponTinctureRevision || 0
        };
    };

    QJ.MPMZ.tl.applyWeaponTincture = function(use) {
        if (!use) return false;
        const actor = $gameParty.leader();
        const weapon = actor && actor.equips()[0];
        const item = $dataItems[use.itemId];
        // 使用动画期间换过武器，即使换回原武器，也取消本次使用。
        if (!actor || actor.actorId() !== use.actorId || !isMeleeWeapon(weapon) ||
            weapon.id !== use.weaponId || (actor._weaponTinctureRevision || 0) !== use.revision ||
            !$gameParty.hasItem(item)) return false;
        const stateId = use.itemId + 45;
        actor.addState(stateId);
        if (!actor.isStateAffected(stateId)) return false;
        $gameParty.loseItem(item, 1);
        return true;
    };

    Game_Actor.prototype.onTinctureWeaponChange = function(previousWeapon) {
        if (this.equips()[0] === previousWeapon) return;
        this._weaponTinctureRevision = (this._weaponTinctureRevision || 0) + 1;
        for (const stateId of [126, 127, 128, 129]) {
            this.removeState(stateId);
            if (this === $gameParty.leader()) {
                $gameSystem.removeGameTimeEventByKey("state" + stateId);
            }
        }
    };

    // 正常换装和丢弃装备经过回调。
    for (const name of ["changeEquip", "discardEquip"]) {
        const original = Game_Actor.prototype[name];
        Game_Actor.prototype[name] = function(...args) {
            const previousWeapon = this.equips()[0];
            const result = original.apply(this, args);
            this.onTinctureWeaponChange(previousWeapon);
            return result;
        };
    }
})();

(() => {
	const SALMON_ITEM_ID = 142;
	const KING_SALMON_ITEM_ID = 143;
	const ICON_X = 1880;
	const COUNT_X = 1780;
	const SALMON_Y = 1000;
	const KING_SALMON_Y = 920;

	const itemCount = itemId => {
		const item = $dataItems[itemId];
		return item ? $gameParty.numItems(item) : 0;
	};

	const countImage = count => ({
		text: count,
		arrangementMode: 0,
		textColor: "#ffffff",
		fontSize: 40,
		outlineColor: "#000000",
		outlineWidth: 0,
		fontFace: "x10y12pxDonguriDuel",
		fontItalic: false,
		fontBold: true,
		immuneTimeStop: true,
		width: 120,
		height: 60,
		textAlign: 6,
		lineWidth: 0,
		lineColor: "#ffffff",
		lineRate: 1.0,
		backgroundColor: null,
		backgroundOpacity: 1,
		shadowBlur: 8,
		shadowOffsetX: 0,
		shadowOffsetY: 0
	});

	const shootIcon = (iconIndex, posY, scale, zoom) => QJ.MPMZ.Shoot({
		img: ["I", iconIndex],
		groupName: ["fish"],
		position: [["S", ICON_X / zoom], ["S", posY / zoom]],
		initialRotation: ["S", 0],
		imgRotation: ["S", 0],
		moveType: ["S", 0],
		opacity: 1,
		scale,
		z: "S",
		onScreen: true,
		existData: [],
		timeline: ["B", 0, 120, [0.75, 60]]
	});

	const shootCount = (count, posY, zoom, monitor) => {
		const bullet = QJ.MPMZ.Shoot({
			img: ["T", countImage(count)],
			position: [["S", COUNT_X / zoom], ["S", posY / zoom]],
			groupName: ["fish"],
			initialRotation: ["S", 0],
			imgRotation: ["F"],
			opacity: 1,
			moveType: ["S", 0],
			z: "S",
			scale: 1 / zoom,
			onScreen: true,
			existData: [],
			moveF: monitor
				? [[40, 40, QJ.MPMZ.tl.countTradableSalmon, [{refresh: true}]]]
				: []
		});
		if (bullet) bullet._tradableSalmonCount = count;
		return bullet;
	};

	const clearKingSalmon = monitor => {
		const icon = monitor._tradableKingSalmonIcon;
		const counter = monitor._tradableKingSalmonCounter;
		if (icon && !icon.dead) icon.setDead();
		if (counter && !counter.dead) counter.setDead();
		monitor._tradableKingSalmonIcon = null;
		monitor._tradableKingSalmonCounter = null;
	};

	const showKingSalmon = (monitor, count, zoom) => {
		clearKingSalmon(monitor);
		monitor._tradableKingSalmonIcon = shootIcon(1330, KING_SALMON_Y, 1 / zoom, zoom);
		monitor._tradableKingSalmonCounter = shootCount(count, KING_SALMON_Y, zoom, false);
	};

	const refreshCounts = monitor => {
		if (!monitor || monitor.dead) return;

		const salmonCount = itemCount(SALMON_ITEM_ID);
		if (monitor._tradableSalmonCount !== salmonCount) {
			monitor._tradableSalmonCount = salmonCount;
			monitor.changeAttribute("img", ["T", countImage(salmonCount)]);
		}

		const kingSalmonCount = itemCount(KING_SALMON_ITEM_ID);
		const icon = monitor._tradableKingSalmonIcon;
		const counter = monitor._tradableKingSalmonCounter;
		const displayExists = icon && !icon.dead && counter && !counter.dead;

		if (kingSalmonCount <= 0) {
			if (icon || counter) clearKingSalmon(monitor);
			return;
		}

		const zoom = $gameScreen.zoomScale() || 2;
		if (!displayExists) {
			showKingSalmon(monitor, kingSalmonCount, zoom);
		} else if (counter._tradableSalmonCount !== kingSalmonCount) {
			counter._tradableSalmonCount = kingSalmonCount;
			counter.changeAttribute("img", ["T", countImage(kingSalmonCount)]);
		}
	};

	QJ.MPMZ.tl.countTradableSalmon = function(extra = {}) {
		if (extra.refresh) {
			refreshCounts(this);
			return;
		}

		const zoom = $gameScreen.zoomScale() || 2;
		const salmonCount = itemCount(SALMON_ITEM_ID);

		// 142 号道具无论持有量多少都显示，未持有时显示 0。
		shootIcon(1329, SALMON_Y, 0.5, zoom);
		const monitor = shootCount(salmonCount, SALMON_Y, zoom, true);
		if (!monitor) return;

		// 143 号道具只在持有量大于 0 时显示，并由 142 号计数器统一监视。
		const kingSalmonCount = itemCount(KING_SALMON_ITEM_ID);
		if (kingSalmonCount > 0) showKingSalmon(monitor, kingSalmonCount, zoom);
	};
})();

// aki商店初始化商品布局
QJ.MPMZ.tl.initializeAkiShopItems = function(extra = {}) {
    const shop = $gameMap.event(this._eventId);
	if (!shop || shop._productList) return;

    let list = [];
	// 三色糖果
	for (let itemId = 30; itemId < 33; itemId++) {
		for (let i = 0; i < 2 + Math.randomInt(4); i++) {
			list.push(itemId);
		}
    }
	// 水馒头
 	for (let itemId = 0; itemId < 3; itemId++) {
		list.push(33);
    }   
	// 寿司布丁
	if (!$gameParty.hasItem($dataItems[77])) list.push(77);
	// 成人录像带
	if (!$gameParty.hasItem($dataItems[189])) list.push(189);
	// 猫娘同人本
	if (!$gameParty.hasItem($dataItems[192])) list.push(192);	
	// 触手玩具
	if (!$gameParty.hasItem($dataItems[193])) list.push(193);

	// aki的祈祷
	const hasArmor77 = DataManager._independentArmors.some(
    armor => armor && armor.baseItemId === 77);
	if (!hasArmor77) list.push(2077);

	// 爱神荡漾
	const hasArmor300 = DataManager._independentArmors.some(
    armor => armor && armor.baseItemId === 300);
	if (!hasArmor300) list.push(2300);

	shop._productList = list;
    
};

// 头顶名称显示
QJ.MPMZ.tl.targetDisplayNameMonitor = async function(extra = {offsetX:0, offsetY:0}) {
	if (!this) return;
	if (extra.groupName) {
		// 监听名称框显示/隐藏
		let value = 1;
		if ($gameMessage.isBusy()) {
			if (this.opacity >= value) this.changeAttribute("opacity", `0|${value}~30/0~99999|0`);
			return;
		}
		let tag   = extra.groupName;
		let check = QJ.MPMZ.getBulletNumberBM(-1, ['C', 24], [tag]);
		if (check === 0) {
			if (this.opacity >= value)  this.changeAttribute("opacity", `0|${value}~30/0~99999|0`);
		} else {
			if (this.opacity <= 0)      this.changeAttribute("opacity", `0|0~30/${value}~99999|${value}`);   
		}
		return;
	}

    let groupName = extra.object + this._eventId;
    if ($gameMap.getGroupBulletListQJ(groupName).length > 0) return;

	let lang = ConfigManager.language; 
	let checkName = extra.object + lang;
	const ok = await Promise.resolve(
			QJ.MPMZ.tl.checkPictureExists(['img','projectiles','object_name'], `${checkName}.png_`)
		);	
	if (!ok) lang = 2;	
	let imgName = "object_name/" + extra.object + lang;
	const offsetX = extra.offsetX || 0;
	const offsetY = extra.offsetY || 0;
	const scale = extra.scale || 0.75;
	const eid = this._eventId;
	let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ() + ${offsetX}`;
	let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ() + ${offsetY}`;
	// [Shiroin 2026-11-17] 原来 moveType ['D',true] 每帧 eval 上面两段位置脚本，外加每帧 eval 一次存在判定。
	//   偏移是普通数字时改用 QJ 自带的跟随移动 ['B',eid,四个朝向的偏移,false]：取的同样是
	//   screenBoxX/YShowQJ()+偏移(仅浮点加法先后不同，横向偏移为 0 时完全相同)；事件不存在时
	//   跟随移动当帧 setDead，与原存在判定一样无死亡动画，所以那条判定一并去掉。位置脚本只在生成时求值一次。
	const plainOffsets = [offsetX, offsetY].every(v => typeof v === 'number' && Number.isFinite(v));
	QJ.MPMZ.Shoot({
		img:imgName,
		groupName:[groupName],
		position:[['S',posX],['S',posY]],
		initialRotation:0,   // 原为 ['S',0]，求值结果同为 0
		scale,
		opacity: 1,
		imgRotation:['F'],
		z: 6,
		collisionBox:['C',420],
		moveType: plainOffsets
			? ['B', eid, offsetX, offsetY, offsetX, offsetY, offsetX, offsetY, offsetX, offsetY, false]
			: ['D',true],
		existData: plainOffsets ? [] : [
			{t:['S', `!$gameMap.event(${eid})`, true]}
		],
		moveF:[
			[30,30,QJ.MPMZ.tl.targetDisplayNameMonitor, [{groupName}]]
		]
	});
};

// 自动贩售机功能初始化
QJ.MPMZ.tl.initVendingMachineFunctions = function(extra = {}) {

    if (extra.calculateDrinkPrice) {
		// 计算饮料价格（考虑罚金）
		let value = 100;
		value    += $gameSelfVariables.value([1, 12, 'penaltyRate']) * 100;
		$gameVariables.setValue(86, value);
		this.itemPrice = value;		
	    return;
    }

    if (extra.checkPurchase) {
		this.isBulkPurchase = false;
		const selectedValue = $gameVariables.value(90);
		const event = $gameMap.event(this._eventId);
		const selectedIds = Array.isArray(selectedValue)
			? selectedValue
			: (selectedValue > 0 ? [selectedValue] : []);
		event._selectedId = selectedIds;
		if (selectedIds.length > 0) {
			this.coinCount = selectedIds.length;
			if (selectedIds.length > 1) {
				// 批量购买的情况
				this.isBulkPurchase = true;
				this.itemPrice *= selectedIds.length;
				if ($gameParty.gold() < this.itemPrice ) {
                    return;
				}
			}
			// 从商品列表逐一剔除
			const arr = event._productList;
			for (const id of selectedIds) {
				const index = arr.indexOf(id);
				if (index !== -1) arr.splice(index, 1);
			}
		}		
	    return;
    }
    // 根据天气调整可乐的出货率
	$gameSystem.cloneDefaultEnemyLoot(5);
	let tables  = $gameSystem.getEnemyLootOverride(5);
	let weight =$gameSwitches.value(123) ? 15 : 1;
	if (tables && tables[0]) {
		let t = tables[0];
		t.pools.forEach(function(pool) {
			if (pool.name === "Item 35") {
				pool.weight = weight;
			}
		});
		// 解锁后上架 29 号物品(野生龙奶)，权重 5
		// 上面每次都从数据库重新克隆掉落表，所以这里不会重复插入
		if ($gameSelfSwitches.value([1, 124, 'M'])) {
			t.insert(new DropPool("Item 29", 5, 1, 1));
		}
	}
	// 填充贩售机货物列表
    let ev = $gameMap.event(this._eventId);
    let num = 10 + Math.randomInt(10);
    ev._productList = [];
    for (let i = 0; i < num; i++) {
        let id = dingk.Loot.calculateRandomItemIndex(5);
        ev._productList.push(id);
    }	
};


// 大瓶可乐投掷物
QJ.MPMZ.tl.bigBottleCokeThrowables = function(extra = {}, args) {

   if (extra.checkShake) {
	  const player = $gamePlayer;
	  if (!player.isMoved()) return;
	  const direction = player._direction;
	  if (this._remDirection === direction && Math.random() > 0.1) return;
	  this._remDirection = direction;
	  this.addTimelineEffect('S',[-1, 2+Math.randomInt(3), 2]);
      if (Math.random() > 0.5) return;
	  let seName = "coke_shaking_vfx" + Math.randomInt(4);
	  AudioManager.playSe({name: seName, volume: 70, pitch: 90 + Math.randomInt(20), pan: 0});	
	  this._shakeCount = this._shakeCount || 0;
	  this._shakeCount += 1;
	  // 根据摇晃次数决定临界状态
	  let heat = Math.min(255, this._shakeCount);
	  if (heat > 180 && Math.random() > 0.6) {
		  // 超过临界值会自爆
		  $gamePlayer.drill_EASA_setEnabled( true );
		  QJ.MPMZ.tl.bigBottleCokeThrowables.call(this, {cokeExplosion: true});
		  this.setDead();
		  return;
	  }
      this.changeAttribute('tone', [heat, 0, 0, 0]);
	  let newScale = this.data.oldScale * (1 + (heat / 150));
	  this.changeAttribute('scale', newScale);
	  return;
   }

   if (extra.Shoot) {
		$gamePlayer.drill_EASA_setEnabled( true );
		let ImgIndex = $gameParty.lastItem().iconIndex; 
	    let seName = "Wind7";
	    AudioManager.playSe({name: seName, volume: 85, pitch: 90 + Math.randomInt(20), pan: 0});				
		QJ.MPMZ.Shoot({
			groupName:['Coke'],
			img:['I',ImgIndex],
			position:[['S', this.inheritX()],['S', this.inheritY()]],
			initialRotation:['S', QJ.MPMZ.tl.ex_lineThrowDeg(this)],
			oldScale: this.data.oldScale,
			moveType:['S','0|12~120/4~999|4'],
			scale: this.scaleX,
			imgRotation:['R',16,true],
			existData:[	
				{t:['Time',120]},
				{t:['R',[255]], a:['F', QJ.MPMZ.tl.bigBottleCokeThrowables, [{cokeExplosion: true}]]},
				{t:['G',['"enemy"', '"object"']], a:['F', QJ.MPMZ.tl.bigBottleCokeThrowables, [{cokeExplosion: true}]], d:[1,30,2]},
				{t:['P'], a:['F', QJ.MPMZ.tl.bigBottleCokeThrowables, [{cokeExplosion: true}]], d:[1,30,2], c: ['S', 'this.time > 10'] }
			],
			collisionBox:['C', Utils.isMobileDevice() ? 48 : 24]
		});	
		return;
   }

   if (extra.cokeExplosion) {
	   let posX = this.inheritX();
	   let posY = this.inheritY();	
	   let scale = this.scaleX * 2;
	   // 只有蓄力到一定程度才会爆炸
	   if (scale  < this.data.oldScale * 2.4) {
		   let damage = 20 + Math.randomInt(20);
		   let extra = {nonPlayerDamage:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:0};
		   QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['G',['"enemy"','"object"']],['F',QJ.MPMZ.tl.ex_toEnemyAttack,[damage,extra]],['C',30]);		
           return;
	   }
	   // 保留原有爆炸范围，瓶身的显示倍率已统一。
	   QJ.MPMZ.tl.ex_JackBombEffect(posX, posY, 1, scale * (Utils.isMobileDevice() ? 2 : 1));
	   let seName = "大爆発 ドカーン 炎上 爆弾 兵器 火薬";
	   AudioManager.playSe({name: seName, volume: 85, pitch: 90 + Math.randomInt(20), pan: 0});	   
	   return;
   }

   let ImgIndex = $gameParty.lastItem().iconIndex;   
   const time = Utils.isMobileDevice() ? 45 : 15;
   const scale = 0.5;
   QJ.MPMZ.tl.ex_lineThrowRegister(QJ.MPMZ.Shoot({
        // 直线投掷指示线：从瓶子位置出手，速度 12→4 / 120 帧最远约 952 像素；判定半径随瓶子摇大；撞墙(区域255)也会爆炸
        lineThrow: { origin: 'held', range: 952, radius: Utils.isMobileDevice() ? 48 : 24, scaleFromHeld: true, groups: ['"enemy"', '"object"'], region: [255], wallHit: true, ready: time },
        img:['I',ImgIndex],
		position:[['P'],['P']],
        initialRotation:['S',0],
		imgRotation:['F'],
        moveType:['B',-1,0,-20,0,-20,0,-20,0,-20],
        collisionBox:['C', Utils.isMobileDevice() ? 16 : 8],
		oldScale: scale,
        scale,
        existData:[
			{t:['S','QJ.MPMZ.tl.ex_lineThrowTrigger.call(this)',true], a:['F',QJ.MPMZ.tl.bigBottleCokeThrowables,[{Shoot:true}]]},  
        ],
		moveF: [
            [0, 0, QJ.MPMZ.tl.bigBottleCokeThrowables,[{checkShake:true}]]
		],
		trailEffect:[],
    }));
};

// 水馒头投掷物
QJ.MPMZ.tl.SpringyMizumanjuThrowables = function(extra = {}, args) {

   if (extra.getEaten) {
		let eid = args.target._eventId;
		let Event = "event:" + eid;
		let Ename = "heart-" + eid;
		let Effectiveness = QJ.MPMZ.tl.ex_getEnemyStateEffectiveness(eid, 10, true);
		if (Effectiveness <= 0) return;
		args.target._SensitivityUp = true;
        $gameScreen._particle.particleSet(0,Ename,Event,"heart");	
		QJ.MPMZ.tl.ex_enemyFullness.call(args.target, {value: Math.floor(300 * Effectiveness)});
		QJ.MPMZ.Shoot({
			groupName:['SensitivityUp'],
			position:[['P'],['P']],
			initialRotation:['S',0],
			imgRotation:['F'],
			moveType:['S',0],
			existData:[
				{t:['Time', 420]} 
			],
			deadJS: [
				 `$gameScreen._particle.particleClear("${Ename}");
				  if ($gameMap.event(${eid})) {
					  $gameMap.event(${eid})._SensitivityUp = false;			
				}`
			]
		});			
        return;
   }

   if (extra.eatenByOniichan) {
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
		let time = 5;       		
		let player = $gameParty.leader();
		if ($gameSystem.hasGameTimeEvent("state76")) {
			player.addState(76);
			$gameSystem.adjustGameTimeEventDelay('state7', time, true);
		} else {
			player.addState(76);
			$gameSystem.addGameTimeEvent({
				key: 'state76',
				command: 'remove',
				delayMinutes: time,
				target: 76,
				condition: 'true'
			});
		}
		// O奋度上升
		let value = $gameVariables.value(25);
		if (value < 80) {
			value += 5 + Math.randomInt(10);
            $gameVariables.setValue(25, value);
		}			
        return;
   }

   if (extra.Shoot) {
		$gamePlayer.drill_EASA_setEnabled( true );
		let ImgIndex = $gameParty.lastItem().iconIndex; 
		QJ.MPMZ.Shoot({
			groupName:['SpringyMizumanju'],
			img:['I',ImgIndex],
			position:[['P'],['P']],
			initialRotation:['S', QJ.MPMZ.tl.ex_lineThrowDeg(this)],
			moveType:['S','0|9~120/0~999|0'],
			scale: 0.5,
			imgRotation:['R',16,true],
			existData:[	
				{t:['Time',120]},
				{t:['R',[255]]},
				{t:['G',['"enemy"']], a:['F',QJ.MPMZ.tl.SpringyMizumanjuThrowables,[{getEaten:true}]], d:[1,30,2]},
				{t:['P'], a:['F',QJ.MPMZ.tl.SpringyMizumanjuThrowables,[{eatenByOniichan:true}]], d:[1,30,2], c: ['S', 'this.time > 10'] }
			],
			collisionBox:['C',32],
		});	
	    return;
   }

   let ImgIndex = $gameParty.lastItem().iconIndex;   
   const time = Utils.isMobileDevice() ? 45 : 15;
   const scale = 0.5;
   QJ.MPMZ.tl.ex_lineThrowRegister(QJ.MPMZ.Shoot({
        // 直线投掷指示线：速度 9→0 / 120 帧最远约 536 像素；判定半径 32×0.5；只打 enemy；区域255 撞墙
        lineThrow: { origin: 'P', range: 536, radius: 16, groups: ['"enemy"'], region: [255], ready: time },
        img:['I',ImgIndex],
		position:[['P'],['P']],
        initialRotation:['S',0],
		imgRotation:['F'],
        moveType:['B',-1,0,-30,0,-30,0,-30,0,-30],
        collisionBox:['C', Utils.isMobileDevice() ? 16 : 8],
        scale,
        existData:[
			{t:['Time',1200]},
			{t:['S','QJ.MPMZ.tl.ex_lineThrowTrigger.call(this)',true], a:['F',QJ.MPMZ.tl.SpringyMizumanjuThrowables,[{Shoot:true}]]},
        ],
		trailEffect:[],
    }));
};

// 塔罗牌-死亡/死神
QJ.MPMZ.tl.summonTheDeathDevil = function(extra = {}, args) {

    if (extra.death) {
        const target = args?.target;
        if (!(target instanceof Game_Event || target instanceof Game_Player)) return;
        // 原动画 1.6 秒时灵魂已升起约 42 像素；1.3 倍速下约在 1.23 秒到达。
        const separationTime = 1.6;
        const mapId = $gameMap.mapId();
        const eventId = target instanceof Game_Event ? target.eventId() : -1;
        let soul;
        const fx = globalThis.ShiroinPixelFX;
        if (fx?.shoot) {
            try {
                const sprite = SceneManager._scene?._spriteset?.findTargetSprite?.(target);
                soul = fx.shoot('soul-rise', {
                    actorFrom: eventId, stream: true,
                    scale: 1, removeOnEnd: true
                }, {
                    position: [sprite?.x ?? target.screenX(), sprite?.y ?? target.screenY()],
                    scale: [sprite?.scale.x ?? 1, sprite?.scale.y ?? 1],
                    initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0], z: 'E',
                    immuneTimeStop: true, existData: [{t: ['Time', 300]}]
                });
            } catch (error) {
                console.warn('[死亡塔罗牌] Soul rise 启动失败', error);
            }
        }
        const resolveDeath = () => {
            if (eventId === -1 ? $gamePlayer !== target : $gameMap.mapId() !== mapId || $gameMap.event(eventId) !== target) return;
            // Worker 冷启动或动画暂停时，以这颗灵魂自己的播放进度为准。
            if (soul && fx.bullet(soul) === soul && fx.elapsed(soul) + 1e-6 < separationTime) {
                setTimeout(resolveDeath, 32);
                return;
            }
            if (eventId === -1) {
                $gameParty.leader().setHp(0);
                chahuiUtil.unlockSpecificAchievement('YouAreAlreadyDead');
            } else if (!$gameSelfSwitches.value([mapId, eventId, 'G'])) {
                $gameSelfVariables.setValue([mapId, eventId, 'HP'], 0);
                $gameSelfSwitches.setValue([mapId, eventId, 'D'], true);
                Zzy.TWF.allowDeathDevilPage(target);
            }
        };
        setTimeout(resolveDeath, separationTime * 1000 / 1.3);
        return;
    }

    if (!this) return;
	QJ.MPMZ.Shoot({
		collisionBox:['R',1920,1080],
		position: [['E', 0], ['E', 0]],
		groupName:['death'],
		initialRotation: ['S', 0], 
		imgRotation: ['F'],		
		moveType: ['S', 0],
		existData: [
			{ t: ['Time', 40] },
			{ t:['G',['"enemy"']], a:['F', QJ.MPMZ.tl.summonTheDeathDevil, [{death:true}]], p:[-1,false,true] },
			{ t:['P'], a:['F', QJ.MPMZ.tl.summonTheDeathDevil, [{death:true}]], p:[-1,false,true], c:['S','this.time > 20']}
		],
	});
};

// 塔罗牌-女祭司
QJ.MPMZ.tl.summonTheFallenChurchEntrance = function(extra = {}) {
	const player = $gamePlayer;
	const c_area = $gameMap.drill_COFA_getShapePointsWithCondition(
		player._x, player._y, "圆形区域", 5,
		DrillUp.g_COFA_condition_list[10]);
	let valid = c_area.filter(function(p){
	var tx = p.x, ty = p.y + 1;
	return player.canPass(tx,ty,2)||player.canPass(tx,ty,4)||player.canPass(tx,ty,6)||player.canPass(tx,ty,8);
	});

	if (valid.length) {
	// 随机打乱候选点顺序
	for (let i = valid.length - 1; i > 0; i--) {
		let j = Math.randomInt(i + 1);
		[valid[i], valid[j]] = [valid[j], valid[i]];
	}

	$gameTemp._portalSpawned = false;

	valid.forEach(function(p) {
		let xx = p.x, yy = p.y;
		let code = `if(!$gameTemp._portalSpawned){
		                $gameParty.loseItem($dataItems[48], 1);
						$gameTemp._portalSpawned=true;
						let eid=$gameMap.spawnEventQJ(1,104,${xx},${yy},false);
						$gameMap.event(eid)._opacity=0;
					   }`;
		QJ.MPMZ.Shoot({
			position: [['Map', xx], ['Map', yy]],
			initialRotation: ['S', 0],
			imgRotation: ['F'],
			moveType: ['S', 0],
			anchor: [0.5, 0.5],
			collisionBox: ['C', 96],
			existData: [
				{t:['Time', 4], a:['S', code]},
				{t:['G',['"enemy"','"object"']], a:['S', ""]},
				{t:['NP'], a:['S', ""]},
			],
		});
	});
	}
};

// 封术卷轴
QJ.MPMZ.tl.sealingScrollEffects = function(extra = {}) {
	
	if (extra.displayFix) {
		(() => {
			const baseItemId = 80;
			const result = {
				checked: 0,
				migrated: 0,
				alreadyFingerprinted: 0,
				notHeld: 0,
				failed: 0
			};
			const baseItem = $dataItems[baseItemId];
			const list = Array.isArray(DataManager._independentItems)
            ? DataManager._independentItems
            : [];
			if (!baseItem) {
				console.error(
					"[SealingScrollMigration] 找不到基础物品:",
					baseItemId
				);
				result.failed++;
				return result;
			}
			const fingerprint =
				DataManager.makeIndependentTemplateFingerprint(baseItem);

			if (typeof fingerprint !== "string") {
				console.error(
					"[SealingScrollMigration] 无法生成模板指纹:",
					baseItem
				);
				result.failed++;
				return result;
			}

			for (const item of list) {
				if (!item || Number(item.baseItemId) !== baseItemId) {
					continue;
				}

				// 只处理玩家当前持有的卷轴实例
				if (!$gameParty || $gameParty.numItems(item) <= 0) {
					result.notHeld++;
					continue;
				}
				result.checked++;
				// 有指纹的实例已经由通用迁移函数负责
				if (typeof item._templateFingerprint === "string") {
					result.alreadyFingerprinted++;
					continue;
				}
				try {
					// 只修复备注解析结果，不触碰 sealingItems
					item.infoEval = String(baseItem.infoEval || "");
					item._templateFingerprint = fingerprint;
					result.migrated++;
				} catch (error) {
					result.failed++;
					console.error(
						"[SealingScrollMigration] 卷轴迁移失败:",
						item.id,
						error
					);
				}
			}
			console.log("[SealingScrollMigration]", result);
			return result;
		})();
        return;
	}


	const actor  = $gameParty.leader();	
	if (extra.sealToScroll) {
		let record = actor._equips.map(e => {
			return {_dataClass: e._dataClass, _itemId: e._itemId};
		  });
		this.sealingItems = record;
		// 封印完成，收掉玩家的装备
		const eqs = actor.equips();
		for (let slotIndex = 0; slotIndex <= 5; slotIndex++) {
			 let equips = eqs[slotIndex];
			 let target = slotIndex === 0 ? 4 : null;
			 actor.changeEquipById(slotIndex+1, target);
			 if (equips)  {
				 equips.isSealed = true;
				 $gameParty.loseItem(equips, 1);
				 // [Shiroin 2026-11-26] 封印特效要读装备栏图片(74+槽位)的坐标。死亡演出 CE4 会擦掉 1~90 号图片
				 //   (之后还在原图停 300 帧)，卷轴演出(CE303,主解释器 80 帧)不会被死亡打断，走到这里图片已是 null，
				 //   CE100 读 pic._x 崩。装备栏不在就不放特效，换装刷新照常。
				 const hasSlotPic = !!$gameScreen.picture(74 + slotIndex);
				 $gameMap.steupCEQJ(100,1,{equipChange:true, equipIndex:slotIndex, equipFadeOut:true, isSealed:hasSlotPic});
			 }
		}
	    return;
	}

	if (extra.releaseSeal) {
		for (let i = 0; i < this.sealingItems.length; i++) {
		  const e = this.sealingItems[i];
		  if (!e) continue;

		  let obj = null;
		  if (e._dataClass === 'weapon') obj = $dataWeapons[e._itemId];
		  else if (e._dataClass === 'armor') obj = $dataArmors[e._itemId];

		  if (obj) {
			//console.log(i, obj);  
			$gameParty.gainItem(obj, 1);
			obj.isSealed = undefined;
			actor.changeEquip(i, obj);
			// 同上：装备栏图片被擦掉时不放封印特效
			const hasSlotPic = !!$gameScreen.picture(74 + i);
			$gameMap.steupCEQJ(100,1,{equipChange:true, equipIndex:i, isSealed:hasSlotPic});
		  }
		}
		this.sealingItems = undefined;
	    return;
	}
	if (!this) return;
	let textArray = window.mapCommonEventDialogue?.sealingScroll;
	if (!textArray) textArray = [ "No items sealed yet",
                                  "Under Seal:"];
	let text      = textArray[0];							  
	// 若存在被封印的物品，显示出来							  								  
	if (this.sealingItems) {
		text = textArray[1];
		let sealing = "";
		for (let i = 0; i < this.sealingItems.length; i++) {
		  const e = this.sealingItems[i];
		  if (!e) continue;

		  let obj = null;
		  if (e._dataClass === 'weapon') obj = $dataWeapons[e._itemId];
		  else if (e._dataClass === 'armor') obj = $dataArmors[e._itemId];

		  if (obj && obj.iconIndex != null) {
			sealing += ` \\fs[34]\\i[${obj.iconIndex}]`;
		  }
		}		
		text += sealing;
	}
	console.log(text);
	$gameStrings.setValue(110, text);
};

// 稻草人/训练假人状态初始化
QJ.MPMZ.tl.initializeScarecrowState = async function(extra = {}) {
	
	if (!this) return;
	
	let OffsetX = 0;
	let OffsetY = -10;
	let scale   = 0.8;
	QJ.MPMZ.tl.ex_objectShadowGeneration.call(this,OffsetX,OffsetY,scale);
	QJ.MPMZ.tl.targetDisplayNameMonitor.call(this,{object:'Scarecrow', scale: 0.5, offsetY: -60});

	return;
	let posX = this.screenShootXQJ(); 
	let posY = this.screenShootYQJ() - 80;
	let lang = ConfigManager.language; 
	let checkName = "Scarecrow" + lang;
    const ok = await Promise.resolve(
      QJ.MPMZ.tl.checkPictureExists(['img','projectiles','object_name'], `${checkName}.rpgmvp`)
    );

    if (!ok) lang = 2;	
	let imgName = "object_name/Scarecrow" + lang;
	QJ.MPMZ.Shoot({
		 img:imgName,
		 groupName:['Scarecrow'],
		 position:[['S',posX],['S',posY]],
		 anchor:[0.5,0.5],
		 initialRotation:['S',0],
		 scale:0.5,
		 existData:[   ],
		 imgRotation:['F'],
		 z:"W",
		 moveType:['S',0],
		 blendMode:0,
		 collisionBox:['C',420],
		 moveF:[
			[20,20,QJ.MPMZ.tl.ex_AnuszEffectActivationCheck,["Scarecrow"]]
		 ]
	});	
};

// 奇怪的骑士状态初始化
QJ.MPMZ.tl.initializeWeirdKnightState = async function(extra = {}) {
	
    if (extra.groupName) {
		// 监听名称框显示/隐藏
		let value = 0.6;
		if ($gameMessage.isBusy()) {
			if (this.opacity >= value) this.changeAttribute("opacity", `0|${value}~30/0~99999|0`);
			return;
		}
		let tag   = extra.groupName;
        let check = QJ.MPMZ.getBulletNumberBM(-1, ['C', 24], [tag]);
        if (check === 0) {
           if (this.opacity >= value)  this.changeAttribute("opacity", `0|${value}~30/0~99999|0`);
        } else {
           if (this.opacity <= 0)      this.changeAttribute("opacity", `0|0~30/${value}~99999|${value}`);   
        }
		return;
    }

    if (extra.dialogueOpeningLine) {
        // 扭蛋检测必须最开始进行
		let gachaArray = $gameMap.drill_COET_getEventsByTag_direct("扭蛋");
		let throwArray = []; 
		let eid = this._eventId;
		if (gachaArray.length > 0) {
		  for (let idx = 0; idx < gachaArray.length; idx++) {
			   const i = gachaArray[idx];
			   if ($gameMap.event(eid)?.calcDistance(i._eventId) < 48) {
				   throwArray.push(i._eventId);
				   this._preventOptionDisplay = true;
			   }  
		    }
		}
		let type = String(this._sourceeventId);
		// 刷新选项文本
		QJ.MPMZ.tl._imoutoUtilGenerateOptionText.call(this, 30, type, {specifiedKey: "prototypeEventTemplate"});
        // 开场白后紧接着选项显示
		let index = 32;
		if ($gameSwitches.value(500)) index = 31;
		if ($gameSwitches.value(123)) index = 114;
		this.showPrototypeEventDialogue(type,String(index));
		if ($gameSwitches.value(500) && Math.random() > 0.7) {
			index = 33;
			if (throwArray.length > 0) this._preventOptionDisplay = true;
			this.showPrototypeEventDialogue(type,String(index));
		}
        // 如果实际存在扭蛋，切断选项显示的流程
		if (throwArray.length > 0) {
		this._gachaArray = throwArray;
		let labelName = "gachaProxyOpen";
			for (let i = 0; i < this._list.length; i++) {
				let command = this._list[i];
				if (command.code === 118 && command.parameters[0] === labelName) {
					this.jumpTo(i);
					return;
				}
			}
		}
		return;
	} 

    if (extra.checkItemPurchase) {
		let target = $gameMap.event(this._eventId);
		let type   = String(this._sourceeventId);
		if ($gameParty.gold() < this.price) {
            // 钱不够，购买失败
		    let index = 49 + Math.randomInt(2);
		    this.showPrototypeEventDialogue(type,String(index));
			return;
		}
		$gameParty.gainGold(-this.price);
		const itemsId = this.selectedIds;
		for (const id of itemsId) {
			let item = $dataItems[id];
			if (item) {
				$gameParty.gainItem(item, 1);
				if (id !== 410) QJ.collectionCheck(0, id); 
				let index = target._productList.indexOf(id);
				target._productList.splice(index, 1); 
				// 成功购买游戏机标记
				if (id === 15) this.hasPurchased = true;		
			}
		}		
		AudioManager.playSe({ name: "Shop1", volume: 80, pitch: 100, pan: 0 });
        if (!this.hasPurchase) {
		    index = 47 + Math.randomInt(2);
		    this.showPrototypeEventDialogue(type,String(index));
		}		
		return;
	}
 
	if (!this) return;
	
	if ($gameMap.getGroupBulletListQJ('Knight').length > 0) return;
	let target = this._eventId;
	// 初次接触的自动监听
	if (!$gameSelfSwitches.value([1, 11, 'A'])) {
		if ($gameParty.hasItem($dataItems[15])) {
		// 旧存档适配	
	        $gameSelfSwitches.setValue([$gameMap.mapId(), target, 'A'], true);
			$gameSelfSwitches.setValue([1, 11, 'A'], true);
		}		
		QJ.MPMZ.Shoot({
			position: [['Map', 21],['Map', 5]],
			initialRotation: ['S', 0],
			imgRotation: ['F'],
			moveType: ['S', 0],
			collisionBox: ['R',288,144],
			existData: [	
			   { t:['S', "$gameSelfSwitches.value([1, 11, 'A'])", true] }, 
			   { t:['P'], a:['S', `if (!$gameTemp._isInBattle) {
									  $gameMap.event(${target})?.start();							  
								  }`] 
			   }
			],
		});
	} else {
		$gameSelfSwitches.setValue([$gameMap.mapId(), target, 'A'], true);
		if ($gameParty.hasItem($dataItems[15])) {
			const item = $dataItems[411];
            if (!$gameParty.hasItem(item, false)) {
                 $gameParty.gainItem(item, 1);
            }
		}

		// 炎热天气特殊事件适配
		if (!$gameVariables.value(60) && $gameSwitches.value(123)) {
			if (!$gameSelfSwitches.value([1, 11, 'H'])) {
				setTimeout(() => {
					const id = "adjustment" + this._eventId;
					const filterTarget = 4000 + this._eventId;
					$gameMap.createFilter(id, "adjustment", filterTarget);
					$gameMap.setFilter( id ,[0.6,2,1,3,0.9,0.3,0.1,1]);
					$gameScreen._particle.particleSet(0,`smoke_c-${this._eventId}`,`event:${this._eventId}`,'smoke_c');	
					$gameScreen._particle.particleUpdate([`smoke_c-${this._eventId}`, 'pos', 0, -24]);
					this.drill_EASe_setSimpleStateNode( ["中暑"] );
				}, 200);
		    }
		}		
	}
	// 名称框
	let lang = ConfigManager.language; 
    let checkName = "Knight" + lang;
    const ok = await Promise.resolve(
        QJ.MPMZ.tl.checkPictureExists(['img','projectiles','object_name'], `${checkName}.png_`)
    );	
	if (!ok) lang = 2;
	let imgName = "object_name/Knight" + lang;
	let posX = this.screenShootXQJ() - 4; 
	let posY = this.screenShootYQJ() - 54;
	QJ.MPMZ.Shoot({
		img:imgName,
		groupName:['Knight'],
		position:[['S',posX],['S',posY]],
		initialRotation:['S',0],
		scale:0.5,
		opacity: 0.6,
		imgRotation:['F'],
		z:"W",
		collisionBox:['C',420],
		moveType:['S',0],
		existData:[   
		],
		moveF:[
		   [30,30,QJ.MPMZ.tl.initializeWeirdKnightState, [{groupName:"Knight"}]]
		],
	});
	// 重置动作和朝向
	setTimeout(() => {
        // 影子
        QJ.MPMZ.tl.ex_objectShadowGeneration.call(this, 1, -1, 1.1);
        this.setDirection(6);		
		if (!$gameParty.hasItem($dataItems[15]) && this._drill_EASe_controller !== undefined) {
			this.drill_EASe_setSimpleStateNode( ["记笔记"] );			
		}
    }, 200);	
    // 骑士商店的商品布局	
	if (!this._productList) {
		this._productList = [];
		if (!$gameParty.hasItem($dataItems[15])) {
			this._productList.push(15);  // 游戏主机
		}
		if (!$gameParty.hasItem($dataItems[16]) && $gameNumberArray.value(37).length > 6) {
			this._productList.push(16);  // DLC道具
		}
		if (!$gameParty.hasItem($dataItems[188]) && $gameSelfSwitches.value([1, 11, 'V'])) { 
			this._productList.push(188);  // 恐怖录像带
		}
		// SFW 版不卖：拿不到就写不了建言，只看别人的留言（道具数据保留，符文图标读它的 iconIndex）
		if (!ConfigManager.harmonyMode && !$gameParty.hasItem($dataItems[43])) {
			this._productList.push(43);  // Ansuz符文
		}
		if (!$gameParty.hasItem($dataItems[22]) && $gameSelfSwitches.value([1, 11, 'H'])) { 
			this._productList.push(22);  // 夏日套装
		}
		// 13合1洗发水
	    if (!$gameParty.hasItem($dataItems[184])) this._productList.push(184);	
		// 常规商品
		for (let i = 0; i < 10 + Math.randomInt(20); i++) {
			let id = dingk.Loot.calculateRandomItemIndex(191);
			this._productList.push(id);
		}
		// 作弊码商品
		const num1  = $gameParty.numItems($dataItems[410]);
		const value = QJ.MPMZ.tl.generateSecretCodeDescription({countResult: true});
		if (num1 >= value) return;
		const num2 = value - num1;
		for (let i = 0; i < num2; i++) {
			this._productList.push(410);
		}		
	}

};

// 神秘代码道具描述生成
QJ.MPMZ.tl.generateSecretCodeDescription = function (extra = {}) {

    const id = 21;
    const descTable = [
		  "hard2k1ll",
		  "get40rfree",
		  "6a1n60ld",
		  "healmeplz",
		  "unshatter",
		  "60dpat",
		  "muestacz",
		  "1f0g0ty0u",
		  "yes1mh0rny"
	].filter(code => !(ConfigManager.harmonyMode && code === "yes1mh0rny"));   // SFW 版没有回想，不列这条

    if (extra.countResult) {
		return descTable.length || 0;
	}

	const ITEM = $dataItems[id];
	const NUM  = $gameParty.numItems(ITEM);
    const ITEMDESC = window.itemsDescription?.[String(id)];
    const STYLE = "\\fn[Madou Futo Maru Gothic]\\fs[25]";
    const SEPARATOR = "  ";        // 段间分隔:两个空格
    const SEGMENTS_PER_LINE = 2;   // 每行容纳的段数(8 段分成 3+3+2 共 3 行)

    if (extra.popUp) {
	   if (!extra.backToInputScreen && !$gameSelfSwitches.value([1, 1, 'heatCodeTutorial'])) {
		  // 第一次打开时播放教程
		  $gameTemp.reserveCommonEvent(407);
		  return;
	   }	
	   const baseLines = ITEMDESC["howToUse"]
			? JSON.parse(JSON.stringify(ITEMDESC["howToUse"]))
			: [];
	   let lines = [...baseLines];
	   if (NUM > 0) {
		 for (let i = 1; i <= NUM; i++) {
				const tag = descTable[i-1];
				if (tag) {
				const textArray = ITEMDESC[tag];
				if (textArray) lines.push(textArray.join('\n'));
				}
		 }
	   } else {
		 const textArray = ITEMDESC["notUnlocked"];
		 if (textArray) lines.push(textArray.join('\n'));
	   }
	   const escapeBrackets = (s) => String(s)
	   .replace(/<</g, '&lt;&lt;')
	   .replace(/>>/g, '&gt;&gt;');	
	   alert (escapeBrackets(lines.join("\n")), { align: "left" });
	   if (extra.backToInputScreen) {
		   chahuiUtil.enterCheatCode?.();
	   }	   
	   return;
	}

    // 收集 code1 ~ code8 的文本
	if (NUM < 0 || !ITEMDESC) return;
    const segments = [];
	// 原始说明按说明对象缓存,每次都从原文重新生成。不能放 $gameTemp:读档会重建 $gameTemp,
	// 说明表却常驻到重启/切换语言,备份到的是上次生成过的说明,每读一次档就叠一批(曾叠到栈溢出)。
	// 切换语言会换新的说明对象,这里自然重新取原文。
	const baseCache = QJ.MPMZ.tl._secretCodeBaseDescription;
	let baseDescription = baseCache.get(ITEMDESC);
	if (!baseDescription) {
		baseDescription = JSON.parse(JSON.stringify(ITEMDESC["description"] || []));
		baseCache.set(ITEMDESC, baseDescription);
	}
	// 代码只有 descTable 这么多条,持有数超出的部分不再生成空行
    const count = Math.min(NUM, descTable.length);
    for (let i = 1; i <= count; i++) {
        const text = descTable[i-1];
        segments.push(text);
    }

    // 按 SEGMENTS_PER_LINE 分组,每组合并为一行
    const lines = [];
    for (let i = 0; i < segments.length; i += SEGMENTS_PER_LINE) {
        const group = segments.slice(i, i + SEGMENTS_PER_LINE);
        lines.push(STYLE + group.join(SEPARATOR));
    }
	const newDescription = [
		...baseDescription,   // 原始说明
		...lines              // 新生成的行
	];
	ITEMDESC["description"] = newDescription;
};
// 键是说明对象本身,切换语言后旧对象随之回收
QJ.MPMZ.tl._secretCodeBaseDescription = new WeakMap();

// 召唤封印之柱
QJ.MPMZ.tl.summonSealingPillar = function(extra = {}) {

    if (extra.challengeSuccess) {
		let name = this.data.particleName;
		$gameScreen._particle.particleClear(name);
		return;
	}
		
	if (extra.tarotSummon) {
		
		if ( !QJ.MPMZ.tl.isSealingPillarDungeon() )  {
			return false;
		}
		if ( $gameMap.drill_COET_getEventsByTag_direct("pillar").length > 0 || $gameSelfSwitches.value([1, 121, 'A'])) {
			return false;
		}
		let condition = DrillUp.g_COFA_condition_list[10];
		const playerX = Math.floor($gamePlayer.centerRealX());
		const playerY = Math.floor($gamePlayer.centerRealY());
		let c_area    = $gameMap.drill_COFA_getShapePointsWithCondition(playerX, playerY, "圆形区域", 6, condition);
		if (c_area.length > 0) {
			let p     = c_area[Math.floor(Math.random() * c_area.length)];
			let eid   = $gameMap.spawnEventQJ(1, 121, p.x, p.y, false);
			$gameMap.event(eid)?.setOpacity(0);
			return true;
		} else {

		}
		return false;
	}
	
	// 地牢每日刷新的自然生成：基础1%，每累计击杀一只地牢怪物+0.33%，生成成功后清零击杀计数
	if (extra.AbyssSummon) {
		if ( $gameMap.drill_COET_getEventsByTag_direct("pillar").length > 0 || $gameSelfSwitches.value([1, 121, 'A'])) {
			return false;
		}
		let kills = $gameSelfVariables.value([1, 121, 'dungeonKills']);
		// 测试模式必定生成
		if (!Utils.isOptionValid("test") && Math.random() >= 0.01 + kills * 0.0033) {
			return false;
		}
		let before = $gameMap._events.length;
		QJ.SE.spawnRegionNum(1,121,[66],1,true);
		// region 66 被占满等原因没生成出来时保留击杀计数
		if ($gameMap._events.length <= before) {
			return false;
		}
		$gameSelfVariables.setValue([1, 121, 'dungeonKills'], 0);
		QJ.MPMZ.tl.sealingPillarNaturalNotice();
		return true;
	}
};

// 封印之柱自然生成的全屏提示：至少延时1秒，进图时的地图名演出（MapName / mapThemeCG）结束后再播
QJ.MPMZ.tl.sealingPillarNaturalNotice = function() {
	for (const font of ["MPLUS2ExtraBold", "Kaisei Decol"]) {
		if (!chahuiUtil.checkFontLoaded(font)) Graphics._createFontLoader(font);
	}
	QJ.MPMZ.Shoot({
		img: "null1",
		position: [['S', 0], ['S', 0]],
		initialRotation: ['S', 0],
		imgRotation: ['F'],
		moveType: ['S', 0],
		onScreen: true,
		existData: [
			{ t: ['S', "this.time > 60 && !QJ.MPMZ.tl.isMapThemeNamePlaying()", true], a: ['F', QJ.MPMZ.tl.playSealingPillarNotice] }
		]
	});
};

QJ.MPMZ.tl.isMapThemeNamePlaying = function() {
	return $gameMap.getGroupBulletListQJ('MapName').length > 0 || $gameMap.getGroupBulletListQJ('mapThemeCG').length > 0;
};

// 与塔罗牌召唤（1号图121事件第1页）相同的全屏演出
QJ.MPMZ.tl.playSealingPillarNotice = function() {
	let textArray = window.mapCommonEventDialogue && window.mapCommonEventDialogue.AbyssPillars;
	if (!textArray) textArray = {0:[" ▓▓▓▓ has perceived your existence "]};
	const wb = new Window_Base(0, 0, 0, 0);
	chahuiUtil.gainAchievementFullscreenEffect({
		text1: wb.convertEscapeCharacters(textArray[0].join()),
		fileName: "imoutoUtil/AbyssPillars",
		fontFace: "Kaisei Decol", posY1:610,
		waitTime: 240, fontSize:24
	});
};

// 封印之柱地图判定（击杀计数、塔罗召唤共用）：地图名去掉数字后为浅层遗迹迷宫/遗忘的墓穴/大焦熱溶岩帯
QJ.MPMZ.tl.isSealingPillarDungeon = function() {
	let mapName = $dataMapInfos[$gameMap.mapId()]?.name || "";
	let nameWithoutNumbers = mapName.replace(/[0-9]/g, '');
	return ["浅层遗迹迷宫", "遗忘的墓穴", "大焦熱溶岩帯"].includes(nameWithoutNumbers);
};

// 地牢击杀计数（公共事件123开头调用），累积到封印之柱自然生成成功为止
QJ.MPMZ.tl.countSealingPillarKill = function() {
	if (!this) return;
	let event = $gameMap.event(this._eventId);
	if (!event || event._sealingPillarKillCounted) return;
	if (!event.drill_COET_hasTag("魔物")) return;
	// 从者、封印之柱召唤出的怪物不计
	if (event.drill_COET_hasTag("从者") || event._pillarSummon) return;
	if (!QJ.MPMZ.tl.isSealingPillarDungeon()) return;
	event._sealingPillarKillCounted = true;
	$gameSelfVariables.addValue([1, 121, 'dungeonKills'], 1);
};

// 封印之柱-解除封印
QJ.MPMZ.tl.sealingPillarDomainExpansion = function(cx, cy, range = 9) {

  function getOuterRingCoordsByCenterOddSize(cx, cy, size = 9) {
    if (size < 3 || size % 2 === 0) return [];

    const w = $gameMap.width();
    const h = $gameMap.height();
    const blocked = { 8: true, 250: true, 254: true, 255: true };

    const r = (size - 1) / 2;
    const x0 = cx - r, x1 = cx + r;
    const y0 = cy - r, y1 = cy + r;

    const out = [];
    function pushIfValid(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      // 墙/水等非常规陆地格子也放火柱，标记为反色以示区别
      const rid = $gameMap.regionId(x, y);
      out.push({ x, y, inverted: !!blocked[rid] });
    }

    for (let x = x0; x <= x1; x++) pushIfValid(x, y0);
    for (let x = x0; x <= x1; x++) pushIfValid(x, y1);
    for (let y = y0 + 1; y <= y1 - 1; y++) pushIfValid(x0, y);
    for (let y = y0 + 1; y <= y1 - 1; y++) pushIfValid(x1, y);

    return out;
  }

  // 新增：获取围栏内部(不含外圈)的可用坐标池
  function getInnerCoordsByCenterOddSize(cx, cy, size = 9) {
    if (size < 3 || size % 2 === 0) return [];

    const w = $gameMap.width();
    const h = $gameMap.height();
    const blocked = { 8: true, 250: true, 254: true, 255: true };

    const r = (size - 1) / 2;
    const x0 = cx - r, x1 = cx + r;
    const y0 = cy - r, y1 = cy + r;

    const out = [];
    for (let x = x0 + 1; x <= x1 - 1; x++) {
      for (let y = y0 + 1; y <= y1 - 1; y++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const rid = $gameMap.regionId(x, y);
        if (blocked[rid]) continue;

        // 避免刷在玩家/已有事件上
        if ($gamePlayer.x === x && $gamePlayer.y === y) continue;
        if ($gameMap.eventsXy(x, y).length > 0) continue;

        // 粗略判定：至少有一个方向可通行（更像“能站人”）
        // 如果你项目里有更严格的可通行/地形判断，建议替换这里
        const passable =
          $gameMap.isPassable(x, y, 2) ||
          $gameMap.isPassable(x, y, 4) ||
          $gameMap.isPassable(x, y, 6) ||
          $gameMap.isPassable(x, y, 8);
        if (!passable) continue;

        out.push({ x, y });
      }
    }
    return out;
  }

  // 1) 先做外圈火焰围栏
  const coords = getOuterRingCoordsByCenterOddSize(cx, cy, range);
  // 记录围栏外框，供穿透判定封锁整圈
  const fenceR = (range - 1) / 2;
  $gameMap._sealingFence = { mapId: $gameMap.mapId(), x0: cx - fenceR, y0: cy - fenceR, x1: cx + fenceR, y1: cy + fenceR };
  QJ.MPMZ.tl.setSealingFenceCollision(true);
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    let name = "fire_pillar_c" + i;
    $gameScreen._particle.particleSet(0, name, 'tilemap', 'fire_pillar_c', 'above', p.x, p.y);
    if (p.inverted) {
      $gameScreen._particle.particleUpdate([name, 'color', '#b5ffff', '#75e2ff@0.6', '#004652']);
    } else {
      $gameScreen._particle.particleUpdate([name, 'color', '#4a0000', '#8a1d00@0.6', '#ffb9ad']);
    }
    let posX = (p.x + 0.5 - $gameMap.displayX()) * 48;
    let posY = (p.y + 0.5 - $gameMap.displayY()) * 48 - 24;

    QJ.MPMZ.Shoot({
      position: [['S', posX], ['S', posY]],
      initialRotation: ['S', 0],
      imgRotation: ['F'],
      // firePillarInverted 只是给灯光插件认的标签：反色火柱发青光（Shiroin_GpuLighting 分组发光表）
      groupName: p.inverted ? ["firePillar", "firePillarInverted"] : ["firePillar"],
      particleName: name,
      moveType: ['S', 0],
      mapPassable: [false, false, false, false],
      collisionBox: ['R', 48, 64],
      existData: [
        { t: ['P'], a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [12, 2, 8, 10]], c: ['T', 0, 10, true], p: [-1, false, true] },
        { t: ['G', ['"enemy"', '"object"']], a: ['F', QJ.MPMZ.tl.ex_burningEffect, [20]], p: [-1, true, true], c: ['T', 0, 10, true] },
      ]
    });
  }

  // 2) 新增：在围栏内部随机召唤怪
  const inner = getInnerCoordsByCenterOddSize(cx, cy, range);
  if (inner.length > 0) {
    const spawnCount = 5 + Math.randomInt(4); 

    // 随机抽点（不重复）
    const pool = inner.slice();
    for (let i = pool.length - 1; i > 0; i--) { // Fisher-Yates 洗牌
      const j = Math.randomInt(i + 1);
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }

    const n = Math.min(spawnCount, pool.length);
	const specialIndex = Math.randomInt(n);
    for (let k = 0; k < n; k++) {
      const s = pool[k];
	  const enemyTemplateId = (k === specialIndex) ? 29 : 22;
      let eid = $gameMap.spawnEventQJ(1, enemyTemplateId, s.x, s.y, false);
	  let e   = $gameMap.event(eid);
	  if (e) {
		  e._pillarSummon = true;
		  $gameSelfVariables.setValue([$gameMap.mapId(), eid, 'enemyLevel'], 200+Math.randomInt(200));
		  setTimeout(() => e.enterChaseState(), 1000);		  
	  }
    }
  }
};

// 是否为生效中的封印之柱围栏外框格子（火柱还在场才算生效）
QJ.MPMZ.tl.isSealingFenceTile = function(x, y) {
	const fence = $gameMap._sealingFence;
	if (!fence || fence.mapId !== $gameMap.mapId()) return false;
	const onSide = (x === fence.x0 || x === fence.x1) && y >= fence.y0 && y <= fence.y1;
	const onEdge = (y === fence.y0 || y === fence.y1) && x >= fence.x0 && x <= fence.x1;
	if (!onSide && !onEdge) return false;
	const group = $gameMap._mapBulletsNameQJ?.firePillar;
	for (const index in group) {
		if ($gameMap._mapBulletsQJ[index]) return true;
	}
	return false;
};

// 生成火柱时临时封锁穿透；挑战成功后恢复。换图保留包装，依靠地图和火柱分组判定失效。
(() => {
	let originalCheckPassMass = null;
	QJ.MPMZ.tl.setSealingFenceCollision = function(enabled) {
		const prototype = DotMoveSystem.CharacterCollisionChecker.prototype;
		if (enabled) {
			if (originalCheckPassMass) return;
			const original = prototype.checkPassMass;
			originalCheckPassMass = original;
			prototype.checkPassMass = function(ix, iy, d) {
				if (!original.call(this, ix, iy, d)) return false;
				if (this._character === $gamePlayer && $gamePlayer.isThrough() && QJ.MPMZ.tl.isSealingFenceTile(ix, iy)) {
					return false;
				}
				return true;
			};
		} else if (originalCheckPassMass) {
			prototype.checkPassMass = originalCheckPassMass;
			originalCheckPassMass = null;
			$gameMap._sealingFence = null;
		}
	};
})();

// 拍立得收藏集数量检查
QJ.MPMZ.tl.checkPolaroidCount = function() {
    
    let count = 0;
    for (let id = 200; id <= 234; id++) {
      if ($gameParty.hasItem($dataItems[id], false)) count++;
    }

	// 失去全收集道具时要同时没收道具
    if (count === 35 && !$gameParty.hasItem($dataItems[236], false) && $gameSwitches.value(474)) {	
        for (let id = 200; id <= 234; id++) {
          $gameParty.gainItem($dataItems[id], -1);
        }
       // 重新计算收集情况
       count = 0;
       for (let id = 200; id <= 234; id++) {
         if ($gameParty.hasItem($dataItems[id], false)) count++;
       }	   
	}
	
	if (count > 0 && count < 35 && !$gameParty.hasItem($dataItems[235], false)) {
		$gameParty.gainItem($dataItems[235], 1);
		$gameParty.gainItem($dataItems[236], -1);
	}
	
	if (count === 35 && !$gameParty.hasItem($dataItems[236], false)) {
		$gameParty.gainItem($dataItems[235], -1);
		$gameParty.gainItem($dataItems[236], 1);
		if (!$gameSwitches.value(474)) {
		  $gameSwitches.setValue(474, true);
		  $gameParty.leader().addLuk(35);		
		}
	}
	
    return count;
	
};

// 篝火模板（Map001 / 7）：cachedTags 保存点燃状态和燃烧经历，A/B 仅负责事件切页。
// 下雨天每次进图都会熄灭（见 ex_bonfireInit 的 entering 判断）。
// 事件脚本：QJ.MPMZ.tl.ex_bonfireInit(this._eventId);
// 手动切换：QJ.MPMZ.tl.ex_bonfireSetLit(事件ID, true/false);
QJ.MPMZ.tl.ex_bonfireIsLit = function(eid) {
    const event = $gameMap.event(eid);
    return !!event && !event._erased && event.cachedTags?.bonfireLit === true;
};

QJ.MPMZ.tl.ex_bonfireInit = function(eid) {
    const event = $gameMap.event(eid);
    if (!event || event._erased) return;
    const tags = event.cachedTags = event.cachedTags || {};
    const keyA = [$gameMap.mapId(), eid, 'A'];
    const keyB = [$gameMap.mapId(), eid, 'B'];
    // A 关 = 第1页的进图初始化：首次生成，或换图时被 <resetSelfSwitch> 清掉 A 后重新进图。
    // 被火点燃(ex_bonfireSetLit)时 A 已开；读档不经过 Scene_Map.terminate，A 也保持开。
    const entering = !$gameSelfSwitches.value(keyA);
    if (tags.bonfireLit === undefined) {
        // 旧实例从 A/B 迁移；未指定状态的首次生成按天气决定。
        tags.bonfireLit = $gameSelfSwitches.value(keyB) ? false :
            $gameSelfSwitches.value(keyA) ? true : !hasRainParticle();
    }
    // 下雨天进图：篝火被雨浇灭（生成时预设点燃的也一样）；之后仍可用火属性攻击重新点燃。
    // 必须在登记“燃烧过”之前判断，雨天首次生成的篝火才不会冒烟。
    if (entering && tags.bonfireLit && hasRainParticle()) tags.bonfireLit = false;
    if (tags.bonfireLit) tags.bonfireHasBurned = true;
    else if (tags.bonfireHasBurned === undefined) tags.bonfireHasBurned = false;
    if (!$gameSelfSwitches.value(keyA)) $gameSelfSwitches.setValue(keyA, true);
    if ($gameSelfSwitches.value(keyB) !== !tags.bonfireLit) $gameSelfSwitches.setValue(keyB, !tags.bonfireLit);
    // 进图初始化、被火点燃（ex_bonfireSetLit）都会走到这里：点燃过就登记传送点，已登记则复核落点
    QJ.MPMZ.tl.ex_bonfireWarpRegister(eid);
    return QJ.MPMZ.tl.ex_bonfireEnsure(eid);
};

QJ.MPMZ.tl.ex_bonfireEnsure = function(eid) {
    const group = `bonfire${eid}`;
    const current = $gameMap.getGroupBulletListQJ(group)
        .map(index => $gameMap.bulletQJ(index)).find(bullet => bullet && !bullet.dead);
    if (current) return current;
    const bullet = QJ.MPMZ.Shoot({
        img: 'null1', opacity: 0,
        groupName: ['bonfire', group],
        bonfireEventId: eid,
        position: [['E', eid], ['E', eid]],
        initialRotation: ['S', 0], moveType: ['D', true],
        collisionBox: ['C', 22],
        existData: [
            {t: ['B', 'ice'], a: ['F', QJ.MPMZ.tl.ex_bonfireReact, ['ice']], p: [-1, false, true]},
            {t: ['B', 'water'], a: ['F', QJ.MPMZ.tl.ex_bonfireReact, ['water']], p: [-1, false, true]},
            {t: ['B', 'fire'], a: ['F', QJ.MPMZ.tl.ex_bonfireReact, ['fire']], p: [-1, false, true]}
        ],
        moveF: [[1, 1, QJ.MPMZ.tl.ex_bonfireTick]]
    });
    if (bullet) QJ.MPMZ.tl.ex_bonfireTick.call(bullet);
    return bullet;
};

QJ.MPMZ.tl.ex_bonfireStopSound = function(eid) {
    for (const buffer of AudioManager.drill_ESo_getEventSoundsById(eid)) {
        if (buffer.name === '木が燃える音') buffer.stop();
    }
};

QJ.MPMZ.tl.ex_bonfireTick = function() {
    const eid = this.data.bonfireEventId;
    const event = $gameMap.event(eid);
    const particle = $gameScreen._particle;
    const id = `bonfire_${$gameMap.mapId()}_${eid}`;
    const smokeId = `bonfireSmoke_${$gameMap.mapId()}_${eid}`;
    if (!event || event._erased) {
        clearEventLightEffect(eid, 'bonfire');
        particle.particleClear(id, true);
        particle.particleClear(smokeId, true);
        QJ.MPMZ.tl.ex_bonfireStopSound(eid);
        this.setDead();
        return;
    }
    const lit = QJ.MPMZ.tl.ex_bonfireIsLit(eid);
    const changed = this.data.bonfireLit !== lit;
    this.data.bonfireLit = lit;
    if (lit) {
        // 重燃后停止冒烟，已经冒出的烟自然散尽；保留发射器供再次熄灭时复用。
        if (particle._data[smokeId] && !particle._data[smokeId].stop) particle.particleOff(smokeId);
        if (!this.data.groupName.includes('fire')) {
            this.data.groupName.push('fire');
            $gameMap.addMapBulletsNameQJ(this.index, ['fire']);
        }
        // off/on 保留同一个发射器：快速熄灭再点燃时不会撞到尚未销毁的 clear 发射器。
        const data = particle._data[id];
        // character目标忽略particleSet的x/y；出火点偏移写在bonfireFlame.pos中。
        if (!data || data.destroy) particle.particleSet(eid, id, 'this', 'bonfireFlame', 'above');
        else if (data.stop) particle.particleOn(id);
        // 命名光源不叠加，只在 CL 黑幕中绘制；熄灭时主动撤销，不等待计时到期。
        effectOnEvent(eid, 360, '#ffcca3', -1, 0.7, true, 'bonfire');
        // 控制弹能随存档恢复，但音频不能；每秒补查一次，避免读档后静音28秒。
        const soundMissing = this.time % 60 === 0 && !AudioManager.drill_ESo_getEventSoundsById(eid)
            .some(buffer => buffer.name === '木が燃える音' && buffer.isPlaying());
        if (changed || soundMissing || this.data.bonfireSoundAt === undefined || this.time - this.data.bonfireSoundAt >= 1680) {
            QJ.MPMZ.tl.ex_bonfireStopSound(eid);
            QJ.MPMZ.tl.bonfireSoundVolumeChange(eid);
            this.data.bonfireSoundAt = this.time;
        }
    } else {
        clearEventLightEffect(eid, 'bonfire');
        QJ.MPMZ.tl.ex_leaveBulletGroup(this, 'fire');
        if (particle._data[id] && !particle._data[id].stop) particle.particleOff(id);
        // 只有燃烧后被熄灭的木柴才冒烟；初始未点燃（包括雨天）不冒烟。
        const smoke = particle._data[smokeId];
        if (!event.cachedTags.bonfireHasBurned) {
            if (smoke) particle.particleClear(smokeId, true);
        } else if (!smoke || smoke.destroy) {
            particle.particleSet(eid, smokeId, 'this', 'smoke_c', 'above');
            // smoke_c 默认出烟点在脚底上方64px；改到当前木柴底座的中心。
            particle.particleUpdate([smokeId, 'pos', 0, -20]);
        } else if (smoke.stop) {
            particle.particleOn(smokeId);
        }
        if (changed) QJ.MPMZ.tl.ex_bonfireStopSound(eid);
    }
};

QJ.MPMZ.tl.ex_bonfireSetLit = function(eid, lit) {
    const event = $gameMap.event(eid);
    if (!event || event._erased) return;
    const tags = event.cachedTags = event.cachedTags || {};
    tags.bonfireLit = lit;
    const bullet = QJ.MPMZ.tl.ex_bonfireInit(eid);
    if (bullet) QJ.MPMZ.tl.ex_bonfireTick.call(bullet);
};

QJ.MPMZ.tl.ex_bonfireReact = function(element, args) {
    const source = args && args.bulletTarget;
    // 相邻篝火不能互相点燃；已耗尽、正在淡出的元素也不能触发反应。
    if (!source || source.dead || source.data.bonfireEventId !== undefined || source.data.torchEventId !== undefined ||
        !source.data.groupName.includes(element)) return;
    const eid = this.data.bonfireEventId;
    const lit = QJ.MPMZ.tl.ex_bonfireIsLit(eid);
    if (element === 'ice' || element === 'water') {
        if (!lit || (element === 'ice' && source._iceQuenched)) return;
        QJ.MPMZ.tl.ex_bonfireSetLit(eid, false);
        $gameScreen._particle.particlePlay(eid, `bonfireSteam_${eid}_${Graphics.frameCount}`,
            'this', 'smoke_c3', 'above', 0, -18);
        AudioManager.playSe({name: 'シューという火が消える時のSE', volume: 45, pitch: 100, pan: 0});
    } else if (!lit && !source._dragonFlameFading) {
        QJ.MPMZ.tl.ex_bonfireSetLit(eid, true);
        AudioManager.playSe({name: 'Fire1', volume: 70, pitch: 100, pan: 0});
    }
};

// 篝火传送：点燃过的篝火（含默认点燃）登记进 $gameSystem._bonfireWarps，熄灭后仍保留，按登记顺序排列。
// 键 = 地图ID:篝火格坐标（篝火由 spawnXy 在固定格生成，事件ID 不可靠）。
// 落点在登记时从篝火周围随机挑一格；每次进图初始化都复核，失效（被新事件占住等）才重选。
// 篝火第2页（Map001 / 7）的用法：
//   选项文字：<<!QJ.MPMZ.tl.ex_bonfireCanWarp()>>\str[8]   （没有别的篝火可去时隐藏）
//   该选项分支内：
//     脚本：QJ.MPMZ.tl.ex_bonfireWarpMenu.call(this);
//     条件分支（脚本）：!this._bonfireWarpTarget → 跳转到标签「篝火主菜单」
//     播放SE → 公共事件20 → 脚本：QJ.MPMZ.tl.ex_bonfireWarpTransfer.call(this); → 公共事件21
QJ.MPMZ.tl.bonfireWarpConfig = {
    // 8/88 水、21 悬空墙面、22 梯子、240 隐藏通道、250 熔岩、254 悬崖、255 虚空
    unsafeRegions: [8, 21, 22, 88, 240, 250, 254, 255],
    maxRing: 3,       // 落点最多离篝火几圈
    roomTiles: 6,     // 落点至少能连通的格数，防止落进单格口袋
    maxButtons: 11,   // 按钮组样式21（间距30、最大长度300）超过11个会挤压，超出就分页
    // 志愿者语言缺词条时的兜底（官方语言：选项名在 "7"."2" 第3项，其余在 "7".warp）
    text: {
        option: 'Fast travel',
        prompt: ['Which bonfire should I travel to?'],
        none: ['There are no other lit bonfires yet...'],
        prev: 'Previous', next: 'Next'
    }
};

QJ.MPMZ.tl.ex_bonfireWarpKey = function(event) {
    return `${$gameMap.mapId()}:${Math.round(event.x)},${Math.round(event.y)}`;
};

QJ.MPMZ.tl.ex_bonfireWarpText = function(key) {
    return window.prototypeEventTemplate?.['7']?.warp?.[key] ?? QJ.MPMZ.tl.bonfireWarpConfig.text[key];
};

// 玩家碰撞框在 (tx,ty) 格内居中时的坐标（DotMove 的 realX/realY 是碰撞框左上角）
QJ.MPMZ.tl.ex_bonfireWarpPoint = function(tx, ty) {
    return {x: tx + (1 - $gamePlayer.width()) / 2, y: ty + (1 - $gamePlayer.height()) / 2};
};

// 落点：不在危险区域、居中的碰撞框不压篝火和任何阻挡事件、且能走出去连通 roomTiles 格
QJ.MPMZ.tl.ex_bonfireWarpSpotValid = function(bonfire, tx, ty) {
    const cfg = QJ.MPMZ.tl.bonfireWarpConfig;
    const pw = $gamePlayer.width(), ph = $gamePlayer.height();
    const blockers = $gameMap.events().filter(ev => !ev._erased &&
        (ev === bonfire || (ev.isNormalPriority() && !ev.isThrough())))
        .map(ev => ev.collisionRect());
    const blocked = (x, y) => {
        if (!$gameMap.isValid(x, y) || cfg.unsafeRegions.includes(QJ.MPMZ.tl.ex_groundRegionId(x, y))) return true;
        const p = QJ.MPMZ.tl.ex_bonfireWarpPoint(x, y);
        return blockers.some(r => p.x < r.x + r.width && r.x < p.x + pw && p.y < r.y + r.height && r.y < p.y + ph);
    };
    if (blocked(tx, ty)) return false;
    const seen = new Set([`${tx},${ty}`]);
    const queue = [[tx, ty]];
    while (queue.length > 0 && seen.size < cfg.roomTiles) {
        const [x, y] = queue.shift();
        for (const d of [2, 4, 6, 8]) {
            const nx = $gameMap.roundXWithDirection(x, d);
            const ny = $gameMap.roundYWithDirection(y, d);
            const id = `${nx},${ny}`;
            // isMapPassable 含 YEP 区域限制与两格的边通行
            if (seen.has(id) || !$gamePlayer.isMapPassable(x, y, d) || blocked(nx, ny)) continue;
            seen.add(id);
            queue.push([nx, ny]);
        }
    }
    return seen.size >= cfg.roomTiles;
};

QJ.MPMZ.tl.ex_bonfireWarpPickSpot = function(bonfire) {
    const rect = bonfire.collisionRect();
    const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
    // 格心落在碰撞框内的格子算篝火本体（1.2 格的框只占 1 格），从紧贴它的一圈往外找
    const x0 = Math.ceil(rect.x - 0.5), x1 = Math.max(x0, Math.floor(rect.x + rect.width - 0.5));
    const y0 = Math.ceil(rect.y - 0.5), y1 = Math.max(y0, Math.floor(rect.y + rect.height - 0.5));
    const facing = (tx, ty) => {
        const dx = cx - (tx + 0.5), dy = cy - (ty + 0.5);
        return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 6 : 4) : (dy > 0 ? 2 : 8);
    };
    for (let ring = 1; ring <= QJ.MPMZ.tl.bonfireWarpConfig.maxRing; ring++) {
        const spots = [];
        for (let ty = y0 - ring; ty <= y1 + ring; ty++) {
            for (let tx = x0 - ring; tx <= x1 + ring; tx++) {
                if (Math.max(x0 - tx, tx - x1, y0 - ty, ty - y1) !== ring) continue;
                if (QJ.MPMZ.tl.ex_bonfireWarpSpotValid(bonfire, tx, ty)) spots.push([tx, ty]);
            }
        }
        if (spots.length > 0) {
            const [tx, ty] = spots[Math.randomInt(spots.length)];
            return {tx, ty, d: facing(tx, ty)};
        }
    }
    // 周围全无合格格子（不该发生）时退回篝火正下方
    return {tx: x0, ty: y1 + 1, d: 8};
};

QJ.MPMZ.tl.ex_bonfireWarpRegister = function(eid) {
    const event = $gameMap.event(eid);
    if (!event || event._erased) return;
    const tags = event.cachedTags || {};
    const warps = $gameSystem._bonfireWarps = $gameSystem._bonfireWarps || {};
    const key = QJ.MPMZ.tl.ex_bonfireWarpKey(event);
    let entry = warps[key];
    // bonfireHasBurned 兼顾功能上线前就点过火的旧存档
    if (!entry && !tags.bonfireLit && !tags.bonfireHasBurned) return;
    const old = entry;
    if (!entry || !QJ.MPMZ.tl.ex_bonfireWarpSpotValid(event, entry.tx, entry.ty)) {
        entry = warps[key] = Object.assign({mapId: $gameMap.mapId()}, QJ.MPMZ.tl.ex_bonfireWarpPickSpot(event));
    }
    // 刚传送过来、原落点却已失效：把还站在旧落点上的玩家挪到新落点
    const arrival = $gameTemp._bonfireWarpArrival;
    if (arrival && arrival.key === key) {
        delete $gameTemp._bonfireWarpArrival;
        if (old && old !== entry &&
            Math.abs($gamePlayer._realX - arrival.x) < 0.01 && Math.abs($gamePlayer._realY - arrival.y) < 0.01) {
            const p = QJ.MPMZ.tl.ex_bonfireWarpPoint(entry.tx, entry.ty);
            $gamePlayer.locate(p.x, p.y);
            $gamePlayer.setDirection(entry.d);
        }
    }
};

QJ.MPMZ.tl.ex_bonfireWarpMapName = function(mapId) {
    const name = window.systemFeatureText?.minimapName?.[String(mapId)];
    const text = Array.isArray(name) ? name.join('') : name;
    if (text != null && String(text).trim()) return String(text);
    return $dataMapInfos[mapId]?.name || `MAP ${mapId}`;
};

// 可去的篝火（排除眼前这座），同一张图有多座时名字后加编号
QJ.MPMZ.tl.ex_bonfireWarpDestinations = function(eid = $gameMap._interpreter.eventId()) {
    const warps = $gameSystem._bonfireWarps || {};
    const event = $gameMap.event(eid);
    const here = event ? QJ.MPMZ.tl.ex_bonfireWarpKey(event) : null;
    const counts = {};
    const list = [];
    for (const key in warps) {
        const mapId = warps[key].mapId;
        counts[mapId] = (counts[mapId] || 0) + 1;
        if (key !== here) list.push({key, mapId, n: counts[mapId]});
    }
    return list.map(d => ({
        key: d.key,
        name: QJ.MPMZ.tl.ex_bonfireWarpMapName(d.mapId) + (counts[d.mapId] > 1 ? ` (${d.n})` : '')
    }));
};

// ALOE 在主菜单选项显示前求值本函数（此时 \str[6..] 刚由 _imoutoUtilGenerateOptionText 写好）：
// 志愿者语言的 "7"."2" 没有第3项，\str[8] 不会被刷新、会残留别处的选项文字，这里顺手补上兜底。
QJ.MPMZ.tl.ex_bonfireCanWarp = function(eid) {
    if (!(window.prototypeEventTemplate?.['7']?.['2']?.length > 2)) {
        $gameStrings.setValue(8, QJ.MPMZ.tl.bonfireWarpConfig.text.option);
    }
    return QJ.MPMZ.tl.ex_bonfireWarpDestinations(eid).length > 0;
};

// 在脚本指令里弹出传送列表：选中目的地 → this._bonfireWarpTarget = 登记键；
// 取消（右键/左上角返回按钮）→ null。列表不放“返回”选项，省一个按钮格。
// 不能调 this.setupChoices：HIME_LargeChoices 会忽略参数、直接读当前指令（这里是脚本）的参数。
QJ.MPMZ.tl.ex_bonfireWarpMenu = function() {
    const cfg = QJ.MPMZ.tl.bonfireWarpConfig;
    const text = QJ.MPMZ.tl.ex_bonfireWarpText;
    const list = QJ.MPMZ.tl.ex_bonfireWarpDestinations(this._eventId);
    this._bonfireWarpTarget = null;
    if (!this._bonfireWarpPaging) this._bonfireWarpPage = 0;
    this._bonfireWarpPaging = false;
    this._preventOptionDisplay = true;
    if (list.length === 0) {
        chahuiUtil.multilingualCompatibleDisplayText.call(this, text('none'));
        return;
    }
    // 翻页 = 回到本脚本指令重新执行（执行时 _index 停在最后一行 655 续行上）
    let start = this._index;
    while (start > 0 && this._list[start].code === 655) start--;
    // 一页放得下就不分页；分页时每页留两格给上一页/下一页
    const pageSize = list.length > cfg.maxButtons ? cfg.maxButtons - 2 : list.length;
    const pageCount = Math.ceil(list.length / pageSize);
    const page = Math.min(this._bonfireWarpPage, pageCount - 1);
    const shown = list.slice(page * pageSize, (page + 1) * pageSize);
    const choices = shown.map(d => d.name);
    const actions = shown.map(d => d.key);
    if (page > 0) { choices.push(text('prev')); actions.push(-1); }
    if (page < pageCount - 1) { choices.push(text('next')); actions.push(1); }
    chahuiUtil.multilingualCompatibleDisplayText.call(this, text('prompt'));
    // 取消类型 -2：取消时回调收到 -2，不对应任何动作 → 目标为 null
    $gameMessage.setChoices(choices, 0, -2);
    $gameMessage.setChoiceBackground(0);
    $gameMessage.setChoicePositionType(2);
    $gameMessage.setChoiceCallback(n => {
        const action = actions[n];
        if (typeof action === 'string') {
            this._bonfireWarpTarget = action;
        } else if (typeof action === 'number') {
            this._bonfireWarpPage = page + action;
            this._bonfireWarpPaging = true;
            this._index = start;
        }
    });
};

QJ.MPMZ.tl.ex_bonfireWarpTransfer = function() {
    const key = this._bonfireWarpTarget;
    this._bonfireWarpTarget = null;
    const entry = key && $gameSystem._bonfireWarps?.[key];
    if (!entry) return;
    const p = QJ.MPMZ.tl.ex_bonfireWarpPoint(entry.tx, entry.ty);
    // 到达后由目的地篝火的 ex_bonfireInit 复核落点（见 ex_bonfireWarpRegister）
    $gameTemp._bonfireWarpArrival = {key, x: p.x, y: p.y};
    $gamePlayer.reserveTransfer(entry.mapId, p.x, p.y, entry.d, 0);
    this.setWaitMode('transfer');
};

// 矿洞火把模板（Map001 / 125）：保存点燃状态与燃烧经历，随每日复制事件清理重置。
// A 表示初始化完成，B 表示点燃；切图重置独立开关后从 cachedTags 恢复。
QJ.MPMZ.tl.ex_torchInit = function(eid) {
    const event = $gameMap.event(eid);
    if (!event || event._erased) return;
    const tags = event.cachedTags = event.cachedTags || {};
    if (tags.torchLit === undefined) tags.torchLit = false;
    const keyA = [$gameMap.mapId(), eid, 'A'];
    const keyB = [$gameMap.mapId(), eid, 'B'];
    if (!$gameSelfSwitches.value(keyA)) $gameSelfSwitches.setValue(keyA, true);
    if ($gameSelfSwitches.value(keyB) !== (tags.torchLit === true)) {
        $gameSelfSwitches.setValue(keyB, tags.torchLit === true);
    }
    const group = `torch${eid}`;
    let bullet = $gameMap.getGroupBulletListQJ(group)
        .map(index => $gameMap.bulletQJ(index)).find(current => current && !current.dead);
    if (!bullet) {
        bullet = QJ.MPMZ.Shoot({
            img: 'null1', opacity: 0,
            groupName: ['torch', group], torchEventId: eid,
            // E 坐标以 screenY - 半格 + shiftY 为基准；对齐脚底上方70px的木炭。
            position: [['E', eid], ['E', eid, $gameMap.tileWidth() / 2 - event.shiftY() - 70]],
            initialRotation: ['S', 0], moveType: ['D', true],
            collisionBox: ['C', 10],
            existData: [
                {t: ['B', 'ice'], a: ['F', QJ.MPMZ.tl.ex_torchReact, ['ice']], p: [-1, false, true]},
                {t: ['B', 'water'], a: ['F', QJ.MPMZ.tl.ex_torchReact, ['water']], p: [-1, false, true]},
                {t: ['B', 'fire'], a: ['F', QJ.MPMZ.tl.ex_torchReact, ['fire']], p: [-1, false, true]}
            ],
            moveF: [[1, 1, QJ.MPMZ.tl.ex_torchTick]],
            deadF: [[QJ.MPMZ.tl.ex_torchTick, [true]]]
        });
    }
    if (bullet) QJ.MPMZ.tl.ex_torchTick.call(bullet);
    return bullet;
};

QJ.MPMZ.tl.ex_torchTick = function(remove = false) {
    const eid = this.data.torchEventId;
    const event = $gameMap.event(eid);
    const particle = $gameScreen._particle;
    const id = `torch_${$gameMap.mapId()}_${eid}`;
    const smokeId = `torchSmoke_${$gameMap.mapId()}_${eid}`;
    if (remove === true || !event || event._erased) {
        clearEventLightEffect(eid, 'torch');
        particle.particleClear(id, true);
        particle.particleClear(smokeId, true);
        if (remove !== true) this.setDead();
        return;
    }
    if (event.cachedTags?.torchLit === true) {
        // 与篝火一样记录燃烧经历，区分初始未点燃与熄灭后的木炭；随事件一起保存/清理。
        event.cachedTags.torchHasBurned = true;
        if (particle._data[smokeId] && !particle._data[smokeId].stop) particle.particleOff(smokeId);
        // 与篝火一致：off/on 复用发射器，快速重燃不会撞到尚未销毁的粒子。
        const data = particle._data[id];
        if (!data || data.destroy) particle.particleSet(eid, id, 'this', 'torchFlame', 'above');
        else if (data.stop) particle.particleOn(id);
        if (!this.data.groupName.includes('fire')) {
            this.data.groupName.push('fire');
            $gameMap.addMapBulletsNameQJ(this.index, ['fire']);
        }
        // 命名光源不叠加；按当前黑幕状态补建，也覆盖直接读档后光效被清空的情况。
        if (isCLLightingActive()) effectOnEvent(eid, 320, '#ffcc88', -1, 0.7, true, 'torch');
        else clearEventLightEffect(eid, 'torch');
    } else {
        clearEventLightEffect(eid, 'torch');
        QJ.MPMZ.tl.ex_leaveBulletGroup(this, 'fire');
        if (particle._data[id] && !particle._data[id].stop) particle.particleOff(id);
        const smoke = particle._data[smokeId];
        if (!event.cachedTags?.torchHasBurned) {
            if (smoke) particle.particleClear(smokeId, true);
        } else if (!smoke || smoke.destroy) {
            particle.particleSet(eid, smokeId, 'this', 'smoke_c', 'above');
            particle.particleUpdate([smokeId, 'pos', 0, -70]);
        } else if (smoke.stop) {
            particle.particleOn(smokeId);
        }
    }
};

QJ.MPMZ.tl.ex_torchSetLit = function(eid, lit) {
    const event = $gameMap.event(eid);
    if (!event || event._erased) return;
    const tags = event.cachedTags = event.cachedTags || {};
    tags.torchLit = lit === true;
    return QJ.MPMZ.tl.ex_torchInit(eid);
};

QJ.MPMZ.tl.ex_torchReact = function(element, args) {
    const source = args && args.bulletTarget;
    // 常驻火源不互相点燃；已经耗尽或淡出的元素不触发反应。
    if (!source || source.dead || source.data.torchEventId !== undefined ||
        source.data.bonfireEventId !== undefined || !source.data.groupName.includes(element)) return;
    const eid = this.data.torchEventId;
    const event = $gameMap.event(eid);
    if (!event || event._erased) return;
    const lit = event.cachedTags?.torchLit === true;
    if (element === 'ice' || element === 'water') {
        if (!lit || (element === 'ice' && source._iceQuenched)) return;
        QJ.MPMZ.tl.ex_torchSetLit(eid, false);
        const particle = $gameScreen._particle;
        const steamId = `torchSteam_${$gameMap.mapId()}_${eid}_${Graphics.frameCount}`;
        particle.particlePlay(eid, steamId, 'this', 'smoke_c3', 'above');
        // 角色目标不使用 particlePlay 的 x/y 偏移，通过 pos 对齐木炭。
        particle.particleUpdate([steamId, 'pos', 0, -70]);
        AudioManager.playSe({name: 'シューという火が消える時のSE', volume: 45, pitch: 100, pan: 0});
    } else if (element === 'fire' && !lit && !source._dragonFlameFading) {
        QJ.MPMZ.tl.ex_torchSetLit(eid, true);
        AudioManager.playSe({name: 'Fire1', volume: 70, pitch: 100, pan: 0});
    }
};

// 篝火音效音量变化
QJ.MPMZ.tl.bonfireSoundVolumeChange = function(eid) {
    
	let target = $gameMap.event(eid);
	if (!target) return;

    $gameTemp._drill_ESo_event = eid;
    $gameTemp._drill_ESo_isOff = $gameTemp._drill_ESo_nextSEOff;
	$gameTemp._drill_ESo_nextSEOff = false;
    let volume = 60;
    let se = { name: "木が燃える音", volume: volume, pitch: 100, pan: 0 };
    AudioManager.playSe(se);
	
};

// 忍者的肚子咕噜声
QJ.MPMZ.tl.weirdBellyBuzzingSound = function(eid) {
	if (!$dataMap || $gamePlayer.isTransferring()) return;

	let target = $gameMap.event(eid);
	if (!target) return;
	// 标记子弹
	 const randomX = Math.randomInt(1600) - 300;
	 const name = 'guuuu' + randomX;
     let bullet = QJ.MPMZ.Shoot({
        img:"null1",
		groupName: [name],
		position:[['S',randomX],['S',0]],
        initialRotation:['S',0],
		imgRotation:['F'],
		onScreen:true,
        moveType:['S',0],
        scale:0.5,
        existData:[
        {t:['Time',61]}	
		],
	});
	if (!bullet) return;
	
	let index = bullet.index;	
	let posX = target.screenBoxXShowQJ();
	let posY = target.screenBoxYShowQJ();
	let distance = $gamePlayer.calcDistance(eid);
	let opacityMax = 100;
    if (distance > 96) {
        opacityMax -= Math.floor((distance - 96) / 3);
    }
	opacityMax *= 0.01;
	if (opacityMax <= 0) opacityMax = 0.1;
    QJ.MPMZ.Shoot({
        img:"guuuu",
		position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
		imgRotation:['S',0],
        moveType:['TB',name,0.9,10,20],
		opacity:`0|0~70/${opacityMax}~80/0`,
        scale:'0|0.2~150/0.8',
		z:"W",
        existData:[
          {t:['Time',150],d:[0,10]}	
        ],
		moveF:[
		  //[90,999,QJ.MPMZ.tl.ex_sushiPuddingSummonAki]
		],
		timeline:['S',0,10,[-1,4,5]],
    });		
    // 肚子饿了的音效
    let random = 1 + Math.randomInt(4);
    let seName = "Hungry03-" + random;
    let randomPitch = Math.randomInt(40) + 80;

    // 计算音量
    let volume = 50;
    if (distance > 96) {
        volume -= Math.floor((distance - 96) / 6);
    }
    if (volume <= 0) return; // 音量为0则不播放
    let se = { name: seName, volume: volume, pitch: randomPitch, pan: 0 };
    AudioManager.playSe(se);
	
};


//召唤星之门的前置工作
QJ.MPMZ.tl.ex_summonStarDoorPreset = function () {
	
    var gachagacha = QJ.MPMZ.Shoot({
       img:"object_name/StarDoor",
	   groupName: ['summonStarDoor'],
	   position:[['M'],['M']],
       initialRotation:['S',0],
       imgRotation:['F'],
	   moveType:['D',true],
	   opacity: '0|0.6~60/0.2~60/0.6',
       existData:[
         {t:['S','TouchInput.drill_isRightPressed()||TouchInput.drill_isRightTriggered()',true],d:[0,10]}, 		
       ],
	   moveF: [
	     [6,6,QJ.MPMZ.tl.ex_summonPointDetection,[null,"StarDoor"]]
	   ],
	   z:"MF_UG"
    });
    if ($gameMap.getGroupBulletListQJ('chantingTarotCard').length > 0) {	
	   var index = $gameMap.getGroupBulletListQJ('chantingTarotCard')[0];
        QJ.MPMZ.Laser({
			imgPoint:'null1',
			img:"electricity[4,5]",
			rotation:['BT',index],
			position:[['M'],['M']],
			judgeWidth:10,
			judgeMode:['W',5],
			blendMode:0,
			opacity: '0|0.9~60/0.35~60/0.9',
			rotationStatic:false,
	        positionStatic:false,
			positionSpread:0,
            z:"MF_UG",
			length:['D',['M'],['M'],['B',index],['B',index]],
            existData:[
			    { t: ['BE', index] },
			],
        });	
	}
};

//召唤扭蛋机的前置工作
QJ.MPMZ.tl.ex_summonGachaMachinePreset = function () {
	
    var gachagacha = QJ.MPMZ.Shoot({
       img:"object_name/gachagacha",
	   groupName: ['summonGachaMachine'],
	   position:[['M'],['M']],
       initialRotation:['S',0],
       imgRotation:['F'],
	   moveType:['D',true],
	   opacity: '0|0.6~60/0.2~60/0.6',
       existData:[
         {t:['S','TouchInput.drill_isRightPressed()||TouchInput.drill_isRightTriggered()',true],d:[0,10]}, 		
       ],
	   moveF: [
	     [6,6,QJ.MPMZ.tl.ex_summonPointDetection,[null,"gachagacha"]]
	   ],
	   z:"MF_UG"
    });
    if ($gameMap.getGroupBulletListQJ('chantingTarotCard').length > 0) {	
	   var index = $gameMap.getGroupBulletListQJ('chantingTarotCard')[0];
        QJ.MPMZ.Laser({
			imgPoint:'null1',
			img:"electricity[4,5]",
			rotation:['BT',index],
			position:[['M'],['M']],
			judgeWidth:10,
			judgeMode:['W',5],
			blendMode:1,
			opacity: '0|0.9~60/0.35~60/0.9',
			rotationStatic:false,
	        positionStatic:false,
			positionSpread:0,
            z:"MF_UG",
			length:['D',['M'],['M'],['B',index],['B',index]],
            existData:[
			    { t: ['BE', index] },
			],
        });	
	}
};

QJ.MPMZ.tl.ex_summonPointDetection = function (result,type) {
	
	this._coolDown = this._coolDown || 0;	
	if (this._coolDown > 0) {
	   this._coolDown -= 1;
	   return;
	}	

    if (result && result == "succeed") {
		QJ.MPMZ.deleteProjectile("chantingTarotCard",{d:[1,30,1.5]});
		  if (type && type == "gachagacha") {
		    QJ.MPMZ.deleteProjectile("summonGachaMachine",{a:['F',QJ.MPMZ.tl.ex_summonGachaMachine],d:[0,30]});
		  }
		  if (type && type == "StarDoor") {
		    QJ.MPMZ.deleteProjectile("summonStarDoor",{a:['F',QJ.MPMZ.tl.ex_summonGateOfStars],d:[0,30]});
		  }		  
		 return;	   
	}

    if (result && result == "defeated") {
           const lang = ConfigManager.language;
           var BulletText;
           switch(lang) {
              case 0:
			  case 12:
              BulletText = "\\c[10]\\dDCOG[11:2:2:2]\\fs[28]这里无法进行召唤！!";
			  break;
			  case 1:
              BulletText = "\\c[10]\\dDCOG[11:2:2:2]\\fs[28]ここでは召喚できない！！"
              break;
              default:
              BulletText = "\\c[10]\\dDCOG[11:2:2:2]\\fs[28]Summoning is not possible here!!"
              break;
           }		
		   this._coolDown = 10;
		   var posX = this.inheritX() * $gameScreen.zoomScale();
           var posY = ( this.inheritY() - 36 ) * $gameScreen.zoomScale();	
           $gameTemp.drill_GFTT_createSimple( [posX,posY], BulletText, 5, 0, 120);
           AudioManager.playSe({ name: "012myuu_YumeSE_SystemBuzzer01", volume: 70, pitch: 100, pan: 0 });		   
		   return;
	}
	
	if (TouchInput.drill_isLeftPressed() || TouchInput.drill_isLeftTriggered()) {
		this._coolDown = 4;
    QJ.MPMZ.Shoot({
       img:"null1",
	   position:[['M'],['M']],
       initialRotation:['S',0],
       imgRotation:['F'],
	   moveType:['S',0],
	   collisionBox:['C',27],
	   anchor:[0.55,0.25],
       existData:[
	      {t:['Time',10],a:['F',QJ.MPMZ.tl.ex_summonPointDetection,["succeed",type]]},
          {t:['NP'],a:['F',QJ.MPMZ.tl.ex_summonPointDetection,["defeated",type]]}, 	
		  {t:['P'],a:['F',QJ.MPMZ.tl.ex_summonPointDetection,["defeated",type]]}, 
          {t:['G',['"enemy"','"object"','NPC']],a:['F',QJ.MPMZ.tl.ex_summonPointDetection,["defeated",type]]},		  
       ],
    });

	}
};

//星之门召唤
QJ.MPMZ.tl.ex_summonGateOfStars = function() {  

   if ($gameMap.drill_COET_getEventsByTag_direct("星之门").length > 0 ) {
	   return false; 
   }
	   var xx = (this.x - 36) / 48;
	   var yy = (this.y + 3) / 48;
       var eid = $gameMap.spawnEventQJ(1,47,xx,yy,false);
       $gameMap.event(eid)?.setOpacity(0);
};

//召唤扭蛋机
QJ.MPMZ.tl.ex_summonGachaMachine = function () {
	   var xx = (this.x - 24) / 48;
	   var yy = (this.y - 1) / 48;
       var eid = $gameMap.spawnEventQJ(1,32,xx,yy,true);
       $gameMap.event(eid)?.setOpacity(0);
};

//扭蛋机投喂演出:玩家头顶举着投喂物 60 帧,然后边缩小消失边跳进扭蛋机仰头张开的嘴里。
// 代替原 1 号图 36 号事件(图标行走图 + 缩小消失 + 跳跃),位置、弧线、缩放都照原事件的公式算。
QJ.MPMZ.tl.GACHA_FEED = {
    // 以下帧数都是子弹的 time,和原事件逐帧对照对齐过
    SE_AT: 62,           // 播 Evasion1(原事件等 60 帧后下达缩小、跳跃的那一帧)
    HOLD: 63,            // 举在头顶到这一帧,之后开始缩小、起跳(原事件下达后要过几帧才显示出变化)
    HEART_AT: 102,       // 恢复玩家全标签播放、播爱心音效(原事件再等 40 帧)
    SHRINK: 60,          // 缩小消失的帧数:缩放 1-(t/60)²、不透明度线性到 0,以原贴图底边为锚点
    // 落点 = 扭蛋机贴图底边中心 + 这个偏移(投喂物贴图底边),沿用原 attractEvent 的偏移;
    // 落地时图标已缩到七成,中心正好在"扭蛋机投喂"仰头帧(第 80~140 帧)头顶的嘴上(帧内 (20,12))
    MOUTH_DX: -5,
    MOUTH_DY: -60,
};
QJ.MPMZ.tl.ex_gachaFeedItem = function(iconIndex, machineId) {
    // 原事件生成在 (玩家中心 X - 0.5, 玩家中心 Y - 1.2) 格;贴图底边 = 格坐标换算 - 6(行走图偏移)
    const ex = $gamePlayer.centerRealX() - 0.5, ey = $gamePlayer.centerRealY() - 1.2;
    const bx = (ex + 0.5) * 48, by = (ey + 1) * 48 - 6;
    const C = QJ.MPMZ.tl.GACHA_FEED;
    // 跳跃位移:两者贴图底边之差 + 嘴的偏移(找不到扭蛋机时就原地往上跳)
    const m = $gameMap.event(machineId);
    const dx = (m ? (m._realX - ex) * 48 : 0) + C.MOUTH_DX;
    const dy = (m ? (m._realY - ey) * 48 : 0) + C.MOUTH_DY;
    // 弧线照原事件 ex_jumpWithAngle + Drill_JumpSpeed 的公式(距离按格算,移速 3)
    const d = Math.hypot(dx, dy) / 48, peak = 10 + Math.round(d) - 3;
    const jumpTime = Math.round(30 + d * 2);
    const jumpHeight = peak * peak / 2 + Math.round(60 + d * 8);
    QJ.MPMZ.Shoot({
        img: ['I', iconIndex],
        // 32px 图标画在 48 格中间,中心在底边上方 24px
        position: [['S', bx - $gameMap.displayX() * 48], ['S', by - 24 - $gameMap.displayY() * 48]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        scale: 0.5,          // 图标子弹按 64px 显示,0.5 = 原图标行走图的 32px
        z: 5,                // 同原事件"在角色上方"
        moveType: ['S', 0],
        collisionBox: ['C', 1],
        existData: [{ t: ['Time', C.HOLD + C.SHRINK + 1] }],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_gachaFeedItemUpdate, [bx, by, dx, dy, jumpTime, jumpHeight]]],
    });
};
QJ.MPMZ.tl.ex_gachaFeedItemUpdate = function(bx, by, dx, dy, jumpTime, jumpHeight) {
    const C = QJ.MPMZ.tl.GACHA_FEED, t = this.time - C.HOLD;
    if (this.time === C.SE_AT) AudioManager.playSe({ name: 'Evasion1', volume: 90, pitch: 100, pan: 0 });
    if (this.time === C.HEART_AT) {
        $gamePlayer.drill_EASA_setEnabled(true);
        AudioManager.playSe({ name: '039myuu_YumeSE_FukidashiHeart01', volume: 90, pitch: 100, pan: 0 });
    }
    if (t <= 0) return;
    const k = Math.min(t, jumpTime) / jumpTime;
    const s = Math.max(0, 1 - (t / C.SHRINK) ** 2);
    const bottom = by + dy * k - 4 * jumpHeight * k * (1 - k);
    this.x = bx + dx * k;
    this.y = bottom - 24 * s;
    this.scaleX = this.scaleY = 0.5 * s;
    this.opacity = Math.max(0, 1 - t / C.SHRINK);
};

//生成树上的采集物
QJ.MPMZ.tl.ex_treeHarvestables = function (item, count) {
    if (!this) return;
    let eid = this._eventId;
    if (DataManager.isItem(item) || DataManager.isWeapon(item) || DataManager.isArmor(item)) {
        if (!count) count = Math.randomInt(5) + 0;
        if (count < 1) return;
        const eveX = $gameMap.event(eid).centerRealX();
        const eveY = $gameMap.event(eid).centerRealY();

        // 定义最小距离和尝试次数
        const minDistance = 0.8;  // 最小间隔距离，可根据需要调整
        const maxTries = 20;      // 最大尝试次数
        const placedPositions = []; // 记录已经放置的果实坐标

        for (let i = 0; i < count; i++) {
            let posX, posY;
            let foundPosition = false;

            // 多次尝试寻找合适的坐标
            for (let attempt = 0; attempt < maxTries; attempt++) {
                const xx = (1.6 * Math.random()) - 1.2;
                const yy = (-1.4 * Math.random()) - 1.4;
                const tryX = eveX + xx;
                const tryY = eveY + yy;

                // 检查与已放置果实的距离
                let tooClose = false;
                for (const [px, py] of placedPositions) {
                    const dx = tryX - px;
                    const dy = tryY - py;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < minDistance) {
                        tooClose = true;
                        break;
                    }
                }

                if (!tooClose) {
                    // 找到了满足距离要求的坐标
                    posX = tryX;
                    posY = tryY;
                    foundPosition = true;
                    break;
                }
            }

            // 如果尝试多次仍未找到合适坐标，就直接使用最后一次随机生成的结果
            if (!foundPosition) {
                const xx = (1.6 * Math.random()) - 1.2;
                const yy = (-1.4 * Math.random()) - 1.4;
                posX = eveX + xx;
                posY = eveY + yy;
            }

            // 创建果实事件
            const tagName = "Harvestables" + eid;
            const copy = $gameMap.spawnEventQJ(1, 86, posX, posY, true);
            const e = $gameMap.event(copy);
            if (!e) return;
            e._opacity = 0;
            e.drill_COET_addTag(tagName);
            $gameSelfVariables.setValue([$gameMap.mapId(), copy, "HP"], 40);

			e._dropItemId = item.id;
			
			if (DataManager.isItem(item)) {
				e._dropItemType = 0;      
			} else if (DataManager.isWeapon(item)) {
				e._dropItemType = 1;  
			} else if (DataManager.isArmor(item)) {
				e._dropItemType = 2;
			}

            $gameSelfVariables.setValue([$gameMap.mapId(), copy, "fudou"], 99);
            $gameSelfSwitches.setValue([$gameMap.mapId(), copy, "A"], true);

            const iconIndex = "$DrillEIIconSet_" + item.iconIndex;
            e.setImage(iconIndex, e._characterIndex);
            e._opacity = 255;

            // 将已放置的果实坐标记录下来
            placedPositions.push([posX, posY]);
        }
    }
};

//树上的采集物掉落
QJ.MPMZ.tl.ex_treeHarvestableDrops = function(drop) {
	
	let XX = this.x / 48;
	let YY = this.y / 48;
            // 正常掉落生成
            let text;

			var eid = $gameMap.spawnEventQJ(1,85,XX,YY,true);
			var e = $gameMap.event(eid);

            e._opacity = 0;
            $gameSelfVariables.setValue([$gameMap.mapId(), e._eventId, 'dropsId'], drop.id);

            if (DataManager.isItem(drop)) {
                $gameSelfVariables.setValue([$gameMap.mapId(), e._eventId, 'dropsType'], 1);
                //text = "\\fs[14]\\dDCOG[11:2:2:2]\\si[" + drop.id + "]";
            } else if (DataManager.isWeapon(drop)) {
                $gameSelfVariables.setValue([$gameMap.mapId(), e._eventId, 'dropsType'], 2);
                //text = "\\fs[14]\\dDCOG[11:2:2:2]\\sw[" + drop.id + "]";
            } else if (DataManager.isArmor(drop)) {
                $gameSelfVariables.setValue([$gameMap.mapId(), e._eventId, 'dropsType'], 3);
               // text = "\\fs[14]\\dDCOG[11:2:2:2]\\sa[" + drop.id + "]";
            }

            $gameSelfSwitches.setValue([$gameMap.mapId(), e._eventId, 'A'], true);
            var iconIndex = "$DrillEIIconSet_" + drop.iconIndex;
            e.setImage(iconIndex, e._characterIndex);
            e._opacity = 255;

            //e.setMiniLabelText(text);

            var condition = DrillUp.g_COFA_condition_list[10];
            var c_area = $gameMap.drill_COFA_getShapePointsWithCondition(XX, YY, "圆形区域", 3, condition);
            if (c_area.length > 0) {
                var p = c_area[Math.floor(Math.random() * c_area.length)];
                var xPlus = p.x - XX;
                var yPlus = p.y - YY;
                e.jump(xPlus, yPlus);
            } else {
                e.jump(0, 0);
            }

            var se = { name: "Heal1", volume: 60, pitch: 130, pan: 0 };
            AudioManager.playSe(se);	
};		
	
	
//星之门传送
QJ.MPMZ.tl.ex_starGateTeleportationObject = function(extra = {},args) {

	if (extra.isAbsorbed) {
		 if (args.target && args.target instanceof Game_Event) {
			 
			 if (args.target.drill_COET_hasTag("星之门") || args.target._starGateAbsorbed) return;
				args.target._starGateAbsorbed = true;
				var se = { name: "Darkness3", volume: 90, pitch: 100, pan: 0 };
				AudioManager.playSe(se);

				let EID = args.target._eventId;
				let Ecode = "$gameMap.eraseEvent(" + EID + ")";
				if (!QJ.MPMZ.tl.ex_starGateAbsorb.call(this, args.target)) {
					args.target.drill_EFOE_playHidingHorizonFlat( 20,1.5, false );
					$gameScreen._particle.particleSet(0,"monster_sp-" + EID,"event:" + EID,"monster_sp");
				}
				QJ.MPMZ.deleteProjectile("shadow" + EID,{d:[0,20]});
				QJ.MPMZ.Shoot({
							moveType:['D',false],
							existData:[
								{t:['Time',20],a:['S',Ecode]}, 		
							],
				});		  
				return;		 
		 }

		if (args.bulletTarget && args.bulletTarget instanceof Game_QJBulletMZ) {

			  this._hitcount = this._hitcount || 0;
			  this._hitcount += 1;
			  args.bulletTarget.setDead({t:['Time',0],d:[1,15,0.1]})			   		 			 
		 }
		 return;
	}
	
	if (extra.SuccessfullyStolen) {
		if (args.target && args.target instanceof Game_Event) {
		    if (args.target.isJumping() || args.target._SuccessfullyStolen) return;
			args.target._SuccessfullyStolen = true;
		    args.target.steupCEQJ(2, {SuccessfullyStolen:true});
		}
		return;
	}
	
    if (!this || !(this instanceof Game_Event)) return;
	let eid   = this._eventId;
	let Ecode = `$gameMap.event(${eid})?.start()`;
    let posX = this.screenBoxXShowQJ();
	let posY = this.screenBoxYShowQJ();	
        QJ.MPMZ.Shoot({
            groupName: ['tarot', 'starGate'],
            position:[['S',posX],['S',posY]],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            blendMode: 0,
            opacity: 1,
            scale: 1,
            anchor: [0.5, 0.5],
            moveType: ['S', 0],
            collisionBox: ['C', 20],
            existData: [
			  {t:['P'],a:['S',Ecode],c:['S','this.time > 30'],p:[-1,true,true],cb:['C',8]},
			  {t:['G',['goods']], a:['F',QJ.MPMZ.tl.ex_starGateTeleportationObject,[{SuccessfullyStolen:true}]],p:[-1,true,true], c: ['T', 0, 10, true]},
			  {t:['G',['"object"','"NPC"','object']],a:['F',QJ.MPMZ.tl.ex_starGateTeleportationObject,[{isAbsorbed:true}]],p:[-1,true,true]},
			  {t:['B',['playerBullet','enemyBullet']],a:['F',QJ.MPMZ.tl.ex_starGateTeleportationObject,[{isAbsorbed:true}]],p:[-1,true,true]},
			],
			moveF:[
			  [15,15,QJ.MPMZ.tl.ex_starGateDurabilityCheck]
			]
        });   		
};

// 星之门吸入事件：身体从靠门一侧快速分解，光点旋涡状卷进门洞。this 是门的判定子弹。
// 特效挂在独立子弹上，第一帧起自己画全身，事件擦除后继续播完。返回是否播放了特效。
QJ.MPMZ.tl.ex_starGateAbsorb = function(target) {
	const sprite = SceneManager._scene?._spriteset?.findTargetSprite?.(target);
	if (!sprite || !globalThis.ShiroinPixelFX?.shoot) return false;
	const x = target.screenX(), y = target.screenY();
	const scaleX = sprite.scale.x || 1, scaleY = sprite.scale.y || 1;
	try {
		return !!ShiroinPixelFX.shoot('gate-absorb', {
			// 门洞中心比判定框中心高8像素
			actorFrom: target._eventId, to: [(this.inheritX() - x) / scaleX, (this.inheritY() - 8 - y) / scaleY],
			stream: true, scale: 1, removeOnEnd: true
		}, {
			eid: target._eventId,
			position: [['S', x], ['S', y]],
			scale: [scaleX, scaleY],
			initialRotation: ['S', 0], imgRotation: ['F'],
			// 盖在门上才看得出是进了门洞
			moveType: ['S', 0], z: Math.max(target.screenZ(), 3) + 0.5,
			immuneTimeStop: true,
			moveF: [[1, 0, QJ.MPMZ.tl.ex_starGateAbsorbBody]],
			existData: [{t: ['Time', 120]}]
		});
	} catch (error) {
		console.warn('[星之门] 吸入特效启动失败', error);
		return false;
	}
};

// 特效一出现就隐藏本体。只隐藏一次：事件擦除后编号可能被新生成的事件复用。
QJ.MPMZ.tl.ex_starGateAbsorbBody = function() {
	if (this.data.bodyHidden || ShiroinPixelFX.elapsed(this) <= 0) return;
	this.data.bodyHidden = true;
	$gameMap.event(this.data.eid)?.setOpacity(0);
};

//星之门耐久度检测
QJ.MPMZ.tl.ex_starGateDurabilityCheck = function() {
    this._hitcount = this._hitcount || 0;
	if ( this._hitcount > 10 && this._hitcount < 30) {
		if ( $gameMap.drill_COET_getEventsByTag_direct("星之门").length > 0 ) {
			let gate = $gameMap.drill_COET_getEventsByTag_direct("星之门")[0];
			this._hitcount = 99;
			$gameMap.event(gate._eventId).steupCEQJ(4);
		}
	}
};

//星之门传送效果-已被废弃
QJ.MPMZ.tl.ex_starGateTeleportationObjectEffect = function(args) {

     if (args.target && args.target instanceof Game_Event) {
		 
		 if (args.target.drill_COET_hasTag("星之门")) return;
		 
		 args.target.drill_EFOE_playHidingHorizonFlat( 20,1.5, false );
		 var se = { name: "Darkness3", volume: 90, pitch: 100, pan: 0 };
		 AudioManager.playSe(se);

		  let EID = args.target._eventId;
		  let Event = "event:" + EID;
		  let Ename = "monster_sp-" + EID;
		  let Ecode = "$gameMap.eraseEvent(" + EID + ")";
		  $gameScreen._particle.particleSet(0,Ename,Event,"monster_sp");
       QJ.MPMZ.Shoot({
        img:"null1",
        moveType:['D',false],
        existData:[
            {t:['Time',20],a:['S',Ecode]}, 		
          ],
        });		  
		  
		  return;		 
	 }

    if (args.bulletTarget && args.bulletTarget instanceof Game_QJBulletMZ) {

		  this._hitcount = this._hitcount || 0;
		  this._hitcount += 1;
	      args.bulletTarget.setDead({t:['Time',0],d:[1,15,0.1]})			   		 
		  return;
	 }

};
//塔罗牌激活演出
QJ.MPMZ.tl.ex_chantingTarotCard = function(imgIndex,itemId,starDoor=false) {

   if (!imgIndex) {
	   imgIndex = $gameParty.lastItem().iconIndex;
   }
   if (!itemId) {
	   itemId = $gameParty.lastItem().id;
   }   
   let posX = "$gamePlayer.screenBoxXShowQJ() + 1";
   let posY = "$gamePlayer.screenBoxYShowQJ() - 30";  
 
   
   var card = QJ.MPMZ.Shoot({
        img:['I',imgIndex],
		groupName: ['chantingTarotCard'],
		position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
		imgRotation:['F'],
        moveType:['D',true],
        scale:0.4,
        collisionBox:['C', Utils.isMobileDevice() ? 16 : 8],
        existData:[
        ],
		deadJS:["$gameSystem._drill_PAlM_enabled = true;$gamePlayer.drill_EASA_setEnabled(true);$gameSwitches.setValue(14, false)"]
    });
	if (!card) return;
	// 皇帝
	if (itemId == 50) {
	  card.addExistData({t:['Time',60],d:[1,30,20]});
      return;	  
	}
	// 战车
	if (itemId == 53) {
	   QJ.MPMZ.tl.ex_chahuiExpressPreprocess();	
  
	}	
	// 节制
	if (itemId == 60) {
	  card.addExistData({t:['S','TouchInput.drill_isRightPressed()||TouchInput.drill_isRightTriggered()',true],d:[1,30,1.5]});
      return;	  
	}
	// 星
	if (itemId == 63 && starDoor) {
	  card.addExistData({t:['S','TouchInput.drill_isRightPressed()||TouchInput.drill_isRightTriggered()',true],d:[1,30,1.5]});
      return;	  
	}	
    // 默认效果	
	  card.addExistData({t:['Time',60],d:[1,30,1.5]});
};

// 世界牌（公共事件 312）：事件循环每帧调用，返回 true 才继续淡出、换图或交还操作。
QJ.MPMZ.tl.ex_worldTarotWarp = function(effect, startOnly = false) {
    const fx = globalThis.ShiroinPixelFX;
    const arriving = effect === 'warp-in';
    const id = 'worldTarot-' + effect;
    // 抵达时，公共事件 6（地图初始化）和 312（传送收尾）接力同一段演出。
    const state = arriving ? ($gamePlayer._worldTarotArrival ||= {}) : (this._worldTarotWarp ||= {});
    const finish = () => {
        $gamePlayer.startOpacity(0, arriving ? 255 : 0);
        $gamePlayer.setTransparent(!arriving);
        if (!arriving) delete this._worldTarotWarp;
        else if (startOnly) state.finished = true;
        else delete $gamePlayer._worldTarotArrival;
        return true;
    };
    if (!fx?.startPrepared || state.finished) return finish();
    if (startOnly && state.started) return true;
    try {
        state.frames = (state.frames || 0) + 1;
        if (state.frames > 600) {
            fx.stop(id);
            return finish();
        }
        if (!state.requested) {
            const scene = SceneManager._scene;
            if (!(scene instanceof Scene_Map) || !scene.isActive() || SceneManager.isSceneChanging() || document.hidden) return false;
            fx.play(id, effect, {eventId: -1, onCharacter: true, prepare: true, immuneTimeStop: true});
            state.requested = true;
        }
        if (!fx.bullet(id)) return finish();
        if (!state.started) {
            const status = fx.startPrepared([id], {stream:true});
            if (status === 'pending') return false;
            if (status !== 'started') {
                fx.stop(id);
                return finish();
            }
            state.started = true;
            if (arriving) {
                $gamePlayer.startOpacity(0, 255);
                $gamePlayer.setTransparent(false);
            }
            AudioManager.playSe({name:'瞬間移動・姿を現す・素早い・シュバ！', volume:90, pitch:100, pan:0});
        }
        // 等碎片全部离场，再隐藏承载光柱的玩家精灵。
        if (!arriving && fx.elapsed(id) >= 2.5) $gamePlayer.setTransparent(true);
        return startOnly;
    } catch (error) {
        console.warn('[世界塔罗牌]', effect, error);
        fx.stop(id);
        return finish();
    }
};

// 51 号图异界门（空间碎裂裂缝）：玩家踩进裂缝后被拽进去（blink-sink），裂缝把晶片卷进去、收缩合上（portal-close）。
// 裂缝由该事件第 1 页打出（PixelFX id 'riftPortal'+事件ID、'riftShards'+事件ID）。事件循环每帧调用，返回 true 时
// 演出结束：玩家本体已隐藏、裂缝已消失，之后由事件自己换图（换图后公共事件 21 会重新开启玩家移动）。
QJ.MPMZ.tl.ex_riftPortalEnter = function(eventId) {
    const fx = globalThis.ShiroinPixelFX, loopId = 'riftPortal' + eventId, shardsId = 'riftShards' + eventId;
    const sinkId = 'riftSink' + eventId, closeId = 'riftClose' + eventId, ids = [sinkId, closeId, 'riftShardsClose' + eventId];
    // PULL：聚光（blink-sink 的 in 段）期间把玩家吸到洞心
    // 吞下后裂缝保持张开 60 帧（1 秒）再愈合，整段 2.6 秒
    const LOOP = 72, LEAD = 3, PULL = 0.3, SWALLOW = 0.58, CLOSE = 2.6;
    const state = this._riftPortalEnter ||= {frames: 0};
    const kill = id => { const b = fx?.bullet?.(id); fx?.stop?.(id); b?.setDead?.(); };
    const swallowSe = () => AudioManager.playSe({name: '瞬間移動・姿を消す・ゆっくり・シュピン', volume: 85, pitch: 100, pan: 0});
    const finish = () => { delete this._riftPortalEnter; return true; };
    // 没有 PixelFX、找不到裂缝或演出失败：裂缝直接消失，交给换图
    const fallback = () => {
        for (const id of [loopId, shardsId, ...ids]) kill(id);
        swallowSe();
        return finish();
    };
    try {
        state.frames++;
        if (!state.requested) {
            $gameSystem._drill_PAlM_enabled = false; // 同插件指令「允许操作玩家移动 : 关闭」
            const e = $gameMap.event(eventId);
            if (!fx?.startPrepared || !e || !fx.bullet(loopId)) return fallback();
            const at = z => ({position: [['Map', e.x], ['Map', e.y]], initialRotation: ['S', 0], imgRotation: ['S', 0],
                moveType: ['S', 0], anchor: [0.5, 0.5], existData: [], collisionBox: ['C', 1], immuneTimeStop: true, z});
            // 收缩从循环的第 k 帧接手（look 'k帧号'），第一帧与循环那一帧逐像素相同；留几帧给 Worker 录出第一帧
            state.k = (Math.floor(fx.elapsed(loopId) * 30 + 1e-6) + LEAD) % LOOP;
            const look = 'k' + state.k;
            fx.shoot('portal-close', {id: closeId, scale: 1, look, prepare: true, removeOnEnd: true}, at('E'));
            fx.shoot('portal-shards-close', {id: ids[2], scale: 1, look, prepare: true, removeOnEnd: true}, at('W'));
            fx.play(sinkId, 'blink-sink', {eventId: -1, onCharacter: true, prepare: true, immuneTimeStop: true});
            state.requested = true;
        }
        if (!state.started) {
            if (state.frames > 180) return fallback();
            // 等循环转到第 k 帧，三层在同一帧一起换上，旧的循环同时撤掉
            const f = Math.floor(fx.elapsed(loopId) * 30 + 1e-6) % LOOP;
            if ((f - state.k + LOOP) % LOOP > LOOP / 2) return false;
            const status = fx.startPrepared(ids, {stream: true});
            if (status === 'pending') return false;
            if (status !== 'started') return fallback();
            kill(loopId);
            kill(shardsId);
            state.started = state.frames;
            // 碰到这一格就会触发，脚下未必在洞心：聚光期间把玩家吸到洞心（DotMove 的偏移要扣掉，脚底对准格子中心）
            const e = $gameMap.event(eventId), p = $gamePlayer;
            state.from = [p._realX, p._realY];
            state.to = [e.x - (p.offsetX?.() || 0), e.y - 0.5 + p.shiftY() / 48 - (p.offsetY?.() || 0)];
            AudioManager.playSe({name: 'Absorb1', volume: 80, pitch: 90, pan: 0});
        }
        // 按特效自己的时钟对音效、吸人；收缩播完（子弹随之移除）即结束
        const t = fx.bullet(closeId) ? fx.elapsed(closeId) : Infinity;
        if (state.from && t <= PULL + 0.1) {
            const u = 1 - Math.pow(1 - Math.min(1, t / PULL), 3), [x0, y0] = state.from, [x1, y1] = state.to;
            $gamePlayer.setPosition(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
        }
        if (!state.swallowed && t >= SWALLOW) {
            state.swallowed = true;
            swallowSe();
        }
        return t >= CLOSE || state.frames - state.started > 600 ? finish() : false;
    } catch (error) {
        console.warn('[异界门]', error);
        return fallback();
    }
};

// 51 号图 2 号事件「红髓液炼成」的 PixelFX 演出：贤者之石碎片 → 熔液一分为七、汇成液体球 → 空瓶接住 → 红髓液。
// 事件里按顺序调用（this 为事件解释器）：
//   ex_elixirShard     主人公掏出碎片，碎片从手上快速浮到头顶（philo-shard 循环）
//   ex_elixirSwap      CG 盖住画面时直接把碎片换成看得见的液态锥体（philo-molten 循环），同时预录后面要用的动画
//   ex_elixirMelt      液态锥体一分为七、绕一圈、汇成液体球（philo-liquid，之后液体球循环悬浮）：至少过 LEADIN 帧（等 CG 和
//                      黑幕淡出），再等液态锥体循环转回第 0 帧时无缝接上，所以画面露出来时看到的已经是液体
//   ex_elixirCatch     举起空瓶（elixir-bottle），液体球循环转回第 0 帧时落下、被挤进瓶里、红化、塞瓶塞，接红髓液循环
//   ex_elixirPotionEnd 收起药瓶（淡出）；ex_elixirClear 清掉全部
//   ex_elixirWait(阶段) 还要等几帧：'melt' 到液体球成形，'potion' 到药瓶成形，配合 this.wait() 用
// 位置在掏出碎片时按玩家算一次后固定（演出期间玩家不走动；事件里原地蹦跳要用 ex_jumpInPlace，jump(0, 0) 会把玩家拖到格子中心）：碎片/液体球悬在头顶，空瓶在举起的手上，正好在液体球
// 下方 DROP 像素（elixir-bottle 的 look 'drop62k<k>'：接液段的第一帧按液体球循环的第 k 帧画球，放手就在那一帧，
// 所以空瓶出现约 0.6 秒后就落下）。没有 PixelFX 时全部不做事。
QJ.MPMZ.tl.ex_elixirCraft = {
    ids: {shard: 'elixirShard', liquid: 'elixirLiquid', bottle: 'elixirBottle', potion: 'elixirPotion', molten: 'elixirMolten', director: 'elixirDirector'},
    // HAND：空瓶相对玩家射击点的高度；碎片/液体球在它上方 DROP；RISE：碎片浮上去用的帧数
    HAND: -36, DROP: 62, RISE: 26, scale: 1, z: 'W',
    // 与特效本身对应：液态锥体循环 36 帧、熔液段 121 帧（philo-liquid 的 1.5 倍速）、液体球循环 72 帧、空瓶出现 15 帧、接液 96 帧（30 帧/秒）；LEAD：放手前多留的帧
    MOLTEN: 36, MELT: 121, LOOP: 72, IN: 15, OUT: 96, LEAD: 3,
    // 开始熔化前至少让液态锥体再晃这么多帧（30 帧/秒）：事件在 CG 淡出前调用，CG 30 帧 + 黑幕 30 帧（60 帧/秒）才淡完
    LEADIN: 20,
    // 分裂开始那一帧播放（事件里不再播）
    MELT_SE: {name: '魔法 溶ける　ヒューボタボタボタ', volume: 55, pitch: 100, pan: 0},
    state: null
};
QJ.MPMZ.tl.ex_elixirFx = function() {
    const fx = globalThis.ShiroinPixelFX;
    return fx?.shoot && fx.startPrepared ? fx : null;
};
// 一颗固定在地图上某处的特效子弹（x, y 为子弹的绝对坐标 bullet.x/y，按现在的镜头换成 QJ 的屏幕相对坐标；
// 镜头在演出中会移动，所以不能存 inheritX/inheritY）
QJ.MPMZ.tl.ex_elixirAt = function(x, y, extra = {}) {
    const t = QJ.tileSize || 48;
    return {position: [['S', x - $gameMap.displayX() * t], ['S', y - $gameMap.displayY() * t]], initialRotation: ['S', 0], imgRotation: ['S', 0], moveType: ['S', 0],
        anchor: [0.5, 0.5], existData: [], collisionBox: ['C', 1], immuneTimeStop: true, z: QJ.MPMZ.tl.ex_elixirCraft.z, ...extra};
};

QJ.MPMZ.tl.ex_elixirShard = function() {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft;
    if (!fx) return;
    try {
        QJ.MPMZ.tl.ex_elixirClear();
        // 从手上升到液体球的位置：速度线性降到 0，RISE 帧走完 DROP 像素（DEFrame 播完会从头循环，末尾要一段长长的 0）
        const rise = C.DROP * C.scale, v0 = (2 * rise) / C.RISE;
        C.state = {stage: 'shard'};
        fx.shoot('philo-shard', {id: C.ids.shard, scale: C.scale, fadeIn: 4}, {
            position: [['P'], ['P', C.HAND]], initialRotation: ['S', 0], imgRotation: ['S', 0],
            moveType: ['S', `0|${v0.toFixed(3)}~${C.RISE}/0~99999/0`], anchor: [0.5, 0.5], existData: [], collisionBox: ['C', 1],
            immuneTimeStop: true, z: C.z});
        AudioManager.playSe({name: 'Magic1', volume: 60, pitch: 130, pan: 0});
    } catch (error) {
        console.warn('[红髓液炼成]', error);
    }
};

QJ.MPMZ.tl.ex_elixirSwap = function() {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft, s = C.state;
    if (!fx || !s) return;
    try {
        const b = fx.bullet(C.ids.shard);
        if (!b) return;
        // 液体球就在碎片停住的地方；空瓶在它正下方 DROP
        s.x = b.x; s.y = b.y;
        fx.stop(C.ids.shard); b.setDead?.();
        // 现在就看得见的是液态锥体；分裂段（含液体球循环）和红髓液先录好不显示
        fx.shoot('philo-molten', {id: C.ids.molten, scale: C.scale}, QJ.MPMZ.tl.ex_elixirAt(s.x, s.y));
        fx.shoot('philo-liquid', {id: C.ids.liquid, scale: C.scale, hold: true, prepare: true}, QJ.MPMZ.tl.ex_elixirAt(s.x, s.y));
        fx.prewarm('elixir-rubrum', {});
        s.stage = 'molten';
    } catch (error) {
        console.warn('[红髓液炼成]', error);
    }
};

// 定好在液态锥体循环的哪一圈开头接上分裂段，由一颗看不见的子弹盯着
QJ.MPMZ.tl.ex_elixirMelt = function() {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft, s = C.state;
    // 没有特效可播（没有 PixelFX、碎片没换成液态）时音效照响
    if (!fx || s?.stage !== 'molten') return AudioManager.playSe(C.MELT_SE);
    try {
        const frame = Math.floor(fx.elapsed(C.ids.molten) * 30 + 1e-6);
        s.meltAt = Math.ceil((frame + C.LEADIN) / C.MOLTEN) * C.MOLTEN;
        s.stage = 'melting';
        s.director = QJ.MPMZ.tl.ex_elixirDirect(QJ.MPMZ.tl.ex_elixirMeltTick);
    } catch (error) {
        console.warn('[红髓液炼成]', error);
    }
};
// 每帧：循环转到定好的那一圈开头，同一帧里显出分裂段、撤掉液态锥体；分裂段还没录出来就等下一圈
QJ.MPMZ.tl.ex_elixirMeltTick = function() {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft, s = C.state;
    if (!fx || s?.stage !== 'melting') return this.setDead();
    try {
        const b = fx.bullet(C.ids.molten);
        if (b && Math.floor(fx.elapsed(C.ids.molten) * 30 + 1e-6) < s.meltAt) return;
        const status = fx.startPrepared([C.ids.liquid], {stream: true});
        if (status === 'pending') return void (s.meltAt += b ? C.MOLTEN : 0);
        if (b) (fx.stop(C.ids.molten), b.setDead?.());
        if (status === 'started') s.stage = 'melt';
        else fx.stop(C.ids.liquid);
        AudioManager.playSe(C.MELT_SE);
        this.setDead();
    } catch (error) {
        console.warn('[红髓液炼成]', error);
        this.setDead();
    }
};
// 一颗看不见的子弹，每帧执行 tick（要用 QJ.MPMZ.tl 上的函数）
QJ.MPMZ.tl.ex_elixirDirect = function(tick) {
    return QJ.MPMZ.Shoot({img: 'null1', groupName: ['elixirDirector'], position: [['P'], ['P']], initialRotation: ['S', 0], imgRotation: ['S', 0],
        moveType: ['S', 0], existData: [], collisionBox: ['C', 1], immuneTimeStop: true, moveF: [[1, 0, tick]]});
};

// 举起空瓶：瓶子出现在液体球下方 DROP；之后由一颗看不见的子弹每帧盯着时机
QJ.MPMZ.tl.ex_elixirCatch = function() {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft, s = C.state;
    if (!fx || !s || !fx.bullet(C.ids.liquid)) return;
    try {
        // 放手时液体球在循环的第 k 帧：空瓶出现完（IN 帧）再留 LEAD 帧给录制；空瓶的接液段从这一帧的球画起
        const frame = Math.max(0, Math.floor(fx.elapsed(C.ids.liquid) * 30 + 1e-6) - C.MELT);
        s.k = (frame + C.IN + C.LEAD) % C.LOOP;
        const at = QJ.MPMZ.tl.ex_elixirAt(s.x, s.y + C.DROP * C.scale);
        fx.shoot('elixir-bottle', {id: C.ids.bottle, scale: C.scale, look: 'drop' + C.DROP + 'k' + s.k, hold: true, removeOnEnd: true}, at);
        fx.shoot('elixir-rubrum', {id: C.ids.potion, scale: C.scale, prepare: true}, QJ.MPMZ.tl.ex_elixirAt(s.x, s.y + C.DROP * C.scale));
        s.stage = 'catch';
        s.catchAt = fx.elapsed(C.ids.liquid);
        s.director = QJ.MPMZ.tl.ex_elixirDirect(QJ.MPMZ.tl.ex_elixirTick);
        AudioManager.playSe({name: 'Item3', volume: 70, pitch: 110, pan: 0});
    } catch (error) {
        console.warn('[红髓液炼成]', error);
    }
};
// 每帧：空瓶出现后，等液体球循环转到第 k 帧放手（瓶子接手画这颗球），液体球多留一帧再撤（避免空一帧）；
// 接液播到最后一帧之后换上红髓液循环（同一帧显现、撤掉瓶子）
QJ.MPMZ.tl.ex_elixirTick = function() {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft, s = C.state;
    if (!fx || !s) return this.setDead();
    try {
        if (s.stage === 'catch') {
            const bottle = fx.elapsed(C.ids.bottle), frame = Math.floor(fx.elapsed(C.ids.liquid) * 30 + 1e-6) - C.MELT;
            if (bottle * 30 >= C.IN && frame >= 0 && frame % C.LOOP === s.k) {
                fx.release(C.ids.bottle);
                s.releasedAt = bottle;
                s.stage = 'fall';
                s.dropLiquid = true;
            }
        } else if (s.stage === 'fall') {
            if (s.dropLiquid) {
                s.dropLiquid = false;
                const b = fx.bullet(C.ids.liquid);
                fx.stop(C.ids.liquid); b?.setDead?.();
                AudioManager.playSe({name: 'Water1', volume: 75, pitch: 70, pan: 0});
            }
            const t = fx.elapsed(C.ids.bottle) - s.releasedAt;
            if (!s.squeezed && t >= 0.46) {
                s.squeezed = true;
                AudioManager.playSe({name: 'Water5', volume: 85, pitch: 90, pan: 0});
            }
            if (!s.reddened && t >= 0.95) {
                s.reddened = true;
                AudioManager.playSe({name: 'Magic3', volume: 70, pitch: 120, pan: 0});
            }
            if (!s.corked && t >= 2.05) {
                s.corked = true;
                AudioManager.playSe({name: 'Equip1', volume: 80, pitch: 120, pan: 0});
            }
            if (t * 30 >= C.OUT || !fx.bullet(C.ids.bottle)) {
                const status = fx.startPrepared([C.ids.potion], {stream: true});
                if (status === 'pending') return;
                const b = fx.bullet(C.ids.bottle);
                fx.stop(C.ids.bottle); b?.setDead?.();
                s.stage = 'potion';
                return this.setDead();
            }
        } else return this.setDead();
    } catch (error) {
        console.warn('[红髓液炼成]', error);
        return this.setDead();
    }
};
// 事件还要等几帧（60 帧/秒）：'melt' 液体球成形，'potion' 红髓液成形（按现在的时钟推算放手的时机）
QJ.MPMZ.tl.ex_elixirWait = function(stage) {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft, s = C.state;
    if (!fx || !s) return 0;
    const liquid = fx.elapsed(C.ids.liquid) * 30;
    if (stage === 'melt' && s.stage === 'melting') return Math.max(0, Math.ceil((s.meltAt - fx.elapsed(C.ids.molten) * 30 + C.MELT) * 2) + 2);
    if (stage === 'melt') return s.stage === 'melt' ? Math.max(0, Math.ceil((C.MELT - liquid) * 2)) : 0;
    if (stage === 'potion' && s.stage === 'catch') {
        // 空瓶出现完后，液体球转到第 k 帧放手（约 IN + LEAD 帧后），再接液 OUT 帧
        const frame = Math.max(0, liquid - C.MELT), wait = (((s.k - Math.floor(frame)) % C.LOOP) + C.LOOP) % C.LOOP;
        return Math.ceil((wait + C.OUT) * 2) + 2;
    }
    if (stage === 'potion' && s.stage === 'fall') return Math.max(0, Math.ceil((C.OUT - (fx.elapsed(C.ids.bottle) - s.releasedAt) * 30) * 2) + 2);
    return 0;
};
// 药瓶随它的子弹淡出（挂子弹的特效不走 fadeOut，跟子弹的死亡淡出走）
QJ.MPMZ.tl.ex_elixirPotionEnd = function(frames = 30) {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft;
    if (!fx) return;
    fx.bullet(C.ids.potion)?.setDead?.({t: ['Time', 0], d: [0, frames]});
    C.state?.director?.setDead?.();
    C.state = null;
};
QJ.MPMZ.tl.ex_elixirClear = function() {
    const fx = QJ.MPMZ.tl.ex_elixirFx(), C = QJ.MPMZ.tl.ex_elixirCraft;
    if (!fx) return;
    for (const id of Object.values(C.ids)) {
        const b = fx.bullet(id);
        if (b) (fx.stop(id), b.setDead?.());
    }
    C.state?.director?.setDead?.();
    C.state = null;
};

//塔罗牌"日"：火鸟的祝福
QJ.MPMZ.tl.ex_fireBirdBlessing = function() {

     	var se = { name: "Fire1", volume: 80, pitch: 50, pan: 0 };
        AudioManager.playSe(se);

        QJ.MPMZ.Shoot({
            groupName: ['tarot', 'fireBirdBlessing'],
            img: "Minto_Magic_90[5,14,2]",
            position: [['P'], ['P']],
            initialRotation: ['S', 0],
            imgRotation: ['F'],
            blendMode: 3,
            opacity: 1,
            scale: 1,
            anchor: [0.5, 0.5],
            moveType: ['D', true],
            collisionBox: ['C', 1],
            existData: [
			{ t: ['Time', 138] }
			],
			moveF:[
			   [80,999,QJ.MPMZ.tl.ex_fireBirdBlessingEffect]
			]
        });   

};

QJ.MPMZ.tl.ex_fireBirdBlessingEffect = function() {

    var se = { name: "Fire3", volume: 80, pitch: 60, pan: 0 };
    AudioManager.playSe(se);
	
    if ($gameSystem.hasGameTimeEvent("state77")) {
        $gameParty.leader().addState(77);
        $gameSystem.adjustGameTimeEventDelay('state77', 15, true);
    } else {
	    $gameScreen._particle.particleSet(0,'fireBirdBlessing','player','sparks_c');
        $gameParty.leader().addState(77);
        $gameSystem.addGameTimeEvent({
            key: 'state77',
            command: 'remove',
            delayMinutes: 15,
            target: 77,
            condition: 'true'
        });
    }	
	
	//$gameScreen._particle.particleClear('fireBirdBlessing')
	
};

//龙吼魔法
QJ.MPMZ.tl.ex_dragonShouts = function() {

	let posX = $gamePlayer.screenBoxXShowQJ() * $gameScreen.zoomScale();
	let posY = $gamePlayer.screenBoxYShowQJ() * $gameScreen.zoomScale();
	let id = "zoomBlur-T";
	$gameMap.createFilter(id, "zoomblur", 1);
	$gameMap.setFilter( id ,[posX,posY,0,0]);
	$gameMap.moveFilter(id, [posX,posY,0,0.3], 40);
	$gameMap.eraseFilterAfterMove(id);
	
    QJ.MPMZ.Shoot({
		groupName:['tarot','Shouts'],
        position:[['P'],['P']],
        initialRotation:['S',0],
        moveType:['S',0],
        imgRotation:['F'],
        existData:[	
			{t:['Time',40]},
			{t:['G',['"enemy"']], a:['S',`QJ.MPMZ.tl.ex_enemyDizzy.call(target, 360)`], p:[-1,true,true]},
			{t:['G',['"NPC"']], a:['C',239,[0,0,0]], p:[-1,true,true]},
        ],
		collisionBox:['C',450],
    });
};

//卢恩之石:Raido
QJ.MPMZ.tl.ex_runes_Raido = function(extra={}) {

    if (extra.check) {
		if (TouchInput.drill_isLeftPressed()) {
			QJ.MPMZ.Shoot({
				groupName:['RaidoCheck'],
				position:[['M'],['M']],
				initialRotation:['S',0],
				scale:1,
				moveType:['S',0],
				opacity:1,
				blendMode:0,
				imgRotation:['F'],
				anchor:[0.5,0.5],
				existData:[
					{t:['Time',10]},
					{t:['G',['Raido']],a:['EP',6]},   // 卢恩石头(1 号图 74 号)第 6 页:符文触发
				],
				collisionBox:['C',5],
			});
		}
		return;		
	}

	let deadCode = "!$gameMap.event(" + this._eventId + ")";
	let eraseCode = "$gameMap.eraseEvent(" + this._eventId + ")";
	
	QJ.MPMZ.Shoot({
		groupName:['runes','Raido'],
        position:[['E',0],['E',0]],
        initialRotation:['S',0],
        scale:1,
        moveType:['D',true],
        opacity:1,
        blendMode:0,
        imgRotation:['F'],
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',3600],a:['S',eraseCode],d:[0,30]},
			{t:['S',deadCode,true]},
        ],
        moveF:[
          [60,2,QJ.MPMZ.tl.ex_runes_Raido, [{check:true}]]
        ],
		collisionBox:['C',10],
    });
};

//卢恩之石:Fehu
QJ.MPMZ.tl.ex_runes_Fehu = function(extra={}, args) {

   if (extra.check) {
	    let posX = this.screenBoxXShowQJ();
		let posY = this.screenBoxYShowQJ();
		let eId  = this._eventId;
		let code = `$gameMap.event(${eId})?._fehuCast !== ${this._fehuCast} || !$gameMap.event(${eId})?._oldGroup || QJ.MPMZ.tl.ex_checkFehuKill(${eId})`;
		// 用 PixelFX 演出时:这颗计时弹幕所在的组撑着金像,组空了(到时或被打死)金像就结束;
		// 提前 ex_goldFxPeel 帧剥落金箔,敌人恢复行动时正好落尽;被打死则碎成金块
		QJ.MPMZ.Shoot({
			groupName:['runes','Fehu',QJ.MPMZ.tl.ex_goldFxGroup(eId)],
			position:[['S',posX],['S',posY]],
			moveType:['S', 0],
			existData:[	
				{t:['Time', 300]},
				{t:['S', code, true]},
			],
			moveF: extra.pixelFx ? [[300 - QJ.MPMZ.tl.ex_goldFxPeel, -1, QJ.MPMZ.tl.ex_goldFxRelease, [eId]]] : [],
		});	
        return;
   }	

   if (extra.intoGolden) {
		let eid = args.target._eventId;
		let id = "adjustment" + eid;
		let filterTarget = 4000 + eid;
		if (args.target?.drill_COET_hasTag("免疫异常")) return;
		// 已经是黄金体:再点一次会把 object 组记成"原受体属性",恢复后敌人永远是 object
		if (args.target?._oldGroup || args.target?._fehuCurrencyOnly ||
            $gameSelfSwitches.value([$gameMap.mapId(), eid, 'D'])) return;
		AudioManager.playSe({ name: "凍りつく時の効果音「キーーーン」", volume: 60, pitch: 80, pan: 0 });
		// 金像外观:启用 Shiroin_PixelFxWorkerMZ 时由 PixelFX Midas 演出,否则沿用调色滤镜
		const pixelFx = QJ.MPMZ.tl.ex_goldFxStart(eid);
		if (!pixelFx) {
			$gameMap.createFilter(id, "adjustment", filterTarget);
			$gameMap.setFilter( id ,[1,1,1,2,0.9,0.8,0,1]);
			$gameMap.moveFilter(id, [1,1,1,2,0.9,0.8,0,1], 300);
			$gameMap.eraseFilterAfterMove(id);
		}
		$gameSelfSwitches.setValue([$gameMap.mapId(), eid, 'G'], true);
		if (args.target) {
			// 记录并改变目标的受体属性
			args.target._fehuCast = (args.target._fehuCast || 0) + 1;
            args.target._fehuPage = args.target._pageIndex;
            args.target._fehuOldEnemyId = $gameSelfVariables.value([$gameMap.mapId(), eid, 'enemyId']);
            args.target._oldGroup = args.target._groupListQJ;
			// NPC 只是金像外观：不换受体组(攻击打不到)，清掉触发方式让玩家对话不了，结束时从当前页恢复
			if (args.target._groupListQJ.includes('"NPC"')) {
				args.target._trigger = null;
			} else {
				args.target._groupListQJ = ['"object"'];
			}
            $gameMap.refreshUpdateBoxDataQJ();
			QJ.MPMZ.tl.ex_runes_Fehu.call(args.target, {check:true, pixelFx});
		}
		$gameMap.steupCEQJ(278,eid,{fehuCast:args.target._fehuCast});
        return;
   }

   if (extra.FehuShoot) {
		$gamePlayer.drill_EASA_setEnabled( true );
		let ImgIndex = $gameParty.lastItem().iconIndex; 
		QJ.MPMZ.Shoot({
			groupName:['runes','Fehu'],
			img:['I',ImgIndex],
			position:[['P'],['P']],
			initialRotation:['S', QJ.MPMZ.tl.ex_lineThrowDeg(this)],
			moveType:['S','0|9~120/0~999|0'],
			scale: 0.5,
			imgRotation:['R',16,true],
			existData:[	
				{t:['Time',120]},
				{t:['R',[255]]},
				{t:['G',['"enemy"','"object"']], a:['F',QJ.MPMZ.tl.ex_runes_Fehu,[{intoGolden:true}]], d:[1,30,2]}
			],
			collisionBox:['C',32],
		});	
	    return;
   }

   let ImgIndex = $gameParty.lastItem().iconIndex;
   const time = Utils.isMobileDevice() ? 45 : 15;
   const scale = 0.5;
   QJ.MPMZ.tl.ex_lineThrowRegister(QJ.MPMZ.Shoot({
        // 直线投掷指示线：最远约 536 像素；判定半径 16；打 enemy/object；区域255 撞墙
        lineThrow: { origin: 'P', range: 536, radius: 16, groups: ['"enemy"', '"object"'], region: [255], ready: time },
        img:['I',ImgIndex],
		position:[['P'],['P']],
        initialRotation:['S',0],
		imgRotation:['F'],
        moveType:['B',-1,0,-30,0,-30,0,-30,0,-30],
        collisionBox:['C', Utils.isMobileDevice() ? 16 : 8],
        scale:scale,
        existData:[
			{t:['Time',1200]},
			{t:['S','QJ.MPMZ.tl.ex_lineThrowTrigger.call(this)',true], a:['F',QJ.MPMZ.tl.ex_runes_Fehu,[{FehuShoot:true}]]},
        ],
		trailEffect:[],
    }));
	
};

// 死亡页可能先于计时弹幕更新。两边使用同一判定，金身到期后仍认击杀标记。
QJ.MPMZ.tl.ex_checkFehuKill = function(eid, outcome) {
    const target = $gameMap.event(eid);
    if (target?._fehuCurrencyOnly) return true;
    if (!target?._oldGroup) return false;
    // NPC 没有 HP，为 0 不代表被打死
    if (target._oldGroup.includes('"NPC"')) return false;

    const mapId = $gameMap.mapId();
    const deathKey = [mapId, eid, 'D'];
    const deathSwitch = $gameSelfSwitches.value(deathKey);
    if (!deathSwitch && $gameSelfVariables.value([mapId, eid, 'HP']) > 0) return false;

    const event = target.event();
    // HP 先归零时也交给符合条件的 D 页。其他开关和变量仍按原页条件检查。
    const nativeDeath = event.pages.some(page => {
        const c = page.conditions;
        return c.selfSwitchValid && c.selfSwitchCh === 'D' &&
            target.meetsConditions({...page, conditions:{...c, selfSwitchValid:false}});
    });
    if (nativeDeath && !deathSwitch) $gameSelfSwitches.setValue(deathKey, true);
    // 可复活的死亡页自己决定是转阶段还是最终击杀；落水/坠落由公共事件 205 接管。
    if (nativeDeath && !outcome && event.note.includes('<FehuDeathDecision>') &&
        !$gameSelfSwitches.value([mapId, eid, 'F'])) return true;

    QJ.MPMZ.tl.ex_endFehuForm(eid, target._fehuOldEnemyId);
    if (outcome === 'revive') {
        QJ.MPMZ.tl.ex_goldFxRelease(eid);
        $gameMap.eraseFilter("adjustment" + eid);
        return true;
    }
    target._fehuCurrencyOnly = true;
    QJ.MPMZ.tl.ex_goldFxBreak(eid);
    // 树上采集物共用模板 1/86；在死亡页移除实例前记下这一颗是否是苹果。
    const treeFruit = (target._sourceMapId ?? mapId) === 1 && (target._sourceeventId ?? eid) === 86;
    const goldApple = treeFruit &&
        (target._dropItemId || $gameSelfVariables.value([mapId, eid, 'dropsId'])) === 101 &&
        (target._dropItemType ?? 0) === 0;
    $gameMap.steupCEQJ(278, eid, {intoCurrency:true, nativeDeath, goldApple,
        fehuMhp:$gameSelfVariables.value([mapId, eid, 'MHP']),
        fehuPos:{posX:target.centerRealX(), posY:target.centerRealY()}});
    return true;
};

QJ.MPMZ.tl.ex_endFehuForm = function(eid, oldEnemyId) {
    const target = $gameMap.event(eid);
    if (!target?._oldGroup) return;
    if (target._oldGroup.includes('"NPC"')) target._trigger = target.page()?.trigger ?? null;
    const key = [$gameMap.mapId(), eid, 'enemyId'];
    if (oldEnemyId != null && $gameSelfVariables.value(key) === 176) {
        $gameSelfVariables.setValue(key, oldEnemyId);
    }
    // 已换页时保留新页的受体组。
    if (target._fehuPage == null || target._fehuPage === target._pageIndex) {
        target._groupListQJ = target._oldGroup;
        $gameMap.refreshUpdateBoxDataQJ();
    }
    target._oldGroup = undefined;
    target._fehuOldEnemyId = undefined;
    $gameSelfSwitches.setValue([$gameMap.mapId(), eid, 'G'], false);
};

// PixelFX 点金外观(Shiroin_PixelFxWorkerMZ):挂在敌人行走图上,按点中那一刻的帧从胸口铺满金色(15 帧),
// 保持期间扫光、闪点;金像撑到计时弹幕组 FehuGold<事件ID> 消失,到时金箔剥落,被打死则裂开碎成金块。
// 黄金体期间 _IsDisabledCounter 让事件 update 被跳过,行走图停在同一帧,正好对得上金像。
QJ.MPMZ.tl.ex_goldFxId = eid => `Fehu#${eid}`;
QJ.MPMZ.tl.ex_goldFxGroup = eid => `FehuGold${eid}`;
QJ.MPMZ.tl.ex_goldFxStart = function(eid) {
	if (!globalThis.ShiroinPixelFX || !(SceneManager._scene instanceof Scene_Map)) return false;
	try {
		ShiroinPixelFX.play(QJ.MPMZ.tl.ex_goldFxId(eid), 'midas', {eventId: eid, onCharacter: true, hold: true, holdWhile: QJ.MPMZ.tl.ex_goldFxGroup(eid)});
		return true;
	} catch (e) {
		console.warn('[ex_runes_Fehu] PixelFX', e);
		return false;
	}
};
// 剥落段:放出后约 13 帧金箔从头到脚剥完
QJ.MPMZ.tl.ex_goldFxPeel = 12;
// 计时弹幕的 moveF:提前放出剥落演出,计时弹幕本身照常走到时间结束
QJ.MPMZ.tl.ex_goldFxRelease = function(eid) {
	globalThis.ShiroinPixelFX?.release(QJ.MPMZ.tl.ex_goldFxId(eid));
};
// 金像被打死:裂纹从胸口散开,第 4 帧(与公共事件 278 的碎裂音效同时)炸成带着金像像素的碎块,
// 落在脚边弹跳、化成金粉。PixelFX 从这一段起隐藏行走图本体,直到事件被删除都不再显示
QJ.MPMZ.tl.ex_goldFxBreak = function(eid) {
	globalThis.ShiroinPixelFX?.release(QJ.MPMZ.tl.ex_goldFxId(eid), 'break');
};

//卢恩之石:Kenaz
QJ.MPMZ.tl.ex_runes_Kenaz = function(extra={}) {
   
   if (extra.KenazShoot) {
		$gamePlayer.drill_EASA_setEnabled( true );
		let ImgIndex = $gameParty.lastItem().iconIndex; 
		QJ.MPMZ.Shoot({
			groupName:['runes','Ehwaz'],
			img:['I',ImgIndex],
			position:[['P'],['P']],
			initialRotation:['S', QJ.MPMZ.tl.ex_lineThrowDeg(this)],
			moveType:['S','0|9~120/0~999|0'],
			scale: 0.5,
			imgRotation:['R',16,true],
			existData:[	
			{t:['Time',120]},
			{t:['R',[255]]},
			{t:['G',['"enemy"','"object"']],a:['S','QJ.MPMZ.tl.ex_turnIntoBomb.call(this,target)'], d:[1,30,2]}
			],
			collisionBox:['C',32],
		});	
	    return;
   }

   let ImgIndex = $gameParty.lastItem().iconIndex; 
   const time = Utils.isMobileDevice() ? 45 : 15;
   const scale = 0.5;
   QJ.MPMZ.tl.ex_lineThrowRegister(QJ.MPMZ.Shoot({
        // 直线投掷指示线：最远约 536 像素；判定半径 16；打 enemy/object；区域255 撞墙
        lineThrow: { origin: 'P', range: 536, radius: 16, groups: ['"enemy"', '"object"'], region: [255], ready: time },
        img:['I',ImgIndex],
		position:[['P'],['P']],
        initialRotation:['S',0],
		imgRotation:['F'],
        moveType:['B',-1,0,-30,0,-30,0,-30,0,-30],
        collisionBox:['C', Utils.isMobileDevice() ? 16 : 8],
        scale,
        existData:[
			{t:['Time',1200]},
			{t:['S','QJ.MPMZ.tl.ex_lineThrowTrigger.call(this)',true], a:['F',QJ.MPMZ.tl.ex_runes_Kenaz,[{KenazShoot:true}]]},
        ],
		trailEffect:[],
    }));
	
};

// 变成炸弹
QJ.MPMZ.tl.ex_turnIntoBomb = function(target) {
	
	  if (target instanceof Game_Event) {
		  let eid = target._eventId;
		  let id = "adjustment" + eid;
		  let filterTarget = 4000 + eid;
		  $gameMap.createFilter(id, "adjustment", filterTarget);
		  $gameMap.setFilter( id ,[1,1,1,1,1,1,1,1]);
		  $gameMap.moveFilter(id, [1,1,1,2,0.6,0,0,1], 180);
		  let scale = 1;
		  if (target._boxBodyQJ) {
			  if (target._boxBodyQJ.type === 1) {
				 scale = (target._boxBodyQJ.w + target._boxBodyQJ.h) / 64; 
			  } else {
				 scale = target._boxBodyQJ.r / 20; 
			  }
		  }
		  let code = "QJ.MPMZ.tl.ex_JackBomb(" + eid + ",1,"+ scale +")";

		  let se = { name: "爆弾の燃焼", volume: 70, pitch: 100, pan: 0 };
		  AudioManager.playSe(se);
          
		  let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
		  let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ()-12 : $gameMap.displayY()`;
		  QJ.MPMZ.Shoot({
   		      //img: ["I",1093], 
			  moveType: ['D', true],
   		      scale:0.4, 
			  anchor:[0.5,1], 
			  initialRotation: ['S', 0],
    	      position: [['S',posX], ['S',posY]], 
			  imgRotation: ['F'],
   		      groupName: ['turnIntoBomb'], 
			  collisionBox: ['C', 6],
			  //timeline:['S',0,12,[-1,1,6]],
   		      existData: [
      		      //{ t:['G',['"enemy"','"object"']], a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[1]], c:['S','this.time > 180'] }
				  { t:['Time',180] }
   		      ],
			  deadJS:[
                  `let id = "adjustment" + ${eid};$gameMap.eraseFilter(id);
				  AudioManager.playSe({ name: "Explosion2", volume: 85, pitch: 100, pan: 0 });
				  ${code}`			  
			  ]
		  });
	 }	
};

//卢恩之石:Ehwaz
QJ.MPMZ.tl.ex_runes_Ehwaz = function(extra={},args) {

   if (extra.EhwazShoot) {
		$gamePlayer.drill_EASA_setEnabled( true );
		let ImgIndex = $gameParty.lastItem().iconIndex; 
		QJ.MPMZ.Shoot({
			groupName:['runes','Ehwaz'],
			img:['I',ImgIndex],
			position:[['P'],['P']],
			initialRotation:['S', QJ.MPMZ.tl.ex_lineThrowDeg(this)],
			moveType:['S','0|9~120/0~999|0'],
			scale: 0.5,
			imgRotation:['R',16,true],
			existData:[	
				{t:['Time',120]},
				{t:['NP']},
				//{t:['G',['"enemy"','"NPC"']],a:['S','QJ.MPMZ.tl.ex_runes_EhwazSwap.call(this,target)']}
				{t:['G',['"enemy"','"NPC"']],a:['F',QJ.MPMZ.tl.ex_runes_Ehwaz, [{EhwazSwap:true}]]}
			],
			collisionBox:['C',32],
		});	   
	   return;
   }	

   if (extra.EhwazSwap) {
		let AX = args.target.centerRealX(); 
		let AY = args.target.centerRealY();
		let BX = $gamePlayer.centerRealX(); 
		let BY = $gamePlayer.centerRealY();

		let se = { name: "Darkness3", volume: 90, pitch: 100, pan: 0 };
		AudioManager.playSe(se);

		let EID = args.target._eventId;
		let Event = "event:" + EID;
		let Ename = "monster_sp-" + EID;
		$gameScreen._particle.particleSet(0,Ename,Event,"monster_sp");
		$gameScreen._particle.particleSet(0,"monster_sp-P","player","monster_sp");
		$gamePlayer.locate(AX, AY);
		args.target.locate(BX, BY);
	    return;
   }

   let ImgIndex = $gameParty.lastItem().iconIndex; 
   const time = Utils.isMobileDevice() ? 45 : 15;
   const scale = 0.5;
   QJ.MPMZ.tl.ex_lineThrowRegister(QJ.MPMZ.Shoot({
        // 直线投掷指示线：最远约 536 像素；判定半径 16；打 enemy/NPC；撞到不可通行格就停
        lineThrow: { origin: 'P', range: 536, radius: 16, groups: ['"enemy"', '"NPC"'], np: true, ready: time },
        img:['I',ImgIndex],
		position:[['P'],['P']],
        initialRotation:['S',0],
		imgRotation:['F'],
        moveType:['B',-1,0,-30,0,-30,0,-30,0,-30],
        collisionBox:['C', Utils.isMobileDevice() ? 16 : 8],
        scale:scale,
        existData:[
        {t:['Time',1200]},
		{t:['S','QJ.MPMZ.tl.ex_lineThrowTrigger.call(this)',true], a:['F',QJ.MPMZ.tl.ex_runes_Ehwaz,[{EhwazShoot:true}]]},
        ],
		trailEffect:[],
    }));
	
};

//爆炸物
QJ.MPMZ.tl.ex_explosiveBullet = function(eid) {
    
    let position = [['P'],['P']];
	if (eid) {
		let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootXQJ() : $gameMap.displayX()`;
		let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenShootYQJ() - 24 : $gameMap.displayY()`;	
		position = [['S',posX],['S',posY]];
	}

    QJ.MPMZ.Shoot({
		groupName: ['JackBomb'],
        img:'MGC_W2_Explosion_V4_Lv1[5,10,2]',
        position:position,
		scale:[1,1],
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:1,
		hue:0,
        moveType:['S',0],
        blendMode:1,
        existData:[	
		   {t:['Time',98]},
        ],       
		moveF:[[16,999,QJ.MPMZ.tl.ex_JackBombExplode,[0,200,1]]],
    });
}	

// 杰克爆弹爆炸的元素分组：普通型算火(fire：点燃篝火/火把、引爆毒雾、烧掉诱饵)，冰霜型算冰(ice)，剧毒型不带元素。
// 冰霜型只做 ice 标记、不写 iceCold：会熄灭篝火/火把，但不冻水面、不和火焰对冲(这两种反应都要 iceCold > 0)。
QJ.MPMZ.tl.ex_JackBombElementGroups = function(type) {
	return ({1: ['fire'], 2: ['ice']})[type || 1] || [];
};

//杰克爆弹演出
QJ.MPMZ.tl.ex_JackBombEffect = function(xx,yy,type,boomScale = 1) {
	
	let eveX = Math.floor((xx / 48) + $gameMap.displayX()); 
    let eveY = Math.floor((yy / 48) + $gameMap.displayY()); 
	
	let HUE = 0;
	let damage = 200;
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
    }
	let animation = QJ.MPMZ.Shoot({
        img:'MGC_W2_Explosion_V4_Lv1[5,10,2]',
        position:[['S',xx],['S',yy]],
		scale:boomScale,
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
    });
		
    let effect = QJ.MPMZ.Shoot({
		groupName: ['JackBomb', ...QJ.MPMZ.tl.ex_JackBombElementGroups(type)],
        position:[['S',xx],['S',yy]],
		scale:boomScale,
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
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[type]],p:[-1,false,true],c:['S','this.time > 12 && this.time < 24']},
			{t:['R',[8,248]],a:['F',QJ.MPMZ.tl.bombInWaterEffect],p:[-1,false,true],cb:['C',1],c:['S','this.time > 12 && this.time < 24']},
        ],       
    });
};

// 水花：kind 是 'plunge'（东西跌入水里）或 'emerge'（东西从水里探出来）；lava 是落进熔浆，换成稠重的 lava-plunge，配色固定取自熔浆图块，z 要高过熔浆上 z=5 的 magma_r 粒子。颜色取自这片水，画面播完自己移除，没有判定。
// position 是 QJ 的写法。scale 画面大小；extra 合并进子弹参数，比如 moveF；lava 为真时是熔浆，用熔浆贴图。起不来时退回旧贴图。
QJ.MPMZ.tl.ex_waterSplash = function(kind, position, {scale = 1, extra = {}, lava = false} = {}) {
    const pixelFx = globalThis.ShiroinPixelFX, where = () => position.map(axis => axis.slice());
    if (pixelFx?.shoot) {
        try {
            // 子弹坐标在角色身体中间，水面在脚下
            const bullet = pixelFx.shoot(lava ? 'lava-plunge' : `water-${kind}`, {seed: kind === 'plunge' ? 6 : 3, scale: 1, y: 14, stream: true, removeOnEnd: true, flip: Math.randomInt(2) === 0}, {
                position: where(), initialRotation: ['S', 0], imgRotation: ['S', 0], moveType: ['S', 0],
                anchor: [0.5, 0.5], collisionBox: ['C', 1], groupName: [], existData: [], scale, ...(lava ? {z: 6} : {}), ...extra
            });
            if (bullet) {
                // 落点要等子弹算出来，第一帧画之前换上配色
                const palette = lava ? null : QJ.MPMZ.tl.ex_waterPaletteAt(Math.floor(bullet.x / 48), Math.floor(bullet.y / 48));
                if (palette) pixelFx.set(bullet, {palette});
                return bullet;
            }
        } catch (error) {
            console.warn('[水花] Water splash 启动失败', error);
        }
    }
    return QJ.MPMZ.Shoot({
        img: `60FPS_ASWater_04_Geyser${lava ? '_alt' : ''}[5,6,1]`,
        position: where(), initialRotation: ['S', 0], scale: [0.8, 0.8], imgRotation: ['F'], anchor: [0.5, 0.65],
        collisionBox: ['C', 1], opacity: lava ? 1 : 0.8, moveType: ['S', 0], blendMode: lava ? 0 : 3, existData: [{t: ['Time', 29]}], ...extra
    });
};

// 炸鱼出战利品的水柱：PixelFX Water geyser，颜色取自这片水。逻辑放在子弹的 moveF 里，画面播完子弹自己移除。
// 起不来时返回 null，调用方退回旧贴图。
QJ.MPMZ.tl.ex_bombWaterGeyser = function(tileX, tileY, params) {
    const pixelFx = globalThis.ShiroinPixelFX;
    if (!pixelFx?.shoot) return null;
    try {
        const palette = QJ.MPMZ.tl.ex_waterPaletteAt(Math.floor(tileX), Math.floor(tileY));
        return pixelFx.shoot('water-geyser', {seed: 4, scale: 1, stream: true, removeOnEnd: true, flip: Math.randomInt(2) === 0, ...(palette ? {palette} : {})}, {...params, existData: []});
    } catch (error) {
        console.warn('[炸鱼] Water geyser 启动失败', error);
        return null;
    }
};
// 水面上的东西被炸时的水柱，和炸鱼出货同一个：第 16 帧到顶，事件在这一帧调用掉落
QJ.MPMZ.tl.ex_eventWaterGeyser = function(target) {
    const spout = () => ({
        position: [['S', target.screenBoxXShowQJ()], ['S', target.screenBoxYShowQJ()]],
        initialRotation: ['S', 0], imgRotation: ['F'], collisionBox: ['C', 1], moveType: ['S', 0]
    });
    if (QJ.MPMZ.tl.ex_bombWaterGeyser(target.x, target.y, {...spout(), scale: 1, anchor: [0.5, 0.65]})) return;
    QJ.MPMZ.Shoot({...spout(), img: 'Water_Spell_1[13,4]', anchor: [0.5, 0.85], blendMode: 1, existData: [{t: ['Time', 51]}]});
};

// 炸弹在水中的效果/炸鱼
QJ.MPMZ.tl.bombInWaterEffect = function(xx,yy) {

    if (!xx || !yy) {
	    xx = this.x / 48; 
        yy = this.y / 48; 		
	}
	const mapId = $gameMap.mapId();
	let chance = 500 + Math.randomInt(2000);
    let luk = $gameParty.leader().luk;
        luk = Math.max(0, Math.min(999, luk));
        chance = chance + (luk / 999) * 9000;
    // 阴天气概率增加
	if ($gameVariables.value(60) == 1) chance += 1000 + Math.randomInt(1000);		
	// 下雨天气概率增加
	if (hasRainParticle()) chance += 3000 + Math.randomInt(2000);
	//  诱饵效果
	let bait = QJ.MPMZ.rangeAtk([['S', this.inheritX()],['S', this.inheritY()]],['B','bait'],[],['C',20]).length;
	if (bait > 0) {
		chance += 3000 + bait * 2000;
	}
	
	if (Math.randomInt(10000) > chance) return;
	let maxFishing = $gameSelfVariables.value([mapId, 1, 'maxFishing']);
	if (maxFishing <= 0) return;
	// 避开初始化标记的1
	if (maxFishing <= 2) {
		maxFishing = 0;
	} else {
		maxFishing -= 1;
	}
	$gameSelfVariables.setValue([mapId, 1, 'maxFishing'], maxFishing);
    let value = $gameSelfVariables.value([1, 1, 'bombFishing']);
	    value += 1;
	$gameSelfVariables.setValue([1, 1, 'bombFishing'], value);	
	QJ.MPMZ.tl.recordKarma('bombFishing');
	if (value >= 10) {
		// 解锁炸鱼成就
		chahuiUtil.unlockSpecificAchievement?.("WhoNeedsAFishingRod");
	}
	// 炸出敌人	
	let enemyChance = 0.2;	
	// 诱饵效果会提升敌人出现概率
	//enemyChance = enemyChance + (Math.max(0, chance) / 18000 * 0.9);
	enemyChance += bait * 0.2;
	
	if(enemyChance > Math.random()) {
    let posX = this.inheritX();
    let posY = this.inheritY();
    QJ.MPMZ.tl.ex_waterSplash('emerge', [['S',posX],['S',posY]]);
	 AudioManager.playSe({ name: "Water1", volume: 70, pitch: 100, pan: 0 });
	 
function weightedPickEid(list) {
  if (!list || !list.length) return null;

  // 过滤非法/非正权重，并把权重转成数值
  var pool = [];
  for (var i = 0; i < list.length; i++) {
    var w = Number(list[i].weight);
    if (isFinite(w) && w > 0) pool.push({ eid: list[i].eid, weight: w });
  }
  if (!pool.length) return null;

  // 求总权重并在 [0, total) 上采样
  var total = 0;
  for (var j = 0; j < pool.length; j++) total += pool[j].weight;

  var r = Math.random() * total;
  for (var k = 0; k < pool.length; k++) {
    if (r < pool[k].weight) return pool[k].eid;
    r -= pool[k].weight;
  }
  // 理论到不了这里，容错返回最后一个
  return pool[pool.length - 1].eid;
}	 
	 
     let enemyList = [
            {eid: 26, weight: 40},
            {eid: 73, weight: 50},
            {eid: 42, weight: 10}
        ];
     if (mapId === 48) {
		 // 支配者的触手
		 const tentacles  = $gameMap.drill_COET_getEventsByTag_direct("支配者的触手");
		 const summoningProgress = $gameSelfVariables.value([1, 39, 'summoningProgress']);
		 const currentDay = $gameSystem.day();
		 const BOSSAlive  = currentDay >= QJ.MPMZ.tl.getBossRespawnDay(40);
         if (tentacles.length < 4 && summoningProgress < 4 && BOSSAlive) {
             enemyList.push({eid: 39, weight: 150});
		 }	
	 }
	 // 渔力超过上限值后开始出现新的敌人分布
	 if (chance > 10000) {
		 if ($gameSelfVariables.value([mapId, 1, 'waterArea']) > 20) { 
		     let value = 5;
			 value +=  Math.round((chance - 10000) / 100);
			 let reSpawn = $gameSelfVariables.value([1, 28, 'reSpawn']);
			 if ($gameSystem.day() >= reSpawn) { 
		         enemyList.push({eid: 28, weight: value});
			 }
		}
	 }
     let enemy = weightedPickEid(enemyList);
	 let eid = $gameMap.spawnEventQJ(1,enemy,xx,yy,false,{_opacity:0});
	 let e   = $gameMap.event(eid);
	 if (!e || [39,73].includes(enemy)) return;
     let condition = DrillUp.g_COFA_condition_list[10];
     let c_area = $gameMap.drill_COFA_getShapePointsWithCondition(Math.floor(xx), Math.floor(yy), "圆形区域", 5, condition);	 
        if (c_area.length > 0) {
                let p = c_area[Math.floor(Math.random() * c_area.length)];
                let xPlus = p.x - xx;
                let yPlus = p.y - yy;
                e.jump(xPlus, yPlus);
        } else {
                e.jump(0, 0);
        }	 
	 AudioManager.playSe({ name: "Jump2", volume: 80, pitch: 80 + Math.randomInt(40), pan: 0 });		
		return;
	}	
	
	// 炸鱼出货演出
    let posX = this.inheritX();
    let posY = this.inheritY();	
    // 掉落物在第 16 帧出来，正好是水柱冲到顶的时候
    const spout = () => ({
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
		scale:1,
        imgRotation:['F'],
		anchor:[0.5,0.65],
        collisionBox:['C',1],
        moveType:['S',0],
		moveF: [
		   [16,999,dingk.Loot.specifiedLocationGenerateDrops,[110,Math.floor(xx),Math.floor(yy)]]
		]
    });
    if (!QJ.MPMZ.tl.ex_bombWaterGeyser(xx, yy, spout())) {
        QJ.MPMZ.Shoot({...spout(), img:"Water_Spell_1[13,4]", opacity:1, blendMode:1, existData:[{t:['Time',51]}]});
    }

};

//=============================================================================
// 通用爆弹模板(1 号图 34 号事件)
//   QJ.MPMZ.tl.ex_spawnBomb(x, y, {kind, mode}) 生成,返回事件编号。
//   kind 炸弹种类(BOMB_KINDS):行走图、爆炸动作、ex_JackBomb 类型、爆炸前等待
//   mode 出场方式(BOMB_MODES):
//     pick   玩家投掷:生成即举起,举起后 300 帧倒计时,落地或倒计时结束时爆炸(第 2、3 页)
//     bounce 弹跳出场(兔子洞):起跳由调用方负责,弹 3 下,120 帧后爆炸
//     pop    扭蛋机弹出:跳到附近随机落点,弹 2 下,60 帧后转入准备中,再 30 帧爆炸
//   直接 spawnEventQJ(1, 34, ...) 生成时按杰克爆弹 + pick 处理。
//=============================================================================
QJ.MPMZ.tl.BOMB_TEMPLATE_ID = 34;
QJ.MPMZ.tl.BOMB_KINDS = {
    // image 行走图(Drill 按行走图名绑定动画序列) / ready 爆炸前的"准备中"状态元(没有就用序列默认) /
    // act 爆炸动作元 / fuse 播爆炸动作到出伤害的帧数 / liftDelay 举起后多久开始倒计时 / tint 主动换色(配色表 seq:N)
    jack:   { image: '$JackBomb2',  type: 1, ready: '杰克爆弹准备中', act: '杰克爆弹爆炸', fuse: 40, liftDelay: 10 },
    ice:    { image: '$iceBomb',    type: 2, ready: null,            act: '冰霜爆弹爆炸', fuse: 70, liftDelay: 20 },
    poison: { image: '$poisonBomb', type: 3, ready: null,            act: '毒性炸弹爆炸', fuse: 40, liftDelay: 20, tint: true },
};
QJ.MPMZ.tl.BOMB_MODES = {
    pick:   {},
    bounce: { jump: { height: 72, time: 60, level: 3 } },
    pop:    { jump: { height: 90, time: 60, level: 2 } },
};

QJ.MPMZ.tl.ex_bombKind = function(ev) {
    return QJ.MPMZ.tl.BOMB_KINDS[ev && ev._bombKind] || QJ.MPMZ.tl.BOMB_KINDS.jack;
};

QJ.MPMZ.tl.ex_spawnBomb = function(x, y, opts = {}) {
    const kindKey = opts.kind || 'jack', modeKey = opts.mode || 'pick';
    const kind = QJ.MPMZ.tl.BOMB_KINDS[kindKey], mode = QJ.MPMZ.tl.BOMB_MODES[modeKey];
    if (!kind || !mode) return null;
    const eid = $gameMap.spawnEventQJ(1, QJ.MPMZ.tl.BOMB_TEMPLATE_ID, x, y, false, { _bombKind: kindKey, _bombMode: modeKey, _opacity: 0 });
    const ev = eid != null ? $gameMap.event(eid) : null;
    if (!ev) return null;
    // 生成事件的事件页数据是本实例独占的副本:直接换成这种炸弹的行走图,以后切页也不会变回模板图
    for (const page of ev.event().pages) {
        if (page.image.characterName) page.image.characterName = kind.image;
    }
    if (ev._characterName !== kind.image) ev.setImage(kind.image, ev._characterIndex);
    if (kind.tint) QJ.MPMZ.tl.ex_enemyEliteTintApply(ev);
    // 跳跃参数要在起跳前设好(兔子洞生成后马上起跳),效果同事件注释 =>跳跃设置
    if (mode.jump) {
        Object.assign(ev._drill_JSp, { enabled: true, height: mode.jump.height, time: mode.jump.time, speed: -1,
                                       level: mode.jump.level, levelSound: 0 });
    }
    if (kind.ready && modeKey !== 'pop') ev.drill_EASe_setSimpleStateNode([kind.ready]);
    return eid;
};

// 转入准备中:显形并播"准备中"状态元(扭蛋机弹出的落地后、所有炸弹爆炸页开头)
QJ.MPMZ.tl.ex_bombReady = function(ev) {
    if (!ev) return;
    ev._opacity = 255;
    const ready = QJ.MPMZ.tl.ex_bombKind(ev).ready;
    if (ready) ev.drill_EASe_setSimpleStateNode([ready]);
};

// 扭蛋机弹出:跳到扭蛋机周围的自定义区域(7 号,条件 13),没有可用点时随机跳 ±4 格
QJ.MPMZ.tl.ex_bombPopJump = function(ev) {
    if (!ev) return;
    const condition = DrillUp.g_COFA_condition_list[13];
    const area = $gameMap.drill_COFA_getCustomPointsByIdWithCondition(ev._eventId, 7, condition);
    let dx = Math.randomInt(9) - 4, dy = Math.randomInt(9) - 4;
    if (area.length > 0) {
        const p = area[Math.floor(Math.random() * area.length)];
        dx = p.x - ev.x; dy = p.y - ev.y;
    }
    ev.jump(dx, dy);
    ev._opacity = 255;
};

// 爆炸页:播这种炸弹的爆炸动作,并让事件等到出伤害的时刻(this = 事件解释器)
QJ.MPMZ.tl.ex_bombExplodeAct = function() {
    const ev = $gameMap.event(this._eventId);
    if (!ev) return;
    const kind = QJ.MPMZ.tl.ex_bombKind(ev);
    ev.drill_EASe_setAct(kind.act);
    this.wait(kind.fuse);
};

//杰克爆弹演出
QJ.MPMZ.tl.ex_JackBomb = function(user, type = 1, scale) {

    let posX = 0;
    let posY = 0;
    let bombScale = 1;	
	let HUE = 0;
	let damage = 200;
	let isBullet = this && this instanceof Game_QJBulletMZ;
	
	if (isBullet) {
		posX      = this.inheritX(); 
		posY      = this.inheritY(); 
		bombScale = this.scaleX;
		type      = this.data.bombType;
	} else {
	if (!$gameMap.event(user)) return;

    posX = `$gameMap.event(${user}) ? $gameMap.event(${user}).screenShootXQJ() : $gameMap.displayX()`;
    posY = `$gameMap.event(${user}) ? $gameMap.event(${user}).screenShootYQJ() : $gameMap.displayY()`;	
	if (scale) {
		bombScale = scale;
	}
	if ($gameParty.leader().hasSkill(33)) {
		bombScale += $gameParty.leader().skillMasteryLevel(33) / 100;
	 }
	}

    switch(type) {
    case 1:
        HUE = 0;
		damage = 200; 
		AudioManager.playSe({ name: "Explosion2", volume: 80, pitch: 90+Math.randomInt(20), pan: 0 });
        break;
    case 2:
        HUE = 171;
		damage = 40;
        AudioManager.playSe({ name: "Ice6", volume: 80, pitch: 90+Math.randomInt(20), pan: 0 });		
        break;
    case 3:
        HUE = 244;
		damage = 40;
        AudioManager.playSe({ name: "Explosion1", volume: 80, pitch: 90+Math.randomInt(20), pan: 0 });		
        break;
     }
	
    let bombeffect = QJ.MPMZ.Shoot({
		groupName: ['JackBomb', ...QJ.MPMZ.tl.ex_JackBombElementGroups(type)],
        img:'MGC_W2_Explosion_V4_Lv1[5,10,2]',
        position:[['S',posX],['S',posY]],
		scale:bombScale,
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:1,
		hue:HUE,
		collisionBox:['C',60],
        moveType:['S',0],
        blendMode:1,
        existData:[	
			{t:['Time',98]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[type]],p:[-1,false,true],c:['S','this.time > 12 && this.time < 24']},
			{t:['G',['"enemy"','"object"','isExplodable']],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[type]],p:[-1,false,true],c:['S','this.time > 12 && this.time < 24']},
    	    {t:['B',['Destructible']],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[type]],p:[-1,false,true],c:['S','this.time > 12 && this.time < 24']},
			{t:['R',[8,248]],a:['F',QJ.MPMZ.tl.bombInWaterEffect],p:[-1,false,true],cb:['C',1],c:['S','this.time > 12 && this.time < 24']},
        ],       
    });
	
	if (type === 2) {
		// 冰霜杰克爆弹的冰地板
		bombeffect.addMoveData("F",[10,999,QJ.MPMZ.tl.ex_icePuddle,[{spawn:true,chance:0.12}]]);
	}	
	if (type === 3) {
		// 剧毒杰克爆弹的毒雾
		bombeffect.addMoveData("F",[40,999,QJ.MPMZ.tl.generatePoisonFog]);
	}
	// 纵火狂手套
	if (!isBullet && $gameParty.leader().hasSkill(33)) {		
		let chance = 10 + 8 * ($gameParty.leader().skillMasteryLevel(33)/30);
		if (chance > Math.randomInt(100)) {
        bombeffect.addMoveData("F",[24,999,QJ.MPMZ.tl.ex_bombFiendSoul,[null,null,true,true]]);
	  }
	}	
};

//杰克爆弹爆炸伤害判定
QJ.MPMZ.tl.ex_JackBombExplode = function (type, args) {
  if (!(this instanceof Game_QJBulletMZ)) return;
  if (!args) return;
  // 爆炸自身是独立伤害，玩家投掷或弹反触发也不继承玩家被动。
  this.data.nonPlayerDamage = true;

  const posX    = this.inheritX();
  const posY    = this.inheritY();
  const tarX    = args.target?.screenBoxXShowQJ() || 0;
  const tarY    = args.target?.screenBoxYShowQJ() || 0;
  const scaleXY = this.scaleX;
  // 基准伤害：缺省 233 × 缩放；生成爆炸时可在 data.explosionDamage 单独指定（杀虫剂毒雾按引爆的雾团数算）
  const power   = this.data.explosionDamage ?? 233 * scaleXY;

  // 炸弹魔抗性
  const resist = 1 * (0.5 ** $gameParty.leader().skillMasteryLevel(34));

  // 命中弹幕的场合
  if (args.bulletTarget && args.bulletTarget instanceof Game_QJBulletMZ) {
	  const damage = Math.floor(power * resist);
	  // 爆炸是固定伤害：无视防御、魔抗
	  QJ.MPMZ.tl.ex_toBulletAttack.call(this, damage, {noHitEffect:true, noDurLoss:true, ignoreDefense:true}, args);
	  return;
  }

  let angle = 0;
  const isPlayer = args.target instanceof Game_Player;
  const isEvent  = args.target instanceof Game_Event;

  // 爆炸打敌人：固定伤害（无视防御、魔抗，魔法紫字），knock 为真时再击退。普通、冰霜、猛毒炸弹共用，返回伤害结算的结果
  const blastEvent = (knock) => {
    const eventId = args.target._eventId;
    const damage  = Math.floor(power);
    const result = QJ.MPMZ.tl.ex_toEnemyAttack.call(
      this,
      damage,
      { noHitEffect: true, noDurLoss: true, magicAttack: true, ignoreDefense: true },
      args
    );
    if (knock) {
      angle = QJ.calculateAngleByTwoPointAngle(posX, posY, tarX, tarY);
      if (!Number.isFinite(angle)) angle = 0;
      QJ.MPMZ.tl.ex_jumpWithAngle(eventId, angle, 2);
    }
    return result;
  };

  // 普通炸弹的通用击退流程
  const knockback = () => {
    if (isPlayer) {
      angle = QJ.calculateAngleByTwoPointAngle(posX, posY, tarX, tarY);
      if (!Number.isFinite(angle)) angle = 0;
      const damage = Math.floor(power * resist);
      QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 2);
      QJ.MPMZ.tl.ex_jumpWithAngle(-1, angle, 2);
    } else if (isEvent) {
      blastEvent(true);
    }
  };

  switch (type || 1) {
    case 1: {
      // 普通炸弹（击退）
      knockback();
      break;
    }
    case 2: {
      // 冰霜炸弹
      if (isPlayer) {
        const damage = Math.floor(66 * scaleXY);
        QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 3, 9, 85); 
      } else if (isEvent) {
        // 打敌人和普通炸弹同样的固定伤害，不击退；没打死再按 85% 冻结
        const result = blastEvent(false);
        if (!result?.killed) QJ.MPMZ.tl.ex_checkAddedStatus(9, 8500, undefined, args);
      }
      break;
    }
    case 3: {
      // 猛毒炸弹
      if (isPlayer) {
        const damage = Math.floor(66 * scaleXY * resist);
        QJ.MPMZ.tl.ex_playerDamageCheck.call(this, damage, 3, 5, 100); // 必定中毒
      } else if (isEvent) {
        // 打敌人和普通炸弹同样的固定伤害，不击退；没打死再中毒
        const result = blastEvent(false);
        if (!result?.killed) QJ.MPMZ.tl.ex_enemyPoison.call(args.target, 5);
      }	  
      break;
    }
    default: {
      // 默认：普通炸弹（击退）
      knockback();
      break;
    }
  }
};


// 生成毒雾
QJ.MPMZ.tl.generatePoisonFog = function(extraData = {},args) {

    if (extraData && extraData.dustExplosion) {
	  const target = args && args.bulletTarget;
      if (target) {
		// 清除诱饵演出
		let name = "PoisonFog" + this.data.decoyIndex;
		$gameScreen._particle.reservePluginCommand(1,{},["clear",name],1);
		// 粉尘爆炸
		QJ.MPMZ.tl.ex_bombFiendSoul.call(this,null,null,{scaleFix:1.3,noFire:true}); // 反应爆炸不算火源
	  }
	  return;
	}
    const poisonChance = 6600;
    const poisonDamage = 2;
    // 毒炸弹的残留毒雾：沿用自身中毒数值，把碰到的陆地水迹逐步染成毒潭。
    if (extraData && extraData.puddleContact) {
        const puddle = args && args.bulletTarget;
        if (this.dead || !puddle || !(puddle.data.waterVolume > 0)) return;
        QJ.MPMZ.tl.ex_poisonPool.call(puddle, {
            contact: true, chance: poisonChance / 10000, bonusScale: 0, damage: poisonDamage
        });
        return;
    }
    let posX    = this.inheritX();
    let posY    = this.inheritY();
    let time    = 360;
	let index   = Math.randomInt(10000);
	let name    = "PoisonFog" + index;
	let range   = 80;
    QJ.MPMZ.Shoot({
        position:[['S',posX],['S',posY]],
		groupName: ['PoisonFog'],
        initialRotation:['S',0],
        moveType:['S',0],
		imgRotation:['F'],
		collisionBox:['C', range],
		scale:1,
		decoyIndex: index,
        existData:[
			{t:['Time',time]},
			{t:['G','"enemy"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack, [
            1,
            {
			  magicAttack:true,
              nonPlayerDamage:true,
              orbitingDamage:true,
              noHitEffect:true,
              noDurLoss:true,
              specifyAddedStatus:true,
              addedStatusType:5,
              addedStatusChance:poisonChance,
			  addedStatusDamage:poisonDamage
            }
          ]],p:[-1,false,true], c:['T',0,30,true]},
			{t:['B','fire'],a:['F',QJ.MPMZ.tl.generatePoisonFog,[{dustExplosion:true}]],cb:['C',Math.round(range/2.5)]},
            {t:['B','water'],a:['F',QJ.MPMZ.tl.generatePoisonFog,[{puddleContact:true}]],p:[-1,false,true],c:['T',0,9,true]}
        ],
    });
    // 毒雾动画演出
      let xx   = (this.x - 30) / 48;
      let yy   = (this.y - 12) / 48;
      $gameScreen._particle.particleSet(0, name, 'tilemap', 'aura_static_b', 'above', xx, yy);
	  $gameScreen._particle.particleUpdate([name,'scale',"0","3@0.5","0.1@1.5","0"]);
	  $gameScreen._particle.particleUpdate([name,'alpha',"1"]);
	  $gameScreen._particle.particleUpdate([name,'color',"#460276"]);
      $gameScreen._particle.reservePluginCommand(360,{},["clear",name],1);	  
};



//迟钝魔法，局部时停
QJ.MPMZ.tl.ex_SluggishFieldSpell = function() {

    if (!this) return;
	
	let posX = this.screenBoxXShowQJ();
    let posY = this.screenBoxYShowQJ();
    
	 var seNames = "Magic3";
     var randomPitch = 80;
     var se = { name: seNames, volume: 70, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	
	
    QJ.MPMZ.Shoot({
        img:'pipo-btleffect212_192[5,3,6]',
        scale:[2,1.5],
        position:[['S',posX],['S',posY]],
        initialRotation:0,
        moveType:['S',0],
        existData:[
            {t:['Time',80]}
        ],
        z:"MF_BG",
        opacity:0.66,
        blendMode:1,
        collisionBox:['C',1],
		moveF:[
		    [75,999,QJ.MPMZ.tl.ex_SluggishField]
		 ],
    });
}

QJ.MPMZ.tl.ex_SluggishField = function() {

	 var seNames = "Switch3";
     var randomPitch = 60;
     var se = { name: seNames, volume: 60, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);		

	
	let posX = this.inheritX();
    let posY = this.inheritY();
	let time = 360;
	let inCode = 'QJ.MPMZ.tl.ex_eventHalt(1,' + time + ',this.time,target)';
	let outCode = 'QJ.MPMZ.tl.ex_eventHalt(2,' + time + ',this.time,target)';
    QJ.MPMZ.Shoot({
        img:'pipo-btleffect212_192[5,2,8]',
		groupName: ["timeStopField"],
        scale:[2,1.5],
        position:[['S',posX],['S',posY]],
        initialRotation:0,
        moveType:['S',0],
        existData:[
            {t:['Time',time],d:[1,30,0]},
			{t:['G',['"enemy"','"object"']],a:[],p:[-1,false,true,QJ.MPMZ.tl.ex_eventHalt,QJ.MPMZ.tl.ex_eventRestart]},
            {t:['B',['Stoppable','enemyBullet','playerBullet']],p:[-1,false,true,QJ.MPMZ.tl.ex_20_inFunc,QJ.MPMZ.tl.ex_20_outFunc]}
        ],
        z:"MF_BG",
        opacity:0.66,
        blendMode:1,
        collisionBox:['C',60],
    });
}

//时停：事件停止
QJ.MPMZ.tl.ex_eventHalt = function(target) {
	
	let totalTime = this.data.existData[1].t[1];
    let leftover = totalTime - this.time;
  if (target instanceof Game_Event) {
	 let eid = 4000 + target._eventId;
	 let tag = "invert" + eid;
	 $gameMap.createFilter(tag, "invert", eid);
     $gameMap.setFilter(tag ,[1]);
	 target._IsDisabledCounter += leftover;
   }
}
//时停：事件恢复
QJ.MPMZ.tl.ex_eventRestart = function(target) {

   if (target instanceof Game_Event) {
	   let eventID = target._eventId;
	   let eid = 4000 + eventID;
	   let tag = "invert" + eid;
       $gameMap.eraseFilter(tag);
	 }	  
};	  


//进入领域子弹减速
QJ.MPMZ.tl.ex_20_inFunc = function(target) {

    if (target) {
        //if (!target.remMoveType) {
        //    target.remMoveType = target.data.moveType;//记录原moveType
       // }
       // target.changeAttribute("moveType",['S',0.05]);//改变敌人弹幕，让其降速
       // if (!target.remRotation) {
      //      target.remRotation = target.data.imgRotation;//记录原转速
		// if(target.data.imgRotation[0] === 'R'){
		//	target.changeAttribute("imgRotation",['R',1,false]);//改变敌人弹幕的转速，让其降速
		//	}
		if (!target.remHue) {
          target.remHue = target.data.hue;//记录原色相
        }
        target.changeAttribute("hue",180);//改变敌人弹幕的色相，使其变成冷色调
		target.data.paused = true;
        }		   
};
//离开领域子弹恢复
QJ.MPMZ.tl.ex_20_outFunc = function(target) {
    if (target) {
        //target.changeAttribute("moveType",target.remMoveType);//立场不和敌人弹幕碰撞时复原moveType
		//target.changeAttribute("imgRotation",target.remRotation);//复原转速
		target.data.paused = false;
		target.changeAttribute("hue",target.remHue);//复原色相
    }
};



//巨蜗吸尘器使用监听
QJ.MPMZ.tl.ex_giantSnailVacuumsListener = function() {

	if(!$gameParty.leader().equips()[0]) return;
	if($gameMap.getGroupBulletListQJ('attackMonitoring').length > 0) return;
	 
	QJ.MPMZ.Shoot({
		groupName: ['attackMonitoring'],
		position: [['P'], ['P']],
		initialRotation: ['S',0],
		moveType: ['B',-1],
		opacity:0,
		collisionBox:['C',1],
		existData: [
		],          
		moveJS: [
			[30,10,`if (TouchInput.drill_isLeftPressed() && !QJ.MPMZ.tl.ex_playerAntiClickDetection("normalAttack")) {
				        QJ.MPMZ.tl.ex_giantSnailVacuums()
					}`],
		],
	});	
};

//巨蜗吸尘器
QJ.MPMZ.tl.ex_giantSnailVacuums = function(extra = {}, args) {
	
	
	if (extra.vacuumPulling) {
	  const target = args && args.bulletTarget;
	  if (target && !target._ManekiNeko) {
		  const dx = this.x - target.x;
		  const dy = this.y - target.y;
		  const dist = Math.hypot(dx, dy);

		  const nearDist = 40;   // 近距离阈值：<=40 时吸力最强
		  const farDist  = 480;  // 远距离阈值：>=240 时吸力最弱

		  // t: 0(远) -> 1(近)
		  const t = Math.max(0, Math.min(1, (farDist - dist) / (farDist - nearDist)));
		  const speed = 1 + 3 * (t * t);

		  const inv = 1 / (dist || 1);
		  target.x += dx * inv * speed;
		  target.y += dy * inv * speed;
		  return;
	  }
	  
	  const EVENT = args && args.target;
	  if (EVENT) {
		  let fudou = $gameSelfVariables.value([$gameMap.mapId(), EVENT._eventId, 'fudou']);
		  if (fudou > 20) return;
		  let dis = $gamePlayer.calcDistance(EVENT._eventId);
		  EVENT.dotMoveToPlayer();
		  if (dis < 450)  EVENT.dotMoveToPlayer();
		  if (dis < 250)  EVENT.dotMoveToPlayer();
		  // 吸引猫车商品的情形
		  if (Math.random() > 0.95 && EVENT.drill_COET_hasTag("商品")) {
			  let Asaba = $gameMap.drill_COET_getEventsByTag_direct("猫耳浅羽");
			  if (Asaba.length > 0) {
				 let eventId = Asaba[0]._eventId;
				 setTimeout(() => {
				     $gameSelfSwitches.setValue([$gameMap.mapId(), eventId, 'B'], true);
				 }, 400);
			  }
	      }			  
	  }
		  return;
	}
	

	if($gameMap.getGroupBulletListQJ('giantSnailVacuums').length > 0) return;
    let weaponImage = "weapon/weapon61";
	$dataMap.disableDashing = true;
	$gameSystem.setBgsLine(9);
    AudioManager.playBgs({ name: "掃除機の電源を入れる", volume: 60, pitch: 100, pan: 0 });
	
	QJ.MPMZ.Shoot({
			groupName:['giantSnailVacuums'],
			img:weaponImage,
			scale:[1,1],
			position:[['P'],['P']],
			initialRotation:['M'],
			imgRotation:['F'],
			moveType:['D',-1,0,0,0,0,0,0,0,0],
			anchor:[0.5,1],
			imgRotation:['F'],
			blendMode:0,
			z:"W",
			collisionBox:['C',5],
			existData:[
				{t:['S','!TouchInput.drill_isLeftPressed()',true],a:['S',"$dataMap.disableDashing = false"]},   
			],
			moveF:[[4,4,QJ.MPMZ.tl.ex_checkStickAlignment]],
			deadJS:["$dataMap.disableDashing=false;AudioManager.stopBgsByLine(9);AudioManager.playSe({ name: '掃除機の電源を切る', volume: 60, pitch: 100, pan: 0 })"]
	});	

	QJ.MPMZ.Shoot({
			groupName:['giantSnailVacuums'],
			img:"giantSnailVacuumsEffect[6,3]",
			scale:[1,1],
			position:[['P'],['P']],
			initialRotation:['M'],
			imgRotation:['F'],
			moveType:['D',-1,0,0,0,0,0,0,0,0],
			anchor:[0.4,1.87],
			opacity:0.75,
			imgRotation:['F'],
			blendMode:0,
			z:"W",collisionBox:['C',5],
			existData:[
				{t:['S','!TouchInput.drill_isLeftPressed()',true]},   
			],
	});	
	
    QJ.MPMZ.Laser({
			imgPoint:'null1',
			img:"null1",
			groupName:['giantSnailVacuums'],
			rotation:['M'],
			positionStatic:false,
			rotationStatic:false,
			z:"W",
			judgeMode:['W',1],
			position:[['P'],['P']],
			judgeWidth:42,length:['S',420,0,[]],
			positionSpread:60,
			existData:[
				{t:['G',['"object"','drops','money','"enemy"','goods']],a:['F',QJ.MPMZ.tl.ex_giantSnailVacuums,[{vacuumPulling:true}]],p:[-1,true,true],c: ['T', 0, 1, true]},
				{t:['B',['itemDrops']],a:['F',QJ.MPMZ.tl.ex_giantSnailVacuums,[{vacuumPulling:true}]],p:[-1,true,true],c: ['T', 0, 1, true]},
				{t:['S','!TouchInput.drill_isLeftPressed()',true]},
			]        
     })
};

//吸尘器吸引效果
QJ.MPMZ.tl.ex_giantSnailVacuumsEffect = function(target) {
	
    let fudou = $gameSelfVariables.value([$gameMap.mapId(), target._eventId, 'fudou']);	
	if (!$gameMap.event(target._eventId) || fudou > 20) {
	  return;
	}
	
	if ($gamePlayer.calcDistance(target._eventId) > 450 ) {
	target.dotMoveToPlayer();
	} else if ( $gamePlayer.calcDistance(target._eventId) > 250 ) {
	target.dotMoveToPlayer();
	target.dotMoveToPlayer();	
	}  else if ( $gamePlayer.calcDistance(target._eventId) > 0 ) {
	target.dotMoveToPlayer();
	target.dotMoveToPlayer();
	target.dotMoveToPlayer();
	target.dotMoveToPlayer();		
	}
};

// 玩家环绕物初始化
QJ.MPMZ.tl.ex_orbitingBulletInitialization = function(bulletTypes) {
	
    const numBullets = bulletTypes.length;
    // 先消灭环绕物
    QJ.MPMZ.deleteProjectile("surrounds");
    if (numBullets <= 0) return;
	
    for (let i = 0; i < numBullets; i++) {
        let bulletType = bulletTypes[i];
        let bulletGetter = QJ.MPMZ.tl.bulletConfig[bulletType];
        if (!bulletGetter) {
            console.warn(`未找到 '${bulletType}' 的配置`);
            continue;
        }

        // 如果 bulletGetter 是函数，则调用它得到配置对象
        let cfg = (typeof bulletGetter === "function") ? bulletGetter() : bulletGetter;

        let initialRotationValue = (360 / numBullets) * i;
        let bulletName = bulletType + '_' + i;

        // 深拷贝, 以防多次弹幕对 cfg 存在改动
        let clonedExistData = QJ.makeDeepCopy(cfg.existData);
       
        var surrounds = QJ.MPMZ.Shoot({
            groupName: cfg.groupName.concat(bulletName),
            img: cfg.img,
            position: [['P'], ['P']],
            initialRotation: ['S', initialRotationValue],
            moveType: ['C', -1, cfg.moveEllipse || [64, 21], cfg.rotationSpeed || 3,3],
            scale: cfg.scale || 1.0,
            collisionBox: cfg.collisionBox || ['C', 4],
            existData: clonedExistData || [],
			trailEffect: cfg.trailEffect || [],
            z: 'E',
            moveJS: [
              [2, 2, "var angle = ((this.rotationMove % 360) + 360) % 360;if (angle >= 60 && angle <= 100) {this.changeAttribute('z','E');} else {this.changeAttribute('z','W')}"]
            ]
        });
		// 逆咒缚契约
		if ($gameParty.leader().hasSkill(71)) {	 
	       let index = surrounds.index;
		   QJ.MPMZ.tl.ex_chainSpellBinding(undefined, index);		
		}		
    }
};


//石像喷火
QJ.MPMZ.tl.ex_flameSpewingStatueTrap = function(initialize, args) {

   	this._coolDown = this._coolDown || 0;	
	if (this._coolDown > 0) {
	   this._coolDown -= 1;
	   if (this._coolDown == 0) {
		   this._actived = false;
		   this.changeAttribute("img","pressurePlate_off");
	   }
	}
    
    if ( initialize && initialize === "fire" ) {

        let target = args?.target;
        if (args.bulletTarget && args.bulletTarget instanceof Game_QJBulletMZ) target = $gamePlayer;
        // 只对事件和玩家生效
        if (!(target instanceof Game_Event) && !(target instanceof Game_Player)) return;
        // 飞行单位不触发陷阱
        if (target._Drill_ECE?.playing_type === "空中飘浮") return;

	   if (!this._actived) {
		    this._actived = true;
			this.changeAttribute("img","pressurePlate_on");
			AudioManager.playSe( { name: "Switch3", volume: 65, pitch: 80, pan: 0 } );
	   }

       // 已经在喷火就不再触发
	   //if ($gameMap.getGroupBulletListQJ('Trap').length > 0) return;
       
       QJ.MPMZ.tl.ex_dragonGirlFlamePresets();
       this._coolDown = 3;	   
	   let angle = 180;	
        QJ.MPMZ.Shoot({
            groupName: ['Flame','magic','Trap'],
            img: 'null1', opacity: 0,
            position:[['Map',52],['Map',63]],
            initialRotation: ['S',0],
            moveType:['S',0],
            existData: [
               {t:['Time',6]},
            ],       
            moveF: [
			  [1,1,QJ.MPMZ.tl.ex_flameSpewingStatueThrower,[angle]]
            ]
        });
	   if (this.time % 24 > 20) {	
		  AudioManager.playSe( { name: "Fire1", volume: 70, pitch: 100, pan: 0 } );
	   }
    }		
};

// 石像喷火：橙红色TRP火舌负责演出，透明QJ子弹负责伤害和元素反应。
QJ.MPMZ.tl.ex_flameSpewingStatueThrower = function(angle) {
    const flame = QJ.MPMZ.tl.ex_dragonGirlFlameBullet;
    const speed = `0|${10 + Math.randomInt(3)}~16/9~22/3~14/0~999|0`;
    // 每批两枚，在左右各5度内随机取样；补偿ArcRange不包含右端点的半个间隔。
    const bullets = QJ.MPMZ.Shooter_ArcRange(['S', angle + 2.5], {
        groupName: ['Flame', 'fire'],
        // 37号地图四块石板共用同一喷口。0表示无所属事件的环境火源，
        // 共用压制率但不与龙娘/鬼火的正数事件ID混用，也不豁免任何敌人。
        eid: 0,
        damage: 10,
        nonPlayerDamage: true,
        position: [['S', this.inheritX()], ['S', this.inheritY()]],
        img: 'null1', opacity: 0,
        moveType: ['S', 0],
        dragonFlameSpeed: speed,
        anchor: [0.5, 0.5],
        collisionBox: ['C', 32],
        z: 'E',
        existData: [
            // 52帧飞行后停止喷发，另留约30帧让粒子自然淡出。
            {t: ['Time', 84]},
            {t: ['P'], a: ['F', flame, [{hit: true}]], p: [-1, false, true],
                c: ['S', '!QJ.MPMZ.tl.ex_playerBulletPhasing()']},
            {t: ['G', ['"enemy"', '"object"']], a: ['F', flame, [{hitEvent: true}]], p: [-1, false, true]},
            {t: ['B', 'ice'], a: ['F', flame, [{clash: true}]], p: [-1, false, true],
                c: ['F', flame, [{clashReady: true}]]}
        ],
        moveF: [
            [1, 0, flame, [{particleSetup: true, alignDirection: true}]],
            [1, 0, flame, [{particleFade: true}]]
        ]
    }, -5, 5, 2, 5, 1, 1.15);
    flame.suppression(0, bullets.length * 10 * flame.heatPerDamage);
    return bullets;
};

// 创伤救援小组解锁条件；只返回判定结果，不记录解锁、不执行转生。
// 137号公共事件：QJ.MPMZ.tl.canUnlockTraumaRescueTeam()
// 确认死亡后、复活道具和救援小组之前，转生分支调用一次：
// QJ.MPMZ.tl.canUnlockTraumaRescueTeam({chahuiExpressDeath:true})
// 猫车分支每次调用都会重新抽签，调用方应保存本次结果。
// 判定成功时4号公共事件跳过复活道具和创伤救援小组，直接转生。
QJ.MPMZ.tl.canUnlockTraumaRescueTeam = function(extra = {}) {
    const actor = $gameParty.leader();
    const hasHairpin = $gameParty.hasItem($dataArmors[3], true);

    if (extra.chahuiExpressDeath) {
        const records = actor._defeatRecord || [];
        const cause = records[records.length - 1]?.type;
        const killedByTruck = Array.isArray(cause)
            ? cause.includes("chahuiExpressHitBox")
            : cause === "chahuiExpressHitBox";
        if (!killedByTruck) return false;
        return hasHairpin || Math.random() < 0.33;
    }

    if (!hasHairpin && !(actor._deadCount > 66)) return false;
    // 沿用主线BOSS名单，直接读取击杀记录，避开测试模式固定返回7的进度方法。
    return QJ.MPMZ.tl.keyBossData.some(boss =>
        boss.mainStory && $gameSelfVariables.value([1, boss.eventId, "KillCount"]) > 0
    );
};

//茶会地狱宅急便预处理/猫车商店
QJ.MPMZ.tl.ex_chahuiExpressPreprocess = function(extra = {}) {	

  let posX = $gamePlayer.screenBoxXShowQJ();  
  let posY = $gamePlayer.screenBoxYShowQJ();  
  
  if (extra.WarningText) {
      let tag     = "nekoTruck";
      let index   = extra.WarningText || 10;	  
	  let langText = window.mapCommonEventDialogue?.[tag]?.[String(index)] || "There isn’t a wide enough lane!";
	  let text = "\\c[101]\\dDCOG[11:2:2:2]\\fs[28]" + langText;
	  // 弹出提示 + 音效
	  if ($gameTemp && $gameTemp.drill_GFTT_createSimple) {
		posX *= $gameScreen.zoomScale();
		posY *= $gameScreen.zoomScale();
		$gameTemp.drill_GFTT_createSimple([posX, posY], text, 5, 0, 60);
	  }
	  AudioManager.playSe({ name: "012myuu_YumeSE_SystemBuzzer01", volume: 100, pitch: 100, pan: 0 });
      return;
  }
  
  
  if ( [51, 53].includes($gameMap.mapId()) )  {
	  QJ.MPMZ.tl.ex_chahuiExpressPreprocess({WarningText:13});
	  return;
  }
  // 警告阶段就开始预加载，比卡车出发多出 70 帧加载时间
  QJ.SE.preloadEventResources?.(1, [41, 38]);
  const length = 480;
  let bullet = QJ.MPMZ.Shoot({
				  position:[['S',posX],['S',posY]],
                  initialRotation:['S',0], 
				  imgRotation:['F'],
                  moveType:['S',0], 
				  anchor:[-0.04,0.5],
                  collisionBox:['R', length, 150],
                  deadJS: [
				     "QJ.MPMZ.tl.endBulletTileCheck()"
				  ],
                  existData:[
						{t:['S',"$gameSelfSwitches.value([1, 41, 'A'])",true], a:['F',QJ.MPMZ.tl.ex_chahuiExpressPreprocess,[{WarningText:12}]], c:['S', "this.time > 29"]},
						{t:['NP'], a:['F',QJ.MPMZ.tl.ex_chahuiExpressPreprocess,[{WarningText:11}]], cb:['R',length, 48], c:['S', "this.time > 30"]},
						{t:['R',[8, 250, 254, 255]], a:['F',QJ.MPMZ.tl.ex_chahuiExpressPreprocess,[{WarningText:10}]], c:['S', "this.time > 30"]},
						{t:['Time',70], a:['F',QJ.MPMZ.tl.ex_chahuiExpress]}			 
                  ],
				  moveJS: [
						[35, 999, `let seName = Math.random() > 0.5 ? "車の警nk" : "車のクラクション";
								   AudioManager.playSe({name:seName, volume: 60, pitch: 100, pan: 0}); `]
				  ]				  
			    });	
  QJ.MPMZ.tl.showBulletTileCheck(bullet);

	
};

//茶会地狱宅急便警告
QJ.MPMZ.tl.ex_chahuiExpressWarning = function(type) {

  let posX = $gamePlayer.screenShootXQJ() * $gameScreen.zoomScale();
  let posY = $gamePlayer.screenShootYQJ() * $gameScreen.zoomScale();


  let t = Number(type) | 0;
  if (t < 1 || t > 6) t = 1;

  // 语言：0=中文 1=日文 2=英文（其他值回退英文）
  let L = ConfigManager.language;
  if (L > 2)  L = 2;


  let MSG = {
    1: {
      0: "没有足够的空间进行召唤！",
      1: "召喚スペース不足！",
      2: "Not enough space to summon!"
    },
    2: {
      0: "系统忙碌中！请等待其他事件结束！",
      1: "システムがビジーです！他のイベント終了を待ってください！",
      2: "System busy! Please wait for other events to finish!"
    },
    3: {
      0: "正在举着其他物品！",
      1: "他の物を持ち上げています！",
      2: "Holding another item!"
    },
    4: {
      0: "水中无法召唤！",
      1: "水中では召喚できません！",
      2: "Cannot summon in water!"
    },
    5: {
      0: "附近有障碍物！",
      1: "近くに障害物がある！",
      2: "There’s an obstacle nearby!"
    },
    6: {
      0: "该武器无法使用铁砧修复！",
      1: "この武器は金床で修復できない！",
      2: "This weapon cannot be repaired with the anvil!"
    }
  };

  let langText = (MSG[t][L] != null) ? MSG[t][L] : MSG[t][2]; // 回退英文
  let text = "\\c[101]\\dDCOG[11:2:2:2]\\fs[28]" + langText;

  // 弹出提示 + 音效
  if ($gameTemp && $gameTemp.drill_GFTT_createSimple) {
    $gameTemp.drill_GFTT_createSimple([posX, posY], text, 5, 0, 60);
  }
  AudioManager.playSe({ name: "012myuu_YumeSE_SystemBuzzer01", volume: 100, pitch: 100, pan: 0 });
};

//茶会地狱宅急便监听器
// 大爆炸演出:(x, y) 是爆心地面的地图像素坐标,PixelFX 不可用时退回原来的序列图爆炸。
QJ.MPMZ.tl.ex_bigExplosion = function(x, y, extra = {}) {
	// QJ 会就地改写传入的数组,每颗子弹都要新的一份
	const visual = () => ({
		position: [['S', x], ['S', y]],
		initialRotation: ['S', 0], imgRotation: ['F'], moveType: ['S', 0]
	});
	// bigExplosion 只是给灯光插件认的标签（Shiroin_GpuLighting 分组发光表）
	const label = {groupName: ['bigExplosion']};
	if (globalThis.ShiroinPixelFX?.shoot) {
		try {
			const fx = {...QJ.MPMZ.tl.ex_bigExplosion.look, scale: extra.scale ?? 1.7, removeOnEnd: true, stream: true};
			const guard = () => [{t: ['Time', 900]}]; // 正常由 removeOnEnd 结束,这里只防特效中途失败
			// 同一种子同一套模拟:火坑在事件下层,爆炸和烟在事件上层
			ShiroinPixelFX.shoot('big-explosion-pit', fx, {...visual(), z: 'E', existData: guard()});
			const bullet = ShiroinPixelFX.shoot('big-explosion', {...fx, priority: 1}, {
				...visual(), ...label, existData: guard(),
				moveF: [[1, 0, QJ.MPMZ.tl.ex_bigExplosionBoom]]
			});
			if (bullet) return bullet;
		} catch (error) {
			console.warn('[大爆炸] Big explosion 启动失败', error);
		}
	}
	return QJ.MPMZ.Shoot({
		...visual(), ...label,
		img: 'MGC_W2_Explosion_V4_Lv1[5,10,2]',
		scale: 3, blendMode: 1,
		existData: [{t: ['Time', 98]}],
		moveJS: [[12, 999, "AudioManager.playSe({ name: 'Explosion2', volume: 80, pitch: 100, pan: 0 })"]]
	});
};
QJ.MPMZ.tl.ex_bigExplosion.look = {seed: 11};

// 音效等白光第一帧上屏才响;录制起步慢时一起等,最多半秒。
QJ.MPMZ.tl.ex_bigExplosionBoom = function() {
	if (this.data.boomed || !(ShiroinPixelFX.elapsed(this) > 0 || this.time > 30)) return;
	this.data.boomed = true;
	AudioManager.playSe({name: 'Explosion2', volume: 80, pitch: 100, pan: 0});
};

// 提前录好,爆炸时白光、音效和换残骸图才能对齐;录过就直接命中缓存。
QJ.MPMZ.tl.ex_bigExplosionPrewarm = function() {
	try {
		for (const effect of ['big-explosion', 'big-explosion-pit']) {
			globalThis.ShiroinPixelFX?.prewarm?.(effect, QJ.MPMZ.tl.ex_bigExplosion.look);
		}
	} catch (error) {
		console.warn('[大爆炸] Big explosion 预录失败', error);
	}
};

QJ.MPMZ.tl.ex_chahuiExpressListener = function(extra={}) {
	
    if (extra.healthCheck) {
        let eid = this.data.eid;
		if (!this.data?.ASABA) {
            const events = $gameMap.drill_COET_getEventsByTag_direct("猫耳浅羽");
			if (events.length > 0) {
				const eventId = events[0]._eventId;
				this.data.ASABA = eventId;
		    }			
		}
		let truck = $gameMap.event(eid);
		let asaba = $gameMap.event(this.data.ASABA);
		if (!truck || truck._erased) {
			if (this.data._chahuiDying) return;
            this.data._chahuiDying = true;
			// 商店车消失时，浅羽也必须跟着消失
			if (!QJ.MPMZ.tl.ex_checkFehuKill(eid) && !QJ.MPMZ.tl.ex_checkFehuKill(this.data.ASABA)) {
				dingk.Loot.getMapDrops(asaba,$dataArmors[3]);
			}
            asaba?.erase();
			QJ.MPMZ.deleteProjectile('chahui_express_shadow');
			this.setDead({t:['Time',0]});
			return;		
		}
		let hp = $gameSelfVariables.value([$gameMap.mapId(), eid, 'HP']);
		let mhp = $gameSelfVariables.value([$gameMap.mapId(), eid, 'MHP']);
		let hpRate = hp / mhp;
		if (hpRate < 0.98 && !this._explosionPrewarmed) {
			this._explosionPrewarmed = true;
			QJ.MPMZ.tl.ex_bigExplosionPrewarm();
		}
		if (!asaba) return;
		if ( hpRate < 0.98 && !this._hatred ) {
			// 激怒浅羽进入战斗状态
			$gameSelfSwitches.setValue([$gameMap.mapId(), this.data.ASABA, 'B'], true);
			this._hatred = true;		     		
		}
		// 浅羽和商店车状态互相绑定，共享眩晕时间
		if (truck._IsDisabledCounter > 0) {
			asaba._IsDisabledCounter = truck._IsDisabledCounter;
		}
		// 点金效果检测
		let golden = $gameSelfSwitches.value([$gameMap.mapId(), eid, 'G']) || false;
		$gameSelfSwitches.setValue([$gameMap.mapId(), this.data.ASABA, 'G'], golden);						
		return;
	}


	if (!this) return;
	// 原来用 1 帧“直接显现”保证卡车不透明，但 Drill 出现动作开始的那一帧会把精灵透明度设成 0，
	// 正好落在子弹卡车消失、事件卡车接班时，看起来就是闪一下。直接设不透明，效果相同且不闪。
	this.setOpacity(255);
	// 事件卡车的影子在本页前面已经生成；行驶影子当帧隐藏并清理，避免两份影子叠一帧变深
	for (const sid of $gameMap.getGroupBulletListQJ('chahuiExpressShadow') || []) {
		const shadow = $gameMap._mapBulletsQJ[sid];
		if (!shadow) continue;
		shadow.changeAttribute("opacity", 0);
		shadow.setDead({ t: ['Time', 0] });
	}
	let eid = this._eventId;
	let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ()`;
    let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ()`;
	let code = `!$gameMap.event(${eid}) || $gameSelfSwitches.value([$gameMap.mapId(), ${eid}, 'D'])`;	
	QJ.MPMZ.Shoot({
		eid,
		ASABA: extra.ASABA,
		groupName: ['BossMonitor'],
		position:[["S",posX],["S",posY]],
		initialRotation: ['S',0],
		moveType:['S',0],
		imgRotation:['S',0],
		collisionBox:['C',1],
		existData: [
			{t:['S',code,true]},
		],       
		moveF: [
			[10,6,QJ.MPMZ.tl.ex_chahuiExpressListener,[{healthCheck:true}]]
		],
		deadF: [
            [QJ.MPMZ.tl.ex_chahuiExpressListener,[{healthCheck:true}]]
		]
    });	  		
};

// 茶会速递的灯光(Shiroin_GpuLighting):车灯光束 + 车身微光两盏,行驶的子弹卡车和停好的 41 号事件共用。
// (centerX, centerY) 是车身中心相对挂载点的偏移:事件 (0,-53)(贴图 276×152 底部对齐事件),子弹 (0,0)(贴图中心)。
// 车灯:车头朝左,从推土铲内侧边那条竖线整段发光(贴图帧内 x=43、y 61~131,中点是车身中心 (138,76) 的 (-95,+20)),
//   上下两端各按 30° 往外张,合起来 60°,不收成尖角:锥顶放在线后 35/tan30° ≈ 61 像素,两条边正好穿过线段两端。
//   线后面(车身)完全不亮,线前面直接全亮(只留 6 像素软边);边缘软化 0.2,整段线都在全亮范围里。
// 车身微光:很弱的暖白光,让车身在黑暗里看得出来
QJ.MPMZ.tl.ex_chahuiExpressLights = function(centerX, centerY) {
    return [
        {
            radius: 640, gain: 2.0, color: '#fff2c8', core: 0, flicker: false,
            offsetX: centerX - 95, offsetY: centerY + 20, falloff: 1, height: 0, shine: 0,
            beam: { angle: 180, spread: 30, soft: 0.2, back: 61, lamp: 0, riseStart: 0, rise: 6, riseFrom: 0 }
        },
        {
            radius: 170, gain: 0.22, color: '#fff2c8', core: 0, flicker: false,
            offsetX: centerX, offsetY: centerY, falloff: 1, height: 0, shine: 0
        }
    ];
};

//茶会地狱宅急便
QJ.MPMZ.tl.ex_chahuiExpress = function(extra = {}) {

  if (extra.exhaustFumes) {
     let posX = this._realX + 1;
     let posY = this._realY + 1.5;
     let name = "dust_walk" + this.time;
     $gameScreen._particle.particleSet(0, name, 'tilemap', 'dust_walk', 'below', posX, posY);     
	 $gameScreen._particle.reservePluginCommand(30,{},["clear",name],1);
     return;
  }

  if (extra.cryingCatgirls) {
	 let eid  = this._eventId; 
     let posX = `$gameMap.event(${eid})?.screenShootXQJ() + 144`;
     let posY = `$gameMap.event(${eid})?.screenShootYQJ() + 20`;
     QJ.MPMZ.Shoot({
         img:"NekoAsaba_Defeat", anchor:[0.22,1], 
         position:[['S',posX],['S',posY]], z:4,existData:[], 
         initialRotation:['S',0],imgRotation:['S',0],
         mapPassable:[false, false, false, false],
         collisionBox:['C',20],moveType:['D',true],
         moveJS: [
            [20, 20, `if (this._realY+0.4 >$gamePlayer.centerRealY()) {this.changeAttribute("z",4)} else {this.changeAttribute("z","E")}`]			
         ]
     });
     posX += "+40";
     posY += "-9";	 
     QJ.MPMZ.Shoot({
         img:"NekoMio_Defeat", anchor:[0.22,1], 
         position:[['S',posX],['S',posY]], z:4,existData:[], 
         initialRotation:['S',0],imgRotation:['S',0],
         mapPassable:[false, false, false, false],
         collisionBox:['C',20],moveType:['D',true],
         moveJS: [
            [20, 20, `if (this._realY+0.4 >$gamePlayer.centerRealY()) {this.changeAttribute("z",4)} else {this.changeAttribute("z","E")}`]
         ]
     });  
     return;
  }
	
  if (extra.commonOccurrence) {
      if ($gameSelfSwitches.value([1, 41, 'A'])) return;
      if ($gameVariables.value(60) > 1 || $gameSwitches.value(123)) return;
      if (Math.random() > 0.9) {
          $gameSelfSwitches.setValue([1, 41, 'A'], true);
          QJ.SE.spawnRegionNum(1,41,[110],1,true);
      }	  
     return;
  }	  
	
  $gameParty.gainItem($dataItems[53], -1);
  $gameSelfSwitches.setValue([1, 41, 'A'], true);
  let posX = this.inheritX() + 720;
  let posY = this.inheritY() - 24;	
  let time = 150;
  let speed = '0|11~' + time + '/0~999|0';
  // 预加载好事件资源：41 号卡车 + 它登场时复制出来的 38 号猫耳浅羽(动画序列切片)
  QJ.SE.preloadEventResources?.(1, [41, 38]);
  // 车车本体
  let chahui = QJ.MPMZ.Shoot({
        img:"chahui_express[6,8]",
		groupName: ['chahuiExpress'],
        position:[['S',posX],['S',posY]],
        initialRotation:['S',270],
        imgRotation:['S',0],
        scale:1,
        opacity:'0|0~20/1~99999/0',
        moveType:['S',speed],
        blendMode:0,
		anchor:[0.5,0.5],
		collisionBox:['C',1],
        existData:[
          	{t:['S',"$gamePlayer.screenShootXQJ()>=this.inheritX()",true],a:['F',QJ.MPMZ.tl.ex_chahuiExpressNormalParking,[null]]},
        ],
		moveF:[
		   [1,1,QJ.MPMZ.tl.ex_chahuiExpress,[{exhaustFumes:true}]],
		   [time,99999,QJ.MPMZ.tl.ex_chahuiExpressNormalParking,[null]]
		],
        timeline:['S',0,10,[180,2,5]],
		//afterImage:['#bfb095','0|1~25/0~999/0',45,120],
        z: 5
    });
	// 开进来时就亮着车灯:亮度跟子弹的淡入一起上来;停车后由 41 号事件在清理这颗子弹的同时接手
	globalThis.ShiroinGpuLighting?.setBulletGlow?.(chahui, QJ.MPMZ.tl.ex_chahuiExpressLights(0, 0));
	
	let Bindex = chahui.index;
          posX = chahui.inheritX() + 12;
          posY = chahui.inheritY() - 76;	
     // 车车阴影
     QJ.MPMZ.Shoot({
        img:"chahui_express_shadow",
		groupName: ['chahuiExpressShadow'],
        position:[['S',posX],['S',posY]],
        initialRotation:['S',270],
        imgRotation:['S',0],
        scale:1,
		anchor:[0.5,0,5],
        opacity:0.6,
		collisionBox:['C',1],
        moveType:['S',speed],
        blendMode:2,
        existData:[
		  {t:['BE',Bindex]},  
        ],
        z:"E"
    });	
	
    posY = chahui.inheritY();		
	// 碰撞判定
     QJ.MPMZ.Shoot({
		groupName: ['chahuiExpressHitBox'],
        nonPlayerDamage: true,
        position:[['S',posX],['S',posY]],
        initialRotation:['S',270],
        imgRotation:['S',0],
        scale:1,
		anchor:[0.5,0],
        opacity:0,
		collisionBox:['R',260,60],
        moveType:['S',speed],
        blendMode:0,
        existData:[
		  {t:['BE',Bindex]},
          {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[250,1]],p:[-1,false,true]},	  
		  {t:['P'],a: ['F', QJ.MPMZ.tl.customPositionKnockbackTarget, [3]],p:[-1,false,true]},
		  {t:['P'],a:['F',QJ.MPMZ.tl.ex_chahuiExpressNormalParking,[Bindex]]},	
		  {t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_JackBombExplode,[0]],p:[-1,false,true]},	
        ],
    });	

};	

//茶会地狱宅急便-正常停车	
QJ.MPMZ.tl.ex_chahuiExpressNormalParking = function(bid) {

	let eveX = (this.x - 130) / 48;
	let eveY = (this.y - 4) / 48;
	let eid = $gameMap.spawnEventQJ(1,41,eveX,eveY,true);
	this.changeAttribute("moveType",['S',0]);
	// 行驶影子也要跟着停，否则在事件卡车接班前(约 6 帧)会继续往左滑出车底
	for (const sid of $gameMap.getGroupBulletListQJ('chahuiExpressShadow') || []) {
		$gameMap._mapBulletsQJ[sid]?.changeAttribute("moveType", ['S', 0]);
	}
	if (!bid) return;
	// 和玩家发生了碰撞
	let target = $gameMap.event(eid);
	if (target) {
		
		AudioManager.playSe({ name: "靴でブレーキ", volume: 60, pitch: 100, pan: 0 });	 
		target._directionFix = false;
		target.setDirection(8);
		target._directionFix = true;
		target.drill_COET_addTag('撞人');
		$gameTemp._drill_COET_needRestatistics = true;
	}
 
    QJ.MPMZ.Shoot({
       img: "animehit[5,4]",
       initialRotation: ['S', 0],
       position: [['P'], ['P']],
       scale: 2,
       moveType: ['S', 0],
       opacity: 1,
       blendMode: 0,
       z: "MF_UG",
       existData: [
		 { t: ['Time', 19] }
	  ]
    }); 

    let bullet = $gameMap._mapBulletsQJ[bid];
    if (bullet) {
        bullet.changeAttribute("moveType",['S',0]);
    }
};

//茶会地狱宅急便-猫耳澪判定生成
QJ.MPMZ.tl.ex_chahuiExpressNPCDialogueTrigger = function() {
	
	if (!this) return;
    let posX = this.screenBoxXShowQJ() - 60;
    let posY = this.screenBoxYShowQJ();
    QJ.MPMZ.Shoot({
        img:"null1",
		groupName: ['shopkeeperMio'],
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        imgRotation:['F'],
        collisionBox:['R',48,72],
		anchor: [0.6, 0.2],
        moveType:['S',0],
        existData:[	
		  //{t:['Time',19]},
        ],
    });
};

//茶会地狱宅急便-商品互动文本
QJ.MPMZ.tl.ex_chahuiExpressGoodsTrigger = function() {
	if (!this) return;
    let eid = this._eventId;
    let itemId = this._dropItemId   || $gameSelfVariables.value([$gameMap.mapId(), eid, 'dropsId']);
	let type   = this._dropItemType || $gameSelfVariables.value([$gameMap.mapId(), eid, 'dropsType']);
	let lang   = ConfigManager.language;
	let item,colorCode,descTable,itemName;
	
	switch (type) {
       case 1:
	      descTable = window.itemsDescription;
		  item = $dataItems[itemId];
		  colorCode = ($gameTemp.drill_ITC_getColorCode_Item && $gameTemp.drill_ITC_getColorCode_Item(itemId)) || "";
          break;	
       case 2:	 
	      descTable = window.weaponsDescription;
          item = $dataWeapons[itemId];
          colorCode = ($gameTemp.drill_ITC_getColorCode_Weapon && $gameTemp.drill_ITC_getColorCode_Weapon(itemId)) || "";			 
          break;
       case 3: 
	      descTable = window.armorsDescription;
          item = $dataArmors[itemId];
          colorCode = ($gameTemp.drill_ITC_getColorCode_Armor && $gameTemp.drill_ITC_getColorCode_Armor(item.id)) || "";			 
          break;		 
	}
    if (!item) item = $dataItems[3];
	
	let price = item.price * 2;
	    price = Math.max(500, price);
	this._itemPrice = price;
	
	const nameSuffix = item.nameSuffix || "";
	const descObj = (descTable && descTable[String(itemId)]) ? descTable[String(itemId)] : null;
    const displayName = descObj ? (descObj["name"] || item.name) : (item.name || "");
    if (colorCode) {
        itemName = "\x1bcsave\x1bcc[" + colorCode + "]" + displayName + nameSuffix + "\x1bcload";
    } else {
        itemName = displayName + nameSuffix;
    }

	$gameVariables.setValue(84, itemName);
	$gameVariables.setValue(85, price);

    let tag     = "nekoTruck";
    let index   = 1;	
    let option1 = window.mapCommonEventDialogue?.[tag]?.[String(index)]?.[0] || "buy it!";
    let option2 = window.mapCommonEventDialogue?.[tag]?.[String(index)]?.[1] || "Never mind…";	
    let option3 = window.mapCommonEventDialogue?.[tag]?.[String(index)]?.[2] || "Sneakily take it…";	
    $gameStrings.setValue(6,option1);
    $gameStrings.setValue(7,option2);	
	$gameStrings.setValue(8,option3);

};

// 放生寿司布丁
QJ.MPMZ.tl.ex_sushiPudding = function(extra={}) {

    if (extra.standByAki) {
	   // 出现在aki旁边的版本
       let posX = this.screenBoxXShowQJ() + 100;
       let posY = this.screenBoxYShowQJ() - 45;	 
       QJ.MPMZ.Shoot({
			img:"Sushi Pudding[3,10]",
			groupName: ['sushiPudding'],
			position:[['S', posX],['S', posY]],
			initialRotation:['S',0],
			imgRotation:['S',0],
			moveType:['S',0],
			scale:[-0.5,0.5],
			existData:[
			],
			timeline:['S',0,60,[0,4,30]]
        });
        return;	 
    }
	
    if (extra.summonAki) {
	   // 放飞寿司布丁
		let bullet = QJ.MPMZ.Shoot({
				groupName: ['sushiPuddingTarget'],
				position:[['S',1300],['S',0]],
				initialRotation:['S',0],
				imgRotation:['F'],
				onScreen:true,
				moveType:['S',0],
				scale:0.5,
				existData:[
					{t:['Time', 6000]}
				]
		});
        // 让寿司布丁去追踪标记
		const index = bullet.index;
		const voice = "Sushi Pudding_voice" + (3 + Math.randomInt(2));
		AudioManager.playSe({ name: voice, volume: 90, pitch: 100, pan: 0 });	
		
		let posX = $gamePlayer.screenBoxXShowQJ();
		let posY = $gamePlayer.screenBoxYShowQJ() - 20;
		QJ.MPMZ.Shoot({
			img:"Sushi Pudding[3,10]",
			groupName: ['sushiPudding'],
			position:[['S',posX],['S',posY]],
			initialRotation:['S',0],
			imgRotation:['S',0],
			moveType:['TB','sushiPuddingTarget',3,10,20],
			scale:0.5,
			existData:[
			  {t:['Time',999],d:[0,30]}	
			],
			timeline:['S',0,40,[-1,8,20]],
		});			
		return;	
    }

    let voice = "Sushi Pudding_voice" + Math.randomInt(2);
    AudioManager.playSe({ name: voice, volume: 90, pitch: 100, pan: 0 });
	
    QJ.MPMZ.Shoot({
        img:"Sushi Pudding[3,10]",
		groupName: ['sushiPudding'],
		position:[['P'],['P']],
        initialRotation:['S',0],
		imgRotation:['S',0],
        moveType:['B',-1,0,-20,0,-20,0,-20,0,-20],
        scale:0.5,
        existData:[
          {t:['Time', 120],a:['F', QJ.MPMZ.tl.ex_sushiPudding, [{summonAki:true}]]}	
        ]
    });	
};

// 玩家乘坐公共交通工具
QJ.MPMZ.tl.playerRideVehicle = function() {

    let eid   = this._eventId;    
    let posX = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxXShowQJ() : $gameMap.displayX()`;
    let posY = `$gameMap.event(${eid}) ? $gameMap.event(${eid}).screenBoxYShowQJ() : $gameMap.displayY()`;
	let listener = QJ.MPMZ.Shoot({
		groupName:['Vehicle'],
		position:[['S',posX],['S',posY]],
		initialRotation:['S',0],
		imgRotation:['F'],
		anchor:[0.5,0.5],
		eid: eid,
		moveType:['D',true],
		collisionBox:['C',18],
		existData:[ 
		    {t:['B',['playerFeet']],a:['F',QJ.MPMZ.tl.playerRideVehicleDetection],p:[-1,false,true],c:['T',0,0,true]}, 		  
		],
		moveF:[
		  [15,15,QJ.MPMZ.tl.ex_exitVehicleDetection]
		]
	});	
};

// 按压式石板陷阱
QJ.MPMZ.tl.ex_pressurePlateTrap = function(XX,YY) {
   	
   QJ.MPMZ.Shoot({
        img:"pressurePlate_off",
		groupName: ['pressurePlate'],
		position:[['Map',XX],['Map',YY]],
        initialRotation:['S',0],
		imgRotation:['S',0],
        moveType:['S',0],
        scale:1,
		collisionBox:['C',18],
		anchor:[0.5,0.65],
		trapTaget: [],
		z: "E",
        existData:[
            {t:['B',["playerFeet"]],a:['F',QJ.MPMZ.tl.ex_flameSpewingStatueTrap,["fire"]],p:[-1,false,true],c:['T',0,6,true]},
			{t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_flameSpewingStatueTrap,["fire"]],p:[-1,false,true],c:['T',0,6,true]},
        ],
		moveF:[
		    [10,10,QJ.MPMZ.tl.ex_flameSpewingStatueTrap]
		]
    });   
	
};


// 变成河里的祭品
QJ.MPMZ.tl.becomeWaterSacrifice = function() {
	
	if (!this) return;
	let eid    = this._eventId;
	let target = $gameMap.event(eid);
	if (!target) return;
    let posX   = target.screenBoxXShowQJ();
    let posY   = target.screenBoxYShowQJ() + 6; 
    
    QJ.MPMZ.Shoot({
        position:[['S',posX],['S',posY]],
		img:"baitAnimation[4,18]",
        groupName: ['bait'],
		collisionBox:['C',45],
        initialRotation:['S',0],
		imgRotation:['F'],
		opacity: '0|0~30/1~7200|1',
        moveType:['S',0],
		anchor:[0.5,0.4],
		blendMode: 0,
		z:"E",
        existData:[
           {t:['Time',7200], d:[0,30]}
        ],
    });    	
	// 增加河内掉落物
	let maxFishing = $gameSelfVariables.value([$gameMap.mapId(), 1, 'maxFishing']);
	maxFishing += 2 + Math.randomInt(3);
	$gameSelfVariables.setValue([$gameMap.mapId(), 1, 'maxFishing'], maxFishing);
};

// 放置诱饵
QJ.MPMZ.tl.generateDecoyObject = function() {
	
	if (!this) return;
    let posX    = this.screenBoxXShowQJ();
    let posY    = this.screenBoxYShowQJ();
	let time    = 720;
	let range   = 180;
	let inWater = $gameMap.regionId( this._x, this._y ) === 8;
	// 在水里持续时间更长
	if (inWater) {
		time += 720;
		range = 90;
	}
	
    let Decoy = QJ.MPMZ.Shoot({
        position:[['S',posX],['S',posY]],
		groupName: ['bait'],
        initialRotation:['S',0],
        moveType:['S',0],
		imgRotation:['F'],
		collisionBox:['C', range],
		scale:1,
        existData:[
			{t:['Time',time]},
			{t:['G','"enemy"'],a:['F',QJ.MPMZ.tl.decoyAffectsEnemy,[undefined]],p:[-1,false,true,QJ.MPMZ.tl.decoyAffectsEnemy,QJ.MPMZ.tl.decoyStopsAffectingEnemy], c:['T',0,30,true]},
			{t:['B','fire'],a:['F',QJ.MPMZ.tl.decoyStopsAffectingEnemy,[undefined]],cb:['C',Math.round(range/2.5)]}
        ],
    });
	time -= 100;
    posX  = this._x;
    posY  = this._y;
	let name    = "aura_static_b" + Decoy.index;
    $gameScreen._particle.particleSet(0, name, 'tilemap', 'aura_static_b', 'above', posX, posY);
	if (inWater) {
		$gameScreen._particle.particleUpdate([name,'scale',"0","2@1","0.1@1.5","0"]);
	} else {
		$gameScreen._particle.particleUpdate([name,'scale',"0","5@1","0.1@1.5","0"]);
	}
	$gameScreen._particle.particleUpdate([name,'alpha',"0.05"]);
    $gameScreen._particle.reservePluginCommand(time,{},["clear",name],1);
    AudioManager.playSe({ name: "Fire1", volume: 75, pitch: 50, pan: 0 });	
};
// 诱饵生效
QJ.MPMZ.tl.decoyAffectsEnemy = function(user,args) {
	
    const target = args && args.target;
    if (target instanceof Game_Event) {
		// 非深渊魔物也会被引诱
		if (!target._canBeAlerted) {
			target._waitCount += 3;
			if (!target.isMoved() && target._moveType > 0) {
			  let xx = this.x / 48;
			  let yy = this.y / 48;
			  target.moveToTarget(xx,yy);
			}
	  }
	  return;
	}
	
	if (user instanceof Game_Event) {
	  let xx = Math.floor(this.x / 4.8) / 10;
      let yy = Math.floor(this.y / 4.8) / 10;
	  user.decoyObject = {x:xx, y:yy};
	}

};
// 诱饵失效
QJ.MPMZ.tl.decoyStopsAffectingEnemy = function(user,args) {
	
	const target = args && args.bulletTarget;
    if (target) {
		// 清除诱饵演出
		let name = "aura_static_b" + this.index;
		$gameScreen._particle.reservePluginCommand(1,{},["clear",name],1);
		// 粉尘爆炸
		QJ.MPMZ.tl.ex_bombFiendSoul.call(this,null,null,{scaleFix:2,noFire:true}); // 反应爆炸不算火源
		return;
	}
	
	if (user instanceof Game_Event) {
	  if (user._moveType > 0) {
	    user.decoyObject = null;
	    user.requestBalloon(7);
	    user.enterNormalState();
	  }
	}
};

// 恶魔石板
QJ.MPMZ.tl.ex_demonTabletPulse = function(damage) {
    const leader = $gameParty.leader();
    const level = leader.skillMasteryLevel(103);
    const radius = 60 + 30 * level;
    const posX = $gamePlayer.screenBoxXShowQJ();
    const posY = $gamePlayer.screenBoxYShowQJ();
    const pulseDamage = damage * (3 + 3 * level);
    const attackData = {
        noHitEffect: true,
        noDurLoss: true,
        magicAttack: true,
        specifyAddedStatus: true,
        addedStatusType: 0
    };

    // 一次性范围结算，每个敌人只命中一次。
    QJ.MPMZ.rangeAtk(
        [['S', posX], ['S', posY]],
        ['G', ['"enemy"']],
        ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [pulseDamage, attackData]],
        ['C', radius]
    );

    // circle3g 原图为 134×134，最终缩放值与伤害半径共用 radius。
    const maxScale = radius / 67;
    const particle = $gameScreen._particle;
    $gameTemp._demonTabletPulseSerial = ($gameTemp._demonTabletPulseSerial || 0) + 1;
    const particleId = `demonTabletPulse_${$gameTemp._demonTabletPulseSerial}`;

    AudioManager.playSe({ name: 'Darkness3', volume: 60, pitch: 100, pan: 0 });
    const data = particle.particleSet(0, particleId, 'player', 'aura_bp2');
    particle.particleUpdate([
        particleId, 'pos',
        String(posX - $gamePlayer.screenX()),
        String(posY - $gamePlayer.screenY())
    ]);
    // 保留原预设 0 → 4 → 4.5 的扩散节奏，按目标半径等比缩放。
    particle.particleUpdate([
        particleId, 'scale', '0@0', `${maxScale * 4 / 4.5}@0.18`, `${maxScale}@1`
    ]);
    particle.particleUpdate([particleId, 'speed', '0']);
    particle.particleUpdate([particleId, 'color', '#ff4665']);
    data.clear = true;
};

//玩家接近伤害监听器
QJ.MPMZ.tl.ex_playerCloseRangePiercingAttackListeners = function() {

	 if($gameMap.getGroupBulletListQJ('playerCloseRangePiercingAttack').length > 0) return;
	 
       let listeners = QJ.MPMZ.Shoot({
            groupName: ['playerCloseRangePiercingAttack','equipmentEffect'],
            img: "null1",
            position: [['P'], ['P']],
            initialRotation: ['S',0],
            moveType: ['B',-1],
			opacity:0,
			collisionBox:['C',28],
            existData: [			  
            ],          
        });	
		
		 if ($gameParty.leader().hasSkill(89)) {
		 listeners.addExistData({t:['G',['"enemy"']],a:['F',QJ.MPMZ.tl.ex_playerCloseRangePiercingAttack,[{type:"auto"}]],p:[-1,false,true],c:['T',0,20,true]});
		 }		
		 if ($gameParty.leader().hasSkill(90)) {
		 listeners.addExistData({t:['G',['"enemy"']],a:['F',QJ.MPMZ.tl.ex_playerCloseRangePiercingAttack,[{type:"attack"}]],p:[-1,false,true],c:['T',0,20,true]});
		 }
		 if ($gameParty.leader().hasSkill(91)) {
		 listeners.addExistData({t:['G',['"enemy"']],a:['F',QJ.MPMZ.tl.ex_playerCloseRangePiercingAttack,[{type:"move"}]],p:[-1,false,true],c:['T',0,20,true]});
		 }		 
		 
};

//玩家接近伤害
QJ.MPMZ.tl.ex_playerCloseRangePiercingAttack = function(extraData = {},args) {
	
   if (args && args.target && args.target instanceof Game_Event) {	
	if (extraData.type && extraData.type == "auto") {
		let damage = 1 + $gameParty.leader().skillMasteryLevel(89);
	    QJ.MPMZ.tl.customEnemyDamageCalculation(damage,args.target);
		return;
	 }
	 
	if (extraData.type && extraData.type == "attack") {
		if (TouchInput.drill_isLeftPressed()) {
		let damage = 2 + $gameParty.leader().skillMasteryLevel(90);
	    QJ.MPMZ.tl.customEnemyDamageCalculation(damage,args.target);
	   }
        return;
	 }	 

	if (extraData.type && extraData.type == "move") {
		if ($gamePlayer.isMoved()) {
		let damage = 2 + $gameParty.leader().skillMasteryLevel(91);
		damage *= 1.02 ** $gamePlayer.realMoveSpeed();
	    QJ.MPMZ.tl.customEnemyDamageCalculation(Math.floor(damage),args.target);
	   }
        return;
	 }
	 
   }
};

//矿车监听器
QJ.MPMZ.tl.ex_minecartListener = function(ID) {
	
	let Mcode = "$gameMap.event(" + ID + ").isMoved()";
	let Dcode = "!$gameMap.event(" + ID + ")";	
	
	QJ.MPMZ.Shoot({
		img:"null1",
		groupName:['minecart'],
		position:[['E',ID],['E',ID]],
		initialRotation:['S',0],
		imgRotation:['F'],
		anchor:[0.5,2.0],
		eid: ID,
		moveType:['D',true],
		collisionBox:['C',18],
		existData:[ 
		  {t:['S',Dcode,true]},
		  {t:['P'],a:['F',QJ.MPMZ.tl.playerRideVehicleDetection],p:[-1,false,true],c:['T',0,0,true]}, 
		  {t:['G',['"enemy"',]],a:['F',QJ.MPMZ.tl.customEnemyDamageCalculation,[100,{}]],p:[-1,false,true],c:['S',Mcode]},
		],
		moveF:[
		  [15,15,QJ.MPMZ.tl.ex_exitVehicleDetection]
		]
	});
	
};

//乘坐交通工具检测
QJ.MPMZ.tl.playerRideVehicleDetection = function() {
	 
	 let eid    = this.data.eid;
	 let target = $gameMap.event(eid);
	 if (!target) return;
	 
	 if (!this._playerRiding) {
	 // 标记乘坐状态 
       this._playerRiding = true;
	   $gameSwitches.setValue(188, true);
	 }
     this._oldrealX = this._oldrealX || target._realX;
     this._oldrealY = this._oldrealY || target._realY; 
	 
	 if (target.isMoved()) {
     let difX = target._realX - this._oldrealX;
     let difY = target._realY - this._oldrealY;
     difX += $gamePlayer._realX;
     difY += $gamePlayer._realY;
     // 让玩家强制移动
     $gamePlayer.locate(difX, difY);
     this._oldrealX = target._realX;
     this._oldrealY = target._realY;	 
   }
};

//离开交通工具检测
QJ.MPMZ.tl.ex_exitVehicleDetection = function() {
	
	if (!this._playerRiding) return;
	let xx = this.inheritX(); 
    let yy = this.inheritY();

	if (QJ.MPMZ.rangeAtk([['S', xx],['S', yy]],['B','playerFeet'],[],['C',24]).length == 0) {
	   this._oldrealX = undefined;
	   this._oldrealY = undefined;
	   this._playerRiding = false;
	   $gameSwitches.setValue(188, false);
    }	
	
};

//=============================================================================
// 投掷瞄准引导：举起物体（炸弹/诱饵/怀表/符文/花盆）时显示抛物线点线 + 落点准星
//   PC：跟随鼠标，点击左键投掷；超出投掷力时落点停在最远处并变淡。
//   举起满 0.5 秒且已经能扔时才出现（310号公共事件末尾等待60帧，期间玩家不能行动，约1秒）；
//   "落地触发独立开关"打开（炸弹倒计时结束）时就收起。
//   安卓：举起后默认朝玩家面朝方向（八方向）显示引导线；右下角投掷摇杆（plugins.js 虚拟按键，
//         按键名 bombThrow）按住拖动调整，拖动比例=投掷距离比例，松手扔出；
//         没拖动直接点一下=扔向默认落点；拖出去再拖回中心松手=取消。
//   由 Drill_PickThrow 的 drill_doPick 调 ex_throwGuideStart 生成；预测轨迹与
//   ex_jumpWithAngle + Drill_JumpSpeed 的跳跃公式一致，落点就是炸弹真正落地/爆炸的位置。
//=============================================================================
QJ.MPMZ.tl._throwGuide = {
    STICK_KEY: 'bombThrow',   // 安卓投掷摇杆的按键名
    DEADZONE: 0.25,           // 摇杆拖动比例低于此值：算没拖动（拖出去再拖回来=取消）
    DEFAULT_RATIO: 0.6,       // 安卓默认引导线的距离 = 投掷力 × 此值
    DOT_MAX: 12,              // 抛物线点数上限（20→12：举着时每帧少8个子弹）
    DOT_SPACING: 18,          // 点与点之间的大约弧长（像素）
    BODY: 20,                 // 被举物贴图脚底到视觉中心的高度（像素）
    // 爆炸判定半径（像素，ex_JackBomb 的 collisionBox ['C',60]），按行走图区分；不在表里的显示小落点
    BLAST: { '$JackBomb2': 60, '$iceBomb': 60, '$poisonBomb': 60 },
    SMALL_RADIUS: 18,
    DELAY: 30,                // 举起后至少 0.5 秒、且能扔了才出现
    FADE_IN: 10,              // 之后淡入的帧数
    cache: { frame: -1 },
    endCache: { frame: -1, eid: 0, val: false },
    tmp: [0, 0]
};

// 鼠标（安卓旧逻辑：最后触点）瞄准：方向/距离均从玩家碰撞框中心算起
QJ.MPMZ.tl.ex_throwAimFromPointer = function() {
    const z = $gameScreen.zoomScale() || 1;
    const ax = $gamePlayer.screenBoxXShowQJ();
    const ay = $gamePlayer.screenBoxYShowQJ();
    const bx = TouchInput.x / z;
    const by = TouchInput.y / z;
    const raw = Math.sqrt($gameMap.deltaX(ax, bx) ** 2 + $gameMap.deltaY(ay, by) ** 2) / 48;
    const max = $gamePlayer._throwPower;
    return { deg: QJ.calculateAngleByTwoPointAngle(ax, ay, bx, by), dist: Math.min(raw, max), over: raw > max };
};

QJ.MPMZ.tl.ex_throwStickPressed = function() {
    return !!Input._currentState[QJ.MPMZ.tl._throwGuide.STICK_KEY];
};

// 投掷摇杆瞄准：角度与弓箭摇杆同一套（0=上，顺时针），拖动比例映射投掷距离
QJ.MPMZ.tl.ex_throwAimFromStick = function() {
    const G = QJ.MPMZ.tl._throwGuide;
    const ratio = Math.max(0, Math.min(1, Input.getPressRatio ? Input.getPressRatio(G.STICK_KEY) : 0));
    return {
        deg: Input.getPressAngle(G.STICK_KEY),
        dist: ratio * $gamePlayer._throwPower,
        ratio: ratio,
        cancel: ratio < G.DEADZONE,
        over: false
    };
};

// 安卓默认瞄准：玩家面朝方向（DotMove 八方向，和四方向朝向对不上时用四方向）
QJ.MPMZ.tl.ex_throwAimDefault = function() {
    const p = $gamePlayer;
    const dir = p.direction();
    let d8 = dir;
    const mover = p.mover && p.mover();
    if (mover && mover.direction8) {
        const v = mover.direction8();
        const parts = { 1: [2, 4], 3: [2, 6], 7: [4, 8], 9: [6, 8] }[v];
        if (parts ? parts.includes(dir) : v === dir) d8 = v;
    }
    return {
        deg: QJ.calculateAngleByDirectionAngle(d8),
        dist: p._throwPower * QJ.MPMZ.tl._throwGuide.DEFAULT_RATIO,
        over: false,
        isDefault: true
    };
};

// 安卓松手时的瞄准：拖出去了=摇杆瞄准；从没拖出死区=默认瞄准；拖出去又拖回中心=取消(null)
QJ.MPMZ.tl.ex_throwStickResolve = function(stickAim, dragged) {
    if (stickAim && !stickAim.cancel) return stickAim;
    return dragged ? null : QJ.MPMZ.tl.ex_throwAimDefault();
};

// 投掷摇杆跟踪（炸弹和直线投掷物共用，举着东西时每帧调用一次）：
//   按住时记下瞄准；松手那一帧返回瞄准结果，没松手或拖回中心取消时返回 null
QJ.MPMZ.tl.ex_throwStickTrack = function() {
    const p = $gamePlayer;
    if (QJ.MPMZ.tl.ex_throwStickPressed()) {
        const cur = QJ.MPMZ.tl.ex_throwAimFromStick();
        p._drill_PT_stickAim = cur;
        p._drill_PT_stickHeld = true;
        if (!cur.cancel) p._drill_PT_stickDragged = true;
        return null;
    }
    if (!p._drill_PT_stickHeld) return null;
    const aim = QJ.MPMZ.tl.ex_throwStickResolve(p._drill_PT_stickAim, p._drill_PT_stickDragged);
    QJ.MPMZ.tl.ex_throwStickReset();
    return aim;
};
QJ.MPMZ.tl.ex_throwStickReset = function() {
    const p = $gamePlayer;
    p._drill_PT_stickAim = null;
    p._drill_PT_stickHeld = false;
    p._drill_PT_stickDragged = false;
};

// 当前帧应显示的瞄准（null=不显示）
QJ.MPMZ.tl.ex_throwGuideAim = function() {
    const p = $gamePlayer;
    if (p._drill_PT_throwSeqState > 0) return p._drill_PT_throwAim || null;   // 出手前摇：停在出手时的瞄准
    if ($gameMessage.isBusy()) return null;
    if ($gameSystem.isAnyWindowsOpen && $gameSystem.isAnyWindowsOpen()) return null;
    if (Utils.isMobileDevice()) {
        if (!QJ.MPMZ.tl.ex_throwStickPressed()) return QJ.MPMZ.tl.ex_throwAimDefault();
        return QJ.MPMZ.tl.ex_throwStickResolve(QJ.MPMZ.tl.ex_throwAimFromStick(), p._drill_PT_stickDragged);
    }
    return QJ.MPMZ.tl.ex_throwAimFromPointer();
};

// 预测投掷轨迹（地图绝对像素）。公式照抄 ex_jumpWithAngle + Drill_JumpSpeed.drill_JSp_jumpSet / drill_JSp_updateJump
QJ.MPMZ.tl.ex_throwPredict = function(event, aim) {
    const G = QJ.MPMZ.tl._throwGuide;
    const rad = aim.deg * Math.PI / 180;
    const vx = aim.dist * Math.sin(rad);
    const vy = -aim.dist * Math.cos(rad);
    const peak = 10 + Math.round(aim.dist) - event._moveSpeed;
    const H = peak * peak / 2 - vy / 2 + Math.round(60 + aim.dist * 8);
    const lift = event._drill_PT_is_being_lift ? event.drill_PT_liftOffset() * event.drill_PT_liftRate() : 0;
    const sx = event._realX, sy = event._realY;
    const foot = 48 - event.shiftY() - G.BODY;
    return {
        sx, sy, vx, vy, H, lift, foot,
        // 落点 = 炸弹 screenShootXQJ/YQJ（爆炸中心）
        landX: (sx + vx + 0.5) * 48,
        landY: (sy + vy + 0.5) * 48,
        // 结果写进 out（每帧 20 个点复用同一个数组，不产生垃圾）
        point(t, out) {
            out[0] = (sx + vx * t + 0.5) * 48;
            out[1] = (sy + vy * t) * 48 + foot - lift * (1 - t) - 4 * H * t * (1 - t);
            return out;
        }
    };
};

// 每帧算一次，准星和各个点共用
QJ.MPMZ.tl.ex_throwGuideState = function() {
    const G = QJ.MPMZ.tl._throwGuide;
    const c = G.cache;
    if (c.frame === Graphics.frameCount) return c;
    c.frame = Graphics.frameCount;
    c.show = false;
    c.fade = 0;
    const event = $gameMap.event($gameSystem._drill_PT_being_lift_event);
    if (!event || !$gamePlayer._drill_PT_is_lifting) return c;
    // 出现时机：举起满 DELAY 帧，且已经能扔（drill_canThrow_Normal）；出现后淡入并保持
    event._drill_PT_guideAge = (event._drill_PT_guideAge || 0) + 1;
    if (event._drill_PT_guideShownT > 0) {
        event._drill_PT_guideShownT++;
    } else if (event._drill_PT_guideAge >= G.DELAY && $gamePlayer.drill_canThrow_Normal()) {
        event._drill_PT_guideShownT = 1;
    }
    c.fade = Math.min(1, (event._drill_PT_guideShownT || 0) / G.FADE_IN);
    if (c.fade <= 0) return c;
    const aim = QJ.MPMZ.tl.ex_throwGuideAim();
    if (!aim || !(aim.dist > 0.05)) return c;
    const pr = QJ.MPMZ.tl.ex_throwPredict(event, aim);
    // 点数随弧长增减（粗略弧长 = 水平距离 + 2 倍弧高）
    const len = Math.hypot(pr.vx * 48, pr.vy * 48) + 2 * pr.H;
    c.n = Math.max(5, Math.min(G.DOT_MAX, Math.round(len / G.DOT_SPACING)));
    c.pr = pr;
    c.over = !!aim.over;
    c.show = true;
    return c;
};


QJ.MPMZ.tl.ex_throwGuideShouldEnd = function(eid) {
    const ev = $gameMap.event(eid);
    if (!ev || !$gamePlayer._drill_PT_is_lifting || $gameSystem._drill_PT_being_lift_event !== eid) return true;
    // "落地触发独立开关"已打开：炸弹倒计时结束会直接开 D 进爆炸页，这时还举在手里也收起引导
    const sw = ev._drill_PT_throw_self_switch;
    return !!(sw && $gameSelfSwitches.value([ev._mapId, eid, sw]));
};

// 每帧只算一次、所有引导子弹共用（原来每个子弹每帧 eval 一次结束条件字符串）
QJ.MPMZ.tl.ex_throwGuideEnded = function(eid) {
    const c = QJ.MPMZ.tl._throwGuide.endCache;
    if (c.frame !== Graphics.frameCount || c.eid !== eid) {
        c.frame = Graphics.frameCount;
        c.eid = eid;
        c.val = QJ.MPMZ.tl.ex_throwGuideShouldEnd(eid);
    }
    return c.val;
};

QJ.MPMZ.tl.ex_throwGuideClear = function() {
    for (const g of ['throwGuideMark', 'throwGuideDot']) {
        for (const index of $gameMap.getGroupBulletListQJ(g)) {
            const b = $gameMap.bulletQJ(index);
            if (b && !b.dead) b.setDead({ t: ['Time', 0] });
        }
    }
};

QJ.MPMZ.tl.ex_throwGuideStart = function(eid) {
    const G = QJ.MPMZ.tl._throwGuide;
    QJ.MPMZ.tl.ex_throwGuideClear();
    const event = $gameMap.event(eid);
    if (!event) return;
    event._drill_PT_guideAge = 0;
    event._drill_PT_guideShownT = 0;
    // 落点准星（地面层，压在角色下面）：大小 = 爆炸判定范围
    let radius = G.BLAST[event.characterName()];
    if (radius) {
        const leader = $gameParty.leader();
        if (leader.hasSkill(33)) radius *= 1 + leader.skillMasteryLevel(33) / 100;   // 纵火狂手套放大爆炸
    } else {
        radius = G.SMALL_RADIUS;
    }
    QJ.MPMZ.Shoot({
        img: "wst/warning_zone[16,1,5]",
        groupName: ['throwGuideMark'],
        position: [['S', 0], ['S', 0]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        // 每帧 192×192，常态外圈约 174×104（同哥雷姆砸地预警），压成正圆
        scale: [radius * 2 / 174, radius * 2 / 104],
        opacity: 0,
        z: 1,
        collisionBox: ['C', 1],
        guideEid: eid,
        existData: [],
        moveF: [[0, 0, QJ.MPMZ.tl.ex_throwGuideMarkTick]]
    });
    for (let i = 0; i < G.DOT_MAX; i++) {
        QJ.MPMZ.Shoot({
            img: "throwGuideDot",
            groupName: ['throwGuideDot'],
            position: [['S', 0], ['S', 0]],
            initialRotation: ['S', 0], imgRotation: ['F'],
            moveType: ['S', 0],
            opacity: 0,
            z: 4.5,
            collisionBox: ['C', 1],
            guideEid: eid,
            existData: [],
            moveF: [[0, 0, QJ.MPMZ.tl.ex_throwGuideDotTick, [i]]]
        });
    }
};

QJ.MPMZ.tl.ex_throwGuideMarkTick = function() {
    if (QJ.MPMZ.tl.ex_throwGuideEnded(this.data.guideEid)) { this.setDead({ t: ['Time', 0] }); return; }
    const s = QJ.MPMZ.tl.ex_throwGuideState();
    if (!s.show) { this.opacity = 0; return; }
    this.x = s.pr.landX;
    this.y = s.pr.landY;
    this.opacity = (s.over ? 0.3 : 0.6) * s.fade;
};

// 第 i 个点：沿抛物线等时间间隔排开，整体缓缓流向落点；两端淡出
QJ.MPMZ.tl.ex_throwGuideDotTick = function(i) {
    if (QJ.MPMZ.tl.ex_throwGuideEnded(this.data.guideEid)) { this.setDead({ t: ['Time', 0] }); return; }
    const s = QJ.MPMZ.tl.ex_throwGuideState();
    if (!s.show || i >= s.n) { this.opacity = 0; return; }
    const phase = (Graphics.frameCount * 0.025) % 1;
    const t = (i + phase) / s.n;
    const p = s.pr.point(t, QJ.MPMZ.tl._throwGuide.tmp);
    this.x = p[0];
    this.y = p[1];
    const edge = Math.min(1, t / 0.15, (1 - t) / 0.1);
    this.opacity = Math.max(0, edge) * (s.over ? 0.5 : 0.9) * s.fade;
};

//=============================================================================
// 直线投掷物指示线：33水馒头/35大瓶可乐/41 Fehu/42 Kenaz/45 Ehwaz（举在头顶、沿瞄准方向直线飞，撞到单位触发）
//   线由"点、点、箭头"循环组成并朝飞行方向流动；按 QJ 子弹的真实判定预测：撞墙(区域255 / 不可通行格)就停，
//   路线上第一个会被打中的单位处停下并在它脚下放落点准星；什么都打不中时画到最远飞行距离、末端渐隐。
//   PC：跟随鼠标、按左键扔；安卓：和炸弹共用投掷摇杆（默认朝面朝方向，拖动调整，松手扔，拖回中心取消）。
//   举着的子弹带 data.lineThrow 配置，由 ex_lineThrowRegister 登记并生成指示线；扔出时用 ex_lineThrowDeg 取方向。
//=============================================================================
QJ.MPMZ.tl._lineGuide = {
    N_MAX: 18,          // 一条线最多几个元素（点:箭头 = 2:1 → 最多 12 点 + 6 箭头）
    SPACING_MIN: 24,    // 元素间距下限（像素）；实际 = max(此值, 最远距离 / N_MAX)，每种道具固定不变
    SPEED: 0.8,         // 流动速度（像素/帧）
    FADE_IN: 10,
    START_FADE: 24,     // 起点附近淡入的长度（像素，压在角色身上的那段）
    END_FADE: 0.15,     // 没打中时末端淡出的比例
    MARK_PAD: 6,        // 准星半径 = 目标判定半径 + 此值
    WALL_MARK_R: 24,    // 撞墙会生效的道具（可乐）在撞墙点放的准星半径
    // 箭头不旋转贴图（最近邻放大下转任意角度会起毛断线），而是 32 个方向逐像素预画好（8×4 图集），按瞄准角度挑最近的一帧，误差 ≤5.6°
    ARROW_IMG: "throwGuideArrow[8,4,1]",
    ARROW_DIRS: 32,
    cache: { frame: -1 },
    endCache: { frame: -1, idx: -1, val: false }
};
(function() {
    const L = QJ.MPMZ.tl._lineGuide;
    const n = L.N_MAX;
    L.cache.dotX = new Array(n).fill(0); L.cache.dotY = new Array(n).fill(0); L.cache.dotA = new Array(n).fill(0);
    L.cache.arwX = new Array(n).fill(0); L.cache.arwY = new Array(n).fill(0); L.cache.arwA = new Array(n).fill(0);
})();

// 当前举着的直线投掷物子弹（没有返回 null）
QJ.MPMZ.tl.ex_lineThrowHeld = function() {
    const i = $gamePlayer._lineThrowHeld;
    if (i == null) return null;
    const b = $gameMap.bulletQJ(i);
    if (b && !b.dead && b.data && b.data.lineThrow) return b;
    $gamePlayer._lineThrowHeld = null;
    return null;
};
// 是否举着任何投掷物（虚拟按键的显示条件用：投掷摇杆显示、攻击键隐藏）
QJ.MPMZ.tl.ex_isHoldingThrowable = function() {
    return !!$gamePlayer._drill_PT_is_lifting || !!QJ.MPMZ.tl.ex_lineThrowHeld();
};

// 各道具生成举在头顶的子弹后调用：登记并生成指示线
QJ.MPMZ.tl.ex_lineThrowRegister = function(held) {
    if (!held) return held;
    $gamePlayer._lineThrowHeld = held.index;
    QJ.MPMZ.tl.ex_lineGuideStart(held);
    return held;
};

// 发射点（屏幕坐标，和 QJ 的 ['P'] / 举着的子弹位置一致）
QJ.MPMZ.tl.ex_lineThrowOrigin = function(held, out) {
    if (held.data.lineThrow.origin === 'held') {
        out[0] = held.inheritX(); out[1] = held.inheritY();
    } else {
        out[0] = $gamePlayer.screenShootXQJ(); out[1] = $gamePlayer.screenShootYQJ();
    }
    return out;
};
QJ.MPMZ.tl._lineTmp = [0, 0];

// PC 鼠标方向（和 QJ initialRotation ['M'] 同一算法：从发射点指向鼠标）
QJ.MPMZ.tl.ex_lineAimPointer = function(held) {
    const o = QJ.MPMZ.tl.ex_lineThrowOrigin(held, QJ.MPMZ.tl._lineTmp);
    const z = $gameScreen.zoomScale() || 1;
    return QJ.calculateAngleByTwoPointAngle(o[0], o[1], TouchInput.x / z, TouchInput.y / z);
};

// 举着的子弹每帧的出手判定（existData 'S' 条件，this=举着的子弹）
QJ.MPMZ.tl.ex_lineThrowTrigger = function() {
    const cfg = this.data.lineThrow;
    if (Utils.isMobileDevice()) {
        const aim = QJ.MPMZ.tl.ex_throwStickTrack();
        if (!aim || this.time <= cfg.ready) return false;
        this._throwDeg = aim.deg;
        return true;
    }
    if (this.time <= cfg.ready || !TouchInput.drill_isLeftPressed()) return false;
    this._throwDeg = QJ.MPMZ.tl.ex_lineAimPointer(this);
    return true;
};
// 扔出时的方向（各道具 Shoot 里 initialRotation:['S', 这个值]）
QJ.MPMZ.tl.ex_lineThrowDeg = function(held) {
    return held && held._throwDeg != null ? held._throwDeg : QJ.MPMZ.tl.ex_lineAimPointer(held);
};

// 沿射线预测：返回 { len, hitX, hitY, hitR }（hitR=0 表示没打中东西）。坐标为地图绝对像素
QJ.MPMZ.tl.ex_lineCast = function(ox, oy, deg, cfg, r, out) {
    const rad = deg * Math.PI / 180;
    const dx = Math.sin(rad), dy = -Math.cos(rad);
    let len = cfg.range, hitX = 0, hitY = 0, hitR = 0;
    // 1) 单位：投射物圆(半径 r)与目标判定框（圆 / 矩形）求最早接触
    for (const g of cfg.groups) {
        const list = $gameMap._groupListQJ[g];
        if (!list) continue;
        for (const id of list) {
            const ch = QJ.getCharacter(id);
            const b = ch && ch._boxBodyQJ;
            if (!b) continue;
            const cx = b.pos.x, cy = b.pos.y;
            let t, tr;
            if (b.type === 0) {
                tr = b.r;
                const R = tr + r;
                const ax = cx - ox, ay = cy - oy;
                const along = ax * dx + ay * dy;
                if (along < -R) continue;
                const perp2 = ax * ax + ay * ay - along * along;
                if (perp2 > R * R) continue;
                t = along - Math.sqrt(R * R - perp2);
            } else {
                tr = (b.w + b.h) / 4;
                const hw = b.w / 2 + r, hh = b.h / 2 + r;
                let t0 = 0, t1 = len;
                if (Math.abs(dx) < 1e-6) { if (ox < cx - hw || ox > cx + hw) continue; }
                else { let a = (cx - hw - ox) / dx, c = (cx + hw - ox) / dx; if (a > c) { const s = a; a = c; c = s; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); }
                if (Math.abs(dy) < 1e-6) { if (oy < cy - hh || oy > cy + hh) continue; }
                else { let a = (cy - hh - oy) / dy, c = (cy + hh - oy) / dy; if (a > c) { const s = a; a = c; c = s; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); }
                if (t0 > t1) continue;
                t = t0;
            }
            if (t < 0) t = 0;
            if (t < len) { len = t; hitX = cx; hitY = cy; hitR = Math.max(12, tr); }
        }
    }
    // 2) 墙：沿线步进，投射物圆碰到区域255(或不可通行格)的格子就停
    const T = 48, step = Math.max(4, r * 0.75);
    const map = $gameMap, W = map.width(), H = map.height();
    const np = cfg.np ? map._noPassBoxQJ : null;
    const blockedAt = function(s) {
        const px = ox + dx * s, py = oy + dy * s;
        const x0 = Math.floor((px - r) / T), x1 = Math.floor((px + r) / T);
        const y0 = Math.floor((py - r) / T), y1 = Math.floor((py + r) / T);
        for (let tx = x0; tx <= x1; tx++) {
            for (let ty = y0; ty <= y1; ty++) {
                if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
                const wall = np ? !np[tx][ty] : cfg.region.includes(map.regionId(tx, ty));
                if (!wall) continue;
                const nx = Math.max(tx * T, Math.min(px, tx * T + T)) - px;
                const ny = Math.max(ty * T, Math.min(py, ty * T + T)) - py;
                if (nx * nx + ny * ny < r * r) return true;
            }
        }
        return false;
    };
    for (let s = 0; s <= len; s += step) {
        if (!blockedAt(s)) continue;
        // 粗步进撞到了：在上一步和这一步之间二分，找到接触点
        let lo = Math.max(0, s - step), hi = s;
        for (let k = 0; k < 4; k++) { const mid = (lo + hi) / 2; if (blockedAt(mid)) hi = mid; else lo = mid; }
        len = hi;
        if (cfg.wallHit) { hitX = ox + dx * hi; hitY = oy + dy * hi; hitR = QJ.MPMZ.tl._lineGuide.WALL_MARK_R; }
        else hitR = 0;
        break;
    }
    out.len = len; out.hitX = hitX; out.hitY = hitY; out.hitR = hitR; out.dx = dx; out.dy = dy;
    return out;
};

// 每帧算一次，准星/点/箭头共用
QJ.MPMZ.tl.ex_lineGuideState = function() {
    const L = QJ.MPMZ.tl._lineGuide;
    const c = L.cache;
    if (c.frame === Graphics.frameCount) return c;
    c.frame = Graphics.frameCount;
    c.show = false; c.nDot = 0; c.nArw = 0; c.hitR = 0;
    const held = QJ.MPMZ.tl.ex_lineThrowHeld();
    if (!held) return c;
    const cfg = held.data.lineThrow;
    // 举满 ready 帧（能扔了）才出现，再淡入
    const fade = Math.max(0, Math.min(1, (held.time - cfg.ready) / L.FADE_IN));
    if (fade <= 0 || $gameMessage.isBusy() || ($gameSystem.isAnyWindowsOpen && $gameSystem.isAnyWindowsOpen())) return c;
    // 方向
    let deg;
    if (Utils.isMobileDevice()) {
        const p = $gamePlayer;
        const aim = QJ.MPMZ.tl.ex_throwStickPressed()
            ? QJ.MPMZ.tl.ex_throwStickResolve(QJ.MPMZ.tl.ex_throwAimFromStick(), p._drill_PT_stickDragged)
            : QJ.MPMZ.tl.ex_throwAimDefault();
        if (!aim) return c;   // 拖回中心=取消
        deg = aim.deg;
    } else {
        deg = QJ.MPMZ.tl.ex_lineAimPointer(held);
    }
    const o = QJ.MPMZ.tl.ex_lineThrowOrigin(held, QJ.MPMZ.tl._lineTmp);
    const ox = o[0] + $gameMap.displayX() * 48, oy = o[1] + $gameMap.displayY() * 48;
    const r = cfg.radius * (cfg.scaleFromHeld ? Math.abs(held.scaleX) : 1);
    const cast = QJ.MPMZ.tl.ex_lineCast(ox, oy, deg, cfg, r, c);
    const len = cast.len, hit = cast.hitR > 0;
    // 点、点、箭头的"带子"整体往前流：第 i 个元素位置 = i*间距 + 流动余量，类型按带子上的序号定
    const spacing = Math.max(L.SPACING_MIN, cfg.range / L.N_MAX);
    const u = Graphics.frameCount * L.SPEED;
    const m = Math.floor(u / spacing), frac = u - m * spacing;
    let nd = 0, na = 0;
    for (let i = 0; i < L.N_MAX; i++) {
        const s = i * spacing + frac;
        if (s > len) break;
        let a = Math.min(1, s / L.START_FADE);
        a *= hit ? Math.min(1, (len - s) / 8 + 0.4) : Math.min(1, (len - s) / (len * L.END_FADE + 1));
        const x = ox + cast.dx * s, y = oy + cast.dy * s;
        if ((((i - m) % 3) + 3) % 3 === 2) { c.arwX[na] = x; c.arwY[na] = y; c.arwA[na] = a; na++; }
        else { c.dotX[nd] = x; c.dotY[nd] = y; c.dotA[nd] = a; nd++; }
    }
    c.nDot = nd; c.nArw = na; c.deg = deg; c.fade = fade; c.show = true;
    return c;
};

QJ.MPMZ.tl.ex_lineGuideEnded = function(idx) {
    const c = QJ.MPMZ.tl._lineGuide.endCache;
    if (c.frame !== Graphics.frameCount || c.idx !== idx) {
        c.frame = Graphics.frameCount;
        c.idx = idx;
        const h = QJ.MPMZ.tl.ex_lineThrowHeld();
        c.val = !h || h.index !== idx;
    }
    return c.val;
};

QJ.MPMZ.tl.ex_lineGuideClear = function() {
    for (const g of ['lineGuideMark', 'lineGuideDot', 'lineGuideArrow']) {
        for (const index of $gameMap.getGroupBulletListQJ(g)) {
            const b = $gameMap.bulletQJ(index);
            if (b && !b.dead) b.setDead({ t: ['Time', 0] });
        }
    }
};

QJ.MPMZ.tl.ex_lineGuideStart = function(held) {
    const L = QJ.MPMZ.tl._lineGuide;
    QJ.MPMZ.tl.ex_lineGuideClear();
    // 每颗子弹都要一份新的配置：QJ.MPMZ.Shoot 会原地改写传进来的数组（如 initialRotation 的 'S' 被换成数字），
    // 共用一份的话从第二颗起初始角度变成 NaN，贴图变换全是 NaN、画不出来
    const base = () => ({
        position: [['S', 0], ['S', 0]],
        initialRotation: ['S', 0], imgRotation: ['F'],
        moveType: ['S', 0],
        opacity: 0,
        collisionBox: ['C', 1],
        guideHeld: held.index,
        existData: []
    });
    QJ.MPMZ.Shoot(Object.assign(base(), {
        img: "wst/warning_zone[16,1,5]", groupName: ['lineGuideMark'], z: 1,
        moveF: [[0, 0, QJ.MPMZ.tl.ex_lineGuideMarkTick]]
    }));
    const nDot = Math.ceil(L.N_MAX * 2 / 3), nArw = L.N_MAX - nDot;
    for (let k = 0; k < nDot; k++) {
        QJ.MPMZ.Shoot(Object.assign(base(), {
            img: "throwGuideDot", groupName: ['lineGuideDot'], z: 4.5,
            moveF: [[0, 0, QJ.MPMZ.tl.ex_lineGuideDotTick, [k]]]
        }));
    }
    for (let k = 0; k < nArw; k++) {
        QJ.MPMZ.Shoot(Object.assign(base(), {
            img: L.ARROW_IMG, groupName: ['lineGuideArrow'], z: 4.5,
            moveF: [[0, 0, QJ.MPMZ.tl.ex_lineGuideArrowTick, [k]]]
        }));
    }
};

QJ.MPMZ.tl.ex_lineGuideMarkTick = function() {
    if (QJ.MPMZ.tl.ex_lineGuideEnded(this.data.guideHeld)) { this.setDead({ t: ['Time', 0] }); return; }
    const s = QJ.MPMZ.tl.ex_lineGuideState();
    if (!s.show || !(s.hitR > 0)) { this.opacity = 0; return; }
    const R = s.hitR + QJ.MPMZ.tl._lineGuide.MARK_PAD;
    this.x = s.hitX;
    this.y = s.hitY;
    // 每帧 192×192，常态外圈约 174×104，压成正圆
    this.scaleX = R * 2 / 174;
    this.scaleY = R * 2 / 104;
    this.opacity = 0.6 * s.fade;
};
QJ.MPMZ.tl.ex_lineGuideDotTick = function(k) {
    if (QJ.MPMZ.tl.ex_lineGuideEnded(this.data.guideHeld)) { this.setDead({ t: ['Time', 0] }); return; }
    const s = QJ.MPMZ.tl.ex_lineGuideState();
    if (!s.show || k >= s.nDot) { this.opacity = 0; return; }
    this.x = s.dotX[k];
    this.y = s.dotY[k];
    this.opacity = 0.9 * s.dotA[k] * s.fade;
};
QJ.MPMZ.tl.ex_lineGuideArrowTick = function(k) {
    if (QJ.MPMZ.tl.ex_lineGuideEnded(this.data.guideHeld)) { this.setDead({ t: ['Time', 0] }); return; }
    const s = QJ.MPMZ.tl.ex_lineGuideState();
    if (!s.show || k >= s.nArw) { this.opacity = 0; return; }
    this.x = s.arwX[k];
    this.y = s.arwY[k];
    // 贴图不转，按角度挑图集里的方向帧（第 n 帧 = 顺时针 n×11.25°，0 = 尖朝上）；停掉自动播放
    if (this._dynamicBitmapRunning) this.setDBStatus(false);
    const N = QJ.MPMZ.tl._lineGuide.ARROW_DIRS;
    const n = ((Math.round(s.deg * N / 360) % N) + N) % N;
    if (this.dynamicBitmap && this.dynamicBitmap.n !== n) this.setDBFrame(n);
    this.opacity = 0.95 * s.arwA[k] * s.fade;
};

//=============================================================================
// 丢弃物举起投掷(1 号图 127 号事件「丢弃物(举起投掷)」)
//   独立物品/装备界面点「丢弃」按钮后，回到地图把这件东西举在头顶，投掷引导线照常出现，
//   扔到哪里就掉在哪里。行走图是这件东西的图标($DrillEIIconSet_图标号)。
//   东西一直留在背包里，落地那一刻才按原来的丢弃规则移出背包、在落点生成掉落物：
//     物品 = 道具界面原来的 getMapDrops+扣一个；装备 = playerdiscardsEquipment(初号机、星之门仓库上限、
//     不可删除标记都照旧)。落点放不了东西(墙里、水里、禁放区域)时弹到离落点最近、玩家走得到的格子。
//   举着时被打断(落水、死亡等清掉举物状态)：掉在当前位置；切图：事件随地图消失，东西还在背包里。
//   落地时东西已经不在背包里(举着时又打开界面用掉/装上/拖出丢弃了)：什么都不生成，不会复制。
//   举不起来(手里已有东西、游泳中、投掷禁区等)时 ex_discardThrowStart 返回 false，
//   由调用方退回原来的随机丢弃。
//=============================================================================
QJ.MPMZ.tl.DISCARD_THROW_TEMPLATE_ID = 127;
QJ.MPMZ.tl.DISCARD_THROW_HANDOFF = 5;   // 落地后留几帧再删：掉落物模板 82 号要等 4 帧才显出图标，避免中间空一下

// 0 物品 / 1 武器 / 2 护甲(与掉落物 _dropItemType 一致)，其他 -1
QJ.MPMZ.tl.ex_discardThrowItemType = function(item) {
    if (!item) return -1;
    return DataManager.isItem(item) ? 0 : DataManager.isWeapon(item) ? 1 : DataManager.isArmor(item) ? 2 : -1;
};

// 现在能不能把东西举起来(与从物品栏掏出炸弹同样的前提，另外排除手里已有东西/投掷禁区/游泳)
QJ.MPMZ.tl.ex_canStartDiscardThrow = function() {
    const p = $gamePlayer;
    if (!p || !$gameSystem || !(SceneManager._scene instanceof Scene_Map) || p.isTransferring()) return false;
    if (p._drill_PT_is_lifting || p._drill_PT_pick_wait > 0 || p._drill_PT_throw_wait > 0) return false;
    if (p._drill_PT_throwSeqState > 0 || p.drill_PT_getLiftingEvent() || QJ.MPMZ.tl.ex_lineThrowHeld()) return false;
    if (!$gameSystem._drill_PT_can_pick || !$gameSystem._drill_PT_can_throw) return false;
    if (p.drill_PT_isInThrowForbiddenArea(p._x, p._y)) return false;
    const leader = $gameParty.leader();
    if (!leader || leader._characterName === '$player_swim') return false;
    return true;
};

// 生成并举起；成功返回 true(东西仍在背包里，落地时才移出)
QJ.MPMZ.tl.ex_discardThrowStart = function(item) {
    const type = QJ.MPMZ.tl.ex_discardThrowItemType(item);
    if (type < 0 || !$gameParty.hasItem(item, false) || !QJ.MPMZ.tl.ex_canStartDiscardThrow()) return false;
    const T = QJ.MPMZ.tl.DISCARD_THROW_TEMPLATE_ID;
    if (typeof $dataSpawnMapList === 'undefined' || !$dataSpawnMapList[1] ||
        !$dataSpawnMapList[1].events[T] || !$dataSpawnMapList[1].events[82]) return false;
    // 和 310 号掏出炸弹一样：生成在玩家所在格、透明度 0，drill_doPick 认作"从物品栏掏出"直接放到手上举起
    const eid = $gameMap.spawnEventQJ(1, T, $gamePlayer._x, $gamePlayer._y, false,
        { _discardItemType: type, _discardItemId: item.id, _opacity: 0 });
    const ev = eid != null ? $gameMap.event(eid) : null;
    if (!ev) return false;
    // 生成事件的事件页是本实例独占的副本：换成这件东西的图标
    const image = '$DrillEIIconSet_' + item.iconIndex;
    for (const page of ev.event().pages) page.image.characterName = image;
    ev.setImage(image, 0);
    ev.drill_doPick();
    return true;
};

// 127 号事件并行页每帧调用：举着/举起中/飞行中就等；落地(或被打断放下)就结算
QJ.MPMZ.tl.ex_discardThrowCheck = function(eid) {
    const ev = $gameMap.event(eid);
    if (!ev || ev._erased) return;
    if (ev._discardThrowLandedAt != null) {
        if (Graphics.frameCount - ev._discardThrowLandedAt >= QJ.MPMZ.tl.DISCARD_THROW_HANDOFF) {
            $gameMap.clearSpawnEventQJ(eid);
        }
        return;
    }
    if (ev._drill_PT_is_being_lift || ev._drill_PT_pick_wait > 0 || ev._drill_PT_throw_wait > 0 ||
        ev._drill_PT_is_being_throw || ev.isJumping()) return;
    ev._discardThrowLandedAt = Graphics.frameCount;
    try {
        QJ.MPMZ.tl.ex_discardThrowLand(ev);
    } catch (error) {
        console.warn('[丢弃物投掷] 落地结算失败，东西留在背包里', error);
    }
};

QJ.MPMZ.tl.ex_discardThrowLand = function(ev) {
    const type = ev._discardItemType;
    const item = [$dataItems, $dataWeapons, $dataArmors][type]?.[ev._discardItemId];
    if (!item || !$gameParty.hasItem(item, false)) return false;
    const x = ev.centerRealX(), y = ev.centerRealY();
    if (!(x > 0) || !(y > 0)) return false;
    // 落点放不了东西：掉落物从落点弹到离落点最近、玩家走得到的格子(没有时原地，交给掉落物自己的位置检查)
    let targetPoint = null;
    if (!dingk.Loot.isDropTilePassable(Math.floor(x), Math.floor(y))) {
        const p = dingk.Loot.findReachableDropPoint(x * 48, y * 48);
        if (p) targetPoint = { x: p.x / 48, y: p.y / 48 };
    }
    // 82 号掉落物图标画在「生成坐标 + 半格」处(敌人掉落都是这样)，所以传中心 - 0.5，图标正好落在准星中心
    const at = { posX: Math.max(0.01, x - 0.5), posY: Math.max(0.01, y - 0.5), targetPoint: targetPoint };
    if (type === 0) {
        // 同道具界面原来的丢弃：getMapDrops(玩家扔下的标记，ASABA 草莓要用) + 扣一个
        const before = $gameMap._events.length;
        QJ.MPMZ.tl.ex_getEnemyDrops(undefined, item, Object.assign({ mapDrops: true, playerDiscarded: true }, at));
        const drop = $gameMap._events[before];
        if (!drop || drop._dropItemId !== item.id) return false;
        $gameParty.gainItem(item, -1);
    } else {
        // 初号机、星之门仓库上限(满了会提示并留在背包)、不可删除标记都由原函数处理
        dingk.Loot.playerdiscardsEquipment(item, at);
    }
    return true;
};

// =============================================================================
// 罐子破裂动画：1 号图 48 号遗迹罐、54 号墓穴罐摔碎时调用，代替原来的「方块粉碎[8]」。
// 序列帧是 ink-studio 预渲染的 14 帧（15 帧/秒，每帧停 4 个游戏帧，共 56 帧），透明底，每帧 128x112。
// 事件本体隐藏（序列帧读好的那一刻），原地播放碎裂；原事件页的 rangeAtk 并进这颗子弹的 existData：
// 子弹放在碰撞框中心（判定圆 C15 与原 rangeAtk 重合），第 delay 帧对 enemy/object 组各结算一次。
// 外观不是罐子（54 号随机出的裂蛋、木桶）时什么都不做并返回 false，调用处退回旧的方块粉碎 + rangeAtk。
// opts：damage（不填不结算伤害）、delay（结算帧，最早第 2 帧＝破裂当帧）、extra（ex_toEnemyAttack 的 attackData）
// =============================================================================
QJ.MPMZ.tl.POT_BREAK = {
    // img：img/projectiles 下的文件名（含 [帧数,每帧时长]）；w/h：单帧尺寸；life：播完一轮的游戏帧数
    // foot：原行走图（48x48）脚底中点落在序列帧里的位置，用来让碎裂第一帧和原罐子严丝合缝
    // looks：只有这些外观才播（Drill 锁帧序号，1 起），不写则不限
    ruins:    { img: 'pot_break_ruins[14,4]',    w: 128, h: 112, life: 56, foot: [65.5, 73] },
    catacomb: { img: 'pot_break_catacomb[14,4]', w: 128, h: 112, life: 56, foot: [67, 75], looks: [5, 8] }
};
QJ.MPMZ.tl.ex_potBreak = function (eventId, kind, opts = {}) {
    const spec = QJ.MPMZ.tl.POT_BREAK[kind];
    const ev = $gameMap.event(eventId);
    if (!spec || !ev) return false;
    if (spec.looks) {
        const seq = ev._drill_EFL_anim && ev._drill_EFL_anim.seq;
        if (!seq || !spec.looks.includes(Number(seq[0]))) return false;
    }
    const boxX = ev.screenBoxXShowQJ();
    const boxY = ev.screenBoxYShowQJ();
    // 锚点换算：子弹位置在碰撞框中心，要让行走图脚底（screenX, screenY）对上序列帧里的 foot
    const ax = (spec.foot[0] - (ev.screenX() - boxX)) / spec.w;
    const ay = (spec.foot[1] - (ev.screenY() - boxY)) / spec.h;
    // 序列帧会循环，播到最后一帧就删（time > life-2 时删，最后一帧少停 1 帧，不会闪回第一帧）
    const existData = [{ t: ['Time', spec.life - 2] }];
    if (opts.damage > 0) {
        // 子弹第一次查 existData 时 time 已是 2（Shoot 初始化会先走一帧），窗口给 3 帧；p[-1] 保证每个目标只结算一次
        const d = Math.max(2, opts.delay || 0);
        existData.push({
            t: ['G', ['"enemy"', '"object"']],
            a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [opts.damage, opts.extra || {}]],
            p: [-1, false, true],
            c: ['S', `this.time>=${d}&&this.time<=${d + 2}`]
        });
    }
    // 本场第一次摔时序列帧可能还没读完：读好再藏罐子，免得中间空一两帧（QJ 弹幕图缓存常驻，之后都是现成的）
    const sheet = ImageManager.loadProjectileQJ(spec.img);
    if (sheet.isReady()) ev.setOpacity(0);
    else sheet.addLoadListener(() => { const e = $gameMap.event(eventId); if (e) e.setOpacity(0); });
    QJ.MPMZ.Shoot({
        img: spec.img,
        position: [['S', boxX], ['S', boxY]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        anchor: [ax, ay],
        moveType: ['S', 0],
        collisionBox: ['C', 15],
        z: 'E',
        existData
    });
    return true;
};

// =============================================================================
// 果树倒下动画：1 号图 84 号果树 HP 归零时调用，代替原来的「方块粉碎[8]」。
// 序列帧直接用原行走图（$fsm_Forest_object2 第 2 行第 2 格）的像素做：断口以上 RotSprite 旋转倒下，
// 砸地后按原图像素裂成碎块弹开、树叶飘散，最后树桩和原木一起淡出。18 帧（6 列 x 3 行），每帧 352x288，
// 15 帧/秒（每帧停 4 个游戏帧，共 72 帧）。第 0 帧就是原图，换图时不会跳。
// 往远离玩家的一侧倒：序列帧画的是往右倒，玩家在树右边时左右镜像。序列帧读好的那一刻隐藏事件。
// opts：dir（1 往右 / -1 往左，不填按玩家位置）
// =============================================================================
QJ.MPMZ.tl.TREE_FALL = {
    // foot：原行走图（144x192）脚底中点落在序列帧里的位置；life：播完一轮的游戏帧数
    fruit: { img: 'tree_fall_fruit[6,3,4]', w: 352, h: 288, life: 72, foot: [80, 216] }
};
QJ.MPMZ.tl.ex_treeFall = function (eventId, kind, opts = {}) {
    const spec = QJ.MPMZ.tl.TREE_FALL[kind];
    const ev = $gameMap.event(eventId);
    if (!spec || !ev) return false;
    const left = opts.dir ? opts.dir < 0 : $gamePlayer.screenX() > ev.screenX();
    const sheet = ImageManager.loadProjectileQJ(spec.img);
    if (sheet.isReady()) ev.setOpacity(0);
    else sheet.addLoadListener(() => { const e = $gameMap.event(eventId); if (e) e.setOpacity(0); });
    QJ.MPMZ.Shoot({
        img: spec.img,
        position: [['S', ev.screenX()], ['S', ev.screenY()]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        // 锚点放在脚底，镜像时绕脚底翻转，树桩不动
        anchor: [spec.foot[0] / spec.w, spec.foot[1] / spec.h],
        scale: [left ? -1 : 1, 1],
        moveType: ['S', 0],
        collisionBox: ['C', 1],
        z: 'E',
        // 序列帧会循环，播到最后一帧就删
        existData: [{ t: ['Time', spec.life - 2] }]
    });
    return true;
};

// =============================================================================
// 恶魔房门崩塌动画：1 号图 104 号（$FallenSanctuary 第 1 格，142x196 石质门楼）被打破时调用，代替原来的「方块粉碎[8]」。
// 序列帧直接用原行走图像素做：抖一下裂开 → 门洞黑影淡掉，碎成 40 块石块向外迸、靠重力塌落（RotSprite 旋转）→
// 着地扬尘、碎石溅开 → 石块缩没、整体淡出。18 帧（6 列 x 3 行），每帧 320x272，15 帧/秒（共 72 帧）。
// 第 0 帧就是原图，换图时不会跳。序列帧读好的那一刻隐藏事件。
// =============================================================================
QJ.MPMZ.tl.GATE_CRUMBLE = {
    // foot：原行走图脚底中点落在序列帧里的位置；life：播完一轮的游戏帧数
    sanctuary: { img: 'gate_crumble_sanctuary[6,3,4]', w: 320, h: 272, life: 72, foot: [160, 224] }
};
QJ.MPMZ.tl.ex_gateCrumble = function (eventId, kind = 'sanctuary') {
    const spec = QJ.MPMZ.tl.GATE_CRUMBLE[kind];
    const ev = $gameMap.event(eventId);
    if (!spec || !ev) return false;
    const sheet = ImageManager.loadProjectileQJ(spec.img);
    if (sheet.isReady()) ev.setOpacity(0);
    else sheet.addLoadListener(() => { const e = $gameMap.event(eventId); if (e) e.setOpacity(0); });
    QJ.MPMZ.Shoot({
        img: spec.img,
        position: [['S', ev.screenX()], ['S', ev.screenY()]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        anchor: [spec.foot[0] / spec.w, spec.foot[1] / spec.h],
        moveType: ['S', 0],
        collisionBox: ['C', 1],
        z: 'E',
        // 序列帧会循环，播到最后一帧就删
        existData: [{ t: ['Time', spec.life - 2] }]
    });
    return true;
};
