/* PixelFX prototype worker. Classic script supports NW.js file:// deployment. */
'use strict';
importScripts('runtime.js');
const engine = new PixelFxRuntime.Engine();
self.onmessage = event => {
    const m = event.data;
    if (m.type !== 'render') return;
    try {
        const output = engine.run(m);
        self.postMessage({type:'frame', seq:m.seq, ...output}, output.frames.map(f => f.data.buffer));
    } catch (error) {
        self.postMessage({type:'error', seq:m.seq, message:String(error.stack || error)});
    }
};
self.postMessage({type:'ready'});
