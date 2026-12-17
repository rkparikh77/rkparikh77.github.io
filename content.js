// Content layer: renders every item of content.json as plain HTML. Works with WebGL off.
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Project groups: featured robotics first (with my part, the result and its limits), then the rest.
const CAT = {featured:['01','02','03','04','16','19'], oss:['27','28','29','30','31','32','33'], studies:['40','34','35','36','37','38','39'], learning:['05','06','07','08','26','09','10','11','12','13','14','15'], earlier:['17','18','20','21','22','23','24','25']};
const GROUP = {featured:'Featured robotics', oss:'Open-source research tools', studies:'Research studies', learning:'Machine learning', earlier:'Earlier work'};
const catOf = id => Object.keys(CAT).find(k => CAT[k].includes(id));
const count = (path, title) => window.goatcounter && window.goatcounter.count && window.goatcounter.count({path, title, event: true});
// Skill names on the old site point at projects and at timeline entries; resolve both explicitly.
// Projects are matched by a word in their title, not by id: ids shift whenever a project is added.
const TARGET = {'xLAB Quadrupeds':'e0','xLAB Path Following':'e0','Bridge12 Control System':'e3','ModLab 360 Camera':'e1',
 'HURON Humanoid':'HURON','Autonomous Nav':'AUTONOMOUS ROBOT NAVIGATION','GazeGait':'GAZEGAIT','Quadruped Locomotion':'QUADRUPED LOCOMOTION','Neural Pong':'NEURAL PONG',
 'Transformer Pretraining':'TRANSFORMER PRETRAINING','Clip2Contact':'CLIP2CONTACT','Robot World Model':'ROBOT WORLD MODEL','Agent Harness':'CODING-AGENT HARNESS','LoRA Fine-Tuning':'LORA FINE-TUNING',
 'LLM Quantization':'LLM QUANTIZATION','Two-Tower Recommender':'TWO-TOWER','VITA':'VITA'};
const ABL = [['All terms',469.19],['No contact timing',510.85],['No terrain clearance',371.74],['No energy penalty',475.61],['No foot slip',607.45]];
const LEVEL = {EXPERT:.95, ADVANCED:.8, INTERMEDIATE:.6};
const NAMES = {clip2contact:'CLIP2CONTACT',gazegait:'GazeGait',kuairec:'KuaiRec',mpc:'MPC',rl:'RL',ai:'AI',llm:'LLM',lora:'LoRA',vita:'VITA',huron:'HURON',motionmd:'MotionMD',cfr:'CFR',ml:'ML',pong:'Pong','6b':'6B',ros:'ROS',ros2:'ROS2',nasa:'NASA',uav:'UAV',slam:'SLAM',ekf:'EKF',vit:'ViT',cnn:'CNN',gpu:'GPU',cuda:'CUDA',api:'API',llms:'LLMs',ppo:'PPO',xlab:'xLAB',modlab:'ModLab',isaac:'Isaac',lab:'Lab',g1:'G1',anymal:'ANYmal'};
const label = t => { const s = t.toLowerCase().replace(/[a-z0-9]+/g, w => NAMES[w] || w); return s.charAt(0).toUpperCase() + s.slice(1); };
const bus = new EventTarget();
window.SITE = {bus, CAT, catOf, TARGET, label, ready:null};

window.SITE.ready = fetch('/content.json').then(r => r.json()).then(C => {
 window.SITE.C = C;
 // resolve title words to project ids ('p' + id); timeline targets stay 'eN'
 for (const k in TARGET) if (TARGET[k][0] !== 'e') { const p = C.projects.find(p => p.title.includes(TARGET[k])); console.assert(p, 'skill target not found: ' + k); if (p) TARGET[k] = 'p' + p.id; }
 C.projects.forEach(p => console.assert(Object.values(CAT).filter(l => l.includes(p.id)).length === 1, 'project not in exactly one group: ' + p.id));
 Object.keys(C.featured).forEach(id => console.assert(CAT.featured.includes(id), 'featured facts for a project outside the featured group: ' + id));
 // Metrics keep the old site's exact labels (uppercase in source) in sentence case.
 $('metrics').innerHTML = C.metrics.map(([v,l]) => `<div><b>${esc(v)}</b><span>${esc(label(l))}</span></div>`).join('');

 // Projects as cards, in groups; featured cards carry my part, the result and the limits up front
 const facts = f => f ? `<dl class="facts">${[['My part',f.part],['Result',f.result],['Limits',f.limits]].map(([k,v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
 const card = p => `<article class="card" id="p-${esc(p.id)}" data-id="${esc(p.id)}" data-cat="${catOf(p.id)}">
  <button aria-expanded="false"><div class="top mono"><span>${esc(p.id)}</span><span>${esc(p.date)}</span></div>
  <h3>${esc(label(p.title))}</h3><p class="sum">${esc(p.desc)}</p><span class="chev">Read more</span></button>
  ${facts(C.featured[p.id])}<div class="ext"><div class="chips">${p.tech.map(t=>`<span class="mono">${esc(t)}</span>`).join('')}</div>
  <div class="links">${p.demo?`<a class="more" href="${esc(p.demo)}" target="_blank" rel="noopener">Play live demo</a>`:''}${p.repo?`<a class="more" href="${esc(p.repo)}" target="_blank" rel="noopener">View repository</a>`:''}${(p.links||[]).map(([l,h])=>`<a class="more" href="${esc(h)}" target="_blank" rel="noopener">${esc(l)}</a>`).join('')}</div></div></article>`;
 $('index').innerHTML = Object.keys(CAT).map(k => `<h3 class="group">${GROUP[k]}</h3><div class="grid">${C.projects.filter(p => catOf(p.id) === k).map(card).join('')}</div>`).join('');
 const cards = [...document.querySelectorAll('.card')];
 const toggle = c => { const o = c.classList.toggle('open'), b = c.querySelector('button'); b.setAttribute('aria-expanded', o); b.querySelector('.chev').textContent = o ? 'Show less' : 'Read more';
  if (o) count('project-' + c.dataset.id, c.querySelector('h3').textContent); };
 cards.forEach(c => c.querySelector('button').onclick = () => toggle(c));

 // Skills: select one to light up the cards and timeline entries it maps to.
 C.skills.forEach(s => s.projects.forEach(n => console.assert(TARGET[n], 'unmapped skill target: ' + n)));
 $('skillBtns').innerHTML = C.skills.map((s,i) => `<button aria-pressed="false" data-i="${i}"><b>${esc(s.name)}</b><span><span class="lv">${esc(s.level)}</span><span class="meter"><i style="width:${(LEVEL[s.level]||.7)*100}%"></i></span></span></button>`).join('');
 $('skillBtns').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = C.skills[+b.dataset.i];
  const on = b.getAttribute('aria-pressed') !== 'true';
  $('skillBtns').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', on && x === b));
  const ids = on ? s.projects.map(n => TARGET[n]).filter(t => t[0] === 'p').map(t => t.slice(1)) : [];
  cards.forEach(c => { c.classList.toggle('lit', ids.includes(c.dataset.id)); c.classList.toggle('dim', on && !ids.includes(c.dataset.id)); });
  $('skN').textContent = on ? s.name : 'Select a skill';
  $('skD').textContent = on ? `Level: ${s.level}. Related projects:` : 'Choose any skill to see its level and related projects.';
  $('skP').innerHTML = on ? s.projects.map(n => { const t = TARGET[n]; return `<li><a href="${t[0]==='p' ? '#p-'+t.slice(1) : '#timeline'}">${esc(n)}</a></li>`; }).join('') : ''; };

 // Timeline
 $('tl').innerHTML = C.experience.map((e,i) => `<div class="ti${i===0?' open':''}"><button aria-expanded="${i===0}"><div class="dt">${esc(e.date)}</div><div><h3>${esc(e.title)}</h3><div class="co">${esc(e.company)}</div></div><span class="pm" aria-hidden="true">+</span></button><ul>${e.points.map(p=>`<li>${esc(p)}</li>`).join('')}</ul></div>`).join('');
 $('tl').onclick = e => { const b = e.target.closest('.ti>button'); if (!b) return; const ti = b.parentElement; ti.classList.toggle('open'); b.setAttribute('aria-expanded', ti.classList.contains('open')); };

 // Certifications (the old emoji badges become text marks)
 $('certs').innerHTML = C.certs.map(c => `<article class="cert"><div class="ic">${/nasa/i.test(c.title)?'Mission':/google|ibm/i.test(c.title)?'Certificate':'Program'}</div><h3>${esc(c.title)}</h3><div class="is">${esc(c.issuer)}</div><p>${esc(c.desc)}</p></article>`).join('');

 // Contact
 const L = C.links;
 $('clinks').innerHTML = [['Email',L.email,'mailto:'+L.email],['LinkedIn','linkedin.com/in/rahilp7',L.linkedin],['GitHub','github.com/rkparikh77',L.github],['Resume','resume.pdf',L.resume]]
  .map(([k,v,h]) => `<a href="${esc(h)}"${h.startsWith('http')?' target="_blank" rel="noopener"':''}><span>${k}</span><b>${esc(v)}</b></a>`).join('');

 // Figures, light theme. Ablation: results/ablation_results.csv, mean reward over last 50 iterations.
 const INK = '#1d1d1f', MUTE = '#6e6e73', BAR = '#d2d2d7', ACC = '#ff6a1a';
 const fa = $('figA');
 const drawA = () => { const W = fa.clientWidth, H = fa.clientHeight, lw = W < 380 ? 124 : 150, max = 650, bh = (H - 8) / ABL.length;
  fa.innerHTML = `<svg viewBox="0 0 ${W} ${H}" font-family="-apple-system,Inter,sans-serif" font-size="13">` + ABL.map(([n,v],i) => { const y = 4 + i*bh, w = (W-lw-44)*v/max, hl = n==='No foot slip';
   return `<text x="0" y="${y+bh*.6}" fill="${hl?INK:MUTE}" font-weight="${hl?600:400}">${n}</text><rect x="${lw}" y="${y+bh*.2}" width="${w}" height="${bh*.56}" rx="4" fill="${hl?ACC:BAR}"/><text x="${lw+w+6}" y="${y+bh*.6}" fill="${MUTE}">${v.toFixed(0)}</text>`; }).join('') + `</svg>`; };
 // CLIP2CONTACT final benchmark: runs upright under 40 N·s pushes, of 12 (4 clips × 3 seeds, simulation)
 const fc = $('figC');
 const drawC = () => { const W = fc.clientWidth, H = fc.clientHeight, x0 = 158, bw = W - x0 - 40;
  const bar = (y,v,lab,hl,txt) => `<text x="0" y="${y+15}" fill="${hl?INK:MUTE}" font-weight="${hl?600:400}">${lab}</text><rect x="${x0}" y="${y+2}" width="${bw*v/12}" height="20" rx="4" fill="${hl?ACC:BAR}"/><text x="${x0+bw*v/12+6}" y="${y+16}" fill="${MUTE}">${txt}</text>`;
  fc.innerHTML = `<svg viewBox="0 0 ${W} ${H}" font-family="-apple-system,Inter,sans-serif" font-size="13"><text x="0" y="12" fill="${MUTE}" font-size="12">Runs upright under 40 N·s pushes, of 12</text>${bar(30,9,'My iLQR MPC',true,'9')}${bar(64,4,'Best other of 5',false,'≤ 4')}${bar(98,2,'My fixed-schedule MPC',false,'2')}</svg>`; };
 // M20 navigation, MuJoCo: MPC vs regulated pure pursuit (profile; 4 scenarios incl. moving pedestrians)
 const fn = $('figN'), NAV = [['Missions completed, of 8',8,7,8,''],['Collisions',0,1,1,''],['Tracking error, rms',3.1,4.6,5,' cm']];
 const drawN = () => { const W = fn.clientWidth, x0 = 96, bw = W - x0 - 56;
  fn.innerHTML = `<svg viewBox="0 0 ${W} 180" font-family="-apple-system,Inter,sans-serif" font-size="13">` + NAV.map(([n,a,b,max,u],i) => { const y = i*60;
   const row = (yy,v,lab,hl) => `<text x="0" y="${yy+11}" fill="${hl?INK:MUTE}" font-weight="${hl?600:400}">${lab}</text><rect x="${x0}" y="${yy+1}" width="${Math.max(2,bw*v/max)}" height="13" rx="3" fill="${hl?ACC:BAR}"/><text x="${x0+Math.max(2,bw*v/max)+6}" y="${yy+12}" fill="${MUTE}">${v}${u}</text>`;
   return `<text x="0" y="${y+12}" fill="${MUTE}" font-size="12">${n}</text>${row(y+18,a,'MPC',true)}${row(y+36,b,'Pure pursuit',false)}`; }).join('') + `</svg>`; };
 const ro = new ResizeObserver(() => { drawA(); drawC(); drawN(); }); ro.observe(fa); ro.observe(fc); ro.observe(fn);

 // Real vs imagined frames (robot-world-model/results/raw.npz, held-out episodes)
 const D = [['Real camera',0],['Imagined, multi-step',2],['Imagined, one-step',4]];
 $('dream').innerHTML = D.map(([l]) => `<div><canvas width="64" height="64" aria-label="${l} frame"></canvas><small>${l}</small></div>`).join('');
 const cv = [...$('dream').querySelectorAll('canvas')], img = new Image(); let f = 0;
 const frame = () => { if (!img.complete) return; cv.forEach((c,i) => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, f*64, D[i][1]*64, 64, 64, 0, 0, 64, 64); }); };
 const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
 img.onload = () => { if (still) f = 24; frame(); }; img.src = '/dreams.png';
 if (!still) setInterval(() => { if (!document.hidden && !document.documentElement.classList.contains('paused')) { f = (f+1) % 25; frame(); } }, 180);

 // Nav state
 const secs = [...document.querySelectorAll('main>section')];
 const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) document.querySelectorAll('#navlist a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#'+e.target.id)); }), {rootMargin:'-45% 0px -45% 0px'});
 secs.forEach(s => io.observe(s));
 return C;
}).catch(err => { console.error(err); document.getElementById('index').textContent = 'Content failed to load.'; });

// Analytics: GoatCounter, only when <meta name="goatcounter"> holds the site's count URL (no cookies).
const gc = document.querySelector('meta[name=goatcounter]')?.content;
if (gc) { const t = document.createElement('script'); t.async = true; t.src = 'https://gc.zgo.at/count.js'; t.dataset.goatcounter = gc; document.head.appendChild(t); }

// Menu
const menu = $('menu');
menu.onclick = () => { const o = $('nav').classList.toggle('open'); menu.setAttribute('aria-expanded', o); };
$('navlist').onclick = e => { if (e.target.closest('a')) { $('nav').classList.remove('open'); menu.setAttribute('aria-expanded', false); } };

// Sketch pad (local only, like the original whiteboard)
const pad = $('pad'), px = pad.getContext('2d'); let mode = 'draw', down = false, last = null;
const fitPad = () => { const r = pad.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2), img = pad.width ? px.getImageData(0,0,pad.width,pad.height) : null;
 pad.width = r.width*d; pad.height = r.height*d; px.setTransform(d,0,0,d,0,0); px.lineCap = px.lineJoin = 'round'; if (img) px.putImageData(img,0,0); };
new ResizeObserver(fitPad).observe(pad);
const pt = e => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
pad.addEventListener('pointerdown', e => { down = true; last = pt(e); pad.setPointerCapture(e.pointerId); });
pad.addEventListener('pointermove', e => { if (!down) return; const p = pt(e); px.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
 px.strokeStyle = $('pCol').value; px.lineWidth = +$('pSize').value * (mode === 'erase' ? 4 : 1); px.beginPath(); px.moveTo(...last); px.lineTo(...p); px.stroke(); last = p; });
pad.addEventListener('pointerup', () => down = false);
const setMode = m => { mode = m; $('pDraw').setAttribute('aria-pressed', m === 'draw'); $('pErase').setAttribute('aria-pressed', m === 'erase'); };
$('pDraw').onclick = () => setMode('draw'); $('pErase').onclick = () => setMode('erase');
$('pClear').onclick = () => px.clearRect(0, 0, pad.width, pad.height);
}
// If the 3D layer never arrives (no WebGL, CDN blocked), never leave the boot cover over the content.
setTimeout(() => { document.getElementById('boot').classList.add('done'); if (!window.__stage) document.querySelector('.tour').classList.add('flat'); }, 4000);
