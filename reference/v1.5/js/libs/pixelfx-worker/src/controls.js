// Runtime controls for the prototype. Direction: degrees clockwise from up.
import { P } from "../vendor/src/core/index.js";
export function configureEmission(ps, bits, o) {
    const spawn = ps.spawn.bind(ps), add = bits.add.bind(bits);
    const budgets = new Map();
    let secondary = false;
    const amount = key => {
        const total = (budgets.get(key) || 0) + o.density;
        const n = Math.floor(total + 1e-9);
        budgets.set(key, total - n); return n;
    };
    const rotate = (x, y) => {
        const a = o.direction * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
        return [x * c - y * s, x * s + y * c];
    };
    ps.spawn = function(kind, x, y, vx, vy, ...rest) {
        if (ps.list.length >= 2500) return;
        // Smoke born from an existing puff already has world coordinates.
        // DUST is emitted at an already transformed debris landing point.
        if (secondary || kind === P.DUST) return spawn(kind, x, y, vx, vy, ...rest);
        const n = amount(kind), [px, py] = rotate(x, y), [dx, dy] = rotate(vx, vy);
        for (let i = 0; i < n && ps.list.length < 2500; i++)
            spawn(kind, px + (i ? (i % 2 ? 0.7 : -0.7) : 0), py, dx, dy, ...rest);
    };
    bits.add = b => {
        const n = amount('bits'), [x, y] = rotate(b.x || 0, b.y || 0);
        const [vx, vy] = rotate(b.vx || 0, b.vy || 0);
        for (let i = 0; i < n && bits.list.length < 300; i++) add({...b, x, y, vx, vy});
    };
    return {
        update(dt) {
            // Wind advects existing airborne particles; no teleport on parameter changes.
            for (const q of ps.list) if (q.delay <= 0) q.x += o.wind * dt;
            secondary = true;
            try { ps.update(dt); } finally { secondary = false; }
        },
        column(p, draw) {
            const {tx, ty, fx, cs, sn} = p;
            // Only the flame column tilts. Ground cracks, gravity and settled debris stay level.
            const a = o.direction * Math.PI / 180 + Math.atan(o.wind / 300);
            p.place(tx, ty, fx < 0, a);
            try { draw(p); } finally { Object.assign(p, {tx, ty, fx, cs, sn}); }
        }
    };
}
