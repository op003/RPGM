/*:
 * @target MZ
 * @plugindesc [v1.0] 独立玩家 HP / 状态 HUD，支持 Drill 状态说明与文本生命值。
 * @author NEWUSUIMO
 * @help
 * 放在 Drill_MiniPlateForState 后，关闭 MOG_ActorHud 后启用本插件。
 * 回退：关闭本插件，重新启用 MOG_ActorHud。旧插件文件无需修改。
 * 保留 $gameSystem._ahud_visible、旧 MZ / MV 显隐指令及存档显隐数据。
 * 使用 img/actorhud/Layout、HP_Meter 和 img/system/IconSet。
 * FontFile 可指定 fonts 内的字体文件；FontFace 为注册的字体名称。
 * 空血区域文字颜色按 (真实 HP + 护盾) / 最大 HP 判断，有血或有护盾的区域保持 NormalColor，数字独立缓动。
 * 默认位置由 HudX / HudY 控制，保持底部居中与移动端补偿。
 * PlayerHpHud.setPosition(x, y)：设置底图左上角的画面像素坐标，右/下为正。
 * PlayerHpHud.resetPosition()：清除运行时坐标，恢复默认定位。
 * PlayerHpHud.getPosition() / getDefaultPosition()：读取当前/默认坐标 {x, y}。
 * 尚无 HUD 或素材未就绪时读取默认坐标返回 null；预设运行时坐标仍有效。
 * 坐标跨场景沿用，不写入存档；新游戏和读档时恢复默认。
 * 血条、数字、状态图标及悬浮区域随位置立即同步。
 * 护盾：QJ.MPMZ.tl.AddShieldToPlayer(数值, 帧数, key) 给领队加盾，60帧=1秒；同 key 刷新而非叠加。
 * 时长也可写 { minutes: 10 } 按游戏内分钟计，与异常状态同一时钟(游戏时间不流动就不过期，跳时间会过期)。
 * 数据只存在领队 _qjShields 上随存档保存；playerShield 组 QJ 子弹只负责倒计时，无盾时自毁，
 * 换图被清掉后由 HUD 补建。帧数护盾在对话/事件执行或时间停止(TheWorld/118号开关/时停领域)时暂停。
 * QJ.MPMZ.tl.ex_playerShieldAbsorb(伤害)：最先到期的护盾先扣，返回剩余伤害，扣血点在 gainHp 前调用。
 * QJ.MPMZ.tl.ClearPlayerShield(key)：移除指定 key / 不传则全部；ex_playerShieldTotal() 读取总量。领队死亡时清空。
 * 护盾显示为生命条上从左端延伸的半调圆点纹：长度 = 护盾 / 最大HP，封顶为整条，不挤压生命条，颜色随 ShieldColor；
 * 圆点不进入数字区域，数字背后只有纯色；圆点波脉冲以固定速度从左端走到末端，走完隔 1 秒再发下一道；有盾时数字追加 ShieldFormat。
 * 装备护盾：被动状态的 <Custom Passive Condition> 写
 *   condition = QJ.MPMZ.tl.ex_passiveShield(user, 状态ID, { key: 'xx', minutes: 10, mhpRate: 0.1 });
 * 每 minutes 游戏分钟补满一次(最大HP × mhpRate × 绑定该状态的装备件数)，只在有 system 子弹的地图充能；
 * 冷却存在角色上，脱穿不重置；返回该护盾是否存在。<Custom Remove Effect> 写
 *   QJ.MPMZ.tl.ex_passiveShieldRemove(user, 状态ID, 'xx'); 全部脱下时清掉该护盾。
 * @command SetVisible
 * @text 显示/隐藏 HUD
 * @arg visible
 * @type boolean
 * @default true
 * @param FontFace
 * @text HP字体（空为系统字体）
 * @type string
 * @default Chiron GoRound Numbers
 * @param FontFile
 * @text 字体文件（可选，fonts目录）
 * @type string
 * @default ChironGoRoundTC-NumbersSymbols.ttf
 * @param FontSize
 * @text 字号
 * @type number
 * @default 14
 * @param TextX
 * @text 数字水平偏移（相对生命条中心）
 * @type number
 * @default 0
 * @param TextY
 * @text 数字垂直偏移（相对生命条中心）
 * @type number
 * @default 0
 * @param TextWidth
 * @text 数字区域宽度
 * @type number
 * @default 246
 * @param TextFormat
 * @text 格式：{hp} / {mhp}
 * @type string
 * @default {hp} / {mhp}
 * @param NormalColor
 * @text 有血区域文字颜色
 * @type string
 * @default #303030
 * @param EmptyColor
 * @text 空血区域正常文字颜色
 * @type string
 * @default #dadada
 * @param ShieldColor
 * @text 护盾条颜色
 * @type string
 * @default #8ecbff
 * @param ShieldFormat
 * @text 护盾数字格式：{shield}（有盾时空一格追加）
 * @type string
 * @default ({shield})
 * @param WarningColor
 * @text 警戒颜色
 * @type string
 * @default #ffd166
 * @param DangerColor
 * @text 危险颜色
 * @type string
 * @default #ff6060
 * @param WarningPercent
 * @text 警戒百分比
 * @type number
 * @default 50
 * @param DangerPercent
 * @text 危险百分比
 * @type number
 * @default 25
 * @param OutlineColor
 * @text 描边颜色（兼容旧参数，HP不使用）
 * @type string
 * @default rgba(0,0,0,0)
 * @param OutlineWidth
 * @text 描边宽度（兼容旧参数，HP不使用）
 * @type number
 * @default 0
 * @param HudX
 * @text HUD 水平偏移（相对画面中心）
 * @type number
 * @default 0
 * @param HudY
 * @text HUD 距离画面底部
 * @type number
 * @default 32
 * @param MeterRightInset
 * @text 生命条距底图右边缘
 * @type number
 * @default 20
 * @param MeterOffsetY
 * @text 生命条垂直居中偏移
 * @type number
 * @min -1000
 * @default 0
 * @param MobileScale
 * @text 移动端倍率
 * @type string
 * @default 1.6
 */
(() => {
    'use strict';
    const name = 'PlayerHpHud';
    const p = { ...PluginManager.parameters(name) };
    // The editor can write its cached v1 parameter set back to plugins.js.
    // Migrate only the identifiable original preset; retain independently customized values.
    if (p.TextX === '350' && p.TextFormat === '{hp}' && p.FontFace === 'MPLUS2ExtraBold') {
        const legacy = {
            FontFace: ['MPLUS2ExtraBold', 'Chiron GoRound Numbers'],
            FontFile: ['MPLUS2-ExtraBold.ttf', 'ChironGoRoundTC-NumbersSymbols.ttf'],
            FontSize: ['20', '14'], TextX: ['350', '0'], TextY: ['-3', '0'],
            TextWidth: ['110', '246'], TextFormat: ['{hp}', '{hp} / {mhp}'],
            NormalColor: ['#ffffff', '#303030'],
            OutlineColor: ['rgba(0,0,0,0.8)', 'rgba(255,255,255,0.65)'],
            OutlineWidth: ['3', '1'], HudX: ['32', '0'], HudY: ['50', '32']
        };
        for (const [key, [oldValue, newValue]] of Object.entries(legacy)) {
            if (p[key] === oldValue) p[key] = newValue;
        }
    }
    const num = (key, fallback) => p[key] !== undefined && p[key] !== '' && Number.isFinite(Number(p[key])) ? Number(p[key]) : fallback;
    // Inset 8 is the obsolete pre-left-shift preset that the editor may restore.
    const config = {
        meterRightInset: num('MeterRightInset', 20) === 8 ? 20 : num('MeterRightInset', 20), meterOffsetY: num('MeterOffsetY', 0),
        x: num('HudX', 0), y: num('HudY', 32), mobileScale: Math.max(0.1, num('MobileScale', 1.6)),
        font: p.FontFace || '', fontSize: Math.max(1, num('FontSize', 14)),
        textX: num('TextX', 0), textY: num('TextY', 0), textWidth: Math.max(1, num('TextWidth', 246)),
        format: p.TextFormat || '{hp} / {mhp}', normal: p.NormalColor || '#303030',
        empty: p.EmptyColor || '#dadada', warning: p.WarningColor || '#ffd166', danger: p.DangerColor || '#ff6060',
        shieldColor: p.ShieldColor || '#8ecbff', shieldFormat: p.ShieldFormat || '({shield})',
        warningRatio: num('WarningPercent', 50) / 100, dangerRatio: num('DangerPercent', 25) / 100,
        // HP text intentionally has no outline, including with cached editor parameters.
        outline: 'rgba(0,0,0,0)', outlineWidth: 0
    };
    // Scene_Boot waits for FontManager; the HUD needs no runtime font polling.
    if (p.FontFile && config.font) FontManager.load(config.font, p.FontFile);
    // Session-only placement: never attach coordinates or sprites to saved game objects.
    let runtimePosition = null;
    let activeHud = null;
    function syncPosition() {
        if (!activeHud) return;
        activeHud.updatePosition();
        activeHud._states.syncTooltip(activeHud.worldVisible && activeHud.opacity > 0);
    }
    const finite = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
    const approach = (value, target, speed) => {
        if (value === target) return target;
        const step = 1 + Math.abs(target - value) / speed;
        return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
    };
    // Pure layout calculation; shield ownership and combat rules remain outside the HUD.
    // The shield draws over the bar instead of sharing its length, so both scale against max HP alone.
    const proportions = (hp, maxHp, shield) => {
        hp = Math.min(finite(hp), finite(maxHp));
        const denominator = Math.max(1, finite(maxHp));
        return { hp: hp / denominator, shield: Math.min(1, finite(shield) / denominator), denominator };
    };
    window.PlayerHpHud = {
        setPosition(x, y) {
            if (!Number.isFinite(x) || !Number.isFinite(y)) {
                throw new TypeError('HUD coordinates must be finite numbers');
            }
            runtimePosition = { x, y };
            syncPosition();
        },
        resetPosition() {
            runtimePosition = null;
            syncPosition();
        },
        getPosition() {
            return runtimePosition ? { ...runtimePosition } : this.getDefaultPosition();
        },
        getDefaultPosition() {
            return activeHud ? activeHud.defaultPosition() : null;
        },
        proportions
    };

    // Shield entries {key, value, frames} live only on the leader, so they save with the actor.
    // The QJ ticker only counts down; it exists solely while a shield does.
    const tl = QJ.MPMZ.tl;
    const shieldsOf = actor => actor && Array.isArray(actor._qjShields) ? actor._qjShields : [];
    const shieldTotal = actor => shieldsOf(actor).reduce((sum, shield) => sum + shield.value, 0);
    const liveBullet = id => {
        const bullet = $gameMap._mapBulletsQJ?.[id];
        return bullet && !bullet.dead ? bullet : null;
    };
    // Same pauses as status effects: dialogue / events, The World, switch 118 or standing in a time-stop field.
    const shieldTimeStopped = () =>
        $gameMessage.isBusy() || $gameMap.isEventRunning() || $gameSystem._ZzyTWFTheWorlding ||
        $gameSwitches.value(118) ||
        ($gameMap.getGroupBulletListQJ('timeStopField').length > 0 &&
            QJ.MPMZ.rangeAtk([['P'], ['P']], ['B', 'timeStopField'], [], ['C', 10]).length > 0);

    // Same clock as GameTimeEvent status durations, in absolute game minutes.
    const gameMinuteNow = () => $gameSystem.day() * 1440 + $gameSystem.hour() * 60 + $gameSystem.minute();
    // About one game minute per 186 frames while ex_abyssTimeFlow runs; only used to order absorption.
    const framesPerGameMinute = 186;
    const remainingFrames = (shield, now) =>
        shield.until != null ? (shield.until - now) * framesPerGameMinute : shield.frames;

    // duration: frames (60 = 1 second), or { minutes } of game time, which runs and stops like status durations.
    // A shield with the same key is refreshed instead of stacked.
    tl.AddShieldToPlayer = function (value, duration, key) {
        const actor = $gameParty.leader();
        value = Math.floor(finite(value));
        const minutes = duration && typeof duration === 'object' ? Math.floor(finite(duration.minutes)) : 0;
        const frames = minutes > 0 ? 0 : Math.floor(finite(duration));
        if (!actor || actor.isDead() || value <= 0 || (minutes <= 0 && frames <= 0)) return;
        const shield = minutes > 0 ? { key: key ?? null, value, until: gameMinuteNow() + minutes }
            : { key: key ?? null, value, frames };
        if (!Array.isArray(actor._qjShields)) actor._qjShields = [];
        const index = key != null ? actor._qjShields.findIndex(old => old.key === key) : -1;
        if (index >= 0) actor._qjShields[index] = shield;
        else actor._qjShields.push(shield);
        // Outside the map scene the HUD arms the ticker once the map is back.
        if (SceneManager._scene instanceof Scene_Map) tl.ex_ensurePlayerShieldTicker();
    };

    tl.ClearPlayerShield = function (key) {
        const actor = $gameParty.leader();
        if (!actor || !Array.isArray(actor._qjShields)) return;
        actor._qjShields = key === undefined ? [] : actor._qjShields.filter(shield => shield.key !== key);
    };

    tl.ex_playerShieldTotal = function (actor = $gameParty.leader()) {
        return shieldTotal(actor);
    };

    // Returns the damage left for HP. The soonest-expiring shield is consumed first.
    tl.ex_playerShieldAbsorb = function (damage) {
        const actor = $gameParty.leader();
        const shields = shieldsOf(actor);
        let rest = finite(damage);
        if (rest <= 0 || shields.length === 0) return rest;
        const now = gameMinuteNow();
        shields.sort((a, b) => remainingFrames(a, now) - remainingFrames(b, now));
        for (const shield of shields) {
            const used = Math.min(shield.value, rest);
            shield.value -= used;
            rest -= used;
            if (rest <= 0) break;
        }
        actor._qjShields = shields.filter(shield => shield.value > 0);
        return rest;
    };

    // Returns the live ticker. Map transfers drop every bullet, so the HUD calls this again on the new map.
    tl.ex_ensurePlayerShieldTicker = function () {
        if (shieldsOf($gameParty.leader()).length === 0) return null;
        for (const id of $gameMap.getGroupBulletListQJ('playerShield')) {
            const bullet = liveBullet(id);
            if (bullet) return bullet;
        }
        return QJ.MPMZ.Shoot({
            img: 'null1', opacity: 0,
            groupName: ['playerShield'],
            position: [['S', 0], ['S', 0]],
            moveType: ['S', 0],
            existData: [],
            moveF: [[0, 0, tl.ex_playerShieldTick]]
        }) || null;
    };

    // Ticker moveF; lives on QJ.MPMZ.tl so the bullet's function path survives save / load.
    tl.ex_playerShieldTick = function () {
        const actor = $gameParty.leader();
        if (actor && actor.isDead()) tl.ClearPlayerShield();
        const shields = shieldsOf(actor);
        if (shields.length === 0) {
            this.setDead({ t: ['Time', 0] });
            return;
        }
        // Game-minute shields follow the game clock itself; frame shields count down unless time is stopped.
        const now = gameMinuteNow();
        const counting = shields.some(shield => shield.until == null) && !shieldTimeStopped();
        if (counting) {
            for (const shield of shields) if (shield.until == null) shield.frames--;
        }
        const alive = shield => shield.until != null ? now < shield.until : shield.frames > 0;
        if (!shields.every(alive)) actor._qjShields = shields.filter(alive);
    };

    // Equipment shield driven by a passive state's <Custom Passive Condition>; returns whether that shield is up.
    // YEP runs the condition once per equip granting stateId, so the cooldown (kept on the actor, which also
    // stops gear swaps from resetting it) lets only the first run of a cycle grant mhpRate x equip count.
    // Only maps with the 'system' bullet (combat maps, which refresh the party every 30 frames) recharge.
    tl.ex_passiveShield = function (user, stateId, { key, minutes, mhpRate }) {
        if (user !== $gameParty.leader()) return false;
        const cooldowns = user._qjShieldCooldowns || (user._qjShieldCooldowns = {});
        const now = gameMinuteNow();
        // A clock moved backwards would otherwise stall the cooldown.
        const due = !(cooldowns[key] > now && cooldowns[key] - now <= minutes);
        if (due && $gameMap.getGroupBulletListQJ('system').length > 0 && !user.isDead()) {
            cooldowns[key] = now + minutes;
            // One spare minute, so the shield never lapses before the next 30-frame refresh replaces it.
            tl.AddShieldToPlayer(user.mhp * mhpRate * user.passiveStateSourceCount(stateId), { minutes: minutes + 1 }, key);
        }
        return shieldsOf(user).some(shield => shield.key === key);
    };

    // For <Custom Remove Effect>: the state also drops while the shield is down and during YEP's nested
    // condition checks, so only an actual unequip (no source left) clears the shield.
    tl.ex_passiveShieldRemove = function (user, stateId, key) {
        if (user === $gameParty.leader() && user.passiveStateSourceCount(stateId) === 0) tl.ClearPlayerShield(key);
    };

    // HP_Meter's top half is a 336 x 14 fill (corner radius 4) inside a 4px soft shadow.
    const meterInset = 4;
    const fillWidth = 336;
    const fillHeight = 14;
    const sweepSpeed = 3;
    const sweepWidth = 14;
    const sweepGap = 60;
    const sweepRest = -1000;
    const textClearance = 6;
    const dotVertex = `
        attribute vec2 aVertexPosition;
        uniform mat3 projectionMatrix;
        uniform mat3 translationMatrix;
        varying vec2 vPixel;
        void main() {
            vPixel = aVertexPosition;
            gl_Position = vec4((projectionMatrix * translationMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
        }`;
    // Halftone in fill pixels: solid up to the last 84px, where holes open, dots merge, then shrink away.
    // The dots stay put on the bar and only change size, so a changing shield grows or shrinks them in place.
    const dotFragment = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        varying vec2 vPixel;
        uniform float uLength;
        uniform float uSweep;
        uniform float uTextLeft;
        uniform float uTextRight;
        uniform float uResolution;
        uniform float uAlpha;
        uniform vec3 uInk;
        const float tailWidth = 84.0;
        const float dotAngle = 6.2831853 / 12.0;
        const float sweepWidth = ${sweepWidth.toFixed(1)};
        const float sweepCoverage = 0.6;
        const float sweepStrength = 0.95;
        void main() {
            float x = vPixel.x, y = vPixel.y - 7.0;
            // Dots never reach the number: the tail narrows just before the end gets there, so nothing jumps, is a
            // solid edge while the end is behind it, and grows back only past its right side.
            float tail = min(min(uLength, tailWidth), max(max((uTextLeft - uLength) * 3.0, uLength - uTextRight), 0.5));
            float tailStart = uLength - tail;
            float through = clamp((x - tailStart) / tail, 0.0, 1.0);
            float position = 1.0 - 2.0 * through;
            float coverage = max(0.0, 0.5 + sign(position) * pow(abs(position), 0.6) * 0.5 + max(position, 0.0) * 0.3);
            // The pulse pulls coverage toward a middle value, so dots swell and solid ink opens small holes,
            // and it dies out before the tail's end.
            float swell = (x - uSweep) / sweepWidth;
            float tailEnd = through * through;
            tailEnd *= tailEnd;
            tailEnd *= tailEnd;
            coverage = mix(coverage, sweepCoverage, sweepStrength * exp(-swell * swell) * (1.0 - tailEnd));
            float dots = cos(x * dotAngle) * cos(y * dotAngle) * 0.5 + 0.5;
            // The second factor stops the antialiasing offset leaving half-strength dots at zero coverage.
            float alpha = clamp((dots + coverage - 1.0) * 12.0 / 3.14159265 * uResolution + 0.5, 0.0, 1.0)
                * clamp(coverage * 12.0, 0.0, 1.0);
            // Rounded like the fill, half a pixel larger so the fill's half-covered edge rows don't show white.
            vec2 corner = abs(vec2(x - 168.0, y)) - vec2(164.5, 3.5);
            alpha *= clamp(0.5 - (length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 4.0) * uResolution, 0.0, 1.0);
            gl_FragColor = vec4(uInk, 1.0) * alpha * uAlpha;
        }`;
    // The ink multiplies ShieldColor by itself to read on the white fill.
    const dotShader = (resolution, color) => {
        const ink = PIXI.utils.hex2rgb(PIXI.utils.string2hex(color)).map(value => value * value);
        return PIXI.Shader.from(dotVertex, dotFragment, {
            uLength: 0, uSweep: sweepRest, uTextLeft: 0, uTextRight: 0,
            uResolution: resolution, uAlpha: 1, uInk: new Float32Array(ink)
        });
    };
    // Drawn by a shader rather than baked because the tail follows the shield. The quad overhangs the fill by 1px,
    // so the shader's rounded edge decides the outline.
    const shieldDots = (resolution, color) => {
        const right = fillWidth + 1, bottom = fillHeight + 1;
        const geometry = new PIXI.Geometry()
            .addAttribute('aVertexPosition', new Float32Array([-1, -1, right, -1, right, bottom, -1, bottom]), 2)
            .addIndex([0, 1, 2, 0, 2, 3]);
        return new PIXI.Mesh(geometry, dotShader(resolution, color));
    };
    const createGameObjects = DataManager.createGameObjects;
    DataManager.createGameObjects = function() {
        runtimePosition = null;
        activeHud = null;
        return createGameObjects.apply(this, arguments);
    };
    const initializeSystem = Game_System.prototype.initialize;
    Game_System.prototype.initialize = function() {
        initializeSystem.call(this);
        this._actorHudData ||= { visible: true };
        this._ahud_opacity ??= 0;
        this._ahud_smartFade ??= false;
        this._ahud_autoFade ??= true;
    };
    function visibilityData() {
        if (Object.prototype.hasOwnProperty.call($gameSystem, '_ahud_visible')) {
            const visible = !!$gameSystem._ahud_visible;
            delete $gameSystem._ahud_visible;
            ($gameSystem._actorHudData ||= {}).visible = visible;
        }
        if (!$gameSystem._actorHudData) $gameSystem._actorHudData = { visible: true };
        if ($gameSystem._actorHudData.visible === undefined) $gameSystem._actorHudData.visible = true;
        return $gameSystem._actorHudData;
    }
    if (!Object.getOwnPropertyDescriptor(Game_System.prototype, '_ahud_visible')) {
        Object.defineProperty(Game_System.prototype, '_ahud_visible', {
            configurable: true,
            get() { return this._actorHudData ? !!this._actorHudData.visible : true; },
            set(value) { (this._actorHudData ||= {}).visible = !!value; }
        });
    }
    const setVisible = data => { visibilityData().visible = String(data.visible) === 'true'; };
    PluginManager.registerCommand(name, 'SetVisible', setVisible);
    PluginManager.registerCommand('MOG_ActorHud', 'ActorHudVisible', setVisible);
    const oldCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function(command, args) {
        if (oldCommand) oldCommand.call(this, command, args);
        if (command === 'show_actor_hud') visibilityData().visible = true;
        if (command === 'hide_actor_hud') visibilityData().visible = false;
    };

    class HpText extends Sprite {
        constructor(hudScale) {
            // Rasterize once at the HUD's final scale; cancel parent scaling on this sprite.
            const resolution = hudScale;
            const height = Math.max(32, config.fontSize + config.outlineWidth * 2 + 8);
            super(new Bitmap(Math.ceil(config.textWidth * resolution), Math.ceil(height * resolution)));
            this._resolution = resolution;
            this.scale.set(1 / resolution);
            this.x = config.textX - this.bitmap.width * this.scale.x / 2;
            this.y = config.textY;
            this._key = '';
            this._filledRight = 0;
            this._halfWidth = 0;
        }
        refresh(hp, maxHp, displayed, shield) {
            const font = config.font || $gameSystem.mainFontFace();
            const ratio = maxHp > 0 ? (hp + finite(shield)) / maxHp : 0;
            const color = ratio <= config.dangerRatio ? config.danger : ratio <= config.warningRatio ? config.warning : config.empty;
            const b = this.bitmap;
            const split = Math.max(0, Math.min(b.width, (this._filledRight - this.x) * this._resolution));
            let text = config.format.replace(/\{hp\}/g, String(Math.round(displayed))).replace(/\{mhp\}/g, String(maxHp));
            const shownShield = Math.round(shield);
            if (shownShield > 0) text += ' ' + config.shieldFormat.replace(/\{shield\}/g, String(shownShield));
            const key = JSON.stringify([text, color, font, split]);
            if (key === this._key) return;
            this._key = key;
            b.clear();
            b.fontFace = font;
            b.fontSize = config.fontSize * this._resolution;
            this._halfWidth = b.measureTextWidth(text) / 2 / this._resolution;
            if (split <= 0) {
                b.textColor = color;
            } else if (split >= b.width) {
                b.textColor = config.normal;
            } else {
                // Coincident stops give an exact spatial color split, even within a glyph.
                // Canvas fills the whole string once; no character measurement or extra sprite.
                const gradient = b.context.createLinearGradient(0, 0, b.width, 0);
                gradient.addColorStop(0, config.normal);
                gradient.addColorStop(split / b.width, config.normal);
                gradient.addColorStop(split / b.width, color);
                gradient.addColorStop(1, color);
                b.textColor = gradient;
            }
            b.outlineColor = config.outline;
            b.outlineWidth = config.outlineWidth;
            b.drawText(text, 0, 0, b.width, b.height, 'center');
        }
        destroy() {
            this.bitmap.destroy();
            super.destroy();
        }
    }

    const stateIconSize = 48;
    const stateRowGap = 8;

    class StateRow extends Sprite {
        constructor() {
            super();
            this.x = 0;
            this.y = -stateIconSize - stateRowGap;
            this._atlas = ImageManager.loadSystem('IconSet');
            this._icons = [];
            this._ids = [];
            this._ticks = 0;
            this._buffs = Array(8).fill(0);
        }
        refresh(actor) {
            if (!this._atlas.isReady()) return;
            const states = actor.states().filter(state => state && state.iconIndex > 0);
            this._ids = states.map(state => state.id);
            while (this._icons.length > states.length) {
                const icon = this._icons.pop();
                this.removeChild(icon);
                icon.bitmap.destroy();
                icon.destroy();
            }
            const refreshCounters = this._ticks++ % 60 === 0;
            states.forEach((state, index) => {
                let icon = this._icons[index];
                if (!icon) {
                    icon = new Sprite(new Bitmap(64, 64));
                    icon.scale.set(stateIconSize / 64);
                    icon.x = index * stateIconSize;
                    this._icons.push(icon);
                    this.addChild(icon);
                }
                if (refreshCounters || icon._stateId !== state.id) {
                    const minutes = $gameSystem.getTimeEventRemainingMinutes ? $gameSystem.getTimeEventRemainingMinutes('state' + state.id) : 0;
                    icon._counter = minutes > 0 && minutes < 4 ? minutes : '';
                    icon._stateId = state.id;
                }
                const counter = icon._counter;
                const font = config.font || $gameSystem.mainFontFace();
                const key = JSON.stringify([state.id, state.iconIndex, counter, font]);
                if (icon._key === key) return;
                icon._key = key;
                const b = icon.bitmap;
                b.clear();
                ShiroinIconAtlas.draw(b, state.iconIndex, 0, 0, 64);
                if (counter !== '') {
                    b.fontFace = font;
                    b.fontSize = 30;
                    b.textColor = '#b7b7b7';
                    b.outlineWidth = 4;
                    b.drawText(String(counter), 16, 16, 32, 32, 'center');
                }
            });
        }
        syncTooltip(shown) {
            const tank = $gameTemp._drill_MPFS_beanTank;
            if (typeof Drill_MPFS_Bean === 'undefined' || !tank) return;
            if (!this._bean) this._bean = new Drill_MPFS_Bean();
            if (!tank.includes(this._bean)) tank.push(this._bean);
            const bean = this._bean;
            bean.drill_bean_setVisible(shown && this._ids.length > 0);
            // Force current transforms: hit areas include mobile scale and parent offsets.
            const origin = this.toGlobal(new PIXI.Point(0, 0));
            const corner = this.toGlobal(new PIXI.Point(stateIconSize, stateIconSize));
            const width = Math.abs(corner.x - origin.x);
            bean.drill_bean_setPosition(origin.x, origin.y);
            bean.drill_bean_resetFrame(0, 0, width * this._ids.length, Math.abs(corner.y - origin.y));
            bean.drill_bean_setIconWidth(width);
            bean.drill_bean_setStateAndBuff(this._ids, this._buffs);
            bean.drill_bean_setLayer('图片层');
        }
        destroy() {
            const tank = $gameTemp._drill_MPFS_beanTank;
            if (this._bean) {
                this._bean.drill_bean_setVisible(false);
                const index = tank ? tank.indexOf(this._bean) : -1;
                if (index >= 0) tank.splice(index, 1);
            }
            this._icons.forEach(icon => icon.bitmap.destroy());
            super.destroy();
        }
    }

    class PlayerHud extends Sprite {
        constructor() {
            super();
            const mobile = Utils.isMobileDevice();
            this.scale.set(mobile ? config.mobileScale : 1);
            this.x = 0;
            this.y = 0;
            this.opacity = finite($gameSystem._ahud_opacity);
            this.z = 101;
            this._hud_size = [-1, -1, -1, -1];
            this._layout = new Sprite(ImageManager.loadBitmap('img/actorhud/', 'Layout'));
            this.addChild(this._layout);
            this._meter = ImageManager.loadBitmap('img/actorhud/', 'HP_Meter');
            this._trail = new Sprite(this._meter);
            this._health = new Sprite(this._meter);
            this._shieldPlate = null; // Halftone shield over the HP fill, created on the first shield.
            this._plateCache = null; // Copy of it shown between pulses.
            this._plateCacheKey = '';
            this._plateLength = 0;
            this._plateSweep = 0;
            for (const sprite of [this._trail, this._health]) {
                sprite.x = 0;
                sprite.y = 0;
                sprite.visible = false;
                this.addChild(sprite);
            }
            this._text = new HpText(this.scale.x);
            this._states = new StateRow();
            this.addChild(this._text);
            this.addChild(this._states);
        }
        defaultPosition() {
            if (!this._layout.bitmap.isReady()) return null;
            // Keep the existing responsive default and the user's mobile Y compensation.
            const scaledYOffset = 20 * Math.max(0, this.scale.y - 1);
            return {
                x: (Graphics.width - this._layout.bitmap.width * this.scale.x) / 2 + config.x,
                y: Graphics.height - config.y - this._layout.bitmap.height * this.scale.y + scaledYOffset
            };
        }
        updatePosition() {
            const position = runtimePosition || this.defaultPosition();
            if (!position) return;
            this.x = position.x;
            this.y = position.y;
            if (this._layout.bitmap.isReady()) {
                this._hud_size = [this.x, this.y, this.x + this._layout.bitmap.width * this.scale.x,
                    this.y + this._layout.bitmap.height * this.scale.y];
            }
        }
        update() {
            super.update();
            this.updatePosition();
            visibilityData();
            const actor = $gameParty.members()[0];
            if (!actor) {
                this.visible = false;
                this._actor = null;
                this._battler = null;
                this._states.syncTooltip(false);
                return;
            }
            const hp = finite(actor.hp), maxHp = finite(actor.mhp), shield = shieldTotal(actor);
            // Map transfers drop all bullets (and a failed load restore clears them); re-arm while shielded.
            if (shield > 0 && !(this._shieldTicker && liveBullet(this._shieldTicker.index) === this._shieldTicker)) {
                this._shieldTicker = tl.ex_ensurePlayerShieldTicker();
            }
            if (this._actor !== actor) {
                this._actor = actor;
                this._displayHp = hp;
                this._trailHp = hp;
                this._displayShield = shield;
            }
            this._battler = actor; // Legacy imouto hover helper compatibility.
            this.visible = true;
            this.opacity += visibilityData().visible ? 10 : -15;
            $gameSystem._ahud_opacity = this.opacity;
            this._displayHp = approach(this._displayHp, hp, 30);
            this._trailHp = approach(this._trailHp, hp, 160);
            this._displayShield = approach(this._displayShield, shield, 20);
            this.refreshMeter(hp, maxHp);
            this._text.refresh(hp, maxHp, this._displayHp, this._displayShield);
            this._states.refresh(actor);
            this._states.syncTooltip(this.worldVisible && this.opacity > 0);
        }
        refreshMeter(hp, maxHp) {
            if (!this._meter.isReady() || !this._layout.bitmap.isReady()) return;
            const width = this._meter.width, height = this._meter.height / 2;
            const layoutWidth = this._layout.bitmap.width, layoutHeight = this._layout.bitmap.height;
            const meterX = layoutWidth - config.meterRightInset - width;
            const meterY = (layoutHeight - height) / 2 + config.meterOffsetY;
            this._trail.x = this._health.x = meterX;
            this._trail.y = this._health.y = meterY;
            this._text.x = meterX + width / 2 - this._text.bitmap.width * this._text.scale.x / 2 + config.textX;
            this._text.y = meterY + height / 2 - this._text.bitmap.height * this._text.scale.y / 2 + config.textY;
            this._states.x = meterX;
            this._states.y = -stateIconSize - stateRowGap;
            const parts = proportions(hp, maxHp, this._displayShield);
            this._trail.visible = this._health.visible = true;
            this._trail.setFrame(0, height, width * Math.min(1, this._trailHp / parts.denominator), height);
            const hpRight = Math.round(width * parts.hp);
            this._health.setFrame(0, 0, hpRight, height);
            const plateLength = fillWidth * parts.shield;
            if (plateLength > 0 && !this._shieldPlate) this.createPlate(meterX + meterInset, meterY + meterInset);
            if (this._shieldPlate) this.refreshPlate(plateLength);
            // Both bright bars take the dark number: the HP fill, and the shield, whose tail stays clear of the number.
            this._text._filledRight = meterX + Math.max(hpRight, meterInset + plateLength);
        }
        createPlate(x, y) {
            const scale = this.scale.x;
            this._shieldPlate = shieldDots(scale, config.shieldColor);
            this._shieldPlate.position.set(x, y);
            // The mesh's 1px overhang on both sides, plus a pixel for the snap to whole screen pixels.
            const width = Math.ceil((fillWidth + 3) * scale), height = Math.ceil((fillHeight + 3) * scale);
            this._plateCache = new PIXI.Sprite(PIXI.RenderTexture.create({ width, height }));
            this._plateCache.scale.set(1 / scale);
            this._plateCache.visible = false;
            const index = this.getChildIndex(this._health) + 1;
            this.addChildAt(this._plateCache, index);
            this.addChildAt(this._shieldPlate, index);
        }
        refreshPlate(length) {
            const plate = this._shieldPlate, uniforms = plate.shader.uniforms;
            // One pulse at a time at a fixed speed, the first as the shield appears: a longer shield takes longer
            // to cross, and only after that does the gap to the next pulse start.
            const travel = (length + sweepWidth * 2) / sweepSpeed;
            this._plateSweep = length > 0 && this._plateSweep < travel + sweepGap ? this._plateSweep + 1 : 0;
            const crest = this._plateSweep * sweepSpeed - sweepWidth;
            const textCenter = fillWidth / 2 + config.textX;
            uniforms.uLength = length;
            uniforms.uTextLeft = textCenter - this._text._halfWidth - textClearance;
            uniforms.uTextRight = textCenter + this._text._halfWidth + textClearance;
            // The mesh splits the HUD's sprite batch in three, so a cached copy stands in once nothing is moving.
            const resting = length > 0 && length === this._plateLength && crest > length + sweepWidth * 3
                && this.worldAlpha > 0;
            this._plateLength = length;
            if (resting) this.bakePlate();
            this._plateCache.visible = resting;
            plate.visible = length > 0 && !resting;
            uniforms.uSweep = crest;
            uniforms.uAlpha = this.worldAlpha;
        }
        bakePlate() {
            const plate = this._shieldPlate, cache = this._plateCache, uniforms = plate.shader.uniforms;
            plate.visible = true;
            plate.updateTransform(); // Hidden children miss the scene's transform pass.
            const { tx, ty } = plate.worldTransform, hud = this.worldTransform, scale = hud.a;
            const key = [uniforms.uLength, uniforms.uTextLeft, uniforms.uTextRight, tx, ty].join();
            if (key === this._plateCacheKey) return;
            this._plateCacheKey = key;
            // Snapped to whole screen pixels, so the copy lands on the very pixels the mesh would, wherever the HUD is.
            const left = Math.floor(tx - scale), top = Math.floor(ty - scale);
            uniforms.uSweep = sweepRest;
            uniforms.uAlpha = 1;
            Graphics.app.renderer.render(plate, {
                renderTexture: cache.texture, clear: true, skipUpdateTransform: true,
                transform: new PIXI.Matrix(1, 0, 0, 1, -left, -top)
            });
            cache.position.set((left - hud.tx) / scale, (top - hud.ty) / scale);
        }
        destroy() {
            if (activeHud === this) activeHud = null;
            if (this._plateCache) this._plateCache.destroy({ texture: true, baseTexture: true });
            super.destroy();
        }
    }
    const createSpriteset = Scene_Map.prototype.createSpriteset;
    Scene_Map.prototype.createSpriteset = function() {
        createSpriteset.call(this);
        // If both plugins are accidentally enabled, keep the original as the sole HUD.
        if (window.Imported && Imported.MOG_ActorHud) return;
        if (!this._hudField) {
            this._hudField = new Sprite();
            this._hudField.z = 10;
            this.addChild(this._hudField);
        }
        this._playerHpHud = new PlayerHud();
        this._actorHud = this._playerHpHud; // Existing project scripts read this scene property.
        this._hudField.addChild(this._playerHpHud);
        activeHud = this._playerHpHud;
        activeHud.updatePosition();
        this._hudField.children.sort((a, b) => (a.z || 0) - (b.z || 0));
        // Compile while the map loads, not on the frame the first shield lands.
        Graphics.app.renderer.shader.bind(dotShader(1, config.shieldColor), true);
    };
    const snap = Scene_Map.prototype.snapForBattleBackground;
    Scene_Map.prototype.snapForBattleBackground = function() {
        const hud = this._playerHpHud;
        const visible = hud && hud.visible;
        if (hud) hud.visible = false;
        try { return snap.call(this); }
        finally { if (hud) hud.visible = visible; }
    };
})();
