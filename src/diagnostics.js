// Opt-in local overlay for hardware testing. No measurements leave the page.
function webniteDiagnostics(renderer) {
    const panel = document.createElement('output');
    panel.id = 'device-check';
    panel.style.cssText = 'position:fixed;left:1%;top:22%;padding:8px 12px;white-space:pre;background:#00142be8;color:white;font:12px/1.5 monospace;pointer-events:none;z-index:9999';
    document.body.append(panel);
    const gl = renderer.getContext();
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    let pending, gpu, cpu=0, frames=0, start=performance.now();
    const render = renderer.render.bind(renderer);
    renderer.render = function(scene,camera) {
        if (pending && gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)) {
            gpu = gl.getParameter(timer.GPU_DISJOINT_EXT) ? undefined :
                gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6;
            gl.deleteQuery(pending);
            pending = null;
        }
        const measure = timer && !pending && frames%8===0 && !gl.isContextLost();
        if (measure) {
            pending = gl.createQuery();
            gl.beginQuery(timer.TIME_ELAPSED_EXT,pending);
        }
        const before = performance.now();
        try { render(scene,camera); }
        finally { if (measure) gl.endQuery(timer.TIME_ELAPSED_EXT); }
        const now = performance.now();
        cpu += now-before;
        frames++;
        if (now-start<500) return;
        const stats = renderer.info;
        const pad = Array.from(navigator.getGamepads?.()||[]).find(Boolean);
        const buttons = pad?.buttons.flatMap((button,index)=>button.pressed?[index]:[]);
        panel.textContent = [
            gl.drawingBufferWidth+' × '+gl.drawingBufferHeight+'   '+Math.round(frames*1000/(now-start))+' FPS',
            'Render CPU '+(cpu/frames).toFixed(2)+' ms   GPU '+(gpu==null?'—':gpu.toFixed(2)+' ms'),
            stats.render.calls+' calls   '+stats.render.triangles+' triangles',
            stats.memory.geometries+' geometries   '+stats.memory.textures+' textures',
            pad ? pad.id.slice(0,42) : 'Gamepad · press a button to connect',
            pad ? 'Buttons '+(buttons.join(',')||'—')+'   Axes '+pad.axes.map(x=>x.toFixed(2)).join(' ') : ''
        ].join('\n');
        start=now;
        frames=cpu=0;
    };
}
