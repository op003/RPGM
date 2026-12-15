//=============================================================================
// Shiroin_GpuLighting.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc [v0.2] Community_Lighting_MZ 光罩改由 GPU 绘制（尖峰衰减、光可提亮、彩色暗部、平滑火焰闪烁）
 * @author Shiroin
 * @base Community_Lighting_MZ
 * @orderAfter Community_Lighting_MZ
 * @orderAfter Community_Lighting_MZ_HalfResPatch
 * @orderAfter Community_Lighting_MZ_EffectOnEvent
 *
 * @param resolution
 * @text 光罩分辨率
 * @type number
 * @decimals 2
 * @min 0.25
 * @max 1
 * @desc 光罩渲染纹理相对屏幕的比例。光是平滑渐变，0.5 放大后也看不出颗粒。
 * @default 0.5
 *
 * @param falloff
 * @text 衰减指数
 * @type number
 * @decimals 2
 * @min 0.5
 * @max 4
 * @desc 衰减 = (1 - 距离/半径)^这个值。2 = 光心尖、尾巴长；1 = 接近原版的线性衰减。
 * @default 2
 *
 * @param gain
 * @text 光照增益
 * @type number
 * @decimals 2
 * @min 0.5
 * @max 2
 * @desc 光心的亮度倍数。大于 1 时光心会比原图更亮（最多 2 倍），颜色向白色过曝。
 * @default 1.6
 *
 * @param radiusScale
 * @text 范围倍率
 * @type number
 * @decimals 2
 * @min 0.5
 * @max 3
 * @desc 灯光半径乘以这个值。尖峰衰减比原版收得快，放大一点让照亮范围和原版差不多。
 * @default 1.25
 *
 * @param height
 * @text 灯光高度
 * @type number
 * @min 0
 * @max 400
 * @desc 灯悬在地面上方多高（像素）。光斜着照到远处的地面会变弱，光就集中在灯下面。越低越集中；0 = 不考虑高度。
 * @default 56
 *
 * @param shine
 * @text 灯下光斑
 * @type number
 * @decimals 2
 * @min 0
 * @max 2
 * @desc 灯正下方的一小块亮斑（加法叠在画面上，暗色地面也会被照亮）。0 = 关闭。
 * @default 0.35
 *
 * @param playerInner
 * @text 玩家清晰视野
 * @type number
 * @min 0
 * @max 2000
 * @desc 玩家周围完全看得清的半径（游戏像素，48 = 一格）。
 * 玩家光是夜视范围不是灯：不聚光、不提亮、不加灯下光斑。
 * @default 48
 *
 * @param playerOuter
 * @text 玩家视野极限
 * @type number
 * @min 1
 * @max 4000
 * @desc 完全看不见的距离（游戏像素）。清晰视野到这里之间是一段很长的过渡。
 * CL 的玩家半径存在存档里，两个半径都按「当前 CL 半径 / 插件参数半径」等比缩放，CL 动态改视野时跟着变。
 * @default 240
 *
 * @param playerTail
 * @text 过渡区亮度
 * @type number
 * @decimals 2
 * @min 0
 * @max 1
 * @desc 出了清晰视野后先快速降到这个亮度，再缓慢线性降到 0。越高，远处越容易「眯着眼看清」。
 * @default 0.45
 *
 * @param playerDrop
 * @text 清晰视野边缘的落差速度
 * @type number
 * @decimals 1
 * @min 1
 * @max 20
 * @desc 从全亮降到过渡区亮度有多快。越大，清晰视野的边界越明显。
 * @default 8
 *
 * @param playerGain
 * @text 玩家光亮度
 * @type number
 * @decimals 2
 * @min 0
 * @max 2
 * @desc 1 = 清晰视野内与原图同亮。
 * @default 1
 *
 * @param fireLight
 * @text 火元素发光
 * @type boolean
 * @desc 在 QJ 弹幕 fire 分组里的火（火雾、火箭、火球、燃烧光环、吐息火焰……）照亮黑幕。
 * @default true
 *
 * @param fireRadius
 * @text 火光半径
 * @type number
 * @min 8
 * @max 2000
 * @desc 一团火照亮的半径（游戏像素，48 = 一格）。不乘「范围倍率」。
 * @default 160
 *
 * @param fireColor
 * @text 火光颜色
 * @type string
 * @default #ff9a4a
 *
 * @param fireGain
 * @text 火光亮度
 * @type number
 * @decimals 2
 * @min 0
 * @max 3
 * @desc 一团火的亮度倍数（再乘「光照增益」）。挤在一起的火合并后按颗数的平方根变亮，最多 2 倍。
 * @default 1
 *
 * @param fireMerge
 * @text 火光合并格子
 * @type number
 * @min 8
 * @max 480
 * @desc 地图上这么大一格里的火合成一盏灯（游戏像素）。喷吐类一次几十颗火，不合并会多画几十盏灯。
 * @default 48
 *
 * @param fireMax
 * @text 同屏火光上限
 * @type number
 * @min 0
 * @max 200
 * @desc 合并后最多画多少盏火光，超出时只画最亮的。
 * @default 40
 *
 * @param glowTable
 * @text 分组发光表
 * @type struct<FireGlow>[]
 * @desc 按 QJ 子弹分组单独设定发光（陨石、炸弹……）。表里的分组不必在 fire 组里；
 * 一颗子弹符合多行时取靠前的一行；半径填 0 = 这个分组不发光。
 * @default ["{\"group\":\"meteorStrikeBoom\",\"radius\":\"320\",\"gain\":\"2.50\",\"color\":\"#ffb060\",\"delay\":\"0\",\"fade\":\"60\",\"scaleWithBullet\":\"true\"}","{\"group\":\"meteorStrikeBullet\",\"radius\":\"240\",\"gain\":\"1.50\",\"color\":\"\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"true\"}","{\"group\":\"meteorBurn\",\"radius\":\"100\",\"gain\":\"0.80\",\"color\":\"\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"true\"}","{\"group\":\"fireballBurst\",\"radius\":\"200\",\"gain\":\"2.20\",\"color\":\"#ffb060\",\"delay\":\"0\",\"fade\":\"40\",\"scaleWithBullet\":\"false\"}","{\"group\":\"ExplosionMagicBurst\",\"radius\":\"320\",\"gain\":\"2.50\",\"color\":\"#ff9a50\",\"delay\":\"0\",\"fade\":\"70\",\"scaleWithBullet\":\"false\"}","{\"group\":\"ExplosionMagic\",\"radius\":\"120\",\"gain\":\"0.80\",\"color\":\"\",\"delay\":\"20\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"bigExplosion\",\"radius\":\"400\",\"gain\":\"2.50\",\"color\":\"#ffb060\",\"delay\":\"0\",\"fade\":\"120\",\"scaleWithBullet\":\"false\"}","{\"group\":\"JackBomb\",\"radius\":\"300\",\"gain\":\"2.50\",\"color\":\"#ffb060\",\"delay\":\"4\",\"fade\":\"50\",\"scaleWithBullet\":\"true\"}","{\"group\":\"Bomb\",\"radius\":\"300\",\"gain\":\"2.50\",\"color\":\"#ffb060\",\"delay\":\"4\",\"fade\":\"50\",\"scaleWithBullet\":\"true\"}","{\"group\":\"chiliFlameThrow\",\"radius\":\"140\",\"gain\":\"1.40\",\"color\":\"\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"firePillarInverted\",\"radius\":\"110\",\"gain\":\"1.20\",\"color\":\"#8ae8ff\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"firePillar\",\"radius\":\"110\",\"gain\":\"1.20\",\"color\":\"#ff8a4a\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"lavaGeyser\",\"radius\":\"200\",\"gain\":\"1.20\",\"color\":\"#ff7a30\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"fireBirdBlessing\",\"radius\":\"220\",\"gain\":\"1.50\",\"color\":\"#ffc070\",\"delay\":\"0\",\"fade\":\"138\",\"scaleWithBullet\":\"false\"}","{\"group\":\"ghostFlame\",\"radius\":\"160\",\"gain\":\"1.00\",\"color\":\"#c860f0\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"darkDevourer\",\"radius\":\"180\",\"gain\":\"0.90\",\"color\":\"#9d5cec\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"darkDevourerBurst\",\"radius\":\"260\",\"gain\":\"2.00\",\"color\":\"#b07cff\",\"delay\":\"0\",\"fade\":\"36\",\"scaleWithBullet\":\"false\"}","{\"group\":\"MistilteinnBodyLight\",\"radius\":\"140\",\"gain\":\"1.00\",\"color\":\"#ff4043\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"MistilteinnWaveLight\",\"radius\":\"180\",\"gain\":\"1.30\",\"color\":\"#ff4043\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"MistilteinnBeamLight\",\"radius\":\"110\",\"gain\":\"1.10\",\"color\":\"#ff4043\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"crimsonBurst\",\"radius\":\"280\",\"gain\":\"2.00\",\"color\":\"#ff3c34\",\"delay\":\"0\",\"fade\":\"96\",\"scaleWithBullet\":\"false\"}","{\"group\":\"bonfire\",\"radius\":\"0\",\"gain\":\"1.00\",\"color\":\"\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"torch\",\"radius\":\"0\",\"gain\":\"1.00\",\"color\":\"\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\"}","{\"group\":\"powerUp\",\"radius\":\"560\",\"gain\":\"1.00\",\"color\":\"#fcff00\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"true\"}","{\"group\":\"playerBurning\",\"radius\":\"180\",\"gain\":\"0.30\",\"color\":\"\",\"delay\":\"0\",\"fade\":\"0\",\"scaleWithBullet\":\"false\",\"flat\":\"true\"}"]
 *
 * @param ambient
 * @text 暗部颜色
 * @type string
 * @desc 没有光照到的地方的颜色。纯黑 #000000 = 原版；偏蓝的深色让暗部有层次。CL 的色调/昼夜更亮时以 CL 为准。
 * @default #0d0d16
 *
 * @param core
 * @text 白色光心强度
 * @type number
 * @decimals 2
 * @min 0
 * @max 1
 * @desc 灯光备注里 B 参数（亮度）产生的白色光心，乘以这个系数。让橙色火把的光心偏黄白。
 * @default 1
 *
 * @param flicker
 * @text 火焰闪烁强度
 * @type number
 * @decimals 2
 * @min 0
 * @max 3
 * @desc Fire 灯的闪烁幅度倍数。原版是随机跳动，这里改成连续的噪声起伏。
 * @default 1
 *
 * @param flickerSpeed
 * @text 火焰闪烁速度
 * @type number
 * @decimals 2
 * @min 0.1
 * @max 4
 * @default 1
 *
 * @param bands
 * @text 色阶数
 * @type number
 * @min 0
 * @max 16
 * @desc 0 = 平滑渐变；大于 0 时把光分成这么多圈色阶（像素风的阶梯光）。
 * @default 0
 *
 * @param dither
 * @text 抖动去色带
 * @type boolean
 * @desc 给光加一点点噪声，消除 8 位纹理里渐变的色带。
 * @default true
 *
 * @help
 * =============================================================================
 * 做什么
 * =============================================================================
 * Community_Lighting_MZ（下称 CL）原本每帧用 canvas 2D 画径向渐变，再把整张画布
 * 上传成纹理盖到地图上。本插件保留 CL 的全部逻辑（事件备注 Light/Fire、玩家光、
 * 色调、effectOnEvent 临时光效、addLightMaskDrawer 自定义光形），只把「画」这一步
 * 换成 GPU：
 *
 *   1. CL 的光罩位图被换成一个「记录器」：CL 照常每帧算出每盏灯的位置、半径、颜色，
 *      调用 radialgradientFillRect / FillRect，但不再画进画布，只记下参数。
 *   2. 每盏灯在 GPU 上画成一个带衰减着色器的四边形，加法叠进一张渲染纹理。
 *      光照模型：暗部颜色 + Σ 灯色 × 增益 × (1 - 距离/半径)^衰减指数 × 入射角系数。
 *      入射角系数 = 0.2 + 0.8 × 高度/√(距离² + 高度²)：灯悬在地面上方，
 *      离灯越远光越斜、越弱，光就聚成灯下的一摊。
 *   3. 渲染纹理用 2 倍调制盖到地图上（与 CL 原版相同的位置和层级）：
 *      结果 = 画面 × 光照，光照最高 2，所以光心可以比原图更亮。
 *      纹理里存的是光照的一半，8 位精度靠抖动去色带。
 *   4. 灯下光斑：每盏灯在正下方再加法叠一小块亮斑（按入射角算的高光，
 *      只在约 2.6 倍灯光高度内可见，所以四边形很小）。
 *
 * 火元素发光：QJ 弹幕的 fire 分组就是「还在烧的火」名单（点燃时入组，熄灭、被冰抵消、
 * 失效时退组）。本插件画光罩时顺带读这份名单，每团火当一盏暖色灯；火元素那边不用改，
 * 以后新做的火只要进 fire 组就会发光。地图没有黑幕时 CL 不铺光罩，这一步也不执行。
 * 挤在一起的火按「火光合并格子」合成一盏灯，火灭时淡出。
 * 「分组发光表」按分组名单独设定半径、亮度、颜色、闪光，适合陨石、炸弹这类规模不同的火；
 * 表里的分组不在 fire 组里也会发光（不会因此获得火元素的反应）。篝火、火把已经有 CL 灯，
 * 表里填了半径 0 跳过。勾「平铺光型」的行不聚光、没有光心光斑（玩家炎上用），也不和普通火合并成一盏。
 *
 * 事件自发光：鬼火这类本身会发光的怪，在事件初始化里调用一次 setEventGlow（见下方脚本），
 * 之后光跟着事件走；亮度乘事件的不透明度，死亡淡出时光一起变暗，事件被彻底删除或换地图后自动失效。
 * 不用 CL 的 Light/Fire 备注：那会让 CL 把怪物算作「本图有灯」，没有黑幕的地图也会铺上黑幕；
 * 而且备注颜色是固定的，精英换色后光改不了色。参数同时记在事件身上（_gpuGlow）：带存档标记的 QJ 生成事件
 * （如自然生成的封印之柱）离开地图再回来时初始化页不会再跑，换图后会按这份记录自动接回发光。
 * 会出现在明亮地图的怪，用 isMapDark() 先查有没有黑幕再登记。
 * 和火元素发光一样，地图没有黑幕时不执行；F10 切回原版 CL 时也不显示。
 *
 * Community_Lighting_MZ_HalfResPatch 可以保持开启：本插件生效时会绕过它；
 * 切回原版画法对比时，原版仍是 1/3 分辨率、隔帧重绘，和以前看到的一致。
 *
 * 测试模式下按 F10 在「GPU 新版 / 原版 CL」之间切换，左上角会提示当前模式。
 * （F6/F7 已被 QJ 弹幕插件占用。正式版里这个快捷键不生效。）
 *
 * =============================================================================
 * 脚本
 * =============================================================================
 *   ShiroinGpuLighting.setEnabled(false)   // 运行时切回 CL 原版画布（对比用）
 *   ShiroinGpuLighting.config.gain = 1.4    // 运行时调参数，下一帧生效
 *   ShiroinGpuLighting.config.ambient = '#101828'
 *
 *   // 事件自发光（事件脚本里 this._eventId 就是本事件）。再次调用 = 改参数，传 null = 关掉。
 *   ShiroinGpuLighting.setEventGlow(this._eventId, {
 *       radius: 140,        // 半径（游戏像素，48 = 一格），不乘「范围倍率」
 *       color: '#c860f0',   // 光色
 *       gain: 1,            // 亮度（再乘「光照增益」），1 = 和一团普通火元素一样亮
 *       flicker: true,      // 火焰式闪烁（默认 true）
 *       core: 0.2,          // 白色光心，0 = 没有（默认 0.2）
 *       offsetX: 0,         // 光心相对「角色图中心」（脚底往上半格）的偏移，像素
 *       offsetY: -12,
 *       hideStates: ['占位符'], // 可选：Drill 动画序列处于这些状态元（且没在播动作元）时不亮
 *       fadeIn: 40,         // 可选：登记后第一次显形时，这么多帧内渐亮（透明度一下跳到 255 的事件用，免得光突然冒出来）
 *       beam: { angle: 180, spread: 20, back: 30, lamp: 14, soft: 0.4, rise: 90, riseFrom: 0.3, riseStart: 0 },
 *                           // 可选：光束（车灯、手电筒），只照向一个方向。angle 画面方向（0 右、90 下、180 左、270 上），
 *                           // spread 半张角（度），back 锥顶在灯口后方多远（像素，越大灯口越宽），lamp 灯头本身的小圆光半径（像素），
 *                           // soft 边缘软化比例（0~1，默认 0.4），rise 从灯口起多远才亮到最亮（像素，0 = 灯口最亮），
 *                           // riseFrom 灯口处的亮度比例（默认 0.3），riseStart 沿光束多远才开始渐强（像素，默认 0；
 *                           // 光源放在车身中心时设成车头的距离，车身就不会被自己的灯照白）。radius 此时是光束长度
 *       // 以下三项可选，只对这盏光生效，不写 = 用插件参数：
 *       falloff: 1,         // 衰减指数，越小光越平、照得越远（1 = 线性）
 *       height: 0,          // 灯光高度，0 = 不聚光（整片均匀，适合自己发光的物体）
 *       shine: 0,           // 灯下光斑，0 = 没有（光心不会被额外提亮）
 *   });
 *
 *   // 子弹自发光：挂在单颗 QJ 子弹上（QJ.MPMZ.Shoot 的返回值），选项同上（含 beam），offsetX/offsetY 相对子弹坐标。
 *   // 亮度跟子弹的不透明度走，子弹死亡后自动失效；不进存档。
 *   // 子弹光可多一个 forward（像素）：沿子弹当前飞行方向前移、乘子弹缩放（如剑气的光心放在前方的月牙上）。
 *   // scaleWithBullet: true：半径和 offsetX/offsetY 都按子弹缩放 1 时的像素写，跟着子弹的缩放变（如随蓄力变大的法阵）。
 *   const bullet = QJ.MPMZ.Shoot({ ... });
 *   ShiroinGpuLighting.setBulletGlow(bullet, { radius: 320, color: '#fff2c8', beam: { angle: 180, spread: 22 } });
 *   ShiroinGpuLighting.fadeBulletGlow(bullet, 30);   // 子弹光 30 帧内淡出（淡完自动取消登记）
 *
 *   // 一个事件/子弹挂多盏光：传数组，第一盏是主光，后面的是附加光（各自的形状、颜色、亮度、偏移）；
 *   // 透明度、fadeIn、hideStates、fadeEventGlow 淡出都跟主光走，一起亮一起灭：
 *   ShiroinGpuLighting.setEventGlow(this._eventId, [{ radius: 480, beam: { ... } }, { radius: 170, gain: 0.2 }]);
 *
 *   // 当前地图有没有黑幕（CL 会不会铺光罩：本图有 Light/Fire 灯事件、灯光没被关掉）。
 *   // 会出现在明亮地图的怪先查一下再登记发光：
 *   if (ShiroinGpuLighting.isMapDark()) ShiroinGpuLighting.setEventGlow(this._eventId, { ... });
 *
 *   // 外部火源：不是 QJ 子弹、自己画火苗的火（如 Shiroin_TallGrass 的草丛着火）登记一个函数，
 *   // 画光罩时被调用，把这一帧在烧的火报上来；和 fire 组的火一样按格子合并、闪烁、淡出，地图没有黑幕时不调用。
 *   ShiroinGpuLighting.addFireSource((add) => { add(地图x, 地图y, 半径, 亮度, '#ff9a4a'); });   // 后三项可省略
 *   ShiroinGpuLighting.removeFireSource(fn);
 *
 *   // 发光淡出（清理、死亡时别让光突然消失）：60 帧内降到 0。对 setEventGlow 的自发光和
 *   // 事件备注里的 CL 灯（Light/Fire）都有效；之后再删除事件就不会跳。
 *   ShiroinGpuLighting.fadeEventGlow(this._eventId, 60);
 *
 * =============================================================================
 * 限制
 * =============================================================================
 * - 手电筒（radialgradientFillRect2）与瓷砖遮挡块（multiply 合成的 FillRect/FillCircle）
 *   没有实现：本工程没有用到，遇到时控制台警告一次并忽略。
 * - 方向参数 D9~D12（两块矩形）按第一块矩形近似。
 */

/*~struct~FireGlow:
 * @param group
 * @text 分组名
 * @type string
 * @desc QJ 子弹 groupName 里的一个名字，例如 meteorStrikeBoom、JackBomb。
 *
 * @param radius
 * @text 半径
 * @type number
 * @min 0
 * @max 4000
 * @desc 游戏像素（48 = 一格），不乘「范围倍率」。0 = 这个分组不发光。
 * @default 160
 *
 * @param gain
 * @text 亮度
 * @type number
 * @decimals 2
 * @min 0
 * @max 4
 * @desc 1 = 和普通火元素一样亮。
 * @default 1
 *
 * @param color
 * @text 颜色
 * @type string
 * @desc 留空 = 用「火光颜色」。
 *
 * @param delay
 * @text 延迟帧
 * @type number
 * @min 0
 * @desc 子弹出现后过多少帧才开始亮（例如炸弹动画第 12 帧才炸开）。
 * @default 0
 *
 * @param fade
 * @text 闪光帧数
 * @type number
 * @min 0
 * @desc 开始亮之后，在这么多帧里从最亮渐暗到 0（爆炸闪光）。0 = 子弹存在期间一直亮。
 * @default 0
 *
 * @param scaleWithBullet
 * @text 半径随子弹缩放
 * @type boolean
 * @desc 半径再乘子弹的缩放（陨石蓄力越久越大，光也越大）。
 * @default false
 *
 * @param flat
 * @text 平铺光型
 * @type boolean
 * @desc 不按悬空的灯聚光：没有白色光心和灯下光斑、线性衰减，均匀照亮周围。
 * 适合贴在角色身上的光（如玩家炎上），否则光心会叠在玩家视野上把角色照成一团白。
 * @default false
 */

(() => {
    'use strict';

    const NAME = 'Shiroin_GpuLighting';
    if (typeof Spriteset_Map === 'undefined' || !Spriteset_Map.prototype.createLightmask ||
        typeof Community !== 'object' || !Community.Lighting) {
        console.warn('[GpuLighting] 未检测到 Community_Lighting_MZ，插件未启用。');
        return;
    }

    //-------------------------------------------------------------------------
    // 参数
    //-------------------------------------------------------------------------
    const prm = PluginManager.parameters(NAME) || {};
    const num = (key, def) => {
        const v = Number(prm[key]);
        return prm[key] !== undefined && prm[key] !== '' && Number.isFinite(v) ? v : def;
    };
    // 分组发光表：struct 列表是「JSON 数组里每项又是 JSON 字符串」。
    // plugins.js 里还没有这一项（编辑器开着时会整体重写 plugins.js，外部加的参数会丢）时用这份默认表，
    // 与上面 @default 保持一致。
    const DEFAULT_GLOW = [
        { group: 'meteorStrikeBoom', radius: 320, gain: 2.5, color: '#ffb060', delay: 0, fade: 60, scaleWithBullet: true },
        { group: 'meteorStrikeBullet', radius: 240, gain: 1.5, color: '', delay: 0, fade: 0, scaleWithBullet: true },
        { group: 'meteorBurn', radius: 100, gain: 0.8, color: '', delay: 0, fade: 0, scaleWithBullet: true },
        { group: 'fireballBurst', radius: 200, gain: 2.2, color: '#ffb060', delay: 0, fade: 40, scaleWithBullet: false },
        { group: 'ExplosionMagicBurst', radius: 320, gain: 2.5, color: '#ff9a50', delay: 0, fade: 70, scaleWithBullet: false },
        { group: 'ExplosionMagic', radius: 120, gain: 0.8, color: '', delay: 20, fade: 0, scaleWithBullet: false },
        { group: 'bigExplosion', radius: 400, gain: 2.5, color: '#ffb060', delay: 0, fade: 120, scaleWithBullet: false },
        { group: 'JackBomb', radius: 300, gain: 2.5, color: '#ffb060', delay: 4, fade: 50, scaleWithBullet: true },
        { group: 'Bomb', radius: 300, gain: 2.5, color: '#ffb060', delay: 4, fade: 50, scaleWithBullet: true },
        { group: 'chiliFlameThrow', radius: 140, gain: 1.4, color: '', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'firePillarInverted', radius: 110, gain: 1.2, color: '#8ae8ff', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'firePillar', radius: 110, gain: 1.2, color: '#ff8a4a', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'lavaGeyser', radius: 200, gain: 1.2, color: '#ff7a30', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'fireBirdBlessing', radius: 220, gain: 1.5, color: '#ffc070', delay: 0, fade: 138, scaleWithBullet: false },
        { group: 'ghostFlame', radius: 160, gain: 1, color: '#c860f0', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'darkDevourer', radius: 180, gain: 0.9, color: '#9d5cec', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'darkDevourerBurst', radius: 260, gain: 2, color: '#b07cff', delay: 0, fade: 36, scaleWithBullet: false },
        { group: 'MistilteinnBodyLight', radius: 140, gain: 1, color: '#ff4043', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'MistilteinnWaveLight', radius: 180, gain: 1.3, color: '#ff4043', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'MistilteinnBeamLight', radius: 110, gain: 1.1, color: '#ff4043', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'crimsonBurst', radius: 280, gain: 2, color: '#ff3c34', delay: 0, fade: 96, scaleWithBullet: false },
        { group: 'bonfire', radius: 0, gain: 1, color: '', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'torch', radius: 0, gain: 1, color: '', delay: 0, fade: 0, scaleWithBullet: false },
        { group: 'powerUp', radius: 560, gain: 1, color: '#fcff00', delay: 0, fade: 0, scaleWithBullet: true },
        { group: 'playerBurning', radius: 180, gain: 0.3, color: '', delay: 0, fade: 0, scaleWithBullet: false, flat: true },
    ];
    function parseGlowTable(raw) {
        if (raw === undefined) raw = JSON.stringify(DEFAULT_GLOW);
        let list = [];
        try { list = JSON.parse(raw || '[]').map(r => typeof r === 'string' ? JSON.parse(r) : r); } catch (e) { list = []; }
        return list.filter(r => r && String(r.group || '').trim()).map(r => ({
            group: String(r.group).trim(),
            radius: Number(r.radius) || 0,
            gain: r.gain === undefined || r.gain === '' ? 1 : Number(r.gain) || 0,
            color: String(r.color || '').trim(),
            delay: Number(r.delay) || 0,
            fade: Number(r.fade) || 0,
            scale: r.scaleWithBullet === true || r.scaleWithBullet === 'true',
            flat: r.flat === true || r.flat === 'true',
        }));
    }
    const config = {
        resolution: num('resolution', 0.5),
        falloff: num('falloff', 2),
        gain: num('gain', 1.6),
        radiusScale: num('radiusScale', 1.25),
        height: num('height', 56),
        shine: num('shine', 0.35),
        playerInner: num('playerInner', 48),
        playerOuter: num('playerOuter', 240),
        playerTail: num('playerTail', 0.45),
        playerDrop: num('playerDrop', 8),
        playerGain: num('playerGain', 1),
        fireLight: prm.fireLight !== 'false',
        fireRadius: num('fireRadius', 160),
        fireColor: prm.fireColor !== undefined && prm.fireColor !== '' ? prm.fireColor : '#ff9a4a',
        fireGain: num('fireGain', 1),
        fireMerge: num('fireMerge', 48),
        fireMax: num('fireMax', 40),
        glow: parseGlowTable(prm.glowTable),
        ambient: prm.ambient !== undefined && prm.ambient !== '' ? prm.ambient : '#0d0d16',
        core: num('core', 1),
        flicker: num('flicker', 1),
        flickerSpeed: num('flickerSpeed', 1),
        bands: num('bands', 0),
        dither: prm.dither !== 'false',
    };

    const clp = Community.Lighting.parameters || {};
    const PAD = Number(clp['Lightmask Padding']) || 0;
    const MASK_W = (Number(clp['Screensize X']) || 816) + PAD;
    const MASK_H = Number(clp['Screensize Y']) || 624;
    const PLAYER_BASE_RADIUS = Number(clp['Player radius']) || 320;
    const FL_X = Number(clp['Flashlight X offset']) || 0;
    const FL_Y = Number(clp['Flashlight offset']) || 0;
    const FIRE_PEAK = 1.6;          // 成片的火最亮处 = 单团火光心的这么多倍

    const warned = new Set();
    const warnOnce = (msg) => { if (!warned.has(msg)) { warned.add(msg); console.warn('[GpuLighting] ' + msg); } };

    //-------------------------------------------------------------------------
    // 颜色解析（带缓存）："#rgb" "#rrggbb" "rgb(...)" "rgba(...)" → [r,g,b,a]（0~1）
    //-------------------------------------------------------------------------
    const colorCache = new Map();
    function parseColor(str) {
        str = String(str || '#000000').trim();
        let c = colorCache.get(str);
        if (c) return c;
        c = [0, 0, 0, 1];
        let m;
        if ((m = /^#([0-9a-f]{3})$/i.exec(str))) {
            c = [0, 1, 2].map(i => parseInt(m[1][i] + m[1][i], 16) / 255).concat(1);
        } else if ((m = /^#([0-9a-f]{6})$/i.exec(str))) {
            c = [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16) / 255).concat(1);
        } else if ((m = /^rgba?\(([^)]+)\)$/i.exec(str))) {
            const p = m[1].split(',').map(s => Number(s.trim()));
            c = [(p[0] || 0) / 255, (p[1] || 0) / 255, (p[2] || 0) / 255, p.length > 3 ? p[3] : 1];
        }
        if (colorCache.size > 512) colorCache.clear();
        colorCache.set(str, c);
        return c;
    }

    //-------------------------------------------------------------------------
    // 记录器：顶替 CL 的 _maskBitmap，只记参数不画
    //-------------------------------------------------------------------------
    class MaskRecorder {
        constructor(width, height) {
            this.width = width;
            this.height = height;
            this._clHalfRes = true;          // 让半分辨率补丁（如果还开着）别重建位图
            this.op = 'source-over';
            this.ambient = [0, 0, 0];
            this.lights = [];
            this.rects = [];
            const self = this;
            const noop = () => {};
            this._context = {
                save: noop, restore: noop, setTransform: noop, beginPath: noop, closePath: noop,
                moveTo: noop, lineTo: noop, fill: noop, fillRect: noop, fillStyle: '',
                get globalCompositeOperation() { return self.op; },
                set globalCompositeOperation(v) { self.op = v; },
            };
            this.canvas = { width, height, getContext: () => this._context };
        }
        _covers(x, y, w, h) {
            return x <= 0 && y <= 0 && x + w >= this.width && y + h >= this.height;
        }
        // MZ 原生 Bitmap.fillRect：CL 每次重绘先用它铺整张黑底
        fillRect(x, y, w, h, color) {
            if (this._covers(x, y, w, h)) {
                const c = parseColor(color);
                this.ambient = [c[0] * c[3], c[1] * c[3], c[2] * c[3]];
                this.lights.length = 0;
                this.rects.length = 0;
            } else {
                warnOnce('局部 fillRect 未实现，已忽略');
            }
        }
        // CL 自己的 FillRect：色调/昼夜（整屏叠加）、addLightMaskDrawer 的矩形光
        FillRect(x1, y1, w, h, color) {
            x1 = Number(x1) + PAD; y1 = Number(y1); w = Number(w); h = Number(h);
            const c = parseColor(color);
            if (this.op === 'lighter') {
                if (this._covers(x1, y1, w, h)) {
                    this.ambient[0] += c[0] * c[3]; this.ambient[1] += c[1] * c[3]; this.ambient[2] += c[2] * c[3];
                } else {
                    this.rects.push({ x: x1, y: y1, w, h, color: c });
                }
            } else if (this._covers(x1, y1, w, h)) {
                this.ambient = [c[0] * c[3], c[1] * c[3], c[2] * c[3]];
            } else {
                warnOnce('瓷砖遮挡块（' + this.op + ' 合成的 FillRect）未实现，已忽略');
            }
        }
        FillCircle() { warnOnce('FillCircle（瓷砖遮挡块）未实现，已忽略'); }
        radialgradientFillRect2() { warnOnce('手电筒光（radialgradientFillRect2）未实现，已忽略'); }
        radialgradientFillRect(x1, y1, r1, r2, color1, color2, flicker, brightness, direction) {
            x1 = Number(x1) + PAD; y1 = Number(y1); r2 = Number(r2);
            if (!(r2 > 0)) return;
            if (x1 - r2 > this.width || y1 - r2 > this.height || x1 + r2 < 0 || y1 + r2 < 0) return;
            if (this.op !== 'lighter') warnOnce('非叠加模式的径向光按叠加处理');
            this.lights.push({
                x: x1, y: y1, r1: Math.max(0, Number(r1) || 0), r2,
                color: parseColor(color1), flicker: !!flicker,
                bright: Number(brightness) || 0, dir: Number(direction) || 0,
            });
        }
        destroy() {}
    }

    //-------------------------------------------------------------------------
    // 着色器
    //-------------------------------------------------------------------------
    const VERT = `
precision highp float;
attribute vec2 aVertexPosition;
attribute vec2 aUv;
uniform mat3 translationMatrix;
uniform mat3 projectionMatrix;
varying vec2 vUv;
void main(void) {
    vUv = aUv;
    gl_Position = vec4((projectionMatrix * translationMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
}`;
    const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif`;
    // 单盏灯：vUv 是 -1~1 的灯光局部坐标
    const LIGHT_FRAG = PRECISION + `
varying vec2 vUv;
uniform vec3 uColor;
uniform vec4 uShape;   // x 内半径比 r1/r2  y 白色光心范围  z 衰减指数  w 强度
uniform vec4 uClip;    // 方向裁剪矩形（局部坐标）
uniform vec2 uStyle;   // x 色阶数  y 抖动幅度
uniform float uHeight; // 灯光高度 / 半径（0 = 不算入射角）
uniform float uTail;   // >0 时为两段衰减：先按 (1-t)^z 快速降到 uTail，再从 uTail 线性降到 0（玩家视野用）
uniform vec4 uBeam;   // 光束（车灯/手电筒）：xy 方向（单位向量）  z 半张角的余弦  w 锥顶在灯口后方多远（局部坐标，0 = 普通圆光）
uniform vec4 uBeamSoft; // x 边缘开始变软处的余弦  y 灯头圆光半径  z 渐强距离（局部坐标，0 = 不渐强）  w 灯口处的亮度比例
uniform float uBeamStart; // 沿光束方向多远才开始渐强（局部坐标）：光源放在车身中心时，车身本身只吃 riseFrom 那点光
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(void) {
    float r = length(vUv);
    if (r >= 1.0) discard;
    vec2 lo = smoothstep(uClip.xy - 0.02, uClip.xy + 0.02, vUv);
    vec2 hi = 1.0 - smoothstep(uClip.zw - 0.02, uClip.zw + 0.02, vUv);
    float clip = lo.x * lo.y * hi.x * hi.y;
    float t = clamp((r - uShape.x) / max(1.0 - uShape.x, 0.0001), 0.0, 1.0);
    float fall = uTail > 0.0
        ? uTail * (1.0 - t) + (1.0 - uTail) * pow(1.0 - t, uShape.z)
        : pow(1.0 - t, uShape.z);
    if (uHeight > 0.0) fall *= 0.2 + 0.8 * uHeight / sqrt(r * r + uHeight * uHeight);
    if (uBeam.w > 0.0) {
        // 夹角从灯口后方的锥顶算起，灯口本身就有宽度；锥外只剩灯头那一小圈圆光
        vec2 q = vUv + uBeam.xy * uBeam.w;
        float cone = smoothstep(uBeam.z, uBeamSoft.x, dot(q, uBeam.xy) / max(length(q), 0.0001));
        float lamp = uBeamSoft.y > 0.0 ? 1.0 - smoothstep(0.0, uBeamSoft.y, r) : 0.0;
        // 车灯照得最亮的地方在前方一段，灯口正下方不过曝
        float rise = uBeamSoft.z > 0.0 ? mix(uBeamSoft.w, 1.0, smoothstep(uBeamStart, uBeamStart + uBeamSoft.z, dot(vUv, uBeam.xy))) : 1.0;
        fall *= max(cone * rise, lamp);
    }
    if (uStyle.x > 0.5) fall = ceil(fall * uStyle.x - 0.001) / uStyle.x;
    float core = uShape.y > 0.0 ? 1.0 - smoothstep(0.0, uShape.y, r) : 0.0;
    vec3 col = mix(uColor, vec3(1.0), core * core);
    vec3 o = col * (fall * uShape.w * clip);
    o += (hash(gl_FragCoord.xy) - 0.5) * uStyle.y / 255.0;
    gl_FragColor = vec4(max(o, vec3(0.0)), 1.0);
}`;
    // 灯下光斑：法线朝上时 Blinn-Phong 高光的闭式解 ((1 + cosθ) / 2)^12，cosθ = 高度/√(距离² + 高度²)
    // 四边形只覆盖光斑可见的范围，uScaleR = 四边形半径 / 灯光半径
    const SPEC_FRAG = PRECISION + `
varying vec2 vUv;
uniform vec3 uColor;
uniform vec4 uShape;   // x 内半径比  y 未用  z 衰减指数  w 强度
uniform vec4 uClip;
uniform float uHeight;
uniform float uScaleR;
uniform vec2 uStyle;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(void) {
    vec2 p = vUv * uScaleR;
    float r = length(p);
    if (r >= 1.0 || length(vUv) >= 1.0) discard;
    vec2 lo = smoothstep(uClip.xy - 0.02, uClip.xy + 0.02, p);
    vec2 hi = 1.0 - smoothstep(uClip.zw - 0.02, uClip.zw + 0.02, p);
    float clip = lo.x * lo.y * hi.x * hi.y;
    float t = clamp((r - uShape.x) / max(1.0 - uShape.x, 0.0001), 0.0, 1.0);
    float fall = pow(1.0 - t, uShape.z);
    float lz = uHeight / sqrt(r * r + uHeight * uHeight);
    float s = pow((1.0 + lz) * 0.5, 12.0);
    vec3 o = uColor * (fall * s * uShape.w * clip);
    o += (hash(gl_FragCoord.xy) - 0.5) * uStyle.y / 255.0;
    gl_FragColor = vec4(max(o, vec3(0.0)), 1.0);
}`;
    // 合成：把渲染纹理原样输出，混合模式负责乘到画面上
    const COMPOSITE_FRAG = PRECISION + `
varying vec2 vUv;
uniform sampler2D uSampler;
void main(void) {
    gl_FragColor = vec4(texture2D(uSampler, vUv).rgb, 1.0);
}`;

    let lightProgram = null, specProgram = null, compositeProgram = null, unitQuad = null;
    function programs() {
        if (!lightProgram) {
            lightProgram = PIXI.Program.from(VERT, LIGHT_FRAG, 'shiroin-gpu-light');
            specProgram = PIXI.Program.from(VERT, SPEC_FRAG, 'shiroin-gpu-light-spec');
            compositeProgram = PIXI.Program.from(VERT, COMPOSITE_FRAG, 'shiroin-gpu-light-composite');
            unitQuad = new PIXI.Geometry()
                .addAttribute('aVertexPosition', [-1, -1, 1, -1, 1, 1, -1, 1], 2)
                .addAttribute('aUv', [-1, -1, 1, -1, 1, 1, -1, 1], 2)
                .addIndex([0, 1, 2, 0, 2, 3]);
        }
    }
    function newLightMesh() {
        const shader = new PIXI.Shader(lightProgram, {
            uColor: new Float32Array(3), uShape: new Float32Array(4),
            uClip: new Float32Array([-2, -2, 2, 2]), uStyle: new Float32Array(2), uHeight: 0, uTail: 0,
            uBeam: new Float32Array(4), uBeamSoft: new Float32Array(4), uBeamStart: 0,
        });
        const mesh = new PIXI.Mesh(unitQuad, shader);
        mesh.blendMode = PIXI.BLEND_MODES.ADD;
        return mesh;
    }
    function newSpecMesh() {
        const shader = new PIXI.Shader(specProgram, {
            uColor: new Float32Array(3), uShape: new Float32Array(4),
            uClip: new Float32Array([-2, -2, 2, 2]), uStyle: new Float32Array(2), uHeight: 0, uScaleR: 1,
        });
        const mesh = new PIXI.Mesh(unitQuad, shader);
        mesh.blendMode = PIXI.BLEND_MODES.ADD;
        return mesh;
    }

    // 2 倍调制：结果 = 纹理 × 画面 + 画面 × 纹理 = 画面 × (2 × 纹理)
    // 纹理里存光照的一半，所以光照最高可到 2（光心比原图亮）。
    // 混合模式表在上下文重建时会被 PIXI 重置，每次绘制前补登记。
    const MOD2X = 41;
    class CompositeMesh extends PIXI.Mesh {
        _render(renderer) {
            const modes = renderer.state.blendModes, gl = renderer.gl;
            if (!modes[MOD2X]) modes[MOD2X] = [gl.DST_COLOR, gl.SRC_COLOR];
            super._render(renderer);
        }
    }

    //-------------------------------------------------------------------------
    // 平滑噪声（火焰闪烁）
    //-------------------------------------------------------------------------
    const hash1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
    function noise1(x) {
        const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
        const a = hash1(i), b = hash1(i + 1);
        return a + (b - a) * u;
    }

    // CL 的方向参数：按它画矩形的方式换成相对光心的裁剪框（像素）
    function directionRect(dir, r) {
        const pw = $gameMap.tileWidth() / 2, ph = $gameMap.tileHeight() / 2;
        switch (dir) {
            case 1: case 9: return [-r, -ph, r, 2 * r - ph];
            case 2: return [-r, -r, pw, r];
            case 3: case 10: case 11: return [-r, -r, r, ph];
            case 4: return [-pw, -r, 2 * r - pw, r];
            case 5: return [-r, -ph, pw, r];
            case 6: return [-r, -r, pw, ph];
            case 7: return [-pw, -r, r, ph];
            case 8: return [-pw, -ph, r, r];
            default: return null;
        }
    }

    //-------------------------------------------------------------------------
    // 事件自发光登记表：Game_Event → 发光参数（运行时用；可存档的数据另记在事件的 _gpuGlow 上）。
    // 键是事件对象本身：事件被彻底删除、或换地图后 $gameMap 里同号的已不是它，就当作失效。
    //-------------------------------------------------------------------------
    const eventGlows = new Map();
    const isCurrentEvent = ev => !!ev && !ev._erased && $gameMap._events[ev._eventId] === ev;

    // 当前地图有没有黑幕：按 CL 自己铺不铺光罩的条件判断——灯光选项开着、没被插件命令停用、
    // 本图有 Light/Fire/Flashlight 灯事件（CL 参数「Light event required」开着时）。
    // 本工程没有用 CL 的色调/昼夜命令，铺了光罩就是黑幕。只看事件数据，地图刚载入时也能用。
    const LIGHT_EVENT_REQUIRED = String(clp['Light event required']) !== 'false';
    function isMapDark() {
        if (typeof $gameMap === 'undefined' || !$gameMap || !($gameMap.mapId() > 0)) return false;
        if (ConfigManager.cLighting === false) return false;
        if ($gameVariables.GetScriptActive && $gameVariables.GetScriptActive() !== true) return false;
        if (!LIGHT_EVENT_REQUIRED) return true;
        return $gameMap.events().some(ev => {
            if (!ev.event() || ev._erased || !ev.getCLTag) return false;
            const cmd = String(ev.getCLTag()).split(' ')[0].toLowerCase();
            return cmd === 'light' || cmd === 'fire' || cmd === 'flashlight';
        });
    }
    // 光束参数 → 着色器用的 [方向x, 方向y, cos(半张角), 锥顶后退, cos(软边起点), 灯头圆光, 渐强距离, 灯口亮度, 起亮位置]，
    // 距离都换成相对半径的比例。angle 是画面方向（0 右、90 下、180 左、270 上），spread 是半张角（度），back/lamp/rise/riseStart 是像素
    function beamOf(b, radius) {
        if (!b || typeof b !== 'object') return null;
        const a = (Number(b.angle) || 0) * Math.PI / 180;
        const half = Math.min(80, Math.max(1, Number(b.spread) || 20)) * Math.PI / 180;
        const soft = Math.min(1, Math.max(0, b.soft === undefined ? 0.4 : Number(b.soft) || 0));
        return [Math.cos(a), Math.sin(a), Math.cos(half),
            Math.max(0.001, (Number(b.back) || 0) / radius), Math.cos(half * (1 - soft)),
            Math.max(0, (Number(b.lamp) || 0) / radius), Math.max(0, (Number(b.rise) || 0) / radius),
            Math.min(1, Math.max(0, b.riseFrom === undefined ? 0.3 : Number(b.riseFrom) || 0)),
            (Number(b.riseStart) || 0) / radius];
    }
    function setEventGlow(target, opt) {
        const ev = typeof target === 'object' ? target : $gameMap.event(Number(target));
        for (const e of eventGlows.keys()) if (!isCurrentEvent(e)) eventGlows.delete(e);   // 顺手清掉上一张图的
        if (!isCurrentEvent(ev)) return false;
        const opts = glowList(opt);
        if (!opts) { eventGlows.delete(ev); delete ev._gpuGlow; return true; }
        // 参数也记在事件身上（纯数据）。带存档标记的 QJ 生成事件（如自然生成的封印之柱）离开地图再回来时
        // 是按记录重新生成的，独立开关已开、初始化页不会再跑；把 _gpuGlow 加进这个事件的保存字段，
        // 回来后由 adoptSavedGlows 接回发光。
        ev._gpuGlow = Array.isArray(opt) ? opts.map(keepGlow) : keepGlow(opts[0]);
        if (ev.needSaveData && ev.needSaveData() && ev.getNeedSaveDataList && ev.setSaveData) {
            const keys = ev.getNeedSaveDataList();
            if (Array.isArray(keys) && !keys.includes('_gpuGlow')) ev.setSaveData(keys.concat('_gpuGlow'));
        }
        eventGlows.set(ev, fillGlows(eventGlows.get(ev), opts, ev._eventId * 13 + 5));   // 每只怪闪烁的节奏错开
        return true;
    }
    // 一个事件/子弹可以挂多盏光：传数组时第一盏是主光，后面的是附加光（如车灯 + 车身微光）。
    // 附加光只用自己的形状、颜色、亮度和偏移；透明度、fadeIn、hideStates、淡出都跟主光走，一起亮一起灭
    function glowList(opt) {
        const list = (Array.isArray(opt) ? opt : [opt]).filter(o => o && typeof o === 'object');
        return list.length ? list : null;
    }
    const keepGlow = o => ({ radius: o.radius, color: o.color, gain: o.gain, flicker: o.flicker,
        core: o.core, offsetX: o.offsetX, offsetY: o.offsetY, hideStates: o.hideStates, fadeIn: o.fadeIn,
        falloff: o.falloff, height: o.height, shine: o.shine, beam: o.beam, forward: o.forward,
        scaleWithBullet: o.scaleWithBullet });
    function fillGlows(prev, opts, seed) {
        const g = fillGlow(prev || newGlow(), opts[0], seed);
        const more = g.more || [];
        g.more = opts.slice(1).map((o, i) => fillGlow(more[i] || newGlow(), o, seed + 97 * (i + 1)));
        return g;
    }
    // 把一盏光放到画面上（(x, y) 是光罩坐标的挂载点，再加这盏光自己的偏移）；出了画面就不画
    // (fx, fy) 是子弹飞行方向 × 子弹缩放：forward 沿它前移（事件传 0）；sc 是子弹缩放，scaleWithBullet 的光半径和偏移乘它
    function placeGlow(out, g, x, y, a, fx = 0, fy = 0, sc = 1) {
        if (!(g.gain > 0)) return;
        const L = g.L, s = g.scaleR ? sc : 1;
        if (g.scaleR) L.r2 = Math.max(1, g.baseR * sc);
        L.x = x + g.ox * s + fx * g.fwd;
        L.y = y + g.oy * s + fy * g.fwd;
        if (L.x + L.r2 < 0 || L.y + L.r2 < 0 || L.x - L.r2 > MASK_W || L.y - L.r2 > MASK_H) return;
        L.k = g.gain * a;
        out.push(L);
    }
    const newGlow = () => ({ L: { x: 0, y: 0, r1: 0, r2: 0, color: [0, 0, 0, 1], flicker: true,
        bright: 0, dir: 0, k: 1, abs: true, seed: 0 } });
    // 按选项填好一盏自发光（事件、子弹共用）
    function fillGlow(g, opt, seed) {
        const L = g.L, c = parseColor(opt.color || '#ffffff');
        L.r2 = Math.max(1, Number(opt.radius) || 120);
        L.color = [c[0], c[1], c[2], 1];
        L.flicker = opt.flicker !== false;
        L.bright = opt.core === undefined ? 0.2 : Math.max(0, Number(opt.core) || 0);
        const own = (v, min) => v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? undefined : Math.max(min, Number(v));
        L.falloff = own(opt.falloff, 0.3);               // 只对这盏光生效，不写 = 用插件参数
        L.height = own(opt.height, 0);
        L.shine = own(opt.shine, 0);
        L.seed = seed;
        L.beam = beamOf(opt.beam, L.r2);
        g.gain = opt.gain === undefined ? 1 : Math.max(0, Number(opt.gain) || 0);
        g.ox = Number(opt.offsetX) || 0;
        g.oy = Number(opt.offsetY) || 0;
        g.fwd = Number(opt.forward) || 0;                // 只对子弹光：沿飞行方向前移，乘子弹缩放
        g.scaleR = opt.scaleWithBullet === true;         // 只对子弹光：半径和偏移乘子弹缩放（如随蓄力变大的法阵）
        g.baseR = L.r2;
        g.fadeStart = undefined;                         // 重新登记 = 取消淡出
        g.fadeIn = Math.max(0, Number(opt.fadeIn) || 0); // 渐亮只在第一次显形时做一次（inStart 不随重新登记清掉）
        g.hide = Array.isArray(opt.hideStates) && opt.hideStates.length ? opt.hideStates.map(String) : null;
        if (g.vis === undefined) g.vis = 1;
        return g;
    }
    // 子弹自发光：挂在单颗 QJ 子弹上。发光表按分组配、只能是圆光；这里一颗子弹一套参数，选项同 setEventGlow（含 beam）。
    // 亮度乘子弹当前的不透明度，子弹淡入淡出时光跟着变；子弹死亡、换地图后自动失效。
    // offsetX/offsetY 相对子弹坐标（贴图锚点）。不进存档（读档后子弹还在但不再发光）。
    // 子弹被 setDead 带消失动画时，光随消失动画的透明度一起淡掉。
    const bulletGlows = new Map();
    // setDead 带消失动画（d:[...]）时子弹立刻标记 dead，再播淡出；这段时间还在地图上、透明度在降，光跟着它淡，移除后才失效
    const isLiveBullet = b => !!b && (!b.dead || !!b.imgDeadAnimData) && !!$gameMap._mapBulletsQJ && $gameMap._mapBulletsQJ[b.index] === b;
    function setBulletGlow(bullet, opt) {
        const b = typeof bullet === 'object' ? bullet : $gameMap._mapBulletsQJ && $gameMap._mapBulletsQJ[bullet];
        for (const k of bulletGlows.keys()) if (!isLiveBullet(k)) bulletGlows.delete(k);
        if (!isLiveBullet(b)) return false;
        const opts = glowList(opt);
        if (!opts) { bulletGlows.delete(b); return true; }
        bulletGlows.set(b, fillGlows(bulletGlows.get(b), opts, (b.index | 0) * 7 + 3));
        return true;
    }
    // 子弹光淡出：frames 帧内线性降到 0，淡完取消登记（如剑气碎裂时光慢慢散掉）
    function fadeBulletGlow(bullet, frames) {
        const b = typeof bullet === 'object' ? bullet : $gameMap._mapBulletsQJ && $gameMap._mapBulletsQJ[bullet];
        const g = b && bulletGlows.get(b);
        if (!g) return false;
        if (g.fadeStart === undefined) { g.fadeStart = Graphics.frameCount; g.fadeDur = Math.max(1, Number(frames) || 60); }
        return true;
    }
    // 发光淡出：frames 帧内从当前亮度线性降到 0，代替「事件删除/清理时光突然消失」。两种光都适用：
    //  - setEventGlow 登记的自发光：淡完自动取消登记；存档记录立即清掉，淡出途中离图再回来也不会再亮。
    //  - CL 备注灯（事件备注 Light/Fire）：只给这个事件实例挂 getLightColor/getLightBrightness，
    //    颜色与白色光心逐帧变暗，淡完保持全黑（之后事件被删除时就不会再跳一下）。不改 CL 原型。
    // 按 Graphics.frameCount 计时，F10 切回原版 CL 时 CL 备注灯也会淡出。
    function fadeEventGlow(target, frames) {
        const ev = typeof target === 'object' ? target : $gameMap.event(Number(target));
        if (!isCurrentEvent(ev)) return false;
        const dur = Math.max(1, Number(frames) || 60), start = Graphics.frameCount;
        const k = () => Math.max(0, 1 - (Graphics.frameCount - start) / dur);
        let done = false;
        const g = eventGlows.get(ev);
        if (g) {
            if (g.fadeStart === undefined) { g.fadeStart = start; g.fadeDur = dur; }
            delete ev._gpuGlow;
            done = true;
        }
        const type = ev.getLightType ? ev.getLightType() : '';
        if ((type === 'light' || type === 'fire') && !Object.prototype.hasOwnProperty.call(ev, 'getLightColor')) {
            const base = Object.getPrototypeOf(ev);
            ev.getLightColor = function() {
                const c = parseColor(base.getLightColor.call(this)), s = k();
                const h = v => (0x100 | Math.round(v * s * 255)).toString(16).slice(1);
                return '#' + h(c[0]) + h(c[1]) + h(c[2]);
            };
            ev.getLightBrightness = function() { return base.getLightBrightness.call(this) * k(); };
            done = true;
        }
        return done;
    }
    // hideStates：Drill 动画序列当前的状态元在名单里、且没在播放动作元时，本体不在事件位置上画
    // （例如米斯特汀出招时切到「占位符」，剑身交给技能子弹画），这时事件自发光不亮
    function glowHidden(ev, g) {
        if (!g.hide) return false;
        const c = ev._drill_EASe_controller;
        if (!c || !c.drill_controllerMain_Node_getCurStateName) return false;
        if (c.drill_controllerMain_Act_isPlayingAct && c.drill_controllerMain_Act_isPlayingAct()) return false;
        return g.hide.includes(c.drill_controllerMain_Node_getCurStateName());
    }
    // 换地图（或读档）后第一次画光罩时扫一遍事件，接回身上带 _gpuGlow 记录的（每张图只扫一次）
    let scannedEvents = null;
    function adoptSavedGlows() {
        const list = $gameMap._events;
        if (scannedEvents === list) return;
        scannedEvents = list;
        for (const ev of list) if (ev && ev._gpuGlow && !eventGlows.has(ev)) setEventGlow(ev, ev._gpuGlow);
    }

    //-------------------------------------------------------------------------
    // GPU 光罩：挂在 CL 的 Lightmask 实例上
    //-------------------------------------------------------------------------
    class GpuMask {
        constructor() {
            programs();
            this.res = 0;
            this.rt = null;
            this.lightRoot = new PIXI.Container();   // 只渲染进渲染纹理，不进场景树
            this.lightMeshes = [];
            this.rectSprites = [];
            this.view = new PIXI.Container();         // 进 CL 的 Lightmask，位置同原光罩精灵
            this.composite = null;
            this.specLayer = new PIXI.Container();    // 灯下光斑，加法叠在合成之后
            this.specMeshes = [];
        }
        ensureTargets() {
            const res = Math.max(0.25, Math.min(1, config.resolution));
            if (this.rt && this.res === res) return;
            if (this.rt) this.rt.destroy(true);
            this.res = res;
            this.rt = PIXI.RenderTexture.create({ width: Math.ceil(MASK_W * res), height: Math.ceil(MASK_H * res), scaleMode: PIXI.SCALE_MODES.LINEAR });
            const geom = new PIXI.Geometry()
                .addAttribute('aVertexPosition', [0, 0, MASK_W, 0, MASK_W, MASK_H, 0, MASK_H], 2)
                .addAttribute('aUv', [0, 0, 1, 0, 1, 1, 0, 1], 2)
                .addIndex([0, 1, 2, 0, 2, 3]);
            if (this.composite) { this.view.removeChild(this.composite); this.composite.destroy(); }
            this.composite = new CompositeMesh(geom, new PIXI.Shader(compositeProgram, { uSampler: this.rt }));
            this.composite.blendMode = MOD2X;
            this.view.addChildAt(this.composite, 0);
            if (!this.specLayer.parent) this.view.addChild(this.specLayer);
        }
        flicker(light, index, t) {
            const fireR = $gameVariables.GetFireRadius ? Number($gameVariables.GetFireRadius()) || 0 : 7;
            const fireC = $gameVariables.GetFireColorshift ? Number($gameVariables.GetFireColorshift()) || 0 : 10;
            const k = config.flicker;
            const n = 0.6 * noise1(t * 2.1 + index * 7.31) + 0.4 * noise1(t * 5.3 + index * 3.17);
            return {
                radius: Math.max(1, light.r2 - fireR * n * k),
                gain: 1 - 0.1 * k * noise1(t * 8.7 + index * 1.93),
                green: (noise1(t * 3.3 + index * 5.11) - 0.5) * fireC / 255 * k,
            };
        }
        // 火元素发光：QJ 的 fire 分组就是「还在烧的火」名单（点燃入组，熄灭/被冰抵消/失效时 ex_leaveBulletGroup 退组），
        // 每颗火弹当一盏灯，火元素那边什么都不用做；「分组发光表」里的分组按表里的半径/亮度/闪光另算（不必在 fire 组）。
        // 只在 update 里调用——地图没有黑幕时 CL 不铺光罩、update 不执行，这里也就不读。
        // 按地图坐标 fireMerge 像素一格合并（吐息一次几十颗），亮度随合并颗数按平方根增长；
        // 每格亮度逐帧追向目标，火灭时淡出而不是突然消失。返回 CL 的灯 + 火光（不改 CL 的记录）。
        withFire(lights) {
            const cells = this.fireCells || (this.fireCells = new Map());
            if (!config.fireLight && cells.size === 0) return lights;
            for (const c of cells.values()) c.n = 0;
            if (config.fireLight) this.scanFire(cells);
            if (cells.size === 0) return lights;
            const out = this.fireOut || (this.fireOut = []);
            out.length = 0;
            for (let i = 0; i < lights.length; i++) out.push(lights[i]);
            const tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
            const fires = this.fireList || (this.fireList = []);
            fires.length = 0;
            // 合并后的亮度 = 平均亮度 × √颗数，最多是格里最亮那颗的 2 倍。
            // 曝光上限：一片火挤在一起时，各格的光互相叠加会把整片照成白色。估算每格中心收到的总光量
            // （各格亮度 × (1-距离/半径)² 之和），超过附近最亮那颗的 FIRE_PEAK 倍就按比例压低该格；
            // 孤立的火不受影响，挤在一起的火照得更远但不会过曝。
            const lit = this.fireLit || (this.fireLit = []);
            lit.length = 0;
            for (const c of cells.values()) {
                c.raw = c.n > 0 ? Math.min(2 * c.gmax, c.w / Math.sqrt(c.n)) : 0;
                if (c.raw > 0) lit.push(c);
            }
            for (let i = 0; i < lit.length; i++) {
                const a = lit[i];
                let sum = 0, peak = a.gmax;
                for (let j = 0; j < lit.length; j++) {
                    const b = lit[j], d = Math.hypot(a.mx - b.mx, a.my - b.my) / b.L.r2;
                    if (d < 1) { sum += b.raw * (1 - d) * (1 - d); if (b.gmax > peak) peak = b.gmax; }
                }
                a.cap = sum > FIRE_PEAK * peak ? FIRE_PEAK * peak / sum : 1;
            }
            for (const [id, c] of cells) {
                const target = c.n > 0 ? c.raw * c.cap : 0;
                c.k += (target - c.k) * (target > c.k ? 0.5 : 0.12);
                if (target === 0 && c.k < 0.02) { cells.delete(id); continue; }
                const L = c.L;
                L.x = $gameMap.adjustX(c.mx / tw) * tw + PAD;
                L.y = $gameMap.adjustY(c.my / th) * th;
                if (L.x + L.r2 < 0 || L.y + L.r2 < 0 || L.x - L.r2 > MASK_W || L.y - L.r2 > MASK_H) continue;
                L.k = c.k;
                fires.push(L);
            }
            const max = Math.max(0, Math.floor(config.fireMax));
            // 超出上限时只画最亮的；同样亮的按格子编号取舍，每帧省掉的都是同一批，不会闪
            if (fires.length > max) { fires.sort((a, b) => b.k - a.k || a.id - b.id); fires.length = max; }
            for (let i = 0; i < fires.length; i++) out.push(fires[i]);
            return out;
        }
        scanFire(cells) {
            const names = $gameMap._mapBulletsNameQJ;
            if (!names) return;
            const all = $gameMap._mapBulletsQJ, base = parseColor(config.fireColor);
            const seen = this.fireSeen || (this.fireSeen = new Set());
            seen.clear();
            // 先按分组发光表（靠前的行优先），再把 fire 组里剩下的按默认火光
            const rows = config.glow || [];
            for (let r = 0; r < rows.length; r++) {
                const row = rows[r], group = names[row.group];
                if (!group) continue;
                for (const key in group) {
                    if (seen.has(key)) continue;
                    seen.add(key);
                    const b = all[key];
                    if (!(row.radius > 0) || !(row.gain > 0) || !burning(b)) continue;
                    const t = b.time - row.delay;
                    if (t < 0 || (row.fade > 0 && t >= row.fade)) continue;
                    const g = row.fade > 0 ? row.gain * (1 - t / row.fade) : row.gain;
                    const rad = row.scale ? row.radius * Math.abs(Number(b.scaleX) || 1) : row.radius;
                    const col = row.color ? parseColor(row.color) : base;
                    if (b.lineList && b.lineList.length > 1) addBeam(cells, b.lineList, rad, g, col, row.flat);   // 激光沿线发光
                    else addGlow(cells, b.x, b.y, rad, g, col, row.flat);
                }
            }
            const fire = names.fire;
            if (fire && config.fireGain > 0) {
                for (const key in fire) {
                    if (seen.has(key)) continue;
                    const b = all[key];
                    if (burning(b)) addGlow(cells, b.x, b.y, config.fireRadius, config.fireGain, base);
                }
            }
            // 外部火源(addFireSource 登记的，如高草着火)：和 fire 组的火一样合并、闪烁、淡出
            if (fireSources.size && config.fireGain > 0) {
                const add = this.fireAdd || (this.fireAdd = (x, y, radius, gain, color) =>
                    addGlow(cells, x, y, radius > 0 ? radius : config.fireRadius, (gain >= 0 ? gain : 1) * config.fireGain, color ? parseColor(color) : parseColor(config.fireColor)));
                for (const fn of fireSources) {
                    try { fn(add); } catch (e) { fireSources.delete(fn); console.error(e); }
                }
            }
            for (const c of cells.values()) {
                if (!(c.n > 0)) continue;
                c.mx = c.sx / c.w; c.my = c.sy / c.w;
                const L = c.L;
                L.color[0] = c.cr / c.w; L.color[1] = c.cg / c.w; L.color[2] = c.cb / c.w;
                L.r2 = c.r * Math.min(1.5, 1 + 0.25 * (Math.sqrt(c.n) - 1));
            }
        }
        // 事件自发光：只遍历 setEventGlow 登记过的事件。亮度乘事件不透明度（死亡淡出时光一起暗）；
        // 事件已被彻底删除、或换了地图（$gameMap 里同号的已不是它）时顺手清掉登记。
        withEventGlow(lights) {
            adoptSavedGlows();
            if (eventGlows.size === 0 && bulletGlows.size === 0) return lights;
            const out = this.glowOut || (this.glowOut = []);
            out.length = 0;
            for (let i = 0; i < lights.length; i++) out.push(lights[i]);
            const ph = $gameMap.tileHeight();
            for (const [ev, g] of eventGlows) {
                if (!isCurrentEvent(ev)) { eventGlows.delete(ev); continue; }
                let a = ev.isTransparent() ? 0 : ev.opacity() / 255;
                if (g.fadeStart !== undefined) {                    // fadeEventGlow 淡出中
                    const f = 1 - (Graphics.frameCount - g.fadeStart) / g.fadeDur;
                    if (f <= 0) { eventGlows.delete(ev); continue; }
                    a *= f;
                }
                if (g.fadeIn > 0 && a > 0) {                        // fadeIn：第一次显形起 fadeIn 帧内渐亮
                    if (g.inStart === undefined) g.inStart = Graphics.frameCount;
                    a *= Math.min(1, (Graphics.frameCount - g.inStart) / g.fadeIn);
                }
                if (g.hide) {                                       // hideStates：几帧内渐隐/渐显，和技能子弹的光交接
                    g.vis += ((glowHidden(ev, g) ? 0 : 1) - g.vis) * 0.35;
                    if (g.vis < 0.01) g.vis = 0;
                    a *= g.vis;
                }
                if (!(a > 0)) continue;
                const x = ev.screenX() + PAD, y = ev.screenY() - ph / 2;
                placeGlow(out, g, x, y, a);
                for (const m of g.more) placeGlow(out, m, x, y, a);
            }
            const tw = $gameMap.tileWidth();
            for (const [b, g] of bulletGlows) {
                if (!isLiveBullet(b)) { bulletGlows.delete(b); continue; }
                let a = Number.isFinite(b.opacity) ? Math.min(1, Math.max(0, b.opacity)) : 1;
                if (g.fadeStart !== undefined) {                    // fadeBulletGlow 淡出中
                    const f = 1 - (Graphics.frameCount - g.fadeStart) / g.fadeDur;
                    if (f <= 0) { bulletGlows.delete(b); continue; }
                    a *= f;
                }
                if (g.fadeIn > 0 && a > 0) {
                    if (g.inStart === undefined) g.inStart = Graphics.frameCount;
                    a *= Math.min(1, (Graphics.frameCount - g.inStart) / g.fadeIn);
                }
                if (!(a > 0)) continue;
                const x = $gameMap.adjustX(b.x / tw) * tw + PAD, y = $gameMap.adjustY(b.y / ph) * ph;   // 子弹坐标是地图像素
                // QJ 的 rotationMove：0 朝上、顺时针
                const rad = (Number(b.rotationMove) || 0) * Math.PI / 180, sc = Math.abs(Number.isFinite(b.scaleX) ? b.scaleX : 1);
                const fx = Math.sin(rad) * sc, fy = -Math.cos(rad) * sc;
                placeGlow(out, g, x, y, a, fx, fy, sc);
                for (const m of g.more) placeGlow(out, m, x, y, a, fx, fy, sc);
            }
            return out;
        }
        update(recorder) {
            const renderer = Graphics.app ? Graphics.app.renderer : Graphics._app.renderer;
            this.ensureTargets();
            const res = this.res;
            // 纹理里存光照的一半（2 倍调制还原）。暗部取 CL 色调与暗部颜色中较亮的一个
            const amb = recorder.ambient, floor = parseColor(config.ambient);
            this.rt.baseTexture.clearColor = [0, 1, 2].map(i => Math.min(Math.max(amb[i], floor[i]), 2) * 0.5).concat(1);
            const gain = Math.max(0, config.gain) * 0.5, rscale = Math.max(0.1, config.radiusScale);

            const t = Graphics.frameCount / 60 * config.flickerSpeed;
            const lights = this.withEventGlow(this.withFire(recorder.lights));
            // CL 的玩家光（夜视范围，不是灯）总是第一盏，画在玩家所在格的中心
            const pw = $gameMap.tileWidth(), ph = $gameMap.tileHeight();
            const ppx = PAD + pw / 2 + ($gamePlayer._realX - $gameMap.displayX()) * pw - FL_X;
            const ppy = ph / 2 + ($gamePlayer._realY - $gameMap.displayY()) * ph - FL_Y;
            const L0 = lights[0];
            const playerIdx = L0 && ((Math.abs(L0.x - ppx) < 4 && Math.abs(L0.y - ppy) < 4) || L0.r1 > 0) ? 0 : -1;
            // CL 按玩家的逻辑坐标（DotMove 碰撞框）算光心，而角色图按 DotMove 的 offsetX/Y 偏移绘制，
            // 两者差 (−0.4, −0.6) 格左右。玩家光改放在角色图的实际位置（身体中心）
            if (playerIdx === 0) {
                L0.x = $gamePlayer.screenX() + PAD - FL_X;
                L0.y = $gamePlayer.screenY() - ph / 2 - FL_Y;
            }
            const style = [config.bands, config.dither ? 1 : 0];
            while (this.lightMeshes.length < lights.length) {
                const m = newLightMesh();
                this.lightMeshes.push(m); this.lightRoot.addChild(m);
            }
            const shine = Math.max(0, config.shine), hgt = Math.max(0, config.height);
            // 单盏灯可以自带 shine/height（setEventGlow 的选项），所以光斑网格总是备齐，不用的设为不可见
            while (this.specMeshes.length < lights.length) {
                const m = newSpecMesh();
                this.specMeshes.push(m); this.specLayer.addChild(m);
            }
            for (let i = 0; i < this.lightMeshes.length; i++) {
                const mesh = this.lightMeshes[i], spec = this.specMeshes[i];
                const L = lights[i];
                if (!L) { mesh.visible = false; if (spec) spec.visible = false; continue; }
                const isPlayer = i === playerIdx;
                let radius = L.r2, g = 1, dg = 0;
                if (L.flicker && config.flicker > 0) { const f = this.flicker(L, L.seed !== undefined ? L.seed : i, t); radius = f.radius; g = f.gain; dg = f.green; }
                let inner;
                if (isPlayer) {
                    // 玩家视野：清晰半径 → 视野极限两段衰减，按 CL 当前半径 / 参数半径等比缩放
                    const k = L.r2 / PLAYER_BASE_RADIUS;
                    radius = Math.max(1, config.playerOuter * k);
                    inner = Math.min(0.95, Math.max(0, config.playerInner * k / radius));
                } else {
                    if (!L.abs) radius *= rscale;              // 火光半径是参数里的绝对值
                    inner = Math.min(0.95, L.r1 / radius);
                }
                // setEventGlow 可单独指定衰减指数/灯光高度/灯下光斑，没指定的用插件参数
                const fo = L.falloff !== undefined ? L.falloff : config.falloff;
                const lh = L.height !== undefined ? L.height : hgt;
                const ls = L.shine !== undefined ? L.shine : shine;
                const u = mesh.shader.uniforms;
                u.uColor[0] = L.color[0]; u.uColor[1] = Math.min(1, Math.max(0, L.color[1] + dg)); u.uColor[2] = L.color[2];
                u.uShape[0] = inner;
                u.uShape[1] = L.bright * config.core;
                // 玩家光是夜视范围：不按悬空的灯聚光、不提亮、不加灯下光斑
                u.uShape[2] = isPlayer ? Math.max(1, config.playerDrop) : fo;
                u.uShape[3] = g * (isPlayer ? Math.max(0, config.playerGain) * 0.5 : gain * (L.k !== undefined ? L.k : 1));
                u.uHeight = isPlayer ? 0 : lh / radius;
                u.uTail = isPlayer ? Math.min(1, Math.max(0, config.playerTail)) : 0;
                const B = !isPlayer && L.beam;                 // 网格是复用的，不是光束的灯要清零
                u.uBeam[0] = B ? B[0] : 0; u.uBeam[1] = B ? B[1] : 0; u.uBeam[2] = B ? B[2] : 0; u.uBeam[3] = B ? B[3] : 0;
                u.uBeamSoft[0] = B ? B[4] : 0; u.uBeamSoft[1] = B ? B[5] : 0; u.uBeamSoft[2] = B ? B[6] : 0; u.uBeamSoft[3] = B ? B[7] : 1;
                u.uBeamStart = B ? B[8] : 0;
                const rect = directionRect(L.dir, radius);
                if (rect) { u.uClip[0] = rect[0] / radius; u.uClip[1] = rect[1] / radius; u.uClip[2] = rect[2] / radius; u.uClip[3] = rect[3] / radius; }
                else { u.uClip[0] = -2; u.uClip[1] = -2; u.uClip[2] = 2; u.uClip[3] = 2; }
                u.uStyle[0] = style[0]; u.uStyle[1] = style[1];
                mesh.visible = true;
                mesh.position.set(L.x * res, L.y * res);
                mesh.scale.set(radius * res);
                if (spec) {
                    spec.visible = ls > 0 && lh > 0 && !isPlayer && !L.beam;   // 光束不加灯下光斑
                    if (spec.visible) {
                        // 光斑在 2.6 倍高度外已不到 1%，四边形只画到那里
                        const sr = Math.min(radius, lh * 2.6);
                        const s = spec.shader.uniforms;
                        s.uColor.set(u.uColor);
                        s.uShape[0] = u.uShape[0]; s.uShape[2] = fo; s.uShape[3] = g * ls * (L.k !== undefined ? L.k : 1);
                        s.uClip.set(u.uClip);
                        s.uHeight = u.uHeight; s.uScaleR = sr / radius;
                        s.uStyle[0] = 0; s.uStyle[1] = style[1];
                        spec.position.set(L.x, L.y);
                        spec.scale.set(sr);
                    }
                }
            }
            // 自定义矩形光（addLightMaskDrawer）
            const rects = recorder.rects;
            while (this.rectSprites.length < rects.length) {
                const s = new PIXI.Sprite(PIXI.Texture.WHITE);
                s.blendMode = PIXI.BLEND_MODES.ADD;
                this.rectSprites.push(s); this.lightRoot.addChild(s);
            }
            for (let i = 0; i < this.rectSprites.length; i++) {
                const s = this.rectSprites[i], R = rects[i];
                if (!R) { s.visible = false; continue; }
                s.visible = true;
                s.position.set(R.x * res, R.y * res);
                s.width = R.w * res; s.height = R.h * res;
                s.tint = (Math.round(R.color[0] * 255) << 16) | (Math.round(R.color[1] * 255) << 8) | Math.round(R.color[2] * 255);
                s.alpha = R.color[3] * 0.5;
            }
            renderer.render(this.lightRoot, { renderTexture: this.rt, clear: true });
        }
        destroy() {
            if (this.rt) this.rt.destroy(true);
            this.view.destroy({ children: true });
            this.lightRoot.destroy({ children: true });
        }
    }

    //-------------------------------------------------------------------------
    // 火光辅助：子弹是否还在烧、累加进合并格
    //-------------------------------------------------------------------------
    // 外部火源：不是 QJ 子弹的火(高草着火这种自己画火苗的)登记一个函数，画光罩时调用 fn(add)；
    // add(x, y, radius, gain, color) 的 x/y 是地图像素，radius 不填 = 火光半径，gain 再乘火光亮度，color 不填 = 火光颜色
    const fireSources = new Set();
    function addFireSource(fn) { if (typeof fn === 'function') fireSources.add(fn); }
    function removeFireSource(fn) { fireSources.delete(fn); }
    function burning(b) {
        if (!b || b.dead || b._fireQuenched || b._mistSpent || !b.data) return false;
        // 刀光还没扫到的火雾只是占位判定（同 ex_fireHeat.remaining）
        return !(b.data.mistElement === 'fire' && b.time < b.data.mistAppear);
    }
    // (x, y) 是地图像素坐标。flat = 平铺光型（不聚光、没有光心和光斑）：单独成格，不和普通火合并
    function addGlow(cells, x, y, radius, gain, col, flat) {
        const cell = Math.max(8, config.fireMerge);
        const id = (Math.floor(x / cell) + 4096) * 16384 + Math.floor(y / cell) + 4096 + (flat ? 0x40000000 : 0);
        let c = cells.get(id);
        if (!c) {
            c = { n: 0, w: 0, gmax: 0, k: 0, mx: 0, my: 0, sx: 0, sy: 0, r: 0, cr: 0, cg: 0, cb: 0,
                L: { x: 0, y: 0, r1: 0, r2: 0, color: [0, 0, 0, 1], flicker: true, bright: flat ? 0 : 0.25, dir: 0,
                    k: 0, abs: true, seed: id % 997, id } };
            if (flat) { c.L.falloff = 1; c.L.height = 0; c.L.shine = 0; }
            cells.set(id, c);
        }
        if (c.n === 0) c.w = c.gmax = c.sx = c.sy = c.r = c.cr = c.cg = c.cb = 0;
        c.n++; c.w += gain; if (gain > c.gmax) c.gmax = gain;
        c.sx += x * gain; c.sy += y * gain;
        c.cr += col[0] * gain; c.cg += col[1] * gain; c.cb += col[2] * gain;
        if (radius > c.r) c.r = radius;
    }
    // 激光（QJ.MPMZ.Laser，如辣椒喷火）：lineList 是折线各点的屏幕坐标，沿线每隔约 0.75 个半径放一团光，最多 12 团
    function addBeam(cells, line, radius, gain, col, flat) {
        const ox = $gameMap.displayX() * $gameMap.tileWidth(), oy = $gameMap.displayY() * $gameMap.tileHeight();
        const step = Math.max(16, radius * 0.75);
        let left = 12;
        for (let i = 1; i < line.length && left > 0; i++) {
            const a = line[i - 1], b = line[i];
            const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
            for (let j = i === 1 ? 0 : 1; j <= n && left > 0; j++, left--) {
                const t = j / n;
                addGlow(cells, a[0] + (b[0] - a[0]) * t + ox, a[1] + (b[1] - a[1]) * t + oy, radius, gain, col, flat);
            }
        }
    }

    //-------------------------------------------------------------------------
    // 接到 CL 的 Lightmask 原型（CL 的类在闭包里，经实例原型取得；HalfRes/EffectOnEvent 同法）
    //-------------------------------------------------------------------------
    let proto = null, saved = null, enabled = true;

    function install(p) {
        if (proto) return;
        proto = p;
        saved = { _createBitmap: p._createBitmap, _updateMask: p._updateMask, _addSprite: p._addSprite };
        apply();
    }
    function apply() {
        const prev = saved;
        proto._createBitmap = function() {
            this._maskBitmap = new MaskRecorder(MASK_W, MASK_H);
        };
        // CL 每次重绘调用 _addSprite(-padding, 0, 光罩)：换成放 GPU 光罩的容器
        proto._addSprite = function(x1, y1, bitmap) {
            if (!(bitmap instanceof MaskRecorder)) return prev._addSprite.apply(this, arguments);
            this._clFxRedrew = true;                       // 维持 EffectOnEvent 的「本帧已重绘」信号
            const gpu = this._gpuMask || (this._gpuMask = new GpuMask());
            gpu.view.position.set(x1, y1);
            this._sprites.push(gpu.view);
            this.addChild(gpu.view);
        };
        proto._updateMask = function() {
            if (!(this._maskBitmap instanceof MaskRecorder)) this._createBitmap();
            this._clFxForceRedraw = true;                  // 半分辨率补丁的隔帧重绘失效：每帧都记录
            prev._updateMask.call(this);
            const gpu = this._gpuMask;
            if (gpu && this._sprites.includes(gpu.view)) gpu.update(this._maskBitmap);
        };
    }
    function restore() {
        Object.assign(proto, saved);
    }

    const _createLightmask = Spriteset_Map.prototype.createLightmask;
    Spriteset_Map.prototype.createLightmask = function() {
        _createLightmask.call(this);
        if (this._lightmask) {
            install(Object.getPrototypeOf(this._lightmask));
            if (enabled) this._lightmask._createBitmap();
        }
    };

    window.ShiroinGpuLighting = {
        config,
        MaskRecorder,
        setEventGlow,
        setBulletGlow,
        fadeBulletGlow,
        fadeEventGlow,
        isMapDark,
        addFireSource,
        removeFireSource,
        get enabled() { return enabled; },
        setEnabled(on) {
            on = !!on;
            if (!proto || on === enabled) { enabled = on; return; }
            enabled = on;
            const lm = SceneManager._scene && SceneManager._scene._spriteset && SceneManager._scene._spriteset._lightmask;
            if (lm) {
                for (let i = lm._sprites.length - 1; i >= 0; i--) lm.removeChild(lm._sprites[i]);
                lm._sprites.length = 0;
            }
            if (on) apply(); else restore();
            if (lm) lm._createBitmap();
        },
    };

    //-------------------------------------------------------------------------
    // 测试模式：F10 切换新版 / 原版，左上角提示（只用于对比，正式版不生效）
    //-------------------------------------------------------------------------
    let label = null, labelTimer = 0;
    function showLabel(text) {
        if (!label) {
            label = document.createElement('div');
            label.style.cssText = 'position:fixed;left:12px;top:12px;z-index:100000;padding:6px 12px;' +
                'background:rgba(0,0,0,0.72);color:#fff;font:bold 16px sans-serif;border-radius:6px;' +
                'pointer-events:none;transition:opacity 0.3s;';
            document.body.appendChild(label);
        }
        label.textContent = text;
        label.style.opacity = '1';
        clearTimeout(labelTimer);
        labelTimer = setTimeout(() => { label.style.opacity = '0'; }, 2000);
    }
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'F10' || e.repeat || !Utils.isOptionValid('test')) return;
        e.preventDefault();
        window.ShiroinGpuLighting.setEnabled(!enabled);
        showLabel(enabled ? '灯光：GPU 新版' : '灯光：原版 CL（半分辨率）');
    });

    // 运行中载入（测试用）：当前地图已经有光罩时立刻接管
    const lm = typeof SceneManager !== 'undefined' && SceneManager._scene && SceneManager._scene._spriteset && SceneManager._scene._spriteset._lightmask;
    if (lm) {
        install(Object.getPrototypeOf(lm));
        lm._createBitmap();
    }
})();
