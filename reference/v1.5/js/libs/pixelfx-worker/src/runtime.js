import { createFrame, resolveOptions, Painter } from "../vendor/src/core/index.js";
import * as ripples from "./ripples.js";
import * as wind from "./tornado.js";
import * as tornado from "./fire-tornado.js";
import * as blizzard from "./blizzard-vortex.js";
import * as pillar from "./flame-pillar.js";
import * as warpIn from "./warp-in.js";
import * as warpOut from "./warp-out.js";
import * as respawn from "./respawn-beam.js";
import * as respawnFail from "./respawn-fail.js";
import * as soulRise from "./soul-rise.js";
import * as disintegrate from "./disintegrate.js";
import * as gateAbsorb from "./gate-absorb.js";
import * as poof from "./poof.js";
import * as lifeSteal from "./life-steal.js";
import * as landing from "./heavy-landing.js";
import * as bigExplosion from "./big-explosion.js";
import * as bigExplosionPit from "./big-explosion-pit.js";
import * as burst from "./explosion-burst.js";
import * as meteorFlight from "./meteor-flight.js";
import * as meteorImpact from "./meteor-impact.js";
import * as meteorImpactPit from "./meteor-impact-pit.js";
import * as meteorShock from "./meteor-shock.js";
import * as meteorSplash from "./meteor-splash.js";
import * as lavaGeyser from "./lava-geyser.js";
import * as lavaPlunge from "./lava-plunge.js";
import * as arcaneImplosion from "./arcane-implosion.js";
import * as arcaneBurst from "./arcane-burst.js";
import * as fireball from "./fireball.js";
import * as fireballBurst from "./fireball-burst.js";
import * as ballLightning from "./ball-lightning.js";
import * as waterOrb from "./water-orb.js";
import * as waterOrbFly from "./water-orb-fly.js";
import * as waterOrbBurst from "./water-orb-burst.js";
import * as philoShard from "./philo-shard.js";
import * as philoLiquid from "./philo-liquid.js";
import * as philoMolten from "./philo-molten.js";
import * as elixirRubrum from "./elixir-rubrum.js";
import * as elixirBottle from "./elixir-bottle.js";
import * as rippleThrust from "./ripple-thrust.js";
import * as rippleThrustWater from "./ripple-thrust-water.js";
import * as waterGeyser from "./water-geyser.js";
import * as waterPlunge from "./water-plunge.js";
import * as waterEmerge from "./water-emerge.js";
import * as waterDive from "./water-dive.js";
import * as chargeBurst from "./charge-burst.js";
import * as blackHole from "./black-hole.js";
import * as blackHoleFront from "./black-hole-front.js";
import * as darkExplosion from "./dark-explosion.js";
import * as voidBolt from "./void-bolt.js";
import * as voidBurst from "./void-burst.js";
import * as devourerHole from "./devourer-hole.js";
import * as devourerBurst from "./devourer-burst.js";
import * as deathCorona from "./death-corona.js";
import * as shadowGreatsword from "./shadow-greatsword.js";
import * as shadowGreatswordFloor from "./shadow-greatsword-floor.js";
import * as sealingSwords from "./sealing-swords.js";
import * as lightSword from "./light-sword.js";
import * as lightCharge from "./light-charge.js";
import * as lightChargeCore from "./light-charge-core.js";
import * as lightSlash from "./light-slash.js";
import * as lightSlashBack from "./light-slash-back.js";
import * as lightSwordBurst from "./light-sword-burst.js";
import * as lightScar from "./light-scar.js";
import * as priestessSigil from "./priestess-sigil.js";
import * as priestessGate from "./priestess-gate.js";
import * as swordScar from "./sword-scar.js";
import * as forkWave from "./fork-wave.js";
import * as scatterWave from "./scatter-wave.js";
import * as spinSlash from "./spin-slash.js";
import * as spinCut from "./spin-cut.js";
import * as meleeSmear from "./melee-smear.js";
import * as spinSmear from "./spin-smear.js";
import * as crossCut from "./cross-cut.js";
import * as crossSparks from "./cross-sparks.js";
import * as spinRing from "./spin-ring.js";
import * as spinWhirl from "./spin-whirl.js";
import * as forkCrack from "./fork-crack.js";
import * as forceWave from "./force-wave.js";
import * as forceWaveScar from "./force-wave-scar.js";
import * as forceWaveBurst from "./force-wave-burst.js";
import * as forceWaveGround from "./force-wave-ground.js";
import * as forceWaveSpray from "./force-wave-spray.js";
import * as forceWaveWake from "./force-wave-wake.js";
import * as swordWave from "./sword-wave.js";
import * as swordWaveEnd from "./sword-wave-end.js";
import * as freeze from "./freeze.js";
import * as midas from "./midas.js";
import * as goldRing from "./gold-ring.js";
import * as legendFlare from "./legend-flare.js";
import * as legendHalo from "./legend-halo.js";
import * as legendShine from "./legend-shine.js";
import * as crimsonFlame from "./crimson-flame.js";
import * as crimsonBurst from "./crimson-burst.js";
import * as dissolveBurn from "./dissolve-burn.js";
import * as isekaiWipe from "./isekai-wipe.js";
import * as portal from "./portal.js";
import * as portalShards from "./portal-shards.js";
import * as portalClose from "./portal-close.js";
import * as portalShardsClose from "./portal-shards-close.js";
import * as blinkSink from "./blink-sink.js";
import * as fightCloud from "./fight-cloud.js";
import * as fightCloudFront from "./fight-cloud-front.js";
import * as fightPop from "./fight-pop.js";
import * as nurseSketch from "./nurse-sketch.js";
import * as plushSketch from "./plush-sketch.js";
import * as plushFlame from "./plush-flame.js";
import * as iceSpikes from "./ice-spikes.js";
import * as iceCrust from "./ice-crust.js";
import * as iceFrost from "./ice-frost.js";
import * as waterIce from "./water-ice.js";
import * as waterIceBreak from "./water-ice-break.js";
import * as waterIceEdge from "./water-ice-edge.js";
import * as puddle from "./puddle.js";
import * as toxicPuddle from "./toxic-puddle.js";
import * as bleeding from "./bleeding.js";
import * as electricNet from "./electric-net.js";
import * as lightningStrike from "./lightning-strike.js";
import * as cloudStrike from "./cloud-strike.js";
import * as thunderclap from "./thunderclap.js";
import * as thunderclapFloor from "./thunderclap-floor.js";
import * as timeClock from "./time-clock.js";
import * as bloodDrain from "./blood-drain.js";
import * as bloodLaser from "./blood-laser.js";
import * as bloodSplash from "./blood-splash.js";
import * as bloodOrb from "./blood-orb.js";
import * as bloodBurst from "./blood-burst.js";
import * as m3Tendrils from "./m3-tendrils.js";
import * as m3TendrilsFront from "./m3-tendrils-front.js";
import * as m3Shadow from "./m3-shadow.js";

// Simulations always step at 120 Hz and output frames sit on a fixed grid of SIM_HZ / fps steps, so a
// recording, a fast-forward and a live run reach bit-identical states at the same frame index.
export const SIM_HZ = 120;
export const FPS_CHOICES = [10, 12, 15, 20, 24, 30, 40, 60];
// Store one fixed-height beam sample; the MZ mesh projects it from the viewport top to the feet.
function warpDefinition(mod) {
    const [cx, cy] = mod.meta.origin;
    return {mod, shaft:{width:96, height:cy}, canvas: ({actor}) => {
        const left = Math.max(cx, 8 - actor.x), top = Math.max(cy, 8 - actor.y);
        return {width:left + Math.max(cx, actor.x + actor.w + 8), height:top + (mod === warpIn ? 52 : 40), origin:[left, top]};
    }};
}
// A status effect wrapping a character: upstream's 176 x 128 for the 24 x 38 stock character, the character
// centered, room below the feet for what lands round them.
function statusCanvas(o) {
    const A = o.actor, width = 2 * Math.ceil(88 * Math.max(1, A.w / 24)), height = 2 * Math.ceil(64 * Math.max(1, A.h / 38));
    return {width, height, origin: [Math.round(width / 2 - (A.x + A.w / 2)), height - Math.max(20, freeze.floorFor(A).ry + 6)]};
}
// loop: seconds after which a looping effect repeats exactly; one-shots last meta.duration.
// canvas(opts): the canvas for effects whose size follows their character.
// parts: an effect played in pieces the game strings together (options.part names one), each a one-shot or loop.
export const definitions = {
    ripples: {mod: ripples, width: 224, height: 112, origin: [112, 62], loop: ripples.PERIOD_STEPS / SIM_HZ},
    tornado: {mod: wind, width: wind.meta.size[0], height: wind.meta.size[1], origin: wind.meta.origin, loop: wind.meta.duration},
    'fire-tornado': {mod: tornado, width: 144, height: 156, origin: [72, 128], loop: tornado.meta.duration},
    'blizzard-vortex': {mod: blizzard, width: 144, height: 156, origin: [72, 128], loop: blizzard.meta.duration},
    'soul-rise': {mod: soulRise, canvas: ({actor, height}) => {
        const side = Math.ceil(Math.max(48, -actor.x + 32, actor.x + actor.w + 32));
        const top = Math.ceil(Math.max(126, -actor.y * 1.22 + height + 72));
        return {width:side * 2, height:top + 24, origin:[side, top]};
    }},
    // room for the motes the wind carries off to the right, and for what rises over a body of this size
    disintegrate: {mod: disintegrate, canvas: ({actor}) => {
        const k = disintegrate.sizeOf(actor), left = Math.ceil(Math.max(72 * k, 8 - actor.x)), top = Math.ceil(86 * k);
        return {width:left + actor.x + actor.w + 116, height:top + Math.ceil(56 * k), origin:[left, top]};
    }},
    'gate-absorb': {mod: gateAbsorb, canvas: gateAbsorb.canvasOf},
    poof: {mod: poof, width: poof.meta.size[0], height: poof.meta.size[1], origin: poof.meta.origin},
    'life-steal': {mod: lifeSteal, width: lifeSteal.meta.size[0], height: lifeSteal.meta.size[1], origin: lifeSteal.meta.origin},
    'heavy-landing': {mod: landing, width: landing.meta.size[0], height: landing.meta.size[1], origin: landing.meta.origin},
    'big-explosion': {mod: bigExplosion, width: bigExplosion.meta.size[0], height: bigExplosion.meta.size[1], origin: bigExplosion.meta.origin, parts: bigExplosion.PARTS},
    'explosion-burst': {mod: burst, width: burst.meta.size[0], height: burst.meta.size[1], origin: burst.meta.origin},
    'meteor-flight': {mod: meteorFlight, width: meteorFlight.meta.size[0], height: meteorFlight.meta.size[1], origin: meteorFlight.meta.origin, loop: meteorFlight.meta.duration},
    'meteor-shock': {mod: meteorShock, width: meteorShock.meta.size[0], height: meteorShock.meta.size[1], origin: meteorShock.meta.origin},
    'meteor-splash': {mod: meteorSplash, width: meteorSplash.meta.size[0], height: meteorSplash.meta.size[1], origin: meteorSplash.meta.origin, parts: meteorSplash.PARTS},
    'lava-geyser': {mod: lavaGeyser, width: lavaGeyser.meta.size[0], height: lavaGeyser.meta.size[1], origin: lavaGeyser.meta.origin, parts: lavaGeyser.PARTS},
    'lava-plunge': {mod: lavaPlunge, width: lavaPlunge.meta.size[0], height: lavaPlunge.meta.size[1], origin: lavaPlunge.meta.origin},
    'arcane-implosion': {mod: arcaneImplosion, width: arcaneImplosion.meta.size[0], height: arcaneImplosion.meta.size[1], origin: arcaneImplosion.meta.origin},
    'arcane-burst': {mod: arcaneBurst, width: arcaneBurst.meta.size[0], height: arcaneBurst.meta.size[1], origin: arcaneBurst.meta.origin},
    fireball: {mod: fireball, width: fireball.meta.size[0], height: fireball.meta.size[1], origin: fireball.meta.origin, parts: fireball.PARTS},
    'fireball-burst': {mod: fireballBurst, width: fireballBurst.meta.size[0], height: fireballBurst.meta.size[1], origin: fireballBurst.meta.origin},
    'ball-lightning': {mod: ballLightning, width: ballLightning.meta.size[0], height: ballLightning.meta.size[1], origin: ballLightning.meta.origin, parts: ballLightning.PARTS},
    'charge-burst': {mod: chargeBurst, width: chargeBurst.meta.size[0], height: chargeBurst.meta.size[1], origin: chargeBurst.meta.origin},
    'water-orb': {mod: waterOrb, width: waterOrb.meta.size[0], height: waterOrb.meta.size[1], origin: waterOrb.meta.origin, parts: waterOrb.PARTS},
    'water-orb-fly': {mod: waterOrbFly, width: waterOrbFly.meta.size[0], height: waterOrbFly.meta.size[1], origin: waterOrbFly.meta.origin, parts: waterOrbFly.PARTS},
    'water-orb-burst': {mod: waterOrbBurst, width: waterOrbBurst.meta.size[0], height: waterOrbBurst.meta.size[1], origin: waterOrbBurst.meta.origin, parts: waterOrbBurst.PARTS},
    // Map051 event 2 (红髓液炼成): the philosopher's stone shard (a loop, shown first on its own); the stone molten, still in
    // the shard's shape (a loop, same canvas, philo-liquid's `in` starts from its frame 0); the molten stone splitting into seven lumps that circle and run together (`in`, same canvas), then the sphere of liquid's loop (look 'rubedo' once
    // reddened); the red marrow potion it becomes (icon 532, a loop)
    'philo-shard': {mod: philoShard, width: philoShard.meta.size[0], height: philoShard.meta.size[1], origin: philoShard.meta.origin, loop: philoShard.meta.duration},
    'philo-molten': {mod: philoMolten, width: philoMolten.meta.size[0], height: philoMolten.meta.size[1], origin: philoMolten.meta.origin, loop: philoMolten.meta.duration},
    'philo-liquid': {mod: philoLiquid, width: philoLiquid.meta.size[0], height: philoLiquid.meta.size[1], origin: philoLiquid.meta.origin, parts: philoLiquid.PARTS},
    'elixir-rubrum': {mod: elixirRubrum, width: elixirRubrum.meta.size[0], height: elixirRubrum.meta.size[1], origin: elixirRubrum.meta.origin, loop: elixirRubrum.meta.duration},
    // the empty bottle taken out (in), held (hold), the sphere sucked into it and turning to red marrow (out, ending just
    // before Elixir Rubrum's first frame); look 'drop<px>': how far above the bottle the sphere hangs, which sizes the canvas
    'elixir-bottle': {mod: elixirBottle, parts: elixirBottle.PARTS, canvas: elixirBottle.canvasOf},
    'ripple-thrust': {mod: rippleThrust, width: rippleThrust.meta.size[0], height: rippleThrust.meta.size[1], origin: rippleThrust.meta.origin},
    'ripple-thrust-water': {mod: rippleThrustWater, width: rippleThrustWater.meta.size[0], height: rippleThrustWater.meta.size[1], origin: rippleThrustWater.meta.origin},
    'water-geyser': {mod: waterGeyser, width: waterGeyser.meta.size[0], height: waterGeyser.meta.size[1], origin: waterGeyser.meta.origin},
    'water-plunge': {mod: waterPlunge, width: waterPlunge.meta.size[0], height: waterPlunge.meta.size[1], origin: waterPlunge.meta.origin},
    'water-emerge': {mod: waterEmerge, width: waterEmerge.meta.size[0], height: waterEmerge.meta.size[1], origin: waterEmerge.meta.origin},
    'water-dive': {mod: waterDive, width: waterDive.meta.size[0], height: waterDive.meta.size[1], origin: waterDive.meta.origin},
    'black-hole': {mod: blackHole, width: blackHole.meta.size[0], height: blackHole.meta.size[1], origin: blackHole.meta.origin, parts: blackHole.PARTS},
    'black-hole-front': {mod: blackHoleFront, width: blackHoleFront.meta.size[0], height: blackHoleFront.meta.size[1], origin: blackHoleFront.meta.origin, parts: blackHoleFront.PARTS},
    'dark-explosion': {mod: darkExplosion, width: darkExplosion.meta.size[0], height: darkExplosion.meta.size[1], origin: darkExplosion.meta.origin, parts: darkExplosion.PARTS},
    'void-bolt': {mod: voidBolt, width: voidBolt.meta.size[0], height: voidBolt.meta.size[1], origin: voidBolt.meta.origin, parts: voidBolt.PARTS},
    'void-burst': {mod: voidBurst, width: voidBurst.meta.size[0], height: voidBurst.meta.size[1], origin: voidBurst.meta.origin},
    'devourer-hole': {mod: devourerHole, width: devourerHole.meta.size[0], height: devourerHole.meta.size[1], origin: devourerHole.meta.origin, parts: devourerHole.PARTS},
    'devourer-burst': {mod: devourerBurst, width: devourerBurst.meta.size[0], height: devourerBurst.meta.size[1], origin: devourerBurst.meta.origin, parts: devourerBurst.PARTS},
    'death-corona': {mod: deathCorona, width: deathCorona.meta.size[0], height: deathCorona.meta.size[1], origin: deathCorona.meta.origin, parts: deathCorona.PARTS},
    'sword-scar': {mod: swordScar, width: swordScar.meta.size[0], height: swordScar.meta.size[1], origin: swordScar.meta.origin, parts: swordScar.PARTS},
    'fork-wave': {mod: forkWave, width: forkWave.meta.size[0], height: forkWave.meta.size[1], origin: forkWave.meta.origin, parts: forkWave.PARTS},
    'scatter-wave': {mod: scatterWave, width: scatterWave.meta.size[0], height: scatterWave.meta.size[1], origin: scatterWave.meta.origin, parts: scatterWave.PARTS},
    'spin-slash': {mod: spinSlash, width: spinSlash.meta.size[0], height: spinSlash.meta.size[1], origin: spinSlash.meta.origin, parts: spinSlash.PARTS},
    'spin-cut': {mod: spinCut, width: spinCut.meta.size[0], height: spinCut.meta.size[1], origin: spinCut.meta.origin},
    // its canvas is the box of the sweep it is given, so a long weapon is never cut off
    'melee-smear': {mod: meleeSmear, canvas: meleeSmear.canvasFor},
    // one still frame of it, turned by the game with a spinning blade
    'spin-smear': {mod: spinSmear, canvas: spinSmear.canvasFor, loop: spinSmear.meta.duration},
    'cross-cut': {mod: crossCut, width: crossCut.meta.size[0], height: crossCut.meta.size[1], origin: crossCut.meta.origin},
    'cross-sparks': {mod: crossSparks, width: crossSparks.meta.size[0], height: crossSparks.meta.size[1], origin: crossSparks.meta.origin},
    'spin-ring': {mod: spinRing, width: spinRing.meta.size[0], height: spinRing.meta.size[1], origin: spinRing.meta.origin},
    'spin-whirl': {mod: spinWhirl, width: spinWhirl.meta.size[0], height: spinWhirl.meta.size[1], origin: spinWhirl.meta.origin},
    'fork-crack': {mod: forkCrack, width: forkCrack.meta.size[0], height: forkCrack.meta.size[1], origin: forkCrack.meta.origin, parts: forkCrack.PARTS},
    'force-wave': {mod: forceWave, width: forceWave.meta.size[0], height: forceWave.meta.size[1], origin: forceWave.meta.origin, parts: forceWave.PARTS},
    'force-wave-spray': {mod: forceWaveSpray, width: forceWaveSpray.meta.size[0], height: forceWaveSpray.meta.size[1], origin: forceWaveSpray.meta.origin, parts: forceWaveSpray.PARTS},
    'force-wave-wake': {mod: forceWaveWake, width: forceWaveWake.meta.size[0], height: forceWaveWake.meta.size[1], origin: forceWaveWake.meta.origin, parts: forceWaveWake.PARTS},
    'force-wave-ground': {mod: forceWaveGround, width: forceWaveGround.meta.size[0], height: forceWaveGround.meta.size[1], origin: forceWaveGround.meta.origin, parts: forceWaveGround.PARTS},
    'force-wave-burst': {mod: forceWaveBurst, width: forceWaveBurst.meta.size[0], height: forceWaveBurst.meta.size[1], origin: forceWaveBurst.meta.origin, parts: forceWaveBurst.PARTS},
    'force-wave-scar': {mod: forceWaveScar, width: forceWaveScar.meta.size[0], height: forceWaveScar.meta.size[1], origin: forceWaveScar.meta.origin, parts: forceWaveScar.PARTS},
    'sword-wave': {mod: swordWave, width: swordWave.meta.size[0], height: swordWave.meta.size[1], origin: swordWave.meta.origin, parts: swordWave.PARTS},
    'sword-wave-end': {mod: swordWaveEnd, width: swordWaveEnd.meta.size[0], height: swordWaveEnd.meta.size[1], origin: swordWaveEnd.meta.origin, parts: swordWaveEnd.PARTS},
    'meteor-impact': {mod: meteorImpact, width: meteorImpact.meta.size[0], height: meteorImpact.meta.size[1], origin: meteorImpact.meta.origin, parts: meteorImpact.PARTS},
    'meteor-impact-pit': {mod: meteorImpactPit, width: meteorImpactPit.meta.size[0], height: meteorImpactPit.meta.size[1], origin: meteorImpactPit.meta.origin, parts: meteorImpactPit.PARTS},
    'big-explosion-pit': {mod: bigExplosionPit, width: bigExplosionPit.meta.size[0], height: bigExplosionPit.meta.size[1], origin: bigExplosionPit.meta.origin, parts: bigExplosionPit.PARTS},
    'gold-ring': {mod: goldRing, width: goldRing.meta.size[0], height: goldRing.meta.size[1], origin: goldRing.meta.origin},
    'legend-flare': {mod: legendFlare, width: legendFlare.meta.size[0], height: legendFlare.meta.size[1], origin: legendFlare.meta.origin, loop: legendFlare.meta.duration, premultiplied: true},
    'legend-halo': {mod: legendHalo, width: legendHalo.meta.size[0], height: legendHalo.meta.size[1], origin: legendHalo.meta.origin, loop: legendHalo.meta.duration, premultiplied: true},
    'legend-shine': {mod: legendShine, width: legendShine.meta.size[0], height: legendShine.meta.size[1], origin: legendShine.meta.origin, loop: legendShine.meta.duration, premultiplied: true},
    'crimson-flame': {mod: crimsonFlame, width: crimsonFlame.meta.size[0], height: crimsonFlame.meta.size[1], origin: crimsonFlame.meta.origin, loop: crimsonFlame.meta.duration, canvas: crimsonFlame.canvasOf},
    'crimson-burst': {mod: crimsonBurst, width: crimsonBurst.meta.size[0], height: crimsonBurst.meta.size[1], origin: crimsonBurst.meta.origin},
    // an icon burning away from the bottom up (an equipment slot's item used up)
    'dissolve-burn': {mod: dissolveBurn, width: dissolveBurn.meta.size[0], height: dissolveBurn.meta.size[1], origin: dissolveBurn.meta.origin},
    // the whole 320 x 180 screen, origin top-left: the game shows it at six times over 1920 x 1080
    'isekai-wipe': {mod: isekaiWipe, width: isekaiWipe.meta.size[0], height: isekaiWipe.meta.size[1], origin: isekaiWipe.meta.origin},
    // a rift lying in the floor (the Star Gate map's way through, Map051 event 5): one loop, scenery
    portal: {mod: portal, width: portal.meta.size[0], height: portal.meta.size[1], origin: portal.meta.origin, loop: portal.meta.duration},
    // its three splinters, for the layer above the characters: same clock and seed, its floor holds their shadows
    'portal-shards': {mod: portalShards, width: portalShards.meta.size[0], height: portalShards.meta.size[1], origin: portalShards.meta.origin, loop: portalShards.meta.duration},
    // both layers sealing, from the loop frame look names; a character pulled down into the rift under it
    'portal-close': {mod: portalClose, width: portalClose.meta.size[0], height: portalClose.meta.size[1], origin: portalClose.meta.origin},
    'portal-shards-close': {mod: portalShardsClose, width: portalShardsClose.meta.size[0], height: portalShardsClose.meta.size[1], origin: portalShardsClose.meta.origin},
    'blink-sink': {mod: blinkSink, parts: blinkSink.PARTS, canvas: blinkSink.canvasOf},
    // the nurse sisters' brawl cloud (ケンカ煙): the whole cloud under their heads, its front rows over them; one clock and seed
    'fight-cloud': {mod: fightCloud, width: fightCloud.meta.size[0], height: fightCloud.meta.size[1], origin: fightCloud.meta.origin, parts: fightCloud.PARTS},
    'fight-cloud-front': {mod: fightCloudFront, width: fightCloudFront.meta.size[0], height: fightCloudFront.meta.size[1], origin: fightCloudFront.meta.origin, parts: fightCloudFront.PARTS},
    // puffs and stars thrown off a head popping out of the brawl cloud
    'fight-pop': {mod: fightPop, width: fightPop.meta.size[0], height: fightPop.meta.size[1], origin: fightPop.meta.origin},
    // the head nurse's boiling line sketch for the black screen of her letter (Map067 event 10)
    'nurse-sketch': {mod: nurseSketch, width: nurseSketch.meta.size[0], height: nurseSketch.meta.size[1], origin: nurseSketch.meta.origin, loop: nurseSketch.meta.duration},
    'plush-sketch': {mod: plushSketch, width: plushSketch.meta.size[0], height: plushSketch.meta.size[1], origin: plushSketch.meta.origin, loop: plushSketch.meta.duration},
    'plush-flame': {mod: plushFlame, width: plushFlame.meta.size[0], height: plushFlame.meta.size[1], origin: plushFlame.meta.origin, loop: plushFlame.meta.duration},
    'ice-spikes': {mod: iceSpikes, width: iceSpikes.meta.size[0], height: iceSpikes.meta.size[1], origin: iceSpikes.meta.origin, parts: iceSpikes.PARTS},
    'ice-crust': {mod: iceCrust, width: iceCrust.meta.size[0], height: iceCrust.meta.size[1], origin: iceCrust.meta.origin, parts: iceCrust.PARTS},
    'ice-frost': {mod: iceFrost, width: iceFrost.meta.size[0], height: iceFrost.meta.size[1], origin: iceFrost.meta.origin},
    'water-ice': {mod: waterIce, width: waterIce.meta.size[0], height: waterIce.meta.size[1], origin: waterIce.meta.origin, parts: waterIce.PARTS},
    'water-ice-break': {mod: waterIceBreak, width: waterIceBreak.meta.size[0], height: waterIceBreak.meta.size[1], origin: waterIceBreak.meta.origin},
    'water-ice-edge': {mod: waterIceEdge, width: waterIceEdge.meta.size[0], height: waterIceEdge.meta.size[1], origin: waterIceEdge.meta.origin, loop: waterIceEdge.meta.duration},
    'priestess-sigil': {mod: priestessSigil, width: priestessSigil.meta.size[0], height: priestessSigil.meta.size[1], origin: priestessSigil.meta.origin},
    'priestess-gate': {mod: priestessGate, width: priestessGate.meta.size[0], height: priestessGate.meta.size[1], origin: priestessGate.meta.origin},
    'shadow-greatsword': {mod: shadowGreatsword, width: shadowGreatsword.meta.size[0], height: shadowGreatsword.meta.size[1], origin: shadowGreatsword.meta.origin, loop: shadowGreatsword.meta.duration},
    'shadow-greatsword-floor': {mod: shadowGreatswordFloor, width: shadowGreatswordFloor.meta.size[0], height: shadowGreatswordFloor.meta.size[1], origin: shadowGreatswordFloor.meta.origin, loop: shadowGreatswordFloor.meta.duration},
    // three swords of gold plasma under a star (Swords of Revealing Light), and one of them alone for a weapon to hold
    'sealing-swords': {mod: sealingSwords, width: sealingSwords.meta.size[0], height: sealingSwords.meta.size[1], origin: sealingSwords.meta.origin, loop: sealingSwords.meta.duration},
    // premultiplied, so a game can show it in Screen blend: in plain alpha its glow lays a white film over a bright floor
    'light-sword': {mod: lightSword, width: lightSword.meta.size[0], height: lightSword.meta.size[1], origin: lightSword.meta.origin, loop: lightSword.meta.duration, premultiplied: true},
    // weapon 35's barrier coming off: light homing in onto the blade-to-be, then the flash the game swaps the weapon under
    'light-charge': {mod: lightCharge, width: lightCharge.meta.size[0], height: lightCharge.meta.size[1], origin: lightCharge.meta.origin},
    // its solid orb alone, for under the character (the sword's crossing is behind the body); same simulation, same options
    'light-charge-core': {mod: lightChargeCore, width: lightChargeCore.meta.size[0], height: lightChargeCore.meta.size[1], origin: lightChargeCore.meta.origin},
    // Light sword's trail as it sweeps 150 degrees (look R / L): authored at half speed, played at twice
    'light-slash': {mod: lightSlash, width: lightSlash.meta.size[0], height: lightSlash.meta.size[1], origin: lightSlash.meta.origin},
    'light-slash-back': {mod: lightSlashBack, width: lightSlashBack.meta.size[0], height: lightSlashBack.meta.size[1], origin: lightSlashBack.meta.origin},
    'light-sword-burst': {mod: lightSwordBurst, width: lightSwordBurst.meta.size[0], height: lightSwordBurst.meta.size[1], origin: lightSwordBurst.meta.origin, premultiplied: true},
    'light-scar': {mod: lightScar, width: lightScar.meta.size[0], height: lightScar.meta.size[1], origin: lightScar.meta.origin},
    puddle: {mod: puddle, width: puddle.meta.size[0], height: puddle.meta.size[1], origin: puddle.meta.origin, loop: puddle.meta.duration},
    'toxic-puddle': {mod: toxicPuddle, width: toxicPuddle.meta.size[0], height: toxicPuddle.meta.size[1], origin: toxicPuddle.meta.origin, loop: toxicPuddle.meta.duration},
    // a bleeding character's wounds (a loop on its silhouette)
    bleeding: {mod: bleeding, canvas: bleeding.canvasOf, loop: bleeding.meta.duration},
    'electric-net': {mod: electricNet, width: electricNet.meta.size[0], height: electricNet.meta.size[1], origin: electricNet.meta.origin, parts: electricNet.PARTS},
    'lightning-strike': {mod: lightningStrike, width: lightningStrike.meta.size[0], height: lightningStrike.meta.size[1], origin: lightningStrike.meta.origin},
    'cloud-strike': {mod: cloudStrike, width: cloudStrike.meta.size[0], height: cloudStrike.meta.size[1], origin: cloudStrike.meta.origin},
    thunderclap: {mod: thunderclap, width: thunderclap.meta.size[0], height: thunderclap.meta.size[1], origin: thunderclap.meta.origin},
    'thunderclap-floor': {mod: thunderclapFloor, width: thunderclapFloor.meta.size[0], height: thunderclapFloor.meta.size[1], origin: thunderclapFloor.meta.origin},
    // watch 84's clock lying under the wearer's feet: Time stop's clock, only going round, one loop the game plays faster for more watches
    'time-clock': {mod: timeClock, width: timeClock.meta.size[0], height: timeClock.meta.size[1], origin: timeClock.meta.origin, loop: timeClock.meta.duration},
    // 107 Blood Hunt's charged shot: each drink from the archer while drawn, the jet it lets go, where it goes through, and
    // the blood held before the bow meanwhile (look lv1..lv10 sizes the orb, the jet and the splash alike)
    'blood-drain': {mod: bloodDrain, width: bloodDrain.meta.size[0], height: bloodDrain.meta.size[1], origin: bloodDrain.meta.origin},
    'blood-laser': {mod: bloodLaser, width: bloodLaser.meta.size[0], height: bloodLaser.meta.size[1], origin: bloodLaser.meta.origin},
    'blood-splash': {mod: bloodSplash, width: bloodSplash.meta.size[0], height: bloodSplash.meta.size[1], origin: bloodSplash.meta.origin},
    'blood-orb': {mod: bloodOrb, width: bloodOrb.meta.size[0], height: bloodOrb.meta.size[1], origin: bloodOrb.meta.origin, loop: bloodOrb.meta.duration},
    // a gout of blood bursting where the jet goes through (water-orb-burst made blood), sized by the same look
    'blood-burst': {mod: bloodBurst, width: bloodBurst.meta.size[0], height: bloodBurst.meta.size[1], origin: bloodBurst.meta.origin, parts: bloodBurst.PARTS},
    // the Unspeakable M3's attack at the player's feet: a pool of shadow opens, a ring of tentacles breaks out and lashes in at
    // the middle (HIT), then sinks back; the pool and the far half under the characters, the near half over them, one clock and seed
    'm3-tendrils': {mod: m3Tendrils, width: m3Tendrils.meta.size[0], height: m3Tendrils.meta.size[1], origin: m3Tendrils.meta.origin},
    'm3-tendrils-front': {mod: m3TendrilsFront, width: m3TendrilsFront.meta.size[0], height: m3TendrilsFront.meta.size[1], origin: m3TendrilsFront.meta.origin},
    // armor 85 (Diver Down): the M3 lurking in the wearer's shadow, a pool with its eyes in place of the shadow under the feet (a loop)
    'm3-shadow': {mod: m3Shadow, width: m3Shadow.meta.size[0], height: m3Shadow.meta.size[1], origin: m3Shadow.meta.origin, loop: m3Shadow.meta.duration},
    'flame-pillar': {mod: pillar, width: 512, height: 512, origin: [256, 256]},
    'warp-in': warpDefinition(warpIn),
    'warp-out': warpDefinition(warpOut),
    'respawn-beam': {mod: respawn, shaft:{width:64, height:136}, canvas: ({actor}) => {
        const left = Math.max(64, -actor.x + 8), top = Math.max(136, -actor.y + 8);
        return {width:left + Math.max(64, actor.x + actor.w + 8), height:top + 14, origin:[left, top]};
    }},
    // The failed nurse summon: respawn-beam's canvas, wide enough for the reaction (actor.react) too; its shaft
    // leaves room for rows torn sideways.
    'respawn-fail': {mod: respawnFail, shaft:{width:96, height:136}, canvas: ({actor}) => {
        const a = [actor, actor.react].filter(Boolean);
        const left = Math.max(64, ...a.map(b => -b.x + 8)), top = Math.max(136, ...a.map(b => -b.y + 8));
        return {width:left + Math.max(64, ...a.map(b => b.x + b.w + 8)), height:top + 14, origin:[left, top]};
    }},
    freeze: {mod: freeze, parts: freeze.PARTS, canvas: statusCanvas},
    midas: {mod: midas, parts: midas.PARTS, canvas: statusCanvas}
};
/**
 * A character sent by the game: the opaque pixels (0xAABBGGRR, as hex() makes them) of a frame cropped to its
 * silhouette, x/y its top-left with the feet at the origin. Becomes the o.actor that status effects read.
 */
export function actorFrom({w, h, x, y, pixels}) {
    const data = new Uint8Array(w * h), mid = Math.round(x + w / 2);
    for (let i = 0; i < data.length; i++) data[i] = pixels[i] >>> 24 ? 1 : 0;
    return {mask: {w, h, data}, pixels, x, y, w, h, k: 2, head: [mid, y], chest: [mid, Math.round(y + h * 0.3)]};
}
const limit = (v, fallback, lo, hi) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : fallback;
export function normalize(input = {}) {
    return {
        density: limit(input.density, 1, 0, 3),
        direction: limit(input.direction, 0, -360, 360),
        wind: limit(input.wind, 0, -80, 80),
        seed: Math.floor(limit(input.seed, 5, 0, 2147483647)),
        light: limit(input.light, 1, 0, 3),
        ...(typeof input.part === 'string' ? {part: input.part} : {}),
        ...(Array.isArray(input.tint) ? {tint: input.tint} : {}),
        ...(Array.isArray(input.palette) ? {palette: input.palette} : {}),
        ...(Array.isArray(input.to) ? {to: input.to} : {}),
        // melee-smear: the two blades it sweeps between, [hilt x, y, angle, reach] each
        ...(Array.isArray(input.smear) ? {smear: input.smear.slice(0, 8).map(Number)} : {}),
        ...(typeof input.look === 'string' ? {look: input.look} : {}),
        // crimson-flame: keep the fire inside the box of the body it burns on, this many pixels beyond it
        ...(Number.isFinite(input.contain) ? {contain: limit(input.contain, 0, -64, 64)} : {})
    };
}
const EMPTY = () => ({w: 0, h: 0, ox: 0, oy: 0, data: new Uint8Array(0)});

// Same writes as the upstream Painter, plus the box of every pixel actually written.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
class TrackingPainter extends Painter {
    begin() { this.x0 = this.y0 = Infinity; this.x1 = this.y1 = -Infinity; return this; }
    mark(x, y) {
        if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x;
        if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y;
    }
    box() { return this.x1 < 0 ? null : {x0: this.x0, y0: this.y0, x1: this.x1, y1: this.y1}; }
    put(sx, sy, c, a = 1) {
        if (!c) return;
        a *= this.fade;
        if (a < 1 && a <= BAYER[((sy & 3) << 2) | (sx & 3)]) return;
        const x = sx - this.ox, y = sy - this.oy;
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        this.C[y * this.w + x] = c; this.mark(x, y);
    }
    add(sx, sy, c, k = 1) {
        k *= this.fade * this.lightK;
        if (k <= 0.004) return;
        const x = sx - this.ox, y = sy - this.oy;
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        const i = y * this.w + x, d = this.L[i];
        const r = Math.min(255, (d & 255) + (c & 255) * k) | 0;
        const g = Math.min(255, ((d >>> 8) & 255) + ((c >>> 8) & 255) * k) | 0;
        const b = Math.min(255, ((d >>> 16) & 255) + ((c >>> 16) & 255) * k) | 0;
        this.L[i] = (255 << 24) | (b << 16) | (g << 8) | r; this.mark(x, y);
    }
    blendPx(sx, sy, c, a) {
        a *= this.fade;
        if (!c || a <= 0.004) return;
        const x = sx - this.ox, y = sy - this.oy;
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        const i = y * this.w + x, d = this.C[i], da = (d >>> 24) / 255, oa = a + da * (1 - a), k = a / oa;
        const ch = (s) => ((((c >>> s) & 255) * k + ((d >>> s) & 255) * (1 - k)) & 255);
        this.C[i] = (((oa * 255) & 255) << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0); this.mark(x, y);
    }
}
function clearBox(f, b) {
    for (let y = b.y0; y <= b.y1; y++) {
        const i = y * f.w;
        f.color.fill(0, i + b.x0, i + b.x1 + 1); f.light.fill(0, i + b.x0, i + b.x1 + 1);
    }
}
// Upstream composite() over transparency (bg null, lightK 1), restricted to a box of the frame.
export function compositeBox(f, x0, y0, w, h, out, stride = w) {
    const C = f.color, L = f.light;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const i = (y0 + yy) * f.w + x0 + xx, c = C[i], l = L[i] & 0xffffff;
        let r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255, a = c >>> 24;
        if (l) {
            const lr = l & 255, lg = (l >>> 8) & 255, lb = (l >>> 16) & 255;
            if (a < 255) {
                const pa = a / 255, pr = r * pa + lr, pg = g * pa + lg, pb = b * pa + lb;
                const na = Math.min(1, Math.max(pa, Math.max(lr, lg, lb) / 255));
                if (na > 0) { r = Math.min(255, pr / na); g = Math.min(255, pg / na); b = Math.min(255, pb / na); a = na * 255; }
            } else {
                r = Math.min(255, r + lr); g = Math.min(255, g + lg); b = Math.min(255, b + lb);
            }
        }
        const j = (yy * stride + xx) * 4;
        out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = a;
    }
    return out;
}

// Crop in source pixels; ox/oy locate the cropped image relative to the feet.
function crop(f, box, cx, cy, pad) {
    if (!box) return {x:0, y:0, w:0, h:0, ox:0, oy:0};
    const w = Math.min(f.w, Math.ceil((box.x1 - box.x0 + 1) / pad) * pad);
    const h = Math.min(f.h, Math.ceil((box.y1 - box.y0 + 1) / pad) * pad);
    const x = Math.min(box.x0, f.w - w), y = Math.min(box.y0, f.h - h);
    return {x, y, w, h, ox:x-cx, oy:y-cy};
}

/** One effect run on the fixed frame grid. frame is the index of the current state. */
export class Sim {
    /** options.actor names a character registered in actors; without one, effects use the stock character. */
    constructor(effect, options, fps, actors = null) {
        const def = definitions[effect];
        if (!def) throw Error('Unknown PixelFX effect: ' + effect);
        if (!FPS_CHOICES.includes(fps)) throw Error('Unsupported PixelFX fps: ' + fps);
        const actor = options.actor == null ? null : actors?.get(options.actor);
        if (options.actor != null && !actor) throw Error('PixelFX character not sent: ' + options.actor);
        this.def = def; this.fps = fps; this.steps = SIM_HZ / fps;
        this.opts = resolveOptions(def.mod.meta, actor ? {...normalize(options), actor} : normalize(options));
        this.impl = def.mod.create(this.opts);
        const part = def.parts && def.parts[this.opts.part];
        if (def.parts && !part) throw Error('PixelFX part missing: ' + effect + ' ' + this.opts.part);
        this.loop = !!(part ? part.loop : def.loop);
        this.length = Math.round((part ? part.loop || part.seconds : def.loop || def.mod.meta.duration) * fps);
        this.frame = 0; this.done = false;
        const geo = def.canvas ? def.canvas(this.opts) : def;
        this.origin = geo.origin;
        this.canvas = createFrame(geo.width, geo.height);
        this.painter = new TrackingPainter(this.canvas);
        this.dirty = null;
        if (def.shaft) {
            const a = this.opts.actor;
            const width = this.impl.shaftJoin == null ? def.shaft.width :
                Math.max(def.shaft.width, 2 * (8 + Math.max(-a.x, a.x + a.w)));
            this.shaft = createFrame(width, this.impl.shaftSpan || def.shaft.height);
            this.shaftPainter = new TrackingPainter(this.shaft);
        }
    }
    set(options) { Object.assign(this.opts, normalize({...this.opts, ...options})); }
    advanceTo(target) {
        while (this.frame < target && !this.done) {
            for (let i = 0; i < this.steps; i++) this.impl.update(1 / SIM_HZ);
            if (++this.frame >= this.length && !this.loop) this.done = true;
        }
    }
    /** The current frame cropped to what was drawn; pad rounds the crop up so live textures can be reused. */
    render(pad = 1) {
        const f = this.canvas, p = this.painter, [cx, cy] = this.origin;
        if (this.dirty) clearBox(f, this.dirty); // everything outside the previous box is already zero
        p.reset(); p.begin(); p.place(cx, cy); p.lightK = this.opts.light;
        const t = this.frame / this.fps;
        if (this.shaft) {
            if (this.shaftDirty) clearBox(this.shaft, this.shaftDirty);
            const shaft = this.shaftPainter;
            shaft.reset(); shaft.begin(); shaft.place(this.shaft.w / 2, this.shaft.h);
            shaft.lightK = this.opts.light; shaft.layer = 'back';
        }
        p.layer = 'back'; this.impl.drawBack?.(p, t, this.opts, this.shaftPainter);
        p.layer = 'front'; this.impl.draw(p, t, this.opts, this.shaftPainter);
        const b = this.dirty = p.box();
        const body = crop(f, b, cx, cy, pad);
        const shaft = this.shaft && crop(this.shaft, this.shaftDirty = this.shaftPainter.box(),
            this.shaft.w / 2, this.shaft.h, pad);
        // Stack shaft and body in one texture so positions share recordings and each frame needs one upload.
        const w = Math.max(body.w, shaft?.w || 0), h = body.h + (shaft?.h || 0);
        const data = new Uint8Array(w * h * 4), out = new Uint8ClampedArray(data.buffer);
        compositeBox(f, body.x, body.y, body.w, body.h, out, w);
        if (this.def.premultiplied) for (let i = 0; i < out.length; i += 4) {
            const a = out[i + 3] / 255;
            out[i] *= a; out[i + 1] *= a; out[i + 2] *= a;
        }
        const result = {w, h, ox:body.ox, oy:body.oy, data};
        if (shaft) {
            compositeBox(this.shaft, shaft.x, shaft.y, shaft.w, shaft.h, out.subarray(body.h*w*4), w);
            result.shaft = {ox:shaft.ox, oy:shaft.oy, w:shaft.w, h:shaft.h, span:this.shaft.h,
                bodyW:body.w, bodyH:body.h};
            if (this.impl.shaftJoin != null) result.shaft.join = this.impl.shaftJoin;
        }
        return result;
    }
}

/**
 * Serves one batch: record jobs append frames to a shared recording, live jobs advance one instance.
 * Jobs arrive sorted by importance; after the first frame, work stops once budgetMs is spent.
 */
export class Engine {
    constructor() { this.records = new Map(); this.lives = new Map(); this.actors = new Map(); }
    run(request = {}) {
        const begin = performance.now(), jobs = request.jobs || [];
        // Characters arrive once per Worker, before the first job that names them.
        for (const [key, actor] of Object.entries(request.actors || {})) this.actors.set(key, actorFrom(actor));
        const budget = request.budgetMs ?? Infinity, perJob = request.maxPerJob ?? 3;
        const keys = new Set(jobs.filter(j => j.kind === 'record').map(j => j.key));
        const ids = new Set(jobs.filter(j => j.kind === 'live').map(j => j.id));
        for (const k of this.records.keys()) if (!keys.has(k)) this.records.delete(k);
        for (const id of this.lives.keys()) if (!ids.has(id)) this.lives.delete(id);
        const frames = [];
        let deferred = 0;
        const room = () => !frames.length || performance.now() - begin < budget;
        for (const j of jobs) {
            if (j.kind === 'record') {
                let rec = this.records.get(j.key);
                if (!rec || rec.next !== j.from) {
                    // A new recording, or one resumed after a Worker restart: simulation alone is cheap.
                    const sim = new Sim(j.effect, j.options, j.fps, this.actors);
                    sim.advanceTo(j.from);
                    this.records.set(j.key, rec = {sim, next: j.from});
                }
                const last = Math.min(j.to, rec.sim.length - 1);
                for (let n = 0; rec.next <= last && n < perJob; n++) {
                    if (!room()) { deferred++; break; }
                    rec.sim.advanceTo(rec.next);
                    frames.push({kind: 'record', key: j.key, index: rec.next, ...rec.sim.render(1)});
                    rec.next++;
                }
                continue;
            }
            if (j.kind !== 'live') throw Error('Unknown PixelFX job: ' + j.kind);
            let live = this.lives.get(j.id);
            if (!live || live.token !== j.token) {
                // Taking over from a recording mid-play: replay its options up to the frame on screen.
                const start = j.start || {options: j.options, frame: j.frame};
                const sim = new Sim(j.effect, start.options, j.fps, this.actors);
                sim.advanceTo(start.frame);
                this.lives.set(j.id, live = {token: j.token, sim, requested: start.frame});
            }
            live.sim.set(j.options);
            if (j.render === false) { live.requested = j.frame; continue; } // paused time is not caught up
            if (!room()) { deferred++; continue; } // requested stays put: the next batch catches up, bounded
            const catchUp = Math.max(1, Math.ceil(0.1 * j.fps));
            live.sim.advanceTo(live.sim.frame + Math.min(catchUp, Math.max(0, j.frame - live.requested)));
            live.requested = j.frame;
            frames.push({kind: 'live', id: j.id, token: j.token, index: live.sim.frame, done: live.sim.done,
                particles: live.sim.impl.debug?.() || null, ...(live.sim.done ? EMPTY() : live.sim.render(32))});
        }
        return {frames, deferred, computeMs: performance.now() - begin};
    }
}
