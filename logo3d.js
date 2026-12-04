/* Five closed contours traced from the official transparent YeG artwork.
 * Each outline is extruded in model space. Canvas projects its front, sides
 * and edge bevels, avoiding a graphics library and a WebGL dependency. */
(() => {
'use strict';
const outlines=[[[-426.34,-189.0],[-341.97,-189.0],[-239.4,-61.19],[-135.0,-188.97],[-47.4,-188.56],[-205.11,-3.0],[-205.8,183.24],[-275.4,183.58],[-276.59,183.0],[-276.39,-3.0]],[[-89.51,-92.4],[104.4,-92.88],[105.37,-91.8],[105.33,-34.2],[103.8,-33.29],[86.4,-33.23],[-137.4,-33.98]],[[-121.5,18.6],[103.8,18.66],[105.21,19.8],[105.34,74.4],[103.8,75.26],[-141.0,74.95],[-141.7,74.4],[-141.57,19.8],[-140.4,18.85]],[[-141.1,126.0],[104.4,125.96],[105.3,127.2],[105.23,181.2],[103.8,182.24],[96.0,182.3],[-140.4,182.17],[-141.52,180.6]],[[263.66,-91.2],[409.05,-90.0],[408.94,-88.8],[398.4,-78.22],[352.2,-33.47],[277.2,-33.3],[262.2,-31.62],[245.4,-26.73],[236.17,-22.8],[227.81,-18.0],[214.2,-7.04],[203.4,5.86],[194.59,23.4],[190.59,42.6],[190.51,55.2],[191.7,64.2],[193.64,72.0],[198.6,84.32],[203.4,92.86],[209.4,100.93],[220.8,111.74],[229.42,117.6],[238.8,122.45],[249.6,126.52],[263.4,129.77],[282.6,130.72],[295.8,129.79],[308.74,127.2],[321.6,122.55],[331.49,117.6],[339.1,112.8],[348.74,105.0],[362.22,90.0],[362.46,77.4],[361.2,75.97],[269.48,75.6],[304.8,20.99],[311.4,20.32],[352.8,20.31],[425.23,21.0],[425.74,119.4],[425.02,121.2],[406.41,141.0],[394.08,151.8],[379.35,162.6],[362.4,172.28],[351.6,177.28],[336.6,182.56],[319.8,186.9],[292.8,190.23],[267.6,190.21],[255.6,189.27],[230.29,184.2],[217.8,180.21],[200.4,172.47],[186.86,164.4],[176.17,156.6],[164.4,145.8],[153.6,133.56],[143.97,119.4],[137.84,108.0],[132.93,95.4],[129.09,82.2],[126.06,63.6],[125.33,46.8],[129.07,19.8],[136.8,-3.35],[143.7,-16.8],[155.43,-34.2],[163.2,-43.28],[177.98,-57.0],[192.91,-67.8],[202.8,-73.5],[218.4,-80.56],[229.8,-84.62],[249.6,-89.46]]];
const width = 960, height = 474;
const neutral = {yaw: .26, pitch: .19, roll: -.047, lift: 0, scale: 1, assemble: 0};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const scattered = [[-90,-42], [-25,-105], [36,-24], [35,75], [105,22]];
const model = outlines.map((outline, index) => {
  const center = outline.reduce(([x,y], [px,py]) => [x + px / outline.length, y + py / outline.length], [0,0]);
  const inset = outline.map(([x,y], i) => {
    const previous = outline[(i + outline.length - 1) % outline.length];
    const next = outline[(i + 1) % outline.length];
    const normal = (dx,dy) => {const len = Math.hypot(dx,dy) || 1; return [-dy / len, dx / len];};
    const [ax,ay] = normal(x - previous[0], y - previous[1]);
    const [bx,by] = normal(next[0] - x, next[1] - y);
    const length = Math.max(.28, 1 + ax*bx + ay*by);
    return [x + (ax + bx) * 1.6 / length, y + (ay + by) * 1.6 / length];
  });
  return {outline, inset, center, offset:scattered[index]};
});
function scene(pose) {
  const cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw);
  const cx = Math.cos(pose.pitch), sx = Math.sin(pose.pitch);
  const cr = Math.cos(pose.roll), sr = Math.sin(pose.roll);
  function project([x,y], z, offset) {
    x += offset[0] * pose.assemble;
    y += offset[1] * pose.assemble;
    const rx = cy*x + sy*z;
    const rz = -sy*x + cy*z;
    const ry = cx*y - sx*rz;
    const depth = sx*y + cx*rz;
    const s = pose.scale * 2600 / (2600 - depth);
    return [480 + (rx*cr - ry*sr)*s, 221 + (rx*sr + ry*cr)*s + pose.lift, depth];
  }
  const pieces = model.map(({outline, inset, center, offset}) => {
    const ring = (points,z) => points.map(point => project(point,z,offset));
    const back = ring(outline,-56), lip = ring(outline,49), front = ring(inset,51);
    const sides = [];
    for (let i=0; i<outline.length; i++) {
      const j=(i+1) % outline.length;
      const dx = outline[j][0]-outline[i][0], dy=outline[j][1]-outline[i][1];
      const len=Math.hypot(dx,dy) || 1;
      const sideLight = (-.54*dy + .82*dx)/len;
      const shade = Math.round(24+21*sideLight);
      const tones = a => 'rgb('+a+','+a+','+(a+1)+')';
      for (const [vertices,color] of [
        [[back[i], back[j], lip[j], lip[i]],tones(Math.max(8,shade))],
        [[lip[i],lip[j],front[j],front[i]],tones(38+Math.round(18*sideLight))]
      ]) {
        sides.push({vertices, color, depth: vertices.reduce((sum,p) => sum + p[2]/4, 0)});
      }
    }
    sides.sort((a,b) => a.depth-b.depth);
    return {depth:project(center,0,offset)[2], surfaces:[{vertices:back,color:'#111112'}, ...sides, {vertices:front,color:'face'}]};
  });
  return pieces.sort((a,b)=>a.depth-b.depth).flatMap(piece=>piece.surfaces);
}

function fitScene(surfaces) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { vertices } of surfaces) {
    for (const [x, y] of vertices) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }

  // Keep the extrusion inside the canvas at steep angles and during assembly.
  const margin = 8;
  const floor = 447;
  const scale = Math.min(1, (width - margin * 2) / (right - left), (floor - margin) / (bottom - top));
  return {
    scale,
    x: clamp(width / 2 * (1 - scale), margin - left * scale, width - margin - right * scale),
    y: clamp(height / 2 * (1 - scale), margin - top * scale, floor - bottom * scale)
  };
}

function mount(element) {
  const canvas=element.querySelector('canvas'), still=element.querySelector('img');
  if (!canvas || !still) return;
  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const touch=matchMedia('(hover: none)');
  const hero=element.closest('section') || element.parentElement;
  let targetX=0, targetY=0, x=0, y=0, frame=0, visible=true, start=null, previous=0;
  function render(time) {
    frame=0;
    if (reduce.matches || document.hidden || !visible) return;
    if (time-previous<30){frame=requestAnimationFrame(render);return;}
    previous=time;
    const pixelScale=Math.min(1.75,window.devicePixelRatio || 1)*element.clientWidth / width;
    if (!pixelScale) return;
    const w=Math.round(width*pixelScale), h=Math.round(height*pixelScale);
    if (canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.setTransform(w/width,0,0,h/height,0,0);
    ctx.clearRect(0,0,width,height);
    start ??= time;
    const elapsed = (time - start) / 1000;
    const assembly = Math.max(0, 1 - elapsed / 1.05) ** 2.6;
    const progress = clamp((hero.offsetTop - hero.getBoundingClientRect().top) / hero.clientHeight, 0, 1);
    x += (targetX - x) * .13;
    y += (targetY - y) * .13;
    const float = Math.sin(elapsed * 1.65);
    const pose = {
      yaw: neutral.yaw + Math.sin(elapsed * 1.18) * .14 + x * .34 + progress * .35 - assembly * .22,
      pitch: neutral.pitch + Math.sin(elapsed * 1.42) * .07 - y * .18 + assembly * .10,
      roll: neutral.roll + Math.sin(elapsed * 1.05) * .045 + x * .035 + progress * .10,
      lift: -9 - float * 14,
      scale: .96 + progress * .035 - assembly * .18,
      assemble: assembly
    };
    const shadow=(cx,cy,rx,ry,alpha)=>{
      ctx.save();ctx.translate(cx,cy);ctx.scale(rx,ry);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(12,11,13,'+alpha+')');g.addColorStop(.48,'rgba(18,16,18,'+alpha*.5+')');g.addColorStop(1,'rgba(20,18,21,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    };
    shadow(473, 419, 454 + float * 12, 27 + float * 3, .21 - float * .035);
    shadow(485, 414, 351 + float * 10, 11 + float * 2, .25 - float * .065);
    const surfaces = scene(pose);
    const fit = fitScene(surfaces);
    ctx.save();
    ctx.translate(fit.x, fit.y);
    ctx.scale(fit.scale, fit.scale);
    const face=ctx.createLinearGradient(100,42,760,423);
    face.addColorStop(0,'#333335'); face.addColorStop(.45,'#262627'); face.addColorStop(1,'#151516');
    for(const {vertices,color} of surfaces){
      ctx.beginPath();vertices.forEach(([px,py],i)=>i ? ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();
      ctx.fillStyle=color==='face'?face:color;ctx.fill();ctx.lineJoin='round';ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.5;ctx.stroke();
    }
    ctx.restore();
    still.style.visibility='hidden'; canvas.style.opacity='1';
    frame=requestAnimationFrame(render);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(reduce.matches){still.style.visibility='visible';canvas.style.opacity='0';return;}
    if (visible && !document.hidden && !document.documentElement.classList.contains('site-opening')) {
      frame = requestAnimationFrame(render);
    }
  }
  hero.addEventListener('pointermove',e=>{
    if(touch.matches)return;
    const r=hero.getBoundingClientRect();
    targetX = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
    targetY = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
  });
  hero.addEventListener('pointerleave',()=>{targetX=0;targetY=0;});
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(element);
  reduce.addEventListener('change',sync); document.addEventListener('visibilitychange',sync);
  document.addEventListener('siteintroend', sync, { once: true });
  sync();
}
document.querySelectorAll('.hero-model').forEach(mount);
})();
