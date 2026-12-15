//=============================================================================
//
//=============================================================================
/*:
 * @target MV MZ
 * @plugindesc [弹幕模板库][放在QJ-MapProjectileMZ.js下][您可自由修改]
 * @author 仇九
 *
 * @help 
 * 1.需要装有QJ-MapProjectileMZ.js时才能使用此插件，否则报错。
 * 2.此插件需要放在放在QJ-MapProjectileMZ.js下。
 * 3.您可以按照此插件中的说明（请打开此插件文件查看）来修改此插件。
 * 4.插件详细教程：
 *https://qiujiu-9.github.io
 *
 */
//=============================================================================
//
//=============================================================================

// 业力记录接口：行为在实际结算处调用，教堂按总业力计算概率。
// 各类点数集中配置。改权重只影响之后的记录，不重算历史。
QJ.MPMZ.tl.karmaActionPoints = {
    bombFishing: 1,          // 成功炸鱼
    stealCatTruck: 10,       // 成功偷窃猫车
    destroyCatTruck: 10,     // 破坏猫车
    killAsaba: 1,            // 击杀 ASABA
    feedAsabaStrawberry: 1,  // 喂给 ASABA 她珍藏的草莓（道具 122）
    pullMaidRabbitCarrot: 5, // 拔走女仆兔的胡萝卜
    killCatSlime: 5,         // 击杀猫史莱姆
    killCatMeme: 5,          // 击杀猫 meme
    breakOwnWeapon: 1,      // 自己的武器耐久归零后实际损坏
    acceptedImoutoRequest: 10 // 接受请求的判定返回 true
};

// 不占用数据库变量；旧存档未记录时为 0，首次记录才创建数据。
QJ.MPMZ.tl.getKarma = function() {
    if (typeof $gameSystem === 'undefined' || !$gameSystem) return 0;
    return $gameSystem._karmaRecord?.total || 0;
};

// 一次调用代表一次已经发生的行为。amount 可省略，省略时采用该行为的默认点数。
// 返回当前总业力。未知类型、非数字、非正数及溢出均不记录。
// 不自动去重：并行事件/多帧碰撞应在调用处确保一次成功行为只调用一次。
QJ.MPMZ.tl.recordKarma = function(action, amount) {
    const tl = QJ.MPMZ.tl;
    const total = tl.getKarma();
    if (typeof $gameSystem === 'undefined' || !$gameSystem) return total;
    if (typeof action !== 'string' ||
        !Object.prototype.hasOwnProperty.call(tl.karmaActionPoints, action)) return total;
    const points = amount === undefined ? tl.karmaActionPoints[action] : amount;
    if (!Number.isFinite(points) || points <= 0 ||
        !Number.isFinite(total + points) || total + points > Number.MAX_SAFE_INTEGER) return total;

    const data = $gameSystem._karmaRecord || { total: 0, actions: {} };
    const previous = Object.prototype.hasOwnProperty.call(data.actions, action)
        ? data.actions[action] : { count: 0, points: 0 };
    data.actions[action] = { count: previous.count + 1, points: previous.points + points };
    data.total = total + points;
    $gameSystem._karmaRecord = data;
    return data.total;
};

// 同一事件/物品实例的同一行为只结算一次，防止并行死亡页或取物回调重入。
// 标记随实例保存；新生成的实例仍可独立记录，不使用地图 ID/模板 ID 去重。
QJ.MPMZ.tl.recordKarmaOnce = function(action, target) {
    const tl = QJ.MPMZ.tl;
    const before = tl.getKarma();
    if (!target || typeof target !== 'object' ||
        Object.prototype.hasOwnProperty.call(target._karmaRecordedActions || {}, action)) return before;
    const total = tl.recordKarma(action);
    if (total > before) {
        target._karmaRecordedActions = target._karmaRecordedActions || {};
        target._karmaRecordedActions[action] = true;
    }
    return total;
};

// 返回教堂中 _appearingDemonIsShione 为 false 的概率（0～1）。
QJ.MPMZ.tl.getKarmaChurchChance = function() {
    const karma = QJ.MPMZ.tl.getKarma();
    return karma > 66 ? Math.min(1, 0.3 + (karma - 66) * 0.005) : 0;
};

// 返回副本，便于调试/显示各类累计次数和点数，修改副本不会改变存档。
QJ.MPMZ.tl.getKarmaRecords = function() {
    const actions = {};
    const saved = typeof $gameSystem !== 'undefined' && $gameSystem
        ? $gameSystem._karmaRecord?.actions : null;
    for (const action of Object.keys(QJ.MPMZ.tl.karmaActionPoints)) {
        const entry = saved && Object.prototype.hasOwnProperty.call(saved, action)
            ? saved[action] : null;
        actions[action] = { count: entry?.count || 0, points: entry?.points || 0 };
    }
    return { total: QJ.MPMZ.tl.getKarma(), actions };
};

// 被漩涡吸引
QJ.MPMZ.tl.constantlyDrawnToWhirlpoolCenter = function(extra={}, args) {
    if (extra.drawn) {
        const isPlayer = args.target instanceof Game_Player;
        const isEvent  = args.target instanceof Game_Event;
        if (isPlayer || isEvent) {
            if (args.target._Drill_ECE.playing_type === "空中飘浮" || args.target.isJumping()) return;
            const ev = $gameMap.event(this.data.extra);   
            if (ev) {
                const far = args.target.calcFar(ev);        
                if (far > 0.10) {    // 还没到中心才拉
                    let deg = args.target.calcDeg(ev);      
                    deg += 45;                           // 想"螺旋吸入"而非直线，就加个切向偏移
                    const dpf = 0.02 + (1 - Math.min(far/3.75, 1)) * 0.06;  
                    args.target.mover().dotMoveByDeg(new Degree(deg), dpf);
                } else {
                    // 被吸入中心
                    if (isPlayer) {
                        ev.steupCEQJ(3, {lockFlow: true});
                        this.setDead({ t: ["Time", 0] });
                    }
                }
            }
        }
        return;
    }

    if (!this || args) return;
	QJ.MPMZ.Shoot({
		img: ['A', 125, -1], 
        extra: this._eventId,
		position: [['E',0],['E',0]],
		initialRotation: ["S", 0],
		imgRotation: ["S", 0],
		moveType: ['S',0],
		opacity: 1,
        z:'E',
        collisionBox:['E', 240, 196],
		scale: [1.2, 0.96],		 
		existData: [ 
			{t:['P'], a:['F', QJ.MPMZ.tl.constantlyDrawnToWhirlpoolCenter, [{drawn: true}]], p: [-1, true, true], c: ['T', 0, 1, true] },
            {t:['G', ['"enemy"', '"object"']], a:['F', QJ.MPMZ.tl.constantlyDrawnToWhirlpoolCenter, [{drawn: true}]], p: [-1, true, true], c: ['T', 0, 1, true] },
		],
	});
};

Game_System.prototype.hmsToMs = function(txt) {
  const m = String(txt).trim().match(/^(\d+):([0-5]\d):([0-5]\d)(?:[.,](\d{1,3}))?$/);
  if (!m) return 0;                 // 不匹配就返回 NaN
  const h   = +m[1], mi = +m[2], s = +m[3];
  const frac = m[4] || '';            // 小数部分（0~3位）
  const ms = frac ? +(frac + '000').slice(0,3) : 0; // 补足到毫秒
  return (h*3600 + mi*60 + s) * 1000 + ms;
};


// 计算玩家游玩时长
Game_System.prototype.truePlaytimeText = function(initialize, NoSeconds) {

	let start = $gameSystem?._startTime || 0;
	let playTime = $gameSystem._framesOnSave * 1000;
	if (initialize) {
		playTime = initialize;
	}
	// 尝试获取记录值
	if (!initialize && typeof $gameVariables.value(8) === 'string') {
        playTime = this.hmsToMs($gameVariables.value(8));
	}	
		
    let ms = playTime + (Math.round(performance.now()) - start);
	
    const h = Math.floor(ms / 3600000); ms %= 3600000;
    const m = Math.floor(ms / 60000);   ms %= 60000;
    const s = Math.floor(ms / 1000);    const cs = Math.floor((ms % 1000) / 10); // 厘秒
    const HH = String(h).padStart(2,'0'), MM = String(m).padStart(2,'0');
    const SS = String(s).padStart(2,'0');
    let text = `${HH}:${MM}:${SS}`;
	if (NoSeconds) {
		text = `${HH}:${MM}`;
	}
	if (initialize || NoSeconds) {
		return text;
	}
	$gameSystem._startTime = Math.round(performance.now());
	$gameVariables.setValue(8, text);
	
};

Game_Event.prototype.dotRegionId = function() {
        return $gameMap.regionId(Math.floor(this.centerRealX()), Math.floor(this.centerRealY()));
};

Game_System.prototype.isAnyWindowsOpen = function() {
    return $gameSystem.isMapSelectEquipOpen() || $gameSystem.isMapSelectSkillOpen() || $gameMessage.isItemChoice();
};

// RPG场景通用生成物件
QJ.MPMZ.tl.generateAdventureMapRegularObjects = function() {
	let mapId         = $gameMap.mapId();
	let daily         = false;
	let rainyCreation = false;
	
	if ($gameSelfVariables.value([mapId, 1, 'rainyCreation']) > 0 ) {
		rainyCreation = true;
		$gameSelfVariables.setValue([mapId, 1, 'rainyCreation'], 0);
	}
	
	if ($gameSelfVariables.value([mapId, 1, 'day']) < $gameSystem.day()) {
		daily   = true;
		let day = $gameSystem.day();
		$gameSelfVariables.setValue([mapId, 1, 'day'], day);	
	}
	
	if ([15,29,30,31,32,35,39,41,42,43].includes(mapId)) {
	    // 迷失森林
	    if (daily) {
		   // 生成G
	       let num = 1 + Math.randomInt(5);
		   if (Math.random() > 0.3) QJ.SE.spawnRegionNum(1,16,[0],num,true);
		   // 不可名状系列(成员等概率,见 QJ.MPMZ.tl.ex_unnameableSpawn.members;黑猫暂时撤下,目前只有 M³):1/3 几率直接生成 1 只
		   QJ.MPMZ.tl.ex_unnameableDailySpawn?.();
		   if (mapId === 43)  QJ.MPMZ.tl.ex_chahuiExpress({commonOccurrence:true});
		}
        // 生成草丛
        window.ShiroinTallGrass?.start();
        // 不可名状系列(目前只有 M³):玩家在草里走动时有几率从草里召唤出来
        QJ.MPMZ.tl.ex_unnameableStartGrassSummon?.();
	}
	
};

// 浅层遗迹迷宫坑洞生成
QJ.MPMZ.tl.ex_LabyrinthScenePreload = function() {

	if (!Utils.isMobileDevice()) {
    var regionArray1 = [];
    var regionArray2 = [];
    for (var y = 0; y < $dataMap.height; y++) {
        for (var x = 0; x < $dataMap.width; x++) {
            if ($gameMap.regionId(x, y) === 214) {
                regionArray1.push({ x: x, y: y });
            }
            if ($gameMap.regionId(x, y) === 215) {
                regionArray2.push({ x: x, y: y });
            }
        }
    }

    for (var i = 0; i < regionArray1.length; i++) {
        var pos = regionArray1[i];
        var name = "window_lay_c" + i;
        var xx = pos.x; 
        var yy = pos.y + 0.3; 
        $gameScreen._particle.particleSet(0, name, 'tilemap', 'window_lay_c', 'above', xx, yy);
    }


    for (var i = 0; i < regionArray2.length; i++) {
        var pos = regionArray2[i];
        var name = "light_orange_c" + i;
        var xx = pos.x;
        var yy = pos.y + 0.4;
        $gameScreen._particle.particleSet(0, name, 'tilemap', 'light_orange_c', 'below', xx, yy);
     }
	}

    QJ.MPMZ.Shoot({
        position: [['Map', 10], ['Map', 55]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.4, 0.85],
        collisionBox: ['R', 248, 65],
        existData: [
            { t: ['G', ['"enemy"', '"object"']], a: ['C', 133, [4, 0, 0]], p: [-1, false, true], c: ['T', 0, 4, true] },
            { t: ['B', ['playerFeet']], a: ['C', 133, [28, 7, 30]], p: [-1, false, true], c: ['T', 0, 15, true] }
        ]
    });
	
    QJ.MPMZ.Shoot({
        img: "null1",
        position: [['Map', 8], ['Map', 28]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.5, 0.7],
        collisionBox: ['R', 96, 96],
        existData: [
            { t: ['G', ['"enemy"', '"object"']], a: ['C', 133, [4, 0, 0]], p: [-1, false, true], c: ['T', 0, 4, true] },
            { t: ['P'], a: ['C', 133, [28, 4, 10]], p: [-1, false, true], c: ['T', 0, 15, true] }
        ]
    });

    QJ.MPMZ.Shoot({
        img: "null1",
        position: [['Map', 7], ['Map', 29]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.3, 0.75],
        collisionBox: ['R', 75, 120],
        existData: [
            { t: ['G', ['"enemy"', '"object"']], a: ['C', 133, [4, 0, 0]], p: [-1, false, true], c: ['T', 0, 4, true] },
            { t: ['P'], a: ['C', 133, [28, 4, 10]], p: [-1, false, true], c: ['T', 0, 15, true] }
        ]
    });

    QJ.MPMZ.Shoot({
        img: "null1",
        position: [['Map', 11], ['Map', 28]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.5, 3.2],
        collisionBox: ['R', 200, 8],
        existData: [
            { t: ['G', ['"enemy"', '"object"']], a: ['C', 133, [4, 0, 0]], p: [-1, false, true], c: ['T', 0, 4, true] },
            { t: ['P'], a: ['C', 133, [28, 4, 10]], p: [-1, false, true], c: ['T', 0, 15, true] }
        ]
    });

    QJ.MPMZ.Shoot({
        img: "null1",
        position: [['Map', 12], ['Map', 30]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.05, 14],
        collisionBox: ['R', 54, 1],
        existData: [
            { t: ['G', ['"enemy"', '"object"']], a: ['C', 133, [4, 0, 0]], p: [-1, false, true], c: ['T', 0, 4, true] },
            { t: ['P'], a: ['C', 133, [28, 4, 10]], p: [-1, false, true], c: ['T', 0, 15, true] }
        ]
    });

    QJ.MPMZ.Shoot({
        img: "null1",
        position: [['Map', 59], ['Map', 45]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.05, 0.5],
        collisionBox: ['R', 54, 118],
        existData: [
            { t: ['G', ['"enemy"', '"object"']], a: ['C', 133, [4, 0, 0]], p: [-1, false, true] },
            { t: ['P'], a: ['C', 133, [5, 40, 23]], p: [-1, false, true], c: ['T', 0, 15, true] }
        ]
    });

    QJ.MPMZ.Shoot({
        img: "null1",
        position: [['Map', 56], ['Map', 35]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        collisionBox: ['R', 600, 500],
        existData: [
            { t: ['G', ['"enemy"', '"object"']], a: ['C', 133, [5, 40, 23]], p: [-1, false, true], c: ['T', 0, 15, true] },
            { t: ['P'], a: ['C', 133, [5, 40, 23]], p: [-1, false, true], c: ['T', 0, 15, true] }
        ]
    });
};


// 地图转场演出
QJ.MPMZ.tl.ex_mapThemeNameFadeIn = async function() {

    const mapId = $gameMap.mapId();
    const mapInfo = $dataMapInfos[mapId];
    const mapName = mapInfo.name;

    if (mapName.includes($gameVariables.value(88))) {
		// 同主题地图立即显示右上角地图名并跳过演出
        QJ.MPMZ.tl.ex_mapThemeNameDisplay();
        return;
    }

    // 每天最多播放一次特殊转场CG
    let transitionCG = false;
    if (!$gameSelfSwitches.value([mapId, 1, 'S'])) {
		$gameSelfSwitches.setValue([mapId, 1, 'S'], true);
        transitionCG = true;
    }

    const MAP_IMAGE_MAP = [
        { mapName: '冒険の遊歩道',        key: 'AdventurersPathway' },
        { mapName: '遗迹迷宫',           key: 'ShallowRuinsLabyrinth' },
        { mapName: '遗忘的墓穴',         key: 'ForgottenCatacombe' },
        { mapName: '遺跡の森',            key: 'ForestofRuins' },
        { mapName: '迷いの森',            key: 'AbandonedForest' },
        { mapName: '開発中エリア',         key: 'ExcavationSite' },
        { mapName: '堕落の聖堂',          key: 'TheFallenChurch' },
        { mapName: '不思議な隙間',        key: 'fushiginasukima' },
        { mapName: '大焦熱溶岩帯',        key: 'ScorchingLavaZone' },
        { mapName: '星之门',             key: 'DoorofStar' },
		{ mapName: '尼伯龙根',           key: 'Nibelungen' },
        { mapName: '摩訶不思議の国',      key: 'MakaFushigiWonderland' }
    ];

    let target = null;
    for (const entry of MAP_IMAGE_MAP) {
        if (mapName.includes(entry.mapName)) {
            target = entry.key;
            break;
        }
    }

    // 尼伯龙根特殊处理
    if (mapName.includes('尼伯龙根')) {
        const sw = $gameSelfVariables.value([mapId, 14, 'switch']);
         target = sw > 0 ? 'AbandonedForest' : 'Nibelungen';
    }
    if (!target) return;

    // 检查是否存在CG图像来决定演出风格
    const fileName = `${target}CG.rpgmvp`;
    const exists = await QJ.MPMZ.tl.checkPictureExists(
        ['img', 'projectiles', 'map_name'],
        fileName
    );
	if (exists && transitionCG) {
	    QJ.MPMZ.tl.showMapNameWithCGEffect(target);
	    return;
	}

  let fontFace = "MPLUS2ExtraBold";
  if (![0,1,2,12].includes(ConfigManager.language))  fontFace = DrillUp.g_DFF_fontFace;
  let textArray = window.systemFeatureText && window.systemFeatureText[target];
  if (!textArray) return;
    // 播放音效
  AudioManager.playSe({
        name: 'サウンドロゴ　クール系　ファーン',
        volume: 90,
        pitch: 100,
        pan: 0
  });  
  
  let BulletText = textArray.mapName;
  if (!BulletText.includes('-')) BulletText = ` -${BulletText}- `;
	  QJ.MPMZ.Shoot({	  
		  img: ['T', {
				text: BulletText,
				arrangementMode: 0,
				textColor: "#fffef2",
				fontSize: 100,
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
				shadowBlur: 8,
				shadowColor: "#000000",
				shadowOffsetX: 0,
				shadowOffsetY: 0
		  }],
		  position: [['S', 480], ['S', 50]],
		  groupName: ['MapName'],
		  initialRotation: ['S', 0],
		  imgRotation: ['F'],
		  opacity: '0|0~120/1~60|1~120/0',
		  moveType: ['S', '0'],
		  z: 'A',
		  scale: 0.5,
		  onScreen: true,
		  anchor: [0.5, 0],         
		  existData: [
				  { t: ['Time', 300] }		  
		  ],  
	  }); 
	  return; 
};

// TOP 临时演出层：在场景中覆盖 HUD / 窗口，空闲时不挂载、不更新。
(() => {
    const createExtra = Spriteset_Map.prototype.createBulletQJExtra;
    Spriteset_Map.prototype.createBulletQJExtra = function(index, type, data, sprite) {
        if (data.data.z !== 'TOP') {
            return createExtra.apply(this, arguments);
        }
        if (!this._qjTopLayer) {
            const spriteset = this;
            const layer = this._qjTopLayer = new Sprite();
            layer.interactiveChildren = false;
            // 保留 A 层原有的地图缩放/位移，现有 CG 与文字坐标无需改算。
            layer.position.copyFrom(spriteset.position);
            layer.scale.copyFrom(spriteset.scale);
            layer.update = function() {
                this.position.copyFrom(spriteset.position);
                this.scale.copyFrom(spriteset.scale);
                // 子弹结束时会移除自身，快照避免跳过紧邻的下一张贴图。
                for (const child of this.children.slice()) child.update();
                if (this.children.length === 0) {
                    spriteset._qjTopLayer = null;
                    this.destroy();
                }
            };
            SceneManager._scene.addChild(layer);
        }
        this._qjTopLayer.addChild(sprite);
    };

    const findContainer = Spriteset_Map.prototype.findBulletContainerQJ;
    Spriteset_Map.prototype.findBulletContainerQJ = function(index) {
        if ($gameMap.bulletQJ(index)?.data?.z === 'TOP') {
            return this._qjTopLayer;
        }
        return findContainer.apply(this, arguments);
    };

    // ClearAll 会先重置子弹数据，这里只销毁对应的显示层。
    const clearAll = Spriteset_Map.prototype.clearAllBulletMPMZ;
    Spriteset_Map.prototype.clearAllBulletMPMZ = function() {
        clearAll.apply(this, arguments);
        if (this._qjTopLayer) {
            this._qjTopLayer.destroy();
            this._qjTopLayer = null;
        }
    };

    const terminate = Scene_Map.prototype.terminate;
    Scene_Map.prototype.terminate = function() {
        const layer = this._spriteset?._qjTopLayer;
        const mapCG = this._mapThemeCGTimer || layer?.children.some(
            sprite => sprite.data.data?.groupName?.includes('mapThemeCG')
        );
        clearTimeout(this._mapThemeCGTimer);
        this._mapThemeCGTimer = null;
        if (layer) {
            for (const sprite of layer.children) {
                if (!sprite.data.deadOver) sprite.data.destroy();
            }
            this._spriteset._qjTopLayer = null;
            layer.destroy();
        }
        // TOP 也用于死亡演出，不能把该流程的暂停状态当成地图 CG 解锁。
        if (mapCG) {
            Zzy.TWF.ToTheWorld(false);
            $gameTemp._waitForPerformanceEnd = false;
        }
        terminate.apply(this, arguments);
    };
})();

// 带有CG的地图名演出效果
QJ.MPMZ.tl.showMapNameWithCGEffect = function(imgName) {
        const scene = SceneManager._scene;
        $gameTemp._waitForPerformanceEnd = true;
        let finalImgPath = `map_name/${imgName}CG`;
		let needText = true;
		Zzy.TWF.ToTheWorld(true);
		
		let waitTime  = 1;
		let mapName = window.systemFeatureText?.[imgName]?.mapName ?? '';
        let mapDescription = window.systemFeatureText?.[imgName]?.mapDescription;
		if (!mapDescription) needText = false;
        let fontFace      = "MPLUS2ExtraBold";
		let fontFace2     = "Kaisei Decol";
		
		if (!chahuiUtil.checkFontLoaded(fontFace) && needText) {
		    Graphics._createFontLoader(fontFace);
		    waitTime = 150;
		}		

		if (imgName === "TheFallenChurch") {
            if (!$gameTemp._appearingDemonIsShione) {
                finalImgPath = "map_name/ThePureChurchCG";
                mapName = window.systemFeatureText?.["ThePureChurch"]?.mapName ?? '';
                mapDescription = window.systemFeatureText?.["ThePureChurch"]?.mapDescription;
            }
            // 第一次进入
            if ($gameSelfVariables.value([1, 104, 'bossBattleUnlocked']) <= 1) {
                finalImgPath = "map_name/TheChurchCG";
            }
        }

		clearTimeout(scene._mapThemeCGTimer);
		scene._mapThemeCGTimer = setTimeout( () => {
            scene._mapThemeCGTimer = null;
			// 播放转场CG
			let moveSpeed = 0;
			//if (imgName == "ShallowRuinsLabyrinth") moveSpeed = 0.3;
			const CG = QJ.MPMZ.Shoot({
				groupName: ['mapThemeCG'],
				img: finalImgPath,
				position: [['S', 0], ['S', 0]],
				initialRotation: ['S', 0],
				imgRotation: ['F'],
				scale: 0.5,
				opacity: '0|1~180|1~60/0',
				onScreen: true,
				anchor: [0, 0],
				moveType: ['S', moveSpeed],
				existData: [
					{ t: ['Time', 240], a: ['F', QJ.MPMZ.tl.ex_mapThemeNameDisplay] }
				],
				moveF: [
					[60, 0, QJ.MPMZ.tl.ex_mapThemeNameCheckIfNeedSkipped]
				],
				deadJS:[
				   'Zzy.TWF.ToTheWorld(false);$gameTemp._waitForPerformanceEnd = false;'
				],
				z: 'TOP'
			});

            // 播放地图名
            if (!needText) return;			
		    const wb = new Window_Base(0, 0, 0, 0);
            chahuiUtil.gainAchievementFullscreenEffect({
                z: 'TOP',
                text1: wb.convertEscapeCharacters(` ${mapName} `),
                text2: wb.convertEscapeCharacters(` ${mapDescription} `),
                fileName: `map_name/${imgName}CGtext`,
                fontFace,
                fontFace2, 
                opacity: 0.6,
                // 地图名沿用固定尺寸，180 帧开始淡出、210 帧完全透明。
                startScale: 1,
                fadeDuration: 210,
                textColor: '#ffffff',
                imgY:  485,
                posY1: 550, 
                posY2: 625,
                fontSize: 55,
                fontSize2: 20,
                waitTime: 60,
                duration: 240
            });
		}, waitTime);
};




// 检测是否需要跳过转场CG演出
QJ.MPMZ.tl.ex_mapThemeNameCheckIfNeedSkipped = function() {

   if ( TouchInput.drill_isLeftPressed() || TouchInput.drill_isLeftTriggered() ) {
	   
	   if ($gameMap.getGroupBulletListQJ('mapThemeName').length > 0) {
		  let bid = $gameMap.getGroupBulletListQJ('mapThemeName')[0];
          let bullet = $gameMap._mapBulletsQJ[bid];
		  bullet.setDead({ t: ["Time", 0], d: [0, 30] });
	   }
	   
	   this.setDead({ t: ["Time", 0], d: [0, 30] , a:['F',QJ.MPMZ.tl.ex_mapThemeNameDisplay] });
   }
	
};

// 右上角显示地图名
QJ.MPMZ.tl.ex_mapThemeNameDisplay = function() {
  const mapId = $gameMap.mapId();
  if (!mapId || !$dataMapInfos[mapId]) return;

  const localizedName = window.systemFeatureText?.minimapName?.[String(mapId)];
  const text = Array.isArray(localizedName) ? localizedName.join("") : localizedName;
  if (!text) return;

  QJ.MPMZ.tl._imoutoUtilSceneNameDisplay(String(text));
};

//=============================================================================
//增益状态
//=============================================================================


QJ.MPMZ.tl.ex_playerRegenerationBullet = function() {
	
QJ.MPMZ.Shoot({
groupName:['playerRegeneration'],
img:"回復γ[6,10,1]",
position:[['P'],['P']],
initialRotation:['S',0],
imgRotation:['F'],
blendMode:1,
scale:[0.75,0.75],
anchor:[0.55,0.6],
moveType:['B',-1],
collisionBox:['C',1],
existData:[ 
{t:['SW',105,false],d:[0,30]},
],
moveF:[[60,60,QJ.MPMZ.tl.ex_playerRegeneration]],
});	

}

QJ.MPMZ.tl.ex_playerRegeneration = function() {	

let heal = Math.round(100 * $gameParty.leader().hrg);
$gameParty.leader().gainHp(heal);

heal = heal.toString();
    QJ.MPMZ.Shoot({
     img:['T',heal,0,'#06ff00',12],
     position:[['P'],['P']],initialRotation:['S',0],
     imgRotation:['F'],opacity:'0|1~90/0',
     moveType:['S','0|1~90/0.1~999|0.1'],
     existData:[	
     {t:['Time',90]},
        ],       
    });
}


// 让子弹退出某个分组：同时改分组索引与 data.groupName（子弹进存档，读档后分组也保持一致）。
// 用于元素属性等“失效后不再参与判定”的场景；Shooter_ArcRange 等会深拷贝 data，可逐颗修改。
QJ.MPMZ.tl.ex_leaveBulletGroup = function(bullet, groupName) {
    const groups = bullet?.data?.groupName;
    if (!Array.isArray(groups) || !groups.includes(groupName)) return;
    $gameMap.deleteMapBulletsNameQJ(bullet.index, [groupName]);
    bullet.data.groupName = groups.filter(name => name !== groupName);
};

// 元素反应：ice 组子弹吸收火源热量（this 为冰弹），返回未被抵消的剩余热量。
// 冷量取发射时写入的 data.iceCold（寒冰喷射、冰雾等来源各自按伤害换算并取整），剩余量记在 _iceCold；
// 耗尽后标记 _iceQuenched、停发 data.iceParticleId 的粒子并退出 ice 组，各来源据此停止伤害等后续效果。
QJ.MPMZ.tl.ex_iceAbsorbHeat = function(heat) {
    if (this._iceQuenched) return heat;
    if (this._iceCold === undefined) this._iceCold = this._iceColdMax = this.data.iceCold || 0;
    const absorbed = Math.min(this._iceCold, heat);
    this._iceCold -= absorbed;
    if (this._iceCold <= 0) {
        this._iceQuenched = true;
        const particle = $gameScreen?._particle;
        const particleId = this.data.iceParticleId;
        if (particle && particleId && particle._data[particleId]) particle.particleClear(particleId, false);
        QJ.MPMZ.tl.ex_leaveBulletGroup(this, 'ice');
    }
    return heat - absorbed;
};

//=============================================================================
// 冰与水：ice 组子弹（寒冰喷射、冰雾、冰箭）碰到地图水面（region 8/88）时，把水面冻成玩家可以走的冰面。
//   冰弹会和水面图块碰撞并被消耗：每格水面有 hp 点"冰量"，子弹碰到一格水面，就把自己此刻的冷量（iceCold，被火抵消后按剩余）
//   喂给这一格，最多喂到这一格满；冷量用完的子弹按 ex_iceAbsorbHeat 的惯例熄灭（停发粒子、退出 ice 组，不再伤人）；
//   冷量有富余（一团冷量够冻好几格的冰雾）就继续喂碰到的下一格。
//   某格累积满 hp 就冻结：用 DynamicRegionId 临时把该格 region 改成 0（不进存档、换图自动复原，玩家不再游泳），
//   并铺上一块冰面（PixelFX water-ice，起不来时退回 waterIceTile 贴图）；实心存在 solidFrames 帧，再融化 fadeFrames 帧，之后撤销覆盖、恢复为水面。
//   冰面是俯视的方块：顶面占满这一格，半透明，看得见下面的水；layerOrder 让 Y 大的（同行 X 大的）画在上面。
//   下方的前脸（water-ice-edge）表示厚度。顶面透明盖不住它，所以它是另一颗子弹，只留在南边没有冰的格子下面（refreshEdge）。
//   不给每格水面放事件：只有被打到过的格子才在 $gameMap.chahuiMapTemp.waterFreezeTiles 里记账（只在当前地图有效，
//   key=y*65536+x，值 {hp, at}），冰量随时间回落，回落为 0 就删除。
//=============================================================================
QJ.MPMZ.tl.ex_waterFreeze = {
    terrain: 'water',
    tileImage: 'waterIceTile',
    iceFx: 'water-ice',         // 冰面的 PixelFX；没有它就用 tileImage 贴图
    icePeriod: 4,               // 花纹每 4×4 格重复一次，种子 = 列 + 4 × 行，跨格连续（与 src/water-ice.js 的 PERIOD 一致）
    floorGroup: 'frozenWater',
    floorRegion: 0,
    hp: 100,                    // 一格水面结冰所需的冰量
    regenPerFrame: 100 / 180,   // 没被冻的格子每帧回落的冰量（约 3 秒回落满）
    solidFrames: 600,           // 冰面实心存在的帧数（10 秒），期间玩家可以走
    fadeFrames: 60,             // 之后淡出的帧数；淡出期间仍可走，结束时恢复为水面
    coldRate: 1,                // 子弹冷量折算成冰量的倍率
    // 冻结率补正：冰弹的冷量只由伤害换算，冻结率高的武器（霜月 50%，寒冰杖 10%）在结冰上再乘 1 + 冻结率 × 此值。
    // 取 6 时霜月 ×4.0、寒冰杖 ×1.6；火焰对冲用的 iceCold 本身不变。
    // 冰爆熟练度（65号技能，每级 +20%）已经算在元素雾、冰箭、寒冰喷射的 iceCold 里（WeaponEffects.js 冰元素的 masteryScale），与此处相乘。
    freezeRateBonus: 6,

    isTerrain(region) {
        return QJ.MPMZ.tl.ex_waterRegionIds.includes(region);
    },

    // 当前地图的记账表（随地图切换重置；$gameMap 会进存档，所以只放数字，elapsed 取非负防止读档后时间戳错乱）。
    book() {
        const temp = $gameMap.chahuiMapTemp || ($gameMap.chahuiMapTemp = {});
        const key = this.terrain + 'FreezeTiles';
        return temp[key] || (temp[key] = {});
    },

    // 由 system 监听器逐帧调用：水面与熔浆共用一次冰弹扫描，按距离分配同一份冷量。
    update() {
        const ids = $gameMap.getGroupBulletListQJ('ice');
        if (ids.length === 0) return;
        const tileWidth = $gameMap.tileWidth(), tileHeight = $gameMap.tileHeight();
        const bullets = $gameMap._mapBulletsQJ;
        const water = QJ.MPMZ.tl.ex_waterRegionIds;
        const lavaMap = $dataMap.note.includes('<Lava Terrain>');
        const tileBox = this.tileBox || (this.tileBox = QJ.SAT.box(0, 0, ['R', tileWidth, tileHeight]));
        for (const id of ids) {
            const bullet = bullets[id];
            if (!bullet || bullet.dead || bullet._iceQuenched || !bullet.QJBody || !bullet.data ||
                typeof bullet.getJudgeBoxAABB !== 'function') continue;
            // 元素雾出现前只有 1px 的占位判定，换上真正的判定区后才算。
            if (bullet.data.mistBox && bullet.data.collisionBox !== bullet.data.mistBox) continue;
            if (!((bullet._iceCold ?? bullet.data.iceCold) > 0)) continue;
            const body = bullet.QJBody;
            const area = bullet.getJudgeBoxAABB(body);
            const touched = [];
            for (let x = area.startX; x < area.endX; x++) {
                for (let y = area.startY; y < area.endY; y++) {
                    const region = $gameMap.regionId(x, y);
                    const terrain = water.includes(region) ? QJ.MPMZ.tl.ex_waterFreeze
                        : lavaMap && region === 250 ? QJ.MPMZ.tl.ex_lavaFreeze : null;
                    if (!terrain) continue;
                    QJ.SAT.setPostion(tileBox, x * tileWidth + tileWidth / 2, y * tileHeight + tileHeight / 2);
                    QJ.SAT.judge(body, tileBox);
                    if (QJ.SAT.sat.result) touched.push({x, y, terrain, d: Math.hypot(body.pos.x - tileBox.pos.x, body.pos.y - tileBox.pos.y)});
                }
            }
            touched.sort((a, b) => a.d - b.d);
            for (const {x, y, terrain} of touched) {
                terrain.feed(bullet, x, y);
                if (bullet._iceQuenched) break;
            }
        }
    },

    // 冰弹发射时的冻结率：寒冰喷射写在 hitStatusRates[9]，元素雾 mistRate，冰箭 arrowRate.ice（旧存档的冰箭只有 arrowChance.ice）；
    // 没写的（敌人的冰弹等）按 0。冰箭的 arrowChance 已含几率加成，不能当冻结率用。
    freezeRateOf(bullet) {
        const data = bullet.data;
        return Number((data.hitStatusRates && data.hitStatusRates[9]) ?? data.mistRate ??
            (data.arrowRate && data.arrowRate.ice) ?? (data.arrowChance && data.arrowChance.ice)) || 0;
    },

    // 冰弹把冷量喂给 (x, y) 这格水面：最多喂到这一格满，返回这一格是否因此冻结。
    feed(bullet, x, y) {
        if (!this.isTerrain($gameMap.regionId(x, y))) return false;
        // 事件占据的图块不参与水面结冰；穿透事件也阻挡，已消除事件除外。
        if ($gameMap.eventsXy(x, y).some(event => !event._erased)) return false;
        const now = Graphics.frameCount;
        const book = this.book();
        const key = y * 65536 + x;
        const tile = book[key];
        const stored = tile ? Math.max(0, tile.hp - Math.max(0, now - tile.at) * this.regenPerFrame) : 0;
        // 每点冷量折成多少冰量 = 全局倍率 × 冻结率补正；需要的冷量 = 缺的冰量 ÷ 折算倍率。
        // ex_iceAbsorbHeat 扣掉子弹的冷量，返回没吸收完的部分。
        const scale = this.coldRate * (1 + this.freezeRateOf(bullet) * this.freezeRateBonus);
        const wanted = (this.hp - stored) / scale;
        const absorbed = wanted - QJ.MPMZ.tl.ex_iceAbsorbHeat.call(bullet, wanted);
        const total = stored + absorbed * scale;
        if (total < this.hp - 1e-9) {
            book[key] = {hp: total, at: now};
            return false;
        }
        delete book[key];
        return this.freeze(x, y);
    },

    // 当前地图上冻着的格子：key → 冰面弹幕的 index（同样随地图切换重置）。
    floors() {
        const temp = $gameMap.chahuiMapTemp || ($gameMap.chahuiMapTemp = {});
        const key = this.terrain + 'FreezeFloors';
        return temp[key] || (temp[key] = {});
    },

    // 清掉已经回落为 0 的记录；冰面弹幕若被别处不经 deadF 地直接删掉（setDead() 无参），补上"恢复水面"，免得那格永远能走。
    sweep() {
        const temp = $gameMap.chahuiMapTemp;
        if (!temp) return;
        const now = Graphics.frameCount;
        const book = temp[this.terrain + 'FreezeTiles'];
        for (const key in book) {
            if (book[key].hp - Math.max(0, now - book[key].at) * this.regenPerFrame <= 0) delete book[key];
        }
        const floors = temp[this.terrain + 'FreezeFloors'];
        for (const key in floors) {
            const bullet = $gameMap._mapBulletsQJ[floors[key]];
            if (bullet && !bullet.dead) continue;
            $gameMap.clearRegionId(key % 65536, Math.floor(key / 65536), 'temp');
            delete floors[key];
            this.refreshEdges(key % 65536, Math.floor(key / 65536));
        }
    },

    // 把 (x, y) 这格水面冻成冰面。不是水面（含已经冻住的）或有事件占据就什么也不做。
    freeze(x, y) {
        if (!this.isTerrain($gameMap.regionId(x, y))) return false;
        if ($gameMap.eventsXy(x, y).some(event => !event._erased)) return false;
        $gameMap.setRegionId(x, y, this.floorRegion);
        const floor = this.shootFloor(x, y);
        if (!floor) {
            $gameMap.clearRegionId(x, y, 'temp');
            return false;
        }
        this.floors()[y * 65536 + x] = floor.index;
        this.refreshEdges(x, y);
        const now = Graphics.frameCount;
        if (!(now - this.soundAt < 10)) {
            this.soundAt = now;
            AudioManager.playSe({name: "凍りつく時の効果音「キーーーン」", volume: 40, pitch: 90 + Math.randomInt(30), pan: 0});
        }
        return true;
    },

    // 这一格的花纹种子：按地图位置取，所以花纹跨格连续。
    iceSeed(x, y) {
        return x % this.icePeriod + this.icePeriod * (y % this.icePeriod);
    },

    // 冰面、前脸、碎裂画面共用的位置与层级：中心对齐图块，按 Y、再按 X 叠放，压在同层其他弹幕之下。
    // 组名和判定只属于冰面本身（碰撞框居中缩为36×36），另外两颗是纯画面，不能被破冰的 B 触发打中。
    floorData(x, y) {
        const tileWidth = $gameMap.tileWidth(), tileHeight = $gameMap.tileHeight();
        return {
            position: [['S', (x + 0.5) * tileWidth - $gameMap.displayX() * tileWidth], ['S', (y + 0.5) * tileHeight - $gameMap.displayY() * tileHeight]],
            initialRotation: ['S', 0],
            imgRotation: ['S', 0],
            moveType: ['S', 0],
            anchor: [0.5, 0.5],
            z: 'E',
            layerOrder: y * 65536 + x
        };
    },

    // 前脸的记录：key → 弹幕 index（只放数字，随地图切换重置）。
    edges() {
        const temp = $gameMap.chahuiMapTemp || ($gameMap.chahuiMapTemp = {});
        const key = this.terrain + 'FreezeEdges';
        return temp[key] || (temp[key] = {});
    },

    // (x, y) 这一格变了之后，它和北边那格的前脸都可能要改。
    refreshEdges(x, y) {
        if (!this.iceFx) return;
        this.refreshEdge(x, y);
        this.refreshEdge(x, y - 1);
    },

    // 这一格是实心的冰，南边又没有冰，下面才有前脸。融化中的冰不再长前脸。
    refreshEdge(x, y) {
        const key = y * 65536 + x, floors = this.floors(), edges = this.edges(), bullets = $gameMap._mapBulletsQJ;
        const floor = bullets[floors[key]], edge = bullets[edges[key]];
        const exposed = floor && !floor.dead && floor.data.extra?.pixelFX && !floor.data.iceFloor.thawing && floors[key + 65536] == null;
        if (exposed && !edge) {
            const shot = this.shootEdge(x, y);
            if (shot) edges[key] = shot.index;
        } else if (!exposed && edge) {
            edge.setDead({t: ['Time', 0], d: [0, 12]});
            delete edges[key];
        }
    },

    shootEdge(x, y) {
        const data = this.floorData(x, y), life = this.solidFrames + this.fadeFrames;
        data.position[1][1] += $gameMap.tileHeight() / 2;
        try {
            // 不透明度的时间线走完会从头循环，所以写满一生。
            return ShiroinPixelFX.shoot('water-ice-edge', {seed: x % this.icePeriod, scale: 1}, {
                ...data, collisionBox: ['C', 1], opacity: `0|0~12/1~${life}|1`,
                existData: [{t: ['Time', life]}]
            });
        } catch (error) {
            console.warn('[水面结冰] Water ice edge 启动失败', error);
            return null;
        }
    },

    shootFloor(x, y) {
        const fade = this.fadeFrames;
        const rules = {
            ...this.floorData(x, y),
            groupName: [this.floorGroup],
            collisionBox: ['R', 36, 36],
            iceFloor: {x, y, mapId: $gameMap.mapId(), ...(this.terrain === 'lava' ? {terrain: 'lava'} : {})},
            existData: [{t: ['Time', this.solidFrames + fade]}],
            // 读档后临时覆盖丢了，隔半秒确认一次。
            moveF: [[30, 29, QJ.MPMZ.tl.ex_waterFreezeKeep]],
            deadF: [[QJ.MPMZ.tl.ex_waterFreezeMelt]]
        };
        if (this.iceFx && globalThis.ShiroinPixelFX?.shoot) {
            try {
                // 融化由子弹自己的时间触发，暂停时两边不会错开。
                const floor = ShiroinPixelFX.shoot(this.iceFx, {seed: this.iceSeed(x, y), scale: 1, hold: true}, {
                    ...rules, moveF: [...rules.moveF, [this.solidFrames, -1, QJ.MPMZ.tl.ex_waterFreezeThaw]]
                });
                if (floor) return floor;
            } catch (error) {
                console.warn('[水面结冰] Water ice 启动失败', error);
            }
        }
        return QJ.MPMZ.Shoot({...rules, img: this.tileImage, opacity: `0|0~20/1~${this.solidFrames - 20}|1~${fade}/0`});
    }
};

// 熔浆凝固：复用水面结冰的积累、衰减、铺地与清理，只区分门槛、贴图和通行区域。
// 249 已由 RegionRestrictions 允许通行，且不触发 250 的熔浆坠落；不能用仍受底层熔浆图块阻挡的 0。
QJ.MPMZ.tl.ex_lavaFreeze = Object.assign({}, QJ.MPMZ.tl.ex_waterFreeze, {
    terrain: 'lava',
    tileImage: 'lavaLand',
    iceFx: null,
    floorGroup: 'cooledLava',
    floorRegion: 249,
    hp: QJ.MPMZ.tl.ex_waterFreeze.hp * 5,
    // 只提高成型门槛，衰减速度沿用水面；否则普通挥砍分摊到每格的冷量会在下一刀前耗尽。
    regenPerFrame: QJ.MPMZ.tl.ex_waterFreeze.regenPerFrame,
    isTerrain(region) {
        return region === 250 && $dataMap.note.includes('<Lava Terrain>');
    }
});

// 冰面到时开始融化（this 为 water-ice 冰面弹幕，融化画面播完时子弹也到期）。
QJ.MPMZ.tl.ex_waterFreezeThaw = function() {
    globalThis.ShiroinPixelFX?.release(this);
    const floor = this.data.iceFloor;
    floor.thawing = true;
    if (floor.mapId === $gameMap.mapId()) QJ.MPMZ.tl.ex_waterFreeze.refreshEdge(floor.x, floor.y);
};

// 冲击命中水面冰块：复用deadF立即恢复水面；water-ice 换成一颗播碎裂的视觉子弹，贴图冰块短暂淡出。
QJ.MPMZ.tl.ex_waterFreezeBreak = function(args) {
    const ice = args.bulletTarget;
    if (!ice || ice.dead) return;
    const floor = ice.data.iceFloor, freeze = QJ.MPMZ.tl.ex_waterFreeze;
    if (floor && !floor.terrain && ice.data.extra?.pixelFX) {
        try {
            ShiroinPixelFX.shoot('water-ice-break', {seed: freeze.iceSeed(floor.x, floor.y), scale: 1},
                {...freeze.floorData(floor.x, floor.y), collisionBox: ['C', 1], existData: [{t: ['Time', 36]}]});
        } catch (error) {
            console.warn('[水面结冰] Water ice break 启动失败', error);
        }
    }
    // 碎裂画面开头和冰块逐像素一致，排在它上面；冰块留着垫到白闪，录制还没好时才不会闪出一个洞。
    ice.setDead({t: ['Time', 0], d: [0, 8]});
};

// 铺地存续期间保持通行区域（this 为冰面或凝固熔岩弹幕）。
QJ.MPMZ.tl.ex_waterFreezeKeep = function() {
    const floor = this.data && this.data.iceFloor;
    if (!floor || floor.mapId !== $gameMap.mapId()) return;
    const terrain = floor.terrain === 'lava' ? QJ.MPMZ.tl.ex_lavaFreeze : QJ.MPMZ.tl.ex_waterFreeze;
    if (terrain.isTerrain($gameMap.regionId(floor.x, floor.y))) {
        $gameMap.setRegionId(floor.x, floor.y, terrain.floorRegion);
    }
};

// 冰面到时消失：撤销临时覆盖，该格恢复为原来的水面（换图后不动别的图的覆盖）。
QJ.MPMZ.tl.ex_waterFreezeMelt = function() {
    const floor = this.data && this.data.iceFloor;
    if (!floor || floor.mapId !== $gameMap.mapId()) return;
    $gameMap.clearRegionId(floor.x, floor.y, 'temp');
    const floors = $gameMap.chahuiMapTemp && $gameMap.chahuiMapTemp[(floor.terrain || 'water') + 'FreezeFloors'];
    if (floors) delete floors[floor.y * 65536 + floor.x];
    (floor.terrain === 'lava' ? QJ.MPMZ.tl.ex_lavaFreeze : QJ.MPMZ.tl.ex_waterFreeze).refreshEdges(floor.x, floor.y);
};

// 子弹抛物线轨迹运动参数方程运算
QJ.MPMZ.tl.BulletTrajectoryFormula = function(oriX, oriY, tarX, tarY, peakRate,extra = 10) {
  if (!peakRate) peakRate = 1.0;
  const dx = tarX - oriX;
  const dy = tarY - oriY;
  const distance = Math.sqrt(dx*dx + dy*dy);
  const time = Math.floor(extra + (distance / 15));
  const peak = distance * peakRate;  // 抛物线顶点可调

  const Xexp = `${dx}*(t/${time})`;
  const Yexp = `${dy}*(t/${time}) - ${peak}*(t/${time})*(1 - t/${time})`;

  const xExp = `- ( ${Yexp} )`;
  const yExp = `(${Xexp})`;

  return { time, xExp, yExp };
};

// 模拟导弹坠落抛物线轨迹
QJ.MPMZ.tl.BulletMissileDropFormula = function(
  oriX, oriY, tarX, tarY,
  peakRate = 0.5,   // 弧度强度：0.3~0.6 常用
  skew = 3,         // 后段陡峭度：2~4 常用
  extra = 10,       // 额外时长（帧）
  speedDiv = 15,    // 跟距离成正比的时长系数（数值越大越慢）
  slowScale = 1.0   // 额外的全局减速倍率（>1 更慢，<1 更快）
) {
  const dx = tarX - oriX;
  const dy = tarY - oriY;
  const distance = Math.sqrt(dx*dx + dy*dy);

  // 目标总时长：随距离线性增长 + 额外补正，再乘一个全局减速倍率
  const T = Math.max(1, Math.floor((extra + distance / speedDiv) * slowScale));

  const peak = distance * peakRate;

  // 归一化参数 s，并**夹到 [0,1]**，防止 t > T 后爆速
  const s  = `Math.min(1, (t/${T}))`;
  const u  = `Math.pow(${s}, ${skew})`;  // 偏置时间：后程更陡

  // 原始（未旋转）轨迹：直线插值 + 偏置抛物
  const Xexp = `${dx}*${s}`;
  const Yexp = `${dy}*${s} - ${peak}*(${u})*(1 - ${u})`;

  // 旋转 90°
  const xExp = `-(${Yexp})`;
  const yExp = `(${Xexp})`;

  return { time: T, xExp, yExp };
};

// 模拟自由落体轨迹
QJ.MPMZ.tl.freeFallByTime = function(posY, tarY, T){
  const H = Math.max(0, tarY - posY);
  const time = Math.max(1, Math.floor(T));
  const xExp = '0';
  const yExp = `${H} * Math.pow(t/${time}, 2)`;   // Δy(t) = H*(t/T)^2
  return { time, xExp, yExp };
};


// 丢垃圾演出
QJ.MPMZ.tl.playerThrowsTrash = function(type, itemId) {
	
  if (!itemId) return;
  if (!this) return;

  let icon;
    switch(type) {
    case 0:
        icon = $dataItems[itemId]?.iconIndex || 90;
        break;
    case 1:
        icon = $dataWeapons[itemId]?.iconIndex || 90; 
        break;
    case 2:
        icon = $dataArmors[itemId]?.iconIndex || 90; 
        break;
    default:
        icon = 90;
        break;
    }  
  let posX = $gamePlayer.screenShootXQJ();
  let posY = $gamePlayer.screenShootYQJ() - 24;
  let tarX = this.screenShootXQJ();
  let tarY = this.screenShootYQJ() - 40;  	  
  let peakRate = 1 + (1.5 * Math.random());
  let { time, xExp, yExp } = QJ.MPMZ.tl.BulletTrajectoryFormula(posX, posY, tarX, tarY, peakRate);
  let pitch = 100+Math.randomInt(50);
   QJ.MPMZ.Shoot({
        img:['I',icon], 
		position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
		scale:0.5,
        imgRotation:['S',0],
		moveType:["F", xExp, yExp],
        existData:[ 
		    {t: ['Time', time], d:[1,15,1.2]}  
		],
		deadJS:["AudioManager.playSe({ name: 'ドゥン。衝突・転ぶ・尻餅の音（シンプル）', volume: 50, pitch:"+pitch+", pan: 0 })"]
    });
};

//=============================================================================
//近战动作
//=============================================================================


//跳跃
QJ.MPMZ.tl.ex_jumpWithAngle = function(character, angle, distance, force) {
     let fudou;
     if (character === -1) {
	  if (QJ.MPMZ.tl.ex_isPlayerMuteki()) return;
	  if ($gameParty.leader().isStateAffected(69)) return;
      character = $gamePlayer;	  
       } else if (character > 0) {
      character = $gameMap.event(character);
	   fudou = $gameSelfVariables.value([$gameMap.mapId(), character._eventId, 'fudou']);

	   if (!force && fudou > 20) return;
     }
   if (!character) return;	 
   // 同一时间只击退一次：这个函数发起的跳跃还没落地时，新的击退直接忽略（多个炸弹接连爆炸不会把距离叠加上去）。
   // 认"还是同一次"靠 Drill_JumpSpeed 记下的起跳点：角色之后自己再跳，起跳点就变了，不会挡住下一次击退。force 不受限制
   const jumpData = character._drill_JSp;
   const origin = character._jumpWithAngleOrigin;
   if (!force && origin && jumpData && character.isJumping() &&
       origin[0] === jumpData['_orgX'] && origin[1] === jumpData['_orgY']) return;
   var height = Math.round(60 + (distance * 8));
   var time = Math.round(30 + (distance * 2));
   character._drill_JSp['enabled'] = true;
   character._drill_JSp['height'] = height;
   character._drill_JSp['time'] = time;
   character._drill_JSp['speed'] = -1;	 
	 
  var radian = angle * Math.PI / 180; // 将角度转换为弧度
  var xPlus = distance * Math.sin(radian); // 计算 x 方向增量
  var yPlus = -distance * Math.cos(radian); // 计算 y 方向增量（取反）
  // 落点限制在地图内（循环地图的那一向不限）：跳跃从当前实际位置算起（DotMove 起跳前会先对齐到 _realX/_realY）
  if (!$gameMap.isLoopHorizontal()) {
      const toX = Math.max(0, Math.min($gameMap.width() - 1, character._realX + xPlus));
      xPlus = toX - character._realX;
  }
  if (!$gameMap.isLoopVertical()) {
      const toY = Math.max(0, Math.min($gameMap.height() - 1, character._realY + yPlus));
      yPlus = toY - character._realY;
  }
  character.jump(xPlus, yPlus); // 执行跳跃
  character._jumpWithAngleOrigin = [character._drill_JSp['_orgX'], character._drill_JSp['_orgY']];
}

// 原地蹦一下：character.jump(0, 0) 的落点是整数格 _x/_y（原版和 Drill_JumpSpeed 都是），DotMove 下角色常站在小数坐标上，
// 原地跳会被拖到最近的格子中心（最多半格，横竖都会）。这里起跳后把落点改回起跳处。跳的高度/时长照旧用 _drill_JSp 设好再调。
// 落地后 _x/_y 是小数，角色下次走动时 DotMove 会重新取整
QJ.MPMZ.tl.ex_jumpInPlace = function(character) {
    if (!character) return;
    const x = character._realX, y = character._realY;
    character.jump(0, 0);
    character._x = x;
    character._y = y;
};

// 跳到安全的格子：朝 angle(0 朝上、顺时针，同 ex_jumpWithAngle / calcDeg)跳 distance 格左右，落点是走得到的整格，
// 草丛里惊扰出来的怪物用(1 号图敌人模板第 1 页)。跳的高度/时长照旧用 _drill_JSp 设好再调。返回落点 {x, y}
//   4 格以内按「偏离方向 45° = 差 1 格」排序，取第一个能落的；都不能落就取最近的可达格
//   能落 = 掉落物的可达判断(地形、禁行区域、事件碰撞、和玩家所在区域连通) + 怪物自己的禁行区域 + 不压在玩家和其他事件(含正在跳过来的)上
QJ.MPMZ.tl.ex_jumpToSafeTile = function(character, angle, distance = 2) {
    if (typeof character === 'number') character = $gameMap.event(character);
    if (!character) return null;
    const ox = character._realX, oy = character._realY;
    const canLand = (x, y) =>
        Math.max(Math.abs(x - $gamePlayer._realX), Math.abs(y - $gamePlayer._realY)) >= 1 &&
        !character.isEventRegionForbid?.(x, y, 5) &&
        !$gameMap._events.some(e => e && e !== character && e.posNt(x, y) && e.isNormalPriority()) &&   // 刚生成的怪还没进 $gameMap.events()
        dingk.Loot.canPlayerReachDropTile(x, y);

    const tiles = [];
    const cx = Math.round(ox), cy = Math.round(oy);
    for (let y = cy - 4; y <= cy + 4; y++) {
        for (let x = cx - 4; x <= cx + 4; x++) {
            const far = Math.hypot(x - ox, y - oy);
            if (far < 1 || far > 4) continue;
            const deg = Math.atan2(y - oy, x - ox) * 180 / Math.PI + 90;
            const off = Math.abs(((deg - angle) % 360 + 540) % 360 - 180);
            tiles.push({ x: x, y: y, cost: off / 45 + Math.abs(far - distance) });
        }
    }
    tiles.sort((a, b) => a.cost - b.cost);
    let to = tiles.find(t => canLand(t.x, t.y));
    if (!to) {
        const p = dingk.Loot.findReachableDropPoint((ox + 0.5) * 48, (oy + 0.5) * 48);
        to = p ? { x: Math.floor(p.x / 48), y: Math.floor(p.y / 48) } : { x: cx, y: cy };
    }
    character.jump(to.x - character._x, to.y - character._y);
    // 带着受击记录的(草丛惊扰)：警戒参数写在战斗页的移动路线里，移动频率最低时要站 120 帧才执行第一次，
    // 这里把停顿直接记满，落地切页后马上警戒(切页时朝向要变的模板，停顿会被 setDirection 清零，照常等，例如 8 号)
    if (character._shouldAlert) character._stopCount = 120;
    return { x: to.x, y: to.y };
};

//崩山击范围检查
QJ.MPMZ.tl.ex_rocketJumpCheck = function() {
	QJ.MPMZ.Shoot({
        img:"Circle",
        position:[['P'],['P']],
        initialRotation:['S',0],
        scale:'0|0.01~900/3~9999|3',
        moveType:['S',0],
		opacity:0.6,
		blendMode:2,
        imgRotation:['F'],
        anchor:[0.5,0.5],
        existData:[
            {t:['S','!TouchInput.drill_isLeftPressed()',true],d:[1,10,0.01]},  
        ],
        z:"E",collisionBox:['C',1],
	deadF:[[QJ.MPMZ.tl.ex_rocketJump]]
    });
}

// 捕兽夹
QJ.MPMZ.tl.bearTrapEffects = function(extra={}, args) {

    if (extra.triggerTrap) {
        let target = args?.target;
        if (args.bulletTarget && args.bulletTarget instanceof Game_QJBulletMZ) target = $gamePlayer;
        // 只对事件和玩家生效
        if (!(target instanceof Game_Event) && !(target instanceof Game_Player)) return;
        // 飞行单位不触发陷阱
        if (target._Drill_ECE?.playing_type === "空中飘浮") return;

        QJ.MPMZ.tl.bearTrapEffects.call(this, { activateTrap: true });
        this.setDead({ t: ['Time', 0], d: [0, 10] });
        return;
    }

    if (extra.setTrap) {
        // 设置陷阱
        let posX  = this.inheritX();
        let posY  = this.inheritY();
        let scale = this.scaleX;
        QJ.MPMZ.Shoot({
            img:"Stealthix_Bear_Trap",
            position:[['S', posX],['S', posY]],
            initialRotation:['S',0],
            scale,
            moveType:['S',0],
            imgRotation:['F'],
            anchor:[0.5,0.5],
            collisionBox:['R', 12, 6],
            existData:[
               {t:['G',['"enemy"']], a:['F', QJ.MPMZ.tl.bearTrapEffects, [{triggerTrap: true}]], p:[-1,false,true], c: ['S', 'this.time > 20']},
               {t:['B',['playerFeet']], a:['F', QJ.MPMZ.tl.bearTrapEffects, [{triggerTrap: true}]], p:[-1,false,true], c: ['S', 'this.time > 150']}
            ],
            z:"E",
            persistent: true
        });        
        return;
    }

    if (extra.activateTrap) {
        // 陷阱触发，伤害判定        
        let posX  = this.inheritX();
        let posY  = this.inheritY();
        let scale = this.scaleX;
        let damage = 200 + Math.randomInt(100);
        QJ.MPMZ.Shoot({
            img:"Stealthix_Bear_Trap[4,8]",
            position:[['S', posX],['S', posY]],
            initialRotation:['S',0],
            scale,
            moveType:['S',0],
            imgRotation:['F'],
            anchor:[0.5,0.5],
            collisionBox:['R', 12, 6],
            existData:[
               {t:['Time',20], d:[0,12]}, 
               {t:['G',['"enemy"']], 
                a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [
                    damage,
                    {
                    nonPlayerDamage:true,
                    orbitingDamage:true,
                    noHitEffect:true,
                    noDurLoss:true,
                    specifyAddedStatus:true,
                    addedStatusType:6,
                    addedStatusChance:12000,
                    addedStatusDamage:15
                    }
                ]],
                p:[-1,false,true], c: ['S', 'this.time > 6']},
               {t:['G',['"enemy"']], 
                a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [
                    1,
                    {
                    nonPlayerDamage:true,
                    orbitingDamage:true,
                    noHitEffect:true,
                    noDurLoss:true,
                    specifyAddedStatus:true,
                    addedStatusType:11,
                    addedStatusChance:6000
                    }
                ]],
                p:[-1,false,true], c: ['S', 'this.time > 6']},    
                {t:['B',['playerFeet']],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage,1,6,12000]], p:[-1,true,true], c: ['S', 'this.time > 6']},
                {t:['B',['playerFeet']],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[1,1,11,6000]], p:[-1,true,true], c: ['S', 'this.time > 6']}
            ],
            z:6
        }); 
        let se = { name: "Open2", volume: 85, pitch: 90, pan: 0 };
        AudioManager.playSe(se);               
        return;
    }

	let posX = $gamePlayer.screenBoxXShowQJ();
	let posY = $gamePlayer.screenBoxYShowQJ() + 16;
	QJ.MPMZ.Shoot({
        img:"Stealthix_Bear_Trap[4,12]",
        position:[['S', posX],['S', posY]],
        initialRotation:['S',0],
        scale: 2,
        moveType:['S',0],
        imgRotation:['F'],
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',47], a:['F', QJ.MPMZ.tl.bearTrapEffects, [{setTrap: true}]]}, 
        ],
        z: 6
    });
    setTimeout(() => {
        let se = { name: "Key", volume: 80, pitch: 80, pan: 0 };
        AudioManager.playSe(se);
    }, 200);
}

//火箭跳
QJ.MPMZ.tl.ex_rocketJump = function() {	
    if(this.time < 20) return;
	var range = (this.scaleX * 400) / 48;
	var character = $gamePlayer;
    var r = 255;
    var g = 150;
    var b = 0;
    var color = [r, g, b, 255];
    character.residual().setPeriod(4);
    character.residual().setDuration(60);
    character.residual().setOpacity(128);
    character.residual().setColorTone(color);
    character.residual().setValid(true);
    Fuku_Plugins.EventTremble.stop(-1);
	character.drill_EASA_setEnabled( true );
    // 内部函数: 计算两个点之间的角度
    function calculateAngleByTwoPoint(x, y, ex, ey) {
        let ro;
        if (ex > x && ey < y) ro = (-Math.atan((x - ex) / (y - ey)));
        if (ex > x && ey > y) ro = (Math.PI - Math.atan((x - ex) / (y - ey)));
        if (ex < x && ey > y) ro = (Math.PI - Math.atan((x - ex) / (y - ey)));
        if (ex < x && ey < y) ro = (2 * Math.PI - Math.atan((x - ex) / (y - ey)));
        if (ex == x && ey > y) ro = Math.PI;
        if (ex == x && ey < y) ro = 0;
        if (ex > x && ey == y) ro = Math.PI / 2;
        if (ex < x && ey == y) ro = Math.PI * 3 / 2;
        if (ex == x && ey == y) ro = null; // 说明在同一点
        return ro;
    }
	let mouseX = TouchInput.x / $gameScreen.zoomScale();
	let mouseY = TouchInput.y / $gameScreen.zoomScale();
	let ax = $gamePlayer.centerRealX();
    let ay = $gamePlayer.centerRealY();
    let bx = (mouseX / 48) + $gameMap.displayX();
    let by = (mouseY / 48) + $gameMap.displayY();
    //计算距离
    let xDiff = $gameMap.deltaX(ax, bx);
    let yDiff = $gameMap.deltaY(ay, by);
    var distance = Math.sqrt(xDiff ** 2 + yDiff ** 2);
	distance = Math.min(distance, range);
	let deg = calculateAngleByTwoPoint(ax, ay, bx, by);
    deg = Math.round((deg * 180) / Math.PI);
	
	QJ.MPMZ.Shoot({
        img:"Updraft[5,4,2]",
        position:[['P'],['P']],
        initialRotation:['S',0],
        scale:[0.5,0.5],
        moveType:['S',0],
		opacity:1,
		blendMode:1,
        imgRotation:['F'],
        anchor:[0.5,0.8],
        existData:[
            {t:['Time',38]},
        ],
    });	
	QJ.MPMZ.tl.ex_jumpWithAngle(-1,deg,distance);

    var se = { name: "Jump1", volume: 70, pitch: 100, pan: 0 };
    AudioManager.playSe(se);
	   
    var Duration = $gamePlayer._drill_JSp['time'];
	QJ.MPMZ.Shoot({
        img:"null1",
        position:[['P'],['P']],
        initialRotation:['PD'],
        scale:[1,1],
        moveType:['S',0],
		opacity:0,
        imgRotation:['F'],
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',Duration]},
        ],
        z:"E",collisionBox:['C',1],
	deadF:[[QJ.MPMZ.tl.ex_rocketJumpImpact,[distance]]]
    });
	
};

QJ.MPMZ.tl.ex_rocketJumpImpact = function(distance) {
	$gamePlayer.residual().setValid(false);
	
	//跳进了水里的情况
	var playerX = Math.floor($gamePlayer.centerRealX());
    var playerY = Math.floor($gamePlayer.centerRealY());
	var regionId = $gameMap.regionId( playerX, playerY );
    if ( regionId === 8 ) {

    var se = { name: "Water1", volume: 70, pitch: 100, pan: 0 };
    AudioManager.playSe(se);
     QJ.MPMZ.tl.ex_waterSplash('plunge', [['P'],['P']], {extra: {moveF:[[15,999,QJ.MPMZ.tl.ex_playerSwimmingCheck]]}});
       return false;	   
	} else if ( regionId === 254 || regionId === 255 ) {
	//跳进了墙里的情况
       QJ.MPMZ.tl.ex_playerStuckCheck();
	   return false;
	}	
	
	var weaponDamage = chahuiUtil.getVarianceDamage(1);	 
	var power = Math.round(60 + (distance * 50));
	
    var se = { name: "Fire3", volume: 70, pitch: 110, pan: 0 };
    AudioManager.playSe(se);
	
	QJ.MPMZ.Shoot({
        img:"EVFX03_01_MightySmash[5,3,3]",
        position:[['P'],['P']],
        initialRotation:['S',0],
        scale:[1,1],
        moveType:['S',0],
		opacity:1,
        imgRotation:['F'],
        anchor:[0.5,0.6],
		blendMode:1,
        existData:[
            {t:['Time',44]},
            {t:['G',['"enemy"','"object"']],a:['C',155,[weaponDamage,distance,power,0]],p:[-1,false,true],c:['S','this.time>15']},
        ],
        z:"E",
		collisionBox:['C',50],
	   moveF:[
	   [28,999,QJ.MPMZ.tl.ex_rocketJumpTrace]
	   ]
    });
}

QJ.MPMZ.tl.ex_rocketJumpTrace = function() {
	
   var posX = this.inheritX();	
   var posY = this.inheritY();	
   var Mscale = this.scaleX;
	QJ.MPMZ.Shoot({
        img:"EVFX03_01_MightySmash",
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        scale:Mscale,
        moveType:['S',0],
		opacity:1,
		blendMode:1,
        imgRotation:['F'],
        anchor:[0.5,0.6],
        existData:[
            {t:['Time',60],d:[0,90]},
        ],
        z:"E",collisionBox:['C',1],
    });
}


QJ.MPMZ.tl.ex_dashIai = function() {
	
	if($gameParty.leader().equips()[0].baseItemId === 2) return;	  
	  var weaponImage = "weapon/weaponTrail" + $gameParty.leader().equips()[0].baseItemId;
      var weaponScale = $gameParty.leader().pdr * 1.5;
	  var weaponDamage = chahuiUtil.getVarianceDamage(1);		
		
		QJ.MPMZ.Shoot({
        img:weaponImage,
        position:[['P'],['P']],
        initialRotation:['PD',235],
        scale:[weaponScale,weaponScale],//动态缩放
        moveType:['B',-1],
		opacity:0,
        imgRotation:['R',8,true],
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',20]},
            {t:['G',['"enemy"','"object"']],a:['C',155,[weaponDamage,20,0,0]],p:[-1,false,true]},
			{t:['B','enemyBullet'],p:[-1,false,true,QJ.MPMZ.tl.ex_weaponParry]}
        ],
        z:"E",collisionBox:['R',8,64],
        trailEffect:[],
	deadJS:["$gameParty.leader().removeState(63);"]
    });
	
}

/*
QJ.MPMZ.tl.ex_senpuuGiriThrow = function() {
	
	if(!$gameParty.leader().equips()[0]) return;
    if (this.time <= 180) return;
    let posX = this.inheritX();
    let posY = this.inheritY();
    let angle = this.inheritRotation();

    var weaponImage = "weapon/weaponTrail" + $gameParty.leader().equips()[0].baseItemId;
    var weaponScale = this.scaleX;
	var weaponDamage = chahuiUtil.getVarianceDamage(1);
	
	$gameSwitches.setValue(182, true);
    QJ.MPMZ.Shoot({
		groupName:['playerBullet','playerSenpuuGiri','meleeAttack'],
        img:weaponImage,
        position:[['S',posX],['S',posY]],
        initialRotation:['M'],
		imgRotation:['F',180],
        scale:[weaponScale,weaponScale],//动态缩放
        anchor:[0.5,0.5],
        existData:[
            {t:['R',[255]]},	
			 {t:['time',90]},
			{t:['G',['"enemy"','"object"']],a:['C',155,[weaponDamage,0,0,0]],p:[-1,true,true]},		
            {t:['G',['"enemy"','"object"']],a:['S','QJ.MPMZ.tl.ex_spiralThrust.call(this,target)'],p:[-1,true,true],c:['T',0,1,true]},			
        ],
		moveType:['S','0|12~90/0~999|0'],
        z:"E",collisionBox:['R',8,64],
        judgeAccuracyRotation:0,//判定精度，防止挥剑速度太快导致无法攻击到敌人
		judgeAccuracyMove:8,
        trailEffect:[{
            img:['L',0.5,1,0,0.999999999,0.4,0,0,0],
            existTime:0,
			blendMode:1,
			alpha:0.75,
            disappearTime:30,
            imgStretchMode:0,
            hOrV:true
        }],
		//deadJS:["QJ.MPMZ.tl.ex_senpuuGiriHold.call(this);"]
    });
};
*/





//=============================================================================
//物理远程
//=============================================================================




/*QJ.MPMZ.tl.ex_explosiveArrows = function() {

     var seNames = "Fire3";
     var randomPitch = Math.randomInt(40) + 81;
     var se = { name: seNames, volume: 80, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	

    var weaponImage = "flame_01[7,4]";
	var Ratio = Math.min($gameVariables.value(129), 300);
	    Ratio = 1 + (Ratio / 100);
	var weaponDamage = Math.round(chahuiUtil.getVarianceDamage(1) * Ratio);		 

    QJ.MPMZ.Shoot({
        groupName:['playerBullet'],collisionBox:['R',9,48],
        img:weaponImage,
		scale:[Ratio,Ratio],//动态缩放
		anchor:[0.5,0.3],
		moveType:['S','0|12~0/6~999|6'],
        position:[['P'],['P']],initialRotation:['M'],
        imgRotation:['F'],imgRotation:['F'],
        existData:[  
		 {t:['R',[255]],c:['S','this.time > 30']},	
         {t:['G',['"enemy"','"object"']],a:['C',155,[weaponDamage,0,0,0]],an:2,p:[-1,true,true]}
		 ],	
		 //deadJS:["QJ.MPMZ.tl.ex_stickMagicExplode.call(this)"]
    });
}
*/

//=============================================================================
//魔法
//=============================================================================

// 二号机
QJ.MPMZ.tl.unitIICommunicationTerminal = function(initialize, args) {

    if (initialize && initialize == "telescopicSight") {
	   this._coolDown = this._coolDown || 0;
	   if (this._coolDown > 0) {
	       this._coolDown -= 1;
		   return;
	   }			
	   let condition = $gameMessage.isBusy() || $gameSwitches.value(14) || !$gamePlayer._drill_EASA_enabled;
	   if (condition) {
		   this._coolDown = 15;
		   if ($gameMap.getGroupBulletListQJ('telescopicSight').length > 0) this._coolDown += 40;
		   return;
	   }
	   if (TouchInput.drill_isRightPressed()) {
		   
	      if ($gameParty.gold() < 400) {
			  // 钱不够的警告
			  let x    =  $gamePlayer.screenX() * $gameScreen.zoomScale();
              let y    = ($gamePlayer.screenY() * $gameScreen.zoomScale()) - 48;
			  const lang = ConfigManager.language;
              let text = "Not enough money!";
              switch(lang) {
                  case 0:
                  case 12:  
                      text = "钱不够啦！";
                      break;
                  case 1:
                      text = "お金が足りないよ！"
                      break;
              }
			  text = `\\fs[28]\\c[101]\\dDCOG[11:1:1:1]${text}`;
			  $gameTemp.drill_GFTT_createSimple( [x, y], text, 5, 0, 120 );
			  AudioManager.playSe({ name: "012myuu_YumeSE_SystemBuzzer01", volume: 70, pitch: 100, pan: 0 });	
			  this._coolDown = 10;
			  return;
		  }
		  AudioManager.playSe({ name: "Phone", volume: 20, pitch: 100, pan: 0 });
		  $gameSystem._drill_PAlM_enabled = false;
		  if ($gameParty.leader()._characterName === "$player") {
			  $gamePlayer.drill_ECE_stopEffect();
              $gamePlayer.drill_EASe_stopAct();
              $gamePlayer.drill_EASe_setSimpleStateNode(["技能动作1"]);
          }
		  setTimeout(() => {
		     // 狙击手准备
		      AudioManager.playSe({ name: "012myuu_YumeSE_SystemBuzzer01", volume: 70, pitch: 100, pan: 0 });
    		  QJ.MPMZ.Shoot({
				  groupName:['telescopicSight'],
        		  img:'telescopicSight',
        		  position:[['M'],['M']],
        		  initialRotation:['S',0],
        		  moveType:['D',true],
        		  imgRotation:['F'],
				  z:"A",
        		  existData:[	
				     {t:['S','TouchInput.drill_isRightPressed()',true], d:[1,30,1.5], c:['S','this.time > 70']},
					 {t:['S','!($gameActors.actor(1).equips()[0] && $gameActors.actor(1).equips()[0].baseItemId == 52)',true], d:[1,30,1.5], c:['S','this.time > 70']},
        		  ],
				  moveF:[
				     [30,2,QJ.MPMZ.tl.ex_chahuiUnitSniping]
				  ],
				  timeline:[
				     ['B',0,480,[1.1,240]]
				  ],
				  deadJS:['$gameSystem._drill_PAlM_enabled=true;$gamePlayer.drill_EASA_setEnabled( true )']
    		  });
           this._coolDown = 10;			  
	      }, 1000);
	   } 
       return;		
	}
	
	if (initialize && initialize == "assistedShootingUpdate") {	
	      if (this._coolDown) return;
          let enabled = this._Tracking || false;	
		  let posX   = this.inheritX();
          let posY   = this.inheritY();
	      if (QJ.MPMZ.rangeAtk([['P'],['P']],['G','"enemy"'],[],['C',250]).length > 0) {
			  if (enabled) return;
		      this.changeAttribute("moveType",['TG','"enemy"',3,15]);		
		      this._Tracking = true;
			  return;
	      } else {
		     if (enabled) {
		      this.changeAttribute("moveType",['S',3]);	
		      this._Tracking = false;
			  return;
		     }			 
			 // 离太近就要沿惯性前进
			 let player = QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['P'],[],['C',40]);
			 if (player.length > 0) {
				 this.changeAttribute("moveType",['S',3]);
                 this._returning = false;				 
			 }
             // 离太远就要回来			 
			 if (QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['P'],[],['C',240]).length == 0) { 
				 this.changeAttribute("moveType",['TP',5,4]);
                 this._returning = true;				 
			 }
			 
	      }
		 return;
    }
	
	if (initialize && initialize == "assistedShooting") {
		
	   this._coolDown = this._coolDown || 0;
	   if (this._coolDown > 0) {
	       this._coolDown -= 1;
		   return;
	   }			
	   let condition = $gameMessage.isBusy() || $gameSwitches.value(14) || !$gamePlayer._drill_EASA_enabled;
	   if (condition) {
		   this._coolDown = 15;
		   return;
	   }
	   
	   let isMobile = this.data.isMobile;
	   let Triggered = false;
	   if (isMobile) {
		   Triggered = $gameSwitches.value(201);
	   } else {
		   Triggered = TouchInput.drill_isLeftPressed();
	   }
	   if (Triggered) {
		   
	      if ($gameParty.gold() < 1000) {
			  // 钱不够的警告
			  let x    =  $gamePlayer.screenX() * $gameScreen.zoomScale();
              let y    = ($gamePlayer.screenY() * $gameScreen.zoomScale()) - 48;
			  const lang = ConfigManager.language;
              let text = "Not enough money!";
              switch(lang) {
                  case 0:
                      text = "钱不够啦！";
                      break;
                  case 1:
                      text = "お金が足りないよ！"
                      break;
              }
			  text = `\\fs[28]\\c[101]\\dDCOG[11:1:1:1]${text}`;
			  $gameTemp.drill_GFTT_createSimple( [x, y], text, 5, 0, 120 );
			  AudioManager.playSe({ name: "012myuu_YumeSE_SystemBuzzer01", volume: 70, pitch: 100, pan: 0 });	
			  this._coolDown = 10;
			  return;
		  }
		  $gameParty.gainGold(-1000);
		  AudioManager.playSe({ name: "Phone", volume: 20, pitch: 100, pan: 0 });
		  $gameSystem._drill_PAlM_enabled = false;
		  if ($gameParty.leader()._characterName === "$player") {
			  $gamePlayer.drill_ECE_stopEffect();
              $gamePlayer.drill_EASe_stopAct();
              $gamePlayer.drill_EASe_setSimpleStateNode(["技能动作1"]);
          }		
		  setTimeout(() => {
		     // 援助射击准备
		   let posX   = this.inheritX() + (Math.randomInt(400) - 200);
           let posY   = this.inheritY() + (Math.randomInt(300) - 150);		  
           QJ.MPMZ.Shoot({
			    img: "laser3",
		        groupName:['assistedShooting'],
                position:[['S',posX],['S',posY]],
                initialRotation:['S',Math.randomInt(300)],
				opacity:"0|0~40/1~999999|1",
                moveType:['S',3],
                imgRotation:['F'],
				scale: 0.5,
				afterImage:['#bf1531','0|1~18/0',18,'0|5~18/0'],
				collisionBox: ['C', 6],
                existData:[	
		           {t:['Time', 3600]},
				   {t:['G','"enemy"'],a:['F',QJ.MPMZ.tl.unitIICommunicationTerminal, ["assistedShootingEffects"]],p:[-1,false,true], c:['S','!this._coolDown']},
                ],
		        moveF:[
				   [4,30,QJ.MPMZ.tl.unitIICommunicationTerminal, ["assistedShootingUpdate"]]
		        ],
           });
           this._coolDown = 60;
           $gameSystem._drill_PAlM_enabled=true;
		   $gamePlayer.drill_EASA_setEnabled( true );
           $gameParty.leader().equips()[0].durability -= 10;		   
	      }, 1000);		   
	   }
	   return;
	}
    if (initialize && initialize == "assistedShootingEffects") {
       const target = args && args.target;
       if (!(target instanceof Game_Event)) return;
       if (this._coolDown) return;	   
	   this._coolDown = true;
       this.changeAttribute("moveType",['S',0]);
	   this.addTimelineEffect('S',[-1,4,10]);
       AudioManager.playSe({ name: "ライフル銃の銃声（バーン）", volume: 45, pitch: Math.randomInt(40) + 81, pan: 0 });
       let imgName = 'brokenGlass' + Math.randomInt(3);
	   let posX   = this.inheritX();
       let posY   = this.inheritY();
	   let damage    = 25 + Math.randomInt(40);
	   let extraData = {nonPlayerDamage:true,orbitingDamage:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:11,addedStatusChance:800};
       QJ.MPMZ.Shoot({
		   groupName:['chahuiUnitIIBullet'],
           img:imgName,
           position:[['S',posX],['S',posY]],
           initialRotation:['S',Math.randomInt(360)],
           moveType:['S',0],
		   scale: 0.5,
           imgRotation:['F'],
           existData:[	
		     {t:['Time',10],d:[0,60]},
			 {t:['G','"enemy"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack, [damage,extraData]], p:[-1,false,true], c:['T',0,30,true]},
		     {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[20,1]], c:['T',0,30,true], p:[-1,false,true]},
           ],
		   collisionBox:['C',12],
		   blendMode:2,
       });	

       setTimeout(() => {
          this._coolDown = false;
		  // 瞄准时有可能脱离目标			 
		  //if ( QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['G','"enemy"'],[],['C',2]).length == 0 ) {
				 this.changeAttribute("moveType",['TG','"enemy"',3,15]);		 
			// }
       }, 500);		   

	   return;
	}
	// 初始化监听器
	let isMobile = Utils.isMobileDevice();
	if (initialize && initialize == "listener") {
       QJ.MPMZ.Shoot({
		   groupName:['chahuiUnit','chahuiUnitII'],
           position:[['P'],['P']],
           initialRotation:['S',0],
           moveType:['D',true],
           imgRotation:['F'],
		   isMobile: isMobile,
           existData:[	
		      {t:['S','!($gameActors.actor(1).equips()[0] && $gameActors.actor(1).equips()[0].baseItemId == 52)',true]},
           ],
		   moveF:[
		      [20,20,QJ.MPMZ.tl.unitIICommunicationTerminal,["assistedShooting"]],
			  [20,1,QJ.MPMZ.tl.unitIICommunicationTerminal,["telescopicSight"]]
		   ],
       });
       return;	   
	}
};

//茶会支援：2号机攻击效果
QJ.MPMZ.tl.ex_chahuiUnitSniping = function() {
	
	this._coolDown = this._coolDown || 0;
	  if (this._coolDown > 0) {
	     this._coolDown -= 1;
		 return;
	}
	
	if (TouchInput.drill_isLeftPressed()) {
	let cost = 500;
	if ($gameParty.gold() >= cost) {
	    $gameParty.gainGold(-cost);
	} else {
     // 钱不够
	 		  let x    =  $gamePlayer.screenX() * $gameScreen.zoomScale();
              let y    = ($gamePlayer.screenY() * $gameScreen.zoomScale()) - 48;
			  const lang = ConfigManager.language;
              let text = "Not enough money!";
              switch(lang) {
                  case 0:
                      text = "钱不够啦！";
                      break;
                  case 1:
                      text = "お金が足りないよ！"
                      break;
              }
			  text = `\\fs[28]\\c[101]\\dDCOG[11:1:1:1]${text}`;
			  $gameTemp.drill_GFTT_createSimple( [x, y], text, 5, 0, 120 );
			  AudioManager.playSe({ name: "012myuu_YumeSE_SystemBuzzer01", volume: 70, pitch: 100, pan: 0 });	 
	  this._coolDown = 20;
	  return;
	}
		
    AudioManager.playSe({ name: "ライフル銃の銃声（バーン）", volume: 45, pitch: Math.randomInt(40) + 81, pan: 0 });
	let damage    = 100 + Math.randomInt(200);
	let extraData = {nonPlayerDamage:true,orbitingDamage:true,noHitEffect:true,noDurLoss:true,specifyAddedStatus:true,addedStatusType:11,addedStatusChance:5000};
    let imgName = 'brokenGlass' + Math.randomInt(3);
    QJ.MPMZ.Shoot({
		groupName:['chahuiUnitIIBullet'],
        img:imgName,
        position:[['M'],['M']],
        initialRotation:['S',Math.randomInt(360)],
        moveType:['S',0],
        imgRotation:['F'],
        existData:[	
		  {t:['S','this.time>10',true],d:[0,60]},
		  {t:['G',['"enemy"','"object"']],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack, [damage,extraData]], p:[-1,false,true], c:['T',0,30,true]},
		  {t:['P'],a:['C',149,[20,0,0]],p:[-1,true,true]}
        ],
		collisionBox:['C',24],
		blendMode:2,
    });

         this.addTimelineEffect('B',[1.5,10]);
		
	}

    const weapon = $gameParty.leader()?.equips()?.[0];
    if (weapon) {
        weapon.durability -= 1;
    }
	this._coolDown = 15;
};



QJ.MPMZ.tl.ex_static = function() {
        QJ.MPMZ.Laser({
			imgPoint:'',img:"MSE/lightning_1[9,1,2]",
			rotation:['G','enemy'],
			judgeWidth:10,
			blendMode:1,
			length:['D',['M'],['M'],['P'],['P']],
            existData:[{t:['Time',17]},{t:['G','"enemy"'],a:['C',152,7],p:[-1,false,true]},],position:[['P'],['P']],
        });
}




//校准法杖Z轴
QJ.MPMZ.tl.ex_checkStickAlignment = function() {

	if (this.rotationImg <= 90 || this.rotationImg >= 270) {
	this.changeAttribute("z","E");
	} else {
	this.changeAttribute("z","W");
	}
	
}

//法术准备中
QJ.MPMZ.tl.ex_stickMagicSpell = function() {
 
 
         QJ.MPMZ.Laser({
                imgPoint:'null1',
                img:"fireBall[60,2]",
                rotation:['M'],
                positionStatic:false,
                rotationStatic:false,
                z:"W",
                position:[['P'],['P']],
                judgeWidth:21,length:['S',42,0,[]],
                existData:[
                {t:['S','!TouchInput.drill_isLeftPressed()',true],a:['S','QJ.MPMZ.tl.ex_stickMagic.call(this)']}, 
				{t:['G',['"enemy"','"object"']],a:['S','QJ.MPMZ.tl.ex_stickMagicFaultyExplode.call(this)']}
                ],
                positionSpread:64,
                moveJS:[10,3,'if(this.time < 600){this.data.length[1][1].d[0]+=0.84;this.data.scaleX.d[0]+=0.0198}'],
				deadJS:['QJ.MPMZ.tl.ex_stickMagic.call(this)']
            })



 /*QJ.MPMZ.Shoot({
        img:'fireBall[60,2]',
        scale:[1,1],
        position:[['P'],['P']],
        initialRotation:['M'],
        moveType:['D',-1,0,0,0,0,0,0,0,0],
        anchor:[0.5,1.8],
		imgRotation:['F'],
		blendMode:1,
        existData:[],
        z:"W",collisionBox:['C',5],
        existData:[
			{t:['S','!TouchInput.drill_isLeftPressed()',true]},   
			{t:['G',['"enemy"','"object"']],a:['S','QJ.MPMZ.tl.ex_stickMagicExplode.call(this)']}
        ],
        moveF:[[0,0,QJ.MPMZ.tl.ex_stickMagicSpellChange]],
		deadJS:["{QJ.MPMZ.tl.ex_stickMagic.call(this)}"]
    });*/
}

//法术准备中的蓄力演出
QJ.MPMZ.tl.ex_stickMagicSpellChange = function() {

    if (this.time >= 600) return;
	if (!this) return;
	var newAnchorX = this.anchorX;
	var newAnchorY = this.anchorY - 0.0015;
	var newScale = this.scaleX + 0.0066;
	this.changeAttribute('anchor',[newAnchorX,newAnchorY]);
	this.changeAttribute('scale',[newScale,newScale]);
}


//成功发射后的法术弹幕
QJ.MPMZ.tl.ex_stickMagic = function() {
    let posX = this.x - $gameMap.displayX() * 48;  //this.inheritX();
    let posY = this.y - $gameMap.displayY() * 48;  //this.inheritY();
    let angle = this.rotation; //this.inheritRotation();
    var magicImage = "fireBall[60,2]";
    var magicScale = 1;//this.data.scaleX.d[0];  //this.scaleX;

    var speed = 9;
	
    QJ.MPMZ.Shoot({
		groupName:['playerBullet'],
        img:magicImage,
        position:[['S',posX],['S',posY]],
        initialRotation:['M'],
		imgRotation:['S',angle],
        scale:[magicScale,magicScale],//动态缩放
        moveType:['S',speed],
		blendMode:1,
        imgRotation:['F'],
        anchor:[0.5,0.5],
        existData:[	
		{t:['R',255],c:['S','this.anchorY <= 0.6']}
        ],
        z:"W",collisionBox:['C',10],
		moveF:[[0,0,QJ.MPMZ.tl.ex_bulletTrajectoryCorrection]],
		deadJS:["QJ.MPMZ.tl.ex_stickMagicExplode.call(this);QJ.MPMZ.tl.ex_conductiveEffectOnWater.call(this)"]
    });
}

QJ.MPMZ.tl.ex_stickMagicFaultyExplode = function() {

    let posX = this.x - $gameMap.displayX() * 48;  //this.inheritX();
    let posY = this.y - $gameMap.displayY() * 48;  //this.inheritY();
    var magicImage = "Fire2[5,2,4]";
    var magicScale = this.data.scaleX.d[0] * 0.5;  //this.scaleX;
	var magicDamage = Math.round(chahuiUtil.getVarianceDamage(2) * magicScale * 2);
	
    QJ.MPMZ.Shoot({
		groupName:['playerBullet'],
        img:magicImage,
        position:[['S',posX],['S',posY]],
        initialRotation:['S',0],
        scale:[magicScale,magicScale],//动态缩放
        moveType:['S',0],
        imgRotation:['F'],
        anchor:[0.5,0.65],
		blendMode:1,
        existData:[	
		{t:['Time',28]},
		{t:['G',['"enemy"','"object"']],a:['C',152,[magicDamage,0,0,0]],p:[-1,true,true]}
        ],
        z:"W",collisionBox:['C',40],
    });
	
     var seNames = "Fire3";
     var randomPitch = Math.randomInt(40) + 81;
     var se = { name: seNames, volume: 80, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);	
	
}

QJ.MPMZ.tl.ex_bulletTrajectoryCorrection = function() {

    if (this.anchorY <= 0.4) return;
	var magicScale = this.scaleX;
	var speed = 0.08 - ((magicScale - 1) / 4) * 0.04;
	var newAnchorY = this.anchorY - speed;
	this.changeAttribute('anchor',[0.5,newAnchorY]);
	if (this.anchorY <= 0.5 && !this.oneTimeEffect){
	this.oneTimeEffect = true;
	var magicDamage = Math.round(chahuiUtil.getVarianceDamage(2) * magicScale);	
	var newExistData = {t:['G',['"enemy"','"object"']]};
	this.addExistData(newExistData);
    }	


}

//在鼠标指向处定向释放AOE法术
QJ.MPMZ.tl.ex_designatedAreaMagic = function() {
	
    var magicImage = "EE10+1_ThunderOne3[5,6,3]";
    var magicScale = 1;  //this.scaleX;

    var speed = 0;
	
    QJ.MPMZ.Shoot({
		groupName:['playerBullet'],
        img:magicImage,
        position:[['M'],['M']],
        initialRotation:['S',0],
		imgRotation:['F'],
        scale:[magicScale,magicScale],//动态缩放
        moveType:['S',speed],
		blendMode:1,
        anchor:[0.5,0.7],
        existData:[	
		{t:['Time',88]},
		{c:['S','this.time>21'],t:['R',QJ.MPMZ.tl.ex_waterRegionIds.slice()],a:['F',QJ.MPMZ.tl.ex_conductiveEffectOnWater,[{}]],p:[-1,false,true]},
		{c:['S','this.time>21'],t:['B','water'],a:['F',QJ.MPMZ.tl.ex_conductiveEffectOnWater,[{}]],p:[-1,false,true]}
        ],
        z:"W",collisionBox:['C',20],
    });
}




//=============================================================================
// 水体识别：元素反应判断"碰到水了没有"统一走这里
//   ① 地图水面：region 8 / 88
//   ② 玩家制造的水球、水迹：groupName 含 'water' 的 QJ 弹幕
//      （spawnWaterPuddle、ex_WaterCannonSpreadBurstBullet 等）。水系法术没有像冻结、炎上
//      那样的异常状态，只能靠分组识别——新增水系弹幕记得加 'water' 组。
// 坐标一律是地图像素（弹幕的 x/y），不是屏幕坐标。
//=============================================================================
QJ.MPMZ.tl.ex_waterRegionIds = [8, 88];

// 水弹幕的有效半径：水迹按贴图上水洼的实际大小(48px 贴图里约 36px 宽) × 缩放(waterVolume/100)算，
// 其余取碰撞体半径
QJ.MPMZ.tl.ex_waterBulletRadius = function(bullet) {
    if (bullet.data.waterVolume > 0) return 18 * Math.abs(bullet.scaleX);
    return bullet.QJBody && bullet.QJBody.r > 0 ? bullet.QJBody.r : 24;
};

// 场上还没消失的水弹幕（淡出中的已 dead，不算）
QJ.MPMZ.tl.ex_liveWaterBullets = function() {
    const bullets = $gameMap._mapBulletsQJ;
    const result = [];
    for (const index of $gameMap.getGroupBulletListQJ('water')) {
        const bullet = bullets[index];
        if (bullet && !bullet.dead && bullet.data) result.push(bullet);
    }
    return result;
};

// 以 (x, y) 为圆心、radius 为半径的圆碰到的水弹幕
QJ.MPMZ.tl.ex_waterBulletsAt = function(x, y, radius = 0) {
    const tl = QJ.MPMZ.tl;
    return tl.ex_liveWaterBullets().filter(bullet => {
        const reach = tl.ex_waterBulletRadius(bullet) + radius;
        return (bullet.x - x) ** 2 + (bullet.y - y) ** 2 <= reach * reach;
    });
};

// (x, y) 处是否有水：地图水面，或半径 radius 内碰到玩家制造的水弹幕
QJ.MPMZ.tl.ex_isWaterAt = function(x, y, radius = 0) {
    const tl = QJ.MPMZ.tl;
    const region = $gameMap.regionId(Math.floor(x / $gameMap.tileWidth()), Math.floor(y / $gameMap.tileHeight()));
    return tl.ex_waterRegionIds.includes(region) || tl.ex_waterBulletsAt(x, y, radius).length > 0;
};

// 从 seeds 出发，按"边缘相接"广度优先收集相连的水弹幕。
// 返回 [{bullet, parent}]，parent 是该数组里的下标，种子为 -1。
QJ.MPMZ.tl.ex_waterNetwork = function(seeds, maxNodes = QJ.MPMZ.tl.ex_waterNetwork.maxNodes) {
    const tl = QJ.MPMZ.tl;
    const nodes = [];
    const taken = new Set();
    for (const bullet of seeds) {
        if (taken.has(bullet)) continue;
        taken.add(bullet);
        nodes.push({bullet, parent: -1});
    }
    const pool = tl.ex_liveWaterBullets().filter(bullet => !taken.has(bullet));
    for (let i = 0; i < nodes.length && nodes.length < maxNodes; i++) {
        const from = nodes[i].bullet;
        const fromRadius = tl.ex_waterBulletRadius(from);
        const distance = bullet => Math.hypot(bullet.x - from.x, bullet.y - from.y);
        const near = pool
            .filter(bullet => distance(bullet) <= fromRadius + tl.ex_waterBulletRadius(bullet) + tl.ex_waterNetwork.linkGap)
            .sort((a, b) => distance(a) - distance(b));
        for (const bullet of near) {
            if (nodes.length >= maxNodes) break;
            pool.splice(pool.indexOf(bullet), 1);
            nodes.push({bullet, parent: i});
        }
    }
    return nodes;
};
QJ.MPMZ.tl.ex_waterNetwork.linkGap = 8;     // 两滩水边缘间隙不超过这么多像素就算连在一起
QJ.MPMZ.tl.ex_waterNetwork.maxNodes = 10;   // 一次放电最多波及几滩水

// 水面上的一道闪电，伤害与 region 水面传导的闪电相同
QJ.MPMZ.tl.ex_waterConductLaser = function(data, damage = 2) {
    QJ.MPMZ.Laser(Object.assign({
        imgPoint: 'null1', img: "MSE/lightning_1[9,1,2]",
        judgeWidth: 10,
        judgeMode: ['W', 15],
        blendMode: 1,
        existData: [
            { t: ['Time', 18] },
            { t: ['G', '"enemy"'], a: ['F', QJ.MPMZ.tl.ex_toEnemyAttack, [damage, {nonPlayerDamage: true, magicAttack: true}]], p: [-1, false, true] },
            { t: ['P'], a: ['F', QJ.MPMZ.tl.ex_playerDamageCheck, [damage, 2, 0, 0]], p: [-1, false, true] },
        ],
    }, data));
};

// 沿相连的水球、水迹放电：从 this（放电源）连到 seeds，再逐滩连到相邻的水，
// 每段一道闪电，每滩水再溅出两道电弧。
QJ.MPMZ.tl.ex_conductWaterBullets = function(seeds, damage = 2) {
    const tl = QJ.MPMZ.tl;
    // 一个雷劈中几滩水、几个目标同时触电时，同一片水只放一次
    const now = Graphics.frameCount;
    seeds = seeds.filter(bullet => !(now - bullet._shockedAt < tl.ex_conductWaterBullets.cooldown));
    if (seeds.length === 0) return;
    const nodes = tl.ex_waterNetwork(seeds);
    for (const {bullet} of nodes) bullet._shockedAt = now;

    const dx = $gameMap.displayX() * $gameMap.tileWidth();
    const dy = $gameMap.displayY() * $gameMap.tileHeight();
    AudioManager.playSe({ name: "Thunder10", volume: 60, pitch: Math.randomInt(60) + 70, pan: 0 });

    for (const {bullet, parent} of nodes) {
        const from = parent < 0 ? this : nodes[parent].bullet;
        const radius = tl.ex_waterBulletRadius(bullet);
        // 放电源已经落在这滩水里就不必再连一道
        if (Math.hypot(bullet.x - from.x, bullet.y - from.y) > radius) {
            const sx = from.x - dx, sy = from.y - dy, ex = bullet.x - dx, ey = bullet.y - dy;
            tl.ex_waterConductLaser({
                position: [['S', sx], ['S', sy]],
                rotation: ['PO', [['S', ex], ['S', ey]]],
                length: ['D', ['S', sx], ['S', sy], ['S', ex], ['S', ey]],
                imgStretchMode: 'C',
            }, damage);
        }
        for (let i = 0; i < 2; i++) {
            tl.ex_waterConductLaser({
                position: [['S', bullet.x - dx], ['S', bullet.y - dy]],
                rotation: Math.random() * 360,
                length: ['S', radius * 1.5 + 16, 0, [['R', [254, 255]]]],
            }, damage);
        }
    }
};
QJ.MPMZ.tl.ex_conductWaterBullets.cooldown = 24;   // 帧

// 一道电落在地图像素 (x, y)：radius 内碰到水球、水迹就沿相连的水放电，落点在地图水面(region)上就向四周放射。
// 给雷系法杖这类"落点已知、不能被反应消耗掉"的法术用；extra.skipRegion 让同一次施法的多个落点只放射一次。
// 返回 {pools, region}：这次是否碰到水球/水迹、是否落在地图水面。
QJ.MPMZ.tl.ex_lightningStrikeAt = function(x, y, radius = 0, extra = {}) {
    const tl = QJ.MPMZ.tl;
    const tileWidth = $gameMap.tileWidth(), tileHeight = $gameMap.tileHeight();
    const source = {
        x, y,
        inheritX: () => x - $gameMap.displayX() * tileWidth,
        inheritY: () => y - $gameMap.displayY() * tileHeight
    };
    const pools = tl.ex_waterBulletsAt(x, y, radius);
    const region = !extra.skipRegion &&
        tl.ex_waterRegionIds.includes($gameMap.regionId(Math.floor(x / tileWidth), Math.floor(y / tileHeight)));
    if (pools.length > 0) tl.ex_conductiveEffectOnWater.call(source, {waterBullets: pools, damage: extra.damage});
    if (region) tl.ex_conductiveEffectOnWater.call(source, {damage: extra.damage});
    return {pools: pools.length > 0, region};
};

//电系法术在水面的传导
// 触碰到水球、水迹（args.bulletTarget 带 'water' 组，或 extra.waterBullets 直接给出）时
// 沿相连的水弹幕放电；否则按地图水面(region)向四周放射闪电。
QJ.MPMZ.tl.ex_conductiveEffectOnWater = function(extra, args) {
    // 有明确攻击来源时取减防前伤害的15%；感电状态等无来源放电仍用2，不再逐跳衰减。
    const damage = extra?.damage == null ? 2 : extra.damage * 0.15;
    const touched = extra?.waterBullets
        ?? (args?.bulletTarget?.data?.groupName?.includes('water') ? [args.bulletTarget] : null);
    if (touched) {
        QJ.MPMZ.tl.ex_conductWaterBullets.call(this, touched, damage);
        return;
    }

    let posX = this.inheritX();
    let posY = this.inheritY();
	let index = this.index;
	let limit = Math.randomInt(4) + 4;
	let laserLength = ['S',480,0,[['B',['LightningReflection']],['R',[0,254,255]]]];
	//闪电音效
	 
	let seNames = "Thunder10";
    let randomPitch = Math.randomInt(60) + 70;
    let se = { name: seNames, volume: 60, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);		

    if ($gameParty.leader().isStateAffected(9)) laserLength = ['S',60,0,[['B',['LightningReflection']],['R',[254,255]]]];
	if ($gameParty.leader().isStateAffected(67)) laserLength = ['S',480,0,[['B',['LightningReflection']],['R',[0,254,255]]]];
	
    for (let i=0;i<limit;i++) {
        QJ.MPMZ.Laser({
			imgPoint:'',img:"MSE/lightning_1[9,1,2]",
			rotation:i*60+60*Math.random()-30,
			judgeWidth:10,
			judgeMode:['W',15],
			blendMode:1,
			length:laserLength,
            existData:[
			{ t: ['Time', 18] },
			{t:['G','"enemy"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[damage,{nonPlayerDamage:true,magicAttack:true}]],p:[-1,false,true]},
			{t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[damage,2,0,0]],p:[-1,false,true]},
			],
			position:[posX,posY]
        });
    }
};





//旧版闪步太刀
QJ.MPMZ.tl.APC_dashIai = function(damage) {
	
    let weaponImage = "weapon/weaponTrail30";
	let weaponDamage = damage;	
        weaponDamage += Math.randomInt(15);	  

	// 安卓版刀光会报错
	let TrailEffect = [];
    if (!Utils.isMobileDevice()) {
        TrailEffect = [{
            img:['L',0.5,72,0,0.999999999,0.4,0,0,0],
            existTime:0,
			blendMode:1,
			alpha:0.75,
            disappearTime:20,
            imgStretchMode:0,
			ifProjctileWait:true,
            hOrV:true
        }];
    }
	let eid  = this._eventId;
    let posX = `$gameMap.event(${eid})?.screenBoxXShowQJ()||0`;
    let posY = `$gameMap.event(${eid})?.screenBoxYShowQJ()||0`;
	
	let dashIai = QJ.MPMZ.Shoot({
        img:weaponImage,
        position:[['S',posX],['S',posY]],
        initialRotation:['ED',eid,235],
        moveType:['D',true],
		opacity:0,
		scale:3,
        imgRotation:['R',10,true],
        anchor:[0.5,0.5],
        existData:[
            {t:['Time',36]},
            {t:['P'],a:['F',QJ.MPMZ.tl.ex_playerDamageCheck,[weaponDamage,1,0,0]],p:[-1,false,true],c:['S','!QJ.MPMZ.tl.ex_playerBulletPhasing()']}
        ],
        moveJS: [
		    [25,999,`this.changeAttribute("imgRotation",['S',this.rotationImg])`]
		],
		collisionBox:['R',8,64],
        trailEffect:TrailEffect,
	
    });
	
}


//=============================================================================
//异常状态
//=============================================================================


//冰电反应
QJ.MPMZ.tl.ex_iceElectricReaction = function(target) {
    
	if (target) {
    var events = $gameMap.event(target.data.extra);
	  if (!events) {
		  return;
	  }
	events._IsDisabledCounter += 120;
	let times = Math.round(events._IsDisabledCounter / 6.28);
    Fuku_Plugins.EventTremble.start(target.data.extra, 1, 1, times, target.data.trembleStopCondition);
	target.changeAttribute('scale',[1,1]);

    let posX = target.inheritX();
    let posY = target.inheritY();
	var limit = Math.randomInt(4) + 8;
	
	//闪电音效
	 var seNames = "Thunder10";
     var randomPitch = Math.randomInt(60) + 70;
     var se = { name: seNames, volume: 60, pitch: randomPitch, pan: 0 };
     AudioManager.playSe(se);		
	
    for (let i=0;i<limit;i++) {
        QJ.MPMZ.Laser({
			imgPoint:'',img:"MSE/lightning_1[9,1,2]",
			rotation:i*60+60*Math.random()-30,
			judgeWidth:10,	
			scaleX:0.2,
			blendMode:1,
			judgeMode:['W',30],
			length:['S',96,0,[['B',['LightningReflection']],['R',[254,255]]]],
            // 每道闪电 10~20 点（原来调用的 152 号公共事件已清空，不扣血）：脱手伤害（元素反应）、魔法紫字、无视防御
            existData:[{t:['BE',target.index]},{t:['G','"enemy"'],a:['F',QJ.MPMZ.tl.ex_toEnemyAttack,[10 + Math.randomInt(11), {nonPlayerDamage:true,magicAttack:true,ignoreDefense:true,noHitEffect:true,noDurLoss:true}]],p:[-1,false,true]},],position:[posX,posY]
        });
    }	
	
	}
}
	


/*
//玩家炎上
QJ.MPMZ.tl.ex_playerBurn = function(damage) {

$gameParty.leader().addState(8);

if (!damage) {
 var damage = 1;
}

if(!$gameMap.getGroupBulletListQJ('playerBurn').length > 0){

QJ.MPMZ.Shoot({
groupName:['playerBurn','burn'],
img:"burn[6,10,1]",
position:[['P'],['P']],
initialRotation:['S',0],
imgRotation:['F'],
blendMode:1,
scale:[0.4,0.4],
anchor:[0.5,0.5],
moveType:['B',-1],
collisionBox:['C',72],
existData:[ 
{t:['S','!$gameParty.leader().isStateAffected(8)',true],d:[0,30],c:['S','this.time>20']},
{t:['P'],a:['C',202,[damage,0,0,0]],p:[-1,false,true],c:['T',0,30,true],d:[0,30]},
 {t:['G',['"enemy"','"object"']],a:['C',202,[damage,0,0,0]],p:[-1,false,true],c:['T',0,30,true],d:[0,30]},
 {t:['B',['freeze']],a:['S','$gameParty.leader().removeState(8)'],d:[0,30],an:181},
 {t:['R',8],a:['S','$gameParty.leader().removeState(8)'],d:[0,30],an:181},
],

});	

   }
}
*/

//=============================================================================
//第三方模板
//=============================================================================


// 敌人名字颜色:读敌人数据库备注,写法同 Drill_ItemTextColor 的物品备注:
//   <颜色:1> = Drill 颜色核心第 1 号颜色(→ \c[101],红色);<颜色:#66ccff> → \cc[#66ccff];没写返回空串。
// 颜色是全语言通用的,写在数据库里就不用每个语言的 MapEventDialogueXX001.json 各写一遍
QJ.MPMZ.tl.enemyNameColorCode = function(dbEnemyId) {
    const raw = $dataEnemies[dbEnemyId]?.meta?.['颜色'];
    const v = typeof raw === 'string' ? raw.trim() : '';
    if (/^\d+$/.test(v) && Number(v) >= 1) return `\\c[${100 + Number(v)}]`;
    if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return `\\cc[${v}]`;
    return '';
};

QJ.MPMZ.tl.enemyDescriptionTextGeneration = function(enemyId, oid) {
    let raw = [];
    const event = $gameMap.event(enemyId);
    if (!event) {
        console.log('无效事件ID', enemyId);
        return "";
    }
    let eid = event.eventId();
    if (event._sourceeventId) eid = event._sourceeventId;
    if (Number(oid)) eid = oid;
    const table = window.prototypeEventTemplate?.[String(eid)];
    if (table) {
        let objectName = table["objectName"].join();
        // 名字颜色:数据库备注 <颜色:n> 加在名字最前面;多语言文件里名字自带的颜色代码排在它后面,照旧最后生效(旧写法兼容)。
        //   都没有 = 默认浅白
        const nameColor = QJ.MPMZ.tl.enemyNameColorCode($gameSelfVariables.value([$gameMap.mapId(), event.eventId(), 'enemyId']));
        if (nameColor) {
            objectName = `${nameColor}${objectName}\\c[0]`;
        } else if (!objectName.includes("\\c[")) {
            objectName = `\\cc[#efecec]${objectName}\\c[0]`;
        }
        const sentouryoku = table["sentouryoku"].join();
        let descriptionArray = table["description"];
        if (table["garble"]) {
            if (!$gameParty.leader().hasSkill(17)) {
                descriptionArray = garble(descriptionArray);
            }
        }
        const titleFontSize = 26;
        const descFontSize = 15;
        // 开始填充描述字段
        if (objectName) raw.push(`\\fs[${titleFontSize}]${objectName}\\py[5]`);  
        if (objectName && sentouryoku) raw.push("\\HSEP");
        if (sentouryoku) raw.push(`\\fr\\fs[32]\\i[16]\\cc[#efecec] \\fn[Chiron GoRound TC]\\fs[35]${sentouryoku}\\py[5]`);  
        if (descriptionArray) {
            let prefix = `\\fs[${descFontSize}]\\fi\\c[110]`;
            let descriptionLines = descriptionArray.map(function(line) {
                if (!line.startsWith(prefix)) {
                    return prefix + line;
                }
                return line;
            });
            //raw.push(" ");
            descriptionLines[0] = `\\fr\\fs[${descFontSize}]✦` + descriptionLines[0]; 
            // Keep paragraph spacing inline: a standalone PY row also consumes
            // a full line height when raw is joined with newlines.
            if (descriptionLines.length > 0) {
                descriptionLines[0] = "\\py[10]" + descriptionLines[0];
                descriptionLines[descriptionLines.length - 1] += "\\py[10]";
                raw.push(...descriptionLines);
            }
        }
        // 填充掉落信息
        const enemyId = $gameSelfVariables.value([$gameMap.mapId(), event.eventId(), 'enemyId']);
        if ( enemyId > 0 ) {
            let dropsText = window.prototypeEventTemplate["possibleDrops"].join();
            let dropsNotification = `\\py[5]\\fr\\fs[${descFontSize}]✦${dropsText}:`;
            let enemy = $dataEnemies[enemyId];			   
            if (enemy) {
                let needNotification = false;
                for (let i = 0; i < enemy.dropItems.length; i++) {
                    if (enemy.dropItems[i].kind > 0) {
                        if (!needNotification) {
                            raw.push(dropsNotification); 
                            needNotification = true;
                        }
                        let drops = "";
                        let itemId = enemy.dropItems[i].dataId;
                        if (enemy.dropItems[i].kind === 1)  drops = `\\ii[${itemId}]`;
                        if (enemy.dropItems[i].kind === 2)  drops = `\\iw[${itemId}]`; 
                        if (enemy.dropItems[i].kind === 3)  drops = `\\ia[${itemId}]`; 
                        raw.push(`\\fs[${descFontSize}]${drops}`); 
                    }
                }
            }
        }     
    }
    return raw.join("\n");
};

//效果字
// 按 RiiTegakiFude 竖排程序生成发光字(QJ ['T'] 的 glow,位图按参数缓存)。新的效果字往表里加一行。
// 旧贴图 img/projectiles/RPG_effectFonts/ 已从工程删除(自动更新不删文件,老玩家本地仍有残留,旧存档不用另做兼容)。
// 默认 blur 6 叠画 3 次,和旧贴图的光晕衰减对拍过;氷結、中毒的旧贴图单独调过,这里照样单独写。
QJ.MPMZ.tl.EFFECT_FONTS = {
    bingjie:  { text: "氷結", color: "#0d08ff", blur: 10 },
    buqu:     { text: "不屈", color: "#2ff18f" },
    dalei:    { text: "打雷", color: "#dda336" },
    huixin:   { text: "会心", color: "#0aeee0" },
    jisi:     { text: "即死", color: "#f13030" },
    mangmu:   { text: "盲目", color: "#040404" },
    miss:     { text: "無駄", color: "#030303" },
    tongji:   { text: "痛撃", color: "#2ff18f" },
    xueyan:   { text: "血煙", color: "#ff0909" },
    yanshang: { text: "炎上", color: "#ff5f09" },
    zaidong:  { text: "再動", color: "#0925ff" },
    zhongdu:  { text: "中毒", color: "#42186d", blur: 10, passes: 1, spread: 0.5 },
    zhousha:  { text: "呪殺", color: "#900aee" },
};
QJ.MPMZ.tl.ex_effectFontImg = function(type) {
    const def = QJ.MPMZ.tl.EFFECT_FONTS[type];
    if (!def) return null;
    return ['T', {
        text: def.text,
        arrangementMode: 1,
        fontSize: def.fontSize || 25,
        fontFace: "RiiTegakiFude",
        textColor: def.core || "#ffffff",
        glow: {
            color: def.color,
            blur: def.blur !== undefined ? def.blur : 6,
            passes: def.passes !== undefined ? def.passes : 3,
            spread: def.spread || 0,
            lineGap: 1,
        },
    }];
};
QJ.MPMZ.tl.ex_effectFonts = function(type, target) {
     if (target === -1) {
      target = $gamePlayer;
       } else if (target > 0) {
      target = $gameMap.event(target);
     }
	if (!target) return;
    const img = QJ.MPMZ.tl.ex_effectFontImg(type);
    if (!img) {
        console.warn("[ex_effectFonts] 效果字表里没有这个类型:", type);
        return;
    }

    QJ.MPMZ.Shoot({
        img:img,
        position:[['S',target.screenShootXQJ()],['S',target.screenShootYQJ()]],
		scale:[0.5,0.5],
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:'0|1~90/0',
        moveType:['S','0|1~90/0.1~999|0.1'],
        blendMode:0,
        existData:[	
		{t:['Time',90]},
        ],       
    });
}

//坠落杀
QJ.MPMZ.tl.ex_fallingDeath = function(XX,YY) {
    let posX = this.inheritX();
    let posY = this.inheritY();
	let action = ['C',134,[4,0,0]];
	let collisionBox = ['R',XX,YY];
	
	QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['G',['"enemy"','"object"']],action,collisionBox);
	QJ.MPMZ.rangeAtk([['S',posX],['S',posY]],['P'],action,collisionBox);
	
}

QJ.MPMZ.tl.ex_stealPlayerChips = function() {
	
    var actor = $gameParty.leader();  
	var armorId = 50;
    var equips = actor.equips();  
	var found = false;
	
    for (var i = 0; i < equips.length; i++) {
        var item = equips[i];
        if (item && item.etypeId === 2 && item.baseItemId === armorId) {       
		found = true;
        //偷掉薯条的演出
	    var name_str = $dataItems[170].name;
		var color_code = $gameTemp.drill_ITC_getColorCode_Item( 170 );
		if( color_code != "" ){ name_str = "\\cc[" + color_code + "]" + name_str + "\\c[0]"; }
		var context = "\\fs[32]\\i[" + $dataItems[170].iconIndex + "]\\fr";
		    context += name_str;
			$gameSystem._drill_GFTH_styleId = 4;
			$gameTemp.drill_GFTH_pushNewText( context );
		    //减少薯条耐久度
            $dataArmors[item.id].durability -= 1;
			$gameVariables.setValue(290, $gameVariables.value(290) + 1);
            if ($dataArmors[item.id].durability <= 0) {
	         actor.changeEquipById(i+1, null);
             $gameParty.loseItem($dataArmors[item.id], 1);		
			 $gameTemp.reserveCommonEvent(100);
			}
            break;
        }
    }	
     //玩家不再拥有薯条后海鸥退场
     if (!found) {
       this.changeAttribute("moveType",['S',5]);
	   var fadeOut = this.time + 120;
	   var deadJS = 'this.time>' + fadeOut;
	   this.addExistData({t:['S',deadJS,true],d:[0,30]});
	   var se = { name: 'Seagull Cry', volume: 80, pitch: 100, pan: 0 };
       AudioManager.playSe(se);
    }
    
	
};

QJ.MPMZ.tl.ex_additionalDamageBonus = function() {
var stateName = 'enemyBurn' + this.targetId;
if($gameMap.getGroupBulletListQJ(stateName).length > 0){
this.sendValue[0] *= 1.2;
this.sendValue[0] = Math.round(this.sendValue[0]);
  }
}

// 天上之石碎片获取演出
QJ.MPMZ.tl.getPhilosophersFragmentTextDisplay = function () {
	
	let textArray = window.mapCommonEventDialogue?.PhilosophersFragment;
    if (!textArray) {
		textArray = {
        	"title": [
            	"Philosopher's Fragment"
			],
        	"description50": [
            	"A special shard obtained from the Red Beast",
				"If various shards can be collected",
				"it might help improve ${}'s condition"
			],
        	"description56": [
            	"A special shard obtained from the Maid Bunny",
				"If various shards can be collected",
				"it might help improve ${}'s condition"
			]		
       	};	
	}
	// 图片在120帧内由1.5倍缩到1倍；文字晚30帧出现，从1.375倍完成剩余90帧。
	const textScale = '0|1.375~90/1~99999999|1';
	const textOpacity = '0|0~90/1~99999999|1';
	// 共用图片中心(960,540)，用固定锚点保留原文字中心(1120,y)及550宽的左对齐排版。
	const anchorX = (960 - (1120 - 550 / 2)) / 550;
	const titleHeight = Math.floor(25 * 96 / 72); // 与QJ横排文字画布的默认高度一致。
	// 标题名显示
	let titleText = textArray.title;
	    titleText = Array.isArray(titleText) ? titleText.join("\n") : (titleText ?? "");
	let titleArgs = { text: titleText, x:960, y:540, width:550, height:titleHeight, textAlign:4, fontSize:25, fontFace:"MPLUS2ExtraBold", scale:textScale, opacity:textOpacity,
		anchor: [anchorX, 0.5 + (540 - 480) / titleHeight]};
	QJ.MPMZ.tl.customShootText(titleArgs);
	// 描述显示
    let desc      = "description" + $gameMap.mapId();
	let descArray = textArray[desc];
	let font      = DrillUp.g_DFF_fontFace;
	let fontSize  = 14;
	if (ConfigManager.language < 2)  fontSize = 16;
    let lineGap   = fontSize + 6;	
	if (Array.isArray(descArray)) {
		for (let i = 0; i < descArray.length; i++) {
		  if (descArray[i] == null) continue;     
		  let descText = descArray[i];
		  // 检查是否需要替换妹妹名称
          const match  = String(descText).match(/\$\{([^}]*)\}/);
	      if (match)  {
			  let name = String($gameStrings.value(120));
			  descText = String(descText).replace(/\$\{[^}]*\}/g, name);	
	      }		  
		  let height   = 535 + (i * lineGap);
		  let descArgs = { text: descText, x:960, y:540, width:550, height:lineGap, textAlign:4, fontSize:fontSize, fontFace:font, fontBold:"false", scale:textScale, opacity:textOpacity,
			  anchor: [anchorX, 0.5 + (540 - height) / lineGap]};
		  QJ.MPMZ.tl.customShootText(descArgs);
	    }
	}
};


// 自定义显示文字
QJ.MPMZ.tl.customShootText = function (opts) {
	
  opts = opts || {};
  let z = $gameScreen.zoomScale();
  let autoScale = (opts.autoScale !== false);     // 默认：随地图缩放自动补偿

  // 坐标补偿：autoScale 时把屏幕坐标除以 zoom（保持原逻辑不变）
  let sx = autoScale ? (opts.x / z) : (opts.x || 0);
  let sy = autoScale ? (opts.y / z) : (opts.y || 0);

  // 缩放：scale 参数彻底交给用户（支持 DEFrameQJ 动画字符串，如 '0|2~240/0.5~99999999|0.5'）。
  //   地图缩放补偿不再覆盖 scale，改由 freeScale 施加（见 Shoot 之后），
  //   最终 = scale动画 × timelineB × freeScale，二者相乘、互不覆盖。
  //   用 != null 判断，避免 scale:0（想让文字从 0 放大）被旧的 || 误当 falsy 丢弃。
  //   默认 1（× freeScale 1/z = 1/z），与旧的"固定 1/z、不动画"行为完全一致，
  //   不改动现有未传 scale 的调用；只有显式传 scale 才动画。
  let scaleVal = (opts.scale != null ? opts.scale : 1);

  let textCfg = {
    text: String(opts.text || ""),
    arrangementMode: 0,
    textColor: opts.textColor || "#ffffff",
    fontSize: (opts.fontSize != null ? opts.fontSize : 16),
    outlineColor: (opts.outlineColor || "#ff1818"),
    outlineWidth: (opts.outlineWidth != null ? opts.outlineWidth : 0),
    fontFace: (opts.fontFace || "Noto Sans JP Black"),
    fontItalic: !!opts.fontItalic,
    fontBold: (opts.fontBold == false),          // 默认加粗
    width: (opts.width != null ? opts.width : -1),
    height: (opts.height != null ? opts.height : -1),
    textAlign: (opts.textAlign != null ? opts.textAlign : 5),
    lineWidth: 0,
    lineColor: "#ffffff",
    lineRate: 1.0,
    backgroundColor: null,
    backgroundOpacity: 1,
    advanced: !!opts.advanced,
    shadowBlur: (opts.shadowBlur != null ? opts.shadowBlur : 0),
    shadowColor: (opts.shadowColor || "#ff0000"),
    shadowOffsetX: (opts.shadowOffsetX || 0),
    shadowOffsetY: (opts.shadowOffsetY || 0),
	BossIndex: (opts.BossIndex|| 1),
  };
  
  let bullet = QJ.MPMZ.Shoot({
    img: ['T', textCfg],
    position: [['S', sx], ['S', sy]],
	groupName: (opts.groupName || ['customText']),
    initialRotation: ['S', 180],
    imgRotation: ['S',0],
    opacity: (opts.opacity != null ? opts.opacity : '0|0~240/1~99999999|1'),
    moveType: opts.moveType || ['S', 0],
    z: (opts.z || "A"),
    scale: scaleVal,
    onScreen: true,
    anchor: (opts.anchor || [0.5, 0.5]),
    existData: (opts.existData || []),
	moveF: (opts.moveF || []),
    moveJS: (opts.moveJS || [])
  });
  // 地图缩放补偿：乘到 freeScale 上，与 scale 动画相乘 → 既保留缩放动画又抵消地图 zoom。
  //   autoScale=false 时不补偿（freeScale 保持默认 1）。
  //   注意：若 moveType 用了 'Free' 模式，它会每帧改写 freeScale、覆盖此补偿。
  if (bullet && autoScale) {
    bullet.freeScale = (Number(bullet.freeScale) || 1) * (1 / z);
  }
  return bullet ? bullet.index : -1;

};

//有害地形
QJ.MPMZ.tl.ex_hazardousTerrainDamage = function(baseDamage,terrainType,args) {
     // 处于飞行飘浮状态的对象（玩家、事件都算）不受地形伤害影响：不扣血、不附加异常、不播音效
     if (args?.target?._Drill_ECE?.playing_type === "空中飘浮") return;
     let damageType;
	 let effectId;
     let realDamage = baseDamage || 1;
     let randomPitch = Math.randomInt(30) + 91;
     AudioManager.playSe({ name: "Damage5", volume: 70, pitch: randomPitch, pan: 0 });
          switch (terrainType) {
    case "poison": // 毒沼泽
        damageType = 3;       
        effectId = 5;     
        break;
    case "lava": // 熔浆
        damageType = 2;       
        effectId = 8;      
        break;
    case "ice": // 冰地板
        damageType = 3;       
        effectId = 9;    
        break;
      }	
	 
     if (args.target && args.target instanceof Game_Event) {
		 args.target.requestAnimation(141);	
		 let eventId = args.target._eventId;	
	     // 扣血走统一伤害结算入口 B：脱手伤害、不减防御，数字颜色照旧（毒沼泽、冰地板紫字，熔浆红字）
	     QJ.MPMZ.tl.ex_damageEnemy.call(this, args.target, realDamage,
	         {nonPlayerDamage: true, ignoreDefense: true, damageNumber: {index: damageType, oy: -72}});
	     // 附加异常照旧：每跳都掷（打死的那一跳、无敌目标也掷，异常函数自己查"免疫异常"）
		 let chance = 0.1 * QJ.MPMZ.tl.ex_getEnemyStateEffectiveness(eventId,effectId,effectId > 0);
		 if (chance > Math.random()){

          switch (terrainType) {
    case "poison": // 毒沼泽
        QJ.MPMZ.tl.ex_enemyPoison.call(args.target,10,360);    
        break;
    case "lava": // 熔浆
        QJ.MPMZ.tl.ex_enemyBurn.call(args.target,6);       
        break;
    case "ice": // 冰地板
        QJ.MPMZ.tl.ex_enemyFreeze.call(args.target,120);    
        break;
      }				 
			 
		 }
		 return true;
	 }
	
    if (args.target && args.target instanceof Game_Player) {
		$gamePlayer.requestAnimation(141);	
		SimpleMapDamageQJ.put(damageType,-1,realDamage,0,-72);	 
	    const hpDamage = QJ.MPMZ.tl.ex_playerShieldAbsorb(realDamage);
	    $gameParty.leader().gainHp(-hpDamage);
	   //重伤判定
 	   if( hpDamage > 0 && $gameParty.leader().hpRate() <= 0.2 ) {
		 $gameScreen.startShake(1, 8, 30);	
		 QJ.MPMZ.tl.ex_playerDamageFlash();
 	       }		
		let chance = 0.1 * $gameParty.leader().stateRate(effectId);
		if (chance > Math.random()){
          switch (terrainType) {
    case "poison": // 毒沼泽
        QJ.MPMZ.tl.ex_playerPoison(4,3);   
        break;
    case "lava": // 熔浆
        QJ.MPMZ.tl.ex_playerBurning(4, 2);       
        break;
    case "ice": // 冰地板
        QJ.MPMZ.tl.ex_playerFreeze(5);    
        break;
      }				
		}			
	}

};


QJ.MPMZ.tl.ex_spaceTimeRiftActivate = function() {

    let posX = 400;
    let posY = 300;
    QJ.MPMZ.Shoot({
        img:'30FPS_AC2Q011_Delete[5,10,4]',
        position:[['S',posX],['S',posY]],
		scale:[0.5,0.5],
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:1,
        moveType:['S',0],
        blendMode:0,
        existData:[	
		{t:['Time',199]},
        ],       
		moveF:[
		[190,999,QJ.MPMZ.tl.ex_spaceTimeRift]
		]
    });
	
};

QJ.MPMZ.tl.ex_spaceTimeRift = function() {
	
    let posX = this.inheritX();
    let posY = this.inheritY();
    QJ.MPMZ.Shoot({
        img:'30FPS_AC2Q011_Delete',
        position:[['S',posX],['S',posY]],
		scale:[0.5,0.5],
        initialRotation:['S',0],
        imgRotation:['F'],
		opacity:1,
        moveType:['S',0],
        blendMode:0,
        existData:[	
		//{t:['Time',199]},
        ],       
		deadF:[[]]
    });
}




/*
    var _DataManager_loadDataFile = DataManager.loadDataFile;
    DataManager.loadDataFile = function(name, src) {

		var lang = 2;
        var langFolder = "";
        if (lang === 0) {
            langFolder = "cn/";
        } else if (lang === 1) {
            langFolder = "jp/";
        } else if (lang === 2) {
            langFolder = "en/";
        }
        _DataManager_loadDataFile.call(this, name, langFolder + src);
    };
*/

// 大熔岩地带-绳子判定
QJ.MPMZ.tl.ex_ropeCollisionBox = function() {
	
    QJ.MPMZ.Shoot({
		groupName: ['rope'],
        position: [['Map', 2], ['Map', 6]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.65, 0.5],
        collisionBox: ['R', 192, 12],
        existData: [
        ],
		moveF:[
		  [15,10,QJ.MPMZ.tl.ex_checkPlayerIsOnRope,[]]
		]
    });
	
    QJ.MPMZ.Shoot({
		groupName: ['rope'],
        position: [['Map', 29], ['Map', 8]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.5, 0.5],
        collisionBox: ['R', 144, 12],
        existData: [
        ],
    });

    QJ.MPMZ.Shoot({
		groupName: ['rope'],
        position: [['Map', 32], ['Map', 9]],
        initialRotation: ['S', 0],
        imgRotation: ['F'],
        moveType: ['S', 0],
        anchor: [0.5, 0.5],
        collisionBox: ['R', 144, 12],
        existData: [
        ],
    });
	
};

// 熔岩带-玩家是否站在绳子上
QJ.MPMZ.tl.ex_checkPlayerIsOnRope = function() {
	
    if (!this) return;
    const player = $gamePlayer;
    if (player._Drill_ECE?.playing_type === "空中飘浮") return;
    if ( $gameMap.regionId( Math.floor(player.centerRealX()), Math.floor(player.centerRealY()) ) !== 250 || player.isJumping() )  return;

    let xx = player.screenShootXQJ();
    let yy = player.screenShootYQJ() + 18;
	if ( QJ.MPMZ.rangeAtk([['S', xx],['S', yy]],['B','rope'],[],['R',20,4],{anchorX:0.5,anchorY:0.86}).length == 0 ) {	
		if ($gameStrings.value(20).trim() == "" ) {			
		    $gameMap.steupCEQJ(135,1,{skipFall:true});	
	    }	   
	}
};

Game_Map.prototype.doesTargetEventExist = function(extra = {}) {
    let eid = $gameVariables.value(13);
    if (extra.eid !== undefined) eid = extra.eid;
    if (typeof eid !== 'number' || eid <= 0) return false;
    return !!$gameMap.event(eid);
};

Game_Map.prototype.isAnyEventStartingQJ = function() {
    return this.events().some(function(event) {
        //return event.isStarting() || (event._interpreter&&event._interpreter.isRunning()) || event._commonEventQJ.length > 0;
		return event.isStarting() || event._commonEventQJ.length > 0;
    });
};

Game_Map.prototype.isEventRunningQJ = function() {
    return this._commonEventQJ.length > 0 || this._interpreter.isRunning() || this.isAnyEventStartingQJ();
};


Game_Map.prototype.cleanCommonEventQJ = function(keepMapId = 4) {
  const q = this._commonEventQJ;
  if (!q) return 0;

  let marked = 0;

  // 小工具：对一个条目做判断并打标
  const markIfNeed = (it) => {
    if (!it || typeof it !== 'object') return;
    const id = it._mapId;           // 可能是 undefined
    if (id !== keepMapId) {         // 不等于要保留的 mapId 都打标
      it.overLifeQJ = true;
      marked++;
    }
  };

  if (Array.isArray(q)) {
    for (let i = 0, n = q.length; i < n; i++) markIfNeed(q[i]);
  } else if (q && typeof q === 'object') {
    for (const k of Object.keys(q)) markIfNeed(q[k]);
  }
  return marked; // 返回标记数量，便于调试
};


// 打开存档界面前消灭所有子弹
Game_Interpreter.prototype.command352 = function() {

    if (!$gameParty.inBattle()) {
        SceneManager.push(Scene_Save);
    }
    return true;
    /*
    // 1. 先清空子弹数据
    QJ.MPMZ.ClearAll();

    // 2. 确认清空成功
    const lengthOk = $gameMap._mapBulletsQJLength === 0;
    const objOk    = Object.keys($gameMap._mapBulletsQJ  || {}).length === 0;
    const nameOk   = Object.keys($gameMap._mapBulletsNameQJ|| {}).length === 0;

    if (lengthOk && objOk && nameOk) {
      if (!$gameParty.inBattle()) {
        SceneManager.push(Scene_Save);
      }
	}
    return true;
    */
};


QJ.MPMZ.tl.fixedItemDataErrors = function() {
    let independentWeaponIds = [];
    if (DataManager._independentWeapons && Array.isArray(DataManager._independentWeapons)) {
    DataManager._independentWeapons.forEach(function(weapon) {
        if (weapon && weapon.baseItemId) {  
        independentWeaponIds.push(weapon.baseItemId);
        }
    });
    }
    $gameNumberArray.setValue(66,independentWeaponIds);

    let independentArmorIds = [];
    if (DataManager._independentArmors && Array.isArray(DataManager._independentArmors)) {
    DataManager._independentArmors.forEach(function(armor) {
        if (armor && armor.baseItemId) {  
        independentArmorIds.push(armor.baseItemId);
        }
    });
    }
    $gameNumberArray.setValue(67,independentArmorIds);

    QJ.MPMZ.Shoot({
    existData: [
        { t: ['Time', 60] }  
    ],
    moveJS:[
        [15,9999,"DataManager.cleanupIndependentDatabaseItems();$gameParty.cleanupIndependentPartyItems()"],
        [25,9999,"$gameNumberArray.value(66).forEach(function(id) {$gameParty.gainItem($dataWeapons[id], 1)})"],
        [30,9999,"$gameNumberArray.value(67).forEach(function(id) {$gameParty.gainItem($dataArmors[id], 1)})"]
    ]
    });
};

//针对旧存档玩家重置装备
QJ.MPMZ.tl._refreshEquipByBaseIds = function(kind, baseIds, opt) {
  opt = opt || {};
  var ids = Array.from(new Set((baseIds || []).map(function(n){ return Number(n) || 0; }).filter(function(n){ return n > 0; })));
  if (ids.length === 0) return;

  var isWeapon = (kind === 'weapon');
  var isArmor  = (kind === 'armor');

  var idSet    = new Set(ids);
  var members  = opt.allActors ? $gameParty.members() : [$gameParty.leader()].filter(Boolean);

  // 帮助函数：判定与取数据库原型
  function isKind(item){
    return isWeapon ? DataManager.isWeapon(item) : DataManager.isArmor(item);
  }
  function protoOf(baseId){
    return isWeapon ? $dataWeapons[baseId] : $dataArmors[baseId];
  }
  function partyList(){
    return isWeapon ? $gameParty.weapons() : $gameParty.armors();
  }
  function gainBase(baseId, n){
    var data = protoOf(baseId);
    if (data) $gameParty.gainItem(data, n, false);
  }

  //  卸下匹配的已装备（触发旧的 <Custom On Remove Equip Eval> 清理），并记录槽位以便对齐后装回
  var reEquipList = [];
  members.forEach(function(actor){
    var eqs = actor.equips();
    for (var i = 0; i < eqs.length; i++){
      var it = eqs[i];
      if (it && isKind(it)) {
        var baseId = (typeof it.baseItemId === 'number') ? it.baseItemId : it.id; // 非独立：用自身 id
        if (idSet.has(baseId)) {
          reEquipList.push({ actor: actor, slot: i, item: it }); // 记录同一个物品对象
          actor.changeEquip(i, null);
        }
      }
    }
  });

  //  背包处理（快照避免遍历时增删；此时卸下的装备已回到背包，也会被对齐）
  var snapshot = partyList().slice();

  if (opt.resetAttribute) {
    // —— 原地对齐：黑名单法，拷 proto 全部属性，只保留玩家培养/独立标识字段 ——
    // KEEP = 不从数据库覆盖的字段：id/baseItemId 是独立物品标识，durability 是玩家培养。
    // 以后新增别的培养字段（不该被月更洗掉的），往这里加即可，无需再逐个列"要同步哪些属性"。
    var KEEP = new Set(['id', 'baseItemId', 'durability']);
    snapshot.forEach(function(it){
      if (!it || !isKind(it)) return;
      var baseId = (typeof it.baseItemId === 'number') ? it.baseItemId : it.id;
      if (!idSet.has(baseId)) return;
      var proto = protoOf(baseId);
      if (!proto) return;
      Object.keys(proto).forEach(function(k){
        if (KEEP.has(k)) return;
        var v = proto[k];
        it[k] = (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v; // 深拷贝对象/数组
      });
    });
    //  对齐后把原物品装回原槽（触发新的 <Custom On Equip Eval> 重新施加特效）
    reEquipList.forEach(function(r){
      r.actor.changeEquip(r.slot, r.item);
    });
    return;
  }

  // —— 删除旧装备并重新生成 —— //
  snapshot.forEach(function(it){
    if (!it || !isKind(it)) return;
    var baseId = (typeof it.baseItemId === 'number') ? it.baseItemId : it.id;
    if (!idSet.has(baseId)) return;

    var n = $gameParty.numItems(it);
    if (n > 0) {
      $gameParty.loseItem(it, n, false);
      gainBase(baseId, n);
    }
  });
};

// 检查垃圾桶是否包含不可丢弃物品
QJ.MPMZ.tl.checkTrashCanForUndroppableItems = function() {
	
   let eid = this._eventId;
   let event = $gameMap.event(eid);
   let discardArmors = event._discardArmors || [];
   let itemId = 0;
   // 寻找初号机
   for (let discardArmor of discardArmors) {
   let armor = $dataArmors[discardArmor];
   if (armor && armor.baseItemId && armor.baseItemId == 100) {
       itemId = discardArmor;
       break;
      }
   }
   
   if (itemId > 0)  {
	   // 返还道具
	   QJ.MPMZ.itemGiverCharacter(2,itemId,eid,1);
	   // 移除丢弃记录
	   let index = discardArmors.indexOf(itemId);
	   if (index > -1) discardArmors.splice(index, 1);
	   event._discardArmors = discardArmors;
   }
	
};

//拍立得退出监听
QJ.MPMZ.tl.polaroidModeExitListener = function() {

     QJ.MPMZ.Shoot({
        img:"null1",
        groupName: ['polaroid'],
        existData: [
          { t: ["S", "Input.isPressed('cancel')||TouchInput.isCancelled() || Input.drill_isKeyPressed('esc')", true],a: ["C", 267] }  
        ],
        moveJS: [
         [4, 4, `
         let pictureIds = [22,23,24,25,26,27,28,29,30,31,32,33];
         pictureIds.forEach(id => {
           const pic = $gameScreen.picture(id);
           if (pic && pic.drill_PDr_isDraging()) {
             pic.drill_PLAZ_restore();
             pic.drill_PLAZ_setZIndex(99);
           }
         });
       `]
	   ]
    });
};


// 检查是否为下雨天气
function hasRainParticle() {
  let particle   = $gameScreen && $gameScreen._particle;
  let data       = particle && particle._data;
  if (!data) return false;                               

  let keys = Object.keys(data);
  for (let i = 0; i < keys.length; i++) {
    if (/rain/i.test(keys[i])) return true;
  }
  return false;
}

// 检查是否为出太阳的天气
function hasSunParticle() {
  let particle   = $gameScreen && $gameScreen._particle;
  let data       = particle && particle._data;
  if (!data) return false;                               

  let keys = Object.keys(data);
  for (let i = 0; i < keys.length; i++) {
    if (/flare_s/i.test(keys[i])) return true;
  }
  return false;
}

// 初始化水里的掉落情况/炸鱼
QJ.MPMZ.tl.initializeWaterDropState = function() {
   
   let mapId = $gameMap.mapId();
   let maxFishing = $gameSelfVariables.value([mapId, 1, 'maxFishing']);
   if (maxFishing <= 0) return 0;
	// 1意味着需要初始化计数
   if (maxFishing == 1) {
	  let w = $gameMap.width();
	  let h = $gameMap.height();
	  let total = w * h;
	  let cnt = 0;
  	  for (let y = 0; y < h; y++) {
    	  for (let x = 0; x < w; x++) {
      	  if ($gameMap.regionId(x, y) === 8) cnt++;
    	  }
  	  }
      maxFishing = Math.round(cnt / 15);
	  maxFishing = Math.min(maxFishing, 50);
	  maxFishing = Math.max(maxFishing, 2);
	  $gameSelfVariables.setValue([mapId, 1, 'maxFishing'], maxFishing);
	  $gameSelfVariables.setValue([mapId, 1, 'waterArea'], cnt);
      return maxFishing;	  
	}   
    return maxFishing;
};

// 死亡宣告
QJ.MPMZ.tl.deathAnnouncementTextEffect = function () {
	
  let BulletText = "The name of Death shall be carved into all that lives";
		switch (ConfigManager.language) {
                case 0: 
                case 12: 
				BulletText = "死之名将銘刻在一切有形之物上";
                break;
                case 1: 
				BulletText = "命あるすべてに「死」の名が刻まれる";			
                break;	         
		}
		
  const zoom  = $gameScreen.zoomScale();
  const scale = 1 / zoom;

  // —— 屏幕上的目标位置（像素）——
  const baseX = 960;   
  const baseY = 240;
  // 折算成 QJ 坐标系
  const posX = baseX / zoom;
  const posY = baseY / zoom;
  // 黑色遮罩
  QJ.MPMZ.Shoot({	  
      img: "blackk",
      position: [['S', 0], ['S', 0]],
      initialRotation: ['S', 0],
      imgRotation: ['F'],
      opacity: '0|0~60/0.55~120|0.55~30/0~120|0',
      moveType: ['S', '0'],
      z: 'A',
      scale: 10,
      onScreen: true,
      anchor: [0, 0],         
      existData: [{ t: ['Time', 210] }],  
  });  
  QJ.MPMZ.Shoot({	  
      img: ['T', {
		    text: BulletText,
			arrangementMode: 0,
			textColor: "#bdbab7",
			fontSize: 60,
			outlineColor: "#e53789",
			outlineWidth: 0,
			fontFace: "Nagurigaki Crayon",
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
			shadowBlur: 0,
			shadowColor: "#d1075b",
			shadowOffsetX: 0,
			shadowOffsetY: 0
      }],
      position: [['S', posX], ['S', baseY]],
      initialRotation: ['S', 0],
      imgRotation: ['F'],
      opacity: '0|0~60/1~120|1~30/0~120|0',
      moveType: ['S', '0'],
      z: 'A',
      scale: scale,
      onScreen: true,
      anchor: [0.5, 0],         
      existData: [{ t: ['Time', 210] }],
      timeline: ['S', 0, 12, [-1, 1, 6]]	  
  }); 
};

// 深渊大迷宫文字演出
QJ.MPMZ.tl.AbysspreprocessCutscene = function() {
	
  if (!this) return;	
  // 文本源
  const fallback = { 0: [" The Forsaken Eternal Tower "] };
  const textArray = (window.mapCommonEventDialogue && window.mapCommonEventDialogue.Abyss) || fallback;

  // 参数
  let fontFace;
  let fontSize = 28;
  
  switch(ConfigManager.language) {
	case 3:  
	case 11: 
        fontFace = "Natsuzemi Maru Gothic Black";
		break;	  
	default:
		fontFace = "Kaisei Decol";
		break;	  
  }
  
  // 字体未加载时给更长时间
  let waitFrames = 1;
  if (!chahuiUtil.checkFontLoaded(fontFace)) {
    Graphics._createFontLoader(fontFace);
    waitFrames = 30;
  }

  const run = () => {
    const rawText = Array.isArray(textArray[0]) ? textArray[0].join('') : String(textArray[0] ?? '');
	const wb = new Window_Base(0, 0, 0, 0);
    const text1 = wb.convertEscapeCharacters(rawText);

    chahuiUtil.gainAchievementFullscreenEffect({
      text1,
      fileName: "map_name/Abyss",
      fontFace,
      imgY: 480,
      posX1: 960,
      posY1: 595,
      fontSize,
      waitTime: 1000,
      duration: 1000
    });
  };

  const delayMs = waitFrames * (1000 / 60);
  setTimeout(run, delayMs);

  this.wait(waitFrames);
};

// 显示哥哥战败次数
QJ.MPMZ.tl.displayOniichanDefeatCount = function () {
  const zoom  = $gameScreen.zoomScale();
  const scale = 1 / zoom;

  // —— 屏幕上的目标位置（像素）——
  const baseX = 960;   
  const baseY = 440;

  // 两行的垂直间距
  const gapPx = 120; 

  // 折算成 QJ 坐标系
  const posX1 = baseX / zoom;
  const posY1 = baseY / zoom;
  const posX2 = baseX / zoom;
  const posY2 = (baseY + gapPx) / zoom;

  const BulletText1 = ($gameParty.leader()._deadCount = $gameParty.leader()._deadCount || 0);
  let BulletText2 = "Apocalypse";
  let titleIsCJK = false;   // CJK 标题改为逐字摆放，以精确控制字间距
		switch (ConfigManager.language) {
                case 0:
                case 12:
                BulletText2 = "無法逃避的終末"; titleIsCJK = true;
                break;
                case 1:
				BulletText2 = "不可避の終末"; 
                break;
		}

  // 公共的文本样式
  const baseTextStyle = {
    arrangementMode: 0,
    textColor: "#bdbab7",
    fontSize: 96,
    outlineColor: "#e53789",
    outlineWidth: 0,
    fontFace: "Nagurigaki Crayon",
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
    shadowBlur: 0,
    shadowColor: "#d1075b",
    shadowOffsetX: 0,
    shadowOffsetY: 0
  };

  function shootLabel(text, x, y, styleOverride) {
    QJ.MPMZ.Shoot({
      img: ['T', Object.assign({}, baseTextStyle, { text }, styleOverride || {})],
      position: [['S', x], ['S', y]],
      initialRotation: ['S', 0],
      imgRotation: ['F'],
      opacity: '0|0~30|0~60/1~240|1',
      moveType: ['S', '0'],
      z: 'A',
      scale: scale,
      onScreen: true,
      anchor: [0.5, 0],         
      existData: [{ t: ['Time', 240], d: [0, 30] }],
      timeline: ['S', 0, 12, [-1, 1, 6]]
    });
  }

  // 第一行（计数）
  shootLabel(String(BulletText1), posX1, posY1);
  // 第二行（文字）
  // 字间距(屏幕像素)：每字以“字号宽 + letterSpacingPx”为步进。0=自然均匀，正更宽，负更紧。
  const letterSpacingPx = 6;
  const titleFontSize = 64;
  if (titleIsCJK) {
    const chars = BulletText2.split("");
    const advance = titleFontSize + letterSpacingPx;   // 每字中心在屏幕上的步进(px)
    const n = chars.length;
    for (let i = 0; i < n; i++) {
      const sx = baseX + (i - (n - 1) / 2) * advance;  // 整行以 baseX 为中心
      // width 给手写体笔画外溢留余量，避免被位图右边界截断；字仍居中，X 位置不变
      shootLabel(chars[i], sx / zoom, posY2, { fontSize: titleFontSize, textColor: '#bdbab7', width: Math.ceil(titleFontSize * 1.6) });
    }
  } else {
    shootLabel(BulletText2, posX2, posY2, { fontSize: titleFontSize, textColor: '#bdbab7' });
  }
};


/*
 玩家掉帧问题检测（检测玩家配置）: GPUProbe.warnByPolicies({ hasVp9Assets: true })
 获取完整情报： GPUProbe.detectAll().then(console.log)
 */
(function () {
  const Env = {
    isNW: !!(window?.process?.versions?.node && typeof require === 'function')
  };

  // --- WebGL 采样 --- //
  function getGL(powerPreference) {
    const c = document.createElement('canvas');
    const attrs = { powerPreference, antialias: false, preserveDrawingBuffer: false };
    return c.getContext('webgl2', attrs)
        || c.getContext('webgl', attrs)
        || c.getContext('experimental-webgl', attrs);
  }
  function readGLInfo(gl) {
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor   = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)   : gl.getParameter(gl.VENDOR);
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const version  = gl.getParameter(gl.VERSION);
    const webgl2   = !!(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext);
    return {
      vendor: String(vendor || ''),
      renderer: String(renderer || ''),
      version: String(version || ''),
      webgl2
    };
  }

  // --- GPU 名称分类（更细化：区分 AMD 集显 vs 独显） --- //
  function classifyGpuName(name, vendorHint='') {
    const s = (name || '').toLowerCase();
    const v = vendorHint.toLowerCase();

    const isSwift  = /swiftshader|software|basic render/.test(s);
    const isNvidia = /nvidia|geforce|rtx|gtx|quadro/.test(s) || v.includes('nvidia');
    const isIntel  = /intel|iris|uhd|xe|hd\s*graphics/.test(s) || v.includes('intel');

    // AMD：区分集显与独显
    const isAmd = /amd|radeon|vega|gfx\d+/i.test(s) || v.includes('advanced micro');
    // 常见 AMD 集显命名：Radeon(TM) Graphics / Vega 6/8/11 / “Radeon Graphics” 不带 RX/XT
    const isAmdIgp = isAmd && (
      /radeon\(tm\)\s*graphics/.test(s) ||
      /\bvega\s?\d+\b/.test(s) ||
      /\bradeon\s+graphics\b/.test(s) ||
      /\brdna\b/.test(s) && /gfx\d+/.test(s) && !/\brx\b/.test(s)
    );
    // 常见 AMD 独显：RX/PRO/W/XT/“Radeon VII”等
    const isAmdDgpu = isAmd && (
      /\brx\s?\d{3,4}\b/.test(s) ||
      /\bradeon\s+(pro|w)\b/.test(s) ||
      /\b(vii|fury|nano)\b/.test(s) ||
      /xt\b/.test(s)
    );

    let tier = 'unknown';
    if (isSwift) tier = 'software';
    else if (isNvidia || isAmdDgpu) tier = 'dedicated';
    else if (isIntel || isAmdIgp) tier = 'integrated';

    return {
      tier, isSwift, isNvidia, isIntel, isAmd,
      isAmdIgp, isAmdDgpu
    };
  }

  function classifyRenderer(info) {
    if (!info) return { tier: 'unknown' };
    return classifyGpuName(info.renderer, info.vendor);
  }

  // --- CPU 供应商（仅作参考，不直接决定提示） --- //
  function detectCpuVendor() {
    if (Env.isNW) {
      try {
        const os = require('os');
        const m = (os.cpus()?.[0]?.model || '').toLowerCase();
        if (m.includes('amd'))   return { vendor: 'amd',   model: os.cpus()[0].model };
        if (m.includes('intel')) return { vendor: 'intel', model: os.cpus()[0].model };
        if (m.includes('apple') || m.includes('m1') || m.includes('m2') || m.includes('m3'))
          return { vendor: 'apple', model: os.cpus()[0].model };
        return { vendor: 'unknown', model: os.cpus()[0].model || '' };
      } catch {}
    }
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('amd')) return { vendor: 'amd', model: '' };
    if (ua.includes('intel')) return { vendor: 'intel', model: '' };
    return { vendor: 'unknown', model: '' };
  }

  // --- 枚举系统中可用显卡（NW.js 可用；其他平台返回空） --- //
  function listSystemGpus() {
    if (!Env.isNW) return [];
    const { execSync } = require('child_process');
    const plat = process.platform;
    try {
      let out = '';
      if (plat === 'win32') {
        try {
          out = execSync('wmic path win32_VideoController get Name', { encoding: 'utf8' });
        } catch {
          out = execSync('powershell -Command "Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name"', { encoding: 'utf8' });
        }
      } else if (plat === 'darwin') {
        out = execSync('system_profiler SPDisplaysDataType', { encoding: 'utf8' });
      } else {
        out = execSync('sh -lc "lspci | grep -iE \'VGA|3D|Display\'"', { encoding: 'utf8' });
      }
      // 粗略拆行取名称
      const lines = String(out).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const names = [];
      for (const line of lines) {
        // Windows: 直接就是名称行；macOS/Linux: 行内包含厂商与型号
        const m = line.replace(/^Name\s*|\s*AdapterCompatibility.*$/i, '').trim();
        names.push(m);
      }
      // 去重、清洗
      const uniq = [...new Set(names)]
        .filter(s => s && !/microsoft basic render|vga compatible controller/i.test(s));
      return uniq.map(n => ({ name: n, class: classifyGpuName(n) }));
    } catch {
      return [];
    }
  }

  // --- 媒体能力（可选） --- //
  async function probeVp9Power() {
    if (!navigator.mediaCapabilities?.decodingInfo) return { supported: null, powerEfficient: null };
    try {
      const conf = {
        type: 'file',
        video: {
          contentType: 'video/webm; codecs="vp09.00.10.08"',
          width: 1280, height: 720, bitrate: 2_000_000, framerate: 30
        }
      };
      const r = await navigator.mediaCapabilities.decodingInfo(conf);
      return { supported: !!r.supported, powerEfficient: !!r.powerEfficient };
    } catch {
      return { supported: null, powerEfficient: null };
    }
  }

  // --- 总探测 --- //
  async function detectAll() {
    const glHi = getGL('high-performance');
    const glLo = getGL('low-power');
    const hi = readGLInfo(glHi), lo = readGLInfo(glLo) || hi;
    const cur = hi || lo;
    const cls = classifyRenderer(cur);
    const honoredPowerPref = !!(hi && lo && hi.renderer && lo.renderer && hi.renderer !== lo.renderer);
    const hwAccelerated = !!cur && cls.tier !== 'software';
    const cpu = detectCpuVendor();

    const available = listSystemGpus(); // [{name, class:{tier,...}}]
    const hasDedicatedAvailable = available.some(g => g.class.tier === 'dedicated');
    const hasIntegratedAvailable = available.some(g => g.class.tier === 'integrated');

    const currentIsIntegrated = cls.tier === 'integrated';
    const currentIsAmdIgp = !!cls.isAmd && !!cls.isAmdIgp && currentIsIntegrated;

    const likelyWrongGpu =
      // 当前是集显或软件渲染
      (currentIsIntegrated || cls.tier === 'software')
      // 并且系统里存在独显
      && hasDedicatedAvailable
      // 并且 powerPreference 没被尊重（很多用户默认这种情况）
      && !honoredPowerPref;

    const vp9 = await probeVp9Power();

    return {
      curInfo: cur,           // 当前 WebGL 渲染器信息
      curClass: cls,          // 当前渲染器分类
      honoredPowerPref,       // 浏览器是否会在 hi/low 之间切换
      hwAccelerated,          // 是否硬件加速
      cpu,                    // CPU 信息（仅参考）
      vp9,                    // VP9 能力
      availableGpus: available,
      hasDedicatedAvailable,
      hasIntegratedAvailable,
      currentlyUsingIntegrated: currentIsIntegrated,
      currentlyUsingAmdIntegrated: currentIsAmdIgp,
      likelyWrongGpu
    };
  }

  // --- 统一提示 --- //
  function joinLines(arrOrStr) {
    if (Array.isArray(arrOrStr)) return arrOrStr.join('\n');
    return String(arrOrStr || '');
  }

  async function warnByPolicies(opts = {}) {
    const { hasVp9Assets = true } = opts; // 你的工程是否有 VP9(WebM) 视频
    const r = await detectAll();

    // A) 系统装了独显但当前跑在集显/软件渲染（最大可能的掉帧根因）
    if (r.likelyWrongGpu) {
      let text = window.systemFeatureText?.nonHardwareAccelerated;
      if (!text) {
        text = [
          "The game is currently running on integrated or software rendering.",
          "A dedicated GPU is detected in your system, but it's not being used.",
          "Please force 'Game.exe' to use the high-performance GPU in your graphics control panel."
        ];
      }
      alert(joinLines(text));
    }

    // B) 仅当“当前为 AMD 集显路径”且存在 VP9 风险时提示
    const vp9Risk = hasVp9Assets || (r.vp9.supported === true && r.vp9.powerEfficient === false);
    if (r.currentlyUsingAmdIntegrated && vp9Risk) {
      let text = window.systemFeatureText?.amdIgpVp9;
      if (!text) {
        text = [
          "Detected AMD integrated graphics in use.",
          "VP9 (WebM) playback on some AMD iGPUs may drop frames in Chromium environments.",
          "If you encounter stutter, please force 'Game.exe' to use your dedicated GPU or update drivers."
        ];
      }
      alert(joinLines(text));
    }

    // C) 兜底：完全软渲染（SwiftShader）也提示
    if (!r.hwAccelerated || r.curClass.tier === 'software') {
      let text = window.systemFeatureText?.softwareRendering;
      if (!text) {
        text = [
          "Hardware acceleration is not active (software rendering detected).",
          "Please enable GPU acceleration or force the game to use a dedicated GPU."
        ];
      }
      alert(joinLines(text));
    }

    return r;
  }

  // 导出
  window.GPUProbe = Object.assign(window.GPUProbe || {}, { detectAll, warnByPolicies });
})();

// 事件继承行走图样式
(function() {
    var _Game_Event_setupPage = Game_Event.prototype.setupPage;
    Game_Event.prototype.setupPage = function() {
        if (this._pageIndex > 0 && this.hasInheritImageComment()) {
            // 保存当前的图像设置
            var lastImage = this._characterName;
            var lastIndex = this._characterIndex;
            _Game_Event_setupPage.call(this);
            // 恢复图像设置
            this.setImage(lastImage, lastIndex);
        } else {
            _Game_Event_setupPage.call(this);
        }
    };

    Game_Event.prototype.hasInheritImageComment = function() {
        var list = this.list();
        if (list) {
            for (var i = 0; i < list.length; i++) {
                var command = list[i];
                if (command && command.code === 108 || command.code === 408) {
                    if (command.parameters[0].contains('Inherit Image')) {
                        return true;
                    }
                }
            }
        }
        return false;
    };
})();

//=============================================================================
// 自动碎片贴图：把图标或弹幕图片切成不规则碎片，省去手工准备粒子素材
// QJ 粒子优先读 QJ.particleTexture，切好后注册成虚拟贴图，用法与 xxx[6] 这类碎片图相同
//=============================================================================

// source：数字为图标编号，字符串为 img/projectiles 下的文件名；count：碎片数量
// 贴图就绪后回调 callback(贴图名, 实际碎片数)，同一来源只切一次
QJ.MPMZ.tl.ex_shardTexture = function (source, count, callback) {
    const cache = QJ.MPMZ.tl.ex_shardTexture.cache;
    const key = `${source}_${count}`;
    if (cache[key]) {
        callback(cache[key].name, cache[key].frames);
        return;
    }
    const icon = typeof source === "number" ? ShiroinIconAtlas.frame(source, 32) : null;
    const bitmap = icon ? icon.bitmap : ImageManager.loadProjectileQJ(source);
    bitmap.addLoadListener(() => {
        if (!cache[key]) {
            const rect = icon
                ? [icon.x, icon.y, icon.cell, icon.cell]
                : [0, 0, bitmap.width, bitmap.height];
            const strip = QJ.MPMZ.tl.ex_cutShards(bitmap._canvas || bitmap._image, rect, count);
            if (!strip) return;
            const name = `${QJ.virtualTexturePrefix}${key}[${strip.frames}]`;
            QJ.createTexture(strip, name, QJ.particleTexture);
            cache[key] = { name, frames: strip.frames };
        }
        callback(cache[key].name, cache[key].frames);
    });
};
QJ.MPMZ.tl.ex_shardTexture.cache = {};

// 按像素位置聚类(k-means)切块，碎片紧凑且边缘不规则，再竖排进等大的格子
QJ.MPMZ.tl.ex_cutShards = function (image, rect, count) {
    const [sx, sy, width, height] = rect;
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = width;
    sourceCanvas.height = height;
    const sourceContext = sourceCanvas.getContext("2d");
    sourceContext.drawImage(image, sx, sy, width, height, 0, 0, width, height);
    const source = sourceContext.getImageData(0, 0, width, height).data;

    // 半透明杂边不参与切块
    const pixels = [];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (source[(y * width + x) * 4 + 3] > 40) pixels.push({ x, y, shard: 0 });
        }
    }
    if (pixels.length === 0) return null;

    // 最远点法取初始中心，保证碎片分布均匀
    const start = pixels[pixels.length >> 1];
    const centers = [{ x: start.x, y: start.y }];
    const nearest = pixels.map(() => Infinity);
    const distance = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    while (centers.length < count) {
        const last = centers[centers.length - 1];
        let farthest = start;
        let farthestDistance = -1;
        pixels.forEach((pixel, i) => {
            nearest[i] = Math.min(nearest[i], distance(pixel, last));
            if (nearest[i] > farthestDistance) {
                farthestDistance = nearest[i];
                farthest = pixel;
            }
        });
        centers.push({ x: farthest.x, y: farthest.y });
    }

    // 迭代几轮让碎片大小趋于平均
    for (let round = 0; round < 4; round++) {
        const sums = centers.map(() => ({ x: 0, y: 0, n: 0 }));
        for (const pixel of pixels) {
            let best = Infinity;
            centers.forEach((center, i) => {
                const d = distance(pixel, center);
                if (d < best) {
                    best = d;
                    pixel.shard = i;
                }
            });
            const sum = sums[pixel.shard];
            sum.x += pixel.x;
            sum.y += pixel.y;
            sum.n++;
        }
        centers.forEach((center, i) => {
            if (sums[i].n > 0) {
                center.x = sums[i].x / sums[i].n;
                center.y = sums[i].y / sums[i].n;
            }
        });
    }

    // 每块碎片居中放进一格，格子边长取最大的碎片
    const boxes = centers.map(() => ({ left: width, right: -1, top: height, bottom: -1 }));
    for (const pixel of pixels) {
        const box = boxes[pixel.shard];
        box.left = Math.min(box.left, pixel.x);
        box.right = Math.max(box.right, pixel.x);
        box.top = Math.min(box.top, pixel.y);
        box.bottom = Math.max(box.bottom, pixel.y);
    }
    const shards = boxes.filter(box => box.right >= 0);
    const cell = Math.max(...shards.map(box => Math.max(box.right - box.left, box.bottom - box.top) + 1));
    const stripCanvas = document.createElement("canvas");
    stripCanvas.width = cell;
    stripCanvas.height = cell * shards.length;
    const stripContext = stripCanvas.getContext("2d");
    const strip = stripContext.createImageData(cell, cell * shards.length);
    for (const pixel of pixels) {
        const box = boxes[pixel.shard];
        const offsetX = pixel.x - box.left + ((cell - (box.right - box.left + 1)) >> 1);
        const offsetY = pixel.y - box.top + ((cell - (box.bottom - box.top + 1)) >> 1);
        const from = (pixel.y * width + pixel.x) * 4;
        const to = ((shards.indexOf(box) * cell + offsetY) * cell + offsetX) * 4;
        for (let channel = 0; channel < 4; channel++) {
            strip.data[to + channel] = source[from + channel];
        }
    }
    stripContext.putImageData(strip, 0, 0);
    return { _canvas: stripCanvas, width: cell, height: cell * shards.length, frames: shards.length };
};
