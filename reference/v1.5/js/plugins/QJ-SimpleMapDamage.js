//=============================================================================
// RPG Maker MV QJ-SimpleMapDamage.js
//=============================================================================
/*:
 * @target MZ
 * @plugindesc Simple Map Damage[23-10-17]
 * @author Qiu Jiu
 * @help
 * QJ-SimpleMapDamage.js
 *
 * 一个极度简单的伤害显示插件。
 * 需要将一个名叫damageQJ.png的图片放在img/system下。
 *
 * SimpleMapDamageQJ.put(index,eventId,number,ox,oy,critical);
 *
 * index:行数，img/system/damageQJ.png图中第几行的伤害数字
 * eventId:显示在谁的头顶上，写-1时代表玩家，写0时代表当前事件
 * number:伤害数字
 * ox:起始点x偏移
 * oy:起始点y偏移，默认为-96
 * critical:可选，传入 true 时以 1.5 倍大小显示伤害数字
 *
 * @param switch
 * @text 显示开关
 * @desc 打开此开关后才会显示
 * @type switch
 * @default 7
 *
*/
//=============================================================================
// 
//=============================================================================
let SMDPointer = null;
const SMD_Game_Interpreter_executeCommand = Game_Interpreter.prototype.executeCommand;
Game_Interpreter.prototype.executeCommand = function() {
    SMDPointer=this._eventId;
    return SMD_Game_Interpreter_executeCommand.call(this);
};
const SimpleMapDamageQJ = {
    damageTextList:[],
    saveDamagePosition:[
        [0,-2],[0,-4],[0,-6],[0,-8],[0,-10],[0,-12],[0,-14],[0,-16],
        [0,-12],[0,-8],[0,-4],[0,0],
        [0,-2],[0,-4],[0,-6],[0,-8],[0,-10],[0,-12],
        [0,-8],[0,-4],[0,0],       
        [0,0],[0,0],[0,0],[0,0],
        [0,-2],[0,-4],[0,-6],[0,-8],[0,-10],[0,-12],[0,-14],[0,-16],[0,-18],[0,-20],[0,-22],[0,-24],[0,-26],
    ],
    createTexture:function(bitmap) {
        let lsCanvas = document.createElement('canvas');
        let lscontext = lsCanvas.getContext('2d');
        let lsBaseTexture = null;
        let w=bitmap.width;
        let h=bitmap.height;
        lsCanvas.width = w;
        lsCanvas.height = h;
        lsBaseTexture = new PIXI.BaseTexture(lsCanvas);
        lsBaseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
        lsBaseTexture.width = w;
        lsBaseTexture.height = h;
        lscontext.globalCompositeOperation = 'source-over';
        lscontext.drawImage(bitmap.canvas,0,0,w,h,0,0,w,h);   // MZ：文件bitmap用_image，bitmap.canvas(getter)会按需生成canvas
        lsBaseTexture.update();
        return lsBaseTexture;
    },
    baseTexture:null,
    put:function(index,eventId,number,ox = 0,oy = -96,critical = false) {
        if (eventId===-1) {
            ox+=$gamePlayer.screenX()+$gameMap.displayX()*48;
            oy+=$gamePlayer.screenY()+$gameMap.displayY()*48;
        } else {
            if (eventId===0) eventId = SMDPointer;
            const event = $gameMap.event(eventId);
            if (!event) return;
            ox+=event.screenX()+$gameMap.displayX()*48;
            // QJ 碰撞体中心不随跳跃抬高，飘字需另外扣除起跳高度。
            oy+=event.screenBoxYShowQJ()-event.jumpHeight()+$gameMap.displayY()*48;
        }
        SimpleMapDamageQJ.damageTextList.push([index,typeof number === "number"?number:null,ox,oy,critical === true]);
    },
    // 按地图像素坐标弹数字：给没有事件的目标用（如可破坏子弹，传它的 x、y）。偏移含义和 put 相同
    putAt:function(index,mapX,mapY,number,ox = 0,oy = -96,critical = false) {
        SimpleMapDamageQJ.damageTextList.push([index,typeof number === "number"?number:null,mapX+ox,mapY+oy,critical === true]);
    },
    switchId:Number(PluginManager.parameters("QJ-SimpleMapDamage").switch)
};
//=============================================================================
//
//=============================================================================
SimpleMapDamageQJ.Spriteset_Map_createUpperLayer = Spriteset_Map.prototype.createUpperLayer;
Spriteset_Map.prototype.createUpperLayer = function() {
    SimpleMapDamageQJ.Spriteset_Map_createUpperLayer.apply(this,arguments);
    this.createSimpleMapDamageQJ();
};
Spriteset_Map.prototype.createSimpleMapDamageQJ = function() {
    let sprite = new Spriteset_SimpleMapDamageQJ();
    this._simpleMapDamageQJ = sprite;
    this.addChild(sprite);
}
//=============================================================================
//
//=============================================================================
//[type,value,x,y,critical]
//type:0-hp 1-hpCritical 2-hpRecovery 3-mp 4-tp 5-miss 6-critical 7-evade
function Spriteset_SimpleMapDamageQJ() {
    this.initialize(...arguments);
}
Spriteset_SimpleMapDamageQJ.prototype = Object.create(PIXI.ParticleContainer.prototype);
Spriteset_SimpleMapDamageQJ.prototype.constructor = Spriteset_SimpleMapDamageQJ;
Spriteset_SimpleMapDamageQJ.prototype.initialize = function() {
    PIXI.ParticleContainer.call(this,10000,{
        rotation:false,
        scale:false,
        alpha:true,
        uvs:true
    });
    if (!SimpleMapDamageQJ.baseTexture) {
        ImageManager.loadSystem("damageQJ").addLoadListener((bit)=>{
            SimpleMapDamageQJ.baseTexture = SimpleMapDamageQJ.createTexture(bit);
            this._saveDamageTextTexture = SimpleMapDamageQJ.baseTexture;
            this._kSize = [this._saveDamageTextTexture.width/10,this._saveDamageTextTexture.height/6];
            SimpleMapDamageQJ.damageTextList = [];
        });
    } else {
        this._saveDamageTextTexture = SimpleMapDamageQJ.baseTexture;
        this._kSize = [this._saveDamageTextTexture.width/10,this._saveDamageTextTexture.height/6];
        SimpleMapDamageQJ.damageTextList = [];
    }
};
Spriteset_SimpleMapDamageQJ.prototype.destroy = function() {
    PIXI.ParticleContainer.prototype.destroy.call(this,{
        children: true
    });
};
Spriteset_SimpleMapDamageQJ.prototype.update = function() {
    if (!this._saveDamageTextTexture) {
        return;
    }
    while (SimpleMapDamageQJ.damageTextList.length>0) {
        this.createNewDamageText(SimpleMapDamageQJ.damageTextList.shift());
    }
    let dx = $gameMap.displayX()*48;
    let dy = $gameMap.displayY()*48;
    this.children.forEach((child)=>{
        if (child) {
            this.updateDamage(child,dx,dy);
        }
    });
};
Spriteset_SimpleMapDamageQJ.prototype.createNewDamageText = function(data) {
    //console.log(SimpleMapDamageQJ.switchId);
    if (!$gameSwitches.value(SimpleMapDamageQJ.switchId)) {
        return;
    }
    let dir = (Math.random()-0.5);
    if (data[1]===null) {
        let texture = this.damageTextureQJ(data[0], -1);
        let sprite = new PIXI.Sprite(texture);
        sprite.anchor.x = 0.5;
        sprite.anchor.y = 1;
        sprite.time = -1;
        sprite._data = [data[2],data[3]-this._kSize[1],dir,0];
        this.addChild(sprite);
    } else {
        const digits = String(data[1]);
        const scale = data[4] ? 1.5 : 1;
        const spacing = this._kSize[0] * scale;
        const centerX = data[2] - this._kSize[0] / 2;
        const firstX = centerX - (digits.length - 1) * spacing / 2;
        for (let i = 0; i < digits.length; i++) {
            let detail = Number(digits[i]);
            let texture = this.damageTextureQJ(data[0], detail);
            let sprite = new PIXI.Sprite(texture);
            sprite.anchor.x = 0.5;
            sprite.anchor.y = 1;
            sprite.time = -1;
            sprite.scale.set(scale);
            sprite._data = [firstX+i*spacing,data[3],dir,0];
            this.addChild(sprite);
        }
    }
};
// 数字贴图按 (行, 数字) 缓存，所有数字精灵共用（原来每个数字的每一位都新建一个 PIXI.Texture）。
// digit 为 -1 时是整行（data[1] 为 null 时用的那张）；不是 0~9 的整数（如小数点）照旧现建、不缓存。
// 精灵销毁时 PIXI 默认不销毁贴图，共用是安全的；底图换了（重新载入）就整个重建缓存。
Spriteset_SimpleMapDamageQJ.prototype.damageTextureQJ = function(row,digit) {
    const base = this._saveDamageTextTexture;
    const whole = digit === -1;
    const cacheable = whole || (Number.isInteger(digit) && digit >= 0 && digit <= 9);
    const makeTexture = () => {
        const rect = whole
            ? new PIXI.Rectangle(0,this._kSize[1]*row,this._kSize[0]*10,this._kSize[1])
            : new PIXI.Rectangle(digit*this._kSize[0],this._kSize[1]*row,this._kSize[0],this._kSize[1]);
        return new PIXI.Texture(base,rect);
    };
    if (!cacheable) return makeTexture();
    if (SimpleMapDamageQJ.textureCacheBase !== base) {
        SimpleMapDamageQJ.textureCacheBase = base;
        SimpleMapDamageQJ.textureCache = new Map();
    }
    const key = row * 16 + (whole ? 10 : digit);
    let texture = SimpleMapDamageQJ.textureCache.get(key);
    if (!texture) {
        texture = makeTexture();
        SimpleMapDamageQJ.textureCache.set(key, texture);
    }
    return texture;
};
Spriteset_SimpleMapDamageQJ.prototype.updateDamage = function(child,dx,dy) {
    child.time++;
    if (child.time>=SimpleMapDamageQJ.saveDamagePosition.length) {
        child.destroy();
    } else {
        child.x = child._data[0]+SimpleMapDamageQJ.saveDamagePosition[child.time][0]-dx+child._data[3];
        child.y = child._data[1]+SimpleMapDamageQJ.saveDamagePosition[child.time][1]-dy;
        child._data[3]+=child._data[2];
        if (child.time>=SimpleMapDamageQJ.saveDamagePosition.length*2/3) {
            child.alpha -= 3/SimpleMapDamageQJ.saveDamagePosition.length;
        }
    }
};
//=============================================================================
//
//=============================================================================
