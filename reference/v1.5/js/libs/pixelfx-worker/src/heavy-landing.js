// Top-down adaptation of vendored Heavy landing (MIT). Map X/Y have equal scale,
// like the golem's warning circle; only an airborne particle's height moves it up-screen.
// look:"tilted" lays the same blast on the 0.6-tilt ground of Big explosion, for a 5:3 hit box: every ground
// offset is foreshortened, heights are not, so rubble still arcs at full height and pixels stay square.
import { Rng, fit, mix, WHITE, TAU, ease, clamp, smooth, band } from "../vendor/src/core/index.js";
import { stone, SOOT, makeCracks, drawCracks, dustRing, rock, rockShape } from "../vendor/src/fx/impacts/_lib.js";

const TILT = 0.6;

export const meta = {
    name: "Heavy landing", duration: 1.6, loop: false, fps: 30,
    size: [176, 176], origin: [88, 88],
    options: {palette:["#33251a","#50371b","#644930","#755633","#977443","#b99a6c","#e3cd9f"],stone:"#946e42",seed:14}
};

function radialCracks(rng, sy) {
    const cracks = makeCracks(rng, 9, {len:[24,44], maxY:20, forks:0.7});
    const phase = rng.range(0,TAU);
    cracks.forEach((crack,i) => {
        const angle = phase + i * TAU / cracks.length + rng.range(-0.14,0.14);
        const cos = Math.cos(angle), sin = Math.sin(angle);
        const flip = Math.sign(crack.pts[0][0]);
        for (const path of [crack.pts,...crack.kids]) for (const pt of path) {
            const x = pt[0]*flip, y = pt[1];
            pt[0] = x*cos-y*sin;
            pt[1] = (x*sin+y*cos)*sy;
        }
    });
    return cracks;
}

export function create(o) {
    const rng = new Rng(o.seed), st = stone(o.stone), ramp = fit(o.palette,7);
    const dustColor = mix(st.dust,ramp[5],0.4), lit = mix(dustColor,WHITE,0.32);
    const sy = o.look === "tilted" ? TILT : 1;
    const phase = rng.range(0,TAU), cracks = radialCracks(rng,sy);
    const waves = [
        {start:0.01, duration:0.45, travel:58, width:4.5},
        {start:0.12, duration:0.85, travel:42, width:6}
    ];
    const puffs = [], chips = [];
    // Stratify directions so each seeded burst has dust and rubble on every side.
    for (const wave of waves) for (let i=0;i<18;i++) {
        const angle = phase + (i+rng.range(-0.3,0.3))*TAU/18;
        const radius = wave.travel*rng.range(0.76,1.03);
        puffs.push({dx:Math.cos(angle)*radius, dy:Math.sin(angle)*radius*sy,
            start:wave.start+rng.range(0,0.05), life:wave.duration+rng.range(0.12,0.32),
            lift:rng.range(2,6), size:rng.range(2,4.2), color:rng.chance(0.4)?lit:dustColor});
    }
    for (let i=0;i<32;i++) {
        const angle = phase + (i+rng.range(-0.35,0.35))*TAU/32;
        const speed = rng.range(50,112), big = i%3===0;
        chips.push({x:3*Math.cos(angle),y:3*Math.sin(angle)*sy,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle)*sy,
            z:1,vz:rng.range(60,122),a:rng.range(0,TAU),spin:rng.range(-9,9),s:big?rng.range(1.3,2):0.7,
            life:rng.range(0.8,1.45), big, pts:big?rockShape(rng):null});
    }
    let t = 0;
    return {
        update(dt) {
            t += dt;
            const drag=Math.exp(-1.8*dt);
            for (const c of chips) {
                c.life-=dt;
                if (c.life<=0) continue;
                c.x+=c.vx*dt; c.y+=c.vy*dt; c.vx*=drag; c.vy*=drag;
                c.z+=c.vz*dt; c.vz-=320*dt; c.a+=c.spin*dt;
                if (c.z<=0) {
                    c.z=0; c.vz=c.vz < -24 ? -c.vz*0.38 : 0;
                    c.vx*=0.7; c.vy*=0.7; c.spin*=0.7;
                }
            }
        },
        drawBack(p) {
            const fade=1-smooth(0.96,1.53,t);
            p.ellipse(0,0,10,9*sy,st.shade,0.55*fade);
            drawCracks(p,cracks,c=>c.len*ease.outCubic(clamp((t-c.t0)/0.17)),
                ()=>0,ramp,SOOT,st.lip,fade);
            for (const wave of waves) {
                const u=(t-wave.start)/wave.duration;
                if (u<=0 || u>=1) continue;
                const radius=6+wave.travel*ease.outCubic(u);
                dustRing(p,0,0,radius,wave.width*(1+u),0.85*(1-u)*Math.min(1,u/0.07),
                    dustColor,{sy,ph:phase+wave.start*10,brk:u*0.9});
                if (wave===waves[0] && u<0.75) band(p,0,0,radius+1,sy,2.4-u*2,1-u/0.75,[st.body,st.light,lit,WHITE]);
            }
            for (const c of chips) if (c.big && c.life>0) {
                p.ellipse(c.x,c.y,c.s+0.8,c.s*0.8,SOOT,Math.min(0.55,c.life*2)/(1+c.z*0.035));
            }
        },
        draw(p) {
            for (const q of puffs) {
                const u=(t-q.start)/q.life;
                if (u<=0 || u>=1) continue;
                const r=ease.outCubic(u);
                p.disc(q.dx*r,q.dy*r-q.lift*Math.sin(Math.PI*u),q.size*(0.7+u),
                    q.color,0.72*(1-smooth(0.35,1,u)));
            }
            for (const c of chips) if (c.life>0) {
                if (c.big) rock(p,{...c,y:c.y-c.z},st,ramp[0]);
                else p.dot(c.x,c.y-c.z,st.light,clamp(c.life*4));
            }
            if (t<0.09) {
                const u=t/0.09;
                p.circle(0,0,7+11*u,lit,0.8*(1-u));
                p.glow(0,0,17+8*u,WHITE,0.65*(1-u));
            }
        }
    };
}
