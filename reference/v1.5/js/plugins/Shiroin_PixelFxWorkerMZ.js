/*:
 * @target MZ
 * @plugindesc [原型 v0.3 / QJ moveF] PixelFX Ripples / Flame pillar / Freeze / Midas / Soul rise / Respawn beam / Heavy landing / Life steal / Warp in / Warp out / Ice spikes / Ice crust / Ice frost / Water ice / Puddle / Toxic puddle / Electric net / Lightning strike / Thunderclap：Worker 边播边录缓存 + 实时预算调度
 * @author Shiroin
 * @base QJ-MapProjectileMZ
 * @orderAfter QJ-MapProjectileMZ
 * @help
 * 默认不播放特效，不启动 Worker；无需 npm、网络或 OffscreenCanvas。
 * 依赖随附 js/libs/pixelfx-worker/worker-source.js（对照模式另用 runtime.js）。
 *
 * ShiroinPixelFX.play("water", "ripples", {x:500,y:600,density:1,wind:10,direction:90});
 * ShiroinPixelFX.play("fire", "flame-pillar", {eventId:-1,repeat:true,priority:5});
 * ShiroinPixelFX.set("fire", {density:2,direction:30,wind:20});
 * ShiroinPixelFX.stop("fire");  ShiroinPixelFX.stopAll();
 * ShiroinPixelFX.fadeOut("cg", 60); // play() 播的屏幕特效用 60 帧淡出，淡完自动停止
 * play() 的 zIndex：同一图层的屏幕特效按它叠放（大的在上），不看谁的第一帧先录好
 * ShiroinPixelFX.prewarm("flame-pillar", {density:2}); // 地图空闲时预先录好
 * ShiroinPixelFX.clearCache(); ShiroinPixelFX.demo(); ShiroinPixelFX.stats();
 * ShiroinPixelFX.room(); // 还能再开几个特效（上限 maxInstances=256，满了 play/shoot 会抛错）
 *
 * 挂在 QJ 子弹上（跟随子弹的 position/moveType，按子弹的 z 层与角色前后遮挡）：
 * const b = ShiroinPixelFX.shoot("flame-pillar", {repeat:true}, {
 *     position:[['P'],['P']], moveType:['S',3], z:'E', existData:[], collisionBox:['C',8]});
 * 或手写 QJ.MPMZ.Shoot({img:['PFX','ripples',{density:2}], ...其余 QJ 参数,
 *     moveF:[[1,0,QJ.MPMZ.tl.pixelFxMove]]});   // 需要这一条 moveF
 * set/stop/bullet 可传子弹对象或 id（默认 "qj"+子弹序号）。特效保持直立，
 * x/y 为相对子弹的屏幕偏移；stop() 只停特效，子弹照常；一次性特效播完后
 * 子弹也一起移除需加 removeOnEnd:true。子弹死亡淡出时特效随之淡出。
 * 发射时加 bend:true，之后每帧 ShiroinPixelFX.bend(b, x, y, base, length) 把火往 (x,y) 甩
 * （只改显示，不加录制）。
 *
 * ShiroinPixelFX.play("arrive", "warp-in", {eventId:5, onCharacter:true}); // 3 秒传入
 * ShiroinPixelFX.play("depart", "warp-out", {eventId:5, onCharacter:true}); // 2.6 秒传出
 * ShiroinPixelFX.play("revive", "respawn-beam", {eventId:-1, onCharacter:true}); // 2.5 秒重生光柱
 * 包住角色的特效（freeze）：挂在角色精灵上，按角色当前这一帧的轮廓结冰。
 * ShiroinPixelFX.play("ice", "freeze", {eventId:5, onCharacter:true, hold:true}); // -1 为玩家
 * ShiroinPixelFX.release("ice"); // 冻结状态结束时调用：冰块碎裂、角色解冻，播完自动移除
 * 分三段：结冰（0.5 秒封冰，1.4 秒）→ 保持（2 秒无缝循环）→ 碎裂解冻（1.85 秒）。
 * hold:true 保持到 release()；hold:秒数 保持指定时间；默认 0 = 结冰后直接碎裂。
 * holdWhile:"QJ子弹组名" 该组子弹全部消失时自动 release（任何结束方式都能跟上）。
 * 读档会从保存时的阶段继续（保持中读档直接是冰冻状态）。stop() 为立即移除，不播碎裂。
 * 点金（midas）同样分段：变金（0.25 秒铺满，0.5 秒）→ 保持（扫光、闪点，2 秒无缝循环）→ 两种结局：
 * ShiroinPixelFX.release("gold");          // 金箔从上往下剥落，角色恢复（0.55 秒）
 * ShiroinPixelFX.release("gold", "break"); // 金像裂开、碎成金块，碎块在脚边留 90 帧（共 92 帧）：任何阶段都
 *                                          // 立刻开始；从这一段起隐藏角色本体，播完也不恢复（角色已碎）
 * 冰刺（ice-spikes）不包住角色，同样分段：喷发 → 保持（2 秒无缝循环）→ 白闪碎裂，用法见 shoot + hold/holdWhile。
 * 小冰刺（ice-crust）同样用法，矮小的钝冰晶，用于只冻结不伤害的冰面。
 * tint:[r,g,b] 把色调录进动画（算法同 tone，不走滤镜，每种颜色一份录制）；冰刺、水迹系列支持。
 * look:'名字' 选特效自己的外观（每种外观一份录制）；剑气支持 jade、steel、fire、ice、poison、venomIce、water、thunder，Heavy landing 支持 tilted（0.6 倾斜地面），Disintegrate 支持 golem（石像配色）、asaba（ASABA 配色），Poof 支持 sacabambaspis、mistilteinn。
 * 水迹（puddle）和毒潭（toxic-puddle）是同一片水，毒潭多气泡和毒气；swap(子弹,'toxic-puddle',{tint}) 同时钟无缝切换。
 * 出血（bleeding）挂在角色身上循环：play(id,'bleeding',{eventId, onCharacter:true, recapture:true, seed, holdWhile:'QJ组名'})；
 *   seed 决定伤口落在躯干哪里（每个种子、每个朝向各一份录制，种子少用几个）；recapture:true 角色转向时改读该朝向的站立帧
 *   （任何挂角色的特效都能用）；循环特效带 holdWhile 时该组子弹全部消失后 20 帧淡出。fadeOut(id) 也可用于挂角色的特效。
 * 出血的伤口按身体大小画：45 像素高为 1 倍，最多 2 倍（90 像素高）；更高的身体缩小读取、放大显示（maxBody）。
 * ShiroinPixelFX.body(id) 取挂角色特效读到的身体尺寸 {w,h}（精灵像素），出血滴的血量按它放大。
 * ShiroinPixelFX.reread(id) 按角色现在的样子重读特效的身体，时钟不变、旧的显示到新录制出帧为止；带 recapture 的子弹特效等站姿帧再读。
 * 电网（electric-net）金色俯视圆形电网，同样分段：从圆心铺开 → 保持（2 秒无缝循环）→ 收回圆心炸掉，用法同冰刺。
 * 打架烟（fight-cloud + fight-cloud-front）白色卡通烟团，不断冒出烟团又很快淡掉，两层同种子同时发射，中间夹头像：爆开 0.5 秒 → 保持（2.4 秒无缝循环）→ 散开 0.9 秒；
 * fight-pop 是冒头时头像周围飞出的小烟团和星星（一次性 1 秒，seed 取几个、随机 flip）；
 * release 会立刻切到散开，要无缝就在循环回到开头时放手，见 QJ.MPMZ.tl.ex_fightCloud。
 * 云中雷击（cloud-strike）是同款闪电的蓝色短版，按云到目标的距离缩放。
 * 雷击（lightning-strike）没有前摇，第一帧就落地；雷暴（thunderclap）0.1 秒后炸开，thunderclap-floor 是它留在地面的部分，放事件下层，同种子同镜像。
 * 霜面（ice-frost）只有地面的霜：until:秒数 让它播到那里停住，set(子弹,{until}) 往后推，霜就随进度生长。
 * 水面冰格（water-ice）俯视一格半透明的冰：seed=列+4×行 取花纹，release 融化，击碎用 water-ice-break；顶面透明，所以厚度是另一个特效 water-ice-edge（seed=列），只留在南边没有冰的格子下面。
 * M³ 触手（m3-tendrils + m3-tendrils-front）：「不可名状的M³」远程攻击，M³ 的近黑紫配色 + 外描边 + 毛边（不发光）。玩家脚下 0.3 秒
 *   张开一滩影子（预警），0.62 秒起一圈触手冒出来，1.05 秒一齐抽向中心（伤害在这时结算），之后扭动、沉回，3.2 秒播完。
 *   两层同种子、同一帧发射（同黑洞）：m3-tendrils 放角色下面（z:'E'：池子、后半圈），m3-tendrils-front 放角色上面（z:3.5：前半圈、
 *   飞溅的墨滴），scale:1（特效像素 = 角色像素，和 M³ 行走图一样大）；种子决定触手站位和动作，每个种子一份录制。
 * M³ 影子（m3-shadow）：85 号护甲，M³ 潜伏在玩家影子里：代替脚下影子的一滩影子，长着 M³ 的竖瞳主眼（会眨眼、左右瞟）和几只开合的小眼，
 *   6 秒无缝循环；scale:1，挂在跟着玩家的子弹上，原点 = 原影子锚点（脚底往上 6），池子中心再往下 4。用法见 QJ.MPMZ.tl.ex_m3ServantSync。
 * 熔岩喷泉（lava-geyser）俯视熔浆喷发，开始后 1 秒喷出，3.6 秒播完，地图玩法见 QJ.MPMZ.tl.ex_lavaGeyser。
 * shoot 的 flip:true 水平镜像，共用同一份录制；z 为数字时 ySort:true 按子弹的 y 与角色前后遮挡。
 * shoot 的 rotate:true 让特效跟着子弹的 imgRotation 转（默认保持直立），比如彗星的尾巴。
 * clip:像素 只显示特效原点右边这么远（特效像素，显示时裁，不另录），比如被墙挡住的血激光（blood-laser）。
 * 血狩的 blood-orb / blood-laser / blood-splash / blood-burst 支持 look:'lv1'~'lv10'（吸了多少血：血球大小、血柱粗细）。
 * path:[[x,y],…] 挂子弹时把特效沿这条折线弯过去显示（特效像素、从原点起、+x 是特效画的朝向；显示时做，不另录），比如追踪拐弯的血激光；可和 clip 一起用。
 * shoot 的 heading:角度（0 向右、90 向下）让立在地上的特效朝这个方向走：x 轴贴着路径、按地面倾斜 tilt（默认 0.6）压缩，
 * 高度方向保持竖直。显示时做，不影响录制，一份录制可以用于任意角度。特效要画成朝右的侧视。
 * shoot/play 的 prepare:true 先录制不显示，ShiroinPixelFX.startPrepared([id,…]) 让几个特效在同一帧一起出现。
 * rate:1.5 让这一个实例按 1.5 倍速播放（0.05~4），和其他实例共用同一份录制，不多占内存。
 * fadeIn:帧数 从第一帧画面出来起淡入（shoot 挂子弹、play 都可用；子弹自己的死亡淡出照常叠加）。
 * 时间钟表（time-clock）：84 号怀表脚底平躺的钟表，Time stop 只取表盘和指针，每跳一帧（10 帧/秒录 48 帧），件数用 rate 换速。
 * to:[x,y] 只有 gate-absorb 用：门洞中心相对角色精灵锚点的位置，吸附到 8 像素一档，每档一份录制。
 * palette:['#暗','#…','#亮'] 换掉特效的主色阶，每种配色一份录制；用了 fit(o.palette) 的特效都支持。
 * 开始时读一次角色当前帧（不逐帧读），冻结期间请让角色停在同一帧（停止步行动画）。
 * onCharacter 时默认 scale:1（特效像素=角色像素），x/y 为相对脚底的偏移。
 * 挂在子弹上或 play 不挂角色时，用 actorFrom:事件ID 指定读哪个角色，省略则用 pixelfx 自带小人。
 *
 * 边播边录：同一组模拟参数第一次播放时由 Worker 实时生成并把每帧存成纹理，
 * 之后再播同一组参数（重播、循环、多个实例同时播）直接放缓存，不占 CPU。
 * 模拟参数 density/direction/wind/seed/light 按 config.quantize 吸附到档位，
 * 相近的请求共用一份录制；x/y/scale/eventId 与缓存无关，可随意改。
 * 播放中途 set() 改了模拟参数：该实例无缝转为 Worker 实时生成（保留已有粒子）；
 * 一次性特效 repeat 到下一轮时按新参数重新走缓存，循环特效则保持实时到结束。
 * Worker 每批最多用 config.workerBudgetMs 毫秒（主线程模式用 config.budgetMs），按 priority 从高到低分配；超出预算的
 * 实例这一批先停在已有画面上，不会拖慢游戏主循环。
 * 缓存按最近使用淘汰，上限 config.cacheMB（纹理数据，显存另有同量一份）。
 *
 * density 0..3：涟漪出生率（9 档）/火柱周围粒子数量倍率，0 不移除主体和旧粒子。
 * direction -360..360：0 向上，90 向右；涟漪为风向（俯视压缩）；火柱为喷射方向。
 * wind -80..80：像素/秒；涟漪沿 direction 漂移，火柱为水平风（正数向右）。
 * eventId -1 跟随玩家，正数跟随当前地图事件；省略则为屏幕坐标 x/y。
 * 跟随时 x/y 是屏幕偏移；scale 默认 2。火柱默认只播一次，repeat:true 重播。
 * priority -100..100：预算不够时数值大的先生成。
 * 每效果一颗无碰撞 QJ 子弹，由 moveF 更新，共享一个 Worker。仅地图场景可播放。
 * 菜单冻结后继续；换图销毁实例但保留缓存；读档按保存参数从头播放。
 * ShiroinPixelFX.reclaim(); // 换图后调用（21 号公共事件）：丢掉最近两次调用都没播过的录制，并回收闲置显存
 * pause(true/false) 暂停全部；bullet(id).data.paused 可单独暂停，均可保存。
 * 250ms 生命周期检查只清理/重建，不推进动画；不包装任何全局方法。
 * 模式默认 worker；setMode("main") 仅用于性能对照，显式切换会清空效果。
 * Worker 失败会关闭效果并报告错误，不自动转到主线程造成卡顿。
 * 完整说明：js/plugin-docs/Shiroin_PixelFxWorkerMZ.md
 *
 * @command Play
 * @text 播放特效
 * @arg id
 * @text 实例ID
 * @default fx1
 * @arg effect
 * @text 特效
 * @type select
 * @option Ripples
 * @value ripples
 * @option Flame pillar
 * @value flame-pillar
 * @option Freeze（需 onCharacter 或 actorFrom）
 * @value freeze
 * @option Midas（需 onCharacter 或 actorFrom）
 * @value midas
 * @option Respawn beam
 * @value respawn-beam
 * @option Warp in
 * @value warp-in
 * @option Warp out
 * @value warp-out
 * @option Heavy landing
 * @value heavy-landing
 * @option Disintegrate（需 onCharacter 或 actorFrom）
 * @value disintegrate
 * @option Gate absorb（星之门吸入，需 actorFrom 和 to）
 * @value gate-absorb
 * @option Poof
 * @value poof
 * @option Big explosion（爆炸与烟，放事件上层）
 * @value big-explosion
 * @option Big explosion pit（火坑，放事件下层）
 * @value big-explosion-pit
 * @option Explosion burst（只有爆炸，无烟无火坑）
 * @value explosion-burst
 * @option Meteor flight（陨石飞行，循环，随子弹移动）
 * @value meteor-flight
 * @option Meteor shock（陨石音爆环）
 * @value meteor-shock
 * @option Meteor splash（陨石落水）
 * @value meteor-splash
 * @option Arcane implosion（爆破魔法蓄能）
 * @value arcane-implosion
 * @option Arcane burst（爆破魔法爆发，纯能量）
 * @value arcane-burst
 * @option Ball lightning（电浆弹，循环，随子弹移动）
 * @value ball-lightning
 * @option Charge burst（雷暴爆发）
 * @value charge-burst
 * @option Water orb（水球，汇聚成球后循环）
 * @value water-orb
 * @option Water orb fly（水球飞行，direction 为飞行方向，随子弹移动）
 * @value water-orb-fly
 * @option Water orb burst（水球破裂）
 * @value water-orb-burst
 * @option Philosopher shard（贤者之石碎片，64 号图标造型，悬浮循环）
 * @value philo-shard
 * @option Philosopher molten（贤者之石液态锥体：勉强维持碎片外形的液体，悬浮循环；philo-liquid 的 in 从它第 0 帧接上）
 * @value philo-molten
 * @option Philosopher liquid（贤者之石熔液：in 液态锥体一分为七、绕圈后汇成液体球，hold 循环；需 hold:true，look:'rubedo' 为红化后）
 * @value philo-liquid
 * @option Elixir Rubrum（红髓液药瓶，532 号图标造型，悬浮循环）
 * @value elixir-rubrum
 * @option Elixir bottle（空瓶接熔液：in 拿出空瓶，hold 静止空瓶需 hold:true，release 后液体球落下像果冻一样被吸进瓶内、红化、塞瓶塞，接 Elixir Rubrum；look:'drop60'=球在瓶上方多少像素）
 * @value elixir-bottle
 * @option Ripple thrust（穿刺波纹，陆地）
 * @value ripple-thrust
 * @option Ripple thrust water（穿刺波纹，水面）
 * @value ripple-thrust-water
 * @option Water geyser（水下爆炸的水柱）
 * @value water-geyser
 * @option Water plunge（东西跌入水里）
 * @value water-plunge
 * @option Water emerge（东西从水里探出来）
 * @value water-emerge
 * @option Water dive（大家伙下潜和浮出，支配者和触手）
 * @value water-dive
 * @option Lava plunge（东西落进熔浆）
 * @value lava-plunge
 * @option Black hole（黑洞下层，循环，循环段要是 1.2 秒的整数倍）
 * @value black-hole
 * @option Black hole front（黑洞上层，和下层同时放）
 * @value black-hole-front
 * @option Dark explosion（真空内爆）
 * @value dark-explosion
 * @option Void bolt（暗弹，循环，随子弹移动）
 * @value void-bolt
 * @option Void burst（暗弹爆开）
 * @value void-burst
 * @option Devourer hole（恶魔猫黑洞炮，循环，随子弹移动）
 * @value devourer-hole
 * @option Devourer burst（黑洞炮爆炸）
 * @value devourer-burst
 * @option Death corona（死亡日冕，可独立播放）
 * @value death-corona
 * @option Priestess sigil（大门登场的地面法阵，look: fallen/pure）
 * @value priestess-sigil
 * @option Priestess gate（大门两段式升起，需 actorFrom，look: fallen/pure）
 * @value priestess-gate
 * @option Shadow greatsword（暗影大剑，循环）
 * @value shadow-greatsword
 * @option Shadow greatsword floor（暗影大剑的地面，循环）
 * @value shadow-greatsword-floor
 * @option Sealing swords（光之护封剑，三把光剑+星芒，循环）
 * @value sealing-swords
 * @option Light sword（单把光剑，原点=护手中心，direction=剑身朝向，look:'L88'=剑长，循环）
 * @value light-sword
 * @option Light charge（光剑蓄力解放：光粒子凝到剑身上，REL=1.6 秒爆光，direction/look 同 Light sword）
 * @value light-charge
 * @option Light charge core（Light charge 的实心光球单独一层，放角色下方，与 Light charge 同参数同时发射）
 * @value light-charge-core
 * @option Light slash（光剑在倾斜地面上挥过 300° 的刀光，身前那半，look:'R' 顺时针 / 'L' 逆时针，原点=护手中心，按 2 倍播放）
 * @value light-slash
 * @option Light slash back（Light slash 身后那半，放角色下方，与 Light slash 同参数同时发射）
 * @value light-slash-back
 * @option Light sword burst（Light sword 碎成光粒子消散，同参数同原点，接在光剑后面）
 * @value light-sword-burst
 * @option Light scar（光之剑痕：伤口漏出 Sunburst 光芒、越闪越快，2 秒时炸开，原点=伤口中心，画成水平的、rotate 转角度）
 * @value light-scar
 * @option Portal（平铺在地面的空间碎裂裂缝，循环，放 E 层）
 * @value portal
 * @option Portal shards（裂缝上方悬浮的晶片，循环，放 W 层，与 Portal 同时发射）
 * @value portal-shards
 * @option Portal close（裂缝收缩消失，look:'k帧号' 接循环，用 ex_riftPortalEnter 调用）
 * @value portal-close
 * @option Portal shards close（晶片被吸进裂缝，与 Portal close 同时）
 * @value portal-shards-close
 * @option Blink sink（角色被拽进脚下裂缝，需 onCharacter）
 * @value blink-sink
 * @option Fight cloud（打架烟，白色卡通烟团：爆开→循环→散开，头像夹在它和前层之间）
 * @value fight-cloud
 * @option Fight cloud front（打架烟的前两排烟团和甩出的小烟团，与 Fight cloud 同时发射）
 * @value fight-cloud-front
 * @option Fight pop（打架烟里冒头时飞出的小烟团和星星，一次性 1 秒）
 * @value fight-pop
 * @option Legend flare（史诗掉落闪光，循环）
 * @value legend-flare
 * @option Legend halo（图标轮廓光，需 icon 选项）
 * @value legend-halo
 * @option Legend shine（图标扫光与星芒，循环，需 icon 选项）
 * @value legend-shine
 * @option Crimson flame（图标整个轮廓燃烧的亮红火焰，循环，需 icon 选项）
 * @value crimson-flame
 * @option Crimson burst（红色火焰炸开，火花四溅）
 * @value crimson-burst
 * @option Dissolve burn（图标从下往上烧成灰，需 icon 选项）
 * @value dissolve-burn
 * @option Sword scar（灼热剑痕，一道一层，循环）
 * @value sword-scar
 * @option Fork wave（真红落刃的小剑气，循环，随子弹移动）
 * @value fork-wave
 * @option Scatter wave（米斯特汀散射剑气）
 * @value scatter-wave
 * @option Spin slash（米斯特汀回旋斩的刀光）
 * @value spin-slash
 * @option Spin cut（回旋斩的切割）
 * @value spin-cut
 * @option Cross cut（横砍命中的交叉斩线）
 * @value cross-cut
 * @option Cross sparks（交叉斩线交点迸发的火花）
 * @value cross-sparks
 * @option Spin ring（回旋斩的冲击环）
 * @value spin-ring
 * @option Spin whirl（回旋斩残留的旋涡）
 * @value spin-whirl
 * @option Fork crack（真红落刃的放射裂缝）
 * @value fork-crack
 * @option Force wave（裂地波，循环，随子弹移动）
 * @value force-wave
 * @option Force wave spray（裂地波掀起的浪花，随子弹移动）
 * @value force-wave-spray
 * @option Force wave wake（裂地波留在水面的尾迹）
 * @value force-wave-wake
 * @option Force wave ground（裂地波掀起的碎石和尘土，随子弹移动）
 * @value force-wave-ground
 * @option Force wave burst（裂地波破土）
 * @value force-wave-burst
 * @option Force wave scar（裂地波留下的地痕）
 * @value force-wave-scar
 * @option Sword wave（剑气，循环，随子弹移动）
 * @value sword-wave
 * @option Sword wave end（剑气消散）
 * @value sword-wave-end
 * @option Fireball（火球，循环，随子弹移动）
 * @value fireball
 * @option Fireball burst（火球爆开）
 * @value fireball-burst
 * @option Meteor impact（陨石撞击，放事件上层）
 * @value meteor-impact
 * @option Meteor impact pit（陨石坑，放事件下层）
 * @value meteor-impact-pit
 * @option Gold ring
 * @value gold-ring
 * @option Ice spikes
 * @value ice-spikes
 * @option Ice crust
 * @value ice-crust
 * @option Ice frost
 * @value ice-frost
 * @option Water ice
 * @value water-ice
 * @option Water ice break
 * @value water-ice-break
 * @option Water ice edge
 * @value water-ice-edge
 * @option Puddle
 * @value puddle
 * @option Toxic puddle
 * @value toxic-puddle
 * @option Bleeding（出血伤口，循环，需 onCharacter，建议 recapture）
 * @value bleeding
 * @option Electric net（金色圆形电网）
 * @value electric-net
 * @option Lightning strike（瞬发金色雷击，放事件上层）
 * @value lightning-strike
 * @option Cloud strike（从云劈下的蓝色短雷击）
 * @value cloud-strike
 * @option Thunderclap（雷暴，放事件上层）
 * @value thunderclap
 * @option Thunderclap floor（雷暴地面，放事件下层）
 * @value thunderclap-floor
 * @option Tornado
 * @value tornado
 * @option Fire tornado
 * @value fire-tornado
 * @option Blizzard vortex
 * @value blizzard-vortex
 * @option Soul rise
 * @value soul-rise
 * @option Life steal
 * @value life-steal
 * @default ripples
 * @arg options
 * @text 参数JSON
 * @type multiline_string
 * @default {"x":500,"y":600,"density":1,"direction":0,"wind":0,"scale":2}
 * @command Set
 * @text 修改运行中参数
 * @arg id
 * @default fx1
 * @arg options
 * @text 参数JSON
 * @type multiline_string
 * @default {"density":2,"direction":30,"wind":20}
 * @command Stop
 * @text 停止特效
 * @arg id
 * @default fx1
 * @command StopAll
 * @text 停止全部特效
 * @command Prewarm
 * @text 预先录制
 * @arg effect
 * @text 特效
 * @type select
 * @option Ripples
 * @value ripples
 * @option Flame pillar
 * @value flame-pillar
 * @option Freeze（需 eventId 或 actorFrom）
 * @value freeze
 * @option Midas（需 eventId 或 actorFrom）
 * @value midas
 * @option Respawn beam
 * @value respawn-beam
 * @option Warp in
 * @value warp-in
 * @option Warp out
 * @value warp-out
 * @option Heavy landing
 * @value heavy-landing
 * @option Disintegrate（需 onCharacter 或 actorFrom）
 * @value disintegrate
 * @option Gate absorb（星之门吸入，需 actorFrom 和 to）
 * @value gate-absorb
 * @option Poof
 * @value poof
 * @option Big explosion（爆炸与烟，放事件上层）
 * @value big-explosion
 * @option Big explosion pit（火坑，放事件下层）
 * @value big-explosion-pit
 * @option Explosion burst（只有爆炸，无烟无火坑）
 * @value explosion-burst
 * @option Meteor flight（陨石飞行，循环，随子弹移动）
 * @value meteor-flight
 * @option Meteor shock（陨石音爆环）
 * @value meteor-shock
 * @option Meteor splash（陨石落水）
 * @value meteor-splash
 * @option Arcane implosion（爆破魔法蓄能）
 * @value arcane-implosion
 * @option Arcane burst（爆破魔法爆发，纯能量）
 * @value arcane-burst
 * @option Ball lightning（电浆弹，循环，随子弹移动）
 * @value ball-lightning
 * @option Charge burst（雷暴爆发）
 * @value charge-burst
 * @option Water orb（水球，汇聚成球后循环）
 * @value water-orb
 * @option Water orb fly（水球飞行，direction 为飞行方向，随子弹移动）
 * @value water-orb-fly
 * @option Water orb burst（水球破裂）
 * @value water-orb-burst
 * @option Philosopher shard（贤者之石碎片，64 号图标造型，悬浮循环）
 * @value philo-shard
 * @option Philosopher molten（贤者之石液态锥体：勉强维持碎片外形的液体，悬浮循环；philo-liquid 的 in 从它第 0 帧接上）
 * @value philo-molten
 * @option Philosopher liquid（贤者之石熔液：in 液态锥体一分为七、绕圈后汇成液体球，hold 循环；需 hold:true，look:'rubedo' 为红化后）
 * @value philo-liquid
 * @option Elixir Rubrum（红髓液药瓶，532 号图标造型，悬浮循环）
 * @value elixir-rubrum
 * @option Elixir bottle（空瓶接熔液：in 拿出空瓶，hold 静止空瓶需 hold:true，release 后液体球落下像果冻一样被吸进瓶内、红化、塞瓶塞，接 Elixir Rubrum；look:'drop60'=球在瓶上方多少像素）
 * @value elixir-bottle
 * @option Ripple thrust（穿刺波纹，陆地）
 * @value ripple-thrust
 * @option Ripple thrust water（穿刺波纹，水面）
 * @value ripple-thrust-water
 * @option Water geyser（水下爆炸的水柱）
 * @value water-geyser
 * @option Water plunge（东西跌入水里）
 * @value water-plunge
 * @option Water emerge（东西从水里探出来）
 * @value water-emerge
 * @option Water dive（大家伙下潜和浮出，支配者和触手）
 * @value water-dive
 * @option Lava plunge（东西落进熔浆）
 * @value lava-plunge
 * @option Black hole（黑洞下层，循环，循环段要是 1.2 秒的整数倍）
 * @value black-hole
 * @option Black hole front（黑洞上层，和下层同时放）
 * @value black-hole-front
 * @option Dark explosion（真空内爆）
 * @value dark-explosion
 * @option Void bolt（暗弹，循环，随子弹移动）
 * @value void-bolt
 * @option Void burst（暗弹爆开）
 * @value void-burst
 * @option Devourer hole（恶魔猫黑洞炮，循环，随子弹移动）
 * @value devourer-hole
 * @option Devourer burst（黑洞炮爆炸）
 * @value devourer-burst
 * @option Death corona（死亡日冕，可独立播放）
 * @value death-corona
 * @option Priestess sigil（大门登场的地面法阵，look: fallen/pure）
 * @value priestess-sigil
 * @option Priestess gate（大门两段式升起，需 actorFrom，look: fallen/pure）
 * @value priestess-gate
 * @option Shadow greatsword（暗影大剑，循环）
 * @value shadow-greatsword
 * @option Shadow greatsword floor（暗影大剑的地面，循环）
 * @value shadow-greatsword-floor
 * @option Sealing swords（光之护封剑，三把光剑+星芒，循环）
 * @value sealing-swords
 * @option Light sword（单把光剑，原点=护手中心，direction=剑身朝向，look:'L88'=剑长，循环）
 * @value light-sword
 * @option Light charge（光剑蓄力解放：光粒子凝到剑身上，REL=1.6 秒爆光，direction/look 同 Light sword）
 * @value light-charge
 * @option Light charge core（Light charge 的实心光球单独一层，放角色下方，与 Light charge 同参数同时发射）
 * @value light-charge-core
 * @option Light slash（光剑在倾斜地面上挥过 300° 的刀光，身前那半，look:'R' 顺时针 / 'L' 逆时针，原点=护手中心，按 2 倍播放）
 * @value light-slash
 * @option Light slash back（Light slash 身后那半，放角色下方，与 Light slash 同参数同时发射）
 * @value light-slash-back
 * @option Light sword burst（Light sword 碎成光粒子消散，同参数同原点，接在光剑后面）
 * @value light-sword-burst
 * @option Light scar（光之剑痕：伤口漏出 Sunburst 光芒、越闪越快，2 秒时炸开，原点=伤口中心，画成水平的、rotate 转角度）
 * @value light-scar
 * @option Portal（平铺在地面的空间碎裂裂缝，循环，放 E 层）
 * @value portal
 * @option Portal shards（裂缝上方悬浮的晶片，循环，放 W 层，与 Portal 同时发射）
 * @value portal-shards
 * @option Portal close（裂缝收缩消失，look:'k帧号' 接循环，用 ex_riftPortalEnter 调用）
 * @value portal-close
 * @option Portal shards close（晶片被吸进裂缝，与 Portal close 同时）
 * @value portal-shards-close
 * @option Blink sink（角色被拽进脚下裂缝，需 onCharacter）
 * @value blink-sink
 * @option Fight cloud（打架烟，白色卡通烟团：爆开→循环→散开，头像夹在它和前层之间）
 * @value fight-cloud
 * @option Fight cloud front（打架烟的前两排烟团和甩出的小烟团，与 Fight cloud 同时发射）
 * @value fight-cloud-front
 * @option Fight pop（打架烟里冒头时飞出的小烟团和星星，一次性 1 秒）
 * @value fight-pop
 * @option Legend flare（史诗掉落闪光，循环）
 * @value legend-flare
 * @option Legend halo（图标轮廓光，需 icon 选项）
 * @value legend-halo
 * @option Legend shine（图标扫光与星芒，循环，需 icon 选项）
 * @value legend-shine
 * @option Crimson flame（图标整个轮廓燃烧的亮红火焰，循环，需 icon 选项）
 * @value crimson-flame
 * @option Crimson burst（红色火焰炸开，火花四溅）
 * @value crimson-burst
 * @option Dissolve burn（图标从下往上烧成灰，需 icon 选项）
 * @value dissolve-burn
 * @option Sword scar（灼热剑痕，一道一层，循环）
 * @value sword-scar
 * @option Fork wave（真红落刃的小剑气，循环，随子弹移动）
 * @value fork-wave
 * @option Scatter wave（米斯特汀散射剑气）
 * @value scatter-wave
 * @option Spin slash（米斯特汀回旋斩的刀光）
 * @value spin-slash
 * @option Spin cut（回旋斩的切割）
 * @value spin-cut
 * @option Cross cut（横砍命中的交叉斩线）
 * @value cross-cut
 * @option Cross sparks（交叉斩线交点迸发的火花）
 * @value cross-sparks
 * @option Spin ring（回旋斩的冲击环）
 * @value spin-ring
 * @option Spin whirl（回旋斩残留的旋涡）
 * @value spin-whirl
 * @option Fork crack（真红落刃的放射裂缝）
 * @value fork-crack
 * @option Force wave（裂地波，循环，随子弹移动）
 * @value force-wave
 * @option Force wave spray（裂地波掀起的浪花，随子弹移动）
 * @value force-wave-spray
 * @option Force wave wake（裂地波留在水面的尾迹）
 * @value force-wave-wake
 * @option Force wave ground（裂地波掀起的碎石和尘土，随子弹移动）
 * @value force-wave-ground
 * @option Force wave burst（裂地波破土）
 * @value force-wave-burst
 * @option Force wave scar（裂地波留下的地痕）
 * @value force-wave-scar
 * @option Sword wave（剑气，循环，随子弹移动）
 * @value sword-wave
 * @option Sword wave end（剑气消散）
 * @value sword-wave-end
 * @option Fireball（火球，循环，随子弹移动）
 * @value fireball
 * @option Fireball burst（火球爆开）
 * @value fireball-burst
 * @option Meteor impact（陨石撞击，放事件上层）
 * @value meteor-impact
 * @option Meteor impact pit（陨石坑，放事件下层）
 * @value meteor-impact-pit
 * @option Gold ring
 * @value gold-ring
 * @option Ice spikes
 * @value ice-spikes
 * @option Ice crust
 * @value ice-crust
 * @option Ice frost
 * @value ice-frost
 * @option Water ice
 * @value water-ice
 * @option Water ice break
 * @value water-ice-break
 * @option Water ice edge
 * @value water-ice-edge
 * @option Puddle
 * @value puddle
 * @option Toxic puddle
 * @value toxic-puddle
 * @option Bleeding（出血伤口，循环，需 onCharacter，建议 recapture）
 * @value bleeding
 * @option Electric net（金色圆形电网）
 * @value electric-net
 * @option Lightning strike（瞬发金色雷击，放事件上层）
 * @value lightning-strike
 * @option Cloud strike（从云劈下的蓝色短雷击）
 * @value cloud-strike
 * @option Thunderclap（雷暴，放事件上层）
 * @value thunderclap
 * @option Thunderclap floor（雷暴地面，放事件下层）
 * @value thunderclap-floor
 * @option Tornado
 * @value tornado
 * @option Fire tornado
 * @value fire-tornado
 * @option Blizzard vortex
 * @value blizzard-vortex
 * @option Soul rise
 * @value soul-rise
 * @option Life steal
 * @value life-steal
 * @default flame-pillar
 * @arg options
 * @text 参数JSON
 * @type multiline_string
 * @default {"density":1,"direction":0,"wind":0}
 * @command Release
 * @text 结束保持（冰冻碎裂）
 * @arg id
 * @default ice
 * @arg ending
 * @text 结局（点金可填 break）
 * @default out
 * @command Demo
 * @text 演示两种特效
 */
(() => {
'use strict';
if (globalThis.ShiroinPixelFX) return;
const pluginName = 'Shiroin_PixelFxWorkerMZ';
const library = new URL('../libs/pixelfx-worker/', document.currentScript.src).href;
// Must match src/runtime.js and src/ripples.js: the game thread never loads the bundle in worker mode.
// actor: the effect wraps a character's silhouette (read from its sprite, see captureActor).
// parts: played as stages, each its own recording: in, then hold (looped while the game keeps it), then out
// (or another ending that release() names).
// A part's fps (the recording's frame spacing) overrides config.fps; play (frames shown per second) defaults to it.
// Recorded at 30 and played at 60, a part runs twice as fast, a fresh frame every game frame, with half the frames.
const EFFECTS = {ripples:{loop:2}, tornado:{loop:2}, 'fire-tornado':{loop:2}, 'blizzard-vortex':{loop:2}, 'heavy-landing':{seconds:1.6}, 'gold-ring':{seconds:2.9}, 'life-steal':{seconds:2.2}, 'flame-pillar':{seconds:5}, 'respawn-beam':{actor:true, screenBeam:true, seconds:2.5},
    'soul-rise':{actor:true, seconds:3.2, maxFps:20, playbackRate:1.3},
    disintegrate:{actor:true, seconds:3.4}, poof:{seconds:1.6},
    // the gate has to take it fast: 30 played at 60 keeps up with the spiral
    'gate-absorb':{actor:true, seconds:1.8, playbackRate:2},
    'warp-in':{actor:true, screenBeam:true, seconds:3}, 'warp-out':{actor:true, screenBeam:true, seconds:2.6},
    freeze:{actor:true, parts:{in:{seconds:1.4, fps:30, play:60}, hold:{loop:2}, out:{seconds:1.5, fps:30, play:60}}},
    // nearly still while it stands, so the hold is recorded at half the rate
    'ice-spikes':{parts:{in:{seconds:46/30, fps:30, play:60}, hold:{loop:2, fps:15}, out:{seconds:47/30, fps:30, play:60}}},
    'ice-crust':{parts:{in:{seconds:46/30, fps:30, play:60}, hold:{loop:2, fps:15}, out:{seconds:47/30, fps:30, play:60}}},
    'ice-frost':{seconds:0.6},
    // stars winking in the hold and a slow thaw need few frames, and there are up to 16 tiles of the pattern to record
    'water-ice':{parts:{in:{seconds:10/30, fps:30}, hold:{loop:2.4, fps:10}, out:{seconds:1, fps:15}}}, 'water-ice-break':{seconds:0.6},
    // one still frame
    'water-ice-edge':{loop:0.1, maxFps:10},
    // every frame of the hold is new lightning, so it wants a real frame rate but no more than 20
    'electric-net':{parts:{in:{seconds:16/30, fps:30}, hold:{loop:2, fps:20}, out:{seconds:16/30, fps:30}}},
    'lightning-strike':{seconds:18/30}, 'cloud-strike':{seconds:18/30}, thunderclap:{seconds:33/30}, 'thunderclap-floor':{seconds:48/30},
    // the blast at full rate; the cloud that climbs and thins afterwards is slow, so half the rate costs half the frames
    'big-explosion':{parts:{in:{seconds:2, fps:30}, out:{seconds:5.2, fps:15}}},
    // the ring sweeps out in its first second; after that only flames and slow cooling
    'big-explosion-pit':{parts:{in:{seconds:1, fps:30}, out:{seconds:6.2, fps:12}}},
    'explosion-burst':{seconds:35/30},
    // a bullet flies far faster than upstream's flames: 30 played at 60 keeps up with it, for the same frames
    'ball-lightning':{parts:{in:{seconds:0.4, fps:30, play:60}, hold:{loop:1.2, fps:30, play:60}}}, 'charge-burst':{seconds:25/30},
    // its wind-up is as long as the spell's and joins the loop; in flight it sloshes fast, so it plays at twice its rate, and at a low rate since each heading has a recording; the sheet tears at 60, what falls afterwards at 30
    'water-orb':{parts:{in:{seconds:37/30, fps:30}, hold:{loop:1.2, fps:30}}},
    // Map051 event 2: the philosopher's stone shard (shown first, on its own); the molten stone splitting into seven and running
    // together (in) into a sphere of liquid (hold, play with hold:true; look 'rubedo' after the reddening); the red marrow potion
    'philo-shard':{loop:3.2}, 'philo-molten':{loop:1.2}, 'philo-liquid':{parts:{in:{seconds:121/30, fps:30}, hold:{loop:2.4, fps:30}}}, 'elixir-rubrum':{loop:2.4},
    // the empty bottle: taken out, held still (hold:true), then (release, on the frame the sphere's loop comes round, the bottle
    // drop px under it) the sphere is sucked in like a jelly, reddens, is corked; Elixir Rubrum takes over on the next frame
    'elixir-bottle':{parts:{in:{seconds:0.5, fps:30}, hold:{loop:0.2, fps:30}, out:{seconds:96/30, fps:30}}},
    'water-orb-fly':{parts:{in:{seconds:8/20, fps:20, play:40}, hold:{loop:16/20, fps:20, play:40}}},
    'water-orb-burst':{parts:{in:{seconds:0.4, fps:30, play:60}, out:{seconds:0.6, fps:30}}},
    'ripple-thrust':{seconds:1}, 'ripple-thrust-water':{seconds:1.8}, 'water-geyser':{seconds:1.7}, 'water-plunge':{seconds:1.6}, 'water-emerge':{seconds:1.3}, 'water-dive':{seconds:1.3},
    // the hole's parts join on the loop's clock: hold it for whole loops; the game strings its two layers on one clock
    'black-hole':{parts:{in:{seconds:0.7, fps:30}, hold:{loop:1.2, fps:30}, out:{seconds:0.4, fps:30}}},
    'black-hole-front':{parts:{in:{seconds:0.7, fps:30}, hold:{loop:1.2, fps:30}, out:{seconds:0.4, fps:30}}},
    'dark-explosion':{parts:{in:{seconds:1.6, fps:15, play:30}, out:{seconds:1.4, fps:10, play:20}}},
    'void-bolt':{parts:{in:{seconds:0.4, fps:30, play:60}, hold:{loop:1.2, fps:30, play:60}}}, 'void-burst':{seconds:0.9},
    'devourer-hole':{parts:{in:{seconds:0.8, fps:30}, hold:{loop:1.2, fps:30}}},
    'devourer-burst':{parts:{in:{seconds:1.2, fps:15, play:30}, out:{seconds:1, fps:10, play:20}}},
    // the sky moves slowly, so 20 is plenty but for the blow; out goes on to rest by itself
    'death-corona':{parts:{in:{seconds:318/60, fps:20}, out:{seconds:54/60, fps:30, then:'rest'}, rest:{seconds:1, fps:20}}},
    // scenery, always on screen on its map: slow enough for a low rate, and the floor moves least of all
    // the Fallen Sanctuary's entrance: its two layers run on one clock, 238 frames
    'priestess-sigil':{seconds:3.96}, 'priestess-gate':{actor:true, seconds:3.96},
    'shadow-greatsword':{loop:6, maxFps:20}, 'shadow-greatsword-floor':{loop:6, maxFps:15},
    // gold plasma swords (Swords of Revealing Light): the three under their star, and one alone for a weapon to hold
    'sealing-swords':{loop:4}, 'light-sword':{loop:4, premultiplied:true},
    // weapon 35's barrier coming off: the charge, and at 1.6 s the flash the game swaps its hidden weapon for light-sword under
    'light-charge':{seconds:2.45}, 'light-charge-core':{seconds:2.45},
    // the trail of that sword swept through 150 degrees: authored at half speed so that, played at twice, each game frame has its own picture
    'light-slash':{seconds:17/30}, 'light-slash-back':{seconds:17/30}, 'light-sword-burst':{seconds:0.5, premultiplied:true}, 'light-scar':{seconds:2.5},
    // the Star Gate map's crack lying in the floor (Map051 event 5) and its splinters on the layer above: one 2.4 second loop each
    portal:{loop:2.4}, 'portal-shards':{loop:2.4},
    // watch 84's clock under the wearer's feet (Time stop going round): each tick a clean jump, one still frame a tick, so 10 a second;
    // the game plays it at a tenth of its pace for each watch worn (rate) and holds it on the hour
    'time-clock':{loop:4.8, maxFps:10},
    // 107 Blood Hunt: a drink while the bow is drawn, the jet it lets go (clip: cut short at a wall), where it goes through, the
    // blood held before the bow; look 'lv1'..'lv10' is how much was drunk (orb size, jet thickness)
    'blood-drain':{seconds:0.8}, 'blood-laser':{seconds:0.5}, 'blood-splash':{seconds:0.5}, 'blood-orb':{loop:1},
    // water-orb-burst made blood: its pop recorded at 30 and played at 60, the drops landing at 30
    'blood-burst':{parts:{in:{seconds:0.36, fps:30, play:60}, out:{seconds:0.54, fps:30}}},
    // 「不可名状的M³」远程攻击:玩家脚下的影子池 + 一圈触手(下层)和前半圈触手(上层),同种子同时钟,3.2 秒
    'm3-tendrils':{seconds:3.2}, 'm3-tendrils-front':{seconds:3.2},
    // 85 号护甲(捏他 Diver Down):M³ 潜伏在玩家影子里,代替脚下影子的一滩长着 M³ 眼睛的影子(6 秒无缝循环)
    'm3-shadow':{loop:6, maxFps:30},
    // the rift sealing (take over from loop frame k with look:'k<k>', so it shows no seam) and a character pulled down
    // into it: the body is hidden from the flash and stays hidden (the game moves it to another map afterwards)
    // the rift waits a second open after the swallow before it heals; its splinters are in by the swallow
    'portal-close':{seconds:2.6}, 'portal-shards-close':{seconds:0.8},
    'blink-sink':{actor:true, parts:{in:{seconds:0.32}, out:{seconds:0.78, hideBody:true, gone:true}}},
    // the nurse sisters' brawl cloud and its front rows (Map067): puffs keep bursting out of it and thinning within half a
    // second, too fast for a low rate; and what flies off a head as it pops up
    'fight-cloud':{parts:{in:{seconds:0.5, fps:30}, hold:{loop:2.4, fps:30}, out:{seconds:0.9, fps:30}}},
    'fight-cloud-front':{parts:{in:{seconds:0.5, fps:30}, hold:{loop:2.4, fps:30}, out:{seconds:0.9, fps:30}}},
    'fight-pop':{seconds:1},
    // shown in Screen blend so they do not burn out on a bright floor. The halo is one still frame for each icon: the host bullet's opacity breathes it
    'legend-flare':{loop:2, premultiplied:true}, 'legend-halo':{actor:true, loop:0.1, maxFps:10, premultiplied:true}, 'legend-shine':{actor:true, loop:2, premultiplied:true},
    'crimson-flame':{actor:true, loop:1.8}, 'crimson-burst':{seconds:2.4},
    // an icon burning away from the bottom up: an equipment slot's item used up (Firebird feather)
    'dissolve-burn':{actor:true, seconds:3.6},
    // a whole-screen close to black for the isekai death: the glitch moves on 20 ticks a second, so 20 is all it needs
    'isekai-wipe':{seconds:2, maxFps:20},
    // the head nurse's line sketch on her letter's black screen, a CG at scale 1: 10 boils at 10 a second, looping
    'nurse-sketch':{loop:1, maxFps:10},
    // the sister's close-up, her eye burning, on the black of her brother's dream (Map036 event 6), a CG at scale 1: as above
    'plush-sketch':{loop:1, maxFps:10},
    // the blue fire out of her eye over that sketch (Frost breath turned up and to the right, at half speed), 2.4 seconds at 30
    'plush-flame':{loop:2.4, maxFps:30},
    // ripping along at 9 px a frame, so 30 played at 60 keeps up; its scars are stamped along the way and stay, so they only need the heat at full rate
    // the loop is one bite of the debuff long, and it stands on a body for six seconds, so a low rate is plenty
    'sword-scar':{parts:{in:{seconds:10/30, fps:30, play:60}, hold:{loop:.5, fps:20}, out:{seconds:16/30, fps:30, play:60}}},
    'fork-wave':{parts:{in:{seconds:9/30, fps:30, play:60}, hold:{loop:12/30, fps:30, play:60}, out:{seconds:12/30, fps:30, play:60}}},
    'scatter-wave':{parts:{in:{seconds:8/30, fps:30, play:60}, hold:{loop:20/30, fps:30, play:60}, out:{seconds:12/30, fps:30, play:60}}},
    'spin-slash':{parts:{in:{seconds:8/30, fps:30, play:60}, hold:{loop:8/30, fps:30, play:60}, out:{seconds:12/30, fps:30, play:60}}},
    'spin-cut':{seconds:10/30, fps:30, playbackRate:2, smooth:true},
    // a normal attack's blade light between two still poses: short, so it is recorded at the rate it plays
    'melee-smear':{seconds:9/60, fps:60},
    // the same crescent held still behind a spinning blade, which turns it: one frame
    'spin-smear':{loop:0.1, maxFps:10},
    // two cuts in an X with a burst at their crossing, a beat longer than one cut so the burst can be seen
    'cross-cut':{seconds:16/30, fps:30, playbackRate:1.5, smooth:true},
    // the sparks off its crossing, on the same clock but never turned, so they still fall down; crisp, as Crimson flame's are
    'cross-sparks':{seconds:32/30, fps:30, playbackRate:1.5},
    'spin-ring':{seconds:14/30, fps:30, playbackRate:35/30},
    'spin-whirl':{seconds:18/30, fps:30, playbackRate:40/30},
    // the blow at full rate; then it is a still black crack for as long as the sword stands in it, so the shortest of loops will do
    'fork-crack':{parts:{in:{seconds:24/30, fps:30}, hold:{loop:.2, fps:10}, out:{seconds:1.5, fps:12}}},
    'force-wave':{parts:{in:{seconds:14/30, fps:30, play:60}, hold:{loop:18/30, fps:30, play:60}, out:{seconds:18/30, fps:30, play:60}}},
    'force-wave-spray':{parts:{in:{seconds:14/30, fps:30, play:60}, hold:{loop:18/30, fps:30, play:60}, out:{seconds:18/30, fps:30, play:60}}},
    'force-wave-wake':{parts:{in:{seconds:0.4, fps:30, then:'out'}, out:{seconds:1.2, fps:12}}},
    'force-wave-ground':{parts:{in:{seconds:14/30, fps:30, play:60}, hold:{loop:18/30, fps:30, play:60}, out:{seconds:18/30, fps:30, play:60}}},
    'force-wave-burst':{parts:{in:{seconds:22/30, fps:30, play:60, then:'out'}, out:{seconds:26/30, fps:15, play:30}}},
    'force-wave-scar':{parts:{in:{seconds:0.4, fps:30, then:'out'}, out:{seconds:1.2, fps:12}}},
    // fired many times over, so its loop is short
    'sword-wave':{parts:{in:{seconds:0.5, fps:30, play:60}, hold:{loop:0.6, fps:30, play:60}}},
    'sword-wave-end':{parts:{in:{seconds:8/30, fps:30, play:60}, out:{seconds:10/30, fps:30, play:60}}},
    fireball:{parts:{in:{seconds:0.4, fps:30, play:60}, hold:{loop:1.2, fps:30, play:60}}}, 'fireball-burst':{seconds:21/30},
    'meteor-flight':{loop:0.8},
    'meteor-shock':{seconds:0.5},
    // the charge lasts exactly as long as the blast spell's wind-up
    'arcane-implosion':{seconds:71/60}, 'arcane-burst':{seconds:1.55},
    // the crown at full rate; the rings and foam that are left at half
    'meteor-splash':{parts:{in:{seconds:0.9, fps:30}, out:{seconds:1.6, fps:15}}},
    // the eruption at full rate; only the crust closing over and the last smoke after it
    'lava-geyser':{parts:{in:{seconds:2.6, fps:30}, out:{seconds:1, fps:15}}}, 'lava-plunge':{seconds:1.4},
    // the blast at full rate; after it smoke thins and the crater cools, so half the rate or less costs half the frames
    'meteor-impact':{parts:{in:{seconds:1.5, fps:30}, out:{seconds:3.5, fps:15}}},
    'meteor-impact-pit':{parts:{in:{seconds:1, fps:30}, out:{seconds:4, fps:12}}},
    // nearly still, and there can be dozens: a slow loop keeps them cheap
    puddle:{loop:4, maxFps:15}, 'toxic-puddle':{loop:4, maxFps:15},
    // a bleeding character's wounds, on its silhouette (play it with recapture:true so it follows the way the character faces)
    // maxBody 90: bleeding draws its wounds to the body's size up to twice a 45-pixel body; a taller one is read smaller and scaled
    bleeding:{actor:true, loop:2.4, maxBody:90},
    // break: another way out, release(id,'break'); interrupt starts it at once from any stage, hideBody hides the
    // character's own sprite, then names the part that follows it (rest: the gold lying round the feet, little
    // moving, so recorded at 10 and played at 20), gone keeps the body hidden after the effect (it was smashed)
    midas:{actor:true, parts:{in:{seconds:1, fps:30, play:60}, hold:{loop:2}, out:{seconds:1.1, fps:30, play:60},
        break:{seconds:35/30, fps:30, play:60, interrupt:true, hideBody:true, then:'rest'},
        rest:{seconds:57/30, fps:10, play:20, hideBody:true, gone:true}}}};
const FPS_CHOICES = [10,12,15,20,24,30,40,60];
const RIPPLE_INTERVALS = [240,120,80,60,48,40,30,24,20];
const entries = new Map(), cache = new Map(), actors = new Map(), sentActors = new Set();
const config = {fps:30, maxInstances:256, timeoutMs:10000, budgetMs:8, workerBudgetMs:14, maxPerJob:6, lookahead:2, backgroundJobs:2,
    // a phone under 4 GB gets less: a killed WebView costs more than recording again
    cacheMB:globalThis.Utils?.isMobileDevice?.() ? ((navigator.deviceMemory ?? 4) < 4 ? 48 : 96) : 288, quantize:{density:.25, direction:15, wind:5, light:.25, to:8}};
let mode = 'worker', worker = null, ready = false, pending = null, inFlight = null;
let engine = null, runtimePromise = null, workerPromise = null, workerURL = null, token = 0, sequence = 0, epoch = 0;
let nextFrame = 0, layer = null, topLayer = null, owner = null, error = null, tick = 0, cacheBytes = 0, mapStarts = [0, 0];
let contextMap = null, contextTable = null, queued = false, watchingActive = false;
const touched = new Set();
let metrics;
const numeric = (v, fallback, lo, hi) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : fallback;
const series = () => ({values:[], count:0, sum:0, max:0});
const sample = (name, value) => {
    const s = metrics[name]; s.count++; s.sum += value; s.max = Math.max(s.max, value);
    if (s.values.length < 12000) s.values.push(value);
};
function resetStats() {
    metrics = {started:performance.now(), updateMs:series(), computeMs:series(), uploadSubmitMs:series(),
        roundTripMs:series(), callbackMs:series(), lifecycleMs:series(), batches:0, textures:0, bytes:0, busySkips:0,
        recorded:0, liveFrames:0, deferred:0, hits:0, misses:0, lastParticles:{}};
}
resetStats();
function summarize(s) {
    const a = s.values.slice().sort((x,y) => x-y);
    return {count:s.count, mean:s.count ? s.sum/s.count : 0,
        p95:a.length ? a[Math.min(a.length-1,Math.floor(a.length*.95))] : 0, max:s.max};
}
function stats() {
    const seconds = Math.max(.001,(performance.now()-metrics.started)/1000), all = [...cache.values()];
    return {mode, ready, active:entries.size, inFlight:!!inFlight, pending:!!pending, error,
        renderFps:metrics.batches/seconds, textures:metrics.textures, transferredMiB:metrics.bytes/1048576,
        busySkips:metrics.busySkips, deferred:metrics.deferred, recordedFrames:metrics.recorded, liveFrames:metrics.liveFrames,
        updateMs:summarize(metrics.updateMs), computeMs:summarize(metrics.computeMs), uploadSubmitMs:summarize(metrics.uploadSubmitMs),
        roundTripMs:summarize(metrics.roundTripMs), particles:metrics.lastParticles,
        callbackMs:summarize(metrics.callbackMs), lifecycleMs:summarize(metrics.lifecycleMs),
        cache:{entries:all.length, complete:all.filter(c => c.complete).length, frames:all.reduce((n,c) => n+c.frames.length,0),
            MiB:cacheBytes/1048576, limitMiB:config.cacheMB, hits:metrics.hits, misses:metrics.misses}, actors:actors.size,
        instances:[...entries.values()].map(e => ({id:e.id,bulletIndex:e.bullet.index,time:e.time,frame:frameNow(e),
            fps:e.fps,mode:e.mode,stage:e.stage,key:e.key,actor:e.actorKey,paused:isPaused(e)}))};
}
// Runtime objects stay outside QJ's serializable model.
function descriptor(b) {
    const d = b?.data;
    if (!d) return undefined;
    if (d.extra?.pixelFX) return d.extra.pixelFX;
    // Hand-written img:['PFX', effect, options] (QJ loads no bitmap for it): adopted once, then saved in extra.
    const img = d.img;
    if (!Array.isArray(img) || img[0] !== 'PFX' || !EFFECTS[img[1]] || (d.extra != null && typeof d.extra !== 'object')) return undefined;
    d.extra = d.extra || {};
    return d.extra.pixelFX = {version:1, id:'qj'+b.index, effect:img[1], options:img[2] || {}, host:true};
}
function live(e) {
    // A hosted effect fades out with its bullet's death animation; only the removal ends it.
    return globalThis.$gameMap === contextMap && contextMap?._mapBulletsQJ === contextTable &&
        contextTable?.[e.bullet.index] === e.bullet && (e.hosted || !e.bullet.dead) && !e.bullet.deadOver &&
        descriptor(e.bullet) === e.saved && !e.saved.retired;
}
function mapActive() {
    const scene = SceneManager._scene;
    return scene instanceof Scene_Map && scene.isActive() && !SceneManager.isSceneChanging() && !document.hidden;
}
function isPaused(e) { return !!(contextMap?._pixelFxPaused || e.bullet.data?.paused); }
const frameNow = e => Math.floor(e.time * e.fps + 1e-6);
const fpsOf = v => FPS_CHOICES.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
const snap = (v, q) => q > 0 ? Number((Math.round(v / q) * q).toFixed(6)) : v;
function rippleDensity(d) {
    if (!(d >= .125)) return 0;
    let best = RIPPLE_INTERVALS[0];
    for (const b of RIPPLE_INTERVALS) if (Math.abs(60/b - d) < Math.abs(60/best - d)) best = b;
    return 60 / best;
}
// Only these change the pixels; snapped so nearby requests share one recording. actor: a captured character's key
// (each character frame is its own recording); 'stock' or none leaves pixelfx's stand-in character.
function simOptions(effect, o, actor = null, part = null) {
    const q = config.quantize || {};
    let density = numeric(snap(o.density, q.density), 1, 0, 3), wind = numeric(snap(o.wind, q.wind), 0, -80, 80);
    let direction = ((snap(o.direction, q.direction) % 360) + 540) % 360 - 180;
    if (effect === 'ripples') { density = rippleDensity(density); if (!wind) direction = 0; }
    const sim = {density, direction, wind, seed:o.seed, light:numeric(snap(o.light, q.light), 1, 0, 3)};
    if (EFFECTS[effect].actor && actor && actor !== 'stock') sim.actor = actor;
    if (EFFECTS[effect].parts) sim.part = part || 'in';
    if (o.tint) sim.tint = o.tint;
    if (o.look) sim.look = o.look;
    if (o.palette) sim.palette = o.palette;
    // from the sprite's anchor; the effect measures from the body's floor line
    if (o.to) sim.to = [snap(o.to[0], q.to), snap(o.to[1] - (actors.get(actor)?.footY ?? 0), q.to)];
    // melee-smear: whole pixels and whole degrees, so the same poses share one recording
    if (o.smear) sim.smear = o.smear.map(v => Math.round(v));
    // crimson-flame: the fire kept inside the box of the body, this many pixels beyond it
    if (o.contain != null) sim.contain = o.contain;
    return sim;
}
const characterOf = id => id === -1 ? globalThis.$gamePlayer : id > 0 ? globalThis.$gameMap?.event(id) : null;
/**
 * The character's current frame as the effect's character: opaque pixels and their colors cropped to the
 * silhouette, its bottom row on the effect's floor line. Read once per effect (a small canvas, one
 * getImageData), never per frame. footY: where that floor line sits below the sprite's anchor.
 */
// maxBody: a body taller than this is read smaller (to maxBody tall) and shown scaled up by scale, so its recording
// keeps a bounded size (bleeding draws its wounds to the body's size, at most twice its reference height)
function captureActor(sprite, trim = false, frame = null, maxBody = 0) {
    const bitmap = sprite?.bitmap, image = bitmap && (bitmap._canvas || bitmap._image);
    if (!image || !bitmap.isReady()) return null;
    let f = frame || sprite._frame;
    if (!f.width && sprite.patternWidth && !sprite._tileId) { // in a bush the frame moves to the half-body sprites
        const pw = sprite.patternWidth(), ph = sprite.patternHeight();
        f = {x:(sprite.characterBlockX()+sprite.characterPatternX())*pw, y:(sprite.characterBlockY()+sprite.characterPatternY())*ph, width:pw, height:ph};
    }
    // A newly spawned Drill sprite may still have a fractional placeholder frame.
    f = {x:f.x, y:f.y, width:Math.floor(f.width), height:Math.floor(f.height)};
    if (!(f.width > 0 && f.height > 0)) return null;
    const canvas = document.createElement('canvas'); canvas.width = f.width; canvas.height = f.height;
    const context = canvas.getContext('2d', {willReadFrequently:true});
    context.drawImage(image, f.x, f.y, f.width, f.height, 0, 0, f.width, f.height);
    const src = new Uint32Array(context.getImageData(0, 0, f.width, f.height).data.buffer);
    let x0 = f.width, y0 = f.height, x1 = -1, y1 = -1;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (src[y*f.width+x] >>> 24 >= 128) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    // trim: a frame far larger than what is drawn in it. The effect is centred on the drawing, shiftX away from the anchor,
    // or its canvas would not reach it.
    const w = x1 - x0 + 1, h = y1 - y0 + 1, pixels = new Uint32Array(w * h), anchorX = Math.round(f.width * sprite.anchor.x), ax = trim ? x0 + (w >> 1) : anchorX;
    let hash = Math.imul(2166136261 ^ w, 16777619) ^ h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = src[(y0+y)*f.width+x0+x], v = c >>> 24 >= 128 ? (c | 0xff000000) >>> 0 : 0;
        pixels[y*w+x] = v; hash = Math.imul(hash ^ v, 16777619);
    }
    const footY = y1 + 1 - Math.round(f.height * sprite.anchor.y);
    if (maxBody > 0 && h > maxBody) {
        // nearest sampling at the middle of each cell; the floor line and the anchor stay where they are
        const scale = h / maxBody, nw = Math.max(1, Math.round(w / scale)), nh = maxBody, small = new Uint32Array(nw * nh);
        for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++)
            small[y*nw+x] = pixels[Math.min(h - 1, Math.floor((y + .5) * scale)) * w + Math.min(w - 1, Math.floor((x + .5) * scale))];
        const key = 'a' + (hash >>> 0).toString(36) + '.' + (x0 - ax) + 's' + nh;
        actors.set(key, {w:nw, h:nh, x:Math.round((x0 - ax) / scale), y:-nh, pixels:small, footY});
        return {key, footY, shiftX:ax - anchorX, scale};
    }
    const key = 'a' + (hash >>> 0).toString(36) + '.' + (x0 - ax);
    actors.set(key, {w, h, x:x0 - ax, y:-h, pixels, footY});
    return {key, footY, shiftX:ax - anchorX};
}
// recapture: a character that walks about wears the effect on the standing frame of the way it faces (its original
// pattern), read straight from its sheet whatever step of its walk is on screen, and read again when it turns. A Drill
// action sequence (its own GIF frames) keeps the frame it shows. Each frame is read once: turning back and forth is a lookup.
const poseShots = new WeakMap();
function standingFrame(sprite, ch) {
    if (!ch || sprite._tileId || !sprite.patternWidth || sprite._drill_EASe_decorator || ch._drill_EASe_controller) return null;
    const pw = sprite.patternWidth(), ph = sprite.patternHeight(), dir = ch.direction();
    if (!(pw > 0 && ph > 0) || ![2, 4, 6, 8].includes(dir)) return null;
    return {x:(sprite.characterBlockX() + (ch._originalPattern ?? 1)) * pw, y:(sprite.characterBlockY() + (dir - 2) / 2) * ph, width:pw, height:ph};
}
function capturePose(sprite, ch, trim, maxBody = 0) {
    const bitmap = sprite?.bitmap; if (!bitmap) return null;
    const f = standingFrame(sprite, ch) || sprite._frame, k = `${f.x},${f.y},${f.width},${f.height},${trim},${maxBody}`;
    let memo = poseShots.get(bitmap);
    const known = memo?.get(k);
    if (known && actors.has(known.key)) return known;
    const shot = captureActor(sprite, trim, f, maxBody);
    if (shot) { if (!memo) poseShots.set(bitmap, memo = new Map()); memo.set(k, shot); }
    return shot;
}
// An icon as an actor, read as if it were a sprite anchored at its centre; null if nothing in it is opaque enough.
function captureIcon(index) {
    const {bitmap, x, y, cell} = ShiroinIconAtlas.frame(index, 32);
    return captureActor({bitmap, _frame:{x, y, width:cell, height:cell}, anchor:{x:.5, y:.5}});
}
// Which character the effect wraps: an icon if it names one, its host, else actorFrom, else play()'s eventId; none means
// the stock one. False while that character's frame is not on screen yet (loading); the caller retries.
function ensureActor(e) {
    if (!EFFECTS[e.effect].actor || e.actorKey) return true;
    const o = e.options, id = e.onCharacter ? o.eventId : o.actorFrom ?? (e.hosted ? null : o.eventId);
    if (o.icon != null) {
        const shot = captureIcon(o.icon);
        if (!shot) return false;
        e.actorKey = shot.key; e.footY = shot.footY;
        return true;
    }
    if (id == null) { e.actorKey = 'stock'; return true; }
    const target = characterOf(id);
    const sprite = e.onCharacter ? hostOf(e) : target && SceneManager._scene?._spriteset?.findTargetSprite?.(target);
    // Newly spawned Drill characters can briefly show their template walking sheet.
    if ((EFFECTS[e.effect].screenBeam || e.effect === 'soul-rise' || o.trim || o.recapture) && target?._drill_EASe_controller &&
        !sprite?._drill_EASe_decorator?.drill_COAS_isReady()) return false;
    const maxBody = EFFECTS[e.effect].maxBody || 0;
    // recapture from a bullet (actorFrom): each way the character faces is read once and kept for as long as the effect
    // lasts, so a boss that turns as it chases has at most four bodies and four recordings. The first read waits for a
    // Drill act to end (lit mid-attack, it would wear the attack's frame); later ways wait in present() (turnReady).
    const turning = o.recapture && !e.onCharacter && o.actorFrom != null, way = target?.direction?.();
    const kept = turning && e.turnShots?.[way] && actors.has(e.turnShots[way].key) ? e.turnShots[way] : null;
    if (turning && !kept && target?._drill_EASe_controller?.drill_COAS_isPlayingAct?.()) return false;
    const shot = kept || sprite && (o.recapture && (e.onCharacter || o.actorFrom != null) ?
        capturePose(sprite, target, o.trim, maxBody) : captureActor(sprite, o.trim, null, maxBody));
    if (!shot) return false;
    if (turning) { (e.turnShots ||= {})[way] = shot; e.turnFloor ??= shot.footY; }
    e.actorKey = shot.key; e.footY = shot.footY; e.shiftX = shot.shiftX; e.pose = target?.direction?.(); e.actorScale = shot.scale || 1;
    return true;
}
function recording(effect, fps, sim) {
    const key = `${effect}@${fps}:${JSON.stringify(sim)}`;
    let c = cache.get(key);
    if (!c) {
        const spec = EFFECTS[effect].parts?.[sim.part] || EFFECTS[effect];
        cache.set(key, c = {key, effect, fps, options:sim, loop:!!spec.loop, length:Math.round((spec.loop || spec.seconds) * fps),
            frames:[], bytes:0, complete:false, background:false, lastUsed:tick});
    }
    return c;
}
// Fixed rescue cutscene. All takes were recorded by PixelFxRuntime.Sim; only
// presentation (including screen-height shaft geometry) is performed at summon time.
// 'asaba4' etc. is the summon that works; 'asaba4-fail' the one that fails halfway (respawn-fail, its own file,
// loaded only when a summon fails).
const NURSE_TAKES = {'':{file:'nurse-respawn.js', global:'ShiroinNurseBeamTakes'},
    '-fail':{file:'nurse-respawn-fail.js', global:'ShiroinNurseBeamFailTakes'}};
const nurseTakeScripts = {};
function nurseTakeScript(set) {
    const {file, global} = NURSE_TAKES[set];
    return nurseTakeScripts[set] ||= new Promise((resolve,reject) => {
        if (globalThis[global]) return resolve();
        const script = document.createElement('script');
        script.src = library + file;
        script.onload = resolve;
        script.onerror = () => reject(Error('Could not load '+script.src));
        document.head.appendChild(script);
    }).catch(err => {delete nurseTakeScripts[set]; throw err;});
}
function nurseRecording(name) {
    const key = 'nurse-respawn:' + name;
    const previous = cache.get(key);
    if (previous && !previous.loadError) return previous;
    if (previous) dropRecording(previous);
    const set = name.endsWith('-fail') ? '-fail' : '';
    // length is the take's own, known once it has loaded
    const c = {key, effect:'respawn-beam', fps:30, options:{}, external:true, frames:[], length:Infinity,
        loop:false, bytes:0, complete:false, lastUsed:tick};
    cache.set(key,c);
    nurseTakeScript(set).then(async () => {
        const take = globalThis[NURSE_TAKES[set].global][name.slice(0, name.length - set.length)];
        const image = new Image();
        await new Promise((resolve,reject) => {
            image.onload=resolve; image.onerror=() => reject(Error('Could not decode '+name));
            image.src='data:image/png;base64,'+take.png;
        });
        if (cache.get(key)!==c) return;
        c.base = new PIXI.BaseTexture(image,{scaleMode:PIXI.SCALE_MODES.NEAREST,mipmap:PIXI.MIPMAP_MODES.OFF});
        upload(c.base);
        c.footY = take.footY;
        c.frames = take.frames.map(([x,y,w,h,ox,oy,sx,sy,sw,sh,span,bodyW,bodyH]) => ({
            ox, oy, texture: w && h ? new PIXI.Texture(c.base,new PIXI.Rectangle(x,y,w,h)) : null,
            shaft:{ox:sx,oy:sy,w:sw,h:sh,span,bodyW,bodyH}
        }));
        c.length=c.frames.length;
        c.bytes=image.width*image.height*4; cacheBytes+=c.bytes; c.complete=true;
        scheduleFlush();
    }).catch(err => {c.loadError=String(err); console.warn('[PixelFX] 护士光柱资源加载失败',name,err);});
    return c;
}
function dropRecording(c) {
    cache.delete(c.key); cacheBytes -= c.bytes;
    for (const f of c.frames) f.texture?.destroy(!c.external);
    c.base?.destroy();
    c.frames.length = 0; c.bytes = 0;
}
// The recordings an instance plays or still shows.
function inUse() {
    const used = new Set();
    for (const e of entries.values()) { used.add(e.key); used.add(e.shownKey); }
    return used;
}
// Least recently used first; never one in use.
function evict(all = false) {
    const limit = all ? 0 : config.cacheMB * 1048576;
    if (cacheBytes <= limit && !all) return;
    const used = inUse();
    for (const c of [...cache.values()].sort((a,b) => a.lastUsed - b.lastUsed)) {
        if (!all && cacheBytes <= limit) break;
        if (!used.has(c.key)) dropRecording(c);
    }
}
const backgroundWork = () => [...cache.values()].some(c => c.background && !c.complete);
function dropLive(e) {
    const L = e.live; e.live = null;
    if (!L?.texture) return;
    if (e.sprite?.texture === L.texture) { e.sprite.texture = PIXI.Texture.EMPTY; e.shown = null; e.empty = true; }
    L.texture.destroy(true);
}
// end: the effect is over for good (retired in the save). A hosted bullet belongs to the game and survives
// unless killBullet; the hidden bullet behind play() is the effect's own.
function disposeEntry(e, end = false, killBullet = !e.hosted) {
    if (entries.get(e.id) !== e) return;
    entries.delete(e.id); touched.delete(e);
    dropLive(e);
    // Frame textures belong to the cache (or were just dropped); only the sprite is the entry's own.
    if (e.sprite) { e.sprite.owner = null; e.sprite.parent?.removeChild(e.sprite); e.sprite.destroy(); e.sprite = null; }
    if (e.clipTexture) { e.clipTexture.destroy(false); e.clipTexture = null; }
    if (e.hiddenBody) releaseBody(e);
    e.hostSprite = null;
    delete metrics.lastParticles[e.id];
    if (end) e.saved.retired = true;
    if (end && killBullet) {
        if (contextMap === globalThis.$gameMap && contextTable === contextMap?._mapBulletsQJ &&
            contextTable[e.bullet.index] === e.bullet && e.bullet.data) {
            // QJ checks dead after moveF; a stop issued inside a callback must
            // prevent the remainder of that tick from reading destroyed data.
            e.bullet.dead = true;
            e.bullet.destroy();
        }
    }
}
function shutdown() {
    epoch++;
    if (worker) { worker.onmessage = worker.onerror = worker.onmessageerror = null; worker.terminate(); }
    worker = null; ready = false; pending = inFlight = null; engine = null;
    touched.clear(); sentActors.clear(); nextFrame = 0; watchingActive = false;
    if (workerURL) {URL.revokeObjectURL(workerURL); workerURL = null;}
}
// MZ destroys the old scene after a menu transition. Detach our owned layer so a
// menu round-trip retains particle/texture state; map replacement explicitly frees it.
class EffectLayer extends PIXI.Container {
    destroy(opts) {
        if (layer === this || topLayer === this) { this.parent?.removeChild(this); owner = null; }
        else super.destroy(opts);
    }
}
// MZ sprites (QJ bullet sprites included) destroy their children together with their textures. Frame textures
// belong to the cache and an effect outlives a scene's sprites, so while owned this only detaches.
class EffectSprite extends PIXI.Sprite {
    destroy() {
        if (this.owner) this.parent?.removeChild(this);
        else super.destroy({children:false, texture:false});
    }
}
// The shaft and foreground occupy two rectangles of the same cached texture.
// Map only the shaft's vertical axis from the feet to viewport y=0 at draw time.
function quad(array, at, left, top, right, bottom) {
    array[at]=left; array[at+1]=top; array[at+2]=right; array[at+3]=top;
    array[at+4]=right; array[at+5]=bottom; array[at+6]=left; array[at+7]=bottom;
}
// A fire swept by its own motion (option bend, set by bend()): the frame cut into rows, each moved by how high it stands above
// `base` (effect pixels up from the origin): not at all below it, quadratically up to x, y at `length` above it, and on in a straight
// line from there. Only what is shown changes; the recording is the same one. y pushes down, held short of folding the rows over.
const BEND_ROWS = 16;
const bendReach = (h, L) => h <= 0 ? 0 : h <= L ? (h / L) ** 2 : 1 + 2 * (h - L) / L;
class BendMesh extends PIXI.SimpleMesh {
    constructor() {
        const R = BEND_ROWS, indices = [];
        for (let r = 0; r < R; r++) { const a = r * 2; indices.push(a, a + 1, a + 3, a, a + 3, a + 2); }
        super(PIXI.Texture.EMPTY, new Float32Array((R + 1) * 4), new Float32Array((R + 1) * 4), new Uint16Array(indices), PIXI.DRAW_MODES.TRIANGLES);
        const uv = this.geometry.getBuffer('aTextureCoord');
        for (let r = 0; r <= R; r++) uv.data.set([0, r / R, 1, r / R], r * 4);
        uv.update();
        this.autoUpdate = false; this.frame = null; this.shape = '';
    }
    setFrame(frame) { this.texture = frame.texture; this.frame = frame; }
    bendTo(x, y, base, length) {
        const f = this.frame;
        if (!f?.texture) return;
        y = Math.min(y, length * 0.4);   // the reach steepens to 2/length: past half of it the rows would cross
        const shape = `${f.ox},${f.oy},${f.texture.width},${f.texture.height},${x.toFixed(2)},${y.toFixed(2)},${base},${length}`;
        if (shape === this.shape) return;
        this.shape = shape;
        const v = this.vertices, w = f.texture.width, h = f.texture.height;
        for (let r = 0; r <= BEND_ROWS; r++) {
            const ly = f.oy + h * r / BEND_ROWS, k = bendReach(-ly - base, length);
            v[r * 4] = f.ox + x * k; v[r * 4 + 1] = ly + y * k; v[r * 4 + 2] = f.ox + w + x * k; v[r * 4 + 3] = ly + y * k;
        }
        this.geometry.getBuffer('aVertexPosition').update();
    }
    destroy() {
        if (this.owner) this.parent?.removeChild(this);
        else super.destroy();
    }
}
// path (option): the frame laid along a polyline in effect pixels from the origin, +x the way the effect was drawn, for a
// beam that bends (a blood laser that tracks). Only what is shown changes; the recording is the straight one. The frame
// (or what clip leaves of it) is spread evenly by length over ROPE_POINTS points of the path, its middle row on the line
// offset by where that row sits; before the start and past the end the path runs on straight.
const ROPE_POINTS = 48, pathLengths = new WeakMap();
function alongPath(path, s) {
    let cum = pathLengths.get(path);
    if (!cum) {
        cum = [0];
        for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
        pathLengths.set(path, cum);
    }
    let i = 1;
    while (i < path.length - 1 && cum[i] < s) i++;
    const [ax, ay] = path[i - 1], [bx, by] = path[i], L = cum[i] - cum[i - 1] || 1;
    const tx = (bx - ax) / L, ty = (by - ay) / L, d = s - cum[i - 1];
    return [ax + tx * d, ay + ty * d, tx, ty];
}
class PathRope extends PIXI.SimpleRope {
    constructor() { super(PIXI.Texture.EMPTY, Array.from({length:ROPE_POINTS}, () => new PIXI.Point())); }
    setFrame(f, texture, path) {
        this.texture = texture;
        if (texture === PIXI.Texture.EMPTY || path.length < 2) return;
        const pts = this.geometry.points, w = texture.frame.width, mid = f.oy + texture.frame.height / 2;
        for (let i = 0; i < ROPE_POINTS; i++) {
            const [x, y, tx, ty] = alongPath(path, f.ox + w * i / (ROPE_POINTS - 1));
            pts[i].set(x - ty * mid, y + tx * mid);
        }
    }
    destroy() {
        if (this.owner) this.parent?.removeChild(this);
        else super.destroy();
    }
}
class ScreenBeamMesh extends PIXI.SimpleMesh {
    constructor(split) {
        const indices = split ? [0,1,2,0,2,3,8,9,10,8,10,11,4,5,6,4,6,7] : [0,1,2,0,2,3,4,5,6,4,6,7];
        const size = split ? 24 : 16;
        super(PIXI.Texture.EMPTY, new Float32Array(size), new Float32Array(size),
            new Uint16Array(indices), PIXI.DRAW_MODES.TRIANGLES);
    }
    setFrame(frame) {
        this.texture = frame.texture;
        const s = this.shaft = frame.shaft, {width, height} = frame.texture;
        const uv = this.geometry.getBuffer('aTextureCoord');
        const bottom = s.oy + s.h;
        this.splitY = s.join == null ? bottom : Math.min(bottom, Math.max(s.oy, s.join));
        const splitV = (s.bodyH + this.splitY - s.oy) / height;
        quad(uv.data, 0, 0, s.bodyH/height, s.w/width, splitV);
        if (s.join != null) quad(uv.data, 16, 0, splitV, s.w/width, (s.bodyH+s.h)/height);
        quad(uv.data, 8, 0, 0, s.bodyW/width, s.bodyH/height);
        uv.update();
        quad(this.vertices, 8, frame.ox, frame.oy, frame.ox+s.bodyW, frame.oy+s.bodyH);
    }
    _render(renderer) {
        const s = this.shaft, m = this.worldTransform;
        const det = m.a*m.d-m.b*m.c;
        if (!s || Math.abs(det)<1e-8) return;
        const v = this.vertices, top = -Math.max(0,m.ty+1);
        const widthScale = Math.hypot(m.a,m.b), localScale = Math.hypot(m.c,m.d);
        // Outgoing bits cross the crown at their original size. Only the sky above it stretches.
        const join = s.join ?? 0, crown = join * localScale;
        const screenY = y => y >= join ? y * localScale :
            crown + (y - join) * Math.max(0, crown - top) / (s.span + join);
        const project = (offset,y0,y1) => {
            quad(v, offset, s.ox*widthScale, screenY(y0), (s.ox+s.w)*widthScale, screenY(y1));
            for (let i=offset; i<offset+8; i+=2) {
                const x = v[i], y = v[i+1];
                v[i] = (m.d*x-m.c*y)/det;
                v[i+1] = (m.a*y-m.b*x)/det;
            }
        };
        project(0,s.oy,this.splitY);
        if (s.join != null) project(16,this.splitY,s.oy+s.h);
        super._render(renderer);
    }
    destroy() {
        if (this.owner) this.parent?.removeChild(this);
        else super.destroy();
    }
}
// Recordings survive: a stopped Worker resumes an unfinished one by fast-forwarding.
function releaseRuntime(removeBullets = false) {
    shutdown();
    for (const e of [...entries.values()]) disposeEntry(e,removeBullets);
    const old = [layer, topLayer]; layer = topLayer = owner = null;
    for (const l of old) if (l) { l.parent?.removeChild(l); l.destroy(); }
}
function stopAll() {
    syncContext();
    releaseRuntime(true);
}
const partFps = (effect, part) => EFFECTS[effect].parts?.[part]?.fps ||
    fpsOf(Math.min(config.fps, EFFECTS[effect].maxFps ?? Infinity));
const partPlay = (effect, part) => EFFECTS[effect].parts?.[part]?.play || partFps(effect, part);
// frame: where the cycle starts, counted at the entry's current playback rate (e.fps); a stage with its own rate
// recounts it. Recordings are made at the stage's own fps; frame i of a stage shows recorded frame i.
function startCycle(e, frame, stage = e.stage) {
    const fps = stage ? partPlay(e.effect, stage) : e.fps, rec = stage ? partFps(e.effect, stage) : e.fps;
    e.mode = 'cache'; e.cycle = Math.round(frame * fps / e.fps); e.fps = fps; e.stage = stage;
    if (stage) e.saved.stage = stage;
    if (e.saved.nurseTake) {
        const c = nurseRecording(e.saved.nurseTake);
        e.key = c.key; e.fps = 30; c.lastUsed = tick; return;
    }
    if (!ensureActor(e)) { e.key = null; return; } // present() asks again once the character is on screen
    const sim = simOptions(e.effect, e.options, e.actorKey, stage), c = recording(e.effect, rec, sim);
    e.key = c.key; c.lastUsed = tick;
    c.complete ? metrics.hits++ : metrics.misses++;
    // the stages still to come get recorded in leftover budget meanwhile, so each change of stage is seamless
    if (stage === 'in') for (const next of Object.keys(EFFECTS[e.effect].parts).filter(p => p !== 'in' && (p !== 'hold' || e.options.hold))) {
        const n = recording(e.effect, partFps(e.effect, next), {...sim, part:next});
        if (!n.complete) { n.background = true; n.lastUsed = tick; }
    }
}
const groupAlive = name => { for (const k in globalThis.$gameMap?._mapBulletsNameQJ?.[name] || {}) return true; return false; };
// A staged effect moves on: in, then hold while the game holds it, then its ending (out unless release() named
// another) and the parts that follow it, then the end. An interrupting ending starts as soon as it is released.
// False once ended.
const holding = e => e.stage === 'in' || e.stage === 'hold';
// an ending and the parts it goes on to
function endingParts(effect, part) {
    const list = [];
    for (let p = part; p && !list.includes(p); p = EFFECTS[effect].parts[p].then) list.push(p);
    return list;
}
function advanceStage(e, c) {
    const i = frameNow(e) - e.cycle, hold = e.options.hold, out = e.ending || 'out', parts = EFFECTS[e.effect].parts;
    if (e.released && parts[out].interrupt && !endingParts(e.effect, out).includes(e.stage)) { startCycle(e, frameNow(e), out); return true; }
    if (e.stage === 'hold') {
        const last = hold === true ? Infinity : Math.round(hold * e.fps);
        if (e.released) startCycle(e, frameNow(e), out);
        else if (i >= last) startCycle(e, e.cycle + last, out);
        return true;
    }
    if (i < c.length) return true;
    const end = e.cycle + c.length;
    if (e.stage === 'in') startCycle(e, end, e.released || !hold ? out : 'hold');
    else if (parts[e.stage].then) startCycle(e, end, parts[e.stage].then);
    else if (e.options.repeat) { e.released = e.saved.released = false; e.ending = e.saved.ending = null; startCycle(e, end, 'in'); }
    else { finish(e); return false; }
    return true;
}
function attach(b) {
    const saved = descriptor(b);
    if (!saved || saved.version !== 1 || saved.retired || (b.dead && !saved.host) || b.deadOver || !EFFECTS[saved.effect]) return null;
    if (saved.id == null) saved.id = 'qj'+b.index;
    const existing = entries.get(saved.id);
    if (existing?.bullet === b) return existing;
    if (existing || entries.size >= config.maxInstances) { saved.retired = true; return null; }
    saved.options = options(saved.options);
    const e = {id:saved.id,effect:saved.effect,options:saved.options,saved,bullet:b,fps:partFps(saved.effect),
        stream:!!saved.stream,hosted:!!saved.host,onCharacter:!saved.host && saved.options.onCharacter,hostSprite:null,actorKey:null,footY:0,shiftX:0,
        time:0,sprite:null,initial:true,empty:true,shown:null,shownKey:null,want:0,live:null,
        stage:null,released:!!saved.released,ending:saved.ending || null};
    // a load resumes a staged effect where it was: a frozen character is still frozen
    const parts = EFFECTS[e.effect].parts;
    startCycle(e, 0, parts ? (saved.stage !== 'in' && parts[saved.stage] ? saved.stage : 'in') : null);
    entries.set(e.id,e);
    // A summoned character can become opaque before the Worker returns its first frame.
    if (!saved.prepare && e.onCharacter && EFFECTS[e.effect].screenBeam && e.effect !== 'warp-out' && e.hostSprite) hideBody(e,e.hostSprite);
    return e;
}
function syncContext() {
    const map = globalThis.$gameMap, table = map?._mapBulletsQJ;
    if (map === contextMap && table === contextTable) return;
    releaseRuntime(); contextMap = map; contextTable = table;
    // Only scan on map replacement/load, never once per animation or game frame.
    for (const b of Object.values(table || {})) attach(b);
}
function housekeeping() {
    const begin = performance.now();
    try {
        syncContext();
        for (const e of [...entries.values()]) if (!live(e)) disposeEntry(e);
        const background = backgroundWork();
        if (!entries.size && !background) { if (layer || worker || inFlight || ready) releaseRuntime(); return; }
        if (SceneManager._scene instanceof Scene_Title || SceneManager._scene instanceof Scene_Gameover) {
            if (layer || worker || inFlight || ready || entries.size) releaseRuntime(true);
            return;
        }
        if (!mapActive()) {
            watchingActive = false;
            layer?.parent?.removeChild(layer); topLayer?.parent?.removeChild(topLayer); owner = null;
            return;
        }
        ensureLayer();
        if (!watchingActive && inFlight) inFlight.timeoutStarted = begin;
        watchingActive = true;
        if (inFlight && begin-(inFlight.timeoutStarted ?? inFlight.started) > config.timeoutMs) { fail('Worker/frame timed out'); return; }
        // Initial still frames (also for saved paused effects) and prewarming need no moveF tick.
        if (background || [...entries.values()].some(e => e.initial)) scheduleFlush();
    } catch (e) { fail(e); }
    finally { sample('lifecycleMs',performance.now()-begin); }
}
function fail(reason) {
    error = String(reason?.message || reason);
    console.error('[PixelFX Worker]', error);
    stopAll();
}
function startBackend() {
    if (worker || ready || inFlight) return;
    const currentEpoch = epoch;
    if (mode === 'main') {
        inFlight = {started:performance.now(), startup:true};
        if (!runtimePromise) runtimePromise = new Promise((resolve,reject) => {
            if (globalThis.PixelFxRuntime) return resolve();
            const script = document.createElement('script'); script.src = library+'runtime.js';
            script.onload = resolve; script.onerror = () => reject(Error('PixelFX runtime.js could not load'));
            document.head.appendChild(script);
        }).catch(e => {runtimePromise = null; throw e;});
        runtimePromise.then(() => {
            if (epoch !== currentEpoch) return;
            engine = new PixelFxRuntime.Engine(); ready = true; inFlight = null;
        }).catch(e => {if (epoch === currentEpoch) fail(e);});
        return;
    }
    if (typeof Worker !== 'function') {fail('Web Worker is unavailable'); return;}
    inFlight = {started:performance.now(), startup:true};
    if (!workerPromise) workerPromise = new Promise((resolve,reject) => {
        if (globalThis.PixelFxWorkerSource) return resolve();
        const script = document.createElement('script'); script.src = library+'worker-source.js';
        script.onload = resolve; script.onerror = () => reject(Error('PixelFX worker-source.js could not load'));
        document.head.appendChild(script);
    }).catch(e => {workerPromise = null; throw e;});
    workerPromise.then(() => {
        if (epoch !== currentEpoch) return;
        workerURL = URL.createObjectURL(new Blob([PixelFxWorkerSource],{type:'text/javascript'}));
        worker = new Worker(workerURL);
        worker.onmessage = event => {
            if (epoch !== currentEpoch) return;
            const m = event.data;
            if (m.type === 'ready') {
                ready = true; inFlight = null;
                if (workerURL) {URL.revokeObjectURL(workerURL); workerURL = null;}
            }
            else if (m.type === 'error') fail(m.message);
            else if (m.type === 'frame' && m.seq === inFlight?.seq) {
                sample('roundTripMs', performance.now()-inFlight.started);
                pending = m; inFlight = null;
                // The next batch goes out now, so a Worker with work never sits waiting for a game frame. This also keeps a
                // prewarm going with nothing on screen, where no moveF would.
                if (!paced()) scheduleFlush();
            }
        };
        worker.onerror = e => { e.preventDefault(); fail(e.message || 'Worker failed'); };
        worker.onmessageerror = () => fail('Worker message could not be decoded');
    }).catch(e => {if (epoch === currentEpoch) fail(e);});
}
function ensureLayer() {
    const scene = SceneManager._scene;
    if (!mapActive() || !Graphics.app?.renderer) return false;
    if (!layer) { layer = new EffectLayer(); layer.name = 'PixelFX Worker prototype'; }
    if (owner !== scene || layer.parent !== scene) {
        layer.parent?.removeChild(layer); owner = scene;
        const i = scene._windowLayer ? scene.children.indexOf(scene._windowLayer) : -1;
        if (i >= 0) scene.addChildAt(layer,i); else scene.addChild(layer);
    }
    if (topLayer) placeTop(scene);
    return true;
}
// overlay: effects over the windows and the HUD the scene added after its window layer (a whole-screen close to black),
// under the autosave mark and achievement pop-ups, which still show. Kept there as the scene adds children.
function placeTop(scene) {
    const kids = scene.children, at = topLayer.parent === scene ? kids.indexOf(topLayer) : -1;
    const marks = [scene._autosaveWindow, scene._achievsPopUp].filter(c => c?.parent === scene);
    const first = marks.length ? Math.min(...marks.map(m => kids.indexOf(m))) : -1;
    if (at >= 0 && (first >= 0 ? at === first - 1 : at === kids.length - 1)) return;
    if (at >= 0) scene.removeChild(topLayer);
    const i = marks.length ? Math.min(...marks.map(m => kids.indexOf(m))) : -1;
    if (i >= 0) scene.addChildAt(topLayer,i); else scene.addChild(topLayer);
}
function overlayLayer() {
    if (!topLayer) { topLayer = new EffectLayer(); topLayer.name = 'PixelFX overlay'; }
    const scene = SceneManager._scene;
    if (scene) placeTop(scene);
    return topLayer;
}
function options(input = {}, previous = {}) {
    const o = {...previous, ...input};
    return {x:numeric(o.x,0,-100000,100000), y:numeric(o.y,0,-100000,100000),
        scale:numeric(o.scale,2,.25,8), density:numeric(o.density,1,0,3),
        direction:numeric(o.direction,0,-360,360), wind:numeric(o.wind,0,-80,80),
        light:numeric(o.light,1,0,3), seed:Math.floor(numeric(o.seed,5,0,2147483647)),
        repeat:o.repeat === true, rate:numeric(o.rate,1,.05,4), removeOnEnd:o.removeOnEnd === true, flip:o.flip === true, heading:o.heading == null ? null : numeric(o.heading,0,-720,720), tilt:numeric(o.tilt,.6,.1,1), rotate:o.rotate === true, ySort:o.ySort === true, until:o.until == null ? null : numeric(o.until,0,0,3600),
        tint:Array.isArray(o.tint) && o.tint.some(Boolean) ? o.tint.slice(0,3).map(v => numeric(v,0,-255,255)) : null, look:typeof o.look === 'string' ? o.look : null, priority:numeric(o.priority,0,-100,100),
        palette:Array.isArray(o.palette) ? o.palette.slice() : null, to:Array.isArray(o.to) ? o.to.slice(0,2).map(v => numeric(v,0,-4096,4096)) : null,
        smear:Array.isArray(o.smear) ? o.smear.slice(0,8).map(v => numeric(v,0,-4096,4096)) : null,
        contain:o.contain == null ? null : Math.round(numeric(o.contain,0,-64,64)),
        onCharacter:o.onCharacter === true, recapture:o.recapture === true, overlay:o.overlay === true, trim:o.trim === true, bend:o.bend === true, actorFrom:o.actorFrom == null ? null : Math.floor(numeric(o.actorFrom,0,-1,99999)), icon:o.icon == null ? null : Math.floor(numeric(o.icon,0,0,99999)),
        hold:o.hold === true ? true : numeric(o.hold,0,0,3600), holdWhile:typeof o.holdWhile === 'string' ? o.holdWhile : null,
        eventId:o.eventId == null ? null : Math.floor(numeric(o.eventId,0,-1,99999)),
        picture:o.picture == null ? null : Math.floor(numeric(o.picture,0,1,999)), pictureMax:numeric(o.pictureMax,255,1,255),
        fadeIn:numeric(o.fadeIn,0,0,600), opacity:numeric(o.opacity,1,0,1), zIndex:numeric(o.zIndex,0,-100,100),
        clip:o.clip == null ? null : numeric(o.clip,0,-100000,100000),
        path:Array.isArray(o.path) && o.path.length > 1 ? o.path.slice(0,512).map(p => [numeric(p?.[0],0,-100000,100000), numeric(p?.[1],0,-100000,100000)]) : null};
}
function play(id, effect, input = {}) {
    if (!EFFECTS[effect]) throw Error('Unknown effect: '+effect);
    if (!globalThis.QJ?.MPMZ?.Shoot) throw Error('PixelFX requires QJ-MapProjectileMZ');
    if (!mapActive()) throw Error('PixelFX.play requires an active map scene');
    // On a character the effect draws in the character's own pixels: 1 effect pixel = 1 sprite pixel.
    if (input.onCharacter) {
        if (!(input.eventId === -1 || input.eventId > 0)) throw Error('onCharacter needs eventId -1 (player) or an event id');
        if (input.scale == null) input = {...input, scale:1};
    }
    syncContext(); id = String(id);
    if (!entries.size) resetStats();
    if (!entries.has(id) && entries.size >= config.maxInstances) throw Error('PixelFX instance limit reached');
    if (entries.has(id)) disposeEntry(entries.get(id),true);
    const saved = {version:1,id,effect,options:options(input),prepare:input.prepare === true};
    if (effect === 'respawn-beam' && /^(asaba|mio)[46](-fail)?$/.test(input.nurseTake)) saved.nurseTake = input.nurseTake;
    const b = QJ.MPMZ.Shoot({img:'',position:[0,0],initialRotation:0,moveType:['S',0],
        opacity:0,existData:[],groupName:[],collisionBox:['C',1],isPluginObject:true,
        ...(input.immuneTimeStop === true ? {immuneTimeStop:true} : {}),
        extra:{pixelFX:saved},moveF:[[1,0,QJ.MPMZ.tl.pixelFxMove]],
        deadF:[[QJ.MPMZ.tl.pixelFxDead]]});
    if (!b) throw Error('QJ failed to create PixelFX bullet');
    attach(b); ensureLayer(); error = null; scheduleFlush(); return id;
}
// A bullet carrying the effect on its own sprite: QJ's position, moveType and z layer place it.
// The bullet keeps its own game rules (existData, collision, moveF); stop() ends only the effect.
function shoot(effect, input = {}, params = {}) {
    if (!EFFECTS[effect]) throw Error('Unknown effect: '+effect);
    if (!globalThis.QJ?.MPMZ?.Shoot) throw Error('PixelFX requires QJ-MapProjectileMZ');
    if (!mapActive()) throw Error('PixelFX.shoot requires an active map scene');
    syncContext();
    const id = input.id == null ? null : String(input.id);
    if (id && entries.has(id)) disposeEntry(entries.get(id),true);
    if (entries.size >= config.maxInstances) throw Error('PixelFX instance limit reached');
    if (!entries.size) resetStats();
    const extra = params.extra && typeof params.extra === 'object' ? params.extra : {};
    // prepare: recorded but not shown until startPrepared() (several effects that must appear on one frame)
    const b = QJ.MPMZ.Shoot({img:'',...params,extra:{...extra,pixelFX:{version:1,id,effect,options:options(input),host:true,stream:input.stream === true,prepare:input.prepare === true}},
        moveF:[...(params.moveF || []),[1,0,QJ.MPMZ.tl.pixelFxMove]]});
    if (!b) return null;
    attach(b); error = null; scheduleFlush(); return b;
}
// Entries are named by id; a bullet object names its own effect.
const entryOf = target => entries.get(target && typeof target === 'object' ? descriptor(target)?.id : String(target));
function set(id, patch) {
    syncContext();
    const e = entryOf(id); if (!e) return false;
    const before = simOptions(e.effect, e.options, e.actorKey);
    e.options = e.saved.options = options(patch,e.options);
    const after = simOptions(e.effect, e.options, e.actorKey);
    if (JSON.stringify(before) === JSON.stringify(after)) return true;
    if (e.initial) startCycle(e, e.cycle); // nothing on screen yet: simply play the new combination
    else if (e.mode === 'cache' && !e.stage) goLive(e, before); // a staged effect takes them from its next stage
    return true;
}
// A bullet's effect turns into another that plays alike, or the same one with new options (tint, a staged effect's direction), on
// the same clock, so it shows no seam. False until the new one is recorded (it is asked for now): try again later, the old one plays on.
function swap(target, effect, patch = {}) {
    syncContext();
    const e = entryOf(target);
    if (!e || !EFFECTS[effect]) return false;
    const opts = options(patch, e.options), sim = simOptions(effect, opts, e.actorKey, e.stage);
    if (e.effect === effect && JSON.stringify(sim) === JSON.stringify(simOptions(effect, e.options, e.actorKey, e.stage))) return true;
    const c = recording(effect, partFps(effect, e.stage), sim);
    if (!c.complete) { c.background = true; c.lastUsed = tick; scheduleFlush(); return false; }
    const {bullet, saved, time, cycle} = e;
    disposeEntry(e);
    saved.effect = effect; saved.options = opts;
    const next = attach(bullet);
    if (next) { next.time = time; next.cycle = cycle; }
    return !!next;
}
// Let a staged effect end the way it ends: a held freeze bursts now (or right after it has formed). ending
// names another of its parts to end with (a smashed midas statue: 'break'). Until it is ending any ending goes;
// after that only an interrupting one, over one that is not. Returns the ending it will play (other effects
// simply stop: true).
function release(id, ending = 'out') {
    syncContext();
    const e = entryOf(id); if (!e) return false;
    if (!e.stage) { stop(id); return true; }
    // an ending is a part of its own, not in or hold, nor one that only follows another (midas rest)
    const parts = EFFECTS[e.effect].parts, follows = Object.values(parts).some(p => p.then === ending);
    const want = parts[ending] && ending !== 'in' && ending !== 'hold' && !follows ? ending : 'out';
    if (!parts[e.ending || 'out'].interrupt && (holding(e) || parts[want].interrupt)) e.ending = e.saved.ending = want;
    e.released = e.saved.released = true;
    return e.ending || 'out';
}
// Hand a playing instance to a live simulation, replayed from the recording's options to the frame now due.
function goLive(e, from) {
    const spec = EFFECTS[e.effect], length = Math.round((spec.loop || spec.seconds) * e.fps), f = frameNow(e);
    const frame = spec.loop ? f % length : Math.min(f - e.cycle, length - 1);
    e.mode = 'live';
    e.live = {token:++token, origin:f - frame, start:{options:from, frame}, texture:null, w:0, h:0};
}
function endCycle(e) {
    dropLive(e);
    if (!e.options.repeat) { finish(e); return; }
    startCycle(e, frameNow(e));
}
// A one-shot played out: play()'s hidden bullet goes; a hosted bullet goes only with removeOnEnd.
// A stage that ends with the character gone leaves its body hidden (until its sprite goes with it).
// A failed nurse summon ends with no one there: the game deletes the event right after.
function finish(e) {
    if (EFFECTS[e.effect].parts?.[e.stage]?.gone || e.saved.nurseTake?.endsWith('-fail')) e.hiddenBody = null;
    disposeEntry(e, true, !e.hosted || e.options.removeOnEnd);
}
// An effect from play() fades out over these frames (on top of its fade-in and opacity), then stops: the end of a
// CG on a black screen, or a loop on a character (bleeding), which stop() would cut off. Effects on a bullet keep their own endings.
function fadeOut(id, frames = 30) {
    syncContext();
    const e = entryOf(id); if (!e || e.hosted) return false;
    if (!e.fadeOut) e.fadeOut = {from:Graphics.frameCount, frames:Math.max(1, numeric(frames,30,1,600))};
    return true;
}
// The size of the body an effect wraps, in the sprite's own pixels (as tall as it is on its sheet, whatever it was read at);
// null before it has been read. A bleeding character's blood puddles grow by it.
function body(id) {
    const e = entryOf(id), a = e?.actorKey && actors.get(e.actorKey);
    if (!a) return null;
    const k = e.actorScale || 1;
    return {w:Math.round(a.w * k), h:Math.round(a.h * k)};
}
// How many more effects fit before play()/shoot() throw 'PixelFX instance limit reached'.
// Decorative effects check it to leave room for the ones that matter.
function room() {
    syncContext();
    return Math.max(0, config.maxInstances - entries.size);
}
function stop(id) {
    syncContext();
    const e = entryOf(id); if (e) disposeEntry(e,true);
    if (!entries.size && !backgroundWork()) releaseRuntime();
}
function prewarm(effect, input = {}) {
    if (!EFFECTS[effect]) throw Error('Unknown effect: '+effect);
    if (!mapActive()) throw Error('PixelFX.prewarm requires an active map scene');
    syncContext();
    // A character effect is recorded for the frame its character (actorFrom or eventId) shows right now.
    // An icon is its own actor, as in shoot().
    const o = options(input), id = o.actorFrom ?? o.eventId, target = id == null || o.icon != null ? null : characterOf(id);
    const shot = !EFFECTS[effect].actor ? null : o.icon != null ? captureIcon(o.icon) : target ? captureActor(SceneManager._scene._spriteset?.findTargetSprite?.(target)) : null;
    if (EFFECTS[effect].actor && (target || o.icon != null) && !shot) return null;
    let first = null;
    for (const part of EFFECTS[effect].parts ? Object.keys(EFFECTS[effect].parts) : [null]) {
        const c = recording(effect, partFps(effect, part), simOptions(effect, o, shot?.key, part));
        if (!c.complete) { c.background = true; c.lastUsed = tick; scheduleFlush(); }
        first = first || c.key;
    }
    return first;
}
function dropUnusedActors() {
    const kept = new Set([...cache.values()].map(c => c.options.actor).concat([...entries.values()].map(e => e.actorKey)));
    for (const key of actors.keys()) if (!kept.has(key)) actors.delete(key);
}
function clearCache() {
    const before = cache.size;
    for (const c of cache.values()) c.background = false;
    evict(true);
    dropUnusedActors();
    return before - cache.size;
}
// For the game to call after a transfer (common event 21), while the screen is dark. Recordings are reused across maps, so
// only those neither of the last two calls saw played go, and never any part of an effect on screen, parts it has yet to
// reach included (the event also runs mid-map: tarot, bonfire). Pixi's texture check runs now, rather than wherever its timer falls in play, and drops what has sat idle from
// video memory; their data stays for the next use.
function reclaim() {
    syncContext();
    const since = mapStarts.shift(), used = inUse(), shared = c => `${c.effect}:${c.options.seed}:${c.options.actor}`;
    const playing = new Set([...entries.values()].map(e => e.key && cache.get(e.key)).filter(Boolean).map(shared));
    mapStarts.push(tick);
    for (const c of [...cache.values()]) if (c.lastUsed < since && !used.has(c.key) && !playing.has(shared(c))) dropRecording(c);
    dropUnusedActors();
    const gc = Graphics.app?.renderer?.textureGC;
    if (gc) { gc.run(); gc.checkCount = 0; }
}
function elapsed(id) { return entryOf(id)?.time ?? 0; }
// How far the fire of an effect shot with bend: true is swept (see BendMesh), for the game to set every frame. Not saved.
function bend(target, x = 0, y = 0, base = 0, length = 48) {
    syncContext();
    const e = entryOf(target);
    if (!e) return false;
    e.bend = {x:Number(x) || 0, y:Number(y) || 0, base:Number(base) || 0, length:Math.max(1, Number(length) || 48)};
    // The game's moveF may run before pixelFxMove; after a scene change the cached host is the old, destroyed sprite.
    if (e.hosted || e.onCharacter) hostOf(e);
    place(e);
    return true;
}
function bullet(id) { syncContext(); return entryOf(id)?.bullet || null; }
// The host sprite: a bullet's own sprite carries QJ's position, movement and z layer; a character's sprite
// carries the character, and the effect draws right over it. Spritesets rebuild both on every map scene, so a
// lost host is looked up again (one scan of its container).
function hostOf(e) {
    const h = e.hostSprite, target = e.onCharacter ? characterOf(e.options.eventId) : e.bullet;
    if (h && !h._destroyed && h.parent && (e.onCharacter ? h._character : h.data) === target) return h;
    const spriteset = SceneManager._scene?._spriteset;
    e.hostSprite = (target && (e.onCharacter ? spriteset?.findTargetSprite?.(target) : spriteset?.findBulletSpriteQJ?.(e.bullet.index))) || null;
    if (e.hostSprite && e.sprite && e.sprite.parent !== e.hostSprite) e.hostSprite.addChild(e.sprite);
    return e.hostSprite;
}
// Hide just the body quads while the beam supplies their pixels. Children (including
// the beam) still render. The override belongs only to these sprite instances.
const hiddenBodies = new WeakMap();
const skipBody = () => {};
function releaseBody(e) {
    for (const sprite of e.hiddenBody) {
        const state = hiddenBodies.get(sprite);
        if (--state.users) continue;
        if (sprite._render === skipBody) {
            if (state.original) Object.defineProperty(sprite, '_render', state.original);
            else delete sprite._render;
        }
        hiddenBodies.delete(sprite);
    }
    e.hiddenBody = null;
}
function hideBody(e, host) {
    const parts = e.hiddenBody;
    if (parts && parts[0] === host && (!host?._upperBody || parts.includes(host._upperBody)) &&
        (!host?._lowerBody || parts.includes(host._lowerBody))) return;
    if (parts) releaseBody(e);
    if (!host) return;
    e.hiddenBody = [host, host._upperBody, host._lowerBody].filter(Boolean);
    for (const sprite of e.hiddenBody) {
        let state = hiddenBodies.get(sprite);
        if (!state) {
            state = {users:0, original:Object.getOwnPropertyDescriptor(sprite,'_render')};
            hiddenBodies.set(sprite,state);
            sprite._render = skipBody;
        }
        state.users++;
    }
}
// Something standing on the ground and going this way on screen (degrees, 0 right, 90 down): its x axis lies along the path, as short as
// the floor foreshortens it, and up stays up. Side on it is as drawn; coming straight at the camera it would be a line, so it keeps a sliver.
function groundBasis(heading, tilt, sliver = .3) {
    const a = heading * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), r = 1 / Math.hypot(c, s / tilt);
    const x = c * r, y = s * r;
    return [Math.abs(x) < sliver ? (x < 0 ? -sliver : sliver) : x, y];
}
function place(e) {
    if (!e.sprite) return;
    const o = e.options;
    if (e.hosted || e.onCharacter) {
        const h = e.hostSprite;
        if (e.onCharacter && (EFFECTS[e.effect].screenBeam || EFFECTS[e.effect].parts?.[e.stage]?.hideBody)) hideBody(e,h);
        // Upright whatever QJ's imgRotation does, unless asked to turn with it; a bullet's blend mode is copied (Pixi does not inherit it).
        e.sprite.visible = !e.empty && !e.fadeOutDone;
        // actorScale: a body read smaller than it is (maxBody) is shown scaled back up
        const k = o.scale * (e.actorScale || 1);
        e.sprite.position.set(o.x+e.shiftX,o.y+e.footY); e.sprite.scale.set(o.flip ? -k : k,k);
        if (o.heading != null) {
            const [x, y] = groundBasis(o.heading,o.tilt);
            e.sprite.scale.x = o.scale * Math.hypot(x,y); e.sprite.skew.y = Math.atan2(y,x);
        }
        // Drill_CoreOfEventFrame sorts the tilemap by z and zIndex, the screen y on characters and unset on QJ's sprites
        if (o.ySort && h) h.__drill_zIndex = h.zIndex = h.y;
        e.sprite.rotation = o.rotate ? 0 : -(h?.rotation || 0); e.sprite.blendMode = e.hosted ? h?.blendMode || 0 : 0;
        if (e.sprite instanceof BendMesh) { const b = e.bend; e.sprite.bendTo(b?.x || 0, b?.y || 0, b?.base || 0, b?.length || 48); }
        // fadeIn counts from the first frame it has to show, as below; a bullet's own opacity (its death fade) multiplies in as its parent's
        let fin = 1;
        if (o.fadeIn > 0) { if (!e.empty) e.fadeTick = (e.fadeTick || 0) + 1; fin = Math.min(1, (e.fadeTick || 0) / o.fadeIn); }
        if (e.onCharacter && e.fadeOut) fin *= fadeOutLeft(e);
        if (o.fadeIn > 0 || (e.onCharacter && e.fadeOut)) e.sprite.alpha = fin;
        return;
    }
    const target = o.eventId === -1 ? globalThis.$gamePlayer : o.eventId > 0 ? globalThis.$gameMap?.event(o.eventId) : null;
    e.sprite.visible = !e.empty && (o.eventId == null || o.eventId === 0 || !!target);
    e.sprite.position.set((target?.screenX() || 0)+o.x,(target?.screenY() || 0)+o.y+e.footY*o.scale);
    e.sprite.scale.set(o.scale);
    // fadeIn: frames to fade in over, counted from the first frame the effect has to show (a first recording can take a while)
    // opacity: a fixed strength for the whole effect, on top of the fade-in and the picture it follows
    let fin = o.opacity ?? 1;
    if (o.fadeIn > 0) { if (!e.empty) e.fadeTick = (e.fadeTick || 0) + 1; fin *= Math.min(1, (e.fadeTick || 0) / o.fadeIn); }
    if (e.fadeOut) fin *= fadeOutLeft(e);
    if (o.picture) followPicture(e, o, fin); else if (o.fadeIn > 0 || fin < 1 || e.fadeOut) e.sprite.alpha = fin;
}
// fadeOut(): fading away over its frames, counted on the game's clock, then stopped; how much of it is left
function fadeOutLeft(e) {
    const k = 1 - (Graphics.frameCount - e.fadeOut.from) / e.fadeOut.frames;
    if (k <= 0 && !e.fadeOutDone) {
        e.fadeOutDone = true; e.sprite.visible = false;
        const id = e.saved?.id; if (id != null) queueMicrotask(() => { if (entries.get(id) === e) stop(id); });
    }
    return Math.max(0, Math.min(1, k));
}
// picture: the effect shows as strongly as that picture (its opacity over pictureMax), fades in and out with it, and
// ends once the picture is erased, or has faded back to 0 after showing (a black screen's fade-out)
function followPicture(e, o, fin = 1) {
    const pic = globalThis.$gameScreen?.picture(o.picture);
    const a = pic ? Math.max(0, Math.min(1, pic.opacity() / o.pictureMax)) : 0;
    e.sprite.alpha = a * fin;
    if (a > 0) e.pictureSeen = true;
    if ((!pic || (e.pictureSeen && a === 0)) && !e.pictureDone) {
        e.pictureDone = true; e.sprite.visible = false;
        const id = e.saved?.id; if (id != null) queueMicrotask(() => { if (entries.get(id) === e) stop(id); });
    }
}
// smooth: for thin lines that get turned to any angle, which nearest pixels would chew up
// premultiplied: frames the runtime already multiplied by alpha, for Screen blend, whose NPM form tints the floor
function baseTexture(f, {smooth = false, premultiplied = false}) {
    return new PIXI.BaseTexture(new PIXI.BufferResource(f.data,{width:f.w,height:f.h}),{scaleMode:smooth ? PIXI.SCALE_MODES.LINEAR : PIXI.SCALE_MODES.NEAREST,
        alphaMode:premultiplied ? PIXI.ALPHA_MODES.PMA : PIXI.ALPHA_MODES.NPM,format:PIXI.FORMATS.RGBA,type:PIXI.TYPES.UNSIGNED_BYTE,mipmap:PIXI.MIPMAP_MODES.OFF});
}
// Upload on arrival so playback later only swaps textures. The resource keeps its data for context loss.
function upload(base) {
    const begin = performance.now();
    Graphics.app.renderer.texture.bind(base);
    sample('uploadSubmitMs',performance.now()-begin);
}
// f: {texture|null, ox, oy}; the pivot puts the effect's origin on the sprite position.
function showFrame(e, f, key = null) {
    e.initial = false;
    if (e.shown === f) return;
    e.shown = f; e.shownKey = key; e.empty = !f.texture;
    if (!e.sprite) {
        e.sprite = EFFECTS[e.effect].screenBeam ? new ScreenBeamMesh(e.effect === 'warp-out') : e.options.bend ? new BendMesh() :
            e.options.path ? new PathRope() : new EffectSprite(); e.sprite.owner = e;
        const into = e.hosted || e.onCharacter ? hostOf(e) : e.options.overlay ? overlayLayer() : layer;
        into?.addChild(e.sprite);
        // zIndex: screen effects sharing a layer stack by it, not by whose first frame came back first (a light effect
        // played over a heavy one would otherwise end up under it)
        if (into && !e.hosted && !e.onCharacter && e.options.zIndex) { e.sprite.zIndex = e.options.zIndex; into.sortableChildren = true; }
    }
    if (f.texture && (f.shaft || e.sprite instanceof BendMesh)) e.sprite.setFrame(f);
    else if (f.texture && e.sprite instanceof PathRope) e.sprite.setFrame(f, e.options.clip == null ? f.texture : clipped(e, f), e.options.path);
    else if (f.texture) { e.sprite.texture = e.options.clip == null ? f.texture : clipped(e, f); e.sprite.pivot.set(-f.ox,-f.oy); }
    place(e);
}
// clip: shown only up to this many effect pixels right of the origin, for a beam stopped short (by a wall). Only what is
// shown changes, so one recording serves every length: the cut is a smaller rectangle of the frame's own texture.
function clipped(e, f) {
    const t = f.texture, r = t.frame, w = Math.max(0, Math.min(r.width, Math.ceil(e.options.clip - f.ox)));
    if (w >= r.width) return t;
    if (w <= 0) return PIXI.Texture.EMPTY;
    const c = e.clipTexture;
    if (c && c.baseTexture === t.baseTexture && c.frame.x === r.x && c.frame.y === r.y && c.frame.width === w && c.frame.height === r.height) return c;
    e.clipTexture = new PIXI.Texture(t.baseTexture, new PIXI.Rectangle(r.x, r.y, w, r.height));
    c?.destroy(false);
    return e.clipTexture;
}
// Install a drawable frame under every character before the event reveals the group.
// By default wait for complete takes. A streaming cutscene may start at the first drawable frame.
function startPrepared(ids, {stream = false} = {}) {
    const group = ids.map(id => entries.get(id));
    if (!group.length || group.some(e => !e || !live(e) || !e.saved.prepare)) return 'failed';
    const starts = [];
    for (const e of group) {
        const c = cache.get(e.key);
        if (c?.loadError) return 'failed';
        if (!c || (!stream && !c.complete) || isPaused(e) || (e.onCharacter && !hostOf(e)?.parent)) return 'pending';
        const index = c.frames.findIndex(f => f.texture && (e.effect !== 'respawn-beam' || !f.shaft || f.shaft.w > 0));
        if (index < 0) return c.complete ? 'failed' : 'pending';
        starts.push({e,c,index});
    }
    for (const {e,c,index} of starts) {
        if (c.external) e.footY = c.footY;
        e.saved.prepare = false;
        e.stream = stream;
        e.time = (e.cycle + index) / e.fps;
        showFrame(e,c.frames[index],c.key);
    }
    return 'started';
}
// A way the character has not faced yet is read from a frame standing on the floor the first body stood on (within 3
// pixels): not during a Drill act, nor on an act's last frame held after it ends. An attack's frames sit lower or higher in
// the picture than the frames it walks with (the golem's slam 16 pixels lower), and a body read off one would put the
// fire that far off for as long as it faces that way. Until such a frame shows, the effect keeps the way it has.
function turnReady(e, c) {
    if (c._drill_EASe_controller?.drill_COAS_isPlayingAct?.()) return false;
    const sprite = SceneManager._scene?._spriteset?.findTargetSprite?.(c);
    const shot = sprite && capturePose(sprite, c, e.options.trim, EFFECTS[e.effect].maxBody || 0);
    return !!shot && (e.turnFloor == null || Math.abs(shot.footY - e.turnFloor) <= 3);
}
// Read an effect's body again from what its character shows now, on the same clock: the old body stays on screen until
// the new one's recording has a frame. For a boss lit in one pose that then stands differently (the golem catches fire as
// it roars, arms flung wide, and fights standing). An effect with recapture waits for a frame on its floor (turnReady)
// and forgets the ways it kept; any other reads at once. False if the effect has no body of a character to read.
function reread(id) {
    syncContext();
    const e = entryOf(id);
    if (!e || !EFFECTS[e.effect].actor || e.options.icon != null || e.actorKey === 'stock') return false;
    if (e.hosted && e.options.recapture && e.options.actorFrom != null) { e.reread = true; return true; }
    e.actorKey = null; startCycle(e, e.cycle);
    return true;
}
function present(e) {
    if (e.mode === 'live') return; // live frames are shown as they arrive
    // an effect on a character ends with it (an event removed or erased while frozen)
    if (e.onCharacter) {
        const c = characterOf(e.options.eventId); if (!c || c._erased) { disposeEntry(e,true); return; }
        // recapture: the character turned, so the effect moves onto that way's frame, on the same clock (until its
        // recording has a frame the old one stays on screen)
        if (e.options.recapture && e.actorKey && c.direction() !== e.pose) { e.actorKey = null; startCycle(e, e.cycle); }
    } else if (e.hosted && e.options.recapture && e.actorKey && e.options.actorFrom != null) {
        // the same for an effect on a bullet that wears actorFrom's body (a boss burning, which turns as it chases)
        const c = characterOf(e.options.actorFrom), way = c?.direction();
        // reread(): every way is read again, starting with this one, once a frame stands on the floor (turnReady)
        if (c && !c._erased && e.reread && turnReady(e, c)) { e.reread = false; e.turnShots = null; e.actorKey = null; startCycle(e, e.cycle); }
        else if (c && !c._erased && way !== e.pose && (e.turnShots?.[way] || turnReady(e, c))) { e.actorKey = null; startCycle(e, e.cycle); }
    }
    // holdWhile on an effect without stages (a loop on a character): it fades out once that QJ bullet group is gone
    if (!e.stage && !e.hosted && e.options.holdWhile && !e.fadeOut && !e.saved.prepare && !groupAlive(e.options.holdWhile))
        e.fadeOut = {from:Graphics.frameCount, frames:20};
    if (!e.key) { startCycle(e, e.cycle); if (!e.key) return; } // its character was still loading
    const c = cache.get(e.key);
    if (!c) { startCycle(e, e.cycle); return present(e); } // evicted while queued: record it again
    if (e.saved.prepare) return;
    if (c.external) {
        if (c.loadError) { finish(e); return; }
        if (!c.complete) return;
        e.footY = c.footY;
    }
    if (e.stage) {
        // holdWhile: held as long as that QJ bullet group has a bullet, whatever ends it
        if (holding(e) && !e.released && e.options.holdWhile && !groupAlive(e.options.holdWhile)) e.released = e.saved.released = true;
        const key = e.key;
        if (!advanceStage(e, c)) return;
        if (e.key !== key) return present(e);
    }
    let i = frameNow(e) - e.cycle;
    if (!c.loop && i >= c.length) {
        if (!e.options.repeat) { finish(e); return; }
        startCycle(e, e.cycle + c.length * Math.floor(i / c.length));
        return present(e);
    }
    if (c.loop) i %= c.length;
    e.want = i; c.lastUsed = tick;
    // A recording running behind holds its newest frame; the clock itself stays on time.
    const k = Math.min(i, c.frames.length - 1);
    if (k >= 0) showFrame(e, c.frames[k], c.key);
}
function liveFrame(e, f) {
    const L = e.live;
    if (!f.w) { showFrame(e, {texture:null}); return; }
    let old = null;
    if (L.texture && L.w === f.w && L.h === f.h) { const r = L.texture.baseTexture.resource; r.data = f.data; r.update(); }
    else { old = L.texture; L.texture = new PIXI.Texture(baseTexture(f,EFFECTS[e.effect])); L.w = f.w; L.h = f.h; }
    upload(L.texture.baseTexture);
    showFrame(e, {texture:L.texture, ox:f.ox, oy:f.oy, shaft:f.shaft});
    old?.destroy(true);
}
function accept(result) {
    sample('computeMs',result.computeMs); metrics.batches++; metrics.deferred += result.deferred || 0;
    for (const f of result.frames) {
        if (f.kind === 'record') {
            const c = cache.get(f.key);
            if (!c || c.complete || f.index !== c.frames.length) continue;
            const texture = f.w ? new PIXI.Texture(baseTexture(f,EFFECTS[c.effect])) : null;
            if (texture) upload(texture.baseTexture);
            c.frames.push({texture, ox:f.ox, oy:f.oy, shaft:f.shaft});
            c.bytes += f.data.byteLength; cacheBytes += f.data.byteLength;
            if (c.frames.length >= c.length) { c.complete = true; c.background = false; }
            metrics.recorded++; metrics.textures++; metrics.bytes += f.data.byteLength;
            continue;
        }
        const e = entries.get(f.id);
        if (!e || !live(e) || e.mode !== 'live' || e.live.token !== f.token || isPaused(e)) continue;
        metrics.lastParticles[f.id] = f.particles; metrics.liveFrames++; metrics.textures++; metrics.bytes += f.data.byteLength;
        if (f.done) endCycle(e); else liveFrame(e, f);
    }
}
// Recordings wanted now (urgent), a few frames ahead, and unfinished ones in leftover budget; live instances.
function buildJobs() {
    const jobs = [], need = new Map();
    for (const e of entries.values()) {
        const priority = e.options.priority;
        if (e.mode === 'live') {
            jobs.push({kind:'live', id:e.id, token:e.live.token, effect:e.effect, fps:e.fps,
                options:simOptions(e.effect, e.options, e.actorKey), frame:frameNow(e) - e.live.origin, start:e.live.start,
                render:touched.has(e) && !isPaused(e), priority, urgent:true});
            continue;
        }
        const c = cache.get(e.key);
        if (!c || c.external || c.complete) continue;
        const n = need.get(c) || {to:-1, priority:-Infinity, urgent:false};
        if (!isPaused(e) || e.initial) {
            n.to = e.saved.prepare ? c.length - 1 : Math.max(n.to, Math.min(c.length - 1, e.want + Math.max(e.stream ? 1 : 0, Math.ceil(config.lookahead * e.fps / 30))));
            n.urgent = n.urgent || c.frames.length <= e.want;
        }
        n.priority = Math.max(n.priority, priority); need.set(c, n);
    }
    // Unfinished takes nobody watches use leftover budget while effects play; prewarms also run alone.
    const idle = [...cache.values()].filter(c => !c.external && !c.complete && !need.has(c) && (c.background || entries.size))
        .sort((a,b) => (b.background - a.background) || (b.lastUsed - a.lastUsed)).slice(0, config.backgroundJobs);
    for (const c of idle) need.set(c, {to:c.length - 1, priority:-Infinity, urgent:false});
    for (const [c, n] of need) jobs.push({kind:'record', key:c.key, effect:c.effect, fps:c.fps, options:c.options,
        from:c.frames.length, to:n.to, priority:n.priority, urgent:n.urgent});
    return jobs.sort((a,b) => (b.priority - a.priority || 0) || (b.urgent - a.urgent));
}
// A live instance stays on the fps clock, or it would draw the same frame twice, and on the main thread the budget is the game's
// own frame time. Recording in a Worker has no clock and costs the game nothing, so only the batch still out holds it back.
const paced = () => mode !== 'worker' || [...entries.values()].some(e => e.mode === 'live');
function request() {
    const now = performance.now();
    if (paced() && ready && now < nextFrame) return;
    const jobs = buildJobs();
    if (!jobs.some(j => j.kind === 'live' ? j.render : j.to >= j.from)) return; // all cached: Worker idles
    startBackend();
    if (!ready) return;
    if (inFlight) {metrics.busySkips++; return;}
    const interval = 1000/numeric(config.fps,30,5,60);
    nextFrame = (nextFrame || now) + interval;
    if (nextFrame <= now) nextFrame = now + interval;
    const budgetMs = mode === 'worker' ? config.workerBudgetMs : config.budgetMs;
    const message = {type:'render', seq:++sequence, jobs, budgetMs, maxPerJob:config.maxPerJob};
    // Each character's pixels go to a backend once; jobs name it by key.
    for (const j of jobs) for (const key of [j.options.actor, j.start?.options.actor]) {
        if (!key || sentActors.has(key) || !actors.has(key)) continue;
        (message.actors ||= {})[key] = actors.get(key); sentActors.add(key);
    }
    if (mode === 'worker') { inFlight = {seq:sequence, started:now}; worker.postMessage(message); }
    else accept(engine.run(message));
}
// Each moveF touches only its own instance. A microtask batches all QJ callbacks
// from this JS turn; no global update loop, N workers, or N full-manager scans.
function scheduleFlush() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; flush(); });
}
function move() {
    const begin = performance.now();
    try {
        syncContext();
        if (!mapActive()) return;
        const e = attach(this);
        if (!e || !live(e) || isPaused(e)) return;
        const recording = e.stream && cache.get(e.key);
        // Advance in source-animation seconds, holding streamed effects until the next frame is resident.
        // until: the clock stops there (and catches up again when the game moves it on)
        let nextTime = e.time + (EFFECTS[e.effect].playbackRate ?? 1)*e.options.rate/60;
        if (e.options.until != null) nextTime = Math.max(e.time, Math.min(nextTime, e.options.until));
        if (!e.initial && (!recording || recording.complete || Math.floor(nextTime * e.fps + 1e-6) - e.cycle < recording.frames.length)) {
            e.time = nextTime;
        }
        if (e.hosted || e.onCharacter) hostOf(e);
        place(e); touched.add(e); scheduleFlush();
    } catch (e) { fail(e); }
    finally { sample('callbackMs',performance.now()-begin); }
}
function dead() {
    const saved = descriptor(this), e = saved && entries.get(saved.id);
    if (saved) saved.retired = true;
    if (e?.bullet === this) disposeEntry(e);
    if (!entries.size && !backgroundWork()) releaseRuntime();
}
function flush() {
    const begin = performance.now();
    try {
        syncContext();
        if (!mapActive()) return;
        for (const e of [...entries.values()]) if (!live(e)) disposeEntry(e);
        if (!entries.size && !backgroundWork()) {releaseRuntime(); return;}
        ensureLayer();
        if (pending) {const result = pending; pending = null; accept(result);}
        tick++;
        for (const e of [...entries.values()]) if (e.initial || (touched.has(e) && !isPaused(e))) present(e);
        if (!entries.size && !backgroundWork()) {releaseRuntime(); return;} // the last one-shot just ended
        evict();
        request();
    } catch (e) { fail(e); }
    finally { touched.clear(); sample('updateMs',performance.now()-begin); }
}
function setMode(value) {
    if (!['worker','main'].includes(value)) throw Error('Mode must be worker or main');
    stopAll(); mode = value; error = null;
}
function demo() {
    stopAll();
    play('ripples','ripples',{x:Graphics.width*.3,y:Graphics.height*.7});
    play('pillar','flame-pillar',{x:Graphics.width*.7,y:Graphics.height*.7,repeat:true});
}
globalThis.ShiroinPixelFX = {groundBasis,captureIcon,play,shoot,set,swap,stop,room,body,reread,fadeOut,release,stopAll,prewarm,startPrepared,clearCache,reclaim,bullet,elapsed,bend,demo,stats,resetStats,setMode,config,
    pause(value = true) { if (globalThis.$gameMap) $gameMap._pixelFxPaused = !!value; },
    get paused() {return !!globalThis.$gameMap?._pixelFxPaused;}};
if (!globalThis.QJ?.MPMZ) throw Error('Load PixelFX after QJ-MapProjectileMZ');
QJ.MPMZ.tl = QJ.MPMZ.tl || {};
QJ.MPMZ.tl.pixelFxMove = move;
QJ.MPMZ.tl.pixelFxDead = dead;
// Lifecycle only: catches direct removeBulletQJ/destroy, map reset, and paused loads.
// Animation clocks, following, and recurring render requests are driven by moveF.
document.addEventListener('visibilitychange',() => {if (document.hidden) watchingActive = false;});
setInterval(housekeeping,250);
if (globalThis.PluginManager?.registerCommand) {
    PluginManager.registerCommand(pluginName,'Play',a => play(a.id,a.effect,JSON.parse(a.options || '{}')));
    PluginManager.registerCommand(pluginName,'Set',a => set(a.id,JSON.parse(a.options || '{}')));
    PluginManager.registerCommand(pluginName,'Stop',a => stop(a.id));
    PluginManager.registerCommand(pluginName,'StopAll',stopAll);
    PluginManager.registerCommand(pluginName,'Prewarm',a => prewarm(a.effect,JSON.parse(a.options || '{}')));
    PluginManager.registerCommand(pluginName,'Release',a => release(a.id,a.ending || 'out'));
    PluginManager.registerCommand(pluginName,'Demo',demo);
}
})();
