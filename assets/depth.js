// Small software renderer shared by the portfolio, archive and reading pages.
const toggle = document.querySelector('.motion-switch');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let enabled, frame, mouseX = 0, mouseY = 0;
const visible = new Set();
const scenes = new Map();
const {sin, cos, PI} = Math;

function model(type, spread = 0) {
  const faces = [];
  function box(x,y,z,w,h,d,accent) {
    const separation = 1+spread*.32;
    x *= separation;
    y *= separation;
    z *= separation;
    const points = [];
    for (const i of [-1,1]) for (const j of [-1,1]) for (const k of [-1,1])
      points.push([x+i*w,y+j*h,z+k*d]);
    for (const indices of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[1,5,7,3],[0,2,6,4]])
      faces.push({points:indices.map(i=>points[i]),accent});
  }
  if (type === 'cube') {
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++)
      box(i*.49,j*.49,k*.49,.205,.205,.205,i+j+k===1);
  } else if (type === 'layers') {
    for(let i=-2;i<=2;i++) box(0,.29*i,0,.7,.07,.7,i===-2);
  } else if (type === 'signal') {
    for(let i=-4;i<=4;i++) box(i*.22,0,0,.075,.22+.56*cos(i*1.15)**2,.35,i%3===0);
  } else {
    // A ribbon wound around a torus, with an offset for the trefoil.
    const n = 112;
    function ring(i,j) {
      const t = 2*PI*i/n, u = 2*PI*j/8;
      const knot = type === 'knot';
      const radius = .72 + (knot ? .29*cos(3*t) : 0) + .18*cos(u);
      const a = knot ? t*2 : t;
      return [radius*cos(a), radius*sin(a), .18*sin(u)+.34*sin(3*t)];
    }
    for(let i=0;i<n;i++) for(let j=0;j<8;j++)
      faces.push({points:[ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1)],accent:i%28<5});
  }
  return faces;
}

function render(scene, yaw, pitch) {
  const {canvas,ctx,faces} = scene;
  const w = canvas.width, h = canvas.height;
  const scale = Math.min(w,h)*(.385-.05*(scene.spread || 0));
  const c = cos(yaw), s = sin(yaw), a = cos(pitch), b = sin(pitch);
  ctx.clearRect(0,0,w,h);
  function project([x,y,z]) {
    const depth = z*c-x*s;
    const distance = y*b+depth*a;
    const zoom = scale*5/(5-distance);
    return [w/2+(x*c+z*s)*zoom,h/2+(y*a-depth*b)*zoom,distance];
  }
  const polygons = [];
  for (const face of faces) {
    const points = face.points.map(project);
    const [[x,y,z],[u,v,l],[r,t,m]] = points;
    const nz = (u-x)*(t-y)-(v-y)*(r-x);
    if (nz<=0) continue;
    const nx = ((v-y)*(m-z)-(t-y)*(l-z))*scale;
    const ny = ((r-x)*(l-z)-(u-x)*(m-z))*scale;
    const light = (.5*nz-.42*nx-.74*ny)/Math.hypot(nx,ny,nz);
    const color = face.accent ? 'hsl(80 82% '+(65+light*17)+'%)' : 'hsl(161 48% '+(30+light*26)+'%)';
    polygons.push({points,color,depth:(z+l+m+points[3][2])/4});
  }
  polygons.sort((p,q)=>p.depth-q.depth);
  ctx.lineJoin = 'round';
  for (const {points,color} of polygons) {
    ctx.beginPath();
    for(const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = Math.max(1,h/230);
    ctx.strokeStyle = faces.length>200 ? color : '#a9e3be';
    ctx.stroke();
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(update);
}
const observer = new IntersectionObserver(entries=>{
  for (const entry of entries) {
    if (entry.isIntersecting) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  schedule();
},{rootMargin:'100px'});
const resize = new ResizeObserver(entries=>{
  for (const {target,contentRect} of entries) {
    const ratio = Math.min(devicePixelRatio,2);
    target.width = Math.round(contentRect.width*ratio);
    target.height = Math.round(contentRect.height*ratio);
  }
  schedule();
});

function attach(selector,types) {
  document.querySelectorAll(selector).forEach((host,i)=>{
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'sculpture';
    canvas.setAttribute('aria-hidden','true');
    const type = types[i%types.length];
    host.append(canvas);
    scenes.set(host,{canvas,ctx,faces:model(type),type});
    resize.observe(canvas);
    observer.observe(host);
  });
}
attach('.focus-card-top',['layers','cube','signal']);
for (const host of document.querySelectorAll('.focus-card-top')) {
  const scene = scenes.get(host);
  if (!scene) continue;
  const story = host.parentElement.querySelector('.impact-story');
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label',host.parentElement.querySelector('h3').textContent+' details');
  button.setAttribute('aria-expanded',String(story.open));
  button.onclick = () => {story.open = !story.open};
  host.append(button);
  let animation;
  story.addEventListener('toggle',()=>{
    button.setAttribute('aria-expanded',String(story.open));
    cancelAnimationFrame(animation);
    const start = performance.now(), from = scene.spread || 0;
    function animate(now) {
      const t = enabled ? Math.min(1,(now-start)/430) : 1;
      scene.spread = from+(Number(story.open)-from)*(1-(1-t)**3);
      scene.faces = model(scene.type,scene.spread);
      schedule();
      if (t<1) animation = requestAnimationFrame(animate);
    }
    animation = requestAnimationFrame(animate);
  });
}
attach('.project-card-link',['cube','knot','layers','signal','layers','cube']);
attach('.page-hero,.article-header,.about-copy,.not-found',['knot']);
attach('.experience-period',['layers','cube','signal','ring']);
attach('.contribution-top',['cube','signal','layers','knot']);
attach('.writing-section .post-card:first-child .post-card-link,.footer-main',['ring']);
const cards = '.project-card,.focus-card,.contribution-card,.post-card,.metric,.education-card,.notes-link,.system-card,.experience-item';
document.querySelectorAll(cards).forEach(card=>{
  card.classList.add('spatial');
  observer.observe(card);
});

// A receding grid carries the same camera movement through every section.
const field = document.createElement('div');
field.className = 'depth-field';
field.setAttribute('aria-hidden','true');
field.append(document.createElement('div'));
document.body.prepend(field);
function update() {
  frame = null;
  field.firstChild.style.transform = 'rotateX(63deg) rotateZ('+mouseX*4+'deg) translate3d('+mouseX*30+'px,'+(-scrollY*.35%72+mouseY*20)+'px,0)';
  for(const node of visible) {
    const rect = node.getBoundingClientRect();
    const travel = enabled ? Math.max(-1,Math.min(1,(rect.top+rect.height/2-innerHeight/2)/innerHeight)) : 0;
    const scene = scenes.get(node);
    if (scene) {
      const angle = scene.type==='knot' || scene.type==='ring' ? .24 : .68;
      render(scene,angle+travel*2+mouseX*.55+(scene.spread || 0)*1.57,.42+mouseY*.5-travel*.35);
    } else if (enabled) {
      const enter = Math.max(0,Math.abs(travel)-.27);
      node.style.setProperty('--pitch',(travel*enter*64-mouseY*1.6)+'deg');
      node.style.setProperty('--yaw',mouseX*2+'deg');
      node.style.setProperty('--depth',-enter*190+'px');
    }
  }
}

function configure(on) {
  enabled = on;
  mouseX = mouseY = 0;
  document.documentElement.classList.toggle('depth-on',on);
  toggle.hidden = false;
  toggle.setAttribute('aria-pressed',String(on));
  toggle.querySelector('span').textContent = on ? '3D on' : '3D off';
  window.dispatchEvent(new Event('depthchange'));
  schedule();
}
function preference() {
  try {return localStorage.getItem('loudcoder-motion') !== 'off'} catch {return true}
}
toggle.onclick = () => {
  configure(!enabled);
  try {localStorage.setItem('loudcoder-motion',enabled?'on':'off')} catch {}
};
reduced.addEventListener('change',()=>configure(!reduced.matches && preference()));
configure(!reduced.matches && preference());
window.addEventListener('scroll',()=>{if(enabled) schedule()},{passive:true});
window.addEventListener('pointermove',event=>{
  if (!enabled || event.pointerType==='touch') return;
  mouseX = event.clientX/innerWidth*2-1;
  mouseY = event.clientY/innerHeight*2-1;
  schedule();
});
