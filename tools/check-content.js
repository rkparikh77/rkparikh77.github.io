// Content parity self-check. Paste into the browser console on /work/ (or run via a browser tool).
// Asserts every item of content.json (extracted from the old index.html) is present, plus the static copy and links.
(async () => {
  await window.SITE.ready; const C = window.SITE.C;
  const T = document.body.textContent.toLowerCase().replace(/\s+/g, ' '), miss = [];
  const chk = (s, w) => { if (!T.includes(String(s).toLowerCase().replace(/\s+/g, ' '))) miss.push(w + ': ' + String(s).slice(0, 60)); };
  const link = h => { if (!document.querySelector(`a[href="${h}"]`)) miss.push('link ' + h); };
  C.projects.forEach(p => { chk(p.title, 'title'); chk(p.desc, 'desc'); chk(p.date, 'date'); p.tech.forEach(t => chk(t, 'tech ' + p.id)); p.repo && link(p.repo); p.demo && link(p.demo); (p.links || []).forEach(([l, h]) => { chk(l, 'link label ' + p.id); link(h); }); });
  C.experience.forEach(e => { chk(e.title, 'exp'); chk(e.company, 'co'); chk(e.date, 'date'); e.points.forEach(x => chk(x, 'point')); });
  C.certs.forEach(c => { chk(c.title, 'cert'); chk(c.issuer, 'issuer'); chk(c.desc, 'desc'); });
  C.skills.forEach(s => { chk(s.name, 'skill'); chk(s.level, 'level'); });
  C.metrics.forEach(([v, l]) => { chk(v, 'metric'); chk(l, 'metric'); });
  ['M.S.E. Robotics @ Penn GRASP | Robotics Researcher, xLAB & ModLab | World Models, Robot Learning for Manipulation, Legged Locomotion & MPC', 'Building autonomous systems for tomorrow',
   'Ready to collaborate on next-generation robotics & AI systems', 'Leave a message, draw a doodle', 'Brush size', 'Erase', 'Clear'].forEach(s => chk(s, 'static'));
  ['mailto:rahilpar@engineering.upenn.edu', 'https://www.linkedin.com/in/rahilp7/', 'https://github.com/rkparikh77', 'https://rkparikh77.github.io/resume.pdf'].forEach(link);
  // Claims guard: wording the candidate profile rules out (old benchmark numbers, hardware implications, 'GPT').
  const BAN = ['8.8×', '9/9', '32.6', 'halving', '20.2%', 'vs gpt ', 'vs gpt\n', 'deployed systems', 'quadruped deployment', 'real-time mpc', 'field-tested', 'deployed on the m20', 'm20 deployment'];
  BAN.forEach(b => { if (T.includes(b)) miss.push('banned claim: ' + b); });
  if (/vs gpt(?!-oss)/.test(T)) miss.push('banned claim: GPT without -oss-20b');
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) if (n.textContent.includes('19%')) {
    const box = n.parentElement.closest('li,p,article,div'); if (!/simulation/i.test(box.textContent)) miss.push('19% without "simulation": ' + box.textContent.trim().slice(0, 60)); }
  // M20 navigation results are simulation-only: the card, tile or caption that states them must say so.
  const walk2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk2.nextNode());) if (/8\/8|3\.1 cm/.test(n.textContent) || n.parentElement.closest('#figN')) {
    const box = n.parentElement.closest('article') || n.parentElement.closest('li,p'); if (!/simulation/i.test(box.textContent)) miss.push('M20 result without "simulation": ' + box.textContent.trim().slice(0, 60)); }
  const counts = {projects: document.querySelectorAll('.card').length, skills: document.querySelectorAll('#skillBtns button').length,
    timeline: document.querySelectorAll('.ti').length, certs: document.querySelectorAll('.cert').length, metrics: document.querySelectorAll('#metrics div').length};
  const want = {projects: 40, skills: 8, timeline: 6, certs: 7, metrics: 3};
  for (const k in want) console.assert(counts[k] === want[k], `${k}: ${counts[k]} != ${want[k]}`);
  console.assert(!miss.length, 'missing: ' + miss.join(' | '));
  return {counts, missing: miss};
})();
