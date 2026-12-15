//=============================================================================
 /*:
 * @plugindesc 为敌人事件显示自变量HP槽
 * @author shiroin
 */
//=============================================================================

(function() {

function Sprite_HpGauge() {
    this.initialize.apply(this, arguments);
}

Sprite_HpGauge.prototype = Object.create(Sprite.prototype);
Sprite_HpGauge.prototype.constructor = Sprite_HpGauge;

// ===== 演出配置（可调） =====
var HP_CFG = {
    drainSpeed: 0.20,                      // 主血条向目标值缓动的速度（每帧比例，越大越快）
    trailSpeed: 0.08,                      // 掉血残影追赶主血条的速度
    trailDelay: 12,                        // 受击后残影停留多少帧再开始追（制造“滞后”观感）
    trailColor: 'rgba(255,255,255,0.7)',   // 掉血残影颜色
    color1: 'rgba(255,0,0,0.85)',          // 主血条渐变色1（原版红）
    color2: 'rgba(255,90,0,0.85)',         // 主血条渐变色2（原版橙）
    bgColor: 'rgba(0,0,0,0.5)',            // 底槽颜色
    colorScale: false,                     // true=按血量绿/黄/红变色；false=保持原版红橙
    lowHpThreshold: 0.3,                   // 低血量阈值（≤此比例时高亮脉动）
    spawnAnim: true,                       // 出现时从 0 刷到当前值
    valueFontFace: 'FusionPixel10Latin',   // HP 数值固定字体
    valueFontSize: 28,                     // HP 数值字号
    valueHeight: 30,                       // HP 数值位图高度
    valueGap: 2                            // HP 数值与血条的间距
};

// FusionPixel10Latin 是按需字体；不受当前语言影响，确保 HP 数值始终可用它渲染。
if (typeof Graphics !== 'undefined' && Graphics._createFontLoader) {
    Graphics._createFontLoader(HP_CFG.valueFontFace);
}

Sprite_HpGauge.prototype.initialize = function() {
    Sprite.prototype.initialize.call(this);
    this._currentHp = 0;
    this._maxHp = 0;
    this._targetHp = 0;     // 实际血量（数据源）
    this._displayHp = 0;    // 显示血量（平滑追向 target）
    this._trailHp = 0;      // 残影血量（更慢地追向 display）
    this._trailDelay = 0;
    this._pulse = 0;        // 低血脉动计时
    this._lastDrawHp = -1;
    this._lastDrawTrail = -1;
    this._fadeDuration = 120;
    this._fadeTimer = this._fadeDuration;
    this._hpBarWidth = 64;
    this._hpBarHeight = 6;
    this._radius = 3;
    this._frameHeight = 48;
    this._needsRemoval = false;
    this._hpValueSprite = null;
    this._lastDrawValueHp = null;
    this._lastDrawValueMaxHp = null;
};

Sprite_HpGauge.prototype.checkCharacterFrameSize = function(event) {
    var characterName = event.characterName();
    // 添加检查，如果 characterName 不存在，使用默认值
    if (!characterName || characterName.trim() === '') {
        this._frameHeight = 48; // 默认值
        this._hpBarWidth = 64; // 默认值
        return;
    }
    
    var bitmap = ImageManager.loadCharacter(characterName);
    var frameRows = characterName.startsWith('!$') || characterName.startsWith('$') ? 4 : 8;
    var frameColumns = characterName.startsWith('!$') || characterName.startsWith('$') ? 3 : 12;
    if (bitmap && bitmap.isReady()) {
        this.applyCharacterFrameSize(bitmap, frameRows, frameColumns);
    } else if (bitmap) {
        bitmap.addLoadListener(function() {
            this.applyCharacterFrameSize(bitmap, frameRows, frameColumns);
        }.bind(this));
    }
};

// 行走图可能在血条创建后才加载完成。尺寸变化时必须同步重建两张位图，
// 否则 _hpBarWidth 会与已创建的画布宽度分离，导致较宽单位的血条被裁短。
Sprite_HpGauge.prototype.applyCharacterFrameSize = function(bitmap, frameRows, frameColumns) {
    this._frameHeight = Math.max(bitmap.height / frameRows, 24);
    var newWidth = Math.max(1, Math.round(1.5 * (bitmap.width / frameColumns)));
    this.resizeGaugeWidth(newWidth);
};

Sprite_HpGauge.prototype.resizeGaugeWidth = function(newWidth) {
    if (newWidth === this._hpBarWidth) return;
    this._hpBarWidth = newWidth;

    // bitmap 存在表示血条已经创建，此时是异步回调，需同步更新实际画布。
    if (this.bitmap) {
        var hpBarHeight = Math.round(this._hpBarWidth / 12);
        this._hpBarHeight = Math.max(4, Math.min(hpBarHeight, 12));
        this._radius = Math.min(Math.round(this._hpBarHeight / 2), 6);
        this.bitmap = new Bitmap(this._hpBarWidth, this._hpBarHeight);

        if (this._hpValueSprite) {
            this._hpValueSprite.bitmap = new Bitmap(this._hpBarWidth, HP_CFG.valueHeight);
            this._lastDrawValueHp = null;
            this._lastDrawValueMaxHp = null;
            this.redrawHpValue();
        }
        this._lastDrawHp = -1;
        this._lastDrawTrail = -1;
        this.redraw();
    }
};


Sprite_HpGauge.prototype.createnemyHpBar = function(eventId) {
    this._eventId = eventId;  
    var event = $gameMap.event(eventId);
    if (!event){ return; }
    this.checkCharacterFrameSize(event);

    var currentHp = $gameSelfVariables.value([$gameMap._mapId, eventId, "HP"]);
    var maxHp = $gameSelfVariables.value([$gameMap._mapId, eventId, "MHP"]);

    // 添加检查，确保 currentHp 和 maxHp 有效
    if (currentHp == null || maxHp == null || maxHp <= 0) {
        return;
    }

    var hpBarHeight = Math.round(this._hpBarWidth / 12);
    hpBarHeight = Math.max(4, Math.min(hpBarHeight, 12));
    this._hpBarHeight = hpBarHeight;
    this._radius = Math.min(Math.round(hpBarHeight / 2), 6);

    this._currentHp = currentHp;
    this._maxHp = maxHp;
    this._targetHp = currentHp;
    // 出现动画：从 0 刷到当前；否则直接到位
    this._displayHp = HP_CFG.spawnAnim ? 0 : currentHp;
    this._trailHp = currentHp;
    this._trailDelay = 0;
    this._lastDrawHp = -1;
    this._lastDrawTrail = -1;

    this.bitmap = new Bitmap(this._hpBarWidth, hpBarHeight);
    this.createHpValueSprite();
    this.redraw();
    this.redrawHpValue();

    this.x = $gameScreen.zoomScale() * event.screenX() - this._hpBarWidth / 2;
    this.y = $gameScreen.zoomScale() * (event.screenY());// - frameHeightOffset);
    this.z = 5;
};

// HP 数值是血条的子精灵，因此位置跟随血条，并自动继承完全相同的透明度。
Sprite_HpGauge.prototype.createHpValueSprite = function() {
    var sprite = new Sprite(new Bitmap(this._hpBarWidth, HP_CFG.valueHeight));
    sprite.x = 0;
    sprite.y = -HP_CFG.valueHeight - HP_CFG.valueGap;
    this._hpValueSprite = sprite;
    this.addChild(sprite);
    this.updateHpValueVisibility();
};

Sprite_HpGauge.prototype.canShowHpValue = function() {
    return !!($gameMap && $gameMap.chahuiMapTemp &&
        $gameMap.chahuiMapTemp.canShowEnemyHP === true);
};

Sprite_HpGauge.prototype.updateHpValueVisibility = function() {
    if (this._hpValueSprite) {
        this._hpValueSprite.visible = this.canShowHpValue();
    }
};

// 仅在初始化或 HP / MHP 数据变化时重绘，显示开关变化不会反复刷新位图。
Sprite_HpGauge.prototype.redrawHpValue = function() {
    if (!this._hpValueSprite || !this._hpValueSprite.bitmap) return;
    if (this._lastDrawValueHp === this._currentHp &&
        this._lastDrawValueMaxHp === this._maxHp) return;

    var bmp = this._hpValueSprite.bitmap;
    bmp.clear();
    bmp.fontFace = HP_CFG.valueFontFace;
    bmp.fontSize = HP_CFG.valueFontSize;
    bmp.textColor = '#ffffff';
    bmp.outlineColor = 'rgba(0,0,0,0.8)';
    bmp.outlineWidth = 3;
    bmp.drawText(String(this._currentHp), 0, 0, this._hpBarWidth, HP_CFG.valueHeight, 'right');
    this._lastDrawValueHp = this._currentHp;
    this._lastDrawValueMaxHp = this._maxHp;
};

// 按当前 _displayHp / _trailHp 重绘血条（底槽 → 残影 → 主血条）
Sprite_HpGauge.prototype.redraw = function() {
    if (!this.bitmap || this._maxHp <= 0) return;
    var w = this._hpBarWidth, h = this._hpBarHeight, r = this._radius;
    var bmp = this.bitmap;
    bmp.clear();

    // 底槽
    bmp.fillRoundRect(0, 0, w, h, r, HP_CFG.bgColor);

    var dispRatio = Math.max(0, Math.min(1, this._displayHp / this._maxHp));
    var trailRatio = Math.max(0, Math.min(1, this._trailHp / this._maxHp));

    // 掉血残影（比主血条长时才画出超出的那段）
    if (trailRatio > dispRatio) {
        var tw = Math.round(trailRatio * w);
        if (tw > 0) bmp.fillRoundRect(0, 0, tw, h, r, HP_CFG.trailColor);
    }

    // 主血条
    var dw = Math.round(dispRatio * w);
    if (dw > 0) {
        var c1 = HP_CFG.color1, c2 = HP_CFG.color2;
        if (HP_CFG.colorScale) {
            // 按血量比例：绿 → 黄 → 红
            if (dispRatio > 0.5) { c1 = 'rgba(80,200,60,0.9)'; c2 = 'rgba(150,220,40,0.9)'; }
            else if (dispRatio > HP_CFG.lowHpThreshold) { c1 = 'rgba(230,200,30,0.9)'; c2 = 'rgba(255,160,20,0.9)'; }
            else { c1 = 'rgba(230,40,30,0.95)'; c2 = 'rgba(255,90,0,0.95)'; }
        }
        bmp.gradientFillRoundRect(0, 0, dw, h, r, c1, c2);

        // 低血量高亮：叠一层随脉动变化的亮白
        if (dispRatio <= HP_CFG.lowHpThreshold) {
            var glow = 0.15 + 0.20 * (0.5 + 0.5 * Math.sin(this._pulse * 0.2));
            bmp.fillRoundRect(0, 0, dw, h, r, 'rgba(255,255,255,' + glow.toFixed(3) + ')');
        }
    }
};

Sprite_HpGauge.prototype.update = function() {
    Sprite.prototype.update.call(this);

    var event = $gameMap.event(this._eventId);
    if (!event) {
        this._needsRemoval = true; // 设置为需要移除
        return;
    }

    var newCurrentHp = $gameSelfVariables.value([$gameMap._mapId, this._eventId, "HP"]);
    if (newCurrentHp == null || newCurrentHp <= 0) {
        this._needsRemoval = true; // 设置为需要移除
        return;
    }
    this.updateBarWidthFromRealSprite(event);
    this.updatePosition();
    this.updateHpValueVisibility();
    this.refresh();
    this.updateAnimation();

    if (this._fadeTimer > 0) {
        this._fadeTimer--;
        this.visible = true; 
    } else {
        this.opacity -= 255 / this._fadeDuration;
        if (this.opacity <= 0) {
            this.visible = false; 
            this.opacity = 255; 
            this._fadeTimer = this._fadeDuration; 
            this.clear();
        }
    }
};


// 读取事件当前正在渲染的 Sprite_Character。Drill_EventActionSequence
// 会把序列图直接替换到这个精灵的 bitmap / frame，不会改 event.characterName()。
Sprite_HpGauge.prototype.getRealCharacterSprite = function(event) {
    var scene = SceneManager._scene;
    var spriteset = scene && scene._spriteset;
    if (!spriteset || !spriteset._characterSprites) return null;
    var list = spriteset._characterSprites;
    for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i]._character === event) return list[i];
    }
    return null;
};

// 血条宽度以当前实际帧宽为准。动画序列切换不同尺寸的贴图时，
// patternWidth() 会同步变化，因此这里只在计算结果真正改变时重建血条。
Sprite_HpGauge.prototype.updateBarWidthFromRealSprite = function(event) {
    var sprite = this.getRealCharacterSprite(event);
    if (!sprite) return;

    var frameWidth = 0;
    if (typeof sprite.patternWidth === 'function') {
        try { frameWidth = sprite.patternWidth(); } catch (e) {}
    }
    if (!frameWidth) frameWidth = sprite.width;
    if (!frameWidth) return;

    var scaleX = sprite.scale && sprite.scale.x != null ? Math.abs(sprite.scale.x) : 1;
    var realWidth = frameWidth * scaleX;
    this.resizeGaugeWidth(Math.max(1, Math.round(1.5 * realWidth)));
};


// 读取事件“实际渲染精灵”的真实高度（兼容普通行走图、$大图、Drill动画序列替换的贴图）。
// 直接从 spriteset 找到该事件对应的 Sprite_Character，读其当前显示高度，
// 比靠 characterName() 猜测准确得多。取不到时返回 null，由调用方降级。
Sprite_HpGauge.prototype.getRealSpriteHeight = function(event) {
    var s = this.getRealCharacterSprite(event);
    if (s) {
        // 优先用实际显示高度（含缩放/帧裁切后的结果）
        var h = s.height;
        // 某些情况下 height 尚未就绪，退而用 patternHeight 或 bitmap 帧高
        if (!h && typeof s.patternHeight === 'function') {
            try { h = s.patternHeight(); } catch (e) {}
        }
        if (!h && s.bitmap && s.bitmap.isReady && s.bitmap.isReady()) {
            h = s.bitmap.height / 8; // 普通行走图兜底（8行）
        }
        // 还要考虑精灵自身的纵向缩放
        if (h && s.scale && s.scale.y) h *= Math.abs(s.scale.y);
        return h || null;
    }
    return null;
};

Sprite_HpGauge.prototype.updatePosition = function() {
    var event = $gameMap.event(this._eventId);
    if (event) {
        // 优先用事件精灵的真实高度定位到头顶；取不到时降级用 characterName 估算的 _frameHeight
        var realH = this.getRealSpriteHeight(event);
        var spriteH = (realH != null) ? realH : this._frameHeight;
        // event.screenY() 是脚底（锚点底部），减去精灵高度即头顶，再留 6px 间隙
        var frameHeightOffset = spriteH + 6;
        this.x = $gameScreen.zoomScale() * event.screenX() - this._hpBarWidth / 2;
        this.y = $gameScreen.zoomScale() * (event.screenY() - frameHeightOffset);
    }
};


Sprite_HpGauge.prototype.refresh = function() {
    var event = $gameMap.event(this._eventId);
    if (!event) {
        this._needsRemoval = true; // 设置为需要移除
        return;
    }

    var newCurrentHp = $gameSelfVariables.value([$gameMap._mapId, this._eventId, "HP"]);
    var newMaxHp = $gameSelfVariables.value([$gameMap._mapId, this._eventId, "MHP"]);

    if (newCurrentHp == null || newMaxHp == null || newMaxHp <= 0) {
        this._needsRemoval = true; // 设置为需要移除
        return;
    }

    if (newCurrentHp !== this._currentHp || newMaxHp !== this._maxHp) {
        var damaged = newCurrentHp < this._currentHp; // 是否掉血
        this._currentHp = newCurrentHp;
        this._maxHp = newMaxHp;
        this._targetHp = newCurrentHp;
        this.redrawHpValue();
        // 掉血时启动残影延迟（残影先停一下再追）；回血时残影立即跟上
        if (damaged) {
            this._trailDelay = HP_CFG.trailDelay;
        } else {
            this._trailHp = Math.max(this._trailHp, newCurrentHp);
        }
        // 受击重新点亮并重置淡出计时
        this.opacity = 255;
        this._fadeTimer = this._fadeDuration;
    }
};

// 每帧推进：显示血量缓动追向目标，残影更慢地追向显示血量，低血脉动计时
Sprite_HpGauge.prototype.updateAnimation = function() {
    if (this._maxHp <= 0) return;
    var changed = false;

    // 主血条缓动
    if (Math.abs(this._displayHp - this._targetHp) > 0.5) {
        this._displayHp += (this._targetHp - this._displayHp) * HP_CFG.drainSpeed;
        if (Math.abs(this._displayHp - this._targetHp) <= 0.5) this._displayHp = this._targetHp;
        changed = true;
    } else if (this._displayHp !== this._targetHp) {
        this._displayHp = this._targetHp;
        changed = true;
    }

    // 残影：延迟结束后才追向显示血量
    if (this._trailDelay > 0) {
        this._trailDelay--;
    } else if (this._trailHp > this._displayHp + 0.5) {
        this._trailHp += (this._displayHp - this._trailHp) * HP_CFG.trailSpeed;
        if (this._trailHp <= this._displayHp + 0.5) this._trailHp = this._displayHp;
        changed = true;
    } else if (this._trailHp !== this._displayHp) {
        this._trailHp = this._displayHp;
        changed = true;
    }

    // 低血量脉动：只要处于低血就持续计时并重绘
    var lowHp = (this._displayHp / this._maxHp) <= HP_CFG.lowHpThreshold;
    if (lowHp) { this._pulse++; changed = true; }

    // 仅在数值变化时重绘，省开销
    if (changed || this._lastDrawHp !== this._displayHp || this._lastDrawTrail !== this._trailHp) {
        this.redraw();
        this._lastDrawHp = this._displayHp;
        this._lastDrawTrail = this._trailHp;
    }
};

Sprite_HpGauge.prototype.clear = function() {
    if (this.bitmap) {
        this.bitmap.clear();
    }
    if (this._hpValueSprite && this._hpValueSprite.bitmap) {
        this._hpValueSprite.bitmap.clear();
    }
};

Sprite_HpGauge.prototype.remove = function() {
    this._needsRemoval = true;
};

Game_CharacterBase.prototype.showHpBar = function() {
    if (this instanceof Game_Event) { 
        this.createHpGauge();
    }
};

// 立即移除当前血条及其 HP 数字；下次受击调用 showHpBar 时可重新创建。
Game_Event.prototype.hideHpBar = function() {
    var scene = SceneManager._scene;
    if (scene instanceof Scene_Map) {
        scene.removeHpGaugeForEvent(this._eventId);
    }
};


Game_Event.prototype.createHpGauge = function() {
    var page = this.page();
    
    // 检查页面是否存在，防止报错
    if (!page || !page.list) {
        return null; // 如果页面不存在，直接返回
    }

    var list = page.list;
    for (var i = 0; i < list.length; i++) {
        if (list[i].code === 108 || list[i].code === 408) {
            var comment = list[i].parameters[0];
            if (comment.contains("<No HPGauge>")) {
                return null; // 如果找到注释，则不创建 HP 条
            }
        }
    }

    var currentHp = $gameSelfVariables.value([$gameMap._mapId, this._eventId, "HP"]);
    if (currentHp == null || currentHp <= 0) return null; // 如果 HP 无效或为 0 或以下，不创建 HP 条

    // 调用场景的方法来创建 HP 条
    SceneManager._scene.createHpGaugeForEvent(this._eventId);
};

Scene_Map.prototype.createHpGaugeForEvent = function(eventId) {
    if (!this._hpGaugeSprites) this._hpGaugeSprites = {};
    if (this._hpGaugeSprites[eventId]) return; // 已经有了，不需要再创建

    var sprite = new Sprite_HpGauge();
    sprite.createnemyHpBar(eventId);
    this._hpGaugeSprites[eventId] = sprite;
    this.addChild(sprite);
};

Scene_Map.prototype.removeHpGaugeForEvent = function(eventId) {
    var sprite = this._hpGaugeSprites && this._hpGaugeSprites[eventId];
    if (!sprite) return;
    sprite.visible = false;
    this.removeChild(sprite);
    delete this._hpGaugeSprites[eventId];
};

var _Scene_Map_update_HpGauge = Scene_Map.prototype.update;
Scene_Map.prototype.update = function() {
    _Scene_Map_update_HpGauge.call(this);

    if (this._hpGaugeSprites) {
        for (var eventId in this._hpGaugeSprites) {
            var sprite = this._hpGaugeSprites[eventId];
            if (sprite) {
                sprite.update();

                if (sprite._needsRemoval) {
                    // 移除精灵
                    this.removeChild(sprite);
                    delete this._hpGaugeSprites[eventId];
                }
            }
        }
    }
};

var _Scene_Map_terminate_HpGauge = Scene_Map.prototype.terminate;
Scene_Map.prototype.terminate = function() {
    if (this._hpGaugeSprites) {
        for (var eventId in this._hpGaugeSprites) {
            var sprite = this._hpGaugeSprites[eventId];
            if (sprite) {
                this.removeChild(sprite);
            }
        }
        this._hpGaugeSprites = null;
    }
    _Scene_Map_terminate_HpGauge.call(this);
};

//=============================================================================
// 通用变量条（替换 Drill_GaugeForVariable，BOSS 血条也是它的一个实例）
//
//   QJ.MPMZ.tl.ex_variableGauge(参数)   显示一条，参数见 GAUGE_DEFAULTS，没写的用默认值
//   QJ.MPMZ.tl.ex_hideGauge(key, 帧数)  淡出
//   QJ.MPMZ.tl.ex_isGaugeShown(key)     是否在显示
//   QJ.MPMZ.tl.ex_gaugePosition(key)    取当前位置
//
// 一颗看不见的 QJ 子弹管生命周期，精灵只管显示：
//   - 换图时子弹自动清除；登场进度和淡出直接读子弹的 time / opacity，菜单返回重建精灵不会重放。
//   - BOSS 条额外和名字同在 boosBar 组、同样的消失条件，死亡、主角阵亡、ClearAll 时一起消失。
//   - 精灵放在 Spriteset 上，和 Drill 的图片层同级：屏幕坐标，不受镜头缩放影响。
//
// 实心高度、发光带和颜色都从素材里读，换素材不用改代码。
//
// 受击演出的节奏取自 pixelfx 的 Health bar hit：主条立刻切到新血量，掉血段闪白并炸出
// 小碎屑和火星，淡色残影停住让玩家看清掉了多少，再由发光的前端退回新血量。
// 掉血段的位置和长度每次都不同，所以用小精灵现场生成，不走 PixelFX 录制。
//=============================================================================
var BOSS_BAR_STACK_GAP = 800;    // 第 N 个 BOSS 的血条下移距离，与 BOSS 名字一致

// 默认值就是 BOSS 血条
var GAUGE_DEFAULTS = {
    key: '',               // 同一个 key 同时只存在一条
    // 数值来源，二选一
    variable: 0,           // 变量编号，上限看 max
    max: 100,
    maxScript: '',         // 上限会变时写脚本，每帧计算，优先于 max
    hostEvent: 0,          // 事件编号，读它的 HP / MHP 自变量
    // 素材与位置
    folder: 'img/Special__meter/',
    image: 'boss_shione',  // 横向绘制，整张图 = 满值
    x: 462,                // 数值起点的屏幕坐标
    y: 210,
    layer: 'picture',      // picture=图片层，在对话框之下；top=最顶层，在对话框之上
    direction: 'right',    // right=向右增长；up=向上增长
    decorations: [],       // 垫在条下面的图 { folder, image, x, y }，坐标相对上面的 x、y
    covers: [],            // 盖在条上面的图，写法同 decorations
    digits: [],            // 图片数字，写法见 Sprite_GaugeDigits
    trackColor: HP_CFG.bgColor,    // 空槽颜色，null = 不画
    // 登场
    introFrames: 120,      // 滑入 + 淡入时长
    slideX: 0,             // 从偏移这么远的地方滑到位
    slideY: -200,
    fillFrames: 90,        // 登场时从 0 涨满的时长，0 = 不涨
    // 数值变化
    easeSpeed: HP_CFG.drainSpeed,  // 缓动比例：增加时使用，关掉受击演出后减少也用它
    hitEffect: true,       // 数值减少时的闪白、碎屑、残影和震动
    hitMerge: 6,           // 这么多帧内的连续掉血合并成一次受击
    flashFrames: 4,        // 掉血段闪白
    ghostHold: 25,         // 淡色残影停住
    ghostDrain: 26,        // 残影退回新血量
    ghostMaxHold: 90,      // 连续受击时残影最多停这么久，否则挂着不动会看不清真实血量
    joltFrames: 17,        // 整条震动时长
    joltPower: 6,          // 大额掉血时的震幅（屏幕像素），小额按比例减弱
    glowMinSize: 0.02,     // 掉血段短于血条这个比例时不开受击光晕
    glowInterval: 45,      // 两次受击光晕的最短间隔（帧）
    bitMax: 40,            // 碎屑 + 火星的数量上限
    // 断口液面
    liquid: true,          // false = 断口保持素材的硬切
    tipWave: 2,            // 起伏幅度（屏幕像素）
    tipBehind: 12,         // 液面图集在切点之前的长度
    tipAhead: 14,          // 液面图集在切点之后的长度，要放得下发光带
    tipFrames: 48,         // 循环帧数，每两个游戏帧换一帧
    // 异常状态：只看 hostEvent 事件的 enemyPoison / enemyFreeze 弹幕组
    statusEffects: true,   // 中毒时变紫，冰冻时表面结冰；false = 不查
    statusInterval: 5,     // 每这么多帧查一次
    poisonFade: 12         // 变紫、褪回的过渡帧数
};
var GAUGE_GROUP = 'variableGauge';
var BOSS_BAR_GHOST = '#ffe1ba';
var BOSS_BAR_WHITE = '#ffffff';
var BOSS_BAR_SHARDS = [0xffffff, 0xffd8cc, 0xff9a86, 0xff5a4a];
var BOSS_BAR_SPARKS = [0xffffff, 0xffd8cc, 0xff9a86, 0xd42a2e];
var BOSS_BAR_GLOW = 0xff9a86;
var BOSS_BAR_TIP_COLUMNS = 8;
var bossBarTints = {};
var bossBarGlowTexture = null;
var gaugeProfiles = {};
var gaugeTips = {};

// 把血条素材染成纯色（保留原本的发光轮廓），用作底槽和残影。全游戏只生成一次。
function bossBarTint(source, color) {
    var key = source._url + '|' + color;
    if (!bossBarTints[key]) {
        var bitmap = new Bitmap(source.width, source.height);
        bitmap.blt(source, 0, 0, source.width, source.height, 0, 0);
        var context = bitmap.context;
        context.globalCompositeOperation = 'source-in';
        context.fillStyle = color;
        context.fillRect(0, 0, source.width, source.height);
        context.globalCompositeOperation = 'source-over';
        bitmap._baseTexture.update();
        bossBarTints[key] = bitmap;
    }
    return bossBarTints[key];
}

// 径向渐变光斑，加算混合，用于受击光晕和残影前端。全游戏只生成一次。
function bossBarGlow() {
    if (!bossBarGlowTexture) {
        var size = 64;
        var canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        var context = canvas.getContext('2d');
        var gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.4, 'rgba(255,255,255,0.35)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        context.fillStyle = gradient;
        context.fillRect(0, 0, size, size);
        bossBarGlowTexture = PIXI.BaseTexture.from(canvas);
    }
    var glow = new PIXI.Sprite(new PIXI.Texture(bossBarGlowTexture));
    glow.anchor.set(0.5);
    glow.blendMode = PIXI.BLEND_MODES.ADD;
    glow.tint = BOSS_BAR_GLOW;
    glow.visible = false;
    return glow;
}

// 平滑取大：两个距离场相交处倒圆角。
function bossBarSmoothMax(a, b, k) {
    var h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + h * h * k / 4;
}

// 读素材中段的一列：实心多高、发光带逐行多透明、沿长度方向颜色怎么变。
// 只在每张素材第一次用到时读一次。
function gaugeProfile(source) {
    if (gaugeProfiles[source._url]) return gaugeProfiles[source._url];
    var width = source.width;
    var height = source.height;
    var probe = new Bitmap(width, height);
    probe.blt(source, 0, 0, width, height, 0, 0);
    var data = probe.context.getImageData(0, 0, width, height).data;
    probe.destroy();
    var pixel = function(x, y) {
        var i = (y * width + x) * 4;
        return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    };
    var mid = Math.floor(width / 2);
    var top = 0;
    var bottom = height - 1;
    while (top < bottom && pixel(mid, top)[3] < 250) top++;
    while (bottom > top && pixel(mid, bottom)[3] < 250) bottom--;

    var halo = [];
    for (var y = top - 1; y >= 0; y--) halo.push(pixel(mid, y)[3]);
    halo.push(0);
    var center = (top + bottom + 1) / 2;
    var colors = [];
    for (var x = 0; x < width; x++) colors.push(pixel(x, Math.floor(center)));
    var core = colors[mid];
    var uniform = colors.slice(Math.floor(width * 0.1), Math.floor(width * 0.9)).every(function(color) {
        return color[0] === core[0] && color[1] === core[1] && color[2] === core[2];
    });

    gaugeProfiles[source._url] = {
        center: center,
        half: (bottom - top + 1) / 2,
        halo: halo,
        core: core,
        haloColor: top > 0 ? pixel(mid, top - 1) : core,
        colors: colors,
        uniform: uniform
    };
    return gaugeProfiles[source._url];
}

// 写一个液面像素。d 是到液面的距离，里面为负。颜色和发光带都照素材，不加高光。
function gaugeTipPixel(data, index, d, profile, core, haloColor) {
    var inside = Math.max(0, Math.min(0.5 - d, 1));
    var haloAt = Math.max(0, d - 0.5);
    var step = Math.floor(haloAt);
    var last = profile.halo.length - 1;
    var halo = step >= last ? 0 : profile.halo[step] + (profile.halo[step + 1] - profile.halo[step]) * (haloAt - step);
    data[index] = core[0] + (haloColor[0] - core[0]) * (1 - inside);
    data[index + 1] = core[1] + (haloColor[1] - core[1]) * (1 - inside);
    data[index + 2] = core[2] + (haloColor[2] - core[2]) * (1 - inside);
    data[index + 3] = inside * 255 + (1 - inside) * halo;
}

// 断口的液面：高度和条相同，只有端面轻轻起伏，数值读数不受影响。
// 用距离场算好烘进图集，之后只切帧。纯色素材直接烘原色；渐变素材烘成白色，播放时按切点染色。
// white：中毒时整条染色用，强制烘成白色。
function gaugeTipAtlas(cfg, source, white) {
    var profile = gaugeProfile(source);
    var colored = profile.uniform && !white;
    var key = source._url + '|' + cfg.tipWave + '|' + cfg.tipBehind + '|' + cfg.tipAhead + '|' + cfg.tipFrames + '|' + colored;
    if (gaugeTips[key]) return gaugeTips[key];
    var core = colored ? profile.core : [255, 255, 255];
    var haloColor = colored ? profile.haloColor : [255, 255, 255];
    var corner = Math.min(4, profile.half);
    var behind = cfg.tipBehind;
    var width = behind + cfg.tipAhead;
    var height = source.height;
    var rows = Math.ceil(cfg.tipFrames / BOSS_BAR_TIP_COLUMNS);
    var bitmap = new Bitmap(width * BOSS_BAR_TIP_COLUMNS, height * rows);
    var image = bitmap.context.createImageData(bitmap.width, bitmap.height);

    for (var frame = 0; frame < cfg.tipFrames; frame++) {
        var t = frame / cfg.tipFrames * Math.PI * 2;   // 只用它的整数倍，循环才无缝
        var left = (frame % BOSS_BAR_TIP_COLUMNS) * width;
        var top = Math.floor(frame / BOSS_BAR_TIP_COLUMNS) * height;

        for (var py = 0; py < height; py++) {
            for (var px = 0; px < width; px++) {
                var x = px + 0.5 - behind;
                var y = py + 0.5 - profile.center;
                var front = cfg.tipWave * (0.7 * Math.sin(y * 0.55 + t) + 0.3 * Math.sin(y * 1.1 - t * 2));
                var d = bossBarSmoothMax(Math.abs(y) - profile.half, x - front, corner);
                gaugeTipPixel(image.data, ((top + py) * bitmap.width + left + px) * 4, d, profile, core, haloColor);
            }
        }
    }
    bitmap.context.putImageData(image, 0, 0);
    bitmap._baseTexture.update();
    gaugeTips[key] = bitmap;
    return bitmap;
}

//-----------------------------------------------------------------------------
// 异常状态：中毒时条变紫，冰冻时表面结冰。
// 只对 hostEvent 的条生效，每 statusInterval 帧查一次宿主事件的状态弹幕组。
//
// 冰层照 PixelFX freeze 的配方：同一套调色板、冰面分块、左上打光、反光斜纹、封冰前白色描边、
// 刚封上的白闪、保持时的扫光和闪点、碎裂前的白帧。区别是按血条形状一次性烘成图集（全游戏一张），
// 播放只切贴图和透明度，不走 PixelFX 录制：冰盖住整条（含空槽），下面的血量照常读得出、照常变化。
//-----------------------------------------------------------------------------
var POISON_THEME = {
    color: [154, 48, 255],
    shards: [0xffffff, 0xead8ff, 0xc89cff, 0x9a4aff],
    sparks: [0xffffff, 0xead8ff, 0xc89cff, 0x6a24c8],
    glow: [200, 156, 255],
    ghost: [234, 216, 255]
};
var BOSS_BAR_THEME = {
    shards: BOSS_BAR_SHARDS,
    sparks: BOSS_BAR_SPARKS,
    glow: [255, 154, 134],
    ghost: [255, 225, 186]
};
var ICE_PALETTE = [[21, 26, 61], [33, 47, 107], [44, 88, 170], [58, 139, 216],
    [98, 200, 244], [166, 236, 255], [220, 251, 255], [255, 255, 255]];   // freeze 的调色板，暗到亮
var ICE_LIGHT = [-0.55, -0.84];   // 光从左上来
var ICE_MARGIN = 3;               // 冰比实心部分四周厚这么多
var ICE_PAD = 3;                  // 冰外的冷光和霜刺
var ICE_PANE_WIDTH = 46;          // 平均每块冰面多宽
var ICE_STAR_ARM = 5;             // 闪点最大臂长
var ICE_STAR_MAX = 6;             // 同时亮着的闪点
var ICE_BIT_MAX = 64;             // 碎冰数量上限（和受击碎屑分开）
var ICE_BAKE_ROWS = 6;            // 分帧烘焙时，大循环每这么多行歇一帧
// 时间轴（游戏帧）：freeze 的秒数 ×60。条比角色长，封冰的推进稍微放慢
var ICE_TIMING = {
    frost: [4, 22],      // 霜从条的起点推到终点
    seal: [20, 36],      // 冰面由左到右逐块封上
    trace: 3,            // 封上前白色描边
    flash: 1,            // 刚封上的白
    fresh: 4,            // 刚封上的亮面褪去
    star: 18,            // 最后一块封上时的闪点
    hold: 120,           // 保持段一个周期
    sweep: [42, 19, 8],  // 扫光：周期内第几帧开始、横穿整条用多少帧、每块亮多久
    glint: 27,           // 冰沿闪点
    twinkle: 18,         // 冰里的小闪点
    burst: 2,            // 碎裂前的白帧
    thaw: 22             // 碎后残霜由上往下退去
};
var gaugeIces = {};
var iceBakers = {};

function clamp01(value) {
    return value < 0 ? 0 : value > 1 ? 1 : value;
}

function mixRgb(a, b, p) {
    return [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];
}

function rgbHex(c) {
    return (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]);
}

// 状态弹幕组里还活着的那颗（打碎后淡出中的不算）。直接遍历分组表，不像 getGroupBulletListQJ 每次新建数组。
function liveStatusBullet(group) {
    var list = $gameMap._mapBulletsNameQJ && $gameMap._mapBulletsNameQJ[group];
    for (var index in list) {
        var bullet = $gameMap._mapBulletsQJ[index];
        if (bullet && !bullet.dead) return bullet;
    }
    return null;
}

// 冰冻弹幕还在、且 PixelFX 还没提前放出碎裂（冰冻结束前 ex_freezeFxThaw 帧）：条上的冰和身上的冰一起碎。
function holdsFreeze(bullet) {
    if (!bullet) return false;
    var moveF = bullet.data.moveF || [];
    for (var i = 0; i < moveF.length; i++) {
        if (moveF[i]._qjRuntimeMoveF === QJ.MPMZ.tl.ex_freezeFxEarlyBreak && moveF[i][1] === -2) return false;
    }
    return true;
}

// 冰的花纹每次都一样（mulberry32）
function iceRandom(seed) {
    return function() {
        seed = seed + 0x6D2B79F5 | 0;
        var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

// 一层层往上叠颜色（普通混合，alpha 0~1），烘完整张就是盖在血条上的图。
function iceOver(buf, i, c, a) {
    if (a <= 0) return;
    if (a > 1) a = 1;
    var below = buf[i + 3] * (1 - a);
    var out = a + below;
    buf[i] = (c[0] * a + buf[i] * below) / out;
    buf[i + 1] = (c[1] * a + buf[i + 1] * below) / out;
    buf[i + 2] = (c[2] * a + buf[i + 2] * below) / out;
    buf[i + 3] = out;
}

function icePixel(buf, i, c) {
    buf[i] = c[0];
    buf[i + 1] = c[1];
    buf[i + 2] = c[2];
    buf[i + 3] = 1;
}

// 闪点（freeze 的 sparkle，不带光晕）：十字臂长 n，外段换 tip 色，n ≥ 3 加斜角，中心纯白。
function iceStarPixels(n, c, tip) {
    var size = 2 * n + 1;
    var buf = new Float32Array(size * size * 4);
    var put = function(x, y, color) { icePixel(buf, ((n + y) * size + n + x) * 4, color); };
    for (var d = 1; d <= n; d++) {
        var cc = d > n * 0.6 ? tip : c;
        put(d, 0, cc); put(-d, 0, cc); put(0, d, cc); put(0, -d, cc);
    }
    if (n >= 3) { put(1, 1, c); put(-1, 1, c); put(1, -1, c); put(-1, -1, c); }
    put(0, 0, ICE_PALETTE[7]);
    return buf;
}

// 按素材形状烘冰层图集，每张素材全游戏烘一次（995×28 的 BOSS 条约 5~7ms，图集约 0.9MB）。
// step=true 时每次只推进一段（约 0.5~1.5ms），条登场后逐帧烘完，第一次结冰不卡；真要用时没烘完就一口气烘完。
function gaugeIce(source, step) {
    var url = source._url;
    if (gaugeIces[url]) return gaugeIces[url];
    var baker = iceBakers[url] || (iceBakers[url] = iceBake(source));
    var result;
    do result = baker.next(); while (!result.done && !step);
    if (result.done) delete iceBakers[url];
    return gaugeIces[url] || null;
}

// 图集每行一格高 h：0 冰面整张、1 白帧整张、2 霜整张，3~6 依次是每块冰面的冰、白、描边、亮面（逐块排开）。
function* iceBake(source) {
    var C = ICE_PALETTE, WHITE = C[7], T = ICE_TIMING;
    var random = iceRandom(5);
    var profile = gaugeProfile(source);
    var left = 0, right = source.width - 1;
    while (left < right && profile.colors[left][3] < 250) left++;
    while (right > left && profile.colors[right][3] < 250) right--;
    var edge = ICE_MARGIN + ICE_PAD;
    var coreTop = Math.floor(profile.center - profile.half);
    var W = right - left + 1 + 2 * edge;
    var H = Math.ceil(profile.center + profile.half) - coreTop + 2 * edge;
    var N = W * H;
    var sw = W - 2 * ICE_PAD, sh = H - 2 * ICE_PAD;    // 冰块本身
    var x, y, i, j, k, F;

    // 外形：上下沿每 60~120 像素一个折点，往外鼓 0~1.5 像素；两端切角
    var facets = function() {
        var pts = [[0, 0]];
        for (var at = 30 + random() * 60; at < sw - 30; at += 60 + random() * 60) pts.push([at, random() * 1.5]);
        pts.push([sw, 0]);
        return pts;
    };
    var bulge = function(pts, at) {
        for (var n = 1; n < pts.length; n++) {
            if (at <= pts[n][0]) return pts[n - 1][1] + (pts[n][1] - pts[n - 1][1]) * (at - pts[n - 1][0]) / (pts[n][0] - pts[n - 1][0]);
        }
        return 0;
    };
    var upper = facets(), lower = facets();
    // 每一列冰占哪几行（连续的一段，没有则 top > bottom）
    var colTop = new Int16Array(W), colBottom = new Int16Array(W);
    for (x = 0; x < W; x++) {
        var sx = x + 0.5 - ICE_PAD;
        colTop[x] = H;
        colBottom[x] = -1;
        if (sx < 0 || sx > sw) continue;
        var corner = Math.max(0, 3 - Math.min(sx, sw - sx));
        // 像素中心 sy = y + 0.5 - ICE_PAD 落在 [上沿, 下沿] 里
        colTop[x] = Math.max(0, Math.ceil(corner - bulge(upper, sx) + ICE_PAD - 0.5));
        colBottom[x] = Math.min(H - 1, Math.floor(sh - corner + bulge(lower, sx) + ICE_PAD - 0.5));
    }
    var mask = new Uint8Array(N);
    for (x = 0; x < W; x++) for (y = colTop[x]; y <= colBottom[x]; y++) mask[y * W + x] = 1;
    var inMask = function(px, py) { return px >= 0 && py >= 0 && px < W && py < H && mask[py * W + px] === 1; };
    // 冰外 1~2 像素的冷光圈：到冰的棋盘距离，按每列的那一段算
    var ring = new Uint8Array(N);
    for (y = 0; y < H; y++) {
        if (y && y % ICE_BAKE_ROWS === 0) yield;
        for (x = 0; x < W; x++) {
            if (mask[y * W + x]) continue;
            var near = 3;
            for (var dx = -2; dx <= 2; dx++) {
                var cx2 = x + dx;
                if (cx2 < 0 || cx2 >= W || colTop[cx2] > colBottom[cx2]) continue;
                var dy = y < colTop[cx2] ? colTop[cx2] - y : y > colBottom[cx2] ? y - colBottom[cx2] : 0;
                var dist = Math.max(dx < 0 ? -dx : dx, dy);
                if (dist < near) near = dist;
            }
            if (near <= 2) ring[y * W + x] = near;
        }
    }

    yield;
    // 冰面分块：每 ICE_PANE_WIDTH 一列种子，三成的列上下切两块；每个像素归最近的种子
    var columns = Math.max(4, Math.round(sw / ICE_PANE_WIDTH));
    var seeds = [];
    for (k = 0; k < columns; k++) {
        var cx = ICE_PAD + (k + 0.5 + (random() - 0.5) * 0.6) * sw / columns;
        if (random() < 0.35) {
            seeds.push([cx + (random() - 0.5) * 16, ICE_PAD + sh * (0.15 + random() * 0.15)]);
            seeds.push([cx + (random() - 0.5) * 16, ICE_PAD + sh * (0.7 + random() * 0.15)]);
        } else {
            seeds.push([cx, ICE_PAD + sh * (0.2 + random() * 0.6)]);
        }
    }
    seeds.sort(function(a, b) { return a[0] - b[0]; });
    var owner = new Int16Array(N).fill(-1);
    for (y = 0; y < H; y++) {
        if (y && y % ICE_BAKE_ROWS === 0) yield;
        var p = 0;
        for (x = 0; x < W; x++) {
            while (p < seeds.length - 1 && seeds[p + 1][0] <= x + 0.5) p++;
            i = y * W + x;
            if (!mask[i] && !ring[i]) continue;
            var best = Infinity;
            for (k = Math.max(0, p - 3); k <= Math.min(seeds.length - 1, p + 4); k++) {
                var ddx = seeds[k][0] - x - 0.5, ddy = seeds[k][1] - y - 0.5, dd = ddx * ddx + ddy * ddy;
                if (dd < best) { best = dd; owner[i] = k; }
            }
        }
    }
    var panes = seeds.map(function(seed) {
        return { seed: seed, n: 0, sx: 0, sy: 0, x0: W, x1: -1,
            u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, w0: Infinity, w1: -Infinity };
    });
    for (i = 0; i < N; i++) {
        if (owner[i] < 0) continue;
        F = panes[owner[i]];
        x = i % W;
        F.x0 = Math.min(F.x0, x);
        F.x1 = Math.max(F.x1, x);
        if (!mask[i]) continue;
        F.n++;
        F.sx += x + 0.5;
        F.sy += Math.floor(i / W) + 0.5;
    }
    var mid = ICE_PAD + sh / 2;
    panes.forEach(function(pane) {
        pane.cx = pane.n ? pane.sx / pane.n : pane.seed[0];
        pane.cy = pane.n ? pane.sy / pane.n : pane.seed[1];
        // 朝上的亮一些，块与块之间再拉开差别；条很长，不按到整条中心的方向算，否则会变成左亮右暗
        pane.lit = clamp01(0.5 + 0.42 * (mid - pane.cy) / (sh / 2) + (random() - 0.5) * 0.6);
        pane.tint = C[3 + Math.round(pane.lit * 3)];
        pane.alpha = 0.2 + 0.24 * pane.lit;
        pane.d = clamp01((pane.cx - ICE_PAD) / sw * 0.9 + 0.1 * (pane.cy - ICE_PAD) / sh);   // 扫光经过的先后
    });
    panes.forEach(function(pane, n) {
        pane.at = Math.round(T.seal[0] + (T.seal[1] - T.seal[0]) * n / Math.max(1, panes.length - 1));
    });

    yield;
    // 反光：每块朝光的一侧更亮；朝光的块（和少数随机的块）带一道 "/" 斜纹，旁边再一道细的，离缝一像素
    var lightOf = function(pane, px, py) { return (px + 0.5 - pane.cx) * ICE_LIGHT[0] + (py + 0.5 - pane.cy) * ICE_LIGHT[1]; };
    var ownerAt = function(px, py) { return inMask(px, py) ? owner[py * W + px] : -1; };
    for (i = 0; i < N; i++) {
        if (!mask[i]) continue;
        x = i % W; y = Math.floor(i / W); F = panes[owner[i]];
        var v = lightOf(F, x, y);
        F.u0 = Math.min(F.u0, x + y); F.u1 = Math.max(F.u1, x + y);
        F.v0 = Math.min(F.v0, v); F.v1 = Math.max(F.v1, v);
    }
    panes.forEach(function(pane) {
        var span = pane.u1 - pane.u0;
        pane.glare = span < 6 ? 0 : pane.lit > 0.45 ? 0.55 + 0.45 * pane.lit : random() < 0.35 ? 0.45 : 0;
        pane.wide = span >= 22 ? 1 : 0;
        pane.s = Math.round(pane.u0 + span * (0.24 + 0.12 * random()));
    });
    for (i = 0; i < N; i++) {
        if (!mask[i]) continue;
        x = i % W; y = Math.floor(i / W); F = panes[owner[i]];
        if (Math.abs(x + y - F.s) <= F.wide) { F.w0 = Math.min(F.w0, x - y); F.w1 = Math.max(F.w1, x - y); }
    }
    var shade = new Float32Array(N), glare = new Float32Array(N);
    for (i = 0; i < N; i++) {
        if (i && i % (W * ICE_BAKE_ROWS) === 0) yield;
        if (!mask[i]) continue;
        x = i % W; y = Math.floor(i / W); F = panes[owner[i]];
        var half = (F.v1 - F.v0) / 2;
        var gr = half > 0 ? clamp01((lightOf(F, x, y) - (F.v0 + half)) / half) : 0;
        shade[i] = Math.pow(gr, 1.5) * (0.45 + 0.55 * F.lit);
        var f = owner[i];
        if (!F.glare || F.w1 < F.w0 || ownerAt(x - 1, y) !== f || ownerAt(x + 1, y) !== f || ownerAt(x, y - 1) !== f || ownerAt(x, y + 1) !== f) continue;
        var d = x + y - F.s, wl = (F.w1 - F.w0) / 2 + 1, w = (x - y - (F.w0 + F.w1) / 2) / wl;
        if (Math.abs(d) <= F.wide) glare[i] = F.glare * Math.max(0, 1 - w * w);
        else if (d === F.wide + 2) glare[i] = 0.6 * F.glare * Math.max(0, 1 - (w / 0.6) * (w / 0.6));
    }

    yield;
    // 逐像素分类：块与块之间的缝、冰的外沿（朝光的白，背光的冷）、每块的边
    var seam = new Uint8Array(N), rim = new Uint8Array(N), side = new Float32Array(N), outline = new Uint8Array(N);
    for (i = 0; i < N; i++) {
        if (i && i % (W * ICE_BAKE_ROWS) === 0) yield;
        if (!mask[i]) continue;
        x = i % W; y = Math.floor(i / W);
        var f2 = owner[i], nx = 0, ny = 0;
        if (!inMask(x - 1, y)) nx--;
        if (!inMask(x + 1, y)) nx++;
        if (!inMask(x, y - 1)) ny--;
        if (!inMask(x, y + 1)) ny++;
        if (nx || ny) {
            outline[i] = 1;
            side[i] = (nx * ICE_LIGHT[0] + ny * ICE_LIGHT[1]) / Math.hypot(nx, ny);
        }
        var r = ownerAt(x + 1, y), b = ownerAt(x, y + 1);
        if ((r >= 0 && r !== f2) || (b >= 0 && b !== f2)) seam[i] = 1;
        if (outline[i] || ownerAt(x - 1, y) !== f2 || ownerAt(x + 1, y) !== f2 || ownerAt(x, y - 1) !== f2 || ownerAt(x, y + 1) !== f2) rim[i] = 1;
    }
    var outlineColor = function(n) { return side[n] > 0.3 ? WHITE : side[n] > -0.2 ? C[6] : C[4]; };

    yield;
    var glass = new Float32Array(N * 4), white = new Float32Array(N * 4), frost = new Float32Array(N * 4);
    var shine = new Float32Array(N * 4), trace = new Float32Array(N * 4);
    for (i = 0; i < N; i++) {
        if (i && i % (W * ICE_BAKE_ROWS) === 0) yield;
        var o = i * 4;
        x = i % W;
        if (ring[i]) {
            // 背光一侧外面再压一道深色，其余是淡淡的冷光
            if (x > 0 && outline[i - 1] && side[i - 1] < 0) icePixel(glass, o, C[1]);
            else iceOver(glass, o, C[4], ring[i] === 1 ? 0.14 : 0.07);
            continue;
        }
        if (!mask[i]) continue;
        F = panes[owner[i]];
        iceOver(glass, o, F.tint, F.alpha);
        iceOver(glass, o, C[6], 0.42 * shade[i]);
        iceOver(glass, o, WHITE, Math.min(0.92, glare[i] * 0.8));
        if (seam[i]) icePixel(glass, o, C[5]);
        if (outline[i]) icePixel(glass, o, outlineColor(i));
        icePixel(white, o, seam[i] || outline[i] ? C[6] : WHITE);
        iceOver(shine, o, C[6], 0.45);
        if (seam[i] || outline[i]) icePixel(shine, o, WHITE);
        if (rim[i]) icePixel(trace, o, WHITE);
        // 霜：整块淡淡发白。freeze 的白点和霜刺放到条上像噪点，不要
        iceOver(frost, o, C[6], 0.16);
    }

    yield;
    // 排图集：前三行整张，右边放闪点；后四行逐块排开
    var starX = W + 2, stars = [];
    var starStyles = [[WHITE, C[4]], [C[6], C[4]], [WHITE, C[6]]];   // 冰沿白、冰沿浅蓝、冰里
    var piecesWidth = 0;
    panes.forEach(function(pane) {
        pane.ax = piecesWidth;
        pane.bx = pane.x0;
        pane.bw = pane.x1 - pane.x0 + 1;
        piecesWidth += pane.bw + 1;
    });
    var atlasWidth = Math.max(starX + 45, piecesWidth);
    var bitmap = new Bitmap(atlasWidth, H * 7);
    var image = bitmap.context.createImageData(bitmap.width, bitmap.height);
    var put = function(buf, n, ax, ay) {
        var dst = (ay * bitmap.width + ax) * 4, src = n * 4;
        image.data[dst] = buf[src];
        image.data[dst + 1] = buf[src + 1];
        image.data[dst + 2] = buf[src + 2];
        image.data[dst + 3] = buf[src + 3] * 255;
    };
    for (i = 0; i < N; i++) {
        if (i && i % (W * ICE_BAKE_ROWS) === 0) yield;
        x = i % W; y = Math.floor(i / W);
        put(glass, i, x, y);
        put(white, i, x, H + y);
        put(frost, i, x, H * 2 + y);
        if (owner[i] < 0) continue;
        F = panes[owner[i]];
        var px = F.ax + x - F.bx;
        put(glass, i, px, H * 3 + y);
        if (!mask[i]) continue;
        put(white, i, px, H * 4 + y);
        put(trace, i, px, H * 5 + y);
        put(shine, i, px, H * 6 + y);
    }
    starStyles.forEach(function(style, s) {
        stars[s] = [];
        for (var n = 1, ax = starX; n <= ICE_STAR_ARM; n++) {
            var size = 2 * n + 1, ay = s * (2 * ICE_STAR_ARM + 1), buf = iceStarPixels(n, style[0], style[1]);
            for (var q = 0; q < size * size; q++) put(buf, q, ax + q % size, ay + Math.floor(q / size));
            stars[s][n] = [ax, ay];
            ax += size + 1;
        }
    });
    bitmap.context.putImageData(image, 0, 0);
    bitmap._baseTexture.update();
    yield;
    // 先传上显卡，第一次结冰时不用现传
    if (Graphics.app && Graphics.app.renderer) Graphics.app.renderer.texture.bind(bitmap._baseTexture);

    // 保持段：冰沿折点上的闪点、冰里的小闪点，每个周期都一样
    var corners = [[ICE_PAD + 1, ICE_PAD + 1], [W - ICE_PAD - 2, ICE_PAD + 1], [ICE_PAD + 1, H - ICE_PAD - 2], [W - ICE_PAD - 2, H - ICE_PAD - 2]];
    upper.slice(1, -1).forEach(function(q) { corners.push([ICE_PAD + q[0], ICE_PAD - q[1]]); });
    lower.slice(1, -1).forEach(function(q) { corners.push([ICE_PAD + q[0], H - ICE_PAD + q[1] - 1]); });
    var glints = [];
    for (j = 0; j < 8; j++) {
        var v2 = corners[Math.floor(random() * corners.length)];
        glints.push({ x: v2[0], y: v2[1], at: 6 + (j + random() * 0.7) * (T.hold - T.glint - 6) / 8,
            arm: 2 + random() * 2.2, style: random() < 0.5 ? 0 : 1 });
    }
    var twinkles = [];
    for (j = 0, k = 0; twinkles.length < 10 && k < 400; k++) {
        x = Math.floor(random() * W); y = Math.floor(random() * H);
        if (!inMask(x, y) || !inMask(x, y - 2) || !inMask(x, y + 2)) continue;
        twinkles.push({ x: x, y: y, at: 3 + (j + random() * 0.8) * (T.hold - T.twinkle - 6) / 10, arm: 1 + random() * 1.6, style: 2 });
        j++;
    }
    var last = panes[panes.length - 1];

    gaugeIces[source._url] = {
        bitmap: bitmap,
        x: left - edge,               // 图集一格的左上角在条上的位置
        y: coreTop - edge,
        w: W,
        h: H,
        slabY: ICE_PAD,
        slabH: sh,
        panes: panes.map(function(pane) {
            return { ax: pane.ax, bx: pane.bx, bw: pane.bw, at: pane.at, d: pane.d, lit: pane.lit, n: pane.n,
                cx: pane.cx, cy: pane.cy, tint: rgbHex(pane.tint) };
        }),
        sealed: last.at,
        sealStar: [Math.round(last.cx), ICE_PAD],
        stars: stars,
        glints: glints,
        twinkles: twinkles
    };
}

// 图片数字：素材横向 14 格，依次是 0~9 + - x /；symbols 是扩展图，依次是 ? ! % ¥ :
// 心之容器也用它：var 34 的每一位数字对应 heart.png 里的一种心，0 是空格。
//   variable  显示哪个变量
//   image     img/Special__number 下的素材
//   symbols   扩展图，用到 % 这类符号时才需要
//   x, y      相对变量条起点；x 默认是右端，y 是垂直中心
//   pad       补零到这么多位
//   suffix    跟在数字后面的符号
//   spacing   格子间距
//   roll      > 0 时数值滚动过去，越大越慢
var GAUGE_GLYPHS = { '+': 10, '-': 11, 'x': 12, '/': 13, '?': 14, '!': 15, '%': 16, '¥': 17, ':': 18 };

function Sprite_GaugeDigits() {
    this.initialize.apply(this, arguments);
}

Sprite_GaugeDigits.prototype = Object.create(Sprite.prototype);
Sprite_GaugeDigits.prototype.constructor = Sprite_GaugeDigits;

Sprite_GaugeDigits.prototype.initialize = function(spec) {
    Sprite.prototype.initialize.call(this);
    this._spec = Object.assign({
        folder: 'img/Special__number/', align: 'right', spacing: 0, pad: 0, suffix: '', roll: 0
    }, spec);
    this.x = spec.x;
    this.y = spec.y;
    this._glyphs = ImageManager.loadBitmap(this._spec.folder, spec.image, 0, true);
    this._symbols = spec.symbols ? ImageManager.loadBitmap(this._spec.folder, spec.symbols, 0, true) : null;
    this._cells = [];
    this._shown = null;
    this._rounded = null;
};

Sprite_GaugeDigits.prototype.update = function() {
    if (!this._glyphs.isReady() || (this._symbols && !this._symbols.isReady())) return;
    var spec = this._spec;
    var value = $gameVariables.value(spec.variable) || 0;
    var gap = value - this._shown;
    this._shown = this._shown === null || !spec.roll || Math.abs(gap) < 1 ? value : this._shown + gap / spec.roll;
    var rounded = Math.round(this._shown);
    if (rounded === this._rounded) return;
    this._rounded = rounded;
    this.layout(String(rounded).padStart(spec.pad, '0') + spec.suffix);
};

Sprite_GaugeDigits.prototype.layout = function(text) {
    var spec = this._spec;
    var width = Math.ceil(this._glyphs.width / 14);
    var step = width + spec.spacing;
    var left = spec.align === 'right' ? -text.length * step : 0;
    for (var i = 0; i < Math.max(text.length, this._cells.length); i++) {
        var cell = this._cells[i] || (this._cells[i] = this.addChild(new Sprite()));
        cell.visible = i < text.length;
        if (!cell.visible) continue;
        var glyph = text[i] in GAUGE_GLYPHS ? GAUGE_GLYPHS[text[i]] : Number(text[i]);
        cell.bitmap = glyph < 14 ? this._glyphs : this._symbols;
        cell.setFrame(glyph % 14 * width, 0, width, this._glyphs.height);
        cell.x = left + i * step;
        cell.y = -this._glyphs.height / 2;    // y 是数字的垂直中心，和 Drill 一致
    }
};

function Sprite_VariableGauge() {
    this.initialize.apply(this, arguments);
}

Sprite_VariableGauge.prototype = Object.create(Sprite.prototype);
Sprite_VariableGauge.prototype.constructor = Sprite_VariableGauge;

Sprite_VariableGauge.prototype.initialize = function(bullet) {
    Sprite.prototype.initialize.call(this);
    this._bullet = bullet;
    this._cfg = Object.assign({}, GAUGE_DEFAULTS, bullet.data.gauge);
    this._maxScript = this._cfg.maxScript ? new Function('return ' + this._cfg.maxScript) : null;
    this._vertical = this._cfg.direction === 'up';
    this._bits = [];
    this._bitIndex = 0;
    this._hitCooldown = 0;
    this._flashLeft = 0;
    this._flashWidth = 0;
    this._flashTimer = 0;
    this._joltTimer = 0;
    this._joltPower = 0;
    this._joltX = 0;
    this._joltY = 0;
    this._joltOffsetX = 0;
    this._joltOffsetY = 0;
    this._burstTimer = 0;
    this._glowCooldown = 0;
    this._ghostTimer = 0;
    this._ghostHeld = 0;
    this._tipClock = 0;
    if (this._cfg.hostEvent) {
        // 自变量的键：子弹不跨地图，算一次就够
        var owner = $gameMap.mapId() + ',' + this._cfg.hostEvent;
        this._hpKey = owner + ',HP';
        this._maxHpKey = owner + ',MHP';
    }
    this.initStatus();
    this.readValue();
    this._displayHp = this._ghostHp = this._ghostFrom = this._hitHp = this._currentHp;
    this._cfg.decorations.forEach(this.addImage, this);
    this._meter = ImageManager.loadBitmap(this._cfg.folder, this._cfg.image, 0, true);
    this._meter.addLoadListener(this.createParts.bind(this));
    this.updatePose();
};

Sprite_VariableGauge.prototype.addImage = function(item) {
    var sprite = new Sprite(ImageManager.loadBitmap(item.folder, item.image, 0, true));
    sprite.x = item.x;
    sprite.y = item.y;
    this.addChild(sprite);
};

// 条身放在 _body 里，竖向时整体转 90 度；光晕和碎屑放在外层，重力始终朝下。
Sprite_VariableGauge.prototype.createParts = function() {
    if (this._destroyed) return;
    var cfg = this._cfg;
    this._body = new Sprite();
    if (this._vertical) this._body.rotation = -Math.PI / 2;
    this.addChild(this._body);
    this._white = bossBarTint(this._meter, BOSS_BAR_WHITE);    // 闪白、亮边，中毒时整条染色也用它

    if (cfg.trackColor) this._body.addChild(new Sprite(bossBarTint(this._meter, cfg.trackColor)));
    if (cfg.hitEffect) {
        this._ghost = new Sprite(bossBarTint(this._meter, BOSS_BAR_GHOST));
        this._body.addChild(this._ghost);
    }
    this._fill = new Sprite(this._meter);
    this._body.addChild(this._fill);
    if (cfg.liquid) {
        this._tip = new Sprite(gaugeTipAtlas(cfg, this._meter));
        this._tipProfile = gaugeProfile(this._meter);
        this._body.addChild(this._tip);
    }
    if (cfg.hitEffect) this.createHitParts();
    cfg.covers.forEach(this.addImage, this);
    cfg.digits.forEach(function(spec) {
        this.addChild(new Sprite_GaugeDigits(spec));
    }, this);
    this.redraw();
};

Sprite_VariableGauge.prototype.createHitParts = function() {
    this._flash = new Sprite(this._white);
    this._edge = new Sprite(this._white);
    this._body.addChild(this._flash, this._edge);
    this._burstOuter = bossBarGlow();
    this._burstInner = bossBarGlow();
    this._burstInner.tint = 0xffffff;
    this._edgeGlow = bossBarGlow();
    this._edgeGlow.blendMode = PIXI.BLEND_MODES.NORMAL;   // 持续时间长，用普通混合才不打断合批
    this._edgeGlow.width = this._edgeGlow.height = 40;
    this.addChild(this._burstOuter, this._burstInner, this._edgeGlow);
};

// 条上的点（沿增长方向的长度、素材里的高度）换算到精灵坐标。
Sprite_VariableGauge.prototype.barPoint = function(along, across) {
    return this._vertical ? { x: across, y: -along } : { x: along, y: across };
};

// 满值时不显示液面，条就是素材原样。
Sprite_VariableGauge.prototype.hasLiquid = function(fillWidth) {
    return this._cfg.liquid && fillWidth > 0 && fillWidth < this._meter.width;
};

Sprite_VariableGauge.prototype.updateTip = function(fillWidth) {
    var tip = this._tip;
    if (!tip) return;
    var cfg = this._cfg;
    if (!this.isIceBound()) this._tipClock++;    // 结冰时液面停住
    tip.visible = this.hasLiquid(fillWidth);
    if (!tip.visible) return;

    var height = this._meter.height;
    var frame = Math.floor(this._tipClock / 2) % cfg.tipFrames;
    var width = cfg.tipBehind + cfg.tipAhead;
    var crop = Math.max(0, cfg.tipBehind - fillWidth);   // 数值很低时裁掉左边，不超出条的起点
    tip.setFrame(frame % BOSS_BAR_TIP_COLUMNS * width + crop,
        Math.floor(frame / BOSS_BAR_TIP_COLUMNS) * height, width - crop, height);
    tip.x = fillWidth - cfg.tipBehind + crop;
    if (this._poisonSkin || !this._tipProfile.uniform) {
        // 取液面起点的颜色，和条身接缝处才没有色差；中毒时和条身一样往紫色混
        var color = this._tipProfile.uniform ? this._tipProfile.core : this._tipProfile.colors[Math.max(0, fillWidth - cfg.tipBehind)];
        tip.tint = rgbHex(this._poisonSkin ? mixRgb(color, POISON_THEME.color, this._poison) : color);
    }
};

// 数据还没写好时（上限为 0）先按满值显示，和旧框的 99999 兜底一致。
Sprite_VariableGauge.prototype.readValue = function() {
    var cfg = this._cfg;
    var value = $gameVariables.value(cfg.variable) || 0;
    var maxValue = this._maxScript ? this._maxScript() : cfg.max;
    if (cfg.hostEvent) {
        value = $gameSelfVariables.value(this._hpKey);
        maxValue = $gameSelfVariables.value(this._maxHpKey);
    }
    if (maxValue <= 0) {
        value = 1;
        maxValue = 1;
    }
    this._currentHp = value;
    this._maxHp = maxValue;
};

Sprite_VariableGauge.prototype.ratioOf = function(hp) {
    return Math.max(0, Math.min(1, hp / this._maxHp));
};

Sprite_VariableGauge.prototype.refresh = function() {
    var oldHp = this._currentHp;
    this.readValue();
    if (this._cfg.hitEffect && this._currentHp < oldHp) {
        // 主条立刻切到新数值，残影留在原位
        this._ghostHp = Math.max(this._ghostHp, this._displayHp);
        this._displayHp = this._currentHp;
        if (this._ghostHeld < this._cfg.ghostMaxHold) {
            this._ghostFrom = this._ghostHp;
            this._ghostTimer = 0;
        }
    } else if (this._displayHp !== this._currentHp) {
        var gap = this._currentHp - this._displayHp;
        this._displayHp = Math.abs(gap) <= 0.5 ? this._currentHp : this._displayHp + gap * this._cfg.easeSpeed;
    }
};

Sprite_VariableGauge.prototype.fillLimit = function() {
    var cfg = this._cfg;
    if (cfg.fillFrames <= 0) return 1;
    var rest = 1 - Math.min(this._bullet.time / cfg.fillFrames, 1);
    return 1 - rest * rest;
};

// 取素材的一段竖条，用同一张图裁切，所以闪白、亮边都带着血条的发光轮廓。
Sprite_VariableGauge.prototype.setSlice = function(sprite, x, width) {
    sprite.visible = width > 0;
    if (!sprite.visible) return;
    sprite.x = x;
    sprite.setFrame(x, 0, width, this._meter.height);
};

Sprite_VariableGauge.prototype.isDraining = function() {
    return this._ghostHp > this._displayHp && this._ghostTimer > this._cfg.ghostHold;
};

Sprite_VariableGauge.prototype.redraw = function() {
    if (!this._fill) return;
    var width = this._meter.width;
    var limit = this.fillLimit();
    var fillWidth = Math.round(width * Math.min(this.ratioOf(this._displayHp), limit));
    var solidWidth = this.hasLiquid(fillWidth) ? Math.max(0, fillWidth - this._cfg.tipBehind) : fillWidth;
    this._fill.setFrame(0, 0, solidWidth, this._meter.height);
    this.updateTip(fillWidth);
    if (!this._cfg.hitEffect) return;

    var ghostWidth = Math.round(width * Math.min(this.ratioOf(this._ghostHp), limit));
    var draining = this.isDraining();
    var ghostLeft = Math.max(0, fillWidth - 6);    // 残影垫到液面底下，液面凹进去时不露空
    this.setSlice(this._ghost, ghostLeft, ghostWidth > fillWidth ? ghostWidth - ghostLeft : 0);
    this.setSlice(this._flash, this._flashLeft, this._flashTimer > 0 ? this._flashWidth : 0);
    this.setSlice(this._edge, ghostWidth - 2, draining ? 4 : 0);
    this._edgeGlow.visible = draining;
    if (!draining) return;
    var edge = this.barPoint(ghostWidth, this._meter.height / 2);
    this._edgeGlow.x = edge.x;
    this._edgeGlow.y = edge.y;
};

Sprite_VariableGauge.prototype.updatePose = function() {
    var cfg = this._cfg;
    var bullet = this._bullet;
    var rest = 1 - Math.min(bullet.time / (cfg.introFrames || 1), 1);
    // 图片层在 Spriteset 里，随地图缩放，这里抵消；最顶层在场景上，不受影响
    var zoom = cfg.layer === 'top' ? 1 : ($gameScreen.zoomScale() || 1);
    this.updateJolt();
    var gauge = bullet.data.gauge;    // 位置可能被 ex_variableGauge 更新
    var x = gauge.x === undefined ? cfg.x : gauge.x;
    var y = gauge.y === undefined ? cfg.y : gauge.y;
    this.scale.x = this.scale.y = 1 / zoom;
    this.x = (x + cfg.slideX * rest * rest + this._joltOffsetX) / zoom + bullet.timeLineX;
    this.y = (y + cfg.slideY * rest * rest + this._joltOffsetY) / zoom + bullet.timeLineY;
    this.opacity = bullet.opacity * 255;
};

// 抖动每两帧换一次方向，再叠一个衰减的上下回弹。
Sprite_VariableGauge.prototype.updateJolt = function() {
    if (this._joltTimer <= 0) {
        this._joltOffsetX = this._joltOffsetY = 0;
        return;
    }
    var age = this._cfg.joltFrames - this._joltTimer;
    var fade = this._joltTimer / this._cfg.joltFrames;
    if (age % 2 === 0) {
        this._joltX = (Math.random() * 2 - 1) * this._joltPower * fade;
        this._joltY = (Math.random() * 2 - 1) * this._joltPower * fade * 0.7;
    }
    this._joltTimer--;
    var dip = this._joltPower * Math.exp(-age / 6) * Math.cos(age * 0.4);
    this._joltOffsetX = Math.round(this._joltX);
    this._joltOffsetY = Math.round(this._joltY + dip);
};

// ice：碎冰用另一个池子，不和受击碎屑互相挤掉。
Sprite_VariableGauge.prototype.nextBit = function(ice) {
    var list = ice ? this._iceBits : this._bits;
    var index = ice ? this._iceBitIndex : this._bitIndex;
    var bit = list[index];
    if (!bit) {
        bit = list[index] = new PIXI.Sprite(PIXI.Texture.WHITE);
        bit.anchor.set(0.5);
        this.addChild(bit);
    }
    if (ice) this._iceBitIndex = (index + 1) % ICE_BIT_MAX;
    else this._bitIndex = (index + 1) % this._cfg.bitMax;
    bit.visible = true;
    bit.alpha = 1;
    return bit;
};

// 碎屑：短线段，向上喷出再落下，翻滚。
Sprite_VariableGauge.prototype.addShard = function(x) {
    var bit = this.nextBit();
    var angle = -Math.PI / 2 + (Math.random() * 2 - 1) * 1.2;
    var speed = 1.7 + Math.random() * 2.6;
    var start = this.barPoint(x, this._meter.height * (0.3 + Math.random() * 0.4));
    bit.x = start.x;
    bit.y = start.y;
    bit.width = 3 + Math.random() * 3;
    bit.height = 2;
    bit.rotation = Math.random() * Math.PI * 2;
    var shards = this._theme.shards;
    bit.tint = shards[Math.floor(Math.random() * shards.length)];
    bit._vx = Math.cos(angle) * speed;
    bit._vy = Math.sin(angle) * speed;
    bit._gravity = 0.24;
    bit._spin = (Math.random() * 2 - 1) * 0.33;
    bit._life = bit._maxLife = 21 + Math.floor(Math.random() * 15);
    bit._ramp = null;
};

// 火星：极短命，沿速度方向拉长，颜色由白退到红。
Sprite_VariableGauge.prototype.addSpark = function(along, across, vx, vy, life) {
    var bit = this.nextBit();
    var start = this.barPoint(along, across);
    bit.x = start.x;
    bit.y = start.y;
    bit.height = 2;
    bit.width = 2 + Math.min(4, Math.sqrt(vx * vx + vy * vy));
    bit.rotation = Math.atan2(vy, vx);
    bit.tint = this._theme.sparks[0];
    bit._vx = vx;
    bit._vy = vy;
    bit._gravity = 0.1;
    bit._spin = 0;
    bit._life = bit._maxLife = life;
    bit._ramp = this._theme.sparks;
};

// 受击光晕是加算混合，每次都打断合批，是受击时最主要的渲染开销，所以只给大额受击，并限制频率。
Sprite_VariableGauge.prototype.startBurst = function(center, size) {
    var radius = Math.max(36, Math.min(size * 0.7, 110));
    var spot = this.barPoint(center, this._meter.height / 2);
    var long = this._vertical ? 0.6 : 1;    // 光晕沿条的方向拉长
    var wide = this._vertical ? 1 : 0.6;
    this._burstOuter.x = this._burstInner.x = spot.x;
    this._burstOuter.y = this._burstInner.y = spot.y;
    this._burstOuter.width = radius * 2 * long;
    this._burstOuter.height = radius * 2 * wide;
    this._burstInner.width = radius * long;
    this._burstInner.height = radius * wide;
    this._burstOuter.tint = this._glowTint;
    this._burstTimer = 18;
};

Sprite_VariableGauge.prototype.startHit = function(fromHp, toHp) {
    var cfg = this._cfg;
    var width = this._meter.width;
    var left = width * this.ratioOf(toHp);
    var size = width * this.ratioOf(fromHp) - left;
    if (size < 1 || this.fillLimit() < 1) return;

    this._flashLeft = Math.round(left);
    this._flashWidth = Math.ceil(size);
    this._flashTimer = cfg.flashFrames;
    this._joltTimer = cfg.joltFrames;
    this._joltPower = cfg.joltPower * (0.35 + 0.65 * Math.min(size / (width * 0.1), 1));

    if (size >= width * cfg.glowMinSize && this._glowCooldown <= 0) {
        this._glowCooldown = cfg.glowInterval;
        this.startBurst(left + size / 2, size);
    }

    var i;
    var shards = Math.min(12, 2 + Math.floor(size / 24));
    for (i = 0; i < shards; i++) {
        this.addShard(left + Math.random() * size);
    }
    var sparks = Math.min(10, 1 + Math.floor(size / 30));
    for (i = 0; i < sparks; i++) {
        var angle = Math.random() * Math.PI * 2;
        var speed = 2 + Math.random() * 3.3;
        this.addSpark(left + Math.random() * size, this._meter.height / 2,
            Math.cos(angle) * speed, Math.sin(angle) * speed * 0.6 - 1, 7 + Math.floor(Math.random() * 10));
    }
};

Sprite_VariableGauge.prototype.updateHit = function() {
    if (this._flashTimer > 0) this._flashTimer--;
    if (this._hitCooldown > 0) {
        this._hitCooldown--;
        return;
    }
    if (this._hitHp > this._currentHp) {
        this.startHit(this._hitHp, this._currentHp);
        this._hitCooldown = this._cfg.hitMerge;
    }
    this._hitHp = this._currentHp;
};

Sprite_VariableGauge.prototype.updateGhost = function() {
    var cfg = this._cfg;
    if (this._ghostHp <= this._displayHp) {
        this._ghostHp = this._displayHp;
        this._ghostHeld = 0;
        return;
    }
    this._ghostHeld++;
    var t = ++this._ghostTimer - cfg.ghostHold;
    if (t <= 0) return;
    var p = Math.min(t / cfg.ghostDrain, 1);
    var eased = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
    this._ghostHp = p < 1 ? this._ghostFrom + (this._displayHp - this._ghostFrom) * eased : this._displayHp;

    // 退回途中，前端不断冒火星
    if (Math.random() < 0.25) {
        var x = this._meter.width * this.ratioOf(this._ghostHp);
        var y = this._meter.height * (0.3 + Math.random() * 0.4);
        this.addSpark(x, y, -0.7 + Math.random() * 2.7, -0.7 - Math.random() * 1.6, 6 + Math.floor(Math.random() * 8));
    }
};

Sprite_VariableGauge.prototype.updateEffects = function() {
    if (this._glowCooldown > 0) this._glowCooldown--;
    var burst = this._burstTimer > 0;
    this._burstOuter.visible = burst;
    this._burstInner.visible = burst && this._burstTimer > 13;
    if (burst) {
        this._burstOuter.alpha = 0.7 * this._burstTimer / 18;
        this._burstInner.alpha = 0.6 * (this._burstTimer - 13) / 5;
        this._burstTimer--;
    }
    updateBits(this._bits);
};

function updateBits(list) {
    for (var i = 0; i < list.length; i++) {
        var bit = list[i];
        if (!bit.visible) continue;
        if (--bit._life <= 0) {
            bit.visible = false;
            continue;
        }
        bit._vy += bit._gravity;
        bit._vx *= 0.98;
        bit._vy *= 0.98;
        bit.x += bit._vx;
        bit.y += bit._vy;
        if (bit._ramp) {
            var age = 1 - bit._life / bit._maxLife;
            bit.tint = bit._ramp[Math.floor(age * bit._ramp.length)];
        } else {
            bit.rotation += bit._spin;
            bit.alpha = Math.min(1, bit._life / 12);
        }
    }
}

//-----------------------------------------------------------------------------
// 异常状态
//-----------------------------------------------------------------------------
Sprite_VariableGauge.prototype.initStatus = function() {
    var cfg = this._cfg;
    this._theme = BOSS_BAR_THEME;
    this._glowTint = rgbHex(BOSS_BAR_THEME.glow);
    this._poison = 0;
    this._poisoned = false;
    this._poisonSkin = false;
    this._frozen = false;
    this._icePhase = '';
    this._iceTime = 0;
    this._iceBits = [];
    this._iceBitIndex = 0;
    this._statusTimer = 0;
    this._statusSeen = false;
    if (!cfg.hostEvent || !cfg.statusEffects) return;
    this._poisonGroup = 'enemyPoison' + cfg.hostEvent;
    this._freezeGroup = 'enemyFreeze' + cfg.hostEvent;
};

Sprite_VariableGauge.prototype.updateStatus = function() {
    if (this._poisonGroup && !this._statusBaked) this.bakeStatus();
    if (this._poisonGroup && --this._statusTimer <= 0) {
        this._statusTimer = this._cfg.statusInterval;
        this._poisoned = !!liveStatusBullet(this._poisonGroup);
        this._frozen = holdsFreeze(liveStatusBullet(this._freezeGroup));
        if (!this._statusSeen) {
            // 精灵刚建好（登场、菜单返回、读档）：直接到位，不重放变色和结冰
            this._statusSeen = true;
            if (this._poisoned) this._poison = 1;
            this.applyPoison();
            if (this._frozen) this.startIce('hold');
        }
    }
    this.updatePoison();
    this.updateIce();
    updateBits(this._iceBits);
};

// 冰层图集和中毒用的白色液面趁条刚登场分帧烘好，每帧只做一小段。
Sprite_VariableGauge.prototype.bakeStatus = function() {
    if (!this._iceReady) {
        this._iceReady = !!gaugeIce(this._meter, true);
        return;
    }
    if (this._cfg.liquid) gaugeTipAtlas(this._cfg, this._meter, true);
    this._statusBaked = true;
};

// 中毒：条身、液面、残影换成白色素材按比例染色，过渡完再换回原素材，平时和原来逐像素一致。
Sprite_VariableGauge.prototype.updatePoison = function() {
    var target = this._poisoned ? 1 : 0;
    if (this._poison === target) return;
    var step = 1 / Math.max(1, this._cfg.poisonFade);
    this._poison = target ? Math.min(1, this._poison + step) : Math.max(0, this._poison - step);
    this.applyPoison();
};

Sprite_VariableGauge.prototype.applyPoison = function() {
    var p = this._poison;
    var skin = p > 0;
    if (skin !== this._poisonSkin) {
        this._poisonSkin = skin;
        this._fill.bitmap = skin ? this._white : this._meter;
        this._fill.tint = 0xffffff;
        if (this._ghost) {
            this._ghost.bitmap = skin ? this._white : bossBarTint(this._meter, BOSS_BAR_GHOST);
            this._ghost.tint = 0xffffff;
        }
        if (this._tip) {
            this._tip.bitmap = gaugeTipAtlas(this._cfg, this._meter, skin);
            this._tip.tint = 0xffffff;
        }
    }
    if (skin) {
        this._fill.tint = rgbHex(mixRgb(this._tipProfile ? this._tipProfile.core : gaugeProfile(this._meter).core, POISON_THEME.color, p));
        if (this._ghost) this._ghost.tint = rgbHex(mixRgb(BOSS_BAR_THEME.ghost, POISON_THEME.ghost, p));
    }
    // 碎屑、火星按新生成时的配色走，过半就换
    this._theme = p >= 0.5 ? POISON_THEME : BOSS_BAR_THEME;
    this._glowTint = rgbHex(mixRgb(BOSS_BAR_THEME.glow, POISON_THEME.glow, p));
    if (this._edgeGlow) this._edgeGlow.tint = this._glowTint;
};

// 冰冻：in 结冰 → hold 保持（循环）→ out 白帧碎裂、残霜退去。
Sprite_VariableGauge.prototype.isIceBound = function() {
    return this._icePhase === 'in' || this._icePhase === 'hold';
};

Sprite_VariableGauge.prototype.createIce = function() {
    var data = this._iceData = gaugeIce(this._meter);
    var group = this._iceGroup = new PIXI.Container();    // 不是 MZ Sprite，底下的精灵不逐帧 update
    group.x = data.x;
    group.y = data.y;
    var add = function() {
        var sprite = new Sprite(data.bitmap);
        sprite.visible = false;
        group.addChild(sprite);
        return sprite;
    };
    this._iceFrost = add();
    this._iceFront = new PIXI.Sprite(PIXI.Texture.WHITE);   // 霜推进的前沿
    this._iceFront.tint = rgbHex(ICE_PALETTE[6]);
    this._iceFront.width = 1;
    this._iceFront.height = data.slabH;
    this._iceFront.y = data.slabY;
    group.addChild(this._iceFront);
    this._iceGlass = add();
    this._iceGlass.setFrame(0, 0, data.w, data.h);
    this._icePanes = data.panes.map(function(pane) {
        var piece = add(), shine = add();
        piece.x = shine.x = pane.bx;
        shine.setFrame(pane.ax, data.h * 6, pane.bw, data.h);
        return { pane: pane, piece: piece, shine: shine };
    });
    this._iceWhite = add();
    this._iceWhite.setFrame(0, data.h, data.w, data.h);
    this._iceStars = [];
    for (var i = 0; i < ICE_STAR_MAX; i++) this._iceStars.push(add());
    this._iceStarIndex = 0;
    var under = this._tip || this._fill;    // 盖在条身和液面上，受击闪白仍在冰上面
    this._body.addChildAt(group, this._body.children.indexOf(under) + 1);
};

Sprite_VariableGauge.prototype.startIce = function(phase) {
    if (!this._iceGroup) this.createIce();
    var data = this._iceData;
    var hold = phase === 'hold';
    this._icePhase = phase;
    this._iceTime = 0;
    this._iceSwept = false;
    this._iceGroup.visible = true;
    this._iceGlass.visible = hold || phase === 'out';
    this._iceWhite.visible = false;
    this._iceFront.visible = false;
    this._iceFrost.y = 0;
    this._iceFrost.visible = phase !== 'in';
    this._iceFrost.setFrame(0, data.h * 2, data.w, data.h);
    this._icePanes.forEach(function(item) {
        item.piece.visible = item.shine.visible = false;
    });
    this.hideIceStars(0);
};

Sprite_VariableGauge.prototype.updateIce = function() {
    var phase = this._icePhase;
    if (this._frozen && (!phase || phase === 'out')) this.startIce('in');
    else if (!this._frozen && this.isIceBound()) this.startIce('out');
    if (!this._icePhase) return;
    var t = this._iceTime++;
    this._iceStarIndex = 0;
    if (this._icePhase === 'in') this.updateIceIn(t);
    else if (this._icePhase === 'hold') this.updateIceHold(t);
    else this.updateIceOut(t);
    if (this._icePhase) this.hideIceStars(this._iceStarIndex);
};

// 霜从条的起点推过去；冰面由左到右逐块封上：先白色描边，白一下，亮面褪成冰。
Sprite_VariableGauge.prototype.updateIceIn = function(t) {
    var T = ICE_TIMING, data = this._iceData;
    var reach = Math.round(data.w * clamp01((t - T.frost[0]) / (T.frost[1] - T.frost[0])));
    this._iceFrost.visible = reach > 0;
    if (reach > 0) this._iceFrost.setFrame(0, data.h * 2, reach, data.h);
    this._iceFront.visible = reach > 0 && reach < data.w;
    this._iceFront.x = reach;
    for (var i = 0; i < this._icePanes.length; i++) {
        var item = this._icePanes[i], pane = item.pane, age = t - pane.at;
        item.piece.visible = age >= -T.trace;
        if (!item.piece.visible) continue;
        var row = age < 0 ? 5 : age < T.flash ? 4 : 3;
        item.piece.setFrame(pane.ax, data.h * row, pane.bw, data.h);
        item.piece.alpha = row === 4 ? 0.55 : 1;
        var fresh = age < T.flash ? 0 : 1 - (age - T.flash) / T.fresh;
        item.shine.visible = fresh > 0;
        item.shine.alpha = fresh;
    }
    var g = t - data.sealed;
    if (g >= 0 && g < T.star) {
        this.iceStar(data.sealStar[0], data.sealStar[1], ICE_STAR_ARM * Math.min(1, g / 4) * (1 - g / T.star), 1);
    }
    if (g >= T.star) {
        // 封好了：换成整张冰面，分块的精灵全藏起来
        this.startIce('hold');
    }
};

// 扫光每个周期横穿一次，经过的冰面整块亮起（朝光的最亮）；冰沿和冰里有闪点。
Sprite_VariableGauge.prototype.updateIceHold = function(t) {
    var T = ICE_TIMING, data = this._iceData;
    var phase = t % T.hold;
    var s = phase - T.sweep[0];
    var sweeping = s >= 0 && s <= T.sweep[1] + T.sweep[2];
    var i;
    if (sweeping || this._iceSwept) {
        this._iceSwept = sweeping;
        for (i = 0; i < this._icePanes.length; i++) {
            var item = this._icePanes[i], pane = item.pane;
            var g = sweeping ? Math.sin(Math.PI * clamp01((s - pane.d * T.sweep[1]) / T.sweep[2])) * (0.35 + 0.65 * pane.lit) : 0;
            item.shine.visible = g > 0.02;
            item.shine.alpha = g;
        }
    }
    for (i = 0; i < data.glints.length; i++) {
        var q = data.glints[i], age = phase - q.at;
        if (age >= 0 && age < T.glint) this.iceStar(q.x, q.y, q.arm * Math.sin(Math.PI * age / T.glint), q.style);
    }
    for (i = 0; i < data.twinkles.length; i++) {
        var w = data.twinkles[i], tw = phase - w.at;
        if (tw >= 0 && tw < T.twinkle) this.iceStar(w.x, w.y, w.arm * Math.sin(Math.PI * tw / T.twinkle), w.style);
    }
};

// 白帧，下一下整块炸开成碎冰，残霜由上往下退去。
Sprite_VariableGauge.prototype.updateIceOut = function(t) {
    var T = ICE_TIMING, data = this._iceData;
    if (t === 0) {
        this._iceGlass.visible = this._iceWhite.visible = true;
        this._icePanes.forEach(function(item) {
            item.piece.visible = item.shine.visible = false;
        });
    }
    if (t < T.burst) return;
    if (t === T.burst) {
        this._iceGlass.visible = this._iceWhite.visible = false;
        this.burstIce();
    }
    var k = (t - T.burst) / T.thaw;
    var cut = Math.max(0, Math.round(k * k * (data.h + 2)) - 2);
    if (cut >= data.h) {
        this._iceGroup.visible = false;
        this._icePhase = '';
        return;
    }
    this._iceFrost.y = cut;
    this._iceFrost.setFrame(0, data.h * 2 + cut, data.w, data.h - cut);
};

// 每块冰面一两块大碎片，再加碎冰和冰尘，向上抛开再落下（freeze 的速度 ÷60）。
Sprite_VariableGauge.prototype.burstIce = function() {
    var data = this._iceData;
    var mid = data.slabY + data.slabH / 2;
    var i, k;
    for (i = 0; i < data.panes.length; i++) {
        var pane = data.panes[i];
        if (!pane.n) continue;
        var count = pane.n > 600 ? 2 : 1;
        for (k = 0; k < count; k++) {
            var y = data.slabY + Math.random() * data.slabH;
            this.addIceBit(pane.cx + (Math.random() - 0.5) * pane.bw * 0.6, y, (y - mid) / (data.slabH / 2),
                3 + Math.random() * 2.5, pane.tint, false);
        }
    }
    for (i = 0; i < 16; i++) {
        var x = data.w * Math.random(), y2 = data.slabY + Math.random() * data.slabH;
        this.addIceBit(x, y2, (y2 - mid) / (data.slabH / 2), 1.5 + Math.random() * 1.7, rgbHex(ICE_PALETTE[4 + Math.floor(Math.random() * 4)]), false);
    }
    for (i = 0; i < 10; i++) {
        this.addIceBit(data.w * Math.random(), data.slabY + Math.random() * data.slabH, 0, 1, rgbHex(ICE_PALETTE[6]), true);
    }
};

// x、y 是冰层图集里的坐标；out 是离条中线多远（-1 上沿 ~ 1 下沿），越靠外越往外飞。
Sprite_VariableGauge.prototype.addIceBit = function(x, y, out, size, tint, dust) {
    var bit = this.nextBit(true);
    var start = this.barPoint(this._iceData.x + x, this._iceData.y + y);
    bit.x = start.x;
    bit.y = start.y;
    bit.width = size * (dust ? 1 : 1 + Math.random() * 0.6);
    bit.height = size;
    bit.rotation = Math.random() * Math.PI * 2;
    bit.tint = tint;
    bit._vx = (Math.random() * 2 - 1) * (dust ? 0.6 : 1.2);
    bit._vy = dust ? -0.2 - Math.random() * 0.6 : out * 0.9 - 1 - Math.random() * 1.8;
    bit._gravity = dust ? 0.015 : 0.12;
    bit._spin = dust ? 0 : (Math.random() * 2 - 1) * 0.37;
    bit._life = bit._maxLife = dust ? 14 + Math.floor(Math.random() * 12) : 48 + Math.floor(Math.random() * 36);
    bit._ramp = null;
};

// 闪点从池子里取，臂长按 0~ICE_STAR_ARM 取整切对应的图。
Sprite_VariableGauge.prototype.iceStar = function(x, y, arm, style) {
    var n = Math.round(Math.min(arm, ICE_STAR_ARM));
    if (n < 1 || this._iceStarIndex >= ICE_STAR_MAX) return;
    var star = this._iceStars[this._iceStarIndex++];
    var cell = this._iceData.stars[style][n];
    star.setFrame(cell[0], cell[1], 2 * n + 1, 2 * n + 1);
    star.x = Math.floor(x) - n;
    star.y = Math.floor(y) - n;
    star.visible = true;
};

Sprite_VariableGauge.prototype.hideIceStars = function(from) {
    if (!this._iceStars) return;
    for (var i = from; i < ICE_STAR_MAX; i++) this._iceStars[i].visible = false;
};

Sprite_VariableGauge.prototype.update = function() {
    Sprite.prototype.update.call(this);
    if ($gameMap.bulletQJ(this._bullet.index) !== this._bullet) {
        delete SceneManager._scene._gaugeSprites[this._bullet.index];
        this.parent.removeChild(this);    // 同层下一条漏更新一帧，看不出来
        return;
    }
    this.updatePose();
    if (!this._fill) return;
    this.refresh();
    if (this._cfg.hitEffect) {
        this.updateHit();
        this.updateGhost();
        this.updateEffects();
    }
    this.updateStatus();
    this.redraw();
};

function gaugeLayer(scene, layer) {
    var owner = layer === 'top' ? scene : scene._spriteset;
    if (!owner._gaugeLayer) {
        owner._gaugeLayer = new Sprite();
        owner.addChild(owner._gaugeLayer);
    }
    return owner._gaugeLayer;
}

// 托管子弹每帧调用。精灵跟场景走，子弹跟存档走：
// 菜单返回、读档后场景是新的，这里按子弹补建，不重放登场动画。
QJ.MPMZ.tl.ex_gaugeTick = function() {
    var scene = SceneManager._scene;
    if (!(scene instanceof Scene_Map) || !scene._spriteset) return;
    var sprites = scene._gaugeSprites || (scene._gaugeSprites = {});
    if (sprites[this.index]) return;
    var sprite = new Sprite_VariableGauge(this);
    sprites[this.index] = sprite;
    gaugeLayer(scene, sprite._cfg.layer).addChild(sprite);
};

function findGauge(key) {
    var list = $gameMap.getGroupBulletListQJ(GAUGE_GROUP);
    for (var i = 0; i < list.length; i++) {
        var bullet = $gameMap.bulletQJ(list[i]);
        if (bullet && !bullet.dead && bullet.data.gauge.key === key) return bullet;
    }
    return null;
}

// options 是样式参数（见 GAUGE_DEFAULTS），shoot 是要并进子弹的字段（生命周期相关）。
// 同一个 key 已在显示时只更新位置。
QJ.MPMZ.tl.ex_variableGauge = function(options, shoot) {
    var shown = findGauge(options.key);
    if (shown) {
        shown.data.gauge.x = options.x;
        shown.data.gauge.y = options.y;
        return;
    }
    var extra = shoot || {};
    var introFrames = options.introFrames === undefined ? GAUGE_DEFAULTS.introFrames : options.introFrames;
    QJ.MPMZ.Shoot(Object.assign({
        img: '',
        position: [['S', 0], ['S', 0]],
        moveType: ['S', 0],
        opacity: '0|0~' + introFrames + '/1~99999999|1',
        existData: [],
        gauge: options
    }, extra, {
        moveF: [[0, 0, QJ.MPMZ.tl.ex_gaugeTick]].concat(extra.moveF || []),
        groupName: [GAUGE_GROUP].concat(extra.groupName || [])
    }));
};

QJ.MPMZ.tl.ex_hideGauge = function(key, frames) {
    var bullet = findGauge(key);
    if (bullet) bullet.setDead({ t: ['Time', 0], d: [0, frames === undefined ? 30 : frames] });
};

QJ.MPMZ.tl.ex_isGaugeShown = function(key) {
    return !!findGauge(key);
};

// 取变量条起点的屏幕坐标，没在显示时返回 null。
QJ.MPMZ.tl.ex_gaugePosition = function(key) {
    var bullet = findGauge(key);
    return bullet ? { x: bullet.data.gauge.x, y: bullet.data.gauge.y } : null;
};

// 在 BossSpecialNameDisplay 里调用。
// 同一只 BOSS 重复登场（阶段切换）时靠 key 去重，不叠第二条。
QJ.MPMZ.tl.ex_bossHpBar = function(eventId, bossIndex) {
    QJ.MPMZ.tl.ex_variableGauge({
        key: 'boss' + eventId,
        hostEvent: eventId,
        y: GAUGE_DEFAULTS.y + BOSS_BAR_STACK_GAP * ((bossIndex || 1) - 1)
    }, {
        groupName: ['boosBar'],
        existData: [
            {t: ['S', '!$gameMap.event(' + eventId + ')?._Immortality && $gameSelfSwitches.value([$gameMap.mapId(), ' + eventId + ", 'D'])", true], d: [0, 60]}
        ]
    });
};

})();
