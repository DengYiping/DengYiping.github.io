// Orthographic projection. Draw from the lowest board up, with visible edges facing the camera.
const canvas = document.querySelector('.stack');
const ctx = canvas.getContext('2d');
if (ctx) {
  const panel = canvas.parentElement;
  const controls = panel.querySelector('.stack-tools');
  const spacing = controls.querySelector('[data-spacing]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const noMotion = () => motion.matches || !document.documentElement.classList.contains("depth-on");
  const lime = '#dbffa4';
  let angle = .62, target = angle, gap = 69, expanded = false;
  let drag, frame, visible = false, start = 0;
  panel.querySelector('.system-map').classList.add('sr-only');
  canvas.hidden = controls.hidden = false;
  canvas.setAttribute('aria-pressed','false');

  function path(points, stroke, fill, width = 1) {
    ctx.beginPath();
    for (const point of points) ctx.lineTo(...point);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function draw(time) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const project = (x,z,h) => [250+x*c-z*s, 208+(x*s+z*c)*.48-h];
    const corners = r => [[-r,-r],[r,-r],[r,r],[-r,r]];
    ctx.clearRect(0,0,500,420);
    ctx.lineCap = ctx.lineJoin = 'round';
    function board(r,h,depth,top,edge,light,dark) {
      const points = corners(r).map(([x,z]) => project(x,z,h));
      points.forEach(([x,y],i) => {
        const [u,v] = points[(i+1)%4];
        if (x <= u) return;
        path([[x,y],[u,v],[u,v+depth],[x,y+depth]],edge,x < 251 ? light : dark);
        if (depth < 14) return;
        for (let j=1; j<=18; j++) {
          const a = x+(u-x)*j/20, b = y+(v-y)*j/20;
          path([[a,b+5],[a,b+depth-5]],j<4 ? lime : '#0a3027',null,2);
        }
      });
      path(points,edge,top,1.5);
    }
    for (let i=-1; i<=1; i++) {
      const h = gap*i;
      if (i>-1) {
        for (const [x,z] of corners(83)) {
          path([project(x,z,h-gap),project(x,z,h)],'#a5ffc685',null,1.5);
          const phase = ((time/1050+i*.5+(x+z)/500+2)%1);
          ctx.shadowColor = lime;
          ctx.shadowBlur = 10;
          path([project(x,z,h-gap+phase*(gap-24)),project(x,z,h-gap+phase*(gap-24)+6)],lime,null,4);
          ctx.shadowBlur = 0;
        }
      }
      const top = ctx.createLinearGradient(90,120,385,300);
      top.addColorStop(0,'#468873');
      top.addColorStop(1,'#0f4034');
      board(121,h,19,top,'#82c4a4','#245d4b','#10382f');
      // Copper traces radiate from the central processor.
      for (let side=0; side<4; side++) {
        const point = (x,z) => project(...[[x,z],[-z,x],[-x,-z],[z,-x]][side],h);
        for (let j=-5; j<=5; j++) {
          const x=j*9, end=point(x*1.6,106-6*(j%3));
          path([point(x,45),point(x,65),point(x*1.6,65+Math.abs(x*.6)),end], '#a6e5bb99',null,1.3);
          path([end,[end[0]+.1,end[1]]],j%3 ? '#8dc9a7' : lime,null,3.8);
        }
        path([point(104,104),point(105,104)],lime,null,6);
      }
    }
    board(60,gap+9,9,'#122f26','#99d4aa','#143729','#112d24');
    board(51,gap+19,10,lime,'#ecffc9','#98c65f','#709d50');
    [11,23,36,19,10].forEach((size,i) => {
      const x = 250+10*(i-2), y = 189-gap;
      path([[x,y-size/2],[x,y+size/2]],'#164634',null,5);
    });
    if (expanded) {
      ctx.font = 'bold 18px monospace';
      ctx.textBaseline = 'middle';
      ['AI apps','Compute','Data'].forEach((label,i) => {
        const y = 208+(i-1)*gap;
        const x = i===1 ? 378 : 8;
        const anchor = i===1 ? 354 : 146;
        path([[x+55,y],[anchor,y]],lime,null,2);
        ctx.fillStyle = lime;
        ctx.beginPath();
        ctx.roundRect(x,y-18,114,36,9);
        ctx.fill();
        ctx.fillStyle = '#13372a';
        ctx.fillText(label,x+57-ctx.measureText(label).width/2,y+1);
      });
    }
  }

  function render(now) {
    frame = null;
    const k = noMotion() || drag ? 1 : .16;
    angle += (target-angle)*k;
    const distance = expanded ? 99 : 69;
    gap += (distance-gap)*k;
    draw(noMotion() ? 0 : now-start);
    if (Math.abs(target-angle)>.001 || Math.abs(distance-gap)>.05 ||
        (!noMotion() && now-start<4300)) schedule();
  }
  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(render);
  }
  function wake() {
    start = performance.now();
    schedule();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(canvas);
  new ResizeObserver(() => {
    const scale = Math.min(3,canvas.clientWidth*devicePixelRatio/500);
    canvas.width = Math.round(500*scale);
    canvas.height = Math.round(420*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    schedule();
  }).observe(canvas);
  motion.addEventListener('change',wake);
  window.addEventListener('depthchange',wake);
  function toggle() {
    expanded = !expanded;
    spacing.textContent = expanded ? 'Close layers' : 'Expand layers';
    canvas.setAttribute('aria-pressed',String(expanded));
    wake();
  }
  function rotate(direction) {
    target += direction*Math.PI/4;
    wake();
  }
  spacing.onclick = toggle;
  controls.querySelectorAll('[data-spin]').forEach((button,i) => {
    button.onclick = () => rotate(i ? 1 : -1);
  });
  canvas.onkeydown = event => {
    if (event.key === 'ArrowLeft') rotate(-1);
    else if (event.key === 'ArrowRight') rotate(1);
    else if (['Enter',' '].includes(event.key)) toggle();
    else return;
    event.preventDefault();
  };
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {x:event.clientX, angle, moved:false};
  };
  canvas.onpointermove = event => {
    if (!drag || !event.isPrimary) return;
    const dx = event.clientX-drag.x;
    if (Math.abs(dx)>4) drag.moved = true;
    if (drag.moved) {
      target = drag.angle+dx*5/canvas.clientWidth;
      wake();
    }
  };
  canvas.onpointerup = event => {
    if (!drag || !event.isPrimary) return;
    if (!drag.moved) toggle();
    drag = null;
  };
  canvas.onlostpointercapture = () => { drag = null; };
}
